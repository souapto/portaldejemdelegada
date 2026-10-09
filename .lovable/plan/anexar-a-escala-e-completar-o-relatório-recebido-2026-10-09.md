# Anexar a escala e completar o relatório recebido

## Resultado esperado
Permitir anexar a escala durante o preenchimento ou, depois do envio, diretamente na tela do relatório recebido. O PDF completo terá **a escala primeiro e o relatório assinado em seguida**, sem exigir que o policial refaça o relatório.

## O que foi conferido
- O envio e a prévia já aceitam um caminho de escala anexada e possuem a montagem escala + relatório.
- O componente de anexo existe, assim como os tratamentos no formulário, mas não está sendo usado na apresentação atual da tela de preenchimento.
- A tela administrativa verifica um anexo chamado `escala_assinada`; o envio atual registra somente o PDF completo. Portanto, a ausência desse anexo não comprova que a escala está faltando no PDF.
- As assinaturas são incorporadas ao PDF no envio, mas não são salvas nos registros da equipe. A rotina atual de regeração não as preserva e **não será utilizada para completar esses documentos**.

## 1. Anexo durante o preenchimento
- Mostrar **“Escala não disponível — anexe o PDF da escala”**, com botão **Anexar escala**, na identificação e na revisão quando não houver escala utilizável.
- Permitir substituir ou remover o anexo antes do envio, mantendo seu vínculo no rascunho e o preenchimento automático já existente.
- Na revisão, avisar claramente quando o envio será apenas do relatório. Continuar permitindo esse envio, deixando a escala como pendência para o administrador.
- Conferir o resultado real da montagem: um PDF ilegível não poderá ser tratado como escala incluída.

## 2. Completar diretamente no relatório recebido
- Exibir **“Falta anexar a escala”** junto à visualização do PDF, somente quando a falta estiver confirmada.
- Incluir o botão **Anexar escala e completar PDF** na mesma tela, sem sair do relatório.
- Abrir uma confirmação com o ID esperado, nome do arquivo e prévia da escala antes de salvar.
- Validar PDF, tamanho e correspondência do ID. Bloquear arquivos com outro ID; se não for possível identificar o ID com segurança, informar a dificuldade e solicitar um arquivo identificável, sem vincular por suposição.
- Após confirmar, montar o documento completo, atualizar a visualização e disponibilizar o novo PDF para baixar e imprimir.
- Não alterar equipe, ausências, categoria, datas ou demais dados do relatório já recebido.

## 3. Aproveitar o envio administrativo de escalas
- Na anexação pelos detalhes, aceitar e registrar a escala para o ID e a unidade correspondentes, com o tipo de serviço do relatório; categoria/grupo só serão associados quando houver correspondência confirmada no cadastro.
- Respeitar o histórico e o critério compartilhado de versões, sem substituir silenciosamente uma versão vigente.
- No envio administrativo habitual de escalas, identificar relatórios pendentes do mesmo ID e unidade e oferecer a ação de completá-los. Não modificar relatórios que já possuem escala incluída.

## 4. Preservar assinaturas e regras normais
- Preservar as páginas do relatório já assinado, sem recriá-las nem pedir novas assinaturas.
- Para novos envios pendentes, guardar uma cópia privada do PDF do relatório assinado e apenas os dados necessários para aplicar depois a assinatura do encarregado: imagem da assinatura e RE selecionado.
- Esses dados não irão para consultas públicas, rascunhos compartilhados ou respostas comuns da listagem.
- Na escala anexada, aplicar a assinatura somente quando o RE selecionado corresponder inequivocamente ao comandante identificado no PDF. Em troca ou dúvida, manter o campo original em branco.
- Marcar AUSENTE somente para integrantes explicitamente marcados como ausentes no relatório.
- **Relatórios antigos:** preservar as assinaturas existentes nas páginas do PDF. Quando não houver imagem e RE confiáveis disponíveis para a assinatura da escala, completar o documento mantendo esse campo em branco e informar essa limitação. Não inventar nem transferir assinatura de outra pessoa.

## Detalhes técnicos
- Persistir o estado real de inclusão da escala, o vínculo ao arquivo e as referências privadas necessárias à composição posterior. Para registros antigos sem esse estado, inspecionar o PDF existente; em caso inconclusivo, informar que a situação não pôde ser confirmada, em vez de declarar ausência.
- Usar uma rotina compartilhada de composição com `pdf-lib`, preservando o PDF assinado como base e reaproveitando as regras de assinatura e ausências. Exigir sucesso de inclusão da escala antes de concluir a ação administrativa.
- Guardar os materiais de composição em armazenamento privado com metadados protegidos; alterações de estrutura usarão migração com permissões e RLS explícitas, sem acesso anônimo às assinaturas.
- A anexação administrativa terá autenticação e verificação de permissão e unidade no servidor, antes de acessar ou alterar documentos. A unidade será a do relatório, nunca um valor livre enviado pela tela.
- Corrigir a detecção de comandante para não usar o primeiro RE do documento como substituto quando não houver identificação inequívoca.
- Salvar a nova versão em caminho próprio e publicar o vínculo apenas após concluir a montagem e gravação. Preservar o PDF anterior; impedir duplicações e disputas entre anexações simultâneas.
- Atualizar hash, versão, autor e data da montagem, com histórico de auditoria. Não marcar a nova versão como já baixada apenas porque o PDF anterior foi baixado.
- Atualizar prévia, download, impressão e consulta de integridade para utilizarem a mesma versão vigente. Ajustar a aba da escala para refletir o arquivo realmente incluído, sem depender de um anexo que não foi registrado.

## Validação
- Envio sem escala continua permitido, mas mostra a pendência; envio com anexo produz escala primeiro e relatório depois.
- Anexação posterior mantém as páginas assinadas e não duplica a escala em nova tentativa.
- Testar ID divergente, PDF inválido, falha de gravação, repetição e acesso de administrador de outra unidade.
- Conferir comandante igual, substituto e identificação duvidosa; testar ausências verdadeiras e ausência zero.
- Conferir relatórios antigos, novos, anexação pelos detalhes e envio administrativo habitual.
- Validar os avisos e ações no celular e computador e verificar os PDFs resultantes. Caso o acesso administrativo real permaneça indisponível, registrar essa limitação separadamente dos testes simulados.