/** Empty team embed keeps matching reports unique and leaves absence counts untouched. */
export function filtrosBuscaRelatorios(search: string) {
  const termo = search.replace(/[%,()."\\]/g, " ").trim();
  if (!termo) return null;
  const contem = (campo: string) => `${campo}.ilike.%${termo}%`;
  return {
    integrantes: ["nome", "re", "posto_graduacao", "telefone"].map(contem).join(","),
    relatorios: [
      ...["codigo_relatorio", "protocolo", "numero_escala", "opm", "livro_id",
        "chefe_escala_nome", "coordenador_nome", "nome_responsavel", "re_responsavel",
        "historico", "observacoes"].map(contem),
      "busca_equipe.not.is.null",
    ].join(","),
  };
}