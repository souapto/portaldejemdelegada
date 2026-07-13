# Robustez de longo prazo + Portabilidade fora da Lovable

## 1. Dependência da Lovable — o que existe hoje

| Item | O que é | Impacto se sair da Lovable |
|---|---|---|
| `@lovable.dev/vite-tanstack-config` (vite.config.ts) | Wrapper que agrupa plugins do Vite (TanStack Start, Tailwind v4, path alias, alvo Cloudflare, injeção de env) | **Precisa ser desmontado** — substituir pelo `vite.config.ts` "cru" com os mesmos plugins |
| `src/lib/lovable-error-reporting.ts` | Envia erros para `window.__lovableEvents` (só existe no preview da Lovable) | **Já é no-op fora da Lovable** — nada quebra, mas pode remover |
| `src/server.ts` + `src/lib/error-capture.ts` | Wrapper SSR que preserva stack de erros | Portável, sem dependência da Lovable |
| Alvo de build: Cloudflare Workers (via nitro) | Escolha do wrapper | Continua compatível com Cloudflare, Vercel Edge, Node adapter |
| Supabase (`src/integrations/supabase/*`) | Cliente + tipos gerados | **Totalmente portável** — Supabase é open-source, self-hostável |
| Storage buckets `relatorios_pdf`, `escalas_assinadas` | Supabase Storage | Portável |
| `LOVABLE_API_KEY` | Provisionado pela Lovable (AI Gateway) | **Não é usado no código** — nenhuma dependência real |

**Conclusão:** ao migrar, o único trabalho real é reescrever `vite.config.ts` (~30 linhas) e configurar um projeto Supabase próprio (URL + chaves). O restante roda em qualquer host que suporte SSR.

## 2. Estratégia de portabilidade

**Nada disso quebra o funcionamento na Lovable hoje** — são preparações:

1. **Documentar migração:** criar `MIGRATION.md` com passo-a-passo:
   - vite.config.ts alternativo (sem `@lovable.dev/vite-tanstack-config`)
   - env vars necessárias (`.env.example`)
   - export do Supabase (Cloud → Advanced → Export data)
   - opções de host: Cloudflare Pages, Vercel, VPS com Node
2. **Isolar código da Lovable:** `reportLovableError` já é seguro (verifica se o hook existe). Manter.
3. **Criar `.env.example`** com todas as variáveis (`VITE_SUPABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SITE_URL`).
4. **Sem lock-in em AI Gateway:** o sistema não usa Lovable AI — nenhum trabalho necessário.

## 3. Bugs / riscos de crescimento identificados

### CRÍTICOS (afetam desempenho conforme o volume cresce)

**A. Falta de índices no banco**
Consultas admin usam `ilike '%texto%'` em ~9 colunas de `relatorios`. Com 10k+ registros isso vira full-scan. Além disso, ordenações e filtros por data não têm índice.
- Adicionar índices: `enviado_em DESC`, `data_servico`, `tipo_servico`, `usuario_id`, `protocolo`, `codigo_relatorio`
- Adicionar índice trigram (`pg_trgm`) em `opm`, `chefe_escala_nome`, `coordenador_nome` para acelerar `ilike`
- Índices em `notificacoes(destinatario_role, lida, criado_em)` e `admin_auditoria(admin_id, criado_em)`

**B. Estatísticas puxam 20 mil linhas para o servidor Node e agregam em JS**
`getAdminEstatisticas` faz `SELECT ... LIMIT 20000` e agrega em JavaScript. Passa de 20k relatórios e trava.
- Trocar por funções SQL (`group by`) — cabe em uma migration com 3 RPCs (`estatisticas_por_mes`, `estatisticas_por_opm`, `estatisticas_totais`).

**C. `listUsuariosAdmin` carrega todos os relatórios para contar**
Faz `select("usuario_id").from("relatorios")` sem limite para contar por usuário. Explode com o tempo.
- Substituir por RPC com `count(*) group by usuario_id`.

### MÉDIOS (evitam problemas futuros)

**D. Sem política de retenção**
`admin_auditoria`, `sistema_logs`, `notificacoes` crescem para sempre.
- Adicionar índices e migration opcional com função `limpar_logs_antigos(dias int)` (não roda automático — o admin decide quando).

**E. Notificações sem paginação**
`listNotificacoes` retorna todas as notificações não lidas. Se acumular, degrada.
- Limitar a 50 recentes + botão "carregar mais".

**F. Regeneração de PDF sem cache-busting explícito**
Se um relatório for editado, o PDF em storage fica desatualizado até "Regerar PDF" manual.
- Já existe botão manual — apenas documentar comportamento.

### BAIXOS (qualidade de código)

**G. Duplicação de filtros em `listRelatoriosAdmin` / `exportRelatoriosAdmin` / `getAdminEstatisticas`**
Mesma lógica de "ano/mês/tipo/OPM" copiada em 3 lugares.
- Extrair para helper `aplicarFiltrosRelatorios(query, filtros)` em `.server.ts`.

**H. Cores dos gráficos usam `hsl(var(--primary))`**
Tailwind v4 nesta stack usa tokens diretos em `styles.css` — precisa validar se `--primary` resolve dentro do Recharts (renderiza fora do escopo Tailwind).
- Trocar por cores lidas via `getComputedStyle` ou tokens hex diretos.

## 4. Ordem de execução proposta

**Bloco 1 — Robustez de banco (uma migration):**
- Índices + `pg_trgm` + RPCs de estatísticas + RPC de contagem de usuários + função `limpar_logs_antigos`

**Bloco 2 — Refatoração do backend:**
- Trocar `getAdminEstatisticas` e `listUsuariosAdmin` para usar as RPCs
- Extrair helper de filtros
- Paginação em notificações
- Corrigir cores dos gráficos

**Bloco 3 — Portabilidade:**
- Criar `MIGRATION.md` + `.env.example` + `vite.config.portable.ts` (referência, não usado)

**Sem alterações em:** fluxo de envio, edição, exclusão, PDF, auth, layouts existentes.

## 5. Perguntas antes de executar

1. **Retenção de logs** — quer que eu configure execução automática (via pg_cron) para apagar `sistema_logs`/`admin_auditoria` com mais de X dias, ou deixa como função manual que o admin roda quando quiser? *(Recomendo manual.)*
2. **Executar os 3 blocos de uma vez** ou um por vez? *(Recomendo os 3, pois nenhum altera funcionalidade visível — só desempenho e organização.)*
