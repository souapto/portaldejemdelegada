import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const EMAIL_SUPORTE = "7bpmip3@policiamilitar.sp.gov.br";
const EVENTO = "suporte-erro-envio";

/** Abre o popup pedindo ao usuário que envie a mensagem e o print do erro. */
export function mostrarErroSuporte(mensagem: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: mensagem }));
}

export function RodapeSuporte() {
  return (
    <footer className="border-t bg-background px-4 py-3 text-center text-xs text-muted-foreground">
      Em caso de erro envie email para{" "}
      <a href={`mailto:${EMAIL_SUPORTE}`} className="font-medium text-primary underline break-all">
        {EMAIL_SUPORTE}
      </a>
    </footer>
  );
}

export function DialogoErroSuporte() {
  const [mensagem, setMensagem] = useState<string | null>(null);
  useEffect(() => {
    const on = (e: Event) => setMensagem(String((e as CustomEvent).detail ?? ""));
    window.addEventListener(EVENTO, on);
    return () => window.removeEventListener(EVENTO, on);
  }, []);
  const mailto = `mailto:${EMAIL_SUPORTE}?subject=${encodeURIComponent("Erro ao enviar relatório")}&body=${encodeURIComponent(
    `Mensagem de erro:\n${mensagem ?? ""}\n\n(Anexe o print da tela do erro)`,
  )}`;
  return (
    <AlertDialog open={mensagem !== null} onOpenChange={(o) => !o && setMensagem(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Não foi possível enviar</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-sm">
              <p className="rounded-md bg-muted p-2 font-mono text-xs break-words">{mensagem}</p>
              <p>
                Tire um print desta tela e envie, junto com a mensagem acima, para{" "}
                <strong className="break-all">{EMAIL_SUPORTE}</strong>. Seus dados continuam salvos.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Fechar</AlertDialogCancel>
          <AlertDialogAction asChild>
            <a href={mailto}><Mail className="mr-2 h-4 w-4" />Enviar e-mail</a>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
