import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";


/**
 * Renderiza um PDF (via URL blob/objeto) inline como uma sequência de canvases.
 * Usa a build "legacy" do pdfjs-dist para máxima compatibilidade com Safari iOS
 * antigo e outros navegadores mais desatualizados. Em caso de falha, oferece
 * fallback: abrir em nova aba e baixar o arquivo.
 */
export function PdfInlineViewer({ url }: { url: string | null }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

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

        // Tenta configurar o worker; se falhar (Safari antigo, CSP, etc.),
        // seguimos sem worker (mais lento, mas funciona em qualquer navegador).
        let useWorker = true;
        try {
          const workerUrl = (
            await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url")
          ).default;
          pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
        } catch {
          useWorker = false;
        }

        const loadingTask = pdfjs.getDocument({
          url,
          isEvalSupported: false,
          disableAutoFetch: false,
          disableStream: false,
          disableWorker: !useWorker,
        });
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        const container = containerRef.current;
        if (!container) return;
        container.innerHTML = "";

        const containerWidth = container.clientWidth || 600;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let i = 1; i <= pdf.numPages; i++) {
          if (cancelled) return;
          const page = await pdf.getPage(i);
          const baseViewport = page.getViewport({ scale: 1 });
          const scale = (containerWidth - 8) / baseViewport.width;
          const viewport = page.getViewport({ scale });

          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = "100%";
          canvas.style.height = "auto";
          canvas.style.display = "block";
          canvas.style.margin = "0 auto 12px";
          canvas.style.background = "white";
          canvas.style.boxShadow = "0 1px 3px rgba(0,0,0,0.15)";
          canvas.style.borderRadius = "4px";

          const ctx = canvas.getContext("2d");
          if (!ctx) continue;
          ctx.scale(dpr, dpr);

          container.appendChild(canvas);
          await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        }
        if (!cancelled) setLoading(false);
      } catch (e) {
        console.error("PdfInlineViewer error", e);
        if (!cancelled) {
          setError("fallback");
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <div className="relative h-full w-full overflow-auto bg-muted p-2">
      {loading && (
        <div className="absolute inset-0 grid place-items-center bg-muted/70 z-10">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando pré-visualização…
          </div>
        </div>
      )}
      {error && url && (
        <div className="absolute inset-0 z-10 flex flex-col bg-muted">
          <p className="px-3 py-2 text-center text-xs text-muted-foreground border-b bg-background">
            Pré-visualização usando o leitor nativo do navegador
          </p>
          <iframe
            src={url}
            title="Pré-visualização do PDF"
            className="flex-1 w-full border-0 bg-white"
          />
        </div>
      )}
      <div ref={containerRef} className="mx-auto max-w-4xl" />
    </div>
  );
}
