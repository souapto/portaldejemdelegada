# Corrigir a assinatura do encarregado substituto na folha de escala

## Objetivo
Garantir que nenhuma assinatura seja colocada no campo pertencente a outro policial quando o comandante original estiver ausente ou quando outro integrante for escolhido manualmente como encarregado/mais antigo.

## Solução proposta
- Identificar no PDF da escala quem é o comandante original, usando principalmente o RE para evitar confusão entre nomes semelhantes.
- Comparar esse policial com o integrante marcado no formulário como **Encarregado / Chefe de Escala**.
- Aplicar uma regra única:
  - se for a mesma pessoa, manter a assinatura no campo original da escala;
  - se for outra pessoa, preservar integralmente a folha de escala e deixar o campo original de assinatura em branco;
  - a assinatura do encarregado selecionado continuará somente na folha de relatório, onde os dados já correspondem ao signatário correto.
- Usar a mesma regra tanto na pré-visualização quanto no PDF final enviado.
- Não alterar as assinaturas da folha de relatório, que permanecem como estão.

## Validações
- Reproduzir o cenário da escala Delegada `8761099`: Adrielly ausente e Marcos como encarregado; a assinatura de Marcos não poderá aparecer no espaço de Adrielly.
- Testar comandante original presente e selecionado: comportamento atual preservado.
- Testar troca manual do encarregado/mais antigo, mesmo sem ausência: campo da folha de escala permanece em branco e assinatura aparece somente na folha de relatório.
- Testar falha na identificação do comandante original: nunca arriscar assinar no campo existente; deixá-lo em branco.
- Conferir pré-visualização e PDF final, incluindo marcação de ausentes, legibilidade e ordem das páginas.

## Detalhes técnicos
- Enviar ao mesclador da escala a identidade completa do encarregado selecionado, não apenas a imagem da assinatura.
- Reaproveitar a extração já existente de policiais e comandante do PDF para comparar REs normalizados.
- Centralizar a decisão de aplicar ou omitir a assinatura no gerador da folha de escala para que prévia e envio não tenham regras divergentes.
