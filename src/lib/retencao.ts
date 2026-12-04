/** Prazos independentes de guarda antes da exclusão automática. */
export const RETENCAO_ESCALAS_DIAS = 90;
export const RETENCAO_RELATORIOS_MESES = 6;

export function dataCorteEscalas(agora: Date = new Date()): Date {
  return new Date(agora.getTime() - RETENCAO_ESCALAS_DIAS * 86_400_000);
}

/** Seis meses de calendário, preservando o horário e limitando ao último dia do mês. */
export function dataCorteRelatorios(agora: Date = new Date()): Date {
  const corte = new Date(agora);
  const dia = corte.getUTCDate();
  corte.setUTCDate(1);
  corte.setUTCMonth(corte.getUTCMonth() - RETENCAO_RELATORIOS_MESES);
  const ultimoDia = new Date(Date.UTC(corte.getUTCFullYear(), corte.getUTCMonth() + 1, 0)).getUTCDate();
  corte.setUTCDate(Math.min(dia, ultimoDia));
  return corte;
}
