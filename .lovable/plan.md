## Objetivo
Adicionar um botão **"Tutorial"** na tela inicial (`/novo-relatorio`, antes de RE/ID) que abre um modal em formato de carrossel, com uma tela simulada por etapa recriada em HTML/CSS + texto de orientação sobre como preencher.

## UX do tutorial
- Botão discreto no topo da tela inicial, ao lado do bloco de RE/ID (com ícone `HelpCircle` e texto "Tutorial").
- Ao clicar, abre um `Dialog` grande (responsivo, tela cheia no mobile).
- Rodapé: `Anterior` / `Próximo` + indicador "Passo X de N" + botão `Fechar`.
- Cada passo mostra:
  - Título ("Etapa 1 — Serviço e efetivo", etc.).
  - Uma **mini-recriação em HTML/CSS** da tela correspondente, com dados fictícios já preenchidos (ex.: RE 123456, escala 8649043, CPP-3, integrantes de exemplo).
  - Um bloco de **dicas de preenchimento** com bullets curtos.

## Etapas cobertas (uma por passo)
1. Tela inicial — RE + ID da escala + botão CPP + botão Continuar.
2. Etapa 1 — Serviço (DEJEM/Delegada), subtipo, mapa força, efetivo, data/horário.
3. Etapa 2 — Encarregado (posto, nome, RE, telefone, assinatura, marcar como Chefe de Escala).
4. Etapa 3 — Integrantes (auto-import da escala, marcar ausente, telefone/assinatura inline).
5. Etapa 4 — Ausências (Processo SEI) e descrição das ocorrências.
6. Etapa 5 — Observações/alterações.
7. Etapa 6 — Distribuição das equipes (chips de policiais, QRA, local de emprego / CPP por equipe, viaturas).
8. Etapa final — Protocolo de resultado + envio + como acompanhar / baixar depois.

## Arquivos
- **Novo:** `src/components/tutorial/tutorial-dialog.tsx` — componente autocontido com estado do passo atual, array de passos e conteúdo de cada mock.
- **Novo:** `src/components/tutorial/mock-screens.tsx` — componentes de mock em HTML/CSS (um por etapa), usando Tailwind + tokens já existentes para parecer com a UI real, sem lógica de formulário.
- **Editar:** `src/routes/novo-relatorio/index.tsx` — importar `TutorialDialog`, renderizar o botão "Tutorial" no topo da tela inicial (antes de o usuário entrar no formulário), controlar `open` via `useState`.

## Fora do escopo
- Não altera formulário, validações, PDFs, backend ou schema.
- Não persiste "tutorial já visto" — abre sempre por clique manual.
- Sem imagens geradas / sem prints reais — telas são reconstruídas em HTML puro.
