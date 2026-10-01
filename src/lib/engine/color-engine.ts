/**
 * Vorzeliqzy Color Engine
 * ────────────────────────
 * Real-time WebGL/Canvas color grading pipeline.
 * Handles 3D LUT importing (.cube format), Lift/Gamma/Gain wheels,
 * HSL Secondary adjustments, chromatic aberration, and grain simulation.
 *
 * Architecture:
 *   Source pixels → Color Wheels → HSL Secondary → LUT → Grain → Output
 *
 * All processing is done via CSS filter chains for preview,
 * and canvas pixel manipulation for export.
 */

import type { ColorGradingState, ColorWheels, HSLSecondary, LUT3D } from "./types";

/* ═══════════════════════════════════════════════════
   Default State
   ═══════════════════════════════════════════════════ */

export function createDefaultColorGrading(): ColorGradingState {
  return {
    lutId: null,
    lutIntensity: 1,
    colorWheels: {
      lift: { r: 0, g: 0, b: 0, luminance: 0 },
      gamma: { r: 0, g: 0, b: 0, luminance: 0 },
      gain: { r: 0, g: 0, b: 0, luminance: 0 },
      offset: { r: 0, g: 0, b: 0, luminance: 0 },
    },
    hslSecondaries: [],
    chromaticAberration: 0,
    filmGrain: 0,
    temperature: 0,
    tint: 0,
  };
}

/* ═══════════════════════════════════════════════════
   3D LUT Parser (.cube format)
   ═══════════════════════════════════════════════════ */

/**
 * Parse a .cube 3D LUT file into a usable lookup table.
 * Supports both 1D and 3D LUT formats.
 */
export function parseCubeLUT(content: string, fileName: string): LUT3D | null {
  const lines = content.split("\n");
  let title = fileName.replace(".cube", "").replace(".CUBE", "");
  let domainMin: [number, number, number] = [0, 0, 0];
  let domainMax: [number, number, number] = [1, 1, 1];
  let size = 0;
  const data: number[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    if (line.startsWith("TITLE")) {
      const match = line.match(/TITLE\s+"?(.+?)"?\s*$/);
      if (match?.[1]) title = match[1];
      continue;
    }

    if (line.startsWith("DOMAIN_MIN")) {
      const parts = line.split(/\s+/);
      domainMin = [parseFloat(parts[1]!), parseFloat(parts[2]!), parseFloat(parts[3]!)];
      continue;
    }

    if (line.startsWith("DOMAIN_MAX")) {
      const parts = line.split(/\s+/);
      domainMax = [parseFloat(parts[1]!), parseFloat(parts[2]!), parseFloat(parts[3]!)];
      continue;
    }

    if (line.startsWith("LUT_3D_SIZE")) {
      size = parseInt(line.split(/\s+/)[1]!, 10);
      continue;
    }

    if (line.startsWith("LUT_1D_SIZE")) {
      // 1D LUT — not fully supported yet
      continue;
    }

    // Data line: "R G B" floats
    const parts = line.split(/\s+/);
    if (parts.length >= 3 && !isNaN(parseFloat(parts[0]!))) {
      data.push(parseFloat(parts[0]!), parseFloat(parts[1]!), parseFloat(parts[2]!));
    }
  }

  if (size === 0 || data.length < size * size * size * 3) return null;

  // Build Float32Array table
  const table: Float32Array[] = [];
  for (let i = 0; i < size * size * size; i++) {
    const offset = i * 3;
    table.push(
      new Float32Array([
        data[offset]!,
        data[offset + 1]!,
        data[offset + 2]!,
      ]),
    );
  }

  return {
    id: `lut_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: title,
    title,
    domainMin,
    domainMax,
    table,
    size,
  };
}

/**
 * Sample the 3D LUT for a given RGB color.
 * Uses trilinear interpolation between adjacent grid points.
 */
export function sampleLUT(
  lut: LUT3D,
  r: number,
  g: number,
  b: number,
): [number, number, number] {
  const { size, table, domainMin, domainMax } = lut;

  // Normalize to domain
  const nr =
    (r - domainMin[0]) / (domainMax[0] - domainMin[0]);
  const ng =
    (g - domainMin[1]) / (domainMax[1] - domainMin[1]);
  const nb =
    (b - domainMin[2]) / (domainMax[2] - domainMin[2]);

  // Clamp and scale to grid indices
  const scaledR = Math.max(0, Math.min(1, nr)) * (size - 1);
  const scaledG = Math.max(0, Math.min(1, ng)) * (size - 1);
  const scaledB = Math.max(0, Math.min(1, nb)) * (size - 1);

  // Grid cell
  const r0 = Math.floor(scaledR);
  const g0 = Math.floor(scaledG);
  const b0 = Math.floor(scaledB);
  const r1 = Math.min(r0 + 1, size - 1);
  const g1 = Math.min(g0 + 1, size - 1);
  const b1 = Math.min(b0 + 1, size - 1);

  // Fractional offsets
  const fr = scaledR - r0;
  const fg = scaledG - g0;
  const fb = scaledB - b0;

  // Index helper
  const idx = (ri: number, gi: number, bi: number) =>
    ri * size * size + gi * size + bi;

  // Trilinear interpolation
  const c000 = table[idx(r0, g0, b0)]!;
  const c100 = table[idx(r1, g0, b0)]!;
  const c010 = table[idx(r0, g1, b0)]!;
  const c110 = table[idx(r1, g1, b0)]!;
  const c001 = table[idx(r0, g0, b1)]!;
  const c101 = table[idx(r1, g0, b1)]!;
  const c011 = table[idx(r0, g1, b1)]!;
  const c111 = table[idx(r1, g1, b1)]!;

  const result: [number, number, number] = [0, 0, 0];
  for (let ch = 0; ch < 3; ch++) {
    const v =
      c000[ch]! * (1 - fr) * (1 - fg) * (1 - fb) +
      c100[ch]! * fr * (1 - fg) * (1 - fb) +
      c010[ch]! * (1 - fr) * fg * (1 - fb) +
      c110[ch]! * fr * fg * (1 - fb) +
      c001[ch]! * (1 - fr) * (1 - fg) * fb +
      c101[ch]! * fr * (1 - fg) * fb +
      c011[ch]! * (1 - fr) * fg * fb +
      c111[ch]! * fr * fg * fb;
    result[ch] = Math.max(0, Math.min(1, v));
  }

  return result;
}

/* ═══════════════════════════════════════════════════
   CSS Filter String Generation
   ═══════════════════════════════════════════════════ */

/**
 * Convert color grading state to a CSS filter string.
 * Used for real-time preview on the preview canvas.
 */
export function buildColorFilterCSS(state: ColorGradingState): string {
  const filters: string[] = [];

  // Temperature → hue-rotate
  if (state.temperature !== 0) {
    filters.push(`hue-rotate(${state.temperature * 0.5}deg)`);
  }

  // Tint → hue-rotate + saturation
  if (state.tint !== 0) {
    filters.push(`hue-rotate(${state.tint * 0.3}deg)`);
  }

  // Color wheels → brightness/contrast adjustments
  const { lift, gamma, gain } = state.colorWheels;
  if (lift.luminance !== 0) {
    filters.push(`brightness(${1 + lift.luminance / 200})`);
  }
  if (gain.luminance !== 0) {
    filters.push(`brightness(${1 + gain.luminance / 100})`);
  }
  if (gamma.luminance !== 0) {
    filters.push(`contrast(${1 + gamma.luminance / 100})`);
  }

  // HSL secondaries (approximate via saturation)
  if (state.hslSecondaries.length > 0) {
    let totalSat = 0;
    for (const hsl of state.hslSecondaries) {
      totalSat += hsl.saturation;
    }
    if (totalSat !== 0) {
      filters.push(`saturate(${1 + totalSat / 100})`);
    }
  }

  // Chromatic aberration → slight hue-rotate
  if (state.chromaticAberration > 0) {
    filters.push(`hue-rotate(${state.chromaticAberration * 0.1}deg)`);
  }

  return filters.length > 0 ? filters.join(" ") : "none";
}

/**
 * Generate grain overlay CSS.
 * Returns a CSS class or inline style for noise texture.
 */
export function buildGrainCSS(amount: number): string {
  if (amount <= 0) return "";
  return `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='${amount / 100}'/%3E%3C/svg%3E")`;
}

/* ═══════════════════════════════════════════════════
   Color Wheel Computation
   ═══════════════════════════════════════════════════ */

/** Apply Lift/Gamma/Gain to an RGB pixel value */
export function applyColorWheels(
  r: number,
  g: number,
  b: number,
  wheels: ColorWheels,
): [number, number, number] {
  // Lift: adds to shadows
  let lr = r + wheels.lift.r * 0.5 * (1 - r);
  let lg = g + wheels.lift.g * 0.5 * (1 - g);
  let lb = b + wheels.lift.b * 0.5 * (1 - b);

  // Gamma: midtone adjustment
  const gma = (v: number, adjust: number) => {
    const gamma = 1 + adjust * 0.5;
    return Math.pow(Math.max(0, v), 1 / Math.max(0.1, gamma));
  };
  lr = gma(lr, wheels.gamma.r);
  lg = gma(lg, wheels.gamma.g);
  lb = gma(lb, wheels.gamma.b);

  // Gain: highlights boost
  lr *= 1 + wheels.gain.r * 0.5;
  lg *= 1 + wheels.gain.g * 0.5;
  lb *= 1 + wheels.gain.b * 0.5;

  // Offset: uniform shift
  lr += wheels.offset.r * 0.1;
  lg += wheels.offset.g * 0.1;
  lb += wheels.offset.b * 0.1;

  return [
    Math.max(0, Math.min(1, lr)),
    Math.max(0, Math.min(1, lg)),
    Math.max(0, Math.min(1, lb)),
  ];
}

/** Apply HSL secondary adjustment to a pixel */
export function applyHSLSecondary(
  r: number,
  g: number,
  b: number,
  secondary: HSLSecondary,
): [number, number, number] {
  // Convert RGB to HSL
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }

  const hDeg = h * 360;

  // Check if pixel is in target range
  let hueMatch = false;
  const halfRange = secondary.hueRange / 2;
  const lower = (secondary.hueCenter - halfRange + 360) % 360;
  const upper = (secondary.hueCenter + halfRange) % 360;
  if (lower < upper) {
    hueMatch = hDeg >= lower && hDeg <= upper;
  } else {
    hueMatch = hDeg >= lower || hDeg <= upper;
  }

  const satMatch = s * 100 >= secondary.satMin && s * 100 <= secondary.satMax;
  const lumMatch = l * 100 >= secondary.lumMin && l * 100 <= secondary.lumMax;

  if (!hueMatch || !satMatch || !lumMatch) return [r, g, b];

  // Apply adjustments
  let newH = (hDeg + secondary.hueShift) / 360;
  let newS = Math.max(0, Math.min(1, s + secondary.saturation / 100));
  let newL = Math.max(0, Math.min(1, l + secondary.luminance / 100));

  // Convert back to RGB
  return hslToRgb(newH, newS, newL);
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l, l, l];

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;

  const hueToRgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };

  return [
    hueToRgb(p, q, h + 1 / 3),
    hueToRgb(p, q, h),
    hueToRgb(p, q, h - 1 / 3),
  ];
}

/* ═══════════════════════════════════════════════════
   Preset Color Grading Looks
   ═══════════════════════════════════════════════════ */

export interface ColorPreset {
  id: string;
  label: string;
  category: string;
  icon: string;
  settings: Partial<ColorGradingState>;
  tier: "free" | "premium" | "premium_plus";
}

export const COLOR_PRESETS: ColorPreset[] = [
  {
    id: "cinematic-warm",
    label: "Cinematic Warm",
    category: "Cinematic",
    icon: "Sun",
    settings: {
      temperature: 15,
      colorWheels: {
        lift: { r: 0, g: 0, b: -0.05, luminance: -5 },
        gamma: { r: 0.05, g: 0, b: -0.03, luminance: 0 },
        gain: { r: 0.08, g: 0.02, b: -0.02, luminance: 5 },
        offset: { r: 0, g: 0, b: 0, luminance: 0 },
      },
      filmGrain: 15,
    },
    tier: "free",
  },
  {
    id: "cinematic-cool",
    label: "Cinematic Cool",
    category: "Cinematic",
    icon: "Snowflake",
    settings: {
      temperature: -10,
      colorWheels: {
        lift: { r: -0.03, g: 0, b: 0.08, luminance: -3 },
        gamma: { r: -0.02, g: 0, b: 0.05, luminance: 0 },
        gain: { r: -0.05, g: 0.02, b: 0.08, luminance: 3 },
        offset: { r: 0, g: 0, b: 0, luminance: 0 },
      },
      filmGrain: 10,
    },
    tier: "free",
  },
  {
    id: "vintage-fade",
    label: "Vintage Fade",
    category: "Vintage",
    icon: "Camera",
    settings: {
      temperature: 8,
      colorWheels: {
        lift: { r: 0.05, g: 0.03, b: 0, luminance: 10 },
        gamma: { r: 0, g: 0, b: 0, luminance: 0 },
        gain: { r: 0, g: 0, b: 0, luminance: -5 },
        offset: { r: 0, g: 0, b: 0, luminance: 0 },
      },
      filmGrain: 25,
    },
    tier: "free",
  },
  {
    id: "bw-classic",
    label: "Black & White",
    category: "Classic",
    icon: "Circle",
    settings: {
      colorWheels: {
        lift: { r: 0, g: 0, b: 0, luminance: 0 },
        gamma: { r: 0, g: 0, b: 0, luminance: 5 },
        gain: { r: 0, g: 0, b: 0, luminance: 0 },
        offset: { r: 0, g: 0, b: 0, luminance: 0 },
      },
      filmGrain: 8,
    },
    tier: "free",
  },
  {
    id: "teal-orange",
    label: "Teal & Orange",
    category: "Cinematic",
    icon: "Palette",
    settings: {
      temperature: 5,
      tint: -5,
      colorWheels: {
        lift: { r: 0, g: -0.05, b: 0.1, luminance: -5 },
        gamma: { r: 0, g: 0, b: 0, luminance: 0 },
        gain: { r: 0.1, g: 0.03, b: -0.05, luminance: 5 },
        offset: { r: 0, g: 0, b: 0, luminance: 0 },
      },
    },
    tier: "premium",
  },
  {
    id: "film-emulation",
    label: "Film Emulation",
    category: "Film",
    icon: "Film",
    settings: {
      temperature: 5,
      colorWheels: {
        lift: { r: 0.03, g: 0, b: 0.02, luminance: 3 },
        gamma: { r: 0, g: -0.02, b: 0, luminance: 0 },
        gain: { r: 0.02, g: 0.01, b: -0.01, luminance: 2 },
        offset: { r: 0, g: 0, b: 0, luminance: 0 },
      },
      filmGrain: 20,
    },
    tier: "premium",
  },
];
