/** Nomes gravados em relatórios que não estão entre as categorias cadastradas. */
export function categoriasAntigas(cadastradas: string[], gravadas: (string | null)[]): string[] {
  const set = new Set(cadastradas);
  return [...new Set(gravadas.filter((g): g is string => !!g && !set.has(g)))].sort();
}
