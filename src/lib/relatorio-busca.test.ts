import { test } from "node:test";
import { strictEqual, ok } from "node:assert";
import { filtrosBuscaRelatorios } from "./relatorio-busca";

test("nome de qualquer integrante participa da busca, não apenas responsável", () => {
  const filtros = filtrosBuscaRelatorios("MOREIRA");
  ok(filtros);
  ok(filtros.integrantes.split(",").includes("nome.ilike.%MOREIRA%"));
  ok(filtros.relatorios.split(",").includes("busca_equipe.not.is.null"));
  ok(filtros.relatorios.split(",").includes("nome_responsavel.ilike.%MOREIRA%"));
});

test("RE completo ou parcial pesquisa todos os integrantes", () => {
  for (const re of ["111953-2", "111953"]) {
    const filtros = filtrosBuscaRelatorios(re);
    ok(filtros);
    ok(filtros.integrantes.split(",").includes(`re.ilike.%${re}%`));
    ok(filtros.relatorios.split(",").includes(`re_responsavel.ilike.%${re}%`));
  }
});

test("posto e telefone dos integrantes também são pesquisáveis", () => {
  const filtros = filtrosBuscaRelatorios("CB PM");
  ok(filtros);
  ok(filtros.integrantes.includes("posto_graduacao.ilike.%CB PM%"));
  ok(filtros.integrantes.includes("telefone.ilike.%CB PM%"));
});

test("preserva busca por código, escala, protocolo e OPM", () => {
  const filtros = filtrosBuscaRelatorios("9004309");
  ok(filtros);
  for (const campo of ["codigo_relatorio", "numero_escala", "protocolo", "opm"]) {
    ok(filtros.relatorios.split(",").includes(`${campo}.ilike.%9004309%`));
  }
});

test("busca vazia não filtra e caracteres de controle não alteram a consulta", () => {
  strictEqual(filtrosBuscaRelatorios(" %,().\"\\ "), null);
  const filtros = filtrosBuscaRelatorios("Silva,(RE)");
  ok(filtros);
  ok(filtros.integrantes.includes("nome.ilike.%Silva  RE%"));
});