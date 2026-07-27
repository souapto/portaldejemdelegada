# Priorizar versão pelo sufixo numérico do nome do arquivo

## Objetivo
Quando houver várias escalas com o mesmo ID (`codigo`) cadastradas, o sistema deve exibir/usar sempre a de **maior número no final do nome do arquivo** (versão mais nova), independente da ordem/data em que foram enviadas ao sistema.

Exemplo — todas com ID `8634251`:
- `17JUL26_8634251_DAS 17H00 ÀS 01H00` → versão 0 (original)
- `17JUL26_8634251_DAS 17H00 ÀS 01H00 1` → versão 1
- `17JUL26_8634251_DAS 17H00 ÀS 01H00 2` → versão 2 ← esta será exibida

## Regra de extração da versão
A partir do `nome_arquivo` (sem a extensão `.pdf`), o sufixo numérico final define a versão:
- Sem número no final → versão `0`
- Termina em ` 1`, ` 2`, ` 10`, `_3`, `-4` → a versão é esse inteiro
- Empate no número → desempata pela data de envio mais recente (`enviado_em DESC`)

## O que muda no código

Todos os pontos abaixo hoje ordenam por `enviado_em DESC LIMIT 1`. Passarão a buscar todas as linhas do `codigo`, calcular a versão pelo nome e escolher a maior:

1. `src/lib/escalas.functions.ts`
   - `buscarEscalaAtual` (linhas ~144-149) — preview/download individual do usuário
   - `buscarEscalaSeExistir` (linhas ~177-183) — checagem no fluxo do novo relatório
   - `extrairPoliciaisDaEscala` (linhas ~258-264) — auto-preenchimento da equipe

2. `src/lib/pdf/merge-with-escala.server.ts`
   - `fetchEscalaInfo` (linhas ~322-342) — merge da escala no PDF final entregue ao admin

Uma função utilitária única `pickEscalaMaisRecente(rows)` centraliza a regra de versão, para garantir comportamento idêntico nos quatro pontos.

## Fora de escopo
- Não muda o cadastro de escalas pelo admin (a antiga continua no sistema, apenas deixa de ser a "vigente").
- Não muda o painel administrativo de listagem de escalas — lá continuam aparecendo todas as versões.
- Não altera nomes de arquivo já enviados nem renomeia nada no Storage.

## Detalhes técnicos
Regex de extração da versão a partir do `nome_arquivo` sem extensão:
```
/[\s_\-]?(\d+)\s*$/
```
Se casar, `versao = parseInt(match[1], 10)`; senão `versao = 0`.

Ordenação:
```
rows.sort((a, b) =>
  versao(b) - versao(a) ||
  Date.parse(b.enviado_em) - Date.parse(a.enviado_em)
)[0]
```
