/**
 * Batch 2 — Facial animation maths (S1251–S1300)
 * ──────────────────────────────────────────────
 * Deterministic blendshape / viseme / curve operations. Phoneme→viseme mapping
 * is a real rule table (ARPAbet), not a guess; anything needing a trained
 * landmark model is registered as provider-dependent, not faked here.
 */

export type Point = [number, number];
export type Weights = Record<string, number>;

const round = (n: number) => Math.round(n * 1e4) / 1e4;

/** Deterministic PRNG (mulberry32) so procedural results are reproducible. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** S1251 — normalise landmark points to a centred, unit-scale space. */
export function normalizeLandmarks(points: Point[]): {
  points: Point[];
  center: Point;
  scale: number;
} {
  if (points.length === 0) return { points: [], center: [0, 0], scale: 1 };
  const cx = points.reduce((n, p) => n + p[0], 0) / points.length;
  const cy = points.reduce((n, p) => n + p[1], 0) / points.length;
  const spread = Math.max(
    ...points.map((p) => Math.max(Math.abs(p[0] - cx), Math.abs(p[1] - cy))),
    1e-6,
  );
  return {
    points: points.map((p) => [round((p[0] - cx) / spread), round((p[1] - cy) / spread)] as Point),
    center: [round(cx), round(cy)],
    scale: round(spread),
  };
}

/** S1253 — apply blendshape deltas by weight, returning the deformed points. */
export function applyBlendshapes(
  base: Point[],
  shapes: Record<string, { deltas: Point[]; weight: number }>,
): Point[] {
  const out = base.map((p) => [...p] as Point);
  for (const shape of Object.values(shapes)) {
    const w = shape.weight;
    if (!w) continue;
    shape.deltas.forEach((d, i) => {
      if (!out[i]) return;
      out[i] = [round(out[i]![0] + d[0] * w), round(out[i]![1] + d[1] * w)];
    });
  }
  return out;
}

/** S1259 — ARPAbet phoneme → viseme class (real table). */
const VISEME_TABLE: Record<string, string> = {
  AA: "AA", AE: "AA", AH: "AA", AO: "AA",
  EH: "E", EY: "E", ER: "E",
  IH: "I", IY: "I", Y: "I",
  OW: "O", OY: "O", UH: "U", UW: "U", W: "U",
  B: "MBP", M: "MBP", P: "MBP",
  F: "FV", V: "FV",
  TH: "TH", DH: "TH",
  T: "TD", D: "TD", N: "TD", L: "TD", S: "TD", Z: "TD", R: "TD",
  K: "KG", G: "KG", NG: "KG", HH: "KG",
  CH: "CH", JH: "CH", SH: "CH", ZH: "CH",
};
export const VISEMES = ["AA", "E", "I", "O", "U", "MBP", "FV", "TH", "TD", "KG", "CH", "SIL"] as const;

export function visemeForPhoneme(phoneme: string): string {
  return VISEME_TABLE[phoneme.trim().toUpperCase()] ?? "SIL";
}

/** Rough grapheme→phoneme rules, sufficient for timing previews (documented). */
export function phonemesFromWord(word: string): string[] {
  const w = word.toLowerCase().replace(/[^a-z']/g, "");
  if (!w) return [];
  const out: string[] = [];
  for (let i = 0; i < w.length; i++) {
    const c = w[i]!;
    const next = w[i + 1];
    if (c === "t" && next === "h") { out.push("TH"); i++; continue; }
    if (c === "c" && next === "h") { out.push("CH"); i++; continue; }
    if (c === "s" && next === "h") { out.push("SH"); i++; continue; }
    if (c === "a") out.push(i === w.length - 1 ? "AH" : "AE");
    else if (c === "e") out.push("EH");
    else if (c === "i") out.push("IH");
    else if (c === "o") out.push("OW");
    else if (c === "u") out.push("AH");
    else if (c === "y") out.push("IY");
    else if ("bmp".includes(c)) out.push(c.toUpperCase());
    else if ("fv".includes(c)) out.push(c.toUpperCase());
    else if ("tdnlrsz".includes(c)) out.push(c.toUpperCase());
    else if ("kg".includes(c)) out.push(c.toUpperCase());
    else if ("j".includes(c)) out.push("JH");
    else if ("hw".includes(c)) out.push(c === "w" ? "W" : "HH");
    else if (c === "q") out.push("K");
    else if (c === "x") out.push("K");
    else if (c === " ") out.push("SIL");
  }
  return out;
}

/** S1258 / S1259 — text → viseme timeline (deterministic, no model). */
export function visemeTimeline(text: string, wordsPerSecond = 2.6): Array<{ viseme: string; start: number; end: number }> {
  const words = text.split(/\s+/).filter(Boolean);
  const perWord = 1 / Math.max(0.5, wordsPerSecond);
  const out: Array<{ viseme: string; start: number; end: number }> = [];
  let t = 0;
  for (const word of words) {
    const ph = phonemesFromWord(word);
    const step = perWord / Math.max(1, ph.length);
    for (const p of ph) {
      out.push({ viseme: visemeForPhoneme(p), start: round(t), end: round(t + step) });
      t += step;
    }
    t += perWord * 0.15;
  }
  return out;
}

/** S1263 / S1296 — interpolate between two weight poses. */
export function interpolateWeights(a: Weights, b: Weights, t: number): Weights {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const f = Math.min(1, Math.max(0, t));
  const out: Weights = {};
  for (const k of keys) out[k] = round((a[k] ?? 0) * (1 - f) + (b[k] ?? 0) * f);
  return out;
}

/** S1287 — build a frame-by-frame transition between two expressions. */
export function expressionTransition(a: Weights, b: Weights, frames = 8): Weights[] {
  const n = Math.max(1, Math.round(frames));
  return Array.from({ length: n + 1 }, (_, i) => interpolateWeights(a, b, i / n));
}

/** S1280 — blend multiple weighted expression layers, normalised. */
export function blendExpressionLayers(layers: Array<{ weights: Weights; weight: number }>): Weights {
  const total = layers.reduce((n, l) => n + l.weight, 0);
  if (total <= 0) return {};
  const out: Weights = {};
  for (const layer of layers) {
    for (const [k, v] of Object.entries(layer.weights)) {
      out[k] = round((out[k] ?? 0) + (v * layer.weight) / total);
    }
  }
  return out;
}

/** S1293 — left/right asymmetry magnitude for mirrored shape pairs. */
export function symmetryReport(weights: Weights): { pairs: Array<{ left: string; right: string; delta: number }>; maxDelta: number } {
  const pairs: Array<{ left: string; right: string; delta: number }> = [];
  for (const key of Object.keys(weights)) {
    if (!key.endsWith("_L")) continue;
    const rightKey = `${key.slice(0, -2)}_R`;
    const left = weights[key] ?? 0;
    const right = weights[rightKey] ?? 0;
    pairs.push({ left: key, right: rightKey, delta: round(left - right) });
  }
  return { pairs, maxDelta: round(Math.max(0, ...pairs.map((p) => Math.abs(p.delta)))) };
}

/** S1293 — mirror left/right weights to enforce symmetry. */
export function symmetrizeWeights(weights: Weights): Weights {
  const out: Weights = { ...weights };
  for (const key of Object.keys(weights)) {
    if (!key.endsWith("_L")) continue;
    const rightKey = `${key.slice(0, -2)}_R`;
    const avg = round(((weights[key] ?? 0) + (weights[rightKey] ?? 0)) / 2);
    out[key] = avg;
    out[rightKey] = avg;
  }
  return out;
}

/** S1264 — asymmetric control: hold one side while the other animates. */
export function asymmetricPose(left: Weights, right: Weights, mix = 0.5): Weights {
  const out: Weights = {};
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  for (const k of keys) {
    const isLeft = k.endsWith("_L") || /left/i.test(k);
    const src = isLeft ? left : right;
    const other = isLeft ? right : left;
    const own = src[k] ?? 0;
    const alt = other[k] ?? own;
    out[k] = round(own * (1 - mix) + alt * mix);
  }
  return out;
}

/** S1272 — blink curve: 0 open → 1 closed → 0, with a hold at the top. */
export function blinkCurve(frames = 8, closure = 1): number[] {
  const n = Math.max(3, Math.round(frames));
  return Array.from({ length: n }, (_, i) => {
    const f = i / (n - 1);
    const v = f <= 0.5 ? f * 2 : (1 - f) * 2;
    return round(Math.min(1, v) * closure);
  });
}

/** S1255 / S1273 — gaze angles from eye position toward a target. */
export function gazeAngles(eye: Point, target: Point, maxDegrees = 35): { yaw: number; pitch: number; clamped: boolean } {
  const dx = target[0] - eye[0];
  const dy = target[1] - eye[1];
  // Forward is -y: a target straight ahead gives yaw 0, to the side gives ±90°.
  const yawRaw = (Math.atan2(dx, Math.max(1e-4, -dy)) * 180) / Math.PI;
  const pitchRaw = (Math.atan2(-dy, Math.max(1e-4, Math.hypot(dx, 0.25))) * 180) / Math.PI;
  const yaw = round(Math.max(-maxDegrees, Math.min(maxDegrees, yawRaw)));
  const pitch = round(Math.max(-maxDegrees, Math.min(maxDegrees, pitchRaw)));
  return { yaw, pitch, clamped: Math.abs(yawRaw) > maxDegrees || Math.abs(pitchRaw) > maxDegrees };
}

/** S1265 / S1285 — suppress jitter in a curve of weights. */
export function smoothCurve(values: number[], radius = 1): number[] {
  if (values.length < 3) return [...values];
  const r = Math.max(1, Math.floor(radius));
  return values.map((v, i) => {
    if (i === 0 || i === values.length - 1) return v;
    const slice = values.slice(Math.max(0, i - r), Math.min(values.length, i + r + 1));
    return round(slice.reduce((n, s) => n + s, 0) / slice.length);
  });
}

/** S1294 — procedural variation that stays within non-negative weights. */
export function proceduralVariation(base: Weights, seed = 1, amount = 0.05): Weights {
  const random = rng(seed);
  const out: Weights = {};
  for (const [k, v] of Object.entries(base)) {
    const delta = (random() * 2 - 1) * amount;
    out[k] = round(Math.min(1, Math.max(0, v + delta)));
  }
  return out;
}

/** S1292 — keyframe curve for one shape, with easing. */
export function curveSamples(keys: Array<{ t: number; v: number }>, frames = 24): number[] {
  if (keys.length === 0) return [];
  const sorted = [...keys].sort((a, b) => a.t - b.t);
  const start = sorted[0]!.t;
  const end = sorted[sorted.length - 1]!.t;
  const span = Math.max(1e-6, end - start);
  return Array.from({ length: Math.max(2, frames) }, (_, i) => {
    const t = start + (span * i) / Math.max(1, frames - 1);
    let prev = sorted[0]!;
    for (const k of sorted) {
      if (k.t >= t) {
        const f = Math.min(1, Math.max(0, (t - prev.t) / Math.max(1e-6, k.t - prev.t)));
        const eased = f * f * (3 - 2 * f); // smoothstep
        return round(prev.v + (k.v - prev.v) * eased);
      }
      prev = k;
    }
    return round(sorted[sorted.length - 1]!.v);
  });
}

/** S1279 — map a named expression onto blendshape weights. */
export function mapExpression(name: string, intensity = 1): Weights {
  const e = name.trim().toLowerCase();
  const table: Record<string, Weights> = {
    neutral: {},
    smile: { mouthSmile_L: 0.7, mouthSmile_R: 0.7, cheekRaise_L: 0.3, cheekRaise_R: 0.3 },
    angry: { browDown_L: 0.8, browDown_R: 0.8, jawOpen: 0.15, mouthPress_L: 0.4, mouthPress_R: 0.4 },
    sad: { browInnerUp: 0.7, mouthFrown_L: 0.6, mouthFrown_R: 0.6, eyeSquint_L: 0.2, eyeSquint_R: 0.2 },
    surprise: { browInnerUp: 0.9, jawOpen: 0.6, eyeWide_L: 0.8, eyeWide_R: 0.8 },
    fear: { browInnerUp: 0.8, eyeWide_L: 0.6, eyeWide_R: 0.6, mouthStretch_L: 0.5, mouthStretch_R: 0.5 },
  };
  const base = table[e] ?? {};
  const out: Weights = {};
  for (const [k, v] of Object.entries(base)) out[k] = round(v * Math.min(1, Math.max(0, intensity)));
  return out;
}
