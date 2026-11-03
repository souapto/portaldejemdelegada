import { describe, it, expect } from "vitest";
import { dataServicoDoTexto } from "./escalas.functions";
const d = (t: string) => { const m = dataServicoDoTexto(t)!; return `${m[3]}-${m[2]}-${m[1]}`; };
describe("data do serviço", () => {
  it("escala que vira o dia usa a data inicial", () => {
    expect(d("Impresso 28/10/2026 10:11:12 17/09/2026 22:00 18/09/2026 06:00")).toBe("2026-09-17");
  });
  it("escala de um dia", () => {
    expect(d("28/10/2026 10:11:12 07:00 17/09/2026 15:00 17/09/2026")).toBe("2026-09-17");
  });
});
