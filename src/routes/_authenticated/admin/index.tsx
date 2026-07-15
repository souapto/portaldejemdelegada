import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CalendarDays,
  CalendarRange,
  Clock,
  FileStack,
  Layers,
  Loader2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/admin/stat-card";
import { getAdminStats, getAdminEstatisticas } from "@/lib/admin.functions";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  LineChart,
  Line,
} from "recharts";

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
  const estatFn = useServerFn(getAdminEstatisticas);
  const { data, isLoading } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: () => statsFn(),
    staleTime: 30_000,
  });
  const { data: estat, isLoading: loadingEstat } = useQuery({
    queryKey: ["admin-estatisticas", "dashboard"],
    queryFn: () => estatFn({ data: {} }),
    staleTime: 60_000,
  });

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-1 sm:px-0">
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-2xl border border-border/40 p-6 text-primary-foreground shadow-[var(--shadow-elegant)] sm:p-8"
        style={{ background: "var(--gradient-hero)" }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full opacity-30 blur-3xl"
          style={{ background: "var(--primary-glow)" }}
        />
        <div className="relative grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 sm:flex sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" />
              Painel Administrativo
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl md:text-4xl">
              Bem-vindo(a) ao Portal DEJEM
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-white/80 sm:text-base">
              Visão geral e consulta somente-leitura de todos os relatórios de
              serviço enviados pelo efetivo.
            </p>
          </div>
          <Button
            asChild
            size="lg"
            variant="secondary"
            className="shrink-0 shadow-lg"
          >
            <Link to="/admin/relatorios">
              <FileStack className="h-4 w-4" />
              <span className="ml-1 hidden sm:inline">Consultar relatórios</span>
              <span className="ml-1 sm:hidden">Ver</span>
              <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </motion.section>

      {/* Stats */}
      <section>
        <div className="mb-3 flex items-center gap-2 px-1">
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Indicadores
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Hoje" value={data?.hoje ?? 0} loading={isLoading} icon={Clock} accent="primary" index={0} />
          <StatCard label="7 dias" value={data?.semana ?? 0} loading={isLoading} icon={CalendarDays} accent="primary" index={1} />
          <StatCard label="Mês atual" value={data?.mes ?? 0} loading={isLoading} icon={CalendarRange} accent="primary" index={2} />
          <StatCard label="Total geral" value={data?.total ?? 0} loading={isLoading} icon={Layers} accent="default" index={3} />
          <StatCard label="DEJEM" value={data?.djem ?? 0} loading={isLoading} icon={ShieldCheck} accent="success" index={4} />
          <StatCard label="Delegada" value={data?.delegada ?? 0} loading={isLoading} icon={ShieldCheck} accent="warn" index={5} />
        </div>
      </section>

      {/* Últimos relatórios */}
      <Card className="border-border/60 shadow-[var(--shadow-card)]">
        <CardHeader className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:flex sm:items-center sm:justify-between">
          <div className="min-w-0">
            <CardTitle className="font-display text-base sm:text-lg">
              Últimos relatórios recebidos
            </CardTitle>
            <CardDescription>Cinco registros mais recentes.</CardDescription>
          </div>
          <Button asChild size="sm" variant="ghost" className="shrink-0">
            <Link to="/admin/relatorios">
              Ver todos
              <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
              Carregando…
            </div>
          ) : !data?.ultimos.length ? (
            <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              Nenhum relatório recebido ainda.
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {data.ultimos.map((r, i) => (
                <motion.li
                  key={r.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05, duration: 0.3 }}
                  className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 sm:flex sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Badge
                      variant={r.tipo_servico === "DEJEM" ? "default" : "secondary"}
                      className="shrink-0"
                    >
                      {r.tipo_servico}
                    </Badge>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 text-sm font-medium">
                        {r.protocolo ? (
                          <span className="font-mono text-xs text-primary font-semibold">
                            {r.protocolo}
                          </span>
                        ) : null}
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {r.codigo_relatorio}
                        </span>
                        <span className="truncate">{r.opm}</span>
                      </div>
                      <div className="mt-0.5 truncate text-xs text-muted-foreground">
                        {r.chefe_escala_posto} {r.chefe_escala_nome} · {fmtDate(r.enviado_em)}
                      </div>
                    </div>
                  </div>
                  <Button asChild size="sm" variant="outline" className="shrink-0">
                    <Link to="/admin/relatorios/$id" params={{ id: r.id }}>
                      <span className="hidden sm:inline">Ver detalhes</span>
                      <ArrowRight className="h-4 w-4 sm:ml-1" />
                    </Link>
                  </Button>
                </motion.li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Gráficos */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="border-border/60 shadow-[var(--shadow-card)]">
          <CardHeader>
            <CardTitle className="font-display text-base sm:text-lg">Volume por mês</CardTitle>
            <CardDescription>DEJEM x DELEGADA ao longo do tempo.</CardDescription>
          </CardHeader>
          <CardContent>
            {loadingEstat ? (
              <div className="flex h-[260px] items-center justify-center text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando…
              </div>
            ) : !estat?.seriePorMes?.length ? (
              <div className="flex h-[260px] items-center justify-center text-sm text-muted-foreground">
                Sem dados suficientes ainda.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={estat.seriePorMes} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="mes" fontSize={11} />
                  <YAxis fontSize={11} allowDecimals={false} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="DEJEM" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="DELEGADA" stroke="hsl(38 92% 50%)" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-[var(--shadow-card)]">
          <CardHeader>
            <CardTitle className="font-display text-base sm:text-lg">Top 10 OPMs</CardTitle>
            <CardDescription>Unidades com mais relatórios recebidos.</CardDescription>
          </CardHeader>
          <CardContent>
            {loadingEstat ? (
              <div className="flex h-[260px] items-center justify-center text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando…
              </div>
            ) : !estat?.topOpm?.length ? (
              <div className="flex h-[260px] items-center justify-center text-sm text-muted-foreground">
                Sem dados suficientes ainda.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={estat.topOpm} layout="vertical" margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis type="number" fontSize={11} allowDecimals={false} />
                  <YAxis type="category" dataKey="opm" fontSize={11} width={110} />
                  <Tooltip />
                  <Bar dataKey="total" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
