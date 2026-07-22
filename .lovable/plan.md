## Objetivo

No PDF final da escala mesclada, quando um integrante estiver marcado como **AUSENTE**, sobrepor na linha desse policial:

1. A palavra **AUSENTE** em **vermelho**, entre a coluna **OPM** e a coluna de **horário**.
2. Após o horário original (ex.: `10H00 ÀS 18H00`), acrescentar a **quantidade de horas em negativo em vermelho** (ex.: `-08:00`).

O texto do PDF original **não é alterado** — as marcações são estampadas por cima usando `pdf-lib` (mesma técnica já usada para a assinatura do Chefe).

## Como funciona

### 1. Passar a lista de ausentes para o merger
Em `src/lib/relatorio.functions.ts`, os dois pontos que chamam `mergeEscalaWithRelatorio` (preview e envio final) já têm `equipe` com `re`, `nome` e `ausente`. Passar um novo campo:

```ts
ausentes: equipe
  .filter((m) => m.ausente)
  .map((m) => ({ re: m.re, nome: m.nome }))
```

### 2. Estender `mergeEscalaWithRelatorio`
Em `src/lib/pdf/merge-with-escala.server.ts`:

- Adicionar `ausentes?: { re: string; nome: string }[]` em `opts`.
- Após carregar `escalaPdf`, para cada página varrer os `textContent` com `unpdf` (padrão já utilizado por `detectChefeSigBox`) e montar uma lista `{ str, x, y, w, h }`.
- Para cada ausente:
  - Localizar o item cujo `str` bate com o RE do policial (regex `\d{6}-?\d` normalizando o RE).
  - Definir `rowY = re.y` e agrupar itens da mesma linha (`|it.y − rowY| < 3`).
  - Encontrar o item de **horário** na linha: primeiro item cujo `str` bate `\d{1,2}\s*[:hH]\s*\d{2}`. Se houver dois horários (formato `HHhMM ÀS HHhMM`), calcular a duração; caso o cell contenha um único valor (ex.: `08:00`), usar esse valor.
  - Encontrar o item de **OPM** na linha (último item textual imediatamente à esquerda do horário).
- Estampar com `page.drawText` (StandardFonts.HelveticaBold, size ~8, color `rgb(0.85, 0, 0)`):
  - **AUSENTE** posicionado entre `opm.x + opm.w + 4` e `hora.x − 4`. Se não couber, reduzir o size até 6.
  - **`-HH:MM`** posicionado em `hora.x + hora.w + 4`, mesmo `y` da linha.
- Fallback: se o RE não for encontrado (escala em formato atípico), tentar por nome (comparação case-insensitive de sobrenome). Se ainda falhar, logar em `console.warn` e seguir sem estampar aquele ausente (nunca quebrar o envio).

### 3. Cálculo da duração
Utilitário local `calcHoras(cellText)`:
- Normaliza `H`/`h` → `:`, remove espaços.
- Se casar `(\d{1,2}):(\d{2}).*(\d{1,2}):(\d{2})` → diff em minutos (com wrap de meia-noite).
- Se casar só `(\d{1,2}):(\d{2})` → usa direto.
- Retorna string `-HH:MM`.

### 4. Sem impacto no relatório
O relatório interno (`relatorio-template.ts`) já mostra "AUSENTE" na tabela de equipe — nada muda ali.

## Escopo dos arquivos

- `src/lib/pdf/merge-with-escala.server.ts` — nova assinatura + estampagem.
- `src/lib/relatorio.functions.ts` — dois call-sites passam `ausentes`.

## Riscos e mitigação

- **Formato variável da escala**: usa o RE como âncora (único e estável). Fallback por nome + log silencioso se falhar; envio nunca é bloqueado.
- **Sobreposição visual**: o texto vermelho é desenhado por cima sem apagar o original; se preferir mascarar, avaliamos numa segunda iteração.
