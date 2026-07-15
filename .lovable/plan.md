# Redesign profissional do Painel do Administrador

Análise das telas atuais (`/admin`, `/admin/relatorios`, `/admin/escalas`, `/admin/estatisticas`, `/admin/usuarios`) e o que um designer sênior mudaria — organizado por prioridade de impacto.

---

## Diagnóstico rápido do que está travando hoje

**Dashboard** — cards de indicadores todos iguais em peso visual, hero azul chapado ocupa 30% da tela sem entregar informação, "Últimos relatórios" é uma lista genérica sem destaque para o que importa (chegou hoje? é urgente?).

**Relatórios** — filtros sempre expandidos consomem 40% do espaço vertical; tabela tem 8 colunas competindo pela atenção; ações ("Ver", "PDF") estão pequenas e repetidas em cada linha; badge "DEJEM/DELEGADA" sem cor codificada.

**Escalas** — dois cards lado a lado idênticos (DEJEM/DELEGADA); o card desabilitado (esquerda) parece quebrado, não intencional.

**Estatísticas** — KPIs em cards planos, gráfico de pizza gigante ao lado de gráfico de barras minúsculo, hierarquia inexistente.

**Geral** — paleta azul-royal sozinha, sem tokens de sucesso/alerta consistentes; tipografia default (uma família só); espaçamento uniforme demais (tudo respira igual = nada se destaca).

---

## O que muda (por área)

### 1. Sistema de design (base para tudo)

- **Paleta expandida com significado semântico**
  - `primary` continua azul institucional (autoridade PMESP)
  - Adicionar `success` (verde) para "recente/OK", `warning` (âmbar) para "pendente/atenção", `danger` (vermelho) só para erros
  - `surface-elevated` (branco puro com sombra suave) vs. `surface-muted` (fundo cinza-quente) para criar profundidade em vez do cinza-branco chapado atual
- **Tipografia com hierarquia real**
  - Display serif para títulos de página (ex.: `Instrument Serif` ou `Libre Baskerville`) — dá peso institucional
  - Sans geométrica para UI (`Inter` → trocar por `Geist` ou `IBM Plex Sans`)
  - Fonte tabular (`font-variant-numeric: tabular-nums`) em números de KPI, códigos e horas
- **Sombras e bordas**
  - Sombra suave (`0 1px 3px rgba(0,0,0,0.04), 0 8px 24px -8px rgba(15,30,60,0.08)`) em vez de bordas
  - Bordas só onde separam grupos, não em cada card
- **Radius consistente**: `rounded-xl` (12px) em cards, `rounded-lg` (8px) em botões/inputs, `rounded-full` só em badges/avatares

### 2. Sidebar

- Trocar o "A" azul redondo no rodapé por avatar com iniciais reais + nome + `RE` em segunda linha, com menu de conta (perfil / trocar unidade / sair) ao clicar
- Agrupar itens: **Operacional** (Relatórios, Escalas) / **Configuração** (Grupos, Categorias, Usuários) / **Análise** (Estatísticas)
- Indicador ativo mais forte (barra vertical à esquerda + fundo `primary/8`)
- Badge de contagem ao lado de "Relatórios" mostrando quantos chegaram hoje

### 3. Dashboard (`/admin`)

**Hero enxuto**: substituir o card azul gigante por um cabeçalho de página com saudação curta ("Bom dia, Administrador") + data por extenso + um único botão primário "Ver relatórios de hoje".

**Bento de KPIs** com peso diferenciado:
```text
┌─────────────────────┬───────────┬───────────┐
│  HOJE               │  7 DIAS   │  MÊS      │
│  3 relatórios       │  5        │  5        │
│  +2 em relação a    │           │           │
│  ontem  ▲           │  minigrf  │  minigrf  │
├─────────────────────┼───────────┴───────────┤
│  Últimos recebidos  │  Efetivo do mês       │
│  (feed com destaque │  12 militares         │
│   temporal e OPM)   │  breakdown of/pr      │
└─────────────────────┴───────────────────────┘
```
- KPI principal ("Hoje") é 2x maior, com número em display serif + variação vs. período anterior (seta e cor)
- Sparkline embutida nos cards secundários (últimos 7 dias)
- Feed "Últimos recebidos" com timestamp relativo ("há 12 min"), badge de tipo colorido, e ação principal inline

### 4. Relatórios (`/admin/relatorios`)

**Cabeçalho compacto e "sticky"**: título + contagem total + botão "Baixar" na mesma linha.

**Barra de filtros em uma linha só** (sempre visível, sem colapsar):
```text
[🔍 Buscar...........] [Hoje | 7d | Mês | Ano ▾] [Tipo ▾] [OPM ▾] [Mais filtros] [Ordenar ▾]
```
- Chips de período em vez de dropdown ("Hoje" é 1 clique, hoje são 3)
- Filtros ativos aparecem como chips removíveis abaixo (ex.: `Tipo: DEJEM ×` `OPM: 7°BPM/I ×`)
- Painel "Mais filtros" abre em `Sheet` lateral (não empurra a tabela)

**Tabela redesenhada**:
- Coluna "Protocolo" e "Código" fundidas em uma célula com duas linhas (protocolo grande, código em texto muted)
- Coluna "OPM" ganha cor de fundo suave por unidade (uma cor consistente por OPM ajuda o olho)
- Coluna "Enviado em" mostra "hoje 14:32" / "ontem 09:15" / "12/jul 16:40" em vez de timestamp completo
- Linha inteira clicável (abre detalhes); botões inline só no hover (menos ruído)
- Zebra sutil em vez de borda entre linhas

**Densidade selecionável**: toggle "Confortável / Compacto" no canto superior direito.

**Empty state ilustrado** quando filtro não retorna nada (não só "Nenhum resultado").

### 5. Escalas (`/admin/escalas`)

- Card único de upload com **seletor de tipo integrado** (radio DEJEM/DELEGADA no topo) em vez de dois cards duplicados
- Área de drop maior, com estado visual claro (borda tracejada → borda sólida azul ao arrastar)
- **Lista lateral** das últimas 5 escalas enviadas por tipo (feedback imediato de "acabou de subir")
- Tab "Disponíveis" ganha busca dominante + agrupamento visual por grupo/pasta em vez de tabela plana

### 6. Estatísticas (`/admin/estatisticas`)

- KPIs no topo com **comparação vs. período anterior** (ex.: "5 relatórios ▲ +25% vs. mês passado")
- Gráficos redimensionados para pesos coerentes: barras (volume) grande à esquerda, pizza (distribuição) pequena à direita
- Adicionar **heatmap por dia do mês** — mostra visualmente os dias mais movimentados (padrão de operação)
- Ranking top OPMs em formato de barras horizontais com valores à direita, não tabela

### 7. Micro-melhorias transversais

- **Notificações** (sino no header): dropdown com últimos eventos em vez de só contador
- **Breadcrumb** trocando "Portal DEJEM/Delegada > Administrador" chapado por breadcrumb navegável real
- **Toasts** com ícone colorido + ação de desfazer quando aplicável
- **Skeleton loaders** em vez de spinners genéricos
- **Estados de foco** visíveis (ring azul em todos os elementos interativos — hoje só alguns têm)
- **Modo escuro** já preparado nos tokens (opcional para uso noturno em plantão)

---

## Ordem de implementação sugerida

1. **Fase 1 — Base** (invisible mas destrava tudo): tokens de cor semânticos, tipografia (importar fontes), sombras/radius padronizados. Impacto imediato em todas as telas.
2. **Fase 2 — Dashboard**: bento de KPIs, sparklines, hero enxuto.
3. **Fase 3 — Relatórios**: filtros em linha única + chips, tabela nova, densidade.
4. **Fase 4 — Escalas + Estatísticas**: unificação de cards, gráficos rebalanceados, heatmap.
5. **Fase 5 — Polish**: sidebar reorganizada, notificações, skeletons, foco.

Cada fase é entregável independente — pode aprovar 1 e ver rodando antes de seguir.

---

## Detalhes técnicos

- Tudo dentro do stack atual (Tailwind v4 + shadcn + Recharts) — sem nova dependência pesada
- Fontes via `<link>` no `__root.tsx` (Instrument Serif + Geist do Google Fonts)
- Sparklines com `Recharts` já instalado (`<LineChart>` mini)
- Sheet lateral: `@/components/ui/sheet` (já vem no shadcn)
- Chips removíveis: badge + botão X, componente reutilizável em `src/components/ui/filter-chip.tsx`
- Heatmap: matriz CSS Grid pintada por intensidade (sem lib nova)
- Densidade: variável CSS `--row-height` alternada por classe no `<table>`

Zero migração de banco. Toda mudança é frontend/CSS.

## O que quero confirmar antes de começar

- Prefere manter a **paleta atual** (azul institucional PMESP) e só adicionar semantics, ou topa refinar o azul para um tom mais moderno?
- Aceita a **tipografia serif nos títulos** (dá peso institucional/oficial, combina com PM), ou prefere manter tudo sans?
- Começamos pela **Fase 1 (base) + Fase 2 (dashboard)** para ver o impacto rápido, ou prefere outra ordem?