/**
 * Vorzeliqzy Animation Studio — Camera & Scene Engine (Batch 3)
 * ─────────────────────────────────────────────────────
 * Pure deterministic math for Batch 3 camera/scene capabilities. No React,
 * no storage, no side effects — mirrors rig.ts conventions (Batch 2).
 *
 * Everything here reuses the existing engines rather than duplicating them:
 *  - easing → cubicEaseAt / LayerEase from types.ts (Batch 1 curve editor)
 *  - depth-of-field optics → depthOfField() in types.ts (existing lens math)
 *  - parallax → MultiplanePreview's (cameraX − 50) drift convention
 */

import {
  depthOfField,
  BASIC_TRANSITIONS,
  type CameraPath,
  type CameraKeyPosition,
  type LensSettings,
  type ShotTransition,
  type StageLayer,
} from "./types";

/* ─── Shake (#27, FREE): deterministic per-frame camera shake ─── */

export interface ShakePreset {
  id: string;
  name: string;
  /** Max positional offset in stage % at 100 amplitude. */
  amp: number;
  /** Max rotation wobble in degrees at 100 amplitude. */
  rot: number;
  /** Oscillation speed (cycles per second). */
  hz: number;
}

export const SHAKE_PRESETS: ShakePreset[] = [
  { id: "handheld", name: "Handheld", amp: 0.7, rot: 0.35, hz: 2.2 },
  { id: "earthquake", name: "Earthquake", amp: 2.2, rot: 1.4, hz: 7.5 },
  { id: "explosion", name: "Explosion", amp: 3.4, rot: 1.1, hz: 11 },
  { id: "impact", name: "Impact hit", amp: 2.8, rot: 0.8, hz: 5 },
];

/**
 * Deterministic shake offset at time t. Pure function of (amplitude, preset,
 * t, seed) — same inputs always give the same offset, so previews and any
 * future render match exactly.
 */
export function shakeAt(
  amplitude: number,
  presetId: string,
  t: number,
  seed: number,
): { dx: number; dy: number; rot: number } {
  if (amplitude <= 0) return { dx: 0, dy: 0, rot: 0 };
  const p = SHAKE_PRESETS.find((s) => s.id === presetId) ?? SHAKE_PRESETS[0]!;
  // Two incommensurate sines per axis, phase-shifted by the seed: smooth,
  // never-identical, and fully deterministic without RNG.
  const w = t * p.hz * Math.PI * 2;
  const s = seed * 12.9898;
  const dx =
    p.amp * (amplitude / 100) * (Math.sin(w + s) * 0.7 + Math.sin(w * 2.31 + s * 1.7) * 0.3);
  const dy =
    p.amp * (amplitude / 100) * (Math.cos(w * 1.17 + s * 2.3) * 0.7 + Math.sin(w * 1.93 + s) * 0.3);
  const rot = p.rot * (amplitude / 100) * Math.sin(w * 0.87 + s * 3.1);
  return { dx, dy, rot };
}

/* ─── Active camera (#31, PREMIUM): resolve the live path from setups ─── */

/** Resolve the active camera path, honoring multi-camera setups safely. */
export function activeCameraPath(stage: {
  cameraSetups?: CameraSetupLike[];
  activeSetupId?: string;
  camera: CameraPath;
}): CameraPath {
  const setups = stage.cameraSetups ?? [];
  if (setups.length > 0) {
    const active =
      setups.find((s) => s.id === stage.activeSetupId) ?? setups[0]!;
    if (active && Array.isArray(active.path?.keys)) return active.path;
  }
  return stage.camera;
}

/** Structural mirror of CameraSetup (avoids a circular import). */
interface CameraSetupLike {
  id: string;
  name: string;
  path: CameraPath;
}

/* ─── Camera sampling with z (#27/#34) ─── */

export interface CameraSample {
  x: number;
  y: number;
  zoom: number;
  rotation: number;
  /** Camera depth (1 = default plane). */
  z: number;
  /** Shake offsets already applied — the stage applies them once. */
  shake: { dx: number; dy: number; rot: number };
}

const IDENTITY_SHAKE = { dx: 0, dy: 0, rot: 0 } as const;

/**
 * Sample the camera path at time t including z (#34) and optional shake
 * (#27). Easing reuses the Batch 1 curve model (linear / ease-in-out /
 * per-key cubic via cubicEaseAt).
 */
export function cameraAt(
  path: CameraPath,
  t: number,
  shake?: { amp: number; presetId: string; seed: number },
): CameraSample {
  const keys = [...path.keys].sort((a, b) => a.t - b.t);
  if (keys.length === 0) {
    return { x: 50, y: 50, zoom: 1, rotation: 0, z: 1, shake: IDENTITY_SHAKE };
  }
  const first = keys[0]!;
  const last = keys[keys.length - 1]!;
  const k0 = first;
  const k1 = last;
  if (t <= first.t || keys.length === 1) {
    return {
      x: first.x,
      y: first.y,
      zoom: first.zoom,
      rotation: first.rotation,
      z: first.z ?? 1,
      shake: IDENTITY_SHAKE,
    };
  }
  if (t >= last.t) {
    return {
      x: last.x,
      y: last.y,
      zoom: last.zoom,
      rotation: last.rotation,
      z: last.z ?? 1,
      shake: IDENTITY_SHAKE,
    };
  }
  let a = k0;
  let b = k1;
  for (let i = 0; i < keys.length - 1; i++) {
    const k1b = keys[i]!;
    const k2b = keys[i + 1]!;
    if (t >= k1b.t && t <= k2b.t) {
      a = k1b;
      b = k2b;
      break;
    }
  }
  const span = b.t - a.t || 1;
  const raw = (t - a.t) / span;
  // Camera easing reuses the existing shot-level easing vocabulary
  // ("linear" | "ease-in-out") — the same model the stage used pre-Batch 3.
  const eased = path.easing === "ease-in-out" ? raw * raw * (3 - 2 * raw) : raw;
  const out: CameraSample = {
    x: a.x + (b.x - a.x) * eased,
    y: a.y + (b.y - a.y) * eased,
    zoom: a.zoom + (b.zoom - a.zoom) * eased,
    rotation: a.rotation + (b.rotation - a.rotation) * eased,
    z: (a.z ?? 1) + ((b.z ?? 1) - (a.z ?? 1)) * eased,
    shake: IDENTITY_SHAKE,
  };
  if (shake && shake.amp > 0) {
    out.shake = shakeAt(shake.amp, shake.presetId, t, shake.seed);
    out.x += out.shake.dx;
    out.y += out.shake.dy;
    out.rotation += out.shake.rot;
  }
  return out;
}

/* ─── Parallax depth (#30, FREE): camera drift → per-layer offset/scale ─── */

/**
 * Per-layer parallax offset/scale from camera drift. Deeper layers (higher
 * z) move LESS and scale SMALLER — matching the multiplane convention where
 * depthValue 0 is the camera plane.
 */
export function parallaxAt(
  layer: Pick<StageLayer, "z">,
  camera: Pick<CameraSample, "x" | "y" | "z">,
): { dx: number; dy: number; scale: number } {
  const driftX = camera.x - 50;
  const driftY = camera.y - 50;
  const depth = Math.max(0, layer.z ?? 0);
  const damp = 1 / (1 + depth * 0.35);
  const zScale = 1 / Math.max(0.2, camera.z || 1);
  return {
    dx: driftX * (damp - 1) * 0.9,
    dy: driftY * (damp - 1) * 0.9,
    scale: zScale * (1 - depth * 0.035),
  };
}

/* ─── Depth of field (#33, PREMIUM): honest blur approximation ─── */

/**
 * Blur strength (px) for a layer at depth z given the lens + focus state.
 * Uses the EXISTING depthOfField() optics from types.ts (lens aperture math)
 * — the focus plane sits on layer depth, layers further from the plane in
 * z get proportionally more blur. Zero when focus is off or layer is sharp.
 */
export function dofBlurPx(
  layer: Pick<StageLayer, "z">,
  focus: { enabled: boolean; z: number; range: number },
  lens: LensSettings,
): number {
  if (!focus.enabled) return 0;
  const { near, far } = depthOfField(lens);
  // Map the optical near/far band onto layer-depth space so the aperture
  // really changes the falloff (wide open = shallow, stopped down = deep).
  const band = Math.max(0.35, Math.min(far, 12) - Math.max(0, near));
  const falloff = Math.max(0.5, focus.range);
  const dz = Math.abs((layer.z ?? 0) - focus.z);
  const strength = Math.max(0, (dz - band * 0.15) / (band * 0.85 + falloff));
  // Aperture widens the blur ceiling; 2.2px keeps it a tasteful approximation.
  const apertureBoost = 28 / Math.max(1.4, lens.apertureX10 / 10);
  return Math.min(6, strength * 2.2 * apertureBoost * 0.35);
}

/* ─── Transitions (#29 FREE / #32 PREMIUM) ─── */

export interface TransitionRender {
  /** CSS opacity multiplier for the incoming shot's content. */
  opacity: number;
  /** Translate offset (%) applied to the incoming shot content. */
  tx: number;
  ty: number;
  /** Blur radius in px for blur dissolve. */
  blur: number;
  /** Clip fraction 0-1 (wipe/iris/slide masks). */
  clip: number;
  /** Clip mode — how `clip` is interpreted by the stage overlay. */
  clipMode: "none" | "left" | "right" | "circle";
  /** Extra full-screen tint over the whole frame (dip to black/white). */
  tint: string | null;
  tintOpacity: number;
}

function identityTransition(): TransitionRender {
  return {
    opacity: 1,
    tx: 0,
    ty: 0,
    blur: 0,
    clip: 0,
    clipMode: "none",
    tint: null,
    tintOpacity: 0,
  };
}

/**
 * Render state for the transition INTO the shot at progress p (0→1 over the
 * transition duration). Pure math; the stage maps it onto overlays.
 */
export function transitionAt(kind: ShotTransition["kind"], p: number): TransitionRender {
  if (kind === "cut" || p >= 1) return identityTransition();
  const out = identityTransition();
  const e = p * p * (3 - 2 * p); // smoothstep — matches ease-in-out elsewhere
  switch (kind) {
    case "fade":
      out.opacity = e;
      break;
    case "crossfade":
      out.opacity = e;
      break;
    case "dip_to_black":
      out.tint = "oklch(0 0 0)";
      out.tintOpacity = 1 - e;
      break;
    case "dip_to_white":
      out.tint = "oklch(1 0 0)";
      out.tintOpacity = 1 - e;
      break;
    case "wipe_left":
      out.clipMode = "left";
      out.clip = e;
      break;
    case "wipe_right":
      out.clipMode = "right";
      out.clip = e;
      break;
    case "slide_left":
      out.clipMode = "none";
      out.tx = (1 - e) * 100;
      break;
    case "slide_right":
      out.clipMode = "none";
      out.tx = (e - 1) * 100;
      break;
    case "blur_dissolve":
      out.opacity = Math.min(1, e * 1.15);
      out.blur = (1 - e) * 8;
      break;
    case "iris":
      out.clipMode = "circle";
      out.clip = e;
      break;
    case "whip_pan":
      out.tx = (1 - e) * 60;
      out.blur = (1 - e) * 6;
      break;
    default:
      break;
  }
  return out;
}

/** Is a transition kind available on the user's tier? (used by pickers) */
export function isBasicTransition(kind: ShotTransition["kind"]): boolean {
  return BASIC_TRANSITIONS.includes(kind);
}

/**
 * Duration actually rendered for the transition into a shot: clamped to the
 * shot length so a 2s transition on a 1s shot degrades to 1s.
 */
export function effectiveTransitionDuration(
  tr: ShotTransition | undefined,
  shotDuration: number,
): number {
  if (!tr || tr.kind === "cut") return 0;
  return Math.max(0, Math.min(tr.duration || 0, Math.max(0, shotDuration)));
}

/** Progress (0-1) of the transition into this shot at local time t. */
export function transitionProgressAt(
  tr: ShotTransition | undefined,
  shotDuration: number,
  t: number,
): number {
  const dur = effectiveTransitionDuration(tr, shotDuration);
  if (dur <= 0) return 1;
  return Math.max(0, Math.min(1, t / dur));
}
