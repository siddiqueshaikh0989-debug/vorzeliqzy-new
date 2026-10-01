/**
 * Vorzeliqzy Anime & Cartoon Studio — Core Types
 * ────────────────────────────────────────────────
 * Data architecture for anime/cartoon creation.
 * All types are serializable for persistence/undo/redo.
 * Reuses existing ClipKeyframe and ClipTransform from editor-types.
 */

/* ═══════════════════════════════════════════════════
   Character System
   ═══════════════════════════════════════════════════ */

export type CharacterPart =
  | "head"
  | "body"
  | "left_arm"
  | "right_arm"
  | "left_hand"
  | "right_hand"
  | "left_leg"
  | "right_leg"
  | "eyes"
  | "mouth"
  | "accessory";

export interface CharacterPartDef {
  part: CharacterPart;
  label: string;
  /** URL or data-URL of the part image */
  srcUrl: string;
  /** Anchor point relative to parent (0-1) */
  anchorX: number;
  anchorY: number;
  /** Layer ordering (higher = on top) */
  zIndex: number;
  /** Default transform */
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  flipH: boolean;
  flipV: boolean;
}

export type ExpressionType =
  | "neutral" | "happy" | "sad" | "angry" | "surprised"
  | "scared" | "disgusted" | "thinking" | "laughing" | "crying"
  | "determined" | "blushing" | "wink" | "smirk" | "open_mouth";

export type PoseType =
  | "idle" | "walk" | "run" | "jump" | "sit"
  | "fight_stance" | "pointing" | "waving" | "sitting"
  | "lying" | "victory" | "defeated" | "thinking"
  | "custom";

export interface CharacterPose {
  id: string;
  name: string;
  type: PoseType;
  /** Part overrides for this pose */
  parts: Partial<Record<CharacterPart, { x: number; y: number; rotation: number; scale: number }>>;
  thumbnail: string;
}

export interface CharacterDefinition {
  id: string;
  name: string;
  /** Full-body image (when parts are not separated) */
  fullBodyUrl: string;
  /** Separated parts (if the asset has them) */
  parts: CharacterPartDef[];
  /** Available expressions */
  expressions: ExpressionType[];
  /** Current expression */
  currentExpression: ExpressionType;
  /** Available poses */
  poses: CharacterPose[];
  /** Tier: free characters vs premium */
  tier: "free" | "premium" | "premium_plus";
  /** Tags for search */
  tags: string[];
  /** Thumbnail URL */
  thumbnail: string;
}

/* ═══════════════════════════════════════════════════
   Dialogue System
   ═══════════════════════════════════════════════════ */

export type BubbleType =
  | "speech" | "thought" | "shout" | "whisper"
  | "narration" | "caption" | "sfx_text" | "impact";

export interface DialogueLine {
  id: string;
  characterId: string | null;
  text: string;
  bubbleType: BubbleType;
  /** Duration in seconds */
  duration: number;
  /** Timing offset within scene (0-based seconds) */
  startTime: number;
  /** Text styling overrides */
  fontSize: number;
  fontFamily: string;
  color: string;
  strokeColor: string;
  strokeWidth: number;
  /** Position on screen (0-100) */
  x: number;
  y: number;
}

/* ═══════════════════════════════════════════════════
   Anime Effects
   ═══════════════════════════════════════════════════ */

export type AnimeEffectType =
  // FREE
  | "speed_lines" | "manga_speed_lines" | "impact_flash" | "screen_shake"
  | "zoom_impact" | "glow" | "aura" | "smoke" | "dust" | "sparks"
  | "sparkle" | "comic_burst" | "hit_impact" | "dramatic_flash"
  | "motion_blur" | "lightning"
  // PREMIUM
  | "radial_speed_lines" | "concentrated_impact" | "energy_burst"
  | "energy_wave" | "afterimage" | "ghost_trail" | "lens_flare"
  | "bokeh_particles" | "dust_motes" | "ember_rising"
  | "rain_overlay" | "snow_overlay" | "petals_falling"
  // PREMIUM+
  | "ai_particles" | "volumetric_fog" | "holographic_glow"
  | "chromatic_aberration" | "film_grain_anime" | "dream_sequence";

export interface AnimeEffectDef {
  id: AnimeEffectType;
  name: string;
  category: "speed" | "impact" | "atmosphere" | "energy" | "weather" | "premium" | "ai";
  tier: "free" | "premium" | "premium_plus";
  description: string;
  thumbnail: string;
  /** CSS filter or SVG overlay rendering params */
  renderType: "css" | "svg" | "canvas";
  /** Default parameters */
  defaults: Record<string, number>;
  /** Duration in seconds */
  duration: number;
}

/* ═══════════════════════════════════════════════════
   Camera System
   ═══════════════════════════════════════════════════ */

export type CameraPreset =
  | "static" | "pan_left" | "pan_right" | "pan_up" | "pan_down"
  | "zoom_in" | "zoom_out" | "push_in" | "pull_out"
  | "shake_mild" | "shake_heavy" | "dutch_angle"
  | "tracking_shot" | "orbit" | "parallax" | "depth_move";

export interface AnimeCamera {
  id: string;
  name: string;
  preset: CameraPreset;
  /** Camera transform (uses same system as ClipTransform) */
  x: number;
  y: number;
  scale: number;
  rotation: number;
  /** Focus point */
  focusX: number;
  focusY: number;
  /** Shake intensity (0-100) */
  shakeIntensity: number;
  /** Duration */
  duration: number;
}

/* ═══════════════════════════════════════════════════
   Scene System
   ═══════════════════════════════════════════════════ */

export interface SceneLayer {
  id: string;
  type: "character" | "background" | "prop" | "foreground" | "effect" | "dialogue";
  /** Source asset reference */
  assetId: string;
  /** Or inline data for dialogue */
  dialogue?: DialogueLine;
  /** Transform on the timeline */
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  /** Duration override (null = scene duration) */
  duration: number | null;
  /** Start time within scene */
  startTime: number;
  /** Layer z-ordering */
  zIndex: number;
  /** Locked state */
  locked: boolean;
  /** Visibility */
  visible: boolean;
  /** Keyframe data (reuses ClipKeyframe format) */
  keyframes: Array<{
    time: number;
    property: string;
    value: number;
    ease: "linear" | "ease-in" | "ease-out" | "ease-in-out" | "smooth";
  }>;
}

export interface AnimeScene {
  id: string;
  name: string;
  /** Scene duration in seconds */
  duration: number;
  /** Background */
  backgroundUrl: string | null;
  backgroundColor: string;
  /** Layers in this scene */
  layers: SceneLayer[];
  /** Camera */
  camera: AnimeCamera;
  /** Anime effects applied to the whole scene */
  effects: AnimeEffectType[];
  /** Transition to next scene */
  transition: string;
  /** Transition duration */
  transitionDuration: number;
  /** Thumbnail URL */
  thumbnail: string;
}

/* ═══════════════════════════════════════════════════
   Storyboard System
   ═══════════════════════════════════════════════════ */

export interface StoryboardPanel {
  id: string;
  /** Panel order */
  index: number;
  /** Reference to scene */
  sceneId: string;
  /** Or inline scene data */
  scene?: AnimeScene;
  /** Thumbnail */
  thumbnail: string;
  /** Duration */
  duration: number;
  /** Dialogue summary */
  dialogue: string;
  /** Camera direction notes */
  cameraNotes: string;
  /** Notes */
  notes: string;
}

export interface Storyboard {
  id: string;
  name: string;
  panels: StoryboardPanel[];
}

/* ═══════════════════════════════════════════════════
   AI Video Generator
   ═══════════════════════════════════════════════════ */

export type AIVideoStyle =
  | "anime" | "cartoon" | "manga" | "chibi"
  | "realistic" | "cinematic" | "watercolor"
  | "pixel_art" | "cel_shaded" | "ghibli";

export type AIVideoStatus =
  | "idle" | "generating" | "processing" | "complete" | "failed";

export interface AIVideoRequest {
  id: string;
  prompt: string;
  style: AIVideoStyle;
  aspectRatio: "9:16" | "16:9" | "1:1";
  duration: number;
  /** Reference image URL */
  referenceImageUrl: string | null;
  /** Camera direction */
  cameraDirection: string;
  /** Character description */
  characterDescription: string;
  /** Environment description */
  environment: string;
  /** Action description */
  action: string;
  /** Lighting */
  lighting: string;
  /** Mood */
  mood: string;
}

export interface AIVideoResult {
  id: string;
  requestId: string;
  status: AIVideoStatus;
  /** Result video URL */
  videoUrl: string | null;
  /** Thumbnail */
  thumbnail: string;
  /** Duration of generated video */
  duration: number;
  /** Error message if failed */
  error: string | null;
  /** Progress 0-100 */
  progress: number;
}

export type AIVideoTierLimits = {
  dailyLimit: number;
  maxDuration: number;
};

export const AI_VIDEO_LIMITS: Record<"free" | "premium" | "premium_plus", AIVideoTierLimits> = {
  free: { dailyLimit: 2, maxDuration: 6 },
  premium: { dailyLimit: 4, maxDuration: 20 },
  premium_plus: { dailyLimit: 6, maxDuration: 50 },
};

/* ═══════════════════════════════════════════════════
   Anime Studio Root State
   ═══════════════════════════════════════════════════ */

export type AnimeStudioMode = "simple" | "pro";

export type AnimeStudioCategory =
  | "characters" | "pose" | "motion" | "camera"
  | "scene" | "storyboard" | "dialogue" | "text"
  | "effects" | "audio" | "ai" | "assets"
  | "animation" | "export" | "more";

export interface AnimeStudioState {
  /** All characters in the project */
  characters: CharacterDefinition[];
  /** All scenes */
  scenes: AnimeScene[];
  /** Current storyboard */
  storyboard: Storyboard | null;
  /** AI video history */
  aiVideoResults: AIVideoResult[];
  /** AI video generation count today */
  aiGenerationsUsed: number;
  /** Last generation reset date */
  aiGenerationResetDate: string;
  /** UI mode */
  mode: AnimeStudioMode;
  /** Current category selected */
  activeCategory: AnimeStudioCategory;
  /** Current sub-tool within category */
  activeTool: string | null;
}
