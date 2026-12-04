import { test } from "node:test";
import assert from "node:assert/strict";
import { RETENCAO_ESCALAS_DIAS, RETENCAO_RELATORIOS_MESES, dataCorteEscalas, dataCorteRelatorios } from "./retencao.ts";

test("relatórios recebidos ficam guardados por seis meses de calendário", () => {
  assert.equal(RETENCAO_RELATORIOS_MESES, 6);
  assert.equal(dataCorteRelatorios(new Date("2026-12-04T13:55:00Z")).toISOString(), "2026-06-04T13:55:00.000Z");
});

test("seis meses não são substituídos por 180 dias", () => {
  assert.equal(dataCorteRelatorios(new Date("2026-10-26T12:00:00Z")).toISOString(), "2026-04-26T12:00:00.000Z");
});

test("fim do mês limita o corte ao último dia válido, incluindo ano bissexto", () => {
  assert.equal(dataCorteRelatorios(new Date("2026-08-31T12:00:00Z")).toISOString(), "2026-02-28T12:00:00.000Z");
  assert.equal(dataCorteRelatorios(new Date("2024-08-31T12:00:00Z")).toISOString(), "2024-02-29T12:00:00.000Z");
});

test("escalas continuam com prazo de 90 dias", () => {
  assert.equal(RETENCAO_ESCALAS_DIAS, 90);
  const corte = dataCorteEscalas(new Date("2026-10-26T12:00:00Z"));
  assert.equal(corte.toISOString(), "2026-07-28T12:00:00.000Z");
});
