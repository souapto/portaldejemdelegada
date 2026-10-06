import { describe, expect, it } from "bun:test";
import { policiaisSemEquipe } from "./policiais-sem-equipe";

const silva = { nome: "João Silva", re: "123456-0", posto_graduacao: "Soldado PM", qra: "Silva" };
const souza = { nome: "Ana Souza", re: "654321-0", posto_graduacao: "Cabo PM", qra: "Souza" };

describe("policiais sem equipe", () => {
  it("identifica quem falta na viatura", () => {
    expect(policiaisSemEquipe([silva, souza], [{ equipe: "Soldado PM Silva" }])).toEqual([souza]);
  });
  it("aceita todos na mesma viatura", () => {
    expect(policiaisSemEquipe([silva, souza], [{ equipe: "Soldado PM Silva; Cabo PM Souza" }])).toEqual([]);
  });
  it("aceita uma linha por moto e normaliza espaços e caixa", () => {
    expect(policiaisSemEquipe([silva, souza], [{ equipe: "soldado  pm silva" }, { equipe: "CABO PM SOUZA" }])).toEqual([]);
  });
  it("não exige os ausentes", () => {
    expect(policiaisSemEquipe([{ ...silva, ausente: true }, souza], [{ equipe: "Cabo PM Souza" }])).toEqual([]);
  });
  it("lista todos quando a distribuição está vazia", () => {
    expect(policiaisSemEquipe([silva, souza], [])).toEqual([silva, souza]);
  });
  it("não considera QRA vazio como atribuído", () => {
    const semQra = { ...silva, qra: "" };
    expect(policiaisSemEquipe([semQra], [{ equipe: "Soldado PM" }])).toEqual([semQra]);
  });
  it("não atribui dois homônimos a um único rótulo", () => {
    const homonimo = { ...silva, nome: "José Silva", re: "111111-0" };
    expect(policiaisSemEquipe([silva, homonimo], [{ equipe: "Soldado PM Silva" }])).toEqual([homonimo]);
  });
});