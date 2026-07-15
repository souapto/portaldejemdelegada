import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { FileText, FilePlus2, Search, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { listarMeusRelatorios, getRelatorioPdfSignedUrl } from "@/lib/relatorio.functions";

export const Route = createFileRoute("/_authenticated/app/meus-relatorios")({
  ssr: false,
  component: MeusRelatorios,
});

function fmtDate(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function MeusRelatorios() {
  const listar = useServerFn(listarMeusRelatorios);
  const getUrl = useServerFn(getRelatorioPdfSignedUrl);
  const [busca, setBusca] = useState("");
  const [baixando, setBaixando] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["meus-relatorios"],
    queryFn: () => listar(),
  });

  const filtrados = useMemo(() => {
    const s = busca.trim().toLowerCase();
    const list = data?.relatorios ?? [];
    if (!s) return list;
    return list.filter((r) =>
      [r.protocolo, r.codigo_relatorio, r.opm, r.tipo_servico, r.dejem_subtipo]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(s)),
    );
  }, [data, busca]);

  async function baixar(codigo: string | null) {
    if (!codigo) return;
    setBaixando(codigo);
    try {
      const { signed_url } = await getUrl({ data: { codigo } });
      window.open(signed_url, "_blank", "noopener");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao gerar link do PDF");
    } finally {
      setBaixando(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">
            Meus relatórios
          </h1>
          <p className="text-sm text-muted-foreground">
            Histórico de relatórios que você enviou.
          </p>
        </div>
        <Button asChild>
          <Link to="/novo-relatorio">
            <FilePlus2 className="h-4 w-4 mr-2" />
            Novo relatório
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle className="text-base">
            {isLoading ? "Carregando…" : `${filtrados.length} relatório(s)`}
          </CardTitle>
          <div className="relative w-full max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por protocolo, OPM…"
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : filtrados.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <FileText className="mx-auto h-10 w-10 opacity-40 mb-3" />
              <p className="text-sm">
                {busca ? "Nenhum resultado para essa busca." : "Você ainda não enviou nenhum relatório."}
              </p>
              {!busca && (
                <Button asChild variant="outline" className="mt-4">
                  <Link to="/novo-relatorio">Enviar meu primeiro</Link>
                </Button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {filtrados.map((r) => (
                <li key={r.id} className="py-3 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={r.tipo_servico === "DEJEM" ? "default" : "secondary"}>
                        {r.tipo_servico}
                        {r.dejem_subtipo ? ` · ${r.dejem_subtipo}` : ""}
                      </Badge>
                      <span className="font-mono text-xs text-muted-foreground">
                        {r.protocolo}
                      </span>
                    </div>
                    <div className="mt-1 text-sm">
                      <span className="font-medium">{r.opm || "—"}</span>
                      <span className="text-muted-foreground"> · {r.data_servico || "—"} · {r.hora_inicio}–{r.hora_termino}</span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Enviado em {fmtDate(r.enviado_em ?? r.criado_em)} · Efetivo {r.total_efetivo ?? 0}
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => baixar(r.codigo_relatorio)}
                    disabled={baixando === r.codigo_relatorio}
                  >
                    {baixando === r.codigo_relatorio ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4 mr-2" />
                    )}
                    PDF
                  </Button>
                  <Button asChild variant="ghost" size="sm">
                    <Link
                      to="/consulta/$protocolo"
                      params={{ protocolo: r.protocolo ?? "" }}
                    >
                      Ver
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
