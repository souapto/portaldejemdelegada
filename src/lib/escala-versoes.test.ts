import { test } from "node:test";
import { strictEqual } from "node:assert";
import { escalaRecente, pickEscalaMaisRecente, situacaoEnvio } from "./escala-versoes";

const original = { id: "a", nome_arquivo: "09OUT26_1234567_DAS 11H00 AS 19H00.pdf", enviado_em: "2026-10-09T10:00:00Z" };
const atualizacao = { id: "b", nome_arquivo: "09OUT26_1234567_DAS 11H00 AS 19H00 2.pdf", enviado_em: "2026-10-09T11:00:00Z" };
test("nova escala sem anterior", () => strictEqual(situacaoEnvio([original], "a").situacao, "nova"));
test("versão superior substitui a anterior", () => strictEqual(situacaoEnvio([original, atualizacao], "b").situacao, "atualizada"));
test("versão inferior enviada depois não substitui vigente", () => {
  const inferior = { ...original, enviado_em: "2026-10-09T12:00:00Z" };
  strictEqual(pickEscalaMaisRecente([inferior, atualizacao])?.id, "b");
  strictEqual(situacaoEnvio([inferior, atualizacao], "a").situacao, "anterior");
});
test("empate de versão usa envio mais recente", () => {
  const empate = { ...atualizacao, id: "c", enviado_em: "2026-10-09T12:00:00Z" };
  strictEqual(pickEscalaMaisRecente([atualizacao, empate])?.id, "c");
});
test("9029220: operação renomeada substitui PANCADÃO 2 pelo envio atualizado", () => {
  const antiga = { id: "antiga", nome_arquivo: "06DEZ26_9029220_DAS 18H30 ÀS 02H30 BTL - PANCADÃO 2.pdf", enviado_em: "2026-12-03T14:57:46Z" };
  const nova = { id: "nova", nome_arquivo: "06DEZ26_9029220_DAS 18H30 AS 02H30 OPERACOES.pdf", enviado_em: "2026-12-06T22:07:45Z" };
  strictEqual(pickEscalaMaisRecente([antiga, nova])?.id, "nova");
  strictEqual(situacaoEnvio([antiga, nova], "nova").situacao, "atualizada");
});
test("acentos e separadores não reiniciam a sequência da mesma operação", () => {
  const antiga = { id: "antiga", nome_arquivo: "06DEZ26_9029220_DAS 18H30 ÀS 02H30 OPERAÇÕES 2.pdf", enviado_em: "2026-12-03T14:57:46Z" };
  const inferior = { id: "inferior", nome_arquivo: "06DEZ26_9029220_DAS_18H30_AS_02H30_OPERACOES.pdf", enviado_em: "2026-12-06T22:07:45Z" };
  strictEqual(pickEscalaMaisRecente([antiga, inferior])?.id, "antiga");
});
test("novidade exclui futuro e datas antigas", () => {
  const agora = Date.parse("2026-10-09T12:00:00Z");
  strictEqual(escalaRecente(original.enviado_em, agora), true);
  strictEqual(escalaRecente("2026-10-08T12:00:00Z", agora), false);
  strictEqual(escalaRecente("2026-10-10T12:00:00Z", agora), false);
});