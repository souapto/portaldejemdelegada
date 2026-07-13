import {
  PDFDocument,
  PDFFont,
  PDFPage,
  StandardFonts,
  rgb,
  type RGB,
} from "pdf-lib";

// ---------- Types ----------

export interface RelatorioPdfData {
  codigo_relatorio: string;
  tipo_servico: "DJEM" | "DELEGADA";
  numero_escala: string;
  opm: string;
  livro_id: string;
  protocolo: string;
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
  chefe_escala_posto: string;
  chefe_escala_nome: string;
  coordenador_posto: string;
  coordenador_nome: string;
  enviado_em: string; // ISO
  equipe: Array<{
    posto_graduacao: string;
    re: string;
    nome: string;
    telefone: string;
  }>;
  distribuicao: Array<{ viatura: string; equipe: string; local: string }>;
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
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Convert unicode to Latin1-safe (pdf-lib StandardFonts only support WinAnsi)
function safe(s: string | null | undefined): string {
  if (!s) return "";
  return s.normalize("NFC");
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
) {
  const t = safe(text);
  const tw = textWidth(font, t, size);
  let tx = x + padding;
  if (align === "center") tx = x + (w - tw) / 2;
  else if (align === "right") tx = x + w - tw - padding;
  const ty = y + (h - size) / 2 + 1;
  page.drawText(t, { x: tx, y: ty, font, size, color });
}

// Draw a labeled cell: small label at top-left, value centered
function drawLabeledCell(
  page: PDFPage,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  value: string,
  font: PDFFont,
  bold: PDFFont,
  labelBg: RGB = GRAY_FILL,
) {
  const labelH = 11;
  rect(page, x, y + h - labelH, w, labelH, labelBg);
  drawTextInBox(page, label, x, y + h - labelH, w, labelH, bold, FONT_SIZE_SMALL, "center");
  rect(page, x, y, w, h - labelH);
  drawTextInBox(page, value, x, y, w, h - labelH, font, FONT_SIZE_BODY, "center");
}

// ---------- Page management ----------

function drawFooter(ctx: Ctx) {
  const y = MARGIN;
  const w = CONTENT_W;
  const geradoEm = fmtDateTime(new Date().toISOString());
  const left = `Código do Relatório: ${ctx.data.codigo_relatorio}`;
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
  drawInstitutionalHeader(ctx);
}

function ensureSpace(ctx: Ctx, needed: number) {
  if (ctx.y - needed < BOTTOM_LIMIT) newPage(ctx);
}

// ---------- Sections ----------

function drawInstitutionalHeader(ctx: Ctx) {
  const { page, bold, font, data } = ctx;
  const H = 46;
  const x = MARGIN;
  const y = ctx.y - H;
  // 3 columns: 40% / 35% / 25%
  const c1w = CONTENT_W * 0.4;
  const c2w = CONTENT_W * 0.35;
  const c3w = CONTENT_W - c1w - c2w;

  // Col 1: institutional title
  rect(page, x, y, c1w, H);
  // small "PMESP" placeholder square (brasão area)
  const brasaoW = 42;
  rect(page, x + 2, y + 2, brasaoW, H - 4);
  drawTextInBox(page, "PMESP", x + 2, y + 2, brasaoW, H - 4, bold, 9, "center");
  const textX = x + brasaoW + 4;
  const textW = c1w - brasaoW - 6;
  drawTextInBox(page, "POLÍCIA MILITAR", textX, y + H - 16, textW, 14, bold, 11, "center");
  drawTextInBox(page, "DO", textX, y + H - 30, textW, 14, bold, 10, "center");
  drawTextInBox(page, "ESTADO DE SÃO PAULO", textX, y + H - 44, textW, 14, bold, 10, "center");

  // Col 2: RELATÓRIO + OPM
  rect(page, x + c1w, y, c2w, H);
  drawTextInBox(page, "RELATÓRIO", x + c1w, y + H - 20, c2w, 16, bold, 13, "center");
  drawTextInBox(page, `OPM: ${data.opm}`, x + c1w, y + 6, c2w, 16, bold, 10, "center");

  // Col 3: 2x2 grid — Nº PROTOCOLO / Nº FOLHA / LIVRO / ID
  const col3x = x + c1w + c2w;
  const half = c3w / 2;
  const rowH = H / 2;
  // top-left: Nº PROTOCOLO
  rect(page, col3x, y + rowH, half, rowH);
  drawTextInBox(page, "Nº PROTOCOLO", col3x, y + rowH + rowH - 10, half, 10, bold, 6.5, "center");
  drawTextInBox(page, data.protocolo, col3x, y + rowH, half, rowH - 10, font, 8, "center");
  // top-right: Nº FOLHA (n / total handled later)
  rect(page, col3x + half, y + rowH, half, rowH);
  drawTextInBox(page, "Nº FOLHA", col3x + half, y + rowH + rowH - 10, half, 10, bold, 6.5, "center");
  drawTextInBox(
    page,
    `${ctx.pageIndex} / ${ctx.totalPages}`,
    col3x + half,
    y + rowH,
    half,
    rowH - 10,
    font,
    8,
    "center",
  );
  // bottom-left: LIVRO
  rect(page, col3x, y, half, rowH);
  drawTextInBox(page, "LIVRO", col3x, y + rowH - 10, half, 10, bold, 6.5, "center");
  drawTextInBox(page, data.livro_id, col3x, y, half, rowH - 10, font, 8, "center");
  // bottom-right: ID
  rect(page, col3x + half, y, half, rowH);
  drawTextInBox(page, "ID", col3x + half, y + rowH - 10, half, 10, bold, 6.5, "center");
  drawTextInBox(page, data.numero_escala, col3x + half, y, half, rowH - 10, font, 8, "center");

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
  const rowLabelH = 12;
  const rowValH = 16;
  const H = rowLabelH + rowValH;
  ensureSpace(ctx, H + 14);
  const y = ctx.y - H;

  // Two big columns: EFETIVO/VIATURAS (60%) and DATA/HORA (40%)
  const leftW = CONTENT_W * 0.6;
  const rightW = CONTENT_W - leftW;

  // Section titles
  const titleH = 12;
  ensureSpace(ctx, H + titleH);
  const ty = ctx.y - titleH;
  rect(page, MARGIN, ty, leftW, titleH, GRAY_FILL);
  drawTextInBox(page, "EFETIVO/VIATURAS", MARGIN, ty, leftW, titleH, bold, 8.5, "center");
  rect(page, MARGIN + leftW, ty, rightW, titleH, GRAY_FILL);
  drawTextInBox(
    page,
    "DATA/HORA DE INÍCIO E TÉRMINO",
    MARGIN + leftW,
    ty,
    rightW,
    titleH,
    bold,
    8.5,
    "center",
  );
  ctx.y = ty;

  // Sub row: 5 cols on the left (Oficiais, Praças, Total, 04 Rodas, 02 Rodas)
  const subY = ctx.y - rowLabelH;
  const valY = subY - rowValH;
  const colW = leftW / 5;
  const labels = ["OFICIAIS", "PRAÇAS", "TOTAL", "04 RODAS", "02 RODAS"];
  const vals = [
    String(data.oficiais),
    String(data.pracas),
    String(data.total_efetivo),
    String(data.viaturas_4_rodas),
    String(data.viaturas_2_rodas),
  ];
  for (let i = 0; i < 5; i++) {
    const cx = MARGIN + i * colW;
    rect(page, cx, subY, colW, rowLabelH, GRAY_FILL);
    drawTextInBox(page, labels[i], cx, subY, colW, rowLabelH, bold, 7.5, "center");
    rect(page, cx, valY, colW, rowValH);
    drawTextInBox(page, vals[i], cx, valY, colW, rowValH, font, 9, "center");
  }
  // Right big cell: date/hora
  rect(page, MARGIN + leftW, valY, rightW, rowLabelH + rowValH);
  const dh = `${fmtDate(data.data_servico)}  ${data.hora_inicio}  às  ${data.hora_termino}`;
  drawTextInBox(page, dh, MARGIN + leftW, valY, rightW, rowLabelH + rowValH, font, 9, "center");

  ctx.y = valY;
}

// Equipe table
function drawEquipeTable(ctx: Ctx) {
  const cols = [
    { label: "POSTO/GRAD", w: 0.13 },
    { label: "RE", w: 0.11 },
    { label: "NOME", w: 0.38 },
    { label: "ASSINATURA", w: 0.24 },
    { label: "TELEFONE", w: 0.14 },
  ];
  const widths = cols.map((c) => c.w * CONTENT_W);
  const headerH = 12;
  const rowH = 16;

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

  const minRows = Math.max(ctx.data.equipe.length, 10);
  for (let i = 0; i < minRows; i++) {
    ensureSpace(ctx, rowH);
    if (ctx.y - rowH < BOTTOM_LIMIT) drawHeader();
    const item = ctx.data.equipe[i];
    const y = ctx.y - rowH;
    let x = MARGIN;
    const vals = item
      ? [item.posto_graduacao, item.re, item.nome, "", item.telefone]
      : ["", "", "", "", ""];
    for (let c = 0; c < cols.length; c++) {
      rect(ctx.page, x, y, widths[c], rowH);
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
      x += widths[c];
    }
    ctx.y = y;
  }
}

function drawAvisoSEI(ctx: Ctx) {
  const text =
    "Havendo falta ou atraso na presente escala, deverá o policial mais antigo, confeccionar PARTE VIA SEI, trâmitando ao chefe do P3, MESA nº 607078340, constando o nome do faltoso, o ID da escala e o motivo pelo qual o militar não compareceu. Constar o nº do processo SEI, além de dar ciência do fato ao CFP. PROCESSO SEI Nº :";
  const lines = wrap(ctx.font, text, CONTENT_W - 6, FONT_SIZE_SMALL);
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
  const subLines = wrap(ctx.font, subtitle, CONTENT_W - 6, FONT_SIZE_SMALL);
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

  // Historico body
  const bodyLines = wrap(ctx.font, `Observação: ${ctx.data.historico}`, CONTENT_W - 6, FONT_SIZE_BODY);
  const lineH = 12;
  const minLines = Math.max(bodyLines.length, 6);
  const bodyH = minLines * lineH + 6;
  ensureSpace(ctx, bodyH);
  y = ctx.y - bodyH;
  rect(ctx.page, MARGIN, y, CONTENT_W, bodyH);
  for (let i = 0; i < bodyLines.length; i++) {
    ctx.page.drawText(safe(bodyLines[i]), {
      x: MARGIN + 3,
      y: y + bodyH - 4 - (i + 1) * lineH + 3,
      font: ctx.font,
      size: FONT_SIZE_BODY,
    });
  }
  ctx.y = y;

  // Mapa força line
  const mfH = 14;
  ensureSpace(ctx, mfH);
  y = ctx.y - mfH;
  rect(ctx.page, MARGIN, y, CONTENT_W / 2, mfH);
  drawTextInBox(ctx.page, "MAPA FORÇA SICOORDOP:", MARGIN, y, CONTENT_W / 2, mfH, ctx.bold, 8, "left");
  rect(ctx.page, MARGIN + CONTENT_W / 2, y, CONTENT_W / 2, mfH);
  drawTextInBox(
    ctx.page,
    "PROTOCOLO DE RESULTADO:",
    MARGIN + CONTENT_W / 2,
    y,
    CONTENT_W / 2,
    mfH,
    ctx.bold,
    8,
    "left",
  );
  ctx.y = y;
}

function drawDistribuicao(ctx: Ctx) {
  // Centered title
  const titleH = 14;
  ensureSpace(ctx, titleH);
  const ty = ctx.y - titleH;
  drawTextInBox(ctx.page, "DISTRIBUIÇÃO DO EFETIVO", MARGIN, ty, CONTENT_W, titleH, ctx.bold, 11, "center");
  ctx.y = ty;

  const cols = [
    { label: "VIATURA", w: 0.18 },
    { label: "EQUIPE", w: 0.5 },
    { label: "LOCAL", w: 0.32 },
  ];
  const widths = cols.map((c) => c.w * CONTENT_W);
  const headerH = 12;
  const rowH = 16;

  const drawHeader = () => {
    ensureSpace(ctx, headerH + rowH);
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
    ensureSpace(ctx, rowH);
    if (ctx.y - rowH < BOTTOM_LIMIT) drawHeader();
    const item = ctx.data.distribuicao[i];
    const y = ctx.y - rowH;
    let x = MARGIN;
    const vals = item ? [item.viatura, item.equipe, item.local] : ["", "", ""];
    for (let c = 0; c < cols.length; c++) {
      rect(ctx.page, x, y, widths[c], rowH);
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
      );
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
    CONTENT_W - 6,
    FONT_SIZE_BODY,
  );
  const lineH = 12;
  const minBody = Math.max(bodyLines.length * lineH + 8, 60);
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
  for (let i = 0; i < bodyLines.length; i++) {
    ctx.page.drawText(safe(bodyLines[i]), {
      x: MARGIN + 3,
      y: by + minBody - 4 - (i + 1) * lineH + 3,
      font: ctx.font,
      size: FONT_SIZE_BODY,
    });
  }
  ctx.y = by;
}

function drawResponsavel(ctx: Ctx, titulo: string, posto: string, nome: string, funcao: string) {
  const titleH = 12;
  const rowH = 26;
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
    // small label at top
    drawTextInBox(ctx.page, labels[i], x, y + rowH - 10, widths[i], 10, ctx.bold, 6.5, "left", 3);
    drawTextInBox(ctx.page, vals[i], x, y, widths[i], rowH - 12, ctx.font, FONT_SIZE_BODY, "center");
    x += widths[i];
  }
  ctx.y = y;
}

// ---------- Main ----------

export async function generateRelatorioPdf(data: RelatorioPdfData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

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
  );
  drawResponsavel(
    ctx,
    "COORDENADOR OPERACIONAL",
    data.coordenador_posto,
    data.coordenador_nome,
    "Coordenador Operacional",
  );

  // Now that all pages are added, draw footer on each with correct totals.
  const pages = pdf.getPages();
  ctx.totalPages = pages.length;
  for (let i = 0; i < pages.length; i++) {
    ctx.page = pages[i];
    ctx.pageIndex = i + 1;
    drawFooter(ctx);
    // Update the "Nº FOLHA" cell (top-right of header) — redraw a small overlay
    // Header is drawn per page, so overwrite the folha value area with correct n/total
    const c1w = CONTENT_W * 0.4;
    const c2w = CONTENT_W * 0.35;
    const c3w = CONTENT_W - c1w - c2w;
    const half = c3w / 2;
    const H = 46;
    const y = A4.h - MARGIN - H;
    const rowH = H / 2;
    const folhaX = MARGIN + c1w + c2w + half;
    // white out only the value portion (below the small label)
    ctx.page.drawRectangle({
      x: folhaX + 1,
      y: y + rowH + 1,
      width: half - 2,
      height: rowH - 12,
      color: WHITE,
    });
    drawTextInBox(
      ctx.page,
      `${ctx.pageIndex} / ${ctx.totalPages}`,
      folhaX,
      y + rowH,
      half,
      rowH - 10,
      font,
      8,
      "center",
    );
  }

  return await pdf.save();
}
