import { useEffect, useRef } from "react";
import { Eraser } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  value: string;
  onChange: (dataUrl: string) => void;
  label?: string;
  height?: number;
  helperText?: string;
};

/**
 * Signature capture (canvas). Emits a PNG data URL on stroke end.
 * Works with mouse, touch and pen via Pointer Events.
 */
export function SignaturePad({ value, onChange, label, height = 130, helperText }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const hasStroke = useRef(false);
  const lastValueRef = useRef<string>("");

  // Initialize / resize canvas
  useEffect(() => {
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
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, rect.width, rect.height);

    if (value) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, rect.width, rect.height);
        hasStroke.current = true;
      };
      img.src = value;
      lastValueRef.current = value;
    } else {
      hasStroke.current = false;
      lastValueRef.current = "";
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // React to external value clear
  useEffect(() => {
    if (value === lastValueRef.current) return;
    lastValueRef.current = value;
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext("2d");
    if (!ctx) return;
    const rect = cvs.getBoundingClientRect();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, rect.width, rect.height);
    hasStroke.current = false;
    if (value) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, rect.width, rect.height);
        hasStroke.current = true;
      };
      img.src = value;
    }
  }, [value]);

  function pointerPos(e: React.PointerEvent) {
    const cvs = canvasRef.current!;
    const rect = cvs.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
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
    // dot for taps
    ctx.lineTo(p.x + 0.01, p.y + 0.01);
    ctx.stroke();
    hasStroke.current = true;
  }

  function onMove(e: React.PointerEvent) {
    if (!drawing.current) return;
    const ctx = canvasRef.current!.getContext("2d")!;
    const p = pointerPos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  function onUp() {
    if (!drawing.current) return;
    drawing.current = false;
    const cvs = canvasRef.current!;
    if (hasStroke.current) {
      const url = cvs.toDataURL("image/png");
      lastValueRef.current = url;
      onChange(url);
    }
  }

  function clear() {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext("2d")!;
    const rect = cvs.getBoundingClientRect();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, rect.width, rect.height);
    hasStroke.current = false;
    lastValueRef.current = "";
    onChange("");
  }

  return (
    <div className="space-y-1.5">
      {label && <div className="text-xs font-medium">{label}</div>}
      <div className="rounded-md border bg-white overflow-hidden touch-none">
        <canvas
          ref={canvasRef}
          className="block w-full cursor-crosshair"
          style={{ height }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onPointerLeave={onUp}
        />
      </div>
      <div className="flex items-center justify-between text-[11px]">
        <span className={value ? "text-primary font-medium" : "text-muted-foreground"}>
          {value ? "Assinado ✓" : helperText ?? "Assine no quadro acima"}
        </span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={clear}
          className="h-7 px-2 text-xs"
        >
          <Eraser className="h-3 w-3 mr-1" /> Limpar
        </Button>
      </div>
    </div>
  );
}
