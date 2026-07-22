## Objetivo

Tornar a Etapa 6 (Distribuição) mais rápida, clara e à prova de erro em celulares — hoje o usuário vê uma nuvem de chips repetida em cada viatura e precisa passar por um popover de QRA a cada atribuição.

## Novo fluxo

### 1. QRA definido manualmente na Etapa 3 (Equipe)

- Cada integrante ganha um campo **QRA (nome de guerra)** ao lado de Posto / Nome / RE.
- **Preenchimento 100% manual** — sem sugestão automática, sem preenchimento a partir do último nome. O campo começa vazio.
- Validação: obrigatório para todo integrante não-ausente. Mensagem em português.
- Limite: até 20 caracteres, letras maiúsculas automáticas (uppercase visual, como os demais campos).
- Ausentes ficam com QRA opcional.

### 2. Etapa 6 — Painel fixo de resumo no topo do passo

Sempre visível enquanto o usuário rola as viaturas:

```text
┌─────────────────────────────────────────────┐
│  Distribuição de equipes                    │
│  ●●●●●○○○   5 de 8 policiais atribuídos     │
│  Faltam: Cb PM SILVA · Sd PM COSTA · ...    │
└─────────────────────────────────────────────┘
```

- Barra de progresso + contador.
- Chips clicáveis com quem ainda não foi atribuído; tocar rola até a próxima viatura vazia e abre o seletor.
- Estado verde "Todos os policiais foram distribuídos" quando completo.

### 3. Card de viatura redesenhado

```text
┌──────────────────────────────────────────────┐
│ Equipe 1              [CPP-3 ▾]      [🗑]    │
│ Viatura: M-12345                             │
│──────────────────────────────────────────────│
│ Policiais (2)                                │
│  • 3º Sgt PM SILVA        [remover]          │
│  • Cb PM COSTA            [remover]          │
│  [ + Adicionar policial ]                    │
└──────────────────────────────────────────────┘
```

- Nome curto (Posto + QRA), fonte legível, alvo de toque grande.
- Botão "Adicionar policial" abre o seletor.
- Local de emprego (CPP) sobe para o cabeçalho do card, liberando espaço vertical.

### 4. Seletor de policial — bottom-sheet pesquisável

Ao tocar em "Adicionar policial":

- Mobile: `Sheet` (bottom-sheet do shadcn) com ~85% da altura, busca no topo com foco automático.
- Desktop: `Popover` alinhado ao botão.

Conteúdo:

- Busca filtra por posto, nome ou QRA.
- Duas seções:
  1. **Disponíveis** — ainda não atribuídos a nenhuma viatura.
  2. **Já em outra viatura** — mostra em qual (`Equipe 2`); tocar move o policial (comportamento atual preservado).
- Cada linha: `Posto  •  NOME COMPLETO  •  QRA  •  RE` com toque em toda a linha.
- Ausentes ocultos.
- Fecha ao selecionar.

## Aspectos técnicos

Arquivos afetados:

- `src/components/relatorio/dynamic-tables.tsx`
  - `EquipeStep` — adicionar coluna/input QRA manual por integrante (sem auto-preenchimento). Uppercase automático.
  - `DistribuicaoStep` — reescrever a UI:
    - Remover `IntegrantePickerChip` e o popover de QRA da Etapa 6.
    - Novo `ResumoAtribuicoes` (painel fixo do passo).
    - Novo `SeletorPolicial` com `Sheet`/`Popover` via `useIsMobile`.
    - Card de viatura com lista de atribuídos + botão adicionar; CPP no cabeçalho.
  - Preserva `labelsMap`, `parseEquipeSelection`, `confirmarQra`, lógica de mover/remover.
  - Formato salvo em `distribuicao[i].equipe` (string `"Posto QRA; ..."`) inalterado — PDF não muda.
- `src/lib/relatorio-schema.ts`
  - Adicionar/validar `qra` no schema de integrante — obrigatório quando não ausente.
  - Mensagens em português via `zod` errorMap já configurado.
- Sem migração de banco.

Comportamentos preservados: bloqueio de duplicidade com "clique para mover", ausentes fora da lista, fallback para input livre quando não há integrantes, formato final da string.

## Fora de escopo

- Não altera PDF, assinatura, envio, rascunho.
- Não muda a estrutura do banco.
- Nenhuma sugestão automática de QRA — sempre manual.
