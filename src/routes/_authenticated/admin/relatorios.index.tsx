import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { abrirUrlDownload } from "@/lib/download-url";
import {
  ArrowDownUp,
  AlertTriangle,
  Inbox,
  Clock,
  UserRoundX,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Download,
  Eye,
  FileArchive,
  FileStack,
  FileText,
  Filter as FilterIcon,
  Loader2,
  RefreshCw,
  Search as SearchIcon,
  Trash2,
  X,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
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
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  listRelatoriosAdmin,
  getRelatorioPdfAdmin,
  exportRelatoriosAdmin,
  zipRelatoriosAdmin,
  excluirRelatorioAdmin,
} from "@/lib/admin.functions";
import { useUnidade } from "@/hooks/use-unidade";
import { listarDejemSubtiposAdmin } from "@/lib/dejem-subtipos.functions";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type RelatoriosSearch = {
  q: string;
  tipo: string;
  sub: string;
  di: string;
  df: string;
  periodo: string;
  ano: string;
  mes: string;
  sort: string;
  dl: string;
  suspeita: boolean;
  ausentes: boolean;
  page: number;
  ps: number;
};

function parseSearch(raw: Record<string, unknown>): RelatoriosSearch {
  const str = (v: unknown, d: string) => (typeof v === "string" ? v : d);
  const int = (v: unknown, d: number) => {
    const n = typeof v === "number" ? v : typeof v === "string" ? parseInt(v, 10) : NaN;
    return Number.isFinite(n) ? n : d;
  };
  return {
    q: str(raw.q, ""),
    tipo: str(raw.tipo, "TODOS"),
    sub: str(raw.sub, ""),
    di: str(raw.di, ""),
    df: str(raw.df, ""),
    periodo: str(raw.periodo, "TODOS"),
    ano: str(raw.ano, ""),
    mes: str(raw.mes, ""),
    sort: str(raw.sort, "recentes"),
    dl: str(raw.dl, "todos"),
    suspeita: raw.suspeita === true || raw.suspeita === "true",
    ausentes: raw.ausentes === true || raw.ausentes === "true",
    page: int(raw.page, 1),
    ps: int(raw.ps, 20),
  };
}


export const RELATORIOS_SEARCH_DEFAULTS: RelatoriosSearch = parseSearch({});

export const Route = createFileRoute("/_authenticated/admin/relatorios/")({
  head: () => ({ meta: [
    { title: "Relatórios Recebidos | Portal DEJEM e Delegada" },
    { name: "description", content: "Confira relatórios recebidos, policiais ausentes e downloads da sua unidade." },
    { property: "og:title", content: "Relatórios Recebidos | Portal DEJEM e Delegada" },
    { property: "og:description", content: "Confira relatórios recebidos, policiais ausentes e downloads da sua unidade." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  validateSearch: (raw: Record<string, unknown>) => parseSearch(raw),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps: search, context: { queryClient } }) => {
    const filtros = {
      search: search.q,
      tipo: (search.tipo === "DEJEM" || search.tipo === "DELEGADA" ? search.tipo : "TODOS") as "TODOS" | "DEJEM" | "DELEGADA",
      subtipos: search.sub.split(",").map((s) => s.trim()).filter(Boolean),
      dataInicio: search.di,
      dataFim: search.df,
      campoData: (search.periodo !== "TODOS" ? "envio" : "servico") as "envio" | "servico",
      ano: search.ano,
      mes: search.mes,
      sort: search.sort as any,
      statusDownload: search.dl as any,
      dataSuspeita: search.suspeita,
      comAusentes: search.ausentes,
    };
    void queryClient.prefetchQuery({
      queryKey: ["admin-relatorios", filtros, search.page, search.ps],
      queryFn: () => listRelatoriosAdmin({ data: { ...filtros, page: search.page, pageSize: search.ps } }),
    });
    void queryClient.prefetchQuery({
      queryKey: ["dejem-subtipos-admin"],
      queryFn: () => listarDejemSubtiposAdmin({}),
      staleTime: 5 * 60_000,
    });
  },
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
function relTime(v?: string | null) {
  if (!v) return "—";
  try {
    const d = new Date(v);
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return "agora";
    if (diff < 3600) return `há ${Math.floor(diff / 60)} min`;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const y = new Date(today); y.setDate(y.getDate() - 1);
    const hh = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    if (d >= today) return `hoje ${hh}`;
    if (d >= y) return `ontem ${hh}`;
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) + ` ${hh}`;
  } catch {
    return v;
  }
}
/** Indicador visual discreto: PDF já baixado x ainda novo. */
function DownloadStatusBadge({
  baixado,
  baixadoEm,
  className,
}: {
  baixado?: boolean;
  baixadoEm?: string | null;
  className?: string;
}) {
  if (baixado) {
    return (
      <span
        title={baixadoEm ? `Último download: ${fmtDate(baixadoEm)}` : "PDF já baixado"}
        className={[
          "inline-flex shrink-0 items-center gap-1 rounded-full border border-border/60 bg-muted/70 px-2 py-0.5 text-[10px] font-medium text-muted-foreground",
          className ?? "",
        ].join(" ")}
      >
        <CheckCircle2 className="h-3 w-3" />
        Baixado
      </span>
    );
  }
  return (
    <span
      title="PDF ainda não baixado"
      className={[
        "inline-flex shrink-0 items-center gap-1 rounded-full border border-success/30 bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success",
        className ?? "",
      ].join(" ")}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" />
      Novo
    </span>
  );
}

function AusenciasBadge({ quantidade }: { quantidade: number }) {
  if (quantidade === 0) {
    return null;
  }
  return (
    <Badge variant="outline" className="h-auto gap-1.5 border-warning/40 bg-warning/15 py-1 text-warning-foreground whitespace-normal">
      <UserRoundX className="h-4 w-4 shrink-0" aria-hidden="true" />
      {quantidade} {quantidade === 1 ? "policial ausente" : "policiais ausentes"}
    </Badge>
  );
}

function CategoriaBadge({ tipo, categoria }: { tipo: string | null; categoria?: string | null }) {
  return (
    <Badge variant={tipo === "DEJEM" ? "default" : "secondary"} className="h-auto whitespace-normal break-words py-1">
      {tipo === "DEJEM" ? `DEJEM${categoria?.trim() ? ` · ${categoria.trim()}` : ""}` : "Delegada"}
    </Badge>
  );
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
  // Usa componentes LOCAIS — toISOString() converte para UTC e, no fuso -03,
  // após 21h o dia "de hoje" vira o dia seguinte, quebrando o filtro "Hoje".
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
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

function normalizeTipo(v: string): Tipo {
  return v === "DEJEM" || v === "DELEGADA" ? v : "TODOS";
}
function normalizeSort(v: string): Sort {
  return (["recentes", "antigos", "escala", "responsavel", "data"] as const).includes(v as Sort)
    ? (v as Sort)
    : "recentes";
}
function normalizePeriodo(v: string): Periodo {
  const allowed: readonly Periodo[] = ["TODOS", "HOJE", "7D", "30D", "MES", "ANO"];
  return (allowed as readonly string[]).includes(v) ? (v as Periodo) : "TODOS";
}

function RelatoriosPage() {
  const { data: unidade } = useUnidade();
  const portalTitle = unidade?.nome_portal || "Portal DEJEM/Delegada";
  const listFn = useServerFn(listRelatoriosAdmin);
  const pdfFn = useServerFn(getRelatorioPdfAdmin);
  const exportFn = useServerFn(exportRelatoriosAdmin);
  const zipFn = useServerFn(zipRelatoriosAdmin);
  const excluirFn = useServerFn(excluirRelatorioAdmin);
  const queryClient = useQueryClient();

  const rawSearch = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  const search = rawSearch.q;
  const tipo = normalizeTipo(rawSearch.tipo);
  const subtipos = useMemo(
    () => rawSearch.sub.split(",").map((s) => s.trim()).filter(Boolean),
    [rawSearch.sub],
  );
  const dataInicio = rawSearch.di;
  const dataFim = rawSearch.df;
  const periodo = normalizePeriodo(rawSearch.periodo);
  const ano = rawSearch.ano;
  const mes = rawSearch.mes;
  const sort = normalizeSort(rawSearch.sort);
  const statusDownload = (["todos", "novos", "baixados"] as const).includes(
    rawSearch.dl as "todos" | "novos" | "baixados",
  )
    ? (rawSearch.dl as "todos" | "novos" | "baixados")
    : "todos";
  const dataSuspeita = rawSearch.suspeita;
  const comAusentes = rawSearch.ausentes;
  const page = Math.max(1, rawSearch.page);
  const pageSize = Math.max(10, Math.min(500, rawSearch.ps));


  // input local para busca (debounced)
  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => { setSearchInput(search); }, [search]);
  const searchDebounced = useDebounce(searchInput, 300);
  useEffect(() => {
    if (searchDebounced !== search) {
      navigate({ search: (prev: RelatoriosSearch) => ({ ...prev, q: searchDebounced, page: 1 }), replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDebounced]);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  function setField<K extends keyof RelatoriosSearch>(k: K, v: RelatoriosSearch[K], resetPage = true) {
    navigate({
      search: (prev: RelatoriosSearch) => ({ ...prev, [k]: v, ...(resetPage ? { page: 1 } : {}) }),
      replace: true,
    });
  }

  // aplica período rápido — recalcula datas
  function aplicarPeriodo(p: Periodo) {
    const now = new Date();
    if (p === "TODOS") {
      navigate({ search: (prev: RelatoriosSearch) => ({ ...prev, periodo: "TODOS", di: "", df: "", ano: "", mes: "", page: 1 }), replace: true });
      return;
    }
    if (p === "HOJE") {
      const t = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
      navigate({ search: (prev: RelatoriosSearch) => ({ ...prev, periodo: p, di: t, df: t, ano: "", mes: "", page: 1 }), replace: true });
    } else if (p === "7D") {
      const from = new Date(now); from.setDate(now.getDate() - 6);
      navigate({ search: (prev: RelatoriosSearch) => ({ ...prev, periodo: p, di: toISO(from), df: toISO(now), ano: "", mes: "", page: 1 }), replace: true });
    } else if (p === "30D") {
      const from = new Date(now); from.setDate(now.getDate() - 29);
      navigate({ search: (prev: RelatoriosSearch) => ({ ...prev, periodo: p, di: toISO(from), df: toISO(now), ano: "", mes: "", page: 1 }), replace: true });
    } else if (p === "MES") {
      const from = new Date(now.getFullYear(), now.getMonth(), 1);
      const to = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      navigate({ search: (prev: RelatoriosSearch) => ({ ...prev, periodo: p, di: toISO(from), df: toISO(to), ano: "", mes: "", page: 1 }), replace: true });
    } else if (p === "ANO") {
      navigate({ search: (prev: RelatoriosSearch) => ({ ...prev, periodo: p, di: "", df: "", ano: String(now.getFullYear()), mes: "", page: 1 }), replace: true });
    }
  }

  // Períodos rápidos filtram por data de ENVIO (enviado_em);
  // datas manuais continuam filtrando por data de SERVIÇO (data_servico).
  const campoData: "servico" | "envio" = periodo !== "TODOS" ? "envio" : "servico";

  const filtros = useMemo(
    () => ({ search, tipo, subtipos, dataInicio, dataFim, campoData, ano, mes, sort, statusDownload, dataSuspeita, comAusentes }),
    [search, tipo, subtipos, dataInicio, dataFim, campoData, ano, mes, sort, statusDownload, dataSuspeita, comAusentes],
  );

  // Categorias DEJEM cadastradas (para o filtro por grupo)
  const subtiposFn = useServerFn(listarDejemSubtiposAdmin);
  const subtiposQuery = useQuery({
    queryKey: ["dejem-subtipos-admin"],
    queryFn: () => subtiposFn({}),
    staleTime: 5 * 60_000,
  });
  const subtiposDisponiveis = subtiposQuery.data?.subtipos ?? [];

  function toggleSubtipo(nome: string) {
    const atual = new Set(subtipos);
    if (atual.has(nome)) atual.delete(nome);
    else atual.add(nome);
    setField("sub", Array.from(atual).join(","));
  }

  const query = useQuery({
    queryKey: ["admin-relatorios", filtros, page, pageSize],
    queryFn: () => listFn({ data: { ...filtros, page, pageSize } }),
    placeholderData: (prev) => prev,
  });

  const openPdf = useMutation({
    mutationFn: (relatorioId: string) => pdfFn({ data: { relatorioId, intent: "baixar" } }),
    onSuccess: (res) => {
      abrirUrlDownload(res.signed_url, res.filename);
      void queryClient.invalidateQueries({ queryKey: ["admin-relatorios"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    },

    onError: (e: Error) => toast.error(e.message || "Falha ao abrir PDF"),
  });

  const exportMut = useMutation({
    mutationFn: async (opts: { scope: "filtros" | "selecao" }) => {
      const res = await exportFn({ data: { ...filtros, formato: "pdf", page: 1, pageSize: 5000 } });
      const rows = opts.scope === "selecao"
        ? res.rows.filter((r) => selected.has(r.id))
        : res.rows;
      return rows;
    },
    onSuccess: async (rows) => {
      if (rows.length === 0) {
        toast.error("Nenhum registro para exportar.");
        return;
      }
      await gerarPDF(rows, {
        ...filtros,
        dataSuspeita: filtros.dataSuspeita ? "sim" : "não",
        comAusentes: filtros.comAusentes ? "sim" : "não",
        subtipos: filtros.subtipos.join(", "),
      }, portalTitle);
      toast.success(`Exportado (${rows.length} registros)`);
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao exportar"),
  });

  const zipMut = useMutation({
    mutationFn: async (opts: { scope: "filtros" | "selecao" }) => {
      let ids: string[];
      if (opts.scope === "selecao") {
        ids = Array.from(selected);
      } else {
        const res = await exportFn({ data: { ...filtros, formato: "csv", page: 1, pageSize: 5000 } });
        ids = res.rows.map((r) => r.id);
      }
      if (ids.length === 0) throw new Error("Nenhum relatório para baixar");
      if (ids.length > 100) throw new Error(`Máximo de 100 PDFs por ZIP. Selecionados: ${ids.length}. Refine o filtro.`);
      return await zipFn({ data: { ids } });
    },
    onSuccess: (res) => {
      const bin = atob(res.zip_base64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const blob = new Blob([arr], { type: "application/zip" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      if (res.skipped.length > 0) {
        toast.warning(`ZIP baixado (${res.included} PDFs). ${res.skipped.length} não puderam ser incluídos.`);
      } else {
        toast.success(`ZIP baixado com ${res.included} PDF(s).`);
      }
      void queryClient.invalidateQueries({ queryKey: ["admin-relatorios"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao gerar ZIP"),
  });

  const excluirMut = useMutation({
    mutationFn: (relatorioId: string) => excluirFn({ data: { id: relatorioId } }),
    onSuccess: (res) => {
      toast.success(
        res?.codigo_relatorio
          ? `Relatório ${res.codigo_relatorio} excluído.`
          : "Relatório excluído.",
      );
      setSelected((prev) => {
        const next = new Set(prev);
        // não sabemos o id aqui — invalidamos abaixo; seleção obsoleta some no useEffect
        return next;
      });
      queryClient.invalidateQueries({ queryKey: ["admin-relatorios"] });
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao excluir relatório"),
  });

  const rows = query.data?.relatorios ?? [];
  const total = query.data?.total ?? 0;
  const novosTotal = query.data?.novosTotal ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // limpar seleções que não estão mais na página atual — mantemos IDs entre páginas
  const allPageSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const somePageSelected = rows.some((r) => selected.has(r.id));

  function toggleAllPage(v: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const r of rows) {
        if (v) next.add(r.id);
        else next.delete(r.id);
      }
      return next;
    });
  }
  function toggleOne(id: string, v: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (v) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function limparFiltros() {
    navigate({
      search: () => ({
        q: "", tipo: "TODOS", sub: "", di: "", df: "", periodo: "TODOS", ano: "", mes: "",
        sort: "recentes", dl: "todos", suspeita: false, ausentes: false, page: 1, ps: pageSize,

      }),
      replace: true,
    });
    setSearchInput("");
  }

  const hasFiltros =
    !!search || tipo !== "TODOS" || subtipos.length > 0 || !!dataInicio || !!dataFim || !!ano || !!mes || periodo !== "TODOS" || statusDownload !== "todos" || dataSuspeita || comAusentes;

  const periodChips: Array<{ id: Periodo; label: string }> = [
    { id: "HOJE", label: "Hoje" },
    { id: "7D", label: "7 dias" },
    { id: "30D", label: "30 dias" },
    { id: "MES", label: "Mês" },
  ];

  const activeChips: Array<{ key: string; label: string; onRemove: () => void }> = [];
  const destaqueFiltro = [
    statusDownload === "novos" ? "Não baixados" : null,
    comAusentes ? "Com ausentes" : null,
    periodo === "HOJE" ? "Recebidos hoje" : null,
    dataSuspeita ? "Data suspeita" : null,
  ].filter(Boolean).join(" · ");
  if (comAusentes) activeChips.push({ key: "ausentes", label: "Com policiais ausentes", onRemove: () => setField("ausentes", false) });
  if (tipo !== "TODOS") activeChips.push({ key: "tipo", label: `Tipo: ${tipo}`, onRemove: () => setField("tipo", "TODOS") });
  for (const s of subtipos) {
    activeChips.push({
      key: `sub-${s}`,
      label: `Categoria: ${s}`,
      onRemove: () => toggleSubtipo(s),
    });
  }
  if (periodo !== "TODOS") {
    const lbl = periodChips.find((p) => p.id === periodo)?.label ?? periodo;
    activeChips.push({ key: "periodo", label: `Período: ${lbl}`, onRemove: () => aplicarPeriodo("TODOS") });
  }
  if (statusDownload !== "todos") {
    activeChips.push({
      key: "download",
      label: statusDownload === "novos" ? "Ainda não baixados" : "Já baixados",
      onRemove: () => setField("dl", "todos"),
    });
  }
  if (dataSuspeita) {
    activeChips.push({ key: "suspeita", label: "Data suspeita", onRemove: () => setField("suspeita", false) });
  }
  if (dataInicio) activeChips.push({ key: "di", label: `De: ${fmtDateOnly(dataInicio)}`, onRemove: () => setField("di", "") });
  if (dataFim) activeChips.push({ key: "df", label: `Até: ${fmtDateOnly(dataFim)}`, onRemove: () => setField("df", "") });
  if (ano) activeChips.push({ key: "ano", label: `Ano: ${ano}`, onRemove: () => setField("ano", "") });
  if (mes) {
    const mLabel = meses.find(([v]) => v === mes)?.[1] ?? mes;
    activeChips.push({ key: "mes", label: `Mês: ${mLabel}`, onRemove: () => setField("mes", "") });
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      {/* Cabeçalho de página */}
      <section className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div className="min-w-0">
          <p className="admin-section-title">
            Administração
          </p>
          <h1 className="mt-1 font-admin-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            Relatórios
          </h1>
          <p className="mt-1 font-admin-body text-sm text-muted-foreground">
            {total.toLocaleString("pt-BR")} {total === 1 ? "registro" : "registros"} no filtro atual · selecione linhas para exportar apenas o que interessa.
          </p>
          {novosTotal > 0 && (
            <button
              onClick={() => setField("dl", statusDownload === "novos" ? "todos" : "novos")}
              className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-muted/60 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              {novosTotal.toLocaleString("pt-BR")} {novosTotal === 1 ? "PDF novo" : "PDFs novos"}
            </button>
          )}

        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => query.refetch()}
            disabled={query.isFetching}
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
              <Button size="sm" disabled={exportMut.isPending || zipMut.isPending}>
                {exportMut.isPending || zipMut.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span className="ml-1">Baixar</span>
                {selected.size > 0 && (
                  <Badge variant="secondary" className="ml-2">{selected.size}</Badge>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel>PDFs das escalas (nome original)</DropdownMenuLabel>
              {selected.size > 0 ? (
                <DropdownMenuItem
                  onClick={() => zipMut.mutate({ scope: "selecao" })}
                  disabled={zipMut.isPending}
                >
                  <FileArchive className="h-4 w-4 mr-2" /> Baixar ZIP dos selecionados ({selected.size})
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem disabled>
                  <FileArchive className="h-4 w-4 mr-2" /> Selecione relatórios para baixar em ZIP
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuLabel>PDFs (filtro atual)</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => exportMut.mutate({ scope: "filtros" })}>
                <FileText className="h-4 w-4 mr-2" /> PDF
              </DropdownMenuItem>
              {selected.size > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>PDFs — só selecionados ({selected.size})</DropdownMenuLabel>
                  <DropdownMenuItem onClick={() => exportMut.mutate({ scope: "selecao" })}>
                    <FileText className="h-4 w-4 mr-2" /> PDF
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </section>

      {destaqueFiltro && (
        <section className="flex flex-col gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <FilterIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="font-admin-display font-bold">Filtro ativo: {destaqueFiltro}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {query.isFetching
                  ? "Atualizando quantidade…"
                  : `${total.toLocaleString("pt-BR")} ${total === 1 ? "relatório encontrado" : "relatórios encontrados"}.`}
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" className="w-full shrink-0 sm:w-auto" onClick={limparFiltros}>
            <X className="h-4 w-4" />
            Limpar filtro
          </Button>
        </section>
      )}

      <Card className="admin-card border-border/60">
        <CardContent className="space-y-4 pt-6 font-admin-body">
          {selected.size > 0 && (
            <div className="flex items-center justify-between rounded-lg border border-primary/20 bg-primary/10 px-3 py-2 text-sm">
              <span>
                <strong>{selected.size}</strong> relatório(s) selecionado(s)
              </span>
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                <X className="h-4 w-4 mr-1" /> Limpar seleção
              </Button>
            </div>
          )}

          <div role="group" aria-label="Filtros rápidos" className="flex flex-wrap gap-2">
            {[
              { label: "Não baixados", icon: Inbox, active: statusDownload === "novos", toggle: () => setField("dl", statusDownload === "novos" ? "todos" : "novos") },
              { label: "Com ausentes", icon: UserRoundX, active: comAusentes, toggle: () => setField("ausentes", !comAusentes) },
              { label: "Recebidos hoje", icon: Clock, active: periodo === "HOJE", toggle: () => aplicarPeriodo(periodo === "HOJE" ? "TODOS" : "HOJE") },
              { label: "Data suspeita", icon: AlertTriangle, active: dataSuspeita, toggle: () => setField("suspeita", !dataSuspeita) },
            ].map(({ label, icon: Icon, active, toggle }) => (
              <Button key={label} variant={active ? "default" : "outline"} size="sm" aria-pressed={active} onClick={toggle} className="gap-2">
                <Icon className="h-4 w-4" />{label}
              </Button>
            ))}
          </div>

          {/* Barra de filtros em linha única */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar por código, escala, nome, RE, OPM…"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Chips de período */}
            <div className="hidden items-center gap-1 rounded-lg border border-border/60 bg-muted/40 p-1 md:flex">
              {periodChips.map((c) => {
                const active = periodo === c.id;
                return (
                  <Button
                    key={c.id}
                    size="sm"
                    variant={active ? "default" : "ghost"}
                    className="h-7 px-3 text-xs"
                    onClick={() => aplicarPeriodo(active ? "TODOS" : c.id)}
                  >
                    {c.label}
                  </Button>
                );
              })}
            </div>

            <Select value={tipo} onValueChange={(v) => setField("tipo", v)}>
              <SelectTrigger className="w-[140px] shrink-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TODOS">Todos os tipos</SelectItem>
                <SelectItem value="DEJEM">DEJEM</SelectItem>
                <SelectItem value="DELEGADA">Delegada</SelectItem>
              </SelectContent>
            </Select>

            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 shrink-0 justify-between gap-2 px-3 font-normal"
                  disabled={tipo === "DELEGADA"}
                >
                  <span className="truncate">
                    {subtipos.length === 0
                      ? "Todas as categorias"
                      : subtipos.length === 1
                        ? subtipos[0]
                        : `${subtipos.length} categorias`}
                  </span>
                  <FilterIcon className="h-3.5 w-3.5 opacity-60" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-64 p-2">
                <div className="px-2 pb-2 text-xs font-medium text-muted-foreground">
                  Categoria DEJEM
                </div>
                <div className="max-h-64 space-y-1 overflow-y-auto">
                  {subtiposDisponiveis.length === 0 ? (
                    <p className="px-2 py-1.5 text-xs text-muted-foreground">
                      Nenhuma categoria cadastrada.
                    </p>
                  ) : (
                    subtiposDisponiveis.map((s) => (
                      <label
                        key={s.id}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
                      >
                        <Checkbox
                          checked={subtipos.includes(s.nome)}
                          onCheckedChange={() => toggleSubtipo(s.nome)}
                        />
                        <span className="truncate">{s.nome}</span>
                      </label>
                    ))
                  )}
                </div>
                {subtipos.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-1 w-full"
                    onClick={() => setField("sub", "")}
                  >
                    Limpar categorias
                  </Button>
                )}
              </PopoverContent>
            </Popover>

            <Select value={statusDownload} onValueChange={(v) => setField("dl", v)}>
              <SelectTrigger className="w-[165px] shrink-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Baixados e novos</SelectItem>
                <SelectItem value="novos">Somente novos</SelectItem>
                <SelectItem value="baixados">Somente baixados</SelectItem>
              </SelectContent>
            </Select>

            <Collapsible open={filtersOpen} onOpenChange={setFiltersOpen}>
              <CollapsibleTrigger asChild>
                <Button variant="outline" size="sm" className="shrink-0">
                  <FilterIcon className="h-4 w-4" />
                  <span className="ml-1 hidden sm:inline">Mais filtros</span>
                  {(dataInicio || dataFim || ano || mes) ? (
                    <Badge className="ml-2" variant="secondary">•</Badge>
                  ) : null}
                </Button>
              </CollapsibleTrigger>
            </Collapsible>

            <Select value={sort} onValueChange={(v) => setField("sort", v)}>
              <SelectTrigger className="w-[160px] shrink-0">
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

          {/* Chips de filtros ativos */}
          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {activeChips.map((c) => (
                <Button
                  variant="ghost" size="sm"
                  key={c.key}
                  onClick={c.onRemove}
                  className="group inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/15"
                >
                  {c.label}
                  <X className="h-3 w-3 opacity-60 group-hover:opacity-100" />
                </Button>
              ))}
              <button
                onClick={limparFiltros}
                className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
              >
                Limpar todos
              </button>
            </div>
          )}

          <Collapsible open={filtersOpen} onOpenChange={setFiltersOpen}>
            <CollapsibleContent>
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-border/60 bg-muted/40 p-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <Label className="text-xs">Data inicial</Label>
                  <Input
                    type="date"
                    value={dataInicio}
                    onChange={(e) => navigate({ search: (prev: RelatoriosSearch) => ({ ...prev, di: e.target.value, periodo: "TODOS", page: 1 }), replace: true })}
                  />
                </div>
                <div>
                  <Label className="text-xs">Data final</Label>
                  <Input
                    type="date"
                    value={dataFim}
                    onChange={(e) => navigate({ search: (prev: RelatoriosSearch) => ({ ...prev, df: e.target.value, periodo: "TODOS", page: 1 }), replace: true })}
                  />
                </div>
                <div>
                  <Label className="text-xs">Ano</Label>
                  <Select
                    value={ano || "TODOS"}
                    onValueChange={(v) => navigate({ search: (prev: RelatoriosSearch) => ({ ...prev, ano: v === "TODOS" ? "" : v, periodo: "TODOS", page: 1 }), replace: true })}
                  >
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
                  <Select
                    value={mes || "TODOS"}
                    onValueChange={(v) => navigate({ search: (prev: RelatoriosSearch) => ({ ...prev, mes: v === "TODOS" ? "" : v, periodo: "TODOS", page: 1 }), replace: true })}
                  >
                    <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="TODOS">Todos</SelectItem>
                      {meses.map(([v, l]) => (
                        <SelectItem key={v} value={v}>{l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>


          {/* Mobile: card list */}
          {query.isError ? (
            <div role="alert" className="flex flex-wrap items-center gap-3 border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              Não foi possível carregar os relatórios e suas ausências.
              <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
                <RefreshCw className="mr-2 h-4 w-4" /> Tentar novamente
              </Button>
            </div>
          ) : null}
          {!query.isError ? <>
          <div className="space-y-2 md:hidden">
            {query.isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />
              ))
            ) : rows.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border/60 py-10 text-center text-sm text-muted-foreground">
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
              rows.map((r) => {
                const isSel = selected.has(r.id);
                return (
                <div
                  key={r.id}
                  className={[
                    "relative overflow-hidden rounded-xl border bg-card p-4 shadow-admin-card transition-all hover:shadow-admin-hover",
                    isSel ? "border-primary/50 ring-1 ring-primary/30" : "border-border/60",
                  ].join(" ")}
                >

                  <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2">
                    <Checkbox
                      className="mt-1"
                      checked={isSel}
                      onCheckedChange={(v) => toggleOne(r.id, !!v)}
                      aria-label="Selecionar"
                    />
                    <Link
                      to="/admin/relatorios/$id"
                      params={{ id: r.id }}
                      className="min-w-0 block"
                    >
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <CategoriaBadge tipo={r.tipo_servico} categoria={r.dejem_subtipo} />
                        <AusenciasBadge quantidade={r.quantidade_ausentes} />
                      </div>
                      <DownloadStatusBadge baixado={r.baixado} baixadoEm={r.baixado_em} />
                      <p className="mt-1 truncate text-sm font-semibold">
                        {r.opm}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {r.chefe_escala_posto} {r.chefe_escala_nome}
                      </p>
                    </Link>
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
                    <div className="flex items-center gap-1">
                      <Button asChild size="sm" variant="ghost" className="h-8 px-2">
                        <Link to="/admin/relatorios/$id" params={{ id: r.id }} title="Ver detalhes">
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8"
                        onClick={() => openPdf.mutate(r.id)}
                        disabled={openPdf.isPending && openPdf.variables === r.id}
                      >
                        {openPdf.isPending && openPdf.variables === r.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        <span className="ml-1">PDF</span>
                      </Button>
                      <ExcluirRelatorioButton
                        codigo={r.codigo_relatorio}
                        pending={excluirMut.isPending && excluirMut.variables === r.id}
                        onConfirm={() => excluirMut.mutate(r.id)}
                        size="sm"
                      />
                    </div>
                  </div>
                </div>
                );
              })
            )}
          </div>

          {/* Desktop: table */}
          <div className="hidden overflow-x-auto rounded-xl border border-border/60 bg-card md:block">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow className="border-b border-border/60 hover:bg-transparent">
                  <TableHead className="w-10 font-admin-display">
                    <Checkbox
                      checked={allPageSelected ? true : somePageSelected ? "indeterminate" : false}
                      onCheckedChange={(v) => toggleAllPage(!!v)}
                      aria-label="Selecionar todos da página"
                    />
                  </TableHead>
                  <TableHead className="min-w-[190px] text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Serviço / Ausências</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Download</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Data</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">OPM</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Responsável</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Enviado</TableHead>
                  <TableHead className="text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={8}>
                        <div className="h-6 rounded bg-muted animate-pulse" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-16 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                        <div className="grid h-14 w-14 place-items-center rounded-full bg-muted">
                          <SearchIcon className="h-6 w-6 opacity-50" />
                        </div>
                        <div className="text-sm">
                          Nenhum relatório encontrado com os filtros atuais.
                        </div>
                        {hasFiltros ? (
                          <Button size="sm" variant="outline" onClick={limparFiltros}>
                            <X className="h-4 w-4 mr-1" /> Limpar filtros
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((r) => {
                    const isSel = selected.has(r.id);
                    return (
                    <TableRow
                      key={r.id}
                      className={[
                        "group border-b border-border/40 transition-colors",
                        isSel ? "bg-primary/5 hover:bg-primary/10" : "hover:bg-muted/50",
                      ].join(" ")}
                    >
                      <TableCell>
                        <Checkbox
                          checked={isSel}
                          onCheckedChange={(v) => toggleOne(r.id, !!v)}
                          aria-label="Selecionar"
                        />
                      </TableCell>

                      <TableCell>
                        <Link
                          to="/admin/relatorios/$id"
                          params={{ id: r.id }}
                          className="block leading-tight"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <CategoriaBadge tipo={r.tipo_servico} categoria={r.dejem_subtipo} />
                            <AusenciasBadge quantidade={r.quantidade_ausentes} />
                          </div>
                          {r.numero_escala ? (
                            <div className="mt-0.5 text-[10px] text-muted-foreground">
                              Escala {r.numero_escala}
                            </div>
                          ) : null}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <DownloadStatusBadge baixado={r.baixado} baixadoEm={r.baixado_em} />
                      </TableCell>
                      <TableCell className="tabular-nums">{fmtDateOnly(r.data_servico)}</TableCell>
                      <TableCell className="max-w-[220px] truncate font-medium">{r.opm}</TableCell>
                      <TableCell className="max-w-[240px] text-sm">
                        <Link
                          to="/admin/relatorios/$id"
                          params={{ id: r.id }}
                          className="flex items-center gap-2.5"
                        >
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground">
                            {(r.chefe_escala_nome ?? "PM")
                              .split(" ")
                              .filter((p) => p.length > 2 || p === p.toUpperCase())
                              .map((p) => p[0])
                              .slice(0, 2)
                              .join("")
                              .toUpperCase() || "PM"}
                          </span>
                          <span className="min-w-0 truncate">
                            <span className="text-muted-foreground">{r.chefe_escala_posto}</span>{" "}
                            <span className="font-medium">{r.chefe_escala_nome}</span>
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground tabular-nums">
                        {relTime(r.enviado_em)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1 opacity-70 transition-opacity group-hover:opacity-100">
                          <Button asChild size="sm" variant="ghost" className="h-8 px-2">
                            <Link to="/admin/relatorios/$id" params={{ id: r.id }}>
                              <Eye className="h-4 w-4" />
                              <span className="ml-1 hidden lg:inline">Ver</span>
                            </Link>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 px-2"
                            onClick={() => openPdf.mutate(r.id)}
                            disabled={openPdf.isPending && openPdf.variables === r.id}
                          >
                            {openPdf.isPending && openPdf.variables === r.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Download className="h-4 w-4" />
                            )}
                            <span className="ml-1 hidden lg:inline">PDF</span>
                          </Button>
                          <ExcluirRelatorioButton
                            codigo={r.codigo_relatorio}
                            pending={excluirMut.isPending && excluirMut.variables === r.id}
                            onConfirm={() => excluirMut.mutate(r.id)}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                    );
                  })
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
              <Select value={String(pageSize)} onValueChange={(v) => setField("ps", parseInt(v, 10))}>
                <SelectTrigger className="w-[90px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[20, 50, 100, 200].map((n) => (
                    <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="icon"
                variant="outline"
                onClick={() => setField("page", Math.max(1, page - 1), false)}
                disabled={page <= 1}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="text-xs px-2 tabular-nums">{page} / {totalPages}</div>
              <Button
                size="icon"
                variant="outline"
                onClick={() => setField("page", Math.min(totalPages, page + 1), false)}
                disabled={page >= totalPages}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
          </> : null}
        </CardContent>
      </Card>

    </div>
  );
}

// ============= Helpers de exportação =============

type ExportRow = {
  id: string;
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

async function gerarPDF(rows: ExportRow[], filtros: Record<string, string>, portalTitle: string) {
  const { jsPDF } = await import("jspdf");
  const autoTableMod = await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: "landscape", unit: "pt" });
  doc.setFontSize(14);
  doc.text(`${portalTitle} — Relatórios`, 40, 40);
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

function ExcluirRelatorioButton({
  codigo,
  pending,
  onConfirm,
  size = "sm",
}: {
  codigo: string | null;
  pending: boolean;
  onConfirm: () => void;
  size?: "sm" | "default";
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          size={size}
          variant="outline"
          className="h-8 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
          disabled={pending}
          title="Excluir relatório"
        >
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Trash2 className="h-4 w-4" />
          )}
          <span className="ml-1 hidden lg:inline">Excluir</span>
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir relatório?</AlertDialogTitle>
          <AlertDialogDescription>
            {codigo ? (
              <>
                O relatório <span className="font-semibold">{codigo}</span> e todos os
                dados vinculados (equipe, distribuição, anexos e PDF) serão removidos
                permanentemente. Esta ação não pode ser desfeita.
              </>
            ) : (
              <>
                O relatório e todos os dados vinculados serão removidos
                permanentemente. Esta ação não pode ser desfeita.
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Excluir definitivamente
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
