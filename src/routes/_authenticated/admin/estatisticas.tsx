import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  BarChart3,
  TrendingUp,
  Users,
  Car,
  FileBarChart,
  Filter,
  X,
} from "lucide-react";
import { getAdminEstatisticas } from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin/estatisticas")({
  component: EstatisticasPage,
});

const MESES = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];

function formatMes(k: string) {
  if (!k || k === "sem-data") return "S/D";
  const [y, m] = k.split("-");
  const idx = parseInt(m, 10) - 1;
  if (isNaN(idx) || idx < 0 || idx > 11) return k;
  return `${MESES[idx]}/${y.slice(2)}`;
}

function EstatisticasPage() {
  const anoAtual = new Date().getFullYear();
  const [ano, setAno] = useState<string>(String(anoAtual));
  const [mes, setMes] = useState<string>("");
  const [tipo, setTipo] = useState<"TODOS" | "DEJEM" | "DELEGADA">("TODOS");
  const [opm, setOpm] = useState<string>("");

  const fn = useServerFn(getAdminEstatisticas);
  const { data, isLoading } = useQuery({
    queryKey: ["admin-estatisticas", ano, mes, tipo, opm],
    queryFn: () => fn({ data: { ano, mes, tipo, opm } }),
    staleTime: 30_000,
  });

  const serie = useMemo(
    () =>
      (data?.seriePorMes ?? []).map((s) => ({
        ...s,
        mesLabel: formatMes(s.mes),
      })),
    [data],
  );

  const pieData = useMemo(
    () => [
      { name: "DEJEM", value: data?.porTipo.DEJEM ?? 0 },
      { name: "DELEGADA", value: data?.porTipo.DELEGADA ?? 0 },
    ],
    [data],
  );

  const COLORS = ["var(--primary)", "oklch(0.68 0.17 55)"];

  const activeFilters: { key: string; label: string; onClear: () => void }[] = [];
  if (mes) activeFilters.push({ key: "mes", label: `Mês: ${MESES[parseInt(mes) - 1]}`, onClear: () => setMes("") });
  if (tipo !== "TODOS") activeFilters.push({ key: "tipo", label: `Tipo: ${tipo}`, onClear: () => setTipo("TODOS") });
  if (opm.trim()) activeFilters.push({ key: "opm", label: `OPM: ${opm}`, onClear: () => setOpm("") });

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-4 border-b border-border/60 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
            <BarChart3 className="h-3.5 w-3.5" />
            Análise
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
            Estatísticas
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Indicadores operacionais por período, tipo de serviço e OPM.
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="rounded-full border border-border/60 bg-muted/40 px-3 py-1.5 font-medium tabular-nums">
            {(data?.total ?? 0).toLocaleString("pt-BR")} relatórios
          </span>
        </div>
      </div>

      {/* Filtros — single-line sticky bar */}
      <Card className="border-border/60 shadow-sm">
        <CardContent className="p-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="flex items-center gap-1.5 pr-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Filter className="h-3.5 w-3.5" /> Filtros
            </div>
            <div className="min-w-[90px]">
              <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Ano</Label>
              <Input
                inputMode="numeric"
                value={ano}
                onChange={(e) => setAno(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="2026"
                className="h-9 tabular-nums"
              />
            </div>
            <div className="min-w-[130px]">
              <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Mês</Label>
              <Select value={mes || "todos"} onValueChange={(v) => setMes(v === "todos" ? "" : v)}>
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  {MESES.map((n, i) => (
                    <SelectItem key={i} value={String(i + 1)}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-[150px]">
              <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Tipo</Label>
              <Select value={tipo} onValueChange={(v) => setTipo(v as typeof tipo)}>
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODOS">Todos</SelectItem>
                  <SelectItem value="DEJEM">DEJEM</SelectItem>
                  <SelectItem value="DELEGADA">Delegada</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-[180px] flex-1">
              <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">OPM</Label>
              <Input
                value={opm}
                onChange={(e) => setOpm(e.target.value)}
                placeholder="Ex: 5º BPM/M"
                className="h-9"
              />
            </div>
          </div>
          {activeFilters.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3">
              <span className="text-xs text-muted-foreground">Ativos:</span>
              {activeFilters.map((f) => (
                <button
                  key={f.key}
                  onClick={f.onClear}
                  className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary transition hover:bg-primary/20"
                >
                  {f.label}
                  <X className="h-3 w-3" />
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="py-16 text-center text-sm text-muted-foreground">
          <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
          Carregando estatísticas…
        </div>
      ) : (
        <>
          {/* Bento KPI grid */}
          <div className="grid gap-3 md:grid-cols-4">
            <HeroKpi
              label="Total no período"
              value={data?.total ?? 0}
              icon={FileBarChart}
              accent="primary"
            />
            <SummaryCard
              icon={Users}
              label="Efetivo total"
              value={data?.totais.efetivo ?? 0}
              sub={`${data?.totais.oficiais ?? 0} of. · ${data?.totais.pracas ?? 0} pr.`}
            />
            <SummaryCard
              icon={Car}
              label="Viaturas 4 rodas"
              value={data?.totais.viaturas4 ?? 0}
            />
            <SummaryCard
              icon={Car}
              label="Viaturas 2 rodas"
              value={data?.totais.viaturas2 ?? 0}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Volume por mês */}
            <Card className="border-border/60 shadow-sm lg:col-span-2">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">Volume por mês</CardTitle>
                    <CardDescription>Relatórios enviados por tipo de serviço.</CardDescription>
                  </div>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </div>
              </CardHeader>
              <CardContent>
                {serie.length === 0 ? (
                  <EmptyChart />
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer>
                      <BarChart data={serie} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                        <XAxis dataKey="mesLabel" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: 8,
                            border: "1px solid var(--border)",
                            fontSize: 12,
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="DEJEM" stackId="a" fill="var(--primary)" radius={[0, 0, 0, 0]} />
                        <Bar dataKey="DELEGADA" stackId="a" fill={COLORS[1]} radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Distribuição por tipo */}
            <Card className="border-border/60 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Distribuição por tipo</CardTitle>
                <CardDescription>DEJEM x Delegada.</CardDescription>
              </CardHeader>
              <CardContent>
                {(data?.total ?? 0) === 0 ? (
                  <EmptyChart />
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie
                          data={pieData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={50}
                          outerRadius={90}
                          paddingAngle={2}
                          label={({ percent }) => `${((percent ?? 0) * 100).toFixed(0)}%`}
                        >
                          {pieData.map((_, i) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            borderRadius: 8,
                            border: "1px solid var(--border)",
                            fontSize: 12,
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Tendência total */}
          <Card className="border-border/60 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Tendência geral</CardTitle>
              <CardDescription>Total de relatórios por mês.</CardDescription>
            </CardHeader>
            <CardContent>
              {serie.length === 0 ? (
                <EmptyChart />
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer>
                    <LineChart data={serie} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                      <XAxis dataKey="mesLabel" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 8,
                          border: "1px solid var(--border)",
                          fontSize: 12,
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="total"
                        stroke="var(--primary)"
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: "var(--primary)" }}
                        activeDot={{ r: 5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Top OPM */}
          <Card className="border-border/60 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Top 10 OPMs</CardTitle>
              <CardDescription>Unidades com maior volume no período.</CardDescription>
            </CardHeader>
            <CardContent>
              {(data?.topOpm.length ?? 0) === 0 ? (
                <EmptyChart />
              ) : (
                <div className="space-y-2">
                  {(() => {
                    const items = data?.topOpm ?? [];
                    const max = Math.max(...items.map((i) => i.total), 1);
                    return items.map((item) => {
                      const pct = (item.total / max) * 100;
                      return (
                        <div key={item.opm} className="group">
                          <div className="mb-1 flex items-center justify-between text-sm">
                            <span className="truncate font-medium">{item.opm}</span>
                            <span className="tabular-nums text-muted-foreground">
                              {item.total.toLocaleString("pt-BR")}
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary transition-all group-hover:bg-primary/90"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function HeroKpi({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  accent?: "primary";
}) {
  return (
    <Card className="relative overflow-hidden border-primary/30 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-primary/80">
          <Icon className="h-3.5 w-3.5" />
          {label}
        </div>
        <div className="mt-2 font-display text-4xl font-bold tabular-nums text-primary">
          {value.toLocaleString("pt-BR")}
        </div>
      </CardContent>
    </Card>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  sub?: string;
}) {
  return (
    <Card className="border-border/60 shadow-sm transition hover:shadow-md">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          <Icon className="h-3.5 w-3.5" />
          {label}
        </div>
        <div className="mt-2 font-display text-2xl font-bold tabular-nums">
          {value.toLocaleString("pt-BR")}
        </div>
        {sub ? <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div> : null}
      </CardContent>
    </Card>
  );
}

function EmptyChart() {
  return (
    <div className="grid h-60 place-items-center rounded-lg border border-dashed border-border/60 text-sm text-muted-foreground">
      Sem dados no período selecionado.
    </div>
  );
}
