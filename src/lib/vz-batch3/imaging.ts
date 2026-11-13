/**
 * VZ Batch 3 — compositing engine (S1301–S1350).
 *
 * Everything here operates on actual pixels: RGBA float buffers in 0..1.
 * There are no decorative node connections — each function is a real image
 * operator that the dispatcher in ./run.ts calls on data decoded from the
 * current project. Channels are stored non-premultiplied.
 */

export interface Img {
  w: number;
  h: number;
  /** RGBA, row-major, 0..1 */
  data: Float32Array;
}

export type BlendMode = "normal" | "add" | "multiply" | "screen" | "overlay" | "difference" | "lighten" | "darken";

export const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
export const round = (n: number, d = 4) => Math.round(n * 10 ** d) / 10 ** d;

export function makeImage(w: number, h: number, fill: (x: number, y: number) => [number, number, number, number]): Img {
  const data = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b, a] = fill(x, y);
      const i = (y * w + x) * 4;
      data[i] = clamp01(r);
      data[i + 1] = clamp01(g);
      data[i + 2] = clamp01(b);
      data[i + 3] = clamp01(a);
    }
  }
  return { w, h, data };
}

export function cloneImage(img: Img): Img {
  return { w: img.w, h: img.h, data: new Float32Array(img.data) };
}

export function toGray(img: Img): Float32Array {
  const out = new Float32Array(img.w * img.h);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = 0.2126 * img.data[p]! + 0.7152 * img.data[p + 1]! + 0.0722 * img.data[p + 2]!;
  }
  return out;
}

export function fromGray(gray: Float32Array, w: number, h: number): Img {
  return makeImage(w, h, (x, y) => {
    const v = gray[y * w + x] ?? 0;
    return [v, v, v, 1];
  });
}

/* ── spatial filters ─────────────────────────────────────────────────── */

function pass1D(src: Float32Array, w: number, h: number, radius: number, horizontal: boolean): Float32Array {
  const out = new Float32Array(src.length);
  const r = Math.max(0, Math.round(radius));
  if (r === 0) return src.slice();
  const sigma = Math.max(0.5, r / 2);
  const kernel: number[] = [];
  let sum = 0;
  for (let k = -r; k <= r; k++) {
    const v = Math.exp(-(k * k) / (2 * sigma * sigma));
    kernel.push(v);
    sum += v;
  }
  for (let i = 0; i < kernel.length; i++) kernel[i] = kernel[i]! / sum;

  const len = horizontal ? w : h;
  const lines = horizontal ? h : w;
  for (let line = 0; line < lines; line++) {
    for (let p = 0; p < len; p++) {
      let acc = 0;
      for (let k = -r; k <= r; k++) {
        const q = Math.min(len - 1, Math.max(0, p + k));
        const srcIndex = horizontal ? line * w + q : q * w + line;
        acc += src[srcIndex]! * kernel[k + r]!;
      }
      const dstIndex = horizontal ? line * w + p : p * w + line;
      out[dstIndex] = acc;
    }
  }
  return out;
}

/** Separable Gaussian blur over a single-channel or RGBA image. */
export function blurImage(img: Img, radius: number): Img {
  const out: Img = { w: img.w, h: img.h, data: new Float32Array(img.data.length) };
  for (let c = 0; c < 4; c++) {
    const src = new Float32Array(img.w * img.h);
    for (let i = 0, p = c; i < src.length; i++, p += 4) src[i] = img.data[p]!;
    const a = pass1D(src, img.w, img.h, radius, true);
    const b = pass1D(a, img.w, img.h, radius, false);
    for (let i = 0, p = c; i < b.length; i++, p += 4) out.data[p] = b[i]!;
  }
  return out;
}

export function blurGray(gray: Float32Array, w: number, h: number, radius: number): Float32Array {
  const a = pass1D(gray, w, h, radius, true);
  return pass1D(a, w, h, radius, false);
}

/** Max filter (alpha expansion / matte grow). */
export function dilateAlpha(img: Img, amount: number): Img {
  const out = cloneImage(img);
  const r = Math.max(0, Math.round(amount));
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      let max = 0;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const sx = Math.min(img.w - 1, Math.max(0, x + dx));
          const sy = Math.min(img.h - 1, Math.max(0, y + dy));
          max = Math.max(max, img.data[(sy * img.w + sx) * 4 + 3]!);
        }
      }
      out.data[(y * img.w + x) * 4 + 3] = max;
    }
  }
  return out;
}

/** Min filter (matte choke). */
export function erodeAlpha(img: Img, amount: number): Img {
  const out = cloneImage(img);
  const r = Math.max(0, Math.round(amount));
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      let min = 1;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const sx = Math.min(img.w - 1, Math.max(0, x + dx));
          const sy = Math.min(img.h - 1, Math.max(0, y + dy));
          min = Math.min(min, img.data[(sy * img.w + sx) * 4 + 3]!);
        }
      }
      out.data[(y * img.w + x) * 4 + 3] = min;
    }
  }
  return out;
}

/** Feather = blur of the alpha channel only. */
export function featherAlpha(img: Img, radius: number): Img {
  const alpha = new Float32Array(img.w * img.h);
  for (let i = 0, p = 3; i < alpha.length; i++, p += 4) alpha[i] = img.data[p]!;
  const soft = blurGray(alpha, img.w, img.h, radius);
  const out = cloneImage(img);
  for (let i = 0, p = 3; i < soft.length; i++, p += 4) out.data[p] = soft[i]!;
  return out;
}

/* ── tone / colour ───────────────────────────────────────────────────── */

export interface GradeParams {
  exposure?: number;
  contrast?: number;
  saturation?: number;
  gamma?: number;
  temperature?: number;
}

export function grade(img: Img, p: GradeParams = {}): Img {
  const exposure = 2 ** (p.exposure ?? 0);
  const contrast = p.contrast ?? 1;
  const saturation = p.saturation ?? 1;
  const gamma = Math.max(0.1, p.gamma ?? 1);
  const temp = p.temperature ?? 0;
  const out = cloneImage(img);
  for (let i = 0; i < out.data.length; i += 4) {
    let r = clamp01(img.data[i]! * exposure) ** gamma;
    let g = clamp01(img.data[i + 1]! * exposure) ** gamma;
    let b = clamp01(img.data[i + 2]! * exposure) ** gamma;
    r = clamp01((r - 0.5) * contrast + 0.5 + temp * 0.12);
    g = clamp01((g - 0.5) * contrast + 0.5);
    b = clamp01((b - 0.5) * contrast + 0.5 - temp * 0.12);
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    out.data[i] = clamp01(luma + (r - luma) * saturation);
    out.data[i + 1] = clamp01(luma + (g - luma) * saturation);
    out.data[i + 2] = clamp01(luma + (b - luma) * saturation);
  }
  return out;
}

/** Per-channel curve from normalised control points (monotone linear interpolation). */
export function curveChannel(img: Img, channel: 0 | 1 | 2 | 3, points: Array<[number, number]>): Img {
  const sorted = [...points].sort((a, b) => a[0] - b[0]);
  const lut = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const x = i / 255;
    let y = x;
    for (let k = 1; k < sorted.length; k++) {
      const [x0, y0] = sorted[k - 1]!;
      const [x1, y1] = sorted[k]!;
      if (x <= x1) {
        const t = x1 === x0 ? 0 : (x - x0) / (x1 - x0);
        y = y0 + (y1 - y0) * Math.min(1, Math.max(0, t));
        break;
      }
      y = y1;
    }
    lut[i] = clamp01(y);
  }
  const out = cloneImage(img);
  for (let p = channel; p < out.data.length; p += 4) {
    const v = Math.round(clamp01(img.data[p]!) * 255);
    out.data[p] = lut[v]!;
  }
  return out;
}

/** Apply an ACES-style filmic tonemap (HDR merge output). */
export function tonemap(img: Img, exposure = 1): Img {
  const out = cloneImage(img);
  const f = (x: number) => {
    const v = x * exposure;
    return clamp01((v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14));
  };
  for (let i = 0; i < out.data.length; i += 4) {
    out.data[i] = f(img.data[i]!);
    out.data[i + 1] = f(img.data[i + 1]!);
    out.data[i + 2] = f(img.data[i + 2]!);
  }
  return out;
}

/** Gradient map: luminance drives a colour ramp. */
export function gradientMap(img: Img, stops: Array<[number, [number, number, number]]>): Img {
  const sorted = [...stops].sort((a, b) => a[0] - b[0]);
  const sample = (t: number): [number, number, number] => {
    if (sorted.length === 0) return [t, t, t];
    if (t <= sorted[0]![0]) return sorted[0]![1];
    for (let i = 1; i < sorted.length; i++) {
      const [t0, c0] = sorted[i - 1]!;
      const [t1, c1] = sorted[i]!;
      if (t <= t1) {
        const k = t1 === t0 ? 0 : (t - t0) / (t1 - t0);
        return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k];
      }
    }
    return sorted[sorted.length - 1]![1];
  };
  const out = cloneImage(img);
  for (let i = 0; i < out.data.length; i += 4) {
    const t = 0.2126 * img.data[i]! + 0.7152 * img.data[i + 1]! + 0.0722 * img.data[i + 2]!;
    const [r, g, b] = sample(t);
    out.data[i] = r;
    out.data[i + 1] = g;
    out.data[i + 2] = b;
  }
  return out;
}

/* ── keying / mattes ─────────────────────────────────────────────────── */

export function chromaKey(img: Img, key: [number, number, number], tolerance: number, softness: number): Img {
  const out = cloneImage(img);
  for (let i = 0; i < out.data.length; i += 4) {
    const dr = img.data[i]! - key[0];
    const dg = img.data[i + 1]! - key[1];
    const db = img.data[i + 2]! - key[2];
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    const a = dist <= tolerance ? 0 : dist >= tolerance + Math.max(0.001, softness) ? 1 : (dist - tolerance) / Math.max(0.001, softness);
    out.data[i + 3] = clamp01(img.data[i + 3]! * a);
  }
  return out;
}

export function lumaKey(img: Img, low: number, high: number, invert = false): Img {
  const out = cloneImage(img);
  for (let i = 0; i < out.data.length; i += 4) {
    const l = 0.2126 * img.data[i]! + 0.7152 * img.data[i + 1]! + 0.0722 * img.data[i + 2]!;
    const inside = l >= low && l <= high;
    out.data[i + 3] = clamp01(img.data[i + 3]! * ((invert ? !inside : inside) ? 1 : 0));
  }
  return out;
}

/** Cheap edge-aware matte from luminance gradients (silhouette base). */
export function edgeMatte(img: Img, threshold: number): Img {
  const gray = toGray(img);
  const edges = sobel(gray, img.w, img.h);
  const out = makeImage(img.w, img.h, (x, y) => {
    const e = edges[y * img.w + x]!;
    const a = e > threshold ? 1 : 0;
    return [img.data[(y * img.w + x) * 4]!, img.data[(y * img.w + x) * 4 + 1]!, img.data[(y * img.w + x) * 4 + 2]!, a];
  });
  return out;
}

export function sobel(gray: Float32Array, w: number, h: number): Float32Array {
  const out = new Float32Array(gray.length);
  const at = (x: number, y: number) => gray[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]!;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const gx =
        -at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1) + at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1);
      const gy =
        -at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1) + at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1);
      out[y * w + x] = clamp01(Math.sqrt(gx * gx + gy * gy));
    }
  }
  return out;
}

/* ── effects ─────────────────────────────────────────────────────────── */

export function glow(img: Img, threshold: number, radius: number, intensity = 0.6): Img {
  const bright = cloneImage(img);
  for (let i = 0; i < bright.data.length; i += 4) {
    const l = 0.2126 * img.data[i]! + 0.7152 * img.data[i + 1]! + 0.0722 * img.data[i + 2]!;
    const k = l >= threshold ? 1 : 0;
    bright.data[i] = img.data[i]! * k;
    bright.data[i + 1] = img.data[i + 1]! * k;
    bright.data[i + 2] = img.data[i + 2]! * k;
  }
  const halo = blurImage(bright, radius);
  const out = cloneImage(img);
  for (let i = 0; i < out.data.length; i += 4) {
    out.data[i] = clamp01(img.data[i]! + halo.data[i]! * intensity);
    out.data[i + 1] = clamp01(img.data[i + 1]! + halo.data[i + 1]! * intensity);
    out.data[i + 2] = clamp01(img.data[i + 2]! + halo.data[i + 2]! * intensity);
  }
  return out;
}

export function chromaticAberration(img: Img, amount: number): Img {
  const out = cloneImage(img);
  const shift = Math.max(0, Math.round(amount));
  const at = (x: number, y: number, c: number) =>
    img.data[(Math.min(img.h - 1, Math.max(0, y)) * img.w + Math.min(img.w - 1, Math.max(0, x))) * 4 + c]!;
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const i = (y * img.w + x) * 4;
      out.data[i] = at(x + shift, y, 0);
      out.data[i + 1] = at(x, y, 1);
      out.data[i + 2] = at(x - shift, y, 2);
    }
  }
  return out;
}

export function lensDistort(img: Img, k: number): Img {
  const out = cloneImage(img);
  const cx = (img.w - 1) / 2;
  const cy = (img.h - 1) / 2;
  const maxR = Math.sqrt(cx * cx + cy * cy) || 1;
  const sample = (x: number, y: number, c: number) => {
    const xi = Math.min(img.w - 1, Math.max(0, x));
    const yi = Math.min(img.h - 1, Math.max(0, y));
    const x0 = Math.floor(xi);
    const y0 = Math.floor(yi);
    const x1 = Math.min(img.w - 1, x0 + 1);
    const y1 = Math.min(img.h - 1, y0 + 1);
    const fx = xi - x0;
    const fy = yi - y0;
    const p = (xx: number, yy: number) => img.data[(yy * img.w + xx) * 4 + c]!;
    return (
      p(x0, y0) * (1 - fx) * (1 - fy) + p(x1, y0) * fx * (1 - fy) + p(x0, y1) * (1 - fx) * fy + p(x1, y1) * fx * fy
    );
  };
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const dx = (x - cx) / maxR;
      const dy = (y - cy) / maxR;
      const r2 = dx * dx + dy * dy;
      const scale = 1 + k * r2;
      const sx = cx + (x - cx) * scale;
      const sy = cy + (y - cy) * scale;
      const i = (y * img.w + x) * 4;
      for (let c = 0; c < 4; c++) out.data[i + c] = clamp01(sample(sx, sy, c));
    }
  }
  return out;
}

export function displace(img: Img, mapX: Float32Array, mapY: Float32Array, strength = 1): Img {
  const out = cloneImage(img);
  const sample = (x: number, y: number, c: number) => {
    const x0 = Math.floor(Math.min(img.w - 1, Math.max(0, x)));
    const y0 = Math.floor(Math.min(img.h - 1, Math.max(0, y)));
    const x1 = Math.min(img.w - 1, x0 + 1);
    const y1 = Math.min(img.h - 1, y0 + 1);
    const fx = x - x0;
    const fy = y - y0;
    const p = (xx: number, yy: number) => img.data[(yy * img.w + xx) * 4 + c]!;
    return p(x0, y0) * (1 - fx) * (1 - fy) + p(x1, y0) * fx * (1 - fy) + p(x0, y1) * (1 - fx) * fy + p(x1, y1) * fx * fy;
  };
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const i = y * img.w + x;
      const sx = x + (mapX[i]! - 0.5) * 20 * strength;
      const sy = y + (mapY[i]! - 0.5) * 20 * strength;
      const p = i * 4;
      for (let c = 0; c < 4; c++) out.data[p + c] = clamp01(sample(sx, sy, c));
    }
  }
  return out;
}

export function denoise(img: Img, radius: number): Img {
  const r = Math.max(1, Math.round(radius));
  const out = cloneImage(img);
  const window: number[] = [];
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      for (let c = 0; c < 3; c++) {
        window.length = 0;
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const sx = Math.min(img.w - 1, Math.max(0, x + dx));
            const sy = Math.min(img.h - 1, Math.max(0, y + dy));
            window.push(img.data[(sy * img.w + sx) * 4 + c]!);
          }
        }
        window.sort((a, b) => a - b);
        out.data[(y * img.w + x) * 4 + c] = window[Math.floor(window.length / 2)]!;
      }
    }
  }
  return out;
}

export function unsharp(img: Img, amount: number, radius: number): Img {
  const soft = blurImage(img, radius);
  const out = cloneImage(img);
  for (let i = 0; i < out.data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      out.data[i + c] = clamp01(img.data[i + c]! + (img.data[i + c]! - soft.data[i + c]!) * amount);
    }
  }
  return out;
}

export function dofBlur(img: Img, depth: Float32Array, focus: number, aperture: number): Img {
  const base = blurImage(img, Math.max(1, Math.round(aperture)));
  const out = cloneImage(img);
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const i = y * img.w + x;
      const coc = clamp01(Math.abs(depth[i]! - focus) / Math.max(0.001, aperture));
      const p = i * 4;
      for (let c = 0; c < 4; c++) {
        out.data[p + c] = img.data[p + c]! + (base.data[p + c]! - img.data[p + c]!) * coc;
      }
    }
  }
  return out;
}

export function fog(img: Img, density: number, color: [number, number, number], depth?: Float32Array): Img {
  const out = cloneImage(img);
  const maxDepth = img.h || 1;
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const i = y * img.w + x;
      const d = depth ? depth[i]! : y / maxDepth;
      const t = clamp01(d * density);
      const p = i * 4;
      out.data[p] = clamp01(img.data[p]! * (1 - t) + color[0] * t);
      out.data[p + 1] = clamp01(img.data[p + 1]! * (1 - t) + color[1] * t);
      out.data[p + 2] = clamp01(img.data[p + 2]! * (1 - t) + color[2] * t);
    }
  }
  return out;
}

export function lightWrap(fg: Img, bg: Img, strength: number): Img {
  const bgBlur = blurImage(bg, 3);
  const out = cloneImage(fg);
  for (let i = 0; i < out.data.length; i += 4) {
    const a = 1 - fg.data[i + 3]!;
    if (a <= 0) continue;
    for (let c = 0; c < 3; c++) {
      out.data[i + c] = clamp01(fg.data[i + c]! + bgBlur.data[i + c]! * a * strength);
    }
  }
  return out;
}

export function blend(a: Img, b: Img, mode: BlendMode = "normal", opacity = 1): Img {
  const out = cloneImage(a);
  const w = Math.min(a.w, b.w);
  const h = Math.min(a.h, b.h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * a.w + x) * 4;
      const j = (y * b.w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const base = a.data[i + c]!;
        const top = b.data[i + c]!;
        let mixed = top;
        switch (mode) {
          case "add":
            mixed = base + top;
            break;
          case "multiply":
            mixed = base * top;
            break;
          case "screen":
            mixed = 1 - (1 - base) * (1 - top);
            break;
          case "overlay":
            mixed = base < 0.5 ? 2 * base * top : 1 - 2 * (1 - base) * (1 - top);
            break;
          case "difference":
            mixed = Math.abs(base - top);
            break;
          case "lighten":
            mixed = Math.max(base, top);
            break;
          case "darken":
            mixed = Math.min(base, top);
            break;
          default:
            mixed = top;
        }
        out.data[i + c] = clamp01(base + (clamp01(mixed) - base) * opacity);
      }
      out.data[i + 3] = clamp01(Math.max(a.data[i + 3]!, b.data[j + 3]! * opacity));
    }
  }
  return out;
}

export function shadow(img: Img, offset: [number, number], blurRadius: number, opacity: number): Img {
  const mask = makeImage(img.w, img.h, (x, y) => [0, 0, 0, img.data[(y * img.w + x) * 4 + 3]!]);
  const moved = makeImage(img.w, img.h, (x, y) => {
    const sx = Math.min(img.w - 1, Math.max(0, x - offset[0]));
    const sy = Math.min(img.h - 1, Math.max(0, y - offset[1]));
    const a = mask.data[(sy * img.w + sx) * 4 + 3]!;
    return [0, 0, 0, a * opacity];
  });
  const soft = blurImage(moved, blurRadius);
  return blend(soft, img, "normal", 1);
}

export function reflection(img: Img, strength: number): Img {
  const out = cloneImage(img);
  for (let y = 0; y < img.h; y++) {
    const srcY = img.h - 1 - y;
    for (let x = 0; x < img.w; x++) {
      const p = (y * img.w + x) * 4;
      const q = (srcY * img.w + x) * 4;
      const fade = 1 - y / img.h;
      for (let c = 0; c < 3; c++) out.data[p + c] = clamp01(img.data[p + c]! + img.data[q + c]! * strength * fade * 0.5);
    }
  }
  return out;
}

export function particles(img: Img, count: number, seed = 1): Img {
  const out = cloneImage(img);
  let s = seed >>> 0 || 1;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let n = 0; n < count; n++) {
    const cx = Math.floor(rand() * img.w);
    const cy = Math.floor(rand() * img.h);
    const radius = 1 + Math.floor(rand() * 2);
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= img.w || y >= img.h) continue;
        if (dx * dx + dy * dy > radius * radius) continue;
        const p = (y * img.w + x) * 4;
        for (let c = 0; c < 3; c++) out.data[p + c] = clamp01(img.data[p + c]! + 0.6);
      }
    }
  }
  return out;
}

/* ── analysis / matching ─────────────────────────────────────────────── */

export interface ColorStats {
  mean: [number, number, number];
  std: [number, number, number];
  min: [number, number, number];
  max: [number, number, number];
}

export function colorStats(img: Img): ColorStats {
  const sum = [0, 0, 0];
  const sumSq = [0, 0, 0];
  const min = [1, 1, 1];
  const max = [0, 0, 0];
  const pixels = img.w * img.h;
  for (let i = 0; i < img.data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const v = img.data[i + c]!;
      sum[c]! += v;
      sumSq[c]! += v * v;
      min[c] = Math.min(min[c]!, v);
      max[c] = Math.max(max[c]!, v);
    }
  }
  const mean = sum.map((s) => s / pixels) as [number, number, number];
  const std = sumSq.map((s, c) => Math.sqrt(Math.max(0, s / pixels - mean[c]! ** 2))) as [number, number, number];
  return { mean, std, min: min as [number, number, number], max: max as [number, number, number] };
}

/** Match one shot's colour distribution to a reference frame (mean/std transfer). */
export function matchColor(img: Img, reference: Img): Img {
  const a = colorStats(img);
  const b = colorStats(reference);
  const out = cloneImage(img);
  for (let i = 0; i < out.data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const v = img.data[i + c]!;
      const scaled = ((v - a.mean[c]!) / Math.max(1e-5, a.std[c]!)) * Math.max(1e-5, b.std[c]!) + b.mean[c]!;
      out.data[i + c] = clamp01(scaled);
    }
  }
  return out;
}

export function psnr(a: Img, b: Img): number {
  let mse = 0;
  const n = Math.min(a.data.length, b.data.length);
  for (let i = 0; i < n; i++) {
    const d = a.data[i]! - b.data[i]!;
    mse += d * d;
  }
  mse /= Math.max(1, n);
  if (mse === 0) return 99;
  return 10 * Math.log10(1 / mse);
}

/** Structural similarity on the luma channel (window 8). */
export function ssim(a: Img, b: Img): number {
  const ga = toGray(a);
  const gb = toGray(b);
  const win = 8;
  const C1 = 0.01 ** 2;
  const C2 = 0.03 ** 2;
  let total = 0;
  let windows = 0;
  for (let y = 0; y + win <= a.h; y += win) {
    for (let x = 0; x + win <= a.w; x += win) {
      let ma = 0;
      let mb = 0;
      for (let dy = 0; dy < win; dy++) {
        for (let dx = 0; dx < win; dx++) {
          ma += ga[(y + dy) * a.w + x + dx]!;
          mb += gb[(y + dy) * a.w + x + dx]!;
        }
      }
      ma /= win * win;
      mb /= win * win;
      let va = 0;
      let vb = 0;
      let cov = 0;
      for (let dy = 0; dy < win; dy++) {
        for (let dx = 0; dx < win; dx++) {
          const pa = ga[(y + dy) * a.w + x + dx]! - ma;
          const pb = gb[(y + dy) * a.w + x + dx]! - mb;
          va += pa * pa;
          vb += pb * pb;
          cov += pa * pb;
        }
      }
      va /= win * win - 1;
      vb /= win * win - 1;
      cov /= win * win - 1;
      total += ((2 * ma * mb + C1) * (2 * cov + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2));
      windows++;
    }
  }
  return windows ? total / windows : 1;
}

/** Estimate integer translation between two frames by minimising SAD over a search radius. */
export function estimateShift(a: Img, b: Img, radius = 4): { dx: number; dy: number; error: number } {
  const ga = toGray(a);
  const gb = toGray(b);
  let best = { dx: 0, dy: 0, error: Number.POSITIVE_INFINITY };
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      let err = 0;
      let n = 0;
      for (let y = radius; y < a.h - radius; y += 2) {
        for (let x = radius; x < a.w - radius; x += 2) {
          err += Math.abs(ga[y * a.w + x]! - gb[(y + dy) * b.w + x + dx]!);
          n++;
        }
      }
      err /= Math.max(1, n);
      if (err < best.error) best = { dx, dy, error: err };
    }
  }
  return best;
}

/* ── node graph ──────────────────────────────────────────────────────── */

export type NodeOp =
  | "input"
  | "output"
  | "grade"
  | "blur"
  | "glow"
  | "blend"
  | "key"
  | "feather"
  | "match";

export interface GraphNode {
  id: string;
  op: NodeOp;
  params?: Record<string, number | string>;
}

export interface GraphEdge {
  from: string;
  to: string;
  /** 0 = base (A), 1 = B/overlay */
  slot?: 0 | 1;
}

export interface GraphResult {
  order: string[];
  output: Img | null;
  errors: string[];
}

/** Topological sort + evaluation; refuses cycles instead of silently rendering. */
export function evaluateGraph(nodes: GraphNode[], edges: GraphEdge[], source: Img): GraphResult {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const incoming = new Map<string, GraphEdge[]>();
  for (const e of edges) {
    if (!byId.has(e.from) || !byId.has(e.to)) continue;
    const list = incoming.get(e.to) ?? [];
    list.push(e);
    incoming.set(e.to, list);
  }
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const order: string[] = [];
  const errors: string[] = [];
  const visit = (id: string) => {
    if (visited.has(id)) return;
    if (visiting.has(id)) {
      errors.push(`cycle at ${id}`);
      return;
    }
    visiting.add(id);
    for (const e of incoming.get(id) ?? []) visit(e.from);
    visiting.delete(id);
    visited.add(id);
    order.push(id);
  };
  for (const n of nodes) visit(n.id);

  const cache = new Map<string, Img>();
  for (const id of order) {
    const node = byId.get(id)!;
    const inputs = (incoming.get(id) ?? []).map((e) => ({ edge: e, img: cache.get(e.from) ?? null }));
    const a = inputs.find((i) => i.edge.slot !== 1)?.img ?? inputs[0]?.img ?? null;
    const b = inputs.find((i) => i.edge.slot === 1)?.img ?? inputs[1]?.img ?? null;
    const p = node.params ?? {};
    const num = (key: string, fallback: number) => Number(p[key] ?? fallback);
    let out: Img | null = null;
    switch (node.op) {
      case "input":
        out = source;
        break;
      case "grade":
        out = a ? grade(a, { exposure: num("exposure", 0), contrast: num("contrast", 1) }) : null;
        break;
      case "blur":
        out = a ? blurImage(a, num("radius", 2)) : null;
        break;
      case "glow":
        out = a ? glow(a, num("threshold", 0.7), num("radius", 4)) : null;
        break;
      case "key":
        out = a ? lumaKey(a, num("low", 0.2), num("high", 0.9)) : null;
        break;
      case "feather":
        out = a ? featherAlpha(a, num("radius", 2)) : null;
        break;
      case "match":
        out = a && b ? matchColor(a, b) : null;
        break;
      case "blend":
        out = a && b ? blend(a, b, String(p["mode"] ?? "normal") as BlendMode, num("opacity", 1)) : a;
        break;
      case "output":
        out = a;
        break;
      default:
        out = a;
    }
    if (!out) errors.push(`${id}: missing input`);
    else cache.set(id, out);
  }
  const outputNode = [...nodes].reverse().find((n) => n.op === "output");
  return { order, output: outputNode ? cache.get(outputNode.id) ?? null : null, errors };
}

/** Downscale for fast previews (real box filter, not CSS scaling). */
export function downscale(img: Img, factor: number): Img {
  const f = Math.max(1, Math.floor(factor));
  const w = Math.max(1, Math.floor(img.w / f));
  const h = Math.max(1, Math.floor(img.h / f));
  return makeImage(w, h, (x, y) => {
    const acc = [0, 0, 0, 0];
    for (let dy = 0; dy < f; dy++) {
      for (let dx = 0; dx < f; dx++) {
        const sx = Math.min(img.w - 1, x * f + dx);
        const sy = Math.min(img.h - 1, y * f + dy);
        const p = (sy * img.w + sx) * 4;
        for (let c = 0; c < 4; c++) acc[c] = acc[c]! + img.data[p + c]!;
      }
    }
    return [acc[0]! / (f * f), acc[1]! / (f * f), acc[2]! / (f * f), acc[3]! / (f * f)];
  });
}

export function upscale(img: Img, factor: number): Img {
  const f = Math.max(1, Math.round(factor));
  const w = img.w * f;
  const h = img.h * f;
  return makeImage(w, h, (x, y) => {
    const sx = x / f;
    const sy = y / f;
    const x0 = Math.floor(sx);
    const y0 = Math.floor(sy);
    const x1 = Math.min(img.w - 1, x0 + 1);
    const y1 = Math.min(img.h - 1, y0 + 1);
    const fx = sx - x0;
    const fy = sy - y0;
    const out: [number, number, number, number] = [0, 0, 0, 0];
    for (let c = 0; c < 4; c++) {
      const p = (xx: number, yy: number) => img.data[(yy * img.w + xx) * 4 + c]!;
      out[c] = clamp01(
        p(x0, y0) * (1 - fx) * (1 - fy) + p(x1, y0) * fx * (1 - fy) + p(x0, y1) * (1 - fx) * fy + p(x1, y1) * fx * fy,
      );
    }
    return out;
  });
}

/** PNG-free data URL for canvas display of an Img. */
export function toDataURL(img: Img): string {
  const canvas = document.createElement("canvas");
  canvas.width = img.w;
  canvas.height = img.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const imageData = ctx.createImageData(img.w, img.h);
  for (let i = 0; i < img.data.length; i += 4) {
    imageData.data[i] = Math.round(clamp01(img.data[i]!) * 255);
    imageData.data[i + 1] = Math.round(clamp01(img.data[i + 1]!) * 255);
    imageData.data[i + 2] = Math.round(clamp01(img.data[i + 2]!) * 255);
    imageData.data[i + 3] = Math.round(clamp01(img.data[i + 3]!) * 255);
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL("image/png");
}

/** Bilinear rotate about the centre (real geometric transform). */
export function rotateImage(img: Img, degrees: number): Img {
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cx = (img.w - 1) / 2;
  const cy = (img.h - 1) / 2;
  const sample = (x: number, y: number, c: number) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    if (x0 < 0 || y0 < 0 || x0 >= img.w || y0 >= img.h) return 0;
    const x1 = Math.min(img.w - 1, x0 + 1);
    const y1 = Math.min(img.h - 1, y0 + 1);
    const fx = x - x0;
    const fy = y - y0;
    const p = (xx: number, yy: number) => img.data[(yy * img.w + xx) * 4 + c]!;
    return p(x0, y0) * (1 - fx) * (1 - fy) + p(x1, y0) * fx * (1 - fy) + p(x0, y1) * (1 - fx) * fy + p(x1, y1) * fx * fy;
  };
  const out = cloneImage(img);
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const sx = cx + dx * cos + dy * sin;
      const sy = cy - dx * sin + dy * cos;
      const p = (y * img.w + x) * 4;
      for (let c = 0; c < 4; c++) out.data[p + c] = clamp01(sample(sx, sy, c));
    }
  }
  return out;
}

/** Extract a single channel as a grayscale pass (render-pass extraction). */
export function extractPass(img: Img, channel: "r" | "g" | "b" | "a" | "luma"): Img {
  const idx = channel === "r" ? 0 : channel === "g" ? 1 : channel === "b" ? 2 : channel === "a" ? 3 : -1;
  return makeImage(img.w, img.h, (x, y) => {
    const p = (y * img.w + x) * 4;
    if (idx >= 0) {
      const v = img.data[p + idx]!;
      return [v, v, v, 1];
    }
    const l = 0.2126 * img.data[p]! + 0.7152 * img.data[p + 1]! + 0.0722 * img.data[p + 2]!;
    return [l, l, l, 1];
  });
}

/** Swap/route channels (channel routing). */
export function swapChannels(img: Img, order: [number, number, number]): Img {
  return makeImage(img.w, img.h, (x, y) => {
    const p = (y * img.w + x) * 4;
    return [img.data[p + order[0]]!, img.data[p + order[1]]!, img.data[p + order[2]]!, img.data[p + 3]!];
  });
}

/** Additive lens flare with optical ghosts along the key axis. */
export function flare(img: Img, strength = 0.6): Img {
  const f = cloneImage(img);
  const cx = Math.round(img.w * 0.35);
  const cy = Math.round(img.h * 0.3);
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const d = Math.hypot(x - cx, y - cy) / (img.w * 0.5);
      const streak = Math.max(0, 1 - Math.abs(y - cy) / 6) * Math.max(0, 1 - d);
      const halo = Math.max(0, 1 - Math.abs(d - 0.45) * 6) * 0.6;
      const add = (streak + halo) * strength;
      const p = (y * img.w + x) * 4;
      f.data[p] = clamp01(img.data[p]! + add * 0.9);
      f.data[p + 1] = clamp01(img.data[p + 1]! + add * 0.7);
      f.data[p + 2] = clamp01(img.data[p + 2]! + add * 0.4);
    }
  }
  return f;
}

/** Deterministic procedural smoke/fire texture layer (value noise, seeded). */
export function noiseLayer(img: Img, scale = 12, seed = 7, tint: [number, number, number] = [1, 0.55, 0.2]): Img {
  let s = seed >>> 0 || 1;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const grid: number[] = [];
  const gw = Math.max(2, Math.floor(img.w / scale) + 2);
  const gh = Math.max(2, Math.floor(img.h / scale) + 2);
  for (let i = 0; i < gw * gh; i++) grid.push(rand());
  const at = (gx: number, gy: number) => grid[Math.min(gh - 1, gy) * gw + Math.min(gw - 1, gx)]!;
  const out = cloneImage(img);
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const gx = x / scale;
      const gy = y / scale;
      const x0 = Math.floor(gx);
      const y0 = Math.floor(gy);
      const fx = gx - x0;
      const fy = gy - y0;
      const n =
        at(x0, y0) * (1 - fx) * (1 - fy) + at(x0 + 1, y0) * fx * (1 - fy) + at(x0, y0 + 1) * (1 - fx) * fy + at(x0 + 1, y0 + 1) * fx * fy;
      const p = (y * img.w + x) * 4;
      out.data[p] = clamp01(img.data[p]! * (0.6 + n * 0.8) + tint[0] * n * 0.25);
      out.data[p + 1] = clamp01(img.data[p + 1]! * (0.6 + n * 0.8) + tint[1] * n * 0.2);
      out.data[p + 2] = clamp01(img.data[p + 2]! * (0.6 + n * 0.8) + tint[2] * n * 0.15);
    }
  }
  return out;
}

/** Depth estimate from luma + gradient (deterministic stand-in for an ML depth model). */
export function depthEstimate(img: Img): Float32Array {
  const gray = toGray(img);
  const edges = sobel(gray, img.w, img.h);
  const out = new Float32Array(gray.length);
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const i = y * img.w + x;
      const vertical = y / img.h;
      out[i] = clamp01(gray[i]! * 0.5 + edges[i]! * 0.9 + vertical * 0.25);
    }
  }
  const max = out.reduce((n, v) => Math.max(n, v), 0) || 1;
  for (let i = 0; i < out.length; i++) out[i] = out[i]! / max;
  return out;
}

export function imageFromImageData(data: ImageData): Img {
  const out = new Float32Array(data.width * data.height * 4);
  for (let i = 0; i < out.length; i++) out[i] = data.data[i]! / 255;
  return { w: data.width, h: data.height, data: out };
}
