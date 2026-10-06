import { describe, test } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";
import { canonicalizarPosto, limparGraduacaoRelatorio } from "./posto-graduacao";

describe("Cabeçalho de graduação", () => {
  const casos = [
    ["Graduação CABO PM", "Cabo PM"],
    ["Graduação SOLDADO PM", "Soldado PM"],
    ["Graduação 2. SARGENTO PM", "2. SARGENTO PM"],
    ["GRADUAÇÃO 2º SGT PM", "2º Sgt PM"],
    ["001 CABO PM", "Cabo PM"],
    ["3º SGT PM", "3º Sgt PM"],
    ["ASP OF PM", "Asp Of PM"],
    ["POSTO ESPECIAL PM", "POSTO ESPECIAL PM"],
  ];
  for (const [entrada, esperado] of casos) {
    test(`normaliza ${entrada}`, () => strictEqual(canonicalizarPosto(entrada), esperado));
  }

  test("retoma rascunho mantendo policial, assinatura e equipe atribuída", () => {
    const original = {
      equipe: [{ posto_graduacao: "Graduação CABO PM", qra: "DA SILVA", nome: "JOÃO DA SILVA", re: "123456-7", assinatura_png: "assinatura" }],
      distribuicao: [{ equipe: "Graduação CABO PM DA SILVA; Soldado PM JOÃO", viatura: "M01", grupo_equipe: "grupo" }],
      chefe_escala_posto: "Graduação CABO PM",
    };
    const limpo = limparGraduacaoRelatorio(original);
    deepStrictEqual(limpo.equipe[0], { ...original.equipe[0], posto_graduacao: "Cabo PM" });
    deepStrictEqual(limpo.distribuicao[0], { ...original.distribuicao[0], equipe: "Cabo PM DA SILVA; Soldado PM JOÃO" });
    strictEqual(limpo.chefe_escala_posto, "Cabo PM");
    strictEqual(original.equipe[0].posto_graduacao, "Graduação CABO PM");
    deepStrictEqual(limparGraduacaoRelatorio(limpo), limpo);
  });

  test("não altera postos válidos nem referências sem correspondência", () => {
    const original = { equipe: [{ posto_graduacao: "CABO PM", qra: "SILVA" }], distribuicao: [{ equipe: "CABO PM SILVA" }] };
    deepStrictEqual(limparGraduacaoRelatorio(original), original);
  });
});