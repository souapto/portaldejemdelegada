import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";


/**
 * Renderiza um PDF inline como uma sequência de canvases.
 * No iPhone, o leitor nativo em iframe costuma mostrar só a primeira página;
 * por isso este componente baixa o PDF inteiro e renderiza todas as páginas
 * com pdfjs no próprio DOM, sem fallback para iframe/nova aba.
 */
export function PdfInlineViewer({ url }: { url: string | null }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    let loadingTask: any = null;
    setLoading(true);
    setError(null);
    setProgress(null);

    (async () => {
      try {
        // Polyfill para Safari antigo: Promise.withResolvers
        if (typeof (Promise as any).withResolvers !== "function") {
          (Promise as any).withResolvers = function <T>() {
            let resolve!: (v: T | PromiseLike<T>) => void;
            let reject!: (r?: any) => void;
            const promise = new Promise<T>((res, rej) => {
              resolve = res;
              reject = rej;
            });
            return { promise, resolve, reject };
          };
        }

        // Legacy build = ES5-friendly, compatível com iOS Safari 13/14
        const pdfjs: any = await import("pdfjs-dist/legacy/build/pdf.mjs");

        // iOS/Safari tem falhas intermitentes com Blob URL + worker/range loading,
        // renderizando apenas a primeira página. Carregamos o arquivo inteiro e
        // renderizamos sem worker para garantir que escala + relatório apareçam.
        const response = await fetch(url);
        if (!response.ok) throw new Error("Não foi possível carregar o PDF.");
        const bytes = new Uint8Array(await response.arrayBuffer());

        loadingTask = pdfjs.getDocument({
          data: bytes,
          isEvalSupported: false,
          disableAutoFetch: true,
          disableStream: true,
          disableWorker: true,
          stopAtErrors: false,
        });
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        const container = containerRef.current;
        if (!container) return;
        container.innerHTML = "";

        const containerWidth = container.clientWidth || 600;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        setProgress({ current: 0, total: pdf.numPages });

        for (let i = 1; i <= pdf.numPages; i++) {
          if (cancelled) return;
          try {
            const page = await pdf.getPage(i);
            const baseViewport = page.getViewport({ scale: 1 });
            const scale = Math.max(0.2, (containerWidth - 8) / baseViewport.width);
            const viewport = page.getViewport({ scale });

            const pageWrap = document.createElement("div");
            pageWrap.style.margin = "0 auto 14px";
            pageWrap.style.maxWidth = `${Math.ceil(viewport.width)}px`;

            const label = document.createElement("div");
            label.textContent = `Página ${i} de ${pdf.numPages}`;
            label.style.fontSize = "12px";
            label.style.fontWeight = "600";
            label.style.color = "hsl(var(--muted-foreground))";
            label.style.margin = "0 0 6px 2px";

            const canvas = document.createElement("canvas");
            canvas.width = Math.floor(viewport.width * dpr);
            canvas.height = Math.floor(viewport.height * dpr);
            canvas.style.width = "100%";
            canvas.style.height = "auto";
            canvas.style.display = "block";
            canvas.style.background = "white";
            canvas.style.boxShadow = "0 1px 3px rgba(0,0,0,0.15)";
            canvas.style.borderRadius = "4px";

            const ctx = canvas.getContext("2d", { alpha: false });
            if (!ctx) throw new Error("Canvas indisponível.");
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            pageWrap.appendChild(label);
            pageWrap.appendChild(canvas);
            container.appendChild(pageWrap);
            await page.render({ canvas, canvasContext: ctx, viewport }).promise;
          } catch (pageError) {
            console.error(`PdfInlineViewer page ${i} error`, pageError);
            const pageErrorBox = document.createElement("div");
            pageErrorBox.textContent = `Não foi possível renderizar a página ${i}.`;
            pageErrorBox.style.margin = "0 auto 14px";
            pageErrorBox.style.padding = "16px";
            pageErrorBox.style.maxWidth = "640px";
            pageErrorBox.style.borderRadius = "8px";
            pageErrorBox.style.background = "hsl(var(--card))";
            pageErrorBox.style.color = "hsl(var(--destructive))";
            pageErrorBox.style.border = "1px solid hsl(var(--border))";
            container.appendChild(pageErrorBox);
          }
          setProgress({ current: i, total: pdf.numPages });
        }
        if (!cancelled) {
          setLoading(false);
          setProgress(null);
        }
      } catch (e) {
        console.error("PdfInlineViewer error", e);
        if (!cancelled) {
          setError("Não foi possível renderizar o PDF nesta tela. Tente gerar a pré-visualização novamente.");
          setLoading(false);
          setProgress(null);
        }
      }
    })();

    return () => {
      cancelled = true;
      loadingTask?.destroy?.();
    };
  }, [url]);

  return (
    <div
      className="relative h-full min-h-0 w-full overflow-y-auto overflow-x-hidden bg-muted p-2 overscroll-contain"
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      {loading && (
        <div className="absolute inset-0 grid place-items-center bg-muted/70 z-10">
          <div className="flex flex-col items-center gap-2 text-center text-sm text-muted-foreground px-4">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>
              {progress
                ? `Renderizando página ${progress.current} de ${progress.total}…`
                : "Carregando pré-visualização…"}
            </span>
          </div>
        </div>
      )}
      {error && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-muted p-4">
          <div className="max-w-sm rounded-lg border bg-card p-4 text-center text-sm text-card-foreground shadow-sm">
            {error}
          </div>
        </div>
      )}
      <div ref={containerRef} className="mx-auto max-w-4xl" />
    </div>
  );
}
