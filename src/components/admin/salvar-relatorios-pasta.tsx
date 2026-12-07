import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, FolderDown, FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PdfInlineViewer } from "@/components/relatorio/pdf-inline-viewer";
import { supabase } from "@/integrations/supabase/client";
import { getRelatorioPdfAdmin, listRelatoriosAdmin } from "@/lib/admin.functions";
import { listarEscalaGruposAtivos } from "@/lib/escala-grupos.functions";
import {
  chavePasta, escolherPasta, gravarNaPasta, lembrarPasta, pastaDoMes, pastaLembrada, pastaSuportada, permitirPasta, type PastaLocal,
} from "@/lib/pasta-sincronizacao";

type Pendente = {
  id: string; codigo_relatorio: string; tipo_servico: string | null; dejem_subtipo: string | null;
  opm: string | null; data_servico: string | null; chefe_escala_nome: string | null; quantidade_ausentes: number;
};
type Origem = { id: string; nome: string };
const DELEGADA = "__delegada__";
const SEM_GRUPO = "__sem_grupo__";
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toUpperCase();

export function SalvarRelatoriosPasta() {
  const listFn = useServerFn(listRelatoriosAdmin);
  const pdfFn = useServerFn(getRelatorioPdfAdmin);
  const gruposFn = useServerFn(listarEscalaGruposAtivos);
  const qc = useQueryClient();
  const [painel, setPainel] = useState(false);
  const [usuario, setUsuario] = useState("");
  const [pastas, setPastas] = useState<Record<string, PastaLocal | null>>({});
  const [fila, setFila] = useState<Pendente[]>([]);
  const [idx, setIdx] = useState(0);
  const [salvando, setSalvando] = useState(false);
  const [salvos, setSalvos] = useState(0);
  const [suportado, setSuportado] = useState(false);
  const [destino, setDestino] = useState<Awaited<ReturnType<typeof pastaDoMes>> | null>(null);
  const [erroDestino, setErroDestino] = useState("");
  const [semAcesso, setSemAcesso] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [previa, setPrevia] = useState<{ id: string; url: string } | null>(null);
  useEffect(() => setSuportado(pastaSuportada()), []);
  useEffect(() => { void supabase.auth.getUser().then(({ data }) => setUsuario(data.user?.id ?? "")); }, []);
  const { data: gruposData } = useQuery({
    queryKey: ["escala-grupos-ativos"], queryFn: () => gruposFn({}), staleTime: 60_000, enabled: suportado,
  });
  const grupos = (gruposData?.grupos ?? []) as { id: string; nome: string }[];
  const dejem: Origem[] = [...grupos.map((g) => ({ id: g.id, nome: g.nome })), { id: SEM_GRUPO, nome: "DEJEM sem grupo" }];
  const delegada: Origem = { id: DELEGADA, nome: "Relatórios Delegada" };
  const todas = [delegada, ...dejem];
  const chave = (id: string) => chavePasta(usuario, `relatorios:${id}`);
  const todasKey = todas.map((o) => o.id).join(",");

  useEffect(() => {
    if (!painel || !usuario) return;
    void (async () => {
      const m: Record<string, PastaLocal | null> = {};
      for (const o of todas) m[o.id] = await pastaLembrada(chave(o.id));
      setPastas(m);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [painel, usuario, todasKey]);

  function origemDe(r: Pendente): Origem {
    if ((r.tipo_servico ?? "").toUpperCase().includes("DELEGADA")) return delegada;
    const subtipo = r.dejem_subtipo;
    const g = subtipo ? grupos.find((x) => norm(x.nome) === norm(subtipo)) : undefined;
    return g ? { id: g.id, nome: g.nome } : { id: SEM_GRUPO, nome: "DEJEM sem grupo" };
  }

  async function vincular(o: Origem) {
    const dir = await escolherPasta("readwrite");
    if (!dir) return;
    await lembrarPasta(chave(o.id), dir);
    setPastas((p) => ({ ...p, [o.id]: dir }));
    toast.success(`Pasta "${dir.name}" ligada a ${o.nome}.`);
  }

  async function iniciar() {
    // Pede o acesso às pastas ligadas uma única vez, neste clique; o navegador
    // mantém a permissão durante a sessão e os próximos relatórios não perguntam de novo.
    for (const dir of new Set(Object.values(pastas).filter((d): d is PastaLocal => !!d))) {
      await permitirPasta(dir, "readwrite");
    }
    const r = await listFn({ data: { statusDownload: "novos", sort: "antigos", page: 1, pageSize: 500 } });
    const lista = (r.relatorios ?? []) as unknown as Pendente[];
    if (lista.length === 0) { toast.success("Nenhum relatório pendente de download."); return; }
    setPainel(false); setFila(lista); setIdx(0); setSalvos(0);
  }

  const atual = fila[idx];
  const origemAtual = atual ? origemDe(atual) : null;
  const dirAtual = origemAtual ? pastas[origemAtual.id] ?? null : null;
  useEffect(() => {
    if (!atual) return;
    let ativo = true;
    void pdfFn({ data: { relatorioId: atual.id, intent: "visualizar" } })
      .then((r) => { if (ativo) setPrevia({ id: atual.id, url: r.signed_url }); })
      .catch(() => { if (ativo) toast.error("Não foi possível carregar a pré-visualização do PDF."); });
    return () => { ativo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [atual?.id]);
  useEffect(() => {
    let ativo = true;
    setDestino(null); setErroDestino(""); setSemAcesso(false);
    if (dirAtual && atual) {
      const h = dirAtual as unknown as { queryPermission?: (o: object) => Promise<string> };
      void Promise.resolve(h.queryPermission?.({ mode: "readwrite" }) ?? "granted").then((estado) => {
        if (estado !== "granted") { if (ativo) setSemAcesso(true); return null; }
        return pastaDoMes(dirAtual, atual.data_servico);
      }).then((pasta) => {
        if (!pasta) return;
        if (ativo) setDestino(pasta);
      }).catch((erro: unknown) => {
        if (ativo) setErroDestino(erro instanceof Error ? erro.message : "Não foi possível identificar a pasta do mês.");
      });
    }
    return () => { ativo = false; };
  }, [dirAtual, atual, tentativa]);

  if (!suportado) return null;
  function proximo(total: number) {
    if (idx + 1 >= fila.length) {
      toast.success(`Conferência concluída: ${total} relatório(s) salvo(s) nas pastas.`);
      setFila([]);
      void qc.invalidateQueries();
    } else setIdx(idx + 1);
  }
  async function confirmar() {
    if (!atual || !dirAtual || !destino) return;
    setSalvando(true);
    try {
      if (!(await permitirPasta(dirAtual, "readwrite"))) throw new Error(`sem acesso de escrita à pasta "${dirAtual.name}"`);
      const pastaMensal = await destino.obter();
      const { signed_url, filename } = await pdfFn({ data: { relatorioId: atual.id, intent: "baixar" } });
      const resp = await fetch(signed_url);
      if (!resp.ok) throw new Error("download falhou");
      await gravarNaPasta(pastaMensal, filename, await resp.blob());
      setSalvos(salvos + 1);
      proximo(salvos + 1);
    } catch (e) {
      toast.error(`Não foi possível salvar ${atual.codigo_relatorio}: ${e instanceof Error ? e.message : "erro"}`);
    } finally {
      setSalvando(false);
    }
  }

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
        <Button size="sm" variant="ghost" className="shrink-0" onClick={() => vincular(o)}>
          <FolderOpen className="h-4 w-4 mr-1" />{dir ? "Trocar" : "Escolher"}
        </Button>
      </li>
    );
  };

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setPainel(true)} title="Salva no computador, um a um, os relatórios ainda não baixados, cada um na pasta do seu tipo/subgrupo.">
        <FolderDown className="h-4 w-4 mr-2" />
        Salvar pendentes na pasta
      </Button>
      <Dialog open={painel} onOpenChange={setPainel}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pastas dos relatórios</DialogTitle>
            <DialogDescription>Escolha a pasta principal de cada um. Os relatórios vão para a subpasta do mês do serviço; se ela não existir, será criada ao confirmar. Você não precisa trocar de pasta quando o mês muda. A escolha fica guardada neste computador.</DialogDescription>
          </DialogHeader>
          <p className="text-sm font-semibold">Delegada</p>
          <ul className="space-y-2">{linha(delegada)}</ul>
          <p className="text-sm font-semibold">DEJEM — uma pasta por subgrupo</p>
          <ul className="space-y-2">{dejem.map(linha)}</ul>
          <Button size="lg" onClick={iniciar}><FolderDown className="h-4 w-4 mr-2" />Conferir e salvar pendentes</Button>
        </DialogContent>
      </Dialog>
      <Dialog open={!!atual} onOpenChange={(o) => { if (!o) { setFila([]); void qc.invalidateQueries(); } }}>
        <DialogContent className="flex max-h-[94vh] w-[calc(100%-2rem)] max-w-5xl flex-col overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Relatório {idx + 1} de {fila.length}</DialogTitle>
            <DialogDescription>
              {dirAtual ? destino ? <>Será salvo em "{destino.nome}" ({origemAtual?.nome}).</> : erroDestino || (semAcesso ? `Clique em "Permitir acesso à pasta" uma vez para liberar a gravação.` : "Conferindo pasta do mês...") : <>Escolha a pasta de {origemAtual?.nome} para salvar este relatório, ou pule.</>}
            </DialogDescription>
          </DialogHeader>
          {atual && origemAtual && (
            <div className="grid min-h-0 gap-4 md:grid-cols-[minmax(0,1fr)_300px]">
              <div className="h-[50vh] min-h-64 overflow-hidden rounded-md border border-border md:h-[65vh]" aria-label="Pré-visualização do relatório">
                <PdfInlineViewer key={previa?.url} url={previa?.id === atual.id ? previa.url : null} />
              </div>
              <div className="min-w-0 space-y-4">
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 rounded-md border border-border/60 bg-muted/40 p-3 text-sm">
                <dt className="text-muted-foreground">Escala</dt><dd className="font-medium">{atual.codigo_relatorio}</dd>
                <dt className="text-muted-foreground">Serviço</dt><dd>{[atual.tipo_servico, atual.dejem_subtipo].filter(Boolean).join(" · ") || "—"}</dd>
                <dt className="text-muted-foreground">OPM</dt><dd>{atual.opm ?? "—"}</dd>
                <dt className="text-muted-foreground">Data</dt><dd>{atual.data_servico ? atual.data_servico.split("-").reverse().join("/") : "—"}</dd>
                <dt className="text-muted-foreground">Responsável</dt><dd className="truncate">{atual.chefe_escala_nome ?? "—"}</dd>
                <dt className="text-muted-foreground">Ausências</dt><dd>{atual.quantidade_ausentes}</dd>
              </dl>
              <div className="flex flex-wrap justify-end gap-2">
                {dirAtual && semAcesso && <Button variant="outline" onClick={async () => { if (await permitirPasta(dirAtual, "readwrite")) setTentativa((t) => t + 1); }}><FolderOpen className="h-4 w-4 mr-1" />Permitir acesso à pasta</Button>}
                {(!dirAtual || erroDestino) && <Button variant="outline" onClick={() => vincular(origemAtual)}><FolderOpen className="h-4 w-4 mr-1" />{dirAtual ? "Trocar pasta" : "Escolher pasta"}</Button>}
                <Button variant="ghost" disabled={salvando} onClick={() => proximo(salvos)}>Pular</Button>
                <Button size="lg" disabled={salvando || !destino} onClick={confirmar}>{salvando ? "Salvando..." : "Confirmar"}</Button>
              </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
