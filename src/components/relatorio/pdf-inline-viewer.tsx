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

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    let loadingTask: any = null;
    revokeUrls(objectUrlsRef.current);
    objectUrlsRef.current = [];
    setLoading(true);
    setMode("canvas");
    setProgress(null);

    const resetContainer = () => {
      const container = containerRef.current;
      if (container) container.innerHTML = "";
      return container;
    };

    const renderCanvasPreview = async (bytes: Uint8Array) => {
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
      const pdf = await withTimeout<any>(loadingTask.promise, 12_000, "Tempo esgotado ao abrir o PDF.");
      if (cancelled) return;

      const container = resetContainer();
      if (!container) return;

      const containerWidth = container.clientWidth || 600;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      setProgress({ current: 0, total: pdf.numPages });

      for (let i = 1; i <= pdf.numPages; i++) {
        if (cancelled) return;
        const page = await withTimeout<any>(pdf.getPage(i), 8_000, `Tempo esgotado na página ${i}.`);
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
        label.style.color = "var(--muted-foreground)";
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
        await withTimeout(
          page.render({ canvasContext: ctx, viewport }).promise,
          10_000,
          `Tempo esgotado ao renderizar a página ${i}.`,
        );
        setProgress({ current: i, total: pdf.numPages });
      }
    };

    const renderSplitNativePreview = async (bytes: Uint8Array) => {
      setMode("split-native");
      const { PDFDocument } = await import("pdf-lib");
      const source = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const container = resetContainer();
      if (!container) return;

      const total = source.getPageCount();
      setProgress({ current: 0, total });

      for (let index = 0; index < total; index++) {
        if (cancelled) return;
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

        const pageWrap = document.createElement("div");
        pageWrap.style.margin = "0 auto 14px";
        pageWrap.style.maxWidth = `${Math.ceil(width)}px`;

        const label = document.createElement("div");
        label.textContent = `Página ${index + 1} de ${total}`;
        label.style.fontSize = "12px";
        label.style.fontWeight = "600";
        label.style.color = "var(--muted-foreground)";
        label.style.margin = "0 0 6px 2px";

        const frame = document.createElement("iframe");
        frame.title = `Página ${index + 1} de ${total} do PDF final`;
        frame.src = objectUrl;
        const displayWidth = Math.min(container.clientWidth || width, width);
        const displayHeight = Math.max(420, Math.ceil(displayWidth * ratio));
        frame.style.display = "block";
        frame.style.width = "100%";
        frame.style.height = `${displayHeight}px`;
        frame.style.border = "0";
        frame.style.borderRadius = "4px";
        frame.style.background = "white";
        frame.style.boxShadow = "0 1px 3px rgba(0,0,0,0.15)";

        pageWrap.appendChild(label);
        pageWrap.appendChild(frame);
        container.appendChild(pageWrap);
        setProgress({ current: index + 1, total });
      }
    };

    (async () => {
      let bytes: Uint8Array | null = null;
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error("Não foi possível carregar o PDF.");
        bytes = new Uint8Array(await response.arrayBuffer());
        await renderCanvasPreview(bytes);
        if (cancelled) return;
        setLoading(false);
        setProgress(null);
      } catch (canvasError) {
        console.error("PdfInlineViewer canvas fallback", canvasError);
        loadingTask?.destroy?.();
        if (cancelled || !bytes) return;
        try {
          await renderSplitNativePreview(bytes);
          if (cancelled) return;
          setLoading(false);
          setProgress(null);
        } catch (splitError) {
          console.error("PdfInlineViewer split fallback", splitError);
          if (cancelled) return;
          resetContainer();
          setMode("summary");
          setLoading(false);
          setProgress(null);
        }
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
      {loading && (
        <div className="absolute inset-0 grid place-items-center bg-muted/70 z-10">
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

