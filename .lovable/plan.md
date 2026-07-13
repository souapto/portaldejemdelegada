# Fase 3 — Geração automática do PDF oficial

Recriar fielmente o layout do modelo enviado (PMESP), preencher com os dados do formulário, salvar no bucket `relatorios_pdf` e permitir visualizar/baixar após o envio.

## 1. Biblioteca e local de geração

- Server function (TanStack Start) usando **pdf-lib** (JS puro, roda no Worker).
- Fontes Helvetica/Helvetica-Bold já embutidas na pdf-lib (o modelo usa fonte sans padrão; sem acentos quebrados no Latin1).
- Brasão da PMESP em PNG, embutido no bundle (`src/assets/brasao-pmesp.png`) — extraído do próprio modelo.

## 2. Estrutura de código (reutilizável)

```text
src/lib/pdf/
  relatorio-layout.ts     ← constantes: margens A4, larguras de colunas, alturas, títulos
  relatorio-draw.ts       ← helpers: drawCell, drawHeaderRow, drawTableRow, wrapText, gray fill
  relatorio-sections.ts   ← funções por bloco: header, dadosEscala, equipe, aviso SEI,
                            historico, distribuicao, alteracoes, chefe, coordenador, rodapé
  gerar-relatorio-pdf.ts  ← orquestrador: recebe dados → Uint8Array (pronto p/ outros modelos)
src/lib/relatorio.functions.ts
  gerarRelatorioPdfServerFn ← createServerFn: recebe relatorioId → carrega dados via
                              supabaseAdmin → chama gerar-relatorio-pdf → upload no bucket
                              → grava linha em `anexos` → retorna { path, url_assinada }
```

Cada seção é uma função `(pdf, page, cursorY, dados) => nextY`. Se `nextY` ultrapassar a margem inferior, o helper cria nova página automaticamente, redesenha o **header** do modelo e o cabeçalho da tabela em curso — nenhum dado é cortado. `Nº FOLHA` é atualizado no formato `n / total` em pós-processamento.

## 3. Layout fiel ao modelo (A4 retrato, margens 12mm)

Ordem e proporções conforme o print:

1. **Cabeçalho institucional** (3 colunas): brasão + "POLÍCIA MILITAR DO ESTADO DE SÃO PAULO" | "RELATÓRIO" + `OPM` | `Nº PROTOCOLO / LIVRO` + `Nº FOLHA / ID`.
2. Faixa cinza **DADOS DA ESCALA**.
3. Tabela **EFETIVO/VIATURAS** (Oficiais, Praças, Total, 04 Rodas, 02 Rodas) + **DATA/HORA DE INÍCIO E TÉRMINO** (`dd/MM/yyyy HH:mm às HH:mm`).
4. Tabela da **Equipe** (Posto/Grad, RE, Nome, Assinatura em branco, Telefone) — cresce por linha; quebra de página preserva o cabeçalho.
5. Parágrafo fixo do aviso **PARTE VIA SEI / MESA nº 607078340** + campo `PROCESSO SEI Nº:` (em branco, pois não é coletado).
6. Faixa cinza **HISTÓRICO / SUGESTÕES** + subtítulo entre parênteses; bloco "Observação:" com o texto do campo `historico` (word wrap).
7. Linha `MAPA FORÇA SICOORDOP:   PROTOCOLO DE RESULTADO:` (em branco).
8. Título centralizado **DISTRIBUIÇÃO DO EFETIVO** + tabela (Viatura, Equipe, Local) — cresce por linha.
9. Caixa **CONSTAR QUALQUER ALTERAÇÃO...** com o texto de `observacoes` dentro (mantém a caixa mesmo se vazia).
10. Bloco **CHEFE DE ESCALA** (Posto/Graduação, Nome, Função="Chefe de Escala", Assinatura em branco).
11. Bloco **COORDENADOR OPERACIONAL** idem.
12. **Rodapé** (em todas as páginas, fora da grade): `Código do Relatório: DJEM-2026-000001` à esquerda; `Gerado em dd/MM/yyyy HH:mm` à direita; `Página n de N` centralizado.

Não altero posições/títulos existentes; adiciono apenas o rodapé pedido nesta fase.

## 4. Fluxo de envio (ajuste no `/novo-relatorio`)

1. Upload da **escala assinada** (como já hoje) em `escalas_assinadas/public/...`.
2. RPC `gerar_codigo_relatorio(tipo)` → `codigo`.
3. Insert em `relatorios` (+ `equipe`, `distribuicao`, `anexos` da escala).
4. Chamar `gerarRelatorioPdfServerFn({ relatorioId })`:
   - Carrega o relatório + filhos com `supabaseAdmin` (bypassa RLS).
   - Gera o PDF em memória.
   - Faz upload em `relatorios_pdf/{codigo}.pdf` (`contentType: application/pdf`, `upsert: true`).
   - Insere em `anexos` `{ tipo_arquivo: 'relatorio_pdf', caminho, tamanho, criado_em }`.
   - Retorna `{ codigo, caminho, signed_url (5 min) }`.
5. Se qualquer passo do PDF falhar: mostrar toast de erro, **não navegar**, permitir "Tentar novamente" (o `relatorios` já foi criado — o retry só refaz a geração/upload). Nunca sobra PDF corrompido: só grava `anexos` após upload bem-sucedido.
6. Sucesso → navega para `/novo-relatorio/sucesso?codigo=...&path=...`.

## 5. Segurança e permissões

- Bucket `relatorios_pdf` continua **privado**.
- A server function usa `supabaseAdmin`, então **não** requer novas policies de INSERT anônimo no bucket.
- Nova server function `getRelatorioPdfSignedUrl({ codigo })` pública (leitura por código, expira em 5 min) — permite que a tela de sucesso mostre Visualizar/Baixar sem exigir login. Como o `codigo` é imprevisível (sequência + prefixo + ano), funciona como token curto de acesso pós-envio.
- Nada muda em RLS/GRANTs.

## 6. Tela de sucesso `/novo-relatorio/sucesso`

Atualizada para exibir:
- Ícone check + "Relatório enviado com sucesso".
- Card com **Código**, **Data**, **Hora do envio**.
- Botões: **Visualizar Relatório** (abre `signed_url` em nova aba), **Baixar Relatório** (`<a download>` do mesmo `signed_url`), **Novo Relatório**.
- A URL assinada é buscada on-mount via `getRelatorioPdfSignedUrl`; botões ficam desabilitados durante o load.

## 7. Preparação para próximos modelos

- `gerar-relatorio-pdf.ts` recebe um `template: 'padrao-pmesp'` (enum) e delega para uma função em `src/lib/pdf/templates/padrao-pmesp.ts`. Adicionar um novo modelo = criar novo arquivo em `templates/` e registrar no enum — sem tocar em rotas ou upload.
- Helpers de desenho (`drawCell`, `drawTableRow`, wrap, quebra de página com repetição de cabeçalho) ficam em `relatorio-draw.ts`, reutilizáveis por qualquer template.

## 8. Verificações

- `bun add pdf-lib` (Worker-compatível, JS puro).
- Type-check limpo.
- Envio de teste com equipe grande (>15) e distribuição grande (>10) para forçar quebra de página — validar que nada é cortado e que o cabeçalho da tabela reaparece.
- Baixar o PDF gerado e comparar visualmente com o modelo anexado (mesmas seções, mesma ordem, mesmas larguras relativas).

## Fora do escopo

- Painel administrativo de consulta/detalhe.
- Assinatura digital do PDF.
- Preenchimento automático dos campos "Assinatura" (permanecem em branco, como no modelo).
- Coleta de "Mapa Força SICOORDOP", "Protocolo de Resultado" e "Processo SEI Nº" (não estão no formulário atual; ficam em branco no PDF).
