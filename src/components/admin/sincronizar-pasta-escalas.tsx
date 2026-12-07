import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FolderSync, FolderOpen, Check, Loader2 } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { PdfInlineViewer } from "@/components/relatorio/pdf-inline-viewer";
import { escalasCadastradasParaPasta, parseCodigoDoNomeArquivo, versaoVigenteEscala } from "@/lib/escalas.functions";
import { useServerFn } from "@tanstack/react-start";
import { formatarEnvioBrasilia, versaoDoNomeArquivo } from "@/lib/escala-versoes";
import {
  chavePasta, classificarArquivoPasta, escolherPasta, lembrarPasta, listarArquivosPdfsDaPasta, pastaLembrada,
  pastaSuportada, permitirPasta, type EscalaExistente, type PastaLocal, type SituacaoArquivoPasta,
} from "@/lib/pasta-sincronizacao";

type Tipo = "DEJEM" | "DELEGADA";
type Item = { file: File; situacao: SituacaoArquivoPasta; tipo: Tipo; grupo: string; pasta: string };
const DELEGADA = "__delegada__";
type Origem = { id: string; nome: string };

export function SincronizarPastaEscalas(props: {
  grupos: { id: string; nome: string }[];
  semGrupo: string;
  enviar: (tipo: Tipo, file: File, grupo: string) => Promise<void>;
}) {
  const [painel, setPainel] = useState(false);
  const vigenteFn = useServerFn(versaoVigenteEscala);
  const cadastradasFn = useServerFn(escalasCadastradasParaPasta);
  const [vigencia, setVigencia] = useState<{ file: File; vigente: { nome_arquivo: string; enviado_em: string } | null; primeira: { nome_arquivo: string; enviado_em: string } | null } | null>(null);
  const [usuario, setUsuario] = useState("");
  const [pastas, setPastas] = useState<Record<string, PastaLocal | null>>({});
  const [fila, setFila] = useState<Item[]>([]);
  const [idx, setIdx] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [progresso, setProgresso] = useState<{ feitas: number; total: number; pasta: string; achados: number } | null>(null);
  const [enviados, setEnviados] = useState(0);
  const [suportado, setSuportado] = useState(false);
  const [previa, setPrevia] = useState<{ file: File; url: string } | null>(null);
  const arquivoAtual = fila[idx]?.file;
  useEffect(() => {
    if (!arquivoAtual) { setPrevia(null); return; }
    const url = URL.createObjectURL(arquivoAtual);
    setPrevia({ file: arquivoAtual, url });
    return () => URL.revokeObjectURL(url);
  }, [arquivoAtual]);
  useEffect(() => setSuportado(pastaSuportada()), []);
  useEffect(() => { void supabase.auth.getUser().then(({ data }) => setUsuario(data.user?.id ?? "")); }, []);

  const origens: Origem[] = [
    ...props.grupos.map((g) => ({ id: g.id, nome: `DEJEM · ${g.nome}` })),
    { id: props.semGrupo, nome: "DEJEM sem grupo" },
    { id: DELEGADA, nome: "Delegada" },
  ];
  const origensKey = origens.map((o) => o.id).join(",");

  useEffect(() => {
    if (!painel || !usuario) return;
    void (async () => {
      const m: Record<string, PastaLocal | null> = {};
      for (const o of origens) m[o.id] = await pastaLembrada(chavePasta(usuario, o.id));
      setPastas(m);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [painel, usuario, origensKey]);

  if (!suportado) return null;

  async function vincular(o: Origem) {
    const dir = await escolherPasta("read");
    if (!dir) return;
    await lembrarPasta(chavePasta(usuario, o.id), dir);
    setPastas((p) => ({ ...p, [o.id]: dir }));
    toast.success(`Pasta "${dir.name}" ligada a ${o.nome}.`);
  }

  async function verificar(alvos: Origem[]) {
    const itens: Item[] = [];
    const lista = alvos.filter((o) => pastas[o.id]);
    let feitas = 0;
    setProgresso({ feitas: 0, total: lista.length, pasta: lista[0]?.nome ?? "", achados: 0 });
    try {
    for (const o of lista) {
      const dir = pastas[o.id];
      if (!dir) continue;
      setProgresso({ feitas, total: lista.length, pasta: o.nome, achados: itens.length });
      feitas++;
      if (!(await permitirPasta(dir))) { toast.error(`Sem acesso à pasta "${dir.name}" (${o.nome}). Escolha a pasta de novo.`); continue; }
      let pdfs: Awaited<ReturnType<typeof listarArquivosPdfsDaPasta>>;
      try { pdfs = await listarArquivosPdfsDaPasta(dir, { somenteMesAtual: true }); }
      catch { toast.error(`Não encontrei a pasta "${dir.name}" (${o.nome}). Ela pode ter sido renomeada — escolha de novo.`); continue; }
      const tipo: Tipo = o.id === DELEGADA ? "DELEGADA" : "DEJEM";
      const grupo = o.id === DELEGADA ? props.semGrupo : o.id;
      let existentes: EscalaExistente[];
      try {
        existentes = await cadastradasFn({ data: {
          codigos: pdfs.map((p) => parseCodigoDoNomeArquivo(p.file.name)).filter((c): c is string => !!c),
          tamanhos: pdfs.map((p) => p.file.size),
        } });
      } catch { toast.error(`Não consegui conferir as escalas já cadastradas (${o.nome}). Tente de novo.`); continue; }
      for (const { file, caminho } of pdfs) {
        const situacao = classificarArquivoPasta(file.name, parseCodigoDoNomeArquivo(file.name), existentes, file.size);
        if (situacao !== "cadastrada") itens.push({ file, situacao, tipo, grupo, pasta: `${caminho} (${o.nome})` });
      }
      setProgresso({ feitas, total: lista.length, pasta: o.nome, achados: itens.length });
    }
    } finally { setProgresso(null); }
    if (itens.length === 0) { toast.success("Nenhuma escala nova ou atualizada nas pastas."); return; }
    const novas = itens.filter((i) => i.situacao === "nova").length;
    toast.success(`${itens.length} escala(s) encontrada(s): ${novas} nova(s) e ${itens.length - novas} atualização(ões). Você vai conferir uma a uma.`, { duration: 8000 });
    setPainel(false); setFila(itens); setIdx(0); setEnviados(0);
  }

  const atual = fila[idx];
  const ligadas = origens.filter((o) => pastas[o.id]);
  function proximo() {
    if (idx + 1 >= fila.length) { toast.success(`Conferência concluída: ${enviados} escala(s) liberada(s).`); setFila([]); }
    else setIdx(idx + 1);
  }
  async function confirmar() {
    if (!atual) return;
    setEnviando(true);
    try { await props.enviar(atual.tipo, atual.file, atual.grupo); setEnviados((n) => n + 1); } finally { setEnviando(false); }
    proximo();
  }
  const mudar = (patch: Partial<Item>) => setFila((f) => f.map((it, i) => (i === idx ? { ...it, ...patch } : it)));

  const linha = (o: Origem) => {
              const dir = pastas[o.id];
              return (
                <li key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border/60 p-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{o.nome}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {dir ? <><Check className="inline h-3 w-3 mr-1 text-success" />Pasta: {dir.name}</> : "Nenhuma pasta escolhida"}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button size="sm" variant="ghost" onClick={() => vincular(o)}>
                      <FolderOpen className="h-4 w-4 mr-1" />{dir ? "Trocar" : "Escolher"}
                    </Button>
                    {dir && <Button size="sm" variant="outline" disabled={!!progresso} onClick={() => verificar([o])}>{progresso?.pasta === o.nome ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verificar"}</Button>}
                  </div>
                </li>
              );
            };

  return (
    <>
      <div className="flex max-w-xs flex-col gap-1">
        <Button variant="outline" size="lg" onClick={() => setPainel(true)} title="Lê as pastas do seu computador e libera, uma a uma, as escalas novas ou atualizadas.">
          <FolderSync className="h-4 w-4 mr-2" />
          Verificar pastas de escalas
        </Button>
        <p className="text-xs text-muted-foreground">Lê as pastas do seu computador e libera, uma a uma, as escalas novas ou atualizadas.</p>
      </div>
      <Dialog open={painel} onOpenChange={setPainel}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pastas das escalas</DialogTitle>
            <DialogDescription>Escolha a pasta principal da Delegada e de cada subgrupo DEJEM. Só a subpasta do mês atual é lida (as dos outros meses são ignoradas), então você não precisa trocar de pasta quando o mês muda. A escolha fica guardada neste computador.</DialogDescription>
          </DialogHeader>
          <p className="text-sm font-semibold">Delegada</p>
          <ul className="space-y-2">{origens.filter((o) => o.id === DELEGADA).map(linha)}</ul>
          <p className="text-sm font-semibold">DEJEM — uma pasta por subgrupo</p>
          <ul className="space-y-2">{origens.filter((o) => o.id !== DELEGADA).map(linha)}</ul>
          {progresso && (
            <div role="status" className="space-y-2 rounded-md border border-primary/40 bg-primary/5 p-3">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                Verificando {progresso.pasta}... ({Math.min(progresso.feitas, progresso.total)} de {progresso.total})
              </p>
              <Progress value={progresso.total ? (progresso.feitas / progresso.total) * 100 : 0} />
              <p className="text-xs text-muted-foreground">{progresso.achados} escala(s) nova(s) ou atualizada(s) encontrada(s) até agora.</p>
            </div>
          )}
          <Button size="lg" disabled={ligadas.length === 0 || !!progresso} onClick={() => verificar(ligadas)}>
            {progresso ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FolderSync className="h-4 w-4 mr-2" />}
            {progresso ? "Verificando pastas..." : `Verificar todas as pastas (${ligadas.length})`}
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog open={!!atual && !enviando} onOpenChange={(o) => { if (!o) setFila([]); }}>
        <DialogContent className="flex max-h-[94vh] w-[calc(100%-2rem)] max-w-5xl flex-col overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Conferir escala {idx + 1} de {fila.length}</DialogTitle>
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm font-medium">
              <span>{fila.length} escala(s) encontrada(s)</span>
              <span className="text-muted-foreground">·</span>
              <span>{fila.filter((i) => i.situacao === "nova").length} nova(s), {fila.filter((i) => i.situacao !== "nova").length} atualização(ões)</span>
              <span className="text-muted-foreground">·</span>
              <span>{fila.length - idx - 1 === 0 ? "esta é a última" : `faltam ${fila.length - idx - 1} depois desta`}</span>
            </div>
            <DialogDescription>Pasta {atual?.pasta}. Confira e clique em Confirmar para liberar aos policiais, ou Pular.</DialogDescription>
          </DialogHeader>
          {atual && (
            <div className="grid min-h-0 gap-4 md:grid-cols-[minmax(0,1fr)_280px]">
              <div className="h-[50vh] min-h-64 overflow-hidden rounded-md border border-border md:h-[65vh]" aria-label="Pré-visualização da escala">
                <PdfInlineViewer key={previa?.url} url={previa?.file === atual.file ? previa.url : null} />
              </div>
              <div className="min-w-0 space-y-4">
              <div className="rounded-md border border-border/60 bg-muted/40 p-3">
                <p className="break-all font-medium">{atual.file.name}</p>
                <Badge className="mt-2" variant={atual.situacao === "nova" ? "default" : "secondary"}>
                  {atual.situacao === "nova" ? "Escala nova" : "Atualização de escala existente"}
                </Badge>
              </div>
              {atual.situacao !== "nova" && (
                <AvisoVersao file={atual.file} vigencia={vigencia} carregar={async () => {
                  const codigo = parseCodigoDoNomeArquivo(atual.file.name);
                  if (!codigo) return;
                  try { const r = await vigenteFn({ data: { codigo } }); setVigencia({ file: atual.file, ...r }); } catch { /* aviso opcional */ }
                }} />
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Tipo</Label>
                  <Select value={atual.tipo} onValueChange={(v) => mudar({ tipo: v as Tipo })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DEJEM">DEJEM</SelectItem>
                      <SelectItem value="DELEGADA">Delegada</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {atual.tipo === "DEJEM" && (
                  <div className="space-y-1">
                    <Label>Subgrupo</Label>
                    <Select value={atual.grupo} onValueChange={(v) => mudar({ grupo: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value={props.semGrupo}>Sem grupo</SelectItem>
                        {props.grupos.map((g) => <SelectItem key={g.id} value={g.id}>{g.nome}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={proximo}>Pular</Button>
                <Button size="lg" onClick={confirmar}>Confirmar</Button>
              </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function AvisoVersao({ file, vigencia, carregar }: {
  file: File;
  vigencia: { file: File; vigente: { nome_arquivo: string; enviado_em: string } | null; primeira: { nome_arquivo: string; enviado_em: string } | null } | null;
  carregar: () => void;
}) {
  useEffect(() => { if (vigencia?.file !== file) carregar(); }, [file]); // eslint-disable-line react-hooks/exhaustive-deps
  if (vigencia?.file !== file) return <p className="text-xs text-muted-foreground">Consultando a versão em vigor…</p>;
  if (!vigencia.vigente) return null;
  const v = (n: number) => (n === 0 ? "versão sem número" : `versão ${n}`);
  const nova = versaoDoNomeArquivo(file.name);
  const atualN = versaoDoNomeArquivo(vigencia.vigente.nome_arquivo);
  return (
    <div className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
      <p className="font-semibold">Versão em vigor que será substituída</p>
      <p className="break-all">{vigencia.vigente.nome_arquivo} ({v(atualN)})</p>
      <p>Enviada em {formatarEnvioBrasilia(vigencia.vigente.enviado_em)}</p>
      <p>Primeira versão enviada em {formatarEnvioBrasilia(vigencia.primeira?.enviado_em)}</p>
      <p className="font-medium">Arquivo da pasta: {v(nova)}</p>
      {nova <= atualN && <p className="font-semibold text-red-700">Atenção: o número deste arquivo não é maior que o da versão em vigor; se for a mesma operação, a versão atual continuará valendo.</p>}
    </div>
  );
}
