## Problema
A renderização por canvas (pdfjs) e o split por página estão falhando em vários navegadores — no Android o iframe individual mostra apenas o placeholder "Abrir" ao invés do PDF. Precisamos voltar ao leitor nativo simples que funcionava na maioria dos aparelhos.

## Solução

### 1. Reverter `PdfInlineViewer` para leitor nativo único
Em `src/components/relatorio/pdf-inline-viewer.tsx`:
- Remover toda a lógica de pdfjs, canvas, split com pdf-lib e renderização por página.
- Exibir um único `<iframe src={url}>` ocupando toda a área do modal, deixando o navegador usar seu leitor nativo (que já suporta multi-página com scroll/zoom em Chrome, Firefox, Edge e a maioria dos Android).
- Manter altura 100% do container e background branco.

### 2. Botões de fallback abaixo do PDF
Logo abaixo do iframe (dentro do mesmo scroll do modal), mostrar sempre:
- Aviso curto: *"Se a pré-visualização acima não aparecer, use os botões abaixo."*
- Botão **Abrir em nova aba** (`<a target="_blank" href={url}>`)
- Botão **Baixar PDF** (`<a download>`)

Sem detecção de erro — sempre visíveis, como rede de segurança universal.

### 3. Manter rodapé de envio intacto
Os botões **Confirmar e enviar** / **Voltar e editar** no rodapé fixo do modal continuam iguais. Nenhuma mudança em lógica de assinatura, rascunho ou envio.

## Arquivos afetados
- `src/components/relatorio/pdf-inline-viewer.tsx` (simplificação drástica — volta a ~30 linhas)

## Resultado esperado
- Chrome Android / Firefox / desktop: leitor nativo mostra todas as páginas com zoom e scroll normalmente.
- Safari iOS antigo ou navegador que não renderiza inline: usuário usa "Abrir em nova aba" logo abaixo, sem perder o rascunho (já persistido no servidor).
