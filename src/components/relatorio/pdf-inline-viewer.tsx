import { ExternalLink } from "lucide-react";

/**
 * Pré-visualização de PDF usando o leitor nativo do navegador.
 * Em navegadores que não exibem PDF embutido, mantém apenas a ação
 * de abrir em nova aba, que é a alternativa mais compatível no celular.
 */
export function PdfInlineViewer({ url }: { url: string | null }) {
  if (!url) return null;
  const viewerUrl = `${url}#toolbar=1&navpanes=0&scrollbar=1&view=FitH`;

  return (
    <div
      className="flex h-full min-h-0 w-full flex-col overflow-y-auto overflow-x-hidden bg-card overscroll-contain"
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      <iframe
        title="Pré-visualização do PDF final"
        src={viewerUrl}
        className="block w-full flex-1 border-0 bg-background"
        style={{ minHeight: "68vh" }}
      />
      <div className="shrink-0 border-t bg-card px-3 py-2">
        <p className="mb-2 text-center text-xs leading-snug text-muted-foreground">
          Se o navegador não exibir o PDF acima, abra a prévia completa em uma nova aba.
        </p>
        <div className="flex justify-center">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 w-full max-w-sm items-center justify-center gap-2 rounded-md border border-primary bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground shadow-sm"
          >
            <ExternalLink className="h-4 w-4" />
            Abrir em nova aba
          </a>
        </div>
      </div>
    </div>
  );
}
