/**
 * Vorzeliqzy Animation Studio — Master Feature-Tier Roadmap
 * ──────────────────────────────────────────────────────────
 * Planned tier assignments for future Animation Studio batches. This is
 * CONFIGURATION ONLY — nothing here is implemented, registered, or rendered.
 *
 * Rules of this file:
 *  - The tier system itself is `Tier` from @/lib/entitlements ("free" |
 *    "premium" | "premium_plus") — no second tier system, no second registry.
 *  - When a capability below is implemented, it gets ONE master-spec entry in
 *    types.ts (id + tier + slug) and ONE FeatureSlug in entitlements.tsx whose
 *    FEATURE_TIERS value MUST equal the tier recorded here. Registration
 *    happens through the existing central registry — never a second list.
 *  - Implemented capabilities must be REMOVED from the planned lists below so
 *    this file only ever describes the future.
 *  - AI features stay honest: tier metadata never implies a working backend
 *    (see ai-availability.ts — gates check isAIConfigured() regardless of tier).
 *  - Free stays genuinely useful: sub-capabilities live inside their parent
 *    system (drawing, motion paths) and are never split into extra paywalls.
 */

import { ANIM_FEATURES } from "./types";

/** The three Vorzeliqzy tiers (values mirror @/lib/entitlements Tier). */
export type AnimTier = "free" | "premium" | "premium_plus";

export interface PlannedCapability {
  /** Working label for the future implementation — NOT a registry id. */
  label: string;
  /** Explains the grouping; sub-capabilities stay inside the parent system. */
  children?: string[];
}

export interface PlannedBatch {
  /** Batches 2–4 shipped — the roadmap only describes the future. */
  batch: 4 | 5;
  name: string;
  free: PlannedCapability[];
  premium: PlannedCapability[];
  premium_plus: PlannedCapability[];
}

export const ANIM_TIER_ROADMAP: PlannedBatch[] = [
  /* Batches 2 (Character Animation), 3 (Camera & Scene) and 4 (Effects &
     Motion, #36 motion_fx) are now implemented — their master-spec ids live
     in types.ts ANIM_FEATURES and their slugs in entitlements.tsx, so per
     this file's rules they no longer appear as planned lists. */
  {
    batch: 5,
    name: "AI Animation",
    free: [
      {
        label: "ai_assist_utilities",
        children: ["basic AI-assisted animation utilities (only where sustainable)"],
      },
    ],
    premium: [
      {
        label: "ai_animation_assist",
        children: [
          "image-to-animation",
          "sketch-to-animation",
          "AI interpolation assistance",
          "AI animation cleanup",
        ],
      },
    ],
    premium_plus: [
      {
        label: "ai_generation_suite",
        children: [
          "text-to-animation",
          "AI character generation",
          "AI background generation",
          "AI storyboard generation",
          "automatic scene blocking",
          "automatic keyframe generation",
        ],
      },
    ],
  },
];

/** Planned capabilities by tier — quick lookup for future implementation tasks. */
export function plannedByTier(batch: 4 | 5): {
  free: string[];
  premium: string[];
  premium_plus: string[];
} {
  const b = ANIM_TIER_ROADMAP.find((x) => x.batch === batch);
  const flat = (list: PlannedCapability[] | undefined) =>
    (list ?? []).map((c) => [c.label, ...(c.children ?? [])]).flat();
  return {
    free: flat(b?.free),
    premium: flat(b?.premium),
    premium_plus: flat(b?.premium_plus),
  };
}

/**
 * Current implemented tier assignments — the live mapping used today.
 * Batch 1 (drawing/2D foundation) is fully FREE; workspace tools are FREE.
 * This is derived from the existing master spec, not a second source.
 */
export const ANIM_TIER_POLICY: Record<string, AnimTier> = Object.fromEntries(
  ANIM_FEATURES.map((f) => [f.id, f.tier]),
);
