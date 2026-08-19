import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getRelatorioAdmin, registrarImpressaoAdmin } from "@/lib/admin.functions";
import { useUnidade } from "@/hooks/use-unidade";

export const Route = createFileRoute("/_authenticated/admin/relatorios/$id/imprimir")({
  component: ImprimirPage,
});

function fmtDateOnly(v?: string | null) {
  if (!v) return "—";
  return v.split("T")[0].split("-").reverse().join("/");
}
function fmtHora(v?: string | null) { return v ? v.slice(0, 5) : "—"; }
function fmtDate(v?: string | null) {
  if (!v) return "—";
  try { return new Date(v).toLocaleString("pt-BR"); } catch { return v; }
}

function ImprimirPage() {
  const { id } = Route.useParams();
  const { data: unidade } = useUnidade();
  const portalTitle = unidade?.nome_portal || "Portal DEJEM/Delegada";
  const getFn = useServerFn(getRelatorioAdmin);
  const logFn = useServerFn(registrarImpressaoAdmin);
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-relatorio-imprimir", id],
    queryFn: () => getFn({ data: { relatorioId: id } }),
  });

  useEffect(() => {
    if (data) {
      void logFn({ data: { relatorioId: id } });
      const t = setTimeout(() => window.print(), 400);
      return () => clearTimeout(t);
    }
  }, [data, id, logFn]);

  if (isLoading) {
    return (
      <div className="min-h-screen grid place-items-center text-muted-foreground">
        <div><Loader2 className="inline h-5 w-5 animate-spin mr-2" /> Carregando…</div>
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="min-h-screen grid place-items-center text-destructive">
        {error ? (error as Error).message : "Relatório não encontrado"}
      </div>
    );
  }
  const { relatorio, equipe, distribuicao, autor } = data;

  return (
    <div className="min-h-screen bg-white text-black">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white; }
          @page { size: A4; margin: 14mm; }
        }
        .print-table { width: 100%; border-collapse: collapse; font-size: 11px; }
        .print-table th, .print-table td { border: 1px solid #999; padding: 4px 6px; text-align: left; }
        .print-table th { background: #eee; }
      `}</style>

      <div className="no-print bg-slate-100 border-b p-3 flex items-center justify-between max-w-4xl mx-auto">
        <div className="text-sm text-slate-600">Versão para impressão</div>
        <Button size="sm" onClick={() => window.print()}>
          <Printer className="h-4 w-4 mr-1" /> Imprimir
        </Button>
      </div>

      <div className="max-w-4xl mx-auto p-6 space-y-5">
        <header className="border-b pb-3">
          <h1 className="text-lg font-bold">Portal DEJEM/Delegada — Relatório de Serviço</h1>
          <div className="text-xs text-slate-700 mt-1 flex justify-between">
            <span><b>Código:</b> {relatorio.codigo_relatorio}</span>
            <span><b>Tipo:</b> {relatorio.tipo_servico}</span>
            <span><b>Enviado:</b> {fmtDate(relatorio.enviado_em)}</span>
          </div>
        </header>

        <section>
          <h2 className="font-semibold text-sm mb-1">Identificação</h2>
          <table className="print-table">
            <tbody>
              <tr><th>Nº Escala</th><td>{relatorio.numero_escala ?? "—"}</td><th>OPM</th><td>{relatorio.opm ?? "—"}</td></tr>
              <tr><th>Data</th><td>{fmtDateOnly(relatorio.data_servico)}</td><th>Horário</th><td>{fmtHora(relatorio.hora_inicio)} – {fmtHora(relatorio.hora_termino)}</td></tr>
              <tr><th>Livro ID</th><td>{relatorio.livro_id ?? "—"}</td><th>Protocolo</th><td>{relatorio.protocolo ?? "—"}</td></tr>
              <tr><th>Processo SEI</th><td colSpan={3}>{relatorio.processo_sei ?? "—"}</td></tr>
            </tbody>
          </table>
        </section>

        <section>
          <h2 className="font-semibold text-sm mb-1">Efetivo</h2>
          <table className="print-table">
            <thead><tr><th>Oficiais</th><th>Praças</th><th>Total</th><th>Vtr 4 rodas</th><th>Vtr 2 rodas</th></tr></thead>
            <tbody>
              <tr>
                <td>{relatorio.oficiais ?? 0}</td>
                <td>{relatorio.pracas ?? 0}</td>
                <td>{relatorio.total_efetivo ?? 0}</td>
                <td>{relatorio.viaturas_4_rodas ?? 0}</td>
                <td>{relatorio.viaturas_2_rodas ?? 0}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section>
          <h2 className="font-semibold text-sm mb-1">Equipe</h2>
          {equipe.length === 0 ? <p className="text-xs text-slate-600">—</p> : (
            <table className="print-table">
              <thead><tr><th>Posto</th><th>RE</th><th>Nome</th><th>Telefone</th><th>Situação</th></tr></thead>
              <tbody>
                {equipe.map((i, idx) => (
                  <tr key={idx}>
                    <td>{i.posto_graduacao ?? ""}</td>
                    <td>{i.re ?? ""}</td>
                    <td>{i.nome ?? ""}</td>
                    <td>{i.ausente ? "—" : (i.telefone ?? "")}</td>
                    <td>{i.ausente ? "AUSENTE" : "Presente"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section>
          <h2 className="font-semibold text-sm mb-1">Distribuição</h2>
          {distribuicao.length === 0 ? <p className="text-xs text-slate-600">—</p> : (
            <table className="print-table">
              <thead><tr><th>Viatura</th><th>Equipe</th><th>Local</th></tr></thead>
              <tbody>
                {distribuicao.map((d, idx) => (
                  <tr key={idx}><td>{d.viatura}</td><td>{d.equipe}</td><td>{d.local}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section>
          <h2 className="font-semibold text-sm mb-1">Histórico</h2>
          <div className="border border-slate-400 p-2 text-xs whitespace-pre-wrap">{relatorio.historico || "—"}</div>
        </section>

        {relatorio.observacoes ? (
          <section>
            <h2 className="font-semibold text-sm mb-1">Observações</h2>
            <div className="border border-slate-400 p-2 text-xs whitespace-pre-wrap">{relatorio.observacoes}</div>
          </section>
        ) : null}

        <section>
          <h2 className="font-semibold text-sm mb-1">Responsáveis</h2>
          <table className="print-table">
            <tbody>
              <tr><th>Chefe de Escala</th><td>{relatorio.chefe_escala_posto} {relatorio.chefe_escala_nome}</td></tr>
              <tr><th>Coordenador</th><td>{relatorio.coordenador_posto} {relatorio.coordenador_nome}</td></tr>
              {autor ? (
                <tr><th>Enviado por</th><td>{autor.posto_graduacao} {autor.nome} {autor.re ? `(RE ${autor.re})` : ""}</td></tr>
              ) : null}
            </tbody>
          </table>
        </section>

        <footer className="text-[10px] text-slate-500 pt-4 border-t">
          Impresso em {new Date().toLocaleString("pt-BR")} • Portal DEJEM/Delegada
        </footer>
      </div>
    </div>
  );
}
