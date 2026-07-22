import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, FileText, Loader2 } from "lucide-react";


type RenderMode = "canvas" | "split-native" | "summary";

function revokeUrls(urls: string[]) {
  for (const objectUrl of urls) URL.revokeObjectURL(objectUrl);
}

function ensurePromiseWithResolvers() {
  if (typeof (Promise as any).withResolvers === "function") return;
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

function withTimeout<T>(promise: Promise<T>, ms: number, message: string) {
  let timer: number | undefined;
  const timeout = new Promise<T>((_, reject) => {
    timer = window.setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) window.clearTimeout(timer);
  });
}

/**
 * Renderiza um PDF inline na mesma tela.
 * Fluxo: canvas com pdfjs; se o navegador antigo falhar, divide o PDF em
 * PDFs de uma página e embute cada página separadamente, evitando nova aba.
 */
export function PdfInlineViewer({ url }: { url: string | null }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const objectUrlsRef = useRef<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<RenderMode>("canvas");
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [pageTotal, setPageTotal] = useState<number | null>(null);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    let loadingTask: any = null;
    revokeUrls(objectUrlsRef.current);
    objectUrlsRef.current = [];
    setLoading(true);
    setMode("canvas");
    setProgress(null);
    setPageTotal(null);

    const resetContainer = () => {
      const container = containerRef.current;
      if (container) container.innerHTML = "";
      return container;
    };

    const makePageWrap = (label: string, maxWidthPx: number, pageIndex?: number) => {
      const pageWrap = document.createElement("div");
      if (typeof pageIndex === "number") pageWrap.id = `pdf-preview-page-${pageIndex}`;
      pageWrap.style.margin = "0 auto 14px";
      pageWrap.style.maxWidth = `${Math.ceil(maxWidthPx)}px`;
      pageWrap.style.scrollMarginTop = "84px";

      const labelEl = document.createElement("div");
      labelEl.textContent = label;
      labelEl.style.fontSize = "12px";
      labelEl.style.fontWeight = "600";
      labelEl.style.color = "var(--muted-foreground)";
      labelEl.style.margin = "0 0 6px 2px";
      pageWrap.appendChild(labelEl);
      return pageWrap;
    };

    const appendSingleIframe = async (
      bytes: Uint8Array,
      index: number,
      total: number,
      container: HTMLDivElement,
    ) => {
      const { PDFDocument } = await import("pdf-lib");
      const source = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const onePage = await PDFDocument.create();
      const [copiedPage] = await onePage.copyPages(source, [index]);
      onePage.addPage(copiedPage);
      const singleBytes = await onePage.save({ useObjectStreams: false });
      const singleBuffer = singleBytes.buffer.slice(
        singleBytes.byteOffset,
        singleBytes.byteOffset + singleBytes.byteLength,
      ) as ArrayBuffer;
      const objectUrl = URL.createObjectURL(new Blob([singleBuffer], { type: "application/pdf" }));
      objectUrlsRef.current.push(objectUrl);

      const page = source.getPage(index);
      const { width, height } = page.getSize();
      const ratio = height / Math.max(width, 1);
      const containerWidth = container.clientWidth || width;
      const displayWidth = Math.min(containerWidth, width);
      const displayHeight = Math.max(480, Math.ceil(displayWidth * ratio));

      const pageWrap = makePageWrap(`Página ${index + 1} de ${total}`, width, index + 1);

      const frame = document.createElement("iframe");
      frame.title = `Página ${index + 1} de ${total} do PDF final`;
      frame.src = objectUrl;
      frame.style.display = "block";
      frame.style.width = "100%";
      frame.style.height = `${displayHeight}px`;
      frame.style.border = "0";
      frame.style.borderRadius = "4px";
      frame.style.background = "white";
      frame.style.boxShadow = "0 1px 3px rgba(0,0,0,0.15)";
      pageWrap.appendChild(frame);

      const openLink = document.createElement("a");
      openLink.href = objectUrl;
      openLink.target = "_blank";
      openLink.rel = "noopener noreferrer";
      openLink.textContent = `Se esta página não aparecer, toque para abrir a página ${index + 1}`;
      openLink.style.display = "block";
      openLink.style.margin = "6px 0 0";
      openLink.style.fontSize = "11px";
      openLink.style.textAlign = "center";
      openLink.style.color = "var(--primary)";
      openLink.style.textDecoration = "underline";
      pageWrap.appendChild(openLink);

      container.appendChild(pageWrap);
    };

    const appendPageFallback = (index: number, total: number, container: HTMLDivElement) => {
      const pageWrap = makePageWrap(`Página ${index + 1} de ${total}`, 600, index + 1);
      const fallback = document.createElement("div");
      fallback.style.minHeight = "260px";
      fallback.style.display = "grid";
      fallback.style.placeItems = "center";
      fallback.style.border = "1px solid var(--border)";
      fallback.style.borderRadius = "6px";
      fallback.style.background = "var(--card)";
      fallback.style.padding = "16px";
      fallback.style.textAlign = "center";
      fallback.style.fontSize = "13px";
      fallback.style.color = "var(--card-foreground)";
      fallback.textContent = `A página ${index + 1} não abriu dentro deste navegador. Use o botão “Abrir em nova aba” acima para conferir o PDF completo.`;
      pageWrap.appendChild(fallback);
      container.appendChild(pageWrap);
    };

    const renderPagesResilient = async (bytes: Uint8Array) => {
      ensurePromiseWithResolvers();
      const pdfjs: any = await import("pdfjs-dist/legacy/build/pdf.js");

      loadingTask = pdfjs.getDocument({
        data: bytes,
        isEvalSupported: false,
        disableAutoFetch: true,
        disableFontFace: true,
        disableRange: true,
        disableStream: true,
        disableWorker: true,
        stopAtErrors: false,
      });
      const pdf = await withTimeout<any>(loadingTask.promise, 15_000, "Tempo esgotado ao abrir o PDF.");
      if (cancelled) return { total: 0, failed: 0 };

      const container = resetContainer();
      if (!container) return { total: 0, failed: 0 };

      const containerWidth = container.clientWidth || 600;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const total: number = pdf.numPages;
      setPageTotal(total);
      let failed = 0;
      setProgress({ current: 0, total });

      for (let i = 1; i <= total; i++) {
        if (cancelled) return { total, failed };
        let pageWrap: HTMLDivElement | null = null;
        try {
          const page = await withTimeout<any>(pdf.getPage(i), 10_000, `Tempo esgotado na página ${i}.`);
          const baseViewport = page.getViewport({ scale: 1 });
          // Renderiza numa largura maior que o container para permitir pan/zoom horizontal
          const targetWidth = Math.max(containerWidth * 1.8, 900);
          const scale = Math.max(0.2, targetWidth / baseViewport.width);
          const viewport = page.getViewport({ scale });

          pageWrap = makePageWrap(`Página ${i} de ${total}`, containerWidth, i);
          const scroller = document.createElement("div");
          scroller.style.overflowX = "auto";
          scroller.style.overflowY = "hidden";
          (scroller.style as any).WebkitOverflowScrolling = "touch";
          scroller.style.border = "1px solid var(--border)";
          scroller.style.borderRadius = "4px";
          scroller.style.background = "white";

          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = "auto";
          canvas.style.display = "block";
          canvas.style.background = "white";

          const ctx = canvas.getContext("2d", { alpha: false });
          if (!ctx) throw new Error("Canvas indisponível.");
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          scroller.appendChild(canvas);
          pageWrap.appendChild(scroller);
          container.appendChild(pageWrap);
          await withTimeout(
            page.render({ canvasContext: ctx, viewport }).promise,
            15_000,
            `Tempo esgotado ao renderizar a página ${i}.`,
          );
        } catch (pageError) {
          console.error(`PdfInlineViewer page ${i} fallback`, pageError);
          failed++;
          pageWrap?.remove();
          try {
            await appendSingleIframe(bytes, i - 1, total, container);
          } catch (iframeError) {
            console.error(`PdfInlineViewer iframe fallback page ${i}`, iframeError);
            appendPageFallback(i - 1, total, container);
          }
        }
        setProgress({ current: i, total });
      }
      return { total, failed };
    };

    (async () => {
      let bytes: Uint8Array | null = null;
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error("Não foi possível carregar o PDF.");
        bytes = new Uint8Array(await response.arrayBuffer());
        const result = await renderPagesResilient(bytes);
        if (cancelled) return;
        if (result.failed > 0) setMode("split-native");
        setLoading(false);
        setProgress(null);
      } catch (fatalError) {
        console.error("PdfInlineViewer fatal", fatalError);
        loadingTask?.destroy?.();
        if (cancelled) return;
        // Último recurso: tenta embutir cada página como iframe individual.
        if (bytes) {
          try {
            const { PDFDocument } = await import("pdf-lib");
            const source = await PDFDocument.load(bytes, { ignoreEncryption: true });
            const container = resetContainer();
            if (!container) throw new Error("Sem container");
            const total = source.getPageCount();
            setPageTotal(total);
            setMode("split-native");
            setProgress({ current: 0, total });
            for (let i = 0; i < total; i++) {
              if (cancelled) return;
              await appendSingleIframe(bytes, i, total, container);
              setProgress({ current: i + 1, total });
            }
            setLoading(false);
            setProgress(null);
            return;
          } catch (splitError) {
            console.error("PdfInlineViewer split fatal", splitError);
          }
        }
        resetContainer();
        setMode("summary");
        setLoading(false);
        setProgress(null);
      }
    })();

    return () => {
      cancelled = true;
      loadingTask?.destroy?.();
      revokeUrls(objectUrlsRef.current);
      objectUrlsRef.current = [];
    };
  }, [url]);



  return (
    <div
      className="relative h-full min-h-0 w-full overflow-y-auto overflow-x-hidden bg-muted p-2 overscroll-contain"
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      {url && (
        <div className="sticky top-0 z-20 mx-auto mb-2 max-w-4xl rounded-lg border bg-card/95 p-2 shadow-sm backdrop-blur">
          <div className="flex flex-col gap-2 text-xs text-card-foreground sm:flex-row sm:items-center sm:justify-between">
            <span className="font-semibold">
              {pageTotal ? `PDF final: ${pageTotal} páginas` : "PDF final"}
            </span>
            {pageTotal && pageTotal > 1 && (
              <div className="flex gap-1 overflow-x-auto pb-1 sm:pb-0">
                {Array.from({ length: pageTotal }, (_, index) => (
                  <a
                    key={index}
                    href={`#pdf-preview-page-${index + 1}`}
                    className="whitespace-nowrap rounded-md border bg-background px-2.5 py-1.5 font-semibold text-foreground"
                  >
                    Página {index + 1}
                  </a>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-bold text-primary-foreground shadow-sm"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Nova aba
              </a>
              <a
                href={url}
                download="relatorio-final.pdf"
                className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border bg-background px-3 py-2 text-xs font-semibold text-foreground"
              >
                <Download className="h-3.5 w-3.5" />
                Baixar
              </a>
            </div>
          </div>
        </div>
      )}
      {loading && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-muted/70">
          <div className="flex flex-col items-center gap-2 text-center text-sm text-muted-foreground px-4">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>
              {progress
                ? `${mode === "split-native" ? "Preparando modo compatível" : "Renderizando página"} ${progress.current} de ${progress.total}…`
                : "Carregando pré-visualização…"}
            </span>
          </div>
        </div>
      )}
      {mode === "summary" && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-muted p-4">
          <div className="max-w-sm rounded-lg border bg-card p-4 text-center text-sm text-card-foreground shadow-sm">
            <FileText className="mx-auto mb-3 h-6 w-6 text-muted-foreground" />
            <p className="font-semibold">Pré-visualização limitada neste navegador</p>
            <p className="mt-2 text-muted-foreground">
              Não foi possível exibir o PDF dentro desta tela. Use os botões abaixo para conferir o documento completo antes de enviar.
            </p>
          </div>
        </div>
      )}
      <div ref={containerRef} className="mx-auto max-w-4xl" />
      {url && !loading && (
        <div className="mx-auto mt-3 max-w-4xl">
          <div className="rounded-lg border bg-card p-3 text-center text-xs text-card-foreground shadow-sm">
            <p className="mb-2 text-muted-foreground">
              Não conseguiu ver todas as páginas acima? Abra o PDF completo em nova aba ou baixe para conferir.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Abrir em nova aba
              </a>
              <a
                href={url}
                download="relatorio-final.pdf"
                className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
              >
                <Download className="h-3.5 w-3.5" />
                Baixar PDF
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

