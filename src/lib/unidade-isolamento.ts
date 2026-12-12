export function caminhoUploadDaUnidade(path: string, unidadeId: number, codigo?: string) {
  const partes = path.split("/");
  return partes.length === 4 && partes[0] === "uploads-usuario" && partes[1] === String(unidadeId)
    && !!partes[2] && !!partes[3] && !partes.some((p) => p === "." || p === "..")
    && (codigo === undefined || partes[2] === codigo);
}

export function resumoPosse(deviceAtual: string | null, deviceSolicitante: string, re: string | null, em: string | null) {
  return {
    enviado: false as const,
    posse_perdida: !!deviceAtual && deviceAtual !== deviceSolicitante,
    re_responsavel: re,
    ultima_troca: em ? { em } : null,
  };
}
/** RE sem pontuação e sem o dígito/letra verificador final. */
export function normalizarRe(re: string | null | undefined): string {
  const limpo = String(re ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  return limpo.length > 6 ? limpo.slice(0, 6) : limpo;
}

/** Mesmo responsável: troca de aparelho não apaga assinaturas. */
export function mesmoResponsavel(a: string | null | undefined, b: string | null | undefined): boolean {
  const na = normalizarRe(a);
  return na.length > 0 && na === normalizarRe(b);
}
