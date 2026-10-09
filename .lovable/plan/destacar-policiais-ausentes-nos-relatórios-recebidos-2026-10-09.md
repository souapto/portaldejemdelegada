# Destacar policiais ausentes nos Relatórios Recebidos

## Resultado esperado
Mostrar se houve policial ausente diretamente na lista, antes de abrir o relatório, substituindo o destaque atual de número e protocolo.

## Alterações
- Exibir um aviso destacado com ícone e texto **“1 policial ausente”** ou **“2 policiais ausentes”**, conforme a quantidade registrada.
- Quando não houver ausências, mostrar **“Sem policiais ausentes”** de forma discreta.
- No computador, substituir a coluna principal “Protocolo” por **“Ausências”**. No celular, colocar essa informação em destaque no resumo do relatório.
- Retirar o código do relatório e o protocolo do resumo principal, mantendo ambos nos detalhes e na busca existente. Preservar o número da escala como referência secundária.
- Manter as informações de serviço, data, unidade, responsável e estado de download, sem alterar os botões ou os PDFs.

## Detalhes técnicos
- A lista atual destaca protocolo e código nas duas apresentações; sua consulta ainda não retorna ausências.
- Usar os registros de `equipe.ausente` vinculados a cada relatório como fonte da contagem, sem deduzir ausência pelo total de efetivo ou por falta de distribuição.
- Acrescentar a contagem à consulta existente, respeitando a unidade, os filtros e a paginação, sem fazer uma consulta por relatório nem criar novas tabelas.
- Reutilizar os estilos e cores de alerta do painel; apresentar falhas de consulta como erro, nunca como “Sem policiais ausentes”.

## Validação
- Conferir relatórios com zero, um e vários ausentes.
- Verificar que o aviso aparece sem abrir o relatório e permanece legível nas duas apresentações.
- Confirmar que busca por protocolo, filtros, seleção, downloads e abertura dos detalhes continuam funcionando.