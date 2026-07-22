# Painel de Estatísticas — versão robusta

Hoje o painel mostra apenas 4 KPIs (total, efetivo, viaturas) + 3 gráficos básicos e o mesmo período em todos os cards. Vou transformá-lo num verdadeiro cockpit operacional, com múltiplas dimensões de análise, comparativos e drill-down.

## O que passa a ser exibido

### 1. Barra de filtros aprimorada
- Filtros atuais (Ano, Mês, Tipo, OPM) + novos:
  - **Intervalo customizado** (data inicial / final) alternativo ao Ano+Mês
  - **Subtipo DEJEM** (busca em `dejem_subtipos`)
  - **Dia da semana** (seg–dom)
- Botão **"Exportar CSV"** dos dados filtrados

### 2. KPIs principais (linha 1 — 6 cards)
- Total de relatórios *(+variação vs. período anterior equivalente)*
- Efetivo total *(oficiais/praças)*
- Viaturas 4R e 2R
- **Média diária** de relatórios no período
- **Ticket médio de efetivo** (efetivo ÷ relatórios)
- **% Delegada vs. DEJEM**

### 3. Cards de qualidade/integridade (linha 2 — 4 cards)
- Relatórios com **data suspeita** (`data_suspeita = true`)
- Relatórios com **troca de dispositivo** (`trocou_de_dispositivo = true`)
- Relatórios **regerados** (`pdf_versao > 1`)
- **Tempo médio** entre `data_servico` e `enviado_em` (atraso de envio)

### 4. Séries temporais (2 gráficos lado a lado)
- **Volume por mês** (barras empilhadas DEJEM/Delegada) — comparativo com ano anterior sobreposto (linha)
- **Volume por dia** dentro do mês selecionado (barras) — quando um mês está selecionado

### 5. Distribuições (3 cards)
- **Por tipo de serviço** (pizza DEJEM x Delegada)
- **Por subtipo DEJEM** (barras horizontais)
- **Por dia da semana** (barras — seg a dom)

### 6. Rankings (2 cards lado a lado)
- **Top 15 OPMs** (barras horizontais, com % do total)
- **Top 10 usuários** (policiais que mais enviaram) — nome + RE + total

### 7. Heatmap operacional
- **Heatmap Dia da semana × Faixa horária** (00–06, 06–12, 12–18, 18–24) baseado em `hora_inicio`, mostrando concentração de escalas

### 8. Tabela detalhada (rodapé)
- **Detalhamento por OPM** com colunas: OPM, Total, DEJEM, Delegada, Efetivo, Viaturas 4R, Viaturas 2R, Média efetivo/relatório
- Ordenável por qualquer coluna; exportável em CSV

## Detalhes técnicos

**Backend (`src/lib/admin.functions.ts`)**
- Ampliar `getAdminEstatisticas` para retornar também: variação vs. período anterior, série diária, distribuição por dia da semana, por subtipo, top usuários, contadores de integridade, atraso médio de envio, heatmap e detalhamento por OPM.
- Novas RPCs SQL (migration) `SECURITY DEFINER` com `has_role(auth.uid(), 'administrador')`:
  - `admin_estatisticas_por_dia(_di, _df, _tipo, _opm)`
  - `admin_estatisticas_por_dow(...)` — dia da semana
  - `admin_estatisticas_por_subtipo(...)`
  - `admin_estatisticas_top_usuarios(..., _limit)` — join com `profiles`
  - `admin_estatisticas_integridade(...)` — devolve contagens de suspeita/troca/regerados + atraso médio
  - `admin_estatisticas_heatmap(...)` — dow × faixa horária
  - `admin_estatisticas_detalhe_opm(...)` — agregados por OPM (todos, não só top)
- Nova server function `exportarEstatisticasCSV` que devolve o detalhamento por OPM como string CSV.

**Frontend (`src/routes/_authenticated/admin/estatisticas.tsx`)**
- Reescrever com nova estrutura de seções (mantendo a estética atual: Cards `border-border/60`, `font-display`, Recharts).
- Novos componentes locais: `KpiDelta` (número + seta ▲▼ com variação %), `Heatmap` (grid CSS colorido por intensidade), `RankingBars` (lista com barra proporcional — reaproveitável), `DataTable` simples para o detalhamento OPM.
- Cálculo do "período anterior equivalente" no cliente a partir dos filtros ativos (chama a mesma server fn com o range deslocado).
- Todas as consultas via `useQuery` com `queryKey` incluindo filtros; loading skeletons por card em vez de spinner único.

**Sem mudança de dados/negócio** — só leitura agregada; nenhuma alteração em rascunhos, envio ou PDFs.

## Fora do escopo
- Exportar em PDF/Excel (só CSV nesta iteração)
- Alertas/agendamento por e-mail
- Drill-down clicando no gráfico para abrir a lista filtrada de relatórios (pode vir numa próxima fase)
