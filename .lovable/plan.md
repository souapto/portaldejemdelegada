## Objetivo

Quando a extração automática da escala falhar (ou o usuário precisar preencher/corrigir manualmente), o campo **Posto/Graduação** dos integrantes da equipe deixará de ser um input de texto livre e passará a ser um **Select** com todas as graduações da PMESP, de **Soldado PM** até **Coronel PM**.

## Escopo

Alteração de UI apenas, sem mudanças no schema ou no backend.

### Arquivo alterado
- `src/components/relatorio/dynamic-tables.tsx` — na tabela de "Equipe / Integrantes", substituir o `<Input>` do campo `equipe.${index}.posto_graduacao` por um `<Select>` (shadcn) com a lista fixa de graduações.

### Lista de opções (ordem hierárquica)

```text
Sd PM
Cb PM
3º Sgt PM
2º Sgt PM
1º Sgt PM
Sub Ten PM
Asp Of PM
2º Ten PM
1º Ten PM
Cap PM
Maj PM
Ten Cel PM
Cel PM
```

Essas siglas serão os `value`/`label` do Select — são as mesmas já usadas hoje ao serem extraídas do PDF (`CABO PM`, `SOLDADO PM`, etc. serão normalizadas para a sigla equivalente quando vierem do parser, ou o valor extraído continua sendo aceito no dropdown como opção pré-selecionada).

## Detalhes técnicos

- Usar o componente `Select` de `@/components/ui/select` (já disponível no projeto).
- Manter integração com `react-hook-form`: `Controller` (ou `form.register` + `setValue` no `onValueChange`) para preservar `shouldDirty`/validação.
- Se o valor atual do integrante não estiver na lista (ex.: veio do PDF como `"CABO PM"` em vez de `"Cb PM"`), incluí-lo dinamicamente como uma opção adicional no topo, para não perder o dado extraído.
- Nenhuma alteração no `relatorio-schema.ts` — o campo continua `string`.
- Nenhuma alteração no seletor de **Chefe de Escala**, que já é derivado dos integrantes.

## Fora do escopo

- Campos de outras telas (perfil do usuário, cadastro), que permanecem como estão.
- Parser da escala (`escalas.functions.ts`) — mantém-se como está; esta mudança apenas melhora o fallback manual.
