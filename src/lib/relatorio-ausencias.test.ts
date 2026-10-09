import { test } from "node:test";
import { strictEqual } from "node:assert";
import { contarPoliciaisAusentes } from "./relatorio-ausencias";

test("equipe com todos presentes não gera aviso de ausentes", () => {
  strictEqual(contarPoliciaisAusentes([{ ausente: false }, { ausente: false }]), 0);
});

test("conta somente o policial explicitamente marcado como ausente", () => {
  strictEqual(contarPoliciaisAusentes([{ ausente: false }, { ausente: true }, { ausente: false }]), 1);
});

test("conta várias ausências sem incluir os presentes", () => {
  strictEqual(contarPoliciaisAusentes([{ ausente: true }, { ausente: false }, { ausente: true }]), 2);
});

test("equipe vazia ou ausente não gera aviso", () => {
  strictEqual(contarPoliciaisAusentes([]), 0);
  strictEqual(contarPoliciaisAusentes(null), 0);
  strictEqual(contarPoliciaisAusentes(undefined), 0);
});

test("valores inválidos não são interpretados como ausência", () => {
  strictEqual(contarPoliciaisAusentes([{ ausente: "false" }, { ausente: "true" }, { ausente: 1 }, {}]), 0);
});