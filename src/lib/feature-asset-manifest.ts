/**
 * Vorzeliqzy Feature Asset Manifest — Core Types
 * ─────────────────────────────────────────────
 * Exhaustive type definitions mapping every feature to its billing tier.
 */

/* ─── Tier System ─── */

export type FeatureTier = "free" | "premium" | "premium_plus";

export interface TierBadge {
  tier: FeatureTier;
  label: string;
  iconPath: string;
  colors: string;
}

export const TIER_BADGES: Record<FeatureTier, TierBadge> = {
  free: {
    tier: "free",
    label: "FREE",
    iconPath: "/badges/tag_free.png",
    colors: "bg-muted/50 text-muted-foreground border-border/50",
  },
  premium: {
    tier: "premium",
    label: "PREMIUM",
    iconPath: "/badges/tag_premium.png",
    colors: "bg-gold/15 text-gold border-gold/30",
  },
  premium_plus: {
    tier: "premium_plus",
    label: "PREMIUM+",
    iconPath: "/badges/tag_premium_plus.png",
    colors: "bg-gradient-to-r from-gold/20 to-purple/20 text-gold border-gold/40",
  },
};

/* ─── Feature Definition ─── */

export interface FeatureDef {
  /** Unique feature identifier — matches entitlements slug */
  id: string;
  /** Human-readable name */
  name: string;
  /** Module this feature belongs to */
  module: FeatureModule;
  /** Billing tier */
  tier: FeatureTier;
  /** Icon asset path (lucide name or file path) */
  icon: string;
  /** Preview thumbnail/animation path */
  preview?: string;
  /** Description */
  description: string;
  /** Related panel ID in feature-registry (if applicable) */
  panelId?: string;
  /** Implementation status */
  status: "implemented" | "architecture_only" | "planned";
  /** CapCut parity note */
  parity?: string;
}

export type FeatureModule =
  | "core_editing"
  | "animations"
  | "transitions"
  | "vfx"
  | "color_grading"
  | "typography"
  | "audio"
  | "export"
  | "ai"
  | "motion"
  | "photo"
  | "workflow"
  | "studio"
  | "3d_spatial";

/* ─── Module Definition ─── */

export interface ModuleDef {
  id: FeatureModule;
  label: string;
  description: string;
  icon: string;
  features: FeatureDef[];
}

/* ─── Asset Mapping ─── */

export interface AssetMapping {
  featureId: string;
  assetType: "icon" | "preview" | "thumbnail" | "animation" | "sprite";
  path: string;
  format: "png" | "gif" | "svg" | "webp" | "lottie";
}

/* ─── Helper ─── */

export function getFeatureById(id: string, modules: ModuleDef[]): FeatureDef | undefined {
  for (const mod of modules) {
    const found = mod.features.find((f) => f.id === id);
    if (found) return found;
  }
  return undefined;
}

export function getFeaturesByTier(tier: FeatureTier, modules: ModuleDef[]): FeatureDef[] {
  const result: FeatureDef[] = [];
  for (const mod of modules) {
    for (const f of mod.features) {
      if (f.tier === tier) result.push(f);
    }
  }
  return result;
}

export function getFeaturesByModule(module: FeatureModule, modules: ModuleDef[]): FeatureDef[] {
  const mod = modules.find((m) => m.id === module);
  return mod?.features ?? [];
}

export function countByTier(modules: ModuleDef[]): Record<FeatureTier, number> {
  const counts: Record<FeatureTier, number> = { free: 0, premium: 0, premium_plus: 0 };
  for (const mod of modules) {
    for (const f of mod.features) {
      counts[f.tier]++;
    }
  }
  return counts;
}
