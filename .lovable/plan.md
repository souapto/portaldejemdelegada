# Dois tutoriais em PDF na opção "Tutoriais" do menu do administrador

## O que o usuário verá
- No menu do administrador, a opção passa a se chamar **"Tutoriais"**.
- A tela mostra dois cartões, cada um com descrição e botão **"Baixar PDF"**:
  1. **Tutorial 1 — Como preencher e enviar o relatório (usuário/policial)**: passo a passo com **imagens reais da tela**, preenchidas com **dados fictícios** (nomes, RE, viaturas e escala inventados).
  2. **Tutorial 2 — Como usar o painel do administrador**: explicação de cada opção do painel (relatórios, filtros, escalas, downloads, unidades e links, cadastros, CPP, categorias DEJEM, usuários, retenção de 90 dias), também com imagens das telas.
- O conteúdo explicativo atual da página continua abaixo dos botões.

## Tutorial 1 (usuário) — passos com imagem
Acesso pelo link do batalhão, identificação/escala, policiais e ausências, equipes e viaturas (incluindo RPM), Mapa Força/SICOORDOP, anexar escala, pré-visualizar e enviar, consulta do protocolo. Cada passo: print da tela no celular + instruções curtas e dicas.

## Tutorial 2 (administrador)
Uma seção por opção do menu: para que serve, como usar e o resultado esperado, com print da tela.

## Como as imagens serão feitas
- Os prints são capturados automaticamente do próprio sistema, com dados fictícios preenchidos apenas durante a captura (nada é salvo no sistema real).
- Telas do painel serão capturadas com uma unidade/dados de demonstração; nomes e números reais não aparecerão. Se alguma tela não puder ser capturada sem dados reais, uso a versão ilustrada do tutorial guiado já existente.

## Detalhes técnicos
- Script Playwright em `scripts/` captura telas (mobile 384px para usuário; desktop para admin), interceptando chamadas de dados com respostas fictícias.
- Gerador ReportLab (estende `scripts/gerar-tutorial-pdf.py`) monta dois PDFs estáticos: `public/downloads/tutorial-usuario.pdf` e `public/downloads/tutorial-administrador.pdf`, usando fonte Unicode.
- Rota `admin/tutorial.tsx` ganha os dois links de download same-origin; rótulo do menu em `src/lib/admin-nav.ts` vira "Tutoriais"; links antigos em configurações apontam para a nova tela.
- QA: renderizar cada página dos PDFs em imagem e revisar; testar os dois downloads via Playwright.
