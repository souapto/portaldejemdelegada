import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { formatarEnvioBrasilia } from "@/lib/escala-versoes";
import { Clock, Download, Eye, FileText, FolderTree, Loader2, Search, ShieldCheck, Siren, Trash2, UploadCloud } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PdfInlineViewer } from "@/components/relatorio/pdf-inline-viewer";
import { supabase } from "@/integrations/supabase/client";
import {
  listEscalasAdmin,
  registrarEscalaUpload,
  excluirEscalaAdmin,
  parseCodigoDoNomeArquivo,
  lerDadosEscalaUpload,
} from "@/lib/escalas.functions";
import { nomeEscalaNoPadrao, sufixoNomeEscala } from "@/lib/escala-dados-pdf";
import { buildEscalaFilename } from "@/lib/relatorio-nome-pdf";
import { Label } from "@/components/ui/label";
import { SincronizarPastaEscalas } from "@/components/admin/sincronizar-pasta-escalas";
import { listarEscalaGruposAtivos } from "@/lib/escala-grupos.functions";
import { listarPendentesDaEscala, completarComEscalaCadastrada } from "@/lib/relatorio-composicao.functions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/admin/empty-state";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { escalaRecente } from "@/lib/escala-versoes";
import { baixarArquivosEscala, salvarPdfSeparado, type ArquivoEscala } from "@/lib/escala-download";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const SEM_GRUPO = "__sem_grupo__";

export const Route = createFileRoute("/_authenticated/admin/escalas")({
  loader: async ({ context: { queryClient } }) => {
    void queryClient.prefetchQuery({
      queryKey: ["admin-escalas", ""],
      queryFn: () => listEscalasAdmin({ data: { search: "", page: 1, pageSize: 200 } }),
      staleTime: 15_000,
    });
    void queryClient.prefetchQuery({
      queryKey: ["escala-grupos-ativos"],
      queryFn: () => listarEscalaGruposAtivos({}),
      staleTime: 60_000,
    });
  },
  head: () => ({ meta: [
    { title: "Escalas disponíveis — Portal DEJEM e Delegada" },
    { name: "description", content: "Consulte novas escalas, categorias DEJEM e versões atualizadas; baixe PDFs individuais." },
    { property: "og:title", content: "Escalas — Portal DEJEM e Delegada" },
    { property: "og:description", content: "Escalas disponíveis, histórico de atualizações e download de PDFs separados." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminEscalasPage,
});

type Tipo = "DEJEM" | "DELEGADA";

function fmtBytes(n?: number | null) {
  if (!n && n !== 0) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}
function fmtDate(v?: string | null) {
  if (!v) return "—";
  try { return new Date(v).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }); } catch { return v; }
}

function AdminEscalasPage() {
  const qc = useQueryClient();
  const listFn = useServerFn(listEscalasAdmin);
  const registrarFn = useServerFn(registrarEscalaUpload);
  const pendentesFn = useServerFn(listarPendentesDaEscala);
  const completarFn = useServerFn(completarComEscalaCadastrada);
  const [pendentes, setPendentes] = useState<{ id: string; codigo_relatorio: string; escalaId: string; codigo: string }[]>([]);
  const [completando, setCompletando] = useState(false);
  const excluirFn = useServerFn(excluirEscalaAdmin);
  const listarGruposFn = useServerFn(listarEscalaGruposAtivos);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [agora, setAgora] = useState(0);
  useEffect(() => {
    setAgora(Date.now());
    const timer = setInterval(() => setAgora(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const [filtro, setFiltro] = useState<"TODOS" | Tipo>("TODOS");
  const [grupoFiltro, setGrupoFiltro] = useState<string>("TODOS");
  const [visao, setVisao] = useState<"atuais" | "anteriores">("atuais");
  const [aba, setAba] = useState<"enviar" | "ultimos" | "disponiveis">("disponiveis");
  const [uploading, setUploading] = useState<{ DEJEM: number; DELEGADA: number }>({ DEJEM: 0, DELEGADA: 0 });
  const [grupoDejem, setGrupoDejem] = useState<string>(SEM_GRUPO);
  const lerDadosFn = useServerFn(lerDadosEscalaUpload);
  const [conferir, setConferir] = useState<null | {
    arquivo: string; tipo: Tipo; codigo: string; data: string; inicio: string; termino: string; operacao: string;
    resolver: (v: null | { codigo: string; data: string; inicio: string; termino: string; operacao: string }) => void;
  }>(null);
  function pedirConferencia(arquivo: string, tipo: Tipo, d: { codigo: string; data: string; inicio: string; termino: string }) {
    return new Promise<null | { codigo: string; data: string; inicio: string; termino: string; operacao: string }>((resolver) =>
      setConferir({ arquivo, tipo, ...d, operacao: "", resolver }));
  }
  const dejemRef = useRef<HTMLInputElement>(null);
  const delegadaRef = useRef<HTMLInputElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-escalas", search, page],
    queryFn: () => listFn({ data: { search, page, pageSize: 200 } }),
    staleTime: 15_000,
  });

  const { data: gruposData } = useQuery({
    queryKey: ["escala-grupos-ativos"],
    queryFn: () => listarGruposFn({}),
    staleTime: 60_000,
  });
  const grupos = (gruposData?.grupos ?? []) as { id: string; nome: string; ordem: number }[];

  const excluirMut = useMutation({
    mutationFn: (id: string) => excluirFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Escala excluída");
      qc.invalidateQueries({ queryKey: ["admin-escalas"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function handleFiles(tipo: Tipo, files: FileList | File[] | null, ref: React.RefObject<HTMLInputElement | null>, grupoOverride?: string) {
    if (!files || files.length === 0) return;
    const grupoEscolhido = grupoOverride ?? grupoDejem;
    // Snapshot do grupo NO MOMENTO do clique — assim o admin pode trocar a pasta
    // e disparar o próximo upload sem esperar o anterior terminar.
    const grupoIdSnapshot = tipo === "DEJEM" && grupoEscolhido !== SEM_GRUPO ? grupoEscolhido : "";
    const grupoNome = tipo === "DEJEM"
      ? (grupos.find((g) => g.id === grupoIdSnapshot)?.nome ?? "")
      : "";
    const fileArr = Array.from(files);
    // libera o input imediatamente para permitir novos envios em paralelo
    if (ref.current) ref.current.value = "";
    setUploading((u) => ({ ...u, [tipo]: u[tipo] + 1 }));

    let ok = 0;
    let fail = 0;
    const resumo = { nova: 0, atualizada: 0, anterior: 0 };
    for (const file of fileArr) {
      try {
        // Nome no padrão: segue como sempre. Fora do padrão: lê o PDF e monta o nome.
        const noPadrao = nomeEscalaNoPadrao(file.name);
        let codigo = noPadrao ? (parseCodigoDoNomeArquivo(file.name) ?? "") : "";
        if (noPadrao && !codigo) throw new Error(`Nome fora do padrão: ${file.name}`);
        const ts = Date.now();
        const rand = Math.random().toString(36).slice(2, 8);
        const safeName = file.name.replace(/[^A-Za-z0-9._-]+/g, "_");
        const grupoSeg = tipo === "DEJEM" ? `${grupoIdSnapshot || "sem-grupo"}/` : "";
        const { data: usuario } = await supabase.auth.getUser();
        if (!usuario.user) throw new Error("Entre novamente no painel.");
        const storagePath = `${usuario.user.id}/${tipo.toLowerCase()}/${grupoSeg}${codigo || "auto"}/${ts}_${rand}_${safeName}`;

        const { error: upErr } = await supabase.storage
          .from("escalas")
          .upload(storagePath, file, {
            contentType: file.type || "application/pdf",
            upsert: false,
          });
        if (upErr) throw upErr;

        let nomeArquivo = file.name;
        if (!noPadrao) {
          const lido = await lerDadosFn({ data: { storage_path: storagePath } });
          let d = { codigo: lido.codigo ?? "", data: lido.data_servico ?? "", inicio: lido.hora_inicio ?? "", termino: lido.hora_termino ?? "", operacao: "" };
          if (tipo === "DELEGADA" || !d.codigo || !d.data || !d.inicio || !d.termino) {
            const conf = await pedirConferencia(file.name, tipo, d);
            if (!conf) {
              await supabase.storage.from("escalas").remove([storagePath]);
              throw new Error("envio cancelado.");
            }
            d = conf;
          }
          const montado = buildEscalaFilename({
            numero_escala: d.codigo, data_servico: d.data, hora_inicio: d.inicio, hora_termino: d.termino,
            tipo_servico: sufixoNomeEscala(tipo, grupoNome, d.operacao),
          });
          if (!montado) throw new Error("não foi possível montar o nome padrão.");
          nomeArquivo = montado;
          codigo = d.codigo;
        }

        const resultado = await registrarFn({
          data: {
            nome_arquivo: nomeArquivo,
            storage_path: storagePath,
            tamanho_bytes: file.size,
            tipo,
            grupo_id: grupoIdSnapshot || null,
          },
        });
        ok++;
        resumo[resultado.situacao]++;
        const v = (n: number) => (n === 0 ? "versão sem número" : `versão ${n}`);
        const primeiraTxt = `Primeira versão enviada em ${formatarEnvioBrasilia(resultado.primeira?.enviado_em)}.`;
        if (resultado.situacao === "atualizada") toast.success(`Escala ${codigo} atualizada para a ${v(resultado.enviada?.versao ?? 0)}`, {
          duration: Infinity, closeButton: true,
          description: `Nova: ${resultado.enviada?.nome_arquivo}. Substituiu: ${resultado.substituida?.nome_arquivo} (${v(resultado.substituida?.versao ?? 0)}), enviada em ${formatarEnvioBrasilia(resultado.substituida?.enviado_em)}. ${primeiraTxt}`,
        });
        if (resultado.situacao === "anterior") toast.warning(`Escala ${codigo}: a versão atual foi mantida`, {
          duration: Infinity, closeButton: true,
          description: `O arquivo enviado (${v(resultado.enviada?.versao ?? 0)}) tem número menor ou igual ao da versão em vigor: ${resultado.vigente?.nome_arquivo} (${v(resultado.vigente?.versao ?? 0)}), enviada em ${formatarEnvioBrasilia(resultado.vigente?.enviado_em)}. ${primeiraTxt}`,
        });
        if (resultado.situacao !== "anterior") {
          try {
            const encontrados = await pendentesFn({ data: { escalaId: resultado.escala.id } });
            setPendentes((atuais) => [...atuais.filter((p) => p.codigo !== codigo), ...encontrados.pendentes.map((p) => ({ ...p, codigo, escalaId: resultado.escala.id }))]);
          } catch { toast.info(`Escala ${codigo} cadastrada; não foi possível conferir os relatórios pendentes agora.`); }
        }
      } catch (err) {
        fail++;
        toast.error(`Falha em ${file.name}: ${(err as Error).message}`);
      }
    }
    setUploading((u) => ({ ...u, [tipo]: Math.max(0, u[tipo] - 1) }));
    if (ok > 0) {
      const sufixo = tipo === "DEJEM" && grupoNome ? ` — ${grupoNome}` : "";
      toast.success(`${tipo}${sufixo}: ${resumo.nova} nova(s), ${resumo.atualizada} atualização(ões), ${resumo.anterior} anterior(es), ${fail} falha(s).`, { duration: 8000 });
    }
    qc.invalidateQueries({ queryKey: ["admin-escalas"] });
  }

  async function completarPendentes() {
    if (completando) return;
    setCompletando(true);
    const falhas: typeof pendentes = [];
    for (const p of pendentes) {
      try {
        await completarFn({ data: { relatorioId: p.id, escalaId: p.escalaId } });
        toast.success(`Relatório ${p.codigo_relatorio} completado.`);
      } catch (e) { falhas.push(p); toast.error(e instanceof Error ? e.message : "Não foi possível completar o relatório."); }
    }
    setPendentes(falhas); setCompletando(false);
    void qc.invalidateQueries({ queryKey: ["admin-relatorios"] });
    void qc.invalidateQueries({ queryKey: ["admin-relatorio"] });
  }

  const [viewer, setViewer] = useState<{ url: string; nome: string } | null>(null);
  const [viewerLoading, setViewerLoading] = useState(false);

  const [selecionadas, setSelecionadas] = useState<Set<string>>(new Set());
  const [download, setDownload] = useState<{ total: number; concluidos: number } | null>(null);
  const [falhasDownload, setFalhasDownload] = useState<ArquivoEscala[]>([]);
  const downloadLock = useRef(false);
  async function baixar(arquivos: ArquivoEscala[]) {
    if (downloadLock.current || !arquivos.length) return;
    downloadLock.current = true;
    setFalhasDownload([]);
    setDownload({ total: arquivos.length, concluidos: 0 });
    try {
      const falhas = await baixarArquivosEscala(arquivos, async (arquivo) => {
        const { data: pdf, error } = await supabase.storage.from("escalas").download(arquivo.storage_path);
        if (error || !pdf) throw new Error("Não foi possível baixar o PDF.");
        return pdf;
      }, salvarPdfSeparado, (concluidos) => setDownload({ total: arquivos.length, concluidos }));
      setFalhasDownload(falhas);
      if (falhas.length) toast.error(`${falhas.length} arquivo(s) não puderam ser baixados. Tente novamente.`);
      else toast.success(`${arquivos.length} PDF(s) enviado(s) para download.`);
    } finally {
      setDownload(null);
      downloadLock.current = false;
    }
  }

  async function visualizar(path: string, nome: string) {
    setViewerLoading(true);
    try {
      const { data, error } = await supabase.storage
        .from("escalas")
        .createSignedUrl(path, 300);
      if (error) throw error;
      setViewer({ url: data.signedUrl, nome });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setViewerLoading(false);
    }
  }

  const escalas = data?.escalas ?? [];
  const escalasFiltradas = useMemo(() => {
    return escalas.filter((e) => {
      if (filtro !== "TODOS" && e.tipo !== filtro) return false;
      if (grupoFiltro !== "TODOS" && e.grupo_id !== grupoFiltro) return false;
      const isLatest = e.atual;
      if (visao === "atuais" && !isLatest) return false;
      if (visao === "anteriores" && isLatest) return false;
      return true;
    });
  }, [escalas, filtro, grupoFiltro, visao]);
  const totAtuais = escalas.filter((e) => e.atual).length;
  const totAnteriores = escalas.length - totAtuais;
  const totDejem = useMemo(() => escalas.filter((e) => e.tipo === "DEJEM").length, [escalas]);
  const totDelegada = useMemo(() => escalas.filter((e) => e.tipo === "DELEGADA").length, [escalas]);

  useEffect(() => {
    const visiveis = new Set(escalasFiltradas.map((e) => e.id));
    setSelecionadas((antes) => {
      const depois = new Set([...antes].filter((id) => visiveis.has(id)));
      return depois.size === antes.size ? antes : depois;
    });
  }, [escalasFiltradas]);
  const recentes = escalasFiltradas.filter((e) => e.atual && escalaRecente(e.enviado_em, agora)).length;
  function selecionar(id: string, marcado: boolean) {
    setSelecionadas((antes) => {
      const proximo = new Set(antes);
      if (marcado) proximo.add(id); else proximo.delete(id);
      return proximo;
    });
  }

  const ultimoPorGrupo = useMemo(() => {
    const map = new Map<string, { nome: string; tipo: string; enviado_em: string; total: number }>();
    const add = (key: string, nome: string, tipo: string, enviado_em: string) => {
      const cur = map.get(key);
      if (!cur || enviado_em > cur.enviado_em) {
        map.set(key, { nome, tipo, enviado_em, total: (cur?.total ?? 0) + 1 });
      } else {
        cur.total += 1;
      }
    };
    for (const e of escalas) {
      if (e.tipo === "DELEGADA") {
        add("__delegada__", "DELEGADA", "DELEGADA", e.enviado_em ?? "");
      } else if (e.grupo_id && e.grupo_id !== "") {
        const gNome = grupos.find((g) => g.id === e.grupo_id)?.nome ?? e.grupo_id;
        add(e.grupo_id, gNome, "DEJEM", e.enviado_em ?? "");
      } else {
        add("__dejem_sem_grupo__", "DEJEM (sem grupo)", "DEJEM", e.enviado_em ?? "");
      }
    }
    return Array.from(map.entries()).sort((a, b) => {
      const dateCmp = b[1].enviado_em.localeCompare(a[1].enviado_em);
      return dateCmp !== 0 ? dateCmp : a[1].nome.localeCompare(b[1].nome, "pt-BR");
    });
  }, [escalas, grupos]);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      {pendentes.length > 0 && <section className="space-y-3 border-l-4 border-warning bg-warning/10 p-4">
        <h2 className="font-semibold">{pendentes.length} relatório(s) aguardando esta escala</h2>
        <p className="text-sm text-muted-foreground">Escalas: {[...new Set(pendentes.map((p) => p.codigo))].join(", ")}. As páginas assinadas serão preservadas.</p>
        <Button disabled={completando} onClick={completarPendentes}>{completando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Confirmar e completar relatórios</Button>
      </section>}
      {/* Page header */}
      <div className="flex flex-col gap-4 border-b border-border/60 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
            <UploadCloud className="h-3.5 w-3.5" />
            Operacional
          </div>
          <h1 className="mt-1 font-admin-display text-3xl font-bold tracking-tight">Escalas</h1>
          <p className="mt-1 max-w-2xl font-admin-body text-sm text-muted-foreground">
            Envie os PDFs separadamente por tipo de serviço. As escalas DEJEM ficam organizadas
            por <strong>grupo (pasta)</strong>. O sistema extrai o ID do nome do arquivo (ou lê do PDF e monta o nome padrão, se o nome vier fora do padrão) e
            disponibiliza sempre a versão mais recente aos usuários.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="shrink-0 rounded-full border border-border/60 bg-muted/40 px-3 py-1.5 text-sm font-medium tabular-nums text-foreground">
            {data?.total ?? 0} arquivo(s)
          </span>
          <Button asChild variant="ghost" size="sm">
            <Link to="/admin/escala-grupos">
              <FolderTree className="h-4 w-4 mr-2" />
              Gerenciar grupos
            </Link>
          </Button>
          <SincronizarPastaEscalas
            existentes={escalas}
            grupos={grupos}
            semGrupo={SEM_GRUPO}
            enviar={(tipo, file, grupo) => handleFiles(tipo, [file], tipo === "DEJEM" ? dejemRef : delegadaRef, grupo)}
          />
        </div>
      </div>

      <Tabs value={aba} onValueChange={(v) => setAba(v as typeof aba)} className="w-full">
        <TabsList className="grid grid-cols-3 w-full sm:w-auto sm:inline-flex">
          <TabsTrigger value="enviar" className="gap-2">
            <UploadCloud className="h-4 w-4" /> Enviar
          </TabsTrigger>
          <TabsTrigger value="ultimos" className="gap-2">
            <Clock className="h-4 w-4" /> Últimos envios
          </TabsTrigger>
          <TabsTrigger value="disponiveis" className="gap-2">
            <FileText className="h-4 w-4" /> Disponíveis
            <Badge variant="secondary" className="ml-1">{data?.total ?? 0}</Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="enviar" className="space-y-4 mt-4">
          <Card className="admin-card border-primary/30 bg-primary/10 shadow-admin-card">
            <CardHeader className="pb-3">
              <CardTitle className="font-admin-display text-base flex items-center gap-2">
                <FolderTree className="h-4 w-4 text-primary" /> Grupo (pasta) para as escalas DEJEM
              </CardTitle>
              <CardDescription>
                Escolha em qual pasta as próximas escalas DEJEM enviadas serão arquivadas. Crie ou
                desative pastas em{" "}
                <Link to="/admin/escala-grupos" className="underline">Grupos de Escalas</Link>.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Select value={grupoDejem} onValueChange={setGrupoDejem}>
                <SelectTrigger className="max-w-sm">
                  <SelectValue placeholder="Selecione o grupo (pasta) das escalas DEJEM…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_GRUPO}>Sem grupo</SelectItem>
                  {grupos.map((g) => (
                    <SelectItem key={g.id} value={g.id}>{g.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <UploadCard
              tipo="DEJEM"
              icon={<ShieldCheck className="h-4 w-4" />}
              exemplo="01JUL26_8585337_DAS 11H00 ÀS 19H00.pdf"
              accent="border-primary/30 bg-primary/5"
              inputRef={dejemRef}
              uploadingCount={uploading.DEJEM}
              disabled={false}
              disabledHint="Selecione o grupo (pasta) acima antes de enviar."
              onChange={(fs) => handleFiles("DEJEM", fs, dejemRef)}
            />
            <UploadCard
              tipo="DELEGADA"
              icon={<Siren className="h-4 w-4" />}
              exemplo="01JUL26_8581106_DAS 04H55 ÀS 12H55 BTL - OPERAÇÕES.pdf"
              accent="border-secondary/40 bg-secondary/10"
              inputRef={delegadaRef}
              uploadingCount={uploading.DELEGADA}
              onChange={(fs) => handleFiles("DELEGADA", fs, delegadaRef)}
            />
          </div>
        </TabsContent>

        <TabsContent value="ultimos" className="mt-4">
          <Card className="admin-card shadow-admin-card">
            <CardHeader>
              <CardTitle className="font-admin-display flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" /> Último envio por pasta/grupo
              </CardTitle>
              <CardDescription>
                Visualize em verde a data/hora do upload mais recente de cada grupo.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {ultimoPorGrupo.length === 0 ? (
                <EmptyState
                  compacto
                  icone={UploadCloud}
                  titulo="Nenhuma escala enviada ainda"
                  descricao="Abra a aba “Enviar”, escolha o grupo e anexe o PDF da escala. Depois disso o histórico aparece aqui."
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {ultimoPorGrupo.map(([key, item]) => (
                    <div
                      key={key}
                      className="rounded-lg border border-border/60 bg-muted/40 p-3 flex items-center justify-between"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold break-words">{item.tipo === "DEJEM" ? `DEJEM · ${item.nome}` : "DELEGADA"}</div>
                        <div className="text-xs text-muted-foreground">{item.total} arquivo(s)</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs text-muted-foreground">{item.tipo}</div>
                        <div className="text-sm font-semibold text-primary">
                          {item.enviado_em ? fmtDate(item.enviado_em) : "—"}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="disponiveis" className="mt-4">
          <Card className="admin-card shadow-admin-card">
            <CardHeader>
              <CardTitle className="font-admin-display">Escalas disponíveis</CardTitle>
              <CardDescription>
                Atuais: {totAtuais} • Anteriores: {totAnteriores} • DEJEM: {totDejem} • DELEGADA: {totDelegada}.
                O sistema sempre entrega a versão mais recente ao policial — as versões antigas ficam arquivadas na aba "Anteriores".
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs value={visao} onValueChange={(v) => setVisao(v as typeof visao)} className="mb-3">
                <TabsList>
                  <TabsTrigger value="atuais">Atuais ({totAtuais})</TabsTrigger>
                  <TabsTrigger value="anteriores">Anteriores ({totAnteriores})</TabsTrigger>
                </TabsList>
              </Tabs>
              <div className="mb-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    placeholder="Buscar por ID ou nome do arquivo"
                    className="pl-8"
                  />
                </div>
                <Select value={grupoFiltro} onValueChange={setGrupoFiltro}>
                  <SelectTrigger className="sm:w-56">
                    <SelectValue placeholder="Grupo (pasta)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TODOS">Todos os grupos</SelectItem>
                    {grupos.map((g) => (
                      <SelectItem key={g.id} value={g.id}>{g.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Tabs value={filtro} onValueChange={(v) => setFiltro(v as typeof filtro)}>
                  <TabsList>
                    <TabsTrigger value="TODOS">Todos</TabsTrigger>
                    <TabsTrigger value="DEJEM">DEJEM</TabsTrigger>
                    <TabsTrigger value="DELEGADA">DELEGADA</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-success text-success-foreground border-success px-3 py-1">{recentes} nova(s) / atualizada(s) · últimas 24h</Badge>
                  <span className="text-sm text-muted-foreground">{selecionadas.size} selecionada(s)</span>
                </div>
                <Button disabled={!!download || !selecionadas.size} onClick={() => baixar(escalasFiltradas.filter((e) => selecionadas.has(e.id)))}>
                  {download ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                  Baixar selecionadas ({selecionadas.size})
                </Button>
              </div>
              {download && <div className="mb-4 space-y-2" role="status"><p className="text-sm">Preparando PDFs: {download.concluidos} de {download.total}</p><Progress value={download.concluidos / download.total * 100} /></div>}
              {falhasDownload.length > 0 && <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-destructive" role="alert">
                <span>Falharam: {falhasDownload.map((e) => e.nome_arquivo).join(", ")}</span>
                <Button variant="outline" disabled={!!download} onClick={() => baixar(falhasDownload)}>Tentar novamente ({falhasDownload.length})</Button>
              </div>}
              <p className="mb-3 text-xs text-muted-foreground">PDFs separados. Se o navegador pedir, permita vários downloads para esta página.</p>
              <div className="space-y-3 sm:hidden">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <Checkbox aria-label="Selecionar todas no celular" disabled={!!download || !escalasFiltradas.length} checked={escalasFiltradas.length > 0 && selecionadas.size === escalasFiltradas.length ? true : selecionadas.size ? "indeterminate" : false} onCheckedChange={(v) => setSelecionadas(v === true ? new Set(escalasFiltradas.map((e) => e.id)) : new Set())} />
                  Selecionar todas nesta página
                </label>
                {isLoading ? <p className="py-4 text-muted-foreground">Carregando…</p> : escalasFiltradas.length === 0 ? <p className="py-4 text-muted-foreground">Nenhuma escala nesta categoria.</p> : escalasFiltradas.map((e) => {
                  const recente = e.atual && escalaRecente(e.enviado_em, agora);
                  const categoria = e.tipo === "DEJEM" ? `DEJEM · ${e.grupo?.nome || "Sem grupo"}` : e.tipo || "Sem classificação";
                  return <article key={e.id} className={`rounded-lg border p-3 ${recente ? "border-success bg-success/10" : "border-border bg-card"}`}>
                    <div className="flex items-start gap-3">
                      <Checkbox className="mt-1 shrink-0" aria-label={`Selecionar PDF ${e.codigo}`} disabled={!!download} checked={selecionadas.has(e.id)} onCheckedChange={(v) => selecionar(e.id, v === true)} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2"><span className="font-mono font-semibold">{e.codigo}</span>{recente && <Badge className="bg-success text-success-foreground border-success">{e.tem_anterior ? "Atualizada" : "Nova"}</Badge>}</div>
                        <p className="mt-1 text-sm font-semibold break-words">{categoria}</p>
                        <p className="mt-1 break-all text-xs text-muted-foreground">{e.nome_arquivo}</p>
                        <p className="mt-2 text-xs text-muted-foreground">{fmtDate(e.enviado_em)} · {e.atual ? "Versão atual" : "Versão anterior"}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex justify-end gap-2">
                      <Button size="sm" variant="outline" title="Visualizar PDF" disabled={viewerLoading} onClick={() => visualizar(e.storage_path, e.nome_arquivo)}><Eye className="h-4 w-4" /></Button>
                      <Button size="sm" disabled={!!download} onClick={() => baixar([e])}><Download className="mr-2 h-4 w-4" />Baixar PDF</Button>
                      <Button size="sm" variant="ghost" title="Excluir escala" className="text-destructive" disabled={excluirMut.isPending || !!download} onClick={() => { if (confirm(`Excluir a escala "${e.nome_arquivo}"?`)) excluirMut.mutate(e.id); }}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </article>;
                })}
              </div>
              <div className="hidden sm:block rounded-md border border-border/60 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10"><Checkbox aria-label="Selecionar todas as escalas visíveis" disabled={!!download || !escalasFiltradas.length} checked={escalasFiltradas.length > 0 && selecionadas.size === escalasFiltradas.length ? true : selecionadas.size ? "indeterminate" : false} onCheckedChange={(v) => setSelecionadas(v === true ? new Set(escalasFiltradas.map((e) => e.id)) : new Set())} /></TableHead>
                      <TableHead>ID</TableHead>
                      <TableHead>Arquivo</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Grupo</TableHead>
                      <TableHead>Tamanho</TableHead>
                      <TableHead>Enviado em</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">Carregando…</TableCell></TableRow>
                    ) : escalasFiltradas.length === 0 ? (
                      <TableRow><TableCell colSpan={8} className="py-10">
                        <EmptyState
                          icone={FileText}
                          titulo="Nenhuma escala nesta categoria"
                          descricao="Ou ainda não houve envio para este tipo de serviço, ou o filtro atual não encontrou resultados. Envie um PDF na aba “Enviar” para começar."
                        />
                      </TableCell></TableRow>
                    ) : (
                      escalasFiltradas.map((e) => {
                        const grupoNome = (e as { grupo?: { nome?: string } | null }).grupo?.nome ?? null;
                        const isLatest = e.atual;
                        return (
                        <TableRow key={e.id} className={isLatest && escalaRecente(e.enviado_em, agora) ? "bg-success/10 border-l-4 border-l-success" : undefined}>
                          <TableCell><Checkbox aria-label={`Selecionar escala ${e.codigo} ${e.nome_arquivo}`} disabled={!!download} checked={selecionadas.has(e.id)} onCheckedChange={(v) => selecionar(e.id, v === true)} /></TableCell>
                          <TableCell className="font-mono">{e.codigo}</TableCell>
                          <TableCell className="min-w-56 max-w-[380px] whitespace-normal">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <span className="font-semibold">{e.tipo === "DEJEM" ? `DEJEM · ${grupoNome || "Sem grupo"}` : e.tipo === "DELEGADA" ? "DELEGADA" : "Sem classificação"}</span>
                              {isLatest && escalaRecente(e.enviado_em, agora) && <Badge className="bg-success text-success-foreground border-success">{e.tem_anterior ? "Atualizada" : "Nova"}</Badge>}
                            </div>
                            <span className="text-xs text-muted-foreground break-words">{e.nome_arquivo}</span>
                          </TableCell>
                          <TableCell>
                            {e.tipo === "DELEGADA" ? (
                              <Badge variant="secondary" className="border-warning/30 bg-warning/15 text-warning-foreground">DELEGADA</Badge>
                            ) : e.tipo === "DEJEM" ? (
                              <Badge variant="secondary">DEJEM</Badge>
                            ) : "—"}
                          </TableCell>
                          <TableCell>
                            {grupoNome ? (
                              <Badge variant="outline" className="font-normal">
                                <FolderTree className="h-3 w-3 mr-1" />
                                {grupoNome}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell>{fmtBytes(e.tamanho_bytes)}</TableCell>
                          <TableCell>
                            <span className={isLatest ? "inline-flex items-center gap-2 text-primary font-medium" : undefined}>
                              {fmtDate(e.enviado_em)}
                              {isLatest ? (
                                <Badge className="bg-primary/15 text-primary hover:bg-primary/20 border-primary/30 font-normal" variant="outline">
                                  versão atual
                                </Badge>
                              ) : <Badge variant="outline">Versão anterior</Badge>}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex gap-1">
                              <Button size="sm" variant="ghost" title="Visualizar" onClick={() => visualizar(e.storage_path, e.nome_arquivo)} disabled={viewerLoading}>
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button size="sm" variant="ghost" title="Baixar" disabled={!!download} onClick={() => baixar([e])}>
                                <Download className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-destructive"
                                onClick={() => {
                                  if (confirm(`Excluir a escala "${e.nome_arquivo}"?`)) excluirMut.mutate(e.id);
                                }}
                                disabled={excluirMut.isPending}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">Página {page} de {Math.max(1, Math.ceil((data?.total ?? 0) / 200))}</span>
                <div className="flex gap-2"><Button variant="outline" disabled={page === 1 || !!download} onClick={() => setPage((p) => p - 1)}>Anterior</Button><Button variant="outline" disabled={page * 200 >= (data?.total ?? 0) || !!download} onClick={() => setPage((p) => p + 1)}>Próxima</Button></div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={!!conferir} onOpenChange={(o) => { if (!o && conferir) { conferir.resolver(null); setConferir(null); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{conferir?.tipo === "DELEGADA" ? "Nome da operação delegada" : "Confira os dados da escala"}</DialogTitle>
          </DialogHeader>
          {conferir && (
            <form
              className="space-y-3"
              onSubmit={(ev) => {
                ev.preventDefault();
                const { resolver, arquivo: _a, tipo: _t, ...dados } = conferir;
                resolver(dados);
                setConferir(null);
              }}
            >
              <p className="break-all text-xs text-muted-foreground">Arquivo: {conferir.arquivo}. O nome será montado no padrão com os dados abaixo.</p>
              {conferir.tipo === "DELEGADA" && (
                <div className="space-y-1">
                  <Label htmlFor="conf-operacao">Nome da operação delegada</Label>
                  <Input id="conf-operacao" required autoFocus placeholder="Ex.: BTL - OPERAÇÕES" value={conferir.operacao} onChange={(e) => setConferir({ ...conferir, operacao: e.target.value })} />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="conf-id">ID da escala</Label>
                  <Input id="conf-id" required inputMode="numeric" pattern="\d{6,8}" value={conferir.codigo} onChange={(e) => setConferir({ ...conferir, codigo: e.target.value.replace(/\D/g, "") })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="conf-data">Dia do serviço</Label>
                  <Input id="conf-data" type="date" required value={conferir.data} onChange={(e) => setConferir({ ...conferir, data: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="conf-inicio">Início</Label>
                  <Input id="conf-inicio" type="time" required value={conferir.inicio} onChange={(e) => setConferir({ ...conferir, inicio: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="conf-termino">Término</Label>
                  <Input id="conf-termino" type="time" required value={conferir.termino} onChange={(e) => setConferir({ ...conferir, termino: e.target.value })} />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => { conferir.resolver(null); setConferir(null); }}>Cancelar</Button>
                <Button type="submit">Salvar escala</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={!!viewer} onOpenChange={(o) => !o && setViewer(null)}>
        <DialogContent className="max-w-5xl h-[90svh] max-h-[90svh] flex flex-col p-0 gap-0">
          <DialogHeader className="px-4 py-3 border-b">
            <DialogTitle className="text-base truncate pr-8">{viewer?.nome ?? "Escala"}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 min-h-0">
            {viewer && <PdfInlineViewer url={viewer.url} />}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function UploadCard({
  tipo,
  icon,
  exemplo,
  accent,
  inputRef,
  uploadingCount,
  disabled = false,
  disabledHint,
  onChange,
}: {
  tipo: Tipo;
  icon: React.ReactNode;
  exemplo: string;
  accent: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
  uploadingCount: number;
  disabled?: boolean;
  disabledHint?: string;
  onChange: (files: FileList | null) => void;
}) {
  const [dragOver, setDragOver] = useState(false);
  const uploading = uploadingCount > 0;
  // Bloqueamos APENAS quando o card está "disabled" (ex.: sem grupo selecionado).
  // Uploads em andamento NÃO bloqueiam novos envios — o admin pode trocar de
  // grupo e enviar outro lote em paralelo.
  const blocked = disabled;

  function filterPdfs(list: FileList | File[]): FileList | null {
    const files = Array.from(list).filter(
      (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name),
    );
    if (files.length === 0) return null;
    const dt = new DataTransfer();
    files.forEach((f) => dt.items.add(f));
    return dt.files;
  }

  return (
    <Card className={`admin-card shadow-admin-card ${accent}`}>
      <CardHeader>
        <CardTitle className="font-admin-display flex items-center gap-2">
          <UploadCloud className="h-4 w-4" /> Enviar escalas — {tipo}
          {uploading && (
            <Badge variant="secondary" className="ml-auto gap-1 font-normal">
              <Loader2 className="h-3 w-3 animate-spin" />
              {uploadingCount} lote(s) enviando…
            </Badge>
          )}
        </CardTitle>
        <CardDescription className="flex items-start gap-2">
          <span className="mt-0.5">{icon}</span>
          <span>
            PDFs de <strong>{tipo}</strong>. Nome no padrão{" "}
            <code className="rounded bg-muted px-1">DATA_ID_DESCRIÇÃO.pdf</code>
            {" "}(ex: <code className="rounded bg-muted px-1">{exemplo}</code>).
            Reenviar com o mesmo ID mantém o histórico e passa a servir a versão mais recente.
          </span>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div
          onDragOver={(e) => { e.preventDefault(); if (!blocked) setDragOver(true); }}
          onDragEnter={(e) => { e.preventDefault(); if (!blocked) setDragOver(true); }}
          onDragLeave={(e) => { e.preventDefault(); setDragOver(false); }}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (blocked) return;
            const files = filterPdfs(e.dataTransfer.files);
            if (!files) {
              toast.error("Arraste apenas arquivos PDF.");
              return;
            }
            onChange(files);
          }}
          onClick={() => !blocked && inputRef.current?.click()}
          role="button"
          tabIndex={0}
          aria-disabled={blocked}
          onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !blocked) inputRef.current?.click(); }}
          className={[
            "relative flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-center cursor-pointer transition-colors",
            dragOver ? "border-primary bg-primary/10" : "border-border hover:border-primary/50 hover:bg-muted/40",
            blocked ? "opacity-60 cursor-not-allowed" : "",
          ].join(" ")}
        >
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            onChange={(e) => onChange(e.target.files)}
            className="sr-only"
            disabled={blocked}
          />
          {disabled ? (
            <>
              <UploadCloud className="h-8 w-8 text-muted-foreground" />
              <p className="text-sm font-medium text-muted-foreground">
                {disabledHint ?? "Envio indisponível"}
              </p>
            </>
          ) : (
            <>
              <UploadCloud className={`h-8 w-8 ${dragOver ? "text-primary" : "text-muted-foreground"}`} />
              <p className="text-sm font-medium">
                Arraste os PDFs aqui ou <span className="text-primary underline">clique para selecionar</span>
              </p>
              <p className="text-xs text-muted-foreground">
                {uploading
                  ? "Você pode trocar de grupo e enviar outro lote — o anterior continua em segundo plano."
                  : "Selecione vários arquivos de uma vez — o sistema identifica o ID pelo nome e mantém sempre a versão mais recente."}
              </p>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

