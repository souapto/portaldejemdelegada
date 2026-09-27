# Vincular Documentos CPP aos Locais de Emprego

## Objetivo
Ao cadastrar um novo Documento CPP, criar automaticamente um Local de Emprego ativo, no mesmo grupo e com o mesmo nome. Manter permitidos os locais criados manualmente.

## Comportamento
- A criação automática ocorrerá somente ao criar o documento.
- Renomear ou excluir o documento não alterará o local já criado.
- Se já existir um local com o mesmo nome no grupo, o documento será criado normalmente sem duplicar o local.
- O novo local aparecerá entre as opções de “Local de Emprego (CPP)” na etapa de distribuição das equipes.

## Clareza no painel
- Renomear o acesso para deixar evidente que ele controla as opções usadas pelas equipes.
- Explicar em “Documentos CPP” que o PDF aparece em “Ver CPP” e que sua criação também adiciona uma opção de Local de Emprego.
- Explicar em “Locais de Emprego” que a tela permite organizar, ativar, desativar e adicionar opções manuais.

## Detalhes técnicos
- Fazer a criação do documento e do local de emprego de forma coordenada no servidor e dentro da unidade do administrador.
- Usar uma ordem de exibição automática após os locais existentes.
- Atualizar as listas do painel e do formulário após o cadastro.
- Verificar compilação e apresentação em tela pequena.