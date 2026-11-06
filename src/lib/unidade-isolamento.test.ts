import test from "node:test";
import assert from "node:assert/strict";
import { caminhoUploadDaUnidade, resumoPosse } from "./unidade-isolamento";
import { comUnidade } from "./unidade-escopo";

test("upload de outro batalhão não pertence à unidade selecionada", () => {
  assert.equal(caminhoUploadDaUnidade("uploads-usuario/2/8872882/escala.pdf", 1, "8872882"), false);
  assert.equal(caminhoUploadDaUnidade("uploads-usuario/1/8872882/escala.pdf", 1, "8872882"), true);
});
test("upload de outra escala não pode compor o relatório", () => {
  assert.equal(caminhoUploadDaUnidade("uploads-usuario/1/1234567/escala.pdf", 1, "8872882"), false);
  assert.equal(caminhoUploadDaUnidade("uploads-usuario/1/8872882/../escala.pdf", 1, "8872882"), false);
});
test("administrador comum recebe filtro do próprio batalhão", () => {
  const filtros: unknown[][] = [];
  const query = { eq: (col: string, val: unknown) => { filtros.push([col, val]); return query; } };
  comUnidade(query, { unidadeId: 2, superAdmin: false });
  assert.deepEqual(filtros, [["unidade_id", 2]]);
});
test("super administrador também vê só o próprio batalhão no painel", () => {
  const filtros: unknown[][] = [];
  const query = { eq: (col: string, val: unknown) => { filtros.push([col, val]); return query; } };
  comUnidade(query, { unidadeId: 1, superAdmin: true });
  assert.deepEqual(filtros, [["unidade_id", 1]]);
});
test("consulta de posse avisa troca sem divulgar identificadores dos aparelhos", () => {
  const resumo = resumoPosse("aparelho-original", "aparelho-novo", "123456", "2026-10-28T00:00:00Z");
  assert.equal(resumo.posse_perdida, true);
  assert.equal(JSON.stringify(resumo).includes("aparelho-original"), false);
  assert.equal(resumoPosse("aparelho-original", "aparelho-original", null, null).posse_perdida, false);
});