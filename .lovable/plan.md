## Objetivo

Trocar a seleção automática de CPP (via botão que abre o PDF) por uma **lista fixa** no campo "Local de Emprego", com opções diferentes conforme o **tipo de serviço** (DEJEM ou DELEGADA), mantendo o campo "Outro" para digitação livre. Criar no painel do admin uma tela para **adicionar/editar** essas opções.

## Mudanças na Etapa 6 (Distribuição)

Remover os botões `CppPickerButton` da Etapa 6 (tanto o botão global no topo da etapa quanto o por linha de equipe). O select "Local de Emprego" deixa de ser fixo (`CPP-1` a `CPP-10`) e passa a ser alimentado dinamicamente a partir do banco, filtrando pelo `tipo_servico` escolhido na Etapa 1.

Opções padrão pré-populadas:

- **Ambos (DEJEM e DELEGADA)**: `CPP-1`, `CPP-2`, …, `CPP-10`
- **DEJEM (extras)**: `CPP Éden`, `CPP RPM`
- **DELEGADA (extras)**: `Operações`, `Mercado Municipal – dia de semana`, `Mercado Municipal – sábado`, `Delegada Parques`, `Delegada Washington Luiz x Comitre`
- **Outro (digitar)** — continua exatamente como hoje

Se o `tipo_servico` ainda não foi escolhido, o select mostra aviso "Selecione o tipo de serviço na Etapa 1".

O botão global "Escolher CPP" que aparece no topo da tela em todas as etapas **também será removido** (é parte do mesmo fluxo automático). O download do PDF do CPP continua disponível para o admin no painel administrativo (menu CPP), sem mudança.

## Novo painel administrativo: "Locais de CPP"

Novo item no menu do admin (dentro do grupo CPP já existente) chamado **"Locais (Lista)"**, separado das telas atuais "CPP DEJEM" e "CPP DELEGADA" (que continuam gerenciando os PDFs).

Nessa tela o admin pode:
- Ver duas listas (DEJEM e DELEGADA) lado a lado
- Adicionar um novo local (nome + grupo)
- Editar o nome de um local existente
- Ativar/desativar um local (soft-delete via flag `ativo`) — assim relatórios antigos que referenciam o nome não quebram
- Reordenar (campo `ordem` numérico) para controlar a ordem no dropdown do usuário

## Detalhes técnicos

**Nova tabela** `public.cpp_locais`:

```text
id           uuid  pk
grupo        text  ('DEJEM' | 'DELEGADA')  -- CHECK
nome         text  not null
ordem        int   default 0
ativo        bool  default true
criado_em    timestamptz default now()
atualizado_em timestamptz default now()
UNIQUE (grupo, nome)
```

- GRANTs: `SELECT, INSERT, UPDATE, DELETE` para `authenticated`, `ALL` para `service_role`. `SELECT` para `anon` (o formulário público precisa listar).
- RLS:
  - `SELECT` liberado para `anon` e `authenticated` quando `ativo = true` (formulário público)
  - `SELECT` completo para admin
  - `INSERT / UPDATE / DELETE` apenas para `administrador` (via `has_role`)
- Seed na mesma migração com todas as opções listadas acima (10 CPPs numerados + extras por grupo).

**Server functions** (`src/lib/cpp-locais.functions.ts`):
- `listarCppLocaisPublico({ grupo })` — sem auth, retorna nomes ativos ordenados; alimenta o dropdown público.
- `adminListarCppLocais()` — admin, retorna todos.
- `adminCriarCppLocal({ grupo, nome, ordem })`
- `adminAtualizarCppLocal({ id, nome?, ordem?, ativo? })`
- `adminExcluirCppLocal({ id })` — hard delete (o admin pode preferir desativar).

**Frontend**:
- `src/components/relatorio/dynamic-tables.tsx`: remover import e usos de `CppPickerButton`; constante `LOCAIS_CPP` deixa de ser fixa; receber lista via prop `opcoesLocalCpp: string[]` já resolvida pelo pai.
- `src/routes/novo-relatorio/index.tsx`: remover `cppEscolhido`, `aplicarCpp`, `aplicarCppNaLinha`, `CppPickerButton` do header e chamada em `DistribuicaoStep`. Adicionar `useQuery` que chama `listarCppLocaisPublico` com base em `form.watch("tipo_servico")` e passa `opcoesLocalCpp` para o `DistribuicaoStep`.
- Remover a chave `nSTORAGE_KEY` (persistência do CPP escolhido) das rotinas de limpar/reidratar rascunho.
- Nova rota `src/routes/_authenticated/admin/cpp/locais.tsx` com CRUD (tabela + diálogo de criação/edição). Adicionar link no menu admin existente.

**Compatibilidade**:
- Relatórios já salvos continuam mostrando o `local` como texto — não há migração de dados.
- O modo "Outro (digitar)" continua funcionando exatamente como hoje.

## Fora do escopo

- Nenhuma alteração em `cpp_itens` (PDFs do CPP) nem nas rotas admin `cpp/dejem` e `cpp/delegada`.
- Nenhuma alteração no PDF gerado do relatório — o campo `local` continua sendo salvo/renderizado como texto.
