export type EscalaVersao = { nome_arquivo?: string | null; enviado_em?: string | null };

export function versaoDoNomeArquivo(nome: string | null | undefined): number {
  const m = nome?.replace(/\.pdf$/i, "").match(/[\s_\-](\d+)\s*$/);
  return m ? Number(m[1]) : 0;
}

export function pickEscalaMaisRecente<T extends EscalaVersao>(rows: T[] | null | undefined): T | null {
  return [...(rows ?? [])].sort((a, b) =>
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