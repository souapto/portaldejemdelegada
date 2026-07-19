# Selecionar QRA ao adicionar policial na Equipe (Etapa 6)

## Objetivo

Na Etapa 6 (Distribuição), quando o usuário clicar em um policial para incluí-lo na equipe, abrir um seletor com as **palavras do nome** para escolher qual parte é o **QRA**. O rótulo exibido e salvo passa a ser apenas `POSTO + QRA` (ex.: `CB PM MOREIRA`), em vez do nome completo.

## Comportamento

1. Clicar no chip de um policial (ainda não selecionado) abre um pequeno **popover**:
   - Lista as palavras do nome completo como botões (ex.: `LUCAS`, `DOS`, `SANTOS`, `SILVA`, `MOREIRA`).
   - Palavras curtas de ligação (`DE`, `DA`, `DO`, `DOS`, `DAS`, `E`) ficam desabilitadas como sugestão, mas podem ser marcadas se o usuário quiser.
   - Pré-seleção padrão: **última palavra** do nome (caso mais comum de QRA).
2. Ao confirmar, o chip fica marcado como ativo e o rótulo passa a `POSTO_GRADUACAO + QRA` (ex.: `CB PM MOREIRA`).
3. Clicar novamente num chip já selecionado apenas o **remove** (não reabre o popover).
4. Um pequeno botão "editar QRA" (ícone lápis) no próprio chip ativo permite abrir o popover novamente para trocar a palavra escolhida sem precisar remover e adicionar de novo.
5. Se o policial já é o Encarregado e tem QRA definido na Etapa 3, esse QRA é usado como pré-seleção. (Ainda não há campo QRA na Etapa 3 — usaremos apenas a última palavra como default; nenhuma mudança na Etapa 3 nesta iteração.)

## Persistência

- Continua no mesmo campo `distribuicao.[i].equipe`, string separada por `;` (compatível com PDF/backend existentes).
- Cada item passa a ser `"POSTO QRA"` em vez de `"POSTO NOME_COMPLETO"`.
- A associação `RE → QRA escolhido` fica em estado local do componente (Map por índice de distribuição), para permitir reabrir/editar. Não altera schema nem banco.

## Detalhes técnicos

- Arquivo: `src/components/relatorio/dynamic-tables.tsx`, componente `DistribuicaoStep`.
- Nova estrutura `IntegranteMin` já contém `posto_graduacao`, `nome`, `re` — suficiente.
- Substituir o `<button>` de chip por um `<Popover>` (shadcn, já usado no projeto) contendo:
  - Header com o nome completo do policial em cinza.
  - Grade de botões-palavra selecionáveis (rádio: só um QRA por policial).
  - Botão "Adicionar" que confirma e fecha o popover.
- Novo estado local: `const [qraMap, setQraMap] = useState<Record<number, Record<string, string>>>({})` — chave externa é o índice da equipe/distribuição, chave interna é o `re` do policial, valor é o QRA escolhido.
- Nova função `formatLabel(posto, qra)` → `"CB PM MOREIRA"`.
- `parseEquipeSelection` continua igual (split por `;`), pois a string persistida já vem no formato final.
- `toggleIntegrante`:
  - Ao **remover**: filtra pela string exata do rótulo atual.
  - Ao **adicionar**: recebe o QRA escolhido no popover, monta `formatLabel(posto, qra)` e concatena.
- Ordem preservada usa a lista `opcoesIntegrantes` (por posição do policial na equipe), independentemente do rótulo final.

## Fora do escopo

- Não altera Etapa 3 (Equipe) nem a assinatura/chefe.
- Não muda schema do banco nem geração de PDF (o PDF já imprime a string livre do campo Equipe).
- Não introduz campo QRA persistente no cadastro do policial.
