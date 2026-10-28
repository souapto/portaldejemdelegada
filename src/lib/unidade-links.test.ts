import test from "node:test";
import assert from "node:assert/strict";
import { linkUnidade, slugUnidadeValido } from "./unidade-links";
test("links usam o domínio publicado e o identificador do batalhão", () => {
  assert.equal(linkUnidade("55i"), "https://portaldejemdelegada.lovable.app/55i");
});
test("não inventa links para unidade sem identificador", () => assert.equal(linkUnidade(null), null));
test("identificadores não podem ocupar páginas existentes", () => assert.equal(slugUnidadeValido("admin"), false));