import { test } from "node:test";
import assert from "node:assert/strict";
import { classificarArquivoPasta, gravarNaPasta, listarArquivosPdfsDaPasta, listarPdfsDaPasta, pastaDoMes, permitirPasta, tipoProvavelDoNome, type PastaLocal } from "./pasta-sincronizacao";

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

function pasta(nome: string, filhos: PastaLocal[] = [], arquivos: File[] = []) {
  const gravados = new Map<string, Blob>();
  const dir: PastaLocal = {
    kind: "directory", name: nome,
    async *values() {
      for (const filho of filhos) yield filho;
      for (const file of arquivos) yield { kind: "file" as const, name: file.name, getFile: async () => file };
    },
    async getDirectoryHandle(n, opcoes) {
      const existente = filhos.find((p) => p.name === n);
      if (existente) return existente;
      if (!opcoes?.create) throw new Error("Pasta inexistente");
      const criada = pasta(n).dir;
      filhos.push(criada);
      return criada;
    },
    async getFileHandle(n) {
      return { createWritable: async () => {
        let conteudo: Blob | null = null;
        return { write: async (blob) => { conteudo = blob; }, close: async () => { if (conteudo) gravados.set(n, conteudo); } };
      } };
    },
  };
  return { dir, gravados, filhos };
}

test("encontra atualização com 1 dentro do mês e de subpastas, preservando nome e caminho", async () => {
  const nome = "06DEZ26_9029220_DAS 18H30 ÀS 02H30 DEJEM 1.pdf";
  const pdf = new File(["atualização"], nome, { lastModified: 2 });
  const outro = new File(["original"], "original.PDF", { lastModified: 1 });
  const mes = pasta("Dezembro", [pasta("Semana 1", [], [pdf]).dir], [new File(["x"], "ignorar.txt")]);
  const raiz = pasta("ESCOLAR", [mes.dir], [outro]);
  const itens = await listarArquivosPdfsDaPasta(raiz.dir);
  assert.deepEqual(itens.map((i) => [i.file.name, i.caminho]), [[nome, "ESCOLAR/Dezembro/Semana 1"], ["original.PDF", "ESCOLAR"]]);
  assert.equal(classificarArquivoPasta(itens[0]?.file.name ?? "", "9029220", existentes), "atualizacao");
  assert.deepEqual((await listarPdfsDaPasta(raiz.dir)).map((f) => f.name), [nome, "original.PDF"]);
});

test("salva DEJEM e Delegada na subpasta mensal existente pelo dia do serviço", async () => {
  for (const nomeRaiz of ["Relatórios ESCOLAR", "Relatórios Delegada"]) {
    const mes = pasta("12 - DEZEMBRO 2026");
    const raiz = pasta(nomeRaiz, [mes.dir]);
    const destino = await pastaDoMes(raiz.dir, "2026-12-06");
    assert.equal(destino.nome, `${nomeRaiz}/12 - DEZEMBRO 2026`);
    const nome = "06DEZ26_9029220_DAS 18H30 ÀS 02H30 DEJEM.pdf";
    await gravarNaPasta(await destino.obter(), nome, new Blob(["PDF recebido"]));
    assert.equal(await mes.gravados.get(nome)?.text(), "PDF recebido");
    assert.equal(raiz.gravados.size, 0);
  }
});

test("cria mês ausente somente ao confirmar e não usa o mês de envio", async () => {
  const raiz = pasta("Relatórios Delegada");
  const destino = await pastaDoMes(raiz.dir, "2026-11-30");
  assert.equal(destino.nome, "Relatórios Delegada/Novembro");
  assert.equal(raiz.filhos.length, 0);
  assert.equal((await destino.obter()).name, "Novembro");
  assert.deepEqual(raiz.filhos.map((p) => p.name), ["Novembro"]);
});

test("aceita mês abreviado, numérico e pasta mensal já vinculada", async () => {
  for (const nome of ["DEZ", "12", "12_DEZEMBRO"]) {
    const mensal = pasta(nome);
    assert.equal((await pastaDoMes(pasta("Relatórios", [mensal.dir]).dir, "2026-12-06")).nome, `Relatórios/${nome}`);
    assert.equal(await (await pastaDoMes(mensal.dir, "2026-12-06")).obter(), mensal.dir);
  }
});

test("não mistura anos nem escolhe silenciosamente entre pastas ambíguas", async () => {
  const raiz = pasta("Relatórios", [pasta("Dezembro 2025").dir, pasta("Dezembro 2026").dir]);
  assert.equal((await pastaDoMes(raiz.dir, "2026-12-06")).nome, "Relatórios/Dezembro 2026");
  await assert.rejects(pastaDoMes(pasta("Relatórios", [pasta("Dezembro").dir, pasta("12 DEZ").dir]).dir, "2026-12-06"), /mais de uma pasta/);
  await assert.rejects(pastaDoMes(raiz.dir, null), /Data do serviço inválida/);
  await assert.rejects(pastaDoMes(raiz.dir, "2026-02-30"), /Data do serviço inválida/);
});

test("salvar exige permissão de escrita, verificar mantém somente leitura", async () => {
  const modos: unknown[] = [];
  const dir = Object.assign(pasta("Relatórios").dir, {
    queryPermission: async (o: { mode: string }) => { modos.push(o.mode); return "prompt"; },
    requestPermission: async (o: { mode: string }) => { modos.push(o.mode); return "granted"; },
  });
  assert.equal(await permitirPasta(dir, "readwrite"), true);
  assert.deepEqual(modos, ["readwrite", "readwrite"]);
  modos.length = 0;
  assert.equal(await permitirPasta(dir), true);
  assert.deepEqual(modos, ["read", "read"]);
});

test("busca só a pasta do mês atual", async () => {
  const { pastaForaDoMesAtual } = await import("./pasta-sincronizacao");
  const hoje = new Date(2026, 11, 7);
  assert.equal(pastaForaDoMesAtual("Novembro", hoje), true);
  assert.equal(pastaForaDoMesAtual("12 - DEZEMBRO 2026", hoje), false);
  assert.equal(pastaForaDoMesAtual("Dezembro 2025", hoje), true);
  assert.equal(pastaForaDoMesAtual("ESCOLAR", hoje), false);
});

test("arquivo renomeado no envio com mesmo tamanho e ID é cadastrada", () => {
  assert.equal(classificarArquivoPasta("ID_9047731.pdf", "9047731",
    [{ codigo: "9047731", nome_arquivo: "11DEZ26_9047731_DAS 15H00 ÀS 23H00 ESCOLAR.pdf", tamanho_bytes: 1234 }], 1234), "cadastrada");
});
test("mesmo ID com conteúdo diferente é atualização", () => {
  assert.equal(classificarArquivoPasta("11DEZ26_9047731_X 1.pdf", "9047731",
    [{ codigo: "9047731", nome_arquivo: "11DEZ26_9047731_X.pdf", tamanho_bytes: 1234 }], 999), "atualizacao");
});
