import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, FileText, Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { consultarPorProtocolo } from "@/lib/relatorio.functions";
import { getConfiguracaoUnidade } from "@/lib/unidade.functions";
import { useUnidade, defaultUnidade } from "@/hooks/use-unidade";

export const Route = createFileRoute("/consulta/$protocolo")({
  ssr: false,
  loader: async () => {
    try {
      const config = await getConfiguracaoUnidade({ data: {} });
      return { unidade: config ? { ...defaultUnidade, ...config } : defaultUnidade };
    } catch {
      return { unidade: defaultUnidade };
    }
  },
  head: ({ params, loaderData }) => {
    const unidade = loaderData?.unidade ?? defaultUnidade;
    return {
      meta: [
        { title: `Consulta ${params.protocolo} — ${unidade.nome_portal}` },
        { name: "description", content: unidade.descricao },
        { name: "robots", content: "noindex,nofollow" },
      ],
    };
  },
  component: ConsultaPage,
});

function fmtDate(v?: string | null) {
  if (!v) return "—";
  try {
    return new Date(v).toLocaleString("pt-BR");
  } catch {
    return v;
  }
}
function fmtDateOnly(v?: string | null) {
  if (!v) return "—";
  return v.split("T")[0].split("-").reverse().join("/");
}
function fmtHora(v?: string | null) {
  if (!v) return "—";
  return v.slice(0, 5);
}

function ConsultaPage() {
  const { protocolo } = Route.useParams();
  const { data: unidade } = useUnidade();
  const { data, isLoading, error } = useQuery({
    queryKey: ["consulta", protocolo],
    queryFn: () => consultarPorProtocolo({ data: { protocolo } }),
    staleTime: 60_000,
  });

  const rel = data?.relatorio;
  const portalTitle = unidade?.nome_portal || "Portal DEJEM/Delegada";

  return (
    <div className="min-h-screen bg-muted/30 py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
            <FileText className="h-4 w-4" />
            {portalTitle} — PMESP
          </div>
          <h1 className="text-2xl font-bold">Verificação de Autenticidade</h1>
          <p className="text-sm text-muted-foreground">
            Confira abaixo os dados essenciais do relatório identificado pelo protocolo.
          </p>
        </div>

        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-mono break-all">
              {protocolo}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="py-10 text-center text-muted-foreground">
                <Loader2 className="inline h-5 w-5 animate-spin mr-2" /> Consultando…
              </div>
            ) : error ? (
              <div className="py-10 text-center text-destructive text-sm">
                {(error as Error).message}
              </div>
            ) : !rel ? (
              <div className="py-10 text-center space-y-2">
                <ShieldAlert className="mx-auto h-10 w-10 text-destructive" />
                <p className="text-sm font-medium">Protocolo não encontrado</p>
                <p className="text-xs text-muted-foreground">
                  Verifique o código ou entre em contato com a administração.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-center gap-2 text-emerald-700 dark:text-emerald-500 text-sm font-medium">
                  <CheckCircle2 className="h-5 w-5" /> Documento autêntico
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <Info label="Tipo" value={<Badge>{rel.tipo_servico}</Badge>} />
                  <Info label="Nº Escala" value={rel.numero_escala} />
                  <Info label="Código" value={<span className="font-mono text-xs">{rel.codigo_relatorio}</span>} />
                  <Info label="OPM" value={rel.opm} />
                  <Info label="Data" value={fmtDateOnly(rel.data_servico)} />
                  <Info label="Horário" value={`${fmtHora(rel.hora_inicio)} – ${fmtHora(rel.hora_termino)}`} />
                  <Info label="Efetivo total" value={String(rel.total_efetivo ?? 0)} />
                  <Info
                    label="Chefe de Escala"
                    value={`${rel.chefe_escala_posto ?? ""} ${rel.chefe_escala_nome ?? ""}`.trim()}
                  />
                  <Info label="Enviado em" value={fmtDate(rel.enviado_em)} />
                </div>
                {(rel as { pdf_sha256?: string | null; pdf_versao?: number | null }).pdf_sha256 ? (
                  <div className="rounded-md border bg-muted/40 p-3 text-xs space-y-1">
                    <div className="flex items-center gap-2 font-medium text-foreground">
                      <ShieldCheck className="h-4 w-4 text-primary" />
                      Impressão digital do PDF (SHA-256)
                      {(rel as { pdf_versao?: number | null }).pdf_versao &&
                      ((rel as { pdf_versao?: number | null }).pdf_versao ?? 1) > 1 ? (
                        <Badge className="bg-amber-500 hover:bg-amber-500 text-white text-[10px]">
                          Regerado (v{(rel as { pdf_versao?: number | null }).pdf_versao})
                        </Badge>
                      ) : null}
                    </div>
                    <div className="font-mono text-[10px] break-all text-muted-foreground">
                      {(rel as { pdf_sha256?: string | null }).pdf_sha256}
                    </div>
                    <p className="text-muted-foreground">
                      Se o SHA-256 do arquivo em mãos for igual a este valor, o PDF não foi
                      modificado.
                    </p>
                  </div>
                ) : null}
                <div className="rounded-md border bg-primary/5 p-3 text-xs text-muted-foreground flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <span>
                    Estes dados são exibidos apenas para verificação institucional
                    de autenticidade. O conteúdo completo do relatório é restrito.
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="text-center">
          <Button asChild variant="ghost" size="sm">
            <Link to="/">Voltar ao portal</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="font-medium mt-0.5">{value || "—"}</div>
    </div>
  );
}
