# Equipes de motos mais claras

## Objetivo
Reorganizar a montagem RPM para que o usuário trabalhe com uma equipe por vez, sem confundir “adicionar moto” com “criar outra equipe”.

## Alterações
- Exibir cada grupo em um bloco destacado com título grande: **Equipe 1**, **Equipe 2**, **Equipe 3**.
- Dentro de cada equipe, iniciar com **2 linhas**, cada uma reunindo claramente:
  - policial;
  - prefixo da moto correspondente.
- Manter **Adicionar policial + moto nesta equipe** para incluir quantas duplas forem necessárias.
- Adicionar **Salvar equipe**; ao salvar, recolher o bloco em um resumo com policiais, prefixos e local de emprego.
- Após salvar, destacar **Criar Equipe 2** (e depois Equipe 3 etc.), abrindo a nova equipe para preenchimento.
- Permitir reabrir uma equipe salva pelo botão **Editar equipe**.
- Separar visualmente as ações de remover uma moto, adicionar outra moto e criar uma nova equipe.
- Manter um único Local de Emprego por equipe e mostrar esse campo no cabeçalho do grupo.
- Preservar a regra atual de um policial por moto, prefixos únicos e uma linha por moto no PDF.
- Ajustar mensagens de validação para apontar a equipe e a dupla incompleta.

## Verificação
- Testar equipes com 2, 3 ou mais motos.
- Testar criação, salvamento, edição e remoção de Equipe 2 e Equipe 3.
- Conferir no celular e no computador que os grupos e botões não se confundem.
- Confirmar os totais de motos e a apresentação de uma linha por moto no PDF.

## Detalhes técnicos
A estrutura existente de `grupo_equipe` já comporta várias motos por equipe. A mudança será concentrada na organização visual, nas ações e na validação do formulário, sem migração de dados.
