import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";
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

type AdminAcao =
  | "visualizar_lista"
  | "visualizar_detalhes"
  | "visualizar_pdf"
  | "visualizar_escala"
  | "baixar_relatorio_pdf"
  | "baixar_escala_assinada"
  | "imprimir"
  | "exportar_pdf"
  | "exportar_excel"
  | "exportar_csv"
  | "regerar_pdf";

async function logAdminAction(input: {
  adminId: string;
  acao: AdminAcao;
  relatorioId?: string | null;
  metadata?: Record<string, unknown>;
}) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ip = (() => {
      try {
        return getRequestIP({ xForwardedFor: true }) ?? null;
      } catch {
        return null;
      }
    })();
    const ua = (() => {
      try {
        return getRequestHeader("user-agent") ?? null;
      } catch {
        return null;
      }
    })();
    await supabaseAdmin.from("admin_auditoria").insert({
      admin_id: input.adminId,
      acao: input.acao,
      relatorio_id: input.relatorioId ?? null,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      metadata: (input.metadata ?? null) as any,
      ip,
      user_agent: ua,
    });
  } catch {
    // Nunca quebrar a ação por falha de auditoria
  }
}

// ============= Dashboard =============
export const getAdminStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const now = new Date();
    const startOfDay = new Date(now); startOfDay.setHours(0, 0, 0, 0);
    const startOfWeek = new Date(now); startOfWeek.setDate(now.getDate() - 6); startOfWeek.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const count = (query: ReturnType<typeof supabaseAdmin.from>) =>
      query as unknown as Promise<{ count: number | null; error: { message: string } | null }>;

    const [total, djem, delegada, mes, semana, hoje, ultimos] = await Promise.all([
      count(supabaseAdmin.from("relatorios").select("id", { count: "exact", head: true }) as never),
      count(supabaseAdmin.from("relatorios").select("id", { count: "exact", head: true }).eq("tipo_servico", "DEJEM") as never),
      count(supabaseAdmin.from("relatorios").select("id", { count: "exact", head: true }).eq("tipo_servico", "DELEGADA") as never),
      count(supabaseAdmin.from("relatorios").select("id", { count: "exact", head: true }).gte("enviado_em", startOfMonth.toISOString()) as never),
      count(supabaseAdmin.from("relatorios").select("id", { count: "exact", head: true }).gte("enviado_em", startOfWeek.toISOString()) as never),
      count(supabaseAdmin.from("relatorios").select("id", { count: "exact", head: true }).gte("enviado_em", startOfDay.toISOString()) as never),
      supabaseAdmin
        .from("relatorios")
        .select("id, codigo_relatorio, protocolo, tipo_servico, opm, data_servico, chefe_escala_nome, chefe_escala_posto, enviado_em")
        .order("enviado_em", { ascending: false, nullsFirst: false })
        .limit(5),
    ]);

    if (ultimos.error) throw new Error(ultimos.error.message);

    return {
      hoje: hoje.count ?? 0,
      semana: semana.count ?? 0,
      mes: mes.count ?? 0,
      total: total.count ?? 0,
      djem: djem.count ?? 0,
      delegada: delegada.count ?? 0,
      ultimos: ultimos.data ?? [],
    };
  });

// ============= Listagem =============
const filtrosSchema = z.object({
  search: z.string().trim().max(200).optional().default(""),
  tipo: z.enum(["TODOS", "DEJEM", "DELEGADA"]).optional().default("TODOS"),
  dataInicio: z.string().optional().default(""),
  dataFim: z.string().optional().default(""),
  ano: z.string().optional().default(""),
  mes: z.string().optional().default(""),
  sort: z.enum(["recentes", "antigos", "escala", "responsavel", "data"]).optional().default("recentes"),
  page: z.number().int().min(1).optional().default(1),
  pageSize: z.number().int().min(1).max(500).optional().default(20),
});

export const listRelatoriosAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => filtrosSchema.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let q = supabaseAdmin
      .from("relatorios")
      .select(
        "id, codigo_relatorio, protocolo, tipo_servico, numero_escala, opm, data_servico, hora_inicio, hora_termino, total_efetivo, chefe_escala_nome, chefe_escala_posto, enviado_em, criado_em, usuario_id",
        { count: "exact" },
      );

    // apply filters (need proper typing)
    if (data.tipo !== "TODOS") q = q.eq("tipo_servico", data.tipo);
    if (data.dataInicio) q = q.gte("data_servico", data.dataInicio);
    if (data.dataFim) q = q.lte("data_servico", data.dataFim);
    if (data.ano) {
      const y = parseInt(data.ano, 10);
      if (!isNaN(y)) {
        if (data.mes) {
          const m = parseInt(data.mes, 10);
          const lastDay = new Date(y, m, 0).getDate();
          q = q
            .gte("data_servico", `${y}-${String(m).padStart(2, "0")}-01`)
            .lte("data_servico", `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`);
        } else {
          q = q.gte("data_servico", `${y}-01-01`).lte("data_servico", `${y}-12-31`);
        }
      }
    }
    if (data.search) {
      const s = data.search.replace(/[%,()]/g, " ").trim();
      if (s) {
        q = q.or(
          [
            `codigo_relatorio.ilike.%${s}%`,
            `protocolo.ilike.%${s}%`,
            `numero_escala.ilike.%${s}%`,
            `opm.ilike.%${s}%`,
            `livro_id.ilike.%${s}%`,
            `chefe_escala_nome.ilike.%${s}%`,
            `coordenador_nome.ilike.%${s}%`,
            `historico.ilike.%${s}%`,
            `observacoes.ilike.%${s}%`,
          ].join(","),
        );
      }
    }

    // sort
    switch (data.sort) {
      case "antigos":
        q = q.order("enviado_em", { ascending: true, nullsFirst: true });
        break;
      case "escala":
        q = q.order("numero_escala", { ascending: true, nullsFirst: true });
        break;
      case "responsavel":
        q = q.order("chefe_escala_nome", { ascending: true, nullsFirst: true });
        break;
      case "data":
        q = q.order("data_servico", { ascending: false, nullsFirst: false });
        break;
      case "recentes":
      default:
        q = q.order("enviado_em", { ascending: false, nullsFirst: false });
    }

    const from = (data.page - 1) * data.pageSize;
    const to = from + data.pageSize - 1;
    q = q.range(from, to);

    const { data: rows, count, error } = await q;
    if (error) throw new Error(error.message);

    // Log leve (uma vez a cada listagem, mas não polui detalhes)
    void logAdminAction({
      adminId: context.userId,
      acao: "visualizar_lista",
      metadata: {
        search: data.search,
        tipo: data.tipo,
        dataInicio: data.dataInicio,
        dataFim: data.dataFim,
        ano: data.ano,
        mes: data.mes,
        sort: data.sort,
        page: data.page,
        pageSize: data.pageSize,
        resultCount: rows?.length ?? 0,
      },
    });

    return {
      relatorios: rows ?? [],
      total: count ?? 0,
      page: data.page,
      pageSize: data.pageSize,
    };
  });

// ============= Detalhes =============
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

    // Autor (opcional)
    let autor: { nome: string | null; re: string | null; posto_graduacao: string | null } | null = null;
    if (rel.data.usuario_id) {
      const { data: p } = await supabaseAdmin
        .from("profiles")
        .select("nome, re, posto_graduacao")
        .eq("id", rel.data.usuario_id)
        .maybeSingle();
      autor = p ?? null;
    }

    void logAdminAction({
      adminId: context.userId,
      acao: "visualizar_detalhes",
      relatorioId: data.relatorioId,
    });

    return {
      relatorio: rel.data,
      equipe: eq.data ?? [],
      distribuicao: dist.data ?? [],
      anexos: anx.data ?? [],
      autor,
    };
  });

// ============= PDF do relatório =============
const pdfSchema = z.object({
  relatorioId: z.string().uuid(),
  intent: z.enum(["visualizar", "baixar"]).optional().default("baixar"),
});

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

    let signedUrl: string;
    if (!exists || !exists.some((f) => f.name === path)) {
      const { gerarRelatorioPdfById } = await import("@/lib/relatorio-pdf.server");
      const gen = await gerarRelatorioPdfById(data.relatorioId);
      signedUrl = gen.signed_url;
    } else {
      const { data: signed, error: sErr } = await supabaseAdmin.storage
        .from("relatorios_pdf")
        .createSignedUrl(path, 300);
      if (sErr) throw new Error(sErr.message);
      signedUrl = signed.signedUrl;
    }

    void logAdminAction({
      adminId: context.userId,
      acao: data.intent === "visualizar" ? "visualizar_pdf" : "baixar_relatorio_pdf",
      relatorioId: data.relatorioId,
    });

    return { signed_url: signedUrl };
  });

// ============= Escala assinada =============
const escalaSchema = z.object({
  path: z.string().min(3).max(300),
  relatorioId: z.string().uuid().optional(),
  intent: z.enum(["visualizar", "baixar"]).optional().default("baixar"),
});

export const getEscalaPdfAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => escalaSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage
      .from("escalas_assinadas")
      .createSignedUrl(data.path, 300);
    if (error) throw new Error(error.message);

    void logAdminAction({
      adminId: context.userId,
      acao: data.intent === "visualizar" ? "visualizar_escala" : "baixar_escala_assinada",
      relatorioId: data.relatorioId ?? null,
      metadata: { path: data.path },
    });

    return { signed_url: signed.signedUrl };
  });

// ============= Regerar PDF =============
export const regenerarRelatorioPdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ relatorioId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { gerarRelatorioPdfById } = await import("@/lib/relatorio-pdf.server");
    const res = await gerarRelatorioPdfById(data.relatorioId);
    void logAdminAction({
      adminId: context.userId,
      acao: "regerar_pdf",
      relatorioId: data.relatorioId,
    });
    return res;
  });

// ============= Exportação =============
const exportSchema = filtrosSchema.extend({
  formato: z.enum(["pdf", "excel", "csv"]),
});

export const exportRelatoriosAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => exportSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let q = supabaseAdmin
      .from("relatorios")
      .select(
        "id, codigo_relatorio, tipo_servico, numero_escala, opm, livro_id, data_servico, hora_inicio, hora_termino, oficiais, pracas, total_efetivo, viaturas_4_rodas, viaturas_2_rodas, chefe_escala_posto, chefe_escala_nome, coordenador_posto, coordenador_nome, enviado_em",
      )
      .limit(5000);

    if (data.tipo !== "TODOS") q = q.eq("tipo_servico", data.tipo);
    if (data.dataInicio) q = q.gte("data_servico", data.dataInicio);
    if (data.dataFim) q = q.lte("data_servico", data.dataFim);
    if (data.ano) {
      const y = parseInt(data.ano, 10);
      if (!isNaN(y)) {
        if (data.mes) {
          const m = parseInt(data.mes, 10);
          const lastDay = new Date(y, m, 0).getDate();
          q = q
            .gte("data_servico", `${y}-${String(m).padStart(2, "0")}-01`)
            .lte("data_servico", `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`);
        } else {
          q = q.gte("data_servico", `${y}-01-01`).lte("data_servico", `${y}-12-31`);
        }
      }
    }
    if (data.search) {
      const s = data.search.replace(/[%,()]/g, " ").trim();
      if (s) {
        q = q.or(
          [
            `codigo_relatorio.ilike.%${s}%`,
            `numero_escala.ilike.%${s}%`,
            `opm.ilike.%${s}%`,
            `livro_id.ilike.%${s}%`,
            `chefe_escala_nome.ilike.%${s}%`,
          ].join(","),
        );
      }
    }
    q = q.order("enviado_em", { ascending: false, nullsFirst: false });

    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);

    const acao: AdminAcao =
      data.formato === "pdf" ? "exportar_pdf" : data.formato === "excel" ? "exportar_excel" : "exportar_csv";
    void logAdminAction({
      adminId: context.userId,
      acao,
      metadata: { filtros: { ...data }, total: rows?.length ?? 0 },
    });

    return { rows: rows ?? [] };
  });

// ============= Registro de auditoria (impressão) =============
export const registrarImpressaoAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ relatorioId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    await logAdminAction({
      adminId: context.userId,
      acao: "imprimir",
      relatorioId: data.relatorioId,
    });
    return { ok: true };
  });

// ============= Estatísticas =============
const estatisticasSchema = z.object({
  ano: z.string().optional().default(""),
  mes: z.string().optional().default(""),
  tipo: z.enum(["TODOS", "DEJEM", "DELEGADA"]).optional().default("TODOS"),
  opm: z.string().optional().default(""),
});

export const getAdminEstatisticas = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => estatisticasSchema.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let q = supabaseAdmin
      .from("relatorios")
      .select(
        "id, tipo_servico, opm, data_servico, total_efetivo, oficiais, pracas, viaturas_4_rodas, viaturas_2_rodas, enviado_em",
      )
      .limit(20000);

    if (data.tipo !== "TODOS") q = q.eq("tipo_servico", data.tipo);
    if (data.opm) q = q.ilike("opm", `%${data.opm}%`);
    if (data.ano) {
      const y = parseInt(data.ano, 10);
      if (!isNaN(y)) {
        if (data.mes) {
          const m = parseInt(data.mes, 10);
          const lastDay = new Date(y, m, 0).getDate();
          q = q
            .gte("data_servico", `${y}-${String(m).padStart(2, "0")}-01`)
            .lte("data_servico", `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`);
        } else {
          q = q.gte("data_servico", `${y}-01-01`).lte("data_servico", `${y}-12-31`);
        }
      }
    }

    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    const registros = rows ?? [];

    // Agregações
    const porMes = new Map<string, { mes: string; DEJEM: number; DELEGADA: number; total: number }>();
    const porOpm = new Map<string, number>();
    const porTipo = { DEJEM: 0, DELEGADA: 0 };
    let totalEfetivo = 0;
    let totalOficiais = 0;
    let totalPracas = 0;
    let totalViaturas4 = 0;
    let totalViaturas2 = 0;

    for (const r of registros) {
      const tipo = (r.tipo_servico ?? "") as "DEJEM" | "DELEGADA";
      if (tipo === "DEJEM" || tipo === "DELEGADA") porTipo[tipo] += 1;

      const dt = r.data_servico ? String(r.data_servico) : "";
      const mesKey = dt ? dt.slice(0, 7) : "sem-data";
      const bucket = porMes.get(mesKey) ?? { mes: mesKey, DEJEM: 0, DELEGADA: 0, total: 0 };
      if (tipo === "DEJEM" || tipo === "DELEGADA") bucket[tipo] += 1;
      bucket.total += 1;
      porMes.set(mesKey, bucket);

      const opm = (r.opm ?? "").toString().trim() || "Não informado";
      porOpm.set(opm, (porOpm.get(opm) ?? 0) + 1);

      totalEfetivo += Number(r.total_efetivo ?? 0) || 0;
      totalOficiais += Number(r.oficiais ?? 0) || 0;
      totalPracas += Number(r.pracas ?? 0) || 0;
      totalViaturas4 += Number(r.viaturas_4_rodas ?? 0) || 0;
      totalViaturas2 += Number(r.viaturas_2_rodas ?? 0) || 0;
    }

    const seriePorMes = Array.from(porMes.values()).sort((a, b) => a.mes.localeCompare(b.mes));
    const topOpm = Array.from(porOpm.entries())
      .map(([opm, total]) => ({ opm, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);

    return {
      total: registros.length,
      porTipo,
      totais: {
        efetivo: totalEfetivo,
        oficiais: totalOficiais,
        pracas: totalPracas,
        viaturas4: totalViaturas4,
        viaturas2: totalViaturas2,
      },
      seriePorMes,
      topOpm,
    };
  });

// ============= Usuários (mantido) =============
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
