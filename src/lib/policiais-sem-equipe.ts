type Policial = {
  nome?: string;
  re?: string;
  posto_graduacao?: string;
  qra?: string;
  ausente?: boolean;
};

const normalizar = (valor: string) => valor.trim().replace(/\s+/g, " ").toUpperCase();

// Consume each saved label once: officers sharing rank and QRA must not
// both count as assigned when only one label exists in the distribution.
export function policiaisSemEquipe<T extends Policial>(
  policiais: T[],
  distribuicao: { equipe?: string }[],
): T[] {
  const atribuicoes = new Map<string, number>();
  for (const linha of distribuicao) {
    for (const label of (linha.equipe ?? "").split(";")) {
      const chave = normalizar(label);
      if (chave) atribuicoes.set(chave, (atribuicoes.get(chave) ?? 0) + 1);
    }
  }
  return policiais.filter((policial) => {
    if (policial.ausente) return false;
    if (!policial.nome?.trim() && !policial.posto_graduacao?.trim() && !policial.re?.trim()) return false;
    const label = normalizar([policial.posto_graduacao?.trim(), policial.qra?.trim()].filter(Boolean).join(" "));
    const quantidade = atribuicoes.get(label) ?? 0;
    if (!policial.qra?.trim() || quantidade === 0) return true;
    atribuicoes.set(label, quantidade - 1);
    return false;
  });
}