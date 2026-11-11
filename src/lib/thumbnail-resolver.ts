/**
 * Vorzeliqzy Thumbnail Resolver
 * ─────────────────────────────
 * Maps feature IDs, transition types, effect names, and filter names
 * to their real asset thumbnail URLs from the asset manifest.
 *
 * Falls back to themed gradient placeholders when no asset exists.
 */

import {
  IN_ANIMATIONS,
  OUT_ANIMATIONS,
  NEW_IN_ANIMATIONS,
  NEW_OUT_ANIMATIONS,
  COMBO_ANIMATIONS,
  TRANSITIONS,
  VFX_FILTERS,
  TEXT_STYLES,
  type AssetItem,
  type Tier,
} from "./asset-manifest-data";

export type { Tier } from "./asset-manifest-data";

/* ─── Base asset URL ─── */

const BASE = "https://assets.vorzeliqzy.app";

/* ─── Fallback gradient thumbnails ─── */

const FALLBACK_GRADIENTS: Record<string, string> = {
  transition: "linear-gradient(135deg, oklch(0.25 0.10 260), oklch(0.30 0.08 300))",
  vfx: "linear-gradient(135deg, oklch(0.22 0.12 45), oklch(0.30 0.08 70))",
  filter: "linear-gradient(135deg, oklch(0.25 0.08 130), oklch(0.20 0.06 160))",
  text: "linear-gradient(135deg, oklch(0.25 0.06 290), oklch(0.20 0.08 320))",
  animation: "linear-gradient(135deg, oklch(0.22 0.10 22), oklch(0.28 0.06 50))",
  generic: "linear-gradient(135deg, oklch(0.20 0.06 265), oklch(0.15 0.04 280))",
};

/* ─── Tier badge colors (used by UI) ─── */

export const TIER_BADGE_COLORS: Record<Tier, string> = {
  free: "oklch(0.72 0.16 160)",
  premium: "oklch(0.82 0.16 72)",
  premium_plus: "oklch(0.65 0.18 290)",
};

export const TIER_LABELS: Record<Tier, string> = {
  free: "FREE",
  premium: "PRO",
  premium_plus: "PRO+",
};

/* ─── Index maps (built once) ─── */

const transitionIndex = new Map<string, AssetItem>();
const vfxIndex = new Map<string, AssetItem>();
const filterIndex = new Map<string, AssetItem>();
const textIndex = new Map<string, AssetItem>();
const inAnimIndex = new Map<string, AssetItem>();
const outAnimIndex = new Map<string, AssetItem>();
const comboAnimIndex = new Map<string, AssetItem>();

// ID → AssetItem (all)
const allAssetsById = new Map<string, AssetItem>();

function buildIndexes() {
  for (const a of TRANSITIONS) {
    transitionIndex.set(a.id, a);
    allAssetsById.set(a.id, a);
  }
  for (const a of VFX_FILTERS) {
    vfxIndex.set(a.id, a);
    filterIndex.set(a.id, a); // VFX_FILTERS covers both vfx and color filter lookups
    allAssetsById.set(a.id, a);
  }
  for (const a of TEXT_STYLES) {
    textIndex.set(a.id, a);
    allAssetsById.set(a.id, a);
  }
  for (const a of IN_ANIMATIONS) {
    inAnimIndex.set(a.id, a);
    allAssetsById.set(a.id, a);
  }
  for (const a of OUT_ANIMATIONS) {
    outAnimIndex.set(a.id, a);
    allAssetsById.set(a.id, a);
  }
  for (const a of NEW_IN_ANIMATIONS) {
    inAnimIndex.set(a.id, a);
    allAssetsById.set(a.id, a);
  }
  for (const a of NEW_OUT_ANIMATIONS) {
    outAnimIndex.set(a.id, a);
    allAssetsById.set(a.id, a);
  }
  for (const a of COMBO_ANIMATIONS) {
    comboAnimIndex.set(a.id, a);
    allAssetsById.set(a.id, a);
  }
}

// Lazy initialization
let indexed = false;
function ensureIndexed() {
  if (!indexed) {
    buildIndexes();
    indexed = true;
  }
}

/* ─── Public API ─── */

/**
 * Look up any asset by its ID.
 */
export function getAssetById(id: string): AssetItem | undefined {
  ensureIndexed();
  return allAssetsById.get(id);
}

/**
 * Get thumbnail URL for a transition ID.
 * Tries exact match first, then fuzzy match by name.
 */
export function getTransitionThumbnail(
  transitionId: string,
): { url: string; tier: Tier } | null {
  ensureIndexed();

  // Exact ID match
  const exact = transitionIndex.get(transitionId);
  if (exact) return { url: exact.thumbnail, tier: exact.tier };

  // Fuzzy match by normalized name
  const normalized = transitionId.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const [, asset] of transitionIndex) {
    const assetNorm = asset.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (assetNorm === normalized) return { url: asset.thumbnail, tier: asset.tier };
  }

  return null;
}

/**
 * Get thumbnail URL for a VFX effect ID.
 */
export function getVfxThumbnail(
  effectId: string,
): { url: string; tier: Tier } | null {
  ensureIndexed();

  const exact = vfxIndex.get(effectId);
  if (exact) return { url: exact.thumbnail, tier: exact.tier };

  // Try with vfx_ prefix (e.g. "blur" -> "vfx_blur")
  const withPrefix = vfxIndex.get(`vfx_${effectId}`);
  if (withPrefix) return { url: withPrefix.thumbnail, tier: withPrefix.tier };

  // Strip vfx_ prefix (e.g. "vfx_blur" -> "blur")
  const stripped = effectId.startsWith("vfx_") ? effectId.slice(4) : effectId;
  const withoutPrefix = vfxIndex.get(stripped);
  if (withoutPrefix) return { url: withoutPrefix.thumbnail, tier: withoutPrefix.tier };

  const normalized = effectId.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const [, asset] of vfxIndex) {
    const assetNorm = asset.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (assetNorm === normalized) return { url: asset.thumbnail, tier: asset.tier };
  }

  return null;
}

/**
 * Get thumbnail URL for a filter name.
 */
export function getFilterThumbnail(
  filterName: string,
): { url: string; tier: Tier } | null {
  ensureIndexed();

  const exact = filterIndex.get(filterName);
  if (exact) return { url: exact.thumbnail, tier: exact.tier };

  // Try with vfx_ prefix
  const withPrefix = filterIndex.get(`vfx_${filterName}`);
  if (withPrefix) return { url: withPrefix.thumbnail, tier: withPrefix.tier };

  // Strip vfx_ prefix
  const stripped = filterName.startsWith("vfx_") ? filterName.slice(4) : filterName;
  const withoutPrefix = filterIndex.get(stripped);
  if (withoutPrefix) return { url: withoutPrefix.thumbnail, tier: withoutPrefix.tier };

  const normalized = filterName.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const [, asset] of filterIndex) {
    const assetNorm = asset.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (assetNorm === normalized) return { url: asset.thumbnail, tier: asset.tier };
  }

  return null;
}

/**
 * Get thumbnail URL for a text style ID.
 */
export function getTextThumbnail(
  textId: string,
): { url: string; tier: Tier } | null {
  ensureIndexed();

  const exact = textIndex.get(textId);
  if (exact) return { url: exact.thumbnail, tier: exact.tier };

  const normalized = textId.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const [, asset] of textIndex) {
    const assetNorm = asset.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (assetNorm === normalized) return { url: asset.thumbnail, tier: asset.tier };
  }

  return null;
}

/**
 * Get thumbnail URL for an animation ID (in/out/combo).
 */
export function getAnimationThumbnail(
  animId: string,
): { url: string; tier: Tier } | null {
  ensureIndexed();

  const exact =
    inAnimIndex.get(animId) ??
    outAnimIndex.get(animId) ??
    comboAnimIndex.get(animId);
  if (exact) return { url: exact.thumbnail, tier: exact.tier };

  const normalized = animId.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const idx of [inAnimIndex, outAnimIndex, comboAnimIndex]) {
    for (const [, asset] of idx) {
      const assetNorm = asset.name.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (assetNorm === normalized)
        return { url: asset.thumbnail, tier: asset.tier };
    }
  }

  return null;
}

/**
 * Get a CSS gradient fallback for a given category.
 */
export function getFallbackGradient(category: string): string {
  return (
    FALLBACK_GRADIENTS[category] ?? FALLBACK_GRADIENTS["generic"] ?? "linear-gradient(135deg, oklch(0.20 0.06 265), oklch(0.15 0.04 280))"
  );
}

/**
 * Resolve thumbnail with fallback:
 * Returns { url, tier, isFallback }.
 */
export function resolveThumbnail(
  id: string,
  category:
    | "transition"
    | "vfx"
    | "filter"
    | "text"
    | "animation"
    | "generic" = "generic",
): { url: string; tier: Tier; isFallback: boolean } {
  ensureIndexed();

  let result: { url: string; tier: Tier } | null = null;

  switch (category) {
    case "transition":
      result = getTransitionThumbnail(id);
      break;
    case "vfx":
      result = getVfxThumbnail(id);
      break;
    case "filter":
      result = getFilterThumbnail(id);
      break;
    case "text":
      result = getTextThumbnail(id);
      break;
    case "animation":
      result = getAnimationThumbnail(id);
      break;
  }

  if (result) {
    return { url: result.url, tier: result.tier, isFallback: false };
  }

  return {
    url: getFallbackGradient(category),
    tier: "free",
    isFallback: true,
  };
}

/**
 * Get all assets for a given tier.
 */
export function getAssetsByTier(tier: Tier): AssetItem[] {
  ensureIndexed();
  return Array.from(allAssetsById.values()).filter((a: AssetItem) => a.tier === tier);
}

/**
 * Get all assets in a given category.
 */
export function getAssetsByCategory(category: string): AssetItem[] {
  ensureIndexed();
  return Array.from(allAssetsById.values()).filter(
    (a: AssetItem) => a.category === category,
  );
}

/**
 * Sample video URL for new projects.
 * Served from this app's own /public/media folder so the preview stage always has
 * playable media (remote demo hosts block hotlinking with HTTP 403, which made the
 * preview render an empty black frame).
 */
export const SAMPLE_VIDEO_URLS = [
  "/media/vz-demo.webm",
  "/media/vz-demo.webm",
  "/media/vz-demo.webm",
];

/** Poster shown before the first frame decodes, and as a fallback. */
export const SAMPLE_VIDEO_POSTER = "/media/vz-demo-poster.jpg";

export function getSampleVideoUrl(index = 0): string {
  return SAMPLE_VIDEO_URLS[index % SAMPLE_VIDEO_URLS.length]!;
}
