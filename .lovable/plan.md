# Indicador de "baixado" x "novo" no painel do administrador

Na lista de relatórios do painel administrativo, cada relatório passa a mostrar de forma clara se o PDF já foi baixado por algum administrador ou se ainda é novo (nunca baixado).

## O que muda na tela

- Badge em cada relatório da lista:
  - "NOVO" (destaque, cor de alerta) quando nenhum download do PDF foi registrado.
  - "Baixado" (discreto, cinza) quando já houve download, com a data do último download no tooltip.
- Barra lateral/esquerda colorida no card do relatório novo, para bater o olho na lista.
- Filtro rápido no topo: Todos / Somente novos / Somente baixados.
- Contador no cabeçalho: "X relatórios novos".
- Ao baixar (individual ou via ZIP), o badge atualiza sozinho após a ação.

## Como funciona por trás

A tabela `admin_auditoria` já registra as ações `baixar_relatorio_pdf` e `baixar_zip_relatorios` com o `relatorio_id`, então o estado "baixado" é derivado desses registros — nenhuma coluna nova é necessária e o histórico já existente é aproveitado.

### Detalhes técnicos

- `src/lib/admin.functions.ts`:
  - Em `listRelatoriosAdmin`, após buscar a página de relatórios, consultar `admin_auditoria` filtrando `acao in ('baixar_relatorio_pdf','baixar_zip_relatorios')` e `relatorio_id in (ids da página)`, agregando o `max(criado_em)` por relatório; devolver `baixado: boolean` e `baixado_em: string | null` em cada item.
  - Suportar um parâmetro opcional `statusDownload: 'todos' | 'novos' | 'baixados'`; como o filtro depende da auditoria, aplicar filtrando os ids via subconsulta na query principal (`id in (...)` / `id not in (...)`) para manter a paginação correta.
  - Em `zipRelatoriosAdmin`, gravar uma linha de auditoria por `relatorio_id` incluído (hoje grava só um registro agregado), para que o ZIP também marque os itens como baixados.
- `src/routes/_authenticated/admin/relatorios.index.tsx`:
  - Renderizar os badges/borda nos cards e na tabela, adicionar o `Select`/toggle de filtro ligado ao novo parâmetro, e invalidar a query da lista no `onSuccess` dos downloads individual e em lote.
- Sem migração de banco e sem alteração no fluxo do usuário comum.
