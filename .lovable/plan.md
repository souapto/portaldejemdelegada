## Plano

1. **Garantir transparência real da assinatura**
   - Ajustar a exportação da assinatura para recortar somente a área desenhada, mantendo o PNG transparente.
   - Evitar que partes vazias do canvas sejam salvas junto com a assinatura e virem um “retângulo” sobre o PDF.

2. **Reduzir o tamanho da assinatura**
   - Diminuir a escala atual usada no relatório e na escala anexada.
   - Manter a assinatura maior que antes, mas sem exagero e sem cobrir informações do PDF.

3. **Corrigir o alinhamento na linha**
   - Desenhar a assinatura usando uma âncora consistente próxima à linha do campo.
   - Ajustar separadamente:
     - assinaturas dos integrantes no relatório;
     - assinatura do chefe no relatório;
     - assinatura do chefe na escala original anexada.

4. **Compatibilidade com assinaturas antigas**
   - Mesmo que uma assinatura antiga tenha fundo branco, tentar tratar/remover o branco ao inserir no PDF para reduzir o problema.
   - Ainda assim, assinaturas refeitas após a correção ficarão melhores porque já serão salvas transparentes e recortadas.

5. **Verificação**
   - Gerar/inspecionar o resultado visual do PDF após a alteração para confirmar:
     - sem quadrado branco cobrindo texto/linha;
     - assinatura menor;
     - assinatura posicionada sobre a linha, como se tivesse sido feita direto no PDF.