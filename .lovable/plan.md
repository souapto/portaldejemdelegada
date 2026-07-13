
# Redesign do Painel Administrativo

Objetivo: transformar o `/admin` num painel **profissional, moderno e 100% responsivo** (mobile + desktop), mantendo toda a funcionalidade já implementada (dashboard, relatórios, detalhes, exportação, auditoria).

## Direção visual

- **Estética**: dashboard institucional sério (referência: Linear/Vercel/Notion admin) — superfícies limpas, tipografia forte, hierarquia clara, densidade controlada.
- **Tokens de design** (definidos em `src/styles.css`, sem cores hardcoded):
  - Paleta institucional escura opcional + tema claro por padrão
  - Cor primária DJEM (azul institucional) + accent para métricas
  - `--gradient-primary`, `--shadow-elegant`, `--radius` consistentes
- **Tipografia**: par distinto (heading display + body sans) — nada de Inter puro.
- **Motion**: framer-motion sutil (fade/slide nos cards, stagger na tabela).

## Layout responsivo

### Shell do admin
- **Sidebar colapsável** (`shadcn/ui sidebar`) no desktop com ícones + labels; em mobile vira `Sheet` (drawer) acionado por botão no header.
- **Header sticky** com: trigger da sidebar, breadcrumb, busca global, avatar do admin.
- Navegação: Dashboard · Relatórios · Auditoria (futuro) · Sair.

### Dashboard (`/admin`)
- Grid de stat cards: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6`
- Cada card: ícone colorido, número grande, label, mini-trend (placeholder para gráfico futuro).
- Seção "Últimos relatórios" com lista em cards no mobile e tabela compacta no desktop.
- 4 slots reservados para gráficos futuros (skeleton com badge "Em breve").

### Relatórios (`/admin/relatorios`)
- **Desktop**: tabela densa com colunas ordenáveis, filtros num painel lateral recolhível.
- **Mobile**: cards empilhados (um relatório por card) com ações em menu `DropdownMenu`; filtros dentro de `Sheet` acionado por botão "Filtros".
- Paginação com controles touch-friendly (botões 44px+).
- Padrão responsivo obrigatório: `grid-cols-[minmax(0,1fr)_auto]` + `min-w-0` + `truncate` (conforme diretriz do projeto).

### Detalhes (`/admin/relatorios/$id`)
- Layout em 2 colunas no desktop (`lg:grid-cols-3`: conteúdo 2fr + sidebar de ações 1fr).
- Mobile: coluna única, ações fixas em barra inferior (`sticky bottom-0`).
- Tabs para "Relatório PDF" / "Escala assinada" com iframe altura adaptativa (`h-[60vh] lg:h-[75vh]`).
- Seções em `Card` com ícones e separadores claros.

### Impressão
- Manter rota `/imprimir` com `@media print` — esconder chrome, otimizar para A4.

## Componentes a criar/refinar

Em `src/components/admin/`:
- `admin-shell.tsx` — layout wrapper (sidebar + header + outlet)
- `admin-sidebar.tsx` — navegação principal com `useRouterState` para ativo
- `admin-header.tsx` — sticky com trigger + breadcrumb
- `stat-card.tsx` — refinado com variantes (default/primary/success/warning)
- `relatorios-table.tsx` — desktop
- `relatorios-mobile-list.tsx` — cards para mobile (usar `useMediaQuery` ou classes responsivas)
- `relatorios-filters.tsx` — funciona em Sheet (mobile) e painel (desktop)
- `secao-detalhes.tsx` — card padronizado com ícone + título + conteúdo
- `empty-state.tsx` — estados vazios amigáveis
- `loading-skeleton.tsx` — skeletons consistentes

## Design tokens (src/styles.css)

Adicionar/ajustar:
- Paleta institucional (primary, accent, muted, destructive) em oklch
- `--gradient-primary`, `--gradient-subtle`
- `--shadow-card`, `--shadow-elegant`, `--shadow-glow`
- Font family via `<link>` no `__root.tsx` + `--font-display`, `--font-sans` no `@theme`

## Fora do escopo

- Nenhuma mudança de lógica de negócio (server functions, RLS, auditoria mantidos).
- Nenhuma nova rota funcional; apenas visual/UX.
- Sem alteração nos fluxos do policial (`/novo-relatorio`, etc.).

## Detalhes técnicos

- Tailwind v4 (tokens no `@theme` de `src/styles.css`).
- shadcn/ui components existentes + `sidebar`, `sheet`, `tabs`, `dropdown-menu`, `skeleton`.
- framer-motion já disponível — usar com moderação.
- Fontes via `<link>` no head do `__root.tsx` (nunca `@import` remoto no CSS).
- Zero cores hardcoded (`text-white`, `bg-[#...]`) — só tokens semânticos.
- Respeitar diretriz responsiva: `grid-cols-[minmax(0,1fr)_auto]` + `min-w-0` + `shrink-0` + `truncate`.
