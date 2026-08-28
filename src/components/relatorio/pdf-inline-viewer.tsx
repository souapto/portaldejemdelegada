import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, Loader2, Maximize, X } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Pré-visualização de PDF inline (mesma tela).
 * Renderiza cada página em <canvas> usando pdfjs-dist com worker próprio,
 * garantindo compatibilidade em Android/iOS onde o iframe nativo não abre.
 */
export function PdfInlineViewer({ url }: { url: string | null }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [progress, setProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });
  const [isExpanded, setIsExpanded] = useState(false);
  const [renderKey, setRenderKey] = useState(0);

  useEffect(() => {
    if (!isExpanded) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsExpanded(false);
    };
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [isExpanded]);

  useEffect(() => {
    const timer = window.setTimeout(() => setRenderKey((key) => key + 1), 50);
    return () => window.clearTimeout(timer);
  }, [isExpanded]);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    const container = containerRef.current;
    if (!container) return;
    container.innerHTML = "";
    setStatus("loading");
    setProgress({ done: 0, total: 0 });

    (async () => {
      try {
        const pdfjs: any = await import("pdfjs-dist/legacy/build/pdf.js");
        // Worker carregado como URL versionada pelo Vite.
        const workerUrl = (
          await import("pdfjs-dist/legacy/build/pdf.worker.min.js?url")
        ).default;
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

        const res = await fetch(url);
        if (!res.ok) throw new Error(`fetch failed: ${res.status}`);
        const buf = await res.arrayBuffer();
        if (cancelled) return;

        const loadingTask = pdfjs.getDocument({
          data: new Uint8Array(buf),
          isEvalSupported: false,
          useSystemFonts: true,
        });
        const pdf = await loadingTask.promise;
        if (cancelled) return;
        setProgress({ done: 0, total: pdf.numPages });

        const viewport = viewportRef.current;
        const containerWidth = viewport?.clientWidth || container.clientWidth || 320;
        const availHeight = viewport?.clientHeight ?? 0;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let i = 1; i <= pdf.numPages; i++) {
          if (cancelled) return;
          const page = await pdf.getPage(i);
          const baseViewport = page.getViewport({ scale: 1 });
          // Mantém a proporção: a página cabe inteira na altura disponível,
          // limitada pela largura do contêiner.
          const scaleW = containerWidth / baseViewport.width;
          const scaleH =
            availHeight > 0 ? (availHeight - 16) / baseViewport.height : scaleW;
          const cssScale = Math.min(scaleW, scaleH);
          const renderViewport = page.getViewport({ scale: cssScale * dpr });

          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(renderViewport.width);
          canvas.height = Math.floor(renderViewport.height);
          canvas.style.width = `${Math.floor(baseViewport.width * cssScale)}px`;
          canvas.style.maxWidth = "100%";
          canvas.style.height = "auto";
          canvas.style.display = "block";
          canvas.style.margin = "0 auto 8px";
          canvas.style.background = "#fff";
          canvas.style.boxShadow = "0 1px 3px rgba(0,0,0,0.1)";

          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("canvas ctx null");
          await page.render({ canvasContext: ctx, viewport: renderViewport }).promise;
          if (cancelled) return;
          container.appendChild(canvas);
          setProgress({ done: i, total: pdf.numPages });
        }
        if (!cancelled) setStatus("ok");
      } catch (err) {
        console.error("[PdfInlineViewer]", err);
        if (!cancelled) setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [url, renderKey]);

  if (!url) return null;

  const viewer = (
    <div className={`flex min-h-0 w-full flex-col ${isExpanded ? "h-[100svh] bg-transparent" : "h-full bg-card"}`}>
      <div
        ref={viewportRef}
        className={`flex-1 overflow-auto overscroll-contain ${isExpanded ? "p-4 sm:p-6" : "bg-muted/30 p-2"}`}
        style={{ WebkitOverflowScrolling: "touch" }}
        onClick={(event) => {
          if (!isExpanded) return;
          event.stopPropagation();
          const target = event.target;
          if (target instanceof Element && !target.closest("canvas")) setIsExpanded(false);
        }}
      >
        {status === "loading" && (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>
              Carregando PDF{progress.total ? ` (${progress.done}/${progress.total})` : "..."}
            </span>
          </div>
        )}
        {status === "error" && (
          <div className="flex flex-col items-center justify-center gap-3 py-8 px-4 text-center">
            <p className="text-sm text-muted-foreground">
              Não foi possível renderizar o PDF nesta tela. Use o botão abaixo para abri-lo.
            </p>
          </div>
        )}
        <div ref={containerRef} className={`mx-auto w-full ${isExpanded ? "max-w-none" : "max-w-3xl"}`} />
      </div>
      {!isExpanded ? <div className="shrink-0 border-t bg-card px-3 py-2">
        <div className="mx-auto flex w-full max-w-sm gap-2">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md border border-primary bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground shadow-sm"
          >
            <ExternalLink className="h-4 w-4" />
            Abrir em nova aba
          </a>
          <Button
            type="button"
            onClick={() => setIsExpanded(true)}
            className="min-h-11 flex-1"
          >
            <Maximize className="h-4 w-4" /> Tela cheia
          </Button>
        </div>
      </div> : null}
    </div>
  );

  if (isExpanded) {
    return createPortal(
      <div
        className="fixed inset-0 z-[100] bg-foreground/90"
        role="dialog"
        aria-modal="true"
        aria-label="PDF ampliado"
        onClick={() => setIsExpanded(false)}
      >
        <Button
          type="button"
          size="icon"
          variant="secondary"
          className="absolute right-3 top-3 z-10 shadow-lg"
          aria-label="Fechar PDF ampliado"
          onClick={() => setIsExpanded(false)}
        >
          <X className="h-5 w-5" />
        </Button>
        <div className="h-full w-full" onClick={(event) => event.stopPropagation()}>
          {viewer}
        </div>
      </div>,
      document.body,
    );
  }

  return viewer;
}
