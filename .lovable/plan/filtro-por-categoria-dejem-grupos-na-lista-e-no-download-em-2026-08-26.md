# Filtro por categoria DEJEM (grupos) na lista e no download em lote

Hoje o painel filtra só por tipo (DEJEM / Delegada). Passa a filtrar também pela categoria DEJEM cadastrada em "Subtipos DEJEM" (ex.: DEJEM comum, Fórum, Mercadão), e o ZIP em lote respeita esse filtro e organiza os PDFs por categoria.

## O que muda na tela

- Novo seletor "Categoria DEJEM" na barra de filtros, ao lado do filtro de tipo, com as categorias ativas cadastradas no menu Subtipos DEJEM.
  - Permite marcar várias categorias ao mesmo tempo (multi-seleção) e "Todas".
  - Fica desabilitado quando o tipo selecionado é "Delegada" (categorias só existem em DEJEM).
- O filtro entra nos chips de filtros ativos e na URL, então dá para compartilhar/voltar mantendo a seleção.
- "Baixar ZIP (filtro atual)" passa a baixar exatamente os relatórios das categorias escolhidas.
- Dentro do ZIP, os PDFs ficam em pastas por categoria (ex.: `FORUM/…pdf`, `MERCADAO/…pdf`, `SEM_CATEGORIA/…pdf`), para baixar tudo já agrupado.
- Exportações CSV/PDF da lista seguem o mesmo filtro.

## Detalhes técnicos

- `src/lib/admin.functions.ts`
  - `filtrosSchema`: novo campo `subtipos: string[]` (vazio = todas). Aplicar na query com `q.in("dejem_subtipo", data.subtipos)` quando houver seleção; incluir no metadata do log.
  - Mesmo filtro em `exportRelatoriosAdmin` (usa o mesmo schema de filtros).
  - `zipSchema`: aceitar `agruparPorSubtipo?: boolean` (padrão true). No loop de montagem, prefixar o nome do arquivo com a pasta derivada de `dejem_subtipo` sanitizado (fallback `SEM_CATEGORIA`); usar `tipo_servico` como pasta quando não for DEJEM (`DELEGADA/`). Dedup de nomes passa a considerar o caminho completo. Selecionar `dejem_subtipo` na query de relatórios.
- `src/routes/_authenticated/admin/relatorios.index.tsx`
  - Ler as categorias com a função de listagem existente em `src/lib/dejem-subtipos.functions.ts` via `useQuery`.
  - Novo estado de busca na URL (`sub`, lista separada por vírgula), incluído em `filtros`, nos chips e no "Limpar filtros".
  - Popover com checkboxes para multi-seleção; desabilitado quando `tipo === "DELEGADA"`.
- Sem migração de banco — `relatorios.dejem_subtipo` já guarda a categoria.
