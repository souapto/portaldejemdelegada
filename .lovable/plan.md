# Fase 3 — Portal DEJEM/Delegada: Modernização e Escalabilidade

Escopo grande. Proponho entregar em blocos priorizados para manter estabilidade e permitir revisão incremental. Nada existente será quebrado — apenas adições e refatorações internas.

---

## Bloco 1 — Protocolo Digital + QR Code (fundação)

**Protocolo único** `PDJ-2026-000001` para todo relatório enviado.

- Migração:
  - Nova sequência `protocolo_seq`.
  - Nova coluna `relatorios.protocolo TEXT UNIQUE`.
  - Função `gerar_protocolo()` (SECURITY DEFINER) → `PDJ-YYYY-NNNNNN`.
  - Backfill dos relatórios existentes.
  - Trigger `BEFORE INSERT` que preenche `protocolo` se nulo.
- Server functions: retornar `protocolo` em list/detail/success.
- UI: exibir protocolo em
  - `/admin` (dashboard: últimos relatórios)
  - `/admin/relatorios` (tabela + cards mobile)
  - `/admin/relatorios/$id` (detalhe)
  - `/novo-relatorio/sucesso` (tela de confirmação)
  - Rodapé do PDF (template).
- **QR Code**:
  - Lib: `qrcode` (server-side, gera dataURL PNG).
  - Rota pública de consulta: `/consulta/$protocolo` (somente leitura, mostra dados essenciais + status). Requer login como admin OU exibe apenas metadados públicos (código, data, OPM, tipo) para verificação de autenticidade. **Confirmar comportamento desejado abaixo.**
  - QR aponta para `https://<host>/consulta/$protocolo`.
  - Inserido no rodapé do PDF (`relatorio-template.ts`).

## Bloco 2 — Notificações internas

- Tabela `notificacoes` (id, tipo, titulo, mensagem, relatorio_id, lida, criado_em, destinatario_role).
- Trigger `AFTER INSERT` em `relatorios` → cria notificação `novo_relatorio` para role `administrador`.
- Server fn: `listNotificacoes`, `marcarComoLida`, `contarNaoLidas`.
- UI: sino no header do admin com badge de contador + painel dropdown.
- **Arquitetura para futuras integrações** (sem implementar):
  - Tabela `notificacao_canais` (email/whatsapp/teams — flags por usuário).
  - Coluna `notificacoes.canais_enviados JSONB`.
  - Stub de `dispatcher` em `src/lib/notifications/` com adapters vazios.

## Bloco 3 — Pesquisa Global + Autocomplete

- **Pesquisa global**: campo no header admin.
  - Server fn `pesquisaGlobal(q)` usando `ilike` OR em: `codigo_relatorio`, `protocolo`, `numero_escala`, `livro_id`, `opm`, `chefe_escala_nome`, `coordenador_nome`, `historico`, `observacoes`, `tipo_servico`.
  - Também busca em `equipe.nome/re` e `distribuicao.local`.
  - Debounce 250ms + resultados agrupados em popover.
- **Autocomplete**: server fn `sugestoes(campo, q)` que retorna DISTINCT dos valores já usados (`opm`, `chefe_escala_nome`, `coordenador_nome`, `livro_id`, viaturas, locais). Componentes reutilizáveis `<AutocompleteInput />` aplicados no formulário `/novo-relatorio`.

## Bloco 4 — Estatísticas

- Nova rota `/admin/estatisticas` com:
  - Filtros: ano, mês, tipo, OPM.
  - Gráficos (Recharts, já em uso no shadcn): barras por mês, pizza por tipo, top OPMs.
  - Cartões: total policiais empregados, viaturas, tempo médio entre `data_servico` e `enviado_em`.
  - Exportação Excel/PDF/CSV reaproveitando `exportRelatoriosAdmin` + nova `exportEstatisticas`.
- Server fn `getEstatisticas(filtros)` agregando via SQL.

## Bloco 5 — Logs / Auditoria estendida

- Reaproveita `admin_auditoria` + nova tabela `sistema_logs` (nivel, categoria, mensagem, contexto JSONB, user_id, ip, ua, duracao_ms, criado_em).
- Middleware server `withLogging` que envolve server fns críticas e mede tempo.
- Eventos: login/logout (via `onAuthStateChange` → server fn `registrarEvento`), consultas, downloads, visualizações, erros.
- Sem UI de visualização nesta fase — só coleta (preparação para dashboard futuro).

## Bloco 6 — PWA

- `vite-plugin-pwa` com `registerType: autoUpdate`, `injectRegister: null`.
- Wrapper de registro guardado (bloqueia preview/dev/iframe/`?sw=off`).
- Manifest: nome "Portal DEJEM/Delegada", theme color institucional, ícones 192/512/maskable, splash iOS.
- Ícones gerados via imagegen.
- `NetworkFirst` para navegação, `CacheFirst` para hashed assets, exclui `/~oauth` e `/api/public/*`.

## Bloco 7 — Desempenho e Modularização

- Paginação já existe em relatórios; adicionar em auditoria/notificações.
- Lazy load das rotas admin pesadas (estatísticas).
- Reorganizar `src/lib/` em módulos:
  ```text
  src/modules/
    relatorios/     (schema, functions, pdf)
    admin/          (functions, componentes)
    notifications/  (functions, dispatcher stub)
    estatisticas/   (functions)
    auditoria/      (functions, logger)
  ```
  Manter re-exports em `src/lib/*` para não quebrar imports existentes.
- Revisão: remover componentes órfãos, padronizar nomes (`camelCase` funções, `PascalCase` componentes), tipagem estrita.

---

## Detalhes técnicos-chave

- Migrações SQL separadas por bloco (mais fáceis de revisar/aprovar).
- Todas as novas tabelas: `GRANT` + `RLS` + policies escopadas.
- `qrcode` roda no worker (pure JS, compatível).
- Rota `/consulta/$protocolo` — precisa decisão de acesso (ver pergunta).
- Nenhuma alteração em fluxos existentes de envio/edição/exclusão.
- Total estimado: ~8 migrações, ~15 arquivos novos, ~20 editados.

---

## Antes de começar, 2 perguntas rápidas

1. **Rota `/consulta/$protocolo` (QR Code)**: deve ser **pública** (qualquer um com o QR vê os dados básicos do relatório — código, protocolo, data, OPM, tipo, chefe de escala) ou **restrita** (exige login)? Recomendo **pública com dados mínimos** para servir como verificação de autenticidade.

2. **Ordem de execução**: prefere que eu entregue **tudo em uma rodada grande** (mais demorado, revisão pesada) ou **bloco por bloco** confirmando entre eles (mais seguro)? Recomendo bloco por bloco, começando pelos Blocos 1+2 (protocolo, QR, notificações) juntos, que são a base para os demais.
