# Separação por batalhão, links das unidades e tutorial em PDF

## Objetivo
Garantir que cada batalhão utilize seus próprios cadastros e documentos, mostrar o endereço de acesso na tela de gestão das unidades e oferecer o tutorial administrativo atualizado para download.

## 1. Corrigir a separação entre batalhões
- Filtrar os **Locais de Emprego CPP** e as **sugestões de viaturas** pelo batalhão do relatório. Hoje essas opções podem misturar unidades.
- Vincular a busca da escala, classificação, policiais, categorias DEJEM e documentos CPP ao batalhão do portal acessado, e não somente ao código da escala.
- Separar rascunhos e a verificação de relatório já enviado por **batalhão + código da escala**. Foi confirmado que existe código cadastrado em mais de uma unidade.
- Quando a escala não estiver cadastrada, manter o batalhão escolhido no portal; nunca encaminhar silenciosamente o relatório para a unidade padrão.
- Permitir que batalhões diferentes cadastrem grupos, categorias e locais com o mesmo nome, sem conflito entre unidades.
- Impedir a associação de uma escala a um grupo de outro batalhão.
- Proteger permissões administrativas e arquivos também fora dos botões do painel: administradores comuns não poderão alterar a própria vinculação de batalhão nem gerenciar acessos ou arquivos de outra unidade.
- Preservar a visão consolidada do superadministrador e o conteúdo comum do tutorial. Não tornar públicos os relatórios, assinaturas ou dados pessoais.

## 2. Mostrar o link de cada unidade
Na tela **Configurações → Unidades (Batalhões)**:
- Exibir o link completo de cada batalhão ao lado de seu nome e situação, na lista do computador e nos blocos do celular.
- Oferecer ações **Copiar link** e **Abrir portal**, com confirmação visual ao copiar.
- Mostrar uma prévia do endereço durante a criação e o link definitivo após concluir o cadastro.
- Usar o endereço publicado `https://portaldejemdelegada.lovable.app` com o identificador próprio de cada unidade, respeitando as rotas já existentes.
- Quando não houver identificador cadastrado, mostrar **Sem link configurado**, sem inventar um endereço. Impedir identificadores que conflitem com páginas existentes do site.
- Manter a indicação de unidade inativa; o endereço continua visível, mas abrir seu portal não deverá permitir utilizar uma unidade desativada.
- Manter criação e gestão de batalhões restritas ao superadministrador.

## 3. Tutorial administrativo atualizado para download
- Revisar o guia compartilhado usado na página **Tutorial do Painel**, corrigindo instruções antigas e a data de atualização.
- Incluir filtros de relatórios, categoria e ausências, linhas verdes/cinzas, download principal, exclusão com confirmação, versões de escalas, PDFs separados em lote, completar PDF com escala cadastrada/anexada, equipes RPM, confirmação de SICOORDOP indisponível e gestão dos links das unidades.
- Corrigir referências antigas a “1 ano”: **relatórios e escalas são guardados por 90 dias**, com exclusão automática conforme a regra já definida.
- Produzir um PDF em português com sumário, seções, passos e avisos, sem dados reais de policiais ou documentos internos.
- Disponibilizar **Baixar tutorial em PDF** na página do tutorial e um acesso ao download no painel de Configurações, sem remover o guia de leitura na tela.
- Usar o mesmo conteúdo revisado para a página e o PDF, evitando instruções divergentes.

## 4. Preservação e validação
- Manter equipes, ausências explícitas, categorias, datas, assinaturas e PDFs finais existentes sem regeneração indevida.
- Antes da migração, conferir vínculos e registros ambíguos; não atribuir documentos a outra unidade por suposição. Casos sem identificação segura ficam sinalizados para revisão.
- Testar com dois batalhões: mesmo código de escala, mesmos nomes de cadastros e viaturas diferentes. Cada portal deve carregar apenas suas próprias opções, rascunhos e documentos.
- Verificar que administrador comum não consegue consultar ou alterar dados e acessos de outro batalhão, inclusive por chamadas diretas; conferir que o superadministrador mantém a gestão autorizada.
- Validar os links e ações de copiar/abrir no celular e computador.
- Clicar no download do tutorial, conferir o arquivo PDF e revisar visualmente suas páginas, acentos, margens e quebras de texto.

## Detalhes técnicos
- Centralizar resolução e validação da unidade no servidor; propagar o contexto do portal para os fluxos públicos e rejeitar divergências em vez de aplicar fallback para unidade 1.
- Validar as duas entradas existentes, `/<slug>` e `/u/<slug>`, incluindo unidade inativa, inexistente e a unidade padrão, sem redirecionamento silencioso para outro batalhão.
- Migrar a chave dos rascunhos para `(unidade_id, numero_escala)` e as restrições de nomes para incluir `unidade_id`; atualizar consultas, gravações, exclusões e restauração local/cache que compartilhem a chave antiga.
- Reforçar políticas, concessões e validações de vínculo de `profiles`, `user_roles`, rascunhos e arquivos. Conservar edição dos campos pessoais permitidos, bloqueando mudança de unidade pelo próprio usuário.
- Para arquivos existentes, autorizar pelo vínculo comprovado com relatório, escala ou CPP; não confiar exclusivamente em prefixos de caminhos antigos. Verificar também logo e ícone da unidade. Registros técnicos globais não devem expor dados de outros batalhões nem permitir limpeza global por administrador comum.
- Usar as funções autenticadas e o componente de botão existentes. Manter autenticação pública atual do preenchimento, mas restringir acesso direto aos rascunhos e validar sua posse/contexto no servidor.
- Gerar o tutorial antecipadamente como arquivo estático em `public/downloads/`, com link de download na mesma origem. Manter um gerador reproduzível a partir do conteúdo compartilhado, sem geração pesada no navegador ou no servidor publicado.
- Atualizar os testes de regras de isolamento e executar os testes afetados. Registrar convenções estruturais em `AGENTS.md` e concluir os itens desta entrega no roteiro de tarefas.

## Ordem de execução
1. Corrigir permissões e vínculos de unidade, preparando migrações e testes.
2. Corrigir formulários, consultas, rascunhos e cadastros sem mistura entre batalhões.
3. Adicionar links na gestão de unidades.
4. Revisar e gerar o tutorial em PDF; disponibilizar o download e validar a entrega.

**Este plano não executa exclusões de documentos, não altera o prazo de 90 dias e não publica o site automaticamente.**