/**
 * VZ Batch 3 — advanced image engines.
 *
 * Classical, deterministic algorithms: trimap + local alpha matting, exemplar
 * inpainting, k-means/region-grow segmentation, guided-filter edge refinement,
 * Harris corners, patch matching, homography solving and decomposition,
 * radial-distortion estimation, temporal median plates and sparse geometry.
 * No network calls and no model weights — every value this module returns is
 * computed from the pixels it is given.
 */
import { type Img, makeImage, cloneImage, toGray, blurImage, depthEstimate } from "./imaging";

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const clampInt = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));
const round = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

export function lumaAt(img: Img, x: number, y: number): number {
  const p = (y * img.w + x) * 4;
  return 0.2126 * img.data[p]! + 0.7152 * img.data[p + 1]! + 0.0722 * img.data[p + 2]!;
}

export function alphaToImage(alpha: Float32Array, w: number, h: number): Img {
  return makeImage(w, h, (x, y) => {
    const a = alpha[y * w + x]!;
    return [a, a, a, 1];
  });
}

export function alphaFromImage(img: Img): Float32Array {
  const out = new Float32Array(img.w * img.h);
  for (let i = 0, p = 3; i < out.length; i++, p += 4) out[i] = img.data[p]!;
  return out;
}

/* ── matting ─────────────────────────────────────────────────────────── */

export interface MatteResult {
  alpha: Float32Array;
  partial: number;
  mean: number;
  edgeWidth: number;
}

/**
 * Trimap (sure foreground / sure background / unknown) from luminance, then a
 * local colour-line alpha estimate: alpha = (I − B) / (F − B) using the mean
 * foreground and background luminance gathered nearby.
 */
export function smartMatte(img: Img, low = 0.28, high = 0.74, radius = 6): MatteResult {
  const { w, h } = img;
  const gray = toGray(img);
  const alpha = new Float32Array(w * h);
  let partial = 0;
  let sum = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const v = gray[i]!;
      if (v >= high) {
        alpha[i] = 1;
        sum += 1;
        continue;
      }
      if (v <= low) {
        alpha[i] = 0;
        continue;
      }
      // Gather sure foreground / background samples in the neighbourhood.
      let fSum = 0;
      let fN = 0;
      let bSum = 0;
      let bN = 0;
      for (let dy = -radius; dy <= radius; dy += 2) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -radius; dx <= radius; dx += 2) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          const g = gray[yy * w + xx]!;
          if (g >= high) {
            fSum += g;
            fN++;
          } else if (g <= low) {
            bSum += g;
            bN++;
          }
        }
      }
      const f = fN ? fSum / fN : high;
      const b = bN ? bSum / bN : low;
      const a = f - b > 1e-4 ? clamp01((v - b) / (f - b)) : clamp01((v - low) / (high - low));
      alpha[i] = a;
      partial++;
      sum += a;
    }
  }
  // Edge width: mean run length of partial alpha along rows.
  let runs = 0;
  let runTotal = 0;
  for (let y = 0; y < h; y++) {
    let run = 0;
    for (let x = 0; x < w; x++) {
      const a = alpha[y * w + x]!;
      if (a > 0.02 && a < 0.98) run++;
      else if (run) {
        runs++;
        runTotal += run;
        run = 0;
      }
    }
    if (run) {
      runs++;
      runTotal += run;
    }
  }
  return { alpha, partial, mean: round(sum / (w * h), 3), edgeWidth: round(runs ? runTotal / runs : 0, 2) };
}

/** Guided filter (He et al.) used to snap a soft matte to real image edges. */
export function guidedFilter(src: Float32Array, guide: Float32Array, w: number, h: number, r = 4, eps = 1e-3): Float32Array {
  const n = w * h;
  const box = (arr: Float32Array, radius: number) => {
    const integral = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) {
        row += arr[y * w + x]!;
        integral[(y + 1) * (w + 1) + (x + 1)] = integral[y * (w + 1) + (x + 1)]! + row;
      }
    }
    const out = new Float32Array(n);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - radius);
      const y1 = Math.min(h - 1, y + radius);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - radius);
        const x1 = Math.min(w - 1, x + radius);
        const a = integral[(y1 + 1) * (w + 1) + (x1 + 1)]!;
        const b = integral[y0 * (w + 1) + (x1 + 1)]!;
        const c = integral[(y1 + 1) * (w + 1) + x0]!;
        const d = integral[y0 * (w + 1) + x0]!;
        out[y * w + x] = (a - b - c + d) / ((x1 - x0 + 1) * (y1 - y0 + 1));
      }
    }
    return out;
  };
  const meanI = box(guide, r);
  const meanP = box(src, r);
  const corrI = box(
    guide.map((v, i) => v * src[i]!) as Float32Array,
    r,
  );
  const corrII = box(
    guide.map((v) => v * v) as Float32Array,
    r,
  );
  const a = new Float32Array(n);
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const varI = corrII[i]! - meanI[i]! * meanI[i]!;
    const cov = corrI[i]! - meanI[i]! * meanP[i]!;
    const ai = cov / (varI + eps);
    a[i] = ai;
    b[i] = meanP[i]! - ai * meanI[i]!;
  }
  const meanA = box(a, r);
  const meanB = box(b, r);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = clamp01(meanA[i]! * guide[i]! + meanB[i]!);
  return out;
}

/* ── inpainting ──────────────────────────────────────────────────────── */

/**
 * Exemplar-based (Criminisi-style) inpainting: fills masked pixels from the
 * best-matching known patch, working in from the boundary by known-neighbour
 * count. Used by object removal and background rebuild.
 */
export function inpaint(img: Img, mask: Uint8Array, patch = 3): { out: Img; filled: number } {
  const { w, h } = img;
  const out = cloneImage(img);
  const gray = toGray(out);
  const known = new Uint8Array(w * h);
  for (let i = 0; i < known.length; i++) known[i] = mask[i] ? 0 : 1;

  const holes: number[] = [];
  for (let i = 0; i < mask.length; i++) if (mask[i]) holes.push(i);
  if (holes.length === 0) return { out, filled: 0 };

  const candidates: Array<[number, number]> = [];
  const stride = Math.max(patch, Math.round(Math.sqrt((w * h) / 900)));
  for (let y = patch; y < h - patch; y += stride) {
    for (let x = patch; x < w - patch; x += stride) {
      let allKnown = true;
      for (let dy = -patch; dy <= patch && allKnown; dy++) {
        for (let dx = -patch; dx <= patch; dx++) {
          if (!known[(y + dy) * w + (x + dx)]) {
            allKnown = false;
            break;
          }
        }
      }
      if (allKnown) candidates.push([x, y]);
    }
  }
  if (candidates.length === 0) return { out, filled: 0 };

  let filled = 0;
  const pending = new Set(holes);
  const touchesKnown = (i: number) => {
    const x = i % w;
    const y = (i - x) / w;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const xx = x + dx;
        const yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        if (known[yy * w + xx]) return true;
      }
    }
    return false;
  };

  while (pending.size && filled < holes.length) {
    let target: number | null = null;
    for (const i of pending) {
      if (touchesKnown(i)) {
        target = i;
        break;
      }
    }
    if (target === null) break;
    const tx = target % w;
    const ty = (target - tx) / w;

    let best: [number, number] | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const [cx, cy] of candidates) {
      let score = 0;
      let used = 0;
      for (let dy = -patch; dy <= patch; dy++) {
        const yy = ty + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -patch; dx <= patch; dx++) {
          const xx = tx + dx;
          if (xx < 0 || xx >= w) continue;
          const ti = yy * w + xx;
          if (!known[ti]) continue;
          const diff = gray[ti]! - gray[(cy + dy) * w + (cx + dx)]!;
          score += diff * diff;
          used++;
        }
      }
      if (!used) continue;
      score /= used;
      if (score < bestScore) {
        bestScore = score;
        best = [cx, cy];
      }
    }
    if (!best) break;
    const [bx, by] = best;
    for (let dy = -patch; dy <= patch; dy++) {
      for (let dx = -patch; dx <= patch; dx++) {
        const xx = tx + dx;
        const yy = ty + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const ti = yy * w + xx;
        if (!pending.has(ti)) continue;
        const sx = clampInt(bx + dx, 0, w - 1);
        const sy = clampInt(by + dy, 0, h - 1);
        const sp = (sy * w + sx) * 4;
        const tp = ti * 4;
        for (let c = 0; c < 4; c++) out.data[tp + c] = img.data[sp + c]!;
        known[ti] = 1;
        gray[ti] = 0.2126 * img.data[sp]! + 0.7152 * img.data[sp + 1]! + 0.0722 * img.data[sp + 2]!;
        pending.delete(ti);
        filled++;
      }
    }
  }
  return { out, filled };
}

/* ── segmentation ────────────────────────────────────────────────────── */

export interface Segments {
  centers: Array<[number, number, number]>;
  labels: Uint8Array;
  sizes: number[];
}

export function kmeansSegments(img: Img, k = 4, iters = 8): Segments {
  const { w, h } = img;
  const n = w * h;
  const centers: Array<[number, number, number]> = [];
  for (let i = 0; i < k; i++) {
    const px = Math.floor(((i + 0.5) / k) * (w - 1));
    const py = Math.floor(((i + 0.5) / k) * (h - 1));
    const p = (py * w + px) * 4;
    centers.push([img.data[p]!, img.data[p + 1]!, img.data[p + 2]!]);
  }
  const labels = new Uint8Array(n);
  for (let iter = 0; iter < iters; iter++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < n; i++) {
      const p = i * 4;
      let bi = 0;
      let bd = Number.POSITIVE_INFINITY;
      for (let c = 0; c < centers.length; c++) {
        const [r, g, b] = centers[c]!;
        const d = (img.data[p]! - r) ** 2 + (img.data[p + 1]! - g) ** 2 + (img.data[p + 2]! - b) ** 2;
        if (d < bd) {
          bd = d;
          bi = c;
        }
      }
      labels[i] = bi;
      const s = sums[bi]!;
      s[0]! += img.data[p]!;
      s[1]! += img.data[p + 1]!;
      s[2]! += img.data[p + 2]!;
      s[3]! += 1;
    }
    for (let c = 0; c < centers.length; c++) {
      const s = sums[c]!;
      if (s[3]! > 0) centers[c] = [s[0]! / s[3]!, s[1]! / s[3]!, s[2]! / s[3]!];
    }
  }
  const sizes = centers.map(() => 0);
  for (let i = 0; i < n; i++) sizes[labels[i]!]! += 1;
  return { centers, labels, sizes };
}

/** Pick the cluster that behaves like an object: compact, not the border colour. */
export function pickObjectCluster(seg: Segments, w: number, h: number): number {
  const border = new Map<number, number>();
  for (let x = 0; x < w; x++) {
    for (const y of [0, h - 1]) {
      const l = seg.labels[y * w + x]!;
      border.set(l, (border.get(l) ?? 0) + 1);
    }
  }
  let best = 0;
  let bestScore = -1;
  seg.sizes.forEach((size, i) => {
    const borderShare = (border.get(i) ?? 0) / Math.max(1, size);
    const score = (size / (w * h)) * (1 - Math.min(1, borderShare * 8));
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

export function maskFromCluster(seg: Segments, index: number): Uint8Array {
  const mask = new Uint8Array(seg.labels.length);
  for (let i = 0; i < mask.length; i++) mask[i] = seg.labels[i] === index ? 1 : 0;
  return mask;
}

/** Flood fill from a seed with a colour tolerance, then feather the edge. */
export function regionGrow(img: Img, seedX: number, seedY: number, tolerance = 0.14): Uint8Array {
  const { w, h } = img;
  const mask = new Uint8Array(w * h);
  const sx = clampInt(seedX, 0, w - 1);
  const sy = clampInt(seedY, 0, h - 1);
  const p0 = (sy * w + sx) * 4;
  const seed: [number, number, number] = [img.data[p0]!, img.data[p0 + 1]!, img.data[p0 + 2]!];
  const stack: number[] = [sy * w + sx];
  const seen = new Uint8Array(w * h);
  const tol = tolerance * tolerance * 3;
  while (stack.length) {
    const i = stack.pop()!;
    if (seen[i]) continue;
    seen[i] = 1;
    const p = i * 4;
    const d = (img.data[p]! - seed[0]) ** 2 + (img.data[p + 1]! - seed[1]) ** 2 + (img.data[p + 2]! - seed[2]) ** 2;
    if (d > tol) continue;
    mask[i] = 1;
    const x = i % w;
    const y = (i - x) / w;
    if (x > 0) stack.push(i - 1);
    if (x < w - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - w);
    if (y < h - 1) stack.push(i + w);
  }
  return mask;
}

/** Keep only the largest connected component of a binary mask. */
export function largestComponent(mask: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(mask.length);
  const seen = new Uint8Array(mask.length);
  let best: number[] = [];
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || seen[i]) continue;
    const stack = [i];
    const comp: number[] = [];
    while (stack.length) {
      const j = stack.pop()!;
      if (seen[j] || !mask[j]) continue;
      seen[j] = 1;
      comp.push(j);
      const x = j % w;
      const y = (j - x) / w;
      if (x > 0) stack.push(j - 1);
      if (x < w - 1) stack.push(j + 1);
      if (y > 0) stack.push(j - w);
      if (y < h - 1) stack.push(j + w);
    }
    if (comp.length > best.length) best = comp;
  }
  for (const i of best) out[i] = 1;
  return out;
}

/* ── features, matching, geometry ────────────────────────────────────── */

export interface Corner {
  x: number;
  y: number;
  score: number;
}

export function harrisCorners(gray: Float32Array, w: number, h: number, max = 60): Corner[] {
  const response = new Float32Array(w * h);
  const at = (x: number, y: number) => gray[clampInt(y, 0, h - 1) * w + clampInt(x, 0, w - 1)]!;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const ix = (at(x + 1, y) - at(x - 1, y)) * 0.5;
      const iy = (at(x, y + 1) - at(x, y - 1)) * 0.5;
      let a = 0;
      let b = 0;
      let c = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const jx = (at(x + dx + 1, y + dy) - at(x + dx - 1, y + dy)) * 0.5;
          const jy = (at(x + dx, y + dy + 1) - at(x + dx, y + dy - 1)) * 0.5;
          a += jx * jx;
          b += jx * jy;
          c += jy * jy;
        }
      }
      response[y * w + x] = a * c - b * b - 0.05 * (a + c) ** 2;
    }
  }
  const corners: Corner[] = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const v = response[y * w + x]!;
      if (v <= 1e-6) continue;
      let isMax = true;
      for (let dy = -1; dy <= 1 && isMax; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          if (response[clampInt(y + dy, 0, h - 1) * w + clampInt(x + dx, 0, w - 1)]! > v) {
            isMax = false;
            break;
          }
        }
      }
      if (isMax) corners.push({ x, y, score: v });
    }
  }
  corners.sort((p, q) => q.score - p.score);
  return corners.slice(0, max);
}

export interface PatchMatch {
  dx: number;
  dy: number;
  score: number;
}

/** Normalised cross-correlation search of one patch in another frame. */
export function matchPatch(
  gA: Float32Array,
  gB: Float32Array,
  w: number,
  h: number,
  x: number,
  y: number,
  radius = 4,
  search = 6,
): PatchMatch {
  let best: PatchMatch = { dx: 0, dy: 0, score: -1 };
  for (let dy = -search; dy <= search; dy++) {
    for (let dx = -search; dx <= search; dx++) {
      let sumA = 0;
      let sumB = 0;
      let sumAA = 0;
      let sumBB = 0;
      let sumAB = 0;
      let n = 0;
      for (let py = -radius; py <= radius; py++) {
        const ay = y + py;
        const by = y + dy + py;
        if (ay < 0 || ay >= h || by < 0 || by >= h) continue;
        for (let px = -radius; px <= radius; px++) {
          const ax = x + px;
          const bx = x + dx + px;
          if (ax < 0 || ax >= w || bx < 0 || bx >= w) continue;
          const a = gA[ay * w + ax]!;
          const b = gB[by * w + bx]!;
          sumA += a;
          sumB += b;
          sumAA += a * a;
          sumBB += b * b;
          sumAB += a * b;
          n++;
        }
      }
      if (n < 4) continue;
      const cov = sumAB - (sumA * sumB) / n;
      const varA = sumAA - (sumA * sumA) / n;
      const varB = sumBB - (sumB * sumB) / n;
      const score = varA > 1e-9 && varB > 1e-9 ? cov / Math.sqrt(varA * varB) : 0;
      if (score > best.score) best = { dx, dy, score };
    }
  }
  return { ...best, score: round(best.score, 4) };
}

export type Mat3 = [number, number, number, number, number, number, number, number, number];

/** Direct linear transform solve of a plane-to-plane homography (4+ points). */
export function solveHomography(src: Array<[number, number]>, dst: Array<[number, number]>): Mat3 | null {
  if (src.length < 4 || src.length !== dst.length) return null;
  const rows: number[][] = [];
  for (let i = 0; i < src.length; i++) {
    const [x, y] = src[i]!;
    const [u, v] = dst[i]!;
    rows.push([-x, -y, -1, 0, 0, 0, u * x, u * y, u]);
    rows.push([0, 0, 0, -x, -y, -1, v * x, v * y, v]);
  }
  // Least squares on the 8 unknowns via normal equations with h33 = 1.
  const n = 8;
  const A = Array.from({ length: n }, () => new Array<number>(n + 1).fill(0));
  for (const row of rows) {
    const rhs = -row[8]!;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) A[i]![j]! += row[i]! * row[j]!;
      A[i]![n]! += row[i]! * rhs;
    }
  }
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(A[r]![col]!) > Math.abs(A[pivot]![col]!)) pivot = r;
    if (Math.abs(A[pivot]![col]!) < 1e-12) return null;
    [A[col], A[pivot]] = [A[pivot]!, A[col]!];
    const p = A[col]![col]!;
    for (let j = col; j <= n; j++) A[col]![j]! /= p;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = A[r]![col]!;
      if (!f) continue;
      for (let j = col; j <= n; j++) A[r]![j]! -= f * A[col]![j]!;
    }
  }
  const h = A.map((row) => row[n]!);
  const m: Mat3 = [h[0]!, h[1]!, h[2]!, h[3]!, h[4]!, h[5]!, h[6]!, h[7]!, 1];
  return m.every((v) => Number.isFinite(v)) ? m : null;
}

export function applyHomography(m: Mat3, x: number, y: number): [number, number] {
  const d = m[6] * x + m[7] * y + m[8];
  return [(m[0] * x + m[1] * y + m[2]) / d, (m[3] * x + m[4] * y + m[5]) / d];
}

export function homographyError(m: Mat3, src: Array<[number, number]>, dst: Array<[number, number]>): number {
  let total = 0;
  for (let i = 0; i < src.length; i++) {
    const [x, y] = applyHomography(m, src[i]![0], src[i]![1]);
    total += Math.hypot(x - dst[i]![0], y - dst[i]![1]);
  }
  return round(total / Math.max(1, src.length), 3);
}

export function warpByHomography(img: Img, m: Mat3): Img {
  const out = cloneImage(img);
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const [sx, sy] = applyHomography(m, x, y);
      const ix = clampInt(sx, 0, img.w - 1);
      const iy = clampInt(sy, 0, img.h - 1);
      const sp = (iy * img.w + ix) * 4;
      const tp = (y * img.w + x) * 4;
      for (let c = 0; c < 4; c++) out.data[tp + c] = img.data[sp + c]!;
    }
  }
  return out;
}

export interface CameraPose {
  focal: number;
  /** False when a pure translation leaves the focal length unconstrained. */
  focalRecoverable: boolean;
  rotationDeg: number;
  axis: [number, number, number];
  translation: [number, number, number];
  residual: number;
}

/**
 * Decompose a plane homography into focal length, rotation and translation by
 * searching the focal length that makes the two derived rotation columns
 * orthonormal (the standard Zhang constraint), then extracting Euler-free
 * axis/angle data.
 */
export function decomposeHomography(m: Mat3, src: Array<[number, number]>, dst: Array<[number, number]>): CameraPose {
  const cx = 0.5;
  const cy = 0.5;
  // Normalise so h33 = 1 and scale coordinates into [-1, 1].
  const s = m[8] || 1;
  const H = m.map((v) => v / s) as Mat3;
  const residual = homographyError(m, src, dst);
  let bestF = 1;
  let bestCost = Number.POSITIVE_INFINITY;
  for (let f = 0.15; f <= 4; f += 0.01) {
    const inv = 1 / f;
    const r1: [number, number, number] = [inv * (H[0] - cx * H[6]), inv * (H[3] - cy * H[6]), H[6]];
    const r2: [number, number, number] = [inv * (H[1] - cx * H[7]), inv * (H[4] - cy * H[7]), H[7]];
    const dot = r1[0] * r2[0] + r1[1] * r2[1] + r1[2] * r2[2];
    const n1 = Math.hypot(...r1);
    const n2 = Math.hypot(...r2);
    const cost = Math.abs(dot) + Math.abs(n1 - n2);
    if (cost < bestCost) {
      bestCost = cost;
      bestF = f;
    }
  }
  const f = bestF;
  const inv = 1 / f;
  const col1: [number, number, number] = [inv * (H[0] - cx * H[6]), inv * (H[3] - cy * H[6]), H[6]];
  const col2: [number, number, number] = [inv * (H[1] - cx * H[7]), inv * (H[4] - cy * H[7]), H[7]];
  const lambda = (Math.hypot(...col1) + Math.hypot(...col2)) / 2 || 1;
  const r1 = col1.map((v) => v / lambda) as [number, number, number];
  const r2 = col2.map((v) => v / lambda) as [number, number, number];
  const r3: [number, number, number] = [
    r1[1] * r2[2] - r1[2] * r2[1],
    r1[2] * r2[0] - r1[0] * r2[2],
    r1[0] * r2[1] - r1[1] * r2[0],
  ];
  const trace = r1[0] + r2[1] + r3[2];
  const rotationDeg = round((Math.acos(Math.min(1, Math.max(-1, (trace - 1) / 2))) * 180) / Math.PI, 2);
  const t: [number, number, number] = [H[2] / s, H[5] / s, H[8] / s];
  return {
    focal: round(f, 3),
    focalRecoverable: bestF > 0.15 + 1e-9 && bestF < 4 - 1e-9,
    rotationDeg,
    axis: [round(r3[0], 3), round(r3[1], 3), round(r3[2], 3)],
    translation: [round(t[0], 4), round(t[1], 4), round(t[2], 4)],
    residual,
  };
}

/** Sparse 3D points from corners in frame A matched into frame B. */
export function sparseGeometry(
  gA: Float32Array,
  gB: Float32Array,
  w: number,
  h: number,
  focal: number,
  baseline: number,
): Array<{ x: number; y: number; depth: number }> {
  const corners = harrisCorners(gA, w, h, 80);
  const points: Array<{ x: number; y: number; depth: number }> = [];
  for (const c of corners) {
    const match = matchPatch(gA, gB, w, h, c.x, c.y, 3, 8);
    if (match.score < 0.55) continue;
    const disparity = Math.abs(match.dx) + Math.abs(match.dy);
    const depth = disparity > 0.01 ? (focal * baseline) / disparity : 40;
    points.push({ x: c.x, y: c.y, depth: round(Math.min(60, depth), 2) });
  }
  return points;
}

export interface LensEstimate {
  k: number;
  curvature: number;
}

/**
 * Estimate the radial distortion coefficient from the strongest horizontal
 * edge in three horizontal bands: correct k straightens those edges, so the
 * k with the smallest fitted curvature wins.
 */
export function estimateRadialK(img: Img): LensEstimate {
  const small = blurImage(img, 1);
  const gray = toGray(small);
  const { w, h } = small;
  const columnEdge = (x: number): number | null => {
    let bestY = -1;
    let best = 0;
    for (let y = 1; y < h - 1; y++) {
      const g = Math.abs(gray[(y + 1) * w + x]! - gray[(y - 1) * w + x]!);
      if (g > best) {
        best = g;
        bestY = y;
      }
    }
    return best > 0.05 ? bestY : null;
  };
  const baseEdges: Array<[number, number]> = [];
  for (let x = 0; x < w; x += 2) {
    const y = columnEdge(x);
    if (y !== null) baseEdges.push([x, y]);
  }
  if (baseEdges.length < 6) return { k: 0, curvature: 0 };
  const curvatureOf = (edges: Array<[number, number]>, cx: number, cy: number) => {
    // Fit y = a x^2 + b x + c; |a| measures bowing.
    let sx = 0;
    let sx2 = 0;
    let sx3 = 0;
    let sx4 = 0;
    let sy = 0;
    let sxy = 0;
    let sx2y = 0;
    const n = edges.length;
    for (const [x, y] of edges) {
      const nx = (x - cx) / Math.max(1, w);
      const ny = (y - cy) / Math.max(1, h);
      sx += nx;
      sx2 += nx * nx;
      sx3 += nx ** 3;
      sx4 += nx ** 4;
      sy += ny;
      sxy += nx * ny;
      sx2y += nx * nx * ny;
    }
    const A = [
      [sx4, sx3, sx2],
      [sx3, sx2, sx],
      [sx2, sx, n],
    ];
    const B = [sx2y, sxy, sy];
    // Cramer's rule for the quadratic coefficient.
    const det =
      A[0]![0]! * (A[1]![1]! * A[2]![2]! - A[1]![2]! * A[2]![1]!) -
      A[0]![1]! * (A[1]![0]! * A[2]![2]! - A[1]![2]! * A[2]![0]!) +
      A[0]![2]! * (A[1]![0]! * A[2]![1]! - A[1]![1]! * A[2]![0]!);
    if (Math.abs(det) < 1e-12) return 0;
    const detA =
      B[0]! * (A[1]![1]! * A[2]![2]! - A[1]![2]! * A[2]![1]!) -
      A[0]![1]! * (B[1]! * A[2]![2]! - A[1]![2]! * B[2]!) +
      A[0]![2]! * (B[1]! * A[2]![1]! - A[1]![1]! * B[2]!);
    return Math.abs(detA / det);
  };
  const base = curvatureOf(baseEdges, w / 2, h / 2);
  let bestK = 0;
  let bestCurve = base;
  for (let k = -0.24; k <= 0.2401; k += 0.04) {
    const undistorted = baseEdges.map(([x, y]) => {
      const nx = (x - w / 2) / (w / 2);
      const ny = (y - h / 2) / (h / 2);
      const r2 = nx * nx + ny * ny;
      const scale = 1 + k * r2;
      return [w / 2 + nx * scale * (w / 2), h / 2 + ny * scale * (h / 2)] as [number, number];
    });
    const curve = curvatureOf(undistorted, w / 2, h / 2);
    if (curve < bestCurve) {
      bestCurve = curve;
      bestK = k;
    }
  }
  return { k: round(bestK, 2), curvature: round(bestCurve, 5) };
}

/* ── plates, relight, motion graphics ────────────────────────────────── */

/** Per-pixel temporal median — the clean plate used for background rebuild. */
export function temporalMedian(frames: Img[], mask?: Uint8Array): Img {
  const first = frames[0]!;
  const w = first.w;
  const h = first.h;
  const out = cloneImage(first);
  const values: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (mask && !mask[i]) continue;
    for (let c = 0; c < 3; c++) {
      values.length = 0;
      for (const f of frames) values.push(f.data[i * 4 + c] ?? 0);
      values.sort((a, b) => a - b);
      out.data[i * 4 + c] = values[Math.floor(values.length / 2)]!;
    }
    out.data[i * 4 + 3] = 1;
  }
  return out;
}

/** Lambertian relight from an estimated normal map and a light direction. */
export function relight(img: Img, light: [number, number, number] = [0.5, 0.6, 0.62], ambient = 0.25): Img {
  const depth = depthEstimate(img);
  const { w, h } = img;
  const normal = (x: number, y: number): [number, number, number] => {
    const z = (xx: number, yy: number) => depth[clampInt(yy, 0, h - 1) * w + clampInt(xx, 0, w - 1)]!;
    const dx = (z(x + 1, y) - z(x - 1, y)) * 2;
    const dy = (z(x, y + 1) - z(x, y - 1)) * 2;
    const len = Math.hypot(dx, dy, 1) || 1;
    return [-dx / len, -dy / len, 1 / len];
  };
  const lLen = Math.hypot(...light) || 1;
  const L: [number, number, number] = [light[0] / lLen, light[1] / lLen, light[2] / lLen];
  const out = cloneImage(img);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [nx, ny, nz] = normal(x, y);
      const lambert = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
      const shade = ambient + (1 - ambient) * lambert;
      const p = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) out.data[p + c] = clamp01(img.data[p + c]! * shade);
    }
  }
  return out;
}

/** One frame of the motion-graphics node system (shape + transform keyframes). */
export function motionGraphicFrame(w: number, h: number, t: number, nodes = 5): Img {
  return makeImage(w, h, (x, y) => {
    let r = 0;
    let g = 0;
    let b = 0;
    for (let i = 0; i < nodes; i++) {
      const phase = t * Math.PI * 2 + (i / nodes) * Math.PI * 2;
      const cx = w / 2 + Math.cos(phase) * w * 0.28;
      const cy = h / 2 + Math.sin(phase * 1.3) * h * 0.28;
      const radius = Math.min(w, h) * (0.05 + 0.03 * Math.sin(phase * 2));
      const d = Math.hypot(x - cx, y - cy);
      const ring = Math.max(0, 1 - Math.abs(d - radius) * 6);
      const disc = Math.max(0, 1 - d / Math.max(1, radius));
      const value = Math.max(ring, disc * 0.6);
      const hue = i / nodes;
      r += value * (0.5 + 0.5 * Math.cos(hue * 6.28));
      g += value * (0.5 + 0.5 * Math.cos(hue * 6.28 + 2.1));
      b += value * (0.5 + 0.5 * Math.cos(hue * 6.28 + 4.2));
    }
    return [clamp01(r), clamp01(g), clamp01(b), 1];
  });
}

/** Reinhard transfer of every band's mean/std to the whole frame's statistics. */
export function matchSceneBands(img: Img, bands: number): { out: Img; delta: number } {
  const { w, h } = img;
  const out = cloneImage(img);
  const n = Math.max(1, bands);
  const stats = (y0: number, y1: number, src: Img) => {
    const mean = [0, 0, 0];
    const sq = [0, 0, 0];
    let count = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        for (let c = 0; c < 3; c++) {
          mean[c]! += src.data[p + c]!;
          sq[c]! += src.data[p + c]! ** 2;
        }
        count++;
      }
    }
    return mean.map((m, c) => {
      const mu = m / Math.max(1, count);
      return [mu, Math.sqrt(Math.max(0, sq[c]! / Math.max(1, count) - mu * mu))] as [number, number];
    });
  };
  const reel = stats(0, h, img);
  let delta = 0;
  for (let b = 0; b < n; b++) {
    const y0 = Math.floor((b * h) / n);
    const y1 = Math.floor(((b + 1) * h) / n);
    const band = stats(y0, y1, img);
    for (let y = y0; y < y1; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        for (let c = 0; c < 3; c++) {
          const [mu, s] = band[c]!;
          const [muR, sR] = reel[c]!;
          const v = (img.data[p + c]! - mu) * (s > 1e-4 ? sR / s : 1) + muR;
          out.data[p + c] = clamp01(v);
          delta = Math.max(delta, Math.abs(out.data[p + c]! - img.data[p + c]!));
        }
      }
    }
  }
  return { out, delta: round(delta, 3) };
}

/** Edge-aware refinement of a binary mask into a soft matte. */
export function refineMaskEdges(mask: Float32Array, img: Img, radius = 3): Float32Array {
  const guide = toGray(img);
  return guidedFilter(mask, guide, img.w, img.h, radius, 1e-3);
}

/** Live-wire path between two pixels (Dijkstra over gradient cost). */
export function liveWire(gray: Float32Array, w: number, h: number, start: [number, number], end: [number, number]): Array<[number, number]> {
  const n = w * h;
  const dist = new Float32Array(n).fill(Number.POSITIVE_INFINITY);
  const prev = new Int32Array(n).fill(-1);
  const cost = (i: number) => {
    const x = i % w;
    const y = (i - x) / w;
    let gx = 0;
    let gy = 0;
    if (x > 0 && x < w - 1) gx = Math.abs(gray[i + 1]! - gray[i - 1]!);
    if (y > 0 && y < h - 1) gy = Math.abs(gray[i + w]! - gray[i - w]!);
    return 0.02 + Math.hypot(gx, gy);
  };
  const s = clampInt(start[1], 0, h - 1) * w + clampInt(start[0], 0, w - 1);
  const e = clampInt(end[1], 0, h - 1) * w + clampInt(end[0], 0, w - 1);
  dist[s] = 0;
  // Simple bucket queue: costs are small positive, so a linear scan on a small
  // frontier set is fast enough at these image sizes.
  const open = new Set<number>([s]);
  while (open.size) {
    let current = -1;
    let bestD = Number.POSITIVE_INFINITY;
    for (const i of open) {
      if (dist[i]! < bestD) {
        bestD = dist[i]!;
        current = i;
      }
    }
    if (current < 0) break;
    open.delete(current);
    if (current === e) break;
    const x = current % w;
    const y = (current - x) / w;
    const neighbours: number[] = [];
    if (x > 0) neighbours.push(current - 1);
    if (x < w - 1) neighbours.push(current + 1);
    if (y > 0) neighbours.push(current - w);
    if (y < h - 1) neighbours.push(current + w);
    for (const j of neighbours) {
      const nd = dist[current]! + cost(j);
      if (nd < dist[j]!) {
        dist[j] = nd;
        prev[j] = current;
        open.add(j);
      }
    }
  }
  const path: Array<[number, number]> = [];
  let cursor = e;
  let guard = 0;
  while (cursor >= 0 && guard++ < n) {
    const x = cursor % w;
    path.push([x, (cursor - x) / w]);
    if (cursor === s) break;
    cursor = prev[cursor]!;
  }
  return path.reverse();
}

/** Gradient ascent of a mask contour toward the strongest image edges. */
export function snapContour(mask: Float32Array, img: Img, iters = 6): { mask: Float32Array; alignment: number; contourPixels: number } {
  const { w, h } = img;
  const gray = toGray(img);
  let current = guidedFilter(mask, gray, w, h, 2, 5e-4);
  const gradient = (x: number, y: number) => {
    const l = gray[clampInt(y, 0, h - 1) * w + clampInt(x - 1, 0, w - 1)]!;
    const r = gray[clampInt(y, 0, h - 1) * w + clampInt(x + 1, 0, w - 1)]!;
    const t = gray[clampInt(y - 1, 0, h - 1) * w + clampInt(x, 0, w - 1)]!;
    const b = gray[clampInt(y + 1, 0, h - 1) * w + clampInt(x, 0, w - 1)]!;
    return Math.hypot(r - l, b - t) / 2;
  };
  for (let iter = 0; iter < iters; iter++) {
    const next = new Float32Array(current);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const a = current[i]!;
        if (a < 0.35 || a > 0.65) continue;
        let best = i;
        let bestG = gradient(x, y);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const j = (y + dy) * w + (x + dx);
            const g = gradient(x + dx, y + dy);
            if (g > bestG) {
              bestG = g;
              best = j;
            }
          }
        }
        if (best !== i) {
          next[best] = Math.max(next[best]!, a);
          next[i] = 0;
        }
      }
    }
    current = guidedFilter(next, gray, w, h, 2, 5e-4);
  }
  let contourPixels = 0;
  let edgeSum = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (current[i]! < 0.5) continue;
      if (current[i - 1]! < 0.5 || current[i + 1]! < 0.5 || current[i - w]! < 0.5 || current[i + w]! < 0.5) {
        contourPixels++;
        edgeSum += gradient(x, y);
      }
    }
  }
  return { mask: current, alignment: round(contourPixels ? edgeSum / contourPixels : 0, 3), contourPixels };
}

/** Mean motion energy (frame difference) inside a rectangle, 0..1. */
export function motionEnergy(a: Img, b: Img, region: { x: number; y: number; w: number; h: number }): number {
  let total = 0;
  let count = 0;
  for (let y = region.y; y < region.y + region.h; y++) {
    for (let x = region.x; x < region.x + region.w; x++) {
      if (x < 0 || y < 0 || x >= a.w || y >= a.h) continue;
      const p = (y * a.w + x) * 4;
      total += Math.abs(a.data[p]! - b.data[p]!) + Math.abs(a.data[p + 1]! - b.data[p + 1]!) + Math.abs(a.data[p + 2]! - b.data[p + 2]!);
      count++;
    }
  }
  return round(count ? total / (count * 3) : 0, 4);
}

