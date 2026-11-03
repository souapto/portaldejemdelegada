import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdminUnidade, comUnidade } from "@/lib/unidade-escopo";

// PÚBLICO — lista os subtipos ativos (usado no formulário)
export const listarDejemSubtiposAtivos = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({ numero_escala: z.string().trim().max(60).optional(), unidade_slug: z.string().optional() })
      .parse(input ?? {}),
  )
  .handler(async ({ data }) => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { resolverUnidadePublica } = await import("@/lib/unidade-escopo");
  const unidadeId = await resolverUnidadePublica(data.unidade_slug);
  const { data: rows, error } = await supabaseAdmin
    .from("dejem_subtipos")
    .select("id, nome, ordem")
    .eq("unidade_id", unidadeId)
    .eq("ativo", true)
    .order("ordem", { ascending: true })
    .order("nome", { ascending: true });
  if (error) throw new Error(error.message);
  return { subtipos: rows ?? [] };
  });

// ADMIN — lista tudo
export const listarDejemSubtiposAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await comUnidade(
      supabaseAdmin.from("dejem_subtipos").select("id, nome, ordem, ativo, criado_em"),
      escopo,
    )
      .order("ordem", { ascending: true })
      .order("nome", { ascending: true });
    if (error) throw new Error(error.message);
    const { data: grav } = await comUnidade(
      supabaseAdmin.from("relatorios").select("dejem_subtipo").eq("tipo_servico", "DEJEM").not("dejem_subtipo", "is", null).limit(5000),
      escopo,
    );
    const { categoriasAntigas } = await import("./categorias-filtro");
    const antigas = categoriasAntigas((data ?? []).map((d) => d.nome), (grav ?? []).map((g) => g.dejem_subtipo));
    return { subtipos: data ?? [], antigas };
  });

// ADMIN — criar
export const criarDejemSubtipo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        nome: z.string().trim().min(1).max(80),
        ordem: z.number().int().min(0).max(9999).optional().default(50),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const nome = data.nome.toUpperCase();
    const { data: row, error } = await supabaseAdmin
      .from("dejem_subtipos")
      .insert({ nome, ordem: data.ordem, criado_por: context.userId, unidade_id: escopo.unidadeId })
      .select("id, nome, ordem, ativo")
      .maybeSingle();
    if (error) {
      if (error.code === "23505") throw new Error("Já existe um subtipo com esse nome.");
      throw new Error(error.message);
    }
    return { subtipo: row };
  });

export const atualizarDejemSubtipo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      id: z.string().uuid(),
      nome: z.string().trim().min(1, "Informe o nome").max(80),
      ordem: z.number().int().min(0).max(9999),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await comUnidade(
      supabaseAdmin.from("dejem_subtipos").update({
        nome: data.nome.toUpperCase(),
        ordem: data.ordem,
      }),
      escopo,
    ).eq("id", data.id);
    if (error) {
      if (error.code === "23505") throw new Error("Já existe uma categoria com esse nome.");
      throw new Error(error.message);
    }
    return { ok: true };
  });

// ADMIN — alternar ativo
export const alternarDejemSubtipo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), ativo: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await comUnidade(
      supabaseAdmin.from("dejem_subtipos").update({ ativo: data.ativo }),
      escopo,
    ).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ADMIN — excluir
export const excluirDejemSubtipo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await comUnidade(
      supabaseAdmin.from("dejem_subtipos").delete(),
      escopo,
    ).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
