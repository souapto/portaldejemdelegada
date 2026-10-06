const PREFIXO = /^gradua[çc][ãa]o\s+/i;

export function removerCabecalhoGraduacao(valor: string): string {
  return valor.trim().replace(PREFIXO, "");
}

export function canonicalizarPosto(valor: string): string {
  const limpo = removerCabecalhoGraduacao(valor).replace(/\s+/g, " ");
  const chave = limpo.toUpperCase().replace(/[°.]/g, "º")
    .replace(/^0\d{2,}\s+(?=[A-Z])/, "").trim();
  const postos: Record<string, string> = {
    "SD PM": "Sd PM", "SOLDADO PM": "Soldado PM", "CB PM": "Cb PM", "CABO PM": "Cabo PM",
    "3º SGT PM": "3º Sgt PM", "2º SGT PM": "2º Sgt PM", "1º SGT PM": "1º Sgt PM",
    "SUB TEN PM": "Sub Ten PM", "ASP OF PM": "Asp Of PM", "2º TEN PM": "2º Ten PM",
    "1º TEN PM": "1º Ten PM", "CAP PM": "Cap PM", "MAJ PM": "Maj PM",
    "TEN CEL PM": "Ten Cel PM", "CEL PM": "Cel PM",
  };
  return postos[chave] ?? limpo.replace(/^0\d{2,}\s+(?=[A-Z])/i, "");
}

// Clean only contaminated fields. Keep labels in sync with their officer's
// rank so restoring a draft never loses an existing assignment.
export function limparGraduacaoRelatorio<T extends {
  equipe?: { posto_graduacao: string; qra?: string }[];
  distribuicao?: { equipe?: string }[];
  chefe_escala_posto?: string;
  coordenador_posto?: string;
}>(valor: T): T {
  const trocas = new Map<string, string>();
  const equipe = valor.equipe?.map((m) => {
    if (!PREFIXO.test(m.posto_graduacao.trim())) return m;
    const posto = canonicalizarPosto(m.posto_graduacao);
    if (m.qra?.trim()) {
      trocas.set(`${m.posto_graduacao.trim()} ${m.qra.trim()}`.toUpperCase(), `${posto} ${m.qra.trim()}`);
    }
    return { ...m, posto_graduacao: posto };
  });
  const limparPosto = (posto: string | undefined) =>
    posto && PREFIXO.test(posto.trim()) ? canonicalizarPosto(posto) : posto;
  return {
    ...valor,
    ...(equipe ? { equipe } : {}),
    ...(valor.distribuicao ? { distribuicao: valor.distribuicao.map((linha) => ({
      ...linha,
      equipe: linha.equipe?.split(";").map((label) => trocas.get(label.trim().toUpperCase()) ?? label.trim()).join("; "),
    })) } : {}),
    ...(valor.chefe_escala_posto !== undefined ? { chefe_escala_posto: limparPosto(valor.chefe_escala_posto) } : {}),
    ...(valor.coordenador_posto !== undefined ? { coordenador_posto: limparPosto(valor.coordenador_posto) } : {}),
  };
}