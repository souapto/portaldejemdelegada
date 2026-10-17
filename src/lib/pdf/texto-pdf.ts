// StandardFonts use WinAnsi. Keep Portuguese accents and ordinal indicators;
// transliterate unsupported compatibility characters only at PDF rendering.
const winAnsi = new Set([
  ...Array.from({ length: 95 }, (_, i) => i + 32),
  ...Array.from({ length: 96 }, (_, i) => i + 160),
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021,
  0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, 0x017d, 0x2018,
  0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc,
  0x2122, 0x0161, 0x203a, 0x0153, 0x017e, 0x0178,
]);

export function normalizarTextoPdf(texto: string | null | undefined): string {
  if (!texto) return "";
  return Array.from(texto.normalize("NFC").toUpperCase(), (char) => {
    if (char === "\n" || char === "\r") return char;
    if (/\s/u.test(char)) return " ";
    if (winAnsi.has(char.codePointAt(0) ?? -1)) return char;
    const equivalente = char.normalize("NFKD").replace(/\p{M}/gu, "");
    if (equivalente && Array.from(equivalente).every((c) => winAnsi.has(c.codePointAt(0) ?? -1))) {
      return equivalente;
    }
    // No unsupported code point may reach pdf-lib's encoder.
    return "?";
  }).join("");
}