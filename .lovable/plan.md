# Anexo opcional da escala quando não cadastrada

## Comportamento

**Etapa inicial (RE + ID da escala)**
- Ao validar o ID: se a escala existir → fluxo atual inalterado.
- Se **não existir**, em vez de erro bloqueante, mostrar aviso amarelo:
  > "Não encontramos a escala nº XXXX no sistema. Se você tiver o PDF da escala, pode anexá-lo aqui (opcional) para auto-preencher a equipe."
  - Botão **"Anexar escala (PDF)"** — opcional.
  - Botão **"Continuar sem anexar"** — segue o fluxo, mas marca internamente `escala_pendente = true` para pedir de novo no final.
- Ao anexar: fazer upload para o bucket `escalas` num caminho isolado (`uploads-usuario/<codigo>/<timestamp>-<nome>.pdf`), rodar o mesmo parser (`extrairPoliciaisDaEscala`) sobre os bytes enviados e auto-preencher equipe/comandante como hoje. Guardar o `storage_path` no rascunho para reaproveitar no merge final.

**Antes do preview (nova mini-etapa opcional)**
- Se o usuário chegou até a revisão **sem** escala cadastrada e **sem** anexo, exibir card destacado logo antes do preview:
  > "A escala nº XXXX ainda não está no sistema. Deseja anexar o PDF da escala? (opcional — o relatório pode ser enviado sem ele)"
  - Botão anexar PDF, ou botão **"Enviar sem escala"**.
- Se anexar aqui, apenas armazenamos o PDF (não precisa reparsear a equipe — já foi preenchida manualmente).

**Envio / merge final**
- Ao gerar o PDF final (`relatorio-pdf.server.ts` → `fetchEscalaInfo`):
  1. Se houver anexo do usuário vinculado a este relatório → usar esse PDF como escala base para o merge + carimbo de ausentes + assinatura.
  2. Senão, tentar a escala oficial pelo código (comportamento atual).
  3. Senão, gerar só o relatório (comportamento atual quando não há escala).

## Alterações técnicas

**Banco**
- Nova coluna em `relatorios`: `escala_upload_path text null` (caminho no bucket `escalas`).
- Migration com GRANT/policies já herdados da tabela (sem mudança de RLS).

**Storage**
- Reusar bucket `escalas` com prefixo `uploads-usuario/`. Política: permitir INSERT anônimo apenas nesse prefixo (o restante continua restrito a admin). SELECT continua via signed URL do server.

**Server functions (`src/lib/escalas.functions.ts`)**
- Nova `extrairPoliciaisDeUpload({ storage_path })` — mesma lógica de parser aplicada sobre bytes lidos do path de upload do usuário (sem exigir registro em `escalas`).
- `buscarEscalaPorCodigo` passa a retornar `{ encontrada: false }` em vez de lançar erro quando não achar (o cliente já trata mensagens).

**Server function nova (`src/lib/rascunho.functions.ts` ou nova)**
- `registrarUploadEscalaUsuario({ codigo, nome_arquivo, storage_path })` — grava no rascunho / vincula ao relatório no envio final.

**Merge (`src/lib/pdf/merge-with-escala.server.ts` + `relatorio-pdf.server.ts`)**
- `fetchEscalaInfo` recebe opcionalmente `uploadPath`. Se existir, baixa do upload em vez da tabela `escalas`.
- `gerarRelatorioPdfById` lê `rel.escala_upload_path` e passa adiante.

**UI**
- `src/routes/novo-relatorio/index.tsx`:
  - Na tela inicial, tratar `encontrada:false` mostrando o bloco de anexo opcional com `<input type=file accept="application/pdf">` (limite ~10 MB).
  - Estado `escalaUploadPath` persistido no rascunho.
  - Antes do último passo (preview), se `escalaUploadPath` vazio e escala não cadastrada, renderizar card opcional de upload (reaproveita o mesmo componente).
- Enviar `escala_upload_path` no `submit` do relatório.

## Ordem de implementação

1. Migration `relatorios.escala_upload_path` + policy de INSERT no prefixo `uploads-usuario/` do bucket `escalas`.
2. Server fns: `extrairPoliciaisDeUpload`, ajuste em `buscarEscalaPorCodigo`, propagação de `uploadPath` no merge.
3. Componente reutilizável `<AnexarEscalaOpcional />` em `src/components/relatorio/`.
4. Integração na Etapa 1 e na Revisão.
5. Persistência no rascunho + envio final.

## Fora de escopo
- Não altera o fluxo administrativo de escalas oficiais.
- Não converte automaticamente o upload do usuário em escala oficial (fica apenas vinculado ao relatório).
