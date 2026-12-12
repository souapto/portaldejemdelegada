# Parar de apagar assinaturas no mesmo celular

## O que foi encontrado
- O app identifica o aparelho por um código guardado no navegador. Se esse código some ou muda (link aberto pelo WhatsApp, outro navegador no mesmo celular, aba anônima, limpeza do navegador), o sistema acha que é outro aparelho e apaga todas as assinaturas.
- Nos últimos 30 dias houve 36 trocas de posse em relatórios enviados; em 17 delas o RE era o mesmo. Nos rascunhos abertos, as 2 trocas também foram do mesmo RE. Ou seja, metade dos apagamentos foi do próprio policial.

## O que vai mudar
1. **Mesmo RE = sem apagar.** Se quem retoma a escala tem o mesmo RE de quem estava preenchendo, o sistema só atualiza o aparelho e mantém todas as assinaturas. Fica registrado no histórico como "troca de aparelho do mesmo responsável".
2. **RE diferente continua como hoje:** assinaturas apagadas e troca registrada, para impedir que outra pessoa use assinaturas alheias.
3. **Identificação do aparelho mais firme:** o código passa a ser guardado também em cookie do site e recuperado de lá se o navegador perder o outro armazenamento. Se o navegador bloquear o armazenamento, o mesmo código vale durante toda a sessão, em vez de mudar a cada chamada.
4. Comparação de RE ignorando pontos, traço e o dígito/letra final (ex.: 193376 e 193376A contam como o mesmo).
5. O aviso de "perdeu a posse" não aparece para o mesmo RE em outro aparelho.

## Detalhes técnicos
- `src/lib/rascunho.functions.ts` (retomada): antes do passo 5, se `normalizarRe(atual.re_responsavel) === normalizarRe(data.re)`, atualizar `device_id` com o mesmo update condicional e registrar evento `tipo: "aparelho_trocado"` com `assinaturas_apagadas: false`; não contar no limite anti-fraude.
- Poll de posse: tratar como posse mantida quando o RE normalizado coincide.
- `src/lib/device-id.ts`: ler localStorage → cookie `portal_device_id` (1 ano, SameSite=Lax); gravar em ambos; fallback em memória do módulo.
- Teste novo para a normalização do RE e para a regra "mesmo RE mantém / RE diferente apaga".
