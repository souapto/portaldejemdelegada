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
import { resumoSubstituicao } from "./escala-versoes";
test("resumo indica a versão substituída e a primeira enviada", () => {
  const v0 = { id: "0", nome_arquivo: "04DEZ26_9029218_X PANCADAO.pdf", enviado_em: "2026-11-30T13:00:00Z" };
  const v0b = { id: "0b", nome_arquivo: "04DEZ26_9029218_X PANCADAO.pdf", enviado_em: "2026-12-02T12:00:00Z" };
  const v1 = { id: "1", nome_arquivo: "04DEZ26_9029218_X PANCADAO 1.pdf", enviado_em: "2026-12-07T08:00:00Z" };
  const r = resumoSubstituicao([v0, v0b, v1], "1");
  strictEqual(r.situacao, "atualizada");
  strictEqual(r.substituida?.enviado_em, v0b.enviado_em);
  strictEqual(r.primeira?.enviado_em, v0.enviado_em);
  strictEqual(r.enviada?.versao, 1);
});
test("arquivo de versão menor mantém a vigente", () => {
  const v2 = { id: "2", nome_arquivo: "04DEZ26_9029218_X PANCADAO 2.pdf", enviado_em: "2026-12-01T08:00:00Z" };
  const v1 = { id: "1", nome_arquivo: "04DEZ26_9029218_X PANCADAO 1.pdf", enviado_em: "2026-12-02T08:00:00Z" };
  const r = resumoSubstituicao([v2, v1], "1");
  strictEqual(r.situacao, "anterior");
  strictEqual(r.vigente?.versao, 2);
});
test("operação renomeada conta a primeira versão da nova operação", () => {
  const a = { id: "a", nome_arquivo: "04DEZ26_9029218_X ANTIGA 3.pdf", enviado_em: "2026-12-01T08:00:00Z" };
  const b = { id: "b", nome_arquivo: "04DEZ26_9029218_X NOVA.pdf", enviado_em: "2026-12-02T08:00:00Z" };
  const r = resumoSubstituicao([a, b], "b");
  strictEqual(r.vigente?.nome_arquivo, b.nome_arquivo);
  strictEqual(r.primeira?.enviado_em, b.enviado_em);
});
