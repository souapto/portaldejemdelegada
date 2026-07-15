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
// A célula "Assinatura" do "Comandante da Escala" tem um traço horizontal
// impresso em top=314.7 (pdf-lib y = 616.45 - 314.7 = 301.75) indo de
// x=569.4 até x=727.8. A assinatura deve pousar EM CIMA desse traço,
// ocupando o espaço logo abaixo da palavra "Assinatura" (divisória em y=319).
const CHEFE_SIG_BOX = { x: 569.4, y: 302, w: 158.4, h: 17 };
const REF_W = 862.45;
const REF_H = 616.45;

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
            const box = {
              x: pw * (CHEFE_SIG_BOX.x / REF_W),
              y: ph * (CHEFE_SIG_BOX.y / REF_H),
              w: pw * (CHEFE_SIG_BOX.w / REF_W),
              h: ph * (CHEFE_SIG_BOX.h / REF_H),
            };
            // Assinatura recortada e transparente, menor, ancorada pela base
            // na linha do campo para parecer escrita diretamente no PDF.
            const SIG_SCALE = 1.25;
            const pad = 1;
            const scaled = png.scaleToFit((box.w - pad * 2) * SIG_SCALE, (box.h - pad * 2) * SIG_SCALE);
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

