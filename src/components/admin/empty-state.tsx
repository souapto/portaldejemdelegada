import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  /** Título curto: "Nenhuma escala enviada ainda". */
  titulo: string;
  /** Instrução do próximo passo, em linguagem simples. */
  descricao?: string;
  icone?: LucideIcon;
  acao?: ReactNode;
  className?: string;
  compacto?: boolean;
}

/** Estado vazio explicativo — evita que o usuário ache que o sistema quebrou. */
export function EmptyState({
  titulo,
  descricao,
  icone: Icone = Inbox,
  acao,
  className,
  compacto,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "mx-auto flex max-w-sm flex-col items-center gap-3 rounded-xl border border-dashed border-border/60 text-center",
        compacto ? "px-4 py-6" : "px-6 py-10",
        className,
      )}
    >
      <div
        className={cn(
          "grid shrink-0 place-items-center rounded-full bg-muted text-muted-foreground",
          compacto ? "h-10 w-10" : "h-14 w-14",
        )}
      >
        <Icone className={compacto ? "h-5 w-5 opacity-60" : "h-6 w-6 opacity-60"} />
      </div>
      <div>
        <p className="text-sm font-semibold text-foreground">{titulo}</p>
        {descricao ? (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{descricao}</p>
        ) : null}
      </div>
      {acao}
    </div>
  );
}
