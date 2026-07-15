## Problema

Duas coisas quebraram na última alteração da mesclagem escala+relatório:

1. A escala está sendo forçada para **retrato** (`page.setRotation(90°)`), o que fica errado — a escala oficial da PMESP é impressa em **paisagem** e deve continuar assim.
2. A assinatura do Chefe de Escala está sendo estampada em coordenadas de retrato (A4 595×842), mas o PDF real é paisagem (862×616pt), então cai numa posição totalmente errada.

## Objetivo

- Escala continua em **paisagem**, exatamente como o PDF original.
- Relatório continua em **retrato**, como já é hoje.
- Assinatura fica **na linha logo abaixo do texto "Assinatura"** da linha *Comandante da Escala* (última página da escala).

## Alterações

Arquivo único: `src/lib/pdf/merge-with-escala.server.ts`

1. **Remover** o bloco que faz `page.setRotation(degrees(90))` em toda página que tem `width > height` — deixar cada página da escala na orientação nativa.
2. **Recalibrar** `CHEFE_SIG_BOX` com base em medições reais do PDF de referência (página paisagem 862.45 × 616.45pt). A partir do bbox extraído (`Assinatura` em xMin≈625, xMax≈672, yMin=288 top-down; linha de dados do Comandante em yMin≈301 top-down), o retângulo abaixo do rótulo "Assinatura" fica em pdf-lib (origem inferior-esquerda) aproximadamente:

    ```text
    x: 620pt   → 850pt      (largura ~230pt)
    y: 280pt   → 320pt      (altura  ~40pt, logo abaixo do rótulo)
    ```

3. **Trocar a referência** de escala proporcional de retrato (595×842) para **paisagem** (`REF_W=842`, `REF_H=595`). Assim páginas em paisagem de tamanhos ligeiramente diferentes (Carta paisagem, A4 paisagem etc.) continuam recebendo a assinatura no lugar correto.
4. **Fallback**: se a página não for paisagem (algum caso raro em que a escala vier em retrato), pular a estampa em vez de estampar em posição errada.
5. Manter o `scaleToFit` centralizando horizontalmente a imagem PNG da assinatura dentro do retângulo, com pequena margem inferior para "encostar" na linha.

## Fora do escopo

- Nenhuma mudança no formulário, no parser da escala, nem no PDF do relatório em si.
- Nenhuma migração de banco.

## Observação de calibração

Os valores acima foram tirados do PDF `15JUL26_8649043_...pdf` (única página, formato paisagem 862×616). Se depois de aplicar você notar que a assinatura ficou 1–2 mm fora do lugar em algum outro modelo de escala, é só ajustar os 4 números do `CHEFE_SIG_BOX` — a lógica proporcional (`REF_W`/`REF_H`) cuida de escalar para qualquer tamanho de página paisagem.
