import { PDFDocument } from "pdf-lib";

/**
 * Fetches the most recent escala PDF for a given code from the "escalas" bucket.
 * Returns null if none is found or download fails.
 */
export async function fetchEscalaBytes(numeroEscala: string): Promise<Uint8Array | null> {
  const info = await fetchEscalaInfo(numeroEscala);
  return info?.bytes ?? null;
}

/**
 * Same as fetchEscalaBytes but also returns the original filename ("nome_arquivo")
 * so we can preserve it when saving the merged final PDF.
 */
export async function fetchEscalaInfo(
  numeroEscala: string,
): Promise<{ bytes: Uint8Array; nomeArquivo: string | null } | null> {
  const codigo = numeroEscala.replace(/[^A-Za-z0-9]/g, "");
  if (!codigo) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: row, error } = await supabaseAdmin
    .from("escalas")
    .select("storage_path, nome_arquivo")
    .eq("codigo", codigo)
    .order("enviado_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !row) return null;
  const { data: file, error: dErr } = await supabaseAdmin.storage
    .from("escalas")
    .download(row.storage_path);
  if (dErr || !file) return null;
  return {
    bytes: new Uint8Array(await file.arrayBuffer()),
    nomeArquivo: row.nome_arquivo ?? null,
  };
}

function dataUrlToBytes(input: string): Uint8Array {
  const b64 = input.replace(/^data:image\/(png|jpeg|jpg);base64,/, "");
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

/**
 * Position (in A4-portrait 595x842pt equivalents) where the "Comandante da Escala"
 * signature line lives on the escala PDF. Scaled proportionally to whatever
 * page size the real PDF has.
 *
 * Reference: the user marked the assinatura column with an X on the bottom-right
 * of the last row on the last page.
 */
// Coordenadas medidas no PDF paisagem 862×616pt (escala PMESP).
// A célula "Assinatura" da linha "Comandante da Escala" fica na parte inferior-direita.
// Origem em pdf-lib é bottom-left.
const CHEFE_SIG_BOX = { x: 620, y: 280, w: 230, h: 40 };
const REF_W = 842;
const REF_H = 595;

/**
 * Merges the (optionally signed) escala PDF with the relatorio PDF into a
 * single document: escala pages first, then relatorio pages.
 *
 * The chefe's signature is stamped over the "Assinatura" cell of the
 * "Comandante da Escala" row on the LAST page of the escala.
 */
export async function mergeEscalaWithRelatorio(opts: {
  escalaBytes: Uint8Array | null;
  relatorioBytes: Uint8Array;
  chefeAssinaturaPng?: string | null;
}): Promise<Uint8Array> {
  const merged = await PDFDocument.create();

  if (opts.escalaBytes && opts.escalaBytes.length > 0) {
    try {
      const escalaPdf = await PDFDocument.load(opts.escalaBytes, { ignoreEncryption: true });

      // Stamp signature on the LAST page
      if (opts.chefeAssinaturaPng) {
        try {
          const pngBytes = dataUrlToBytes(opts.chefeAssinaturaPng);
          const png = await escalaPdf.embedPng(pngBytes);
          const pages = escalaPdf.getPages();
          const last = pages[pages.length - 1];
          const { width: pw, height: ph } = last.getSize();
          // Só estampa se a página for paisagem — caso contrário as coordenadas
          // de referência não se aplicam e o resultado sairia fora do lugar.
          if (pw > ph) {
            const box = {
              x: pw * (CHEFE_SIG_BOX.x / REF_W),
              y: ph * (CHEFE_SIG_BOX.y / REF_H),
              w: pw * (CHEFE_SIG_BOX.w / REF_W),
              h: ph * (CHEFE_SIG_BOX.h / REF_H),
            };
            const scaled = png.scaleToFit(box.w - 4, box.h - 4);
            last.drawImage(png, {
              x: box.x + (box.w - scaled.width) / 2,
              y: box.y + 2,
              width: scaled.width,
              height: scaled.height,
            });
          }
        } catch {
          // silently ignore signature failure — keep escala intact
        }
      }

      // Mantém cada página da escala na orientação nativa (paisagem PMESP).
      const escalaFinal = await escalaPdf.save();
      const src = await PDFDocument.load(escalaFinal);
      const copied = await merged.copyPages(src, src.getPageIndices());
      copied.forEach((p) => merged.addPage(p));
    } catch {
      // if escala PDF is corrupt or unsupported, skip and continue with just the relatorio
    }
  }

  // Append relatorio pages
  const relPdf = await PDFDocument.load(opts.relatorioBytes);
  const relCopied = await merged.copyPages(relPdf, relPdf.getPageIndices());
  relCopied.forEach((p) => merged.addPage(p));

  return await merged.save();
}
