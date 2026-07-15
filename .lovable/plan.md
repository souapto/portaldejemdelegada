## Problema

A assinatura capturada gera um PNG com **fundo branco opaco**. Quando ela é desenhada no PDF (agora 3× maior), esse retângulo branco cobre a linha de assinatura e o texto embaixo.

Causa: em `src/components/relatorio/signature-pad.tsx` o canvas é preenchido com `#ffffff` antes do traço (linhas 119‑120 e 175‑176 do `clear`), então `toDataURL("image/png")` exporta com fundo branco em vez de transparente.

## Correção

Editar `src/components/relatorio/signature-pad.tsx`:

1. Remover os dois `ctx.fillStyle = "#ffffff"; ctx.fillRect(...)` (na inicialização do canvas e no `clear`). O canvas já começa transparente; o fundo branco visual continua vindo do wrapper `bg-white` do container.
2. Manter tudo o mais igual — traço preto sobre transparente exporta PNG com alpha, então no PDF só aparece o traço da assinatura, sem quadrado branco tampando a linha.

Nenhuma mudança necessária em `relatorio-template.ts` nem em `merge-with-escala.server.ts` — o escalonamento 3× continua igual, mas sem fundo opaco não haverá mais o "quadrado" cobrindo a linha.

## Verificação

Após aplicar: assinar novamente (assinaturas antigas salvas em rascunho ainda terão fundo branco — refazer), gerar um relatório e conferir que a linha de assinatura aparece atrás do traço em ambos os PDFs (relatório e escala mesclada).