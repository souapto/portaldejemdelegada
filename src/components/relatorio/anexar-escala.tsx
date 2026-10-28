import { getUnidadeSlug } from "@/lib/unidade-slug";
import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CheckCircle2, FileUp, Loader2, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { uploadEscalaUsuario } from "@/lib/escalas.functions";

const MAX_BYTES = 10 * 1024 * 1024;

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export function AnexarEscalaOpcional(props: {
  codigo: string;
  currentPath?: string | null;
  currentNome?: string | null;
  onUploaded: (info: { storage_path: string; nome_arquivo: string }) => void;
  onRemove?: () => void;
  variant?: "amber" | "muted";
  descricao?: string;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const upload = useServerFn(uploadEscalaUsuario);

  async function pick() {
    inputRef.current?.click();
  }

  async function handleFile(file: File) {
    if (file.size > MAX_BYTES) {
      toast.error("PDF acima de 10MB. Reduza o arquivo antes de anexar.");
      return;
    }
    if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) {
      toast.error("Envie um arquivo PDF.");
      return;
    }
    setUploading(true);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const res = await upload({
        data: {
          codigo: props.codigo,
          unidade_slug: getUnidadeSlug(),
          nome_arquivo: file.name,
          pdf_base64: bytesToBase64(buf),
        },
      });
      toast.success("Escala anexada ✓");
      props.onUploaded({ storage_path: res.storage_path, nome_arquivo: res.nome_arquivo });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const isAmber = (props.variant ?? "amber") === "amber";
  const jaAnexado = !!props.currentPath;

  return (
    <div
      className={`rounded-lg border p-3 sm:p-4 text-sm ${
        jaAnexado
          ? "border-emerald-500/40 bg-emerald-500/10"
          : isAmber
          ? "border-amber-500/40 bg-amber-500/10"
          : "border-border bg-muted/30"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 grid h-8 w-8 place-items-center rounded-lg shrink-0 ${
            jaAnexado ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
          }`}
        >
          {jaAnexado ? <CheckCircle2 className="h-4 w-4" /> : <Paperclip className="h-4 w-4" />}
        </div>
        <div className="flex-1 min-w-0">
          {jaAnexado ? (
            <>
              <div className="font-medium">Escala anexada por você</div>
              <div className="mt-0.5 text-xs text-muted-foreground truncate">
                {props.currentNome ?? props.currentPath?.split("/").pop()}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={pick} disabled={uploading}>
                  {uploading ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <FileUp className="mr-2 h-3.5 w-3.5" />}
                  Substituir PDF
                </Button>
                {props.onRemove && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={props.onRemove}
                    disabled={uploading}
                  >
                    <X className="mr-1.5 h-3.5 w-3.5" /> Remover
                  </Button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="font-medium">Escala não disponível — anexe o PDF da escala</div>
              <p className="mt-1 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {props.descricao ??
                  "Se você tiver o PDF da escala, pode anexá-lo aqui (opcional). Isso permite auto-preencher a equipe e incluir a escala no PDF final."}
              </p>
              <div className="mt-2">
                <Button type="button" size="sm" onClick={pick} disabled={uploading}>
                  {uploading ? (
                    <><Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> Enviando…</>
                  ) : (
                    <><FileUp className="mr-2 h-3.5 w-3.5" /> Anexar escala (PDF)</>
                  )}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
