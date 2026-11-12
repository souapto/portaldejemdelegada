import { test } from "node:test";
import { strictEqual } from "node:assert";
import { buildEscalaFilename, nomePdfRelatorio } from "./relatorio-nome-pdf";

const rel = {
  numero_escala: "9004309", data_servico: "2026-11-12", tipo_servico: "DEJEM",
  hora_inicio: "04:00:00", hora_termino: "12:00:00",
};

test("anexo sem escala cadastrada recebe o nome padrão pelos dados do serviço", () => {
  strictEqual(buildEscalaFilename(rel), "12NOV26_9004309_DAS 04H00 ÀS 12H00 DEJEM.pdf");
});
test("download corrige o nome interno já salvo na escala 9004309", () => {
  strictEqual(nomePdfRelatorio({ ...rel, arquivo_nome: "1794469120524-8mb9fa-ID_9004309.pdf" }), "12NOV26_9004309_DAS 04H00 ÀS 12H00 DEJEM.pdf");
});
test("serviço que cruza meia-noite mantém o dia inicial", () => {
  strictEqual(buildEscalaFilename({ ...rel, hora_inicio: "22:00", hora_termino: "06:00" }), "12NOV26_9004309_DAS 22H00 ÀS 06H00 DEJEM.pdf");
});
test("nome oficial no padrão preserva descrição e versão", () => {
  const nome = "12NOV26_9004309_DAS 04H00 ÀS 12H00 OPERAÇÕES 2.pdf";
  strictEqual(nomePdfRelatorio({ ...rel, arquivo_nome: nome }), nome);
});
test("remove prefixo interno de anexo antigo que já estava no padrão", () => {
  strictEqual(nomePdfRelatorio({ ...rel, arquivo_nome: "1794469120524-8mb9fa-12NOV26_9004309_DAS 04H00 AS 12H00.pdf" }), "12NOV26_9004309_DAS 04H00 AS 12H00.pdf");
});