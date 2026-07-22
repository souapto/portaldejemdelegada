## Melhor solução

Para navegadores antigos, a melhor solução é parar de depender exclusivamente do `pdfjs` para desenhar o PDF em canvas. Em iPhones antigos ele falha com frequência. Também não podemos usar apenas `iframe` com o PDF inteiro, porque o iOS costuma mostrar só a primeira página.

A solução mais segura é uma pré-visualização híbrida, sempre na mesma tela:

1. **Tentar renderização moderna primeiro**
   - Manter o modo atual com `pdfjs` para navegadores que suportam bem canvas/PDF.
   - Se funcionar, mostra todas as páginas como hoje deveria mostrar.

2. **Fallback principal para iPhone/navegadores antigos**
   - Baixar o PDF final uma única vez.
   - Dividir o PDF final em vários PDFs de uma página usando `pdf-lib` no próprio navegador.
   - Exibir cada página separadamente na mesma tela, uma abaixo da outra.
   - Isso contorna o bug do iPhone: se ele só mostra a primeira página de um PDF embutido, cada iframe terá apenas uma página, então ele conseguirá mostrar escala, relatório e demais páginas.

3. **Remover a tela de erro seca**
   - Em vez de mostrar apenas “Não foi possível renderizar o PDF”, o sistema deve automaticamente cair para o modo compatível.
   - O usuário não precisa entender o problema técnico nem abrir nova aba.

4. **Fallback final textual, se o navegador for muito limitado**
   - Se até PDFs de uma página falharem, mostrar uma conferência textual dos dados principais antes do envio.
   - Isso evita bloquear completamente o envio em aparelhos muito antigos, mas mantém a conferência dentro da mesma tela.

## O que será alterado

- Atualizar `PdfInlineViewer` para ter três modos:
  - `canvas`: renderização por `pdfjs`.
  - `split-native`: PDFs individuais de uma página embutidos na mesma tela.
  - `summary`: conferência textual de emergência.
- Fazer o fallback acontecer automaticamente, sem botão “abrir nova aba”.
- Garantir limpeza dos `Blob URLs` para não travar iPhones com pouca memória.
- Ajustar mensagens em português para explicar apenas o necessário ao usuário.

## Resultado esperado

No iPhone antigo, o usuário continuará na mesma tela e verá todas as páginas do documento final: primeiro a escala, depois o relatório, sem precisar abrir nova aba e sem risco de perder o preenchimento.