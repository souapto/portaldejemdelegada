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
import { Loader2, BarChart3, TrendingUp, Users, Car } from "lucide-react";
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

  const COLORS = ["hsl(var(--primary))", "hsl(var(--accent))"];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-primary" />
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Estatísticas
          </h1>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Indicadores operacionais por período, tipo de serviço e OPM.
        </p>
      </div>

      {/* Filtros */}
      <Card className="border-border/60">
        <CardContent className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
          <div>
            <Label className="text-xs">Ano</Label>
            <Input
              inputMode="numeric"
              value={ano}
              onChange={(e) => setAno(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="2026"
            />
          </div>
          <div>
            <Label className="text-xs">Mês</Label>
            <Select value={mes || "todos"} onValueChange={(v) => setMes(v === "todos" ? "" : v)}>
              <SelectTrigger>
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
          <div>
            <Label className="text-xs">Tipo de serviço</Label>
            <Select value={tipo} onValueChange={(v) => setTipo(v as typeof tipo)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TODOS">Todos</SelectItem>
                <SelectItem value="DEJEM">DEJEM</SelectItem>
                <SelectItem value="DELEGADA">Delegada</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">OPM</Label>
            <Input
              value={opm}
              onChange={(e) => setOpm(e.target.value)}
              placeholder="Ex: 5º BPM/M"
            />
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="py-16 text-center text-sm text-muted-foreground">
          <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
          Carregando estatísticas…
        </div>
      ) : (
        <>
          {/* Resumo */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <SummaryCard
              icon={TrendingUp}
              label="Total de relatórios"
              value={data?.total ?? 0}
            />
            <SummaryCard
              icon={Users}
              label="Efetivo total"
              value={data?.totais.efetivo ?? 0}
              sub={`${data?.totais.oficiais ?? 0} of. / ${data?.totais.pracas ?? 0} pr.`}
            />
            <SummaryCard
              icon={Car}
              label="Viaturas (4 rodas)"
              value={data?.totais.viaturas4 ?? 0}
            />
            <SummaryCard
              icon={Car}
              label="Viaturas (2 rodas)"
              value={data?.totais.viaturas2 ?? 0}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Volume por mês */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Volume por mês</CardTitle>
                <CardDescription>
                  Relatórios enviados por tipo de serviço.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {serie.length === 0 ? (
                  <EmptyChart />
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer>
                      <BarChart data={serie}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                        <XAxis dataKey="mesLabel" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="DEJEM" stackId="a" fill="hsl(var(--primary))" />
                        <Bar dataKey="DELEGADA" stackId="a" fill="hsl(var(--accent))" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Distribuição por tipo */}
            <Card>
              <CardHeader>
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
                          outerRadius={90}
                          label
                        >
                          {pieData.map((_, i) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Tendência total */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tendência geral</CardTitle>
              <CardDescription>Total de relatórios por mês.</CardDescription>
            </CardHeader>
            <CardContent>
              {serie.length === 0 ? (
                <EmptyChart />
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer>
                    <LineChart data={serie}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="mesLabel" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="total"
                        stroke="hsl(var(--primary))"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Top OPM */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Top 10 OPMs</CardTitle>
              <CardDescription>
                Unidades com maior volume de relatórios no período.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {(data?.topOpm.length ?? 0) === 0 ? (
                <EmptyChart />
              ) : (
                <div className="h-80 w-full">
                  <ResponsiveContainer>
                    <BarChart data={data?.topOpm ?? []} layout="vertical" margin={{ left: 40 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                      <YAxis
                        type="category"
                        dataKey="opm"
                        tick={{ fontSize: 11 }}
                        width={120}
                      />
                      <Tooltip />
                      <Bar dataKey="total" fill="hsl(var(--primary))" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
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
    <Card className="border-border/60">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
          <Icon className="h-3.5 w-3.5" />
          {label}
        </div>
        <div className="mt-2 font-display text-2xl font-bold">
          {value.toLocaleString("pt-BR")}
        </div>
        {sub ? <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div> : null}
      </CardContent>
    </Card>
  );
}

function EmptyChart() {
  return (
    <div className="grid h-60 place-items-center rounded-lg border border-dashed text-sm text-muted-foreground">
      Sem dados no período selecionado.
    </div>
  );
}
