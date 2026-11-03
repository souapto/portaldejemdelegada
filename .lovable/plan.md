# Escala que passa da meia-noite: usar a data inicial

## Problema
Quando a escala começa num dia e termina no outro (ex.: 22:00 de 17/09 até 06:00 de 18/09), a leitura do PDF pode pegar a **data de término** como "Data do Serviço". Isso acontece porque a busca aceita "horário seguido de data". Com o texto "17/09/2026 22:00 18/09/2026 06:00", o primeiro trecho encontrado é "22:00 18/09/2026", que é a data final.

## O que muda
- O sistema junta todas as datas da escala que vêm com horário (sem contar a data de impressão, que tem segundos).
- O sistema escolhe a **mais antiga**, que é sempre a data de início. Depois preenche "Data do Serviço" com ela.
- Se o texto tiver os rótulos "Data Início" e "Data Fim", vale a data junto de "Data Início".
- O nome do arquivo continua sendo usado só quando a escala não traz data.
- Os horários de início e término não mudam.

## Detalhes técnicos
- Reescrever `dataServicoDoTexto` em `src/lib/escalas.functions.ts`. Primeiro, procurar uma data perto do rótulo `Data In[ií]cio`. Se não houver, coletar todos os pares data+HH:MM (nas duas ordens), descartar HH:MM:SS e devolver o de menor data e hora. Se ainda não houver, usar a primeira data, como hoje.
- Adicionar um teste com o caso que passa da meia-noite (início 17/09 22:00, fim 18/09 06:00), que deve dar 2026-09-17, e com o caso de um dia só.
