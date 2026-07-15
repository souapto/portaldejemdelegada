import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const chaveSchema = z.object({
  numero_escala: z.string().trim().min(1).max(50),
});

const salvarSchema = z.object({
  numero_escala: z.string().trim().min(1).max(50),
  payload: z.record(z.string(), z.unknown()),
  etapa: z.number().int().min(0).max(20),
});

export const carregarRascunho = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => chaveSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("relatorio_rascunhos")
      .select("payload, etapa, atualizado_em")
      .eq("numero_escala", data.numero_escala)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { rascunho: row ?? null };
  });

export const salvarRascunho = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => salvarSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("relatorio_rascunhos")
      .upsert(
        {
          numero_escala: data.numero_escala,
          payload: data.payload as never,
          etapa: data.etapa,
          atualizado_em: new Date().toISOString(),
        },
        { onConflict: "numero_escala" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const descartarRascunho = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => chaveSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("relatorio_rascunhos")
      .delete()
      .eq("numero_escala", data.numero_escala);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
