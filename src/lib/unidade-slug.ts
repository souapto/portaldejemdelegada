const KEY = "unidade_slug";

/**
 * Slug da unidade escolhida. Ordem: parâmetro `?u=` na URL (que fica salvo),
 * depois o valor guardado no navegador (via /u/:slug).
 */
export function getUnidadeSlug(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const naUrl = new URLSearchParams(window.location.search).get("u");
    if (naUrl) {
      const limpo = naUrl.trim().toLowerCase();
      if (/^[a-z0-9-]{2,40}$/.test(limpo)) {
        window.localStorage.setItem(KEY, limpo);
        return limpo;
      }
    }
    // Link padrão (sem ?u=) sempre abre a unidade padrão; não reaproveita
    // um batalhão lembrado de um acesso anterior.
    window.localStorage.removeItem(KEY);
    return undefined;
  } catch {
    return undefined;
  }
}


export function setUnidadeSlug(slug: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, slug);
  } catch {
    /* ignora */
  }
}

export function clearUnidadeSlug() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignora */
  }
}
