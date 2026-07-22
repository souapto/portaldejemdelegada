Ajustar o layout mobile da tela de preenchimento do relatório para garantir que o botão Próximo permaneça visível mesmo com o teclado virtual aberto, removendo o botão de acesso à área administrativa e o tutorial explicativo das etapas de preenchimento.

## Alterações propostas

### 1. Barra de ações fixa no mobile durante o preenchimento

Atualmente os botões Voltar/Próximo ficam no final do conteúdo, abaixo do Card. No celular, quando o teclado virtual abre, o usuário precisa rolar até o final da página para encontrar o botão Próximo.

- Criar uma barra de ações fixa na parte inferior da tela (`fixed bottom-0 left-0 right-0 z-50`) para viewports pequenas (`sm:hidden` ou similar), contendo os botões Voltar e Próximo/Pré-visualizar.
- Manter a barra de ações normal no desktop/tablet (layout atual).
- Adicionar padding compensatório no final do `<main>` quando o preenchimento estiver iniciado (`started`), para que o conteúdo não fique coberto pela barra fixa.
- Usar `env(safe-area-inset-bottom)` para respeitar a área de segurança em dispositivos com notch.
- Aplicar fundo sólido com borda superior para destacar a barra.

### 2. Ocultar botão "Área do Administrador" durante o preenchimento

O botão atualmente aparece no header em todas as telas. Durante o preenchimento do relatório (`started === true`), ele será ocultado para reduzir distrações e evitar cliques acidentais. Continuará visível na tela inicial de boas-vindas.

- Alterar o header em `src/routes/novo-relatorio/index.tsx` para renderizar o botão apenas quando `!started`.

### 3. Mostrar tutorial "Como enviar seu relatório" apenas na tela inicial

O tutorial atualmente aparece em todas as etapas porque a condição é `!askContinue`. Ele será exibido somente na tela inicial (quando `!started && !askContinue`).

- Alterar a condição de renderização do `TutorialBanner` de `!askContinue` para `!started && !askContinue`.

### 4. Ajustes de responsividade complementares (se necessário)

- Verificar se a StepIndicator e os cards internos precisam de ajustes menores de espaçamento para telas pequenas.
- Garantir que Textareas longas (Histórico e Observações) não empurrem o botão de ação para fora da viewport sem scroll.

## Arquivos envolvidos

- `src/routes/novo-relatorio/index.tsx` (header, condição do tutorial, barra de ações fixa)
- `src/styles.css` (se precisar adicionar tokens de safe-area ou ajustes específicos de altura mínima)

## Resultado esperado

- O policial preenche o formulário no celular e o botão Próximo fica sempre acessível no rodapé da tela.
- Durante o preenchimento não aparecem mais o botão de admin nem o tutorial explicativo, mantendo a interface focada.
- Na tela inicial continuam sendo exibidos o tutorial e o acesso à área administrativa.