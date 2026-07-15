# Corrigir erro ao enviar relatório DELEGADA

## Problema
Ao enviar um relatório do tipo DELEGADA, o app quebra com:
`relation "public.relatorio_codigo_delegada_seq" does not exist`.

A função `public.gerar_codigo_relatorio('DELEGADA')` chama uma sequência chamada `relatorio_codigo_delegada_seq`, mas no banco a sequência existente se chama `relatorio_codigo_del_seq`. Os nomes divergiram numa migração anterior e nunca foram alinhados.

## Correção
Uma única migração que:

1. Renomeia a sequência existente `public.relatorio_codigo_del_seq` para `public.relatorio_codigo_delegada_seq` (preservando o contador atual — os próximos códigos continuam a partir do último valor usado).
2. Recria a função `public.gerar_codigo_relatorio(_tipo text)` apontando para as sequências corretas (`relatorio_codigo_djem_seq` para DEJEM, `relatorio_codigo_delegada_seq` para DELEGADA), mantendo as mesmas permissões atuais (execução apenas para `service_role`).
3. Cria a sequência caso ela ainda não exista (idempotência para ambientes que não tenham a versão antiga).

Nenhuma alteração no front-end é necessária — os relatórios DELEGADA voltam a ser enviados normalmente e o formato do código (`DEL-2026-000001`) permanece igual.

## Verificação
Após a migração, testar envio de um relatório DELEGADA no formulário e confirmar que o protocolo é gerado sem erro.
