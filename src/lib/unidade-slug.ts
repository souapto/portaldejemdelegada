const KEY = "unidade_slug";

/** Slug da unidade escolhida (via /u/:slug) guardado no navegador. */
export function getUnidadeSlug(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return window.localStorage.getItem(KEY) || undefined;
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
