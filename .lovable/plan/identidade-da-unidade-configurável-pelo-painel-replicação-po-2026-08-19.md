# Identidade da unidade configurável pelo painel + replicação por batalhão

## Resposta prática

Sim — a configuração fica **dentro do painel do administrador**, numa página nova "Identidade da Unidade". Nada de mexer em código para cada batalhão.

O que você faz para colocar o sistema em outro batalhão:

1. Duplica o projeto e cria o backend novo dessa unidade (banco próprio, dados isolados).
2. Publica no link/domínio dessa unidade.
3. Cria o primeiro administrador da unidade.
4. Esse admin entra em **Administração > Identidade da Unidade** e preenche pelo próprio site: nome do portal, nome da OPM, subtítulo, descrição, logotipo (upload), favicon/ícone, cor principal, rodapé e contato.

Pronto. Todo o resto (relatórios, escalas, CPP, tutorial, PDF) já funciona igual e com dados totalmente separados de outra unidade.

## Garantia para este sistema aqui

Nada vai apagar ou corromper os dados atuais. A mudança é **aditiva**:

- Cria-se uma tabela nova (`configuracao_unidade`) e um bucket novo (`branding`).
- Os textos e logo fixos passam a ler dessa configuração, com **fallback** para os valores atuais ("Portal DEJEM/Delegada", logo 7º BC).
- Se a configuração ainda não for salva, o sistema continua exatamente como está hoje.
- Nenhuma migration altera as tabelas existentes nem apaga relatórios, usuários, escalas ou CPP.
- O deploy final inclui build e teste de visualização antes de publicar.

## Situação atual (verificada)

- A criação de administrador com login e senha **já existe**: em `/admin/usuarios`, o botão "Novo usuário" chama `criarUsuarioAdmin` (cria e-mail/senha, confirma, grava perfil e concede a role de administrador). Também já há promover, revogar, redefinir senha e excluir. Não precisa refazer.
- O que impede a replicação hoje é a identidade fixa no código: "Portal DEJEM/Delegada", `logo-7bc.png` e "7º BC" aparecem em ~10 arquivos (cabeçalho, login, tela pública de consulta, impressão, tutorial, metadados).

## Recomendação de arquitetura

Uma **instância independente por batalhão** (não multi-tenant numa base só): cada OPM com seu link, seu banco, seu backup e nenhum risco de um admin ver relatório de outra unidade. A configuração visual vive no banco de cada instância, editável pelo painel.

## O que será feito

1. **Tabela `configuracao_unidade`** no banco (uma única linha), com: nome do portal, nome curto/longo da OPM, subtítulo, descrição para SEO, URL do logotipo, URL do favicon, cor principal, texto do rodapé e e-mail de contato. Leitura pública (a tela de consulta e o login precisam mostrar a marca); escrita apenas por administrador.

2. **Bucket público `branding`** no storage para o logotipo e o ícone enviados pelo admin.

3. **Página `/admin/configuracoes` ("Identidade da Unidade")** no menu do painel: formulário com pré-visualização, upload de logo e ícone, e botão salvar.

4. **Aplicar a configuração em todo o sistema**: cabeçalho/`portal-shell`, tela de login, tela inicial de novo relatório, consulta pública por protocolo, impressão, tutorial e título/descrição/ícone das páginas. Se ainda não houver configuração salva, usa os valores atuais do 7º BC como padrão.

5. **Bootstrap do primeiro administrador** numa instância nova: rota protegida por um segredo de ambiente que só funciona enquanto não existir nenhum administrador, para destravar o primeiro acesso.

6. **Atualizar `MIGRATION.md`** com o roteiro "Replicar para outra unidade" em 4 passos.

## Detalhes técnicos

- A configuração é carregada uma vez e distribuída por um hook `useUnidade()` com cache; o `head()` do root lê o mesmo dado para título, descrição e favicon.
- A cor principal é aplicada sobrescrevendo o token de tema `--primary` em tempo de execução, sem quebrar o modo escuro.
- Migração cria a tabela com GRANTs (`SELECT` para anon/authenticated, escrita só via política de administrador) e insere a linha padrão.
- Nenhuma mudança no fluxo de preenchimento de relatórios nem no schema existente.

## Fora de escopo

- Não haverá modo multi-tenant (várias unidades numa mesma base).
- Não haverá troca de layout/tipografia por unidade — apenas marca, textos, ícone e cor principal.
