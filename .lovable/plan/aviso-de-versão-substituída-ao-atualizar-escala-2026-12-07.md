# Aviso de versão substituída ao atualizar escala

## Como está hoje
A regra de versões já funciona: escalas com o mesmo ID e o mesmo nome de operação são comparadas pelo número no final ("PANCADÃO", "PANCADÃO 1", "PANCADÃO 2"...), e vale a de maior número. Sem número conta como versão 0. Uma operação renomeada começa outra sequência. Os 7 testes da regra passam.
Hoje, ao atualizar, o aviso diz só "esta versão substituiu a anterior", sem dizer qual.

## O que muda
1. Envio manual de escala (aba Enviar): quando a escala for uma atualização, aparece um aviso que fica na tela até ser fechado, com:
   - a versão nova (nome do arquivo e número da versão);
   - a versão anterior substituída (nome e data/hora em que foi enviada);
   - a data/hora em que a primeira versão dessa escala foi enviada.
   Exemplo: "Escala 9029218 atualizada para a versão 1 (…PANCADÃO 1.pdf). Substituiu: …PANCADÃO.pdf, enviada em 02/12 09:52. Primeira versão enviada em 30/11 10:06."
2. Quando o arquivo enviado tiver número **menor** que o atual, o aviso diz qual versão continua valendo e por quê.
3. Verificar pastas de escalas: a janela de conferência mostra antes de Confirmar a mesma informação (versão atual que será substituída e horário da primeira versão), e o aviso final repete os dados.
4. Horários em Brasília.

## Detalhes técnicos
- O registro da escala no servidor passa a devolver, além de `situacao` e `anterior`, o nome e `enviado_em` da versão anterior, o número de versão (`versaoDoNomeArquivo`) e o `enviado_em` mais antigo da mesma família de nome na unidade.
- Extrair a função de família de `pickEscalaMaisRecente` para um helper exportado em `src/lib/escala-versoes.ts` e criar `resumoSubstituicao(rows, id)`; usar no servidor e na pré-conferência da pasta.
- Teste novo: anterior e primeira versão corretos com sufixos 0, 1, 2 e com operação renomeada.
