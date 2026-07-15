## Objetivo

Coletar dois números no formulário e imprimi-los nos campos em branco já existentes no PDF (frente a "MAPA FORÇA SICOORDOP:" e "PROTOCOLO DE RESULTADO:").

## Fluxo

1. **Etapa 1 (Identificação)** — adicionar `mapa_forca` como campo **opcional** (aceita vazio).
2. **Nova etapa antes do Chefe de Escala** — "MAPA FORÇA / PROTOCOLO":
   - `mapa_forca` (obrigatório, somente dígitos, pré-preenchido se informado na etapa 1).
   - `protocolo_resultado` (obrigatório, somente dígitos).
   - Bloqueia avanço se algum estiver vazio ou não numérico.
3. Etapa do Chefe de Escala e envio permanecem como estão.

## Alterações técnicas

- **`src/lib/relatorio-schema.ts`**
  - Adicionar `mapa_forca` e `protocolo_resultado` ao `step1BaseSchema` como string opcional aceitando apenas dígitos.
  - Novo `stepMapaSchema` exigindo ambos preenchidos (`.regex(/^\d+$/)`).
  - Incluir no `relatorioSchema` final com `.refine` garantindo ambos obrigatórios antes do envio.
  - Atualizar `defaultRelatorio` com valores `""`.

- **`src/routes/novo-relatorio/index.tsx`** (wizard)
  - Etapa 1: novo input opcional "MAPA FORÇA SICOORDOP" (numérico).
  - Inserir nova etapa "Mapa Força / Protocolo" antes da atual etapa do Chefe (renumerar etapas e ajustar `step-indicator`).
  - Validar com `stepMapaSchema` antes de avançar.

- **`src/lib/relatorio.functions.ts`**
  - `previewSchema` e `submitRelatorio`: aceitar/persistir `mapa_forca` e `protocolo_resultado`.
  - Insert em `relatorios` já mapeando para as colunas existentes (`mapa_forca`, `protocolo_resultado` — já no banco).
  - Passar ambos para `generateRelatorioPdf`.

- **`src/lib/pdf/relatorio-template.ts`**
  - Receber `mapa_forca` e `protocolo_resultado` e desenhá-los como texto sobre os espaços em branco existentes ao lado de "MAPA FORÇA SICOORDOP:" e "PROTOCOLO DE RESULTADO:" (ajuste de coordenadas nos rótulos já renderizados).

- **`src/components/relatorio/step-indicator.tsx`** — adicionar rótulo da nova etapa.

## Fora de escopo

- Não altera banco (colunas já existem).
- Não altera visualização admin nem consulta pública (dados aparecerão automaticamente no PDF).
