# Multi-unidade (Opção A) — um sistema, dados isolados por batalhão

Objetivo: permitir que vários batalhões usem o mesmo portal, cada um com suas escalas, seus relatórios e seu painel administrativo, sem que um enxergue os dados do outro. O usuário continua entrando só com RE + ID da escala.

Princípio central: **nada do que funciona hoje muda de comportamento para o 7º BC**. Todos os dados atuais são atribuídos automaticamente à unidade existente, e o sistema continua com uma única unidade ativa até que uma segunda seja criada.

## Fases

### Fase 1 — Base de unidades (banco)
- Transformar `configuracao_unidade` (hoje 1 linha fixa) em tabela `unidades` com várias linhas: nome curto, nome longo, subtítulo, descrição, logo, favicon, cor, rodapé, e-mail, e um **slug/código de acesso**.
- A linha atual (7º BC) vira a unidade nº 1 — nenhum dado se perde.
- Adicionar `unidade_id` (preenchido com a unidade 1 por padrão) em: relatórios, escalas, grupos de escala, subtipos DEJEM, locais e itens CPP, perfis, notificações, rascunhos, auditoria.
- Backfill de todas as linhas existentes para a unidade 1, depois tornar a coluna obrigatória.

### Fase 2 — Isolamento (RLS e funções)
- Função `unidade_do_usuario(uid)` (security definer) e RLS reescrita: cada admin só lê/edita linhas da própria unidade.
- Papel novo `super_admin` (só você) com visão consolidada opcional — separado de `administrador`, sem alterar o papel atual.
- Todas as funções `admin_estatisticas_*` passam a filtrar pela unidade do chamador.
- Storage: caminhos passam a ser `unidade-<id>/<arquivo>.pdf`; arquivos antigos continuam acessíveis pelo caminho antigo (leitura com fallback).

### Fase 3 — Resolução da unidade no fluxo do policial
- A unidade **nunca** vem do cliente por parâmetro solto. Ela é derivada do ID da escala: a escala já pertence a uma unidade, então o relatório herda essa unidade no servidor.
- Se o ID não existir em nenhuma unidade, mensagem clara de escala não encontrada (comportamento atual preservado).

### Fase 4 — Painel administrativo
- Cada admin vê apenas sua unidade; nada muda visualmente para quem só tem uma.
- Tela "Identidade da Unidade" passa a editar a unidade do próprio admin.
- Nova tela (só `super_admin`): criar unidade, criar o primeiro admin dela e definir identidade visual.

### Fase 5 — Onboarding e testes de isolamento
- `/bootstrap` continua funcionando para instalação nova; ganha o passo de criar a unidade inicial.
- Bateria de verificação antes de liberar o 2º batalhão: admin A não vê relatórios/escalas/estatísticas/PDFs de B, e vice-versa; downloads em lote e ZIP respeitam a unidade.
- Atualização do tutorial administrativo e do MIGRATION.md.

## Cuidados para não quebrar o que já funciona
- Cada fase é aplicada com valores padrão apontando para a unidade atual, então o sistema segue operando durante toda a migração.
- Colunas novas entram como opcionais, são preenchidas, e só depois viram obrigatórias.
- Nenhuma alteração em geração de PDF, assinatura, rascunhos, parser de escala ou nomes de arquivo.
- Verificação de build e do fluxo completo (preenchimento → envio → download no admin) ao fim de cada fase.

## Nota técnica
Migrações SQL em passos separados (schema → backfill → NOT NULL → RLS), funções `SECURITY DEFINER` para evitar recursão de RLS, e `GRANT` explícito em toda tabela nova.
