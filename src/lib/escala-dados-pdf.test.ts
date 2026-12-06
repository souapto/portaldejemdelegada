import { test } from "node:test";
import assert from "node:assert/strict";
import { dadosEscalaDoTexto, nomeEscalaNoPadrao, sufixoNomeEscala } from "./escala-dados-pdf";
import { buildEscalaFilename } from "./relatorio-nome-pdf";

const texto = "Data:\n06/12/2026\n19:03:36\nATIVIDADE DELEGADA\n06/12/2026 18:30 07/12/2026 02:30\n9029220\n18:30 SEDE\n607078000 - 7.BPM/I EM\nCABO PM 131740-7";

test("lê ID, dia de início e horários do PDF, ignorando a impressão", () => {
  assert.deepEqual(dadosEscalaDoTexto(texto), { codigo: "9029220", data_servico: "2026-12-06", hora_inicio: "18:30", hora_termino: "02:30" });
});

test("DEJEM com grupo, sem grupo e DELEGADA com operação", () => {
  const base = { numero_escala: "8802563", data_servico: "2026-10-17", hora_inicio: "07:00", hora_termino: "15:00" };
  assert.equal(buildEscalaFilename({ ...base, tipo_servico: sufixoNomeEscala("DEJEM", "ESCOLAR 1ª CIA", "") }), "17OUT26_8802563_DAS 07H00 ÀS 15H00 ESCOLAR 1ª CIA.pdf");
  assert.equal(buildEscalaFilename({ ...base, tipo_servico: sufixoNomeEscala("DEJEM", "", "") }), "17OUT26_8802563_DAS 07H00 ÀS 15H00 DEJEM.pdf");
  assert.equal(buildEscalaFilename({ ...base, tipo_servico: sufixoNomeEscala("DELEGADA", "", "BTL - OPERAÇÕES") }), "17OUT26_8802563_DAS 07H00 ÀS 15H00 BTL - OPERAÇÕES.pdf");
});

test("reconhece nome já no padrão", () => {
  assert.equal(nomeEscalaNoPadrao("17OUT26_8802563_DAS 07H00 ÀS 15H00.pdf"), true);
  assert.equal(nomeEscalaNoPadrao("escala.pdf"), false);
});
