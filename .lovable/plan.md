## Melhorias de robustez pré-produção

Implementar 4 melhorias no parser de escalas e adicionar painel administrativo de auditoria. Item 3 (coordenadas da assinatura) fica como está — a âncora dinâmica pela palavra "Assinatura" já é suficiente.

### 1. Ler "Comandante da Escala" do próprio PDF
Arquivo: `src/lib/escalas.functions.ts`
- Localizar no texto extraído a linha/bloco "Comandante da Escala" e capturar o RE imediatamente associado.
- Marcar o policial correspondente como comandante em vez de assumir o primeiro da lista.
- Fallback: se não encontrar, mantém o comportamento atual (primeiro = comandante) e registra aviso.

### 2. Aceitar hífen (e apóstrofo) em nomes
Arquivo: `src/lib/escalas.functions.ts`
- Ampliar o regex de tokens de nome de `[A-ZÁ-Ú]+` para incluir `-` e `'` (ex: SAINT-CLAIR, D'ALMEIDA).
- Revalidar com escalas já testadas para garantir que não quebra OPMs.

### 3. Aceitar variações no nome do arquivo (data/código)
Arquivo: `src/routes/novo-relatorio/index.tsx` (`preencherDaEscala`) e `parseCodigoDoNomeArquivo`
- Tornar o parser tolerante: aceitar separadores `_`, `-`, espaço; horários `HHhMM`/`HH:MM`/`HHMM`; datas `DDMMMYY`/`DDMMYYYY`.
- Se não conseguir extrair data/hora do nome, seguir sem preencher esses campos (não bloquear).

### 4. Log de auditoria de parsing incompleto
Nova tabela `escalas_parse_log` (via migração):
- Campos: `escala_id`, `codigo`, `quantidade_esperada` (lida do PDF), `quantidade_extraida`, `arquivo_nome`, `status` (`ok`/`incompleto`/`falha`), `detalhes` (jsonb), `created_at`.
- RLS: apenas admins leem; inserção via service_role.
- No `extrairPoliciais`: capturar o valor do campo "Quantidade" do PDF, comparar com o array extraído e gravar log (assíncrono, não bloqueia).

### 5. Painel admin: "Escalas com parse incompleto"
Nova rota: `src/routes/_authenticated/admin/parse-log.tsx`
- Lista os registros de `escalas_parse_log` com status ≠ `ok`, mostrando código, esperado vs. extraído, data.
- Link no menu admin existente.
- Permite ver detalhes (JSON) para diagnóstico e marcar como revisado.

### Observações
- Item 3 original (coordenadas fixas) intencionalmente fora — a âncora atual pela palavra "Assinatura" resolve.
- Nenhuma mudança em UX do fluxo do policial; apenas o backend fica mais tolerante e auditável.
