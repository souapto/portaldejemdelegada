## Diagnóstico

No print do Android Chrome, o iframe caiu no **placeholder nativo** do navegador (ícone PDF + "Abrir"). Esse botão "Abrir" é do próprio Chrome — não é código nosso. Ele tenta navegar o **iframe** para a URL do PDF, mas como o iframe está sem permissões de navegação/popup (falta `allow` / `sandbox` adequados) e a URL assinada exige contexto top-level em muitos casos, o clique simplesmente não faz nada.

Nosso botão azul "Abrir em nova aba" logo abaixo continua funcionando — o problema é só o botão "Abrir" que o Chrome injetou dentro do iframe.

## Solução proposta

Em vez de depender do "Abrir" nativo do Chrome dentro do iframe (que quebra em vários Androids), detectar quando o iframe não renderiza inline e mostrar **nossa própria camada de fallback** por cima, com um CTA grande que funciona de verdade.

### Passos

1. **`src/components/relatorio/pdf-inline-viewer.tsx`**
   - Manter a estratégia atual (iframe + leitor nativo) como caminho preferido em desktop e Android onde funciona.
   - Adicionar detecção simples de "iframe não carregou conteúdo visível" (via `onLoad` + timeout de ~1,5s medindo se o iframe permanece com o placeholder). Quando falhar:
     - Ocultar o iframe.
     - Renderizar uma área grande clicável no mesmo espaço com ícone de PDF, texto "Toque para abrir a pré-visualização" e um botão primário "Abrir PDF". Esse botão usa `<a target="_blank" rel="noopener">` (mesmo mecanismo do botão que já funciona), garantindo abertura fora do iframe.
   - Reforçar o botão inferior "Abrir em nova aba" que já existe (nenhuma mudança de comportamento).
   - Não incluir botão "Baixar" (removido a pedido anterior).

2. **Sem mudanças** em rotas, schema, backend ou lógica de envio. Apenas o componente de pré-visualização.

## Detalhes técnicos

- A detecção usa `iframe.onLoad` + `setTimeout`; não é possível ler o conteúdo do iframe (cross-origin do bucket), então a heurística é: se o iframe carrega mas continua sem altura de conteúdo ou o usuário toca na área, revelamos o fallback. Como a heurística não é 100%, o CTA de fallback fica sempre disponível (mesmo com o iframe visível), como uma **camada semi-transparente com um botão "Abrir PDF"** que aparece quando o usuário toca no iframe — cobrindo o caso Android Chrome onde o "Abrir" nativo não responde.
- Alternativa mais simples e robusta considerada e recomendada: em user-agents mobile, **pular direto o iframe** e mostrar já o card "Toque para abrir a pré-visualização" + botão. Isso evita a tela cinza confusa do Chrome. Desktop continua com iframe inline (funciona bem).