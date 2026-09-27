import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdminUnidade, comUnidade } from "@/lib/unidade-escopo";

// ADMIN — lista todos os grupos (ativos e inativos)
export const listarEscalaGruposAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await comUnidade(
      supabaseAdmin.from("escala_grupos").select("id, nome, ordem, ativo, criado_em"),
      escopo,
    )
      .order("ordem", { ascending: true })
      .order("nome", { ascending: true });
    if (error) throw new Error(error.message);
    return { grupos: data ?? [] };
  });

// ADMIN — lista apenas os ativos (usado no upload)
export const listarEscalaGruposAtivos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await comUnidade(
      supabaseAdmin.from("escala_grupos").select("id, nome, ordem"),
      escopo,
    )
      .eq("ativo", true)
      .order("ordem", { ascending: true })
      .order("nome", { ascending: true });
    if (error) throw new Error(error.message);
    return { grupos: data ?? [] };
  });

export const criarEscalaGrupo = createServerFn({ method: "POST" })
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
      .from("escala_grupos")
      .insert({ nome, ordem: data.ordem, criado_por: context.userId, unidade_id: escopo.unidadeId })
      .select("id, nome, ordem, ativo")
      .maybeSingle();
    if (error) {
      if (error.code === "23505") throw new Error("Já existe um grupo com esse nome.");
      throw new Error(error.message);
    }
    return { grupo: row };
  });

export const atualizarEscalaGrupo = createServerFn({ method: "POST" })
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
      supabaseAdmin.from("escala_grupos").update({
        nome: data.nome.toUpperCase(),
        ordem: data.ordem,
      }),
      escopo,
    ).eq("id", data.id);
    if (error) {
      if (error.code === "23505") throw new Error("Já existe um grupo com esse nome.");
      throw new Error(error.message);
    }
    return { ok: true };
  });

export const alternarEscalaGrupo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), ativo: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await comUnidade(
      supabaseAdmin.from("escala_grupos").update({ ativo: data.ativo }),
      escopo,
    ).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const excluirEscalaGrupo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await comUnidade(
      supabaseAdmin.from("escala_grupos").delete(),
      escopo,
    ).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
