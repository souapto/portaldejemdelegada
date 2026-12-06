// Lê ID, dia do serviço e horários do texto de uma escala (PDF), para montar
// o nome padrão quando o arquivo chega com nome fora do padrão.
export type DadosEscalaPdf = {
  codigo: string | null;
  data_servico: string | null; // AAAA-MM-DD
  hora_inicio: string | null; // HH:MM
  hora_termino: string | null;
};

export function dadosEscalaDoTexto(raw: string): DadosEscalaPdf {
  const par = raw.match(/\b(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})(?!:\d)\s+\d{2}\/\d{2}\/\d{4}\s+(\d{2}):(\d{2})(?!:\d)/);
  const rot = raw.match(/Data\s*In[ií]cio[^0-9]{0,40}(\d{2})\/(\d{2})\/(\d{4})/i);
  const d = par ?? rot;
  const data_servico = d ? `${d[3]}-${d[2]}-${d[1]}` : null;
  let hora_inicio = par ? `${par[4]}:${par[5]}` : null;
  let hora_termino = par ? `${par[6]}:${par[7]}` : null;
  if (!par) {
    const h = raw.match(/DAS\s+(\d{1,2})[Hh:](\d{2}).*?(?:ÀS|AS)\s+(\d{1,2})[Hh:](\d{2})/i);
    if (h) { hora_inicio = `${h[1].padStart(2, "0")}:${h[2]}`; hora_termino = `${h[3].padStart(2, "0")}:${h[4]}`; }
  }
  const rotId = raw.match(/\bID\s*:?\s*(\d{6,8})(?![\d\-./:])/);
  const solto = raw.match(/(?:^|\n)\s*(\d{6,8})\s*(?:\n|$)/) ?? raw.match(/(?<![\d\-./:])(\d{7,8})(?![\d\-./:])/);
  return { codigo: (rotId ?? solto)?.[1] ?? null, data_servico, hora_inicio, hora_termino };
}

const PADRAO = /^\d{2}(?:JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\d{2}[_\s](\d{6,8})[_\s]DAS[_\s]+\d{2}H\d{2}[_\s]+[ÀA]S[_\s]+\d{2}H\d{2}.*\.pdf$/i;
export function nomeEscalaNoPadrao(nome: string): boolean {
  return PADRAO.test(nome.trim());
}

/** Final do nome: grupo DEJEM (ou "DEJEM" sem grupo) / nome da operação delegada. */
export function sufixoNomeEscala(tipo: "DEJEM" | "DELEGADA", grupoNome: string, operacao: string): string {
  return tipo === "DEJEM" ? (grupoNome.trim() || "DEJEM") : operacao.trim();
}
