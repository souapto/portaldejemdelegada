import { createFileRoute } from "@tanstack/react-router";
import { dataCorteEscalas, dataCorteRelatorios } from "@/lib/retencao";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export const Route = createFileRoute("/api/public/hooks/purge-relatorios")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const agora = new Date();
        const corteRelatoriosIso = dataCorteRelatorios(agora).toISOString();
        const corteEscalasIso = dataCorteEscalas(agora).toISOString();
        const remover = async (bucket: string, paths: string[]) => {
          const unicos = [...new Set(paths.filter(Boolean))];
          for (let i = 0; i < unicos.length; i += 100) {
            try { await supabaseAdmin.storage.from(bucket).remove(unicos.slice(i, i + 100)); } catch { /* best-effort */ }
          }
        };

        // Relatórios
        const { data: expirados, error: selErr } = await supabaseAdmin
          .from("relatorios")
          .select("id, codigo_relatorio, pdf_atual_path")
          .or(`enviado_em.lt.${corteRelatoriosIso},and(enviado_em.is.null,criado_em.lt.${corteRelatoriosIso})`)
          .limit(500);
        if (selErr) return json({ error: selErr.message }, 500);
        const lista = expirados ?? [];
        let relatoriosRemovidos = 0;
        if (lista.length > 0) {
          const ids = lista.map((r) => r.id);
          const { data: comp } = await supabaseAdmin
            .from("relatorio_composicao")
            .select("relatorio_base_path, assinatura_path")
            .in("relatorio_id", ids);
          await remover("relatorio-composicao", (comp ?? []).flatMap((c) => [c.relatorio_base_path, c.assinatura_path ?? ""]));
          const versoes: string[] = [];
          for (const id of ids) {
            const { data: v } = await supabaseAdmin.storage.from("relatorios_pdf").list(`versoes/${id}`, { limit: 1000 });
            versoes.push(...(v ?? []).map((f) => `versoes/${id}/${f.name}`));
          }
          const codigos = lista.map((r) => (r.codigo_relatorio ? `${r.codigo_relatorio}.pdf` : ""));
          await remover("relatorios_pdf", [...versoes, ...codigos, ...lista.map((r) => r.pdf_atual_path ?? "")]);
          await remover("escalas_assinadas", [...versoes, ...codigos]);
          const { error: delErr } = await supabaseAdmin.from("relatorios").delete().in("id", ids);
          if (delErr) return json({ error: delErr.message }, 500);
          relatoriosRemovidos = ids.length;
        }

        // Escalas
        const { data: escalas, error: escErr } = await supabaseAdmin
          .from("escalas")
          .select("id, storage_path")
          .lt("criado_em", corteEscalasIso)
          .limit(500);
        if (escErr) return json({ error: escErr.message }, 500);
        let escalasRemovidas = 0;
        const escalasExpiradas = escalas ?? [];
        if (escalasExpiradas.length > 0) {
          await remover("escalas", escalasExpiradas.map((e) => e.storage_path ?? ""));
          const { error: delEsc } = await supabaseAdmin.from("escalas").delete().in("id", escalasExpiradas.map((e) => e.id));
          if (delEsc) return json({ error: delEsc.message }, 500);
          escalasRemovidas = escalasExpiradas.length;
        }

        return json({ ok: true, relatoriosRemovidos, escalasRemovidas });
      },
    },
  },
});
