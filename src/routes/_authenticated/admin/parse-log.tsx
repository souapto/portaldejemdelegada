import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { listarParseLogsAdmin, marcarParseLogRevisado } from "@/lib/parse-log.functions";

export const Route = createFileRoute("/_authenticated/admin/parse-log")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Escalas com parse incompleto" },
      { name: "description", content: "Auditoria de extração automática de policiais de escalas em PDF." },
    ],
  }),
  component: ParseLogPage,
});

function ParseLogPage() {
  const listFn = useServerFn(listarParseLogsAdmin);
  const markFn = useServerFn(marcarParseLogRevisado);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-parse-log"],
    queryFn: () => listFn({ data: { somenteNaoRevisados: true, limit: 200 } }),
  });

  const mutation = useMutation({
    mutationFn: (id: string) => markFn({ data: { id, revisado: true } }),
    onSuccess: () => {
      toast.success("Marcado como revisado");
      qc.invalidateQueries({ queryKey: ["admin-parse-log"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 font-admin-body">
      <header className="border-b border-border/60 pb-5">
        <div className="admin-section-title">Operacional</div>
        <h1 className="mt-1 font-admin-display text-3xl font-bold tracking-tight">Escalas com parse incompleto</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Escalas em que a extração automática divergiu da quantidade declarada no PDF ou falhou.
          Revise manualmente e marque como visto.
        </p>
      </header>

      <Card className="admin-card shadow-admin-card border-border/60">
        <CardHeader>
          <CardTitle className="font-admin-display text-base sm:text-lg">Pendentes de revisão</CardTitle>
          <CardDescription>
            Ordenado por mais recentes. Registros marcados como revisados somem desta lista.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Carregando…
            </div>
          ) : !data?.logs.length ? (
            <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              Nenhum problema de parse pendente. 🎉
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {data.logs.map((l) => (
                <li key={l.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {l.status === "falha" ? (
                        <Badge variant="destructive" className="gap-1">
                          <XCircle className="h-3 w-3" /> Falha total
                        </Badge>
                      ) : (
                        <Badge className="gap-1 bg-amber-500 text-white hover:bg-amber-500">
                          <AlertTriangle className="h-3 w-3" /> Incompleto
                        </Badge>
                      )}
                      <span className="font-mono text-sm font-semibold">{l.codigo ?? "—"}</span>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {new Date(l.created_at).toLocaleString("pt-BR")}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-sm text-muted-foreground">
                      {l.arquivo_nome ?? "arquivo desconhecido"}
                    </div>
                    <div className="mt-1 text-xs">
                      Esperado:{" "}
                      <span className="font-mono font-semibold">
                        {l.quantidade_esperada ?? "?"}
                      </span>{" "}
                      · Extraído:{" "}
                      <span className="font-mono font-semibold">{l.quantidade_extraida}</span>
                    </div>
                    {l.detalhes ? (
                      <details className="mt-1 text-xs text-muted-foreground">
                        <summary className="cursor-pointer">Detalhes</summary>
                        <pre className="mt-1 overflow-x-auto rounded bg-muted/50 p-2 text-[11px]">
                          {JSON.stringify(l.detalhes, null, 2)}
                        </pre>
                      </details>
                    ) : null}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={mutation.isPending}
                    onClick={() => mutation.mutate(l.id)}
                  >
                    <CheckCircle2 className="mr-1 h-4 w-4" /> Marcar revisado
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
