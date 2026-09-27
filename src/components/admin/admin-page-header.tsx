import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface AdminPageHeaderProps {
  /** Selo curto acima do título (ex.: "Operação"). */
  secao?: string;
  titulo: string;
  /** Frase simples explicando para que serve a tela. */
  descricao: string;
  icone?: LucideIcon;
  /** Ação principal da tela — sempre visível e destacada. */
  acao?: ReactNode;
  /** Ações secundárias (contadores, exportar, etc.). */
  extra?: ReactNode;
  className?: string;
}

/** Cabeçalho padrão das telas do painel: o que é, para que serve e o que fazer. */
export function AdminPageHeader({
  secao,
  titulo,
  descricao,
  icone: Icone,
  acao,
  extra,
  className,
}: AdminPageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 border-b border-border pb-5 font-admin-body sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        {secao ? (
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-muted-foreground">
            {Icone ? <Icone className="h-3.5 w-3.5 shrink-0" /> : null}
            {secao}
          </div>
        ) : null}
        <h1 className="mt-1 font-admin-display text-3xl font-bold">{titulo}</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">{descricao}</p>
      </div>
      {acao || extra ? (
        <div className="flex flex-wrap items-center gap-2">
          {extra}
          {acao}
        </div>
      ) : null}
    </header>
  );
}
