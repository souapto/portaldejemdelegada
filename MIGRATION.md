# Migração para fora da Lovable

Este documento descreve como mover o **Portal DEJEM/Delegada** para
hospedagem própria, sem dependência da plataforma Lovable.

O sistema já foi desenhado para ser portável. Todos os serviços que ele usa
são open-source: Supabase (banco/auth/storage), TanStack Start (framework),
Vite (build), Tailwind v4 (estilo). Não há dependência de IA proprietária,
CDN privada ou runtime fechado.

---

## 1. Panorama da dependência da Lovable

| Item | Ação na migração |
|------|------------------|
| `@lovable.dev/vite-tanstack-config` em `vite.config.ts` | Substituir pelo `vite.config.portable.ts` (já incluído) |
| `src/lib/lovable-error-reporting.ts` | Pode ser mantido — é *no-op* fora do preview da Lovable |
| Env vars `SUPABASE_*` / `VITE_SUPABASE_*` | Preencher com seu próprio projeto Supabase |
| `LOVABLE_API_KEY` | **Não é usado no código** — pode ignorar |
| Storage buckets (`relatorios_pdf`, `escalas_assinadas`) | Exportar do Supabase Cloud (ver seção 4) |
| Base de dados Postgres | Exportar do Supabase Cloud (ver seção 4) |

---

## 2. Passo a passo

### 2.1 Criar um projeto Supabase próprio

Você tem duas opções:

**A. Supabase Cloud (mais rápido)** — https://supabase.com
1. Crie um novo projeto.
2. Anote: `Project URL`, `anon key`, `service_role key`, `project ref`.

**B. Self-host** — https://supabase.com/docs/guides/self-hosting/docker
1. Rode o `docker compose` oficial em um servidor com Postgres 15+.
2. Ao final você terá as mesmas 3 chaves acima.

### 2.2 Aplicar as migrações

Toda a estrutura do banco está versionada em `supabase/migrations/`.
Rode-as em ordem no novo projeto:

```bash
# Opção A — via Supabase CLI
supabase link --project-ref <SEU_PROJECT_REF>
supabase db push

# Opção B — manual, uma migration de cada vez, via SQL Editor
# (arquivos ordenados por timestamp em supabase/migrations/)
```

### 2.3 Migrar os dados

No projeto Lovable atual:

1. **Exportar banco:** Cloud → Advanced settings → **Export data**.
   Gera um dump SQL com todas as tabelas do schema `public`.
2. **Exportar buckets:** baixe o conteúdo de `relatorios_pdf` e
   `escalas_assinadas` via Supabase Storage (dashboard ou CLI).

No projeto novo:
1. Importe o dump SQL (pgAdmin, `psql`, ou SQL Editor).
2. Faça upload dos arquivos para os buckets homônimos.

### 2.4 Trocar a configuração do Vite

```bash
# na raiz do projeto
mv vite.config.ts vite.config.lovable.ts.bak
mv vite.config.portable.ts vite.config.ts

# instalar os plugins que o wrapper trazia embutidos
bun add -d vite @vitejs/plugin-react vite-tsconfig-paths @tailwindcss/vite

# remover o wrapper da Lovable
bun remove @lovable.dev/vite-tanstack-config
```

### 2.5 Configurar variáveis de ambiente

Copie `.env.example` para `.env` (ou configure no painel do host) e
preencha com as chaves do projeto Supabase novo.

### 2.6 Escolher um host

O sistema roda em qualquer host que suporte Node 20+ ou runtime edge
compatível com nitro:

| Host | Como |
|------|------|
| **Cloudflare Pages/Workers** (recomendado — igual à Lovable) | `bun run build` + upload via `wrangler`. Em `vite.config.ts`, defina `tanstackStart({ target: "cloudflare-module" })`. |
| **Vercel** | `bun run build` + deploy padrão. Vercel detecta TanStack Start automaticamente. |
| **VPS / Docker** (Node 20+) | `bun run build && node .output/server/index.mjs` atrás de nginx/Caddy. |
| **Fly.io / Railway / Render** | Dockerfile ou buildpack Node. |

### 2.7 Regenerar tipos do Supabase (opcional)

O arquivo `src/integrations/supabase/types.ts` é gerado automaticamente na
Lovable. Fora dela, mantenha-o versionado como está ou regenere com:

```bash
bunx supabase gen types typescript --project-id <SEU_PROJECT_REF> > src/integrations/supabase/types.ts
```

### 2.8 Domínio e HTTPS

- Configure DNS apontando para o host escolhido.
- Defina `SITE_URL=https://seu-dominio` para que o QR code e os links do
  PDF apontem corretamente.

### 2.9 Identidade visual e primeiro administrador (nova instância)

A partir desta versão o sistema possui a tabela `public.configuracao_unidade`
(1 linha, `id = 1`) com nome do portal, unidade, cor principal, logo, favicon,
rodapé e descrição. As migrations já a criam com os valores padrão do 7º BC.

Ao subir uma nova instância (outro batalhão/unidade):

1. Aplique as migrations normalmente — a tabela virá preenchida com valores
   padrão.
2. Acesse `/bootstrap` antes de existir qualquer administrador.
3. Preencha os dados do primeiro administrador **e** da unidade:
   - nome curto (ex: `14º BPM`)
   - nome longo (ex: `14º Batalhão de Polícia Militar Metropolitano`)
4. Após o bootstrap, faça login e vá em **Identidade da Unidade** no painel
   administrativo para ajustar logo, favicon, cor principal, rodapé e e-mail.
5. O logo e favicon são convertidos em Base64 e guardados na própria tabela,
   então não dependem de bucket público.

> Atenção: `/bootstrap` só fica disponível enquanto não houver nenhum usuário
> com papel `administrador`. Depois do primeiro admin ela redireciona para `/auth`.

---

## 3. O que continua funcionando sem alteração

- Envio de relatórios (DEJEM/Delegada)
- Geração e cache de PDF
- Autenticação e autorização (roles administrador/usuário)
- QR code + rota pública `/consulta/<protocolo>`
- Painel administrativo, notificações, estatísticas
- Auditoria (`admin_auditoria`, `sistema_logs`)

---

## 4. Backup periódico recomendado

Independente da migração, mantenha uma rotina de backup:

- **Banco:** `pg_dump` semanal (ou snapshot automático do host).
- **Storage:** rsync semanal dos buckets para um S3/backup externo.
- **Código:** já está no Git — mantenha um mirror em GitHub próprio.

---

## 5. Suporte

Todo o código é seu. Não há telemetria enviada para a Lovable em produção
(o arquivo `lovable-error-reporting.ts` só reage a um hook do preview
interno da Lovable, que não existe em domínios externos).

Se precisar remover completamente qualquer referência à Lovable no bundle,
delete `src/lib/lovable-error-reporting.ts` e substitua sua única chamada
em `src/routes/__root.tsx` por um `console.error(error)`.
