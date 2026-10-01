/**
 * Vorzeliqzy Effect Registry
 * ─────────────────────────
 * Single source of truth for all visual effects, their parameters, and metadata.
 * Used by EffectsLibrary, InspectorPanel, and the preview renderer.
 */

/* ─── Effect Parameter Types ─── */

export interface EffectParam {
  id: string;
  label: string;
  type: "slider" | "toggle" | "color" | "select";
  min?: number;
  max?: number;
  step?: number;
  default: number | boolean | string;
  unit?: string | undefined;
  options?: string[]; // for select type
}

export interface EffectDefinition {
  id: string;
  name: string;
  category: EffectCategory;
  icon?: string;
  description?: string;
  entitlement: "free" | "premium" | "premium_plus";
  /** CSS filter string template — use {paramId} for parameter substitution */
  cssFilter: string;
  /** Parameters this effect exposes */
  params: EffectParam[];
  /** Supported clip kinds */
  supportedKinds: ("video" | "audio" | "text" | "overlay" | "sticker")[];
}

export type EffectCategory =
  | "basic"
  | "stylize"
  | "distortion"
  | "light"
  | "motion"
  | "film"
  | "glitch"
  | "color"
  | "particles"
  | "atmospheric"
  | "party"
  | "comic"
  | "trending";

/* ─── Parameter Builder Helpers ─── */

function slider(id: string, label: string, min: number, max: number, defaultVal: number, unit?: string, step?: number): EffectParam {
  return { id, label, type: "slider", min, max, step: step ?? 1, default: defaultVal, unit };
}

function toggle(id: string, label: string, defaultVal = false): EffectParam {
  return { id, label, type: "toggle", default: defaultVal };
}

/* ─── Effect Definitions ─── */

export const EFFECT_REGISTRY: EffectDefinition[] = [
  // ═══ BASIC ═══
  {
    id: "blur",
    name: "Gaussian Blur",
    category: "basic",
    entitlement: "free",
    cssFilter: "blur({amount}px)",
    params: [slider("amount", "Amount", 0, 20, 0, "px", 0.5)],
    supportedKinds: ["video", "overlay", "text", "sticker"],
  },
  {
    id: "sharpen",
    name: "Sharpen",
    category: "basic",
    entitlement: "free",
    cssFilter: "contrast({amount}%)",
    params: [slider("amount", "Amount", 100, 200, 100, "%", 1)],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "vignette",
    name: "Vignette",
    category: "basic",
    entitlement: "free",
    cssFilter: "contrast({amount}%)",
    params: [slider("amount", "Intensity", 100, 180, 100, "%", 1)],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "noise",
    name: "Film Grain",
    category: "basic",
    entitlement: "free",
    cssFilter: "contrast({amount}%) saturate({saturation}%)",
    params: [
      slider("amount", "Grain", 100, 150, 100, "%", 1),
      slider("saturation", "Saturation", 80, 120, 100, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "fade",
    name: "Fade",
    category: "basic",
    entitlement: "free",
    cssFilter: "brightness({amount}%)",
    params: [slider("amount", "Amount", 70, 100, 100, "%", 1)],
    supportedKinds: ["video", "overlay", "text", "sticker"],
  },
  {
    id: "glow",
    name: "Glow",
    category: "basic",
    entitlement: "free",
    cssFilter: "brightness({brightness}%) contrast({contrast}%)",
    params: [
      slider("brightness", "Brightness", 100, 140, 110, "%", 1),
      slider("contrast", "Contrast", 80, 100, 90, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "text", "sticker"],
  },

  // ═══ STYLIZE ═══
  {
    id: "sepia",
    name: "Sepia Tone",
    category: "stylize",
    entitlement: "free",
    cssFilter: "sepia({amount}%)",
    params: [slider("amount", "Amount", 0, 100, 60, "%", 1)],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "polaroid",
    name: "Polaroid",
    category: "stylize",
    entitlement: "free",
    cssFilter: "sepia({sepia}%) contrast({contrast}%) brightness({brightness}%)",
    params: [
      slider("sepia", "Sepia", 0, 60, 30, "%", 1),
      slider("contrast", "Contrast", 100, 140, 110, "%", 1),
      slider("brightness", "Brightness", 100, 120, 105, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "lomo",
    name: "Lomo",
    category: "stylize",
    entitlement: "free",
    cssFilter: "sepia({sepia}%) contrast({contrast}%) saturate({saturation}%)",
    params: [
      slider("sepia", "Sepia", 0, 60, 40, "%", 1),
      slider("contrast", "Contrast", 100, 150, 120, "%", 1),
      slider("saturation", "Saturation", 100, 180, 130, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "blockbuster",
    name: "Blockbuster",
    category: "stylize",
    entitlement: "premium",
    cssFilter: "contrast({contrast}%) saturate({saturation}%) brightness({brightness}%)",
    params: [
      slider("contrast", "Contrast", 100, 160, 120, "%", 1),
      slider("saturation", "Saturation", 60, 120, 90, "%", 1),
      slider("brightness", "Brightness", 80, 110, 95, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "teal_orange",
    name: "Teal & Orange",
    category: "stylize",
    entitlement: "premium",
    cssFilter: "sepia({sepia}%) hue-rotate({hue}deg) saturate({saturation}%)",
    params: [
      slider("sepia", "Sepia", 0, 40, 20, "%", 1),
      slider("hue", "Hue Shift", -30, 10, -10, "°", 1),
      slider("saturation", "Saturation", 100, 200, 140, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "film_noir",
    name: "Film Noir",
    category: "stylize",
    entitlement: "premium",
    cssFilter: "grayscale(100%) contrast({contrast}%) brightness({brightness}%)",
    params: [
      slider("contrast", "Contrast", 100, 200, 130, "%", 1),
      slider("brightness", "Brightness", 70, 110, 90, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "golden_hour",
    name: "Golden Hour",
    category: "stylize",
    entitlement: "free",
    cssFilter: "sepia({sepia}%) saturate({saturation}%) brightness({brightness}%)",
    params: [
      slider("sepia", "Warmth", 0, 50, 30, "%", 1),
      slider("saturation", "Saturation", 100, 180, 140, "%", 1),
      slider("brightness", "Brightness", 100, 120, 105, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "bw_classic",
    name: "Classic B&W",
    category: "stylize",
    entitlement: "free",
    cssFilter: "grayscale(100%)",
    params: [],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "bw_high_contrast",
    name: "High Contrast B&W",
    category: "stylize",
    entitlement: "free",
    cssFilter: "grayscale(100%) contrast({contrast}%)",
    params: [slider("contrast", "Contrast", 100, 200, 150, "%", 1)],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "duotone",
    name: "Duotone",
    category: "stylize",
    entitlement: "premium",
    cssFilter: "saturate({saturation}%) hue-rotate({hue}deg) contrast({contrast}%)",
    params: [
      slider("saturation", "Saturation", 0, 200, 100, "%", 1),
      slider("hue", "Hue", -180, 180, 0, "°", 1),
      slider("contrast", "Contrast", 100, 160, 120, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },

  // ═══ LIGHT ═══
  {
    id: "bloom",
    name: "Bloom",
    category: "light",
    entitlement: "free",
    cssFilter: "brightness({brightness}%) contrast({contrast}%)",
    params: [
      slider("brightness", "Intensity", 100, 150, 120, "%", 1),
      slider("contrast", "Contrast", 80, 100, 90, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "exposure_pulse",
    name: "Exposure Pulse",
    category: "light",
    entitlement: "premium",
    cssFilter: "brightness({brightness}%)",
    params: [slider("brightness", "Brightness", 100, 200, 130, "%", 1)],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "cold_tone",
    name: "Cold Tone",
    category: "light",
    entitlement: "free",
    cssFilter: "hue-rotate({hue}deg) saturate({saturation}%) brightness({brightness}%)",
    params: [
      slider("hue", "Hue", 0, 40, 20, "°", 1),
      slider("saturation", "Saturation", 60, 120, 80, "%", 1),
      slider("brightness", "Brightness", 100, 120, 105, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },

  // ═══ MOTION ═══
  {
    id: "motion_blur",
    name: "Motion Blur",
    category: "motion",
    entitlement: "free",
    cssFilter: "blur({amount}px)",
    params: [slider("amount", "Amount", 0, 10, 1.5, "px", 0.5)],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "directional_blur",
    name: "Directional Blur",
    category: "motion",
    entitlement: "premium",
    cssFilter: "blur({amount}px)",
    params: [slider("amount", "Amount", 0, 15, 2, "px", 0.5)],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "zoom_blur",
    name: "Zoom Blur",
    category: "motion",
    entitlement: "premium",
    cssFilter: "blur({amount}px) brightness({brightness}%)",
    params: [
      slider("amount", "Amount", 0, 8, 2, "px", 0.5),
      slider("brightness", "Center Brightness", 100, 130, 110, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },

  // ═══ FILM ═══
  {
    id: "film_grain",
    name: "Film Grain",
    category: "film",
    entitlement: "free",
    cssFilter: "contrast({contrast}%) saturate({saturation}%)",
    params: [
      slider("contrast", "Grain Intensity", 100, 130, 110, "%", 1),
      slider("saturation", "Color Fade", 70, 100, 90, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "vhs",
    name: "VHS Style",
    category: "film",
    entitlement: "free",
    cssFilter: "saturate({saturation}%) contrast({contrast}%) hue-rotate({hue}deg)",
    params: [
      slider("saturation", "Saturation", 100, 180, 130, "%", 1),
      slider("contrast", "Contrast", 100, 140, 110, "%", 1),
      slider("hue", "Hue Shift", -20, 20, -5, "°", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "80s_neon",
    name: "80s Neon",
    category: "film",
    entitlement: "free",
    cssFilter: "saturate({saturation}%) hue-rotate({hue}deg) contrast({contrast}%)",
    params: [
      slider("saturation", "Saturation", 100, 220, 160, "%", 1),
      slider("hue", "Hue", 0, 30, 10, "°", 1),
      slider("contrast", "Contrast", 100, 130, 105, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },

  // ═══ GLITCH ═══
  {
    id: "rgb_split",
    name: "RGB Split",
    category: "glitch",
    entitlement: "premium",
    cssFilter: "saturate({saturation}%) contrast({contrast}%) hue-rotate({hue}deg)",
    params: [
      slider("saturation", "Saturation", 100, 180, 130, "%", 1),
      slider("contrast", "Contrast", 100, 140, 110, "%", 1),
      slider("hue", "Channel Offset", -15, 15, 5, "°", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "digital_glitch",
    name: "Digital Glitch",
    category: "glitch",
    entitlement: "premium",
    cssFilter: "contrast({contrast}%) saturate({saturation}%) brightness({brightness}%)",
    params: [
      slider("contrast", "Contrast", 100, 160, 120, "%", 1),
      slider("saturation", "Saturation", 100, 180, 140, "%", 1),
      slider("brightness", "Brightness", 80, 120, 100, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "scanlines",
    name: "Scanlines",
    category: "glitch",
    entitlement: "free",
    cssFilter: "contrast({contrast}%) brightness({brightness}%)",
    params: [
      slider("contrast", "Contrast", 100, 140, 115, "%", 1),
      slider("brightness", "Brightness", 85, 115, 100, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },

  // ═══ COLOR ═══
  {
    id: "color_offset",
    name: "Color Offset",
    category: "color",
    entitlement: "free",
    cssFilter: "hue-rotate({hue}deg) saturate({saturation}%)",
    params: [
      slider("hue", "Hue", -180, 180, 30, "°", 1),
      slider("saturation", "Saturation", 100, 200, 120, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },
  {
    id: "warm_plate",
    name: "Warm Plate",
    category: "color",
    entitlement: "free",
    cssFilter: "sepia({sepia}%) saturate({saturation}%) brightness({brightness}%)",
    params: [
      slider("sepia", "Warmth", 0, 40, 20, "%", 1),
      slider("saturation", "Saturation", 100, 160, 120, "%", 1),
      slider("brightness", "Brightness", 100, 115, 105, "%", 1),
    ],
    supportedKinds: ["video", "overlay", "sticker"],
  },

  // ═══ DISTORTION ═══
  {
    id: "pixelate",
    name: "Pixelate",
    category: "distortion",
    entitlement: "premium",
    cssFilter: "contrast({contrast}%)",
    params: [slider("contrast", "Pixel Size", 100, 160, 120, "%", 1)],
    supportedKinds: ["video", "overlay", "sticker"],
  },

  // ═══ PARTICLES ═══
  {
    id: "particle_burst",
    name: "Particle Burst",
    category: "particles",
    entitlement: "free",
    cssFilter: "brightness({brightness}%) contrast({contrast}%)",
    params: [
      slider("brightness", "Intensity", 100, 150, 120, "%", 1),
      slider("contrast", "Contrast", 90, 130, 110, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },
  {
    id: "particle_sparkle",
    name: "Sparkle",
    category: "particles",
    entitlement: "free",
    cssFilter: "brightness({brightness}%) saturate({saturation}%)",
    params: [
      slider("brightness", "Brightness", 100, 140, 115, "%", 1),
      slider("saturation", "Saturation", 100, 150, 120, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },
  {
    id: "particle_dust",
    name: "Dust Motes",
    category: "particles",
    entitlement: "free",
    cssFilter: "contrast({contrast}%) brightness({brightness}%)",
    params: [
      slider("contrast", "Contrast", 90, 120, 100, "%", 1),
      slider("brightness", "Brightness", 95, 115, 100, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },
  {
    id: "particle_snow",
    name: "Snow",
    category: "particles",
    entitlement: "free",
    cssFilter: "brightness({brightness}%) contrast({contrast}%)",
    params: [
      slider("brightness", "Brightness", 100, 130, 110, "%", 1),
      slider("contrast", "Contrast", 80, 110, 90, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },

  // ═══ ATMOSPHERIC ═══
  {
    id: "fog",
    name: "Fog",
    category: "atmospheric",
    entitlement: "free",
    cssFilter: "brightness({brightness}%) contrast({contrast}%) saturate({saturation}%)",
    params: [
      slider("brightness", "Brightness", 100, 130, 110, "%", 1),
      slider("contrast", "Contrast", 70, 100, 85, "%", 1),
      slider("saturation", "Saturation", 50, 100, 70, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },
  {
    id: "smoke",
    name: "Smoke",
    category: "atmospheric",
    entitlement: "free",
    cssFilter: "contrast({contrast}%) brightness({brightness}%)",
    params: [
      slider("contrast", "Contrast", 80, 120, 100, "%", 1),
      slider("brightness", "Brightness", 90, 120, 100, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },
  {
    id: "light_rays",
    name: "Light Rays",
    category: "atmospheric",
    entitlement: "free",
    cssFilter: "brightness({brightness}%) contrast({contrast}%)",
    params: [
      slider("brightness", "Intensity", 100, 150, 120, "%", 1),
      slider("contrast", "Contrast", 85, 110, 95, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },
  {
    id: "lens_flare",
    name: "Lens Flare",
    category: "atmospheric",
    entitlement: "free",
    cssFilter: "brightness({brightness}%) contrast({contrast}%)",
    params: [
      slider("brightness", "Intensity", 100, 160, 130, "%", 1),
      slider("contrast", "Contrast", 80, 100, 90, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },
  {
    id: "rain",
    name: "Rain",
    category: "atmospheric",
    entitlement: "free",
    cssFilter: "brightness({brightness}%) contrast({contrast}%) saturate({saturation}%)",
    params: [
      slider("brightness", "Brightness", 90, 120, 100, "%", 1),
      slider("contrast", "Contrast", 90, 120, 105, "%", 1),
      slider("saturation", "Saturation", 60, 110, 85, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },

  // ═══ PARTY ═══
  {
    id: "disco",
    name: "Disco",
    category: "party",
    entitlement: "free",
    cssFilter: "saturate({saturation}%) hue-rotate({hue}deg) brightness({brightness}%)",
    params: [
      slider("saturation", "Saturation", 100, 250, 180, "%", 1),
      slider("hue", "Hue Shift", -180, 180, 30, "°", 1),
      slider("brightness", "Brightness", 100, 130, 110, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },
  {
    id: "neon_pulse",
    name: "Neon Pulse",
    category: "party",
    entitlement: "free",
    cssFilter: "saturate({saturation}%) brightness({brightness}%) hue-rotate({hue}deg)",
    params: [
      slider("saturation", "Saturation", 120, 250, 180, "%", 1),
      slider("brightness", "Brightness", 100, 140, 115, "%", 1),
      slider("hue", "Hue", -30, 30, 0, "°", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },
  {
    id: "rainbow",
    name: "Rainbow",
    category: "party",
    entitlement: "free",
    cssFilter: "saturate({saturation}%) hue-rotate({hue}deg)",
    params: [
      slider("saturation", "Saturation", 100, 200, 150, "%", 1),
      slider("hue", "Hue", 0, 360, 60, "°", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },
  {
    id: "strobe",
    name: "Strobe",
    category: "party",
    entitlement: "free",
    cssFilter: "brightness({brightness}%) contrast({contrast}%)",
    params: [
      slider("brightness", "Intensity", 100, 200, 140, "%", 1),
      slider("contrast", "Contrast", 100, 160, 130, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },

  // ═══ COMIC ═══
  {
    id: "pop_art",
    name: "Pop Art",
    category: "comic",
    entitlement: "free",
    cssFilter: "saturate({saturation}%) contrast({contrast}%) brightness({brightness}%)",
    params: [
      slider("saturation", "Saturation", 100, 250, 200, "%", 1),
      slider("contrast", "Contrast", 100, 180, 140, "%", 1),
      slider("brightness", "Brightness", 95, 120, 105, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },
  {
    id: "halftone",
    name: "Halftone",
    category: "comic",
    entitlement: "free",
    cssFilter: "contrast({contrast}%) brightness({brightness}%)",
    params: [
      slider("contrast", "Contrast", 100, 200, 150, "%", 1),
      slider("brightness", "Brightness", 90, 120, 100, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },
  {
    id: "ink_outline",
    name: "Ink Outline",
    category: "comic",
    entitlement: "free",
    cssFilter: "contrast({contrast}%) brightness({brightness}%) grayscale({grayscale}%)",
    params: [
      slider("contrast", "Contrast", 100, 200, 160, "%", 1),
      slider("brightness", "Brightness", 80, 120, 100, "%", 1),
      slider("grayscale", "Grayscale", 0, 100, 30, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },

  // ═══ TRENDING ═══
  {
    id: "chromatic_glow",
    name: "Chromatic Glow",
    category: "trending",
    entitlement: "free",
    cssFilter: "saturate({saturation}%) brightness({brightness}%) hue-rotate({hue}deg)",
    params: [
      slider("saturation", "Saturation", 100, 200, 150, "%", 1),
      slider("brightness", "Brightness", 100, 140, 115, "%", 1),
      slider("hue", "Hue", -20, 20, 5, "°", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },
  {
    id: "dreamy_soft",
    name: "Dreamy Soft",
    category: "trending",
    entitlement: "free",
    cssFilter: "brightness({brightness}%) contrast({contrast}%) saturate({saturation}%)",
    params: [
      slider("brightness", "Brightness", 100, 130, 110, "%", 1),
      slider("contrast", "Contrast", 80, 100, 90, "%", 1),
      slider("saturation", "Saturation", 80, 130, 100, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },
  {
    id: "film_grain_pro",
    name: "Film Grain Pro",
    category: "trending",
    entitlement: "premium",
    cssFilter: "contrast({contrast}%) saturate({saturation}%) brightness({brightness}%)",
    params: [
      slider("contrast", "Contrast", 100, 150, 120, "%", 1),
      slider("saturation", "Saturation", 70, 110, 90, "%", 1),
      slider("brightness", "Brightness", 90, 110, 100, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },
  {
    id: "glow_soft",
    name: "Soft Glow",
    category: "trending",
    entitlement: "free",
    cssFilter: "brightness({brightness}%) contrast({contrast}%)",
    params: [
      slider("brightness", "Brightness", 100, 130, 110, "%", 1),
      slider("contrast", "Contrast", 80, 100, 90, "%", 1),
    ],
    supportedKinds: ["video", "overlay"],
  },
];

/* ─── Public API ─── */

/**
 * Get all effects in a category.
 */
export function getEffectsByCategory(category: EffectCategory): EffectDefinition[] {
  return EFFECT_REGISTRY.filter((e) => e.category === category);
}

/**
 * Get all categories with counts.
 */
export function getEffectCategories(): { id: EffectCategory; label: string; count: number }[] {
  const cats: Record<string, number> = {};
  for (const e of EFFECT_REGISTRY) {
    cats[e.category] = (cats[e.category] ?? 0) + 1;
  }
  return Object.entries(cats).map(([id, count]) => ({
    id: id as EffectCategory,
    label: id.charAt(0).toUpperCase() + id.slice(1),
    count,
  }));
}

/**
 * Get an effect definition by ID.
 */
export function getEffect(id: string): EffectDefinition | undefined {
  return EFFECT_REGISTRY.find((e) => e.id === id);
}

/**
 * Get default parameter values for an effect.
 */
export function getDefaultParams(effectId: string): Record<string, number | boolean | string> {
  const effect = getEffect(effectId);
  if (!effect) return {};
  const params: Record<string, number | boolean | string> = {};
  for (const p of effect.params) {
    params[p.id] = p.default;
  }
  return params;
}

/**
 * Render CSS filter string from effect + its current parameter values.
 */
export function renderEffectCSS(effectId: string, params: Record<string, number | boolean | string>): string {
  const effect = getEffect(effectId);
  if (!effect) return "";
  let css = effect.cssFilter;
  for (const p of effect.params) {
    const val = params[p.id] ?? p.default;
    css = css.replace(new RegExp(`\\{${p.id}\\}`, "g"), String(val));
  }
  return css;
}

/**
 * Search effects by name.
 */
export function searchEffects(query: string): EffectDefinition[] {
  const q = query.toLowerCase();
  return EFFECT_REGISTRY.filter(
    (e) => e.name.toLowerCase().includes(q) || e.category.toLowerCase().includes(q)
  );
}

/**
 * Get the total number of registered effects.
 */
export function getEffectCount(): number {
  return EFFECT_REGISTRY.length;
}

/* ─── Transition Types ─── */

export interface TransitionDefinition {
  id: string;
  name: string;
  category: string;
  icon: string;
  entitlement: "free" | "premium" | "premium_plus";
  /** Default duration in seconds */
  defaultDuration: number;
  /** CSS transition template (for preview) */
  cssAnimation?: string;
}

export const TRANSITION_REGISTRY: TransitionDefinition[] = [
  // Basic
  { id: "fade", name: "Fade", category: "Basic", icon: "◯", entitlement: "free", defaultDuration: 0.5 },
  { id: "dissolve", name: "Dissolve", category: "Basic", icon: "◑", entitlement: "free", defaultDuration: 0.5 },
  { id: "crossfade", name: "Crossfade", category: "Basic", icon: "⊘", entitlement: "free", defaultDuration: 0.5 },
  // Movement
  { id: "slide_left", name: "Slide Left", category: "Movement", icon: "◀", entitlement: "free", defaultDuration: 0.4 },
  { id: "slide_right", name: "Slide Right", category: "Movement", icon: "▶", entitlement: "free", defaultDuration: 0.4 },
  { id: "slide_up", name: "Slide Up", category: "Movement", icon: "▲", entitlement: "free", defaultDuration: 0.4 },
  { id: "slide_down", name: "Slide Down", category: "Movement", icon: "▼", entitlement: "free", defaultDuration: 0.4 },
  // Dynamic
  { id: "zoom_in", name: "Zoom In", category: "Dynamic", icon: "⊕", entitlement: "premium", defaultDuration: 0.4 },
  { id: "zoom_out", name: "Zoom Out", category: "Dynamic", icon: "⊖", entitlement: "premium", defaultDuration: 0.4 },
  { id: "blur_trans", name: "Blur", category: "Dynamic", icon: "◎", entitlement: "premium", defaultDuration: 0.5 },
  { id: "spin", name: "Spin", category: "Dynamic", icon: "↻", entitlement: "premium", defaultDuration: 0.5 },
  // Flash
  { id: "flash", name: "Flash", category: "Flash", icon: "⚡", entitlement: "free", defaultDuration: 0.3 },
  // Wipe
  { id: "wipe_left", name: "Wipe Left", category: "Wipe", icon: "◧", entitlement: "free", defaultDuration: 0.5 },
  { id: "wipe_right", name: "Wipe Right", category: "Wipe", icon: "◨", entitlement: "free", defaultDuration: 0.5 },
  { id: "wipe_up", name: "Wipe Up", category: "Wipe", icon: "△", entitlement: "free", defaultDuration: 0.5 },
  // Creative
  { id: "glitch_trans", name: "Glitch", category: "Creative", icon: "▓", entitlement: "premium", defaultDuration: 0.4 },
  { id: "light_leak", name: "Light Leak", category: "Creative", icon: "☀", entitlement: "premium", defaultDuration: 0.6 },
];

/**
 * Get a transition definition by ID.
 */
export function getTransition(id: string): TransitionDefinition | undefined {
  return TRANSITION_REGISTRY.find((t) => t.id === id);
}

/**
 * Get transitions by category.
 */
export function getTransitionsByCategory(category: string): TransitionDefinition[] {
  if (category === "All") return TRANSITION_REGISTRY;
  return TRANSITION_REGISTRY.filter((t) => t.category === category);
}

/* ─── Animation Preset Types ─── */

export interface AnimationPreset {
  id: string;
  name: string;
  type: "in" | "out" | "combined";
  /** Keyframes this preset generates */
  keyframes: { time: number; property: string; value: number }[];
  entitlement: "free" | "premium" | "premium_plus";
}

export const ANIMATION_PRESETS: AnimationPreset[] = [
  // ═══ IN ANIMATIONS (FREE) ═══
  { id: "fade_in", name: "Fade In", type: "in", entitlement: "free",
    keyframes: [
      { time: 0, property: "opacity", value: 0 },
      { time: 0.5, property: "opacity", value: 100 },
    ] },
  { id: "slide_up_in", name: "Slide Up", type: "in", entitlement: "free",
    keyframes: [
      { time: 0, property: "y", value: 30 }, { time: 0.5, property: "y", value: 0 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.5, property: "opacity", value: 100 },
    ] },
  { id: "slide_down_in", name: "Slide Down", type: "in", entitlement: "free",
    keyframes: [
      { time: 0, property: "y", value: -30 }, { time: 0.5, property: "y", value: 0 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.5, property: "opacity", value: 100 },
    ] },
  { id: "slide_left_in", name: "Slide Left", type: "in", entitlement: "free",
    keyframes: [
      { time: 0, property: "x", value: 50 }, { time: 0.5, property: "x", value: 0 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.5, property: "opacity", value: 100 },
    ] },
  { id: "slide_right_in", name: "Slide Right", type: "in", entitlement: "free",
    keyframes: [
      { time: 0, property: "x", value: -50 }, { time: 0.5, property: "x", value: 0 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.5, property: "opacity", value: 100 },
    ] },
  { id: "zoom_in", name: "Zoom In", type: "in", entitlement: "free",
    keyframes: [
      { time: 0, property: "scale", value: 50 }, { time: 0.5, property: "scale", value: 100 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.5, property: "opacity", value: 100 },
    ] },
  { id: "pop_in", name: "Pop", type: "in", entitlement: "free",
    keyframes: [
      { time: 0, property: "scale", value: 0 }, { time: 0.3, property: "scale", value: 110 }, { time: 0.5, property: "scale", value: 100 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.3, property: "opacity", value: 100 },
    ] },
  { id: "bounce_in", name: "Bounce", type: "in", entitlement: "free",
    keyframes: [
      { time: 0, property: "y", value: 40 }, { time: 0.4, property: "y", value: -10 },
      { time: 0.6, property: "y", value: 5 }, { time: 0.8, property: "y", value: 0 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.4, property: "opacity", value: 100 },
    ] },
  { id: "rotate_in", name: "Rotate", type: "in", entitlement: "free",
    keyframes: [
      { time: 0, property: "rotation", value: -90 }, { time: 0.5, property: "rotation", value: 0 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.5, property: "opacity", value: 100 },
    ] },
  { id: "elastic_in", name: "Elastic Bounce", type: "in", entitlement: "free",
    keyframes: [
      { time: 0, property: "scale", value: 0 }, { time: 0.4, property: "scale", value: 115 },
      { time: 0.6, property: "scale", value: 95 }, { time: 0.8, property: "scale", value: 102 }, { time: 1, property: "scale", value: 100 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.3, property: "opacity", value: 100 },
    ] },
  { id: "slide_diag_in", name: "Diagonal Slide", type: "in", entitlement: "free",
    keyframes: [
      { time: 0, property: "x", value: -40 }, { time: 0, property: "y", value: 40 },
      { time: 0.5, property: "x", value: 0 }, { time: 0.5, property: "y", value: 0 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.5, property: "opacity", value: 100 },
    ] },
  { id: "spin_in", name: "Spin 180°", type: "in", entitlement: "free",
    keyframes: [
      { time: 0, property: "rotation", value: 180 }, { time: 0.5, property: "rotation", value: 0 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.5, property: "opacity", value: 100 },
    ] },
  { id: "fade_up_in", name: "Fade Upward", type: "in", entitlement: "free",
    keyframes: [
      { time: 0, property: "y", value: 20 }, { time: 0.5, property: "y", value: 0 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.5, property: "opacity", value: 100 },
    ] },

  // ═══ IN ANIMATIONS (PREMIUM) ═══
  { id: "whip_zoom_in", name: "Camera Whip Zoom", type: "in", entitlement: "premium",
    keyframes: [
      { time: 0, property: "scale", value: 200 }, { time: 0.3, property: "scale", value: 100 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.2, property: "opacity", value: 100 },
    ] },
  { id: "shutter_split_in", name: "Shutter Split", type: "in", entitlement: "premium",
    keyframes: [
      { time: 0, property: "opacity", value: 0 }, { time: 0.15, property: "opacity", value: 100 },
      { time: 0.2, property: "opacity", value: 0 }, { time: 0.35, property: "opacity", value: 100 },
    ] },
  { id: "card_flip_in", name: "3D Card Flip", type: "in", entitlement: "premium",
    keyframes: [
      { time: 0, property: "rotation", value: 90 }, { time: 0.5, property: "rotation", value: 0 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.3, property: "opacity", value: 100 },
    ] },
  { id: "rgb_shift_in", name: "RGB Channel Shift", type: "in", entitlement: "premium",
    keyframes: [
      { time: 0, property: "x", value: -15 }, { time: 0.15, property: "x", value: 15 },
      { time: 0.3, property: "x", value: -5 }, { time: 0.5, property: "x", value: 0 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.2, property: "opacity", value: 100 },
    ] },

  // ═══ IN ANIMATIONS (PREMIUM+) ═══
  { id: "flare_pop_in", name: "Lens Flare Pop", type: "in", entitlement: "premium_plus",
    keyframes: [
      { time: 0, property: "scale", value: 0 }, { time: 0.25, property: "scale", value: 120 },
      { time: 0.5, property: "scale", value: 100 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.15, property: "opacity", value: 100 },
    ] },
  { id: "particle_assembly", name: "Particle Assembly", type: "in", entitlement: "premium_plus",
    keyframes: [
      { time: 0, property: "scale", value: 0 }, { time: 0.4, property: "scale", value: 105 }, { time: 0.6, property: "scale", value: 100 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.3, property: "opacity", value: 100 },
    ] },
  { id: "scanline_in", name: "Scanline Glitch", type: "in", entitlement: "premium_plus",
    keyframes: [
      { time: 0, property: "opacity", value: 0 }, { time: 0.1, property: "opacity", value: 100 },
      { time: 0.15, property: "opacity", value: 0 }, { time: 0.25, property: "opacity", value: 100 },
      { time: 0.3, property: "opacity", value: 0 }, { time: 0.4, property: "opacity", value: 100 },
    ] },

  // ═══ OUT ANIMATIONS (FREE) ═══
  { id: "fade_out", name: "Fade Out", type: "out", entitlement: "free",
    keyframes: [
      { time: 0, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },
  { id: "slide_down_out", name: "Slide Down", type: "out", entitlement: "free",
    keyframes: [
      { time: 0, property: "y", value: 0 }, { time: 0.5, property: "y", value: 30 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },
  { id: "slide_up_out", name: "Slide Up", type: "out", entitlement: "free",
    keyframes: [
      { time: 0, property: "y", value: 0 }, { time: 0.5, property: "y", value: -30 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },
  { id: "slide_left_out", name: "Slide Left", type: "out", entitlement: "free",
    keyframes: [
      { time: 0, property: "x", value: 0 }, { time: 0.5, property: "x", value: -50 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },
  { id: "slide_right_out", name: "Slide Right", type: "out", entitlement: "free",
    keyframes: [
      { time: 0, property: "x", value: 0 }, { time: 0.5, property: "x", value: 50 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },
  { id: "zoom_out_anim", name: "Zoom Out", type: "out", entitlement: "free",
    keyframes: [
      { time: 0, property: "scale", value: 100 }, { time: 0.5, property: "scale", value: 50 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },
  { id: "scale_blur_out", name: "Scale Down Blur", type: "out", entitlement: "free",
    keyframes: [
      { time: 0, property: "scale", value: 100 }, { time: 0.5, property: "scale", value: 80 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },
  { id: "rotate_out", name: "Rotate Out", type: "out", entitlement: "free",
    keyframes: [
      { time: 0, property: "rotation", value: 0 }, { time: 0.5, property: "rotation", value: 90 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },
  { id: "spin_ccw_out", name: "Spin CCW 180°", type: "out", entitlement: "free",
    keyframes: [
      { time: 0, property: "rotation", value: 0 }, { time: 0.5, property: "rotation", value: -180 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },
  { id: "diag_slide_out", name: "Diagonal Exit", type: "out", entitlement: "free",
    keyframes: [
      { time: 0, property: "x", value: 0 }, { time: 0, property: "y", value: 0 },
      { time: 0.5, property: "x", value: 40 }, { time: 0.5, property: "y", value: -40 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },

  // ═══ OUT ANIMATIONS (PREMIUM) ═══
  { id: "shutter_close_out", name: "Vertical Shutter", type: "out", entitlement: "premium",
    keyframes: [
      { time: 0, property: "opacity", value: 100 },
      { time: 0.15, property: "opacity", value: 0 }, { time: 0.2, property: "opacity", value: 100 },
      { time: 0.35, property: "opacity", value: 0 },
    ] },
  { id: "drop_fold_out", name: "3D Drop Fold", type: "out", entitlement: "premium",
    keyframes: [
      { time: 0, property: "y", value: 0 }, { time: 0.3, property: "y", value: -50 },
      { time: 0.5, property: "y", value: 100 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },
  { id: "crt_off_out", name: "CRT Turn Off", type: "out", entitlement: "premium",
    keyframes: [
      { time: 0, property: "scale", value: 100 },
      { time: 0.3, property: "scale", value: 100 },
      { time: 0.5, property: "scale", value: 100 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },
  { id: "rgb_drift_out", name: "RGB Drift Out", type: "out", entitlement: "premium",
    keyframes: [
      { time: 0, property: "x", value: 0 }, { time: 0.3, property: "x", value: -10 },
      { time: 0.5, property: "x", value: 20 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },

  // ═══ OUT ANIMATIONS (PREMIUM+) ═══
  { id: "vortex_out", name: "Vortex Collapse", type: "out", entitlement: "premium_plus",
    keyframes: [
      { time: 0, property: "scale", value: 100 }, { time: 0, property: "rotation", value: 0 },
      { time: 0.5, property: "scale", value: 0 }, { time: 0.5, property: "rotation", value: 360 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },
  { id: "disintegrate_out", name: "Disintegrate", type: "out", entitlement: "premium_plus",
    keyframes: [
      { time: 0, property: "scale", value: 100 }, { time: 0.5, property: "scale", value: 150 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.3, property: "opacity", value: 50 }, { time: 0.5, property: "opacity", value: 0 },
    ] },
  { id: "smoke_out", name: "Smoke Vaporize", type: "out", entitlement: "premium_plus",
    keyframes: [
      { time: 0, property: "y", value: 0 }, { time: 0.5, property: "y", value: -30 },
      { time: 0, property: "scale", value: 100 }, { time: 0.5, property: "scale", value: 130 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },
  { id: "slice_out", name: "Slice Deconstruct", type: "out", entitlement: "premium_plus",
    keyframes: [
      { time: 0, property: "x", value: 0 }, { time: 0.3, property: "x", value: 30 },
      { time: 0.5, property: "x", value: -60 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },
  { id: "page_flip_out", name: "Page Flip", type: "out", entitlement: "premium_plus",
    keyframes: [
      { time: 0, property: "rotation", value: 0 }, { time: 0.5, property: "rotation", value: 180 },
      { time: 0, property: "opacity", value: 100 }, { time: 0.4, property: "opacity", value: 100 }, { time: 0.5, property: "opacity", value: 0 },
    ] },
  { id: "holo_fade_out", name: "Holographic Fade", type: "out", entitlement: "premium_plus",
    keyframes: [
      { time: 0, property: "opacity", value: 100 },
      { time: 0.2, property: "opacity", value: 80 },
      { time: 0.4, property: "opacity", value: 30 },
      { time: 0.5, property: "opacity", value: 0 },
    ] },

  // ═══ COMBINED / LOOP ANIMATIONS ═══
  { id: "zoom_fade", name: "Zoom + Fade", type: "combined", entitlement: "free",
    keyframes: [
      { time: 0, property: "scale", value: 50 }, { time: 0.4, property: "scale", value: 100 },
      { time: 0, property: "opacity", value: 0 }, { time: 0.4, property: "opacity", value: 100 },
      { time: 0.6, property: "opacity", value: 100 }, { time: 1, property: "opacity", value: 0 },
      { time: 0.6, property: "scale", value: 100 }, { time: 1, property: "scale", value: 120 },
    ] },
  { id: "pulse_heartbeat", name: "Pulse Heartbeat", type: "combined", entitlement: "free",
    keyframes: [
      { time: 0, property: "scale", value: 100 }, { time: 0.15, property: "scale", value: 108 },
      { time: 0.3, property: "scale", value: 100 }, { time: 0.45, property: "scale", value: 104 },
      { time: 0.6, property: "scale", value: 100 },
    ] },
  { id: "pendulum_swing", name: "Pendulum Swing", type: "combined", entitlement: "free",
    keyframes: [
      { time: 0, property: "rotation", value: 0 },
      { time: 0.25, property: "rotation", value: 8 },
      { time: 0.5, property: "rotation", value: 0 },
      { time: 0.75, property: "rotation", value: -8 },
      { time: 1, property: "rotation", value: 0 },
    ] },
  { id: "float_drift", name: "Floating Drift", type: "combined", entitlement: "free",
    keyframes: [
      { time: 0, property: "y", value: 0 }, { time: 0.5, property: "y", value: -8 }, { time: 1, property: "y", value: 0 },
    ] },
  { id: "shake_loop", name: "Shake", type: "combined", entitlement: "free",
    keyframes: [
      { time: 0, property: "x", value: 0 }, { time: 0.125, property: "x", value: 4 },
      { time: 0.25, property: "x", value: -4 }, { time: 0.375, property: "x", value: 3 },
      { time: 0.5, property: "x", value: -3 }, { time: 0.625, property: "x", value: 2 },
      { time: 0.75, property: "x", value: -2 }, { time: 0.875, property: "x", value: 1 }, { time: 1, property: "x", value: 0 },
    ] },
  { id: "text_bounce", name: "Kinetic Text Bounce", type: "combined", entitlement: "premium",
    keyframes: [
      { time: 0, property: "y", value: 0 }, { time: 0.2, property: "y", value: -12 },
      { time: 0.4, property: "y", value: 3 }, { time: 0.6, property: "y", value: -5 },
      { time: 0.8, property: "y", value: 1 }, { time: 1, property: "y", value: 0 },
    ] },
  { id: "neon_strobe", name: "Neon Strobe Flash", type: "combined", entitlement: "premium",
    keyframes: [
      { time: 0, property: "opacity", value: 100 }, { time: 0.1, property: "opacity", value: 30 },
      { time: 0.2, property: "opacity", value: 100 }, { time: 0.3, property: "opacity", value: 40 },
      { time: 0.5, property: "opacity", value: 100 },
    ] },
  { id: "axis_roll", name: "Continuous Axis Roll", type: "combined", entitlement: "premium",
    keyframes: [
      { time: 0, property: "rotation", value: 0 }, { time: 1, property: "rotation", value: 360 },
    ] },
  { id: "glitch_loop", name: "Cyberpunk Glitch", type: "combined", entitlement: "premium_plus",
    keyframes: [
      { time: 0, property: "x", value: 0 }, { time: 0.1, property: "x", value: 3 },
      { time: 0.15, property: "x", value: -2 }, { time: 0.2, property: "x", value: 0 },
      { time: 0.5, property: "x", value: 0 }, { time: 0.55, property: "x", value: -3 },
      { time: 0.6, property: "x", value: 2 }, { time: 0.65, property: "x", value: 0 },
    ] },
  { id: "motion_wave", name: "Motion Blur Wave", type: "combined", entitlement: "premium_plus",
    keyframes: [
      { time: 0, property: "x", value: 0 }, { time: 0.3, property: "x", value: 10 },
      { time: 0.7, property: "x", value: -10 }, { time: 1, property: "x", value: 0 },
    ] },
  { id: "liquid_ripple", name: "Liquid Ripple", type: "combined", entitlement: "premium_plus",
    keyframes: [
      { time: 0, property: "scale", value: 100 }, { time: 0.25, property: "scale", value: 106 },
      { time: 0.5, property: "scale", value: 97 }, { time: 0.75, property: "scale", value: 103 },
      { time: 1, property: "scale", value: 100 },
    ] },
  { id: "shimmer_pulse", name: "Shimmer Pulse", type: "combined", entitlement: "premium_plus",
    keyframes: [
      { time: 0, property: "opacity", value: 100 }, { time: 0.25, property: "opacity", value: 70 },
      { time: 0.5, property: "opacity", value: 100 }, { time: 0.75, property: "opacity", value: 80 },
      { time: 1, property: "opacity", value: 100 },
    ] },
];

/**
 * Get animation presets by type.
 */
export function getAnimationPresets(type: "in" | "out" | "combined"): AnimationPreset[] {
  return ANIMATION_PRESETS.filter((p) => p.type === type);
}

/**
 * Get an animation preset by ID.
 */
export function getAnimationPreset(id: string): AnimationPreset | undefined {
  return ANIMATION_PRESETS.find((p) => p.id === id);
}
