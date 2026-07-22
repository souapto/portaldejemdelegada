## Novo menu "CPP" no painel do administrador

Criar um bloco **CPP** na home do admin com dois cards: **CPP DEJEM** e **CPP DELEGADA**. Cada card abre uma tela onde o administrador cadastra, edita e exclui itens compostos por: nome, horário (início/fim) e um PDF anexo.

### Fluxo do usuário

1. Home admin → novo bloco "CPP" com dois cards (DEJEM, DELEGADA).
2. Clicar em um card → lista dos CPPs daquele grupo, com botão "Novo CPP".
3. Formulário (criar/editar): nome (ex.: "Operações"), hora início, hora fim, upload de PDF.
4. Lista mostra nome, horário formatado ("Operações — 14h00 às 22h00"), botão visualizar PDF (usa `PdfInlineViewer` já existente), botão editar, botão excluir (com confirmação).

### Modelagem

Migração criando tabela `cpp_itens`:
- `grupo` (`'DEJEM' | 'DELEGADA'`)
- `nome` (text)
- `hora_inicio`, `hora_fim` (time)
- `pdf_path` (text — path no bucket)
- `criado_por` (uuid → auth.users)
- `criado_em`, `atualizado_em`
- RLS: só administradores leem/escrevem (`has_role(auth.uid(),'administrador')`).
- GRANT authenticated + service_role; trigger de `updated_at`.

Novo bucket privado **`cpp_pdfs`** (armazenamento dos PDFs) com policies restritas a administradores. Leitura via URL assinada (mesmo padrão de `escalas`).

### Server functions (`src/lib/cpp.functions.ts`)

Todas com `requireSupabaseAuth` + checagem `has_role('administrador')`:
- `listarCpps({ grupo })`
- `criarCpp({ grupo, nome, hora_inicio, hora_fim, pdf_base64, pdf_nome })` — grava PDF no bucket via `supabaseAdmin` importado dentro do handler.
- `atualizarCpp({ id, ...campos, pdf_base64? })` — substitui PDF se enviado.
- `excluirCpp({ id })` — remove linha e apaga arquivo do bucket.
- `obterCppPdfUrl({ id })` — retorna URL assinada (10 min).

### Rotas / UI

- `src/routes/_authenticated/admin/cpp.index.tsx` — landing com dois cards grandes (DEJEM, DELEGADA), no mesmo estilo dos blocos atuais da home admin.
- `src/routes/_authenticated/admin/cpp.$grupo.tsx` — lista + diálogo de criar/editar + diálogo de visualização de PDF.
- Adicionar bloco "CPP" na home admin (`admin/index.tsx`) apontando para `/admin/cpp`.

### Detalhes técnicos

- Upload: converter File → base64 no cliente, enviar para server function (mesmo padrão já usado para escalas).
- Visualizador: reutilizar `PdfInlineViewer` dentro de um `Dialog`.
- Validação: nome obrigatório (máx 80), horários obrigatórios, PDF obrigatório na criação (opcional na edição).
- Sem alterações no fluxo do usuário comum — recurso 100% administrativo.
