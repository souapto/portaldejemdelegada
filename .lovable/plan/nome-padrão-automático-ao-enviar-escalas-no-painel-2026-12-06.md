# Nome padrão automático ao enviar escalas no painel

## Objetivo
O envio atual continua igual: arquivos já no padrão (ex.: `17OUT26_8802563_DAS 07H00 ÀS 15H00.pdf`) são aceitos como hoje. Quando o arquivo vier com nome fora do padrão (`escala.pdf`, `download.pdf`...), o sistema lê o PDF e monta o nome sozinho.

## Como vai funcionar
- **DEJEM**: o sistema lê ID, data do serviço (Data Início) e horários dentro do PDF. O final do nome é o grupo escolhido no topo; em "Sem grupo", fica `DEJEM`.
  Exemplo: `17OUT26_8802563_DAS 07H00 ÀS 15H00 ESCOLAR 1ª CIA.pdf`
- **DELEGADA**: antes de salvar, abre uma janela perguntando o **nome da operação delegada**, já com ID, data e horários lidos do PDF. O nome é montado com a operação no final.
  Exemplo: `17OUT26_8802563_DAS 07H00 ÀS 15H00 OPERAÇÃO X.pdf`
- Se o sistema não conseguir ler algum dado do PDF, a mesma janela mostra o campo vazio para o administrador digitar (ID, data, início, término). Nada é salvo sem ID.
- Vários arquivos de uma vez: cada um fora do padrão é conferido um por vez; os que já estão no padrão seguem direto.

## Teste na prática
Enviar no 55º BPM/I, com conta temporária de administrador, o PDF 8802563 renomeado para `escala.pdf`: como DEJEM sem grupo, como DEJEM com grupo e como DELEGADA com nome de operação. Conferir o nome salvo na lista, o download e que o policial encontra a escala pelo ID. Depois apagar os envios de teste e a conta temporária.

## Detalhes técnicos
- Nova server function em `src/lib/escalas.functions.ts` que recebe o arquivo recém-enviado ao storage e reaproveita a extração existente (unpdf, rótulo "Data Início", horários) para devolver `{codigo, data_servico, hora_inicio, hora_termino}`.
- Fluxo em `src/routes/_authenticated/admin/escalas.tsx`: se `parseCodigoDoNomeArquivo` + regex de padrão não casarem, sobe o arquivo, extrai, abre diálogo de confirmação (obrigatório em DELEGADA para o nome da operação) e grava `nome_arquivo` via `buildEscalaFilename` (`tipo_servico` = grupo / `DEJEM` / nome da operação).
- Extrair a regex de "nome no padrão" para helper compartilhado em `src/lib/relatorio-nome-pdf.ts`, com testes para o nome montado em DEJEM com grupo, sem grupo e DELEGADA.
- Regra no AGENTS.md.
