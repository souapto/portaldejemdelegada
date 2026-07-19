## Objetivo

Três ajustes de UX no wizard de novo relatório:

1. **Etapa 1**: manter o campo **MAPA FORÇA SICOORDOP** visível, mas **retirar qualquer obrigatoriedade** — o usuário pode avançar sem preencher. (Ele continua sendo exigido depois, na etapa dedicada "Mapa Força/Protocolo".)
2. **Etapa 3 (Equipe)**: ao tocar num policial das "Sugestões da escala", **não** abrir automaticamente o cartão de digitação (assinatura/telefone). O cartão só expande quando o usuário clicar em "Editar".
3. **Etapa 6 (Distribuição)**:
   - Campo **Equipe** vira seletor múltiplo dos policiais já cadastrados na Etapa 3 (extraídos da escala/QRA), com chips.
   - Campo **Local de Emprego** vira `Select` com opções fixas **CPP-1** a **CPP-10** + "Outro" (com input livre) para não bloquear casos fora do padrão.

## Mudanças por arquivo

### `src/lib/relatorio-schema.ts`
- `step1BaseSchema.mapa_forca`: garantir que é totalmente opcional (sem `.min(1)` e sem `refine`). O regex `/^\d*$/` já permite vazio, mas confirmo que **nenhuma** validação da etapa 1 depende dele.
- `protocolo_resultado` no step1 também segue opcional (já é).
- **Mantém** `mapa_forca` e `protocolo_resultado` no `relatorioSchema` como obrigatórios (validação final) e em `stepMapaSchema` (etapa dedicada).
- `distribuicaoSchema.equipe`: permanece `string` (armazena os nomes concatenados, ex.: `"Sgt Silva; Cb Souza"`) — a UI monta essa string a partir da seleção. Mantém compatibilidade com PDF/admin sem migração de banco.

### `src/routes/novo-relatorio/index.tsx`
- Etapa 1: **manter** o input `MAPA FORÇA SICOORDOP (opcional)` como está. Confirmar que a lista de campos da etapa 1 não trata `mapa_forca` como obrigatório (a validação usa `step1Schema`, que já é opcional).
- Etapa 6: passar `equipe` (do `form.watch("equipe")`) como prop para o `DistribuicaoStep`.

### `src/components/relatorio/dynamic-tables.tsx`

**EquipeStep — não abrir cartão automaticamente ao adicionar da escala:**
- Novo estado local `expanded: Set<number>` guardando quais índices estão expandidos.
- Cartão de integrante passa a ter duas partes:
  - **Cabeçalho compacto** (sempre visível): posto, RE, nome, badges (Encarregado/Ausente), botão "Editar" (alterna expansão), botão "AUSENTE" e lixeira.
  - **Corpo expandido** (só quando `expanded.has(index)` OU quando a linha tem erro de validação): campos editáveis + telefone + `SignaturePad`.
- `adicionarDaEscala` (chip de sugestão) **não** adiciona o índice ao `expanded` — o cartão permanece recolhido para não atrapalhar a leitura.
- Clicar em "Adicionar Integrante" manualmente **já** entra expandido (comportamento esperado — precisa digitar).
- Marcar Encarregado expande o cartão automaticamente (precisa assinar).

**DistribuicaoStep — Equipe multi-select + Local com CPP-1..10:**
- Nova prop `integrantes: Integrante[]` (posto + nome).
- Campo **Equipe**: substituir o `Input` por chips selecionáveis (um por integrante da etapa 3). Estado sincronizado como string `"posto nome; posto nome"` em `form.setValue(distribuicao.${index}.equipe, ...)`. Chip clicado alterna presença. Fallback: se `integrantes` estiver vazio (sem escala baixada), manter o `Input` livre atual.
- Campo **Local de Emprego**: `Select` com itens `CPP-1` … `CPP-10` + `Outro`. Quando `Outro` selecionado, mostra `Input` livre abaixo. Ao restaurar rascunho com valor fora da lista, cai automático em `Outro` com o texto preservado.

## Fora de escopo

- Não altero DB nem PDF: `distribuicao.equipe` e `distribuicao.local` continuam `text` livres — só a UI de entrada muda.
- Não mexo na etapa "Mapa Força/Protocolo" (segue obrigatória para envio final).
- Não mexo em admin/impressão.

## Riscos

- Rascunhos antigos com `local` livre (ex.: "Centro") caem no modo "Outro" preservando o texto — nada se perde.
- Se o parser da escala não extraiu integrantes, a etapa 6 mostra o `Input` livre tradicional para o campo Equipe — mesmo comportamento de hoje.
