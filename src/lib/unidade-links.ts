export const PORTAL_PUBLICADO = "https://portaldejemdelegada.lovable.app";
const RESERVADOS = new Set(["admin", "api", "app", "auth", "bootstrap", "consulta", "novo-relatorio", "u", "downloads", "index"]);
export function slugUnidadeValido(slug: string) {
  return /^[a-z0-9-]{2,40}$/.test(slug) && !RESERVADOS.has(slug);
}
export function linkUnidade(slug: string | null | undefined) {
  return slug && slugUnidadeValido(slug) ? `${PORTAL_PUBLICADO}/${slug}` : null;
}