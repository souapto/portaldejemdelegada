import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "administrador")
    .maybeSingle();
  if (!data) throw new Error("Acesso negado");
}

export const listNotificacoesAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        apenasNaoLidas: z.boolean().optional().default(false),
        limit: z.number().int().min(1).max(100).optional().default(30),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin
      .from("notificacoes")
      .select("id, tipo, titulo, mensagem, relatorio_id, lida, lida_em, criado_em")
      .eq("destinatario_role", "administrador")
      .order("criado_em", { ascending: false })
      .limit(data.limit);
    if (data.apenasNaoLidas) q = q.eq("lida", false);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return { notificacoes: rows ?? [] };
  });

export const contarNaoLidasAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count, error } = await supabaseAdmin
      .from("notificacoes")
      .select("id", { count: "exact", head: true })
      .eq("destinatario_role", "administrador")
      .eq("lida", false);
    if (error) throw new Error(error.message);
    return { total: count ?? 0 };
  });

export const marcarComoLidaAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid().optional(),
        todas: z.boolean().optional().default(false),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date().toISOString();
    if (data.todas) {
      const { error } = await supabaseAdmin
        .from("notificacoes")
        .update({ lida: true, lida_em: now })
        .eq("destinatario_role", "administrador")
        .eq("lida", false);
      if (error) throw new Error(error.message);
    } else if (data.id) {
      const { error } = await supabaseAdmin
        .from("notificacoes")
        .update({ lida: true, lida_em: now })
        .eq("id", data.id);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

// Stub de dispatcher para futuras integrações (email/whatsapp/teams).
// Nesta fase apenas registra os canais disponíveis para arquitetura.
export const CANAIS_NOTIFICACAO = ["interno", "email", "whatsapp", "teams"] as const;
export type CanalNotificacao = (typeof CANAIS_NOTIFICACAO)[number];
