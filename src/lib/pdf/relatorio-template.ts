import {
  PDFDocument,
  PDFFont,
  PDFImage,
  PDFPage,
  StandardFonts,
  rgb,
  type RGB,
} from "pdf-lib";
import { cleanSignaturePngBytes } from "../signature-png";
import { BRASAO_PMESP_BASE64 } from "./assets/brasao-pmesp";

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/^data:image\/(png|jpeg|jpg);base64,/, "");
  const bin = atob(clean);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

// ---------- Types ----------

export interface RelatorioPdfData {
  codigo_relatorio: string;
  protocolo?: string | null;
  tipo_servico: "DEJEM" | "DELEGADA";
  numero_escala: string;
  opm: string;
  data_servico: string; // yyyy-mm-dd
  hora_inicio: string; // HH:mm
  hora_termino: string; // HH:mm
  oficiais: number;
  pracas: number;
  total_efetivo: number;
  viaturas_4_rodas: number;
  viaturas_2_rodas: number;
  historico: string;
  observacoes: string | null;
  mapa_forca?: string | null;
  protocolo_resultado?: string | null;
  sicoordop_indisponivel?: boolean;
  processo_sei?: string | null;
  chefe_escala_posto: string;
  chefe_escala_nome: string;
  chefe_escala_assinatura?: string | null;
  enviado_em: string; // ISO
  equipe: Array<{
    posto_graduacao: string;
    re: string;
    nome: string;
    telefone: string;
    assinatura_png?: string | null;
    ausente?: boolean;
  }>;
  distribuicao: Array<{ viatura: string; equipe: string; local: string }>;
  qr_png?: Uint8Array | null;
}


// ---------- Layout constants ----------

const A4 = { w: 595.28, h: 841.89 };
const MARGIN = 28; // ~10mm
const CONTENT_W = A4.w - MARGIN * 2;
const GRAY_FILL: RGB = rgb(0.83, 0.83, 0.83);
const BLACK: RGB = rgb(0, 0, 0);
const WHITE: RGB = rgb(1, 1, 1);

const FONT_SIZE_TITLE = 11;
const FONT_SIZE_BODY = 8.5;
const FONT_SIZE_SMALL = 7.5;

const FOOTER_H = 22;
const BOTTOM_LIMIT = MARGIN + FOOTER_H + 4;

// ---------- Drawing helpers ----------

interface Ctx {
  pdf: PDFDocument;
  page: PDFPage;
  y: number;
  font: PDFFont;
  bold: PDFFont;
  data: RelatorioPdfData;
  pageIndex: number;
  totalPages: number;
  brasao: PDFImage;
  equipeSigs: Array<PDFImage | null>;
  chefeSig: PDFImage | null;
}

function rect(page: PDFPage, x: number, y: number, w: number, h: number, fill?: RGB) {
  page.drawRectangle({
    x,
    y,
    width: w,
    height: h,
    borderColor: BLACK,
    borderWidth: 0.7,
    color: fill,
  });
}

function fmtDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

function fmtDateTime(iso: string) {
  const d = new Date(iso);
  const fmt = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("day")}/${get("month")}/${get("year")} ${get("hour")}:${get("minute")}`;
}

// Convert unicode to Latin1-safe (pdf-lib StandardFonts only support WinAnsi)
function safe(s: string | null | undefined): string {
  if (!s) return "";
  return s.normalize("NFC").toUpperCase();
}

function textWidth(font: PDFFont, s: string, size: number) {
  try {
    return font.widthOfTextAtSize(s, size);
  } catch {
    return s.length * size * 0.5;
  }
}

function wrap(font: PDFFont, s: string, maxW: number, size: number): string[] {
  const paragraphs = safe(s).split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push("");
      continue;
    }
    const words = para.split(/\s+/);
    let cur = "";
    for (const w of words) {
      const candidate = cur ? cur + " " + w : w;
      if (textWidth(font, candidate, size) > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = candidate;
      }
    }
    if (cur) lines.push(cur);
  }
  return lines;
}

type Align = "left" | "center" | "right";

/** Quebra o texto respeitando a largura, cortando palavras muito longas por caractere. */
function hardWrap(font: PDFFont, s: string, maxW: number, size: number): string[] {
  const out: string[] = [];
  for (const line of wrap(font, s, maxW, size)) {
    if (textWidth(font, line, size) <= maxW) {
      out.push(line);
      continue;
    }
    let cur = "";
    for (const ch of line) {
      if (cur && textWidth(font, cur + ch, size) > maxW) {
        out.push(cur);
        cur = ch;
      } else {
        cur += ch;
      }
    }
    if (cur) out.push(cur);
  }
  return out.length ? out : [""];
}

/** Quantas linhas o texto ocupará dentro da célula (para alargar a linha da tabela). */
function linesNeeded(
  font: PDFFont,
  text: string,
  w: number,
  size: number,
  padding = 3,
  minSize = 0,
): number {
  const t = safe(text);
  if (!t) return 1;
  const maxW = Math.max(w - padding * 2, 1);
  let fs = size;
  if (minSize > 0) {
    while (fs > minSize && textWidth(font, t, fs) > maxW) fs -= 0.25;
  }
  return hardWrap(font, t, maxW, fs).length;
}

function drawTextInBox(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  font: PDFFont,
  size: number,
  align: Align = "left",
  padding = 3,
  color: RGB = BLACK,
  minSize = 0,
) {
  const t = safe(text);
  const maxW = Math.max(w - padding * 2, 1);
  let fs = size;
  if (minSize > 0 && t) {
    while (fs > minSize && textWidth(font, t, fs) > maxW) {
      fs -= 0.25;
    }
  }

  const drawLine = (line: string, ly: number) => {
    const tw = textWidth(font, line, fs);
    let tx = x + padding;
    if (align === "center") tx = x + (w - tw) / 2;
    else if (align === "right") tx = x + w - tw - padding;
    page.drawText(line, { x: tx, y: ly, font, size: fs, color });
  };

  if (!t) return;

  if (textWidth(font, t, fs) <= maxW) {
    drawLine(t, y + (h - fs) / 2 + 1);
    return;
  }

  // Não coube em uma linha: escreve o texto na íntegra em várias linhas
  // centralizadas verticalmente dentro da célula (a célula deve ser alargada
  // pelo chamador via linesNeeded()).
  const lines = hardWrap(font, t, maxW, fs);
  const lineH = fs + 1.6;
  const totalH = lines.length * lineH;
  let ly = y + (h + totalH) / 2 - lineH + (lineH - fs) / 2;
  for (const line of lines) {
    drawLine(line, ly);
    ly -= lineH;
  }
}



function drawSignatureInCell(
  page: PDFPage,
  sig: PDFImage,
  x: number,
  y: number,
  w: number,
  h: number,
  valign: "center" | "bottom" = "bottom",
) {
  const pad = 1;
  // A assinatura precisa ficar contida dentro da célula (linha do policial),
  // ancorada na linha inferior — logo abaixo do rótulo ASSINATURA. Sem
  // upscale para não invadir a linha vizinha em escalas com mais/menos itens.
  void valign;
  const boxW = Math.max(w - pad * 2, 1);
  const boxH = Math.max(h - pad * 2, 1);
  const scaled = sig.scaleToFit(boxW, boxH);
  const ix = x + (w - scaled.width) / 2;
  const iy = y + pad;
  page.drawImage(sig, {
    x: ix,
    y: iy,
    width: scaled.width,
    height: scaled.height,
  });
}

// ---------- Page management ----------

function drawFooter(ctx: Ctx) {
  const y = MARGIN;
  const w = CONTENT_W;
  const geradoEm = fmtDateTime(new Date().toISOString());
  const proto = ctx.data.protocolo ? `Protocolo: ${ctx.data.protocolo}  |  ` : "";
  const left = `${proto}Código: ${ctx.data.codigo_relatorio}`;
  const center = `Página ${ctx.pageIndex} de ${ctx.totalPages}`;
  const right = `Gerado em ${geradoEm}`;
  ctx.page.drawLine({
    start: { x: MARGIN, y: y + FOOTER_H - 2 },
    end: { x: MARGIN + w, y: y + FOOTER_H - 2 },
    color: rgb(0.5, 0.5, 0.5),
    thickness: 0.4,
  });
  drawTextInBox(ctx.page, left, MARGIN, y, w, FOOTER_H - 4, ctx.bold, FONT_SIZE_SMALL, "left", 0);
  drawTextInBox(ctx.page, center, MARGIN, y, w, FOOTER_H - 4, ctx.font, FONT_SIZE_SMALL, "center", 0);
  drawTextInBox(ctx.page, right, MARGIN, y, w, FOOTER_H - 4, ctx.font, FONT_SIZE_SMALL, "right", 0);
}

function newPage(ctx: Ctx) {
  ctx.page = ctx.pdf.addPage([A4.w, A4.h]);
  ctx.pageIndex += 1;
  ctx.y = A4.h - MARGIN;
  drawContinuationHeader(ctx);
}

// Cabeçalho compacto para páginas de continuação (Opção A).
// Mantém apenas o essencial: faixa "RELATÓRIO — continuação", OPM, ID e Nº FOLHA.
// O "Nº FOLHA X/Y" é reescrito no final por generateRelatorioPdf após saber totalPages.
function drawContinuationHeader(ctx: Ctx) {
  const { page, bold, font, data } = ctx;
  const H = 20;
  const x = MARGIN;
  const y = ctx.y - H;
  const c1w = CONTENT_W * 0.5;
  const c2w = CONTENT_W * 0.28;
  const c3w = CONTENT_W - c1w - c2w;

  rect(page, x, y, c1w, H, GRAY_FILL);
  drawTextInBox(page, "RELATÓRIO — CONTINUAÇÃO", x, y, c1w, H, bold, 10, "center");

  rect(page, x + c1w, y, c2w, H);
  drawTextInBox(page, `OPM: ${data.opm}`, x + c1w, y, c2w, H, bold, 8.5, "center");

  const col3x = x + c1w + c2w;
  rect(page, col3x, y, c3w, H);
  drawTextInBox(page, `ID: ${data.numero_escala}`, col3x, y, c3w, H, font, 7.5, "center");

  ctx.y = y - 4;
}

function ensureSpace(ctx: Ctx, needed: number) {
  if (ctx.y - needed < BOTTOM_LIMIT) newPage(ctx);
}

// Desenha um bloco de texto em caixa que se expande conforme o conteúdo,
// quebrando em novas páginas quando necessário (nunca corta o texto).
function drawExpandableTextBox(
  ctx: Ctx,
  lines: string[],
  opts: { minLines: number; lineH: number; size: number; padY: number },
) {
  const { minLines, lineH, size, padY } = opts;
  let remaining = lines.length ? lines.slice() : [""];
  let first = true;
  while (remaining.length > 0 || first) {
    if (ctx.y - (lineH + padY) < BOTTOM_LIMIT) newPage(ctx);
    const available = Math.max(1, Math.floor((ctx.y - BOTTOM_LIMIT - padY) / lineH));
    const take = Math.min(remaining.length, available);
    const chunk = remaining.slice(0, take);
    remaining = remaining.slice(take);
    // Na última fatia, garante a altura mínima da caixa.
    const rows = remaining.length === 0 ? Math.max(chunk.length, first ? minLines : 1) : chunk.length;
    const boxH = rows * lineH + padY;
    const y = ctx.y - boxH;
    rect(ctx.page, MARGIN, y, CONTENT_W, boxH);
    for (let i = 0; i < chunk.length; i++) {
      ctx.page.drawText(safe(chunk[i]), {
        x: MARGIN + 3,
        y: y + boxH - 4 - (i + 1) * lineH + 3,
        font: ctx.font,
        size,
      });
    }
    ctx.y = y;
    first = false;
    if (remaining.length === 0) break;
  }
}


// ---------- Sections ----------

function drawInstitutionalHeader(ctx: Ctx) {
  const { page, bold, font, data } = ctx;
  const H = 46;
  const x = MARGIN;
  const y = ctx.y - H;
  const c1w = CONTENT_W * 0.4;
  const c2w = CONTENT_W * 0.35;
  const c3w = CONTENT_W - c1w - c2w;

  rect(page, x, y, c1w, H);
  const brasaoW = 42;
  const brasaoH = H - 6;
  const imgDims = ctx.brasao.scaleToFit(brasaoW - 4, brasaoH);
  page.drawImage(ctx.brasao, {
    x: x + 2 + (brasaoW - imgDims.width) / 2,
    y: y + 3 + (brasaoH - imgDims.height) / 2,
    width: imgDims.width,
    height: imgDims.height,
  });
  const textX = x + brasaoW + 4;
  const textW = c1w - brasaoW - 6;
  drawTextInBox(page, "POLÍCIA MILITAR", textX, y + H - 16, textW, 14, bold, 11, "center");
  drawTextInBox(page, "DO", textX, y + H - 30, textW, 14, bold, 10, "center");
  drawTextInBox(page, "ESTADO DE SÃO PAULO", textX, y + H - 44, textW, 14, bold, 10, "center");

  rect(page, x + c1w, y, c2w, H);
  drawTextInBox(page, "RELATÓRIO", x + c1w, y + H - 20, c2w, 16, bold, 13, "center");
  drawTextInBox(page, `OPM: ${data.opm}`, x + c1w, y + 6, c2w, 16, bold, 10, "center");

  const col3x = x + c1w + c2w;
  const rowH = H / 2;
  rect(page, col3x, y + rowH, c3w, rowH);
  drawTextInBox(page, "Nº FOLHA", col3x, y + rowH + rowH - 10, c3w, 10, bold, 6.5, "center");
  drawTextInBox(
    page,
    `${ctx.pageIndex} / ${ctx.totalPages}`,
    col3x,
    y + rowH,
    c3w,
    rowH - 10,
    font,
    8,
    "center",
  );
  rect(page, col3x, y, c3w, rowH);
  drawTextInBox(page, "ID", col3x, y + rowH - 10, c3w, 10, bold, 6.5, "center");
  drawTextInBox(page, data.numero_escala, col3x, y, c3w, rowH - 10, font, 8, "center");


  ctx.y = y - 2;
}

function drawBandeira(ctx: Ctx, title: string) {
  const H = 14;
  ensureSpace(ctx, H);
  const y = ctx.y - H;
  rect(ctx.page, MARGIN, y, CONTENT_W, H, GRAY_FILL);
  drawTextInBox(ctx.page, title, MARGIN, y, CONTENT_W, H, ctx.bold, 10, "center");
  ctx.y = y;
}

function drawDadosEscala(ctx: Ctx) {
  const { page, bold, font, data } = ctx;
  const titleH = 12;
  const rowH = 18;
  ensureSpace(ctx, titleH + rowH);

  const ty = ctx.y - titleH;
  rect(page, MARGIN, ty, CONTENT_W, titleH, GRAY_FILL);
  drawTextInBox(
    page,
    "DATA/HORA DE INÍCIO E TÉRMINO",
    MARGIN,
    ty,
    CONTENT_W,
    titleH,
    bold,
    8.5,
    "center",
  );

  const vy = ty - rowH;
  rect(page, MARGIN, vy, CONTENT_W, rowH);
  const dh = `${fmtDate(data.data_servico)}  ${data.hora_inicio}  às  ${data.hora_termino}`;
  drawTextInBox(page, dh, MARGIN, vy, CONTENT_W, rowH, font, 9, "center");

  ctx.y = vy;
}

// Equipe table
function drawEquipeTable(ctx: Ctx) {
  const cols = [
    { label: "POSTO/GRAD", w: 0.13 },
    { label: "RE", w: 0.11 },
    { label: "NOME", w: 0.34 },
    { label: "ASSINATURA", w: 0.30 },
    { label: "TELEFONE", w: 0.12 },
  ];
  const widths = cols.map((c) => c.w * CONTENT_W);
  const headerH = 12;
  const baseRowH = 20;
  const rowH = baseRowH;


  const drawHeader = () => {
    ensureSpace(ctx, headerH + rowH);
    const y = ctx.y - headerH;
    let x = MARGIN;
    for (let i = 0; i < cols.length; i++) {
      rect(ctx.page, x, y, widths[i], headerH, GRAY_FILL);
      drawTextInBox(ctx.page, cols[i].label, x, y, widths[i], headerH, ctx.bold, 7.5, "center");
      x += widths[i];
    }
    ctx.y = y;
  };

  drawHeader();

  const minRows = Math.max(ctx.data.equipe.length, 8);

  for (let i = 0; i < minRows; i++) {
    const item = ctx.data.equipe[i];
    const sig = ctx.equipeSigs[i] ?? null;
    const vals = item
      ? [
          item.posto_graduacao,
          item.re,
          item.nome,
          item.ausente ? "AUSENTE" : "",
          item.ausente ? "AUSENTE" : item.telefone,
        ]
      : ["", "", "", "", ""];

    // Alarga a linha quando algum texto precisar de mais de uma linha,
    // garantindo que o conteúdo apareça na íntegra.
    let maxLines = 1;
    for (let c = 0; c < cols.length; c++) {
      if (c === 3) continue;
      maxLines = Math.max(
        maxLines,
        linesNeeded(ctx.font, vals[c], widths[c], FONT_SIZE_BODY),
      );
    }
    const rowH = Math.max(baseRowH, maxLines * (FONT_SIZE_BODY + 1.6) + 6);

    ensureSpace(ctx, rowH);
    if (ctx.y - rowH < BOTTOM_LIMIT) drawHeader();
    const y = ctx.y - rowH;
    let x = MARGIN;

    for (let c = 0; c < cols.length; c++) {
      rect(ctx.page, x, y, widths[c], rowH);

      if (c === 3 && sig && !item?.ausente) {
        drawSignatureInCell(ctx.page, sig, x, y, widths[c], rowH);
      } else {
        drawTextInBox(
          ctx.page,
          vals[c],
          x,
          y,
          widths[c],
          rowH,
          ctx.font,
          FONT_SIZE_BODY,
          c === 2 ? "left" : "center",
        );
      }
      x += widths[c];
    }
    ctx.y = y;
  }
}

function drawAvisoSEI(ctx: Ctx) {
  const seiNumero = (ctx.data.processo_sei ?? "").toString().trim();
  const base =
    "Havendo falta ou atraso na presente escala, deverá o policial mais antigo, confeccionar PARTE VIA SEI, trâmitando ao chefe do P3, MESA nº 607078340, constando o nome do faltoso, o ID da escala e o motivo pelo qual o militar não compareceu. Constar o nº do processo SEI, além de dar ciência do fato ao CFP. PROCESSO SEI Nº :";
  const text = seiNumero ? `${base} ${seiNumero}` : base;
  const lines = wrap(ctx.font, text, CONTENT_W - 12, FONT_SIZE_SMALL);
  const lineH = 10;
  const H = lines.length * lineH + 4;
  ensureSpace(ctx, H);
  const y = ctx.y - H;
  rect(ctx.page, MARGIN, y, CONTENT_W, H);
  for (let i = 0; i < lines.length; i++) {
    ctx.page.drawText(safe(lines[i]), {
      x: MARGIN + 3,
      y: y + H - 2 - (i + 1) * lineH + 2,
      size: FONT_SIZE_SMALL,
      font: ctx.font,
    });
  }
  ctx.y = y;
}

function drawHistorico(ctx: Ctx) {
  drawBandeira(ctx, "HISTÓRICO / SUGESTÕES");
  const subtitle =
    "(Comentar sobre o problema inicialmente conhecido, CPP, problema detectado na ação policial, as medidas adotadas e os resultados obtidos)";
  const subLines = wrap(ctx.font, subtitle, CONTENT_W - 12, FONT_SIZE_SMALL);
  const subH = subLines.length * 10 + 4;
  ensureSpace(ctx, subH);
  let y = ctx.y - subH;
  rect(ctx.page, MARGIN, y, CONTENT_W, subH, rgb(0.93, 0.93, 0.93));
  for (let i = 0; i < subLines.length; i++) {
    drawTextInBox(
      ctx.page,
      subLines[i],
      MARGIN,
      y + subH - (i + 1) * 10 - 2,
      CONTENT_W,
      10,
      ctx.font,
      FONT_SIZE_SMALL,
      "center",
    );
  }
  ctx.y = y;

  const bodyLines = wrap(ctx.font, `Observação: ${ctx.data.historico}`, CONTENT_W - 12, FONT_SIZE_BODY);
  const lineH = 12;
  const MAX_LINES = 10; // caixa fixa — texto é limitado no formulário
  const shownLines = bodyLines.slice(0, MAX_LINES);

  const bodyH = MAX_LINES * lineH + 6;
  ensureSpace(ctx, bodyH);
  y = ctx.y - bodyH;
  rect(ctx.page, MARGIN, y, CONTENT_W, bodyH);
  for (let i = 0; i < shownLines.length; i++) {
    ctx.page.drawText(safe(shownLines[i]), {
      x: MARGIN + 3,
      y: y + bodyH - 4 - (i + 1) * lineH + 3,
      font: ctx.font,
      size: FONT_SIZE_BODY,
    });
  }
  ctx.y = y;

  const mfH = 14;
  ensureSpace(ctx, mfH);
  y = ctx.y - mfH;
  const half = CONTENT_W / 2;
  const mfLabel = "MAPA FORÇA SICOORDOP:";
  const prLabel = "PROTOCOLO DE RESULTADO:";
  const indisp = !!ctx.data.sicoordop_indisponivel;
  const mfVal = indisp ? " SICOORDOP INDISPONÍVEL" : (ctx.data.mapa_forca ? ` ${ctx.data.mapa_forca}` : "");
  const prVal = indisp ? " SICOORDOP INDISPONÍVEL" : (ctx.data.protocolo_resultado ? ` ${ctx.data.protocolo_resultado}` : "");
  rect(ctx.page, MARGIN, y, half, mfH);
  const mfLabelW = textWidth(ctx.bold, safe(mfLabel), 8);
  drawTextInBox(ctx.page, mfLabel, MARGIN, y, half, mfH, ctx.bold, 8, "left");
  if (mfVal) {
    drawTextInBox(
      ctx.page,
      mfVal.trim(),
      MARGIN + 3 + mfLabelW + 4,
      y,
      half - (mfLabelW + 10),
      mfH,
      ctx.font,
      9,
      "left",
      0,
    );
  }
  rect(ctx.page, MARGIN + half, y, half, mfH);
  const prLabelW = textWidth(ctx.bold, safe(prLabel), 8);
  drawTextInBox(ctx.page, prLabel, MARGIN + half, y, half, mfH, ctx.bold, 8, "left");
  if (prVal) {
    drawTextInBox(
      ctx.page,
      prVal.trim(),
      MARGIN + half + 3 + prLabelW + 4,
      y,
      half - (prLabelW + 10),
      mfH,
      ctx.font,
      9,
      "left",
      0,
    );
  }
  ctx.y = y;
}

function drawDistribuicao(ctx: Ctx) {
  const titleH = 14;
  ensureSpace(ctx, titleH);
  const ty = ctx.y - titleH;
  drawTextInBox(ctx.page, "DISTRIBUIÇÃO DO EFETIVO", MARGIN, ty, CONTENT_W, titleH, ctx.bold, 11, "center");
  ctx.y = ty;

  const cols = [
    { label: "VIATURA", w: 0.14 },
    { label: "EQUIPE", w: 0.62 },
    { label: "LOCAL", w: 0.24 },
  ];
  const widths = cols.map((c) => c.w * CONTENT_W);
  const headerH = 12;
  const baseRowH = 16;
  const lineH = 10;
  // Sem limite de linhas: a célula EQUIPE cresce para caber todos os policiais.

  const drawHeader = () => {
    ensureSpace(ctx, headerH + baseRowH);
    const y = ctx.y - headerH;
    let x = MARGIN;
    for (let i = 0; i < cols.length; i++) {
      rect(ctx.page, x, y, widths[i], headerH, GRAY_FILL);
      drawTextInBox(ctx.page, cols[i].label, x, y, widths[i], headerH, ctx.bold, 8, "center");
      x += widths[i];
    }
    ctx.y = y;
  };
  drawHeader();

  const minRows = Math.max(ctx.data.distribuicao.length, 5);
  for (let i = 0; i < minRows; i++) {
    const item = ctx.data.distribuicao[i];
    const equipeText = item?.equipe ?? "";
    const localText = item?.local ?? "";
    const equipeLines = wrap(ctx.font, equipeText, widths[1] - 6, FONT_SIZE_BODY);
    const localLines = wrap(ctx.font, localText, widths[2] - 6, FONT_SIZE_BODY);
    const maxLines = Math.max(equipeLines.length, localLines.length);
    const rowH = Math.max(baseRowH, maxLines * lineH + 6);

    ensureSpace(ctx, rowH);
    if (ctx.y - rowH < BOTTOM_LIMIT) drawHeader();
    const y = ctx.y - rowH;
    let x = MARGIN;
    const vals = item ? [item.viatura, item.equipe, item.local] : ["", "", ""];
    for (let c = 0; c < cols.length; c++) {
      rect(ctx.page, x, y, widths[c], rowH);
      const linhas = c === 1 ? equipeLines : c === 2 ? localLines : [];
      if (c !== 0 && linhas.length > 1) {
        // Múltiplas linhas: alinhado ao topo da célula
        for (let li = 0; li < linhas.length; li++) {
          drawTextInBox(
            ctx.page,
            linhas[li],
            x,
            y + rowH - (li + 1) * lineH - 3,
            widths[c],
            lineH,
            ctx.font,
            FONT_SIZE_BODY,
            "left",
            3,
          );
        }
      } else {
        drawTextInBox(
          ctx.page,
          vals[c],
          x,
          y,
          widths[c],
          rowH,
          ctx.font,
          FONT_SIZE_BODY,
          c === 0 ? "center" : "left",
          3,
          BLACK,
          c === 0 ? 0 : 5.5,
        );
      }
      x += widths[c];
    }


    ctx.y = y;
  }
}


function drawAlteracoesBox(ctx: Ctx) {
  const titleH = 14;
  const bodyLines = wrap(
    ctx.font,
    ctx.data.observacoes ?? "",
    CONTENT_W - 12,
    FONT_SIZE_BODY,
  );
  const lineH = 12;
  const MAX_LINES = 7; // caixa fixa
  const shownLines = bodyLines.slice(0, MAX_LINES);

  const minBody = MAX_LINES * lineH + 8;
  ensureSpace(ctx, titleH + minBody);
  const ty = ctx.y - titleH;
  rect(ctx.page, MARGIN, ty, CONTENT_W, titleH);
  drawTextInBox(
    ctx.page,
    "CONSTAR QUALQUER ALTERAÇÃO OU REMANEJAMENTO DAS EQUIPES REALIZADO NO DECORRER DO TURNO",
    MARGIN,
    ty,
    CONTENT_W,
    titleH,
    ctx.bold,
    7.5,
    "center",
  );
  const by = ty - minBody;
  rect(ctx.page, MARGIN, by, CONTENT_W, minBody);
  for (let i = 0; i < shownLines.length; i++) {
    ctx.page.drawText(safe(shownLines[i]), {
      x: MARGIN + 3,
      y: by + minBody - 4 - (i + 1) * lineH + 3,
      font: ctx.font,
      size: FONT_SIZE_BODY,
    });
  }
  ctx.y = by;
}

function drawResponsavel(
  ctx: Ctx,
  titulo: string,
  posto: string,
  nome: string,
  funcao: string,
  sig: PDFImage | null,
) {
  const titleH = 12;
  const rowH = 32;
  ensureSpace(ctx, titleH + rowH);
  const ty = ctx.y - titleH;
  rect(ctx.page, MARGIN, ty, CONTENT_W, titleH, GRAY_FILL);
  drawTextInBox(ctx.page, titulo, MARGIN, ty, CONTENT_W, titleH, ctx.bold, 9, "center");

  const y = ty - rowH;
  const widths = [CONTENT_W * 0.2, CONTENT_W * 0.35, CONTENT_W * 0.2, CONTENT_W * 0.25];
  const labels = ["POSTO/GRADUAÇÃO", "NOME", "FUNÇÃO", "ASSINATURA"];
  const vals = [posto, nome, funcao, ""];
  let x = MARGIN;
  for (let i = 0; i < 4; i++) {
    rect(ctx.page, x, y, widths[i], rowH);
    drawTextInBox(ctx.page, labels[i], x, y + rowH - 10, widths[i], 10, ctx.bold, 6.5, "left", 3);
    if (i === 3 && sig) {
      drawSignatureInCell(ctx.page, sig, x, y, widths[i], rowH - 12, "bottom");
    } else {
      drawTextInBox(ctx.page, vals[i], x, y, widths[i], rowH - 12, ctx.font, FONT_SIZE_BODY, "center");
    }
    x += widths[i];
  }
  ctx.y = y;
}

// ---------- Main ----------

export async function generateRelatorioPdf(data: RelatorioPdfData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const brasao = await pdf.embedPng(base64ToBytes(BRASAO_PMESP_BASE64));

  // Preload signatures (base64 PNG data URLs)
  const equipeSigs: Array<PDFImage | null> = [];
  for (const m of data.equipe) {
    if (m.assinatura_png && m.assinatura_png.length > 20) {
      try {
        equipeSigs.push(await pdf.embedPng(cleanSignaturePngBytes(base64ToBytes(m.assinatura_png))));
      } catch {
        equipeSigs.push(null);
      }
    } else {
      equipeSigs.push(null);
    }
  }
  let chefeSig: PDFImage | null = null;
  if (data.chefe_escala_assinatura && data.chefe_escala_assinatura.length > 20) {
    try {
      chefeSig = await pdf.embedPng(cleanSignaturePngBytes(base64ToBytes(data.chefe_escala_assinatura)));
    } catch {
      chefeSig = null;
    }
  }

  const page = pdf.addPage([A4.w, A4.h]);
  const ctx: Ctx = {
    pdf,
    page,
    y: A4.h - MARGIN,
    font,
    bold,
    data,
    pageIndex: 1,
    totalPages: 1,
    brasao,
    equipeSigs,
    chefeSig,
  };

  drawInstitutionalHeader(ctx);
  drawBandeira(ctx, "DADOS DA ESCALA");
  drawDadosEscala(ctx);
  drawEquipeTable(ctx);
  drawAvisoSEI(ctx);
  drawHistorico(ctx);
  drawDistribuicao(ctx);
  drawAlteracoesBox(ctx);
  drawResponsavel(
    ctx,
    "CHEFE DE ESCALA",
    data.chefe_escala_posto,
    data.chefe_escala_nome,
    "Chefe de Escala",
    chefeSig,
  );

  const pages = pdf.getPages();
  ctx.totalPages = pages.length;
  for (let i = 0; i < pages.length; i++) {
    ctx.page = pages[i];
    ctx.pageIndex = i + 1;
    drawFooter(ctx);

    if (i === 0) {
      // Página 1 — bloco Nº FOLHA no cabeçalho institucional
      const c1w = CONTENT_W * 0.4;
      const c2w = CONTENT_W * 0.35;
      const c3w = CONTENT_W - c1w - c2w;
      const H = 46;
      const y = A4.h - MARGIN - H;
      const rowH = H / 2;
      const folhaX = MARGIN + c1w + c2w;
      ctx.page.drawRectangle({
        x: folhaX + 1,
        y: y + rowH + 1,
        width: c3w - 2,
        height: rowH - 12,
        color: WHITE,
      });
      drawTextInBox(
        ctx.page,
        `${ctx.pageIndex} / ${ctx.totalPages}`,
        folhaX,
        y + rowH,
        c3w,
        rowH - 10,
        font,
        8,
        "center",
      );
    } else {
      // Páginas de continuação — reescreve a célula ID com "Página X/Y"
      const H = 20;
      const y = A4.h - MARGIN - H;
      const c1w = CONTENT_W * 0.5;
      const c2w = CONTENT_W * 0.28;
      const c3w = CONTENT_W - c1w - c2w;
      const col3x = MARGIN + c1w + c2w;
      ctx.page.drawRectangle({
        x: col3x + 1,
        y: y + 1,
        width: c3w - 2,
        height: H - 2,
        color: WHITE,
      });
      drawTextInBox(
        ctx.page,
        `Página ${ctx.pageIndex} / ${ctx.totalPages}`,
        col3x,
        y,
        c3w,
        H,
        bold,
        8,
        "center",
      );
    }
  }


  if (data.qr_png && data.qr_png.length > 0) {
    try {
      const qrImg = await pdf.embedPng(data.qr_png);
      const last = pages[pages.length - 1];
      const size = 32;
      const x = A4.w - MARGIN - size;
      const yQr = MARGIN + FOOTER_H + 2;
      last.drawRectangle({
        x: x - 1.5, y: yQr - 1.5, width: size + 3, height: size + 3,
        borderColor: BLACK, borderWidth: 0.3, color: WHITE,
      });
      last.drawImage(qrImg, { x, y: yQr, width: size, height: size });
      const labelX = x - 92;
      last.drawText(safe("Autenticidade:"), { x: labelX, y: yQr + size - 6, size: 6, font: bold });
      last.drawText(safe("Escaneie o QR Code para"), { x: labelX, y: yQr + size - 14, size: 5.5, font });
      last.drawText(safe("consultar este relatório."), { x: labelX, y: yQr + size - 22, size: 5.5, font });
      if (data.protocolo) {
        last.drawText(safe(data.protocolo), { x: labelX, y: yQr + 2, size: 6, font: bold });
      }
    } catch {
      // ignora falhas de QR — o PDF ainda é válido
    }
  }

  return await pdf.save();
}
