import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { FileUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { PdfInlineViewer } from "@/components/relatorio/pdf-inline-viewer";
import { prepararEscalaRelatorio, confirmarEscalaRelatorio } from "@/lib/relatorio-composicao.functions";

export function CompletarEscalaDialog({ relatorioId, codigo, onCompleted }: { relatorioId: string; codigo: string; onCompleted: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const preparar = useServerFn(prepararEscalaRelatorio);
  const confirmar = useServerFn(confirmarEscalaRelatorio);
  const [anexo, setAnexo] = useState<{ path: string; nome: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(file: File) {
    setErro(null);
    setBusy(true);
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error("PDF acima de 10MB.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      let bin = "";
      for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
      setAnexo(await preparar({ data: { relatorioId, nome: file.name, pdf_base64: btoa(bin) } }));
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : "Não foi possível enviar a escala.";
      setErro(mensagem);
      toast.error(mensagem);
    } finally { setBusy(false); if (input.current) input.current.value = ""; }
  }

  async function completar() {
    if (!anexo || busy) return;
    setBusy(true); setErro(null);
    try {
      const resultado = await confirmar({ data: { relatorioId, nome: anexo.nome, path: anexo.path } });
      toast.success(resultado.jaCompleto ? "O relatório já está completo." : "Escala anexada. PDF completo salvo.");
      if (!resultado.assinaturaDisponivel) toast.info("As assinaturas do relatório foram preservadas. O campo da escala ficou em branco porque não há assinatura original disponível.");
      setAnexo(null); onCompleted();
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível completar o PDF."); }
    finally { setBusy(false); }
  }

  return <>
    <input ref={input} type="file" accept="application/pdf,.pdf" className="hidden" aria-label="Anexar escala ao relatório recebido" onChange={(e) => { const file = e.target.files?.[0]; if (file) void enviar(file); }} />
    <div className="space-y-2">
      <Button onClick={() => input.current?.click()} disabled={busy} className="h-auto min-h-9 whitespace-normal text-left">
        {busy ? <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin" /> : <FileUp className="mr-2 h-4 w-4 shrink-0" />} Anexar escala e completar PDF
      </Button>
      {erro && !anexo && <p role="alert" className="text-sm text-destructive">{erro}</p>}
    </div>
    <Dialog open={!!anexo} onOpenChange={(open) => { if (!open && !busy) setAnexo(null); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader><DialogTitle>Confirmar escala do relatório</DialogTitle><DialogDescription>ID esperado: {codigo}. As páginas assinadas do relatório serão preservadas.</DialogDescription></DialogHeader>
        <p className="break-all text-sm font-medium">{anexo?.nome}</p>
        {anexo && <div className="max-h-[45dvh] overflow-y-auto"><PdfInlineViewer url={anexo.url} /></div>}
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
        <DialogFooter><Button variant="outline" onClick={() => setAnexo(null)} disabled={busy}>Cancelar</Button><Button onClick={completar} disabled={busy}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Confirmar e completar PDF</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}