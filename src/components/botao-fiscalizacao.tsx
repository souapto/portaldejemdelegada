import { ArrowUpRight, ClipboardCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useUnidade } from "@/hooks/use-unidade";

const URL_FISCALIZACAO = "https://fiscalizacao7bpmi.lovable.app";

/** O 7º BPM/I é a unidade 1: o botão só aparece nesse batalhão. */
const ID_UNIDADE_7BPMI = 1;

/**
 * Botão "Relatório Fiscalização" para o topo das telas.
 * Aparece em destaque (fundo em degradê + pulso de atenção) e some sozinho
 * em qualquer outro batalhão (55º BPM/I, CPI-7...).
 */
export function BotaoFiscalizacao({ className }: { className?: string }) {
  const { data: unidade } = useUnidade();
  if (unidade?.id !== ID_UNIDADE_7BPMI) return null;

  return (
    <Button
      asChild
      variant="hero"
      size="sm"
      className={`fiscalizacao-alerta h-9 gap-1.5 rounded-lg px-3.5 text-[13px] font-bold uppercase tracking-wide shadow-glow sm:px-4 ${className ?? ""}`}
    >
      <a href={URL_FISCALIZACAO} target="_blank" rel="noopener noreferrer">
        <ClipboardCheck className="h-4 w-4" />
        <span className="hidden sm:inline">Relatório Fiscalização</span>
        <span className="sm:hidden">Fiscalização</span>
        <ArrowUpRight className="h-3.5 w-3.5 opacity-80" />
      </a>
    </Button>
  );
}
