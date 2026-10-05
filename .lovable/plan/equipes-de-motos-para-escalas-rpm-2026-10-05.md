# Equipes de motos para escalas RPM

## Objetivo
Permitir que uma equipe de motos reúna vários policiais, mantendo a regra de **um policial por moto/prefixo**, sem alterar o funcionamento atual das equipes de viatura de quatro rodas.

## Comportamento proposto
- Quando a escala mais recente estiver classificada no grupo **RPM**, sugerir automaticamente **Equipe de motos** na etapa de distribuição.
- Manter um seletor visível para o usuário trocar entre:
  - **Viatura 4 rodas** — comportamento atual: um prefixo e vários policiais na mesma equipe.
  - **Motos** — uma única equipe com várias duplas de campos **Prefixo da moto + Policial**.
- Fora de RPM, continuar abrindo em **Viatura 4 rodas**, como hoje; o usuário ainda poderá escolher motos manualmente.
- Em equipe de motos, iniciar com **2 espaços de moto** como sugestão, mas permitir remover até restar apenas 1 ou usar **Adicionar moto** para incluir uma 3ª, 4ª ou quantas forem necessárias.
- Impedir dois policiais na mesma moto, uma moto sem policial e o mesmo policial em mais de uma equipe/moto.
- Manter o Local de Emprego (CPP) compartilhado por toda a equipe de motos.

## Relatório e PDF
- Gravar cada moto como uma linha própria da distribuição, vinculada ao mesmo agrupamento de equipe.
- No PDF, exibir **uma linha por moto**, com seu prefixo, seu único policial e o local da equipe.
- Preservar integralmente o formato atual para viaturas de quatro rodas e para relatórios antigos.
- Na revisão final, mostrar a equipe de motos agrupada para facilitar a conferência antes do envio.

## Persistência e compatibilidade
- Acrescentar à distribuição somente os campos necessários para identificar o tipo e o agrupamento da equipe.
- Tratar registros antigos como equipes de quatro rodas, sem exigir conversão manual.
- Salvar e restaurar corretamente o novo formato nos rascunhos locais e na nuvem.

## Validação
- Testar escala RPM iniciando com duas motos, reduzindo para uma e adicionando mais de três na mesma equipe.
- Testar troca manual entre motos e quatro rodas sem perder policiais indevidamente.
- Testar escala não RPM para confirmar que o padrão atual permanece.
- Testar duplicidade de policial, prefixo vazio e policial não atribuído.
- Gerar e inspecionar visualmente o PDF em celular e computador, verificando uma linha por moto, legibilidade e ausência de cortes.

## Detalhes técnicos
- A classificação RPM já chega ao formulário pelo grupo da versão mais recente da escala; ela será usada apenas como sugestão inicial, não como bloqueio.
- A tabela atual de distribuição possui apenas `viatura`, `equipe` e `local`; serão adicionados metadados de tipo/agrupamento com políticas e permissões compatíveis com as existentes.
- O gerador e o regenerador de PDF serão atualizados juntos para produzirem o mesmo resultado.
