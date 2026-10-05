# Identificação automática do serviço pela escala

## Objetivo
Ao informar o ID, o sistema usará a classificação definida pelo administrador no envio da escala. O usuário não precisará escolher entre DEJEM e Delegada nem repetir o grupo já vinculado ao arquivo.

## Alterações
1. **Retornar a classificação da escala**
   - Incluir no resultado da consulta por ID o tipo (`DEJEM` ou `DELEGADA`) e o nome do grupo/pasta associado à versão mais recente da escala.
   - Manter a unidade e o arquivo atual exatamente como hoje.

2. **Preencher o relatório automaticamente**
   - Ao encontrar a escala, gravar automaticamente o tipo de serviço no formulário.
   - Para DEJEM, usar também o grupo da escala como a categoria do relatório.
   - Para Delegada, preencher o tipo como Atividade Delegada; como os uploads de Delegada atualmente não possuem grupo, não haverá uma segunda escolha.
   - Aplicar a mesma regra ao retomar um rascunho, para que o cadastro oficial da escala prevaleça sobre uma escolha antiga salva no aparelho.

3. **Simplificar a primeira etapa**
   - Remover os botões manuais “DEJEM” e “Delegada” quando a escala estiver cadastrada.
   - Mostrar uma identificação clara e somente para leitura, por exemplo: “Serviço identificado: DEJEM — FÓRUM”.
   - Manter a escolha manual apenas como contingência quando o usuário continuar após três tentativas com um ID não cadastrado ou anexar uma escala sem classificação oficial.

4. **Preservar os demais comportamentos**
   - Continuar filtrando automaticamente os Locais de Emprego e CPPs pelo tipo identificado.
   - Preservar relatórios antigos, rascunhos existentes, filtros administrativos e geração de PDF.
   - Atualizar o tutorial para não orientar o usuário a selecionar manualmente o serviço em escalas cadastradas.

## Validação
- Testar ID DEJEM com grupo, confirmando tipo e grupo automáticos.
- Testar ID Delegada, confirmando identificação automática sem escolha adicional.
- Testar versão mais recente de um mesmo ID.
- Testar retomada de rascunho com classificação antiga divergente.
- Testar o fluxo de contingência para ID não cadastrado.
- Conferir o formulário no celular e no computador e validar a compilação.

## Detalhes técnicos
- A fonte oficial será `escalas.tipo` e a relação `escalas.grupo_id → escala_grupos.nome`, já registradas no upload administrativo.
- Não será necessário alterar a estrutura do banco; a validação atual já aceita os valores DEJEM e DELEGADA.
