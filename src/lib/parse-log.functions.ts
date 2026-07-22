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

export const listarParseLogsAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        somenteNaoRevisados: z.boolean().optional().default(true),
        limit: z.number().int().min(1).max(500).optional().default(100),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin
      .from("escalas_parse_log")
      .select("id, escala_id, codigo, arquivo_nome, quantidade_esperada, quantidade_extraida, status, detalhes, revisado, revisado_em, created_at")
      .neq("status", "ok")
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (data.somenteNaoRevisados) q = q.eq("revisado", false);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return { logs: rows ?? [] };
  });

export const marcarParseLogRevisado = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), revisado: z.boolean().optional().default(true) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("escalas_parse_log")
      .update({
        revisado: data.revisado,
        revisado_em: data.revisado ? new Date().toISOString() : null,
        revisado_por: data.revisado ? context.userId : null,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
