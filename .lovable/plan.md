## Problema

- **Regerar PDF (admin)** → `gerarRelatorioPdfById` → `mergeEscalaWithRelatorio({ ausentes })` → carimba "AUSENTE" corretamente.
- **Pré-visualização (Etapa 5, antes de enviar)** → `previewRelatorioPdf` → mesma função `mergeEscalaWithRelatorio` → **não** aparece o carimbo.

Como o pipeline de merge/stamp é literalmente o mesmo, só há três lugares onde os fluxos divergem:

1. **Fonte da escala**: preview usa `fetchEscalaBytes` (só bytes), regenerar usa `fetchEscalaInfo` (bytes + nome). Ambos consultam a mesma linha de `escalas`, mas se o preview cair no fallback e a escala vier `null`, o `stampAusentes` nem é chamado (o `if (opts.escalaBytes)` é `false`).
2. **Payload da equipe**: o cliente envia `equipe: v.equipe` direto para `previewRelatorioPdf`. O `previewSchema.integranteInputSchema` tem `ausente: z.boolean().optional().default(false)` — se o form estiver mandando `ausente: undefined` (ou o campo estiver sendo perdido em algum `setValue`/reset), o zod vira `false` silenciosamente e o array de ausentes vai vazio.
3. **Cache do navegador**: o `preview` gera um `blob:` novo e o `PdfInlineViewer` mantém o `URL.createObjectURL` antigo se o usuário não fechou o modal antes de re-abrir — pode estar exibindo o PDF anterior (sem o ausente marcado).

## Diagnóstico (uma passada)

Antes de "corrigir no chute", instrumentar as duas pontas para saber qual das 3 hipóteses é a real, com 4 `console.log` cirúrgicos (apagados depois):

- Em `previewRelatorioPdf.handler`: logar `data.equipe.length`, quantos têm `ausente:true`, e se `escalaBytes` veio `null` ou com N bytes.
- Em `stampAusentes`: logar `ausentes.length` recebido e, para cada ausente, se caiu em algum dos 3 matchers ou no fallback pelo sobrenome (já existe um `console.warn` no "não localizado").
- No cliente, dentro de `handlePreview`, `console.log` do `equipe` que está sendo enviado (contagem total e contagem `ausente:true`).

Reproduzir 1x, ler os logs, e a causa fica óbvia.

## Correções (aplicadas conforme o diagnóstico)

### A) Se a escala vier `null` no preview
- Unificar preview para usar `fetchEscalaInfo` (mesma função da regeração) e, se retornar `null`, mostrar `toast.warning("Escala não encontrada no acervo — a pré-visualização não terá o PDF da escala nem o carimbo AUSENTE")`. Hoje o preview falha silenciosamente.

### B) Se o `ausente` estiver chegando `false` no servidor
- No `handlePreview` do `src/routes/novo-relatorio/index.tsx`, mapear explicitamente a equipe antes de enviar (não confiar no spread do form):
  ```ts
  equipe: v.equipe.map((m) => ({
    posto_graduacao: m.posto_graduacao,
    re: m.re,
    nome: m.nome,
    telefone: m.telefone,
    assinatura_png: m.assinatura_png ?? "",
    ausente: !!m.ausente,
  }))
  ```
- Isso alinha o payload do preview com o do submit (que já faz esse map em `submitRelatorio`).

### C) Se for cache do blob no viewer
- Em `handlePreview`, sempre `URL.revokeObjectURL(previewUrl)` **antes** de criar o novo (hoje só revoga se `previewUrl` existir logo depois do `setPreviewUrl`, o que às vezes ocorre com o modal ainda aberto).
- Adicionar `key={previewUrl}` no `<PdfInlineViewer />` para forçar remount quando o blob muda.

### D) Independente da causa
- Extrair um helper único `buildFinalPdf({ values, codigo, protocolo, qrPng, chefeAssinatura })` compartilhado por `previewRelatorioPdf`, `submitRelatorio` e `gerarRelatorioPdfById`, para que os três fluxos usem exatamente o mesmo código e essa divergência não volte a acontecer.

## Detalhes técnicos

- Arquivos tocados: `src/lib/relatorio.functions.ts`, `src/lib/relatorio-pdf.server.ts`, `src/lib/pdf/merge-with-escala.server.ts` (log temporário), `src/routes/novo-relatorio/index.tsx`, `src/components/relatorio/pdf-inline-viewer.tsx`.
- Sem migração de banco; sem alteração de schema; sem mudança visual no relatório final.
- Após confirmar a correção, remover os `console.log` de diagnóstico.
