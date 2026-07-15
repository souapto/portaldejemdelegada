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

// PÚBLICO — lista os subtipos ativos (usado no formulário)
export const listarDejemSubtiposAtivos = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("dejem_subtipos")
    .select("id, nome, ordem")
    .eq("ativo", true)
    .order("ordem", { ascending: true })
    .order("nome", { ascending: true });
  if (error) throw new Error(error.message);
  return { subtipos: data ?? [] };
});

// ADMIN — lista tudo
export const listarDejemSubtiposAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("dejem_subtipos")
      .select("id, nome, ordem, ativo, criado_em")
      .order("ordem", { ascending: true })
      .order("nome", { ascending: true });
    if (error) throw new Error(error.message);
    return { subtipos: data ?? [] };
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
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const nome = data.nome.toUpperCase();
    const { data: row, error } = await supabaseAdmin
      .from("dejem_subtipos")
      .insert({ nome, ordem: data.ordem, criado_por: context.userId })
      .select("id, nome, ordem, ativo")
      .maybeSingle();
    if (error) {
      if (error.code === "23505") throw new Error("Já existe um subtipo com esse nome.");
      throw new Error(error.message);
    }
    return { subtipo: row };
  });

// ADMIN — alternar ativo
export const alternarDejemSubtipo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), ativo: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("dejem_subtipos")
      .update({ ativo: data.ativo })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ADMIN — excluir
export const excluirDejemSubtipo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("dejem_subtipos").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
