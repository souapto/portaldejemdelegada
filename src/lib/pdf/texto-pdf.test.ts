import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { normalizarTextoPdf } from "./texto-pdf";
import { generateRelatorioPdf, type RelatorioPdfData } from "./relatorio-template";

export const dadosTestePdf: RelatorioPdfData = {
  codigo_relatorio: "TESTE", tipo_servico: "DEJEM", numero_escala: "1234567",
  opm: "7º BPM/I", data_servico: "2026-10-17", hora_inicio: "08:00", hora_termino: "16:00",
  oficiais: 0, pracas: 1, total_efetivo: 1, viaturas_4_rodas: 1, viaturas_2_rodas: 0,
  historico: "Operação Paz e Proteção — registro ⁰. Ação concluída.", observacoes: null,
  chefe_escala_posto: "1⁰ Sargento PM", chefe_escala_nome: "João",
  enviado_em: "2026-10-17T21:53:00Z",
  equipe: [{ posto_graduacao: "1⁰ Sargento PM", re: "123456-7", nome: "João", telefone: "11999999999" }],
  distribuicao: [{ viatura: "I-07320", equipe: "1⁰ Sargento PM João", local: "Operação Paz e Proteção" }],
};

test("gera o relatório completo com zero sobrescrito nos campos", async () => {
  const bytes = await generateRelatorioPdf(dadosTestePdf);
  const pdf = await PDFDocument.load(bytes);
  assert.ok(pdf.getPageCount() >= 1);
  assert.equal(dadosTestePdf.chefe_escala_posto, "1⁰ Sargento PM");
});

test("zero sobrescrito não bloqueia a escrita do PDF", async () => {
  const texto = normalizarTextoPdf("Escala ⁰ — 1⁰ Sargento PM");
  assert.equal(texto, "ESCALA 0 — 10 SARGENTO PM");
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf.addPage().drawText(texto, { font });
  assert.ok((await pdf.save()).length > 0);
});

test("mantém acentos portugueses e indicadores de graduação", () => {
  assert.equal(normalizarTextoPdf("1º Sargento — Ação e proteção, 2ª equipe"), "1º SARGENTO — AÇÃO E PROTEÇÃO, 2ª EQUIPE");
});

test("caracteres incompatíveis não chegam ao codificador de nenhuma fonte do relatório", async () => {
  const texto = normalizarTextoPdf("⁰¹²³⁴⁵⁶⁷⁸⁹ ₀₁₂ ＰＭ Ā João\t✅\nProteção");
  assert.equal(texto, "0¹²³456789 012 PM A JOÃO ?\nPROTEÇÃO");
  const pdf = await PDFDocument.create();
  for (const name of [StandardFonts.Helvetica, StandardFonts.HelveticaBold]) {
    const font = await pdf.embedFont(name);
    for (const line of texto.split("\n")) {
      assert.doesNotThrow(() => font.encodeText(line));
      assert.ok(font.widthOfTextAtSize(line, 8) > 0);
    }
  }
});