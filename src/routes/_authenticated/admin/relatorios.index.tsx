import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileSpreadsheet,
  FileStack,
  FileText,
  Filter as FilterIcon,
  Loader2,
  RefreshCw,
  Search as SearchIcon,
  X,
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  listRelatoriosAdmin,
  getRelatorioPdfAdmin,
  exportRelatoriosAdmin,
} from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin/relatorios/")({
  component: RelatoriosPage,
});

type Tipo = "TODOS" | "DEJEM" | "DELEGADA";
type Sort = "recentes" | "antigos" | "escala" | "responsavel" | "data";
type Periodo = "TODOS" | "HOJE" | "7D" | "30D" | "MES" | "ANO";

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
function toISO(d: Date) {
  return d.toISOString().slice(0, 10);
}

function useDebounce<T>(value: T, delay = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

const anos = (() => {
  const y = new Date().getFullYear();
  return Array.from({ length: 6 }, (_, i) => String(y - i));
})();
const meses = [
  ["01", "Janeiro"], ["02", "Fevereiro"], ["03", "Março"], ["04", "Abril"],
  ["05", "Maio"], ["06", "Junho"], ["07", "Julho"], ["08", "Agosto"],
  ["09", "Setembro"], ["10", "Outubro"], ["11", "Novembro"], ["12", "Dezembro"],
];

function RelatoriosPage() {
  const listFn = useServerFn(listRelatoriosAdmin);
  const pdfFn = useServerFn(getRelatorioPdfAdmin);
  const exportFn = useServerFn(exportRelatoriosAdmin);

  const [search, setSearch] = useState("");
  const [tipo, setTipo] = useState<Tipo>("TODOS");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [periodo, setPeriodo] = useState<Periodo>("TODOS");
  const [ano, setAno] = useState("");
  const [mes, setMes] = useState("");
  const [sort, setSort] = useState<Sort>("recentes");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [filtersOpen, setFiltersOpen] = useState(true);

  const searchDebounced = useDebounce(search, 300);

  // aplica período rápido
  useEffect(() => {
    if (periodo === "TODOS") return;
    const now = new Date();
    if (periodo === "HOJE") {
      const t = toISO(now);
      setDataInicio(t); setDataFim(t); setAno(""); setMes("");
    } else if (periodo === "7D") {
      const from = new Date(now); from.setDate(now.getDate() - 6);
      setDataInicio(toISO(from)); setDataFim(toISO(now)); setAno(""); setMes("");
    } else if (periodo === "30D") {
      const from = new Date(now); from.setDate(now.getDate() - 29);
      setDataInicio(toISO(from)); setDataFim(toISO(now)); setAno(""); setMes("");
    } else if (periodo === "MES") {
      const from = new Date(now.getFullYear(), now.getMonth(), 1);
      const to = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      setDataInicio(toISO(from)); setDataFim(toISO(to)); setAno(""); setMes("");
    } else if (periodo === "ANO") {
      setDataInicio(""); setDataFim(""); setAno(String(now.getFullYear())); setMes("");
    }
    setPage(1);
  }, [periodo]);

  const filtros = useMemo(
    () => ({
      search: searchDebounced,
      tipo,
      dataInicio,
      dataFim,
      ano,
      mes,
      sort,
    }),
    [searchDebounced, tipo, dataInicio, dataFim, ano, mes, sort],
  );

  // volta pra pág 1 quando filtros mudam
  useEffect(() => { setPage(1); }, [searchDebounced, tipo, dataInicio, dataFim, ano, mes, sort, pageSize]);

  const query = useQuery({
    queryKey: ["admin-relatorios", filtros, page, pageSize],
    queryFn: () => listFn({ data: { ...filtros, page, pageSize } }),
    placeholderData: (prev) => prev,
  });

  const openPdf = useMutation({
    mutationFn: (relatorioId: string) => pdfFn({ data: { relatorioId, intent: "baixar" } }),
    onSuccess: (res) => window.open(res.signed_url, "_blank", "noopener,noreferrer"),
    onError: (e: Error) => toast.error(e.message || "Falha ao abrir PDF"),
  });

  const exportMut = useMutation({
    mutationFn: (formato: "pdf" | "excel" | "csv") =>
      exportFn({ data: { ...filtros, formato, page: 1, pageSize: 5000 } }),
    onSuccess: async (res, formato) => {
      if (formato === "csv") gerarCSV(res.rows);
      else if (formato === "excel") await gerarXLSX(res.rows);
      else await gerarPDF(res.rows, filtros);
      toast.success(`Exportado (${res.rows.length} registros)`);
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao exportar"),
  });

  const rows = query.data?.relatorios ?? [];
  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  function limparFiltros() {
    setSearch(""); setTipo("TODOS"); setDataInicio(""); setDataFim("");
    setPeriodo("TODOS"); setAno(""); setMes(""); setSort("recentes"); setPage(1);
  }

  const hasFiltros =
    !!search || tipo !== "TODOS" || !!dataInicio || !!dataFim || !!ano || !!mes || periodo !== "TODOS";

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4">
      <Card className="border-border/60 shadow-[var(--shadow-card)]">
        <CardHeader>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
            <div
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-primary-foreground shadow-[var(--shadow-glow)]"
              style={{ background: "var(--gradient-primary)" }}
            >
              <FileStack className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <CardTitle className="font-display truncate text-lg">
                Relatórios Recebidos
              </CardTitle>
              <CardDescription className="truncate">
                Consulta somente-leitura. Clique numa linha para ver detalhes.
              </CardDescription>
            </div>
            <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => query.refetch()}
                disabled={query.isFetching}
                className="flex-1 sm:flex-none"
              >
                {query.isFetching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                <span className="ml-1 hidden sm:inline">Atualizar</span>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" disabled={exportMut.isPending} className="flex-1 sm:flex-none">
                    {exportMut.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    <span className="ml-1">Exportar</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => exportMut.mutate("pdf")}>
                    <FileText className="h-4 w-4 mr-2" /> PDF
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => exportMut.mutate("excel")}>
                    <FileSpreadsheet className="h-4 w-4 mr-2" /> Excel (.xlsx)
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => exportMut.mutate("csv")}>
                    <FileSpreadsheet className="h-4 w-4 mr-2" /> CSV
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </CardHeader>


        <CardContent className="space-y-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:flex sm:items-center">
            <div className="relative col-span-2 sm:col-span-1 sm:flex-1">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar por código, escala, nome, RE, OPM, livro…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Collapsible open={filtersOpen} onOpenChange={setFiltersOpen}>
              <CollapsibleTrigger asChild>
                <Button variant="outline" size="sm" className="shrink-0">
                  <FilterIcon className="h-4 w-4" />
                  <span className="ml-1 hidden sm:inline">Filtros</span>
                  {hasFiltros ? <Badge className="ml-2" variant="secondary">Ativos</Badge> : null}
                </Button>
              </CollapsibleTrigger>
            </Collapsible>
            <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
              <SelectTrigger className="w-full shrink-0 sm:w-[180px]">
                <ArrowDownUp className="mr-1 h-4 w-4 opacity-60" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="recentes">Mais recentes</SelectItem>
                <SelectItem value="antigos">Mais antigos</SelectItem>
                <SelectItem value="data">Data do serviço</SelectItem>
                <SelectItem value="escala">Número da escala</SelectItem>
                <SelectItem value="responsavel">Responsável</SelectItem>
              </SelectContent>
            </Select>
          </div>


          <Collapsible open={filtersOpen} onOpenChange={setFiltersOpen}>
            <CollapsibleContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-lg border p-3 bg-muted/30">
                <div>
                  <Label className="text-xs">Tipo</Label>
                  <Select value={tipo} onValueChange={(v) => setTipo(v as Tipo)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="TODOS">Todos</SelectItem>
                      <SelectItem value="DEJEM">DEJEM</SelectItem>
                      <SelectItem value="DELEGADA">Delegada</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Período rápido</Label>
                  <Select value={periodo} onValueChange={(v) => setPeriodo(v as Periodo)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="TODOS">Todos</SelectItem>
                      <SelectItem value="HOJE">Hoje</SelectItem>
                      <SelectItem value="7D">Últimos 7 dias</SelectItem>
                      <SelectItem value="30D">Últimos 30 dias</SelectItem>
                      <SelectItem value="MES">Mês atual</SelectItem>
                      <SelectItem value="ANO">Ano atual</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Data inicial</Label>
                  <Input type="date" value={dataInicio} onChange={(e) => { setDataInicio(e.target.value); setPeriodo("TODOS"); }} />
                </div>
                <div>
                  <Label className="text-xs">Data final</Label>
                  <Input type="date" value={dataFim} onChange={(e) => { setDataFim(e.target.value); setPeriodo("TODOS"); }} />
                </div>
                <div>
                  <Label className="text-xs">Ano</Label>
                  <Select value={ano || "TODOS"} onValueChange={(v) => { setAno(v === "TODOS" ? "" : v); setPeriodo("TODOS"); }}>
                    <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="TODOS">Todos</SelectItem>
                      {anos.map((y) => (
                        <SelectItem key={y} value={y}>{y}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Mês</Label>
                  <Select value={mes || "TODOS"} onValueChange={(v) => { setMes(v === "TODOS" ? "" : v); setPeriodo("TODOS"); }}>
                    <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="TODOS">Todos</SelectItem>
                      {meses.map(([v, l]) => (
                        <SelectItem key={v} value={v}>{l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
                  <Button variant="ghost" size="sm" onClick={limparFiltros} disabled={!hasFiltros}>
                    <X className="h-4 w-4 mr-1" /> Limpar filtros
                  </Button>
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>

          {/* Mobile: card list */}
          <div className="space-y-2 md:hidden">
            {query.isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />
              ))
            ) : rows.length === 0 ? (
              <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
                Nenhum relatório encontrado.
                {hasFiltros ? (
                  <div className="mt-2">
                    <Button size="sm" variant="ghost" onClick={limparFiltros}>
                      Limpar filtros
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : (
              rows.map((r) => (
                <Link
                  key={r.id}
                  to="/admin/relatorios/$id"
                  params={{ id: r.id }}
                  className="block rounded-xl border border-border/60 bg-card p-4 shadow-sm transition-all active:scale-[0.99] hover:border-primary/40 hover:shadow-[var(--shadow-elegant)]"
                >
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          variant={r.tipo_servico === "DEJEM" ? "default" : "secondary"}
                          className="shrink-0"
                        >
                          {r.tipo_servico}
                        </Badge>
                        {r.protocolo ? (
                          <span className="font-mono text-xs text-primary font-semibold">
                            {r.protocolo}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 font-mono text-[10px] text-muted-foreground truncate">
                        {r.codigo_relatorio}
                      </p>
                      <p className="mt-1 truncate text-sm font-semibold">
                        {r.opm}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {r.chefe_escala_posto} {r.chefe_escala_nome}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <div className="font-medium">{fmtDateOnly(r.data_servico)}</div>
                      <div className="text-muted-foreground">
                        Escala {r.numero_escala ?? "—"}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3">
                    <span className="text-[11px] text-muted-foreground">
                      Enviado {fmtDate(r.enviado_em)}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        openPdf.mutate(r.id);
                      }}
                      disabled={openPdf.isPending && openPdf.variables === r.id}
                    >
                      {openPdf.isPending && openPdf.variables === r.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      <span className="ml-1">PDF</span>
                    </Button>
                  </div>
                </Link>
              ))
            )}
          </div>

          {/* Desktop: table */}
          <div className="hidden overflow-x-auto rounded-lg border md:block">

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Protocolo</TableHead>
                  <TableHead>Código</TableHead>
                  <TableHead>Nº Escala</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>OPM</TableHead>
                  <TableHead>Responsável</TableHead>
                  <TableHead>Enviado em</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={9}>
                        <div className="h-6 rounded bg-muted animate-pulse" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-10 text-muted-foreground">
                      Nenhum relatório encontrado com os filtros atuais.
                      {hasFiltros ? (
                        <div className="mt-2">
                          <Button size="sm" variant="ghost" onClick={limparFiltros}>Limpar filtros</Button>
                        </div>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((r) => (
                    <TableRow key={r.id} className="hover:bg-muted/40">
                      <TableCell className="font-mono text-xs font-semibold text-primary">
                        {r.protocolo ?? "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{r.codigo_relatorio}</TableCell>
                      <TableCell>{r.numero_escala ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant={r.tipo_servico === "DEJEM" ? "default" : "secondary"}>
                          {r.tipo_servico}
                        </Badge>
                      </TableCell>
                      <TableCell>{fmtDateOnly(r.data_servico)}</TableCell>
                      <TableCell className="max-w-[220px] truncate">{r.opm}</TableCell>
                      <TableCell className="max-w-[220px] truncate">
                        {r.chefe_escala_posto} {r.chefe_escala_nome}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {fmtDate(r.enviado_em)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button asChild size="sm" variant="ghost">
                            <Link to="/admin/relatorios/$id" params={{ id: r.id }}>
                              <Eye className="h-4 w-4" />
                              <span className="ml-1 hidden md:inline">Ver</span>
                            </Link>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openPdf.mutate(r.id)}
                            disabled={openPdf.isPending && openPdf.variables === r.id}
                          >
                            {openPdf.isPending && openPdf.variables === r.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Download className="h-4 w-4" />
                            )}
                            <span className="ml-1 hidden md:inline">PDF</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-muted-foreground">
              {total === 0 ? "0 registros" : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} de ${total}`}
            </div>
            <div className="flex items-center gap-2">
              <Label className="text-xs">Por página</Label>
              <Select value={String(pageSize)} onValueChange={(v) => setPageSize(parseInt(v, 10))}>
                <SelectTrigger className="w-[90px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[20, 50, 100, 200].map((n) => (
                    <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button size="icon" variant="outline" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="text-xs px-2 tabular-nums">{page} / {totalPages}</div>
              <Button size="icon" variant="outline" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ============= Helpers de exportação =============

type ExportRow = {
  codigo_relatorio: string | null;
  tipo_servico: string | null;
  numero_escala: string | null;
  opm: string | null;
  livro_id: string | null;
  data_servico: string | null;
  hora_inicio: string | null;
  hora_termino: string | null;
  oficiais: number | null;
  pracas: number | null;
  total_efetivo: number | null;
  viaturas_4_rodas: number | null;
  viaturas_2_rodas: number | null;
  chefe_escala_posto: string | null;
  chefe_escala_nome: string | null;
  coordenador_posto: string | null;
  coordenador_nome: string | null;
  enviado_em: string | null;
};

const EXPORT_HEADERS: Array<[keyof ExportRow, string]> = [
  ["codigo_relatorio", "Código"],
  ["tipo_servico", "Tipo"],
  ["numero_escala", "Nº Escala"],
  ["data_servico", "Data"],
  ["hora_inicio", "Início"],
  ["hora_termino", "Término"],
  ["opm", "OPM"],
  ["livro_id", "Livro ID"],
  ["oficiais", "Oficiais"],
  ["pracas", "Praças"],
  ["total_efetivo", "Total efetivo"],
  ["viaturas_4_rodas", "Vtr 4 rodas"],
  ["viaturas_2_rodas", "Vtr 2 rodas"],
  ["chefe_escala_posto", "Chefe (posto)"],
  ["chefe_escala_nome", "Chefe (nome)"],
  ["coordenador_posto", "Coord. (posto)"],
  ["coordenador_nome", "Coord. (nome)"],
  ["enviado_em", "Enviado em"],
];

function gerarCSV(rows: ExportRow[]) {
  const escape = (v: unknown) => {
    if (v === null || v === undefined) return "";
    const s = String(v).replace(/"/g, '""');
    return /[",\n;]/.test(s) ? `"${s}"` : s;
  };
  const header = EXPORT_HEADERS.map(([, l]) => escape(l)).join(";");
  const body = rows
    .map((r) => EXPORT_HEADERS.map(([k]) => escape(r[k])).join(";"))
    .join("\n");
  const csv = "\uFEFF" + header + "\n" + body;
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `relatorios-${Date.now()}.csv`);
}

async function gerarXLSX(rows: ExportRow[]) {
  const XLSX = await import("xlsx");
  const data = rows.map((r) => {
    const obj: Record<string, unknown> = {};
    for (const [k, l] of EXPORT_HEADERS) obj[l] = r[k];
    return obj;
  });
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Relatorios");
  XLSX.writeFile(wb, `relatorios-${Date.now()}.xlsx`);
}

async function gerarPDF(rows: ExportRow[], filtros: Record<string, string>) {
  const { jsPDF } = await import("jspdf");
  const autoTableMod = await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: "landscape", unit: "pt" });
  doc.setFontSize(14);
  doc.text("Portal DEJEM/Delegada — Relatórios", 40, 40);
  doc.setFontSize(9);
  const filtrosTxt = Object.entries(filtros)
    .filter(([, v]) => v && v !== "TODOS" && v !== "recentes")
    .map(([k, v]) => `${k}: ${v}`)
    .join("  •  ");
  if (filtrosTxt) doc.text(filtrosTxt, 40, 58);
  doc.text(`Gerado em ${new Date().toLocaleString("pt-BR")} • ${rows.length} registros`, 40, filtrosTxt ? 72 : 58);

  const head = [EXPORT_HEADERS.map(([, l]) => l)];
  const body = rows.map((r) => EXPORT_HEADERS.map(([k]) => {
    const v = r[k];
    if (v === null || v === undefined) return "";
    if (k === "enviado_em") return fmtDate(String(v));
    if (k === "data_servico") return fmtDateOnly(String(v));
    if (k === "hora_inicio" || k === "hora_termino") return fmtHora(String(v));
    return String(v);
  }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const autoTable = (autoTableMod as any).default ?? autoTableMod;
  autoTable(doc, {
    head,
    body,
    startY: filtrosTxt ? 82 : 68,
    styles: { fontSize: 7, cellPadding: 3 },
    headStyles: { fillColor: [30, 41, 59] },
    theme: "grid",
  });
  doc.save(`relatorios-${Date.now()}.pdf`);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
