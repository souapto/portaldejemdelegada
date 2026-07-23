## Problema

No campo **Telefone** da Etapa 3, o teclado do celular fecha após o primeiro dígito. A digitação só deveria fechar o teclado quando o usuário terminar (ao tocar fora / próximo campo).

## Causa

Em `src/components/relatorio/dynamic-tables.tsx` (nos dois blocos de telefone — linhas ~505 e ~640) o input está assim:

```tsx
value={form.watch(`equipe.${index}.telefone`)}
onChange={(e) => {
  ...
  form.setValue(..., formatted, { shouldValidate: true, shouldDirty: true });
}}
```

Dois fatores combinados fazem o input perder o foco no iOS/Android:

1. `form.watch(...)` no render + `shouldValidate: true` a cada tecla → o componente inteiro re-renderiza e o Zod re-valida a lista de integrantes, o que remonta pedaços da árvore (Sheet/Popover/Chips) e o input perde o foco → teclado fecha.
2. Sem `Controller`, o React Hook Form não isola o re-render neste input.

## Correção

Substituir os dois campos de telefone por `Controller` do React Hook Form, mantendo a máscara mas removendo o `shouldValidate` por tecla:

```tsx
<Controller
  control={form.control}
  name={`equipe.${index}.telefone` as const}
  render={({ field }) => (
    <Input
      type="tel"
      inputMode="numeric"        // teclado numérico puro no iOS
      autoComplete="tel-national"
      placeholder="(11) 99999-9999"
      value={field.value ?? ""}
      onChange={(e) => field.onChange(maskTelefone(e.target.value))}
      onBlur={field.onBlur}      // valida só ao sair do campo
    />
  )}
/>
```

Extrair `maskTelefone(raw)` como helper puro no topo do arquivo (mesma lógica atual de slice/format) para reuso nos dois blocos.

Isso:
- Isola o re-render ao próprio input (Controller usa subscription interna).
- Elimina a validação por tecla que causava remontagens na lista de integrantes.
- Mantém a máscara `(DD) 99999-9999` intacta.
- A validação continua acontecendo no `onBlur` e no submit — sem impacto no fluxo.

## Arquivo afetado

- `src/components/relatorio/dynamic-tables.tsx` — dois blocos de telefone (~L505 e ~L640) + import de `Controller` de `react-hook-form` + helper `maskTelefone`.

Nenhuma outra mudança de lógica de negócio.