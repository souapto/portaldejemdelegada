# Corrigir ampliação do PDF

## Objetivo
Ao clicar em **Tela cheia**, abrir apenas o PDF ampliado sobre a página, sem acionar o modo de tela cheia do navegador e sem esticar o canvas.

## Alterações
1. Remover do visualizador o uso de `requestFullscreen()` e `document.exitFullscreen()`.
2. Abrir uma sobreposição escura sobre a página, com o PDF centralizado e ampliado até o maior tamanho disponível, mantendo sua proporção original.
3. Renderizar novamente as páginas na resolução do espaço ampliado para preservar a nitidez.
4. Fechar a ampliação ao clicar na área escura, no botão de fechar ou pressionar `Esc`.
5. Manter os botões **Tela cheia** e **Abrir em nova aba** no local atual da pré-visualização.
6. Validar o fluxo real após clicar em **Ver** no painel administrativo, em desktop e celular.

## Detalhes técnicos
A ampliação será um modal visual controlado pelo React, separado do contêiner de 500 px da prévia. Assim, o PDF ganha espaço real para renderização, sem depender da API nativa do navegador ou de zoom por CSS.
