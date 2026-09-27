import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CalendarRange,
  Clock,
  FileStack,
  Inbox,
  Layers,
  Loader2,
  MapPin,
  ShieldCheck,
  TrendingUp,
  type LucideIcon,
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
import { adminNavGroupsCompletos, ADMIN_NAV_DESCRICOES, ADMIN_CONFIG_HUB } from "@/lib/admin-nav";
import { cn } from "@/lib/utils";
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
  head: () => ({
    meta: [
      { title: "Visão Geral | Administração" },
      { name: "description", content: "Acompanhe pendências, relatórios e acessos administrativos do portal." },
      { property: "og:title", content: "Visão Geral | Administração" },
      { property: "og:description", content: "Acompanhe pendências, relatórios e acessos administrativos do portal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context: { queryClient } }) => {
    void queryClient.prefetchQuery({
      queryKey: ["admin-stats"],
      queryFn: () => getAdminStats(),
      staleTime: 30_000,
    });
    void queryClient.prefetchQuery({
      queryKey: ["admin-estatisticas", "dashboard"],
      queryFn: () => getAdminEstatisticas({ data: {} }),
      staleTime: 60_000,
    });
  },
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

function hojeEmSaoPaulo() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function AtencaoCard({
  titulo,
  valor,
  descricao,
  icone: Icone,
  tom,
  to,
  search,
  loading,
}: {
  titulo: string;
  valor: number;
  descricao: string;
  icone: LucideIcon;
  tom: "primary" | "warn";
  to: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  search: any;
  loading?: boolean;
}) {
  const ativo = valor > 0;
  return (
    <Link to={to} search={search} className="group block">
      <Card
        className={cn(
          "admin-card flex h-full items-center gap-4 p-6 shadow-admin-card transition-all",
          "hover:-translate-y-0.5 hover:shadow-admin-hover",
          ativo && tom === "warn" && "border-warning/40",
          ativo && tom === "primary" && "border-primary/40",
        )}
      >
        <div
          className={cn(
            "grid h-14 w-14 shrink-0 place-items-center rounded-2xl",
            tom === "warn" ? "bg-warning/15 text-warning" : "bg-primary/10 text-primary",
          )}
        >
          <Icone className="h-7 w-7" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="font-admin-display text-4xl font-bold tabular-nums leading-none">
              {loading ? <Loader2 className="h-7 w-7 animate-spin" /> : valor}
            </span>
          </div>
          <p className="mt-1 text-sm font-semibold leading-tight">{titulo}</p>
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{descricao}</p>
        </div>
        <ArrowUpRight className="h-5 w-5 shrink-0 text-muted-foreground/50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </Card>
    </Link>
  );
}

const ACENTOS = ["navy", "slate", "steel"] as const;


function toQuickNav(items: { title: string; url: string; icon: LucideIcon }[]): QuickNavItem[] {
  return items.map((item, i) => ({
    title: item.title,
    url: item.url,
    icon: item.icon,
    description: ADMIN_NAV_DESCRICOES[item.url] ?? "",
    accent: ACENTOS[i % ACENTOS.length],
  }));
}

function AdminDashboard() {
  const listarUnidadesFn = useServerFn(listarUnidades);
  const { data: unidadesData } = useQuery({
    queryKey: ["admin-unidades", "acesso"],
    queryFn: () => listarUnidadesFn({}),
    retry: false,
    staleTime: 5 * 60_000,
  });
  const grupos = adminNavGroupsCompletos(!!unidadesData?.superAdmin);
  // A Visão Geral mostra apenas os destinos do dia a dia + o hub de Configurações;
  // os cadastros ficam agrupados dentro de /admin/config.
  const secoes = [
    {
      label: "Ir para",
      items: toQuickNav([
        ...(grupos.find((g) => g.label === "Operação")?.items ?? []).filter(
          (i) => i.url !== "/admin",
        ),
        ADMIN_CONFIG_HUB,
      ]),
    },
  ];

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
    <div className="mx-auto w-full max-w-7xl space-y-8 px-1 font-admin-body sm:px-0">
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
          <h1 className="mt-1 font-admin-display text-3xl font-bold leading-tight sm:text-4xl">
            Painel Administrativo
          </h1>
          <p className="mt-1 max-w-2xl font-admin-body text-sm text-muted-foreground">
            {greeting()}. Escolha abaixo o que você precisa fazer hoje.
          </p>
        </div>
        <Button asChild size="lg" className="shrink-0 shadow-[var(--shadow-elegant)]">
          <Link to="/admin/relatorios" search={RELATORIOS_SEARCH_DEFAULTS}>
            <FileStack className="h-4 w-4" />
            <span className="ml-1">Ver relatórios</span>
            <ArrowRight className="ml-1 h-4 w-4" />
          </Link>
        </Button>
      </motion.section>

      {/* Central do dia */}
      <section>
        <div className="mb-3 flex items-center gap-2 px-1">
          <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          <h2 className="admin-section-title text-muted-foreground">O que precisa da sua atenção hoje</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <AtencaoCard
          titulo="Relatórios ainda não baixados"
          valor={data?.atencao?.naoBaixados ?? 0}
          descricao="Registros novos que nenhum administrador baixou até agora."
          icone={Inbox}
          tom="primary"
          to="/admin/relatorios"
          search={{ ...RELATORIOS_SEARCH_DEFAULTS, dl: "novos" as const }}
          loading={isLoading}
        />
        <AtencaoCard
          titulo="Relatórios com data suspeita"
          valor={data?.atencao?.dataSuspeita ?? 0}
          descricao="Data do serviço com mais de 7 dias de atraso — confira antes de arquivar."
          icone={AlertTriangle}
          tom="warn"
          to="/admin/relatorios"
          search={{ ...RELATORIOS_SEARCH_DEFAULTS, suspeita: true }}
          loading={isLoading}
        />
        <AtencaoCard
          titulo="Relatórios recebidos hoje"
          valor={data?.hoje ?? 0}
          descricao="Enviados pelo efetivo desde a meia-noite. Clique para abrir a consulta."
          icone={Clock}
          tom="primary"
          to="/admin/relatorios"
          search={{
            ...RELATORIOS_SEARCH_DEFAULTS,
            periodo: "HOJE",
            di: hojeEmSaoPaulo(),
            df: hojeEmSaoPaulo(),
          }}
          loading={isLoading}
        />
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center gap-2 px-1">
          <Layers className="h-4 w-4 text-muted-foreground" />
          <h2 className="admin-section-title text-muted-foreground">Gestão prioritária</h2>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="admin-card border-primary/20 p-5 shadow-admin-card">
            <div className="flex items-start gap-4">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
                <Layers className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-admin-display text-xl font-bold">Documentos CPP</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  Publique os PDFs que o policial abre no botão Ver CPP. Ao criar um documento, o mesmo nome também vira um local para a equipe.
                </p>
                <Button asChild className="mt-4 w-full sm:w-auto">
                  <Link to="/admin/cpp">Gerenciar documentos CPP <ArrowRight className="ml-1 h-4 w-4" /></Link>
                </Button>
              </div>
            </div>
          </Card>
          <Card className="admin-card border-success/25 p-5 shadow-admin-card">
            <div className="flex items-start gap-4">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-success text-success-foreground">
                <MapPin className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-admin-display text-xl font-bold">Locais para as Equipes (CPP)</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  Edite as opções de local que o policial escolhe para cada equipe. Também é possível criar locais sem anexar um PDF.
                </p>
                <Button asChild variant="outline" className="mt-4 w-full border-success/40 text-success hover:bg-success/10 hover:text-success sm:w-auto">
                  <Link to="/admin/cpp-locais">Editar locais das equipes <ArrowRight className="ml-1 h-4 w-4" /></Link>
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </section>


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
        <CardContent className="p-0 pb-0">
          {isLoading ? (
            <div className="px-6 py-10 text-center text-sm text-muted-foreground">
              <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
              Carregando…
            </div>
          ) : !data?.ultimos.length ? (
            <div className="m-6 rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              Nenhum relatório recebido ainda.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-border/60 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      <th className="px-2 py-3 sm:px-4">Protocolo</th>
                      <th className="px-2 py-3 sm:px-4">Responsável</th>
                      <th className="hidden px-4 py-3 md:table-cell">OPM</th>
                      <th className="hidden px-4 py-3 sm:table-cell">Enviado</th>
                      <th className="px-2 py-3 sm:px-4">Tipo</th>
                      <th className="px-2 py-3 text-right sm:px-4">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {data.ultimos.map((r, i) => {
                      const nomeResp = `${r.chefe_escala_posto ?? ""} ${r.chefe_escala_nome ?? ""}`.trim();
                      const iniciais = (r.chefe_escala_nome ?? "PM")
                        .split(" ")
                        .filter((p) => p.length > 2 || p === p.toUpperCase())
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase();
                      return (
                        <motion.tr
                          key={r.id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.05, duration: 0.3 }}
                          className="group transition-colors hover:bg-muted/50"
                        >
                          <td className="px-2 py-3.5 sm:px-4">
                            <span className="font-mono text-xs font-semibold text-primary">
                              {r.protocolo ?? "—"}
                            </span>
                          </td>
                          <td className="px-2 py-3.5 sm:px-4">
                            <div className="flex items-center gap-3">
                              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground">
                                {iniciais || "PM"}
                              </span>
                              <span className="max-w-[180px] truncate text-sm font-semibold">
                                {nomeResp || "—"}
                              </span>
                            </div>
                          </td>
                          <td className="hidden max-w-[140px] truncate px-4 py-3.5 text-sm text-muted-foreground md:table-cell">
                            {r.opm}
                          </td>
                          <td className="hidden whitespace-nowrap px-4 py-3.5 text-sm text-muted-foreground tabular-nums sm:table-cell">
                            {relTime(r.enviado_em)}
                          </td>
                          <td className="px-2 py-3.5 sm:px-4">
                            <Badge
                              variant={r.tipo_servico === "DEJEM" ? "default" : "secondary"}
                              className="text-[10px] font-bold uppercase"
                            >
                              {r.tipo_servico}
                            </Badge>
                          </td>
                          <td className="px-2 py-3.5 text-right sm:px-4">
                            <Button asChild variant="ghost" size="sm" className="h-8 text-xs font-bold">
                              <Link to="/admin/relatorios/$id" params={{ id: r.id }}>
                                Ver
                                <ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                              </Link>
                            </Button>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-border/60 bg-muted/30 p-3 text-center">
                <Link
                  to="/admin/relatorios"
                  search={RELATORIOS_SEARCH_DEFAULTS}
                  className="text-xs font-bold text-muted-foreground transition-colors hover:text-primary"
                >
                  Ver histórico completo →
                </Link>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Atalhos organizados por categoria */}
      <div className="space-y-6">
        {secoes.map((s) => (
          <AdminQuickNav key={s.label} title="Outras funções do painel" items={s.items} />
        ))}
      </div>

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
