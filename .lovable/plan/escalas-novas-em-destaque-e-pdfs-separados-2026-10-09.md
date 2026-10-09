# Escalas novas em destaque e PDFs separados

## Escopo confirmado
Os ajustes serão na página **Escalas do painel administrativo**, sem alterar o download de relatórios.

## Ajustes

### 1. Destacar as novas escalas disponíveis
- Abrir a página na aba **Escalas disponíveis**, mantendo o envio na aba própria.
- Destacar versões atuais enviadas nas últimas **24 horas** com selo verde **“Nova”**, contraste forte e data/hora de Brasília. Esse será o critério de novidade, não um controle de leitura ou download.
- Usar **“Atualizada”** para atualizações recentes e distinguir **versão atual** de **versão anterior**.
- Manter os filtros e garantir legibilidade no celular e no computador.

### 2. Mostrar a categoria antes de abrir o PDF
- Mostrar **“DEJEM · RPM”**, **“DEJEM · [nome do grupo]”** ou **“DELEGADA”** junto ao ID e à descrição do arquivo, sem depender de abrir o PDF ou rolar até outra coluna.
- Quando não houver grupo, mostrar **“DEJEM · Sem grupo”**, sem inventar uma categoria.
- Aplicar essa clareza também ao resumo de últimos envios.

### 3. Avisar sobre a substituição da versão anterior
- Após o envio bem-sucedido, informar **“Escala [ID] atualizada: esta versão substituiu a anterior.”** somente quando o arquivo realmente se tornar a versão atual.
- Preservar o PDF anterior no histórico, sem excluir ou sobrescrever o arquivo.
- Se o arquivo enviado tiver versão inferior à vigente, informar que foi arquivado como versão anterior, sem anunciar substituição.
- Em vários envios, mostrar um resumo distinguindo novas escalas, atualizações, versões anteriores e falhas.

### 4. Baixar várias escalas como PDFs individuais
- Adicionar seleção de arquivos, seleção dos resultados visíveis e ação **“Baixar selecionadas”** com quantidade.
- Baixar **um PDF separado por escala**, mantendo o nome original: sem ZIP, sem juntar páginas e sem abrir uma aba por arquivo.
- Compartilhar a rotina de download individual e em lote, com progresso, indicação de falhas e possibilidade de repetir apenas os arquivos que falharem.
- Evitar disparos duplicados e remover seleções que saírem dos resultados após mudança de filtro ou exclusão.
- Se o navegador exigir autorização para múltiplos downloads, orientar a liberação; essa restrição não pode ser eliminada pela aplicação.

## Detalhes técnicos
- Atualmente, essa página oferece download individual por `window.open` após obter a URL; não possui seleção nem ação de download em lote.
- A lista administrativa identifica a versão atual pelo envio mais recente, enquanto a busca dos policiais prioriza o número de versão no nome e, em empate, a data de envio. Unificar essa decisão pela regra compartilhada existente.
- Determinar a versão vigente entre registros do mesmo ID dentro do escopo administrativo permitido, antes dos filtros e da paginação. Não deduzir substituição apenas pelos 200 itens carregados na tela.
- Fazer o registro do envio retornar sua situação e a referência da versão anterior, com conferência após o registro para evitar avisos incorretos.
- Obter os PDFs autenticados e disparar downloads de arquivos locais temporários, com concorrência limitada e liberação dos recursos ao concluir.
- Preservar permissões, isolamento por unidade e classificação cadastrada. Acrescentar os metadados próprios da página de Escalas.

## Validação
- Testar arquivo novo, versão superior, versão inferior e empate de versão com envio mais recente; conferir que histórico e busca do policial concordam sobre a versão atual.
- Conferir categorias com e sem grupo e distinguir novidades de versões antigas.
- Baixar pelo menos três escalas em uma ação e verificar três PDFs separados, nomes corretos e conteúdo válido; testar download individual e falha parcial.
- Conferir seleção, filtros, progresso e apresentação no celular e no computador, além dos erros da página.