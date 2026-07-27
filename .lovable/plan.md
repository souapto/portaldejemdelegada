
## Objetivo

Adicionar no painel administrativo um menu **"Tutorial"** com explicações simples e visuais de cada função disponível, voltado para usuários leigos, incluindo o fluxo geral do sistema.

## O que será criado

### 1. Nova rota `/admin/tutorial`
- Card no menu principal do admin (grid de blocos grandes) com ícone `BookOpen` e label **"Tutorial do Painel"**.
- Botão "Voltar" no cabeçalho, seguindo o padrão das outras telas admin.

### 2. Estrutura da página
Layout em seções acordeão (`Accordion` do shadcn), cada uma cobrindo um módulo do painel:

1. **Visão geral do fluxo** — diagrama textual simples explicando: admin envia escala → policial preenche relatório → admin recebe → relatório expira em 1 ano.
2. **Escalas** — como enviar escalas (individual e em lote), versionamento por sufixo numérico (ex: "…1", "…2"), como substituir uma versão.
3. **Relatórios Recebidos** — como visualizar, baixar individual, baixar em lote (ZIP), excluir, o que significa "Data suspeita".
4. **Dashboard / Estatísticas** — o que cada KPI representa (total de relatórios, heatmap, ranking de OPMs).
5. **CPP (DEJEM / DELEGADA)** — como cadastrar/editar locais que aparecem para o policial na Etapa 6.
6. **Usuários / Permissões** — quem pode acessar o painel.
7. **Expurgo automático** — explicação do cron de 1 ano.
8. **Dicas de uso mobile** — recomendações para o policial.

Cada seção terá:
- Ícone da função (mesmo do card do menu, para associação visual).
- Parágrafo curto em linguagem simples ("O que faz").
- Lista numerada de passos ("Como usar").
- Bloco de aviso quando relevante (`Alert` do shadcn).

### 3. Fonte única de conteúdo
Criar `src/lib/admin-tutorial-content.ts` exportando um array tipado:

```ts
export type TutorialSection = {
  id: string;
  icon: LucideIcon;
  title: string;
  summary: string;
  steps: string[];
  warnings?: string[];
  relatedRoute?: string;
};
```

A página `/admin/tutorial` faz `map` desse array. Assim, adicionar/editar tutoriais é só editar um arquivo.

### 4. Sobre "atualizar automaticamente ao inserir novas funcionalidades"

Não é tecnicamente possível gerar tutorial 100% automático — o sistema não sabe explicar em português o que uma função nova faz sem que alguém escreva. O que dá para fazer, e será feito:

- **Convenção de manutenção**: comentário no topo do arquivo `admin-tutorial-content.ts` avisando "ao adicionar nova função no painel admin, adicione uma entrada aqui".
- **Aviso visual no rodapé do tutorial**: "Última atualização: <data do build>" usando `import.meta.env.BUILD_DATE` ou a data do último commit do arquivo de conteúdo, para o admin saber se o tutorial está sincronizado.
- **Sempre que eu (Lovable) adicionar novas funcionalidades ao painel admin em conversas futuras, atualizarei este arquivo junto** — fica registrado como parte do fluxo padrão.

## Arquivos afetados

- **Criar** `src/routes/admin/tutorial.tsx`
- **Criar** `src/lib/admin-tutorial-content.ts`
- **Editar** `src/routes/admin/index.tsx` (ou componente do menu admin) — adicionar card "Tutorial do Painel".

## Fora de escopo

- Screenshots dentro do tutorial (o tutorial atual do usuário policial já usa PDF com prints; este é textual dentro do painel para ser rápido de consultar).
- Vídeos ou tour interativo.

Confirma que posso implementar assim?
