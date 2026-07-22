import { Download, ExternalLink } from "lucide-react";

/**
 * Pré-visualização de PDF usando o leitor nativo do navegador.
 * Botões de fallback ficam sempre visíveis abaixo para navegadores
 * que não conseguem renderizar PDF inline (ex.: Safari iOS antigo).
 */
export function PdfInlineViewer({ url }: { url: string | null }) {
  if (!url) return null;

  return (
    <div
      className="flex h-full min-h-0 w-full flex-col overflow-y-auto overflow-x-hidden bg-muted overscroll-contain"
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      <iframe
        title="Pré-visualização do PDF final"
        src={url}
        className="block w-full flex-1 border-0 bg-white"
        style={{ minHeight: "60vh" }}
      />
      <div className="shrink-0 border-t bg-card px-3 py-3">
        <p className="mb-2 text-center text-[12px] text-muted-foreground">
          Se a pré-visualização acima não aparecer, use os botões abaixo.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-md border border-primary bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground shadow-sm"
          >
            <ExternalLink className="h-4 w-4" />
            Abrir em nova aba
          </a>
          <a
            href={url}
            download="relatorio-final.pdf"
            className="inline-flex items-center justify-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-semibold text-foreground shadow-sm"
          >
            <Download className="h-4 w-4" />
            Baixar PDF
          </a>
        </div>
      </div>
    </div>
  );
}
