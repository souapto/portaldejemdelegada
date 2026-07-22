import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const grupoEnum = z.enum(["DEJEM", "DELEGADA"]);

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

export const adminListarCppLocais = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("cpp_locais")
      .select("id, grupo, nome, ordem, ativo, criado_em, atualizado_em")
      .order("grupo", { ascending: true })
      .order("ordem", { ascending: true })
      .order("nome", { ascending: true });
    if (error) throw new Error(error.message);
    return { itens: data ?? [] };
  });

export const adminCriarCppLocal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        grupo: grupoEnum,
        nome: z.string().trim().min(1, "Informe o nome").max(120),
        ordem: z.number().int().min(0).max(9999).default(0),
        ativo: z.boolean().default(true),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("cpp_locais").insert({
      grupo: data.grupo,
      nome: data.nome,
      ordem: data.ordem,
      ativo: data.ativo,
    });
    if (error) {
      if (error.code === "23505")
        throw new Error(`Já existe um local "${data.nome}" para ${data.grupo}.`);
      throw new Error(error.message);
    }
    return { ok: true };
  });

export const adminAtualizarCppLocal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        nome: z.string().trim().min(1).max(120).optional(),
        ordem: z.number().int().min(0).max(9999).optional(),
        ativo: z.boolean().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch: { nome?: string; ordem?: number; ativo?: boolean } = {};
    if (data.nome !== undefined) patch.nome = data.nome;
    if (data.ordem !== undefined) patch.ordem = data.ordem;
    if (data.ativo !== undefined) patch.ativo = data.ativo;
    if (Object.keys(patch).length === 0) return { ok: true };
    const { error } = await supabaseAdmin
      .from("cpp_locais")
      .update(patch)
      .eq("id", data.id);
    if (error) {
      if (error.code === "23505")
        throw new Error("Já existe um local com esse nome nesse grupo.");
      throw new Error(error.message);
    }
    return { ok: true };
  });

export const adminExcluirCppLocal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("cpp_locais")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
