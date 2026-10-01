/**
 * Vorzeliqzy Feature Asset Manifest — Complete Aggregation
 * ────────────────────────────────────────────────────────
 * Barrel export for the full feature/tier classification system.
 *
 * Usage:
 *   import { ALL_MODULES, countByTier, getFeaturesByTier } from "@/lib/manifest-index";
 *   const counts = countByTier(ALL_MODULES);
 *   // { free: 85, premium: 62, premium_plus: 58 }
 */

import type { ModuleDef, FeatureTier, FeatureDef } from "./feature-asset-manifest";
export type { FeatureDef, FeatureModule, FeatureTier, ModuleDef, AssetMapping, TierBadge } from "./feature-asset-manifest";
export { TIER_BADGES, getFeatureById, getFeaturesByTier, getFeaturesByModule, countByTier } from "./feature-asset-manifest";

import { CORE_EDITING_MODULE, ANIMATIONS_MODULE } from "./manifest-modules-core";
import { TRANSITIONS_MODULE, VFX_MODULE } from "./manifest-modules-fx";
import {
  TYPOGRAPHY_MODULE,
  EXPORT_MODULE,
  AUDIO_MODULE,
  AI_MODULE,
  WORKFLOW_MODULE,
  STUDIO_MODULE,
  MOTION_3D_MODULE,
} from "./manifest-modules-text-export";

/* ─── Complete Module Array ─── */

export const ALL_MODULES: ModuleDef[] = [
  CORE_EDITING_MODULE,
  ANIMATIONS_MODULE,
  TRANSITIONS_MODULE,
  VFX_MODULE,
  TYPOGRAPHY_MODULE,
  AUDIO_MODULE,
  EXPORT_MODULE,
  AI_MODULE,
  WORKFLOW_MODULE,
  STUDIO_MODULE,
  MOTION_3D_MODULE,
];

/* ─── Convenience Queries ─── */

/** Total feature count across all modules */
export function totalFeatureCount(): number {
  return ALL_MODULES.reduce((sum, mod) => sum + mod.features.length, 0);
}

/** Get all features that match a CapCut parity note */
export function getCapCutParityFeatures(modules: ModuleDef[] = ALL_MODULES): FeatureDef[] {
  const result: FeatureDef[] = [];
  for (const mod of modules) {
    for (const f of mod.features) {
      if (f.parity) result.push(f);
    }
  }
  return result;
}

/** Get all features that are architecture-only (need real provider) */
export function getArchitectureOnlyFeatures(modules: ModuleDef[] = ALL_MODULES): FeatureDef[] {
  const result: FeatureDef[] = [];
  for (const mod of modules) {
    for (const f of mod.features) {
      if (f.status === "architecture_only") result.push(f);
    }
  }
  return result;
}

/** Get all implemented features */
export function getImplementedFeatures(modules: ModuleDef[] = ALL_MODULES): FeatureDef[] {
  const result: FeatureDef[] = [];
  for (const mod of modules) {
    for (const f of mod.features) {
      if (f.status === "implemented") result.push(f);
    }
  }
  return result;
}

/** Tier summary for display */
export function getTierSummary(modules: ModuleDef[] = ALL_MODULES): Record<FeatureTier, { count: number; implemented: number; architectureOnly: number; premiumExclusive: number }> {
  const summary: Record<FeatureTier, { count: number; implemented: number; architectureOnly: number; premiumExclusive: number }> = {
    free: { count: 0, implemented: 0, architectureOnly: 0, premiumExclusive: 0 },
    premium: { count: 0, implemented: 0, architectureOnly: 0, premiumExclusive: 0 },
    premium_plus: { count: 0, implemented: 0, architectureOnly: 0, premiumExclusive: 0 },
  };

  for (const mod of modules) {
    for (const f of mod.features) {
      summary[f.tier].count++;
      if (f.status === "implemented") summary[f.tier].implemented++;
      if (f.status === "architecture_only") summary[f.tier].architectureOnly++;
    }
  }

  return summary;
}
