## Objetivo

Na Etapa 7 (MAPA FORÇA / PROTOCOLO DE RESULTADO) permitir que o usuário sinalize que o **SICOORDOP está indisponível**. Ao acionar essa opção, os dois campos numéricos são bloqueados e o sistema passa a exigir que o usuário justifique no histórico (campo de observações da Etapa 5) o motivo da indisponibilidade.

## Comportamento

1. Etapa 7 recebe, abaixo dos inputs, o botão **"SICOORDOP indisponível"** (toggle).
2. Ao ativar:
   - Os campos `MAPA FORÇA SICOORDOP` e `PROTOCOLO DE RESULTADO` ficam `disabled`, com os valores limpos.
   - Aparece um aviso instruindo o usuário a descrever no histórico (Etapa 5 — Observações) o motivo da indisponibilidade.
   - A validação deixa de exigir os dois números.
   - A validação passa a exigir que o campo `observacoes_sugestoes` (Etapa 5) contenha texto (>= 10 caracteres) descrevendo o problema.
3. Ao desativar: campos voltam a ser editáveis e obrigatórios como hoje.
4. O estado é persistido no rascunho (novo campo booleano `sicoordop_indisponivel`).
5. Na tela de Revisão (Etapa 8) e no PDF final, quando ativo, exibe "SICOORDOP INDISPONÍVEL" no lugar dos números, e destaca a observação vinculada.

## Arquivos afetados

- `src/lib/relatorio-schema.ts`: adicionar campo `sicoordop_indisponivel: z.boolean().default(false)`; ajustar `.refine` de `mapa_forca`/`protocolo_resultado` para só exigir quando `!sicoordop_indisponivel`; adicionar `.refine` exigindo `observacoes_sugestoes` (>= 10 chars) quando `sicoordop_indisponivel === true`; incluir no `defaultRelatorio`.
- `src/routes/novo-relatorio/index.tsx`:
  - Na Etapa 7 (StepMapa): adicionar botão toggle, `disabled` nos inputs conforme flag, aviso visual, e limpar valores ao ativar.
  - Adicionar `sicoordop_indisponivel` ao mapa de labels para mensagens de erro.
  - Na Etapa 8 (Review): exibir "SICOORDOP INDISPONÍVEL" no lugar dos números.
  - Incluir campo na hidratação de rascunho.
- `src/lib/relatorio.functions.ts`: incluir `sicoordop_indisponivel` no schema de submissão, salvar em `relatorios` (nova coluna) e no rascunho.
- `src/lib/pdf/relatorio-template.ts`: quando flag ativa, imprimir "SICOORDOP INDISPONÍVEL" no lugar do número do Mapa Força e do Protocolo.
- **Migração**: adicionar coluna `sicoordop_indisponivel boolean not null default false` em `public.relatorios` e em `public.relatorio_rascunhos`.

## Impacto

- Compatível com relatórios antigos (default `false`).
- Não altera fluxo do usuário quando o SICOORDOP está disponível.