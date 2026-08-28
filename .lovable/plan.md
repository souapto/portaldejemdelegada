# Painel do Admin: navegação organizada e moderna

Hoje o painel tem 10 itens soltos na barra lateral (que abre fechada por padrão) e, na Visão Geral, os mesmos 10 atalhos repetidos como cartões iguais, todos com o mesmo peso visual. Resultado: nada indica o que é rotina diária e o que é configuração ocasional, e é preciso procurar.

## O que muda

### 1. Menu lateral em seções (não mais lista plana)

Os itens passam a ficar agrupados por finalidade, com a seção do item atual sempre aberta:

```text
OPERAÇÃO (dia a dia)
  Visão Geral
  Relatórios Recebidos      [badge: novos não baixados]
  Escalas Importadas
  Estatísticas

CADASTROS
  Grupos de Escalas
  Tipos de Serviço
  Locais de Emprego (CPP)
  Documentos CPP

SISTEMA
  Administradores
  Identidade da Unidade
  Unidades (só super admin)
  Tutorial
```

A barra lateral passa a abrir expandida no desktop (fica recolhida só no celular), e o item ativo fica destacado.

### 2. Busca rápida por atalho (Ctrl/Cmd + K)

Campo de busca no topo e paleta de comandos: digitar "escala", "CPP", "usuário" leva direto à tela, sem precisar caçar no menu.

### 3. Visão Geral reorganizada por prioridade

- **Faixa "Precisa de atenção"** no topo: relatórios novos ainda não baixados, envios com data suspeita e falhas de importação de escala — cada um clicando direto no filtro correspondente.
- **KPIs** logo abaixo (mantidos, mas em bloco único e compacto).
- **Atalhos agrupados** nas mesmas 3 seções do menu, em vez de 10 cartões idênticos: os de Operação em destaque (cartão grande), Cadastros e Sistema em lista compacta.
- Gráficos permanecem, movidos para o fim da página.

### 4. Cabeçalho mais útil

Título da página atual + trilha (breadcrumb), botão Voltar, busca, sino de notificações, tema e menu do usuário reunidos de forma consistente em todas as telas do admin.

### 5. Celular

Barra inferior fixa com os 4 itens de Operação; o restante entra no menu lateral deslizante. Cartões e tabelas continuam roláveis como hoje.

## Detalhes técnicos

- `src/components/portal-shell.tsx`: aceitar `items` agrupados (`{ label, items[] }`), renderizar um `SidebarGroup` por seção, `defaultOpen` verdadeiro em desktop via `useIsMobile`, e slot de busca no header.
- `src/routes/_authenticated/admin/route.tsx`: substituir a lista plana por grupos e incluir Tutorial/Unidades (hoje ausentes no menu lateral); Unidades condicionado a super admin.
- Novo `src/components/admin/admin-command-palette.tsx` usando `@/components/ui/command` (`CommandDialog`), com atalho global Ctrl/Cmd+K.
- `src/components/admin/admin-quick-nav.tsx`: aceitar seções e dois tamanhos de cartão (destaque/compacto).
- `src/routes/_authenticated/admin/index.tsx`: nova ordem (atenção → KPIs → atalhos → gráficos); a faixa de atenção reaproveita os contadores já retornados por `getAdminStats` e o filtro de "não baixados" já existente em `/admin/relatorios`.
- Sem mudanças de banco, de permissões ou nas funções de servidor existentes; apenas apresentação e navegação.
