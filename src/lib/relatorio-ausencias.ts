/** Count only explicit absence flags, never team size or truthy strings. */
export function contarPoliciaisAusentes(
  equipe: ReadonlyArray<{ ausente?: unknown }> | null | undefined,
): number {
  return (equipe ?? []).filter((integrante) => integrante.ausente === true).length;
}