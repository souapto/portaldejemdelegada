# QRA com mais de um nome (ex.: "DA SILVA")

Hoje, na Etapa 3 (Equipe), o QRA é escolhido tocando em **um** nome do nome completo, e as palavras de ligação ("DA", "DE", "DOS"...) nem aparecem como opção. Isso impede QRAs compostos como "DA SILVA" ou "SANTOS NETO".

## O que muda

- Os botões de nome passam a funcionar como **seleção múltipla**: tocar adiciona, tocar de novo remove.
- As palavras de ligação (DA, DE, DO, DAS, DOS, E) também aparecem como botões selecionáveis, para permitir "DA SILVA".
- O QRA final é montado na **ordem em que os nomes aparecem no nome completo**, não na ordem dos toques (ex.: seleciona "SILVA" e depois "DA" → resulta "DA SILVA").
- Texto de ajuda atualizado: "Toque em um ou mais nomes para formar o QRA".
- Nada mais muda: o QRA continua obrigatório e segue sendo usado na Etapa 6 e no PDF.

## Detalhes técnicos

Arquivo: `src/components/relatorio/dynamic-tables.tsx`

1. Bloco do QRA (linhas ~494-531): gerar os tokens a partir do nome completo **sem** filtrar `CONECTIVOS_QRA`; estado ativo = token presente no QRA atual (comparando por posição/índice, para lidar com nomes repetidos); no clique, alternar o índice do token e regravar `equipe.${index}.qra` juntando os tokens selecionados em ordem crescente de índice.
2. Ajustar o auto-preenchimento inicial do QRA para continuar usando `ultimaPalavraSignificativa` (comportamento atual mantido).
3. Corrigir a re-hidratação do mapa de labels na Etapa 6 (linhas ~896-907): hoje ela assume que o QRA é a **última** palavra do rótulo (`tokens[tokens.length - 1]`), o que quebra com QRA composto. Passa a comparar o rótulo inteiro com `formatLabel(o.posto, o.qra)` (case-insensitive), mantendo a heurística antiga apenas como fallback.
4. `src/lib/relatorio-schema.ts`: a validação da Etapa 6 que rejeita rótulos terminados em "PM" continua válida para QRA composto — sem alteração.
