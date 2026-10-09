import { test } from "node:test";
import { deepStrictEqual } from "node:assert";
import { baixarArquivosEscala } from "./escala-download";

const arquivos = ["a", "b", "c"].map((id) => ({ id, storage_path: id, nome_arquivo: `${id}.pdf` }));
test("lote salva três PDFs individuais com nomes originais", async () => {
  const salvos: string[] = [];
  const progresso: number[] = [];
  const falhas = await baixarArquivosEscala(arquivos, async () => new Blob(["%PDF-1.7"]), (_, nome) => salvos.push(nome), (n) => progresso.push(n));
  deepStrictEqual(salvos, ["a.pdf", "b.pdf", "c.pdf"]);
  deepStrictEqual(progresso, [1, 2, 3]);
  deepStrictEqual(falhas, []);
});
test("falha parcial não interrompe lote e repete somente falha", async () => {
  const salvos: string[] = [];
  const falhas = await baixarArquivosEscala(arquivos, async (a) => {
    if (a.id === "b") throw new Error("Falha de rede");
    return new Blob(["%PDF-1.7"]);
  }, (_, nome) => salvos.push(nome), () => {});
  deepStrictEqual(falhas, [arquivos[1]]);
  deepStrictEqual(salvos, ["a.pdf", "c.pdf"]);
  await baixarArquivosEscala(falhas, async () => new Blob(["%PDF-1.7"]), (_, nome) => salvos.push(nome), () => {});
  deepStrictEqual(salvos, ["a.pdf", "c.pdf", "b.pdf"]);
});
test("resposta inválida não é salva como PDF", async () => {
  const salvos: string[] = [];
  const falhas = await baixarArquivosEscala(arquivos.slice(0, 1), async () => new Blob(["<html>erro"]), (_, nome) => salvos.push(nome), () => {});
  deepStrictEqual(salvos, []);
  deepStrictEqual(falhas, arquivos.slice(0, 1));
});