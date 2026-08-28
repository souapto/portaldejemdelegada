import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useMemo } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Building2,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  Clock,
  FileStack,
  FolderTree,
  Layers,
  Loader2,
  MapPin,
  ShieldCheck,
  Tags,
  TrendingUp,
  Users,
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
import { listarUnidades } from "@/lib/unidade.functions";
import { AdminQuickNav, type QuickNavItem } from "@/components/admin/admin-quick-nav";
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
  AreaChart,
  Area,
} from "recharts";
import { RELATORIOS_SEARCH_DEFAULTS } from "./relatorios.index";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: AdminDashboard,
});

function relTime(v?: string | null) {
  if (!v) return "—";
  try {
    const d = new Date(v);
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return "agora mesmo";
    if (diff < 3600) return `há ${Math.floor(diff / 60)} min`;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const y = new Date(today); y.setDate(y.getDate() - 1);
    const hh = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    if (d >= today) return `hoje, ${hh}`;
    if (d >= y) return `ontem, ${hh}`;
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) + ` · ${hh}`;
  } catch {
    return v;
  }
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

function fmtToday() {
  return new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

const quickNavItems: QuickNavItem[] = [
  {
    title: "Relatórios Recebidos",
    url: "/admin/relatorios",
    icon: FileStack,
    description: "Consulte, filtre e gerencie os relatórios de serviço enviados.",
    accent: "navy",
  },
  {
    title: "Escalas Importadas",
    url: "/admin/escalas",
    icon: CalendarClock,
    description: "Gerencie as escalas atuais e anteriores importadas no sistema.",
    accent: "slate",
  },
  {
    title: "Grupos de Escalas",
    url: "/admin/escala-grupos",
    icon: FolderTree,
    description: "Organize escalas em grupos para facilitar a publicação.",
    accent: "steel",
  },
  {
    title: "Tipos de Serviço",
    url: "/admin/dejem-subtipos",
    icon: Tags,
    description: "Configure os tipos e subtipos de serviço disponíveis.",
    accent: "navy",
  },
  {
    title: "Estatísticas e Indicadores",
    url: "/admin/estatisticas",
    icon: BarChart3,
    description: "Visualize indicadores, gráficos e rankings de produtividade.",
    accent: "slate",
  },
  {
    title: "Administradores",
    url: "/admin/usuarios",
    icon: Users,
    description: "Crie e administre contas de administradores do sistema.",
    accent: "navy",
  },
  {
    title: "Locais de Emprego (CPP)",
    url: "/admin/cpp-locais",
    icon: MapPin,
    description: "Cadastre e edite os locais CPP disponíveis por tipo de serviço.",
    accent: "slate",
  },
  {
    title: "Documentos CPP",
    url: "/admin/cpp",
    icon: Layers,
    description: "Cadastre PDFs de CPP por grupo (DEJEM e DELEGADA) com nome e horário.",
    accent: "steel",
  },
  {
    title: "Tutorial do Painel",
    url: "/admin/tutorial",
    icon: BookOpen,
    description: "Guia rápido, em linguagem simples, de todas as funções do painel.",
    accent: "navy",
  },
];

const unidadesNavItem: QuickNavItem = {
  title: "Unidades (Batalhões)",
  url: "/admin/unidades",
  icon: Building2,
  description: "Cadastre e ative outras unidades atendidas pelo portal.",
  accent: "navy",
};

function AdminDashboard() {
  const listarUnidadesFn = useServerFn(listarUnidades);
  const { data: unidadesData } = useQuery({
    queryKey: ["admin-unidades", "acesso"],
    queryFn: () => listarUnidadesFn({}),
    retry: false,
    staleTime: 5 * 60_000,
  });
  const navItems = unidadesData?.superAdmin
    ? [...quickNavItems, unidadesNavItem]
    : quickNavItems;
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

  // Sparkline dos últimos 6 meses (do payload de estatísticas)
  const sparkData = useMemo(() => {
    const s = estat?.seriePorMes ?? [];
    return s.slice(-6).map((r) => ({
      mes: r.mes,
      total: (r.DEJEM ?? 0) + (r.DELEGADA ?? 0),
    }));
  }, [estat?.seriePorMes]);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-1 sm:px-0">
      {/* Cabeçalho enxuto */}
      <motion.section
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4"
      >
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {fmtToday()}
          </p>
          <h1 className="mt-1 font-admin-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            {greeting()}, Administrador
          </h1>
          <p className="mt-1 max-w-2xl font-admin-body text-sm text-muted-foreground">
            Visão consolidada dos relatórios de serviço enviados pelo efetivo.
          </p>
        </div>
        <Button asChild size="lg" className="shrink-0 shadow-[var(--shadow-elegant)]">
          <Link to="/admin/relatorios" search={RELATORIOS_SEARCH_DEFAULTS}>
            <FileStack className="h-4 w-4" />
            <span className="ml-1 hidden sm:inline">Ver relatórios</span>
            <ArrowRight className="ml-1 h-4 w-4" />
          </Link>
        </Button>
      </motion.section>

      {/* Navegação em blocos grandes */}
      <AdminQuickNav items={navItems} />

      {/* Bento de KPIs */}
      <section>
        <div className="mb-3 flex items-center gap-2 px-1">
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
          <h2 className="admin-section-title text-muted-foreground">
            Indicadores
          </h2>
        </div>

        <div className="grid grid-cols-6 gap-3">
          {/* KPI hero: HOJE (col-span 2 rows 2) */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="col-span-6 md:col-span-3 xl:col-span-2 xl:row-span-2"
          >
            <Card className="relative h-full overflow-hidden border-transparent p-6 text-primary-foreground shadow-admin-card"
              style={{ background: "var(--gradient-hero)" }}
            >
              <div
                aria-hidden
                className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full opacity-30 blur-3xl"
                style={{ background: "var(--primary-glow)" }}
              />
              <div className="relative flex h-full flex-col justify-between gap-6">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] backdrop-blur-sm">
                    <Clock className="h-3.5 w-3.5" /> Hoje
                  </div>
                  <div className="mt-6 font-admin-display text-6xl font-bold tabular-nums leading-none tracking-tight sm:text-7xl">
                    {isLoading ? (
                      <Loader2 className="h-12 w-12 animate-spin opacity-80" />
                    ) : (
                      data?.hoje ?? 0
                    )}
                  </div>
                  <div className="mt-3 text-sm text-white/85">
                    relatórios recebidos até agora
                  </div>
                </div>
                <Button
                  asChild
                  variant="secondary"
                  size="sm"
                  className="w-fit"
                >
                  <Link to="/admin/relatorios" search={RELATORIOS_SEARCH_DEFAULTS}>
                    Abrir consulta
                    <ArrowUpRight className="ml-1 h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </Card>
          </motion.div>

          {/* Coluna secundária de KPIs */}
          <div className="col-span-6 grid grid-cols-2 gap-3 md:col-span-3 xl:col-span-4 xl:grid-cols-4">
            <StatCard label="7 dias" value={data?.semana ?? 0} loading={isLoading} icon={CalendarDays} accent="primary" index={1} />
            <StatCard label="Mês atual" value={data?.mes ?? 0} loading={isLoading} icon={CalendarRange} accent="primary" index={2} />
            <StatCard label="DEJEM" value={data?.djem ?? 0} loading={isLoading} icon={ShieldCheck} accent="success" index={4} />
            <StatCard label="Delegada" value={data?.delegada ?? 0} loading={isLoading} icon={ShieldCheck} accent="warn" index={5} />

            {/* Sparkline: total geral com tendência */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.24 }}
              className="col-span-2 xl:col-span-4"
            >
              <Card className="relative overflow-hidden admin-card p-5 shadow-admin-card">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      Total acumulado
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="font-admin-display text-3xl font-bold tabular-nums leading-none tracking-tight sm:text-4xl">
                        {isLoading ? (
                          <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
                        ) : (
                          data?.total ?? 0
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                        <Layers className="h-3.5 w-3.5" /> desde o início
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      Últimos 6 meses de volume total (DEJEM + Delegada).
                    </div>
                  </div>
                  <div className="h-16 w-40 shrink-0 sm:w-56">
                    {sparkData.length ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={sparkData} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                          <defs>
                            <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.35} />
                              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <Area
                            type="monotone"
                            dataKey="total"
                            stroke="var(--color-primary)"
                            strokeWidth={2}
                            fill="url(#sparkFill)"
                            isAnimationActive={false}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="grid h-full place-items-center text-[11px] text-muted-foreground">
                        sem dados
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Últimos relatórios */}
      <Card className="admin-card shadow-admin-card">
        <CardHeader className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:flex sm:items-center sm:justify-between">
          <div className="min-w-0">
            <CardTitle className="font-admin-display text-base sm:text-lg">
              Últimos relatórios recebidos
            </CardTitle>
            <CardDescription>Cinco registros mais recentes.</CardDescription>
          </div>
          <Button asChild size="sm" variant="ghost" className="shrink-0">
            <Link to="/admin/relatorios" search={RELATORIOS_SEARCH_DEFAULTS}>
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
                >
                  <Link
                    to="/admin/relatorios/$id"
                    params={{ id: r.id }}
                    className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg py-3 px-2 -mx-2 transition-colors hover:bg-muted/50 sm:flex sm:items-center"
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
                            <span className="font-mono text-xs font-semibold text-primary">
                              {r.protocolo}
                            </span>
                          ) : null}
                          <span className="truncate">{r.opm}</span>
                        </div>
                        <div className="mt-0.5 truncate text-xs text-muted-foreground">
                          {r.chefe_escala_posto} {r.chefe_escala_nome} · <span className="tabular-nums">{relTime(r.enviado_em)}</span>
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                  </Link>
                </motion.li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Gráficos */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="admin-card shadow-admin-card lg:col-span-3">
          <CardHeader>
            <CardTitle className="font-admin-display text-base sm:text-lg">Volume por mês</CardTitle>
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
                  <Line type="monotone" dataKey="DEJEM" stroke="var(--color-primary)" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="DELEGADA" stroke="var(--color-warning)" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="admin-card shadow-admin-card lg:col-span-2">
          <CardHeader>
            <CardTitle className="font-admin-display text-base sm:text-lg">Top 10 OPMs</CardTitle>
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
                  <Bar dataKey="total" fill="var(--color-primary)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
