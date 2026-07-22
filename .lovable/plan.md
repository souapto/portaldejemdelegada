## Problema
No iPhone o modal mostra "Página 1 de 2" mas a segunda página não aparece (o iframe renderiza só a primeira página do blob multi-página, e o fallback de split por página não está sendo acionado corretamente).

## Solução

### 1. Corrigir a exibição de todas as páginas inline
Em `src/components/relatorio/pdf-inline-viewer.tsx`:
- Quando o modo canvas (pdfjs) falhar no iOS antigo, **sempre** dividir o PDF em N blobs de 1 página com `pdf-lib` e renderizar cada um em um `<iframe>` separado (um por página). Assim o Safari mostra todas as páginas, cada uma no seu próprio frame.
- Garantir que o loop de split rode antes de exibir "Página X de Y" — hoje ele está mostrando o contador mas caindo num único iframe com o PDF inteiro.
- Ajustar altura de cada iframe dinamicamente (via proporção A4/paisagem detectada por página) para não cortar conteúdo.

### 2. Reintroduzir o botão "Abrir em nova aba" como fallback de segurança
- Adicionar botão discreto no rodapé do modal: **"Abrir PDF completo em nova aba"**.
- Também adicionar botão **"Baixar PDF"** ao lado.
- Estes botões usam o mesmo blob URL já gerado — não interferem no fluxo de envio (o rascunho continua salvo no servidor, então mesmo se o usuário fechar a aba consegue retomar com RE + ID).
- Aviso curto acima dos botões: *"Se não conseguir ver todas as páginas acima, abra em nova aba para conferir."*

### 3. Manter o fluxo de envio intacto
- Os botões **Confirmar e enviar** / **Voltar e editar** permanecem no rodapé fixo.
- Nenhuma mudança em lógica de assinatura, rascunho ou envio.

## Arquivos afetados
- `src/components/relatorio/pdf-inline-viewer.tsx` (única mudança)

## Resultado esperado
- iPhone/Safari antigo: vê todas as páginas empilhadas inline (via split + iframes individuais).
- Se ainda houver falha crítica: usuário tem botão "Abrir em nova aba" como escape, sem perder o rascunho.
