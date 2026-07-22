import { useEffect, useState } from "react";
import { ExternalLink, FileText } from "lucide-react";

/**
 * Pré-visualização de PDF.
 * - Desktop: iframe com o leitor nativo do navegador.
 * - Mobile: pula o iframe (o "Abrir" nativo do Chrome não navega dentro do
 *   iframe em vários Androids) e mostra um CTA grande que abre em nova aba.
 */
export function PdfInlineViewer({ url }: { url: string | null }) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    const ua = navigator.userAgent || "";
    setIsMobile(/Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(ua));
  }, []);

  if (!url) return null;
  const viewerUrl = `${url}#toolbar=1&navpanes=0&scrollbar=1&view=FitH`;

  return (
    <div
      className="flex h-full min-h-0 w-full flex-col overflow-y-auto overflow-x-hidden bg-card overscroll-contain"
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      {isMobile ? (
        <div className="flex flex-1 items-center justify-center px-4 py-8">
          <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-lg border bg-background p-6 text-center shadow-sm">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <FileText className="h-8 w-8 text-primary" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-semibold">Pré-visualização do PDF</p>
              <p className="text-sm text-muted-foreground">
                Toque no botão abaixo para abrir o PDF completo (escala + relatório) em uma nova aba.
              </p>
            </div>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-3 text-base font-semibold text-primary-foreground shadow-sm"
            >
              <ExternalLink className="h-5 w-5" />
              Abrir PDF
            </a>
          </div>
        </div>
      ) : (
        <iframe
          title="Pré-visualização do PDF final"
          src={viewerUrl}
          className="block w-full flex-1 border-0 bg-background"
          style={{ minHeight: "68vh" }}
        />
      )}
      <div className="shrink-0 border-t bg-card px-3 py-2">
        <p className="mb-2 text-center text-xs leading-snug text-muted-foreground">
          Se a pré-visualização não abrir, use o botão abaixo.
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
