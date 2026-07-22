
## Objetivo

Ajustar a regra de assinaturas para respeitar a intenção original:

- **Mesmo aparelho, sem troca de posse** (recarregar página, fechar e reabrir): mantém tudo, inclusive assinaturas já coletadas.
- **Aparelho novo assumindo posse** (outro celular pega a escala): assinaturas apagadas naquele aparelho — precisa reassinar.
- **Voltar ao aparelho original depois que outro assumiu**: como a posse foi trocada, as assinaturas antigas são descartadas e devem ser refeitas.

## Como o sistema já sabe distinguir

O servidor devolve, ao chamar "iniciar posse":

- `retomado` → o `device_id` da nuvem já era este aparelho. **Ninguém tomou posse no meio do caminho.** É seguro reaproveitar as assinaturas guardadas localmente.
- `posse_trocada` → outro `device_id` estava com a posse. As assinaturas foram apagadas no servidor e devem ser apagadas também no `localStorage` deste aparelho.
- `novo` → primeira vez desta escala; nada a preservar.

Na última mudança eu passei a apagar assinaturas em **todos** os casos de retomada, inclusive `retomado`, o que é excessivo. O ajuste é voltar a preservar assinaturas quando o status é `retomado`, mantendo o apagamento apenas quando é `posse_trocada`.

## Alterações

### `src/routes/novo-relatorio/index.tsx`

1. **Função `reivindicarPosse`, ramo `retomado`**  
   Voltar a mesclar `chefe_escala_assinatura` e `equipe[].assinatura_png` a partir do `localStorage`, quando `savedDevice === deviceId` e o `numero_escala` do local bate com o da nuvem. Toast: "Rascunho recuperado — assinaturas preservadas neste aparelho ✓" quando houver mescla, ou apenas "Rascunho recuperado" caso contrário. **Não** apagar as assinaturas do `localStorage`.

2. **Função `reivindicarPosse`, ramo `posse_trocada`**  
   Continuar apagando assinaturas do payload **e** limpar o `localStorage` (chefe + integrantes) — hoje só limpa o payload em memória, mas o `localStorage` deste aparelho ainda guarda as assinaturas antigas, que poderiam ressurgir na próxima recarga. Após a limpeza, mensagem existente permanece: assinaturas precisam ser refeitas.

3. **Auto-retomada (useEffect com `iniciarPosseFn`), ramo `retomado`**  
   Voltar a preservar as assinaturas do `localStorage` no payload da nuvem (como estava antes da última mudança). Toast: "Continuando de onde você parou ✓".

4. **Auto-retomada, ramos `novo` / `posse_trocada`**  
   Para `posse_trocada`, apagar as assinaturas do payload local e reescrever o `localStorage` sem elas. Para `novo`, manter o comportamento atual (o local ainda pode ter assinaturas que fazem sentido, já que ninguém tomou posse — mas na prática `novo` só ocorre quando não havia rascunho na nuvem para esta escala, então normalmente o local também não tem nada relevante). Preservar a etapa/`maxReached` salvos.

## Regressão a evitar

- Se o servidor devolver `retomado`, **não** limpar `localStorage`: senão um refresh após um segundo refresh apagaria as assinaturas.
- Se devolver `posse_trocada`, **limpar** `localStorage` para que a próxima recarga (que virá como `retomado`) não ressuscite assinaturas antigas.

## Fora do escopo

- Nenhuma alteração no servidor (`rascunho.functions.ts`) — os status já são suficientes.
- Nenhuma alteração na coleta de assinatura em si ou no schema.
