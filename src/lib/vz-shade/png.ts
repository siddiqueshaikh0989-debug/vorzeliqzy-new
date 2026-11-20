/**
 * A small, dependency-free PNG encoder (8-bit, stored deflate blocks).
 *
 * The app runs in the browser, so the encoder writes the byte stream itself
 * instead of relying on a canvas encode: a canvas would force the export
 * through the compositor and would not work in the Node harnesses. Stored
 * (uncompressed) deflate blocks keep it deterministic and easy to verify;
 * every file is a real PNG that any viewer opens.
 */
import type { Img } from "../vz-batch3/imaging";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

const crc32 = (bytes: Uint8Array, start: number, end: number): number => {
  let crc = 0xffffffff;
  for (let i = start; i < end; i++) crc = CRC_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};

const adler32 = (bytes: Uint8Array): number => {
  let a = 1;
  let b = 0;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]!) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
};

/** zlib stream with stored (uncompressed) deflate blocks. */
const zlibStore = (data: Uint8Array): Uint8Array => {
  const blocks = Math.max(1, Math.ceil(data.length / 65535));
  const out = new Uint8Array(2 + blocks * 5 + data.length + 4);
  out[0] = 0x78;
  out[1] = 0x01;
  let at = 2;
  for (let block = 0; block < blocks; block++) {
    const start = block * 65535;
    const length = Math.min(65535, data.length - start);
    out[at++] = block === blocks - 1 ? 1 : 0;
    out[at++] = length & 0xff;
    out[at++] = (length >>> 8) & 0xff;
    out[at++] = ~length & 0xff;
    out[at++] = (~length >>> 8) & 0xff;
    out.set(data.subarray(start, start + length), at);
    at += length;
  }
  const sum = adler32(data);
  out[at++] = (sum >>> 24) & 0xff;
  out[at++] = (sum >>> 16) & 0xff;
  out[at++] = (sum >>> 8) & 0xff;
  out[at++] = sum & 0xff;
  return out.subarray(0, at);
};

const writeChunk = (type: string, payload: Uint8Array): Uint8Array => {
  const out = new Uint8Array(payload.length + 12);
  const view = new DataView(out.buffer);
  view.setUint32(0, payload.length, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(payload, 8);
  view.setUint32(8 + payload.length, crc32(out, 4, 8 + payload.length), false);
  return out;
};

const concat = (parts: Uint8Array[]): Uint8Array => {
  const total = parts.reduce((n, part) => n + part.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
};

const toByte = (value: number) => Math.max(0, Math.min(255, Math.round(value * 255)));

export type PngMode = "rgba" | "gray";

/** Encodes an `Img` as a real PNG. `gray` averages the three channels. */
export function encodePng(img: Img, mode: PngMode = "rgba"): Uint8Array {
  const channels = mode === "gray" ? 1 : 4;
  const stride = img.w * channels;
  const raw = new Uint8Array((stride + 1) * img.h);
  for (let y = 0; y < img.h; y++) {
    const row = y * (stride + 1);
    raw[row] = 0; // filter: none
    for (let x = 0; x < img.w; x++) {
      const i = (y * img.w + x) * 4;
      const at = row + 1 + x * channels;
      if (channels === 4) {
        raw[at] = toByte(img.data[i] ?? 0);
        raw[at + 1] = toByte(img.data[i + 1] ?? 0);
        raw[at + 2] = toByte(img.data[i + 2] ?? 0);
        raw[at + 3] = toByte(img.data[i + 3] ?? 0);
      } else {
        const luma =
          0.2126 * (img.data[i] ?? 0) +
          0.7152 * (img.data[i + 1] ?? 0) +
          0.0722 * (img.data[i + 2] ?? 0);
        raw[at] = toByte(luma);
      }
    }
  }

  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, img.w, false);
  view.setUint32(4, img.h, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = mode === "gray" ? 0 : 6; // grayscale / RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return concat([
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    writeChunk("IHDR", ihdr),
    writeChunk("IDAT", zlibStore(raw)),
    writeChunk("IEND", new Uint8Array(0)),
  ]);
}

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Base64 without `btoa`, so the same code runs in the browser and in Node. */
export function toBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = i + 1 < bytes.length ? bytes[i + 1]! : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2]! : 0;
    const triple = (a << 16) | (b << 8) | c;
    out += BASE64[(triple >>> 18) & 63]! + BASE64[(triple >>> 12) & 63]!;
    out += i + 1 < bytes.length ? BASE64[(triple >>> 6) & 63]! : "=";
    out += i + 2 < bytes.length ? BASE64[triple & 63]! : "=";
  }
  return out;
}

/** A `data:image/png;base64,…` URL for the encoded image. */
export function pngDataUrl(img: Img, mode: PngMode = "rgba"): string {
  return `data:image/png;base64,${toBase64(encodePng(img, mode))}`;
}
