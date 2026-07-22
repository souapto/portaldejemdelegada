## Objetivo
Permitir que administradores criem novos usuários administradores e gerenciem (promover/rebaixar/excluir) usuários existentes pelo painel `/admin/usuarios`.

## Escopo
Somente administradores autenticados podem executar essas ações. Todas as operações passam por `requireSupabaseAuth` + `assertAdmin` e são registradas em `admin_auditoria`.

## Backend (`src/lib/admin.functions.ts`)
Novas server functions:

1. **`criarUsuarioAdmin`** — cria conta via `supabaseAdmin.auth.admin.createUser` (email + senha, `email_confirm: true`), grava `profiles` (nome, RE, posto, unidade) e insere role `administrador` em `user_roles`. Valida com Zod.
2. **`promoverParaAdmin`** — insere role `administrador` para um `user_id` existente (idempotente).
3. **`revogarAdmin`** — remove role `administrador` do `user_id`. Bloqueia auto-revogação e revogação do último administrador restante.
4. **`excluirUsuarioAdmin`** — chama `supabaseAdmin.auth.admin.deleteUser` (cascata remove `profiles`/`user_roles` via FK). Bloqueia auto-exclusão e exclusão do último administrador.
5. **`resetarSenhaUsuario`** — atualiza senha via `auth.admin.updateUserById` (senha gerada retornada ao admin uma única vez).

Todas registram entrada em `admin_auditoria` com nova ação (`criar_usuario`, `promover_admin`, `revogar_admin`, `excluir_usuario`, `resetar_senha`) — adicionar tipos ao union `AdminAcao`.

## Migração
Nenhuma alteração de schema é necessária (tabelas `profiles`/`user_roles` e enum `app_role` já existem; trigger `handle_new_user` já popula `profiles` para signups). A criação via Admin API dispara o mesmo trigger — apenas sobrescrevemos a role para `administrador` depois.

## UI (`src/routes/_authenticated/admin/usuarios.tsx`)
- Botão **"Novo administrador"** no cabeçalho abrindo `Dialog` com formulário (email, senha, nome, RE, posto/graduação — `Select` com hierarquia PMESP, unidade).
- Na coluna "Ações" de cada linha da tabela: menu (`DropdownMenu`) com:
  - **Promover a admin** (se não for admin)
  - **Revogar admin** (se for admin) — com confirmação
  - **Redefinir senha** — abre diálogo mostrando a nova senha gerada (com botão copiar)
  - **Excluir usuário** — `AlertDialog` de confirmação
- Toasts de sucesso/erro via `sonner`; `queryClient.invalidateQueries(["admin-usuarios"])` após cada mutação.
- Desabilitar ações destrutivas no próprio usuário logado.

## Segurança
- Server-side: `assertAdmin` em todas as fns.
- Bloqueio do "último administrador" para evitar lockout.
- Auto-ações destrutivas bloqueadas.
- Auditoria completa com IP/User-Agent (já implementada em `logAdminAction`).
