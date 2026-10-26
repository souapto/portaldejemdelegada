/** Prazo de guarda de relatórios e escalas antes da exclusão automática. */
export const RETENCAO_DIAS = 90;

export function dataCorteRetencao(agora: Date = new Date(), dias: number = RETENCAO_DIAS): Date {
  return new Date(agora.getTime() - dias * 86_400_000);
}
