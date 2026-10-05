# Revisão de clareza, contraste e montagem de equipes

## Objetivo
Tornar o sistema mais fácil de entender à primeira vista, com leitura confortável no celular e no computador, priorizando a etapa de montar e distribuir equipes sem alterar as regras do relatório.

## Ajustes propostos

1. **Reforçar contraste e legibilidade no sistema**
   - Revisar textos secundários, bordas, campos, avisos, estados selecionados e desabilitados nos modos claro e escuro.
   - Trocar cores isoladas por padrões semânticos consistentes e garantir contraste mínimo WCAG AA para textos e controles.
   - Aumentar áreas de toque pequenas e manter foco visível para navegação por teclado.
   - Corrigir os poucos elementos que usam cores diretas e podem perder contraste no modo escuro, sem mudar a identidade visual atual.

2. **Deixar a etapa “Equipe” mais simples**
   - Exibir no topo um resumo curto do que falta: encarregado, QRA, telefone e assinatura.
   - Separar claramente dados básicos, situação do policial e assinatura, reduzindo repetição de campos quando o cartão está aberto ou fechado.
   - Tornar “Encarregado” e “Ausente” estados inequívocos, com texto e ícone além da cor.
   - Manter sugestões importadas da escala visíveis, mas distinguir melhor quem já foi incluído e quem ainda precisa ser adicionado.

3. **Explicar a distribuição sem confundir viatura e RPM**
   - Transformar “Viatura 4 rodas” e “Motos” em opções descritivas: viatura aceita vários policiais; cada moto aceita exatamente um policial.
   - Quando a escala for RPM, mostrar uma indicação clara de que “Motos” foi selecionado automaticamente, preservando a troca manual.
   - Iniciar cada nova equipe RPM com 3 motos, mantendo “Adicionar moto nesta equipe” para incluir outras.
   - Numerar por grupo real: “Equipe 1 — Moto 1”, “Equipe 1 — Moto 2”, evitando usar o número global da linha.
   - No seletor de uma moto, informar que somente um policial pode ser escolhido; em viaturas, manter seleção múltipla.
   - Diferenciar visualmente “Adicionar moto nesta equipe” de “Criar outra equipe”.

4. **Corrigir orientações e mensagens inconsistentes**
   - Ajustar referências incorretas como “Etapa 3 (Equipe)” para a numeração apresentada ao usuário.
   - Mostrar erros junto ao campo correspondente e um resumo objetivo antes de avançar.
   - Usar nomes consistentes em todo o fluxo: integrante, equipe, moto, viatura, local de emprego e encarregado.

5. **Validar o sistema completo**
   - Conferir entrada do relatório, todas as etapas, revisão, autenticação, painel administrativo, listas e navegação.
   - Testar visualmente em celular e computador, nos modos claro e escuro.
   - Validar contraste, textos cortados, sobreposições, áreas de toque, seleção de policiais, equipes de viatura e equipes RPM com 3 ou mais motos.
   - Confirmar que as regras atuais de rascunho, assinatura, ausência, PDF e envio permanecem intactas.

## Detalhes técnicos
- Manter os tokens visuais existentes como fonte de cores e estados.
- Preservar a modelagem atual: uma linha por moto, um policial por moto e motos ligadas por `grupo_equipe`.
- Não haverá alteração no banco de dados; o trabalho será de apresentação, orientação e comportamento da tela.
