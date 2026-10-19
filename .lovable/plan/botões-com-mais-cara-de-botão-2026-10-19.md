# Botões com mais cara de botão

## Objetivo
Deixar claro o que é clicável e evitar cliques por engano, principalmente no botão "SICOORDOP indisponível? Clique aqui" (etapa Mapa Força).

## 1. Botão "SICOORDOP indisponível"
- Hoje ele parece uma faixa de texto dentro de uma caixa tracejada, ocupando a largura toda.
- Passa a ser um botão de verdade: contorno firme, sombra leve, ícone de alerta, texto "Marcar SICOORDOP como indisponível", largura ajustada ao texto (não mais a linha inteira), separado dos campos.
- Antes de marcar, pede confirmação curta ("Os campos MAPA FORÇA e PROTOCOLO serão bloqueados. Confirmar?") com "Cancelar" e "Marcar como indisponível".
- Quando marcado: aviso vermelho fixo com o estado, e um botão separado "Reativar campos" (sem confirmação, pois não apaga nada).

## 2. Botões em todo o site
- Contorno mais visível no estilo "contorno" (borda mais forte) e sombra um pouco maior, para não se confundir com caixas de texto.
- Efeito ao passar o mouse e ao pressionar mais perceptível (leve elevação / afundar).
- Botões desabilitados continuam claramente apagados.
- Altura mínima confortável para toque no celular.

## Detalhes técnicos
- `src/components/ui/button.tsx`: reforçar variantes `outline`, `secondary`, `soft` (borda `border-border-strong`, `shadow-elevated` no hover, `active:translate-y-px`); só tokens semânticos.
- `src/routes/novo-relatorio/index.tsx` (~2114): trocar o `<button>` cru por `Button variant="outline"` + `AlertDialog` de confirmação; mesma função `toggleIndisponivel`, sem mudar regras de dados.
- Atualizar a tela de exemplo do tutorial (`mock-screens.tsx`) para o novo texto.
- Conferir no celular e no computador com captura de tela.
