/**
 * Group F — raster paint / cel canvas engine.
 *
 * The studio stored raster cels (`DrawingFrame.dataUrl`) and drawing documents,
 * but nothing could *operate* on those pixels: no brush wrote them, no region
 * fill, no mask channel, no pin warp. This module is that missing layer.
 *
 * Everything here is pure and deterministic, and works in the browser and in
 * the Node harnesses:
 *
 *  - a real PNG **decoder** (zlib inflate + the five row filters) so a stored
 *    cel can be read back as RGBA, next to the repo's existing PNG encoder;
 *  - a **brush** that reuses the project's single stroke sampler
 *    (`vz/engine/brush.sampleStroke` / `rasterizeStamps`) and composites the
 *    resulting coverage into the cel;
 *  - a scanline **flood fill** and connected-component **region detection**;
 *  - an 8-bit **mask channel** per cel (rect/ellipse paint, feather, combine,
 *    clip) and per-cel **puppet pins** (bilinear warp), both evaluated by
 *    `evaluateCel` so the stage, the thumbnails and the export see the same
 *    pixels while the stored cel stays untouched;
 *  - a pixel-boundary **contour tracer** and a bilinear **cel blend** for the
 *    inbetween rows.
 *
 * Honest scope: this is a CPU raster engine over the project's own cels. There
 * is no GPU path, no undo stack beyond the project store, no real-time playback
 * loop, and the tracer walks pixel edges — it is not a curve-fitted or "AI"
 * vectoriser.
 */
import type {
  CelMask,
  CelPin,
  DrawingDoc,
  DrawingFrame,
  StageLayer,
} from "../animation-studio/types";
import type { Img } from "../vz-batch3/imaging";
import { encodePng, toBase64 } from "../vz-shade/png";
import { layerShapesAt, parseColor, renderShapes } from "../vz-shapekey/engine";
import { DEFAULT_BRUSH, rasterizeStamps, sampleStroke } from "../vz/engine/brush";
import type { BrushSpec } from "../vz/engine/brush";

export interface Pt {
  x: number;
  y: number;
}

export interface Size {
  w: number;
  h: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const clamp01 = (n: number) => clamp(n, 0, 1);

/** Default cel size the rows create when a document has no cel yet. */
export const CEL_DEFAULT: Size = { w: 640, h: 360 };

export function blankImage(w: number, h: number): Img {
  return { w, h, data: new Float32Array(w * h * 4) };
}

export function cloneImage(img: Img): Img {
  return { w: img.w, h: img.h, data: img.data.slice() };
}

/* ── base64 ─────────────────────────────────────────────────────────── */

const B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_LOOKUP = (() => {
  const table = new Int16Array(256).fill(-1);
  for (let i = 0; i < B64_CHARS.length; i += 1) table[B64_CHARS.charCodeAt(i)] = i;
  return table;
})();

/** Base64 → bytes without `atob`, so the same code runs in Node. */
export function fromBase64(text: string): Uint8Array {
  const clean = text.replace(/[^A-Za-z0-9+/=]/g, "");
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let at = 0;
  let buf = 0;
  let bits = 0;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean.charCodeAt(i);
    if (ch === 61) break;
    const value = B64_LOOKUP[ch];
    if (value === undefined || value < 0) continue;
    buf = (buf << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[at++] = (buf >> bits) & 0xff;
    }
  }
  return out.subarray(0, at);
}

const concatBytes = (parts: Uint8Array[]): Uint8Array => {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
};

/* ── inflate (DEFLATE / RFC 1951, zlib wrapper) ─────────────────────── */

const LENGTH_BASE = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
  163, 195, 227, 258,
];
const LENGTH_EXTRA = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
];
const DIST_BASE = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049,
  3073, 4097, 6145, 8193, 12289, 16385, 24577,
];
const DIST_EXTRA = [
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
];
const CODE_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

class BitReader {
  private readonly data: Uint8Array;
  private pos: number;
  private buf = 0;
  private cnt = 0;

  constructor(data: Uint8Array, start: number) {
    this.data = data;
    this.pos = start;
  }

  bits(count: number): number {
    while (this.cnt < count) {
      this.buf |= (this.data[this.pos] ?? 0) << this.cnt;
      this.pos += 1;
      this.cnt += 8;
    }
    const value = count === 0 ? 0 : this.buf & ((1 << count) - 1);
    this.buf >>>= count;
    this.cnt -= count;
    return value;
  }

  /** Drop the partial byte so stored-block lengths are byte aligned. */
  align(): void {
    const drop = this.cnt & 7;
    this.buf >>>= drop;
    this.cnt -= drop;
  }

  /** Whole byte when byte aligned (stored blocks), else the head of the buffer. */
  byte(): number {
    if (this.cnt >= 8) {
      const value = this.buf & 0xff;
      this.buf >>>= 8;
      this.cnt -= 8;
      return value;
    }
    return this.data[this.pos++] ?? 0;
  }
}

interface Huffman {
  counts: Int32Array;
  symbols: Int32Array;
}

function buildHuffman(lengths: Uint8Array | number[]): Huffman {
  const counts = new Int32Array(16);
  for (const length of lengths) {
    const slot = length as number;
    counts[slot] = (counts[slot] ?? 0) + 1;
  }
  counts[0] = 0;
  const offsets = new Int32Array(16);
  for (let length = 1; length < 15; length += 1) {
    offsets[length + 1] = offsets[length]! + counts[length]!;
  }
  const symbols = new Int32Array(lengths.length);
  for (let symbol = 0; symbol < lengths.length; symbol += 1) {
    const length = lengths[symbol]!;
    if (length > 0) symbols[offsets[length]!++] = symbol;
  }
  return { counts, symbols };
}

function decodeSymbol(bits: BitReader, huffman: Huffman): number {
  let code = 0;
  let first = 0;
  let index = 0;
  for (let length = 1; length <= 15; length += 1) {
    code |= bits.bits(1);
    const count = huffman.counts[length]!;
    if (code - first < count) return huffman.symbols[index + (code - first)]!;
    index += count;
    first = (first + count) << 1;
    code <<= 1;
  }
  throw new Error("inflate: bad Huffman code");
}

const FIXED_LITERAL = (() => {
  const lengths = new Uint8Array(288);
  for (let i = 0; i < 144; i += 1) lengths[i] = 8;
  for (let i = 144; i < 256; i += 1) lengths[i] = 9;
  for (let i = 256; i < 280; i += 1) lengths[i] = 7;
  for (let i = 280; i < 288; i += 1) lengths[i] = 8;
  return buildHuffman(lengths);
})();

const FIXED_DISTANCE = (() => {
  const lengths = new Uint8Array(30);
  lengths.fill(5);
  return buildHuffman(lengths);
})();

/** Inflate a zlib stream (stored, fixed and dynamic Huffman blocks). */
export function inflateZlib(data: Uint8Array): Uint8Array {
  if (data.length < 6) throw new Error("inflate: stream too short");
  const bits = new BitReader(data, 2);
  let out = new Uint8Array(Math.max(4096, data.length * 4));
  let at = 0;
  const ensure = (extra: number) => {
    if (at + extra <= out.length) return;
    let size = out.length * 2;
    while (size < at + extra) size *= 2;
    const next = new Uint8Array(size);
    next.set(out.subarray(0, at));
    out = next;
  };

  let final = 0;
  while (!final) {
    final = bits.bits(1);
    const type = bits.bits(2);
    if (type === 0) {
      bits.align();
      const length = bits.bits(16);
      const complement = bits.bits(16);
      if ((length ^ 0xffff) !== complement)
        throw new Error("inflate: stored block length mismatch");
      ensure(length);
      for (let i = 0; i < length; i += 1) out[at++] = bits.byte();
      continue;
    }
    if (type === 3) throw new Error("inflate: invalid block type");
    let literal: Huffman;
    let distance: Huffman;
    if (type === 1) {
      literal = FIXED_LITERAL;
      distance = FIXED_DISTANCE;
    } else {
      const literalCount = bits.bits(5) + 257;
      const distanceCount = bits.bits(5) + 1;
      const codeCount = bits.bits(4) + 4;
      const codeLengths = new Uint8Array(19);
      for (let i = 0; i < codeCount; i += 1) codeLengths[CODE_ORDER[i]!] = bits.bits(3);
      const codeHuffman = buildHuffman(codeLengths);
      const lengths = new Uint8Array(literalCount + distanceCount);
      let index = 0;
      while (index < literalCount + distanceCount) {
        const symbol = decodeSymbol(bits, codeHuffman);
        if (symbol < 16) {
          lengths[index++] = symbol;
          continue;
        }
        let repeat: number;
        let value = 0;
        if (symbol === 16) {
          if (index === 0) throw new Error("inflate: repeat with no previous length");
          value = lengths[index - 1]!;
          repeat = 3 + bits.bits(2);
        } else if (symbol === 17) {
          repeat = 3 + bits.bits(3);
        } else {
          repeat = 11 + bits.bits(7);
        }
        if (index + repeat > literalCount + distanceCount)
          throw new Error("inflate: too many lengths");
        for (let i = 0; i < repeat; i += 1) lengths[index++] = value;
      }
      literal = buildHuffman(lengths.subarray(0, literalCount));
      distance = buildHuffman(lengths.subarray(literalCount));
    }
    for (;;) {
      const symbol = decodeSymbol(bits, literal);
      if (symbol < 256) {
        ensure(1);
        out[at++] = symbol;
        continue;
      }
      if (symbol === 256) break;
      const lengthIndex = symbol - 257;
      if (lengthIndex >= LENGTH_BASE.length) throw new Error("inflate: bad length symbol");
      const length = LENGTH_BASE[lengthIndex]! + bits.bits(LENGTH_EXTRA[lengthIndex]!);
      const distanceSymbol = decodeSymbol(bits, distance);
      if (distanceSymbol >= DIST_BASE.length) throw new Error("inflate: bad distance symbol");
      const back = DIST_BASE[distanceSymbol]! + bits.bits(DIST_EXTRA[distanceSymbol]!);
      if (back > at) throw new Error("inflate: distance past the output");
      ensure(length);
      for (let i = 0; i < length; i += 1) {
        out[at] = out[at - back]!;
        at += 1;
      }
    }
  }
  return out.subarray(0, at);
}

/* ── PNG decode ─────────────────────────────────────────────────────── */

/**
 * Decode a PNG data URL into the studio's RGBA float image. Supports 8/16-bit
 * grey, RGB, palette, grey+alpha and RGBA, non-interlaced — which covers every
 * cel the canvas writes and the repo's own encoder. Returns null (never
 * throws) for anything else, so a caller can say the cel is unreadable.
 */
export function decodePng(dataUrl: string): Img | null {
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) return null;
  const comma = dataUrl.indexOf(",");
  if (comma < 0) return null;
  let bytes: Uint8Array;
  try {
    bytes = fromBase64(dataUrl.slice(comma + 1));
  } catch {
    return null;
  }
  if (bytes.length < 8 || bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e) return null;

  let width = 0;
  let height = 0;
  let depth = 0;
  let colorType = 0;
  let interlace = 0;
  let palette: Uint8Array | null = null;
  let transparency: Uint8Array | null = null;
  const data: Uint8Array[] = [];
  let at = 8;
  while (at + 8 <= bytes.length) {
    const view = new DataView(bytes.buffer, bytes.byteOffset + at, 8);
    const length = view.getUint32(0, false);
    const type = String.fromCharCode(
      bytes[at + 4]!,
      bytes[at + 5]!,
      bytes[at + 6]!,
      bytes[at + 7]!,
    );
    const start = at + 8;
    if (start + length > bytes.length) break;
    const body = bytes.subarray(start, start + length);
    if (type === "IHDR") {
      if (length < 13) return null;
      const header = new DataView(bytes.buffer, bytes.byteOffset + start, 13);
      width = header.getUint32(0, false);
      height = header.getUint32(4, false);
      depth = body[8]!;
      colorType = body[9]!;
      interlace = body[12]!;
    } else if (type === "PLTE") {
      palette = body.slice();
    } else if (type === "tRNS") {
      transparency = body.slice();
    } else if (type === "IDAT") {
      data.push(body.slice());
    } else if (type === "IEND") {
      break;
    }
    at = start + length + 4;
  }
  if (!width || !height || interlace !== 0 || (depth !== 8 && depth !== 16)) return null;
  if (colorType !== 0 && colorType !== 2 && colorType !== 3 && colorType !== 4 && colorType !== 6)
    return null;
  if (colorType === 3 && !palette) return null;
  if (!data.length) return null;

  let raw: Uint8Array;
  try {
    raw = inflateZlib(concatBytes(data));
  } catch {
    return null;
  }

  const channels =
    colorType === 0 ? 1 : colorType === 2 ? 3 : colorType === 3 ? 1 : colorType === 4 ? 2 : 4;
  const step = depth === 16 ? 2 : 1;
  const bpp = channels * step;
  const stride = width * bpp;
  if (raw.length < (stride + 1) * height) return null;

  const pixels = new Uint8Array(stride * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)]!;
    const rowStart = y * stride;
    const prevStart = (y - 1) * stride;
    const src = y * (stride + 1) + 1;
    for (let i = 0; i < stride; i += 1) {
      const value = raw[src + i]!;
      const left = i >= bpp ? pixels[rowStart + i - bpp]! : 0;
      const up = y > 0 ? pixels[prevStart + i]! : 0;
      const corner = y > 0 && i >= bpp ? pixels[prevStart + i - bpp]! : 0;
      let out = value;
      if (filter === 1) out = value + left;
      else if (filter === 2) out = value + up;
      else if (filter === 3) out = value + ((left + up) >> 1);
      else if (filter === 4) {
        const estimate = left + up - corner;
        const dl = Math.abs(estimate - left);
        const du = Math.abs(estimate - up);
        const dc = Math.abs(estimate - corner);
        out = value + (dl <= du && dl <= dc ? left : du <= dc ? up : corner);
      }
      pixels[rowStart + i] = out & 0xff;
    }
  }

  const img = blankImage(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const base = y * stride + x * bpp;
      const target = (y * width + x) * 4;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 255;
      if (colorType === 0) {
        r = pixels[base]!;
        g = r;
        b = r;
        if (transparency && transparency.length >= 2 && depth === 8) {
          const key = (transparency[0]! << 8) | transparency[1]!;
          if (r === (key & 0xff)) a = 0;
        }
      } else if (colorType === 2) {
        r = pixels[base]!;
        g = pixels[base + step]!;
        b = pixels[base + 2 * step]!;
      } else if (colorType === 3) {
        const index = pixels[base]! * 3;
        r = palette![index] ?? 0;
        g = palette![index + 1] ?? 0;
        b = palette![index + 2] ?? 0;
        if (transparency && pixels[base]! < transparency.length) a = transparency[pixels[base]!]!;
      } else if (colorType === 4) {
        r = pixels[base]!;
        g = r;
        b = r;
        a = pixels[base + step]!;
      } else {
        r = pixels[base]!;
        g = pixels[base + step]!;
        b = pixels[base + 2 * step]!;
        a = pixels[base + 3 * step]!;
      }
      img.data[target] = r / 255;
      img.data[target + 1] = g / 255;
      img.data[target + 2] = b / 255;
      img.data[target + 3] = a / 255;
    }
  }
  return img;
}

/** Encode a cel as the PNG data URL the project stores. */
export function encodeCel(img: Img): string {
  return `data:image/png;base64,${toBase64(encodePng(img))}`;
}

/* ── pixel helpers ──────────────────────────────────────────────────── */

export interface InkReport {
  /** Pixels whose alpha is above the threshold. */
  coverage: number;
  /** Bounds in pixels; null when the cel is empty. */
  bounds: { minX: number; minY: number; maxX: number; maxY: number } | null;
  /** Area of the non-transparent region as a fraction of the cel. */
  filled: number;
}

export function celInk(img: Img, threshold = 1 / 255): InkReport {
  let coverage = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < img.h; y += 1) {
    for (let x = 0; x < img.w; x += 1) {
      if ((img.data[(y * img.w + x) * 4 + 3] ?? 0) <= threshold) continue;
      coverage += 1;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return {
    coverage,
    bounds: maxX < 0 ? null : { minX, minY, maxX, maxY },
    filled: img.w * img.h > 0 ? coverage / (img.w * img.h) : 0,
  };
}

export function inkCentroid(img: Img, threshold = 1 / 255): Pt | null {
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  for (let y = 0; y < img.h; y += 1) {
    for (let x = 0; x < img.w; x += 1) {
      const alpha = img.data[(y * img.w + x) * 4 + 3] ?? 0;
      if (alpha <= threshold) continue;
      sumX += x;
      sumY += y;
      count += 1;
    }
  }
  return count ? { x: sumX / count, y: sumY / count } : null;
}

/** Box-filtered downsample — the thumbnail the export hands around. */
export function celThumbnail(img: Img, width: number, height: number): Img {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const out = blankImage(w, h);
  const sx = img.w / w;
  const sy = img.h / h;
  for (let y = 0; y < h; y += 1) {
    const y0 = Math.floor(y * sy);
    const y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < w; x += 1) {
      const x0 = Math.floor(x * sx);
      const x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let n = 0;
      for (let py = y0; py < Math.min(img.h, y1); py += 1) {
        for (let px = x0; px < Math.min(img.w, x1); px += 1) {
          const at = (py * img.w + px) * 4;
          r += img.data[at] ?? 0;
          g += img.data[at + 1] ?? 0;
          b += img.data[at + 2] ?? 0;
          a += img.data[at + 3] ?? 0;
          n += 1;
        }
      }
      const target = (y * w + x) * 4;
      if (!n) continue;
      out.data[target] = r / n;
      out.data[target + 1] = g / n;
      out.data[target + 2] = b / n;
      out.data[target + 3] = a / n;
    }
  }
  return out;
}

/* ── compositing ────────────────────────────────────────────────────── */

function blendPixel(
  img: Img,
  index: number,
  color: [number, number, number],
  alpha: number,
  erase: boolean,
): void {
  const at = index * 4;
  if (alpha <= 0) return;
  if (erase) {
    img.data[at + 3] = (img.data[at + 3] ?? 0) * (1 - clamp01(alpha));
    return;
  }
  const sa = clamp01(alpha);
  const da = img.data[at + 3] ?? 0;
  const out = sa + da * (1 - sa);
  if (out <= 0) return;
  for (let channel = 0; channel < 3; channel += 1) {
    const src = color[channel]! / 255;
    const dst = img.data[at + channel] ?? 0;
    img.data[at + channel] = (src * sa + dst * da * (1 - sa)) / out;
  }
  img.data[at + 3] = out;
}

/** Source-over `top` onto `bottom` (straight alpha). */
export function over(bottom: Img, top: Img): Img {
  const out = cloneImage(bottom);
  const w = Math.min(bottom.w, top.w);
  const h = Math.min(bottom.h, top.h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const index = y * bottom.w + x;
      const source = (y * top.w + x) * 4;
      const alpha = top.data[source + 3] ?? 0;
      if (alpha <= 0) continue;
      blendPixel(
        out,
        index,
        [
          Math.round((top.data[source] ?? 0) * 255),
          Math.round((top.data[source + 1] ?? 0) * 255),
          Math.round((top.data[source + 2] ?? 0) * 255),
        ],
        alpha,
        false,
      );
    }
  }
  return out;
}

/* ── brush ──────────────────────────────────────────────────────────── */

export interface StrokePoint extends Pt {
  pressure?: number;
}

export interface StrokeSpec {
  points: StrokePoint[];
  /** Brush diameter in pixels. */
  size: number;
  color: string;
  opacity: number;
  hardness: number;
  erase?: boolean;
}

export function brushSpecFor(spec: StrokeSpec): BrushSpec {
  return {
    ...DEFAULT_BRUSH,
    size: Math.max(1, spec.size),
    opacity: 1,
    spacing: 0.12,
    hardness: clamp01(spec.hardness),
    stabilizer: 0,
    pressureSize: 0.35,
    pressureOpacity: 0,
    scatter: 0,
    grain: 0,
    nib: "round",
    wet: 0,
    airbrush: 0,
  };
}

/**
 * Paint one stroke into the cel. The stamp sampling is the project's existing
 * brush engine (`sampleStroke` + `rasterizeStamps`); this function only
 * composites that coverage into RGBA and applies the cel's mask channel.
 */
export function paintStroke(img: Img, spec: StrokeSpec, mask?: Uint8Array | null): number {
  if (spec.points.length === 0) return 0;
  const brush = brushSpecFor(spec);
  const samples = spec.points.map((point) => ({
    x: point.x,
    y: point.y,
    pressure: point.pressure ?? 1,
  }));
  const stamps = sampleStroke(samples, brush);
  const coverage = rasterizeStamps(stamps, img.w, img.h, brush);
  const color = parseColor(spec.color);
  let touched = 0;
  for (let i = 0; i < img.w * img.h; i += 1) {
    let alpha = (coverage[i] ?? 0) / 255;
    if (alpha <= 0) continue;
    if (mask) alpha *= (mask[i] ?? 0) / 255;
    if (alpha <= 0) continue;
    blendPixel(img, i, color, alpha * spec.opacity, spec.erase === true);
    touched += 1;
  }
  return touched;
}

/* ── flood fill ─────────────────────────────────────────────────────── */

const pixelDistance = (img: Img, a: number, b: number): number => {
  const ia = a * 4;
  const ib = b * 4;
  const dr = (img.data[ia] ?? 0) - (img.data[ib] ?? 0);
  const dg = (img.data[ia + 1] ?? 0) - (img.data[ib + 1] ?? 0);
  const db = (img.data[ia + 2] ?? 0) - (img.data[ib + 2] ?? 0);
  const da = (img.data[ia + 3] ?? 0) - (img.data[ib + 3] ?? 0);
  return Math.sqrt(dr * dr + dg * dg + db * db + da * da) / 2;
};

/**
 * Scanline flood fill of the contiguous region under the seed whose colour is
 * within `tolerance` of it. Paints `color` with `opacity`; the alpha channel
 * stops a fill from leaking through transparent pixels.
 */
export function floodFill(
  img: Img,
  seed: Pt,
  color: string,
  tolerance = 0.12,
  opacity = 1,
): number {
  const sx = Math.round(seed.x);
  const sy = Math.round(seed.y);
  if (sx < 0 || sy < 0 || sx >= img.w || sy >= img.h) return 0;
  const seedIndex = sy * img.w + sx;
  const target = [
    img.data[seedIndex * 4] ?? 0,
    img.data[seedIndex * 4 + 1] ?? 0,
    img.data[seedIndex * 4 + 2] ?? 0,
    img.data[seedIndex * 4 + 3] ?? 0,
  ];
  const rgb = parseColor(color);
  const visited = new Uint8Array(img.w * img.h);
  const within = (index: number): boolean => {
    const at = index * 4;
    const dr = (img.data[at] ?? 0) - target[0]!;
    const dg = (img.data[at + 1] ?? 0) - target[1]!;
    const db = (img.data[at + 2] ?? 0) - target[2]!;
    const da = (img.data[at + 3] ?? 0) - target[3]!;
    return Math.sqrt(dr * dr + dg * dg + db * db + da * da) / 2 <= tolerance;
  };
  const stack: Pt[] = [{ x: sx, y: sy }];
  let filled = 0;
  while (stack.length) {
    const point = stack.pop()!;
    let x = point.x;
    const y = point.y;
    let index = y * img.w + x;
    if (visited[index] || !within(index)) continue;
    let left = x;
    while (left > 0 && !visited[y * img.w + left - 1] && within(y * img.w + left - 1)) left -= 1;
    let right = x;
    while (right < img.w - 1 && !visited[y * img.w + right + 1] && within(y * img.w + right + 1))
      right += 1;
    for (x = left; x <= right; x += 1) {
      index = y * img.w + x;
      if (visited[index]) continue;
      visited[index] = 1;
      blendPixel(img, index, rgb, opacity, false);
      filled += 1;
      if (y > 0) {
        const above = index - img.w;
        if (!visited[above] && within(above)) stack.push({ x, y: y - 1 });
      }
      if (y < img.h - 1) {
        const below = index + img.w;
        if (!visited[below] && within(below)) stack.push({ x, y: y + 1 });
      }
    }
  }
  return filled;
}

/* ── region detection ───────────────────────────────────────────────── */

export interface Region {
  /** Pixel area of the region. */
  area: number;
  /** Palette index order (largest first). */
  seed: Pt;
  /** Mean colour of the region, 0..255. */
  color: [number, number, number];
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
}

/**
 * Connected-component scan: every 4-connected group of similar opaque pixels
 * becomes one region. Used by the "automatic colour region detection" row; it
 * reports the regions it finds instead of pretending to know the artwork.
 */
export function findRegions(img: Img, tolerance = 0.1, minArea = 16): Region[] {
  const total = img.w * img.h;
  const visited = new Uint8Array(total);
  const regions: Region[] = [];
  const matches = (a: number, b: number): boolean => {
    const ia = a * 4;
    const ib = b * 4;
    if ((img.data[ia + 3] ?? 0) <= 1 / 255) return false;
    return pixelDistance(img, a, b) <= tolerance;
  };
  for (let start = 0; start < total; start += 1) {
    if (visited[start]) continue;
    if ((img.data[start * 4 + 3] ?? 0) <= 1 / 255) {
      visited[start] = 1;
      continue;
    }
    const queue = [start];
    visited[start] = 1;
    let area = 0;
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let minX = img.w;
    let minY = img.h;
    let maxX = -1;
    let maxY = -1;
    while (queue.length) {
      const index = queue.pop()!;
      const x = index % img.w;
      const y = Math.floor(index / img.w);
      area += 1;
      sumR += img.data[index * 4] ?? 0;
      sumG += img.data[index * 4 + 1] ?? 0;
      sumB += img.data[index * 4 + 2] ?? 0;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      if (x > 0 && !visited[index - 1] && matches(start, index - 1)) {
        visited[index - 1] = 1;
        queue.push(index - 1);
      }
      if (x < img.w - 1 && !visited[index + 1] && matches(start, index + 1)) {
        visited[index + 1] = 1;
        queue.push(index + 1);
      }
      if (y > 0 && !visited[index - img.w] && matches(start, index - img.w)) {
        visited[index - img.w] = 1;
        queue.push(index - img.w);
      }
      if (y < img.h - 1 && !visited[index + img.w] && matches(start, index + img.w)) {
        visited[index + img.w] = 1;
        queue.push(index + img.w);
      }
    }
    if (area < minArea) continue;
    regions.push({
      area,
      seed: { x: start % img.w, y: Math.floor(start / img.w) },
      color: [
        Math.round((sumR / area) * 255),
        Math.round((sumG / area) * 255),
        Math.round((sumB / area) * 255),
      ],
      bounds: { minX, minY, maxX, maxY },
    });
  }
  return regions.sort((a, b) => b.area - a.area);
}

/** Fill one detected region with `color` (region colours are user-editable). */
export function fillRegion(img: Img, region: Region, color: string, tolerance = 0.1): number {
  return floodFill(img, region.seed, color, tolerance, 1);
}

/* ── mask channel ───────────────────────────────────────────────────── */

const maskIndex = (x: number, y: number, w: number) => y * w + x;

export function blankMask(w: number, h: number, value = 0): Uint8Array {
  const mask = new Uint8Array(w * h);
  if (value) mask.fill(clamp(Math.round(value * 255), 0, 255));
  return mask;
}

/** Paint a rect or ellipse into the mask (stage-% coordinates). */
export function paintMaskRegion(
  mask: Uint8Array,
  size: Size,
  shape: "rect" | "ellipse",
  a: Pt,
  b: Pt,
  value = 1,
): number {
  const ax = (a.x / 100) * size.w;
  const ay = (a.y / 100) * size.h;
  const bx = (b.x / 100) * size.w;
  const by = (b.y / 100) * size.h;
  const minX = Math.max(0, Math.floor(Math.min(ax, bx)));
  const maxX = Math.min(size.w - 1, Math.ceil(Math.max(ax, bx)));
  const minY = Math.max(0, Math.floor(Math.min(ay, by)));
  const maxY = Math.min(size.h - 1, Math.ceil(Math.max(ay, by)));
  const rx = Math.max(0.5, Math.abs(bx - ax) / 2);
  const ry = Math.max(0.5, Math.abs(by - ay) / 2);
  const cx = (ax + bx) / 2;
  const cy = (ay + by) / 2;
  const level = Math.round(clamp01(value) * 255);
  let painted = 0;
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      if (shape === "ellipse") {
        const inside = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
        if (!inside) continue;
      }
      mask[maskIndex(x, y, size.w)] = level;
      painted += 1;
    }
  }
  return painted;
}

/** Derive a silhouette mask from the cel's own alpha (the ink itself). */
export function silhouetteMask(img: Img, threshold = 0.1): Uint8Array {
  const mask = new Uint8Array(img.w * img.h);
  for (let i = 0; i < img.w * img.h; i += 1) {
    mask[i] = (img.data[i * 4 + 3] ?? 0) > threshold ? 255 : 0;
  }
  return mask;
}

/** Two-pass box blur — the mask feather. */
export function featherMask(mask: Uint8Array, w: number, h: number, radius: number): Uint8Array {
  const r = Math.max(1, Math.round(radius));
  const horizontal = new Float32Array(w * h);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) {
    let sum = 0;
    let count = 0;
    for (let x = -r; x <= r; x += 1) {
      if (x < 0 || x >= w) continue;
      sum += mask[y * w + x]!;
      count += 1;
    }
    for (let x = 0; x < w; x += 1) {
      horizontal[y * w + x] = count ? sum / count : 0;
      const add = x + r + 1;
      const drop = x - r;
      if (add < w) {
        sum += mask[y * w + add]!;
        count += 1;
      }
      if (drop >= 0) {
        sum -= mask[y * w + drop]!;
        count -= 1;
      }
    }
  }
  for (let x = 0; x < w; x += 1) {
    let sum = 0;
    let count = 0;
    for (let y = -r; y <= r; y += 1) {
      if (y < 0 || y >= h) continue;
      sum += horizontal[y * w + x]!;
      count += 1;
    }
    for (let y = 0; y < h; y += 1) {
      out[y * w + x] = Math.round(count ? sum / count : 0);
      const add = y + r + 1;
      const drop = y - r;
      if (add < h) {
        sum += horizontal[add * w + x]!;
        count += 1;
      }
      if (drop >= 0) {
        sum -= horizontal[drop * w + x]!;
        count -= 1;
      }
    }
  }
  return out;
}

export function combineMasks(
  a: Uint8Array,
  b: Uint8Array,
  mode: "add" | "subtract" | "intersect",
): Uint8Array {
  const out = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i += 1) {
    const av = a[i]! / 255;
    const bv = b[i]! / 255;
    const value =
      mode === "add"
        ? Math.min(1, av + bv)
        : mode === "subtract"
          ? Math.max(0, av - bv)
          : Math.min(av, bv);
    out[i] = Math.round(value * 255);
  }
  return out;
}

export function maskCoverage(mask: Uint8Array): number {
  let sum = 0;
  for (const value of mask) sum += value / 255;
  return sum;
}

export function maskToBase64(mask: Uint8Array): string {
  return toBase64(mask);
}

export function maskFromBase64(text: string, w: number, h: number): Uint8Array | null {
  const bytes = fromBase64(text);
  if (bytes.length !== w * h) return null;
  return bytes;
}

/** Cut the cel's alpha with a mask channel (optionally inverted). */
export function clipToMask(img: Img, mask: Uint8Array, inverted = false): number {
  let cut = 0;
  for (let i = 0; i < img.w * img.h; i += 1) {
    const value = inverted ? 1 - (mask[i] ?? 0) / 255 : (mask[i] ?? 0) / 255;
    const before = img.data[i * 4 + 3] ?? 0;
    const after = before * value;
    if (after !== before) cut += 1;
    img.data[i * 4 + 3] = after;
  }
  return cut;
}

/* ── puppet pins ────────────────────────────────────────────────────── */

export interface WarpPin {
  /** Source position in pixels. */
  x: number;
  y: number;
  /** Destination offset in pixels. */
  dx: number;
  dy: number;
  /** Influence radius in pixels. */
  radius: number;
  strength?: number;
}

const smoothFalloff = (t: number): number => {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
};

function sampleBilinear(img: Img, x: number, y: number, out: Float32Array, at: number): void {
  const cx = clamp(x, 0, img.w - 1);
  const cy = clamp(y, 0, img.h - 1);
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const x1 = Math.min(img.w - 1, x0 + 1);
  const y1 = Math.min(img.h - 1, y0 + 1);
  const fx = cx - x0;
  const fy = cy - y0;
  for (let channel = 0; channel < 4; channel += 1) {
    const p00 = img.data[(y0 * img.w + x0) * 4 + channel] ?? 0;
    const p10 = img.data[(y0 * img.w + x1) * 4 + channel] ?? 0;
    const p01 = img.data[(y1 * img.w + x0) * 4 + channel] ?? 0;
    const p11 = img.data[(y1 * img.w + x1) * 4 + channel] ?? 0;
    const top = p00 + (p10 - p00) * fx;
    const bottom = p01 + (p11 - p01) * fx;
    out[at + channel] = top + (bottom - top) * fy;
  }
}

/**
 * Bilinear pin warp: every pin contributes a smooth- falloff displacement, the
 * per-pixel field is their normalised sum, and each destination pixel samples
 * the source at `p - field(p)`. Returns a new image; the input is untouched.
 */
export function warpByPins(
  img: Img,
  pins: WarpPin[],
): { img: Img; moved: number; maxShift: number } {
  if (pins.length === 0) return { img: cloneImage(img), moved: 0, maxShift: 0 };
  const total = img.w * img.h;
  const sumX = new Float32Array(total);
  const sumY = new Float32Array(total);
  const weight = new Float32Array(total);
  for (const pin of pins) {
    const radius = Math.max(1, pin.radius);
    const strength = pin.strength ?? 1;
    const centreX = pin.x + pin.dx / 2;
    const centreY = pin.y + pin.dy / 2;
    const minX = Math.max(0, Math.floor(centreX - radius));
    const maxX = Math.min(img.w - 1, Math.ceil(centreX + radius));
    const minY = Math.max(0, Math.floor(centreY - radius));
    const maxY = Math.min(img.h - 1, Math.ceil(centreY + radius));
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const distance = Math.hypot(x + 0.5 - centreX, y + 0.5 - centreY);
        if (distance >= radius) continue;
        const influence = smoothFalloff(1 - distance / radius) * strength;
        if (influence <= 0) continue;
        const index = y * img.w + x;
        sumX[index] = sumX[index]! + pin.dx * influence;
        sumY[index] = sumY[index]! + pin.dy * influence;
        weight[index] = weight[index]! + influence;
      }
    }
  }
  const out = blankImage(img.w, img.h);
  const pixel = new Float32Array(4);
  let moved = 0;
  let maxShift = 0;
  for (let y = 0; y < img.h; y += 1) {
    for (let x = 0; x < img.w; x += 1) {
      const index = y * img.w + x;
      const mass = weight[index]!;
      const target = index * 4;
      if (mass <= 0) {
        out.data[target] = img.data[target] ?? 0;
        out.data[target + 1] = img.data[target + 1] ?? 0;
        out.data[target + 2] = img.data[target + 2] ?? 0;
        out.data[target + 3] = img.data[target + 3] ?? 0;
        continue;
      }
      const ox = sumX[index]! / mass;
      const oy = sumY[index]! / mass;
      const shift = Math.hypot(ox, oy);
      if (shift > 0.01) {
        moved += 1;
        if (shift > maxShift) maxShift = shift;
      }
      sampleBilinear(img, x - ox, y - oy, pixel, 0);
      out.data[target] = pixel[0] ?? 0;
      out.data[target + 1] = pixel[1] ?? 0;
      out.data[target + 2] = pixel[2] ?? 0;
      out.data[target + 3] = pixel[3] ?? 0;
    }
  }
  return { img: out, moved, maxShift };
}

/* ── contour tracing ───────────────────────────────────────────────── */

/** Ramer–Douglas–Peucker on an open polyline. */
export function simplifyRing(points: Pt[], epsilon: number): Pt[] {
  if (points.length < 3 || epsilon <= 0) return points.slice();
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop()!;
    const a = points[first]!;
    const b = points[last]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    let farthest = -1;
    let distance = 0;
    for (let i = first + 1; i < last; i += 1) {
      const point = points[i]!;
      const d =
        length <= 0
          ? Math.hypot(point.x - a.x, point.y - a.y)
          : Math.abs(dy * point.x - dx * point.y + b.x * a.y - b.y * a.x) / length;
      if (d > distance) {
        distance = d;
        farthest = i;
      }
    }
    if (farthest > 0 && distance > epsilon) {
      keep[farthest] = 1;
      stack.push([first, farthest], [farthest, last]);
    }
  }
  const out: Pt[] = [];
  for (let i = 0; i < points.length; i += 1) if (keep[i]) out.push(points[i]!);
  return out;
}

/**
 * Trace the ink of a cel into closed rings of pixel-edge points. The rings are
 * the pixel boundaries of the alpha mask (four-connected), simplified with RDP
 * — a real contour extraction, not a curve-fitted vectoriser.
 */
export function traceInk(img: Img, threshold = 0.5, simplify = 0.9, minArea = 12): Pt[][] {
  const w = img.w;
  const h = img.h;
  const ink = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) ink[i] = (img.data[i * 4 + 3] ?? 0) > threshold ? 1 : 0;
  const edges = new Map<string, Pt[]>();
  const key = (x: number, y: number) => `${x},${y}`;
  const push = (from: Pt, to: Pt) => {
    const id = key(from.x, from.y);
    const list = edges.get(id);
    if (list) list.push(to);
    else edges.set(id, [to]);
  };
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!ink[y * w + x]) continue;
      if (y === 0 || !ink[(y - 1) * w + x]) push({ x, y }, { x: x + 1, y });
      if (x === w - 1 || !ink[y * w + x + 1]) push({ x: x + 1, y }, { x: x + 1, y: y + 1 });
      if (y === h - 1 || !ink[(y + 1) * w + x]) push({ x: x + 1, y: y + 1 }, { x, y: y + 1 });
      if (x === 0 || !ink[y * w + x - 1]) push({ x, y: y + 1 }, { x, y });
    }
  }
  const rings: Pt[][] = [];
  while (edges.size) {
    const [startKey, targets] = edges.entries().next().value as [string, Pt[]];
    const [sx, sy] = startKey.split(",").map(Number) as [number, number];
    const ring: Pt[] = [{ x: sx, y: sy }];
    let current: Pt = targets.shift()!;
    if (targets.length === 0) edges.delete(startKey);
    let guard = 0;
    while (current && guard < w * h * 4) {
      guard += 1;
      const id = key(current.x, current.y);
      if (id === startKey) break;
      ring.push({ x: current.x, y: current.y });
      const next = edges.get(id);
      if (!next || next.length === 0) break;
      current = next.shift()!;
      if (next.length === 0) edges.delete(id);
    }
    if (ring.length >= 4) {
      const simplified = simplifyRing([...ring, ring[0]!], simplify);
      simplified.pop();
      const area = Math.abs(ringArea(simplified));
      if (area >= minArea) rings.push(simplified);
    }
  }
  return rings.sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)));
}

function ringArea(ring: Pt[]): number {
  let area = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

/* ── cel blending (inbetweens) ─────────────────────────────────────── */

/** Offset that aligns b's ink centroid onto a's, in pixels. */
export function alignCels(a: Img, b: Img): Pt {
  const ca = inkCentroid(a);
  const cb = inkCentroid(b);
  if (!ca || !cb) return { x: 0, y: 0 };
  return { x: (cb.x / b.w - ca.x / a.w) * a.w, y: (cb.y / b.h - ca.y / a.h) * a.h };
}

/**
 * Cross-dissolve two cels into a new one, sampling `b` shifted by `offset`
 * (the centroid alignment). Bilinear, so an inbetween cel is real pixels rather
 * than a stored opacity ramp.
 */
export function blendCels(a: Img, b: Img, t: number, offset: Pt = { x: 0, y: 0 }): Img {
  const blend = clamp01(t);
  const out = blankImage(a.w, a.h);
  const pixel = new Float32Array(4);
  for (let y = 0; y < a.h; y += 1) {
    for (let x = 0; x < a.w; x += 1) {
      const index = y * a.w + x;
      const at = index * 4;
      const bx = x + 0.5 - offset.x - 0.5;
      const by = y + 0.5 - offset.y - 0.5;
      if (bx < -1 || by < -1 || bx > b.w || by > b.h) {
        out.data[at] = a.data[at] ?? 0;
        out.data[at + 1] = a.data[at + 1] ?? 0;
        out.data[at + 2] = a.data[at + 2] ?? 0;
        out.data[at + 3] = a.data[at + 3] ?? 0;
        continue;
      }
      sampleBilinear(b, bx, by, pixel, 0);
      for (let channel = 0; channel < 4; channel += 1) {
        const first = a.data[at + channel] ?? 0;
        const second = pixel[channel] ?? 0;
        out.data[at + channel] = first + (second - first) * blend;
      }
    }
  }
  return out;
}

/* ── vector → cel bake ─────────────────────────────────────────────── */

/**
 * Rasterise the geometry the stage draws for a layer at `frame`
 * (`layerShapesAt`: vector frames → shape keys → deformers) onto a cel. This is
 * the one vector→raster bridge, so a baked cel matches what the stage shows.
 */
export function bakeLayerFrame(
  layer: StageLayer,
  frame: number,
  size: Size,
  base: Img | null = null,
): { img: Img; coverage: number } {
  const render = renderShapes(layerShapesAt(layer, frame), {
    width: size.w,
    height: size.h,
  });
  return { img: base ? over(base, render.img) : render.img, coverage: render.coverage };
}

/* ── drawing document helpers ──────────────────────────────────────── */

export function ensureDrawingDoc(shot: { drawing?: DrawingDoc | undefined }): DrawingDoc {
  if (!shot.drawing) {
    shot.drawing = {
      frames: [],
      onion: { enabled: false, range: 2, opacity: 40 },
      stabilization: 0,
    };
  }
  if (!Array.isArray(shot.drawing.frames)) shot.drawing.frames = [];
  return shot.drawing;
}

export function findCel(doc: DrawingDoc, frame: number): DrawingFrame | undefined {
  return doc.frames.find((cel) => cel.frame === frame);
}

const DECODE_CACHE = new Map<string, Img>();

/** Decode a cel with a small cache so repeated tool runs do not re-inflate. */
export function decodeCel(cel: DrawingFrame): Img | null {
  const key = `${cel.dataUrl.length}:${cel.dataUrl.slice(-32)}`;
  const hit = DECODE_CACHE.get(key);
  if (hit) return hit;
  const img = decodePng(cel.dataUrl);
  if (img) {
    if (DECODE_CACHE.size > 16) DECODE_CACHE.clear();
    DECODE_CACHE.set(key, img);
  }
  return img;
}

/** The cel's pixel size, from the first readable cel on the document. */
export function celSize(doc: DrawingDoc): Size {
  for (const cel of doc.frames) {
    const img = decodeCel(cel);
    if (img) return { w: img.w, h: img.h };
  }
  return { ...CEL_DEFAULT };
}

/** Read the cel at `frame`, or a transparent one at the document's size. */
export function readCel(
  doc: DrawingDoc,
  frame: number,
  size?: Size,
): { img: Img; existed: boolean } {
  const cel = findCel(doc, frame);
  const decoded = cel ? decodeCel(cel) : null;
  if (decoded) return { img: cloneImage(decoded), existed: true };
  const fallback = size ?? celSize(doc);
  return { img: blankImage(fallback.w, fallback.h), existed: false };
}

/** Store the pixels back as the cel for `frame` (creates it when missing). */
export function writeCel(doc: DrawingDoc, frame: number, img: Img): DrawingFrame {
  const dataUrl = encodeCel(img);
  const existing = findCel(doc, frame);
  if (existing) {
    existing.dataUrl = dataUrl;
    return existing;
  }
  const created: DrawingFrame = { frame, dataUrl, createdAt: Date.now() };
  doc.frames.push(created);
  doc.frames.sort((a, b) => a.frame - b.frame);
  return created;
}

export function pinsForFrame(doc: DrawingDoc, frame: number): CelPin[] {
  return (doc.pins ?? []).filter((pin) => pin.frame === frame);
}

export function masksForFrame(doc: DrawingDoc, frame: number): CelMask[] {
  return (doc.masks ?? []).filter((mask) => mask.frame === frame);
}

export function setPins(doc: DrawingDoc, frame: number, pins: CelPin[]): void {
  doc.pins = [...(doc.pins ?? []).filter((pin) => pin.frame !== frame), ...pins];
}

export function setMasks(doc: DrawingDoc, frame: number, masks: CelMask[]): void {
  doc.masks = [...(doc.masks ?? []).filter((mask) => mask.frame !== frame), ...masks];
}

/** Apply every stored mask channel for a frame to an image, in order. */
export function applyMasks(img: Img, masks: CelMask[]): Img {
  let out = img;
  for (const mask of masks) {
    const channel = maskFromBase64(mask.alpha, mask.w, mask.h);
    if (!channel || mask.w !== out.w || mask.h !== out.h) continue;
    const feathered =
      mask.feather && mask.feather > 0
        ? featherMask(channel, mask.w, mask.h, mask.feather)
        : channel;
    out = cloneImage(out);
    clipToMask(out, feathered, mask.inverted === true);
  }
  return out;
}

/** Convert stored stage-% pins to the pixel warp the engine applies. */
export function pixelPins(pins: CelPin[], size: Size): WarpPin[] {
  return pins.map((pin) => ({
    x: (pin.x / 100) * size.w,
    y: (pin.y / 100) * size.h,
    dx: (pin.tx / 100) * size.w,
    dy: (pin.ty / 100) * size.h,
    radius: Math.max(1, (pin.radius / 100) * Math.min(size.w, size.h)),
    strength: pin.strength ?? 1,
  }));
}

const EVALUATED_CACHE = new Map<string, string>();
const MAX_CACHED = 24;

const hashString = (text: string): number => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
};

/**
 * The cel the stage, the shot thumbnail and the export all show: the stored
 * pixels with this frame's mask channels and puppet pins evaluated. Without
 * pins or masks it returns the stored frame unchanged (no work, no copy).
 */
export function evaluateCel(doc: DrawingDoc, frame: number): DrawingFrame | null {
  const cel = findCel(doc, frame);
  if (!cel) return null;
  const pins = pinsForFrame(doc, frame);
  const masks = masksForFrame(doc, frame);
  if (pins.length === 0 && masks.length === 0) return cel;
  const signature = `${cel.dataUrl.length}:${hashString(cel.dataUrl)}|${JSON.stringify(pins)}|${JSON.stringify(masks)}`;
  const hit = EVALUATED_CACHE.get(signature);
  if (hit) return { frame, dataUrl: hit, createdAt: cel.createdAt };
  const decoded = decodePng(cel.dataUrl);
  if (!decoded) return cel;
  let img = decoded;
  if (pins.length) img = warpByPins(img, pixelPins(pins, { w: img.w, h: img.h })).img;
  if (masks.length) img = applyMasks(img, masks);
  const dataUrl = encodeCel(img);
  if (EVALUATED_CACHE.size > MAX_CACHED) EVALUATED_CACHE.clear();
  EVALUATED_CACHE.set(signature, dataUrl);
  return { frame, dataUrl, createdAt: cel.createdAt };
}

/** Paint a new cel from a flat colour (backgrounds, fills, masks). */
export function solidCel(w: number, h: number, color: string): Img {
  const img = blankImage(w, h);
  const rgb = parseColor(color);
  for (let i = 0; i < w * h; i += 1) {
    img.data[i * 4] = rgb[0] / 255;
    img.data[i * 4 + 1] = rgb[1] / 255;
    img.data[i * 4 + 2] = rgb[2] / 255;
    img.data[i * 4 + 3] = 1;
  }
  return img;
}
