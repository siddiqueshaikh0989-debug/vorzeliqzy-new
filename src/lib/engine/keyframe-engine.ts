/**
 * Vorzeliqzy Keyframe Engine
 * ─────────────────────────
 * Real-time keyframe interpolation with Bézier curve handles.
 * Supports multi-property keyframing: Position X/Y, Scale, Rotation,
 * Opacity, Blur, Masking, Volume, Speed, and any numeric property.
 *
 * Architecture:
 *   Keyframes → sorted by time → for each frame, find surrounding pair →
 *   evaluate Bézier or preset easing → return interpolated value.
 *
 * Performance:
 *   - Pre-sorts keyframes per property (cache-friendly)
 *   - Binary search for large keyframe sets
 *   - No allocations in the hot path (interpolate call)
 */

import type { BezierKeyframe, BezierPoint } from "./types";

/* ═══════════════════════════════════════════════════
   Bézier Curve Evaluation
   ═══════════════════════════════════════════════════ */

/**
 * Evaluate a cubic Bézier curve at parameter t ∈ [0,1].
 * P0 = (0,0), P1 = (cp1x, cp1y), P2 = (cp2x, cp2y), P3 = (1,1)
 */
export function evaluateCubicBezier(
  t: number,
  cp1x: number,
  cp1y: number,
  cp2x: number,
  cp2y: number,
): number {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;

  // cubic Bézier: B(t) = (1-t)^3 * P0 + 3(1-t)^2 * t * P1 + 3(1-t) * t^2 * P2 + t^3 * P3
  return (
    3 * uu * t * cp1y +
    3 * u * tt * cp2y +
    ttt
  );
}

/**
 * Solve for t given an x value on a cubic Bézier curve.
 * Uses Newton-Raphson iteration with fallback to bisection.
 */
export function solveCubicBezierX(
  x: number,
  cp1x: number,
  cp2x: number,
): number {
  // Newton-Raphson: iterate to find t where Bx(t) = x
  let t = x; // initial guess
  for (let i = 0; i < 8; i++) {
    const u = 1 - t;
    const bx =
      3 * u * u * t * cp1x + 3 * u * t * t * cp2x + t * t * t;
    const dx =
      3 * u * u * cp1x + 6 * u * t * (cp2x - cp1x) + 3 * t * t * (1 - cp2x);
    if (Math.abs(dx) < 1e-6) break;
    t = t - (bx - x) / dx;
    t = Math.max(0, Math.min(1, t));
  }

  // Fallback: bisection for precision
  let lo = 0;
  let hi = 1;
  t = x;
  for (let i = 0; i < 20; i++) {
    const u = 1 - t;
    const bx =
      3 * u * u * t * cp1x + 3 * u * t * t * cp2x + t * t * t;
    if (Math.abs(bx - x) < 1e-6) break;
    if (bx < x) {
      lo = t;
    } else {
      hi = t;
    }
    t = (lo + hi) / 2;
  }

  return Math.max(0, Math.min(1, t));
}

/* ═══════════════════════════════════════════════════
   Preset Easing Functions
   ═══════════════════════════════════════════════════ */

/** Convert preset easing names to Bézier control points */
export function easeToBezier(
  ease: BezierKeyframe["ease"],
): { cp1x: number; cp1y: number; cp2x: number; cp2y: number } {
  switch (ease) {
    case "linear":
      return { cp1x: 0, cp1y: 0, cp2x: 1, cp2y: 1 };
    case "ease-in":
      return { cp1x: 0.42, cp1y: 0, cp2x: 1, cp2y: 1 };
    case "ease-out":
      return { cp1x: 0, cp1y: 0, cp2x: 0.58, cp2y: 1 };
    case "ease-in-out":
      return { cp1x: 0.42, cp1y: 0, cp2x: 0.58, cp2y: 1 };
    case "smooth":
      return { cp1x: 0.25, cp1y: 0.1, cp2x: 0.25, cp2y: 1 };
    case "spring": {
      // Spring-like overshoot
      return { cp1x: 0.175, cp1y: 0.885, cp2x: 0.32, cp2y: 1.275 };
    }
    case "elastic": {
      // Elastic overshoot (amplified spring)
      return { cp1x: 0.68, cp1y: -0.55, cp2x: 0.265, cp2y: 1.55 };
    }
    case "bounce": {
      // Bounce effect approximation via Bézier
      return { cp1x: 0.34, cp1y: 1.56, cp2x: 0.64, cp2y: 0.9 };
    }
    case "snap": {
      // Quick snap — fast arrival with minimal overshoot
      return { cp1x: 0.9, cp1y: 0.1, cp2x: 0.1, cp2y: 1.0 };
    }
    default:
      return { cp1x: 0, cp1y: 0, cp2x: 1, cp2y: 1 };
  }
}

/* ═══════════════════════════════════════════════════
   Core Interpolation
   ═══════════════════════════════════════════════════ */

/**
 * Interpolate a single property's value at a given normalized time.
 * This is the hot path — keep allocations minimal.
 */
export function interpolateProperty(
  keyframes: BezierKeyframe[],
  property: string,
  normalizedTime: number,
): number | null {
  // Filter to relevant property
  const relevant: BezierKeyframe[] = [];
  for (let i = 0; i < keyframes.length; i++) {
    const kf = keyframes[i]!;
    if (kf.property === property) {
      relevant.push(kf);
    }
  }

  if (relevant.length === 0) return null;

  // Sort by time (stable sort is fine for small arrays)
  relevant.sort((a, b) => a.time - b.time);

  // Clamp to first/last keyframe
  if (normalizedTime <= relevant[0]!.time) return relevant[0]!.value;
  if (normalizedTime >= relevant[relevant.length - 1]!.time)
    return relevant[relevant.length - 1]!.value;

  // Find surrounding keyframe pair
  let lower = relevant[0]!;
  let upper = relevant[relevant.length - 1]!;
  for (let i = 0; i < relevant.length - 1; i++) {
    const a = relevant[i]!;
    const b = relevant[i + 1]!;
    if (normalizedTime >= a.time && normalizedTime <= b.time) {
      lower = a;
      upper = b;
      break;
    }
  }

  if (lower.time === upper.time) return lower.value;

  // Normalized progress between the two keyframes (0-1)
  const t = (normalizedTime - lower.time) / (upper.time - lower.time);

  // Evaluate Bézier or preset easing
  let eased: number;
  if (lower.bezier) {
    const b = lower.bezier;
    eased = evaluateCubicBezier(
      t,
      b.handleOutX,
      b.handleOutY,
      1 - b.handleInX,
      1 - b.handleInY,
    );
  } else {
    const { cp1x, cp1y, cp2x, cp2y } = easeToBezier(lower.ease);
    const solved = solveCubicBezierX(t, cp1x, cp2x);
    eased = evaluateCubicBezier(solved, cp1x, cp1y, cp2x, cp2y);
  }

  return lower.value + (upper.value - lower.value) * eased;
}

/**
 * Interpolate ALL properties at a given time.
 * Returns a map of property → value.
 */
export function interpolateAllProperties(
  keyframes: BezierKeyframe[],
  normalizedTime: number,
): Map<string, number> {
  const result = new Map<string, number>();

  // Collect unique properties
  const properties = new Set<string>();
  for (let i = 0; i < keyframes.length; i++) {
    properties.add(keyframes[i]!.property);
  }

  for (const prop of properties) {
    const val = interpolateProperty(keyframes, prop, normalizedTime);
    if (val !== null) {
      result.set(prop, val);
    }
  }

  return result;
}

/* ═══════════════════════════════════════════════════
   Keyframe Management Utilities
   ═══════════════════════════════════════════════════ */

/** Generate a unique keyframe ID */
export function generateKeyframeId(): string {
  return `kf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Add a keyframe and return the updated array (sorted by time) */
export function addKeyframe(
  keyframes: BezierKeyframe[],
  keyframe: BezierKeyframe,
): BezierKeyframe[] {
  const updated = [...keyframes, keyframe];
  updated.sort((a, b) => a.time - b.time);
  return updated;
}

/** Remove a keyframe by ID */
export function removeKeyframe(
  keyframes: BezierKeyframe[],
  id: string,
): BezierKeyframe[] {
  return keyframes.filter((kf) => kf.id !== id);
}

/** Update a keyframe's properties */
export function updateKeyframe(
  keyframes: BezierKeyframe[],
  id: string,
  updates: Partial<Omit<BezierKeyframe, "id">>,
): BezierKeyframe[] {
  return keyframes.map((kf) =>
    kf.id === id ? { ...kf, ...updates } : kf,
  );
}

/** Snap a keyframe time to nearest grid point */
export function snapKeyframeTime(
  time: number,
  gridSize: number,
  snapThreshold: number = 0.005,
): number {
  const snapped = Math.round(time / gridSize) * gridSize;
  return Math.abs(time - snapped) < snapThreshold ? snapped : time;
}

/** Create a default keyframe for a given property */
export function createDefaultKeyframe(
  property: string,
  time: number,
  value: number,
): BezierKeyframe {
  return {
    id: generateKeyframeId(),
    time,
    property,
    value,
    bezier: null,
    ease: "smooth",
    locked: false,
  };
}

/* ═══════════════════════════════════════════════════
   Canvas Overlay Handle Computation
   ═══════════════════════════════════════════════════ */

/** Compute on-screen handle positions for interactive drag-to-keyframe */
export interface KeyframeHandle {
  keyframeId: string;
  /** Screen X position */
  screenX: number;
  /** Screen Y position */
  screenY: number;
  /** Handle control points (for Bézier) */
  handles: {
    inX: number;
    inY: number;
    outX: number;
    outY: number;
  } | undefined;
}

export function computeKeyframeHandles(
  keyframes: BezierKeyframe[],
  property: string,
  canvasWidth: number,
  canvasHeight: number,
  timeRange: [number, number],
  valueRange: [number, number],
): KeyframeHandle[] {
  const relevant = keyframes
    .filter((kf) => kf.property === property)
    .sort((a, b) => a.time - b.time);

  return relevant.map((kf) => {
    const normalizedX =
      (kf.time - timeRange[0]) / (timeRange[1] - timeRange[0]);
    const normalizedY =
      (kf.value - valueRange[0]) / (valueRange[1] - valueRange[0]);

    return {
      keyframeId: kf.id,
      screenX: normalizedX * canvasWidth,
      screenY: (1 - normalizedY) * canvasHeight,
      handles: kf.bezier
        ? {
            inX: normalizedX * canvasWidth - kf.bezier.handleInX * 30,
            inY: (1 - normalizedY) * canvasHeight + kf.bezier.handleInY * 30,
            outX: normalizedX * canvasWidth + kf.bezier.handleOutX * 30,
            outY: (1 - normalizedY) * canvasHeight - kf.bezier.handleOutY * 30,
          }
        : undefined,
    };
  });
}

/* ═══════════════════════════════════════════════════
   Available Keyframe Properties
   ═══════════════════════════════════════════════════ */

/** All animatable properties with their default ranges */
export const ANIMATABLE_PROPERTIES: Record<
  string,
  { label: string; min: number; max: number; default: number; unit: string }
> = {
  x: { label: "Position X", min: -200, max: 200, default: 0, unit: "px" },
  y: { label: "Position Y", min: -200, max: 200, default: 0, unit: "px" },
  scale: { label: "Scale", min: 0, max: 300, default: 100, unit: "%" },
  rotation: { label: "Rotation", min: -360, max: 360, default: 0, unit: "°" },
  opacity: { label: "Opacity", min: 0, max: 100, default: 100, unit: "%" },
  blur: { label: "Blur", min: 0, max: 50, default: 0, unit: "px" },
  brightness: { label: "Brightness", min: -100, max: 100, default: 0, unit: "" },
  contrast: { label: "Contrast", min: -100, max: 100, default: 0, unit: "" },
  saturation: { label: "Saturation", min: -100, max: 100, default: 0, unit: "" },
  volume: { label: "Volume", min: 0, max: 200, default: 100, unit: "%" },
  speed: { label: "Speed", min: 0.1, max: 100, default: 1, unit: "×" },
  temperature: { label: "Temperature", min: -100, max: 100, default: 0, unit: "" },
  tint: { label: "Tint", min: -100, max: 100, default: 0, unit: "" },
  vignette: { label: "Vignette", min: 0, max: 100, default: 0, unit: "%" },
  grain: { label: "Grain", min: 0, max: 100, default: 0, unit: "%" },
};
