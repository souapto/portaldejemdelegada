## Alterar botão "Voltar ao portal" para "Voltar" no painel admin

### Problema
Atualmente o menu lateral do painel administrativo exibe um item **"Voltar ao portal"** que redireciona o administrador para a área do policial (`/app`). O usuário quer apenas um botão de **navegação voltar** dentro do próprio painel admin, para retornar à página anterior do sistema administrativo.

### O que será feito

1. **Substituir o link "Voltar ao portal" por um botão "Voltar"** em `src/components/portal-shell.tsx`:
   - Usar `useNavigate` para executar `history.back()` (ou `navigate({ to: ".." })` quando apropriado).
   - Manter o ícone `ArrowLeft` e o rótulo **"Voltar"**.
   - A ação voltará à página anterior do histórico de navegação dentro do painel admin.

2. **Garantir a funcionalidade no mobile**:
   - Adicionar um botão de voltar no cabeçalho do painel admin (`header` do `PortalShell`), visível apenas em telas pequenas, ao lado do `SidebarTrigger`.
   - Isso evita que o admin fique sem opção de voltar quando a sidebar está recolhida.

3. **Não afetar o portal do policial**:
   - A área `/app` continua com seu próprio shell e sem o botão de voltar admin.
   - A alteração é aplicada apenas ao contexto `/admin` através do `PortalShell` compartilhado, mas condicionada a estarem na rota `/admin`.

### Arquivos envolvidos
- `src/components/portal-shell.tsx` — menu lateral e cabeçalho.
- `src/routes/_authenticated/admin/route.tsx` — confirmação de que o layout admin usa o `PortalShell` (não precisa de alteração, apenas verificação).

### Resultado esperado
- O admin clica em **"Voltar"** e retorna à página anterior do painel admin (ex: de `/admin/relatorios/123` para `/admin/relatorios`).
- No celular, o botão de voltar aparece no topo, mantendo a usabilidade.
- O link para `/app` é removido do menu lateral admin.