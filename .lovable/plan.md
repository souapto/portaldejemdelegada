## Objetivo
Permitir que a tabela de integrantes do relatório suporte **N policiais** (mais de 8), quebrando automaticamente para uma nova página quando necessário, sem afetar o merge com a escala original.

## Diagnóstico atual (verificado em `src/lib/pdf/relatorio-template.ts`)

- A tabela já usa `ensureSpace` + `newPage` + `drawHeader` (linhas 349–403), ou seja, **em tese** já quebra página.
- Porém há um teto implícito: `minRows = Math.max(equipe.length, 8)` (linha 363) — isso apenas garante mínimo de 8 linhas; não limita o máximo. O laço `for (let i = 0; i < minRows; i++)` **itera sobre todos os integrantes**, então funcionalmente já expande.
- O merge final (`merge-with-escala.server.ts`) concatena o PDF do relatório (N páginas) + PDF da escala. A assinatura é carimbada em coordenadas fixas da **escala**, não do relatório — portanto crescer o relatório **não quebra** o merge nem a assinatura.
- Rodapé/numeração "Página X de Y" é reprocessado no final via `pdf.getPages()` (linhas 712–743), então funciona corretamente com múltiplas páginas.

**Conclusão:** a infraestrutura já suporta, mas nunca foi validada com >8 policiais. O plano é **validar e corrigir arestas** que quebrariam o layout na prática.

## Escopo das correções

### 1. Validar quebra da tabela de integrantes
- Testar com 10, 12 e 20 integrantes.
- Garantir que, ao encher a página, o cabeçalho (RE/NOME/ASSINATURA/TELEFONE) seja redesenhado na nova página antes de continuar as linhas — já existe (`drawHeader()` em quebra), apenas confirmar visualmente.

### 2. Ajustar seções após a tabela
Cada seção abaixo já chama `ensureSpace`, mas revisar que **nenhuma** dependa de coordenada absoluta:
- `drawAvisoSEI`
- `drawHistorico`
- `drawDistribuicao`
- `drawAlteracoesBox`
- `drawResponsavel` (Chefe de Escala + assinatura)

Se alguma delas usar cálculo baseado em `A4.h - offset` fixo (em vez de `ctx.y`), corrigir para fluxo dinâmico.

### 3. Cabeçalho institucional em páginas extras
Hoje `drawInstitutionalHeader` só é chamado uma vez no início. Nas páginas novas criadas por `newPage`, o topo fica em branco (só cursor `y = A4.h - MARGIN`). 

**Decisão a validar visualmente:** as páginas de continuação precisam ou não repetir o cabeçalho institucional (brasão + "RELATÓRIO" + OPM + Nº FOLHA/ID)? 
- Opção A (recomendada): repetir apenas o mini-cabeçalho de folha/ID que já é redesenhado no loop final (linhas 718–742) e adicionar uma faixa "RELATÓRIO — continuação" no topo.
- Opção B: repetir o cabeçalho institucional completo em cada página nova.

### 4. Numeração de páginas
Já funciona (recalculada após todas as seções). Apenas conferir que o "Nº FOLHA X/Y" apareça correto nas páginas novas — hoje o retângulo é desenhado em posição fixa; se não houver cabeçalho institucional na página 2, o retângulo fica solto. Ajustar para: se a página não tiver cabeçalho institucional, desenhar um bloco compacto "Página X/Y — ID {numero_escala}" no topo.

## Detalhes técnicos

- Arquivo único afetado: `src/lib/pdf/relatorio-template.ts`.
- Sem mudanças no merge (`merge-with-escala.server.ts`), no schema, no formulário ou no banco.
- Sem impacto no `stampAusentes` (opera sobre a escala original, não o relatório).
- Testar gerando preview com 8, 10, 15 integrantes e validando visualmente via `pdftoppm` conforme skill de PDF.

## Fora de escopo
- Redesenho visual da tabela.
- Mudanças no PDF da escala original.
- Alterações no fluxo de assinaturas.