# Pastas fixas: escalas e relatórios (DEJEM por subgrupo + Delegada)

## 1. Tela de Escalas — botões do topo
- O botão **"Enviar escala"** do topo só abre a aba "Enviar", que já está aberta logo abaixo. Ele será **removido**, evitando a dúvida.
- O botão **"Verificar pastas de escalas"** ganha uma frase curta embaixo: "Lê as pastas do seu computador e libera, uma a uma, as escalas novas ou atualizadas." Também ganha um balão de ajuda ao passar o mouse.

## 2. Janela "Verificar pastas de escalas" — Delegada visível
Hoje a Delegada fica no fim de uma lista longa de subgrupos e passa despercebida. A janela será dividida em dois blocos, com a Delegada em cima:
- **Delegada**: uma pasta só (ex.: "Escalas Delegada"), com botão Escolher/Trocar/Verificar.
- **DEJEM**: um item por subgrupo (ESCOLAR, RPM, FORUM…) e "DEJEM sem grupo", cada um com a sua pasta.
- Texto no topo explicando: "Escolha uma vez a pasta de cada um. Fica guardada neste computador."
- Botão "Verificar todas as pastas" continua no final.

## 3. Relatórios recebidos — "Salvar pendentes na pasta" com a mesma regra
Hoje pede uma pasta só a cada vez. Passará a funcionar igual às escalas:
- Janela com os blocos **Delegada** (pasta "Relatórios Delegada") e **DEJEM** (um item por subgrupo e "DEJEM sem grupo", ex.: subpastas de "Relatórios DEJEM").
- Escolha feita uma vez e lembrada no computador; troca só se quiser.
- Ao salvar, cada relatório pendente vai para a pasta do seu tipo/subgrupo, ainda com conferência um a um (Confirmar / Pular). Relatório cujo subgrupo não tem pasta escolhida aparece avisando "escolha a pasta de X" e pode ser pulado.
- Continua marcando como baixado ao confirmar. Download manual de hoje fica igual.

## Detalhes técnicos
- `src/routes/_authenticated/admin/escalas.tsx`: remover o Button "Enviar escala" do cabeçalho.
- `src/components/admin/sincronizar-pasta-escalas.tsx`: separar `origens` em seção Delegada (topo) e seção DEJEM; descrição abaixo do botão.
- `src/components/admin/salvar-relatorios-pasta.tsx`: receber grupos DEJEM da unidade; reutilizar `chavePasta`/`lembrarPasta`/`pastaLembrada` com prefixo próprio ("relatorios:") para não misturar com as pastas de escalas; permissão "readwrite"; destino por `tipo_servico` + `dejem_subtipo` (nome do grupo → id). Agrupar fila e ler pastas lembradas no início.
- Atualizar regra no AGENTS.md e memória `pasta-subgrupo` para incluir relatórios.
