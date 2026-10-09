import { test } from "node:test";
import { strictEqual, rejects, ok } from "node:assert";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { idEscalaNoTexto, comandanteReNoTexto, estadoEscalaPorPaginas, validarPdfEscala } from "./escala-composicao";
import { mergeEscalaWithRelatorio, deveAssinarCampoOriginal } from "./merge-with-escala.server";

test("ID inequívoco e conflito de IDs", () => {
  strictEqual(idEscalaNoTexto("ID da Escala: 8876285"), "8876285");
  strictEqual(idEscalaNoTexto("ID: 8876285 ID: 8876283"), null);
  strictEqual(idEscalaNoTexto("1234567"), null);
});
test("comandante ausente ou ambíguo nunca usa o primeiro policial", () => {
  strictEqual(comandanteReNoTexto("Equipe 123456-A NOME"), null);
  strictEqual(comandanteReNoTexto("Comandante: 123456-A NOME"), "123456-A");
  strictEqual(comandanteReNoTexto("Comandante: 123456-A 234567-B"), null);
  strictEqual(deveAssinarCampoOriginal("123456-A", "123456-A"), true);
  strictEqual(deveAssinarCampoOriginal("123456-A", "234567-B"), false);
  strictEqual(deveAssinarCampoOriginal(null, "123456-A"), false);
});
test("PDF antigo só indica falta confirmada", () => {
  strictEqual(estadoEscalaPorPaginas(["RELATÓRIO", "RELATÓRIO — CONTINUAÇÃO"]), false);
  strictEqual(estadoEscalaPorPaginas(["ESCALA COMANDANTE", "RELATÓRIO"]), true);
  strictEqual(estadoEscalaPorPaginas(["ESCALA COMANDANTE — anexar relatório", "RELATÓRIO"]), true);
  strictEqual(estadoEscalaPorPaginas([""]), null);
  strictEqual(estadoEscalaPorPaginas(["RELATÓRIO", "página não identificada"]), null);
});
async function pdfComTexto(texto: string) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.addPage([862.45, 616.45]).drawText(texto, { x: 40, y: 560, size: 14, font });
  return doc.save();
}
test("rejeita arquivo inválido, ilegível e acima do limite", async () => {
  await rejects(() => validarPdfEscala(new TextEncoder().encode("não é PDF")));
  await rejects(() => validarPdfEscala(new TextEncoder().encode("%PDF- corrompido")));
  await rejects(() => validarPdfEscala(new Uint8Array(10 * 1024 * 1024 + 1)));
  await validarPdfEscala(await pdfComTexto("ESCALA ID: 8876285"));
});
test("montagem preserva páginas do relatório e põe escala primeiro", async () => {
  const escala = await pdfComTexto("ESCALA ID: 8876285");
  const relatorio = await pdfComTexto("RELATORIO ASSINADO ORIGINAL");
  const resultado = await mergeEscalaWithRelatorio({ escalaBytes: escala, relatorioBytes: relatorio });
  strictEqual(resultado.escalaIncluded, true);
  strictEqual(resultado.assinaturaAplicada, false);
  strictEqual((await PDFDocument.load(resultado.bytes)).getPageCount(), 2);
  const { getDocumentProxy, extractText } = await import("unpdf");
  const pdf = await getDocumentProxy(Uint8Array.from(resultado.bytes));
  const { text } = await extractText(pdf, { mergePages: false });
  ok(Array.isArray(text));
  strictEqual(text[0], "ESCALA ID: 8876285");
  strictEqual(text[1], "RELATORIO ASSINADO ORIGINAL");
  await pdf.destroy();
});
test("escala ilegível não é apresentada como incluída", async () => {
  const relatorio = await pdfComTexto("RELATORIO ASSINADO ORIGINAL");
  const resultado = await mergeEscalaWithRelatorio({ escalaBytes: new TextEncoder().encode("%PDF- inválido"), relatorioBytes: relatorio });
  strictEqual(resultado.escalaIncluded, false);
  strictEqual((await PDFDocument.load(resultado.bytes)).getPageCount(), 1);
});