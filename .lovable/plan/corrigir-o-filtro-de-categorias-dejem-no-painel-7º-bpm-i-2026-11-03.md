# Corrigir o filtro de categorias DEJEM no painel (7º BPM/I)

## Causa encontrada
O filtro procura o nome exato da categoria, mas 55 relatórios antigos foram gravados com nomes que não existem mais na lista de categorias. Por isso eles somem quando você filtra:

| Nome gravado nos relatórios | Qtde | Passa a ser |
|---|---|---|
| ESCOLAR 2ª CIA | 33 | ESCOLAR 2ºCIA |
| RPM | 13 | DEJEM RPM |
| SEDE 3ª CIA PM | 4 | 3°CIA |
| SALA DE OPERAÇÕES | 3 | OPERAÇÕES |
| OPERAÇÕES / RPM | 2 | OPERAÇÕES |

## O que muda
1. Os relatórios antigos recebem o nome atual da categoria, conforme a tabela acima. Os PDFs não mudam.
2. Se ainda sobrar algum relatório com nome fora da lista, o filtro mostra esse nome em "Categorias antigas", e ele também pode ser selecionado. Assim nenhum relatório fica de fora.
3. O resumo do painel e a exportação passam a contar pelos mesmos nomes.

## Detalhes técnicos
- Migração com `UPDATE relatorios SET dejem_subtipo = ...` para unidade_id = 1, cobrindo os 5 nomes antigos.
- Em `relatorios.index.tsx`, acrescentar ao menu do filtro os valores distintos de `dejem_subtipo` da unidade que não estão em `dejem_subtipos`. Esses valores vêm de uma consulta leve em `admin.functions.ts`.
- Teste de unidade para a junção das opções do filtro: categorias cadastradas mais as antigas, sem duplicar.
