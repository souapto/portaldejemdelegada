import { unzlibSync, zlibSync } from "fflate";

const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

type Chunk = { type: string; data: Uint8Array };

function readU32(bytes: Uint8Array, offset: number) {
  return (
    ((bytes[offset] ?? 0) << 24) |
    ((bytes[offset + 1] ?? 0) << 16) |
    ((bytes[offset + 2] ?? 0) << 8) |
    (bytes[offset + 3] ?? 0)
  ) >>> 0;
}

function writeU32(bytes: Uint8Array, offset: number, value: number) {
  bytes[offset] = (value >>> 24) & 255;
  bytes[offset + 1] = (value >>> 16) & 255;
  bytes[offset + 2] = (value >>> 8) & 255;
  bytes[offset + 3] = value & 255;
}

function concat(parts: Uint8Array[]) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

let crcTable: Uint32Array | null = null;

function getCrcTable() {
  if (crcTable) return crcTable;
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  crcTable = table;
  return table;
}

function crc32(bytes: Uint8Array) {
  const table = getCrcTable();
  let c = 0xffffffff;
  for (const b of bytes) c = table[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data = new Uint8Array()) {
  const typeBytes = new TextEncoder().encode(type);
  const out = new Uint8Array(12 + data.length);
  writeU32(out, 0, data.length);
  out.set(typeBytes, 4);
  out.set(data, 8);
  writeU32(out, 8 + data.length, crc32(concat([typeBytes, data])));
  return out;
}

function parseChunks(bytes: Uint8Array): Chunk[] | null {
  if (bytes.length < PNG_SIGNATURE.length) return null;
  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return null;
  }

  const chunks: Chunk[] = [];
  let offset = PNG_SIGNATURE.length;
  while (offset + 12 <= bytes.length) {
    const length = readU32(bytes, offset);
    const typeBytes = bytes.subarray(offset + 4, offset + 8);
    const type = String.fromCharCode(...typeBytes);
    const start = offset + 8;
    const end = start + length;
    if (end + 4 > bytes.length) return null;
    chunks.push({ type, data: bytes.slice(start, end) });
    offset = end + 4;
    if (type === "IEND") break;
  }
  return chunks;
}

function paeth(left: number, up: number, upLeft: number) {
  const p = left + up - upLeft;
  const pa = Math.abs(p - left);
  const pb = Math.abs(p - up);
  const pc = Math.abs(p - upLeft);
  if (pa <= pb && pa <= pc) return left;
  return pb <= pc ? up : upLeft;
}

function encodeRgbaPng(width: number, height: number, pixels: Uint8Array) {
  const ihdr = new Uint8Array(13);
  writeU32(ihdr, 0, width);
  writeU32(ihdr, 4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const scanlines = new Uint8Array(height * (stride + 1));
  let src = 0;
  let dst = 0;
  for (let y = 0; y < height; y++) {
    scanlines[dst++] = 0;
    scanlines.set(pixels.subarray(src, src + stride), dst);
    src += stride;
    dst += stride;
  }

  return concat([
    PNG_SIGNATURE,
    chunk("IHDR", ihdr),
    chunk("IDAT", zlibSync(scanlines, { level: 6 })),
    chunk("IEND"),
  ]);
}

function stripWhiteAndCrop(bytes: Uint8Array) {
  const chunks = parseChunks(bytes);
  if (!chunks) return bytes;

  const ihdr = chunks.find((part) => part.type === "IHDR")?.data;
  if (!ihdr || ihdr.length < 13) return bytes;

  const width = readU32(ihdr, 0);
  const height = readU32(ihdr, 4);
  const bitDepth = ihdr[8];
  const colorType = ihdr[9];
  const compression = ihdr[10];
  const filter = ihdr[11];
  const interlace = ihdr[12];
  if (!width || !height || bitDepth !== 8 || compression !== 0 || filter !== 0 || interlace !== 0) {
    return bytes;
  }
  if (colorType !== 2 && colorType !== 6) return bytes;

  const idat = concat(chunks.filter((part) => part.type === "IDAT").map((part) => part.data));
  if (!idat.length) return bytes;

  const channels = colorType === 6 ? 4 : 3;
  const stride = width * channels;
  const inflated = unzlibSync(idat);
  if (inflated.length < height * (stride + 1)) return bytes;

  const rgba = new Uint8Array(width * height * 4);
  let inputOffset = 0;
  let previous = new Uint8Array(stride);

  for (let y = 0; y < height; y++) {
    const filterType = inflated[inputOffset++];
    const row = new Uint8Array(stride);

    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? row[x - channels] : 0;
      const up = previous[x] ?? 0;
      const upLeft = x >= channels ? previous[x - channels] : 0;
      let predictor = 0;
      if (filterType === 1) predictor = left;
      else if (filterType === 2) predictor = up;
      else if (filterType === 3) predictor = Math.floor((left + up) / 2);
      else if (filterType === 4) predictor = paeth(left, up, upLeft);
      else if (filterType !== 0) return bytes;
      row[x] = ((inflated[inputOffset++] ?? 0) + predictor) & 255;
    }

    for (let x = 0; x < width; x++) {
      const rowOffset = x * channels;
      const outOffset = (y * width + x) * 4;
      const r = row[rowOffset] ?? 0;
      const g = row[rowOffset + 1] ?? 0;
      const b = row[rowOffset + 2] ?? 0;
      const a = colorType === 6 ? (row[rowOffset + 3] ?? 255) : 255;
      const isWhiteBackground = r >= 245 && g >= 245 && b >= 245;
      rgba[outOffset] = r;
      rgba[outOffset + 1] = g;
      rgba[outOffset + 2] = b;
      rgba[outOffset + 3] = isWhiteBackground ? 0 : a;
    }

    previous = row;
  }

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = rgba[(y * width + x) * 4 + 3] ?? 0;
      if (alpha > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return bytes;

  const inkH = maxY - minY + 1;
  const pad = Math.min(18, Math.max(6, Math.round(inkH * 0.12)));
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad);
  maxY = Math.min(height - 1, maxY + pad);

  const outW = maxX - minX + 1;
  const outH = maxY - minY + 1;
  const cropped = new Uint8Array(outW * outH * 4);
  for (let y = 0; y < outH; y++) {
    const srcStart = ((minY + y) * width + minX) * 4;
    const dstStart = y * outW * 4;
    cropped.set(rgba.subarray(srcStart, srcStart + outW * 4), dstStart);
  }

  return encodeRgbaPng(outW, outH, cropped);
}

export function cleanSignaturePngBytes(bytes: Uint8Array): Uint8Array {
  try {
    return stripWhiteAndCrop(bytes);
  } catch {
    return bytes;
  }
}

export function cleanSignaturePngDataUrl(dataUrl: string): string {
  try {
    const prefix = "data:image/png;base64,";
    if (!dataUrl.startsWith(prefix)) return dataUrl;
    const b64 = dataUrl.slice(prefix.length);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const cleaned = cleanSignaturePngBytes(bytes);
    let out = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < cleaned.length; i += chunkSize) {
      out += String.fromCharCode(...cleaned.subarray(i, i + chunkSize));
    }
    return `${prefix}${btoa(out)}`;
  } catch {
    return dataUrl;
  }
}