## Objetivo
Permitir listar mais policiais no campo "Equipe" da Etapa 6 (Distribuição), sem estourar o layout do PDF.

## Mudanças

### 1. Formulário (Etapa 6)
- `src/lib/relatorio-schema.ts`: aumentar `max` do campo `equipe` da distribuição de **120 → 240** caracteres.
- `src/components/relatorio/dynamic-tables.tsx`: atualizar `maxLength` do input/textarea de equipe e o contador exibido para 240.

### 2. PDF — Tabela "Distribuição do Efetivo" (`src/lib/pdf/relatorio-template.ts`)
Hoje `drawDistribuicao` usa `rowH = 16` fixo e reduz a fonte com `minSize` até caber em uma linha só. Vou trocar por altura dinâmica com **quebra em até 2 linhas** dentro da mesma célula:

- Calcular as linhas com `wrap(font, item.equipe, widths[1] - padding, FONT_SIZE_BODY)` (limite 2 linhas; se ainda estourar, aplica shrink de fonte como fallback).
- `rowH` da linha = `max(16, linhas * lineH + padding)` — mesma altura aplicada às 3 colunas (viatura, equipe, local) para manter o alinhamento dos retângulos.
- Renderizar equipe com múltiplas linhas (top-align); viatura e local permanecem centralizados verticalmente na nova altura.
- Manter `ensureSpace`/quebra de página para linhas mais altas.
- Colunas mantêm a proporção atual (viatura 14% / equipe 62% / local 24%).

Resultado: com 2 linhas de ~62% da largura útil (~325 pt), cabem confortavelmente ~14–16 nomes curtos separados por "/". Se a equipe for pequena, a linha continua com altura padrão.

## Fora de escopo
- Não altero as demais tabelas (Equipe, Alterações).
- Não mudo cores nem tipografia.
