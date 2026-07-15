# Ausência de integrante + Processo SEI

## 1. Etapa 3 — Equipe: botão AUSENTE por integrante

Em cada card de integrante, ao lado do checkbox "Encarregado da escala", adicionar um botão-toggle **AUSENTE / PRESENTE**:

- Padrão: **PRESENTE** (equivale ao comportamento atual — telefone e assinatura obrigatórios).
- Ao clicar → vira **AUSENTE** (badge vermelho no card, contorno vermelho tracejado).
- Quando **AUSENTE**:
  - Campos **Telefone** e **Assinatura** ficam desabilitados visualmente (opacos) e não são exigidos.
  - Aparece um aviso no card: *"Preencha o número do Processo SEI na etapa Histórico."*
  - Não pode ser marcado como Encarregado (o toggle de encarregado fica desabilitado — o encarregado precisa assinar).
- No topo da etapa, se houver **qualquer** ausente, mostrar banner:
  *"⚠ Você marcou N integrante(s) como ausente(s). Informe o Processo SEI na próxima etapa (Histórico)."*

## 2. Etapa 4 — Histórico: campo Processo SEI

Acima (ou abaixo) do textarea de histórico, adicionar:

- **Input** rotulado *"Processo SEI Nº (parte via SEI)"*, opcional por padrão.
- **Se houver algum integrante AUSENTE, o campo passa a ser obrigatório** (validação da etapa 4).
- Placeholder: `SEI-XXXXXX/XXXX-XX` (livre — aceita o formato que o usuário digitar).
- Ajuda: *"Informe o número do processo SEI da parte confeccionada sobre a(s) ausência(s). Vai no PDF em frente ao texto 'PROCESSO SEI Nº :'."*

## 3. PDF — preencher "PROCESSO SEI Nº :"

Em `src/lib/pdf/relatorio-template.ts`, na função `drawAvisoSEI`:

- Concatenar o valor de `data.processo_sei` (quando presente) logo após `"PROCESSO SEI Nº :"`, dentro do mesmo bloco de texto, mantendo o wrap atual.
- Se vazio, mantém o comportamento atual (só o texto com o dois-pontos).

## 4. Schema / validação

Em `src/lib/relatorio-schema.ts`:

- `integranteSchema`: adicionar `ausente: z.boolean().optional().default(false)`.
- Tornar `telefone` e `assinatura_png` condicionalmente obrigatórios via `superRefine` — se `ausente === true`, aceitar vazio; senão, aplicar as regras atuais (assinatura ≥50 chars, telefone com ≥10 dígitos).
- Adicionar `processo_sei: z.string().trim().max(60).optional().default("")` no schema principal.
- `step4Schema`: `superRefine` que exige `processo_sei` não-vazio quando `equipe.some(m => m.ausente)`. Como `step4Schema` hoje só valida `historico`, vou expandi-lo para incluir `equipe` + `processo_sei` só para essa validação cruzada (o wizard já valida `equipe` na etapa 3, então isso apenas garante o SEI na etapa 4).
- `defaultRelatorio`: `processo_sei: ""` e `ausente: false` em cada integrante.

## 5. Backend / DB

Migration (novos campos):

- `ALTER TABLE public.equipe ADD COLUMN ausente boolean NOT NULL DEFAULT false;`
- `ALTER TABLE public.relatorios ADD COLUMN processo_sei text;`

Em `src/lib/relatorio.functions.ts`:

- `submitRelatorio`: passar `ausente` no insert de `equipe`, e `processo_sei` no insert de `relatorios`.
- `previewRelatorioPdf`: incluir `processo_sei` no input e propagar para `generateRelatorioPdf`.
- `previewSchema` e `submitSchema` (via `relatorioSchema`): incluir os novos campos.

## 6. Admin / consulta

- `src/routes/_authenticated/admin/relatorios.$id.tsx` (visão detalhada) e a impressão: exibir "Processo SEI" e um badge "AUSENTE" ao lado dos integrantes ausentes. Se não houver `processo_sei`, omitir a linha; se não houver ausentes, nada muda.

## Detalhes técnicos

**Arquivos alterados:**
- `src/lib/relatorio-schema.ts` — novos campos + validações condicionais.
- `src/components/relatorio/dynamic-tables.tsx` — toggle AUSENTE em `EquipeStep`, disable/opacity em telefone+assinatura, banner de alerta.
- `src/routes/novo-relatorio/index.tsx` — passar `equipe` para o `Step4` (para condicional do SEI), renderizar o novo input, aviso quando há ausentes, incluir `processo_sei` nas chamadas `previewRelatorioPdf`/`submitRelatorio`, incluir `ausente` no strip do rascunho.
- `src/lib/pdf/relatorio-template.ts` — `drawAvisoSEI` concatena `data.processo_sei` no fim do bloco.
- `src/lib/relatorio.functions.ts` — `previewSchema` + inserts com os novos campos.
- `src/lib/relatorio-pdf.server.ts` — passar `processo_sei` do relatório salvo para o template (se aplicável).
- `src/routes/_authenticated/admin/relatorios.$id.tsx` (+ `.imprimir.tsx`) — mostrar campo e badge.
- Migration Supabase adicionando `equipe.ausente` e `relatorios.processo_sei`.

**Comportamento do rascunho na nuvem:** já cobre automaticamente — o payload é JSON completo, então `ausente` e `processo_sei` seguem no rascunho sem alteração adicional.

**Não muda:** contagem de efetivo (oficiais/praças), distribuição, etapas 5-9. Um integrante marcado como AUSENTE continua contando no efetivo (é da escala) — se você quiser descontar do efetivo, é só me falar que ajusto.
