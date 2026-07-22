## Objetivo

Na Etapa 6 (Distribuição), impedir que o **mesmo policial** seja escolhido em duas equipes ao mesmo tempo e **obrigar a escolha do QRA** de cada policial antes de avançar para a próxima etapa.

## Comportamento

### 1. Um policial só pode estar em uma equipe

- Cada chip de integrante já selecionado numa equipe fica **desabilitado** nas outras equipes, com tooltip "Já está na Equipe N".
- Se o usuário adiciona uma segunda equipe e tenta escolher um policial já usado, o chip aparece bloqueado.
- Se um policial for removido de uma equipe, ele volta a ficar disponível nas demais imediatamente.
- Validação adicional no schema para blindar o envio: se houver o mesmo RE em duas equipes, o `handlePreview`/envio reporta erro claro apontando a Etapa 6.

### 2. QRA obrigatório antes de avançar

- Ao clicar em **Próximo** na Etapa 6, o sistema verifica cada policial selecionado em cada equipe:
  - Se algum estiver sem QRA definido (rótulo apenas com posto/graduação, sem QRA), o avanço é bloqueado.
  - É exibido `toast.error` listando o(s) integrante(s) pendente(s) e o popover do primeiro pendente abre automaticamente para o usuário completar.
- Mesma validação replicada no `handlePreview` para o caso de o usuário pular etapas.
- Cobertura de rascunhos restaurados: quando o rótulo salvo já tem QRA, nada muda; quando falta QRA (edição parcial anterior), o bloqueio força o usuário a completar antes de seguir.

## Detalhes técnicos

- `src/components/relatorio/dynamic-tables.tsx` (`DistribuicaoStep`):
  - Calcular `keysUsadasPorLinha: Record<number, Set<string>>` a partir de `labelsMap` + `distribuicao[i].equipe` de todas as linhas.
  - Passar prop `desabilitado`/`motivo` para `IntegrantePickerChip` quando a `key` do integrante estiver em uso em outro `distIndex`.
  - Ajustar `IntegrantePickerChip` para renderizar o chip com estado desabilitado (visual atenuado, cursor bloqueado, tooltip) e não abrir o popover nesse caso.
  - Exportar helper `validarQrasCompletos(distribuicao, labelsMap)` que retorna a lista de pendências `{ equipeIndex, integranteKey, nome }[]`.
- `src/routes/novo-relatorio/index.tsx`:
  - No `goNext`, quando `step === 5`, chamar o helper acima antes do `form.trigger`. Se houver pendência: `toast.error` com nomes, `setStep(5)` (permanece), sinalizar o popover a abrir (via um pequeno estado compartilhado, ex.: elevando `openPopover` para o componente ou expondo um callback `onPendencia`).
  - Mesma checagem em `handlePreview` para bloquear o envio.
  - Bloquear o botão **Próximo** da Etapa 6 quando houver duplicidade detectada (com toast explicativo se clicado).
- `src/lib/relatorio-schema.ts`:
  - Refinamento no schema de `distribuicao`: rejeitar mesmo RE em duas equipes; mensagem "Policial já adicionado em outra equipe".
  - Refinamento opcional: cada rótulo de policial listado em `equipe` deve conter QRA (heurística: precisa ter pelo menos duas palavras após trim, ou usar o `labelsMap` no cliente e só validar formato no schema).

## Fora de escopo

- Nada muda no PDF, na Etapa 3 (Equipe) nem no fluxo de assinatura.
- Não altera a estrutura de dados persistida (o campo `distribuicao[i].equipe` continua como string "POSTO QRA; POSTO QRA").
