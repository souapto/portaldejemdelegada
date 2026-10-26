import { test } from "node:test";
import assert from "node:assert/strict";
import { RETENCAO_DIAS, dataCorteRetencao } from "./retencao.ts";

test("prazo de retenção é de 90 dias", () => {
  assert.equal(RETENCAO_DIAS, 90);
});

test("corte fica 90 dias antes da data atual", () => {
  const corte = dataCorteRetencao(new Date("2026-10-26T12:00:00Z"));
  assert.equal(corte.toISOString(), "2026-07-28T12:00:00.000Z");
});
