## Objetivo
Adicionar uma etapa de pré-visualização do PDF antes do envio final do relatório, permitindo ao usuário revisar o documento exatamente como será gerado.

## Fluxo proposto
1. Usuário preenche todas as etapas do formulário.
2. Ao clicar em "Enviar" na etapa de revisão, em vez de submeter direto:
   - Gera o PDF em memória (sem salvar no banco).
   - Abre um modal/tela com o preview do PDF embutido (via `<iframe>` com blob URL).
3. Dentro do preview, dois botões:
   - **Voltar e editar** → fecha o preview, mantém dados no formulário.
   - **Confirmar e enviar** → executa o submit real (salva no banco + gera PDF final).

## Implementação técnica
- Criar server function `previewRelatorioPdf` em `src/lib/relatorio.functions.ts` que recebe os dados do formulário, gera o PDF via `relatorio-template.ts` e retorna o base64/bytes — **sem** gravar em `relatorios`.
- Em `src/routes/novo-relatorio/index.tsx`:
  - Novo estado `previewUrl: string | null` e `showPreview: boolean`.
  - Novo handler `handlePreview()` chamado no botão "Enviar" atual: chama `previewRelatorioPdf`, converte para Blob, cria `URL.createObjectURL`, abre modal.
  - Novo componente Dialog (shadcn) fullscreen com `<iframe src={previewUrl}>` ocupando a área central e footer com os dois botões.
  - Botão "Confirmar e enviar" chama o `onSubmit` já existente (que salva + gera PDF final).
  - `URL.revokeObjectURL` ao fechar o modal.

## Arquivos alterados
- `src/lib/relatorio.functions.ts` — adiciona `previewRelatorioPdf`.
- `src/routes/novo-relatorio/index.tsx` — adiciona estado, modal de preview e reorganiza o botão final.
