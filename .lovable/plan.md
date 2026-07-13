
# Portal DJEM/Delegada — Fase 1 (Estrutura Base)

Escopo desta fase: autenticação, banco de dados, segurança (RLS), layout institucional com sidebar, e navegação por perfil. **Não** serão criados o formulário do relatório, geração de PDF nem upload de arquivos — apenas as páginas-esqueleto que os hospedarão depois.

## 1. Backend (Lovable Cloud / Supabase)

Habilitar Lovable Cloud e criar via migração:

### Enum e tabela de perfis/roles
- Enum `app_role` com valores `usuario`, `administrador`.
- Tabela `user_roles (id, user_id → auth.users, role app_role, unique(user_id, role))`.
- Função `has_role(_user_id, _role)` SECURITY DEFINER (padrão anti-recursão).
- Tabela `profiles (id → auth.users, nome, re, posto_graduacao, perfil app_role, unidade, criado_em)`.
  - Campo `perfil` mantido no profile por ser dado descritivo do policial (a autorização real usa `user_roles` + `has_role`).
- Trigger `handle_new_user` em `auth.users` para criar `profiles` e `user_roles` (default `usuario`) no signup, lendo `raw_user_meta_data` (nome, re, posto_graduacao, unidade).

### Tabelas de domínio
- `relatorios` — todos os campos listados no pedido; `codigo_relatorio` gerado por default (ex.: `REL-` + sequência/ano) via sequence + trigger; `usuario_id` = `auth.uid()`.
- `equipe (id, relatorio_id → relatorios ON DELETE CASCADE, posto_graduacao, re, nome, telefone)`.
- `distribuicao (id, relatorio_id → ..., viatura, equipe, local)`.
- `anexos (id, relatorio_id → ..., tipo_arquivo, caminho_storage, criado_em)` — tabela criada agora, uso na próxima fase.

### GRANTs e RLS
Para cada tabela pública: `GRANT SELECT, INSERT, UPDATE, DELETE ... TO authenticated; GRANT ALL ... TO service_role;` e `ENABLE ROW LEVEL SECURITY`.

Políticas:
- `profiles`: usuário lê/atualiza o próprio; admin lê todos (`has_role(auth.uid(),'administrador')`).
- `user_roles`: SELECT próprio + admin lê todos; INSERT/UPDATE/DELETE apenas admin.
- `relatorios`: SELECT/INSERT/UPDATE/DELETE onde `usuario_id = auth.uid()`; SELECT adicional para admin em tudo. (Sem update/delete para admin — apenas consulta.)
- `equipe`, `distribuicao`, `anexos`: acesso via join — usuário lê/escreve quando é dono do `relatorio_id` pai; admin lê todos. Uso de subquery `EXISTS (SELECT 1 FROM relatorios r WHERE r.id = relatorio_id AND (r.usuario_id = auth.uid() OR has_role(auth.uid(),'administrador')))`.

### Storage
Criar buckets **privados** `relatorios_pdf` e `escalas_assinadas` com políticas:
- Usuário lê/insere objetos cujo prefixo do caminho seja `auth.uid()/...`.
- Admin lê tudo.
(Nada é enviado nesta fase — apenas os buckets e policies ficam prontos.)

## 2. Frontend

### Autenticação
- Página pública `/auth` com abas Login e Cadastro (email/senha).
  - Cadastro coleta: nome, RE, posto/graduação, unidade (grava em `raw_user_meta_data` para o trigger consumir).
  - `emailRedirectTo: window.location.origin`.
- Após login, redirect por perfil consultando `user_roles`:
  - `administrador` → `/admin`
  - `usuario` → `/app`
- `onAuthStateChange` no `__root.tsx` para invalidar router/query.
- Sign-out limpa cache e redireciona para `/auth`.

### Rotas (TanStack Router — `src/routes/`)
```
__root.tsx                          (shell + providers)
index.tsx                           (redireciona conforme sessão/perfil)
auth.tsx                            (login/cadastro — público)
_authenticated/route.tsx            (gate managed do integration)
_authenticated/app/route.tsx        (layout usuário: sidebar + header)
_authenticated/app/index.tsx        (dashboard usuário — boas-vindas)
_authenticated/app/novo-relatorio.tsx   (placeholder “em breve”)
_authenticated/app/meus-relatorios.tsx  (placeholder — lista vazia)
_authenticated/admin/route.tsx      (layout admin + guarda de role)
_authenticated/admin/index.tsx      (dashboard admin)
_authenticated/admin/relatorios.tsx (placeholder)
_authenticated/admin/pesquisar.tsx  (placeholder)
_authenticated/admin/usuarios.tsx   (placeholder)
```
Guarda de admin: `beforeLoad` chama server fn `requireAdmin` (usa `requireSupabaseAuth` + `has_role`) e redireciona para `/app` se não for admin.

### Layout (shadcn)
- Tema claro institucional; tokens ajustados em `src/styles.css` (azul-marinho institucional como primary, neutros em cinza).
- `SidebarProvider` + `AppSidebar` distinto por perfil:
  - Usuário: Novo Relatório, Meus Relatórios.
  - Admin: Relatórios Recebidos, Pesquisar, Usuários.
- Header fixo com título **Portal DJEM/Delegada**, `SidebarTrigger`, nome do usuário, badge de perfil e botão Sair.
- Totalmente responsivo (sidebar colapsa em mobile — offcanvas).

### Metadata
Atualizar `head()` do `__root.tsx`: title “Portal DJEM/Delegada”, description institucional, og/twitter equivalentes.

## 3. Verificação final
- Migração aplicada; conferir tabelas, enum, trigger, RLS e policies.
- Testar signup → profile e role criados; login redireciona por perfil.
- Usuário só vê os próprios `relatorios` (validar via query manual); admin vê todos.
- Rotas admin bloqueadas para `usuario`.
- Layout responsivo em mobile e desktop.

## Fora do escopo (próximas fases)
Formulário completo do relatório, upload para os buckets, geração do PDF oficial, telas de listagem/pesquisa reais e detalhes de relatório.
