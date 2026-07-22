## Objetivo
Dar ao policial acesso aos PDFs de CPP (DEJEM/DELEGADA) durante o preenchimento do relatório, e usar a escolha para pré-preencher automaticamente o campo "Local de Emprego" na Etapa 6.

## Fluxo de uso
1. A partir da Etapa 1 (após entrar no formulário), aparece no topo um botão **"CPP"** fixo, visível em todas as etapas.
2. Ao clicar, abre um diálogo com dois passos:
   - Passo A: escolher grupo — **DEJEM** ou **DELEGADA**.
   - Passo B: lista de CPPs cadastrados (nome + horário), ordenada por hora de início.
3. Ao selecionar um CPP:
   - Abre o PDF em visualização inline (mesmo `PdfInlineViewer` já usado).
   - Botão **"Baixar PDF"** disponível.
   - Botão **"Usar este CPP"** que confirma a escolha, fecha o diálogo e:
     - Grava o nome do CPP escolhido no estado do formulário.
     - Preenche o campo `local_emprego` de **todos os integrantes já adicionados** na Etapa 6 com o nome do CPP.
     - Passa a ser o valor **padrão** de `local_emprego` para novos integrantes adicionados depois.
4. Se o usuário **não** clicar em nenhum CPP, a Etapa 6 continua funcionando como hoje (preenchimento manual, incluindo a opção "Outro").
5. O usuário pode trocar de CPP a qualquer momento (reabrir o botão e escolher outro) — o novo valor sobrescreve `local_emprego` dos integrantes.
6. O usuário pode editar manualmente `local_emprego` de um integrante específico mesmo após ter escolhido um CPP (a escolha só define o padrão/preenchimento em massa, sem travar o campo).

## Mudanças técnicas

### Backend (servidor)
Arquivo: `src/lib/cpp.functions.ts`
- As funções atuais (`listarCpps`, `obterCppPdfUrl`, etc.) exigem admin — não servem para o usuário público do formulário.
- Adicionar duas novas server functions **públicas** (sem `requireSupabaseAuth`, sem `assertAdmin`), usando o cliente publishable do servidor:
  - `listarCppsPublico({ grupo })` → retorna `[{ id, nome, hora_inicio, hora_fim, tamanho_bytes }]` (sem `pdf_path`).
  - `obterCppPdfUrlPublico({ id })` → retorna `{ url, nome }` via `createSignedUrl` (usa `supabaseAdmin` internamente só para assinar a URL do bucket privado; nada sensível é exposto).
- Nenhuma alteração no schema/RLS: a tabela `cpp_itens` continua acessível só via server function; a URL assinada expira em 10 min como já é hoje.

### Formulário / UI
Arquivo: `src/routes/novo-relatorio/index.tsx`
- Adicionar estado local `cppEscolhido: { id, nome, grupo } | null` (persistido junto com o rascunho local, mesma chave `STORAGE_KEY`).
- Renderizar um novo componente `<CppButton />` no cabeçalho do formulário, visível a partir da Etapa 1 (>= step 1), em todas as etapas seguintes.
- Ao confirmar um CPP:
  - `setCppEscolhido(...)`.
  - Fazer `form.setValue("equipe", equipe.map(m => ({ ...m, local_emprego: nomeDoCpp })))` para preencher os já existentes.
  - Passar `cppEscolhido?.nome` como prop `defaultLocalEmprego` para `EquipeStep`.

Novo arquivo: `src/components/relatorio/cpp-picker.tsx`
- Componente autônomo com o botão fixo + `Dialog` de 2 passos + `PdfInlineViewer` + botões "Baixar" e "Usar este CPP".
- Usa `useQuery` com `listarCppsPublico` (cacheado por grupo).
- Recebe callback `onEscolher(cpp)` e `atual` (para destacar o CPP atualmente selecionado).

Arquivo: `src/components/relatorio/dynamic-tables.tsx`
- `EquipeStep` recebe nova prop opcional `defaultLocalEmprego?: string`.
- Ao adicionar um novo integrante, usa esse valor como `local_emprego` inicial (em vez de `""`).
- Nenhuma mudança na UI de edição — o campo continua editável, com as opções atuais (CPP-1..CPP-10, Outro).

### Persistência de rascunho
- Incluir `cppEscolhido` no objeto serializado em `localStorage` (`STORAGE_KEY`) e no rascunho salvo no Supabase (`relatorio_rascunhos.dados` — já é JSON livre, não requer migration).
- Ao recuperar rascunho, restaurar `cppEscolhido` para manter o botão do topo indicando o CPP em uso.

## Fora do escopo (não muda)
- Painel admin de CPP (`/admin/cpp/...`) permanece exatamente como está.
- Estrutura do banco, RLS e bucket `cpp_pdfs` — nenhuma migration.
- Regras de validação da Etapa 6 — `local_emprego` continua obrigatório por integrante como hoje.
