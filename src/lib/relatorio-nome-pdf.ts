export type DadosNomePdf = {
  arquivo_nome?: string | null;
  codigo_relatorio?: string | null;
  numero_escala?: string | null;
  tipo_servico?: string | null;
  data_servico?: string | null;
  hora_inicio?: string | null;
  hora_termino?: string | null;
};

export function buildEscalaFilename(rel: DadosNomePdf): string | null {
  if (!rel.numero_escala || !rel.data_servico) return null;
  const meses = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
  const data = rel.data_servico.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!data) return null;
  const [, ano, mes, dia] = data;
  const indice = Number(mes) - 1;
  if (indice < 0 || indice > 11) return null;
  const inicio = (rel.hora_inicio ?? "").replace(":", "H").slice(0, 5) || "00H00";
  const termino = (rel.hora_termino ?? "").replace(":", "H").slice(0, 5) || "00H00";
  const tipo = rel.tipo_servico?.trim().toUpperCase();
  return `${dia}${meses[indice]}${ano.slice(2)}_${rel.numero_escala}_DAS ${inicio} ÀS ${termino}${tipo ? ` ${tipo}` : ""}.pdf`;
}

// Corrige também nomes históricos que vieram do caminho interno do upload.
export function nomePdfRelatorio(rel: DadosNomePdf): string {
  const original = rel.arquivo_nome?.replace(/^\d{13}-[a-z0-9]+-/i, "").trim();
  const padrao = original?.match(/^\d{2}(?:JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\d{2}_(\d{6,8})_DAS\s+\d{2}H\d{2}\s+[ÀA]S\s+\d{2}H\d{2}.*\.pdf$/i);
  if (original && padrao && padrao[1] === rel.numero_escala) return original;
  return buildEscalaFilename(rel) ?? `${rel.codigo_relatorio ?? rel.numero_escala ?? "relatorio"}.pdf`;
}