import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { cleanSignaturePngBytes } from "../signature-png";
import { comandanteRePorPosicao } from "./escala-composicao";

type TextItem = { str: string; x: number; y: number; w: number; h: number };

function normalizeRe(re: string): string {
  return (re || "").replace(/\D/g, "");
}

function normalizeIdentidadeRe(re: string): string {
  return (re || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
}

export function deveAssinarCampoOriginal(
  comandanteRe: string | null | undefined,
  encarregadoRe: string | null | undefined,
): boolean {
  const comandante = normalizeIdentidadeRe(comandanteRe ?? "");
  const encarregado = normalizeIdentidadeRe(encarregadoRe ?? "");
  return comandante.length > 0 && encarregado.length > 0 && comandante === encarregado;
}

/** Retorna "-HH:MM" a partir do texto da célula de horário. */
function calcHorasNegativas(cell: string): string {
  const s = (cell || "").replace(/[Hh]/g, ":").replace(/\s+/g, "");
  const two = s.match(/(\d{1,2}):(\d{2}).*?(\d{1,2}):(\d{2})/);
  if (two) {
    const [h1, m1, h2, m2] = [+two[1], +two[2], +two[3], +two[4]];
    let mins = h2 * 60 + m2 - (h1 * 60 + m1);
    if (mins <= 0) mins += 24 * 60;
    const hh = String(Math.floor(mins / 60)).padStart(2, "0");
    const mm = String(mins % 60).padStart(2, "0");
    return `-${hh}:${mm}`;
  }
  const one = s.match(/(\d{1,2}):(\d{2})/);
  if (one) return `-${String(+one[1]).padStart(2, "0")}:${one[2]}`;
  return "-00:00";
}

async function ensureDOMMatrix() {
  // unpdf installs the complete serverless PDF.js polyfills itself.
  await import("unpdf");
}

async function loadPageItems(
  escalaBytes: Uint8Array,
): Promise<TextItem[][]> {
  await ensureDOMMatrix();
  const { getDocumentProxy } = await import("unpdf");
  // O PDF.js transfere o ArrayBuffer recebido para o worker e pode deixá-lo
  // detached. Cada leitura precisa receber bytes próprios para não invalidar
  // as etapas seguintes (assinatura e marcações de ausência).
  const pdf = await getDocumentProxy(Uint8Array.from(escalaBytes));

  const pages: TextItem[][] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const items: TextItem[] = [];
    for (const it of content.items as Array<{
      str?: string;
      transform?: number[];
      width?: number;
      height?: number;
    }>) {
      if (!it || typeof it.str !== "string" || !it.transform) continue;
      const s = it.str.trim();
      if (!s) continue;
      items.push({
        str: s,
        x: it.transform[4],
        y: it.transform[5],
        w: it.width ?? 0,
        h: it.height ?? 0,
      });
    }
    pages.push(items);
  }
  return pages;
}

async function detectComandanteRe(escalaBytes: Uint8Array): Promise<string | null> {
  const pagesItems = await loadPageItems(escalaBytes);
  return comandanteRePorPosicao(pagesItems);
}

/**
 * Estampa "AUSENTE" (vermelho) entre a coluna OPM e a coluna de horário,
 * e "-HH:MM" (vermelho) após o horário, na linha de cada policial ausente.
 */
async function stampAusentes(
  escalaPdf: PDFDocument,
  escalaBytes: Uint8Array,
  ausentes: { re: string; nome: string }[],
): Promise<void> {
  if (!ausentes || ausentes.length === 0) return;
  console.log("[stampAusentes] iniciando com", ausentes.length, "ausente(s)", ausentes);
  try {
    const pagesItems = await loadPageItems(escalaBytes);
    const font = await escalaPdf.embedFont(StandardFonts.HelveticaBold);
    const red = rgb(0.85, 0, 0);
    const pdfPages = escalaPdf.getPages();

    // Detecta as colunas "Ausente" e "Horas a Subtrair" a partir do cabeçalho.
    // Fallback: entre OPM e horário se os cabeçalhos não forem encontrados.
    const columnByPage: Record<number, { ausenteX?: number; ausenteW?: number; subtrairX?: number; subtrairW?: number }> = {};
    for (let pi = 0; pi < pagesItems.length; pi++) {
      const items = pagesItems[pi];
      const hAus = items.find((it) => /^ausente$/i.test(it.str.trim()));
      const hSub = items.find((it) => /horas\s*a\s*subtrair/i.test(it.str));
      columnByPage[pi] = {
        ausenteX: hAus?.x,
        ausenteW: hAus?.w,
        subtrairX: hSub?.x,
        subtrairW: hSub?.w,
      };
    }

    const horaRegex = /\d{1,2}\s*[:hH]\s*\d{2}/;

    // Agrupa os itens de cada página em LINHAS por proximidade vertical.
    // A `unpdf` costuma fatiar uma mesma célula em vários itens (ex.: RE
    // "152083-1" chega como "152083" + "-" + "1"), então precisamos casar o
    // RE contra o texto CONCATENADO da linha, não item a item.
    type Row = { y: number; items: TextItem[]; text: string; digits: string };
    const groupRows = (items: TextItem[], tol: number): Row[] => {
      const sorted = [...items].sort((a, b) => b.y - a.y);
      const rows: Row[] = [];
      for (const it of sorted) {
        const row = rows.find((r) => Math.abs(r.y - it.y) < tol);
        if (row) row.items.push(it);
        else rows.push({ y: it.y, items: [it], text: "", digits: "" });
      }
      for (const r of rows) {
        r.items.sort((a, b) => a.x - b.x);
        r.text = r.items.map((i) => i.str).join(" ");
        r.digits = r.text.replace(/\D/g, "");
      }
      return rows;
    };
    const rowsByPage: Row[][] = pagesItems.map((items) => groupRows(items, 4));

    for (const ausente of ausentes) {
      const targetRe = normalizeRe(ausente.re);
      const lastName = (ausente.nome || "").trim().split(/\s+/).pop()?.toUpperCase() ?? "";
      let found: { pageIdx: number; row: TextItem[]; reItem: TextItem } | null = null;

      // 1) Casa pelo RE dentro da linha inteira (dígitos concatenados).
      //    Prioriza linhas que contenham um horário HH:MM (linhas da tabela).
      const tryMatchByRe = (rowsByP: Row[][]) => {
        for (let pi = 0; pi < rowsByP.length; pi++) {
          const candidatos = rowsByP[pi].filter((r) => {
            if (!targetRe) return false;
            return r.digits.includes(targetRe);
          });
          const comHora = candidatos.find((r) => r.items.some((it) => horaRegex.test(it.str)));
          const escolhido = comHora ?? candidatos[0];
          if (escolhido) {
            const reItem =
              escolhido.items.find((it) => normalizeRe(it.str).includes(targetRe)) ??
              escolhido.items[0];
            return { pageIdx: pi, row: escolhido.items, reItem };
          }
        }
        return null;
      };
      found = tryMatchByRe(rowsByPage);

      // 1b) Fallback: reagrupa com tolerância maior (linhas com espaçamento irregular).
      if (!found) {
        const relaxed = pagesItems.map((items) => groupRows(items, 8));
        found = tryMatchByRe(relaxed);
      }

      // 1c) Fallback: localiza o item RE isolado e reconstrói a linha por proximidade.
      if (!found && targetRe) {
        for (let pi = 0; pi < pagesItems.length && !found; pi++) {
          const items = pagesItems[pi];
          const reItem = items.find((it) => {
            const d = normalizeRe(it.str);
            return d.length >= targetRe.length && d.includes(targetRe);
          });
          if (reItem) {
            const linha = items
              .filter((it) => Math.abs(it.y - reItem.y) < 10)
              .sort((a, b) => a.x - b.x);
            if (linha.some((it) => horaRegex.test(it.str))) {
              found = { pageIdx: pi, row: linha, reItem };
            }
          }
        }
      }

      // 2) Fallback pelo sobrenome (último nome), somente em linhas com horário.
      if (!found && lastName) {
        for (let pi = 0; pi < rowsByPage.length && !found; pi++) {
          const cand = rowsByPage[pi].find(
            (r) =>
              r.text.toUpperCase().includes(lastName) &&
              r.items.some((it) => horaRegex.test(it.str)),
          );
          if (cand) {
            const reItem =
              cand.items.find((it) => it.str.toUpperCase().includes(lastName)) ??
              cand.items[0];
            found = { pageIdx: pi, row: cand.items, reItem };
          }
        }
      }


      if (!found) {
        console.warn("[stampAusentes] linha não localizada para", ausente, {
          re: normalizeRe(ausente.re),
          totalPaginas: rowsByPage.length,
        });
        continue;
      }


      const { pageIdx, row } = found;
      const page = pdfPages[pageIdx];
      const pageH = page.getHeight();
      const cols = columnByPage[pageIdx] ?? {};
      const horaItem = row.find((it) => horaRegex.test(it.str));

      // Y da linha do policial
      const rowY = horaItem?.y ?? found.reItem.y;
      const yDraw = Math.max(2, Math.min(pageH - 10, rowY));

      // === Coluna AUSENTE ===
      let ausenteX: number;
      let ausenteW: number;
      if (cols.ausenteX != null) {
        ausenteX = cols.ausenteX;
        ausenteW = Math.max(cols.ausenteW ?? 45, 45);
      } else {
        const opmItem = horaItem
          ? [...row].filter((it) => it.x + it.w <= horaItem.x + 0.5 && it !== horaItem).pop()
          : undefined;
        const left = opmItem ? opmItem.x + (opmItem.w || 0) + 3 : (horaItem?.x ?? 0) - 60;
        const right = horaItem ? horaItem.x - 3 : left + 45;
        ausenteX = left;
        ausenteW = Math.max(right - left, 30);
      }
      let size = 8;
      let tw = font.widthOfTextAtSize("AUSENTE", size);
      while (tw > ausenteW && size > 5) {
        size -= 0.5;
        tw = font.widthOfTextAtSize("AUSENTE", size);
      }
      page.drawText("AUSENTE", {
        x: ausenteX + Math.max((ausenteW - tw) / 2, 0),
        y: yDraw,
        size,
        font,
        color: red,
      });

      // === Coluna HORAS A SUBTRAIR ===
      if (horaItem) {
        const neg = calcHorasNegativas(horaItem.str);
        let subX: number;
        let subW: number;
        if (cols.subtrairX != null) {
          subX = cols.subtrairX;
          subW = Math.max(cols.subtrairW ?? 55, 40);
        } else {
          subX = horaItem.x + (horaItem.w || 0) + 6;
          subW = 50;
        }
        const nw = font.widthOfTextAtSize(neg, 8);
        page.drawText(neg, {
          x: subX + Math.max((subW - nw) / 2, 0),
          y: yDraw,
          size: 8,
          font,
          color: red,
        });
      }
    }

  } catch (e) {
    console.warn("[stampAusentes] falhou", e);
  }
}

/**
 * Fetches the most recent escala PDF for a given code from the "escalas" bucket.
 * Returns null if none is found or download fails.
 */
export async function fetchEscalaBytes(numeroEscala: string, unidadeId: number): Promise<Uint8Array | null> {
  const info = await fetchEscalaInfo(numeroEscala, null, unidadeId);
  return info?.bytes ?? null;
}

/**
 * Retorna metadados + bytes da escala mais recente para o `codigo` informado.
 * Usa uma URL assinada + `fetch()` (mais confiável no runtime Worker do que
 * `storage.download()`, que às vezes retorna erro silencioso).
 */
async function downloadFromStorage(
  storagePath: string,
): Promise<Uint8Array | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  try {
    const { data: signed, error: sErr } = await supabaseAdmin.storage
      .from("escalas")
      .createSignedUrl(storagePath, 120);
    if (sErr || !signed?.signedUrl) throw sErr ?? new Error("sem signed url");
    const resp = await fetch(signed.signedUrl);
    if (!resp.ok) throw new Error(`fetch ${resp.status}`);
    return new Uint8Array(await resp.arrayBuffer());
  } catch (e1) {
    console.warn("[downloadFromStorage] fallback para storage.download", e1);
    const { data: file, error: dErr } = await supabaseAdmin.storage
      .from("escalas")
      .download(storagePath);
    if (dErr || !file) {
      console.error("[downloadFromStorage] falhou", storagePath, dErr);
      return null;
    }
    return new Uint8Array(await file.arrayBuffer());
  }
}

export async function fetchEscalaInfo(
  numeroEscala: string,
  uploadPath: string | null,
  unidadeId: number,
): Promise<{ bytes: Uint8Array; nomeArquivo: string | null } | null> {
  // 1. Prioridade: PDF enviado pelo usuário para este relatório.
  if (uploadPath) {
    const { caminhoUploadDaUnidade } = await import("@/lib/unidade-isolamento");
    if (!caminhoUploadDaUnidade(uploadPath, unidadeId, numeroEscala)) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: legado } = await supabaseAdmin.from("escala_uploads_unidade").select("numero_escala").eq("unidade_id", unidadeId).eq("numero_escala", numeroEscala).eq("storage_path", uploadPath).maybeSingle();
      if (!legado) throw new Error("Anexo não pertence à unidade e escala.");
    }
    const bytes = await downloadFromStorage(uploadPath);
    if (bytes && bytes.length > 0) {
      const nome = uploadPath.split("/").pop() ?? null;
      return { bytes, nomeArquivo: nome };
    }
  }

  // 2. Escala oficial cadastrada pela coordenação.
  const codigo = numeroEscala.replace(/[^A-Za-z0-9]/g, "");
  if (!codigo) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { pickEscalaMaisRecente } = await import("@/lib/escalas.functions");
  const { data: rows, error } = await supabaseAdmin
    .from("escalas")
    .select("storage_path, nome_arquivo, enviado_em")
    .eq("codigo", codigo).eq("unidade_id", unidadeId);
  if (error) {
    console.error("[fetchEscalaInfo] db error", codigo, error);
    return null;
  }
  const row = pickEscalaMaisRecente(rows);
  if (!row) {
    console.warn("[fetchEscalaInfo] escala não cadastrada para codigo=", codigo);
    return null;
  }
  const bytes = await downloadFromStorage(row.storage_path);
  if (!bytes) return null;
  return { bytes, nomeArquivo: row.nome_arquivo ?? null };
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
    await ensureDOMMatrix();
    const { getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(Uint8Array.from(escalaBytes));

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
  chefeRe?: string | null;
  ausentes?: { re: string; nome: string }[];
}): Promise<{ bytes: Uint8Array; escalaIncluded: boolean; assinaturaAplicada: boolean }> {
  const merged = await PDFDocument.create();
  let escalaIncluded = false;
  let assinaturaAplicada = false;

  if (opts.escalaBytes && opts.escalaBytes.length > 0) {
    try {
      // Mantém uma fonte intacta e fornece uma cópia para cada biblioteca.
      // O PDF.js pode transferir/destacar o buffer que recebe.
      const escalaSource = Uint8Array.from(opts.escalaBytes);
      const escalaPdf = await PDFDocument.load(Uint8Array.from(escalaSource), { ignoreEncryption: true });

      // Só assina o campo original quando o encarregado selecionado é o mesmo
      // comandante identificado no PDF. Se houver troca ou qualquer dúvida,
      // preserva a escala sem colocar uma assinatura no campo de outra pessoa.
      let podeAssinarCampoOriginal = false;
      if (opts.chefeAssinaturaPng && opts.chefeRe) {
        try {
          const comandanteRe = await detectComandanteRe(Uint8Array.from(escalaSource));
          podeAssinarCampoOriginal = deveAssinarCampoOriginal(comandanteRe, opts.chefeRe);
        } catch (e) {
          console.warn("[mergeEscala] não foi possível confirmar o comandante original", e);
        }
      }

      if (opts.chefeAssinaturaPng && podeAssinarCampoOriginal) {
        try {
          const pngBytes = cleanSignaturePngBytes(dataUrlToBytes(opts.chefeAssinaturaPng));
          const png = await escalaPdf.embedPng(pngBytes);
          const pages = escalaPdf.getPages();
          const last = pages[pages.length - 1];
          const { width: pw, height: ph } = last.getSize();
          if (pw > ph) {
            const detected = await detectChefeSigBox(Uint8Array.from(escalaSource), pw, ph);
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
            assinaturaAplicada = true;
          }
        } catch (e) {
          console.warn("[mergeEscala] falha ao estampar assinatura", e);
        }
      }

      // Estampa marcações de AUSENTE (texto vermelho) sobre a tabela.
      if (opts.ausentes && opts.ausentes.length > 0) {
        await stampAusentes(escalaPdf, Uint8Array.from(escalaSource), opts.ausentes);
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
  return { bytes, escalaIncluded, assinaturaAplicada };
}

