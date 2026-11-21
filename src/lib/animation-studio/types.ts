/**
 * Vorzeliqzy Animation Studio — Core Types
 * ─────────────────────────────────────────
 * Dedicated professional animation workspace data model.
 * All types are JSON-serializable for localStorage persistence + undo/redo.
 * Reuses existing Vorzeliqzy conventions (Tier from entitlements).
 */

import type { Model3DScene } from "./model3d";
import type { Tier } from "@/lib/entitlements";

/* ═══════════════════════════════════════════════════
   Animation Studio Feature Registry (17 features)
   ═══════════════════════════════════════════════════ */

export type AnimFeatureId =
  | "script_storyboard"
  | "turnaround_3d"
  | "height_chart"
  | "xsheet"
  | "blocking"
  | "animatic"
  | "model_sheets"
  | "perspective_guides"
  | "exposure"
  | "assets"
  | "timeline_sync"
  | "palette"
  | "multiplane"
  | "lipsync"
  | "dependency_graph"
  | "vectorizer"
  | "lens_sim"
  | "production_notes"
  | "drawing"
  | "brush_presets"
  | "vector_shapes"
  | "bezier"
  | "motion_path"
  | "curve_editor"
  | "character_rig"
  | "camera_keyframes"
  | "scene_duration_manager"
  | "basic_scene_transitions"
  | "parallax_depth_layers"
  | "multi_camera_switching"
  | "advanced_scene_transitions"
  | "depth_of_field"
  | "camera_3d_movement"
  | "environment_generation"
  | "pro_tools"
  | "motion_fx";

export interface AnimFeatureDef {
  id: AnimFeatureId;
  number: number; // master-spec number (1-17)
  name: string;
  description: string;
  tier: Tier;
  slug: string; // entitlements FeatureSlug
  icon: string; // lucide icon name
  category: "ai" | "craft" | "foundation";
}

export const ANIM_FEATURES: AnimFeatureDef[] = [
  {
    id: "script_storyboard",
    number: 1,
    name: "AI Script-to-Storyboard Engine",
    description:
      "Turn a script into structured storyboard shots — requires a connected AI provider.",
    tier: "premium",
    slug: "anim_script_storyboard",
    icon: "Film",
    category: "ai",
  },
  {
    id: "turnaround_3d",
    number: 2,
    name: "Concept Art → 3D Turnaround Synthesizer",
    description:
      "Generate rotatable 3D turnarounds from concept art — requires heavy generation infrastructure.",
    tier: "premium_plus",
    slug: "anim_3d_turnaround",
    icon: "Box",
    category: "ai",
  },
  {
    id: "height_chart",
    number: 3,
    name: "Character Height Chart & Proportions",
    description: "Compare character heights, custom reference measurements and alignment guides.",
    tier: "free",
    slug: "anim_height_chart",
    icon: "Ruler",
    category: "craft",
  },
  {
    id: "xsheet",
    number: 4,
    name: "Keyframe Exposure Sheet (X-Sheet)",
    description:
      "Frame-accurate exposure blocks, holds, key poses and in-betweens synced to the timeline.",
    tier: "free",
    slug: "anim_xsheet",
    icon: "Table2",
    category: "craft",
  },
  {
    id: "blocking",
    number: 5,
    name: "Scene Blocking & Camera Path Visualizer",
    description: "Position characters, place camera key positions and edit camera paths per shot.",
    tier: "free",
    slug: "anim_blocking",
    icon: "Waypoints",
    category: "craft",
  },
  {
    id: "animatic",
    number: 6,
    name: "Animatic Audio Sync & Rough-Cut",
    description:
      "Place shots against project audio, edit durations and preview the timed rough-cut.",
    tier: "free",
    slug: "anim_animatic",
    icon: "Clapperboard",
    category: "craft",
  },
  {
    id: "model_sheets",
    number: 7,
    name: "Multi-Angle Model Sheet & Pose Library",
    description: "Front/side/back/three-quarter views, custom poses, search and reusable assets.",
    tier: "free",
    slug: "anim_model_sheets",
    icon: "PersonStanding",
    category: "craft",
  },
  {
    id: "palette",
    number: 8,
    name: "AI Auto-Color Palette Extractor",
    description: "Extract character color swatches from artwork — requires an AI vision provider.",
    tier: "premium",
    slug: "anim_color_palette",
    icon: "Palette",
    category: "ai",
  },
  {
    id: "perspective_guides",
    number: 9,
    name: "Horizon & Vanishing Point Grid Guides",
    description: "1/2/3-point perspective grids with adjustable vanishing points and snap.",
    tier: "free",
    slug: "anim_perspective_guides",
    icon: "Grid3X3",
    category: "craft",
  },
  {
    id: "multiplane",
    number: 10,
    name: "Multi-Layer Depth Parallax Camera",
    description:
      "Foreground/midground/character/background layers with per-layer depth and parallax preview.",
    tier: "premium",
    slug: "anim_multiplane_camera",
    icon: "Layers",
    category: "craft",
  },
  {
    id: "lipsync",
    number: 11,
    name: "Voiceover Auto-Lip-Sync Pre-Visualizer",
    description:
      "Analyze dialogue audio into phoneme timing and preview mouth shapes — requires audio analysis backend.",
    tier: "premium",
    slug: "anim_lipsync_preview",
    icon: "Mic",
    category: "ai",
  },
  {
    id: "dependency_graph",
    number: 12,
    name: "Shot List & Asset Dependency Graph",
    description: "Scene→shot→asset relationships with missing-dependency detection.",
    tier: "premium",
    slug: "anim_dependency_graph",
    icon: "GitBranch",
    category: "craft",
  },
  {
    id: "vectorizer",
    number: 13,
    name: "AI Line-Art Clean-Up & Vectorizer",
    description:
      "Clean-up + vector conversion of concept line-art — requires an AI/vectorizer backend.",
    tier: "premium",
    slug: "anim_vectorizer",
    icon: "PenTool",
    category: "ai",
  },
  {
    id: "exposure",
    number: 14,
    name: "Frame Rate Exposure Controls",
    description: "1s/2s/3s/4s and custom exposure applied to selected frames, preserving timing.",
    tier: "free",
    slug: "anim_exposure_controls",
    icon: "Timer",
    category: "craft",
  },
  {
    id: "lens_sim",
    number: 15,
    name: "Cinematic Focal Length & Lens Simulator",
    description: "Focal length, FOV, barrel/pincushion distortion per camera with keyframe values.",
    tier: "premium",
    slug: "anim_lens_simulator",
    icon: "Camera",
    category: "craft",
  },
  {
    id: "assets",
    number: 16,
    name: "Animation Project Asset Management",
    description:
      "Characters, poses, expressions, backgrounds, props, audio, palettes and cycles — reusable across scenes.",
    tier: "free",
    slug: "anim_asset_management",
    icon: "Package",
    category: "foundation",
  },
  {
    id: "timeline_sync",
    number: 17,
    name: "Timeline & Scene Synchronization",
    description:
      "Scenes, shots, layers, keyframes, X-sheet exposure, camera, audio and dialogue stay in sync.",
    tier: "free",
    slug: "anim_timeline_sync",
    icon: "GitMerge",
    category: "foundation",
  },
  {
    id: "production_notes",
    number: 18,
    name: "Production Notes",
    description:
      "Prioritized notes on project, scenes and shots with timeline stamps and completion state.",
    tier: "free",
    slug: "anim_production_notes",
    icon: "StickyNote",
    category: "foundation",
  },
  /* ── Batch 1: Animation & Drawing Foundation (master-spec #19-#23) ── */
  {
    id: "drawing",
    number: 19,
    name: "Frame-by-Frame Drawing & Onion Skin",
    description:
      "Raster cel drawing per frame with brush engine, stabilization, onion skin and playback.",
    tier: "free",
    slug: "anim_frame_drawing",
    icon: "Brush",
    category: "craft",
  },
  {
    id: "brush_presets",
    number: 20,
    name: "Custom Brush Presets",
    description: "Save, rename, select and delete brush presets — persisted per user.",
    tier: "free",
    slug: "anim_brush_presets",
    icon: "Ghost",
    category: "craft",
  },
  {
    id: "vector_shapes",
    number: 21,
    name: "Shape & Vector Drawing",
    description: "Rect, ellipse, line, polygon and freeform vectors editable on stage layers.",
    tier: "free",
    slug: "anim_vector_shapes",
    icon: "Shapes",
    category: "craft",
  },
  {
    id: "bezier",
    number: 22,
    name: "Bézier Path Editor",
    description: "Anchor points, Bézier handles, point movement and open/closed path editing.",
    tier: "free",
    slug: "anim_bezier_editor",
    icon: "Spline",
    category: "craft",
  },
  {
    id: "motion_path",
    number: 23,
    name: "Motion Paths & Path Animation",
    description:
      "Attach layers to editable paths with per-key timing, orientation and live preview.",
    tier: "free",
    slug: "anim_motion_paths",
    icon: "Route",
    category: "craft",
  },
  {
    id: "curve_editor",
    number: 24,
    name: "Animation Curve Editor",
    description:
      "Per-property curve visualization with keyframe timing, easing and custom Bézier handles.",
    tier: "free",
    slug: "anim_curve_editor",
    icon: "AudioWaveform",
    category: "craft",
  },
  /* ── Master Build: Pro Tools (#26, one grouped top-level id) ── */
  {
    id: "pro_tools",
    number: 26,
    name: "Pro Tools: Lighting, VFX & Physics",
    description:
      "Shot lighting with occlusion/atmosphere/shadows, animated VFX layers (rain, snow, sparkle, fog, glow, confetti, embers) and gravity-driven particle physics.",
    tier: "premium",
    slug: "anim_pro_tools",
    icon: "Sun",
    category: "craft",
  },
  /* ── Batch 2: Character Animation (master-spec #25) ── */
  {
    id: "character_rig",
    number: 25,
    name: "Character Rigging & Animation",
    description:
      "Bone rigs with hierarchy, FK/IK controls, advanced pose library, pose-to-pose animation, facial expressions, lip-sync timeline and mouth-shape generation.",
    tier: "premium",
    slug: "anim_character_rig",
    icon: "Bone",
    category: "craft",
  },
  /* ── Batch 3: Camera & Scene (master-spec #27-#35) ── */
  {
    id: "camera_keyframes",
    number: 27,
    name: "Basic Camera Keyframes & Shake",
    description:
      "Dolly/zoom camera keyframes with deterministic shake presets rendered live on the stage.",
    tier: "free",
    slug: "anim_camera_keyframes",
    icon: "Camera",
    category: "craft",
  },
  {
    id: "scene_duration_manager",
    number: 28,
    name: "Scene Duration Manager",
    description:
      "Batch-edit scene and shot durations, scale timings and snap shot lengths to whole frames.",
    tier: "free",
    slug: "anim_scene_duration",
    icon: "Timer",
    category: "craft",
  },
  {
    id: "basic_scene_transitions",
    number: 29,
    name: "Basic Scene Transitions",
    description:
      "Cut, fade, dip-to-black/white and crossfade transitions into each shot, rendered on the stage.",
    tier: "free",
    slug: "anim_basic_transitions",
    icon: "ArrowLeftRight",
    category: "craft",
  },
  {
    id: "parallax_depth_layers",
    number: 30,
    name: "Parallax Depth Layers",
    description:
      "Per-layer depth (z) driving live parallax offset and scale from the camera position.",
    tier: "free",
    slug: "anim_parallax_depth",
    icon: "Layers",
    category: "craft",
  },
  {
    id: "multi_camera_switching",
    number: 31,
    name: "Multi-Camera Switching",
    description:
      "Save named camera setups per shot and switch between them instantly on the live stage.",
    tier: "premium",
    slug: "anim_multicam",
    icon: "Video",
    category: "craft",
  },
  {
    id: "advanced_scene_transitions",
    number: 32,
    name: "Advanced Scene Transitions",
    description:
      "Wipes, slides, blur dissolve, iris and whip-pan with per-shot duration and apply-to-scene.",
    tier: "premium",
    slug: "anim_advanced_transitions",
    icon: "Blend",
    category: "craft",
  },
  {
    id: "depth_of_field",
    number: 33,
    name: "Depth of Field",
    description:
      "Focus plane over layer depth with an honest aperture-based blur approximation in the preview.",
    tier: "premium",
    slug: "anim_depth_of_field",
    icon: "Focus",
    category: "craft",
  },
  {
    id: "camera_3d_movement",
    number: 34,
    name: "3D Camera Movement",
    description:
      "Camera z-depth on keyframes producing perspective and depth-aware scaling in the preview.",
    tier: "premium",
    slug: "anim_camera_3d",
    icon: "Boxes",
    category: "craft",
  },
  {
    id: "environment_generation",
    number: 35,
    name: "Environment Generation",
    description:
      "Local deterministic environment presets — sky, features, atmosphere — generated on-device, not AI.",
    tier: "premium_plus",
    slug: "anim_environment_gen",
    icon: "Mountain",
    category: "craft",
  },
  /* ── Batch 4: Effects & Motion (master-spec #36, one grouped id; free
        panel hosting free/premium/premium+ sub-systems per tier-roadmap) ── */
  {
    id: "motion_fx",
    number: 36,
    name: "Layer Motion FX & Particle Emitters",
    description:
      "Per-layer glow/bloom and motion-blur presets, basic particle presets, point particle emitters with gravity/wind/collision physics and procedural layer motion.",
    tier: "free",
    slug: "anim_motion_fx",
    icon: "Sparkles",
    category: "craft",
  },
];

/* ═══════════════════════════════════════════════════
   Projects
   ═══════════════════════════════════════════════════ */

export interface AnimProjectMeta {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  fps: number; // 12/24/25/30
  aspect: "16:9" | "9:16" | "1:1";
  favorite: boolean;
  archived: boolean;
  thumbnail: string | null;
}

export type ExposureStep = 1 | 2 | 3 | 4 | "custom";

export interface XSheetCell {
  /** Absolute frame number (0-based) */
  frame: number;
  /** Pose/drawing label */
  label: string;
  /** key | inbetween | hold | blank */
  kind: "key" | "inbetween" | "hold" | "blank";
  /** Exposure in frames (1 = full frame, 2 = on twos…) */
  exposure: 1 | 2 | 3 | 4 | number;
  /** Dialogue or sound cue text */
  dialogue: string;
  /** Camera notes for this frame */
  cameraNote: string;
}

export interface XSheet {
  id: string;
  sceneId: string;
  /** Sheet label e.g. "SC 01 / A" */
  name: string;
  /** Starting frame number */
  startFrame: number;
  cells: XSheetCell[];
}

export interface CharMeasurement {
  id: string;
  label: string;
  /** Height in arbitrary project units */
  value: number;
}

export interface AnimCharacter {
  id: string;
  name: string;
  /** Reference images per angle */
  views: Partial<Record<"front" | "side" | "back" | "three_quarter", string>>;
  /** Height in project units (1 unit = 1 cm reference) */
  heightUnits: number;
  measurements: CharMeasurement[];
  /** Color palette (hex) — used by palette extractor output */
  palette: string[];
  tags: string[];
  notes: string;
  thumbnail: string | null;
  /** Batch 2: rig, IK chains, facial controls, saved expressions and lip-sync cues. */
  rig: CharacterRigState;
}

export type PoseView = "front" | "side" | "back" | "three_quarter" | "custom";

/* ─── Batch 2: Character rig, face, lip-sync, templates ─── */

/** One bone in a character rig. Local transform, world = composed up the hierarchy. */
export interface RigBone {
  id: string;
  name: string;
  parentId: string | null;
  /** Local rest position (project units, +y up, origin = rig origin). */
  x: number;
  y: number;
  /** Local rest rotation in degrees. */
  rotation: number;
  /** Drawn length toward the bone's child direction (project units). */
  length: number;
}

/**
 * Batch 2 stage 2 (S277/S282–S285): a constraint stored on the rig and
 * evaluated by the rig tools. Playback does not run constraints yet.
 */
export type RigConstraintKind = "parent" | "orient" | "point" | "scale";

export interface RigConstraint {
  id: string;
  kind: RigConstraintKind;
  boneId: string;
  targetId: string;
  /** Solve blend 0..1 (1 = fully constrained). */
  weight: number;
}

/** An IK chain: end bone solves toward a movable target. */
export interface IKChain {
  id: string;
  /** Deepest bone of the chain (the end effector side). */
  endBoneId: string;
  /** Chain length: how many bones from endBoneId up the hierarchy solve. */
  length: number;
  /** Target position in rig space. */
  tx: number;
  ty: number;
  enabled: boolean;
  /**
   * AF-167 IK/FK blend for this chain: 1 = pure IK (default, legacy chains),
   * 0 = pure FK for the chain's bones, in-between = slerp of the two solves.
   * Optional so serialized pre-AF-167 chains load unchanged as pure IK.
   */
  blend?: number | undefined;
}

/** Facial-control values, each 0-100 (50 = neutral). */
export interface FaceControls {
  eyeL: number;
  eyeR: number;
  browL: number;
  browR: number;
  mouthOpen: number;
  mouthWide: number;
  jaw: number;
}

/** The six viseme mouth shapes used by lip-sync (matches the AI viseme set). */
export type MouthShape = "A" | "B" | "C" | "D" | "E" | "F" | "closed";

/** One lip-sync mouth cue at a frame of the shot. */
export interface MouthCue {
  frame: number;
  shape: MouthShape;
  /** False for cues the user placed by hand. */
  generated: boolean;
}

/** Per-character rig/face/mouth state — persisted inside the character. */
/** Batch 2 (S264): a stored controller shape drawn for one rig bone. */
export interface RigController {
  boneId: string;
  shape: "circle" | "box" | "diamond";
  radius: number;
  colour: string;
}

/** Batch 2 (S281): a stored widget position in the rig viewport. */
export interface RigWidget {
  boneId: string;
  x: number;
  y: number;
  size: number;
  label: string;
}

export interface CharacterRigState {
  bones: RigBone[];
  chains: IKChain[];
  /** The selected facial-control values for this character. */
  face: FaceControls;
  /** Saved facial expression presets (per character). */
  expressions: Array<{ id: string; name: string; face: FaceControls }>;
  /** Lip-sync cues on the shot timeline (frame → mouth shape). */
  mouthCues: MouthCue[];
  /** Whether character templates may flatten this rig. */
  rigEnabled: boolean;
  /**
   * Stage 1 (S009–S013): bone influence weights over rig joints.
   * boneId → jointBoneId → weight (0..1). Joint columns sum to 1 after
   * normalization. Optional so older rigs load unchanged.
   */
  weights?: Record<string, Record<string, number>> | undefined;
  /**
   * Group G (S593): per-viseme bone weights built from the analysed audio
   * track. Optional so older rigs load unchanged.
   */
  visemeMap?: Record<string, Record<string, number>> | undefined;
  /** Stage 1 (S007): joint rotation limits in degrees, keyed by bone id. */
  limits?: Record<string, { min: number; max: number }> | undefined;
  /** Batch 2 stage 2 (S277/S282–S285): stored constraints, solved by the tools. */
  constraints?: RigConstraint[] | undefined;
  /** Batch 2 stage 2 (S278): external bone name → rig bone id mapping. */
  boneMap?: Record<string, string> | undefined;
  /** Batch 2 stage 2 (S300): locked bones, keyed by bone id. */
  locks?: Record<string, boolean> | undefined;
  /** Batch 2 (S264): stored controller shapes, one entry per bone. */
  controllers?: RigController[] | undefined;
  /** Batch 2 (S281): stored widget layout for the rig viewport. */
  widgets?: RigWidget[] | undefined;
}

/** Neutral facial controls. */
export function defaultFace(): FaceControls {
  return { eyeL: 50, eyeR: 50, browL: 50, browR: 50, mouthOpen: 50, mouthWide: 50, jaw: 50 };
}

/** Empty rig state for new characters / legacy migration. */
export function defaultRigState(): CharacterRigState {
  return {
    bones: [],
    chains: [],
    face: defaultFace(),
    expressions: [],
    mouthCues: [],
    rigEnabled: true,
  };
}

/**
 * Built-in facial expression presets (FREE #10). All values 0-100, 50 =
 * neutral — presets only deviate the controls they express.
 */
export const FACE_PRESETS: Array<{ name: string; face: FaceControls }> = [
  { name: "Neutral", face: defaultFace() },
  {
    name: "Happy",
    face: { eyeL: 70, eyeR: 70, browL: 62, browR: 62, mouthOpen: 68, mouthWide: 82, jaw: 62 },
  },
  {
    name: "Sad",
    face: { eyeL: 38, eyeR: 38, browL: 34, browR: 40, mouthOpen: 44, mouthWide: 32, jaw: 42 },
  },
  {
    name: "Angry",
    face: { eyeL: 36, eyeR: 36, browL: 16, browR: 16, mouthOpen: 58, mouthWide: 36, jaw: 66 },
  },
  {
    name: "Surprised",
    face: { eyeL: 88, eyeR: 88, browL: 84, browR: 84, mouthOpen: 86, mouthWide: 60, jaw: 78 },
  },
];

/**
 * A reusable character template (FREE #9). Stores a full character snapshot
 * (structure + rig + face defaults) as JSON — creating a character from a
 * template deep-copies real data, not a card.
 */
/** AF-165 auto-rig preset kinds (Premium — built by buildPresetRig). */
export type RigPresetKind = "humanoid" | "quadruped" | "bird";

export interface CharacterTemplate {
  id: string;
  name: string;
  /** Serialized AnimCharacter + CharacterRigState snapshot. */
  payload: string;
  createdAt: number;
}

export interface AnimPose {
  id: string;
  /** Owning character, if any */
  characterId: string | null;
  name: string;
  view: PoseView;
  /** Image URL or data-URL */
  imageUrl: string | null;
  /** Library category (e.g. idle / action / loop / custom) */
  category: string;
  tags: string[];
  favorite: boolean;
  createdAt: number;
  /**
   * Batch 2 (PREMIUM advanced pose library): real character state snapshot —
   * bone transforms + facial controls. null = legacy image-only pose.
   */
  rigPose: RigPoseData | null;
}

/** Serializable character state stored inside a saved pose. */
export interface RigPoseData {
  /** Per-bone pose overrides: id → {x, y, rotation}. */
  bones: Record<string, { x: number; y: number; rotation: number }>;
  face: FaceControls;
}

export interface AnimAsset {
  id: string;
  /** Reusable across scenes */
  kind:
    | "character"
    | "pose"
    | "expression"
    | "background"
    | "prop"
    | "audio"
    | "storyboard"
    | "camera_preset"
    | "palette"
    | "cycle"
    | "scene";
  name: string;
  /** URL/data-URL for images, string payload for others */
  data: string | null;
  /** For audio assets */
  duration?: number;
  tags: string[];
  createdAt: number;
}

export interface VanishingPoint {
  id: string;
  /** Normalized 0-100 position on canvas */
  x: number;
  y: number;
}

export interface PerspectiveGuides {
  enabled: boolean;
  horizonY: number; // 0-100
  mode: "one" | "two" | "three";
  points: VanishingPoint[];
  /** Show grid rays */
  showGrid: boolean;
  /** Snap scene items to guide lines */
  snap: boolean;
  /** Rectangular grid overlay (Drawing chunk AF-184); independent of the perspective ray grid. */
  showGridRect?: boolean;
  /** Rect grid cell size in stage-% (5-25). */
  gridSize?: number;
  /**
   * VZ A3 (S149–S152): composition overlay state — the thirds and golden-ratio
   * guides plus the broadcast safe-area percentages. Optional so legacy
   * projects load with no overlays drawn.
   */
  overlays?: {
    thirds: boolean;
    golden: boolean;
    safeArea: { action: number; title: number };
  };
}

export interface CameraKeyPosition {
  id: string;
  /** Time in seconds within shot */
  t: number;
  x: number; // normalized -50..150 (%)
  y: number;
  zoom: number;
  rotation: number;
  /**
   * Batch 3 (#34): camera depth. 1 = default plane; >1 moves the camera
   * closer (stage scales up with perspective); <1 pulls back. Optional so
   * pre-Batch-3 keys sample as 1.
   */
  z?: number;
}

export interface CameraPath {
  /** Key positions sorted by t */
  keys: CameraKeyPosition[];
  /** Interpolation */
  easing: "linear" | "ease-in-out";
}

export interface MultiplaneLayer {
  id: string;
  name: string;
  /** foreground | midground | characters | background */
  depth: "foreground" | "midground" | "characters" | "background";
  /** 0 = camera plane, higher = further away */
  depthValue: number;
  /** Visual parallax strength 0-100 */
  parallax: number;
  imageUrl: string | null;
  visible: boolean;
  locked: boolean;
}

export interface LensSettings {
  /** Focal length in mm (14-200) */
  focalLength: number;
  /** Auto-derived FOV (deg) */
  fov: number;
  /** -100 (pincushion) .. +100 (barrel) */
  distortion: number;
  /** Aperture f-stop ×10 (14 = f/1.4 … 220 = f/22) */
  apertureX10: number;
  /** Focus distance in meters (0.3 – 50) */
  focusDistance: number;
  /** Camera shake intent 0-100 (planning value — not simulated in preview) */
  shake: number;
  /** Framing mask shown on the stage preview */
  aspectMask: "none" | "2.39:1" | "4:3" | "1:1";
}

/**
 * Approximate depth-of-field limits (35mm full-frame, CoC 0.03mm).
 * Planning approximation — not an optical simulation.
 */
export function depthOfField(lens: LensSettings): {
  near: number;
  far: number;
  hyperfocal: number;
} {
  const f = lens.focalLength; // mm
  const N = Math.max(1.2, lens.apertureX10 / 10); // f-number
  const s = Math.max(0.1, lens.focusDistance) * 1000; // mm
  const c = 0.03; // mm circle of confusion
  const H = (f * f) / (N * c) + f; // hyperfocal (mm)
  const denom = H + s - f;
  const near = (s * (H - f)) / Math.max(1, denom);
  const far = s < H ? (s * (H - f)) / Math.max(1, H - s) : Infinity;
  return { near: near / 1000, far: far / 1000, hyperfocal: H / 1000 };
}

/* ─── Stage layers (animation layers with real keyframes) ─── */

export type LayerKind = "character" | "drawing" | "prop" | "background" | "text";

export type LayerProp = "x" | "y" | "rotation" | "scale" | "opacity";

export type LayerEase = "linear" | "ease-in-out" | "ease-in" | "ease-out";

export interface LayerKeyframe {
  id: string;
  /** Time in seconds within the shot */
  t: number;
  /** Which property this keyframe drives */
  prop: LayerProp;
  value: number;
  ease: LayerEase;
  /** Optional cubic-bézier override (x1,y1,x2,y2) edited in the curve editor. */
  cubic?: [number, number, number, number];
  /**
   * VZ A2 (S072): dope-sheet selection group this key was lassoed into.
   * Optional so legacy projects load unchanged.
   */
  group?: string | undefined;
}

/**
 * Batch 3 (#29/#32): transition INTO this shot from the previous one.
 * "cut" renders nothing. Basic kinds are FREE; advanced ones are PREMIUM
 * and hidden from the picker without entitlement.
 */
export type ShotTransitionKind =
  | "cut"
  | "fade"
  | "dip_to_black"
  | "dip_to_white"
  | "crossfade"
  | "wipe_left"
  | "wipe_right"
  | "slide_left"
  | "slide_right"
  | "blur_dissolve"
  | "iris"
  | "whip_pan";

export const BASIC_TRANSITIONS: ShotTransitionKind[] = [
  "cut",
  "fade",
  "dip_to_black",
  "dip_to_white",
  "crossfade",
];

export const ADVANCED_TRANSITIONS: ShotTransitionKind[] = [
  "wipe_left",
  "wipe_right",
  "slide_left",
  "slide_right",
  "blur_dissolve",
  "iris",
  "whip_pan",
];

export interface ShotTransition {
  kind: ShotTransitionKind;
  /** Duration in seconds, clamped to the shot length at render time. */
  duration: number;
}

export function defaultTransition(): ShotTransition {
  return { kind: "cut", duration: 0.5 };
}

/**
 * Batch 3 (#31): a saved camera setup for a shot. Each setup owns a full
 * CameraPath; switching cameras activates one of them — no per-camera data
 * is duplicated elsewhere.
 */
export interface CameraSetup {
  id: string;
  name: string;
  path: CameraPath;
}

export function defaultCameraSetup(): CameraSetup {
  return { id: "cam_setup_a", name: "Camera A", path: defaultCameraPath() };
}

/**
 * Batch 3 (#30): per-layer depth. 0 = camera plane (no parallax); higher =
 * further away (moves less, scales smaller). Optional so pre-Batch-3 layers
 * sample as 0. Drives parallax offset AND depth-of-field blur strength.
 */
export interface StageLayerDepthFields {
  z?: number;
}

export interface StageLayer extends StageLayerDepthFields {
  id: string;
  kind: LayerKind;
  name: string;
  /** Character or asset reference id */
  refId: string | null;
  /** Layer group name used by the dope-sheet grouping tools (optional). */
  group?: string | undefined;
  /** Static base transform */
  x: number; // 0-100 stage %
  y: number;
  rotation: number; // degrees
  scale: number; // 1 = 100
  opacity: number; // 0-100
  /** Blend mode (shared vocabulary with the video editor) */
  blendMode: string;
  /** Color for drawing/text layers */
  color: string;
  /** Text content for text layers */
  text: string;
  /** Per-property keyframes (t sorted within each prop) */
  keyframes: LayerKeyframe[];
  /** Editable vector shapes drawn on this layer (Batch 1 #6/#7) */
  paths: VecShape[];
  /** Group E: shape keys blended onto `paths` when the canvas draws the layer. */
  shapeKeys?: VecShapeKey[];
  /** Group E: non-destructive 2D deformers evaluated at draw time. */
  deformers?: VecDeformer[];
  /** Group E: per-frame vector drawings written by the frame-by-frame engine. */
  vecFrames?: VecFrame[];
  /** Batch 4 (#36): per-layer effect stack (glow/bloom + motion blur). */
  fx?: LayerFx;
  /** Batch 4 (#36): procedural motion preset driving the layer transform. */
  motion?: LayerMotion;
  /** AF-172 jiggle secondary motion (follow-through on the motion driver). */
  jiggle?: LayerJiggle;
  visible: boolean;
  locked: boolean;
  /** Property-scoped edit lock (Drawing chunk AF-180); undefined = nothing extra locked. */
  lockedProps?: LayerProp[];
  /**
   * AF-183 optional content width as stage-% (text/vector/box layers use it
   * for alignment math). Optional so legacy projects load unchanged.
   */
  w?: number;
  /** AF-183 optional content height as stage-%. Same legacy contract as w. */
  h?: number;
}

/**
 * AF-183: align a layer to the stage. Pure math — returns the x/y the layer
 * must carry so its content box sits at the requested anchor. width/height
 * default to the layer's declared box (w/h) and are themselves clamped to a
 * sane stage range; NaN/∞ inputs degrade to centered coordinates. Pure UI
 * helper — the caller commits through the existing updateStageLayer funnel.
 */
export function alignLayer(
  layer: Pick<StageLayer, "w" | "h">,
  anchor: "left" | "center" | "right" | "top" | "bottom",
): { x: number; y: number } {
  const w = Math.min(100, Math.max(0, safeBox(layer.w)));
  const h = Math.min(100, Math.max(0, safeBox(layer.h)));
  const off = w / 2;
  const offY = h / 2;
  switch (anchor) {
    case "left":
      return { x: off, y: 50 };
    case "right":
      return { x: 100 - off, y: 50 };
    case "top":
      return { x: 50, y: offY };
    case "bottom":
      return { x: 50, y: 100 - offY };
    default:
      return { x: 50, y: 50 };
  }
}

/** Finite number guard for the box math above (non-finite → fallback). */
function safeBox(v: number | undefined, fallback = 50): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

export type BlendMode =
  | "normal"
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "color-burn"
  | "hard-light"
  | "soft-light"
  | "difference"
  | "exclusion"
  | "hue"
  | "saturation"
  | "color"
  | "luminosity";

export const BLEND_MODES: BlendMode[] = [
  "normal",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "hard-light",
  "soft-light",
  "difference",
  "exclusion",
  "hue",
  "saturation",
  "color",
  "luminosity",
];

export function defaultStageLayer(
  kind: LayerKind,
  name: string,
  refId: string | null = null,
): StageLayer {
  return {
    id: `layer_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    kind,
    name,
    refId,
    x: 50,
    y: 60,
    z: 0,
    rotation: 0,
    scale: 1,
    opacity: 100,
    blendMode: "normal",
    color: "oklch(0.79 0.13 190)",
    text: "",
    keyframes: [],
    paths: [],
    visible: true,
    locked: false,
  };
}

/**
 * Motion & timing core — ONE deterministic easing sampler for the whole
 * studio (layer keyframes, motion-path timing keys, curve previews). The
 * cubic-bézier override wins when present; otherwise the named LayerEase
 * applies. Stable at t=0/t=1 (exact endpoints), NaN/∞-safe (falls back to
 * linear), and pure — reusable by every panel without re-deriving formulas.
 */
export function easeValueAt(
  ease: LayerEase,
  cubic: [number, number, number, number] | undefined,
  raw: number,
): number {
  // NaN has no position on the curve → rest value; ±∞ clamps to the endpoints
  // (min/max below), keeping the sampler total and NaN-free.
  if (Number.isNaN(raw)) return 0;
  const u = Math.min(1, Math.max(0, raw));
  if (cubic && cubic.every((n) => Number.isFinite(n)) && cubic.length === 4) {
    return cubicEaseAt(cubic[0], cubic[1], cubic[2], cubic[3], u);
  }
  switch (ease) {
    case "ease-in":
      return u * u;
    case "ease-out":
      return u * (2 - u);
    case "ease-in-out":
      return u * u * (3 - 2 * u);
    default:
      return u;
  }
}

/** Deterministic spacing presets for retiming whole keyframe tracks. */
export type SpacingPreset = "even" | "ease-in" | "ease-out" | "ease-in-out";

/**
 * Re-space the times of an ordered keyframe list inside [minT, maxT] with a
 * deterministic spacing chart (pure math — explicitly NOT AI inbetweening).
 * Keys keep identity, values, easing and cubic handles; only `t` changes.
 * Degenerate inputs (fewer than 2 keys, empty range) return the list unchanged.
 */
export function respaceKeyframeTimes<T extends { t: number }>(
  keys: T[],
  preset: SpacingPreset,
  minT: number,
  maxT: number,
): T[] {
  const n = keys.length;
  if (n < 2 || maxT <= minT) return keys;
  const sorted = [...keys].sort((a, b) => a.t - b.t);
  const span = maxT - minT;
  return sorted.map((k, i) => {
    const u = i / (n - 1);
    // Same curve shapes as easeValueAt so spacing previews equal playback.
    const shaped =
      preset === "ease-in"
        ? u * u
        : preset === "ease-out"
          ? u * (2 - u)
          : preset === "ease-in-out"
            ? u * u * (3 - 2 * u)
            : u;
    return { ...k, t: minT + shaped * span };
  });
}

/**
 * Clamp a keyframe time into [0, duration]. NaN (no meaningful position) → 0;
 * ±∞ clamp to the boundaries; valid values pass through.
 */
export function clampKeyTime(t: number, duration: number): number {
  if (Number.isNaN(t)) return 0;
  const dur = Math.max(0, duration);
  return Math.min(dur, Math.max(0, t));
}

/** Interpolate a layer property value at time t from its keyframes. */
export function layerValueAt(layer: StageLayer, prop: LayerProp, t: number): number {
  const base =
    prop === "x"
      ? layer.x
      : prop === "y"
        ? layer.y
        : prop === "rotation"
          ? layer.rotation
          : prop === "scale"
            ? layer.scale
            : layer.opacity;
  const kfs = layer.keyframes.filter((k) => k.prop === prop).sort((a, b) => a.t - b.t);
  if (kfs.length === 0) return base;
  const first = kfs[0];
  if (first && t <= first.t) return first.value;
  const last = kfs[kfs.length - 1];
  if (last && t >= last.t) return last.value;
  let a = kfs[0]!;
  let b = kfs[kfs.length - 1]!;
  for (let i = 0; i < kfs.length - 1; i++) {
    const k1 = kfs[i];
    const k2 = kfs[i + 1];
    if (k1 && k2 && t >= k1.t && t <= k2.t) {
      a = k1;
      b = k2;
      break;
    }
  }
  const span = b.t - a.t || 1;
  const raw = (t - a.t) / span;
  // ONE easing path for every consumer (curve preview matches the stage).
  const eased = easeValueAt(b.ease, b.cubic, raw);
  return a.value + (b.value - a.value) * eased;
}

/* ─── Batch 1: Drawing & path foundation ───
   Frame-by-frame cels, vector shapes, Bézier paths, motion paths and
   brush presets. All JSON-serializable, following the existing model. */

/** A single anchor point on an editable path (stage-relative 0-100 coords). */
export interface PathPoint {
  id: string;
  x: number;
  y: number;
  /** Pressure 0-1 captured per anchor (Drawing chunk AF-161); undefined = full pressure. */
  pressure?: number;
  /** Optional Bézier handle out of this anchor (toward next segment). */
  h1?: { x: number; y: number };
  /** Optional Bézier handle into this anchor (from previous segment). */
  h2?: { x: number; y: number };
  /** Group K: depth for this anchor in the 3D motion path (undefined = layer depth). */
  z?: number;
}

export type VecShapeKind = "rect" | "ellipse" | "line" | "polygon" | "freeform" | "bezier";

/** An editable vector shape on a stage layer (Batch 1 #6/#7). */
/** Two-stop gradient fill for a vector shape (Drawing chunk AF-179). */
export interface VecGradient {
  kind: "linear" | "radial";
  /** Gradient end color; the start color is the shape stroke color. */
  to: string;
  /** Linear angle in degrees (radial ignores it). */
  angle: number;
}

/** Update payload for vector shapes — explicit undefined REMOVES the optional key (exactOptionalPropertyTypes-safe, AF-179 gradient off). */
export type VecShapeUpdates = Partial<Omit<VecShape, "gradient">> & {
  gradient?: VecGradient | undefined;
};

export interface VecShape {
  id: string;
  /** Optional two-stop gradient fill (AF-179); flat `color` is used when unset. */
  gradient?: VecGradient;
  kind: VecShapeKind;
  /** Anchor points — 2 for rect/ellipse/line, N for polygon/bezier/freeform. */
  points: PathPoint[];
  closed: boolean;
  color: string;
  strokeWidth: number;
  filled: boolean;
}

export type VecShapeSpec = Omit<VecShape, "id">;

export function defaultVecShape(kind: VecShapeKind): VecShapeSpec {
  const mk = (x: number, y: number): PathPoint => ({
    id: `pp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    x,
    y,
  });
  switch (kind) {
    case "rect":
      return {
        kind,
        points: [mk(30, 25), mk(70, 75)],
        closed: true,
        color: "oklch(0.82 0.16 72)",
        strokeWidth: 3,
        filled: false,
      };
    case "ellipse":
      return {
        kind,
        points: [mk(50, 50), mk(25, 25)],
        closed: true,
        color: "oklch(0.82 0.16 72)",
        strokeWidth: 3,
        filled: false,
      };
    case "line":
      return {
        kind,
        points: [mk(25, 70), mk(75, 30)],
        closed: false,
        color: "oklch(0.82 0.16 72)",
        strokeWidth: 3,
        filled: false,
      };
    default:
      return {
        kind,
        points: [mk(25, 70), mk(40, 35), mk(60, 55), mk(78, 28)],
        closed: false,
        color: "oklch(0.82 0.16 72)",
        strokeWidth: 3,
        filled: false,
      };
  }
}

/* ═══════════════════════════════════════════════════════════════════════
   Group E — 2D vector shape keys, deformation and vector frames
   ═══════════════════════════════════════════════════════════════════════ */

/**
 * One alternate drawing of a path, blended onto that path by `weight`.
 * Points are resampled to the base path's anchor count at evaluation time, so a
 * key may be drawn with a different number of anchors than the base. The base
 * `paths` entry is never edited: the canvas blends it with the keys.
 */
export interface VecShapeKey {
  id: string;
  name: string;
  /** Target anchors in stage-% (0–100 on both axes). */
  points: PathPoint[];
  /** Blend weight 0–1 against the base path. */
  weight: number;
}

/** Control lattice for free-form, cage and grid deformation. */
export interface VecLattice {
  cols: number;
  rows: number;
  /** (cols+1)×(rows+1) control offsets in stage-%, row-major from the top-left. */
  offsets: Array<{ x: number; y: number }>;
}

export type VecDeformKind =
  | "warp"
  | "bend"
  | "twist"
  | "stretch"
  | "taper"
  | "flare"
  | "inflate"
  | "lattice"
  | "grid"
  | "cage"
  | "ffd";

/**
 * One deformer in a layer's 2D stack. Deformers are evaluated where the canvas
 * draws the layer, so re-applying or removing one never rewrites the drawing.
 */
export interface VecDeformer {
  id: string;
  kind: VecDeformKind;
  /** Strength in percent; negative values invert the deformation. */
  amount: number;
  /** Control lattice for `lattice` / `grid` / `cage` / `ffd` (optional). */
  lattice?: VecLattice;
}

/** One frame of vector drawings held by the frame-by-frame vector engine. */
export interface VecFrame {
  frame: number;
  shapes: VecShape[];
}

/** One saved cel of frame-by-frame raster drawing (Batch 1 #1). */
export interface DrawingFrame {
  /** 0-based frame index (time = frame / project fps). */
  frame: number;
  /** Raster drawing as PNG data-URL. */
  dataUrl: string;
  createdAt: number;
}

/**
 * One 8-bit mask channel for a cel (Group F). Stored per frame and evaluated
 * where the cel is drawn, so the stored pixels are never cut destructively.
 */
export interface CelMask {
  frame: number;
  /** Mask resolution; it must match the cel it clips. */
  w: number;
  h: number;
  /** Base64 of the row-major alpha channel (one byte per pixel). */
  alpha: string;
  /** Clip everything the mask covers instead of keeping it. */
  inverted?: boolean;
  /** Blur radius in pixels applied to the channel when the cel is evaluated. */
  feather?: number;
}

/**
 * One puppet pin for a raster cel (Group F). Positions are stage-% of the cel,
 * `tx`/`ty` the target offset; the warp is evaluated by `evaluateCel`.
 */
export interface CelPin {
  id: string;
  frame: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  /** Influence radius as a percentage of the cel's shorter side. */
  radius: number;
  strength?: number;
}

/** Per-shot drawing workspace state: cels + onion skin + stabilization. */
export interface DrawingDoc {
  frames: DrawingFrame[];
  /** Group F: mask channels per frame (optional so older projects load unkeyed). */
  masks?: CelMask[];
  /** Group F: raster puppet pins per frame. */
  pins?: CelPin[];
  onion: {
    enabled: boolean;
    range: number;
    opacity: number;
    /** Past-frames ghost hue-rotate degrees (Drawing chunk AF-199; default 160 = legacy tint). */
    tintPast?: number;
    /** Future-frames ghost hue-rotate degrees (Drawing chunk AF-199; default -60 = legacy tint). */
    tintFuture?: number;
  };
  /** Symmetry painting mirrored around the canvas vertical center (Drawing chunk AF-176). */
  symmetry?: boolean;
  /**
   * AF-009/AF-010 color key (green screen / background removal) applied to
   * this shot's cels. Optional so legacy projects load unkeyed.
   */
  colorKey?: ColorKeyConfig;
  /** Pointer stabilization 0-95 — higher = smoother strokes. */
  stabilization: number;
  /**
   * Batch 6 — raster selection for the active cel. Frame-scoped and optional
   * so legacy projects (and frames without selections) load unchanged.
   * Pure pixel indices — no pixels are stored here, only coordinates.
   */
  selection?: RasterSelection | undefined;
}

/**
 * Batch 6 — Advanced drawing pixel engine (pure functions, no DOM).
 * Operates on an RGBA byte buffer in the cel's own canvas space (960×540 in
 * the drawing panel). All of it feeds the existing DrawingDoc cels through
 * the existing commit funnel — no second raster store.
 */

export interface RGBAColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** Parse a CSS color into RGBA bytes (floats rounded, alpha 0-255). */
export function parseRgba(css: string): RGBAColor {
  const s = css.trim();
  const mHex = /^#([0-9a-f]{3,8})$/i.exec(s);
  if (mHex) {
    const h = mHex[1]!;
    if (h.length === 3)
      return {
        r: parseInt(h[0]! + h[0]!, 16),
        g: parseInt(h[1]! + h[1]!, 16),
        b: parseInt(h[2]! + h[2]!, 16),
        a: 255,
      };
    if (h.length === 6)
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
        a: 255,
      };
    if (h.length === 8)
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
        a: parseInt(h.slice(6, 8), 16),
      };
  }
  const mRgb = /^rgba?\(([^)]+)\)$/i.exec(s.replace(/\s+/g, ""));
  if (mRgb) {
    const parts = mRgb[1]!.split(",");
    const n = (i: number, d: number) => {
      const v = parts[i];
      return v == null ? d : Number(v.endsWith("%") ? (parseFloat(v) / 100) * 255 : parseFloat(v));
    };
    return {
      r: Math.round(Math.min(255, Math.max(0, n(0, 0)))),
      g: Math.round(Math.min(255, Math.max(0, n(1, 0)))),
      b: Math.round(Math.min(255, Math.max(0, n(2, 0)))),
      a: Math.round(Math.min(255, Math.max(0, n(3, 1) * 255))),
    };
  }
  return { r: 0, g: 0, b: 0, a: 0 };
}

/** Mix two RGBA colors by `t` in linear byte space (deterministic). */
export function mixRgba(a: RGBAColor, b: RGBAColor, t: number): RGBAColor {
  const k = Math.min(1, Math.max(0, t));
  return {
    r: Math.round(a.r + (b.r - a.r) * k),
    g: Math.round(a.g + (b.g - a.g) * k),
    b: Math.round(a.b + (b.b - a.b) * k),
    a: Math.round(a.a + (b.a - a.a) * k),
  };
}

/** Perceptual-ish RGB distance 0..441.67 (same scale the color key uses). */
export function rgbDistance(
  r1: number,
  g1: number,
  b1: number,
  a1: number,
  r2: number,
  g2: number,
  b2: number,
  a2: number,
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  const da = a1 - a2;
  return Math.sqrt(dr * dr + dg * dg + db * db + da * da * 0.25);
}

/**
 * Batch 6 — iterative scanline flood fill (explicit stack, never recursion).
 * Returns the set of replaced pixel indices (raster order) so callers can
 * build selections or count the fill. Out-of-range seeds return an empty set.
 * With `mask` set, only masked (non-zero) pixels may be replaced — used to
 * clip fills to a raster selection.
 */
export function floodFillRegion(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  sx: number,
  sy: number,
  tolerance: number,
  mask?: Uint8Array | null,
): Set<number> {
  const out = new Set<number>();
  const x0 = Math.floor(sx);
  const y0 = Math.floor(sy);
  if (width <= 0 || height <= 0) return out;
  if (x0 < 0 || x0 >= width || y0 < 0 || y0 >= height) return out;
  const si = (y0 * width + x0) * 4;
  const sr = data[si]!;
  const sg = data[si + 1]!;
  const sb = data[si + 2]!;
  const sa = data[si + 3]!;
  const tol = Math.max(0, tolerance);
  const visited = new Uint8Array(width * height);
  const stack: number[] = [x0, y0];
  while (stack.length > 0) {
    const py = stack.pop()!;
    const px = stack.pop()!;
    const rowOff = py * width;
    // A masked-out or already-visited seed never fills (bounds/mask safety).
    if (mask && mask[rowOff + px] === 0) continue;
    if (visited[rowOff + px] === 1) continue;
    let left = px;
    let right = px;
    // Expand the run left/right while pixels match the seed color.
    const matches = (x: number): boolean => {
      if (mask && mask[rowOff + x] === 0) return false;
      const i = (rowOff + x) * 4;
      return (
        !visited[rowOff + x] &&
        rgbDistance(data[i]!, data[i + 1]!, data[i + 2]!, data[i + 3]!, sr, sg, sb, sa) <= tol
      );
    };
    while (left > 0 && matches(left - 1)) left--;
    while (right < width - 1 && matches(right + 1)) right++;
    for (let x = left; x <= right; x++) {
      visited[rowOff + x] = 1;
      out.add(rowOff + x);
    }
    // Seed the rows above and below the run.
    for (const ny of [py - 1, py + 1]) {
      if (ny < 0 || ny >= height) continue;
      let run = false;
      for (let x = left; x <= right; x++) {
        const ni = (ny * width + x) * 4;
        const nOk =
          !visited[ny * width + x] &&
          (!mask || mask[ny * width + x] !== 0) &&
          rgbDistance(data[ni]!, data[ni + 1]!, data[ni + 2]!, data[ni + 3]!, sr, sg, sb, sa) <=
            tol;
        if (nOk && !run) {
          stack.push(x, ny);
          run = true;
        } else if (!nOk) {
          run = false;
        }
      }
    }
  }
  return out;
}

/** Fill every pixel index in `region` with `color` (writes in place). */
export function fillRegion(
  data: Uint8ClampedArray,
  region: Iterable<number>,
  color: RGBAColor,
): void {
  for (const idx of region) {
    const i = idx * 4;
    data[i] = color.r;
    data[i + 1] = color.g;
    data[i + 2] = color.b;
    data[i + 3] = color.a;
  }
}

/** Paint a horizontal-gradient stop pair over a pixel region (deterministic). */
export function fillGradientRegion(
  data: Uint8ClampedArray,
  region: Iterable<number>,
  width: number,
  from: RGBAColor,
  to: RGBAColor,
  /** Gradient axis: x or y in pixel space; t = axis / length. */
  axis: "x" | "y",
  /** Axis length in px (gradient span). */
  span: number,
  /** Region extent along the axis (min px) so t spans the region, not the canvas. */
  min: number,
): void {
  for (const idx of region) {
    const px = idx % width;
    const py = (idx - px) / width;
    const axisPos = axis === "x" ? px : py;
    const t = Math.min(1, Math.max(0, (axisPos - min) / Math.max(1, span)));
    const c = mixRgba(from, to, t);
    const i = idx * 4;
    data[i] = c.r;
    data[i + 1] = c.g;
    data[i + 2] = c.b;
    data[i + 3] = c.a;
  }
}

/** Radial stop-pair gradient over a region; t = distance from center / radius. */
export function fillRadialGradientRegion(
  data: Uint8ClampedArray,
  region: Iterable<number>,
  width: number,
  from: RGBAColor,
  to: RGBAColor,
  cx: number,
  cy: number,
  radius: number,
): void {
  const r = Math.max(1, radius);
  for (const idx of region) {
    const px = idx % width;
    const py = (idx - px) / width;
    const t = Math.min(1, Math.hypot(px - cx, py - cy) / r);
    const c = mixRgba(from, to, t);
    const i = idx * 4;
    data[i] = c.r;
    data[i + 1] = c.g;
    data[i + 2] = c.b;
    data[i + 3] = c.a;
  }
}

/** Region bounding box: min/max x/y of a pixel-index set. */
export function regionBounds(
  region: Iterable<number>,
  width: number,
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const idx of region) {
    const x = idx % width;
    const y = (idx - x) / width;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return Number.isFinite(minX) ? { minX, minY, maxX, maxY } : null;
}

/**
 * Batch 6 — free transform of a cel raster. Resamples the whole buffer with
 * an affine map (move/scale/rotate; skew stays out because the drawing
 * surface's raster model has no vector geometry to preserve). `from`/`to` are
 * the four pivot-relative corner samples; nearest-neighbour keeps edges
 * honest and the cost linear in pixels. Not lossless by design — cels are
 * raster snapshots (documented limitation, not simulated vector magic).
 */
export interface TransformParams {
  /** Translation in px. */
  dx: number;
  dy: number;
  /** Scale factors around the pivot. */
  scaleX: number;
  scaleY: number;
  /** Rotation in degrees around the pivot. */
  rotation: number;
  /** Pivot in px (defaults to canvas center in the caller). */
  pivotX: number;
  pivotY: number;
}

export function transformRegionToBuffer(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  params: TransformParams,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data.length);
  const rad = (params.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Inverse map: destination pixel → source pixel (avoids holes).
      const rx = (x - params.pivotX - params.dx) / Math.max(1e-6, params.scaleX);
      const ry = (y - params.pivotY - params.dy) / Math.max(1e-6, params.scaleY);
      const sxp = params.pivotX + rx * cos + ry * sin;
      const syp = params.pivotY - rx * sin + ry * cos;
      const sxI = Math.round(sxp);
      const syI = Math.round(syp);
      if (sxI < 0 || sxI >= width || syI < 0 || syI >= height) continue;
      const di = (y * width + x) * 4;
      const si = (syI * width + sxI) * 4;
      out[di] = data[si]!;
      out[di + 1] = data[si + 1]!;
      out[di + 2] = data[si + 2]!;
      out[di + 3] = data[si + 3]!;
    }
  }
  return out;
}

/** A persisted per-cel raster selection (pixel indices, raster order). */
export interface RasterSelection {
  /** Frame the selection belongs to (selection is frame-scoped). */
  frame: number;
  /** Pixel indices in raster order (y*width+x). */
  indices: number[];
  /** How the selection was created (for honest labels). */
  kind: "rect" | "flood";
}

/**
 * Deterministic linear-gradient stop pair along a pixel axis for tests and
 * previews: t in [0,1] across `span`, positioned at `min`.
 */
export function gradientStopAt(
  axisPos: number,
  min: number,
  span: number,
  from: RGBAColor,
  to: RGBAColor,
): RGBAColor {
  const t = Math.min(1, Math.max(0, (axisPos - min) / Math.max(1, span)));
  return mixRgba(from, to, t);
}

/**
 * Batch 6 — the ONE authoritative pointer→cel coordinate mapping (rulers,
 * fill, selection, gradient and transform all resolve pixels through this).
 * Works at any zoom/pan because the conversion depends only on the canvas
 * element's on-screen rect, exactly as rendered — no second coordinate space.
 * Result is clamped into the cel so out-of-canvas drags stay bounds-safe.
 */
export function clientToCel(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  width: number,
  height: number,
): { x: number; y: number } {
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  // Map into [0, width) so the exact right/bottom edge stays inside the last
  // pixel (no out-of-range coordinate before the clamp).
  const x = ((clientX - rect.left) / w) * (width - 1e-6);
  const y = ((clientY - rect.top) / h) * (height - 1e-6);
  return {
    x: Math.min(width - 1, Math.max(0, Math.floor(x))),
    y: Math.min(height - 1, Math.max(0, Math.floor(y))),
  };
}

/** Inverse of `clientToCel` for ruler tick placement (cel px → element %). */
export function celToClientPct(value: number, celSize: number): number {
  return (value / Math.max(1, celSize)) * 100;
}

export function defaultDrawingDoc(): DrawingDoc {
  return {
    frames: [],
    onion: { enabled: false, range: 1, opacity: 35 },
    colorKey: defaultColorKey(),
    stabilization: 45,
  };
}

/** Default ghost hue rotations — exactly the pre-AF-199 hardcoded tints. */
export const DEFAULT_ONION_TINTS = { past: 160, future: -60 } as const;

/** Past/future ghost filters — honors configured tints, defaults to the legacy hues. */
export function onionTintFilters(onion: DrawingDoc["onion"]): { past: string; future: string } {
  return {
    past: `hue-rotate(${onion.tintPast ?? DEFAULT_ONION_TINTS.past}deg) saturate(2)`,
    future: `hue-rotate(${onion.tintFuture ?? DEFAULT_ONION_TINTS.future}deg) saturate(2)`,
  };
}

/** A saved brush preset (Batch 1 #4/#5). */
export interface BrushPreset {
  id: string;
  name: string;
  /** Brush radius in px (canvas space). */
  size: number;
  /** Stroke opacity 1-100. */
  opacity: number;
  /** 0 = hard edge, 100 = airbrush. */
  softness: number;
  /** Stamp spacing as % of size (1-100). */
  spacing: number;
  color: string;
  /** Use pointer pressure for size when available. */
  pressure: boolean;
  /** Builtin presets cannot be renamed/deleted. */
  builtin?: boolean;
}

export const DEFAULT_BRUSH_PRESETS: BrushPreset[] = [
  {
    id: "bp_pencil",
    name: "Pencil",
    size: 3,
    opacity: 90,
    softness: 0,
    spacing: 12,
    color: "oklch(0.96 0.005 250)",
    pressure: true,
    builtin: true,
  },
  {
    id: "bp_ink",
    name: "Ink",
    size: 6,
    opacity: 100,
    softness: 0,
    spacing: 8,
    color: "oklch(0.96 0.005 250)",
    pressure: true,
    builtin: true,
  },
  {
    id: "bp_soft",
    name: "Soft round",
    size: 18,
    opacity: 55,
    softness: 70,
    spacing: 10,
    color: "oklch(0.82 0.16 72)",
    pressure: false,
    builtin: true,
  },
];

/* ─── Motion paths (Batch 1 #8/#9) ─── */

/** Timing key along a motion path: progress `u` (0-1) at time `t`. */
export interface MotionPathKey {
  id: string;
  /** Time in seconds within the shot. */
  t: number;
  /** Progress along the path 0-1. */
  u: number;
  ease: LayerEase;
}

export interface MotionPath {
  enabled: boolean;
  /** Ordered open-path anchors. */
  points: PathPoint[];
  /** Stage layer following this path. */
  attachedLayerId: string | null;
  /** Rotate the layer to the path direction. */
  orient: boolean;
  /** Timing keys sorted by t (path animation uses the keyframe model). */
  keys: MotionPathKey[];
  /**
   * Motion & timing core: play the path traversal backwards (progress runs
   * 1→0 over the same timing keys). Optional → legacy = forward.
   */
  reverse?: boolean;
  /**
   * Seconds to delay the traversal start (the layer holds the path start).
   * Optional → legacy = 0. Negative values pre-roll the path.
   */
  offset?: number;
  /** Ghost trail preview on the stage. Optional → legacy = shown. */
  ghost?: boolean;
}

export function defaultMotionPath(): MotionPath {
  return { enabled: false, points: [], attachedLayerId: null, orient: false, keys: [] };
}

/**
 * Sample motion-path progress (0-1) at time t from its timing keys, honoring
 * the path's reverse flag and start offset. Pure + deterministic; shares the
 * single easing sampler with layer keyframes so previews match the stage.
 */
export function motionUAt(mp: MotionPath, t: number): number {
  if (mp.keys.length === 0) return 0;
  const off = Number.isFinite(mp.offset) ? Math.max(0, mp.offset ?? 0) : 0;
  const local = t - off;
  const ks = [...mp.keys].sort((a, b) => a.t - b.t);
  const first = ks[0];
  if (!first) return 0;
  const last = ks[ks.length - 1]!;
  let u: number;
  if (local <= first.t) {
    u = first.u;
  } else if (local >= last.t) {
    u = last.u;
  } else {
    u = 0;
    for (let i = 0; i < ks.length - 1; i++) {
      const a = ks[i]!;
      const b = ks[i + 1]!;
      if (local >= a.t && local <= b.t) {
        const raw = (local - a.t) / (b.t - a.t || 1);
        u = a.u + (b.u - a.u) * easeValueAt(b.ease, undefined, raw);
        break;
      }
    }
  }
  // Strict boolean check — a malformed (non-boolean) legacy value stays forward.
  return mp.reverse === true ? 1 - u : u;
}

/** Cubic Bézier point at parameter t for 4 control points. */
function cubicAt(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

/** Position along an editable path at progress u (0-1), arc-length approximated. */
export function pathPosAt(points: PathPoint[], u: number): { x: number; y: number } | null {
  if (points.length === 0) return null;
  if (points.length === 1) return { x: points[0]!.x, y: points[0]!.y };
  const uu = Math.min(1, Math.max(0, u));
  const segs = points.slice(0, -1).map((a, i) => {
    const b = points[i + 1]!;
    const c1x = a.h1 ? a.h1.x : a.x + (b.x - a.x) / 3;
    const c1y = a.h1 ? a.h1.y : a.y + (b.y - a.y) / 3;
    const c2x = b.h2 ? b.h2.x : b.x - (b.x - a.x) / 3;
    const c2y = b.h2 ? b.h2.y : b.y - (b.y - a.y) / 3;
    return { a, b, c1x, c1y, c2x, c2y };
  });
  const SAMPLES = 14;
  let total = 0;
  const lens = segs.map((s) => {
    let len = 0;
    let px = s.a.x;
    let py = s.a.y;
    for (let i = 1; i <= SAMPLES; i++) {
      const t = i / SAMPLES;
      const x = cubicAt(s.a.x, s.c1x, s.c2x, s.b.x, t);
      const y = cubicAt(s.a.y, s.c1y, s.c2y, s.b.y, t);
      len += Math.hypot(x - px, y - py);
      px = x;
      py = y;
    }
    total += len;
    return len;
  });
  if (total <= 0) return { x: points[0]!.x, y: points[0]!.y };
  let target = uu * total;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i]!;
    const len = lens[i]!;
    if (target <= len || i === segs.length - 1) {
      const local = len > 0 ? Math.min(1, target / len) : 0;
      return {
        x: cubicAt(s.a.x, s.c1x, s.c2x, s.b.x, local),
        y: cubicAt(s.a.y, s.c1y, s.c2y, s.b.y, local),
      };
    }
    target -= len;
  }
  return null;
}

/** Build an SVG path `d` for an editable path (matches pathPosAt control points). */
export function pathD(points: PathPoint[], closed: boolean): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0]!.x} ${points[0]!.y}`;
  const seg = (a: PathPoint, b: PathPoint) => {
    const c1x = a.h1 ? a.h1.x : a.x + (b.x - a.x) / 3;
    const c1y = a.h1 ? a.h1.y : a.y + (b.y - a.y) / 3;
    const c2x = b.h2 ? b.h2.x : b.x - (b.x - a.x) / 3;
    const c2y = b.h2 ? b.h2.y : b.y - (b.y - a.y) / 3;
    return `C ${c1x} ${c1y} ${c2x} ${c2y} ${b.x} ${b.y}`;
  };
  let d = `M ${points[0]!.x} ${points[0]!.y}`;
  for (let i = 0; i < points.length - 1; i++) d += seg(points[i]!, points[i + 1]!);
  if (closed && points.length > 2) d += seg(points[points.length - 1]!, points[0]!) + " Z";
  return d;
}

/** SVG `d` for a vector shape (rect/ellipse become geometric primitives). */
export function shapeD(shape: VecShape): string {
  if (shape.kind === "rect" && shape.points.length >= 2) {
    const a = shape.points[0]!;
    const b = shape.points[1]!;
    return `M ${a.x} ${a.y} H ${b.x} V ${b.y} H ${a.x} Z`;
  }
  if (shape.kind === "ellipse" && shape.points.length >= 2) {
    const c = shape.points[0]!;
    const r = shape.points[1]!;
    const rx = Math.abs(c.x - r.x);
    const ry = Math.abs(c.y - r.y);
    return `M ${c.x - rx} ${c.y} A ${rx} ${ry} 0 1 0 ${c.x + rx} ${c.y} A ${rx} ${ry} 0 1 0 ${c.x - rx} ${c.y} Z`;
  }
  if (shape.kind === "line" && shape.points.length >= 2) {
    const a = shape.points[0]!;
    const b = shape.points[1]!;
    return `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
  }
  return pathD(shape.points, shape.closed);
}

/** Sample a CSS-style cubic-bézier easing (x1,y1,x2,y2) at raw time x. */
export function cubicEaseAt(x1: number, y1: number, x2: number, y2: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  let t = x;
  for (let i = 0; i < 8; i++) {
    const cx = 3 * t * (1 - t) * (1 - t) * x1 + 3 * t * t * (1 - t) * x2 + t * t * t;
    const dx = 3 * (1 - t) * (1 - t) * x1 + 6 * t * (1 - t) * (x2 - x1) + 3 * t * t * (1 - x2);
    if (Math.abs(dx) < 1e-6) break;
    t -= (cx - x) / dx;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
  }
  return 3 * t * (1 - t) * (1 - t) * y1 + 3 * t * t * (1 - t) * y2 + t * t * t;
}

export interface BlockedItem {
  id: string;
  kind: "character" | "prop" | "camera";
  /** Reference to asset/character id (camera uses "camera") */
  refId: string | null;
  x: number; // 0-100 stage %
  y: number;
  label: string;
  color: string;
}

export interface ShotStage {
  /** Blocked items for this shot */
  items: BlockedItem[];
  /** Batch 3 (#31): named camera setups; `activeSetupId` picks the live path. */
  cameraSetups: CameraSetup[];
  activeSetupId: string;
  camera: CameraPath;
  guides: PerspectiveGuides;
  multiplane: MultiplaneLayer[];
  lens: LensSettings;
  /** Transition INTO this shot (Batch 3 #29/#32). */
  transition: ShotTransition;
  /** Batch 3 (#33): DoF enabled + focus plane over layer depth. */
  focus: { enabled: boolean; z: number; range: number };
  /** Shot lighting setup (Master Build: lighting system). */
  lighting: LightingSetup;
  /** Shot VFX layers (Master Build: effects system). */
  vfx: VfxLayer[];
  /** Batch 4 (#36): point particle emitters with physics (gravity/wind/bounce). */
  emitters: ParticleEmitter[];
  /**
   * Group G (S485/S938/S947): audio-driven per-frame stage channels. Optional so
   * legacy shots keep the static light intensity, emitter rate and focal length.
   */
  automation?: StageAutomation;
  /**
   * AF-193 stage color grade (LUT preset + strength 0-100). Optional so
   * legacy shots load ungraded; null/"none" = no grade applied.
   */
  lut?: { preset: LutPresetId; strength: number } | null;
  /**
   * AF-004/AF-175 shot timing remap. Optional so legacy shots play 1×
   * forward with no ramp (identity mapping).
   */
  timing?: ShotTiming;
  /**
   * Batch 3 (#27): deterministic camera-shake configuration. Optional so
   * legacy shots sample as "no shake"; amp 0 also means off.
   */
  shake?: { amp: number; presetId: string; seed: number };
}

/* ═══════ Timing chunk — AF-004 speed/reverse · AF-175 time ramps ═══════ */

/** AF-175 named time-ramp curves mapping wall fraction u → content fraction. */
export type TimingRampPreset = "linear" | "easeIn" | "easeOut" | "easeInOut";

export const TIMING_RAMPS: Record<TimingRampPreset, (u: number) => number> = {
  linear: (u) => u,
  easeIn: (u) => u * u,
  easeOut: (u) => 1 - (1 - u) * (1 - u),
  easeInOut: (u) => u * u * (3 - 2 * u),
};

/** AF-004/175 shot timing: playback speed, reverse, and speed-ramp curve. */
export interface ShotTiming {
  /** Playback speed multiplier 0.25–4 (1 = real-time). */
  speed: number;
  /** Play the shot's content backwards. */
  reverse: boolean;
  /** AF-175 speed-ramp curve applied before speed/reverse (null = linear). */
  ramp: TimingRampPreset | null;
}

export function defaultShotTiming(): ShotTiming {
  return { speed: 1, reverse: false, ramp: null };
}

/**
 * Map wall-clock elapsed time `t` (seconds inside the shot) to the shot's
 * CONTENT time that every internal sampler (camera, layers, rigs, VFX)
 * should render: ramp curve → speed multiplier → reverse, clamped to the
 * shot duration. Identity when no timing overrides are set.
 */
export function shotContentTime(
  timing: ShotTiming | undefined,
  t: number,
  duration: number,
): number {
  const dur = Math.max(0.0001, duration);
  const idle =
    !timing ||
    (timing.speed === 1 && !timing.reverse && (!timing.ramp || timing.ramp === "linear"));
  if (idle) return Math.min(dur, Math.max(0, t));
  let c: number;
  if (timing.ramp && timing.ramp !== "linear") {
    const u = Math.min(1, Math.max(0, t / dur));
    c = TIMING_RAMPS[timing.ramp](u) * dur;
  } else {
    c = t;
  }
  c *= timing?.speed ?? 1;
  c = Math.min(dur, Math.max(0, c));
  if (timing?.reverse) c = dur - c;
  return Math.min(dur, Math.max(0, c));
}

/* ═══════════════════════════════════════════════════
   Master Build — Lighting & VFX data model
   ═══════════════════════════════════════════════════ */

/** One light in a shot's lighting setup. Position/scale are stage %. */
export interface StageLight {
  id: string;
  name: string;
  kind: "ambient" | "directional" | "point" | "rim";
  /** Stage-percent position (directional/ambient ignore x). */
  x: number;
  y: number;
  /** Intensity 0-100. */
  intensity: number;
  /** Light color (oklch/hex — rendered via CSS gradients). */
  color: string;
  /** Fall-off radius, stage % (point/rim). */
  radius: number;
  visible: boolean;
}

export interface LightingSetup {
  enabled: boolean;
  /** Ambient occlusion strength 0-100 (soft contact shadows under layers). */
  occlusion: number;
  /** Atmospheric depth haze strength 0-100 (distance fog). */
  atmosphere: number;
  /** Shadow direction offset 0-100 (length of cast shadows). */
  shadowStrength: number;
  lights: StageLight[];
  /**
   * VZ A3 (S168–S169): light linking — which layer ids each light may
   * illuminate. Optional so legacy setups light every layer.
   */
  linking?: Array<{ lightId: string; layerIds: string[] }>;
}

export function defaultLighting(): LightingSetup {
  return {
    enabled: false,
    occlusion: 25,
    atmosphere: 15,
    shadowStrength: 35,
    lights: [
      {
        id: "light_key",
        name: "Key light",
        kind: "directional",
        x: 30,
        y: 25,
        intensity: 70,
        color: "oklch(0.92 0.04 85)",
        radius: 55,
        visible: true,
      },
    ],
  };
}

/**
 * Group G (S485/S938/S947): one audio-driven stage channel. The rows store one
 * key per analysed frame and the stage samples the channel at the playhead, so
 * the light / emitter / lens value moves through the shot instead of holding the
 * value measured on frame 1.
 */
export interface StageChannelKey {
  /** Seconds inside the shot. */
  t: number;
  value: number;
}

export interface StageChannel {
  id: string;
  keys: StageChannelKey[];
}

export interface StageAutomation {
  /** S485: stage key light intensity 0-100. */
  lightIntensity?: StageChannel;
  /** S938: particle emitter rate 0-100. */
  emitterRate?: StageChannel;
  /** S947: shot lens focal length in mm. */
  lensFocal?: StageChannel;
}

/** Linear sample of a stage channel at `t`, clamped to its stored keys. */
export function stageChannelValueAt(
  channel: StageChannel | undefined,
  t: number,
  fallback: number,
): number {
  const keys = channel?.keys;
  if (!keys || keys.length === 0) return fallback;
  const first = keys[0]!;
  if (t <= first.t) return first.value;
  const last = keys[keys.length - 1]!;
  if (t >= last.t) return last.value;
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i]!;
    if (t <= b.t) {
      const a = keys[i - 1]!;
      const span = b.t - a.t;
      if (span <= 0) return b.value;
      return a.value + ((b.value - a.value) * (t - a.t)) / span;
    }
  }
  return last.value;
}

/** A VFX layer on the shot: real per-frame animated values, rendered on stage. */
export interface VfxLayer {
  id: string;
  /** "sprite" (AF-195 image particles), "ripple" (AF-194), "crowd" (AF-173). */
  kind:
    | "rain"
    | "snow"
    | "sparkle"
    | "fog"
    | "glow"
    | "confetti"
    | "embers"
    | "sprite"
    | "ripple"
    | "crowd"
    | "speedlines"
    | "impact";
  name: string;
  /** Density 0-100 (particle count scaling). */
  density: number;
  /** Fall speed 0-100 (rain/snow/embers/confetti; drift for fog/sparkle). */
  speed: number;
  /** Wind drift -100..100. */
  wind: number;
  /** Render size 0-100. */
  size: number;
  color: string;
  opacity: number;
  visible: boolean;
  /** Playback phase (seconds) so previews are deterministic per render. */
  seed: number;
  /** AF-195/AF-173: project asset id of the sprite image (null = colored dots). */
  imageId?: string | null;
  /* ── Effects + Visual Animation Core ── */
  /** Dynamics preset applied to the static parameters ("" = custom). UI label only. */
  dynamics?: string;
  /** Motion link: where the effect radiates/emits from. Optional → legacy = center. */
  follow?: VfxFollow;
  /** Layer id when follow === "layer" (dangling id → honest center fallback). */
  followLayerId?: string | null;
  /** Parameter keyframes reusing the layer-key easing model. Optional → legacy = static. */
  keys?: VfxKeyframe[];
}

/** VFX scalar properties that can be keyframed (Effects core). */
export type VfxProp = "density" | "speed" | "wind" | "size" | "opacity";

/**
 * VFX parameter keyframe — deliberately mirrors LayerKeyframe (id/t/value/
 * ease/cubic) so ONE easing model (easeValueAt) drives both layer animation
 * and effect animation. No second easing implementation.
 */
export interface VfxKeyframe {
  id: string;
  /** Time in seconds within the shot. */
  t: number;
  prop: VfxProp;
  /** 0-100 (wind −100..100). */
  value: number;
  ease: LayerEase;
  /** Optional cubic-bézier override (x1,y1,x2,y2), identical semantics to layer keys. */
  cubic?: [number, number, number, number];
}

/** Motion-link target for an effect (Effects core). */
export type VfxFollow = "none" | "camera" | "layer" | "motion-path";

export function defaultVfxLayer(kind: VfxLayer["kind"], name: string): VfxLayer {
  const presets: Record<VfxLayer["kind"], Partial<VfxLayer>> = {
    rain: {
      density: 60,
      speed: 85,
      wind: 10,
      size: 12,
      color: "oklch(0.85 0.05 220)",
      opacity: 45,
    },
    snow: { density: 45, speed: 25, wind: 20, size: 8, color: "oklch(0.97 0.01 260)", opacity: 70 },
    sparkle: { density: 30, speed: 15, wind: 0, size: 6, color: "oklch(0.9 0.14 90)", opacity: 80 },
    fog: { density: 40, speed: 8, wind: 15, size: 60, color: "oklch(0.75 0.02 260)", opacity: 30 },
    sprite: { density: 30, speed: 30, wind: 0, size: 20, color: "oklch(0.9 0.1 90)", opacity: 80 },
    ripple: {
      density: 50,
      speed: 30,
      wind: 0,
      size: 40,
      color: "oklch(0.85 0.08 200)",
      opacity: 40,
    },
    crowd: { density: 20, speed: 30, wind: 0, size: 30, color: "oklch(0.7 0.03 260)", opacity: 85 },
    speedlines: {
      density: 45,
      speed: 40,
      wind: 0,
      size: 60,
      color: "oklch(0.95 0.01 260)",
      opacity: 70,
    },
    glow: { density: 50, speed: 5, wind: 0, size: 40, color: "oklch(0.88 0.13 90)", opacity: 35 },
    confetti: {
      density: 35,
      speed: 55,
      wind: 25,
      size: 8,
      color: "oklch(0.85 0.15 30)",
      opacity: 85,
    },
    embers: {
      density: 25,
      speed: 30,
      wind: -10,
      size: 5,
      color: "oklch(0.75 0.18 45)",
      opacity: 75,
    },
    impact: {
      density: 60,
      speed: 70,
      wind: 0,
      size: 55,
      color: "oklch(0.97 0.02 100)",
      opacity: 80,
    },
  };
  return {
    id: `vfx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    kind,
    name,
    density: 40,
    speed: 40,
    wind: 0,
    size: 10,
    color: "oklch(0.9 0.1 90)",
    opacity: 60,
    visible: true,
    seed: Math.random(),
    ...presets[kind],
  } as VfxLayer;
}

/* ═══════════════════════════════════════
   Batch 4 (#36) — Layer FX, procedural
   motion & particle emitters. All math
   is pure + deterministic from (state,
   time) so previews and exports match.
   ═══════════════════════════════════════ */

/** Per-layer effect stack (Batch 4 #36). Optional so legacy layers = off. */
export interface LayerFx {
  /** Glow/bloom strength 0-100 (0 = off). Rendered as a drop-shadow halo. */
  glow: number;
  /** Halo color. */
  glowColor: string;
  /** Motion-blur trail strength 0-100 (0 = off). Ghosting along velocity. */
  motionBlur: number;
  /** Basic = 2 ghosts (free). Advanced = 4 ghosts + wider shutter (premium). */
  quality: "basic" | "advanced";
}

export function defaultLayerFx(): LayerFx {
  return { glow: 0, glowColor: "oklch(0.85 0.15 90)", motionBlur: 0, quality: "basic" };
}

/** Procedural motion preset (Batch 4 #36, premium). Drives the layer transform. */
export interface LayerMotion {
  kind: "none" | "sway" | "bounce" | "spin" | "pulse" | "float" | "wobble";
  /** Intensity 0-100 (mapped to stage-% / degrees per kind). */
  amount: number;
  /** Cycles per second scaled 0-100. */
  speed: number;
  /** Deterministic phase seed so multiple layers don't sync-lock. */
  seed: number;
}

export function defaultLayerMotion(): LayerMotion {
  return { kind: "none", amount: 30, speed: 30, seed: Math.random() };
}

/**
 * Deterministic procedural transform offset at time t (stage-% / degrees).
 * "bounce" integrates a parabolic ballistic cycle whose ends are floor
 * collisions — the scale dip at impact is the honest 2D squash cue.
 */
export function layerMotionAt(
  m: LayerMotion | undefined,
  t: number,
): { dx: number; dy: number; rot: number; scale: number } {
  if (!m || m.kind === "none" || m.amount <= 0) return { dx: 0, dy: 0, rot: 0, scale: 1 };
  const w = 0.6 + (m.speed / 100) * 3.4; // rad/s-ish
  const a = m.amount / 100;
  const ph = m.seed * Math.PI * 2;
  switch (m.kind) {
    case "sway":
      return {
        dx: Math.sin(t * w + ph) * a * 6,
        dy: 0,
        rot: Math.sin(t * w + ph) * a * 4,
        scale: 1,
      };
    case "bounce": {
      // u = progress through the current ballistic cycle (0..1); peak at 0.5.
      const u = (t * (w / Math.PI)) % 1;
      const height = 4 * u * (1 - u) * a * 16; // stage-%
      const nearFloor = Math.min(u, 1 - u);
      const impact = Math.max(0, 1 - nearFloor / 0.12); // 1 at collision
      return {
        dx: 0,
        dy: -height,
        rot: Math.sin(t * w * 2 + ph) * a * 1.5,
        scale: 1 - impact * a * 0.12,
      };
    }
    case "spin":
      return { dx: 0, dy: 0, rot: (t * (0.2 + (m.speed / 100) * 1.2) * 120 * a) % 360, scale: 1 };
    case "pulse":
      return { dx: 0, dy: 0, rot: 0, scale: 1 + Math.sin(t * w * 2 + ph) * a * 0.15 };
    case "float":
      return {
        dx: Math.sin(t * w * 0.35 + ph * 1.7) * a * 3,
        dy: Math.sin(t * w * 0.6 + ph) * a * 5,
        rot: Math.sin(t * w * 0.5 + ph) * a * 2,
        scale: 1,
      };
    case "wobble":
      return { dx: 0, dy: 0, rot: Math.sin(t * w * 3 + ph) * a * 8, scale: 1 };
    default:
      return { dx: 0, dy: 0, rot: 0, scale: 1 };
  }
}

/**
 * AF-172 jiggle physics: a deterministic damped spring that lags behind the
 * layer's procedural motion (and stops when it does) — the classic "secondary
 * motion" follow-through. Sampling the SAME motion offset slightly in the
 * past gives a true lag without a second motion engine.
 */
export interface LayerJiggle {
  enabled: boolean;
  /** Spring stiffness 0-100 (higher = snappier catch-up). */
  stiffness: number;
  /** Damping 0-100 (higher = less oscillation). */
  damping: number;
  /** Lag amount 0-100 (maps to 0-0.35s of follow-through delay). */
  lag: number;
  /** Displacement scale 0-100 applied to the lagged offset. */
  amount: number;
}

export function defaultLayerJiggle(): LayerJiggle {
  return { enabled: false, stiffness: 45, damping: 60, lag: 40, amount: 60 };
}

/**
 * AF-172 solved jiggle offset at time t for a layer carrying `motion` +
 * `jiggle`. Deterministic closed form: the offset the motion had `lag`
 * seconds ago, scaled by the spring response `1 − e^(−k·t)` with damping on
 * the residual — no per-frame integration state, so scrubbing stays exact.
 */
export function layerJiggleAt(
  jiggle: LayerJiggle | undefined,
  motion: LayerMotion | undefined,
  t: number,
): { dx: number; dy: number; rot: number } {
  if (!jiggle?.enabled || !motion || motion.kind === "none" || motion.amount <= 0) {
    return { dx: 0, dy: 0, rot: 0 };
  }
  const lagSec = (jiggle.lag / 100) * 0.35;
  const k = 4 + (jiggle.stiffness / 100) * 36; // spring response rate
  const d = 0.25 + (jiggle.damping / 100) * 0.7; // residual damping factor
  const amp = jiggle.amount / 100;
  const past = layerMotionAt(motion, Math.max(0, t - lagSec));
  const now = layerMotionAt(motion, t);
  const env = (1 - Math.exp(-k * Math.max(0, t))) * d * amp;
  return {
    dx: (past.dx - now.dx) * env,
    dy: (past.dy - now.dy) * env,
    rot: (past.rot - now.rot) * env,
  };
}

/**
 * AF-009/010: CSS drop-shadow chain that knocks out pixels near the key
 * color. Uses the color itself as the shadow source: pixels within the
 * tolerance band are covered by a shadow offset far outside the frame, so
 * only near-key pixels become transparent. Real executable keying on any
 * image-backed content (image layers, cels, sprite particles) with zero
 * canvas reads — the canvas sampler below is applied at export/cel time.
 */
export function colorKeyFilter(key: ColorKeyConfig | null | undefined): string | undefined {
  if (!key?.enabled) return undefined;
  const tol = 2 + (key.tolerance / 100) * 18; // px band covered by the shadow
  const soft = 1 + (key.softness / 100) * 10; // feather outside the band
  return `drop-shadow(${(tol + soft).toFixed(1)}px 0 0 ${key.color}) drop-shadow(${(-(tol + soft)).toFixed(1)}px 0 0 ${key.color}) drop-shadow(0 ${(tol + soft).toFixed(1)}px 0 ${key.color}) drop-shadow(0 ${(-(tol + soft)).toFixed(1)}px 0 ${key.color})`;
}

/**
 * AF-009/010 pixel sampler used by the cel pipeline: returns a new PNG
 * data-URL with pixels near the key color made transparent (soft band
 * feathered, near-key fringe desaturated by the spill amount). Runs on the
 * provided canvas source — no worker, no backend, deterministic.
 */
export function applyColorKeyToDataUrl(
  dataUrl: string,
  key: ColorKeyConfig,
  canvas: HTMLCanvasElement,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("2D context unavailable"));
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const px = data.data;
      const r = parseInt(key.color.slice(1, 3), 16);
      const g = parseInt(key.color.slice(3, 5), 16);
      const b = parseInt(key.color.slice(5, 7), 16);
      const hardMax = (key.tolerance / 100) * 441.7;
      const softMax = hardMax + (key.softness / 100) * 441.7 * 0.5 + 0.001;
      const spill = key.spill / 100;
      for (let i = 0; i < px.length; i += 4) {
        const dr = px[i]! - r;
        const dg = px[i + 1]! - g;
        const db = px[i + 2]! - b;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);
        if (dist <= softMax) {
          // 1 inside the hard band → 0 at the feather edge.
          const a = dist <= hardMax ? 1 : 1 - (dist - hardMax) / (softMax - hardMax);
          px[i + 3] = Math.round(px[i + 3]! * (1 - a));
          if (spill > 0 && a > 0) {
            // Desaturate remaining near-key fringe toward its luminance.
            const lum = 0.299 * px[i]! + 0.587 * px[i + 1]! + 0.114 * px[i + 2]!;
            px[i] = Math.round(px[i]! + (lum - px[i]!) * spill * a);
            px[i + 1] = Math.round(px[i + 1]! + (lum - px[i + 1]!) * spill * a);
            px[i + 2] = Math.round(px[i + 2]! + (lum - px[i + 2]!) * spill * a);
          }
        }
      }
      ctx.putImageData(data, 0, 0);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => reject(new Error("Key source image failed to load"));
    img.src = dataUrl;
  });
}

/**
 * Point particle emitter (Batch 4 #36, premium). Emits from a stage-% origin
 * along a direction with spread; gravity/wind integrate over particle age.
 * `heavy` (premium+ "computationally heavy systems") triples the particle
 * budget and enables ground collision + settling.
 */
export interface ParticleEmitter {
  id: string;
  name: string;
  /** Emitter origin, stage %. */
  x: number;
  y: number;
  /** Emission direction, degrees (0 = up, clockwise). */
  angle: number;
  /** Cone half-spread, degrees. */
  spread: number;
  /** Emission density 0-100 (particle slot budget). */
  rate: number;
  /** Initial velocity 0-100. */
  speed: number;
  /** Gravity acceleration 0-100 (0 = weightless). */
  gravity: number;
  /** Horizontal wind acceleration -100..100. */
  wind: number;
  /** Particle lifetime 0-100 (maps to 0.3-2.5s). */
  life: number;
  /** Render size 0-100. */
  size: number;
  color: string;
  opacity: number;
  visible: boolean;
  /** Premium+ heavy mode: 3× budget + floor collision & settling. */
  heavy: boolean;
  /** AF-195: image-sprite particles — project asset id (null = colored dots). */
  imageId?: string | null;
  /** Effects core: motion link for the emission origin (optional → legacy = static). */
  follow?: VfxFollow;
  /** Layer id when follow === "layer" (dangling id → center fallback). */
  followLayerId?: string | null;
  seed: number;
}

export function defaultEmitter(name: string): ParticleEmitter {
  return {
    id: `emit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    name,
    x: 50,
    y: 70,
    angle: 0,
    spread: 25,
    rate: 40,
    speed: 45,
    gravity: 30,
    wind: 0,
    life: 50,
    size: 12,
    color: "oklch(0.9 0.12 90)",
    opacity: 70,
    visible: true,
    heavy: false,
    seed: Math.random(),
  };
}

export interface EmitterParticle {
  x: number;
  y: number;
  s: number;
  o: number;
}

/**
 * Deterministic emitter particle set at time t (no per-frame state, so the
 * same frame always renders identically — previews and exports match).
 * Heavy mode doubles as the collision simulation: particles bounce off the
 * stage floor and settle instead of fading mid-air.
 */
/* ═══════ Effects chunk — AF-009/010 color key · AF-172 jiggle · AF-173 crowd · AF-193 LUT ═══════ */

/** AF-009/010 per-shot color-key configuration (green screen / background removal). */
export interface ColorKeyConfig {
  enabled: boolean;
  /** Key color as #rrggbb (the hue made transparent). */
  color: string;
  /** Color-distance tolerance 0-100 (Euclidean RGB distance, 441 max). */
  tolerance: number;
  /** Edge softness 0-100 → alpha feather band beyond the tolerance. */
  softness: number;
  /** Desaturate near-key fringe pixels 0-100 (spill suppression). */
  spill: number;
}

export function defaultColorKey(): ColorKeyConfig {
  return { enabled: false, color: "#00b140", tolerance: 22, softness: 10, spill: 20 };
}

/** AF-193 1D LUT ladders (17 stops). `none` = identity (no grade). */
export const LUT_PRESETS = {
  none: null,
  warm: [
    0.02, 0.05, 0.08, 0.12, 0.16, 0.21, 0.27, 0.33, 0.4, 0.48, 0.57, 0.66, 0.76, 0.86, 0.96, 1, 1,
  ],
  cool: [
    0, 0.02, 0.05, 0.08, 0.11, 0.15, 0.19, 0.24, 0.3, 0.36, 0.44, 0.52, 0.62, 0.72, 0.84, 0.95, 1,
  ],
  noir: [0, 0, 0.01, 0.03, 0.05, 0.08, 0.12, 0.17, 0.23, 0.3, 0.38, 0.47, 0.57, 0.68, 0.8, 0.92, 1],
  bleach: [
    0.05, 0.1, 0.16, 0.22, 0.29, 0.36, 0.43, 0.51, 0.59, 0.67, 0.75, 0.82, 0.89, 0.94, 0.98, 1, 1,
  ],
} as const;

export type LutPresetId = keyof typeof LUT_PRESETS;

/**
 * AF-193: CSS filter chain realizing a graded LUT ladder at the given
 * strength (0-100). Deterministic, purely local — no provider/backend.
 */
export function imageLutFilter(id: LutPresetId, strength: number): string | undefined {
  const amt = Math.min(1, Math.max(0, strength / 100));
  if (id === "none" || amt <= 0.001) return undefined;
  switch (id) {
    case "warm":
      return `sepia(${(0.45 * amt).toFixed(3)}) saturate(${(1 + 0.35 * amt).toFixed(3)}) hue-rotate(-14deg)`;
    case "cool":
      return `hue-rotate(${(18 * amt).toFixed(1)}deg) saturate(${(1 - 0.15 * amt).toFixed(3)}) brightness(${(1 - 0.04 * amt).toFixed(3)})`;
    case "noir":
      return `grayscale(${amt.toFixed(3)}) contrast(${(1 + 0.5 * amt).toFixed(3)})`;
    case "bleach":
      return `saturate(${(1 - 0.8 * amt).toFixed(3)}) contrast(${(1 + 0.35 * amt).toFixed(3)}) brightness(${(1 + 0.08 * amt).toFixed(3)})`;
    default:
      return undefined;
  }
}

/** AF-173 crowd agent pose resolved at time t (stage %). */
export interface CrowdAgentPose {
  x: number;
  y: number;
  /** Agent height in stage % (individual body-size variance). */
  h: number;
  /** Facing: 1 = walking right, −1 = walking left. */
  dir: 1 | -1;
}

/**
 * AF-173 deterministic crowd simulation: `count` agents walk a horizontal
 * lane around (cx, cy), each with its own speed/phase/size derived from the
 * seed; agents ping-pong between lane ends and bob vertically while moving.
 */
export function crowdAgentAt(
  cfg: { count: number; speed: number; spread: number; cx: number; cy: number; seed: number },
  t: number,
): CrowdAgentPose[] {
  const n = Math.min(24, Math.max(1, Math.round(cfg.count)));
  const v = 1.2 + (cfg.speed / 100) * 6; // stage-%/s base walking speed
  const out: CrowdAgentPose[] = [];
  for (let i = 0; i < n; i++) {
    const r1 = hashFrac(i * 17.3 + cfg.seed * 977);
    const r2 = hashFrac(i * 29.7 + cfg.seed * 131);
    const r3 = hashFrac(i * 43.1 + cfg.seed * 71);
    const laneY = cfg.cy + (r1 - 0.5) * cfg.spread;
    const span = 14 + r2 * 22; // horizontal travel span, stage-%
    const period = (2 * span) / (v * (0.7 + r3 * 0.6));
    const phase = (t + r3 * period) % period;
    const half = period / 2;
    const goingRight = phase < half;
    const p = goingRight ? phase / half : (phase - half) / half;
    const x = goingRight ? cfg.cx - span + 2 * span * p : cfg.cx + span - 2 * span * p;
    const bob = Math.abs(Math.sin(t * (5 + r2 * 4) + r1 * 6.28)) * 0.5;
    out.push({ x, y: laneY - bob, h: 2.5 + r2 * 4.5, dir: goingRight ? 1 : -1 });
  }
  return out;
}

export function emitterParticles(e: ParticleEmitter, t: number): EmitterParticle[] {
  const budget = e.heavy ? 72 : 24;
  const count = Math.max(1, Math.round((e.rate / 100) * budget));
  const lifeSec = 0.3 + (e.life / 100) * 2.2;
  const v0 = 0.08 + (e.speed / 100) * 0.5; // stage-%/s base velocity
  const g = (e.gravity / 100) * 0.5; // stage-%/s²
  const w = (e.wind / 100) * 0.12;
  const rad = (e.angle * Math.PI) / 180;
  const floor = 92;
  const out: EmitterParticle[] = [];
  for (let i = 0; i < count; i++) {
    const phi = hashFrac(i * 13.7 + e.seed * 91);
    const age = (t + phi * lifeSec * 1.7) % lifeSec;
    const off = (hashFrac(i * 7.3 + e.seed * 57) - 0.5) * 2 * (e.spread / 90);
    const a = rad + off;
    // Closed-form ballistic integration from emission age.
    let x = e.x + Math.sin(a) * v0 * age * 100 * 0.06 + w * age * age * 100 * 0.06;
    let y = e.y - Math.cos(a) * v0 * age * 100 * 0.06 + g * age * age * 100 * 0.06;
    let fade = 1 - age / lifeSec;
    if (e.heavy && y >= floor) {
      // Collision: reflect with damping until the particle settles on the floor.
      const bounces = Math.floor((y - floor) / 8) + 1;
      y = floor - ((y - floor) % 8) * 0.35;
      fade *= Math.pow(0.55, bounces);
      x = x + Math.sin(a) * 0.4; // slight settle drift
    }
    if (fade <= 0.02) continue;
    out.push({
      x,
      y,
      s: 1 + (e.size / 100) * 6 * (0.6 + phi * 0.8),
      o: (e.opacity / 100) * Math.max(0, fade),
    });
  }
  return out;
}

/** Production note attached to project / scene / shot (#13). */
export interface ProductionNote {
  id: string;
  text: string;
  priority: "low" | "normal" | "high";
  status: "open" | "done";
  /** Optional timeline position (seconds within the shot) */
  t: number | null;
  createdAt: number;
}

/** Per-department storyboard notes for a shot (#1). */
export interface ShotNotes {
  dialogue: string;
  action: string;
  camera: string;
  lighting: string;
  vfx: string;
  audio: string;
}

export function defaultShotNotes(): ShotNotes {
  return { dialogue: "", action: "", camera: "", lighting: "", vfx: "", audio: "" };
}

export interface AnimShot {
  id: string;
  name: string;
  /** Shot description */
  description: string;
  /** Character ids featured */
  characterIds: string[];
  /** Environment/background asset id or description */
  environment: string;
  /** Camera framing note */
  framing: string;
  /** Action description (legacy single-line) */
  action: string;
  /** Department storyboard notes (#1) */
  notes: ShotNotes;
  /** Duration in seconds */
  duration: number;
  stage: ShotStage;
  /** Animation layers (characters, drawings, props, text) with keyframes */
  layers: StageLayer[];
  /** Frame-by-frame drawing workspace for this shot (Batch 1 #1-#5) */
  drawing: DrawingDoc;
  /** Pose-to-pose character tracks (Batch 2 #8) — one per animated character layer */
  charTracks: CharAnimTrack[];
  /** Motion path for layer following (Batch 1 #8/#9) */
  motionPath: MotionPath;
  /** Onion-skin display toggle (drawing aid) */
  onionSkin: boolean;
  /** X-sheets in this shot */
  xsheets: XSheet[];
  /** Production notes pinned to this shot (#13) */
  productionNotes: ProductionNote[];
  /** Production workflow: lightweight review state (optional → legacy = draft). */
  status?: ProductionStatus;
  /** Batch 3 (#35): generated environment preset rendered behind layers. */
  envPreset?: EnvPreset;
  /** Batch 3 timeline markers (optional → legacy shots have none). */
  markers?: Array<{ id: string; t: number; label: string }> | undefined;
}

export interface AnimScene {
  id: string;
  name: string;
  /** Scene duration = sum of shot durations (derived) */
  shots: AnimShot[];
  notes: string;
  /** Production notes pinned to this scene (#13) */
  productionNotes: ProductionNote[];
  /** Production workflow: lightweight review state (optional → legacy = draft). */
  status?: ProductionStatus;
}

/* ═══════ Production speed + episode workflow (status · presets · reuse) ═══════ */

/** Lightweight production status — deliberately NOT a project-management app. */
export type ProductionStatus = "draft" | "in-progress" | "review" | "complete";

export const PRODUCTION_STATUSES: Array<{
  id: ProductionStatus;
  label: string;
  color: string;
}> = [
  { id: "draft", label: "Draft", color: "oklch(0.55 0.02 260)" },
  { id: "in-progress", label: "In progress", color: "oklch(0.79 0.13 190)" },
  { id: "review", label: "Review", color: "oklch(0.85 0.15 90)" },
  { id: "complete", label: "Complete", color: "oklch(0.8 0.18 145)" },
];

export function statusColor(s: ProductionStatus | null | undefined): string {
  return PRODUCTION_STATUSES.find((p) => p.id === s)?.color ?? PRODUCTION_STATUSES[0]!.color;
}

/**
 * Episode-outline rollup: an unmarked scene counts as complete only when
 * every shot is complete; otherwise it defaults to draft.
 */
export function deriveSceneStatus(scene: AnimScene): ProductionStatus {
  if (scene.status) return scene.status;
  if (scene.shots.length > 0 && scene.shots.every((sh) => sh.status === "complete")) {
    return "complete";
  }
  return "draft";
}

/**
 * Reusable shot setup (production speed): timing/framing/cast/stage/animation
 * snapshot saved at project level and applied to any compatible shot.
 */
export interface ShotPreset {
  id: string;
  name: string;
  createdAt: number;
  data: {
    duration?: number;
    framing?: string;
    characterIds?: string[];
    /** Deep-cloned stage (camera/setups/vfx/lights/timing/guides…). */
    stage?: ShotStage;
    /** Deep-cloned character animation tracks (characterId refs stay valid). */
    charTracks?: AnimShot["charTracks"];
    /** Motion & timing core: deep-cloned layer keyframes (optional — legacy presets lack it). */
    layers?: AnimShot["layers"];
    /** Motion & timing core: deep-cloned motion path (optional — legacy presets lack it). */
    motionPath?: AnimShot["motionPath"];
  };
}

export type AudioTrackKind = "dialogue" | "music" | "sfx" | "ambience";

export interface AnimAudioCue {
  id: string;
  kind: AudioTrackKind;
  name: string;
  /** Start time in seconds (project timeline) */
  start: number;
  duration: number;
  /** Optional asset reference */
  assetId: string | null;
  /** For dialogue: linked character */
  characterId: string | null;
  /** Transcript text for lipsync */
  transcript: string;
  /** Batch 2: mouth-cue track recorded on the cue (frame → shape). */
  mouthTrack: MouthCue[];
  /** Playback volume multiplier 0–1.5 (1 = unity). Optional → legacy = 1. */
  volume?: number;
  /** Seconds faded in from cue start. Optional → legacy = no fade. */
  fadeIn?: number;
  /** Seconds faded out before cue end. Optional → legacy = no fade. */
  fadeOut?: number;
  /** Trim into the source audio: offset (s) where playback starts. Optional → legacy = 0. */
  trimStart?: number;
  /** Track organization: silence this cue. Optional → legacy = audible. */
  muted?: boolean;
  /** Solo: when any cue solos, only soloed cues play. Optional → legacy = off. */
  solo?: boolean;
  /** Optional production association: scene this cue belongs to. Optional → legacy = project-wide. */
  sceneId?: string | null;
  /** Optional production association: shot this cue belongs to. Optional → legacy = none. */
  shotId?: string | null;
  /**
   * AF-108: source-trim companion to `trimStart` — where playback of the
   * source STOPS relative to `trimStart` (seconds). Optional → legacy = play
   * to the end of the source. A null/undefined/non-finite value means no limit.
   */
  trimEnd?: number | null;
}

export interface AnimTurnaroundJob {
  id: string;
  /** Source concept art URL */
  sourceUrl: string;
  status: "idle" | "queued" | "processing" | "complete" | "failed" | "unavailable";
  progress: number;
  message: string;
  /** Generated mesh preview (null until real backend) */
  meshUrl: string | null;
  views: string[];
  createdAt: number;
}

export interface AnimPaletteJob {
  id: string;
  characterId: string | null;
  sourceUrl: string;
  status: "idle" | "processing" | "complete" | "failed" | "unavailable";
  message: string;
  swatches: string[];
  createdAt: number;
}

export interface AnimVectorizerJob {
  id: string;
  sourceUrl: string;
  status: "idle" | "processing" | "complete" | "failed" | "unavailable";
  message: string;
  resultUrl: string | null;
  createdAt: number;
}

export interface AnimLipsyncJob {
  id: string;
  audioAssetId: string | null;
  transcript: string;
  status: "idle" | "processing" | "complete" | "failed" | "unavailable";
  message: string;
  /** Frame → mouth shape mapping (A-F visemes) */
  mouthMap: Array<{ frame: number; shape: "A" | "B" | "C" | "D" | "E" | "F" | "closed" }>;
  createdAt: number;
}

export interface AnimStoryboardGeneration {
  id: string;
  scriptText: string;
  status: "idle" | "processing" | "complete" | "failed" | "unavailable";
  message: string;
  createdAt: number;
}

export interface AnimUndoState {
  past: string[];
  future: string[];
}

/** Batch 2 stage 3+ (S381–S445): stored render settings. */
export interface AnimRenderState {
  width: number;
  height: number;
  fps: number;
  samples: number;
  quality: number;
  aovs: string[];
  passes: string[];
  layers: string[];
  region: { x: number; y: number; w: number; h: number } | null;
  dof: { focus: number; fstop: number; bokeh: number };
  lens: { focal: number; aberration: number; flare: number };
  ink: {
    color: string;
    thickness: number;
    opacity: number;
    aa: number;
    density: number;
    outline: boolean;
  };
  cel: { palette: string[]; highlight: number; shadow: number };
  hdr: { intensity: number; rotation: number; exposure: number; tint: string };
  fog: { density: number; haze: number; clouds: number };
  sss: { depth: number; tint: string; strength: number };
  fire: { heat: number; color: string };
  blend: string;
  shading: "wireframe" | "flat" | "toon" | "pbr";
  shaders: string[];
}

export function defaultRenderState(): AnimRenderState {
  return {
    width: 1920,
    height: 1080,
    fps: 24,
    samples: 16,
    quality: 80,
    aovs: ["beauty"],
    passes: ["color"],
    layers: ["main"],
    region: null,
    dof: { focus: 50, fstop: 2.8, bokeh: 50 },
    lens: { focal: 35, aberration: 0, flare: 0 },
    ink: { color: "#101014", thickness: 2, opacity: 100, aa: 50, density: 50, outline: true },
    cel: { palette: ["#f8e8d8", "#d8554f", "#2f3b6b"], highlight: 50, shadow: 50 },
    hdr: { intensity: 60, rotation: 0, exposure: 0, tint: "#ffffff" },
    fog: { density: 20, haze: 10, clouds: 20 },
    sss: { depth: 30, tint: "#ffd9c8", strength: 40 },
    fire: { heat: 60, color: "#ff7a1a" },
    blend: "normal",
    shading: "toon",
    shaders: ["toon"],
  };
}

/** Batch 2 stage 4+ (S446–S500): stored simulation settings. */
export interface AnimSimState {
  wind: { speed: number; turbulence: number; direction: number };
  cloth: {
    stiffness: number;
    friction: number;
    thickness: number;
    pinning: number;
    tearing: number;
  };
  hair: { strands: number; stiffness: number; damping: number };
  fluid: { viscosity: number; surfaceTension: number; drag: number; boundary: boolean };
  smoke: { density: number; dissipation: number };
  fire: { heat: number; sparks: number };
  crowd: { agents: number; speed: number; avoid: number; seek: number; gait: number };
  fracture: { strength: number; debris: number };
  audio: { band: number; gain: number };
  cache: { frames: number; compressed: boolean; version: number; playback: number };
  blend: number;
  motionBlur: number;
}

export function defaultSimState(): AnimSimState {
  return {
    wind: { speed: 30, turbulence: 20, direction: 0 },
    cloth: { stiffness: 50, friction: 40, thickness: 4, pinning: 100, tearing: 0 },
    hair: { strands: 20, stiffness: 50, damping: 50 },
    fluid: { viscosity: 30, surfaceTension: 40, drag: 30, boundary: true },
    smoke: { density: 40, dissipation: 30 },
    fire: { heat: 60, sparks: 20 },
    crowd: { agents: 20, speed: 40, avoid: 50, seek: 50, gait: 50 },
    fracture: { strength: 50, debris: 30 },
    audio: { band: 1, gain: 60 },
    cache: { frames: 120, compressed: true, version: 1, playback: 0 },
    blend: 0,
    motionBlur: 20,
  };
}

export interface AnimProject {
  meta: AnimProjectMeta;
  scenes: AnimScene[];
  characters: AnimCharacter[];
  poses: AnimPose[];
  /** Batch 2 (FREE #9): saved character templates (full rig/face snapshots). */
  templates: CharacterTemplate[];
  assets: AnimAsset[];
  audioCues: AnimAudioCue[];
  script: string;
  /** Generation job records (honest status tracking) */
  jobs: {
    storyboards: AnimStoryboardGeneration[];
    turnarounds: AnimTurnaroundJob[];
    palettes: AnimPaletteJob[];
    vectorizer: AnimVectorizerJob[];
    lipsync: AnimLipsyncJob[];
  };
  /** Whether AI provider is configured (env-driven) */
  aiConfigured: boolean;
  /** Project-level production notes (#13) */
  productionNotes: ProductionNote[];
  /**
   * Production workflow (section H): lockable project Story Bible.
   * Optional so legacy projects load with an empty bible.
   */
  storyBible?: StoryBible;
  /** Reusable shot setups (production speed). Optional → legacy = none. */
  shotPresets?: ShotPreset[];
  /** Batch 4: editorial markers on the project timeline. Optional → legacy = none. */
  markers?: ProjectMarker[];
  /** Batch 4: render queue jobs for this project. Optional → legacy = none. */
  renderQueue?: RenderQueueJob[];
  /** Batch 2 stage 3+ (S381–S445): stored render settings. */
  render?: AnimRenderState | undefined;
  /** Batch 2 stage 4+ (S446–S500): stored simulation settings. */
  sim?: AnimSimState | undefined;
  /** Batch 4: named cut versions (handoff points, EDL snapshots). Optional → legacy = none. */
  cuts?: ProjectCutVersion[];
  /** Batch 5: collaboration state (team, comments, versions, locks, activity). */
  collab?: CollabState;
  /** Batch 5: stored quality-assurance runs. Optional → legacy = none. */
  qaRuns?: QaRun[];
  /** Batch 4 stage 2: the project's 3D modelling scene. Optional → legacy = none. */
  models3d?: Model3DScene;
  /** Batch 4 stage 4 (S826–S850): viewport shading, shader graph and composite settings. */
  shade?: Partial<import("../vz-shade/settings").ShadeSettings> | undefined;
  /** Batch 4 stage 5 (S851–S875): advanced lighting, materials and render quality. */
  light?: Partial<import("../vz-light/settings").LightSettings> | undefined;
  /** Batch 4 stage 6 (S876–S900): VFX simulation, cache and post-processing. */
  vfx?: Partial<import("../vz-vfx/settings").VfxSettings> | undefined;
  /** Batch 4 stage 7 (S901–S925): advanced physics, constraints and caches. */
  physics?: Partial<import("../vz-phys/settings").PhysSettings> | undefined;
  /** Group K: viewport overlay state (heatmap, widgets, gizmo, 3D path, sub-frames). */
  viewport?: ViewportOverlayState | undefined;
}

/**
 * Group K: what the 3D viewport draws over the mesh. Every field is optional so
 * legacy projects load with no overlay, and the rows that write it are the same
 * rows the viewport reads.
 */
export interface ViewportOverlayState {
  heatmap?: { objectId: string | null; boneId: string | null; visible: boolean } | undefined;
  widgets?: { visible: boolean; radius: number } | undefined;
  gizmo?: { mode: "translate" | "rotate" | "scale"; visible: boolean } | undefined;
  motionPath3d?: { visible: boolean; span: number } | undefined;
  subframe?: { rate: number } | undefined;
}

/** Batch 4 editorial marker (a labelled time on the project timeline). */
export interface ProjectMarker {
  id: string;
  /** Seconds from the start of the project timeline. */
  time: number;
  label: string;
  color: string;
  createdAt: number;
}

/** Batch 4 render queue job. Metadata only — output blobs stay in memory. */
export interface RenderQueueJob {
  id: string;
  sceneId: string;
  sceneName: string;
  width: number;
  height: number;
  fps: number;
  status: "queued" | "running" | "done" | "failed";
  /** 0–100 */
  progress: number;
  priority: number;
  attempts: number;
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
  bytes: number | null;
  frames: number | null;
  error: string | null;
  /** Real audio cues mixed into the exported file. */
  audioCues?: number | undefined;
  /** Id of another job that must finish first. */
  dependsOn: string | null;
  log: string[];
}

/** Batch 4 cut version: a named snapshot of the editorial state. */
export interface ProjectCutVersion {
  id: string;
  label: string;
  createdAt: number;
  /** JSON snapshot of the scenes (shots included). */
  scenes: string;
  totalDuration: number;
  shotCount: number;
}

/* ═══════ Production workflow — Story Bible (section H, lockable continuity) ═══════ */

/** One locked-or-editable production fact (character/location/prop/style/world). */
export interface StoryBibleEntry {
  id: string;
  category: "character" | "location" | "prop" | "style" | "world";
  subject: string;
  fact: string;
  /** Locked entries are production constraints — UI blocks edits until unlocked. */
  locked: boolean;
  createdAt: number;
}

export interface StoryBible {
  entries: StoryBibleEntry[];
}

export function defaultStoryBible(): StoryBible {
  return { entries: [] };
}

/** Lowercased subjects of locked entries — the continuity constraint lookup. */
export function lockedBibleSubjects(bible: StoryBible | null | undefined): Set<string> {
  const out = new Set<string>();
  if (!bible) return out;
  for (const e of bible.entries) if (e.locked) out.add(e.subject.trim().toLowerCase());
  return out;
}

/* ─── Defaults ─── */

export function defaultGuides(): PerspectiveGuides {
  return {
    enabled: false,
    horizonY: 45,
    mode: "one",
    points: [{ id: "vp1", x: 50, y: 45 }],
    showGrid: true,
    snap: false,
    showGridRect: false,
    gridSize: 5,
  };
}

/** Snap a stage-% coordinate to the rect grid (AF-184). */
export function snapToGrid(v: number, size: number): number {
  const s = Math.max(1, size);
  return Math.round(v / s) * s;
}

/** Map captured pressure to a stroke width (AF-161) — matches the brush nib curve. */
export function pressureWidth(base: number, p: number): number {
  return base * (0.35 + 0.65 * p);
}

/**
 * Pressure-tapered line stroke (AF-161): a filled quad whose end widths follow
 * each endpoint pressure. Deterministic; identical in panel editor and stage.
 */
export function lineTaperD(a: PathPoint, b: PathPoint, baseWidth: number): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * (baseWidth / 2);
  const ny = (dx / len) * (baseWidth / 2);
  const wa = pressureWidth(1, a.pressure ?? 1);
  const wb = pressureWidth(1, b.pressure ?? 1);
  return `M ${a.x + nx * wa} ${a.y + ny * wa} L ${b.x + nx * wb} ${b.y + ny * wb} L ${b.x - nx * wb} ${b.y - ny * wb} L ${a.x - nx * wa} ${a.y - ny * wa} Z`;
}

export function defaultCameraPath(): CameraPath {
  return {
    keys: [{ id: "cam1", t: 0, x: 50, y: 50, zoom: 1, rotation: 0 }],
    easing: "linear",
  };
}

export function defaultLens(): LensSettings {
  return {
    focalLength: 50,
    fov: 40,
    distortion: 0,
    apertureX10: 28,
    focusDistance: 5,
    shake: 0,
    aspectMask: "none",
  };
}

export function defaultStage(): ShotStage {
  const setup = defaultCameraSetup();
  return {
    items: [],
    cameraSetups: [setup],
    activeSetupId: setup.id,
    camera: setup.path,
    guides: defaultGuides(),
    multiplane: [],
    lens: defaultLens(),
    transition: defaultTransition(),
    focus: { enabled: false, z: 0, range: 2 },
    lighting: defaultLighting(),
    vfx: [],
    emitters: [],
  };
}

export function defaultXSheet(sceneId: string, name: string, fps: number, seconds: number): XSheet {
  const totalFrames = Math.max(1, Math.round(seconds * fps));
  const cells: XSheetCell[] = [];
  for (let f = 0; f < totalFrames; f++) {
    cells.push({
      frame: f,
      label: f === 0 ? "Key 1" : "",
      kind: f === 0 ? "key" : "blank",
      exposure: 1,
      dialogue: "",
      cameraNote: "",
    });
  }
  return {
    id: `xs_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    sceneId,
    name,
    startFrame: 0,
    cells,
  };
}

export function defaultShot(name: string, duration = 4): AnimShot {
  return {
    id: `shot_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name,
    description: "",
    characterIds: [],
    environment: "",
    framing: "Medium",
    action: "",
    notes: defaultShotNotes(),
    duration,
    stage: defaultStage(),
    layers: [],
    drawing: defaultDrawingDoc(),
    charTracks: [],
    motionPath: defaultMotionPath(),
    onionSkin: false,
    xsheets: [],
    productionNotes: [],
  };
}

export function defaultScene(name: string): AnimScene {
  return {
    id: `scene_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name,
    shots: [defaultShot("Shot 1")],
    notes: "",
    productionNotes: [],
  };
}

/**
 * Build a starter humanoid rig (Batch 2): Root → Body → Head + arms → hands,
 * Root → legs. Users can rename/re-parent/delete/edit every part afterwards.
 */
export function defaultRig(): RigBone[] {
  const mk = (
    name: string,
    parentId: string | null,
    x: number,
    y: number,
    len: number,
  ): RigBone => ({
    id: `bn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    name,
    parentId,
    x,
    y,
    rotation: 0,
    length: len,
  });
  const root = mk("Root", null, 0, 0, 8);
  const body = mk("Body", root.id, 0, 8, 26);
  const head = mk("Head", body.id, 0, 34, 16);
  const armL = mk("Left Arm", body.id, -4, 30, 20);
  const handL = mk("Left Hand", armL.id, -14, 30, 8);
  const armR = mk("Right Arm", body.id, 4, 30, 20);
  const handR = mk("Right Hand", armR.id, 14, 30, 8);
  const legL = mk("Left Leg", root.id, -4, 0, 24);
  const legR = mk("Right Leg", root.id, 4, 0, 24);
  return [root, body, head, armL, handL, armR, handR, legL, legR];
}

/** One keyframed character state at a frame — used by pose-to-pose (FREE #8). */
export interface CharKeyframe {
  /** Frame number on the shot timeline. */
  frame: number;
  /** Per-bone rotation/position overrides at this frame. */
  bones: Record<string, { x: number; y: number; rotation: number }>;
  face: FaceControls;
  /** Easing toward this key from the previous one. */
  ease: LayerEase;
  /**
   * AF-167: per-chain IK/FK blend keyed at this frame (chainId → 0..1).
   * Optional; absent = the chain's rest blend applies (legacy keys stay pure).
   */
  chainBlends?: Record<string, number> | undefined;
}

/** Per-shot pose-to-pose animation data for a character layer. */
export interface CharAnimTrack {
  characterId: string;
  keyframes: CharKeyframe[];
}

/* ═════════════════════════════════════════
   Batch 3 — Camera & Scene data model
   ═════════════════════════════════════════ */

/**
 * Deterministic environment preset (#35, PREMIUM+). Everything is generated
 * locally from seeded numbers — no AI backend, no randomness at render time.
 */
export interface EnvPreset {
  id: string;
  name: string;
  /** Two-stop sky gradient in oklch (top/bottom). */
  skyTop: string;
  skyBottom: string;
  /** Horizon placement as stage %. */
  horizonY: number;
  /** 0 = no fog, 100 = heavy atmosphere between horizon and bottom. */
  fog: number;
  /** Amount of terrain/ridge detail 0-100. */
  detail: number;
  /** Ridge colors, far → near. */
  ridges: string[];
  /** Optional deterministic accents: stars, sun/moon disc, clouds. */
  stars: boolean;
  orb: { show: boolean; x: number; y: number; color: string; r: number };
  clouds: number;
  /** Local timestamp for library ordering (never drives rendering). */
  createdAt: number;
}

/** Fully deterministic per-shape position derived from an index — no RNG. */
function hashFrac(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Generate an environment preset from a small deterministic recipe. */
export function generateEnvPreset(
  base: "dawn" | "day" | "dusk" | "night" | "storm",
  seed: number,
): EnvPreset {
  const r1 = hashFrac(seed * 7.13 + 1);
  const r2 = hashFrac(seed * 3.71 + 2);
  const r3 = hashFrac(seed * 9.37 + 3);
  const horizon = 38 + Math.round(r1 * 22); // 38-60%
  const detail = 30 + Math.round(r2 * 55);
  const fog = base === "storm" ? 55 + Math.round(r3 * 25) : 10 + Math.round(r2 * 40);
  const palettes: Record<
    typeof base,
    { skyTop: string; skyBottom: string; ridges: string[]; orb: string; stars: boolean }
  > = {
    dawn: {
      skyTop: "oklch(0.42 0.09 285)",
      skyBottom: "oklch(0.78 0.13 55)",
      ridges: ["oklch(0.44 0.07 280)", "oklch(0.36 0.06 282)", "oklch(0.28 0.05 284)"],
      orb: "oklch(0.9 0.12 75)",
      stars: false,
    },
    day: {
      skyTop: "oklch(0.62 0.13 235)",
      skyBottom: "oklch(0.87 0.06 220)",
      ridges: ["oklch(0.55 0.09 150)", "oklch(0.45 0.08 152)", "oklch(0.35 0.07 155)"],
      orb: "oklch(0.95 0.1 95)",
      stars: false,
    },
    dusk: {
      skyTop: "oklch(0.3 0.08 300)",
      skyBottom: "oklch(0.68 0.17 35)",
      ridges: ["oklch(0.36 0.07 310)", "oklch(0.29 0.06 305)", "oklch(0.22 0.05 300)"],
      orb: "oklch(0.85 0.16 45)",
      stars: r1 > 0.6,
    },
    night: {
      skyTop: "oklch(0.16 0.03 270)",
      skyBottom: "oklch(0.27 0.04 265)",
      ridges: ["oklch(0.22 0.03 268)", "oklch(0.17 0.03 270)", "oklch(0.12 0.02 272)"],
      orb: "oklch(0.94 0.03 260)",
      stars: true,
    },
    storm: {
      skyTop: "oklch(0.22 0.03 265)",
      skyBottom: "oklch(0.38 0.03 262)",
      ridges: ["oklch(0.3 0.03 260)", "oklch(0.24 0.03 262)", "oklch(0.18 0.02 264)"],
      orb: "oklch(0.6 0.02 260)",
      stars: false,
    },
  };
  const p = palettes[base];
  return {
    id: `env_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    name: `${base[0]!.toUpperCase()}${base.slice(1)} ${(Math.round(seed) % 97) + 1}`,
    skyTop: p.skyTop,
    skyBottom: p.skyBottom,
    horizonY: horizon,
    fog,
    detail,
    ridges: p.ridges,
    stars: p.stars,
    orb: {
      show: base !== "storm",
      x: 20 + Math.round(r3 * 60),
      y: 10 + Math.round(r2 * 18),
      color: p.orb,
      r: 5 + Math.round(r1 * 5),
    },
    clouds: base === "storm" ? 70 + Math.round(r1 * 30) : Math.round(r3 * 45),
    createdAt: Date.now(),
  };
}

type FreshId = (prefix: string) => string;

function clonePoint(point: PathPoint): PathPoint {
  return {
    ...point,
    ...(point.h1 ? { h1: { ...point.h1 } } : {}),
    ...(point.h2 ? { h2: { ...point.h2 } } : {}),
  };
}

function cloneShape(shape: VecShape, rid: FreshId): VecShape {
  return {
    ...shape,
    id: rid("vec"),
    points: shape.points.map((pt) => ({ ...clonePoint(pt), id: rid("pp") })),
  };
}

/** Group E: shape keys are per-anchor alternates, so their points copy too. */
function cloneShapeKeys(keys: VecShapeKey[], rid: FreshId): VecShapeKey[] {
  return keys.map((key) => ({
    ...key,
    id: rid("sk"),
    points: key.points.map((pt) => ({ ...clonePoint(pt), id: rid("pp") })),
  }));
}

/** Group E: a deformer's control lattice is a mutable offset grid. */
function cloneDeformers(list: VecDeformer[], rid: FreshId): VecDeformer[] {
  return list.map((deformer) => ({
    ...deformer,
    id: rid("dfm"),
    ...(deformer.lattice
      ? {
          lattice: {
            ...deformer.lattice,
            offsets: deformer.lattice.offsets.map((offset) => ({ ...offset })),
          },
        }
      : {}),
  }));
}

/** Group E: per-frame vector drawings, each holding its own shapes. */
function cloneVecFrames(frames: VecFrame[], rid: FreshId): VecFrame[] {
  return frames.map((frame) => ({
    frame: frame.frame,
    shapes: frame.shapes.map((shape) => cloneShape(shape, rid)),
  }));
}

/**
 * Group G: pose-to-pose character tracks are per-frame animation data too, so
 * a duplicated shot must own its own keys, bone overrides and face values.
 */
function cloneCharTracks(tracks: CharAnimTrack[], rid: FreshId): CharAnimTrack[] {
  return tracks.map((track) => ({
    characterId: track.characterId,
    keyframes: track.keyframes.map((key) => ({
      ...key,
      bones: Object.fromEntries(
        Object.entries(key.bones).map(([boneId, bone]) => [boneId, { ...bone }]),
      ),
      face: { ...key.face },
      ...(key.chainBlends ? { chainBlends: { ...key.chainBlends } } : {}),
    })),
  }));
}

/**
 * Deep-clone a stage layer with fresh ids — fx/motion carried over, no shared
 * mutable state (Drawing chunk AF-200). Every per-frame field is copied, not
 * referenced: duplicating a layer must never leave two layers pointing at the
 * same shape keys, deformers or vector frames.
 */
export function cloneLayer(layer: StageLayer, name: string): StageLayer {
  const rid: FreshId = (p) =>
    `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  return {
    ...layer,
    id: rid("layer"),
    name,
    keyframes: layer.keyframes.map((k) => ({ ...k, id: rid("kf") })),
    paths: layer.paths.map((shape) => cloneShape(shape, rid)),
    ...(layer.shapeKeys ? { shapeKeys: cloneShapeKeys(layer.shapeKeys, rid) } : {}),
    ...(layer.deformers ? { deformers: cloneDeformers(layer.deformers, rid) } : {}),
    ...(layer.vecFrames ? { vecFrames: cloneVecFrames(layer.vecFrames, rid) } : {}),
    ...(layer.fx ? { fx: { ...layer.fx } } : {}),
    ...(layer.motion ? { motion: { ...layer.motion, seed: Math.random() } } : {}),
    ...(layer.jiggle ? { jiggle: { ...layer.jiggle } } : {}),
    ...(layer.lockedProps ? { lockedProps: [...layer.lockedProps] } : {}),
  };
}

/** Deep-clone the audio-driven stage channels so a duplicate owns its own keys. */
export function cloneStageAutomation(automation: StageAutomation): StageAutomation {
  const copy = (channel: StageChannel | undefined): StageChannel | undefined =>
    channel ? { id: channel.id, keys: channel.keys.map((key) => ({ ...key })) } : undefined;
  const out: StageAutomation = {};
  const lightIntensity = copy(automation.lightIntensity);
  if (lightIntensity) out.lightIntensity = lightIntensity;
  const emitterRate = copy(automation.emitterRate);
  if (emitterRate) out.emitterRate = emitterRate;
  const lensFocal = copy(automation.lensFocal);
  if (lensFocal) out.lensFocal = lensFocal;
  return out;
}

/** Deep-clone a shot with fresh ids (for duplicate / split). */
export function cloneShot(shot: AnimShot, name: string): AnimShot {
  const rid = (p: string) =>
    `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  return {
    ...shot,
    id: rid("shot"),
    name,
    ...(shot.envPreset ? { envPreset: { ...shot.envPreset } } : {}),
    notes: { ...shot.notes },
    productionNotes: shot.productionNotes.map((n) => ({ ...n, id: rid("note") })),
    stage: {
      ...shot.stage,
      items: shot.stage.items.map((it) => ({ ...it, id: rid("item") })),
      camera: {
        ...shot.stage.camera,
        keys: shot.stage.camera.keys.map((k) => ({ ...k, id: rid("camk") })),
      },
      guides: {
        ...shot.stage.guides,
        points: shot.stage.guides.points.map((p) => ({ ...p, id: rid("vp") })),
      },
      multiplane: shot.stage.multiplane.map((l) => ({ ...l, id: rid("mpl") })),
      lens: { ...shot.stage.lens },
      transition: { ...shot.stage.transition },
      focus: { ...shot.stage.focus },
      emitters: shot.stage.emitters.map((e) => ({
        ...e,
        ...(e.followLayerId != null ? { followLayerId: e.followLayerId } : {}),
      })),
      ...(shot.stage.automation
        ? { automation: cloneStageAutomation(shot.stage.automation) }
        : {}),
      vfx: shot.stage.vfx.map((v) => ({
        ...v,
        ...(v.keys ? { keys: v.keys.map((k) => ({ ...k })) } : {}),
        ...(v.followLayerId != null ? { followLayerId: v.followLayerId } : {}),
      })),
      cameraSetups: shot.stage.cameraSetups.map((cs) => ({
        ...cs,
        path: {
          ...cs.path,
          keys: cs.path.keys.map((k) => ({ ...k, id: rid("camk") })),
        },
      })),
    },
    layers: shot.layers.map((layer) => cloneLayer(layer, layer.name)),
    charTracks: cloneCharTracks(shot.charTracks ?? [], rid),
    drawing: {
      ...shot.drawing,
      frames: shot.drawing.frames.map((f) => ({ ...f })),
      ...(shot.drawing.masks ? { masks: shot.drawing.masks.map((m) => ({ ...m })) } : {}),
      ...(shot.drawing.pins
        ? { pins: shot.drawing.pins.map((p) => ({ ...p, id: rid("pin") })) }
        : {}),
      ...(shot.drawing.selection
        ? { selection: { ...shot.drawing.selection, indices: [...shot.drawing.selection.indices] } }
        : {}),
      onion: { ...shot.drawing.onion },
    },
    motionPath: {
      ...shot.motionPath,
      points: shot.motionPath.points.map((pt) => ({
        ...pt,
        id: rid("mp"),
        ...(pt.h1 ? { h1: { ...pt.h1 } } : {}),
        ...(pt.h2 ? { h2: { ...pt.h2 } } : {}),
      })),
      keys: shot.motionPath.keys.map((k) => ({ ...k, id: rid("mk") })),
    },
    xsheets: shot.xsheets.map((xs) => ({
      ...xs,
      id: rid("xs"),
      cells: xs.cells.map((c) => ({ ...c })),
    })),
  };
}

export function sceneDuration(scene: AnimScene): number {
  return scene.shots.reduce((acc, s) => acc + s.duration, 0);
}

export function projectDuration(p: AnimProject): number {
  return p.scenes.reduce((acc, s) => acc + sceneDuration(s), 0);
}

/* ═══════════════════════════════════════════════════
   Batch 2 — mouth visemes & local transcript analysis
   ═══════════════════════════════════════════════════ */

/** Mouth shape → facial-control values (viseme → FaceControls deltas). */
export function mouthToFace(shape: MouthShape, face: FaceControls): FaceControls {
  switch (shape) {
    case "A": // wide open (ah)
      return { ...face, mouthOpen: 90, mouthWide: 70, jaw: 82 };
    case "B": // closed lips (m/b/p)
      return { ...face, mouthOpen: 8, mouthWide: 44, jaw: 18 };
    case "C": // rounded (oh/oo)
      return { ...face, mouthOpen: 62, mouthWide: 22, jaw: 60 };
    case "D": // teeth (f/v)
      return { ...face, mouthOpen: 34, mouthWide: 58, jaw: 40 };
    case "E": // tongue (l/th)
      return { ...face, mouthOpen: 46, mouthWide: 52, jaw: 48 };
    case "F": // wide (ee)
      return { ...face, mouthOpen: 40, mouthWide: 88, jaw: 44 };
    default: // closed / rest
      return { ...face, mouthOpen: 10, mouthWide: 50, jaw: 20 };
  }
}

/**
 * Deterministic phoneme-class transcript → mouth cues (Batch 2 #12 local
 * analysis — NOT AI). Each word maps its first vowel to a viseme (a→A,
 * e/i→F, o/u→C, y→E); non-vowel words get a closed rest cue. Frames advance
 * per word so the track stays readable and fully editable afterwards.
 */
export function transcriptToMouthCues(
  transcript: string,
  startFrame: number,
  framesPerWord: number,
  generated: boolean,
): MouthCue[] {
  const words = transcript
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const cues: MouthCue[] = [];
  let f = Math.max(0, Math.round(startFrame));
  const vowels = "aeiouy";
  for (const w of words) {
    let placed = false;
    for (let i = 0; i < w.length; i++) {
      const ch = w[i]!;
      if (vowels.includes(ch)) {
        const shape: MouthShape =
          ch === "a" ? "A" : ch === "e" || ch === "i" ? "F" : ch === "o" || ch === "u" ? "C" : "E";
        cues.push({ frame: f, shape, generated });
        placed = true;
        break;
      }
    }
    if (!placed) cues.push({ frame: f, shape: "closed", generated });
    f += Math.max(1, framesPerWord);
  }
  return cues;
}

/**
 * Production speed: retime existing mouth cues to span [startFrame, endFrame)
 * (deterministic even re-spacing — NOT AI). Sequence order is preserved and
 * fresh cue objects are returned (no shared references).
 */
export function distributeMouthCues(
  cues: MouthCue[],
  startFrame: number,
  endFrame: number,
): MouthCue[] {
  const s = Math.max(0, Math.round(startFrame));
  const e = Math.max(s, Math.round(endFrame));
  const sorted = [...cues].sort((a, b) => a.frame - b.frame);
  if (sorted.length === 0 || e <= s) return [];
  if (sorted.length === 1) return [{ ...sorted[0]!, frame: s }];
  const step = (e - s) / sorted.length;
  return sorted.map((c, i) => ({ ...c, frame: Math.min(e - 1, s + Math.round(i * step)) }));
}

/**
 * Copy a character's mouth-cue timing onto another character/shot target
 * (production speed). Frames are offset by `frameOffset`; cue objects are
 * fresh copies so source and target never share references.
 */
export function offsetMouthCues(cues: MouthCue[], frameOffset: number): MouthCue[] {
  return cues.map((c) => ({ ...c, frame: Math.max(0, c.frame + Math.round(frameOffset)) }));
}

/* ═══════════ Batch 5 — studio collaboration (local, project-stored) ═══════════ */

export type CollabRole = "owner" | "editor" | "reviewer" | "viewer";

/** Actions a member may perform; enforced by the batch-5 handlers. */
export const COLLAB_ACTIONS = [
  "edit",
  "comment",
  "approve",
  "assign",
  "version",
  "publish",
  "manage",
] as const;
export type CollabAction = (typeof COLLAB_ACTIONS)[number];

export interface CollabMember {
  id: string;
  name: string;
  role: CollabRole;
  actions: CollabAction[];
  addedAt: number;
  department: string;
}

export interface CollabCommentReply {
  id: string;
  authorId: string;
  at: number;
  body: string;
}

export interface CollabComment {
  id: string;
  authorId: string;
  at: number;
  /** Seconds on the project timeline. */
  time: number;
  sceneId: string | null;
  shotId: string | null;
  body: string;
  resolvedAt: number | null;
  resolvedBy: string | null;
  replies: CollabCommentReply[];
}

export interface CollabApproval {
  id: string;
  targetType: "scene" | "shot" | "asset" | "version";
  targetId: string;
  reviewerId: string;
  decision: "approved" | "changes-requested" | "pending";
  at: number;
  note: string;
}

export interface CollabActivity {
  id: string;
  at: number;
  actorId: string;
  action: string;
  detail: string;
}

export interface CollabVersion {
  id: string;
  label: string;
  at: number;
  authorId: string;
  sceneCount: number;
  shotCount: number;
  duration: number;
  /** JSON snapshot of the scenes (shots included). */
  snapshot: string;
}

export interface CollabBranch {
  id: string;
  name: string;
  createdAt: number;
  authorId: string;
  /** Version this branch started from, or null for the live project. */
  fromVersion: string | null;
  note: string;
}

export interface CollabLock {
  id: string;
  scope: "project" | "scene" | "shot";
  targetId: string;
  ownerId: string;
  ownerName: string;
  at: number;
  expiresAt: number;
  reason: string;
}

export interface CollabNotification {
  id: string;
  at: number;
  kind: string;
  title: string;
  body: string;
  readAt: number | null;
  memberId: string | null;
}

export interface CollabAssignment {
  shotId: string;
  memberId: string;
  status: "assigned" | "in-progress" | "done";
  dueAt: number | null;
}

export interface CollabTask {
  id: string;
  title: string;
  shotId: string | null;
  dependsOn: string | null;
  status: "open" | "done";
  createdAt: number;
}

export interface CollabMilestone {
  id: string;
  title: string;
  targetAt: number;
  doneAt: number | null;
  sceneIds: string[];
}

export interface CollabMessage {
  id: string;
  at: number;
  authorId: string;
  body: string;
}

export interface CollabOfflineChange {
  id: string;
  at: number;
  kind: "comment" | "assignment" | "status" | "marker";
  payload: string;
  appliedAt: number | null;
}

export interface CollabPublishRecord {
  versionId: string;
  at: number;
  channel: string;
  note: string;
}

export interface CollabState {
  members: CollabMember[];
  comments: CollabComment[];
  approvals: CollabApproval[];
  activity: CollabActivity[];
  versions: CollabVersion[];
  branches: CollabBranch[];
  locks: CollabLock[];
  notifications: CollabNotification[];
  assignments: CollabAssignment[];
  tasks: CollabTask[];
  milestones: CollabMilestone[];
  messages: CollabMessage[];
  offline: CollabOfflineChange[];
  published: CollabPublishRecord[];
  /** Shared review cursor, written by the shared-timeline tools. */
  cursor: {
    sceneId: string | null;
    shotId: string | null;
    time: number;
    at: number;
    by: string;
  } | null;
  /** Asset ownership: asset id to member id. */
  owners: Record<string, string>;
  /** Small collaboration settings (policy, checksums, import notes). */
  meta: Record<string, string>;
}

/* ═══════════ Batch 5 — quality assurance ═══════════ */

export type QaSeverity = "error" | "warning" | "info";

export interface QaIssue {
  id: string;
  checkId: string;
  severity: QaSeverity;
  subject: string;
  detail: string;
  fixable: boolean;
  fixKey: string | null;
}

export interface QaRun {
  id: string;
  at: number;
  checkId: string;
  title: string;
  summary: string;
  score: number;
  issues: QaIssue[];
  stats: Record<string, number>;
}
