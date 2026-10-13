import { PDFDocument } from "pdf-lib";

export function idsEscalaNoTexto(texto: string): string[] {
  const ids = [...texto.matchAll(/(?:ID(?:\s+(?:da\s+)?escala)?|n[uú]mero\s+(?:da\s+)?escala|escala\s*(?:n[ºo°.]|número))\s*[:#-]?\s*(\d{6,8})(?!\d)/gi)].map((m) => m[1]);
  return [...new Set(ids)];
}
export function idEscalaNoTexto(texto: string): string | null {
  const unicos = idsEscalaNoTexto(texto);
  return unicos.length === 1 ? unicos[0] : null;
}

export function comandanteReNoTexto(texto: string): string | null {
  const bloco = texto.replace(/\s+/g, " ").match(/Comandante(?:\s+da\s+Escala)?\s*[:\s]([\s\S]{0,200})/i)?.[1];
  const res = [...(bloco ?? "").matchAll(/\b(\d{5,7}-[A-Z0-9])\b/gi)].map((m) => m[1].toUpperCase());
  const unicos = [...new Set(res)];
  return unicos.length === 1 ? unicos[0] : null;
}

/** Read the labelled commander section by position, not PDF object order. */
export function comandanteRePorPosicao(paginas: { str: string; x: number; y: number }[][]): string | null {
  const identificados = new Set<string>();
  for (const items of paginas) {
    // Official exports can clip the last two letters of “Escala”.
    const titulos = items.filter((item) => /^Comandante(?:\s+da\s+Esca(?:la)?)?\s*:?$/i.test(item.str.trim()));
    for (const titulo of titulos) {
      // Only the rows inside this labelled section; never the officers above it.
      const bloco = items.filter((item) => item.y < titulo.y - 2 && item.y >= titulo.y - 100);
      const colunaRe = bloco.find((item) => /^RE\s*:?$/i.test(item.str.trim()));
      if (!colunaRe) return null;
      const colunaNome = bloco.find((item) => /^Nome\s*:?$/i.test(item.str.trim()) && item.x > colunaRe.x);
      const limiteRe = colunaNome?.x ?? colunaRe.x + 60;
      const valores = bloco.filter((item) => item.y < colunaRe.y - 2 && item.x >= colunaRe.x - 3 && item.x < limiteRe);
      const linhas = new Map<number, typeof valores>();
      for (const item of valores) {
        const y = [...linhas.keys()].find((linha) => Math.abs(linha - item.y) < 4) ?? item.y;
        const linha = linhas.get(y) ?? [];
        linha.push(item);
        linhas.set(y, linha);
      }
      const res = [...linhas.values()].flatMap((linha) => {
        const texto = linha.sort((a, b) => a.x - b.x).map((item) => item.str).join("");
        return [...texto.matchAll(/\b(\d{5,7})\s*-\s*([A-Z0-9])\b/gi)].map((m) => `${m[1]}-${m[2].toUpperCase()}`);
      });
      if (new Set(res).size !== 1) return null;
      res.forEach((re) => identificados.add(re));
    }
  }
  return identificados.size === 1 ? [...identificados][0] ?? null : null;
}

export function estadoEscalaPorPaginas(paginas: string[]): boolean | null {
  const normalizadas = paginas.map((p) => p.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase());
  const primeiraRelatorio = normalizadas.findIndex((p) => /\bRELATORIO\b/.test(p));
  // A schedule may mention “relatório” in its footer; that alone is not a report page.
  if (normalizadas.length > 1 && /\bCOMANDANTE\b/.test(normalizadas[0]) && normalizadas.slice(1).some((p) => /\bRELATORIO\b/.test(p))) return true;
  if (primeiraRelatorio === 0 && normalizadas.every((p) => /\bRELATORIO\b/.test(p))) return false;
  if (primeiraRelatorio > 0 && normalizadas.slice(0, primeiraRelatorio).some((p) => /COMANDANTE|ESCALA/.test(p))) return true;
  return null;
}

export async function validarPdfEscala(bytes: Uint8Array): Promise<void> {
  if (bytes.length > 10 * 1024 * 1024) throw new Error("PDF acima de 10MB.");
  if (String.fromCharCode(...bytes.subarray(0, 5)) !== "%PDF-") throw new Error("Envie um PDF válido.");
  try {
    const pdf = await PDFDocument.load(Uint8Array.from(bytes));
    if (!pdf.getPageCount()) throw new Error("vazio");
  } catch { throw new Error("PDF ilegível ou protegido. Envie um PDF que possa ser aberto."); }
}