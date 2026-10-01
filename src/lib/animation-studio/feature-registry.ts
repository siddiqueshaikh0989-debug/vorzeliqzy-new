/**
 * Vorzeliqzy Animation Studio — Central Feature Registry
 * ──────────────────────────────────────────────────────
 * ONE authoritative list of every Animation Studio feature.
 * Drives: the feature launcher grid, the desktop sidebar tab bar, the
 * mobile bottom tab bar, and FeaturePanelRouter panel resolution.
 *
 * Master-spec features come from ANIM_FEATURES (types.ts) — reused, not
 * duplicated. Workspace tools (Projects / Layers / Inspector / Scenes /
 * Export) are registered here too so no feature list can drift apart again
 * (the previous bug: 3 hand-maintained lists with mismatched ids left
 * `timeline_sync` dead and `perspective_guides`/`exposure` unreachable).
 *
 * Panel components resolve in WorkspacePanels.tsx PANEL_RENDERERS, keyed
 * by the same ids. Status is honest metadata: "partial" means functional
 * but requiring an external AI provider key — never faked.
 */

import {
  ArrowLeftRight,
  AudioWaveform,
  Blend,
  Boxes,
  Box,
  Brush,
  Camera,
  Focus,
  Mountain,
  Clapperboard,
  Film,
  Ghost,
  GitBranch,
  GitMerge,
  Grid3X3,
  Layers,
  Mic,
  MonitorPlay,
  Package,
  Palette,
  PenTool,
  PersonStanding,
  Route,
  Bone,
  Ruler,
  Send,
  Shapes,
  Spline,
  Sliders,
  Sparkles,
  StickyNote,
  Sun,
  Table2,
  Timer,
  User,
  Video,
  Waypoints,
} from "lucide-react";
import { ANIM_FEATURES, type AnimFeatureDef } from "./types";
import type { Tier } from "@/lib/entitlements";

/* ─── Icon resolution (single point; replaces the old TAB_ICONS/FEATURE_ICONS duplicates) ─── */

export const ANIM_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Film,
  Box,
  Ruler,
  Table2,
  Waypoints,
  Clapperboard,
  PersonStanding,
  Palette,
  Grid3X3,
  Layers,
  Mic,
  GitBranch,
  PenTool,
  Timer,
  Camera,
  Package,
  GitMerge,
  StickyNote,
  Sun,
  Send,
  Sliders,
  Sparkles,
  MonitorPlay,
  User,
  Brush,
  Ghost,
  Shapes,
  Spline,
  Route,
  AudioWaveform,
  Bone,
  ArrowLeftRight,
  Blend,
  Boxes,
  Focus,
  Mountain,
  Video,
};

/* ─── Registry model ─── */

export type AnimCategory = AnimFeatureDef["category"] | "workspace";

export type AnimFeatureStatus = "full" | "partial";

export interface AnimFeatureEntry {
  id: string;
  /** Short tab-bar label — preserved verbatim from the original UI wording. */
  label: string;
  /** Full feature name (master-spec name for registry features). */
  title: string;
  description: string;
  /** Lucide icon name; resolved via ANIM_ICON_MAP. */
  icon: string;
  category: AnimCategory;
  tier: Tier;
  /** Entitlements slug; null for ungated workspace tools. */
  slug: string | null;
  /** Panel needs an active scene/shot (router shows a notice otherwise). */
  requiresShot: boolean;
  /** Master-spec number (1–17) when part of the planned feature set. */
  number?: number;
  /** "partial" = functional but needs an external AI provider key. */
  status: AnimFeatureStatus;
}

/* Short tab labels — exact wording from the original tab bar (no UI copy change). */
const LABELS: Record<string, string> = {
  projects: "Projects",
  layers: "Layers",
  inspector: "Inspector",
  scenes: "Scenes",
  handoff: "Export",
  script_storyboard: "Script AI",
  turnaround_3d: "3D",
  height_chart: "Height",
  xsheet: "X-Sheet",
  blocking: "Blocking",
  animatic: "Animatic",
  model_sheets: "Poses",
  palette: "Palette",
  perspective_guides: "Guides",
  multiplane: "Multiplane",
  lipsync: "LipSync",
  dependency_graph: "Graph",
  vectorizer: "Vector",
  exposure: "Exposure",
  lens_sim: "Lens",
  assets: "Assets",
  timeline_sync: "Timeline",
  production_notes: "Notes",
  /* Batch 1 — Animation & Drawing Foundation */
  drawing: "Draw",
  brush_presets: "Brushes",
  vector_shapes: "Shapes",
  bezier: "Bézier",
  motion_path: "Path",
  curve_editor: "Curves",
  /* Pro Tools (#26) — grouped Lighting/VFX panel */
  pro_tools: "Pro Tools",
  /* Batch 3 — Camera & Scene */
  camera_keyframes: "Cam Keys",
  scene_duration_manager: "Durations",
  basic_scene_transitions: "Transit",
  parallax_depth_layers: "Depth",
  multi_camera_switching: "Multicam",
  advanced_scene_transitions: "Adv Transit",
  depth_of_field: "DoF",
  camera_3d_movement: "3D Cam",
  environment_generation: "Environments",
  /* Batch 4 — Effects & Motion */
  motion_fx: "Motion FX",
};

const REQUIRES_SHOT = new Set([
  "blocking",
  "guides",
  "perspective_guides",
  "multiplane",
  "lens_sim",
  "exposure",
  "xsheet",
  "layers",
  "inspector",
  /* Batch 1 drawing/path tools operate on the active shot */
  "drawing",
  "vector_shapes",
  "bezier",
  "motion_path",
  "curve_editor",
  /* Pro Tools operates on the active shot's stage */
  "pro_tools",
  /* Batch 2 character animation operates on the active character/shot */
  "character_rig",
  /* Batch 3 camera/scene tools operate on the active shot */
  "camera_keyframes",
  "basic_scene_transitions",
  "parallax_depth_layers",
  "multi_camera_switching",
  "advanced_scene_transitions",
  "depth_of_field",
  "camera_3d_movement",
  "environment_generation",
  /* Batch 4 effects/motion tools operate on the active shot's layers + stage */
  "motion_fx",
]);

/** Functional but inert until their AI provider key exists (honest, not fake). */
const PARTIAL_AI = new Set([
  "script_storyboard",
  "turnaround_3d",
  "palette",
  "lipsync",
  "vectorizer",
]);

const fromMaster = (f: AnimFeatureDef): AnimFeatureEntry => ({
  id: f.id,
  label: LABELS[f.id] ?? f.name,
  title: f.name,
  description: f.description,
  icon: f.icon,
  category: f.category,
  tier: f.tier,
  slug: f.slug,
  requiresShot: REQUIRES_SHOT.has(f.id),
  number: f.number,
  status: PARTIAL_AI.has(f.id) ? "partial" : "full",
});

/* Workspace tools — real panels that previously lived only as special-cased tabs. */
const WORKSPACE_ENTRIES: AnimFeatureEntry[] = [
  {
    id: "projects",
    label: "Projects",
    title: "Project Manager",
    description: "Create, open, rename, duplicate and recover animation projects.",
    icon: "Film",
    category: "workspace",
    tier: "free",
    slug: null,
    requiresShot: false,
    status: "full",
  },
  {
    id: "layers",
    label: "Layers",
    title: "Stage Layers",
    description:
      "Add and organize character, drawing, prop, background and text layers with keyframes.",
    icon: "Layers",
    category: "workspace",
    tier: "free",
    slug: null,
    requiresShot: true,
    status: "full",
  },
  {
    id: "inspector",
    label: "Inspector",
    title: "Layer Inspector",
    description: "Transforms and per-property keyframe editing for the selected layer.",
    icon: "Sliders",
    category: "workspace",
    tier: "free",
    slug: null,
    requiresShot: true,
    status: "full",
  },
  {
    id: "scenes",
    label: "Scenes",
    title: "Scene & Shot Inspector",
    description: "Storyboard cards: shot notes, characters, duration, reorder, duplicate, split.",
    icon: "Clapperboard",
    category: "workspace",
    tier: "free",
    slug: null,
    requiresShot: false,
    status: "full",
  },
  {
    id: "handoff",
    label: "Export",
    title: "Video Studio Handoff",
    description: "Send the animatic to the video editor for final rendering and export.",
    icon: "Send",
    category: "workspace",
    tier: "free",
    slug: null,
    requiresShot: false,
    status: "full",
  },
];

/** The ONE registry — workspace tools first, then master-spec features in plan order. */
export const ANIM_FEATURE_REGISTRY: AnimFeatureEntry[] = [
  ...WORKSPACE_ENTRIES,
  ...ANIM_FEATURES.map(fromMaster),
];

/**
 * Canonical tab-bar order (each panel appears exactly once — alias ids like
 * `exposure`/`perspective_guides` stay launcher-only and route to their
 * shared panel). `timeline_sync` is newly connected, after `animatic`.
 */
export const ANIM_TAB_ORDER: string[] = [
  "layers",
  "inspector",
  "scenes",
  "xsheet",
  "blocking",
  "guides",
  "animatic",
  "timeline_sync",
  /* Batch 1 — Animation & Drawing Foundation */
  "drawing",
  "brush_presets",
  "vector_shapes",
  "bezier",
  "motion_path",
  "curve_editor",
  /* Pro Tools (#26) — lighting/VFX panel, grouped under one top-level id */
  "pro_tools",
  /* Batch 4 — Effects & Motion (layer fx, emitters, procedural motion) */
  "motion_fx",
  /* Batch 3 — Camera & Scene */
  "camera_keyframes",
  "scene_duration_manager",
  "basic_scene_transitions",
  "parallax_depth_layers",
  "multi_camera_switching",
  "advanced_scene_transitions",
  "depth_of_field",
  "camera_3d_movement",
  "environment_generation",
  /* Batch 2 — Character Animation */
  "character_rig",
  "height_chart",
  "model_sheets",
  "assets",
  "script_storyboard",
  "palette",
  "multiplane",
  "lens_sim",
  "lipsync",
  "dependency_graph",
  "production_notes",
  "vectorizer",
  "turnaround_3d",
  "handoff",
  "projects",
];

export function getAnimFeature(id: string): AnimFeatureEntry | undefined {
  return ANIM_FEATURE_REGISTRY.find((f) => f.id === id);
}

/** Tab-bar metadata for alias ids that share a canonical feature's panel. */
const TAB_ALIAS_META: Record<string, { label: string; icon: string }> = {
  guides: { label: "Guides", icon: "Grid3X3" },
};

/** Label + icon name for any tab-bar id (registry id or alias) — one source for tab bars. */
export function animTabMeta(id: string): { label: string; icon: string } {
  const entry = getAnimFeature(id);
  if (entry) return { label: entry.label, icon: entry.icon };
  return TAB_ALIAS_META[id] ?? { label: id, icon: "Film" };
}
