import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { normalizarTextoPdf } from "./texto-pdf";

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