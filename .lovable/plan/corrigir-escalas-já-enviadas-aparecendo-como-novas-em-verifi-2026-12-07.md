# Corrigir escalas já enviadas aparecendo como "novas" em Verificar pastas

## Causa (confirmada no código)
A verificação de pastas compara os PDFs do computador apenas com a lista de escalas que está carregada na tela (a página atual, até 200 itens, e filtrada pela busca). Escalas enviadas anteriormente que não estão nessa página ficam "invisíveis" e são marcadas como novas. Por isso apareceram 20 "novas" e 0 atualizações.
Além disso, quando o nome do arquivo no computador é diferente do nome salvo (renomeado no envio), o arquivo nunca é reconhecido como já cadastrado.

## O que muda para você
- Ao clicar em Verificar pastas, o sistema consulta todas as escalas da unidade (não só as da tela) antes de classificar.
- Arquivo idêntico a um já enviado (mesmo conteúdo) é ignorado, mesmo que o nome seja diferente.
- Mesmo ID com conteúdo diferente aparece como "Atualização", com o aviso de versão que já existe.
- Só aparece como "Escala nova" o ID que realmente nunca foi enviado no batalhão.

## Detalhes técnicos
- Nova server fn `consultarEscalasParaPasta({ codigos, hashes })` em `src/lib/escalas.functions.ts`, escopo pela unidade da conta, retornando para cada código se existe e os hashes SHA-256 já enviados.
- Guardar `sha256` do PDF no envio (nova coluna `escalas.sha256` + preenchimento retroativo opcional calculado no servidor para as existentes da unidade; enquanto vazio, cai na comparação por código/nome).
- `sincronizar-pasta-escalas.tsx`: calcular hash de cada PDF encontrado, chamar a consulta em lote e classificar: hash conhecido → "cadastrada"; código conhecido → "atualizacao"; senão "nova". Deixa de usar a prop `existentes` da página.
- Atualizar `classificarArquivoPasta` e seus testes (caso: escala fora da página; caso: nome diferente com mesmo conteúdo).
- Remove o item 2 da lista de pontos de atenção do código.
