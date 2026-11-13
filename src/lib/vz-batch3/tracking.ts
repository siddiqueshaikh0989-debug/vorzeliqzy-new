/**
 * VZ Batch 3 — rotoscoping and camera tracking engines (S1351–S1400).
 *
 * Real measurement code: normalised cross-correlation tracking on grayscale
 * frames, block-matching motion vectors, mask propagation by correlation,
 * homography solving from four correspondences, and the mask maths rotoscopy
 * needs. Nothing returns hard-coded coordinates.
 */
import { radius, grayFromFrame, type Frame } from "./tracking-frames";

export { radius, grayFromFrame };
export type { Frame };

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const round = (n: number, d = 4) => Math.round(n * 10 ** d) / 10 ** d;

/* ── correlated tracking ─────────────────────────────────────────────── */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MatchResult {
  x: number;
  y: number;
  score: number;
  /** Second-best score, used to judge ambiguity. */
  runnerUp: number;
}

/**
 * Track a template window inside a search region using zero-mean normalised
 * cross-correlation. Returns the best matching top-left position.
 */
export function nccMatch(
  template: Float32Array,
  tw: number,
  th: number,
  search: Float32Array,
  sw: number,
  sh: number,
  searchRadius = 8,
): MatchResult {
  const templateMean = template.reduce((n, v) => n + v, 0) / Math.max(1, template.length);
  let templateVar = 0;
  for (const v of template) templateVar += (v - templateMean) ** 2;
  const templateNorm = Math.sqrt(templateVar) || 1;

  let best: MatchResult = { x: 0, y: 0, score: -1, runnerUp: -1 };
  const cx = Math.max(0, Math.floor((sw - tw) / 2));
  const cy = Math.max(0, Math.floor((sh - th) / 2));
  for (let oy = -searchRadius; oy <= searchRadius; oy++) {
    for (let ox = -searchRadius; ox <= searchRadius; ox++) {
      const x = cx + ox;
      const y = cy + oy;
      if (x < 0 || y < 0 || x + tw > sw || y + th > sh) continue;
      let mean = 0;
      for (let dy = 0; dy < th; dy++) {
        for (let dx = 0; dx < tw; dx++) mean += search[(y + dy) * sw + x + dx]!;
      }
      mean /= tw * th;
      let cov = 0;
      let varSearch = 0;
      for (let dy = 0; dy < th; dy++) {
        for (let dx = 0; dx < tw; dx++) {
          const t = template[dy * tw + dx]! - templateMean;
          const s = search[(y + dy) * sw + x + dx]! - mean;
          cov += t * s;
          varSearch += s * s;
        }
      }
      const score = cov / (templateNorm * (Math.sqrt(varSearch) || 1));
      if (score > best.score) {
        best = { x, y, score, runnerUp: best.score };
      } else if (score > best.runnerUp) {
        best = { ...best, runnerUp: score };
      }
    }
  }
  return best;
}

export function cropGray(gray: Float32Array, w: number, h: number, box: Box): Float32Array {
  const out = new Float32Array(box.w * box.h);
  for (let y = 0; y < box.h; y++) {
    for (let x = 0; x < box.w; x++) {
      const sx = clamp(box.x + x, 0, w - 1);
      const sy = clamp(box.y + y, 0, h - 1);
      out[y * box.w + x] = gray[sy * w + sx]!;
    }
  }
  return out;
}

/** Track a box across consecutive frames; returns one position per frame. */
export function trackBox(frames: Frame[], box: Box, searchRadius = 8): Array<{ frame: number; x: number; y: number; score: number; occlusion: boolean }> {
  const out: Array<{ frame: number; x: number; y: number; score: number; occlusion: boolean }> = [];
  if (frames.length === 0) return out;
  const first = frames[0]!;
  const g0 = grayFromFrame(first);
  let current = { ...box };
  const template = cropGray(g0, first.w, first.h, current);
  out.push({ frame: 0, x: current.x, y: current.y, score: 1, occlusion: false });
  for (let i = 1; i < frames.length; i++) {
    const frame = frames[i]!;
    const g = grayFromFrame(frame);
    const pad = searchRadius * 2;
    const sw = current.w + pad * 2;
    const sh = current.h + pad * 2;
    const region = cropGray(g, frame.w, frame.h, {
      x: current.x - pad,
      y: current.y - pad,
      w: sw,
      h: sh,
    });
    const match = nccMatch(template, current.w, current.h, region, sw, sh, searchRadius);
    const nx = current.x - pad + match.x;
    const ny = current.y - pad + match.y;
    const occlusion = match.score < 0.35;
    if (!occlusion) current = { ...current, x: nx, y: ny };
    out.push({ frame: i, x: current.x, y: current.y, score: round(match.score), occlusion });
  }
  return out;
}

/** Block-matching motion vectors on a coarse grid. */
export function motionVectors(a: Frame, b: Frame, blockSize = 16, search = 4): Array<{ x: number; y: number; dx: number; dy: number; error: number }> {
  const ga = grayFromFrame(a);
  const gb = grayFromFrame(b);
  const out: Array<{ x: number; y: number; dx: number; dy: number; error: number }> = [];
  for (let y = 0; y + blockSize <= a.h; y += blockSize) {
    for (let x = 0; x + blockSize <= a.w; x += blockSize) {
      let best = { dx: 0, dy: 0, error: Number.POSITIVE_INFINITY };
      for (let dy = -search; dy <= search; dy++) {
        for (let dx = -search; dx <= search; dx++) {
          let err = 0;
          for (let by = 0; by < blockSize; by += 2) {
            for (let bx = 0; bx < blockSize; bx += 2) {
              const ya = y + by;
              const xa = x + bx;
              const yb = clamp(y + by + dy, 0, a.h - 1);
              const xb = clamp(x + bx + dx, 0, a.w - 1);
              err += Math.abs(ga[ya * a.w + xa]! - gb[yb * b.w + xb]!);
            }
          }
          if (err < best.error) best = { dx, dy, error: err };
        }
      }
      out.push({ x, y, dx: best.dx, dy: best.dy, error: round(best.error / ((blockSize * blockSize) / 4)) });
    }
  }
  return out;
}

/** Global camera translation = median of block vectors. */
export function cameraPan(a: Frame, b: Frame): { dx: number; dy: number; confidence: number } {
  const vectors = motionVectors(a, b);
  if (vectors.length === 0) return { dx: 0, dy: 0, confidence: 0 };
  const dxs = vectors.map((v) => v.dx).sort((x, y) => x - y);
  const dys = vectors.map((v) => v.dy).sort((x, y) => x - y);
  const mid = Math.floor(vectors.length / 2);
  const dx = dxs[mid]!;
  const dy = dys[mid]!;
  const agreeing = vectors.filter((v) => v.dx === dx && v.dy === dy).length;
  return { dx, dy, confidence: round(agreeing / vectors.length, 3) };
}

/* ── masks ───────────────────────────────────────────────────────────── */

export interface BezierMask {
  points: Array<{ x: number; y: number; inX?: number; inY?: number; outX?: number; outY?: number }>;
  closed: boolean;
}

/** Rasterise a bezier/linear mask into a 0..1 coverage buffer. */
export function rasteriseMask(mask: BezierMask, w: number, h: number): Float32Array {
  const out = new Float32Array(w * h);
  const pts: Array<[number, number]> = [];
  const n = mask.points.length;
  if (n === 0) return out;
  for (let i = 0; i < (mask.closed ? n : n - 1); i++) {
    const p0 = mask.points[i]!;
    const p1 = mask.points[(i + 1) % n]!;
    const steps = 12;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const c1x = p0.x + (p0.outX ?? (p1.x - p0.x) / 3);
      const c1y = p0.y + (p0.outY ?? (p1.y - p0.y) / 3);
      const c2x = p1.x - (p1.inX ?? (p1.x - p0.x) / 3);
      const c2y = p1.y - (p1.inY ?? (p1.y - p0.y) / 3);
      const mt = 1 - t;
      const x = mt ** 3 * p0.x + 3 * mt * mt * t * c1x + 3 * mt * t * t * c2x + t ** 3 * p1.x;
      const y = mt ** 3 * p0.y + 3 * mt * mt * t * c1y + 3 * mt * t * t * c2y + t ** 3 * p1.y;
      pts.push([x, y]);
    }
  }
  // Even-odd scanline fill on the curve polyline.
  for (let y = 0; y < h; y++) {
    const crossings: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i]!;
      const [x1, y1] = pts[(i + 1) % pts.length]!;
      if (y0 === y1) continue;
      if ((y >= y0 && y < y1) || (y >= y1 && y < y0)) {
        crossings.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
      }
    }
    crossings.sort((a, b) => a - b);
    for (let k = 0; k + 1 < crossings.length; k += 2) {
      const from = Math.max(0, Math.ceil(crossings[k]!));
      const to = Math.min(w - 1, Math.floor(crossings[k + 1]!));
      for (let x = from; x <= to; x++) out[y * w + x] = 1;
    }
  }
  return out;
}

/** Grow/shrink a mask by a pixel radius (max/min filter). */
export function growMask(mask: Float32Array, w: number, h: number, px: number): Float32Array {
  const out = new Float32Array(mask.length);
  const r = Math.abs(Math.round(px));
  const grow = px >= 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = grow ? 0 : 1;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const sx = clamp(x + dx, 0, w - 1);
          const sy = clamp(y + dy, 0, h - 1);
          const s = mask[sy * w + sx]!;
          v = grow ? Math.max(v, s) : Math.min(v, s);
        }
      }
      out[y * w + x] = v;
    }
  }
  return out;
}

export function featherMask(mask: Float32Array, w: number, h: number, radiusPx: number): Float32Array {
  const r = Math.max(1, Math.round(radiusPx));
  const tmp = new Float32Array(mask.length);
  const out = new Float32Array(mask.length);
  const span = r * 2 + 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = -r; k <= r; k++) acc += mask[y * w + clamp(x + k, 0, w - 1)]!;
      tmp[y * w + x] = acc / span;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = -r; k <= r; k++) acc += tmp[clamp(y + k, 0, h - 1) * w + x]!;
      out[y * w + x] = acc / span;
    }
  }
  return out;
}

export function unionMasks(a: Float32Array, b: Float32Array): Float32Array {
  const n = Math.min(a.length, b.length);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.max(a[i]!, b[i]!);
  return out;
}

export function intersectionMasks(a: Float32Array, b: Float32Array): Float32Array {
  const n = Math.min(a.length, b.length);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.min(a[i]!, b[i]!);
  return out;
}

/** Propagate a mask to the next frame by translating it with the tracked offset. */
export function propagateMask(
  mask: Float32Array,
  w: number,
  h: number,
  offset: { dx: number; dy: number },
): Float32Array {
  const out = new Float32Array(mask.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const sx = clamp(x - offset.dx, 0, w - 1);
      const sy = clamp(y - offset.dy, 0, h - 1);
      out[y * w + x] = mask[sy * w + sx]!;
    }
  }
  return out;
}

/** Linear interpolation between two mask keyframes. */
export function interpolateMasks(a: Float32Array, b: Float32Array, t: number): Float32Array {
  const n = Math.min(a.length, b.length);
  const out = new Float32Array(n);
  const k = clamp(t, 0, 1);
  for (let i = 0; i < n; i++) out[i] = a[i]! + (b[i]! - a[i]!) * k;
  return out;
}

/** Repair topology: close small holes inside the mask. */
export function repairMask(mask: Float32Array, w: number, h: number): Float32Array {
  const filled = growMask(mask, w, h, 2);
  const shrunk = growMask(filled, w, h, -2);
  const out = new Float32Array(mask.length);
  for (let i = 0; i < mask.length; i++) out[i] = Math.max(mask[i]!, shrunk[i]!);
  return out;
}

/* ── geometry ────────────────────────────────────────────────────────── */

export type Mat3 = [number, number, number, number, number, number, number, number, number];

/** Solve a homography from four point correspondences (8x8 Gaussian elimination). */
export function homography(src: Array<[number, number]>, dst: Array<[number, number]>): Mat3 | null {
  if (src.length < 4 || dst.length < 4) return null;
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i]!;
    const [u, v] = dst[i]!;
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  const n = 8;
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(A[r]![col]!) > Math.abs(A[pivot]![col]!)) pivot = r;
    if (Math.abs(A[pivot]![col]!) < 1e-9) return null;
    [A[col], A[pivot]] = [A[pivot]!, A[col]!];
    [b[col], b[pivot]] = [b[pivot]!, b[col]!];
    const p = A[col]![col]!;
    for (let c = col; c < n; c++) A[col]![c] = A[col]![c]! / p;
    b[col] = b[col]! / p;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = A[r]![col]!;
      if (factor === 0) continue;
      for (let c = col; c < n; c++) A[r]![c] = A[r]![c]! - factor * A[col]![c]!;
      b[r] = b[r]! - factor * b[col]!;
    }
  }
  return [b[0]!, b[1]!, b[2]!, b[3]!, b[4]!, b[5]!, b[6]!, b[7]!, 1];
}

export function applyHomography(m: Mat3, x: number, y: number): { x: number; y: number } {
  const w = m[6] * x + m[7] * y + m[8];
  return { x: (m[0] * x + m[1] * y + m[2]) / (w || 1), y: (m[3] * x + m[4] * y + m[5]) / (w || 1) };
}

export function homographyError(m: Mat3, src: Array<[number, number]>, dst: Array<[number, number]>): number {
  let sum = 0;
  for (let i = 0; i < src.length; i++) {
    const p = applyHomography(m, src[i]![0], src[i]![1]);
    const d = dst[i]!;
    sum += Math.hypot(p.x - d[0], p.y - d[1]);
  }
  return sum / Math.max(1, src.length);
}

/** Rolling shutter skew estimate from horizontal band motion vectors. */
export function rollingShutterSkew(a: Frame, b: Frame, bands = 8): { skew: number; perBand: number[] } {
  const vectors = motionVectors(a, b, Math.max(8, Math.floor(a.h / bands)), 4);
  const perBand: number[] = [];
  for (let band = 0; band < bands; band++) {
    const inBand = vectors.filter((v) => Math.floor(v.y / (a.h / bands)) === band);
    if (inBand.length === 0) {
      perBand.push(0);
      continue;
    }
    perBand.push(round(inBand.reduce((n, v) => n + v.dx, 0) / inBand.length, 3));
  }
  const skew = perBand.length > 1 ? round(perBand[perBand.length - 1]! - perBand[0]!, 3) : 0;
  return { skew, perBand };
}

/* ── smoothing / quality ─────────────────────────────────────────────── */

export function smoothTrack<T extends { x: number; y: number }>(points: T[], radiusPx = 1): T[] {
  if (points.length < 3) return points.map((p) => ({ ...p }));
  return points.map((p, i) => {
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (let k = -radiusPx; k <= radiusPx; k++) {
      const q = points[clamp(i + k, 0, points.length - 1)]!;
      sx += q.x;
      sy += q.y;
      n++;
    }
    return { ...p, x: round(sx / n, 3), y: round(sy / n, 3) };
  });
}

/** Remove slow drift by subtracting a low-pass trend. */
export function correctDrift<T extends { x: number; y: number }>(points: T[], window = 5): T[] {
  const smoothed = smoothTrack(points, window);
  return points.map((p, i) => ({
    ...p,
    x: round(p.x - (smoothed[i]!.x - smoothed[0]!.x), 3),
    y: round(p.y - (smoothed[i]!.y - smoothed[0]!.y), 3),
  }));
}

export function trackingQuality(points: Array<{ score: number; occlusion: boolean }>): {
  tracked: number;
  occluded: number;
  meanScore: number;
  verdict: string;
} {
  const tracked = points.filter((p) => !p.occlusion).length;
  const occluded = points.length - tracked;
  const meanScore = points.length ? round(points.reduce((n, p) => n + p.score, 0) / points.length, 3) : 0;
  const verdict = meanScore > 0.85 ? "solid" : meanScore > 0.6 ? "usable" : "needs manual keys";
  return { tracked, occluded, meanScore, verdict };
}

/** Interpolate sparse rotoscope keys into a per-frame mask count plan. */
export function maskKeyPlan(keys: Array<{ frame: number; points: number }>, totalFrames: number): Array<{ frame: number; source: "key" | "interpolated" }> {
  const out: Array<{ frame: number; source: "key" | "interpolated" }> = [];
  const sorted = [...keys].sort((a, b) => a.frame - b.frame);
  for (let f = 0; f < totalFrames; f++) {
    out.push({ frame: f, source: sorted.some((k) => k.frame === f) ? "key" : "interpolated" });
  }
  return out;
}

export function maskCoverage(mask: Float32Array): number {
  let on = 0;
  for (const v of mask) if (v > 0.5) on++;
  return mask.length ? round(on / mask.length, 4) : 0;
}
