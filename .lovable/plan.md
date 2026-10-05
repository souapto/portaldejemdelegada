# Corrigir a assinatura do encarregado substituto na folha de escala

## Objetivo
Garantir que nenhuma assinatura seja colocada no campo pertencente a outro policial quando o comandante original estiver ausente ou quando outro integrante for escolhido manualmente como encarregado/mais antigo.

## Solução proposta
- Identificar no PDF da escala quem é o comandante original, usando principalmente o RE para evitar confusão entre nomes semelhantes.
- Comparar esse policial com o integrante marcado no formulário como **Encarregado / Chefe de Escala**.
- Aplicar uma regra única:
  - se for a mesma pessoa, manter a assinatura no campo original da escala;
  - se for outra pessoa, deixar o campo original sem assinatura e, quando o comandante original estiver ausente, indicar **AUSENTE**;
  - criar um bloco próprio de **Encarregado substituto / mais antigo**, com posto, nome, RE e assinatura da pessoa realmente selecionada.
- Posicionar esse bloco imediatamente após as páginas da escala e antes da folha do relatório, evitando sobrepor campos existentes e mantendo a identificação inequívoca do signatário.
- Usar a mesma regra tanto na pré-visualização quanto no PDF final enviado.
- Não alterar as assinaturas da folha de relatório, que permanecem como estão.

## Validações
- Reproduzir o cenário da escala Delegada `8761099`: Adrielly ausente e Marcos como encarregado; a assinatura de Marcos não poderá aparecer no espaço de Adrielly.
- Testar comandante original presente e selecionado: comportamento atual preservado.
- Testar troca manual do encarregado/mais antigo, mesmo sem ausência: assinatura exibida apenas no bloco próprio do selecionado.
- Testar falha na identificação do comandante original: nunca arriscar assinar no campo existente; usar o bloco separado.
- Conferir pré-visualização e PDF final, incluindo marcação de ausentes, legibilidade e ordem das páginas.

## Detalhes técnicos
- Enviar ao mesclador da escala a identidade completa do encarregado selecionado, não apenas a imagem da assinatura.
- Reaproveitar a extração já existente de policiais e comandante do PDF para comparar REs normalizados.
- Centralizar a decisão de posicionamento no gerador da folha de escala para que prévia e envio não tenham regras divergentes.
