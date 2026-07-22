## Causa raiz

No `Dialog` "Iniciar nova escala?" em `src/routes/novo-relatorio/index.tsx` (linha 988), o handler é:

```tsx
<Dialog open={askContinue} onOpenChange={(open) => { if (!open) startNew(); }}>
```

Quando o usuário clica em **"Continuar rascunho"**, o `continueDraft()` roda e faz `setAskContinue(false)`. Isso fecha o `Dialog`, que dispara `onOpenChange(false)` → executa `startNew()` — que apaga o `localStorage`, faz `form.reset(defaultRelatorio)` e zera `step`, sobrescrevendo tudo que o `continueDraft` acabou de restaurar.

Ou seja: os dois botões acabam invocando `startNew()` no fim, então o rascunho é sempre apagado.

## Correção

Usar um ref para sinalizar que o fechamento do dialog veio de uma escolha explícita do usuário (Continuar ou Iniciar nova), e só chamar `startNew()` no `onOpenChange` quando o fechamento for por dispensa externa (X / ESC / clique fora) — que é o comportamento que o usuário pediu anteriormente.

### Alterações em `src/routes/novo-relatorio/index.tsx`

1. Adicionar um `useRef<boolean>` (`draftChoiceMadeRef`) que marca "usuário já escolheu".
2. Em `continueDraft()` e `startNew()`: setar `draftChoiceMadeRef.current = true` antes do `setAskContinue(false)`.
3. Trocar o handler do Dialog para:
   ```tsx
   onOpenChange={(open) => {
     if (open) return;
     if (draftChoiceMadeRef.current) { draftChoiceMadeRef.current = false; return; }
     startNew(); // só quando o fechamento foi por X/ESC/clique fora
   }}
   ```
4. Manter a ordem em `continueDraft`: `form.reset(draft)` → restaurar `escalaId`, `reResponsavel` (se salvo), `step` e `maxReached` → `setStarted(true)` → `setAskContinue(false)`.

Também verificar em `continueDraft` se o RE do responsável salvo no draft (`re_responsavel`) está sendo recolocado no state `reResponsavel` — hoje só o `numero_escala` é reatribuído. Se estiver ausente no state local, o banner do responsável fica vazio ao retomar.

## Validação

- Abrir o app com rascunho existente → clicar "Continuar rascunho" → confirmar que os campos, a etapa e o RE seguem preenchidos.
- Repetir clicando "Iniciar nova escala" → confirmar que tudo é zerado.
- Repetir fechando o dialog no X/ESC → confirmar que ainda inicia nova escala (comportamento pedido anteriormente).
