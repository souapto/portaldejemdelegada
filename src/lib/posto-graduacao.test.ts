import { describe, expect, test } from "bun:test";
import { canonicalizarPosto, limparGraduacaoRelatorio } from "./posto-graduacao";

describe("Cabeçalho de graduação", () => {
  test.each([
    ["Graduação CABO PM", "Cabo PM"],
    ["Graduação SOLDADO PM", "Soldado PM"],
    ["Graduação 2. SARGENTO PM", "2. SARGENTO PM"],
    ["GRADUAÇÃO 2º SGT PM", "2º Sgt PM"],
    ["001 CABO PM", "Cabo PM"],
    ["3º SGT PM", "3º Sgt PM"],
    ["ASP OF PM", "Asp Of PM"],
    ["POSTO ESPECIAL PM", "POSTO ESPECIAL PM"],
  ])("normaliza %s", (entrada, esperado) => {
    expect(canonicalizarPosto(entrada)).toBe(esperado);
  });

  test("retoma rascunho mantendo policial, assinatura e equipe atribuída", () => {
    const original = {
      equipe: [{ posto_graduacao: "Graduação CABO PM", qra: "DA SILVA", nome: "JOÃO DA SILVA", re: "123456-7", assinatura_png: "assinatura" }],
      distribuicao: [{ equipe: "Graduação CABO PM DA SILVA; Soldado PM JOÃO", viatura: "M01", grupo_equipe: "grupo" }],
      chefe_escala_posto: "Graduação CABO PM",
    };
    const limpo = limparGraduacaoRelatorio(original);
    expect(limpo.equipe[0]).toEqual({ ...original.equipe[0], posto_graduacao: "Cabo PM" });
    expect(limpo.distribuicao[0]).toEqual({ ...original.distribuicao[0], equipe: "Cabo PM DA SILVA; Soldado PM JOÃO" });
    expect(limpo.chefe_escala_posto).toBe("Cabo PM");
    expect(original.equipe[0].posto_graduacao).toBe("Graduação CABO PM");
    expect(limparGraduacaoRelatorio(limpo)).toEqual(limpo);
  });

  test("não altera postos válidos nem referências sem correspondência", () => {
    const original = { equipe: [{ posto_graduacao: "CABO PM", qra: "SILVA" }], distribuicao: [{ equipe: "CABO PM SILVA" }] };
    expect(limparGraduacaoRelatorio(original)).toEqual(original);
  });
});