import { test } from "node:test";
import assert from "node:assert/strict";
import { classificarArquivoPasta, tipoProvavelDoNome } from "./pasta-sincronizacao";

const existentes = [{ codigo: "9029220", nome_arquivo: "06DEZ26_9029220_DAS 18H30 ÀS 02H30 DEJEM.pdf" }];

test("arquivo com mesmo nome já cadastrado é ignorado", () => {
  assert.equal(classificarArquivoPasta("06DEZ26_9029220_DAS 18H30 ÀS 02H30 DEJEM.pdf", "9029220", existentes), "cadastrada");
});
test("mesmo ID com outro nome é atualização", () => {
  assert.equal(classificarArquivoPasta("06DEZ26_9029220_DAS 19H00 ÀS 03H00 DEJEM.pdf", "9029220", existentes), "atualizacao");
});
test("ID inexistente é escala nova", () => {
  assert.equal(classificarArquivoPasta("escala.pdf", null, existentes), "nova");
});
test("nome com operação sugere Delegada", () => {
  assert.equal(tipoProvavelDoNome("01JUL26_8581106_DAS 04H55 ÀS 12H55 BTL - OPERAÇÕES.pdf"), "DELEGADA");
  assert.equal(tipoProvavelDoNome("escala.pdf"), "DEJEM");
});
