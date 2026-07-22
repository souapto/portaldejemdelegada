# Modernização visual do sistema + realinhamento do tutorial

Escopo: repaginada visual **profunda** (intensidade 5/5), mantendo 100% da lógica, fluxos, rotas e regras de negócio. Nenhuma tela é removida, nenhum endpoint muda. Depois disso, o tutorial é reconstruído com os mesmos componentes do novo sistema para ficar visualmente idêntico.

## Direção visual escolhida (evolução do atual)

Continuidade da identidade institucional já existente (Space Grotesk / DM Sans, cartões, cores semânticas) elevada a um padrão "produto moderno":

- Paleta institucional refinada: fundo quase-branco quente, superfícies em camadas (background → surface → card → elevated), primária vermelho institucional PMESP com um `--primary-glow` para gradientes sutis, secundária navy para autoridade, acentos verde/âmbar mantidos para status.
- Tipografia: `Space Grotesk` display para títulos, `DM Sans` para corpo (já carregados). Escala tipográfica reforçada e trackings ajustados para títulos.
- Cantos, sombras e espaçamento com escala unificada (radius 12–20px, sombras multicamada suaves, `shadow-elegant` e `shadow-glow` como tokens).
- Modo escuro totalmente revisto para paridade real (não é só inversão).

## O que muda visualmente

### 1. Design tokens (`src/styles.css`)
- Reescrever paleta light + dark em `oklch` com escala coerente: `background`, `surface`, `card`, `elevated`, `border`, `border-strong`, `muted`, `primary` + `primary-glow`, `secondary`, `accent`, `success`, `warning`, `destructive`, `info`.
- Adicionar tokens de gradiente e sombra: `--gradient-primary`, `--gradient-surface`, `--gradient-hero`, `--shadow-elegant`, `--shadow-glow`, `--shadow-card`.
- Registrar utilitários `@utility` para efeitos reutilizáveis: `.surface-elevated`, `.gradient-primary`, `.glass-panel`, `.text-gradient`.
- Ajustar tipografia com variáveis de tracking e leading + registrar `--font-serif` opcional só para números/códigos (ex.: "DEL-2026-000007").

### 2. Shell e navegação
- Novo cabeçalho público (fluxo do policial): backdrop-blur real, logo institucional à esquerda, título centralizado, ações (Tutorial, CPP) à direita, borda inferior sutil e sombra elegante ao rolar.
- Botão "CPP" e "Tutorial" reestilizados como pílulas com gradiente/glow discreto.
- Rodapé institucional simplificado.

### 3. Tela inicial (`/novo-relatorio` — entrada de RE + ID)
- Hero centralizado com selo institucional, título display grande, subtítulo em muted-foreground.
- Card único elevado com dois campos (RE, ID) empilhados, chips de histórico embaixo com estilo novo (borda fina, hover glow).
- CTA primário em gradiente com `shadow-glow` no hover.

### 4. Formulário multi-etapas (Etapas 1–7)
- Stepper superior redesenhado: pílulas conectadas por linha, estado atual com gradiente, concluídas com check em success, futuras em muted. Responsivo (colapsa em barra de progresso no mobile).
- Cards de etapa: `surface-elevated`, cabeçalho com ícone circular colorido por contexto (efetivo/encarregado/equipe/…), descrição em muted.
- Inputs: altura maior, ring focus em `primary` com offset, ícones à esquerda quando fizer sentido, mensagens de erro com ícone.
- Tabelas dinâmicas (integrantes / distribuição): linhas em cards colapsáveis com sombra sutil, botão "AUSENTE" em `destructive` outline e badge vermelho quando ativo, ações agrupadas à direita.
- Barra fixa inferior no mobile (Voltar / Avançar) com blur.
- Preview do PDF: moldura com sombra elegante e cabeçalho com nome do arquivo + ações.

### 5. Componentes shadcn revisitados
Restilizados via variantes (sem mudar API): `Button` (novas variantes `hero`, `premium`, `soft`), `Card` (variantes `elevated`, `glass`), `Badge` (`success`, `warning`, `info`, `destructive-soft`), `Input`/`Select` (altura e ring), `Dialog` (bordas mais suaves, header com gradiente), `Tabs` (indicador animado).

### 6. Painel administrativo
- Sidebar com ícones + labels, item ativo com barra lateral em gradiente, agrupamento por seção (Relatórios, Escalas, CPP, Usuários).
- Dashboard reorganizado em bento grid: KPIs grandes no topo, gráficos abaixo, ranking OPMs e heatmap com cores da nova paleta (Recharts recebe cores dos tokens).
- Tabelas com zebra suave, cabeçalho sticky e filtros como chips.
- Módulo CPP: cards de item mais claros, thumbnails de PDF quando disponíveis.

### 7. Estados e feedback
- Toaster (Sonner) com `richColors` já em uso; alinhar cores aos novos tokens.
- Skeletons novos para listas e cards.
- Empty states ilustrados com ícone grande e texto instrucional.
- Modal "Posse Perdida" e alertas de validação redesenhados com hierarquia clara.

### 8. Micro-animações
- Transições suaves em hover/press (150–200ms), fade+slide ao trocar etapa, pulso discreto no CTA principal, progresso animado no stepper. Sem exageros — nada de parallax ou efeitos pesados.

## Tutorial (fase 2, depois da modernização)

Reconstruir `src/components/tutorial/tutorial-dialog.tsx` e `mock-screens.tsx` para reutilizar os mesmos componentes reais do sistema (Card, Button, Badge, Input, Stepper) com dados fictícios, em vez de HTML/CSS avulso.

- Diálogo com o mesmo header/estilo dos demais Dialogs do sistema modernizado.
- Cada slide renderiza uma versão em miniatura da tela real (mesmos tokens, mesma tipografia, mesmos cards) com um overlay lateral de "Como preencher".
- Barra de progresso e dots seguem o padrão do novo stepper.
- Botão "Tutorial" na home usa a variante `soft` do novo Button.

## O que NÃO muda

- Rotas, nomes de arquivos de rota, esquema do banco, RLS, server functions, geração de PDF, parser de escala, lógica de rascunho, posse de dispositivo, validações Zod, cron de expurgo, autenticação.
- Copy dos textos (só o container visual).
- Comportamento do CPP picker, assinaturas, ausentes, filtros, retry.

## Detalhes técnicos

- Toda a paleta reescrita em `src/styles.css` sob `:root` e `.dark`, mapeada em `@theme inline`. Nada de cores hardcoded (`bg-white`, `text-black`, `#...`) nas telas — apenas tokens semânticos.
- Novas variantes shadcn adicionadas via `cva` nos próprios arquivos de `src/components/ui/*` (mantendo variantes atuais para não quebrar chamadas existentes).
- Utilitários compartilhados (`.gradient-primary`, `.glass-panel`, `.text-gradient`, `.surface-elevated`) definidos como `@utility` no `styles.css`.
- Recharts: passar `stroke`/`fill` a partir de `var(--chart-1..5)` já existentes, apenas revisando valores.
- Sem novas dependências. Sem mudanças em `tanstack`/rotas/loaders.
- Verificação: build passa, dark mode revisado em cada tela chave, checagem visual no mobile (viewport 375) e desktop (1280).

## Ordem de execução

1. Atualizar `src/styles.css` (tokens, utilitários, gradientes, sombras, dark mode).
2. Estender variantes dos componentes `ui` (`button`, `card`, `badge`, `input`, `dialog`, `tabs`).
3. Reestilizar shell público (header, footer, botões CPP/Tutorial).
4. Reestilizar tela inicial e stepper.
5. Reestilizar etapas 1–7 e tabelas dinâmicas + preview do PDF.
6. Reestilizar painel admin (sidebar, dashboard, tabelas, CPP, usuários).
7. Reconstruir tutorial usando os componentes reais já modernizados.
8. Passada final: dark mode, mobile, estados de erro/loading/empty.
