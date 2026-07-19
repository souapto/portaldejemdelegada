import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/purge-relatorios")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = request.headers.get("apikey");
        const expected = process.env.SUPABASE_PUBLISHABLE_KEY;
        if (!expected || apiKey !== expected) {
          return new Response(
            JSON.stringify({ error: "Unauthorized" }),
            { status: 401, headers: { "Content-Type": "application/json" } },
          );
        }

        const { supabaseAdmin } = await import(
          "@/integrations/supabase/client.server"
        );

        const corte = new Date();
        corte.setFullYear(corte.getFullYear() - 1);
        const corteIso = corte.toISOString();

        // Busca relatórios com mais de 1 ano (baseado em enviado_em; fallback criado_em)
        const { data: expirados, error: selErr } = await supabaseAdmin
          .from("relatorios")
          .select("id, codigo_relatorio, enviado_em, criado_em")
          .or(`enviado_em.lt.${corteIso},and(enviado_em.is.null,criado_em.lt.${corteIso})`)
          .limit(500);

        if (selErr) {
          return new Response(
            JSON.stringify({ error: selErr.message }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }

        const lista = expirados ?? [];
        if (lista.length === 0) {
          return new Response(
            JSON.stringify({ ok: true, removidos: 0 }),
            { headers: { "Content-Type": "application/json" } },
          );
        }

        // Remove PDFs do storage (best-effort, em lote)
        const arquivos = lista
          .map((r) => (r.codigo_relatorio ? `${r.codigo_relatorio}.pdf` : null))
          .filter((v): v is string => !!v);
        if (arquivos.length > 0) {
          try {
            await supabaseAdmin.storage.from("relatorios_pdf").remove(arquivos);
          } catch {
            // segue mesmo se algum arquivo não existir
          }
        }

        // Exclui relatórios (cascata cuida de equipe/distribuicao/anexos)
        const ids = lista.map((r) => r.id);
        const { error: delErr } = await supabaseAdmin
          .from("relatorios")
          .delete()
          .in("id", ids);

        if (delErr) {
          return new Response(
            JSON.stringify({ error: delErr.message }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }

        return new Response(
          JSON.stringify({ ok: true, removidos: ids.length, ids }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
