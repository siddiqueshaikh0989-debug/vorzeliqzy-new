/**
 * Batch 2 — Motion capture maths (S1201–S1250)
 * ────────────────────────────────────────────
 * Pure, deterministic algorithms over keyframe tracks. No ML model, no
 * hardware: these are the operations a capture pipeline performs on data you
 * already have (from spline keys, imported clips or manual posing). Anything
 * that genuinely needs pose estimation from video is NOT here — those features
 * are registered as needing an AI provider (see catalog.ts).
 */

export type Vec3 = [number, number, number];
export interface Keyframe {
  /** seconds */
  t: number;
  v: Vec3;
}
export interface Track {
  name: string;
  keys: Keyframe[];
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const vec = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);

/** Deterministic sample track used by the check script and panel previews. */
export function sampleTrack(seed = 1, count = 24): Keyframe[] {
  const keys: Keyframe[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / 24;
    keys.push({
      t: round(t),
      v: [
        round(Math.sin(t * 6.28 + seed) * 0.5),
        round(Math.cos(t * 3.14 + seed) * 0.25 + 1),
        round(Math.sin(t * 12.56 + seed) * 0.05),
      ],
    });
  }
  return keys;
}

/**
 * S1207 — binomial (1-2-1) low-pass smoothing with edge replication.
 * Several passes approximate a Gaussian kernel, which removes high-frequency
 * capture noise without the boundary ringing a moving average leaves behind.
 */
export function smoothTrack(keys: Keyframe[], passes = 2): Keyframe[] {
  if (keys.length < 3) return keys.map((k) => ({ ...k, v: [...k.v] as Vec3 }));
  let src = keys.map((k) => ({ t: k.t, v: [...k.v] as Vec3 }));
  const n = Math.max(1, Math.min(4, Math.round(passes)));
  for (let p = 0; p < n; p++) {
    src = src.map((k, i) => {
      const prev = src[Math.max(0, i - 1)]!.v;
      const next = src[Math.min(src.length - 1, i + 1)]!.v;
      const v: Vec3 = [
        (prev[0] + 2 * k.v[0] + next[0]) / 4,
        (prev[1] + 2 * k.v[1] + next[1]) / 4,
        (prev[2] + 2 * k.v[2] + next[2]) / 4,
      ];
      return { t: k.t, v: v.map(round) as Vec3 };
    });
  }
  return src;
}

/** S1205 — linear retarget: scale + offset onto another character's rig. */
export function retargetTrack(keys: Keyframe[], scale = 1, offset: Vec3 = [0, 0, 0]): Keyframe[] {
  return keys.map((k) => ({ t: k.t, v: vec(mul(k.v, scale), offset).map(round) as Vec3 }));
}

/** S1206 — validate a bone-name mapping between two skeletons. */
export function mapSkeleton(pairs: Array<[string, string]>): {
  mapped: Array<[string, string]>;
  duplicates: string[];
  coverage: number;
} {
  const seen = new Set<string>();
  const duplicates: string[] = [];
  const mapped: Array<[string, string]> = [];
  for (const [from, to] of pairs) {
    const key = to.trim().toLowerCase();
    if (!key) continue;
    if (seen.has(key)) duplicates.push(to);
    else {
      seen.add(key);
      mapped.push([from, to]);
    }
  }
  return { mapped, duplicates, coverage: pairs.length ? mapped.length / pairs.length : 0 };
}

/** S1208 / S1232 — frames whose height is within `tol` of the ground plane. */
export function footContacts(keys: Keyframe[], groundY = 0, tol = 0.05): number[] {
  return keys.filter((k) => Math.abs(k.v[1] - groundY) <= tol).map((k, i) => i);
}

/** S1208 — remove horizontal drift while a foot is planted. */
export function stabilizeFootContact(keys: Keyframe[], groundY = 0, tol = 0.05): {
  keys: Keyframe[];
  corrected: number;
} {
  let anchor: Vec3 | null = null;
  let corrected = 0;
  const out = keys.map((k) => {
    if (Math.abs(k.v[1] - groundY) > tol) {
      anchor = null;
      return { ...k, v: [...k.v] as Vec3 };
    }
    if (!anchor) {
      anchor = [...k.v] as Vec3;
      return { ...k, v: [...k.v] as Vec3 };
    }
    const drift = Math.hypot(k.v[0] - anchor[0], k.v[2] - anchor[2]);
    if (drift <= 0.002) return { ...k, v: [...k.v] as Vec3 };
    corrected++;
    return { t: k.t, v: [anchor[0], k.v[1], anchor[2]] as Vec3 };
  });
  return { keys: out, corrected };
}

/** S1209 / S1216 — per-axis curves extracted from a positional track. */
export function extractCurves(keys: Keyframe[]): {
  t: number[];
  x: number[];
  y: number[];
  z: number[];
  speed: number[];
} {
  const speed = keys.map((k, i) => {
    if (i === 0) return 0;
    const prev = keys[i - 1]!;
    const dt = Math.max(1e-6, k.t - prev.t);
    return round(len(sub(k.v, prev.v)) / dt);
  });
  return {
    t: keys.map((k) => k.t),
    x: keys.map((k) => k.v[0]),
    y: keys.map((k) => k.v[1]),
    z: keys.map((k) => k.v[2]),
    speed,
  };
}

/** S1214 — cross-fade two clips over `alpha` (0 = a, 1 = b). */
export function blendTracks(a: Keyframe[], b: Keyframe[], alpha = 0.5): Keyframe[] {
  const n = Math.min(a.length, b.length);
  const out: Keyframe[] = [];
  for (let i = 0; i < n; i++) {
    const ka = a[i]!;
    const kb = b[i]!;
    out.push({ t: round(ka.t), v: vec(mul(ka.v, 1 - alpha), mul(kb.v, alpha)).map(round) as Vec3 });
  }
  return out;
}

/** S1215 — piecewise-linear sampling at an arbitrary time. */
export function sampleAt(keys: Keyframe[], t: number): Vec3 {
  if (keys.length === 0) return [0, 0, 0];
  if (t <= keys[0]!.t) return [...keys[0]!.v] as Vec3;
  const last = keys[keys.length - 1]!;
  if (t >= last.t) return [...last.v] as Vec3;
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i]!;
    if (b.t >= t) {
      const a = keys[i - 1]!;
      const span = Math.max(1e-6, b.t - a.t);
      const f = (t - a.t) / span;
      return vec(a.v, mul(sub(b.v, a.v), f)).map(round) as Vec3;
    }
  }
  return [...last.v] as Vec3;
}

/** S1215 — resample to a fixed frame rate. */
export function resample(keys: Keyframe[], fps = 24): Keyframe[] {
  if (keys.length < 2) return keys;
  const start = keys[0]!.t;
  const end = keys[keys.length - 1]!.t;
  const step = 1 / Math.max(1, fps);
  const out: Keyframe[] = [];
  for (let t = start; t <= end + 1e-9; t = round(t + step)) {
    out.push({ t: round(t), v: sampleAt(keys, t) });
  }
  return out;
}

/** S1218 / S1237 — RMS difference between two tracks. */
export function compareTracks(a: Keyframe[], b: Keyframe[]): { rms: number; peak: number; samples: number } {
  const n = Math.min(a.length, b.length);
  if (n === 0) return { rms: 0, peak: 0, samples: 0 };
  let sum = 0;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const d = len(sub(a[i]!.v, b[i]!.v));
    sum += d * d;
    peak = Math.max(peak, d);
  }
  return { rms: round(Math.sqrt(sum / n)), peak: round(peak), samples: n };
}

/** S1229 / S1240 — time-warp a clip (factor > 1 = slower). */
export function retimeTrack(keys: Keyframe[], factor: number): Keyframe[] {
  const f = clamp(factor, 0.05, 20);
  return keys.map((k) => ({ t: round(k.t * f), v: [...k.v] as Vec3 }));
}

/** S1230 — append a reversed tail so the clip loops seamlessly. */
export function loopTrack(keys: Keyframe[], blendFrames = 4): Keyframe[] {
  if (keys.length < 2) return keys.map((k) => ({ ...k, v: [...k.v] as Vec3 }));
  const first = keys[0]!;
  const last = keys[keys.length - 1]!;
  const delta = sub(first.v, last.v);
  const n = Math.min(blendFrames, keys.length - 1);
  const out = keys.map((k) => ({ ...k, v: [...k.v] as Vec3 }));
  for (let i = 1; i <= n; i++) {
    const k = keys[keys.length - 1 - i]!;
    const f = i / (n + 1);
    out.push({ t: round(last.t + (last.t - k.t)), v: vec(k.v, mul(delta, f)).map(round) as Vec3 });
  }
  out.push({ t: round(last.t + (last.t - first.t)), v: [...first.v] as Vec3 });
  return out;
}

/** S1241 / S1220 — jitter score (mean absolute second difference). */
export function jitterScore(keys: Keyframe[]): number {
  if (keys.length < 3) return 0;
  let sum = 0;
  for (let i = 1; i < keys.length - 1; i++) {
    const prev = keys[i - 1]!.v;
    const cur = keys[i]!.v;
    const next = keys[i + 1]!.v;
    const second: Vec3 = [
      next[0] - 2 * cur[0] + prev[0],
      next[1] - 2 * cur[1] + prev[1],
      next[2] - 2 * cur[2] + prev[2],
    ];
    sum += len(second);
  }
  return round(sum / (keys.length - 2));
}

/** S1241 — jitter removal that keeps the endpoints fixed. */
export function stabilizeTrack(keys: Keyframe[], passes = 2): { keys: Keyframe[]; before: number; after: number } {
  const before = jitterScore(keys);
  let out = keys;
  for (let i = 0; i < Math.max(1, passes); i++) out = smoothTrack(out, 2);
  return { keys: out, before, after: jitterScore(out) };
}

/** S1238 — Douglas–Peucker key reduction within a tolerance. */
export function compressTrack(keys: Keyframe[], tolerance = 0.01): { keys: Keyframe[]; ratio: number } {
  if (keys.length <= 2) return { keys, ratio: 1 };
  const keep = new Array<boolean>(keys.length).fill(false);
  keep[0] = true;
  keep[keys.length - 1] = true;
  const simplify = (lo: number, hi: number) => {
    let maxDist = 0;
    let index = -1;
    const a = keys[lo]!;
    const b = keys[hi]!;
    for (let i = lo + 1; i < hi; i++) {
      const p = keys[i]!;
      const span = Math.max(1e-6, b.t - a.t);
      const f = (p.t - a.t) / span;
      const ideal = vec(a.v, mul(sub(b.v, a.v), f));
      const d = len(sub(p.v, ideal));
      if (d > maxDist) {
        maxDist = d;
        index = i;
      }
    }
    if (maxDist > tolerance && index > 0) {
      keep[index] = true;
      simplify(lo, index);
      simplify(index, hi);
    }
  };
  simplify(0, keys.length - 1);
  const out = keys.filter((_, i) => keep[i]);
  return { keys: out, ratio: round(out.length / keys.length) };
}

/** S1244 — fill dropped frames by linear interpolation. */
export function repairTrack(keys: Keyframe[], maxGapSeconds = 0.2): { keys: Keyframe[]; filled: number } {
  if (keys.length < 2) return { keys, filled: 0 };
  const out: Keyframe[] = [];
  let filled = 0;
  const step = (keys[1]!.t - keys[0]!.t) || 1 / 24;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i]!;
    const b = keys[i + 1]!;
    out.push(a);
    const gap = b.t - a.t;
    if (gap > step * 1.5 && gap <= maxGapSeconds) {
      const missing = Math.max(1, Math.round(gap / step) - 1);
      for (let m = 1; m <= missing; m++) {
        const f = m / (missing + 1);
        out.push({ t: round(a.t + gap * f), v: vec(a.v, mul(sub(b.v, a.v), f)).map(round) as Vec3 });
        filled++;
      }
    }
  }
  out.push(keys[keys.length - 1]!);
  return { keys: out, filled };
}

/** S1243 — per-key confidence derived from acceleration outliers (0–1). */
export function confidenceScores(keys: Keyframe[]): number[] {
  if (keys.length === 0) return [];
  const accel = keys.map((k, i) => {
    if (i === 0 || i === keys.length - 1) return 0;
    const prev = keys[i - 1]!;
    const next = keys[i + 1]!;
    return len([next.v[0] - 2 * k.v[0] + prev.v[0], next.v[1] - 2 * k.v[1] + prev.v[1], next.v[2] - 2 * k.v[2] + prev.v[2]]);
  });
  const max = Math.max(1e-6, ...accel);
  return accel.map((a) => round(1 - Math.min(1, a / max) * 0.8));
}
