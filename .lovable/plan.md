
# Plano: Segurança + Bugs + Modernização do Layout

## Parte 1 — Correções de Segurança (prioridade máxima)

### 1.1 CRÍTICO: Relatórios públicos para todo o mundo
A política **"Consulta pública de relatório por protocolo"** na tabela `relatorios` está com `USING (true)` para `anon` e `authenticated`. Isso significa que **qualquer pessoa na internet pode ler TODOS os relatórios**, incluindo nomes, RE, telefones, dados operacionais.

**Correção:** substituir por uma função `SECURITY DEFINER` `buscar_relatorio_por_protocolo(_protocolo text)` que retorna 1 único relatório apenas quando o protocolo bate exatamente. Remover a policy `USING (true)` e conceder `EXECUTE` da função a `anon`. Assim a consulta pública continua funcionando (quem tem o protocolo consulta), mas ninguém consegue listar todos.

### 1.2 Upload público no bucket `escalas_assinadas`
Política atual permite `anon` fazer INSERT em qualquer arquivo dentro de `public/`. Restringir INSERT apenas a `authenticated` e validar `owner = auth.uid()`.

### 1.3 SECURITY DEFINER functions expostas
Revogar `EXECUTE ... FROM PUBLIC` das funções administrativas (`admin_estatisticas_*`, `admin_contagem_*`, `admin_limpar_logs_antigos`) e conceder somente para `authenticated` (a checagem `has_role` interna já bloqueia não-admins, mas a exposição a `anon` é desnecessária).

### 1.4 Extensão `pg_trgm` em `public`
Warning informativo — mover para schema `extensions` é opcional/arriscado em produção. **Recomendo ignorar** (não altera segurança prática).

### 1.5 Ativar Leaked Password Protection (HIBP)
Ligar via `configure_auth` para bloquear senhas vazadas em cadastros.

---

## Parte 2 — Bugs identificados

1. **Escalas — reset do input em falha:** hoje `ref.current.value = ""` só limpa quando `fail === 0`. Se um arquivo falhar, o input fica travado com os anteriores selecionados — corrigir para sempre limpar após o batch.
2. **Escalas — grupo obrigatório sem feedback claro:** ao tentar upload de DEJEM sem selecionar pasta, hoje só desabilita o dropzone. Adicionar toast explicativo.
3. **Notificações — sem policy de INSERT:** trigger `notificar_novo_relatorio` funciona porque é SECURITY DEFINER, mas falta validar `destinatario_role` para evitar entrega errada. Adicionar CHECK ou trigger de validação.
4. **Rotas duplicadas de `/`:** verificar se `src/routes/index.tsx` e `_authenticated/index.tsx` coexistem (risco descrito nos padrões TanStack).
5. **Card "Último envio por grupo":** ordenar grupos por nome quando datas empatam (hoje ordem indefinida).

---

## Parte 3 — Modernização de Layout (foco em usabilidade)

### 3.1 Design system unificado
- Definir paleta institucional em `src/styles.css` (tokens semânticos: `--primary` azul PMESP, `--accent` dourado, superfícies com leve elevação).
- Tipografia: fonte display para títulos + Inter para corpo.
- Modo escuro coerente (já existe base, mas revisar contraste em cards).

### 3.2 Experiência do USUÁRIO comum
- **Dashboard inicial simplificado:** 3 grandes cards de ação — "Novo Relatório", "Meus Relatórios", "Consultar Escala" — com ícones grandes, sem menus escondidos.
- **Wizard de novo relatório em passos:** 1) Tipo de serviço, 2) Data/OPM, 3) Efetivo/Viaturas, 4) Equipe, 5) Histórico + anexos, 6) Revisão. Barra de progresso no topo.
- **Auto-save de rascunho** em `localStorage` para não perder dados se recarregar.
- **Chips visuais** para seleção de tipo (DEJEM/DELEGADA) com ícone grande em vez de dropdown.
- **Toast persistente** ao enviar mostrando o protocolo + botão "Copiar" e "Ver PDF".

### 3.3 Experiência do ADMIN
- **Sidebar fixa** (colapsável no mobile) com seções: Dashboard, Relatórios, Escalas, Grupos, Usuários, Estatísticas, Logs.
- **Dashboard admin com KPIs:** total do mês, DEJEM vs DELEGADA, top 5 OPM, gráfico de barras por mês (Recharts).
- **Página de Escalas reorganizada em abas:** "Enviar" | "Disponíveis" | "Últimos envios por pasta". Reduz scroll infinito.
- **Tabela de relatórios com filtros persistentes** (URL search params) — data, tipo, OPM, status; export CSV/XLSX.
- **Ações em lote** (aprovar/arquivar múltiplos relatórios).
- **Badges de status coloridas** consistentes em todo o app.

### 3.4 Componentes globais
- Header com breadcrumbs em todas as páginas internas.
- Command palette (⌘K) para navegação rápida do admin.
- Empty states ilustrados (nada de "Nenhum dado" seco).
- Skeleton loaders em vez de spinners nas tabelas.
- Feedback tátil: toasts padronizados (sucesso verde, erro vermelho, info azul).

### 3.5 Mobile-first
- Tabelas viram cards em telas <768px.
- Bottom navigation para usuário comum no mobile (Início / Novo / Meus / Perfil).
- Botões com área de toque mínima 44px.

---

## Ordem sugerida de execução
1. **Segurança primeiro** (itens 1.1 a 1.3 + 1.5) — 1 migration + `configure_auth`.
2. **Bugs 2.1 a 2.5** — pequenos ajustes pontuais.
3. **Modernização em fases:**
   - Fase A: design system + dashboard usuário + wizard novo relatório.
   - Fase B: sidebar admin + dashboard KPIs + página escalas em abas.
   - Fase C: filtros persistentes, ações em lote, command palette, mobile refinements.

---

**Quer que eu implemente tudo de uma vez, ou prefere começar por uma parte específica (ex.: só segurança agora, layout depois)?**
