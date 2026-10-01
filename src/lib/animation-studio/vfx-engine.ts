/* ═══════ Effects + Visual Animation Core — pure VFX evaluation engine ═══════
   ONE evaluation path for the VFX passes on the Animation Stage (VfxPass,
   SpeedLinesPass, CrowdPass, EmitterPass) and their panels. Deterministic
   from (data, time): previews and exports match. NaN/∞-safe everywhere.

   Reuses — does NOT duplicate — the existing systems:
   • easeValueAt                    → the single easing sampler (curve parity)
   • layerValueAt                   → keyframed layer position (motion-linked)
   • layerMotionAt / layerJiggleAt  → procedural motion incl. AF-172 jiggle
   • motionUAt / pathPosAt          → the shot's ONE motion-path engine
   • CameraSample (cameraAt)        → the ONE camera evaluation
   Parameter keyframes reuse the LayerKeyframe easing model (VfxKeyframe). */

import type { CameraSample } from "./scene-craft";
import { parallaxAt } from "./scene-craft";
import type { AnimShot, VfxFollow, VfxLayer, VfxProp } from "./types";
import {
  easeValueAt,
  layerJiggleAt,
  layerMotionAt,
  layerValueAt,
  motionUAt,
  pathPosAt,
} from "./types";

/* ─── Safe numeric parameter access ─── */

/** Clamp to a finite range; NaN/±∞/non-number → fallback. */
export function safeNum(n: number | undefined, min: number, max: number, fallback: number): number {
  if (typeof n !== "number" || Number.isNaN(n) || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** A VFX layer's animatable scalar parameters (all 0-100, wind ±100). */
export interface VfxSample {
  density: number;
  speed: number;
  wind: number;
  size: number;
  opacity: number;
}

/** Static params with full malformed-data safety. */
export function safeVfxParams(v: VfxLayer): VfxSample {
  return {
    density: safeNum(v.density, 0, 100, 40),
    speed: safeNum(v.speed, 0, 100, 40),
    wind: safeNum(v.wind, -100, 100, 0),
    size: safeNum(v.size, 0, 100, 10),
    opacity: safeNum(v.opacity, 0, 100, 60),
  };
}

/* ─── VFX parameter keyframes (same easing model as layer keys) ─── */

/** One easing path (easeValueAt) over a property's sorted keys. */
export function vfxValueAt(keys: VfxLayer["keys"], prop: VfxProp, t: number): number | null {
  if (!Array.isArray(keys) || keys.length === 0) return null;
  const kfs = keys
    .filter((k) => k && k.prop === prop && Number.isFinite(k.t) && Number.isFinite(k.value))
    .sort((a, b) => a.t - b.t);
  if (kfs.length === 0) return null;
  const first = kfs[0]!;
  if (t <= first.t) return first.value;
  const last = kfs[kfs.length - 1]!;
  if (t >= last.t) return last.value;
  let a = kfs[0]!;
  let b = kfs[kfs.length - 1]!;
  for (let i = 0; i < kfs.length - 1; i++) {
    const k1 = kfs[i]!;
    const k2 = kfs[i + 1]!;
    if (t >= k1.t && t <= k2.t) {
      a = k1;
      b = k2;
      break;
    }
  }
  const span = b.t - a.t || 1;
  const raw = (t - a.t) / span;
  const eased = easeValueAt(b.ease, b.cubic, raw); // ← the ONE sampler
  return a.value + (b.value - a.value) * eased;
}

/** Full parameter sample at time t: keyframed where keys exist, static otherwise. */
export function vfxSampleAt(v: VfxLayer, t: number): VfxSample {
  const base = safeVfxParams(v);
  const k = (p: VfxProp) => {
    const sampled = vfxValueAt(v.keys, p, t);
    return sampled == null ? base[p] : Math.min(100, Math.max(0, sampled));
  };
  const windK = vfxValueAt(v.keys, "wind", t);
  return {
    density: k("density"),
    speed: k("speed"),
    wind: windK == null ? base.wind : Math.min(100, Math.max(-100, windK)),
    size: k("size"),
    opacity: k("opacity"),
  };
}

/* ─── Dynamics presets (deterministic parameter recipes, kind untouched) ─── */

export type VfxDynamicsPreset = "burst" | "drift" | "storm" | "ambience";

/** Preset patch for a VFX layer — returns only the fields it changes. */
export function vfxDynamicsPreset(p: VfxDynamicsPreset): Partial<VfxLayer> {
  switch (p) {
    case "burst":
      return { density: 70, speed: 90, wind: 0, size: 8, opacity: 90 };
    case "drift":
      return { density: 45, speed: 15, wind: 20, size: 12, opacity: 55 };
    case "storm":
      return { density: 90, speed: 100, wind: 60, size: 15, opacity: 80 };
    case "ambience":
      return { density: 25, speed: 8, wind: 5, size: 10, opacity: 30 };
  }
}

/* ─── Motion-linked origins (deterministic, reuses the ONE motion systems) ─── */

function clampPct(n: number): number {
  return safeNum(n, 0, 100, 50);
}

/**
 * Resolve a follow target to a stage-% origin (the point an effect emits or
 * radiates from). Uses exactly the samplers LayerView uses — no second
 * motion evaluation anywhere.
 */
export function vfxOriginAt(
  follow: VfxFollow | undefined,
  followLayerId: string | null | undefined,
  shot: AnimShot,
  cam: CameraSample,
  time: number,
): { x: number; y: number } {
  if (follow === "layer" && followLayerId) {
    const layer = shot.layers.find((l) => l.id === followLayerId);
    if (!layer) return { x: 50, y: 50 };
    // Keyframed transform + parallax (same chain as LayerView).
    let x = layerValueAt(layer, "x", time) + parallaxAt(layer, cam).dx;
    let y = layerValueAt(layer, "y", time) + parallaxAt(layer, cam).dy;
    // Motion-path override when this layer is the attached one.
    const mp = shot.motionPath;
    if (mp.enabled && mp.attachedLayerId === layer.id && mp.points.length > 1) {
      const p = pathPosAt(mp.points, motionUAt(mp, time));
      if (p) return { x: clampPct(p.x), y: clampPct(p.y) };
    }
    // Procedural motion + AF-172 jiggle offsets (same numbers the layer draws with).
    const mo = layerMotionAt(layer.motion, time);
    const jg = layerJiggleAt(layer.jiggle, layer.motion, time);
    x += mo.dx + jg.dx;
    y += mo.dy + jg.dy;
    return { x: clampPct(x), y: clampPct(y) };
  }
  if (follow === "motion-path") {
    const mp = shot.motionPath;
    if (mp.enabled && mp.points.length > 1) {
      const p = pathPosAt(mp.points, motionUAt(mp, time));
      if (p) return { x: clampPct(p.x), y: clampPct(p.y) };
    }
    return { x: 50, y: 50 };
  }
  if (follow === "camera") {
    // The camera's focus point in stage coordinates (the ONE camera evaluation).
    return { x: clampPct(cam.x), y: clampPct(cam.y) };
  }
  return { x: 50, y: 50 };
}

/* ─── Impact-flash envelope (deterministic rise/decay pulse) ─── */

/**
 * 0→1→0 pulse with period `periodSec` (attack first, then linear decay).
 * NaN-safe (→0), non-positive period → 0, phase-aligned to t=0.
 */
export function impactEnvelope(t: number, periodSec: number, attackRatio = 0.15): number {
  if (typeof t !== "number" || !Number.isFinite(t)) return 0;
  if (typeof periodSec !== "number" || !Number.isFinite(periodSec) || periodSec <= 0) return 0;
  const u = t % periodSec;
  const attack = periodSec * Math.min(1, Math.max(0.01, attackRatio));
  if (u < attack) return u / attack;
  const decay = periodSec - attack;
  if (decay <= 0) return 1;
  return Math.max(0, 1 - (u - attack) / decay);
}
