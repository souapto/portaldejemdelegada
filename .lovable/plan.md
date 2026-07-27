## Diagnóstico

1. **"Abrir em nova aba" não abre** — o botão em `src/routes/_authenticated/admin/relatorios.$id.tsx:448` usa `window.open(url, "_blank", "noopener,noreferrer")`. No mobile (Chrome/Safari) esse padrão é frequentemente bloqueado como popup, especialmente quando a URL é de outra origem (Supabase Storage). O restante do painel já usa `abrirUrlDownload()` que cria um `<a target="_blank">` clicado programaticamente — esse padrão passa pelo bloqueador porque é tratado como navegação de link, não popup.

2. **Nome do arquivo quando não há escala anexada** — o fallback `buildEscalaFilename` em `src/lib/admin.functions.ts:352` já usa dados preenchidos pelo usuário (`numero_escala`, `data_servico`, `hora_inicio`, `hora_termino`), mas **não inclui o tipo de serviço** (DEJEM/DELEGADA). Hoje gera `31JUL26_8629991_DAS 18H30 ÀS 02H30.pdf` — o usuário quer o tipo no final para manter o mesmo padrão das escalas oficiais.

## Correções

### 1. Botão "Abrir em nova aba" (`src/routes/_authenticated/admin/relatorios.$id.tsx`)
Trocar `window.open(url, "_blank", "noopener,noreferrer")` por `abrirUrlDownload(url)` (já importado no arquivo). Isso resolve o bloqueio em iOS/Android e mantém o comportamento no desktop.

### 2. Padrão de nome com tipo (`src/lib/admin.functions.ts`)
Ajustar `buildEscalaFilename` para aceitar `tipo_servico` e concatená-lo ao final:
- DEJEM → `31JUL26_8629991_DAS 18H30 ÀS 02H30 DEJEM.pdf`
- DELEGADA → `31JUL26_8629991_DAS 18H30 ÀS 02H30 DELEGADA.pdf`

Incluir `tipo_servico` nos dois `SELECT` que alimentam esse fallback:
- `getRelatorioPdfAdmin` (download individual)
- `baixarLoteRelatoriosPdfAdmin` (ZIP em lote)

O `arquivo_nome` original (quando a escala oficial existe) continua tendo prioridade — o padrão sintético só é usado quando o usuário não anexou escala nem existia oficial.

## Fora de escopo
- Não mudar nada no fluxo de envio do relatório nem no template do PDF.
- Não tocar em `abrirUrlDownload` (já funciona corretamente nos demais botões do painel).