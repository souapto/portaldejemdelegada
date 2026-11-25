# Destacar o botão de envio do relatório

## O que muda
Na tela de pré-visualização do PDF final, o botão "Confirmar e enviar" fica pequeno ao lado do "Voltar". Ele passará a ser o elemento principal do rodapé:

- Botão grande, ocupando a largura toda no celular (altura maior, texto em caixa alta e negrito): **"ENVIAR RELATÓRIO"** com ícone de envio.
- Cor forte de destaque (verde de confirmação do tema) e pulso suave ao abrir a pré-visualização, como no botão Fiscalização.
- Pequena frase acima: "Confira o PDF e toque em ENVIAR RELATÓRIO para concluir."
- "Voltar" fica discreto (botão de contorno menor, abaixo no celular, à esquerda no computador).
- No popup de confirmação, o botão "Sim, enviar agora" também fica maior e com a mesma cor.
- Enquanto envia, o botão mostra "Enviando..." e fica bloqueado, como hoje.

## Detalhes técnicos
- Arquivo: `src/routes/novo-relatorio/index.tsx` (rodapé do Dialog de pré-visualização e do Dialog `confirmEnvio`).
- Adicionar token semântico de cor "sucesso" em `src/styles.css` se não existir, e reutilizar a animação de pulso já criada para o botão Fiscalização.
- Sem mudança na lógica de envio.
- Verificar via Playwright no viewport do celular (384px).
