import { PDFDocument } from "pdf-lib";
import { cleanSignaturePngBytes } from "../signature-png";

/**
 * Fetches the most recent escala PDF for a given code from the "escalas" bucket.
 * Returns null if none is found or download fails.
 */
export async function fetchEscalaBytes(numeroEscala: string): Promise<Uint8Array | null> {
  const info = await fetchEscalaInfo(numeroEscala);
  return info?.bytes ?? null;
}

/**
 * Retorna metadados + bytes da escala mais recente para o `codigo` informado.
 * Usa uma URL assinada + `fetch()` (mais confiável no runtime Worker do que
 * `storage.download()`, que às vezes retorna erro silencioso).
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
  if (error) {
    console.error("[fetchEscalaInfo] db error", codigo, error);
    return null;
  }
  if (!row) {
    console.warn("[fetchEscalaInfo] escala não cadastrada para codigo=", codigo);
    return null;
  }

  // Tenta primeiro via URL assinada + fetch (funciona bem em workers).
  try {
    const { data: signed, error: sErr } = await supabaseAdmin.storage
      .from("escalas")
      .createSignedUrl(row.storage_path, 120);
    if (sErr || !signed?.signedUrl) throw sErr ?? new Error("sem signed url");
    const resp = await fetch(signed.signedUrl);
    if (!resp.ok) throw new Error(`fetch ${resp.status}`);
    const buf = new Uint8Array(await resp.arrayBuffer());
    return { bytes: buf, nomeArquivo: row.nome_arquivo ?? null };
  } catch (e1) {
    console.warn("[fetchEscalaInfo] fallback para storage.download", e1);
    const { data: file, error: dErr } = await supabaseAdmin.storage
      .from("escalas")
      .download(row.storage_path);
    if (dErr || !file) {
      console.error("[fetchEscalaInfo] download falhou", row.storage_path, dErr);
      return null;
    }
    return {
      bytes: new Uint8Array(await file.arrayBuffer()),
      nomeArquivo: row.nome_arquivo ?? null,
    };
  }
}

function dataUrlToBytes(input: string): Uint8Array {
  const b64 = input.replace(/^data:image\/(png|jpeg|jpg);base64,/, "");
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

// Coordenadas medidas no PDF paisagem PMESP (referência 862.45 × 616.45 pt).
// Fallback caso não seja possível detectar dinamicamente a posição do
// texto "Assinatura" (que se move conforme a quantidade de policiais).
const CHEFE_SIG_BOX = { x: 540, y: 292, w: 230, h: 40 };
const REF_W = 862.45;
const REF_H = 616.45;

/**
 * Localiza dinamicamente a caixa da assinatura do "Comandante da Escala"
 * na última página da escala. Como a tabela de policiais varia em altura,
 * o texto "Assinatura" da seção do comandante fica em Y variável.
 * Retorna a caixa (coord. pdf-lib, origem inferior esquerdo) ou null.
 */
async function detectChefeSigBox(
  escalaBytes: Uint8Array,
  pageWidth: number,
  pageHeight: number,
): Promise<{ x: number; y: number; w: number; h: number } | null> {
  try {
    const { getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(escalaBytes);
    const lastPage = await pdf.getPage(pdf.numPages);
    const content = await lastPage.getTextContent();
    type Item = { str: string; x: number; y: number; w: number; h: number };
    const items: Item[] = [];
    for (const it of content.items as Array<{
      str?: string;
      transform?: number[];
      width?: number;
      height?: number;
    }>) {
      if (!it || typeof it.str !== "string" || !it.transform) continue;
      items.push({
        str: it.str.trim(),
        x: it.transform[4],
        y: it.transform[5],
        w: it.width ?? 0,
        h: it.height ?? 0,
      });
    }
    // Pega a ocorrência de "Assinatura" com MENOR Y (mais para baixo na
    // página) — é a da seção "Comandante da Escala", abaixo da tabela.
    const candidatos = items.filter((i) => /^assinatura$/i.test(i.str));
    if (candidatos.length === 0) return null;
    const alvo = candidatos.reduce((a, b) => (b.y < a.y ? b : a));
    const w = pageWidth * (CHEFE_SIG_BOX.w / REF_W);
    const boxH = pageHeight * (CHEFE_SIG_BOX.h / REF_H);
    // Centraliza a caixa no centro horizontal do rótulo "Assinatura".
    const labelCx = alvo.x + (alvo.w || 0) / 2;
    const x = Math.max(0, labelCx - w / 2);
    // Assinatura entra logo abaixo do rótulo, cobrindo até a linha do campo.
    const y = alvo.y - boxH - 1;
    if (y < 0 || x + w > pageWidth + 1) return null;
    return { x, y, w, h: boxH };
  } catch (e) {
    console.warn("[detectChefeSigBox] falhou, usando fallback fixo", e);
    return null;
  }
}

/**
 * Mescla o PDF da escala (se disponível) com o do relatório.
 * Retorna também `escalaIncluded` para o chamador saber se conseguiu de fato
 * embutir a escala — assim as mensagens na UI ficam precisas.
 */
export async function mergeEscalaWithRelatorio(opts: {
  escalaBytes: Uint8Array | null;
  relatorioBytes: Uint8Array;
  chefeAssinaturaPng?: string | null;
}): Promise<{ bytes: Uint8Array; escalaIncluded: boolean }> {
  const merged = await PDFDocument.create();
  let escalaIncluded = false;

  if (opts.escalaBytes && opts.escalaBytes.length > 0) {
    try {
      const escalaPdf = await PDFDocument.load(opts.escalaBytes, { ignoreEncryption: true });

      // Estampa a assinatura do chefe na última página (se coubermos).
      if (opts.chefeAssinaturaPng) {
        try {
          const pngBytes = cleanSignaturePngBytes(dataUrlToBytes(opts.chefeAssinaturaPng));
          const png = await escalaPdf.embedPng(pngBytes);
          const pages = escalaPdf.getPages();
          const last = pages[pages.length - 1];
          const { width: pw, height: ph } = last.getSize();
          if (pw > ph) {
            const detected = await detectChefeSigBox(opts.escalaBytes, pw, ph);
            const box = detected ?? {
              x: pw * (CHEFE_SIG_BOX.x / REF_W),
              y: ph * (CHEFE_SIG_BOX.y / REF_H),
              w: pw * (CHEFE_SIG_BOX.w / REF_W),
              h: ph * (CHEFE_SIG_BOX.h / REF_H),
            };
            // Assinatura contida na caixa (sem upscale), ancorada pela base
            // na linha do campo, logo abaixo do rótulo "Assinatura".
            const pad = 1;
            const scaled = png.scaleToFit(
              Math.max(box.w - pad * 2, 1),
              Math.max(box.h - pad * 2, 1),
            );
            last.drawImage(png, {
              x: box.x + (box.w - scaled.width) / 2,
              y: box.y + pad,
              width: scaled.width,
              height: scaled.height,
            });
          }
        } catch (e) {
          console.warn("[mergeEscala] falha ao estampar assinatura", e);
        }
      }

      const escalaFinal = await escalaPdf.save();
      const src = await PDFDocument.load(escalaFinal);
      const copied = await merged.copyPages(src, src.getPageIndices());
      copied.forEach((p) => merged.addPage(p));
      escalaIncluded = copied.length > 0;
    } catch (e) {
      console.error("[mergeEscala] PDF da escala corrompido/ilegível — seguindo só com relatório", e);
    }
  }

  // Adiciona sempre as páginas do relatório.
  const relPdf = await PDFDocument.load(opts.relatorioBytes);
  const relCopied = await merged.copyPages(relPdf, relPdf.getPageIndices());
  relCopied.forEach((p) => merged.addPage(p));

  const bytes = await merged.save();
  return { bytes, escalaIncluded };
}

