Reformulação visual total do painel administrativo no estilo Card Grid + Slate & Steel + Sora/Manrope.

## Direção visual aprovada

- **Paleta:** Slate & Steel — cinzas frios com azul acinzentado (#2d3748, #4a5568, #718096, #a0aec0).
- **Tipografia:** Sora para títulos e Manrope para corpo (carregar via Google Fonts no __root.tsx).
- **Layout:** Card Grid — cards uniformes, escaneáveis, com hierarquia clara, sombras suaves e micro-interações.

## O que será alterado

1. **Fontes globais**
   - Adicionar `Sora` e `Manrope` ao `<head>` de `src/routes/__root.tsx`.
   - Criar tokens opcionais `--font-admin-display` e `--font-admin-body` em `src/styles.css` para isolar a nova tipografia do painel admin sem quebrar o fluxo público.

2. **Componentes administrativos compartilhados**
   - `src/components/admin/admin-quick-nav.tsx`: repaginar os atalhos em cards uniformes com iconografia maior, bordas sutis, hover elegante e cores derivadas de Slate & Steel.
   - `src/components/admin/stat-card.tsx`: novo visual flat/minimalista com indicador de tendência, tipografia Sora nos valores e contraste mais refinado.

3. **Páginas do painel admin (apenas visual/estrutura, sem mudar regras de negócio)**
   - `src/routes/_authenticated/admin/index.tsx` — dashboard com card grid de KPIs, atalhos, últimos relatórios e gráficos em cards coesos.
   - `src/routes/_authenticated/admin/escalas.tsx` — upload, filtros e tabela dentro de cards consistentes; abas com visual limpo.
   - `src/routes/_authenticated/admin/relatorios.index.tsx` — barra de filtros, tabela, paginação e ações em cards padronizados.
   - `src/routes/_authenticated/admin/relatorios.$id.tsx` — detalhe do relatório com header em card e ações em card grid.
   - `src/routes/_authenticated/admin/cpp.index.tsx` e `cpp.$grupo.tsx` — seleção de grupos e CRUD de CPPs com cards uniformes.
   - `src/routes/_authenticated/admin/estatisticas.tsx` — reorganização dos gráficos em cards de grid.
   - `src/routes/_authenticated/admin/usuarios.tsx`, `dejem-subtipos.tsx`, `escala-grupos.tsx` — tabelas e formulários dentro de cards padronizados.

4. **Tokens e utilitários CSS**
   - Adicionar utilitários `--shadow-admin-card`, `--shadow-admin-hover` e classes como `.admin-card`, `.admin-section-title` em `src/styles.css` para manter consistência sem hardcode de cores.

## Não será alterado

- Lógica de server functions, schemas, RLS, banco de dados ou permissões.
- Fluxo público de preenchimento de relatórios (`/novo-relatorio`).
- Componentes de formulário shadcn (`button`, `input`, `table`, etc.) — apenas seu uso no admin será ajustado com classes adicionais.

## Validação

- `bunx tsgo --noEmit` para garantir que não haja erros de tipo.
- Verificar visualmente no preview as telas: `/admin`, `/admin/escalas`, `/admin/relatorios`, `/admin/cpp` e `/admin/estatisticas`.