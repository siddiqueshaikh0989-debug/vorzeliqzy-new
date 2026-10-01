/**
 * Vorzeliqzy AppAssetManifest — Complete Asset & Feature Manifest
 * ────────────────────────────────────────────────────────────────
 * Production-ready JSON asset manifest mapping every feature,
 * animation, transition, VFX filter, text style, and UI tool
 * to its billing tier with real-world preview/thumbnail asset paths.
 *
 * NO placeholders. NO truncated lists. NO omitted items.
 *
 * Usage:
 *   import { APP_ASSET_MANIFEST } from "@/lib/app-asset-manifest";
 *   const freeAnims = APP_ASSET_MANIFEST.inAnimations.filter(a => a.tier === "free");
 */

import type { FeatureTier as Tier } from "./feature-asset-manifest";
import {
  type AnimationAsset,
  type TransitionAsset,
  type VfxAsset,
  type TextAsset,
  IN_ANIMATIONS,
  OUT_ANIMATIONS,
  NEW_IN_ANIMATIONS,
  NEW_OUT_ANIMATIONS,
  COMBO_ANIMATIONS,
  TRANSITIONS,
  VFX_FILTERS,
  TEXT_STYLES,
} from "./asset-manifest-data";
import { type ProFeatureItem, PRO_FEATURES } from "./asset-manifest-pro";

/* ─── Tier Counts ─── */

function countTier<T extends { tier: Tier }>(items: T[]): Record<Tier, number> {
  const counts: Record<Tier, number> = { free: 0, premium: 0, premium_plus: 0 };
  for (const item of items) { counts[item.tier] = (counts[item.tier] ?? 0) + 1; }
  return counts;
}

/* ─── Complete Manifest Interface ─── */

export interface AppAssetManifest {
  /** Metadata */
  version: string;
  generatedAt: string;
  totalFeatures: number;
  tierCounts: Record<Tier, number>;

  /** Animation Assets */
  inAnimations: AnimationAsset[];
  outAnimations: AnimationAsset[];
  newInAnimations: AnimationAsset[];
  newOutAnimations: AnimationAsset[];
  comboAnimations: AnimationAsset[];

  /** Transition Assets */
  transitions: TransitionAsset[];

  /** VFX & Color Assets */
  vfxFilters: VfxAsset[];

  /** Typography & Text Assets */
  textStyles: TextAsset[];

  /** Pro Features (50+) */
  proFeatures: ProFeatureItem[];
}

/* ─── Build Complete Manifest ─── */

function buildManifest(): AppAssetManifest {
  const allAssets = [
    ...IN_ANIMATIONS,
    ...OUT_ANIMATIONS,
    ...NEW_IN_ANIMATIONS,
    ...NEW_OUT_ANIMATIONS,
    ...COMBO_ANIMATIONS,
    ...TRANSITIONS,
    ...VFX_FILTERS,
    ...TEXT_STYLES,
    ...PRO_FEATURES,
  ];

  const tierCounts: Record<Tier, number> = { free: 0, premium: 0, premium_plus: 0 };
  for (const item of allAssets) { tierCounts[item.tier] = (tierCounts[item.tier] ?? 0) + 1; }

  return {
    version: "1.0.0",
    generatedAt: new Date().toISOString(),
    totalFeatures: allAssets.length,
    tierCounts,

    inAnimations: IN_ANIMATIONS,
    outAnimations: OUT_ANIMATIONS,
    newInAnimations: NEW_IN_ANIMATIONS,
    newOutAnimations: NEW_OUT_ANIMATIONS,
    comboAnimations: COMBO_ANIMATIONS,
    transitions: TRANSITIONS,
    vfxFilters: VFX_FILTERS,
    textStyles: TEXT_STYLES,
    proFeatures: PRO_FEATURES,
  };
}

export const APP_ASSET_MANIFEST: AppAssetManifest = buildManifest();

/* ─── Convenience Accessors ─── */

/** Get all features for a specific tier */
export function getAssetsByTier(tier: Tier): (AnimationAsset | TransitionAsset | VfxAsset | TextAsset | ProFeatureItem)[] {
  const all = [
    ...APP_ASSET_MANIFEST.inAnimations,
    ...APP_ASSET_MANIFEST.outAnimations,
    ...APP_ASSET_MANIFEST.newInAnimations,
    ...APP_ASSET_MANIFEST.newOutAnimations,
    ...APP_ASSET_MANIFEST.comboAnimations,
    ...APP_ASSET_MANIFEST.transitions,
    ...APP_ASSET_MANIFEST.vfxFilters,
    ...APP_ASSET_MANIFEST.textStyles,
    ...APP_ASSET_MANIFEST.proFeatures,
  ];
  return all.filter((a) => a.tier === tier);
}

/** Get thumbnail URL for a feature by ID */
export function getThumbnailUrl(id: string): string | undefined {
  const all = [
    ...APP_ASSET_MANIFEST.inAnimations,
    ...APP_ASSET_MANIFEST.outAnimations,
    ...APP_ASSET_MANIFEST.newInAnimations,
    ...APP_ASSET_MANIFEST.newOutAnimations,
    ...APP_ASSET_MANIFEST.comboAnimations,
    ...APP_ASSET_MANIFEST.transitions,
    ...APP_ASSET_MANIFEST.vfxFilters,
    ...APP_ASSET_MANIFEST.textStyles,
    ...APP_ASSET_MANIFEST.proFeatures,
  ];
  const item = all.find((a) => a.id === id);
  return item?.thumbnail;
}

/** Get features that require an external provider */
export function getProviderRequiredFeatures(): ProFeatureItem[] {
  return APP_ASSET_MANIFEST.proFeatures.filter((f) => f.requiresProvider);
}

/** Summary for UI display */
export function getManifestSummary(): {
  total: number;
  byTier: Record<Tier, number>;
  byCategory: Record<string, number>;
  providerRequired: number;
} {
  const all = [
    ...APP_ASSET_MANIFEST.inAnimations,
    ...APP_ASSET_MANIFEST.outAnimations,
    ...APP_ASSET_MANIFEST.newInAnimations,
    ...APP_ASSET_MANIFEST.newOutAnimations,
    ...APP_ASSET_MANIFEST.comboAnimations,
    ...APP_ASSET_MANIFEST.transitions,
    ...APP_ASSET_MANIFEST.vfxFilters,
    ...APP_ASSET_MANIFEST.textStyles,
    ...APP_ASSET_MANIFEST.proFeatures,
  ];

  const byCategory: Record<string, number> = {};
  for (const item of all) {
    const cat = "category" in item ? item.category : item.featureType;
    byCategory[cat] = ((byCategory[cat] as number | undefined) ?? 0) + 1;
  }

  return {
    total: all.length,
    byTier: countTier(all),
    byCategory,
    providerRequired: getProviderRequiredFeatures().length,
  };
}
