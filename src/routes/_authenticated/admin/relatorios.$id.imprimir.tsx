import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { Loader2, Printer, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getRelatorioPdfAdmin, registrarImpressaoAdmin } from "@/lib/admin.functions";
import { PdfInlineViewer } from "@/components/relatorio/pdf-inline-viewer";

export const Route = createFileRoute("/_authenticated/admin/relatorios/$id/imprimir")({
  head: () => ({ meta: [
    { title: "Imprimir PDF assinado | Portal DEJEM e Delegada" },
    { name: "description", content: "Imprima a versão vigente do PDF com a escala e o relatório assinado." },
    { property: "og:title", content: "Imprimir PDF assinado | Portal DEJEM e Delegada" },
    { property: "og:description", content: "Versão vigente da escala e do relatório assinado para impressão." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ImprimirPage,
});

function ImprimirPage() {
  const { id } = Route.useParams();
  const pdfFn = useServerFn(getRelatorioPdfAdmin);
  const logFn = useServerFn(registrarImpressaoAdmin);
  const frame = useRef<HTMLIFrameElement>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-relatorio-imprimir", id],
    queryFn: () => pdfFn({ data: { relatorioId: id, intent: "visualizar" } }),
  });
  useEffect(() => { if (data) void logFn({ data: { relatorioId: id } }); }, [data, id, logFn]);
  async function imprimir() {
    if (!data) return;
    try { frame.current?.contentWindow?.focus(); frame.current?.contentWindow?.print(); }
    catch { window.open(data.signed_url, "_blank", "noopener,noreferrer"); }
  }
  if (isLoading) return <div className="grid min-h-64 place-items-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>;
  if (error || !data) return <p role="alert" className="p-6 text-destructive">{error instanceof Error ? error.message : "PDF não disponível."}</p>;
  return <div className="mx-auto max-w-5xl space-y-4 p-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="font-admin-display text-xl font-semibold">PDF assinado para impressão</h1><div className="flex gap-2">
      <Button onClick={imprimir}><Printer className="mr-2 h-4 w-4" />Imprimir PDF</Button>
      <Button asChild variant="outline"><a href={data.signed_url} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 h-4 w-4" />Abrir PDF</a></Button>
    </div></div>
    <iframe ref={frame} src={data.signed_url} title="PDF vigente para impressão" className="hidden h-[80dvh] w-full sm:block" />
    <div className="sm:hidden"><PdfInlineViewer url={data.signed_url} /></div>
  </div>;
}
