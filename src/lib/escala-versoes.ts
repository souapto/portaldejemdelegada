export type EscalaVersao = { nome_arquivo?: string | null; enviado_em?: string | null };

export function versaoDoNomeArquivo(nome: string | null | undefined): number {
  const m = nome?.replace(/\.pdf$/i, "").match(/[\s_\-](\d+)\s*$/);
  return m ? Number(m[1]) : 0;
}

export function familiaDoNomeArquivo(nome: string | null | undefined): string {
  return (nome ?? "")
    .replace(/\.pdf$/i, "").replace(/[\s_\-](\d+)\s*$/, "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toUpperCase().replace(/[\s_\-]+/g, " ").trim();
}
const familia = familiaDoNomeArquivo;

export function pickEscalaMaisRecente<T extends EscalaVersao>(rows: T[] | null | undefined): T | null {
  const porEnvio = [...(rows ?? [])].sort((a, b) =>
    (Date.parse(b.enviado_em ?? "") || 0) - (Date.parse(a.enviado_em ?? "") || 0),
  );
  const ultimoEnvio = porEnvio[0];
  if (!ultimoEnvio) return null;
  // Sufixos só são comparáveis dentro do mesmo nome de operação. Uma
  // operação renomeada inicia outra sequência e não pode ficar atrás do
  // sufixo de uma operação antiga (ex.: PANCADÃO 2 → OPERACOES).
  const temData = porEnvio.some((row) => Number.isFinite(Date.parse(row.enviado_em ?? "")));
  const candidatos = temData
    ? porEnvio.filter((row) => familia(row.nome_arquivo) === familia(ultimoEnvio.nome_arquivo))
    : porEnvio;
  return candidatos.sort((a, b) =>
    versaoDoNomeArquivo(b.nome_arquivo) - versaoDoNomeArquivo(a.nome_arquivo) ||
    (Date.parse(b.enviado_em ?? "") || 0) - (Date.parse(a.enviado_em ?? "") || 0),
  )[0] ?? null;
}

export function situacaoEnvio<T extends EscalaVersao & { id: string }>(rows: T[], id: string) {
  const anterior = pickEscalaMaisRecente(rows.filter((r) => r.id !== id));
  const atual = pickEscalaMaisRecente(rows);
  return { situacao: atual?.id !== id ? "anterior" as const : anterior ? "atualizada" as const : "nova" as const, anterior };
}

export function escalaRecente(enviadoEm: string | null | undefined, agora: number): boolean {
  const tempo = Date.parse(enviadoEm ?? "");
  return Number.isFinite(tempo) && tempo <= agora && agora - tempo < 24 * 60 * 60 * 1000;
}
export type VersaoResumo = { nome_arquivo: string; versao: number; enviado_em: string | null };
const resumo = (r: EscalaVersao | null | undefined): VersaoResumo | null => r
  ? { nome_arquivo: r.nome_arquivo ?? "", versao: versaoDoNomeArquivo(r.nome_arquivo), enviado_em: r.enviado_em ?? null }
  : null;

/** Primeira versão enviada da mesma família de nome (mesma operação). */
export function primeiraVersao<T extends EscalaVersao>(rows: T[], referencia: string | null | undefined): T | null {
  const fam = familia(referencia);
  return [...rows].filter((r) => familia(r.nome_arquivo) === fam)
    .sort((a, b) => (Date.parse(a.enviado_em ?? "") || 0) - (Date.parse(b.enviado_em ?? "") || 0))[0] ?? null;
}

/** Dados para avisar o administrador sobre a substituição de versão. */
export function resumoSubstituicao<T extends EscalaVersao & { id: string }>(rows: T[], id: string) {
  const { situacao, anterior } = situacaoEnvio(rows, id);
  const enviada = rows.find((r) => r.id === id);
  const vigente = pickEscalaMaisRecente(rows);
  return {
    situacao,
    enviada: resumo(enviada),
    substituida: situacao === "atualizada" ? resumo(anterior) : null,
    vigente: resumo(vigente),
    primeira: resumo(primeiraVersao(rows, vigente?.nome_arquivo)),
  };
}

export function formatarEnvioBrasilia(iso: string | null | undefined): string {
  const t = Date.parse(iso ?? "");
  if (!Number.isFinite(t)) return "horário desconhecido";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(t);
}
