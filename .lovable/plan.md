# Edição das listas administrativas

## Objetivo
Permitir que o administrador edite, sem apagar e cadastrar novamente, os locais de emprego DEJEM e DELEGADA e as demais listas configuráveis do painel.

## Alterações
- Adicionar a ação **Editar** em cada local de emprego DEJEM e DELEGADA.
- Permitir alterar nome e ordem de exibição, mantendo a opção de ativar/desativar e excluir.
- Adicionar a mesma edição para **Categorias DEJEM** e **Grupos de Escalas**, que hoje permitem apenas adicionar, ativar/desativar ou excluir.
- Exibir a edição em uma janela simples, com **Cancelar** e **Salvar alterações**, adequada para celular.
- Atualizar imediatamente as listas usadas no formulário e no painel após salvar.
- Manter cada administrador restrito aos cadastros da própria unidade.

## Validação
- Conferir criação, edição, ativação e exclusão nas três telas.
- Verificar mensagens em português, funcionamento no celular e ausência de erros no painel.

## Detalhes técnicos
- Reutilizar a atualização já existente para locais CPP.
- Criar operações autenticadas e vinculadas à unidade para editar categorias DEJEM e grupos de escalas.
- Usar os componentes visuais e padrões atuais do painel, sem alterar o banco de dados.
