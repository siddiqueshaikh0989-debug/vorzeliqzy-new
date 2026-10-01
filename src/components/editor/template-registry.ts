/**
 * Vorzeliqzy Template Registry
 * ────────────────────────────
 * Real template definitions with media slots, timeline structures,
 * effects, transitions, text overlays, and audio references.
 */

import type { ClipKind, ClipAdjustments, ClipKeyframe } from "./editor-types";
import { getDefaultParams } from "./effect-registry";

/* ─── Media Slot Assignment ─── */

/** A user-assigned media source for a template slot */
export interface TemplateSlotAssignment {
  /** The source URL (blob URL or data URL) */
  srcUrl: string;
  /** Display label */
  label: string;
  /** MIME type */
  mimeType?: string | undefined;
  /** Thumbnail blob URL */
  thumbnailUrl?: string | undefined;
  /** Actual media duration in seconds */
  duration?: number | undefined;
  /** Natural dimensions */
  naturalWidth?: number | undefined;
  naturalHeight?: number | undefined;
}

/** Map of slot ID → assigned media */
export type TemplateSlotAssignments = Record<string, TemplateSlotAssignment>;

/* ─── Types ─── */

export interface TemplateMediaSlot {
  id: string;
  label: string;
  kind: "image" | "video";
  /** Duration in seconds if clip is used as-is */
  defaultDuration: number;
  /** Aspect ratio hint for the slot */
  aspectRatio: "16:9" | "9:16" | "1:1";
  /** Crop/fit mode */
  fitMode: "fill" | "fit" | "crop";
}

export interface TemplateTextSlot {
  id: string;
  label: string;
  defaultText: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: string;
  color: string;
  position: { x: number; y: number };
  startTime: number;
  duration: number;
}

export interface TemplateTimelineClip {
  label: string;
  kind: ClipKind;
  /** Duration in seconds */
  duration: number;
  /** Start time relative to timeline beginning */
  start: number;
  /** Media slot ID if this clip should receive user media */
  mediaSlotId?: string;
  /** Effect IDs from effect-registry to apply */
  effects?: string[];
  /** Effect parameters override */
  effectParams?: Record<string, Record<string, number | boolean | string>>;
  /** Applied filter name */
  filter?: string;
  /** Filter intensity 0-100 */
  filterIntensity?: number;
  /** Transition at clip start */
  transitionIn?: { type: string; duration: number; params?: Record<string, number> } | null;
  /** Adjustment overrides */
  adjustments?: Partial<ClipAdjustments>;
  /** Keyframes */
  keyframeData?: ClipKeyframe[];
  /** Volume for audio clips */
  volume?: number;
  /** Text content for text clips */
  textContent?: string;
  /** Opacity 0-100 */
  opacity?: number;
}

export interface TemplateDefinition {
  id: string;
  name: string;
  category: string;
  description: string;
  /** Duration display string */
  duration: string;
  /** Total duration in seconds */
  totalDuration: number;
  /** Number of media clips */
  clipCount: number;
  /** Number of media slots for user replacement */
  mediaSlotCount: number;
  /** Tags for search */
  tags: string[];
  /** Aspect ratio */
  aspectRatio: "16:9" | "9:16" | "1:1";
  /** Entitlement */
  entitlement: "free" | "premium" | "premium_plus";
  /** CSS gradient for visual thumbnail representation */
  thumbnailGradient: string;
  /** Unique icon characters for visual identity */
  icon: string;
  /** Media slots available for user replacement */
  mediaSlots: TemplateMediaSlot[];
  /** Text slots available for user editing */
  textSlots: TemplateTextSlot[];
  /** Timeline clip structure */
  timelineClips: TemplateTimelineClip[];
  /** Favorite state */
  favorite: boolean;
}

/* ─── Template Definitions ─── */

export const TEMPLATE_CATEGORIES = [
  "All",
  "Trending",
  "Cinematic",
  "Reels",
  "Shorts",
  "Vlog",
  "Gaming",
  "Travel",
  "Social",
  "Commercial",
  "Music Video",
  "Documentary",
  "Minimal",
] as const;

export const TEMPLATE_REGISTRY: TemplateDefinition[] = [
  // ═══ CINEMATIC ═══
  {
    id: "tpl_cinematic_travel",
    name: "Cinematic Travel",
    category: "Cinematic",
    description: "Smooth cinematic travel edit with golden hour grading and slow transitions",
    duration: "44s",
    totalDuration: 44,
    clipCount: 12,
    mediaSlotCount: 10,
    tags: ["cinematic", "travel", "smooth", "golden"],
    aspectRatio: "16:9",
    entitlement: "free",
    thumbnailGradient: "linear-gradient(135deg, oklch(0.45 0.12 72), oklch(0.35 0.10 140))",
    icon: "🎬",
    mediaSlots: [
      { id: "ms1", label: "Opening shot", kind: "video", defaultDuration: 5, aspectRatio: "16:9", fitMode: "fill" },
      { id: "ms2", label: "Street scene", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "ms3", label: "Detail shot", kind: "image", defaultDuration: 4, aspectRatio: "16:9", fitMode: "crop" },
      { id: "ms4", label: "Panorama", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "ms5", label: "Close-up", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "ms6", label: "Water/landscape", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "ms7", label: "B-roll", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "ms8", label: "Portrait", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "ms9", label: "Sunset", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "ms10", label: "Final shot", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
    ],
    textSlots: [
      { id: "ts1", label: "Title", defaultText: "Travel Stories", fontFamily: "Space Grotesk", fontSize: 42, fontWeight: "bold", color: "#ffffff", position: { x: 50, y: 40 }, startTime: 0, duration: 5 },
      { id: "ts2", label: "Subtitle", defaultText: "My Journey", fontFamily: "DM Sans", fontSize: 20, fontWeight: "normal", color: "rgba(255,255,255,0.7)", position: { x: 50, y: 55 }, startTime: 0.5, duration: 4 },
    ],
    timelineClips: [
      { label: "Opening shot", kind: "video", duration: 5, start: 0, mediaSlotId: "ms1", effects: ["golden_hour"], filterIntensity: 60, transitionIn: { type: "fade", duration: 0.5 }, opacity: 100 },
      { label: "Street scene", kind: "video", duration: 4, start: 5, mediaSlotId: "ms2", filter: "golden_hour", filterIntensity: 50, transitionIn: { type: "crossfade", duration: 0.5 } },
      { label: "Detail shot", kind: "video", duration: 4, start: 9, mediaSlotId: "ms3", effects: ["bloom"], transitionIn: { type: "dissolve", duration: 0.4 } },
      { label: "Panorama", kind: "video", duration: 3, start: 13, mediaSlotId: "ms4" },
      { label: "Overlay effect", kind: "overlay", duration: 3, start: 16, filter: "Blockbuster", filterIntensity: 70, opacity: 80 },
      { label: "Close-up", kind: "video", duration: 3, start: 19, mediaSlotId: "ms5" },
      { label: "Water/landscape", kind: "video", duration: 3, start: 22, mediaSlotId: "ms6" },
      { label: "B-roll", kind: "video", duration: 4, start: 25, mediaSlotId: "ms7", transitionIn: { type: "crossfade", duration: 0.5 } },
      { label: "Portrait", kind: "video", duration: 3, start: 29, mediaSlotId: "ms8" },
      { label: "Sunset", kind: "video", duration: 4, start: 32, mediaSlotId: "ms9", filter: "Teal & Orange", filterIntensity: 60 },
      { label: "Slow motion", kind: "video", duration: 4, start: 36, mediaSlotId: "ms10", effects: ["vignette"], transitionIn: { type: "fade", duration: 0.5 } },
      { label: "Final shot", kind: "video", duration: 4, start: 40 },
      { label: "Background music", kind: "audio", duration: 44, start: 0, volume: 60 },
      { label: "Travel Stories", kind: "text", duration: 5, start: 0, textContent: "Travel Stories" },
      { label: "Subtitle", kind: "text", duration: 4, start: 0.5, textContent: "My Journey" },
    ],
    favorite: false,
  },

  // ═══ SHORTS / REELS ═══
  {
    id: "tpl_quick_cuts",
    name: "Quick Cuts Reel",
    category: "Reels",
    description: "Fast-paced cuts with energetic transitions and beat-synced editing",
    duration: "10s",
    totalDuration: 10,
    clipCount: 8,
    mediaSlotCount: 6,
    tags: ["fast", "cuts", "energetic", "reels", "tiktok"],
    aspectRatio: "9:16",
    entitlement: "free",
    thumbnailGradient: "linear-gradient(135deg, oklch(0.50 0.15 350), oklch(0.40 0.12 20))",
    icon: "⚡",
    mediaSlots: [
      { id: "qs1", label: "Hook shot", kind: "video", defaultDuration: 1.5, aspectRatio: "9:16", fitMode: "fill" },
      { id: "qs2", label: "Reveal", kind: "video", defaultDuration: 1.5, aspectRatio: "9:16", fitMode: "fill" },
      { id: "qs3", label: "Action", kind: "video", defaultDuration: 1.5, aspectRatio: "9:16", fitMode: "fill" },
      { id: "qs4", label: "Detail", kind: "video", defaultDuration: 1.5, aspectRatio: "9:16", fitMode: "fill" },
      { id: "qs5", label: "Reaction", kind: "video", defaultDuration: 1.5, aspectRatio: "9:16", fitMode: "fill" },
      { id: "qs6", label: "End card", kind: "video", defaultDuration: 1.5, aspectRatio: "9:16", fitMode: "fill" },
    ],
    textSlots: [
      { id: "qs_t1", label: "Hook text", defaultText: "Wait for it...", fontFamily: "Space Grotesk", fontSize: 32, fontWeight: "bold", color: "#ffffff", position: { x: 50, y: 35 }, startTime: 0, duration: 1.5 },
    ],
    timelineClips: [
      { label: "Hook shot", kind: "video", duration: 1.5, start: 0, mediaSlotId: "qs1", transitionIn: { type: "flash", duration: 0.15 } },
      { label: "Reveal", kind: "video", duration: 1.5, start: 1.5, mediaSlotId: "qs2", transitionIn: { type: "slide_left", duration: 0.2 } },
      { label: "Action", kind: "video", duration: 1.5, start: 3, mediaSlotId: "qs3", transitionIn: { type: "flash", duration: 0.1 } },
      { label: "Detail", kind: "video", duration: 1.5, start: 4.5, mediaSlotId: "qs4", transitionIn: { type: "slide_right", duration: 0.2 } },
      { label: "Reaction", kind: "video", duration: 1.5, start: 6, mediaSlotId: "qs5", transitionIn: { type: "flash", duration: 0.1 } },
      { label: "End card", kind: "video", duration: 1.5, start: 7.5, mediaSlotId: "qs6", transitionIn: { type: "slide_up", duration: 0.2 } },
      { label: "Beat track", kind: "audio", duration: 10, start: 0, volume: 80 },
      { label: "Hook text", kind: "text", duration: 1.5, start: 0, textContent: "Wait for it..." },
    ],
    favorite: true,
  },

  // ═══ GAMING ═══
  {
    id: "tpl_gaming_montage",
    name: "Gaming Montage",
    category: "Gaming",
    description: "High-energy gaming montage with glitch effects and bold overlays",
    duration: "30s",
    totalDuration: 30,
    clipCount: 10,
    mediaSlotCount: 8,
    tags: ["gaming", "montage", "hype", "esports"],
    aspectRatio: "16:9",
    entitlement: "premium",
    thumbnailGradient: "linear-gradient(135deg, oklch(0.40 0.18 300), oklch(0.35 0.15 340))",
    icon: "🎮",
    mediaSlots: [
      { id: "gs1", label: "Gameplay intro", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "gs2", label: "Highlight 1", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "gs3", label: "Highlight 2", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "gs4", label: "Highlight 3", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "gs5", label: "Clutch moment", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "gs6", label: "Victory", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "gs7", label: "Montage reel", kind: "video", defaultDuration: 5, aspectRatio: "16:9", fitMode: "fill" },
      { id: "gs8", label: "Logo", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
    ],
    textSlots: [
      { id: "gs_t1", label: "Kill feed", defaultText: "TRIPLE KILL!", fontFamily: "Space Grotesk", fontSize: 36, fontWeight: "bold", color: "#ff4444", position: { x: 50, y: 30 }, startTime: 5, duration: 3 },
      { id: "gs_t2", label: "Score overlay", defaultText: "SCORE: 15,420", fontFamily: "DM Sans", fontSize: 18, fontWeight: "normal", color: "#ffffff", position: { x: 80, y: 15 }, startTime: 14, duration: 4 },
    ],
    timelineClips: [
      { label: "Gameplay intro", kind: "video", duration: 4, start: 0, mediaSlotId: "gs1", transitionIn: { type: "flash", duration: 0.2 } },
      { label: "Highlight 1", kind: "video", duration: 3, start: 4, mediaSlotId: "gs2", effects: ["rgb_split"], transitionIn: { type: "flash", duration: 0.15 } },
      { label: "Highlight 2", kind: "video", duration: 3, start: 7, mediaSlotId: "gs3", effects: ["digital_glitch"], transitionIn: { type: "glitch_trans", duration: 0.3 } },
      { label: "Highlight 3", kind: "video", duration: 3, start: 10, mediaSlotId: "gs4", transitionIn: { type: "flash", duration: 0.15 } },
      { label: "Clutch moment", kind: "video", duration: 4, start: 13, mediaSlotId: "gs5", filter: "Blockbuster", filterIntensity: 70 },
      { label: "Victory", kind: "video", duration: 4, start: 17, mediaSlotId: "gs6", effects: ["exposure_pulse"], transitionIn: { type: "flash", duration: 0.2 } },
      { label: "Highlight overlay", kind: "overlay", duration: 6, start: 4, opacity: 60 },
      { label: "Montage reel", kind: "video", duration: 5, start: 21, mediaSlotId: "gs7" },
      { label: "Music bed", kind: "audio", duration: 26, start: 0, volume: 75 },
      { label: "Sound FX", kind: "audio", duration: 3, start: 13, volume: 90 },
      { label: "Logo", kind: "video", duration: 3, start: 26, mediaSlotId: "gs8" },
      { label: "TRIPLE KILL!", kind: "text", duration: 3, start: 5, textContent: "TRIPLE KILL!" },
      { label: "Score", kind: "text", duration: 4, start: 14, textContent: "SCORE: 15,420" },
    ],
    favorite: false,
  },

  // ═══ VLOG ═══
  {
    id: "tpl_vlog_intro",
    name: "Vlog Intro",
    category: "Vlog",
    description: "Clean vlog intro with smooth transitions and warm color grading",
    duration: "16s",
    totalDuration: 16,
    clipCount: 5,
    mediaSlotCount: 4,
    tags: ["vlog", "intro", "clean", "lifestyle"],
    aspectRatio: "16:9",
    entitlement: "free",
    thumbnailGradient: "linear-gradient(135deg, oklch(0.50 0.08 72), oklch(0.40 0.06 100))",
    icon: "📺",
    mediaSlots: [
      { id: "vs1", label: "Logo reveal", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "vs2", label: "Greeting", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "vs3", label: "Topic intro", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "vs4", label: "B-roll", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
    ],
    textSlots: [
      { id: "vs_t1", label: "Welcome text", defaultText: "Welcome Back!", fontFamily: "Space Grotesk", fontSize: 38, fontWeight: "bold", color: "#ffffff", position: { x: 50, y: 45 }, startTime: 0, duration: 4 },
    ],
    timelineClips: [
      { label: "Logo reveal", kind: "video", duration: 3, start: 0, mediaSlotId: "vs1", transitionIn: { type: "fade", duration: 0.5 } },
      { label: "Greeting", kind: "video", duration: 4, start: 3, mediaSlotId: "vs2", filter: "golden_hour", filterIntensity: 40, transitionIn: { type: "crossfade", duration: 0.5 } },
      { label: "Topic intro", kind: "video", duration: 3, start: 7, mediaSlotId: "vs3", transitionIn: { type: "dissolve", duration: 0.4 } },
      { label: "B-roll", kind: "video", duration: 3, start: 10, mediaSlotId: "vs4" },
      { label: "Outro wave", kind: "video", duration: 3, start: 13 },
      { label: "Welcome Back!", kind: "text", duration: 4, start: 0, textContent: "Welcome Back!" },
      { label: "Background music", kind: "audio", duration: 16, start: 0, volume: 50 },
    ],
    favorite: false,
  },

  // ═══ SOCIAL / TIKTOK ═══
  {
    id: "tpl_tiktok_trend",
    name: "TikTok Trend",
    category: "Social",
    description: "Quick viral-style edit with bold text and punchy transitions",
    duration: "8s",
    totalDuration: 8,
    clipCount: 6,
    mediaSlotCount: 5,
    tags: ["tiktok", "trend", "viral", "social"],
    aspectRatio: "9:16",
    entitlement: "free",
    thumbnailGradient: "linear-gradient(135deg, oklch(0.55 0.16 350), oklch(0.45 0.14 20))",
    icon: "📱",
    mediaSlots: [
      { id: "tk1", label: "Hook", kind: "video", defaultDuration: 1.5, aspectRatio: "9:16", fitMode: "fill" },
      { id: "tk2", label: "Main content", kind: "video", defaultDuration: 2, aspectRatio: "9:16", fitMode: "fill" },
      { id: "tk3", label: "Reaction", kind: "video", defaultDuration: 1.5, aspectRatio: "9:16", fitMode: "fill" },
      { id: "tk4", label: "Payoff", kind: "video", defaultDuration: 1.5, aspectRatio: "9:16", fitMode: "fill" },
      { id: "tk5", label: "End card", kind: "video", defaultDuration: 1, aspectRatio: "9:16", fitMode: "fill" },
    ],
    textSlots: [
      { id: "tk_t1", label: "Caption", defaultText: "POV: You discovered this", fontFamily: "Space Grotesk", fontSize: 28, fontWeight: "bold", color: "#ffffff", position: { x: 50, y: 30 }, startTime: 0, duration: 2 },
    ],
    timelineClips: [
      { label: "Hook", kind: "video", duration: 1.5, start: 0, mediaSlotId: "tk1", transitionIn: { type: "flash", duration: 0.1 } },
      { label: "Main content", kind: "video", duration: 2, start: 1.5, mediaSlotId: "tk2", transitionIn: { type: "slide_left", duration: 0.2 } },
      { label: "Reaction", kind: "video", duration: 1.5, start: 3.5, mediaSlotId: "tk3", effects: ["vignette"] },
      { label: "Payoff", kind: "video", duration: 1.5, start: 5, mediaSlotId: "tk4", transitionIn: { type: "flash", duration: 0.15 } },
      { label: "End card", kind: "video", duration: 1, start: 6.5, mediaSlotId: "tk5" },
      { label: "Trending audio", kind: "audio", duration: 8, start: 0, volume: 85 },
      { label: "Caption", kind: "text", duration: 2, start: 0, textContent: "POV: You discovered this" },
    ],
    favorite: false,
  },

  // ═══ TRAVEL ═══
  {
    id: "tpl_travel_montage",
    name: "Travel Montage",
    category: "Travel",
    description: "Adventure travel montage with warm tones and smooth pacing",
    duration: "50s",
    totalDuration: 50,
    clipCount: 14,
    mediaSlotCount: 10,
    tags: ["travel", "montage", "adventure", "cinematic"],
    aspectRatio: "16:9",
    entitlement: "free",
    thumbnailGradient: "linear-gradient(135deg, oklch(0.45 0.10 160), oklch(0.38 0.08 200))",
    icon: "✈️",
    mediaSlots: [
      { id: "tm1", label: "Departure", kind: "video", defaultDuration: 5, aspectRatio: "16:9", fitMode: "fill" },
      { id: "tm2", label: "Landscape", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "tm3", label: "City scene", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "tm4", label: "Food/culture", kind: "image", defaultDuration: 3, aspectRatio: "16:9", fitMode: "crop" },
      { id: "tm5", label: "Nature", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "tm6", label: "Activity", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "tm7", label: "Sunset", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "tm8", label: "People", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "tm9", label: "Night shot", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "tm10", label: "Final", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
    ],
    textSlots: [
      { id: "tm_t1", label: "Destination", defaultText: "DESTINATION", fontFamily: "Space Grotesk", fontSize: 48, fontWeight: "bold", color: "#ffffff", position: { x: 50, y: 40 }, startTime: 0, duration: 5 },
    ],
    timelineClips: [
      { label: "Departure", kind: "video", duration: 5, start: 0, mediaSlotId: "tm1", transitionIn: { type: "fade", duration: 0.6 }, effects: ["golden_hour"] },
      { label: "Landscape", kind: "video", duration: 4, start: 5, mediaSlotId: "tm2", transitionIn: { type: "crossfade", duration: 0.5 } },
      { label: "City scene", kind: "video", duration: 4, start: 9, mediaSlotId: "tm3" },
      { label: "Food/culture", kind: "video", duration: 3, start: 13, mediaSlotId: "tm4" },
      { label: "Nature", kind: "video", duration: 4, start: 16, mediaSlotId: "tm5", filter: "Teal & Orange", filterIntensity: 40 },
      { label: "Activity", kind: "video", duration: 4, start: 20, mediaSlotId: "tm6", transitionIn: { type: "crossfade", duration: 0.4 } },
      { label: "Sunset", kind: "video", duration: 3, start: 24, mediaSlotId: "tm7", filter: "golden_hour", filterIntensity: 70 },
      { label: "People", kind: "video", duration: 3, start: 27, mediaSlotId: "tm8" },
      { label: "Night shot", kind: "video", duration: 3, start: 30, mediaSlotId: "tm9", filter: "cold_tone", filterIntensity: 50 },
      { label: "Final", kind: "video", duration: 3, start: 33, mediaSlotId: "tm10", transitionIn: { type: "fade", duration: 0.5 } },
      { label: "BGM", kind: "audio", duration: 36, start: 0, volume: 55 },
      { label: "DESTINATION", kind: "text", duration: 5, start: 0, textContent: "DESTINATION" },
    ],
    favorite: false,
  },

  // ═══ COMMERCIAL ═══
  {
    id: "tpl_product_showcase",
    name: "Product Showcase",
    category: "Commercial",
    description: "Professional product reveal with clean styling and elegant transitions",
    duration: "25s",
    totalDuration: 25,
    clipCount: 8,
    mediaSlotCount: 5,
    tags: ["product", "clean", "professional", "commercial", "business"],
    aspectRatio: "16:9",
    entitlement: "premium",
    thumbnailGradient: "linear-gradient(135deg, oklch(0.40 0.06 200), oklch(0.32 0.04 240))",
    icon: "📦",
    mediaSlots: [
      { id: "ps1", label: "Product hero", kind: "image", defaultDuration: 5, aspectRatio: "16:9", fitMode: "fit" },
      { id: "ps2", label: "Detail shot", kind: "image", defaultDuration: 4, aspectRatio: "16:9", fitMode: "crop" },
      { id: "ps3", label: "In-use shot", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "ps4", label: "Lifestyle", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "ps5", label: "CTA shot", kind: "image", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fit" },
    ],
    textSlots: [
      { id: "ps_t1", label: "Product name", defaultText: "PRODUCT NAME", fontFamily: "Space Grotesk", fontSize: 40, fontWeight: "bold", color: "#ffffff", position: { x: 50, y: 40 }, startTime: 0, duration: 5 },
      { id: "ps_t2", label: "Tagline", defaultText: "Your tagline here", fontFamily: "DM Sans", fontSize: 20, fontWeight: "normal", color: "rgba(255,255,255,0.7)", position: { x: 50, y: 55 }, startTime: 20, duration: 4 },
    ],
    timelineClips: [
      { label: "Product hero", kind: "video", duration: 5, start: 0, mediaSlotId: "ps1", transitionIn: { type: "fade", duration: 0.8 }, effects: ["bloom"] },
      { label: "Detail shot", kind: "video", duration: 4, start: 5, mediaSlotId: "ps2", transitionIn: { type: "crossfade", duration: 0.5 } },
      { label: "In-use shot", kind: "video", duration: 4, start: 9, mediaSlotId: "ps3" },
      { label: "Lifestyle", kind: "video", duration: 4, start: 13, mediaSlotId: "ps4", filter: "Blockbuster", filterIntensity: 30 },
      { label: "CTA shot", kind: "video", duration: 4, start: 17, mediaSlotId: "ps5", transitionIn: { type: "crossfade", duration: 0.5 } },
      { label: "End card", kind: "video", duration: 4, start: 21 },
      { label: "Background music", kind: "audio", duration: 25, start: 0, volume: 45 },
      { label: "PRODUCT NAME", kind: "text", duration: 5, start: 0, textContent: "PRODUCT NAME" },
      { label: "Tagline", kind: "text", duration: 4, start: 20, textContent: "Your tagline here" },
    ],
    favorite: false,
  },

  // ═══ MUSIC VIDEO ═══
  {
    id: "tpl_music_flow",
    name: "Music Video Flow",
    category: "Music Video",
    description: "Creative music video edit with synced transitions and dramatic effects",
    duration: "40s",
    totalDuration: 40,
    clipCount: 15,
    mediaSlotCount: 12,
    tags: ["music", "flow", "creative", "concert", "performance"],
    aspectRatio: "16:9",
    entitlement: "premium",
    thumbnailGradient: "linear-gradient(135deg, oklch(0.45 0.14 320), oklch(0.38 0.10 280))",
    icon: "🎵",
    mediaSlots: [
      { id: "mv1", label: "Opening", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "mv2", label: "Verse 1", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "mv3", label: "Verse 2", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "mv4", label: "Chorus 1", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "mv5", label: "Bridge", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "mv6", label: "Chorus 2", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "mv7", label: "Solo", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "mv8", label: "Outro", kind: "video", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "mv9", label: "BTS 1", kind: "video", defaultDuration: 2, aspectRatio: "16:9", fitMode: "fill" },
      { id: "mv10", label: "BTS 2", kind: "video", defaultDuration: 2, aspectRatio: "16:9", fitMode: "fill" },
      { id: "mv11", label: "Effects shot", kind: "video", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
      { id: "mv12", label: "Final frame", kind: "image", defaultDuration: 3, aspectRatio: "16:9", fitMode: "fill" },
    ],
    textSlots: [],
    timelineClips: [
      { label: "Opening", kind: "video", duration: 3, start: 0, mediaSlotId: "mv1", transitionIn: { type: "fade", duration: 0.5 } },
      { label: "Verse 1", kind: "video", duration: 3, start: 3, mediaSlotId: "mv2", transitionIn: { type: "crossfade", duration: 0.4 } },
      { label: "Verse 2", kind: "video", duration: 3, start: 6, mediaSlotId: "mv3" },
      { label: "Chorus 1", kind: "video", duration: 4, start: 9, mediaSlotId: "mv4", effects: ["80s_neon"], transitionIn: { type: "flash", duration: 0.2 } },
      { label: "Bridge", kind: "video", duration: 3, start: 13, mediaSlotId: "mv5", filter: "cold_tone", filterIntensity: 50 },
      { label: "Chorus 2", kind: "video", duration: 4, start: 16, mediaSlotId: "mv6", effects: ["digital_glitch"], transitionIn: { type: "flash", duration: 0.15 } },
      { label: "Solo", kind: "video", duration: 3, start: 20, mediaSlotId: "mv7" },
      { label: "Outro", kind: "video", duration: 4, start: 23, mediaSlotId: "mv8", transitionIn: { type: "fade", duration: 0.8 } },
      { label: "Music track", kind: "audio", duration: 27, start: 0, volume: 85 },
    ],
    favorite: true,
  },

  // ═══ MINIMAL ═══
  {
    id: "tpl_minimal_slides",
    name: "Minimal Slideshow",
    category: "Minimal",
    description: "Clean minimal slideshow with smooth fades and elegant typography",
    duration: "30s",
    totalDuration: 30,
    clipCount: 8,
    mediaSlotCount: 8,
    tags: ["minimal", "slideshow", "clean", "elegant", "photo"],
    aspectRatio: "16:9",
    entitlement: "free",
    thumbnailGradient: "linear-gradient(135deg, oklch(0.40 0.03 260), oklch(0.30 0.02 260))",
    icon: "◻️",
    mediaSlots: [
      { id: "sl1", label: "Image 1", kind: "image", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "sl2", label: "Image 2", kind: "image", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "sl3", label: "Image 3", kind: "image", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "sl4", label: "Image 4", kind: "image", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "sl5", label: "Image 5", kind: "image", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "sl6", label: "Image 6", kind: "image", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "sl7", label: "Image 7", kind: "image", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
      { id: "sl8", label: "Image 8", kind: "image", defaultDuration: 4, aspectRatio: "16:9", fitMode: "fill" },
    ],
    textSlots: [],
    timelineClips: [
      { label: "Image 1", kind: "video", duration: 4, start: 0, mediaSlotId: "sl1", transitionIn: { type: "fade", duration: 0.8 } },
      { label: "Image 2", kind: "video", duration: 4, start: 4, mediaSlotId: "sl2", transitionIn: { type: "crossfade", duration: 0.6 } },
      { label: "Image 3", kind: "video", duration: 4, start: 8, mediaSlotId: "sl3", transitionIn: { type: "crossfade", duration: 0.6 } },
      { label: "Image 4", kind: "video", duration: 4, start: 12, mediaSlotId: "sl4", transitionIn: { type: "crossfade", duration: 0.6 } },
      { label: "Image 5", kind: "video", duration: 4, start: 16, mediaSlotId: "sl5", transitionIn: { type: "crossfade", duration: 0.6 } },
      { label: "Image 6", kind: "video", duration: 4, start: 20, mediaSlotId: "sl6", transitionIn: { type: "crossfade", duration: 0.6 } },
      { label: "Image 7", kind: "video", duration: 4, start: 24, mediaSlotId: "sl7", transitionIn: { type: "crossfade", duration: 0.6 } },
      { label: "Image 8", kind: "video", duration: 4, start: 28, mediaSlotId: "sl8", transitionIn: { type: "fade", duration: 0.8 } },
      { label: "Ambient music", kind: "audio", duration: 32, start: 0, volume: 40 },
    ],
    favorite: false,
  },
];

/* ─── Public API ─── */

export function getTemplate(id: string): TemplateDefinition | undefined {
  return TEMPLATE_REGISTRY.find((t) => t.id === id);
}

export function getTemplatesByCategory(category: string): TemplateDefinition[] {
  if (category === "All") return TEMPLATE_REGISTRY;
  return TEMPLATE_REGISTRY.filter((t) => t.category === category);
}

export function searchTemplates(query: string): TemplateDefinition[] {
  const q = query.toLowerCase();
  return TEMPLATE_REGISTRY.filter(
    (t) =>
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.tags.some((tag) => tag.includes(q))
  );
}

/** Convert template definition into a saved effect-registry-compatible params object */
export function getTemplateEffectParams(effectId: string, overrides?: Record<string, number | boolean | string>): Record<string, number | boolean | string> {
  const defaults = getDefaultParams(effectId);
  return { ...defaults, ...overrides };
}
