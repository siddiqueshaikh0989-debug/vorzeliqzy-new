import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import {
  X,
  Scissors,
  Music,
  Type,
  Sparkles,
  Layers,
  Grid3X3,
  Crown,
  Users,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  Crop,
  Gauge,
  Rewind,
  Snowflake,
  MoveRight,
  CopyPlus,
  Trash2,
  SlidersHorizontal,
  Diamond,
  Shapes,
  BookOpen,
  Palette,
  Wand2,
  Captions,
  LayoutTemplate,
  Mic,
  Mic2,
  Music4,
  Waves,
  Aperture,
  Film,
  Blend,
  ChevronLeft,
  BarChart3,
  Target,
  Columns2,
  Box,
  Image as ImageIcon,
  Sun,
  Circle,
  Focus,
  Zap,
  Clock,
  Undo2,
  Redo2,
  ArrowLeft,
  Camera,
  Download,
  Save,
  Settings,
  Keyboard,
  Cpu,
  Eye,
  MousePointer2,
  Link as LinkIcon,
  Thermometer,
  Ruler,
  Magnet,
  Expand,
  Globe,
  Hash,
  Magnet as MagnetIcon2,
  Pipette,
  Repeat,
  Timer,
  Hand,
  FlipHorizontal,
  FlipVertical,
  RotateCw,
  Maximize,
  Minimize,
  MoveHorizontal,
  MoveVertical,
  Percent,
  Anchor,
  FileText,
  Copy,
  ClipboardPaste,
  Layers as LayersIcon,
  Film as FilmIcon,
  Wand,
  Sparkle,
  Lightbulb,
  Contrast,
  Droplets,
  ImagePlus,
  Square,
  CircleDot,
  Hexagon,
  Star,
  Heart,
  Triangle,
} from "lucide-react";
import { useEditor, type ToolPanel, type Clip } from "./EditorContext";
import { getPanel } from "./feature-registry";
import { usePremiumGate } from "@/components/premium/usePremiumGate";
import { PreviewCompositor } from "./PreviewCompositor";
import { Timeline } from "./Timeline";

/* ═══════════════════════════════════════════════════════════════ */
/* ═══ Category definitions ═════════════════════════════════════ */
/* ═══════════════════════════════════════════════════════════════ */

interface NavCategory {
  id: string;
  label: string;
  icon: typeof Scissors;
  panel: ToolPanel | null;
}

const NAV_CATEGORIES: NavCategory[] = [
  { id: "edit", label: "Edit", icon: Scissors, panel: null },
  { id: "audio", label: "Audio", icon: Music, panel: null },
  { id: "text", label: "Text", icon: Type, panel: null },
  { id: "effects", label: "Effects", icon: Sparkles, panel: null },
  { id: "filters", label: "Filters", icon: Palette, panel: null },
  { id: "adjust", label: "Adjust", icon: SlidersHorizontal, panel: null },
  { id: "animation", label: "Animation", icon: MoveRight, panel: null },
  { id: "transitions", label: "Transitions", icon: Blend, panel: null },
  { id: "overlay", label: "Overlay", icon: Layers, panel: null },
  { id: "stickers", label: "Stickers", icon: Sparkles, panel: null },
  { id: "captions", label: "Captions", icon: Captions, panel: null },
  { id: "mask", label: "Mask", icon: Shapes, panel: null },
  { id: "keyframes", label: "Keyframes", icon: Diamond, panel: null },
  { id: "speed", label: "Speed", icon: Gauge, panel: null },
  { id: "color", label: "Color", icon: Sun, panel: null },
  { id: "canvas", label: "Canvas", icon: Box, panel: null },
  { id: "background", label: "Background", icon: Globe, panel: null },
  { id: "retouch", label: "Retouch", icon: Target, panel: null },
  { id: "ai", label: "AI", icon: Wand2, panel: null },
  { id: "templates", label: "Templates", icon: LayoutTemplate, panel: null },
  { id: "more", label: "More", icon: Grid3X3, panel: null },
];

/* ═══ Tool definitions per category ═══ */

interface ToolItem {
  label: string;
  panel?: ToolPanel;
  icon: typeof Scissors;
  ai?: boolean;
  pro?: boolean;
  /** "free" | "premium" | "premium_plus" — matches feature-registry entitlements */
  tier?: "free" | "premium" | "premium_plus";
  action?: string;
}

/* ─── Edit ─── */
const EDIT_TOOLS: ToolItem[] = [
  // Core clip actions
  { label: "Split", icon: Scissors, action: "split" },
  { label: "Trim", icon: Crop, action: "trim" },
  { label: "Duplicate", icon: CopyPlus, action: "duplicate" },
  { label: "Delete", icon: Trash2, action: "delete" },
  { label: "Replace", icon: RotateCcw, action: "replace" },
  { label: "Copy", icon: Copy, action: "copy" },
  { label: "Paste", icon: ClipboardPaste, action: "paste" },
  // Time
  { label: "Freeze", icon: Snowflake, action: "freeze" },
  { label: "Reverse", icon: Rewind, action: "reverse" },
  { label: "Hold", icon: Clock, action: "freeze" },
  // Geometry & Transform
  { label: "Transform", icon: MoveRight, panel: "transform" },
  { label: "Keyframes", icon: Diamond, panel: "keyframe-editor" },
  { label: "Mask", icon: Shapes, panel: "mask" },
  { label: "Blend", icon: Blend, panel: "blend-modes" },
  { label: "Crop", icon: Crop, panel: "aspect-converter" },
  { label: "Flip H", icon: FlipHorizontal, panel: "transform" },
  { label: "Flip V", icon: FlipVertical, panel: "transform" },
  { label: "Rotate", icon: RotateCw, panel: "transform" },
  // Pro
  { label: "Compound", icon: Layers, panel: "compound-clips", tier: "premium" },
  { label: "Motion Track", icon: Target, panel: "motion-tracking", tier: "premium" },
  { label: "Stabilize", icon: Waves, panel: "stabilize", tier: "premium" },
  // AI
  { label: "Smart Cut", icon: Scissors, panel: "smart-cut", ai: true },
  { label: "Edit Check", icon: Eye, panel: "edit-check", ai: true },
  { label: "Auto Edit", icon: Wand2, panel: "auto-edit", ai: true },
  { label: "Quick Edit", icon: Zap, panel: "quick-edit", ai: true },
];

/* ─── Audio ─── */
const AUDIO_TOOLS: ToolItem[] = [
  { label: "Music", icon: Music4, panel: "music-library" },
  { label: "SFX", icon: Music, panel: "music-library" },
  { label: "Voiceover", icon: Mic, panel: "voice-recorder" },
  { label: "Volume", icon: Volume2, panel: "audio-controls" },
  { label: "Fade", icon: Waves, panel: "audio-controls" },
  { label: "EQ", icon: BarChart3, panel: "audio-controls" },
  { label: "Compressor", icon: SlidersHorizontal, panel: "audio-controls" },
  { label: "Pan", icon: Circle, panel: "audio-controls" },
  { label: "Ducking", icon: Volume2, panel: "audio-controls" },
  { label: "Mute", icon: Volume2, panel: "audio-controls" },
  { label: "Extract", icon: Music, panel: "audio-controls" },
  { label: "Beat Sync", icon: Music, panel: "beat-workflow" },
  { label: "Mixer", icon: BarChart3, panel: "audio-mixer" },
  { label: "Visualizer", icon: Waves, panel: "audio-viz" },
  { label: "Markers", icon: Target, panel: "audio-controls" },
  // Pro
  { label: "Noise Reduct.", icon: Mic2, panel: "audio-controls", tier: "premium" },
  { label: "Voice Enhance", icon: Mic, panel: "audio-controls", tier: "premium" },
  { label: "Voice Changer", icon: Mic2, panel: "voice-changer", tier: "premium" },
  { label: "Enhance", icon: Sparkles, panel: "video-enhance", tier: "premium" },
  // AI
  { label: "AI Audio", icon: Wand2, panel: "ai-mix-engineer", ai: true, tier: "premium_plus" },
  { label: "AI Sound", icon: Sparkles, panel: "ai-sound-designer", ai: true, tier: "premium_plus" },
  { label: "AI Score", icon: Music, panel: "ai-score-director", ai: true, tier: "premium_plus" },
];

/* ─── Text ─── */
const TEXT_TOOLS: ToolItem[] = [
  { label: "Add Text", icon: Type, panel: "text-editor" },
  { label: "Fonts", icon: BookOpen, panel: "font-manager" },
  { label: "Style", icon: Type, panel: "text-editor" },
  { label: "Color", icon: Palette, panel: "text-editor" },
  { label: "Stroke", icon: Shapes, panel: "text-editor" },
  { label: "Shadow", icon: Sun, panel: "text-editor" },
  { label: "Spacing", icon: Hash, panel: "text-editor" },
  { label: "Align", icon: Grid3X3, panel: "text-editor" },
  { label: "Background", icon: Square, panel: "text-editor" },
  { label: "Opacity", icon: Eye, panel: "text-editor" },
  { label: "Animation", icon: MoveRight, panel: "animation" },
  { label: "Type-on", icon: Type, panel: "text-editor" },
  { label: "Bubble", icon: Shapes, panel: "text-editor" },
  { label: "Presets", icon: LayoutTemplate, panel: "text-editor" },
  // Pro
  { label: "3D Text", icon: Box, panel: "text-3d", tier: "premium_plus" },
  { label: "Title Designer", icon: Sparkles, panel: "adv-title-designer", tier: "premium" },
  { label: "Motion GFX", icon: Layers, panel: "motion-graphics" },
  { label: "Teleprompter", icon: FileText, panel: "teleprompter" },
  // AI
  { label: "Auto Captions", icon: Captions, panel: "captions", ai: true },
  { label: "Translator", icon: Globe, panel: "subtitle-translator", ai: true },
  { label: "TTS", icon: Mic, panel: "voice-changer", ai: true },
];

/* ─── Effects ─── */
const EFFECTS_TOOLS: ToolItem[] = [
  { label: "All Effects", icon: Sparkles, panel: "effects" },
  { label: "Blur", icon: Focus, panel: "effects" },
  { label: "Sharpen", icon: Target, panel: "video-enhance" },
  { label: "Glow", icon: Sun, panel: "effects" },
  { label: "Grain", icon: Circle, panel: "effects" },
  { label: "Noise", icon: Waves, panel: "effects" },
  { label: "Glitch", icon: Zap, panel: "effects" },
  { label: "RGB Split", icon: Layers, panel: "effects" },
  { label: "Distortion", icon: Waves, panel: "effects" },
  { label: "Shake", icon: MoveRight, panel: "effects" },
  { label: "Zoom FX", icon: Focus, panel: "effects" },
  { label: "Motion", icon: MoveRight, panel: "effects" },
  { label: "Light Leak", icon: Sun, panel: "effects" },
  { label: "Lens", icon: Circle, panel: "effects" },
  { label: "Vignette", icon: Circle, panel: "effects" },
  { label: "Film", icon: Film, panel: "effects" },
  { label: "Retro", icon: Camera, panel: "effects" },
  { label: "Cinematic", icon: Film, panel: "effects" },
  // Pro
  { label: "VFX Stack", icon: Layers, panel: "vfx-stack", tier: "premium_plus" },
  { label: "Particles", icon: Sparkles, panel: "advanced-particles", tier: "premium_plus" },
  { label: "Preview", icon: Eye, panel: "effects-preview" },
  // AI
  { label: "Cutout", icon: Scissors, panel: "cutout", ai: true },
  { label: "Chroma Key", icon: Aperture, panel: "chroma-key" },
  { label: "AI Effects", icon: Wand2, panel: "ai-command-center", ai: true },
  { label: "Presets", icon: LayoutTemplate, panel: "presets" },
];

/* ─── Filters ─── */
const FILTERS_TOOLS: ToolItem[] = [
  { label: "Gallery", icon: Palette, panel: "filters" },
  { label: "Cinematic", icon: Film, panel: "filters" },
  { label: "Portrait", icon: Target, panel: "filters" },
  { label: "Vintage", icon: Camera, panel: "filters" },
  { label: "B&W", icon: Eye, panel: "filters" },
  { label: "HDR", icon: Sun, panel: "filters" },
  { label: "Warm", icon: Sun, panel: "filters" },
  { label: "Cool", icon: Circle, panel: "filters" },
  { label: "Custom", icon: SlidersHorizontal, panel: "filters" },
  { label: "Intensity", icon: Gauge, panel: "filters" },
  { label: "Before/After", icon: Undo2, panel: "before-after" },
  // Pro
  { label: "LUTs", icon: LayoutTemplate, panel: "filters", tier: "premium" },
  { label: "Color Match", icon: Pipette, panel: "adjust", tier: "premium" },
  // AI
  {
    label: "Style DNA",
    icon: Sparkles,
    panel: "ai-style-profiles",
    ai: true,
    tier: "premium_plus",
  },
];

/* ─── Adjust ─── */
const ADJUST_TOOLS: ToolItem[] = [
  { label: "Brightness", icon: Sun, panel: "adjust" },
  { label: "Contrast", icon: Contrast, panel: "adjust" },
  { label: "Exposure", icon: Sun, panel: "adjust" },
  { label: "Saturation", icon: Palette, panel: "adjust" },
  { label: "Vibrance", icon: Sparkles, panel: "adjust" },
  { label: "Temperature", icon: Thermometer as typeof Scissors, panel: "adjust" },
  { label: "Tint", icon: Droplets, panel: "adjust" },
  { label: "Highlights", icon: Sun, panel: "adjust" },
  { label: "Shadows", icon: Circle, panel: "adjust" },
  { label: "Fade", icon: Waves, panel: "adjust" },
  { label: "Sharpen", icon: Focus, panel: "video-enhance" },
  { label: "Vignette", icon: Circle, panel: "adjust" },
  { label: "Clarity", icon: Eye, panel: "adjust" },
  { label: "Grain", icon: Circle, panel: "adjust" },
  { label: "Grain", icon: Circle, panel: "adjust" },
  // Pro
  { label: "Curves", icon: BarChart3, panel: "curves", tier: "premium" },
  { label: "Color Wheels", icon: Palette, panel: "curves", tier: "premium" },
  { label: "HSL", icon: Droplets, panel: "adjust", tier: "premium" },
  { label: "Scopes", icon: BarChart3, panel: "video-scopes", tier: "premium" },
  { label: "Adj. Layer", icon: Layers, panel: "adj-layer" },
  { label: "Enhance", icon: Sparkles, panel: "video-enhance", tier: "premium" },
  { label: "Restoration", icon: RotateCcw, panel: "video-restoration", tier: "premium" },
];

/* ─── Animation ─── */
const ANIMATION_TOOLS: ToolItem[] = [
  { label: "In", icon: ChevronLeft, panel: "animation" },
  { label: "Out", icon: MoveRight, panel: "animation" },
  { label: "Combo", icon: Sparkles, panel: "animation" },
  { label: "Keyframes", icon: Diamond, panel: "keyframe-editor" },
  { label: "Presets", icon: LayoutTemplate, panel: "motion-presets" },
  { label: "Easing", icon: BarChart3, panel: "motion-presets" },
  { label: "Camera", icon: Camera, panel: "animation" },
  // Pro
  { label: "Motion Path", icon: Target, panel: "motion-graph", tier: "premium" },
  { label: "Graph Editor", icon: BarChart3, panel: "motion-graph", tier: "premium" },
  { label: "Motion Track", icon: Target, panel: "motion-tracking", tier: "premium" },
  { label: "Motion GFX", icon: Layers, panel: "motion-graphics" },
  { label: "Adv. GFX", icon: Sparkles, panel: "adv-motion-graphics", tier: "premium" },
  // AI
  { label: "Beat Sync", icon: Music, panel: "beat-workflow", ai: true },
  {
    label: "AI Animation",
    icon: Wand2,
    panel: "ai-command-center",
    ai: true,
    tier: "premium_plus",
  },
];

/* ─── Transitions ─── */
const TRANSITIONS_TOOLS: ToolItem[] = [
  { label: "All", icon: Blend, panel: "transitions" },
  { label: "Fade", icon: Blend, panel: "transitions" },
  { label: "Dissolve", icon: Blend, panel: "transitions" },
  { label: "Flash", icon: Zap, panel: "transitions" },
  { label: "Blur", icon: Focus, panel: "transitions" },
  { label: "Zoom", icon: Focus, panel: "transitions" },
  { label: "Slide", icon: MoveRight, panel: "transitions" },
  { label: "Push", icon: MoveHorizontal, panel: "transitions" },
  { label: "Spin", icon: RotateCcw, panel: "transitions" },
  { label: "Wipe", icon: Maximize, panel: "transitions" },
  { label: "Camera", icon: Camera, panel: "transitions" },
  { label: "3D", icon: Box, panel: "transitions" },
  { label: "Cinematic", icon: Film, panel: "transitions" },
  { label: "Mask", icon: Shapes, panel: "transitions" },
  // AI
  { label: "Smart Cut", icon: Scissors, panel: "smart-cut", ai: true },
];

/* ─── Overlay ─── */
const OVERLAY_TOOLS: ToolItem[] = [
  { label: "Overlay", icon: Layers, panel: "overlay-tool" },
  { label: "Photo", icon: ImageIcon, panel: "overlay-tool" },
  { label: "Blend Modes", icon: Blend, panel: "blend-modes" },
  { label: "Opacity", icon: Eye, panel: "overlay-tool" },
  { label: "Shapes", icon: Square, panel: "stickers" },
  { label: "Stickers", icon: Sparkles, panel: "stickers" },
  { label: "Transform", icon: MoveRight, panel: "transform" },
  { label: "Mask", icon: Shapes, panel: "mask" },
  // Pro
  { label: "Compositing", icon: Layers, panel: "compositing", tier: "premium" },
  { label: "Chroma Key", icon: Aperture, panel: "chroma-key" },
  { label: "Frame Border", icon: Box, panel: "frame-border" },
  { label: "Layer Parent", icon: Layers, panel: "layer-parenting", tier: "premium" },
  // AI
  { label: "AI Mask", icon: Shapes, panel: "cutout", ai: true },
  { label: "AI BG Remove", icon: Scissors, panel: "cutout", ai: true },
];

/* ─── Stickers ─── */
const STICKERS_TOOLS: ToolItem[] = [
  { label: "Stickers", icon: Sparkles, panel: "stickers" },
  { label: "Images", icon: ImageIcon, panel: "media-bin" },
  { label: "Drawing", icon: Scissors, panel: "drawing" },
  { label: "Collage", icon: Grid3X3, panel: "collage" },
  { label: "GIFs", icon: Film, panel: "stickers" },
  { label: "Shapes", icon: Square, panel: "stickers" },
  { label: "Brand Kit", icon: Sparkles, panel: "brand-kit" },
  { label: "Thumbnail", icon: ImageIcon, panel: "thumbnail-maker" },
];

/* ─── Captions ─── */
const CAPTIONS_TOOLS: ToolItem[] = [
  { label: "Auto", icon: Captions, panel: "captions", ai: true },
  { label: "Manual", icon: Type, panel: "captions" },
  { label: "Timing", icon: Clock, panel: "captions" },
  { label: "Style", icon: Type, panel: "captions" },
  { label: "Position", icon: MoveVertical, panel: "captions" },
  { label: "Animation", icon: MoveRight, panel: "animation" },
  { label: "Translator", icon: Globe, panel: "subtitle-translator", ai: true },
  { label: "3D Text", icon: Box, panel: "text-3d", tier: "premium_plus" },
];

/* ─── Mask ─── */
const MASK_TOOLS: ToolItem[] = [
  { label: "Rectangle", icon: Square, panel: "mask" },
  { label: "Circle", icon: CircleDot, panel: "mask" },
  { label: "Freeform", icon: Shapes, panel: "mask" },
  { label: "Feather", icon: Circle, panel: "mask" },
  { label: "Invert", icon: RotateCcw, panel: "mask" },
  { label: "Chroma Key", icon: Aperture, panel: "chroma-key" },
  { label: "Cutout", icon: Scissors, panel: "cutout" },
  // Pro
  { label: "Track", icon: Target, panel: "motion-tracking", tier: "premium" },
  { label: "Layer Parent", icon: Layers, panel: "layer-parenting", tier: "premium" },
  { label: "Compositing", icon: Layers, panel: "compositing", tier: "premium" },
];

/* ─── Keyframes ─── */
const KEYFRAMES_TOOLS: ToolItem[] = [
  { label: "Editor", icon: Diamond, panel: "keyframe-editor" },
  { label: "Position", icon: MousePointer2, panel: "keyframe-editor" },
  { label: "Scale", icon: Maximize, panel: "keyframe-editor" },
  { label: "Rotation", icon: RotateCcw, panel: "keyframe-editor" },
  { label: "Opacity", icon: Eye, panel: "keyframe-editor" },
  { label: "Volume", icon: Volume2, panel: "keyframe-editor" },
  { label: "Presets", icon: LayoutTemplate, panel: "motion-presets" },
  // Pro
  { label: "Graph Editor", icon: BarChart3, panel: "motion-graph", tier: "premium" },
  { label: "Motion Path", icon: Target, panel: "motion-graph", tier: "premium" },
  { label: "Motion Track", icon: Target, panel: "motion-tracking", tier: "premium" },
];

/* ─── Speed ─── */
const SPEED_TOOLS: ToolItem[] = [
  { label: "Speed", icon: Gauge, panel: "speed" },
  { label: "Normal", icon: Gauge, panel: "speed" },
  { label: "Custom", icon: SlidersHorizontal, panel: "speed" },
  { label: "Freeze", icon: Snowflake, action: "freeze" },
  { label: "Reverse", icon: Rewind, action: "reverse" },
  { label: "Time Remap", icon: Clock, panel: "speed" },
  // Pro
  { label: "Speed Curve", icon: BarChart3, panel: "motion-graph", tier: "premium" },
  { label: "Speed Ramp", icon: Zap, panel: "speed", tier: "premium" },
  { label: "Velocity", icon: Gauge, panel: "motion-presets", tier: "premium" },
  // AI
  { label: "Auto Vel.", icon: Zap, panel: "beat-workflow", ai: true },
  { label: "AI Pacing", icon: Wand2, panel: "ai-command-center", ai: true, tier: "premium_plus" },
];

/* ─── Color ─── */
const COLOR_TOOLS: ToolItem[] = [
  { label: "Basic", icon: SlidersHorizontal, panel: "adjust" },
  { label: "Curves", icon: BarChart3, panel: "curves", tier: "premium" },
  { label: "Color Wheels", icon: Palette, panel: "curves", tier: "premium" },
  { label: "HSL", icon: Droplets, panel: "adjust" },
  { label: "LUT", icon: LayoutTemplate, panel: "filters" },
  { label: "HDR", icon: Sun, panel: "adjust" },
  { label: "Scopes", icon: BarChart3, panel: "video-scopes", tier: "premium" },
  { label: "Selective", icon: Target, panel: "adjust" },
  { label: "Adj. Layer", icon: Layers, panel: "adj-layer" },
  { label: "Enhance", icon: Sparkles, panel: "video-enhance", tier: "premium" },
  // AI
  { label: "Color Match", icon: Pipette, panel: "adjust", ai: true },
  {
    label: "Style DNA",
    icon: Sparkles,
    panel: "ai-style-profiles",
    ai: true,
    tier: "premium_plus",
  },
];

/* ─── Canvas ─── */
const CANVAS_TOOLS: ToolItem[] = [
  { label: "Aspect Ratio", icon: Box, panel: "aspect-converter" },
  { label: "Fit", icon: Maximize, panel: "transform" },
  { label: "Fill", icon: Expand, panel: "transform" },
  { label: "Background", icon: Globe, panel: "background" },
  { label: "Blur BG", icon: Focus, panel: "background" },
  { label: "Color BG", icon: Palette, panel: "background" },
  { label: "Gradient", icon: Sun, panel: "background" },
  { label: "Collage", icon: Grid3X3, panel: "collage" },
  { label: "Frame Border", icon: Box, panel: "frame-border" },
  // Pro
  { label: "Resolution", icon: Hash, panel: "aspect-converter", tier: "premium" },
  { label: "Media Quality", icon: Eye, panel: "media-quality", tier: "premium" },
];

/* ─── Background ─── */
const BACKGROUND_TOOLS: ToolItem[] = [
  { label: "Color", icon: Palette, panel: "background" },
  { label: "Gradient", icon: Sun, panel: "background" },
  { label: "Image", icon: ImageIcon, panel: "background" },
  { label: "Video", icon: Film, panel: "background" },
  { label: "Blur", icon: Focus, panel: "background" },
  { label: "Fit", icon: Maximize, panel: "transform" },
  { label: "Fill", icon: Expand, panel: "transform" },
  { label: "Collage", icon: Grid3X3, panel: "collage" },
  // AI
  { label: "Remove BG", icon: Scissors, panel: "cutout", ai: true },
  { label: "Replace BG", icon: RotateCcw, panel: "cutout", ai: true },
];

/* ─── Retouch ─── */
const RETOUCH_TOOLS: ToolItem[] = [
  { label: "Blemish", icon: Target, panel: "effects" },
  { label: "Smooth", icon: Sparkles, panel: "effects" },
  { label: "Erase", icon: Trash2, panel: "cutout" },
  { label: "Detail", icon: Focus, panel: "video-enhance" },
  { label: "Enhance", icon: Sparkles, panel: "video-enhance" },
  // Pro
  { label: "Object Removal", icon: Trash2, panel: "cutout", tier: "premium" },
  { label: "Stabilize", icon: Waves, panel: "stabilize", tier: "premium" },
  { label: "Restoration", icon: RotateCcw, panel: "video-restoration", tier: "premium" },
  // AI
  { label: "AI Retouch", icon: Wand2, panel: "ai-command-center", ai: true, tier: "premium_plus" },
  { label: "AI BG Remove", icon: Scissors, panel: "cutout", ai: true },
];

/* ─── AI ─── */
const AI_TOOLS: ToolItem[] = [
  { label: "Auto Enhance", icon: Sparkles, panel: "ai-command-center", ai: true },
  { label: "Auto Edit", icon: Scissors, panel: "auto-edit", ai: true },
  { label: "Quick Edit", icon: Zap, panel: "quick-edit", ai: true },
  { label: "Smart Cut", icon: Scissors, panel: "smart-cut", ai: true },
  { label: "Edit Check", icon: Eye, panel: "edit-check", ai: true },
  { label: "AI Masks", icon: Shapes, panel: "cutout", ai: true },
  { label: "Voice Changer", icon: Mic, panel: "voice-changer", ai: true },
  { label: "AI Effects", icon: Sparkles, panel: "ai-command-center", ai: true },
  { label: "Search", icon: Target, panel: "ai-search-tools", ai: true },
  { label: "Style DNA", icon: Palette, panel: "ai-style-profiles", ai: true, tier: "premium_plus" },
  { label: "Director", icon: Wand2, panel: "ai-director", ai: true, tier: "premium_plus" },
  { label: "B-Roll", icon: Film, panel: "ai-broll-director", ai: true, tier: "premium_plus" },
  { label: "Score", icon: Music, panel: "ai-score-director", ai: true, tier: "premium_plus" },
  {
    label: "Sound Design",
    icon: Music4,
    panel: "ai-sound-designer",
    ai: true,
    tier: "premium_plus",
  },
  { label: "Content", icon: Sparkles, panel: "ai-content-factory", ai: true, tier: "premium_plus" },
  { label: "Long→Short", icon: Film, panel: "ai-long-to-short", ai: true, tier: "premium_plus" },
  {
    label: "Production",
    icon: LayoutTemplate,
    panel: "ai-production-center",
    ai: true,
    tier: "premium_plus",
  },
  { label: "Podcast", icon: Mic, panel: "ai-podcast", ai: true, tier: "premium_plus" },
  { label: "Generative", icon: Wand2, panel: "ai-generative", ai: true, tier: "premium_plus" },
  { label: "Critique", icon: Eye, panel: "ai-edit-critique", ai: true, tier: "premium_plus" },
  { label: "Repair", icon: RotateCcw, panel: "ai-repair-queue", ai: true, tier: "premium_plus" },
  { label: "Test Lab", icon: Cpu, panel: "ai-test-dashboard" },
];

/* ─── Templates ─── */
const TEMPLATES_TOOLS: ToolItem[] = [
  { label: "Browse", icon: LayoutTemplate, panel: "templates" },
  { label: "Quick Create", icon: Sparkles, panel: "quick-create" },
  { label: "Storyboard", icon: Film, panel: "storyboard" },
  { label: "Presets", icon: LayoutTemplate, panel: "presets" },
  { label: "Marketplace", icon: Sparkles, panel: "marketplace" },
  // Pro
  { label: "A/B Compare", icon: Eye, panel: "ab-versions" },
  { label: "Publishing", icon: Download, panel: "publishing-assistant" },
  // AI
  { label: "AI Story", icon: Wand2, panel: "ai-creation", ai: true },
  { label: "AI Create", icon: Sparkles, panel: "premium-creation", ai: true, tier: "premium" },
];

/* ═══════════════════════════════════════════════════════════════ */
/* ═══ MORE — organized into sections ══════════════════════════ */
/* ═══════════════════════════════════════════════════════════════ */

interface MoreSection {
  title: string;
  items: ToolItem[];
}

const MORE_SECTIONS: MoreSection[] = [
  {
    title: "PROJECT",
    items: [
      { label: "Settings", icon: Settings, panel: "project-manager" },
      { label: "Save", icon: Save, action: "save" },
      { label: "Backup", icon: RotateCcw, panel: "project-backup" },
      { label: "Workspace", icon: Grid3X3, panel: "workspace-customizer" },
      { label: "Versions", icon: Eye, panel: "ab-versions" },
      { label: "Quality", icon: Target, panel: "quality-control", tier: "premium_plus" },
    ],
  },
  {
    title: "MEDIA",
    items: [
      { label: "Media Bin", icon: ImageIcon, panel: "media-bin" },
      { label: "Asset Library", icon: LayoutTemplate, panel: "asset-library" },
      { label: "Image Edit", icon: ImageIcon, panel: "image-edit" },
      { label: "Thumbnail", icon: Camera, panel: "thumbnail-maker" },
      { label: "Photo Batch", icon: Grid3X3, panel: "photo-batch" },
      { label: "Photo Studio", icon: Sparkles, panel: "photo-studio" },
    ],
  },
  {
    title: "TIMELINE",
    items: [
      { label: "Timeline", icon: Film, panel: null, action: "timeline-settings" },
      { label: "Snap", icon: MagnetIcon2 as typeof Scissors, panel: null, action: "snap" },
      { label: "Bézier Keys", icon: Diamond, panel: "bezier-keyframe-editor" },
      { label: "Speed Curve", icon: Gauge, panel: "speed-curve-editor" },
      { label: "Motion Path", icon: MoveRight, panel: "motion-path" },
      { label: "V-Camera", icon: Camera, panel: "virtual-camera" },
      { label: "Markers", icon: Target, panel: "timeline-comments" },
      { label: "Edit Check", icon: Eye, panel: "edit-check" },
      { label: "Review", icon: Eye, panel: "review-mode", tier: "premium_plus" },
    ],
  },
  {
    title: "WORKFLOW",
    items: [
      { label: "Multi-cam", icon: Columns2, panel: "multicam", tier: "premium" },
      { label: "Compound", icon: Layers, panel: "compound-clips", tier: "premium" },
      { label: "Proxy", icon: Cpu, panel: "performance" },
      { label: "Shortcuts", icon: Keyboard, panel: "shortcuts" },
      { label: "Performance", icon: Zap, panel: "performance" },
      { label: "Macros", icon: Repeat, panel: "editing-macros", tier: "premium_plus" },
      { label: "Batch", icon: Grid3X3, panel: "batch-processing", tier: "premium_plus" },
      { label: "Versions", icon: Eye, panel: "version-compare", tier: "premium_plus" },
    ],
  },
  {
    title: "STUDIO",
    items: [
      { label: "Brand Kit", icon: Sparkles, panel: "brand-kit" },
      { label: "Anime Studio", icon: Sparkles, panel: "anime-studio" },
      { label: "Motion Studio", icon: MoveRight, panel: "animate-motion-studio" },
      { label: "Kinetic Caps", icon: Zap, panel: "kinetic-captions" },
      { label: "Search All", icon: Focus, panel: "universal-search" },
      { label: "Drawing", icon: Scissors, panel: "drawing" },
      { label: "Collage", icon: Grid3X3, panel: "collage" },
      { label: "Photo Motion", icon: MoveRight, panel: "photo-motion" },
      { label: "Teleprompter", icon: FileText, panel: "teleprompter" },
      { label: "Gaming", icon: Zap, panel: "gaming-creator" },
      { label: "Documentary", icon: Film, panel: "documentary-mode" },
    ],
  },
  {
    title: "AI",
    items: [
      { label: "Command", icon: Wand2, panel: "ai-command-center" },
      { label: "Creation Hub", icon: Sparkles, panel: "creation-hub" },
      { label: "Search", icon: Target, panel: "ai-search-tools" },
      { label: "Director Pro", icon: Crown, panel: "ai-creative-director", tier: "premium_plus" },
      { label: "Rough Cut", icon: Film, panel: "ai-rough-cut", tier: "premium_plus" },
      { label: "Creative WS", icon: Sparkles, panel: "creative-workspace", tier: "premium_plus" },
      { label: "Team", icon: Users, panel: "team-workspaces", tier: "premium_plus" },
      { label: "Production+", icon: Crown, panel: "premium-plus-creation", tier: "premium_plus" },
      { label: "Premium AI", icon: Wand2, panel: "premium-intelligence", tier: "premium" },
      {
        label: "Creative AI",
        icon: Sparkles,
        panel: "creative-intelligence",
        tier: "premium_plus",
      },
      { label: "Collab", icon: Columns2, panel: "collaborative", tier: "premium_plus" },
    ],
  },
  {
    title: "EXPORT",
    items: [
      { label: "Export", icon: Download, panel: "export" },
      { label: "Settings", icon: Settings, panel: "export" },
      { label: "Check", icon: Eye, panel: "edit-check" },
      { label: "Publish", icon: Globe, panel: "publishing-assistant" },
    ],
  },
];

function getToolsForCategory(catId: string): ToolItem[] {
  switch (catId) {
    case "audio":
      return AUDIO_TOOLS;
    case "text":
      return TEXT_TOOLS;
    case "effects":
      return EFFECTS_TOOLS;
    case "filters":
      return FILTERS_TOOLS;
    case "adjust":
      return ADJUST_TOOLS;
    case "animation":
      return ANIMATION_TOOLS;
    case "transitions":
      return TRANSITIONS_TOOLS;
    case "overlay":
      return OVERLAY_TOOLS;
    case "stickers":
      return STICKERS_TOOLS;
    case "captions":
      return CAPTIONS_TOOLS;
    case "mask":
      return MASK_TOOLS;
    case "keyframes":
      return KEYFRAMES_TOOLS;
    case "speed":
      return SPEED_TOOLS;
    case "color":
      return COLOR_TOOLS;
    case "canvas":
      return CANVAS_TOOLS;
    case "background":
      return BACKGROUND_TOOLS;
    case "retouch":
      return RETOUCH_TOOLS;
    case "ai":
      return AI_TOOLS;
    case "templates":
      return TEMPLATES_TOOLS;
    default:
      return EDIT_TOOLS;
  }
}

/* ═══ Clip context tools ═══ */

const CLIP_VIDEO_TOOLS: ToolItem[] = [
  { label: "Split", icon: Scissors, action: "split" },
  { label: "Trim", icon: Crop, action: "trim" },
  { label: "Duplicate", icon: CopyPlus, action: "duplicate" },
  { label: "Delete", icon: Trash2, action: "delete" },
  { label: "Replace", icon: RotateCcw, action: "replace" },
  { label: "Copy", icon: Copy, action: "copy" },
  { label: "Paste", icon: ClipboardPaste, action: "paste" },
  { label: "Speed", icon: Gauge, panel: "speed" },
  { label: "Volume", icon: Volume2, panel: "audio-controls" },
  { label: "Animation", icon: MoveRight, panel: "animation" },
  { label: "Adjust", icon: SlidersHorizontal, panel: "adjust" },
  { label: "Effects", icon: Sparkles, panel: "effects" },
  { label: "Filters", icon: Palette, panel: "filters" },
  { label: "Keyframes", icon: Diamond, panel: "keyframe-editor" },
  { label: "Transform", icon: MoveRight, panel: "transform" },
  { label: "Mask", icon: Shapes, panel: "mask" },
  { label: "Blend", icon: Blend, panel: "blend-modes" },
  { label: "Color", icon: Sun, panel: "adjust" },
];

const CLIP_AUDIO_TOOLS: ToolItem[] = [
  { label: "Split", icon: Scissors, action: "split" },
  { label: "Duplicate", icon: CopyPlus, action: "duplicate" },
  { label: "Delete", icon: Trash2, action: "delete" },
  { label: "Copy", icon: Copy, action: "copy" },
  { label: "Volume", icon: Volume2, panel: "audio-controls" },
  { label: "Fade", icon: Waves, panel: "audio-controls" },
  { label: "EQ", icon: BarChart3, panel: "audio-controls" },
  { label: "Pan", icon: Circle, panel: "audio-controls" },
  { label: "Enhance", icon: Sparkles, panel: "video-enhance", tier: "premium" },
  { label: "Keyframes", icon: Diamond, panel: "keyframe-editor" },
];

const CLIP_TEXT_TOOLS: ToolItem[] = [
  { label: "Split", icon: Scissors, action: "split" },
  { label: "Duplicate", icon: CopyPlus, action: "duplicate" },
  { label: "Delete", icon: Trash2, action: "delete" },
  { label: "Edit", icon: Type, panel: "text-editor" },
  { label: "Style", icon: Type, panel: "text-editor" },
  { label: "Fonts", icon: BookOpen, panel: "font-manager" },
  { label: "Animation", icon: MoveRight, panel: "animation" },
  { label: "Keyframe", icon: Diamond, panel: "keyframe-editor" },
  { label: "Transform", icon: MoveRight, panel: "transform" },
];

function getClipTools(clipKind: string): ToolItem[] {
  switch (clipKind) {
    case "audio":
      return CLIP_AUDIO_TOOLS;
    case "text":
      return CLIP_TEXT_TOOLS;
    default:
      return CLIP_VIDEO_TOOLS;
  }
}

/* ═══════════════════════════════════════════════════════════════ */
/* ═══ MAIN MOBILE EDITOR SHELL ═══════════════════════════════ */
/* ═══════════════════════════════════════════════════════════════ */

export function MobileEditorShell() {
  const {
    playing,
    setPlaying,
    currentTime,
    totalDuration,
    ratio,
    setRatio,
    selectedClipId,
    getSelectedClip,
    activePanel,
    setActivePanel,
    undo,
    redo,
    bypassVisuals,
    setBypassVisuals,
    splitClipAtPlayhead,
    duplicateClip,
    deleteClip,
    trimClipToPlayhead,
    copyClip,
    pasteClip,
    saveNow,
    toggleSnapping,
    replaceClipMedia,
  } = useEditor();
  const { gate, sheet: gateSheet, hasAccess } = usePremiumGate();

  const [toolbarMode, setToolbarMode] = useState<"main" | "category" | "clip">("main");
  const [activeCategory, setActiveCategory] = useState("edit");
  const tabBarRef = useRef<HTMLDivElement>(null);
  // Tool-panel state is the SHARED context activePanel (single source of truth
  // with the desktop editor) — not a second local panel state. This is what
  // makes the header Export button actually open the export panel on mobile.
  const prevClipIdRef = useRef<string | null>(null);
  const userDismissedClipRef = useRef(false);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const clip: Clip | null = (getSelectedClip as any)?.() ?? null;
  const hasClip = !!clip;
  const currentClipId: string | null = clip?.id ?? null;

  useEffect(() => {
    const prevId = prevClipIdRef.current;
    const isNewClip = currentClipId !== null && currentClipId !== prevId;
    prevClipIdRef.current = currentClipId;
    // Note: tool panels are the shared activePanel — selection itself already
    // closes them (selectClip does setActivePanel(null)); this effect only
    // manages toolbar mode so closing a panel always restores the normal editor.
    if (currentClipId === null) {
      setToolbarMode("main");
      userDismissedClipRef.current = false;
    } else if (isNewClip && !userDismissedClipRef.current) {
      setToolbarMode("clip");
    }
  }, [currentClipId]);

  useEffect(() => {
    if (!tabBarRef.current) return;
    const active = tabBarRef.current.querySelector(`[data-tab="${activeCategory}"]`);
    if (active) active.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [activeCategory, toolbarMode]);

  const timecode = useCallback((sec: number) => {
    const safe = Math.max(0, sec);
    const m = Math.floor(safe / 60);
    const s = Math.floor(safe % 60);
    const f = Math.floor((safe % 1) * 30);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
  }, []);

  const categoryTools = useMemo(() => getToolsForCategory(activeCategory), [activeCategory]);
  const clipTools = useMemo(() => (clip ? getClipTools(clip.kind) : CLIP_VIDEO_TOOLS), [clip]);

  const inlinePanelContent = useMemo(() => {
    if (!activePanel) return null;
    return getPanel(activePanel);
  }, [activePanel]);

  const handleToolAction = useCallback(
    (tool: ToolItem) => {
      // Global actions (no clip needed) — handled first so they never depend
      // on a clip being selected.
      if (tool.action === "save") {
        saveNow();
        return;
      }
      if (tool.action === "snap") {
        toggleSnapping();
        return;
      }
      if (tool.action === "timeline-settings") {
        setToolbarMode("main");
        setActivePanel("project-manager");
        return;
      }
      if (tool.action && selectedClipId) {
        if (tool.action === "split") splitClipAtPlayhead(selectedClipId);
        else if (tool.action === "trim") trimClipToPlayhead(selectedClipId);
        else if (tool.action === "duplicate") duplicateClip(selectedClipId);
        else if (tool.action === "delete") deleteClip(selectedClipId);
        else if (tool.action === "copy" && selectedClipId) copyClip(selectedClipId);
        else if (tool.action === "paste") pasteClip();
        else if (tool.action === "replace") {
          if (clip) replaceClipMedia(clip.id, clip.label);
        }
        return;
      }
      if (tool.panel) {
        // Entitlement enforcement (real, not visual): a locked panel opens the
        // upgrade sheet instead of the tool itself.
        const def = getPanel(tool.panel);
        if (def && !hasAccess(def.entitlement)) {
          gate(def.entitlement, { name: def.title, detail: def.subtitle ?? "" });
          return;
        }
        // Tap-to-toggle: open, or close if this same tool is already open.
        setActivePanel(activePanel === tool.panel ? null : tool.panel);
      }
    },
    [
      selectedClipId,
      clip,
      activePanel,
      setActivePanel,
      hasAccess,
      gate,
      saveNow,
      toggleSnapping,
      replaceClipMedia,
      splitClipAtPlayhead,
      trimClipToPlayhead,
      duplicateClip,
      deleteClip,
      copyClip,
      pasteClip,
    ],
  );

  const openCategory = useCallback((catId: string) => {
    setActiveCategory(catId);
    setToolbarMode("category");
  }, []);

  const backToMain = useCallback(() => {
    if (toolbarMode === "clip") {
      userDismissedClipRef.current = true;
    }
    setToolbarMode("main");
  }, [toolbarMode]);

  return (
    <>
      {gateSheet}
      <div className="timeline-ancestor relative flex flex-col h-full overflow-hidden bg-[#0a0c10]">
        {/* ══════ HEADER ══════ */}
        <header className="flex items-center justify-between px-3 py-2 shrink-0 safe-top z-10 bg-[#0a0c10]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.history.back()}
              className="rounded-lg p-1.5 text-foreground/50 hover:text-foreground/80 active:scale-90 transition-all"
            >
              <X className="size-5" />
            </button>
            <div className="flex items-center gap-1.5">
              <span className="text-gold font-display text-base font-bold tracking-tight">V</span>
              <span className="text-foreground/80 font-display text-sm font-semibold tracking-tight">
                Vorzeliqzy
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={undo}
              className="rounded-lg p-1.5 text-foreground/40 active:text-foreground/70"
            >
              <Undo2 className="size-4" />
            </button>
            <button
              type="button"
              onClick={redo}
              className="rounded-lg p-1.5 text-foreground/40 active:text-foreground/70"
            >
              <Redo2 className="size-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                setRatio(ratio === "16:9" ? "9:16" : ratio === "9:16" ? "1:1" : "16:9")
              }
              className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] font-semibold text-foreground/60"
            >
              {ratio}
            </button>
            <button
              type="button"
              onClick={() => setActivePanel("export")}
              className="rounded-lg bg-[#e8850c] px-3 py-1.5 text-[11px] font-bold text-black active:scale-95 transition-all"
            >
              Export
            </button>
          </div>
        </header>

        {/* ══════ PREVIEW ══════ */}
        {/* min-h-0 + shrink: on short viewports the preview compresses instead of
          starving the timeline (which is flex-1 min-h-0 below it). */}
        <div
          className="relative mx-3 min-h-0 shrink overflow-hidden rounded-xl bg-black z-10"
          style={{
            aspectRatio: ratio === "9:16" ? "9/16" : ratio === "1:1" ? "1/1" : "16/9",
            maxHeight: "35vh",
          }}
        >
          <div className="absolute inset-0 flex items-center justify-center">
            <PreviewCompositor className="h-full max-w-full rounded-xl" />
          </div>
          <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/70 to-transparent px-3 pt-8 pb-2">
            <button
              type="button"
              onClick={() => setPlaying(!playing)}
              className="grid size-9 place-items-center rounded-full bg-white/90 text-black shadow-lg active:scale-90 transition-all"
            >
              {playing ? <Pause className="size-4" /> : <Play className="size-4 ml-0.5" />}
            </button>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-white transition-[width] duration-75"
                style={{ width: `${totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0}%` }}
              />
            </div>
            <span className="font-display text-[10px] tabular-nums text-white/60">
              {timecode(currentTime)}
            </span>
          </div>
          <div className="absolute top-2 left-2 flex gap-0.5">
            {(["9:16", "16:9", "1:1"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRatio(r)}
                className={`rounded-md px-1.5 py-0.5 text-[8px] font-bold transition-all backdrop-blur-sm ${ratio === r ? "bg-white/90 text-black" : "bg-black/40 text-white/50"}`}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="absolute top-2 right-2 flex gap-1">
            <button
              type="button"
              onClick={() => setBypassVisuals(!bypassVisuals)}
              className={`rounded-md backdrop-blur-sm px-1.5 py-1 text-[8px] font-bold transition-all ${bypassVisuals ? "bg-white/90 text-black" : "bg-black/40 text-white/50"}`}
            >
              {bypassVisuals ? "BEFORE" : "A/B"}
            </button>
          </div>
          {clip && (
            <div className="absolute top-2 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-md bg-black/50 backdrop-blur-sm px-2 py-0.5">
              <div
                className="w-1 h-3 rounded-full"
                style={{
                  backgroundColor:
                    clip.kind === "audio"
                      ? "oklch(0.50 0.10 140)"
                      : clip.kind === "text"
                        ? "oklch(0.50 0.08 180)"
                        : "oklch(0.50 0.06 260)",
                }}
              />
              <span className="text-[8px] text-white/70 font-medium max-w-[100px] truncate">
                {clip.label}
              </span>
            </div>
          )}
        </div>

        {/* ══════ TIMECODE BAR ══════ */}
        <div className="flex items-center justify-between px-3 py-1 shrink-0 z-10 bg-[#0a0c10]">
          <span className="font-display text-[11px] tabular-nums text-gold font-bold">
            {timecode(currentTime)}
          </span>
          <span className="text-[9px] text-foreground/30">/</span>
          <span className="font-display text-[11px] tabular-nums text-foreground/40">
            {timecode(totalDuration)}
          </span>
        </div>

        {/* ══════ TIMELINE — controlled height, tracks scroll INSIDE ══════ */}
        {/* This wrapper MUST be a flex column with min-h-0: the Timeline itself is
          `flex flex-col flex-1 min-h-0`, which only resolves inside a flex parent.
          In a plain block div its flex-1 was inert, so its height collapsed to
          content height and the timeline grew with track count — the "fat
          timeline" that pushed the bottom toolbar off-screen. */}
        <div className="timeline-ancestor relative flex-1 min-h-0 mx-2 overflow-hidden z-0 flex flex-col">
          <Timeline />
        </div>

        {/* ══════ INLINE TOOL PANEL — overlay anchored above the toolbar ══════ */}
        {/* Overlay (not in-flow): opening a tool panel must never resize the timeline
          or push the bottom toolbar down. It floats over the timeline's lower
          portion; closing it instantly restores the normal editor. */}
        {inlinePanelContent && (
          <div className="absolute bottom-[56px] left-0 right-0 z-30 border-t border-white/[0.08] bg-[#111318] shadow-[0_-12px_32px_rgba(0,0,0,0.55)] max-h-[45vh] overflow-y-auto overscroll-contain">
            <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.06] sticky top-0 bg-[#111318] z-10">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActivePanel(null)}
                  className="rounded-lg p-1 text-foreground/50 active:text-foreground/80 active:scale-90 transition-all"
                >
                  <ArrowLeft className="size-4" />
                </button>
                <span className="text-xs font-bold text-gold">{inlinePanelContent.title}</span>
                {inlinePanelContent.subtitle && (
                  <span className="text-[10px] text-foreground/30">
                    {inlinePanelContent.subtitle}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActivePanel(null)}
                className="rounded-lg p-1 text-foreground/30 active:text-foreground/60"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="p-2">{inlinePanelContent.component}</div>
          </div>
        )}

        {/* ══════ BOTTOM FEATURE TOOLBAR ══════ */}
        <div className="relative z-20 shrink-0 bg-[#111318] border-t border-white/[0.08]">
          {/* ─── CLIP CONTEXT MODE ─── */}
          {toolbarMode === "clip" && clip && (
            <div className="flex items-center">
              <button
                type="button"
                onClick={backToMain}
                className="flex items-center justify-center shrink-0 w-10 h-14 text-foreground/50 active:text-foreground/80 active:scale-90 transition-all"
              >
                <ArrowLeft className="size-5" />
              </button>
              <div className="flex items-center gap-1.5 shrink-0 pr-2 border-r border-white/[0.06]">
                <div
                  className="w-1.5 h-5 rounded-full"
                  style={{
                    backgroundColor:
                      clip.kind === "audio"
                        ? "oklch(0.50 0.10 140)"
                        : clip.kind === "text"
                          ? "oklch(0.50 0.08 180)"
                          : "oklch(0.50 0.06 260)",
                  }}
                />
                <span className="text-[10px] font-semibold text-foreground/50 max-w-[60px] truncate">
                  {clip.label}
                </span>
              </div>
              <div
                ref={tabBarRef}
                className="flex items-center gap-1 overflow-x-auto scrollbar-none px-1 py-1.5 flex-1"
                style={{ WebkitOverflowScrolling: "touch" }}
              >
                {clipTools.map((tool) => (
                  <button
                    key={tool.label}
                    type="button"
                    onClick={() => handleToolAction(tool)}
                    className="flex flex-col items-center gap-0.5 shrink-0 px-2 py-1 rounded-lg transition-all active:scale-90 hover:bg-white/[0.05]"
                  >
                    <tool.icon className="size-5 text-foreground/50" />
                    <span className="text-[8px] font-medium text-foreground/35 whitespace-nowrap">
                      {tool.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ─── CATEGORY TOOLS MODE ─── */}
          {toolbarMode === "category" && (
            <div className="flex items-center">
              <button
                type="button"
                onClick={backToMain}
                className="flex items-center justify-center shrink-0 w-10 h-14 text-foreground/50 active:text-foreground/80 active:scale-90 transition-all"
              >
                <ArrowLeft className="size-5" />
              </button>
              <div className="flex items-center shrink-0 pr-3 border-r border-white/[0.06]">
                <span className="text-[11px] font-bold text-gold">
                  {NAV_CATEGORIES.find((c) => c.id === activeCategory)?.label}
                </span>
              </div>
              <div
                ref={tabBarRef}
                className="flex items-center gap-1 overflow-x-auto scrollbar-none px-1 py-1.5 flex-1"
                style={{ WebkitOverflowScrolling: "touch" }}
              >
                {categoryTools.map((tool) => (
                  <button
                    key={tool.label}
                    type="button"
                    onClick={() => handleToolAction(tool)}
                    className="flex flex-col items-center gap-0.5 shrink-0 px-2 py-1 rounded-lg transition-all active:scale-90 hover:bg-white/[0.05]"
                  >
                    <tool.icon className="size-5 text-foreground/50" />
                    <span className="text-[8px] font-medium text-foreground/35 whitespace-nowrap">
                      {tool.label}
                    </span>
                    {tool.tier === "premium" && (
                      <span className="text-[6px] font-bold text-primary/60">PRO</span>
                    )}
                    {tool.tier === "premium_plus" && (
                      <span className="text-[6px] font-bold text-gold/60">PRO+</span>
                    )}
                    {tool.ai && !tool.tier && (
                      <span className="text-[6px] font-bold text-gold/60">AI</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ─── MAIN CATEGORIES MODE ─── */}
          {toolbarMode === "main" && (
            <div
              ref={tabBarRef}
              className="flex items-center gap-0.5 overflow-x-auto scrollbar-none px-1 py-1.5"
              style={{ WebkitOverflowScrolling: "touch" }}
            >
              {NAV_CATEGORIES.map((cat) => {
                const isActive = activeCategory === cat.id && toolbarMode !== "main";
                return (
                  <button
                    key={cat.id}
                    data-tab={cat.id}
                    type="button"
                    onClick={() => openCategory(cat.id)}
                    className={`flex flex-col items-center gap-0.5 shrink-0 px-2.5 py-1.5 rounded-xl transition-all ${isActive ? "text-gold bg-white/[0.04]" : "text-foreground/25 hover:text-foreground/40 active:text-foreground/60"}`}
                  >
                    <cat.icon className="size-5" />
                    <span className="text-[8px] font-semibold">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
