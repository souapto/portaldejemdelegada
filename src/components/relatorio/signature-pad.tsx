import { useEffect, useRef, useState } from "react";
import { Eraser, PenLine, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cleanSignaturePngDataUrl } from "@/lib/signature-png";

type Props = {
  value: string;
  onChange: (dataUrl: string) => void;
  label?: string;
  helperText?: string;
};

/**
 * Signature capture. Shows a small preview + "Assinar" button.
 * Clicking opens a large modal with a big canvas for comfortable signing
 * (mouse, touch, pen via Pointer Events).
 */
export function SignaturePad({ value, onChange, label, helperText }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-1.5">
      {label && <div className="text-xs font-medium">{label}</div>}

      <div className="rounded-md border bg-signature-surface text-signature-ink p-2 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
        <div className="flex-1 min-w-0 min-h-[72px] flex items-center justify-center">
          {value ? (
            <img
              src={value}
              alt="Assinatura"
              className="max-h-20 max-w-full object-contain"
            />
          ) : (
            <span className="text-xs text-muted-foreground text-center px-2">
              {helperText ?? "Nenhuma assinatura capturada"}
            </span>
          )}
        </div>
        <div className="flex flex-row sm:flex-col gap-1.5 sm:shrink-0">
          <Button
            type="button"
            size="sm"
            onClick={() => setOpen(true)}
            className="h-9 flex-1 sm:flex-none"
          >
            <PenLine className="h-4 w-4 mr-1.5" />
            {value ? "Refazer" : "Assinar"}
          </Button>
          {value && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onChange("")}
              className="h-9 sm:h-7 px-2 text-xs text-destructive hover:text-destructive"
            >
              <Eraser className="h-3 w-3 mr-1" /> Apagar
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px]">
        <span className={value ? "text-primary font-medium" : "text-muted-foreground"}>
          {value ? "Assinado ✓" : "Toque em Assinar para abrir o quadro"}
        </span>
      </div>

      <SignatureModal
        open={open}
        initialValue={value}
        onCancel={() => setOpen(false)}
        onConfirm={(v) => {
          onChange(v);
          setOpen(false);
        }}
        title={label ?? "Assinatura"}
      />
    </div>
  );
}

function SignatureModal({
  open,
  initialValue,
  onCancel,
  onConfirm,
  title,
}: {
  open: boolean;
  initialValue: string;
  onCancel: () => void;
  onConfirm: (dataUrl: string) => void;
  title: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const hasStroke = useRef(false);
  const [empty, setEmpty] = useState(!initialValue);

  // (Re)initialize canvas whenever the modal opens
  useEffect(() => {
    if (!open) return;
    // Delay to let dialog size settle
    const id = requestAnimationFrame(() => {
      const cvs = canvasRef.current;
      if (!cvs) return;
      const ctx = cvs.getContext("2d");
      if (!ctx) return;
      const rect = cvs.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      cvs.width = Math.max(1, Math.floor(rect.width * dpr));
      cvs.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--signature-ink").trim();
      ctx.lineWidth = 3;
      ctx.clearRect(0, 0, rect.width, rect.height);
      hasStroke.current = false;
      setEmpty(true);
      if (initialValue) {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, rect.width, rect.height);
          hasStroke.current = true;
          setEmpty(false);
        };
        img.src = cleanSignaturePngDataUrl(initialValue);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [open, initialValue]);

  function pointerPos(e: React.PointerEvent) {
    const cvs = canvasRef.current!;
    const rect = cvs.getBoundingClientRect();
    // Usa a razão entre o tamanho renderizado (rect) e o tamanho interno do
    // canvas (em CSS px, já que setTransform aplica o DPR) — assim, se houver
    // qualquer scale/zoom aplicado pelo Dialog ou pelo visualViewport do iOS,
    // o ponto continua exatamente sob o dedo.
    const scaleX = (cvs.width / (window.devicePixelRatio || 1)) / rect.width;
    const scaleY = (cvs.height / (window.devicePixelRatio || 1)) / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function onDown(e: React.PointerEvent) {
    e.preventDefault();
    const cvs = canvasRef.current;
    if (!cvs) return;
    try { cvs.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    drawing.current = true;
    const ctx = cvs.getContext("2d")!;
    const p = pointerPos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + 0.01, p.y + 0.01);
    ctx.stroke();
    hasStroke.current = true;
    setEmpty(false);
  }

  function onMove(e: React.PointerEvent) {
    if (!drawing.current) return;
    const ctx = canvasRef.current!.getContext("2d")!;
    const p = pointerPos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  function onUp() {
    drawing.current = false;
  }

  function clear() {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext("2d")!;
    const rect = cvs.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    hasStroke.current = false;
    setEmpty(true);
  }

  function confirm() {
    const cvs = canvasRef.current;
    if (!cvs || !hasStroke.current) return;
    onConfirm(cleanSignaturePngDataUrl(cvs.toDataURL("image/png")));
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onCancel(); }}>
      <DialogContent
        className="max-w-3xl w-[100vw] sm:w-[95vw] h-[100dvh] sm:h-auto sm:max-h-[95vh] p-0 gap-0 overflow-hidden flex flex-col rounded-none sm:rounded-lg"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <div className="flex items-start justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3 border-b bg-muted/40 shrink-0">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold truncate">{title}</div>
            <div className="text-[11px] text-muted-foreground leading-tight">
              Assine com o dedo, caneta ou mouse. Vire o celular na horizontal para mais espaço.
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancel}
            className="h-8 w-8 p-0 shrink-0"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="p-2 sm:p-4 bg-background flex-1 min-h-0 flex">
          <div className="relative rounded-md border-2 border-dashed bg-signature-surface text-signature-ink overflow-hidden touch-none w-full flex-1 min-h-[240px]">
            <canvas
              ref={canvasRef}
              className="block w-full h-full cursor-crosshair"
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onPointerLeave={onUp}
            />
            {/* Baseline hint */}
            <div className="pointer-events-none absolute inset-x-6 bottom-10 border-b border-dashed border-signature-guide" />
            <span className="pointer-events-none absolute bottom-11 left-6 text-[10px] uppercase tracking-wide text-signature-guide">
              assine acima da linha
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3 border-t bg-muted/40 shrink-0">
          <Button type="button" variant="outline" size="sm" onClick={clear} disabled={empty}>
            <Eraser className="h-4 w-4 mr-1.5" /> Limpar
          </Button>
          <div className="flex items-center gap-2 ml-auto">
            <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
              Cancelar
            </Button>
            <Button type="button" size="sm" onClick={confirm} disabled={empty}>
              <Check className="h-4 w-4 mr-1.5" /> Salvar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
