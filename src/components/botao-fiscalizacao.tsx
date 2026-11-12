import { ClipboardCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useUnidade } from "@/hooks/use-unidade";

const URL_FISCALIZACAO = "https://fiscalizacao7bpmi.lovable.app";

/** O 7º BPM/I é a unidade 1: o botão só aparece nesse batalhão. */
const ID_UNIDADE_7BPMI = 1;

/**
 * Botão "Relatório Fiscalização" para o topo das telas.
 * Some sozinho em qualquer outro batalhão (55º BPM/I, CPI-7...).
 */
export function BotaoFiscalizacao({ className }: { className?: string }) {
  const { data: unidade } = useUnidade();
  if (unidade?.id !== ID_UNIDADE_7BPMI) return null;

  return (
    <Button asChild variant="soft" size="sm" className={className}>
      <a href={URL_FISCALIZACAO} target="_blank" rel="noopener noreferrer">
        <ClipboardCheck />
        <span className="hidden sm:inline">Relatório Fiscalização</span>
        <span className="sm:hidden">Fiscalização</span>
      </a>
    </Button>
  );
}
