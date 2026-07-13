# Painel Administrativo Portal DJEM/Delegada

Reescrita completa do módulo `/admin` para consulta somente-leitura, com filtros, exportação e auditoria de acessos. Preparado para futura camada de gráficos e indicadores.

## Escopo e princípios

- Acesso exclusivo ao perfil `administrador` (validado no `beforeLoad` do layout e reforçado nas server functions).
- Somente consulta e download. Sem editar, excluir ou aprovar.
- Toda leitura de banco passa por server functions com verificação de papel antes de qualquer query.
- Toda ação sensível (abrir detalhes, baixar PDF, baixar escala, exportar) gera registro de auditoria.

## Estrutura de rotas

```text
src/routes/_authenticated/admin/
  route.tsx            → layout + guarda de admin (mantém)
  index.tsx            → Dashboard (cartões)
  relatorios.tsx       → Tabela com filtros/ordenação/paginação/exportação
  relatorios.$id.tsx   → Página de detalhes completa (nova rota)
  relatorios.$id.imprimir.tsx → Versão printer-friendly (nova rota)
  usuarios.tsx         → mantém (já existe)
```

Removeremos a rota `pesquisar.tsx` (a busca vive dentro de `relatorios.tsx`) e trocaremos por um link direto.

## Dashboard (`/admin`)

Cartões numéricos, todos calculados numa única server function `getAdminStats`:

- Relatórios enviados hoje
- Relatórios da semana (últimos 7 dias)
- Relatórios do mês corrente
- Total geral
- Total DJEM
- Total Atividade Delegada

Abaixo dos cartões, lista dos 5 últimos recebidos com botão para abrir detalhes.

Layout preparado para receber blocos de gráficos na próxima fase (grid com espaço reservado e componentes `<StatCard>` reutilizáveis em `src/components/admin/`).

## Tabela de Relatórios (`/admin/relatorios`)

Colunas: Código, Nº Escala, Tipo, Data serviço, OPM, Responsável (chefe de escala), Hora envio, Ações.

Filtros recolhíveis (`Collapsible`) com busca em tempo real (debounce 300 ms):

- Texto livre (código, nº escala, nome, RE, OPM, livro ID)
- Tipo de serviço (DJEM/DELEGADA/Todos)
- Data inicial e final (data do serviço)
- Período rápido: Hoje, 7 dias, 30 dias, Mês atual, Ano atual, Personalizado
- Ano e Mês (selects)

Ordenação clicável no cabeçalho: mais recentes, mais antigos, número da escala, responsável, data.

Paginação server-side: 20 por padrão, opções 50/100/200. Componente `Pagination` do shadcn.

Ações por linha: abrir detalhes, baixar PDF, baixar escala assinada (quando existir).

Estados: skeleton loader durante consulta, mensagem amigável "Nenhum relatório encontrado" com dica de ajustar filtros.

## Detalhes do Relatório (`/admin/relatorios/$id`)

Página completa (não modal) com seções em `Card`s:

- Identificação (código, tipo, nº escala, OPM, data, horários)
- Efetivo (oficiais, praças, total, viaturas 4/2 rodas)
- Equipe (tabela com posto, RE, nome, telefone)
- Histórico (texto)
- Observações (texto)
- Distribuição (tabela viatura/equipe/local)
- Responsáveis (chefe de escala, coordenador)
- Anexos

Bloco de anexos com 4 botões: Visualizar Relatório, Visualizar Escala Assinada, Baixar Relatório, Baixar Escala Assinada. "Visualizar" abre iframe embutido; "Baixar" abre a URL assinada.

Botão adicional: **Imprimir Relatório** → abre `/admin/relatorios/$id/imprimir` em nova aba, que renderiza layout limpo (sem sidebar) e dispara `window.print()` automaticamente.

## Exportação

Botão "Exportar" na página de relatórios com menu:

- PDF (lista consolidada — server function gera com `pdf-lib`)
- Excel (`.xlsx` via biblioteca `xlsx` no cliente)
- CSV (gerado no cliente)

Exporta exatamente os resultados filtrados na visualização corrente (respeita filtros, ignora paginação; limite de 5000 linhas com aviso).

## Auditoria

Nova tabela `admin_auditoria` para registrar cada ação sensível:

- `admin_id` (usuário que executou)
- `acao` (enum: `visualizar_lista`, `visualizar_detalhes`, `baixar_relatorio_pdf`, `baixar_escala_assinada`, `visualizar_pdf`, `visualizar_escala`, `imprimir`, `exportar_pdf`, `exportar_excel`, `exportar_csv`)
- `relatorio_id` (opcional)
- `metadata` (jsonb — filtros usados, formato exportação, etc.)
- `ip`, `user_agent`
- `criado_em`

Registro feito pelas próprias server functions (`getRelatorioAdmin`, `getRelatorioPdfAdmin`, `getEscalaPdfAdmin`, `listRelatoriosAdmin`, `exportRelatorios`) — o cliente não escreve na tabela. RLS: apenas `service_role` grava; leitura só para `administrador`.

## Segurança

- Layout `route.tsx` já bloqueia acesso não-admin — mantém.
- Toda server function nova inclui `requireSupabaseAuth` + `assertAdmin(userId)` (helper já existe em `admin.functions.ts`).
- URLs assinadas do storage expiram em 5 minutos.
- Rota `/imprimir` também protegida (fica sob `_authenticated/admin`).

## Preparação para próxima fase

- Cartões viram componentes `<StatCard>` reutilizáveis.
- Server function `getAdminStats` retorna estrutura extensível; adicionar séries temporais depois é só acrescentar campos.
- Diretório `src/components/admin/` criado para abrigar futuros gráficos (`RelatoriosPorPeriodoChart`, `RelatoriosPorOpmChart`, etc.) sem tocar nas telas de consulta.

---

## Detalhes técnicos

**Migração 1 — Tabela de auditoria**

```sql
CREATE TABLE public.admin_auditoria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  acao text NOT NULL,
  relatorio_id uuid REFERENCES public.relatorios(id) ON DELETE SET NULL,
  metadata jsonb,
  ip text,
  user_agent text,
  criado_em timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.admin_auditoria TO authenticated;
GRANT ALL ON public.admin_auditoria TO service_role;
ALTER TABLE public.admin_auditoria ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin lê auditoria"
  ON public.admin_auditoria FOR SELECT TO authenticated
  USING (private.has_role(auth.uid(), 'administrador'::public.app_role));
CREATE INDEX ON public.admin_auditoria (criado_em DESC);
CREATE INDEX ON public.admin_auditoria (admin_id, criado_em DESC);
CREATE INDEX ON public.admin_auditoria (relatorio_id);
```

**Server functions novas em `src/lib/admin.functions.ts`**

- `getAdminStats()` — retorna os 6 contadores + últimos 5.
- `listRelatoriosAdmin(filters, sort, page, pageSize)` — server-side, retorna `{ rows, total, page, pageSize }`. Registra `visualizar_lista` só uma vez a cada 60 s por admin (evita ruído).
- `getRelatorioAdmin(id)` — já existe, adicionar log `visualizar_detalhes`.
- `getRelatorioPdfAdmin(id)` — já existe, adicionar log `baixar_relatorio_pdf` ou `visualizar_pdf` conforme parâmetro `intent`.
- `getEscalaPdfAdmin(path, relatorioId)` — adicionar `relatorio_id` no input e log `baixar_escala_assinada` / `visualizar_escala`.
- `exportRelatoriosAdmin(filters, formato)` — retorna dataset serializado + registra log correspondente. PDF gerado no servidor; XLSX/CSV são gerados no cliente a partir do dataset devolvido.
- `logAdminAction(...)` — helper interno usado por todas as outras.

**Componentes novos em `src/components/admin/`**

- `stat-card.tsx`, `relatorios-filters.tsx`, `relatorios-table.tsx`, `pagination-controls.tsx`, `export-menu.tsx`, `secao-detalhes.tsx`.

**Dependência a instalar**: `xlsx` (para exportação Excel no cliente).

**Impressão**: rota `relatorios.$id.imprimir.tsx` renderiza com `useEffect(() => window.print(), [])` e CSS `@media print` no `src/styles.css` para esconder navegação.
