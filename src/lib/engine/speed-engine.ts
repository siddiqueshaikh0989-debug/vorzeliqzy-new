/**
 * Vorzeliqzy Speed Engine
 * ──────────────────────
 * Speed ramping with Bézier curve control, presets, and pitch correction.
 * Supports 0.1x to 100x speed range with smooth interpolation.
 *
 * Architecture:
 *   Speed Curve Points → Bézier interpolation → per-frame speed value
 *   → cumulative time mapping → frame sampling with interpolation
 *
 * Performance:
 *   - Pre-computed speed lookup table (LUT) for real-time playback
 *   - Only recomputes when speed curve changes
 *   - Pitch correction via playback rate adjustment (Web Audio API)
 */

import type { SpeedPoint, SpeedRampPreset, SpeedCurve } from "./types";

/* ═══════════════════════════════════════════════════
   Speed Curve Interpolation
   ═══════════════════════════════════════════════════ */

/**
 * Evaluate speed at a normalized time using Bézier interpolation
 * between speed curve points.
 */
export function evaluateSpeedAt(
  points: SpeedPoint[],
  normalizedTime: number,
): number {
  if (points.length === 0) return 1;
  if (points.length === 1) return points[0]!.speed;

  // Sort by time
  const sorted = [...points].sort((a, b) => a.time - b.time);

  // Clamp
  if (normalizedTime <= sorted[0]!.time) return sorted[0]!.speed;
  if (normalizedTime >= sorted[sorted.length - 1]!.time)
    return sorted[sorted.length - 1]!.speed;

  // Find surrounding pair
  let lower = sorted[0]!;
  let upper = sorted[sorted.length - 1]!;
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i]!;
    const b = sorted[i + 1]!;
    if (normalizedTime >= a.time && normalizedTime <= b.time) {
      lower = a;
      upper = b;
      break;
    }
  }

  if (lower.time === upper.time) return lower.speed;

  // Bézier interpolation between points
  const t = (normalizedTime - lower.time) / (upper.time - lower.time);

  // Use the outgoing handle of lower and incoming handle of upper
  const cp1x = lower.handleOutX;
  const cp1y = lower.handleOutY;
  const cp2x = 1 - upper.handleInX;
  const cp2y = 1 - upper.handleInY;

  // Solve for t on the Bézier x-axis
  const solved = solveBezierT(t, cp1x, cp2x);
  const speedFraction = cubicBezier(solved, cp1y, cp2y);

  // Interpolate speed values
  return lower.speed + (upper.speed - lower.speed) * speedFraction;
}

/** Evaluate speed for CSS transform timing */
function cubicBezier(t: number, cp1y: number, cp2y: number): number {
  const u = 1 - t;
  return 3 * u * u * t * cp1y + 3 * u * t * t * cp2y + t * t * t;
}

function solveBezierT(x: number, cp1x: number, cp2x: number): number {
  let t = x;
  for (let i = 0; i < 8; i++) {
    const u = 1 - t;
    const bx = 3 * u * u * t * cp1x + 3 * u * t * t * cp2x + t * t * t;
    const dx =
      3 * u * u * cp1x + 6 * u * t * (cp2x - cp1x) + 3 * t * t * (1 - cp2x);
    if (Math.abs(dx) < 1e-6) break;
    t = Math.max(0, Math.min(1, t - (bx - x) / dx));
  }
  // Bisection fallback
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 16; i++) {
    t = (lo + hi) / 2;
    const u = 1 - t;
    const bx = 3 * u * u * t * cp1x + 3 * u * t * t * cp2x + t * t * t;
    if (bx < x) lo = t;
    else hi = t;
  }
  return (lo + hi) / 2;
}

/* ═══════════════════════════════════════════════════
   Speed LUT (Lookup Table) for Real-Time Playback
   ═══════════════════════════════════════════════════ */

export interface SpeedLUT {
  /** Sampled speed values (uniformly spaced in time) */
  samples: Float32Array;
  /** Number of samples per second */
  sampleRate: number;
  /** Original clip duration before speed */
  originalDuration: number;
  /** Effective duration after speed ramp */
  effectiveDuration: number;
}

/**
 * Pre-compute a speed lookup table for real-time playback.
 * Resolution: ~60 samples per second (one per frame at 60fps).
 */
export function buildSpeedLUT(
  points: SpeedPoint[],
  originalDurationSec: number,
  sampleRate: number = 60,
): SpeedLUT {
  const totalSamples = Math.ceil(originalDurationSec * sampleRate);
  const samples = new Float32Array(totalSamples);

  // First pass: compute instantaneous speed at each sample
  let totalAdjustedTime = 0;
  for (let i = 0; i < totalSamples; i++) {
    const normalizedTime = i / totalSamples;
    const speed = evaluateSpeedAt(points, normalizedTime);
    const clampedSpeed = Math.max(0.1, Math.min(100, speed));
    samples[i] = clampedSpeed;
    totalAdjustedTime += (1 / sampleRate) / clampedSpeed;
  }

  return {
    samples,
    sampleRate,
    originalDuration: originalDurationSec,
    effectiveDuration: totalAdjustedTime,
  };
}

/**
 * Map a time in the speed-ramped output back to the original timeline position.
 * This is essential for seeking in speed-ramped clips.
 */
export function mapOutputToInput(
  lut: SpeedLUT,
  outputTimeSec: number,
): number {
  const { samples, sampleRate, originalDuration } = lut;
  const totalSamples = samples.length;
  let accumulatedTime = 0;
  let inputTime = 0;

  for (let i = 0; i < totalSamples; i++) {
    const speed = samples[i]!;
    const sampleDuration = (1 / sampleRate) / speed;

    if (accumulatedTime + sampleDuration >= outputTimeSec) {
      // Interpolate within this sample
      const remaining = outputTimeSec - accumulatedTime;
      inputTime += remaining * speed;
      return Math.min(inputTime, originalDuration);
    }

    accumulatedTime += sampleDuration;
    inputTime += 1 / sampleRate;
  }

  return originalDuration;
}

/* ═══════════════════════════════════════════════════
   Pitch Correction
   ═══════════════════════════════════════════════════ */

/**
 * Compute the pitch-corrected playback rate.
 * When pitch correction is enabled, audio pitch stays the same
 * even as speed changes (time-stretching).
 *
 * Returns { playbackRate, pitchShift }:
 * - playbackRate: the rate to feed to Web Audio API
 * - pitchShift: semitones to shift (0 = no pitch correction needed)
 */
export function computePitchCorrection(
  speed: number,
  pitchCorrectionEnabled: boolean,
): { playbackRate: number; pitchShift: number } {
  if (!pitchCorrectionEnabled) {
    return { playbackRate: speed, pitchShift: 0 };
  }

  // With pitch correction, we use time-stretching
  // playbackRate stays at the speed value but pitch is preserved
  // In Web Audio, this is done via AudioWorklet or SoundTouch.js
  // For now, return the semitone shift needed
  const semitones = Math.log2(speed) * 12;
  return {
    playbackRate: speed,
    pitchShift: 0, // Handled by time-stretch processor
  };
}

/* ═══════════════════════════════════════════════════
   Speed Ramp Presets
   ═══════════════════════════════════════════════════ */

const defaultHandle = (x: number, y: number) => ({
  id: "",
  time: 0,
  speed: 1,
  handleInX: x,
  handleInY: y,
  handleOutX: x,
  handleOutY: y,
});

export const SPEED_RAMP_PRESETS: SpeedRampPreset[] = [
  {
    id: "hero-moment",
    label: "Hero Moment",
    description: "Slow motion reveal with dramatic impact",
    icon: "Zap",
    tier: "free",
    points: [
      { time: 0, speed: 1, handleInX: 0.42, handleInY: 0, handleOutX: 0.58, handleOutY: 1 },
      { time: 0.3, speed: 0.25, handleInX: 0.42, handleInY: 0, handleOutX: 0.58, handleOutY: 1 },
      { time: 0.6, speed: 0.25, handleInX: 0.42, handleInY: 0, handleOutX: 0.58, handleOutY: 1 },
      { time: 1, speed: 1, handleInX: 0.42, handleInY: 0, handleOutX: 0.58, handleOutY: 1 },
    ],
  },
  {
    id: "bullet-time",
    label: "Bullet Time",
    description: "Extreme slow-motion freeze effect",
    icon: "Clock",
    tier: "premium",
    points: [
      { time: 0, speed: 1, handleInX: 0, handleInY: 0, handleOutX: 1, handleOutY: 1 },
      { time: 0.2, speed: 0.1, handleInX: 0.42, handleInY: 0, handleOutX: 0.58, handleOutY: 1 },
      { time: 0.8, speed: 0.1, handleInX: 0.42, handleInY: 0, handleOutX: 0.58, handleOutY: 1 },
      { time: 1, speed: 1, handleInX: 0, handleInY: 0, handleOutX: 1, handleOutY: 1 },
    ],
  },
  {
    id: "speed-ramp-up",
    label: "Speed Ramp Up",
    description: "Gradual acceleration to fast-forward",
    icon: "TrendingUp",
    tier: "free",
    points: [
      { time: 0, speed: 1, handleInX: 0, handleInY: 0, handleOutX: 0.42, handleOutY: 0 },
      { time: 0.5, speed: 2, handleInX: 0.58, handleInY: 1, handleOutX: 0.42, handleOutY: 0 },
      { time: 1, speed: 6, handleInX: 0.58, handleInY: 1, handleOutX: 1, handleOutY: 1 },
    ],
  },
  {
    id: "speed-ramp-down",
    label: "Speed Ramp Down",
    description: "Fast start decelerating to slow motion",
    icon: "TrendingDown",
    tier: "free",
    points: [
      { time: 0, speed: 6, handleInX: 0, handleInY: 0, handleOutX: 0.58, handleOutY: 1 },
      { time: 0.5, speed: 2, handleInX: 0.42, handleInY: 0, handleOutX: 0.58, handleOutY: 1 },
      { time: 1, speed: 1, handleInX: 0.42, handleInY: 0, handleOutX: 1, handleOutY: 1 },
    ],
  },
  {
    id: "montage",
    label: "Montage",
    description: "Quick cuts with rhythmic speed changes",
    icon: "Film",
    tier: "free",
    points: [
      { time: 0, speed: 1, handleInX: 0, handleInY: 0, handleOutX: 0.58, handleOutY: 1 },
      { time: 0.25, speed: 3, handleInX: 0.42, handleInY: 0, handleOutX: 0.58, handleOutY: 1 },
      { time: 0.5, speed: 1, handleInX: 0.42, handleInY: 0, handleOutX: 0.58, handleOutY: 1 },
      { time: 0.75, speed: 4, handleInX: 0.42, handleInY: 0, handleOutX: 0.58, handleOutY: 1 },
      { time: 1, speed: 1, handleInX: 0.42, handleInY: 0, handleOutX: 1, handleOutY: 1 },
    ],
  },
  {
    id: "freeze-to-play",
    label: "Freeze → Play",
    description: "Freeze frame then resume normal speed",
    icon: "Snowflake",
    tier: "free",
    points: [
      { time: 0, speed: 1, handleInX: 0, handleInY: 0, handleOutX: 0, handleOutY: 0 },
      { time: 0.3, speed: 0, handleInX: 0, handleInY: 0, handleOutX: 0, handleOutY: 0 },
      { time: 0.7, speed: 0, handleInX: 0, handleInY: 0, handleOutX: 0.42, handleOutY: 0 },
      { time: 1, speed: 1, handleInX: 0.58, handleInY: 1, handleOutX: 1, handleOutY: 1 },
    ],
  },
  {
    id: "dramatic-slow",
    label: "Dramatic Slow-Mo",
    description: "Buttery smooth ultra slow motion",
    icon: "Sparkles",
    tier: "premium",
    points: [
      { time: 0, speed: 1, handleInX: 0, handleInY: 0, handleOutX: 0.42, handleOutY: 0 },
      { time: 0.15, speed: 0.2, handleInX: 0.58, handleInY: 1, handleOutX: 0.42, handleOutY: 0 },
      { time: 0.85, speed: 0.2, handleInX: 0.58, handleInY: 1, handleOutX: 0.42, handleOutY: 0 },
      { time: 1, speed: 1, handleInX: 0.58, handleInY: 1, handleOutX: 1, handleOutY: 1 },
    ],
  },
  {
    id: "pulse",
    label: "Speed Pulse",
    description: "Rhythmic speed bursts synchronized to beat",
    icon: "Activity",
    tier: "premium_plus",
    points: [
      { time: 0, speed: 1, handleInX: 0, handleInY: 0, handleOutX: 0.3, handleOutY: 0 },
      { time: 0.125, speed: 4, handleInX: 0.7, handleInY: 1, handleOutX: 0.3, handleOutY: 0 },
      { time: 0.25, speed: 1, handleInX: 0.7, handleInY: 1, handleOutX: 0.3, handleOutY: 0 },
      { time: 0.375, speed: 4, handleInX: 0.7, handleInY: 1, handleOutX: 0.3, handleOutY: 0 },
      { time: 0.5, speed: 1, handleInX: 0.7, handleInY: 1, handleOutX: 0.3, handleOutY: 0 },
      { time: 0.625, speed: 4, handleInX: 0.7, handleInY: 1, handleOutX: 0.3, handleOutY: 0 },
      { time: 0.75, speed: 1, handleInX: 0.7, handleInY: 1, handleOutX: 0.3, handleOutY: 0 },
      { time: 0.875, speed: 4, handleInX: 0.7, handleInY: 1, handleOutX: 0.58, handleOutY: 1 },
      { time: 1, speed: 1, handleInX: 0.42, handleInY: 0, handleOutX: 1, handleOutY: 1 },
    ],
  },
];

/* ═══════════════════════════════════════════════════
   Speed Curve Utilities
   ═══════════════════════════════════════════════════ */

/** Create a default speed curve for a clip */
export function createDefaultSpeedCurve(): SpeedCurve {
  return {
    enabled: false,
    points: [
      { id: "sp_start", time: 0, speed: 1, handleInX: 0, handleInY: 0, handleOutX: 1, handleOutY: 1 },
      { id: "sp_end", time: 1, speed: 1, handleInX: 0, handleInY: 0, handleOutX: 1, handleOutY: 1 },
    ],
    pitchCorrection: false,
    interpolation: "none",
  };
}

/** Apply a speed ramp preset to a speed curve */
export function applySpeedPreset(preset: SpeedRampPreset): SpeedCurve {
  const points: SpeedPoint[] = preset.points.map((p, i) => ({
    ...p,
    id: `sp_${preset.id}_${i}`,
  }));

  return {
    enabled: true,
    points,
    pitchCorrection: true,
    interpolation: "frame-blend",
  };
}

/** Generate unique speed point ID */
export function generateSpeedPointId(): string {
  return `sp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}
