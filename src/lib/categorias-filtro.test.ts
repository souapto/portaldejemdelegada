import { test } from "node:test";
import { deepStrictEqual } from "node:assert";
import { categoriasAntigas } from "./categorias-filtro";
test("lista só nomes antigos, sem duplicar", () => {
  deepStrictEqual(categoriasAntigas(["FÓRUM", "ÉDEN"], ["FÓRUM", "RPM", null, "RPM", "ÉDEN"]), ["RPM"]);
});
