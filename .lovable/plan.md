
# Fase 2 — Formulário público de envio de relatório

## 1. Mudança de acesso

- Usuários comuns **não** têm mais login. Remover as telas `/app/*` e o fluxo de cadastro.
- `/auth` fica apenas com **Login** (sem aba Cadastrar) — exclusivo do administrador.
- `/` (index) passa a redirecionar para `/novo-relatorio` (público). Administradores logados que acessarem `/` vão para `/admin`.
- Bloquear signup no cliente (aba removida) e desabilitar cadastros abertos em Auth Settings.
- Manter `_authenticated/admin/*` protegido; remover `_authenticated/app/*` e o `PortalShell` do usuário.

## 2. Banco de dados (migração)

Ajustes na tabela `relatorios`:
- Adicionar `tipo_servico text NOT NULL CHECK (tipo_servico IN ('DJEM','DELEGADA'))`.
- Adicionar `chefe_escala_posto`, `chefe_escala_nome`, `coordenador_posto`, `coordenador_nome` (text).
- Adicionar `enviado_em timestamptz NOT NULL DEFAULT now()`.
- Tornar `usuario_id` **nullable** (envio público) e remover default.
- Tornar obrigatórios (NOT NULL) os campos da Etapa 1/2/4: `numero_escala`, `opm`, `livro_id`, `protocolo`, `data_servico`, `hora_inicio`, `hora_termino`, `oficiais`, `pracas`, `total_efetivo`, `historico`.

Nova função e sequences para código no formato `DJEM-YYYY-000001` / `DEL-YYYY-000001`:
- Criar `relatorio_codigo_djem_seq` e `relatorio_codigo_del_seq`.
- Substituir `gerar_codigo_relatorio()` por `gerar_codigo_relatorio(_tipo text)` que devolve o prefixo correto.

Políticas RLS (form público):
- `relatorios`, `equipe`, `distribuicao`, `anexos`: adicionar policy `INSERT` para `anon` e `authenticated` (WITH CHECK true). Manter SELECT/UPDATE/DELETE restritos ao admin (`has_role(auth.uid(),'administrador')`).
- Ajustar GRANTs: `GRANT INSERT ON ... TO anon` nessas tabelas.

Storage bucket `escalas_assinadas` (já existe, privado):
- Adicionar policy de INSERT para `anon` + `authenticated` restrita ao prefixo `public/` (nome do arquivo gerado no cliente).
- SELECT continua exclusivo do admin.

## 3. Formulário multi-etapa `/novo-relatorio` (rota pública)

Novo arquivo `src/routes/novo-relatorio.tsx` + componentes em `src/components/relatorio/`.

Estrutura:
- Layout público simples (header institucional com título, sem sidebar).
- Barra de progresso (shadcn `Progress`) + stepper numerado (1..9) com indicação de etapa atual/concluídas; clicável para voltar.
- Botões **Voltar** / **Próximo** em todas as etapas; **Enviar** só na etapa 9.
- Validação por etapa via `react-hook-form` + `zod` (uma resolver por passo; avanço bloqueado até passar).
- Persistência automática em `localStorage` (chave `djem:rascunho`) a cada mudança; restaurar ao abrir; limpar após sucesso.
- Draft do arquivo PDF **não** é salvo em localStorage (só metadados: nome/tamanho); usuário reanexa se recarregar.

Etapas (conforme pedido do usuário):
1. **Identificação** — tipo de serviço (radio DJEM/Delegada), número escala, OPM, livro ID, protocolo, data, hora início/término.
2. **Efetivo** — oficiais, praças, **total automático** (readonly), viaturas 4 rodas, viaturas 2 rodas.
3. **Equipe** — tabela dinâmica (posto/grad., RE, nome, telefone) com Adicionar/Remover. Mínimo 1.
4. **Histórico** — textarea, mínimo 50 caracteres, contador live.
5. **Observações** — textarea (livre, opcional).
6. **Distribuição do efetivo** — tabela dinâmica (viatura, equipe, local). Mínimo 1.
7. **Responsáveis** — chefe de escala (posto + nome), coordenador operacional (posto + nome).
8. **Anexos** — input file `accept=application/pdf`, tamanho ≤ 20 MB, obrigatório; exibir nome/tamanho após seleção.
9. **Revisão** — resumo de todas as etapas em cards, com botão "Editar" que volta para a etapa correspondente. Botão **Enviar Relatório**.

## 4. Envio

Ordem no submit (client-side, usando `supabase` anônimo):
1. Upload do PDF em `escalas_assinadas/public/<uuid>-<slug>.pdf`.
2. Chamar RPC `gerar_codigo_relatorio(tipo)` para obter `codigo_relatorio`.
3. `insert` em `relatorios` (retornando `id`).
4. `insert` em `equipe` (bulk) e `distribuicao` (bulk).
5. `insert` em `anexos` com `tipo_arquivo='escala_assinada'` e caminho do storage.
6. Limpar rascunho do localStorage.
7. Navegar para `/novo-relatorio/sucesso` passando `{ codigo, enviado_em }` via search params.

Se qualquer passo falhar: toast de erro, manter rascunho, permitir retry.

## 5. Tela de sucesso `/novo-relatorio/sucesso`

- Ícone check + "Relatório enviado com sucesso".
- Exibe **Código do Relatório**, **Data** e **Hora do Envio** (formatados pt-BR).
- Botão **Novo Relatório** → volta a `/novo-relatorio` (rascunho já limpo).

## 6. Verificações finais

- Type-check limpo.
- Envio anônimo cria linha em `relatorios` + filhos + arquivo no bucket.
- Admin logado consegue ler as linhas (SELECT policy admin) — usuário anônimo não lê nada.
- Login admin continua redirecionando para `/admin`.
- Recarregar página no meio do formulário mantém o preenchimento (exceto PDF).

## Fora do escopo

Geração do PDF oficial do relatório e telas administrativas de consulta/pesquisa/detalhe.
