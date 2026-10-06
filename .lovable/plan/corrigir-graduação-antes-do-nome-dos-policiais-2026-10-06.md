# Corrigir “Graduação” antes do nome dos policiais

## Resultado esperado
Remover somente a palavra literal “Graduação” que aparece indevidamente antes do nome. O posto correto e o nome do policial continuam aparecendo normalmente.

Exemplo: `Graduação CABO PM João` passa a aparecer como `Cabo PM João`.

## Diagnóstico confirmado
- Cinco registros de policiais em relatórios contêm a palavra literal “Graduação” junto ao posto, como `Graduação CABO PM` e `Graduação 2. SARGENTO PM`.
- A leitura da escala aceita esse texto antes do RE, e a normalização atual não remove a palavra. A reprodução com os três formatos encontrados confirmou a captura indevida.
- Foram identificadas ocorrências nas escalas 8870578, 8876323, 8876375, 8870488 e 8870382. A conferência dos PDFs de origem complementará a confirmação de que o texto vem do cabeçalho.

## Ajustes propostos
1. Conferir uma escala afetada e corrigir a leitura para separar o cabeçalho “Graduação” do posto real, sem perder policiais nem numerais de graduação.
2. Aplicar a mesma limpeza ao retomar rascunhos, evitando que o texto antigo reapareça nos nomes e nas opções de equipe.
3. Corrigir os registros já afetados e suas referências de equipe somente quando a correspondência for inequívoca, preservando nomes, REs, unidade e distribuição dos policiais.
4. Manter os PDFs já enviados sem alteração automática; a correção deve valer nas próximas importações, retomadas e gerações.

## Validação
- Testar os três formatos encontrados, postos legítimos, coluna sequencial e escalas sem o cabeçalho.
- Conferir importação de escala afetada e da escala RPM 8876285 para evitar regressão no preenchimento automático.
- Verificar a retomada de rascunho e a apresentação nas equipes e na prévia, preservando as atribuições existentes.

## Detalhes técnicos
- Centralizar a normalização do posto em uma função compartilhada e testável, sem substituir a captura ampla por uma lista fechada que descarte variações válidas.
- Inspecionar os valores persistidos de equipe, distribuição e rascunhos antes de qualquer ajuste de dados; limitar a correção ao prefixo indevido e manter o isolamento por unidade.