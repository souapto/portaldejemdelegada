import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Legend, LineChart, Line, PieChart, Pie, Cell,
} from "recharts";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart3, TrendingUp, TrendingDown, Users, Car, FileBarChart,
  Filter, X, AlertTriangle, Smartphone, RefreshCw, Clock,
  Download, Percent, CalendarDays, Activity,
} from "lucide-react";
import { getAdminEstatisticas } from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin/estatisticas")({
  loader: async ({ context: { queryClient } }) => {
    const ano = String(new Date().getFullYear());
    void queryClient.prefetchQuery({
      queryKey: ["admin-estatisticas", ano, "", "TODOS", ""],
      queryFn: () => getAdminEstatisticas({ data: { ano, mes: "", tipo: "TODOS", opm: "" } }),
      staleTime: 30_000,
    });
  },
  component: EstatisticasPage,
});

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const DOW = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const FAIXAS = ["00–06", "06–12", "12–18", "18–24"];

function fmt(n: number) { return n.toLocaleString("pt-BR"); }
function formatMes(k: string) {
  if (!k) return "S/D";
  const [y, m] = k.split("-");
  const idx = parseInt(m, 10) - 1;
  if (isNaN(idx) || idx < 0 || idx > 11) return k;
  return `${MESES[idx]}/${y.slice(2)}`;
}
function formatDia(iso: string) {
  const d = new Date(iso + "T00:00:00");
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function EstatisticasPage() {
  const anoAtual = new Date().getFullYear();
  const [ano, setAno] = useState<string>(String(anoAtual));
  const [mes, setMes] = useState<string>("");
  const [tipo, setTipo] = useState<"TODOS" | "DEJEM" | "DELEGADA">("TODOS");
  const [opm, setOpm] = useState<string>("");
  const [opmSort, setOpmSort] = useState<{ col: string; dir: "asc" | "desc" }>({ col: "total", dir: "desc" });

  const fn = useServerFn(getAdminEstatisticas);

  const filtros = { ano, mes, tipo, opm };
  const { data, isLoading } = useQuery({
    queryKey: ["admin-estatisticas", ano, mes, tipo, opm],
    queryFn: () => fn({ data: filtros }),
    staleTime: 30_000,
  });

  // Período anterior equivalente (para deltas dos KPIs)
  const anoAnterior = mes ? ano : String(Number(ano) - 1);
  const { data: prev } = useQuery({
    queryKey: ["admin-estatisticas-prev", anoAnterior, mes, tipo, opm],
    queryFn: () => fn({ data: { ano: anoAnterior, mes, tipo, opm } }),
    staleTime: 30_000,
    enabled: !!ano,
  });

  const serie = useMemo(
    () => (data?.seriePorMes ?? []).map((s) => ({ ...s, mesLabel: formatMes(s.mes) })),
    [data],
  );
  const serieDia = useMemo(
    () => (data?.seriePorDia ?? []).map((s) => ({ ...s, diaLabel: formatDia(s.dia) })),
    [data],
  );
  const dowData = useMemo(() => {
    const map = new Map<number, number>();
    (data?.porDiaSemana ?? []).forEach((r) => map.set(r.dow, r.total));
    return DOW.map((label, i) => ({ dow: label, total: map.get(i) ?? 0 }));
  }, [data]);

  const pieData = useMemo(
    () => [
      { name: "DEJEM", value: data?.porTipo.DEJEM ?? 0 },
      { name: "DELEGADA", value: data?.porTipo.DELEGADA ?? 0 },
    ],
    [data],
  );
  const COLORS = ["var(--primary)", "oklch(0.68 0.17 55)"];

  // KPIs derivados
  const total = data?.total ?? 0;
  const totalPrev = prev?.total ?? 0;
  const efetivo = data?.totais.efetivo ?? 0;
  const efetivoPrev = prev?.totais.efetivo ?? 0;
  const diasNoPeriodo = mes
    ? new Date(Number(ano), Number(mes), 0).getDate()
    : (Number(ano) === anoAtual ? Math.max(1, Math.floor((Date.now() - new Date(Number(ano), 0, 1).getTime()) / 86_400_000)) : 365);
  const mediaDiaria = total / Math.max(1, diasNoPeriodo);
  const ticketEfetivo = total > 0 ? efetivo / total : 0;
  const pctDelegada = total > 0 ? ((data?.porTipo.DELEGADA ?? 0) / total) * 100 : 0;

  const activeFilters: { key: string; label: string; onClear: () => void }[] = [];
  if (mes) activeFilters.push({ key: "mes", label: `Mês: ${MESES[parseInt(mes) - 1]}`, onClear: () => setMes("") });
  if (tipo !== "TODOS") activeFilters.push({ key: "tipo", label: `Tipo: ${tipo}`, onClear: () => setTipo("TODOS") });
  if (opm.trim()) activeFilters.push({ key: "opm", label: `OPM: ${opm}`, onClear: () => setOpm("") });

  // Detalhamento por OPM ordenado
  const opmRows = useMemo(() => {
    const rows = [...(data?.opmDetalhe ?? [])];
    rows.sort((a, b) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const va = (a as any)[opmSort.col];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vb = (b as any)[opmSort.col];
      const cmp = typeof va === "string" ? va.localeCompare(vb) : Number(va) - Number(vb);
      return opmSort.dir === "asc" ? cmp : -cmp;
    });
    return rows;
  }, [data, opmSort]);

  function exportarCSV() {
    if (!data) return;
    const header = ["OPM", "Total", "DEJEM", "DELEGADA", "Efetivo", "Oficiais", "Praças", "Vtr 4R", "Vtr 2R", "Média efetivo"];
    const linhas = opmRows.map((r) => [
      r.opm, r.total, r.dejem, r.delegada, r.efetivo, r.oficiais, r.pracas, r.viaturas4, r.viaturas2,
      r.total > 0 ? (r.efetivo / r.total).toFixed(2) : "0",
    ]);
    const csv = [header, ...linhas]
      .map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";"))
      .join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `estatisticas_${ano}${mes ? "-" + mes : ""}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 font-admin-body">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-border/60 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="admin-section-title flex items-center gap-2">
            <BarChart3 className="h-3.5 w-3.5" /> Cockpit operacional
          </div>
          <h1 className="mt-1 font-admin-display text-3xl font-bold tracking-tight">Estatísticas</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Indicadores operacionais, integridade e detalhamento por OPM.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full border border-border/60 bg-muted/40 px-3 py-1.5 font-medium tabular-nums">
            {fmt(total)} relatórios
          </span>
          <Button variant="outline" size="sm" onClick={exportarCSV} disabled={!data}>
            <Download className="mr-1.5 h-3.5 w-3.5" /> Exportar CSV
          </Button>
        </div>
      </div>

      {/* Filtros */}
      <Card className="admin-card shadow-admin-card border-border/60">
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
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  {MESES.map((n, i) => <SelectItem key={i} value={String(i + 1)}>{n}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-[150px]">
              <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Tipo</Label>
              <Select value={tipo} onValueChange={(v) => setTipo(v as typeof tipo)}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODOS">Todos</SelectItem>
                  <SelectItem value="DEJEM">DEJEM</SelectItem>
                  <SelectItem value="DELEGADA">Delegada</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-[180px] flex-1">
              <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">OPM</Label>
              <Input value={opm} onChange={(e) => setOpm(e.target.value)} placeholder="Ex: 5º BPM/M" className="h-9" />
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
                  {f.label}<X className="h-3 w-3" />
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {isLoading && !data ? (
        <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      ) : (
        <>
          {/* KPIs principais */}
          <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
            <KpiCard label="Total" value={fmt(total)} icon={FileBarChart} accent delta={delta(total, totalPrev)} />
            <KpiCard label="Efetivo" value={fmt(efetivo)} icon={Users} sub={`${fmt(data?.totais.oficiais ?? 0)} of. · ${fmt(data?.totais.pracas ?? 0)} pr.`} delta={delta(efetivo, efetivoPrev)} />
            <KpiCard label="Vtr 4 rodas" value={fmt(data?.totais.viaturas4 ?? 0)} icon={Car} />
            <KpiCard label="Vtr 2 rodas" value={fmt(data?.totais.viaturas2 ?? 0)} icon={Car} />
            <KpiCard label="Média diária" value={mediaDiaria.toFixed(1)} icon={CalendarDays} sub={`em ${diasNoPeriodo} dias`} />
            <KpiCard label="Ticket efetivo" value={ticketEfetivo.toFixed(1)} icon={Activity} sub={`${pctDelegada.toFixed(0)}% Delegada`} />
          </div>

          {/* Integridade */}
          <div className="grid gap-3 md:grid-cols-4">
            <IntegridadeCard label="Data suspeita" value={data?.integridade.dataSuspeita ?? 0} total={total} icon={AlertTriangle} tone="warn" />
            <IntegridadeCard label="Troca de dispositivo" value={data?.integridade.trocouDispositivo ?? 0} total={total} icon={Smartphone} tone="warn" />
            <IntegridadeCard label="PDFs regerados" value={data?.integridade.regerados ?? 0} total={total} icon={RefreshCw} tone="info" />
            <IntegridadeCard
              label="Atraso médio envio"
              value={data?.integridade.atrasoMedioHoras != null ? `${(data.integridade.atrasoMedioHoras).toFixed(1)}h` : "—"}
              total={null}
              icon={Clock}
              tone="info"
            />
          </div>

          {/* Séries temporais */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="admin-card shadow-admin-card border-border/60 lg:col-span-2">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="font-admin-display text-base">Volume por mês</CardTitle>
                    <CardDescription>DEJEM e Delegada empilhados.</CardDescription>
                  </div>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </div>
              </CardHeader>
              <CardContent>
                {serie.length === 0 ? <EmptyChart /> : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer>
                      <BarChart data={serie} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                        <XAxis dataKey="mesLabel" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="DEJEM" stackId="a" fill="var(--primary)" />
                        <Bar dataKey="DELEGADA" stackId="a" fill={COLORS[1]} radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="admin-card shadow-admin-card border-border/60">
              <CardHeader className="pb-2">
                <CardTitle className="font-admin-display text-base">Distribuição por tipo</CardTitle>
                <CardDescription>DEJEM × Delegada.</CardDescription>
              </CardHeader>
              <CardContent>
                {total === 0 ? <EmptyChart /> : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={90} paddingAngle={2}
                          label={({ percent }) => `${((percent ?? 0) * 100).toFixed(0)}%`}>
                          {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Pie>
                        <Tooltip contentStyle={tooltipStyle} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Volume por dia (se mês selecionado) + dia da semana */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="admin-card shadow-admin-card border-border/60 lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="font-admin-display text-base">
                  {mes ? `Volume por dia — ${MESES[Number(mes) - 1]}/${ano}` : "Tendência diária"}
                </CardTitle>
                <CardDescription>{mes ? "Distribuição diária no mês selecionado." : "Selecione um mês para ver a série diária."}</CardDescription>
              </CardHeader>
              <CardContent>
                {serieDia.length === 0 ? <EmptyChart /> : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer>
                      <LineChart data={serieDia} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                        <XAxis dataKey="diaLabel" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Line type="monotone" dataKey="total" stroke="var(--primary)" strokeWidth={2.5} dot={{ r: 2.5 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="admin-card shadow-admin-card border-border/60">
              <CardHeader className="pb-2">
                <CardTitle className="font-admin-display text-base">Por dia da semana</CardTitle>
                <CardDescription>Concentração operacional.</CardDescription>
              </CardHeader>
              <CardContent>
                {dowData.every((d) => d.total === 0) ? <EmptyChart /> : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer>
                      <BarChart data={dowData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                        <XAxis dataKey="dow" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Bar dataKey="total" fill="var(--primary)" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Subtipos DEJEM + Top usuários */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="admin-card shadow-admin-card border-border/60">
              <CardHeader className="pb-2">
                <CardTitle className="font-admin-display text-base">Subtipos DEJEM</CardTitle>
                <CardDescription>Distribuição por categoria.</CardDescription>
              </CardHeader>
              <CardContent>
                {(data?.subtipos.length ?? 0) === 0 ? <EmptyChart /> : (
                  <RankingBars items={(data?.subtipos ?? []).map((s) => ({ label: s.subtipo, total: s.total }))} />
                )}
              </CardContent>
            </Card>

            <Card className="admin-card shadow-admin-card border-border/60">
              <CardHeader className="pb-2">
                <CardTitle className="font-admin-display text-base">Top 10 usuários</CardTitle>
                <CardDescription>Policiais que mais enviaram relatórios.</CardDescription>
              </CardHeader>
              <CardContent>
                {(data?.usuarios.length ?? 0) === 0 ? <EmptyChart /> : (
                  <div className="space-y-2">
                    {(data?.usuarios ?? []).map((u, i) => (
                      <div key={(u.usuario_id ?? "") + i} className="flex items-center justify-between gap-3 rounded-md border border-border/50 bg-muted/20 px-3 py-2 text-sm">
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{u.nome}</div>
                          {u.re && <div className="text-xs text-muted-foreground tabular-nums">RE {u.re}</div>}
                        </div>
                        <div className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-primary">
                          {fmt(u.total)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Heatmap dow × faixa horária */}
          <Card className="admin-card shadow-admin-card border-border/60">
            <CardHeader className="pb-2">
              <CardTitle className="font-admin-display text-base">Concentração — dia da semana × faixa horária</CardTitle>
              <CardDescription>Baseado no horário de início da escala.</CardDescription>
            </CardHeader>
            <CardContent>
              <Heatmap data={data?.heatmap ?? []} />
            </CardContent>
          </Card>

          {/* Top OPMs */}
          <Card className="admin-card shadow-admin-card border-border/60">
            <CardHeader className="pb-2">
              <CardTitle className="font-admin-display text-base">Top 15 OPMs</CardTitle>
              <CardDescription>Unidades com maior volume no período.</CardDescription>
            </CardHeader>
            <CardContent>
              {(data?.topOpm.length ?? 0) === 0 ? <EmptyChart /> : (
                <RankingBars items={(data?.topOpm ?? []).map((s) => ({ label: s.opm, total: s.total }))} showPct total={total} />
              )}
            </CardContent>
          </Card>

          {/* Detalhamento por OPM */}
          <Card className="admin-card shadow-admin-card border-border/60">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="font-admin-display text-base">Detalhamento por OPM</CardTitle>
                  <CardDescription>Clique nas colunas para ordenar. Exporte em CSV pelo topo da página.</CardDescription>
                </div>
                <Percent className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 font-admin-display text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      {[
                        { c: "opm", l: "OPM" }, { c: "total", l: "Total" },
                        { c: "dejem", l: "DEJEM" }, { c: "delegada", l: "Delegada" },
                        { c: "efetivo", l: "Efetivo" }, { c: "oficiais", l: "Of." },
                        { c: "pracas", l: "Pr." }, { c: "viaturas4", l: "Vtr 4R" },
                        { c: "viaturas2", l: "Vtr 2R" },
                      ].map((h) => (
                        <th key={h.c} className={`cursor-pointer px-3 py-2 text-left hover:text-foreground ${h.c !== "opm" ? "text-right" : ""}`}
                          onClick={() => setOpmSort((p) => ({ col: h.c, dir: p.col === h.c && p.dir === "desc" ? "asc" : "desc" }))}>
                          {h.l} {opmSort.col === h.c && (opmSort.dir === "desc" ? "▼" : "▲")}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {opmRows.length === 0 ? (
                      <tr><td colSpan={9} className="px-3 py-6 text-center text-muted-foreground">Sem dados no período.</td></tr>
                    ) : opmRows.map((r) => (
                      <tr key={r.opm} className="border-t border-border/50 hover:bg-muted/20">
                        <td className="px-3 py-2 font-medium">{r.opm}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(r.total)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(r.dejem)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(r.delegada)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(r.efetivo)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(r.oficiais)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(r.pracas)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(r.viaturas4)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(r.viaturas2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

const tooltipStyle = {
  borderRadius: 8,
  border: "1px solid var(--border)",
  fontSize: 12,
  background: "var(--background)",
};

function delta(cur: number, prev: number): { pct: number; up: boolean } | null {
  if (!prev) return null;
  const pct = ((cur - prev) / prev) * 100;
  return { pct, up: pct >= 0 };
}

function KpiCard({
  label, value, icon: Icon, sub, accent, delta,
}: {
  label: string; value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  sub?: string; accent?: boolean;
  delta?: { pct: number; up: boolean } | null;
}) {
  return (
    <Card className={
      accent
        ? "admin-card shadow-admin-card relative overflow-hidden border-primary/30 bg-primary/5"
        : "admin-card shadow-admin-card border-border/60 transition hover:shadow-admin-hover"
    }>
      <CardContent className="p-4">
        <div className={`flex items-center gap-2 text-xs font-medium uppercase tracking-wide ${accent ? "text-primary/80" : "text-muted-foreground"}`}>
          <Icon className="h-3.5 w-3.5" /> {label}
        </div>
        <div className={`mt-2 font-admin-display font-bold tabular-nums ${accent ? "text-3xl text-primary" : "text-2xl"}`}>{value}</div>
        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
          {sub && <span>{sub}</span>}
          {delta && (
            <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${delta.up ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-rose-500/10 text-rose-600 dark:text-rose-400"}`}>
              {delta.up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {Math.abs(delta.pct).toFixed(0)}%
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function IntegridadeCard({
  label, value, total, icon: Icon, tone,
}: {
  label: string; value: number | string; total: number | null;
  icon: React.ComponentType<{ className?: string }>;
  tone: "warn" | "info";
}) {
  const toneCls = tone === "warn"
    ? "border-amber-500/30 bg-amber-500/5"
    : "border-sky-500/30 bg-sky-500/5";
  const iconCls = tone === "warn" ? "text-amber-600 dark:text-amber-400" : "text-sky-600 dark:text-sky-400";
  const pct = typeof value === "number" && total && total > 0 ? ((value / total) * 100).toFixed(1) : null;
  return (
    <Card className={`admin-card shadow-admin-card ${toneCls}`}>
      <CardContent className="p-4">
        <div className={`flex items-center gap-2 text-xs font-medium uppercase tracking-wide ${iconCls}`}>
          <Icon className="h-3.5 w-3.5" /> {label}
        </div>
        <div className="mt-2 font-admin-display text-2xl font-bold tabular-nums">{typeof value === "number" ? fmt(value) : value}</div>
        {pct && <div className="mt-0.5 text-xs text-muted-foreground">{pct}% do total</div>}
      </CardContent>
    </Card>
  );
}

function RankingBars({
  items, showPct, total,
}: {
  items: { label: string; total: number }[];
  showPct?: boolean;
  total?: number;
}) {
  const max = Math.max(...items.map((i) => i.total), 1);
  return (
    <div className="space-y-2">
      {items.map((item, i) => {
        const pct = (item.total / max) * 100;
        const share = showPct && total ? ((item.total / total) * 100).toFixed(1) : null;
        return (
          <div key={item.label + i} className="group">
            <div className="mb-1 flex items-center justify-between gap-2 text-sm">
              <span className="truncate font-medium">{item.label}</span>
              <span className="tabular-nums text-muted-foreground">
                {fmt(item.total)}{share && <span className="ml-1 text-xs">({share}%)</span>}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-all group-hover:bg-primary/90" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Heatmap({ data }: { data: { dow: number; faixa: number; total: number }[] }) {
  const grid: number[][] = Array.from({ length: 7 }, () => Array(4).fill(0));
  let max = 1;
  for (const c of data) {
    if (c.faixa < 0 || c.faixa > 3) continue;
    grid[c.dow][c.faixa] = c.total;
    if (c.total > max) max = c.total;
  }
  return (
    <div className="overflow-x-auto">
      <div className="inline-block min-w-full">
        <div className="grid grid-cols-[80px_repeat(4,minmax(80px,1fr))] gap-1">
          <div />
          {FAIXAS.map((f) => (
            <div key={f} className="text-center text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{f}</div>
          ))}
          {DOW.map((label, dow) => (
            <FragmentRow key={`row-${dow}`}>
              <div className="flex items-center justify-end pr-2 text-xs font-medium text-muted-foreground">{label}</div>
              {FAIXAS.map((_, faixa) => {
                const v = grid[dow][faixa];
                const intensity = v / max;
                return (
                  <div
                    key={`${dow}-${faixa}`}
                    className="flex h-12 items-center justify-center rounded-md border border-border/40 text-xs font-semibold tabular-nums transition"
                    style={{
                      background: v === 0 ? "var(--muted)" : `color-mix(in oklch, var(--primary) ${Math.round(15 + intensity * 75)}%, transparent)`,
                      color: intensity > 0.55 ? "white" : "inherit",
                    }}
                    title={`${DOW[dow]} ${FAIXAS[faixa]}: ${fmt(v)}`}
                  >
                    {v > 0 ? fmt(v) : ""}
                  </div>
                );
              })}
            </FragmentRow>
          ))}
        </div>
      </div>
    </div>
  );
}

function FragmentRow({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}


function EmptyChart() {
  return (
    <div className="grid h-60 place-items-center rounded-lg border border-dashed border-border/60 text-sm text-muted-foreground">
      Sem dados no período selecionado.
    </div>
  );
}
