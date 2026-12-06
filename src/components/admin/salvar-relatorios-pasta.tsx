import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { FolderDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getRelatorioPdfAdmin, listRelatoriosAdmin } from "@/lib/admin.functions";
import { escolherPasta, gravarNaPasta, pastaSuportada, type PastaLocal } from "@/lib/pasta-sincronizacao";

type Pendente = {
  id: string; codigo_relatorio: string; tipo_servico: string | null; dejem_subtipo: string | null;
  opm: string | null; data_servico: string | null; chefe_escala_nome: string | null; quantidade_ausentes: number;
};

export function SalvarRelatoriosPasta() {
  const listFn = useServerFn(listRelatoriosAdmin);
  const pdfFn = useServerFn(getRelatorioPdfAdmin);
  const qc = useQueryClient();
  const [dir, setDir] = useState<PastaLocal | null>(null);
  const [fila, setFila] = useState<Pendente[]>([]);
  const [idx, setIdx] = useState(0);
  const [salvando, setSalvando] = useState(false);
  const [salvos, setSalvos] = useState(0);
  const [suportado, setSuportado] = useState(false);
  useEffect(() => setSuportado(pastaSuportada()), []);
  if (!suportado) return null;

  async function abrir() {
    const pasta = await escolherPasta("readwrite");
    if (!pasta) return;
    const r = await listFn({ data: { statusDownload: "novos", sort: "antigos", page: 1, pageSize: 500 } });
    const lista = (r.relatorios ?? []) as unknown as Pendente[];
    if (lista.length === 0) { toast.success("Nenhum relatório pendente de download."); return; }
    setDir(pasta); setFila(lista); setIdx(0); setSalvos(0);
  }

  const atual = fila[idx];
  function proximo(total: number) {
    if (idx + 1 >= fila.length) {
      toast.success(`Conferência concluída: ${total} relatório(s) salvo(s) na pasta.`);
      setFila([]);
      void qc.invalidateQueries();
    } else setIdx(idx + 1);
  }
  async function confirmar() {
    if (!atual || !dir) return;
    setSalvando(true);
    try {
      const { signed_url, filename } = await pdfFn({ data: { relatorioId: atual.id, intent: "baixar" } });
      const resp = await fetch(signed_url);
      if (!resp.ok) throw new Error("download falhou");
      await gravarNaPasta(dir, filename, await resp.blob());
      setSalvos(salvos + 1);
      proximo(salvos + 1);
    } catch (e) {
      toast.error(`Não foi possível salvar ${atual.codigo_relatorio}: ${e instanceof Error ? e.message : "erro"}`);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={abrir}>
        <FolderDown className="h-4 w-4 mr-2" />
        Salvar pendentes na pasta
      </Button>
      <Dialog open={!!atual} onOpenChange={(o) => { if (!o) { setFila([]); void qc.invalidateQueries(); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Relatório {idx + 1} de {fila.length}</DialogTitle>
            <DialogDescription>Confira e clique em Confirmar para salvar na pasta "{dir?.name}".</DialogDescription>
          </DialogHeader>
          {atual && (
            <div className="space-y-4">
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 rounded-md border border-border/60 bg-muted/40 p-3 text-sm">
                <dt className="text-muted-foreground">Escala</dt><dd className="font-medium">{atual.codigo_relatorio}</dd>
                <dt className="text-muted-foreground">Serviço</dt><dd>{[atual.tipo_servico, atual.dejem_subtipo].filter(Boolean).join(" · ") || "—"}</dd>
                <dt className="text-muted-foreground">OPM</dt><dd>{atual.opm ?? "—"}</dd>
                <dt className="text-muted-foreground">Data</dt><dd>{atual.data_servico ? atual.data_servico.split("-").reverse().join("/") : "—"}</dd>
                <dt className="text-muted-foreground">Responsável</dt><dd className="truncate">{atual.chefe_escala_nome ?? "—"}</dd>
                <dt className="text-muted-foreground">Ausências</dt><dd>{atual.quantidade_ausentes}</dd>
              </dl>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" disabled={salvando} onClick={() => proximo(salvos)}>Pular</Button>
                <Button size="lg" disabled={salvando} onClick={confirmar}>{salvando ? "Salvando..." : "Confirmar"}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
