import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  CalendarRange,
  Clock,
  FileStack,
  Layers,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/admin/stat-card";
import { getAdminStats } from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: AdminDashboard,
});

function fmtDate(v?: string | null) {
  if (!v) return "—";
  try {
    return new Date(v).toLocaleString("pt-BR");
  } catch {
    return v;
  }
}

function AdminDashboard() {
  const statsFn = useServerFn(getAdminStats);
  const { data, isLoading } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: () => statsFn(),
    staleTime: 30_000,
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Painel Administrativo</h2>
          <p className="text-muted-foreground text-sm mt-1">
            Visão geral e consulta dos relatórios enviados. Acesso somente-leitura.
          </p>
        </div>
        <Button asChild>
          <Link to="/admin/relatorios">
            <FileStack className="h-4 w-4" />
            <span className="ml-1">Consultar relatórios</span>
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        <StatCard label="Hoje" value={data?.hoje ?? 0} loading={isLoading} icon={Clock} accent="primary" />
        <StatCard label="Últimos 7 dias" value={data?.semana ?? 0} loading={isLoading} icon={CalendarDays} accent="primary" />
        <StatCard label="Mês atual" value={data?.mes ?? 0} loading={isLoading} icon={CalendarRange} accent="primary" />
        <StatCard label="Total geral" value={data?.total ?? 0} loading={isLoading} icon={Layers} accent="default" />
        <StatCard label="DJEM" value={data?.djem ?? 0} loading={isLoading} icon={ShieldCheck} accent="success" />
        <StatCard label="Atividade Delegada" value={data?.delegada ?? 0} loading={isLoading} icon={ShieldCheck} accent="warn" />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Últimos relatórios recebidos</CardTitle>
            <CardDescription>Cinco registros mais recentes.</CardDescription>
          </div>
          <Button asChild size="sm" variant="ghost">
            <Link to="/admin/relatorios">Ver todos</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-6 text-center text-muted-foreground text-sm">
              <Loader2 className="inline h-4 w-4 animate-spin mr-2" />
              Carregando…
            </div>
          ) : !data?.ultimos.length ? (
            <div className="py-6 text-center text-muted-foreground text-sm">
              Nenhum relatório recebido ainda.
            </div>
          ) : (
            <ul className="divide-y">
              {data.ultimos.map((r) => (
                <li key={r.id} className="py-3 flex items-center gap-3">
                  <Badge variant={r.tipo_servico === "DJEM" ? "default" : "secondary"}>
                    {r.tipo_servico}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">
                      <span className="font-mono text-xs mr-2">{r.codigo_relatorio}</span>
                      {r.opm}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      {r.chefe_escala_posto} {r.chefe_escala_nome} • Enviado {fmtDate(r.enviado_em)}
                    </div>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link to="/admin/relatorios/$id" params={{ id: r.id }}>
                      Ver detalhes
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card className="border-dashed">
        <CardContent className="py-6 text-sm text-muted-foreground">
          Em breve: gráficos e indicadores operacionais (volume por período, por OPM,
          efetivo empregado). A estrutura atual já está preparada para receber essas
          visualizações sem reescrever o painel.
        </CardContent>
      </Card>
    </div>
  );
}
