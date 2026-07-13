import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "administrador")
    .maybeSingle();
  if (error) throw new Error(`Falha ao verificar permissão: ${error.message}`);
  if (!data) throw new Error("Acesso negado");
}

const listSchema = z.object({
  search: z.string().trim().max(120).optional().default(""),
  tipo: z.enum(["TODOS", "DJEM", "DELEGADA"]).optional().default("TODOS"),
  dataInicio: z.string().optional().default(""),
  dataFim: z.string().optional().default(""),
  limit: z.number().int().min(1).max(500).optional().default(200),
});

export const listRelatoriosAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => listSchema.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin
      .from("relatorios")
      .select(
        "id, codigo_relatorio, tipo_servico, numero_escala, opm, data_servico, hora_inicio, hora_termino, total_efetivo, chefe_escala_nome, chefe_escala_posto, enviado_em, criado_em, usuario_id",
      )
      .order("enviado_em", { ascending: false, nullsFirst: false })
      .limit(data.limit);

    if (data.tipo !== "TODOS") q = q.eq("tipo_servico", data.tipo);
    if (data.dataInicio) q = q.gte("data_servico", data.dataInicio);
    if (data.dataFim) q = q.lte("data_servico", data.dataFim);
    if (data.search) {
      const s = data.search.replace(/[%,()]/g, " ");
      q = q.or(
        `codigo_relatorio.ilike.%${s}%,opm.ilike.%${s}%,numero_escala.ilike.%${s}%,chefe_escala_nome.ilike.%${s}%`,
      );
    }
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return { relatorios: rows ?? [] };
  });

const detailSchema = z.object({ relatorioId: z.string().uuid() });

export const getRelatorioAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => detailSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [rel, eq, dist, anx] = await Promise.all([
      supabaseAdmin.from("relatorios").select("*").eq("id", data.relatorioId).maybeSingle(),
      supabaseAdmin.from("equipe").select("*").eq("relatorio_id", data.relatorioId),
      supabaseAdmin.from("distribuicao").select("*").eq("relatorio_id", data.relatorioId),
      supabaseAdmin.from("anexos").select("*").eq("relatorio_id", data.relatorioId),
    ]);
    if (rel.error) throw new Error(rel.error.message);
    if (!rel.data) throw new Error("Relatório não encontrado");
    return {
      relatorio: rel.data,
      equipe: eq.data ?? [],
      distribuicao: dist.data ?? [],
      anexos: anx.data ?? [],
    };
  });

const pdfSchema = z.object({ relatorioId: z.string().uuid() });

export const getRelatorioPdfAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => pdfSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rel, error } = await supabaseAdmin
      .from("relatorios")
      .select("codigo_relatorio")
      .eq("id", data.relatorioId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!rel) throw new Error("Relatório não encontrado");

    const path = `${rel.codigo_relatorio}.pdf`;
    const { data: exists } = await supabaseAdmin.storage
      .from("relatorios_pdf")
      .list("", { search: path });
    if (!exists || !exists.some((f) => f.name === path)) {
      const { gerarRelatorioPdfById } = await import("@/lib/relatorio-pdf.server");
      const gen = await gerarRelatorioPdfById(data.relatorioId);
      return { signed_url: gen.signed_url };
    }
    const { data: signed, error: sErr } = await supabaseAdmin.storage
      .from("relatorios_pdf")
      .createSignedUrl(path, 300);
    if (sErr) throw new Error(sErr.message);
    return { signed_url: signed.signedUrl };
  });

export const getEscalaPdfAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ path: z.string().min(3).max(300) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage
      .from("escalas_assinadas")
      .createSignedUrl(data.path, 300);
    if (error) throw new Error(error.message);
    return { signed_url: signed.signedUrl };
  });

export const regenerarRelatorioPdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => pdfSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { gerarRelatorioPdfById } = await import("@/lib/relatorio-pdf.server");
    return gerarRelatorioPdfById(data.relatorioId);
  });

export const listUsuariosAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [profiles, roles, counts] = await Promise.all([
      supabaseAdmin
        .from("profiles")
        .select("id, nome, re, posto_graduacao, unidade, perfil, criado_em")
        .order("criado_em", { ascending: false }),
      supabaseAdmin.from("user_roles").select("user_id, role"),
      supabaseAdmin.from("relatorios").select("usuario_id"),
    ]);
    if (profiles.error) throw new Error(profiles.error.message);
    const rolesByUser = new Map<string, string[]>();
    for (const r of roles.data ?? []) {
      const list = rolesByUser.get(r.user_id) ?? [];
      list.push(r.role as string);
      rolesByUser.set(r.user_id, list);
    }
    const countByUser = new Map<string, number>();
    for (const c of counts.data ?? []) {
      if (!c.usuario_id) continue;
      countByUser.set(c.usuario_id, (countByUser.get(c.usuario_id) ?? 0) + 1);
    }
    return {
      usuarios: (profiles.data ?? []).map((p) => ({
        ...p,
        roles: rolesByUser.get(p.id) ?? [],
        total_relatorios: countByUser.get(p.id) ?? 0,
      })),
    };
  });
