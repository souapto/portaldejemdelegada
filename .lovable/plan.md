# Perfis de administrador + replicação por batalhão

## Situação atual (verificada)

O painel **já possui** criação de administradores: em `/admin/usuarios` existe o diálogo "Novo usuário", que chama a função de servidor `criarUsuarioAdmin` (cria login/senha, confirma e-mail, grava perfil e concede a role `administrador`). Também já existem: promover, revogar, redefinir senha e excluir. Ou seja, a parte de "criar perfil com login e senha de adm" está pronta — não é preciso reconstruí-la.

O que falta para replicar o sistema em outras unidades é que a **identidade do batalhão está fixa no código**: nome "Portal DEJEM/Delegada", logotipo `logo-7bc.png` e textos "7º BC" aparecem espalhados em 10+ arquivos (cabeçalho, login, tela pública de consulta, impressão, tutorial).

## Recomendação de arquitetura

Para unidades independentes (cada uma com seu link, seu ícone, seu banco e seus dados isolados), a melhor forma é **uma instância por batalhão**, e não multi-tenant numa base só. Motivos práticos: isolamento total dos dados (exigência natural de cada OPM), backup e retenção separados, e nenhum risco de um admin de uma unidade ver relatórios de outra.

Para que isso seja um trabalho de minutos por unidade, o projeto ganha um **arquivo único de configuração da unidade**. Clonar passa a ser: trocar 1 arquivo + 1 imagem + criar o backend novo.

## O que será feito

1. **Criar `src/config/unidade.ts`** com todos os dados da unidade num único lugar:
   - nome curto e nome completo da unidade (ex.: "7º BPM/M")
   - título do portal e subtítulo/descrição (usados em SEO e no cabeçalho)
   - caminho do logotipo e do favicon
   - rodapé institucional e e-mail de contato
   - opcionalmente sobrescrevível por variáveis de ambiente (`VITE_UNIDADE_NOME`, etc.), para trocar sem recompilar código.

2. **Substituir os textos e logos fixos** por leituras dessa configuração em: cabeçalho/`portal-shell`, tela de login, tela inicial de novo relatório, consulta pública por protocolo, impressão, tutorial e metadados (`__root`).

3. **Trocar o logotipo por um caminho único** (`/logo-unidade.png` em `public/`), mantendo o arquivo atual como padrão. Assim, replicar = substituir a imagem.

4. **Atualizar `MIGRATION.md`** com um roteiro "Replicar para outra unidade": criar novo projeto de backend, aplicar as migrações versionadas, editar `src/config/unidade.ts`, trocar o logo, subir no host e criar o primeiro administrador.

5. **Criar o primeiro administrador em instância nova**: adicionar um comando/servidor-função de bootstrap documentado (executado só quando não existe nenhum admin) para destravar o primeiro acesso, já que o painel exige um admin logado para criar outro.

## Detalhes técnicos

- `src/config/unidade.ts` exporta um objeto tipado, lido tanto no cliente quanto em `head()` das rotas; valores de ambiente via `import.meta.env.VITE_*` com fallback para os literais do arquivo.
- Nada muda no schema do banco — cada instância mantém as mesmas migrações em `supabase/migrations/`.
- O bootstrap do primeiro admin será uma rota `POST /api/public/bootstrap-admin` protegida por um segredo de ambiente (`BOOTSTRAP_TOKEN`) e que recusa a execução se já existir qualquer registro com role `administrador`.
- Se em algum momento o PDF precisar exibir o nome da unidade, ele passará a ler do mesmo objeto de configuração.

## Fora de escopo

- Não será criado modo multi-tenant (uma base com várias unidades).
- Nenhuma alteração no fluxo de preenchimento de relatórios.
