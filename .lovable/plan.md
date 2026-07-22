Visão geral
-----------
Substituir a navegação admin exclusiva pela sidebar de itens pequenos por uma **página inicial em blocos grandes** (`/admin`) que funcione como hub visual. A sidebar continua existindo, mas fica recolhida em modo ícone por padrão, liberando espaço e centralizando a navegação nos cards/blocks principais.

Direção visual resolvida
------------------------
- Paleta: Navy Trust (`#0f1b3d`, `#1e3a5f`, `#3b6fa0`, `#e8edf3`)
- Tipografia: Space Grotesk (títulos/display) + DM Sans (corpo)
- Tom: moderno e arejado, cards com sombra sutil, espaçamento generoso, ícones em escala maior

Escopo de mudanças
------------------

1. Tipografia
   - Adicionar carregamento da DM Sans no `head` de `src/routes/__root.tsx`.
   - Atualizar `--font-sans` em `src/styles.css` para DM Sans.

2. Design tokens
   - Refinar cores para alinhar com Navy Trust: primário `#1e3a5f`, secundário `#3b6fa0`, superfície clara `#e8edf3`, texto escuro `#0f1b3d`.
   - Ajustar variáveis de gradiente, sombra e borda para tom institucional e arejado.

3. Navegação em blocos (página `/admin`)
   - Criar componente `AdminQuickNav` em `src/components/admin/admin-quick-nav.tsx`.
   - Renderizar um grid responsivo de cards grandes (2 colunas mobile, 4 colunas desktop) com:
     - ícone centralizado/ampliado (24-32px)
     - título em destaque
     - descrição curta em texto muted
     - seta/arrow no canto
     - hover com elevação sutil e cor de fundo accent
   - Cards para: Painel, Relatórios, Escalas, Grupos de Escalas, Categorias DEJEM, Estatísticas, Usuários.

4. Sidebar
   - Manter `PortalShell` mas ajustar para que a sidebar inicie colapsada em modo ícone (`defaultOpen={false}` ou collapsible="icon").
   - Garantir que ainda sirva como fallback de navegação em mobile/tablet.

5. Home page `/admin`
   - Inserir o novo `AdminQuickNav` após o cabeçalho de saudação e acima dos KPIs.
   - Manter os blocos de indicadores e gráficos existentes, mas com espaçamento e sombra ajustados ao novo visual.

6. Cabeçalho
   - Ajustar o header do admin para usar a nova tipografia, reduzir peso visual e alinhar com o tom arejado.

7. Responsividade
   - Testar grid de blocos em desktop (1335px) e mobile (360px+).
   - Garantir que a sidebar icon-only não quebre o layout em telas médias.

Validação
---------
- Verificar build/typecheck.
- Capturar screenshot da página `/admin` para confirmar blocos grandes, alinhamento e paleta.
- Navegar entre seções via blocos para garantir links corretos.

Nota
----
Não removemos a sidebar completamente; ela continua como navegação secundária, mas a experiência principal passa a ser os blocos grandes na home.