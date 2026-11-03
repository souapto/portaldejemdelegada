import { describe, it } from "node:test";
import { strictEqual } from "node:assert";
import { dataServicoDoTexto } from "./escalas.functions";
const d = (t: string) => { const m = dataServicoDoTexto(t)!; return `${m[3]}-${m[2]}-${m[1]}`; };
describe("data do serviço", () => {
  it("escala que vira o dia usa a data inicial", () => {
    strictEqual(d("Impresso 28/10/2026 10:11:12 17/09/2026 22:00 18/09/2026 06:00"), "2026-09-17");
  });
  it("escala de um dia", () => {
    strictEqual(d("28/10/2026 10:11:12 07:00 17/09/2026 15:00 17/09/2026"), "2026-09-17");
  });
});
