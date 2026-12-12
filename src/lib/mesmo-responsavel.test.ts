import { test } from "node:test";
import { strictEqual } from "node:assert";
import { mesmoResponsavel } from "./unidade-isolamento";
test("mesmo RE com ou sem dígito/pontuação mantém assinaturas", () => {
  strictEqual(mesmoResponsavel("193376", "193376A"), true);
  strictEqual(mesmoResponsavel("133.553-7", "1335537"), true);
});
test("RE diferente apaga assinaturas", () => {
  strictEqual(mesmoResponsavel("193376", "193377"), false);
  strictEqual(mesmoResponsavel(null, "193376"), false);
});
