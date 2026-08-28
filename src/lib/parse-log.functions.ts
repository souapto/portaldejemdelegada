import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdminUnidade, comUnidade } from "@/lib/unidade-escopo";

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
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = comUnidade(
      supabaseAdmin
        .from("escalas_parse_log")
        .select("id, escala_id, codigo, arquivo_nome, quantidade_esperada, quantidade_extraida, status, detalhes, revisado, revisado_em, created_at"),
      escopo,
    )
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
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await comUnidade(
      supabaseAdmin.from("escalas_parse_log").update({
        revisado: data.revisado,
        revisado_em: data.revisado ? new Date().toISOString() : null,
        revisado_por: data.revisado ? context.userId : null,
      }),
      escopo,
    ).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
