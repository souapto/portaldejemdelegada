# Exclusão automática após 90 dias (relatórios e escalas)

## O que muda para o usuário
- Relatórios enviados há mais de **90 dias** são apagados automaticamente, junto com todos os PDFs ligados a eles (relatório final, escala assinada e composição interna).
- Escalas enviadas ao sistema há mais de **90 dias** também são apagadas, com o PDF.
- A rotina continua rodando uma vez por dia, à meia-noite de Brasília.
- O tutorial do painel passa a dizer "90 dias" no lugar de "1 ano".

Atenção: na primeira execução, tudo que tiver mais de 90 dias (enviados antes de ~28/07/2026) será apagado de vez, sem possibilidade de recuperar. Recomenda-se baixar antes o que precisar guardar.

## Detalhes técnicos
- `src/routes/api/public/hooks/purge-relatorios.ts`: corte passa de 1 ano para 90 dias; remover também os arquivos de `pdf_atual_path`, `escala_assinada` e `relatorio-composicao` (hoje só remove `codigo.pdf`); mesmo lote de 500.
- Nova etapa no mesmo handler para escalas: selecionar registros com `criado_em` < corte (limite 500), remover arquivos do bucket de escalas e excluir os registros. Relatórios dentro do prazo que apontam para uma escala antiga não perdem o PDF final, pois ele já está montado e salvo.
- Constante única `RETENCAO_DIAS = 90` em módulo compartilhado, com teste (`node:test`) do cálculo da data de corte.
- Atualizar texto em `src/lib/admin-tutorial-content.ts` (item "expurgo") e salvar a regra de 90 dias na memória do projeto.
- Agendamento diário existente é mantido (sem nova tarefa).
