## Problema

No PDF do relatório, as assinaturas da equipe estão sendo desenhadas maiores que a célula (fator `SIG_SCALE = 1.25` em `drawSignatureInCell`). Com isso, o traço "escapa" da linha do policial correspondente e invade a linha de cima/baixo, dando a impressão de que a assinatura está no lugar errado — o efeito muda conforme a quantidade de linhas/altura da escala.

O mesmo helper também é usado na célula ASSINATURA do "Chefe de Escala", então a correção precisa funcionar nos dois casos.

## Plano

1. **`src/lib/pdf/relatorio-template.ts` → `drawSignatureInCell`**
   - Remover o `SIG_SCALE = 1.25` (a imagem passa a caber inteiramente dentro da célula da assinatura, sem transbordar para linhas vizinhas).
   - Ancorar a base da assinatura na linha inferior da célula (a "linha" logo abaixo do rótulo ASSINATURA), com um pequeno padding. Manter o parâmetro `valign` só por compatibilidade.
   - Centralizar horizontalmente dentro da coluna.

2. **`drawEquipeTable`**
   - Nenhuma mudança estrutural: cada assinatura continua sendo desenhada na célula da linha correspondente ao policial. Com o `SIG_SCALE` corrigido, ela deixa de invadir a linha seguinte.

3. **`drawResponsavel` (Chefe de Escala)**
   - Sem mudanças de layout: a célula ASSINATURA continua ao lado do nome/função, e a assinatura passa a ficar dentro dela.

4. **QA**
   - Regenerar um PDF de teste (mentalmente) e revisar as regiões da tabela EQUIPE e do bloco CHEFE DE ESCALA para confirmar que a assinatura fica contida na linha correta.

## Nada muda

- Estrutura das seções, cabeçalho, rodapé, QR code, campos MAPA FORÇA / PROTOCOLO DE RESULTADO.
- Nenhum campo do formulário, schema ou banco.
