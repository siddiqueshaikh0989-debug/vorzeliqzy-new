import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import {
  ChevronUp,
  ChevronDown,
  Search,
  X,
  Scissors,
  Crop,
  Gauge,
  Type,
  Volume2,
  Sparkles,
  Palette,
  Diamond,
  Wand2,
  Shapes,
  MoveRight,
  Layers,
  Eye,
  Sticker,
  Zap,
  Sun,
  BarChart3,
  Music,
  BookOpen,
  Captions,
  Image,
  Snowflake,
  Rewind,
  Focus,
  Aperture,
  Hand,
  Circle,
  SlidersHorizontal,
  Pipette,
  Crosshair,
  CopyPlus,
  LayoutTemplate,
  Upload,
  List,
  PlayCircle,
  RotateCcw,
  MonitorPlay,
  Video,
  Keyboard,
  Cpu,
  Save,
  Clock,
  MousePointer2,
  Sliders,
  Grid3X3,
  Cloud,
  Globe,
  Smartphone,
  Mic,
  Mic2,
  Music4,
  Contrast,
  Lightbulb,
  Target,
  Droplets,
  Ruler,
  Camera,
  Columns2,
  Smile,
  Box,
  Link as LinkIcon,
  ArrowLeftRight,
  Users,
  Wand2 as WandIcon,
  Blend,
  Film,
  Undo2,
  Redo2,
  Download,
  Settings,
  Maximize2,
  Check,
} from "lucide-react";
import { useEditor, type ToolPanel } from "./EditorContext";
import { getPanel } from "./feature-registry";
import { usePremiumGate } from "@/components/premium/usePremiumGate";

/* ─── Tool definitions organised by category ─── */

interface ToolDef {
  label: string;
  panel?: ToolPanel;
  icon: typeof Scissors;
  ai?: boolean;
  pro?: boolean;
}

interface CategoryDef {
  id: string;
  label: string;
  icon: typeof Scissors;
  color: string;
  tools: ToolDef[];
}

const CATEGORIES: CategoryDef[] = [
  {
    id: "edit",
    label: "Edit",
    icon: Scissors,
    color: "text-foreground/80",
    tools: [
      { label: "Split", icon: Scissors },
      { label: "Trim", icon: Crop },
      { label: "Speed", panel: "speed", icon: Gauge },
      { label: "Reverse", icon: Rewind },
      { label: "Freeze", icon: Snowflake },
      { label: "Transform", panel: "transform", icon: MoveRight },
      { label: "Crop", icon: Crop },
      { label: "Duplicate", icon: CopyPlus },
      { label: "Replace", icon: LinkIcon },
      { label: "Ripple Edit", icon: Scissors },
      { label: "Markers", icon: Target },
      { label: "Zoom", icon: Focus },
      { label: "Compound", panel: "compound-clips", icon: Layers },
      { label: "Multi-cam", panel: "multicam", icon: Columns2 },
      { label: "Smart Cut", panel: "smart-cut", icon: Scissors, ai: true },
    ],
  },
  {
    id: "speed",
    label: "Speed",
    icon: Gauge,
    color: "text-cyan-400",
    tools: [
      { label: "Speed", panel: "speed", icon: Gauge },
      { label: "Speed Curves", panel: "motion-graph", icon: Gauge },
      { label: "Velocity", panel: "motion-presets", icon: Gauge },
      { label: "Auto Velocity", panel: "beat-workflow", icon: Zap },
      { label: "Reverse", icon: Rewind },
      { label: "Freeze Frame", icon: Snowflake },
    ],
  },
  {
    id: "transform",
    label: "Transform",
    icon: MoveRight,
    color: "text-blue-400",
    tools: [
      { label: "Position", panel: "transform", icon: MoveRight },
      { label: "Scale", panel: "transform", icon: MoveRight },
      { label: "Rotation", panel: "transform", icon: MoveRight },
      { label: "Opacity", panel: "transform", icon: MoveRight },
      { label: "Anchor Point", panel: "transform", icon: Crosshair },
      { label: "Motion Graph", panel: "motion-graph", icon: Gauge },
      { label: "Keyframes", panel: "keyframe-editor", icon: Diamond },
      { label: "Animation", panel: "animation", icon: PlayCircle },
      { label: "Preset Anim", panel: "motion-presets", icon: PlayCircle },
    ],
  },
  {
    id: "color",
    label: "Color",
    icon: Palette,
    color: "text-orange-400",
    tools: [
      { label: "Adjust", panel: "adjust", icon: SlidersHorizontal },
      { label: "Curves", panel: "curves", icon: Sun },
      { label: "HSL", panel: "adjust", icon: Droplets },
      { label: "Color Wheels", panel: "adjust", icon: Palette },
      { label: "LUTs", panel: "filters", icon: Palette },
      { label: "HDR", panel: "adjust", icon: Sun },
      { label: "Grain", panel: "adjust", icon: Sliders },
      { label: "Vignette", panel: "adjust", icon: Circle },
      { label: "Sharpen", panel: "video-enhance", icon: Focus },
      { label: "Video Scopes", panel: "video-scopes", icon: BarChart3 },
      { label: "Color Match", panel: "adjust", icon: Palette },
      { label: "Relight", panel: "cutout", icon: Sun, ai: true },
    ],
  },
  {
    id: "filters",
    label: "Filters",
    icon: Sparkles,
    color: "text-pink-400",
    tools: [
      { label: "Filters", panel: "filters", icon: Sparkles },
      { label: "Filter Intensity", panel: "filters", icon: Sliders },
      { label: "Presets", panel: "presets", icon: LayoutTemplate },
      { label: "Before / After", panel: "before-after", icon: ArrowLeftRight },
      { label: "Style Profiles", panel: "ai-style-profiles", icon: Sparkles, ai: true, pro: true },
    ],
  },
  {
    id: "effects",
    label: "Effects",
    icon: Zap,
    color: "text-purple-400",
    tools: [
      { label: "Effects", panel: "effects", icon: Zap },
      { label: "VFX Stack", panel: "vfx-stack", icon: Layers, pro: true },
      { label: "Particles", panel: "advanced-particles", icon: Sparkles, pro: true },
      { label: "Motion Blur", panel: "effects", icon: MoveRight },
      { label: "Glitch", panel: "effects", icon: Zap },
      { label: "Shake", panel: "effects", icon: MoveRight },
      { label: "Flash", panel: "effects", icon: Zap },
      { label: "Film Effects", panel: "effects", icon: Film },
      { label: "Lens Effects", panel: "effects", icon: Aperture },
      { label: "Body Effects", panel: "effects", icon: Smile },
      { label: "AI Effects", panel: "effects", icon: Sparkles, ai: true },
    ],
  },
  {
    id: "transitions",
    label: "Transitions",
    icon: Blend,
    color: "text-teal-400",
    tools: [
      { label: "Transitions", panel: "transitions", icon: Blend },
      { label: "Fade", panel: "transitions", icon: Blend },
      { label: "Zoom", panel: "transitions", icon: Focus },
      { label: "Slide", panel: "transitions", icon: MoveRight },
      { label: "Spin", panel: "transitions", icon: RotateCcw },
      { label: "3D", panel: "transitions", icon: Box },
      { label: "Glitch", panel: "transitions", icon: Zap },
      { label: "Cinematic", panel: "transitions", icon: Film },
      { label: "Beat Sync", panel: "beat-workflow", icon: Music, ai: true },
    ],
  },
  {
    id: "ai",
    label: "AI",
    icon: Sparkles,
    color: "text-gold",
    tools: [
      { label: "AI Edit", panel: "auto-edit", icon: Sparkles, ai: true },
      { label: "Edit Copilot", panel: "ai-creator-assistant", icon: Cpu, ai: true, pro: true },
      { label: "AI Captions", panel: "captions", icon: Captions, ai: true },
      { label: "AI Voice", panel: "voice-changer", icon: Mic2, ai: true },
      { label: "Voice Changer", panel: "voice-changer", icon: Mic, ai: true },
      { label: "BG Remove", panel: "cutout", icon: Eye, ai: true },
      { label: "Smart Reframe", panel: "aspect-converter", icon: Smartphone, ai: true },
      { label: "Relight", panel: "cutout", icon: Sun, ai: true },
      { label: "AI Director", panel: "ai-director", icon: Film, ai: true, pro: true },
      { label: "Script → Video", panel: "ai-director", icon: BookOpen, ai: true, pro: true },
      { label: "AI Shorts", panel: "ai-long-to-short", icon: Zap, ai: true, pro: true },
      { label: "AI Image", panel: "ai-generative", icon: Image, ai: true, pro: true },
      {
        label: "Content Factory",
        panel: "ai-content-factory",
        icon: CopyPlus,
        ai: true,
        pro: true,
      },
      { label: "Voice-to-Edit", panel: "ai-command-center", icon: Mic, ai: true },
      { label: "AI Critique", panel: "ai-edit-critique", icon: Eye, ai: true, pro: true },
      { label: "Style Profiles", panel: "ai-style-profiles", icon: Sparkles, ai: true, pro: true },
      { label: "Edit Check", panel: "quality-control", icon: Check, ai: true, pro: true },
    ],
  },
  {
    id: "audio",
    label: "Audio",
    icon: Volume2,
    color: "text-emerald-400",
    tools: [
      { label: "Audio Controls", panel: "audio-controls", icon: Volume2 },
      { label: "Audio Mixer", panel: "audio-mixer", icon: BarChart3 },
      { label: "Music Library", panel: "music-library", icon: Music },
      { label: "SFX Library", panel: "music-library", icon: Music4 },
      { label: "Voice Record", panel: "voice-recorder", icon: Mic },
      { label: "Beat Detection", panel: "beat-workflow", icon: Music, ai: true },
      { label: "BPM", panel: "beat-workflow", icon: Music },
      { label: "Auto Velocity", panel: "beat-workflow", icon: Zap, ai: true },
      { label: "Audio Visualizer", panel: "audio-viz", icon: BarChart3 },
      { label: "Audio Extract", panel: "audio-controls", icon: Volume2 },
      { label: "Voice Enhance", panel: "audio-controls", icon: Mic, ai: true },
      { label: "Noise Reduce", panel: "audio-controls", icon: Volume2, ai: true },
      { label: "Vocal Isolate", panel: "audio-controls", icon: Mic2, ai: true },
      { label: "Mix Engineer", panel: "ai-mix-engineer", icon: BarChart3, ai: true, pro: true },
      { label: "Sound Designer", panel: "ai-sound-designer", icon: Music, ai: true, pro: true },
    ],
  },
  {
    id: "text",
    label: "Text",
    icon: Type,
    color: "text-rose-400",
    tools: [
      { label: "Text Editor", panel: "text-editor", icon: Type },
      { label: "Titles", panel: "text-editor", icon: Type },
      { label: "Animated Text", panel: "animation", icon: PlayCircle },
      { label: "Captions", panel: "captions", icon: Captions },
      { label: "Subtitle", panel: "captions", icon: BookOpen },
      { label: "Translate", panel: "subtitle-translator", icon: Globe, pro: true },
      { label: "Teleprompter", panel: "teleprompter", icon: MonitorPlay },
      { label: "3D Text", panel: "text-3d", icon: Box, pro: true },
      { label: "Title Designer", panel: "adv-title-designer", icon: Type, pro: true },
      { label: "Stickers", panel: "stickers", icon: Sticker },
      { label: "Shapes", panel: "stickers", icon: Shapes },
      { label: "Font Manager", panel: "font-manager", icon: Type },
    ],
  },
  {
    id: "masking",
    label: "Masking",
    icon: Shapes,
    color: "text-indigo-400",
    tools: [
      { label: "Shape Mask", panel: "mask", icon: Shapes },
      { label: "Freeform Mask", panel: "mask", icon: Hand },
      { label: "Feather", panel: "mask", icon: Circle },
      { label: "Chroma Key", panel: "chroma-key", icon: Pipette },
      { label: "Green Screen", panel: "chroma-key", icon: Pipette },
      { label: "Cutout", panel: "cutout", icon: Eye, ai: true },
      { label: "Background", panel: "background", icon: Image },
    ],
  },
  {
    id: "tracking",
    label: "Tracking",
    icon: Crosshair,
    color: "text-amber-400",
    tools: [
      { label: "Object Tracking", panel: "motion-tracking", icon: Crosshair },
      { label: "Motion Track", panel: "motion-tracking", icon: Crosshair },
      { label: "Text Tracking", panel: "motion-tracking", icon: Crosshair },
      { label: "Planar Track", panel: "motion-tracking", icon: Crosshair, pro: true },
    ],
  },
  {
    id: "overlay",
    label: "Overlay",
    icon: Layers,
    color: "text-sky-400",
    tools: [
      { label: "PIP", panel: "overlay-tool", icon: Layers },
      { label: "Video Overlay", panel: "overlay-tool", icon: Film },
      { label: "Image Overlay", panel: "overlay-tool", icon: Image },
      { label: "Adj Layer", panel: "adj-layer", icon: Layers, pro: true },
      { label: "Blend Modes", panel: "blend-modes", icon: Blend, pro: true },
      { label: "Compositing", panel: "compositing", icon: Layers, pro: true },
      { label: "Frame & Border", panel: "frame-border", icon: SquareIcon as typeof Scissors },
      { label: "Drawing", panel: "drawing", icon: Hand },
    ],
  },
  {
    id: "pro",
    label: "Studio",
    icon: Layers,
    color: "text-amber-500",
    tools: [
      { label: "Color Grade", panel: "adjust", icon: Palette },
      { label: "Curves", panel: "curves", icon: Sun },
      { label: "Motion Graphics", panel: "motion-graphics", icon: PlayCircle, pro: true },
      { label: "Motion Pro", panel: "adv-motion-graphics", icon: PlayCircle, pro: true },
      { label: "Collage", panel: "collage", icon: Grid3X3 },
      { label: "Photo Motion", panel: "photo-motion", icon: Image },
      { label: "Photo Studio", panel: "photo-studio", icon: Camera, pro: true },
      { label: "Thumbnail", panel: "thumbnail-maker", icon: Image },
      { label: "Storyboard", panel: "storyboard", icon: BookOpen },
      { label: "Brand Kit", panel: "brand-kit", icon: LayoutTemplate, pro: true },
      { label: "Templates", panel: "templates", icon: LayoutTemplate },
      { label: "Stabilize", panel: "stabilize", icon: Focus, pro: true },
      { label: "Enhance", panel: "video-enhance", icon: Zap, pro: true },
      { label: "Restoration", panel: "video-restoration", icon: Sparkles, pro: true },
      { label: "Batch Process", panel: "batch-processing", icon: Layers, pro: true },
      { label: "Macros", panel: "editing-macros", icon: Zap, pro: true },
    ],
  },
  {
    id: "project",
    label: "Project",
    icon: Settings,
    color: "text-muted-foreground",
    tools: [
      { label: "Project", panel: "project-manager", icon: Settings },
      { label: "Media Bin", panel: "media-bin", icon: Grid3X3 },
      { label: "Asset Library", panel: "asset-library", icon: Upload },
      { label: "Presets", panel: "presets", icon: Save },
      { label: "Shortcuts", panel: "shortcuts", icon: Keyboard },
      { label: "Performance", panel: "performance", icon: Sliders },
      { label: "Cloud Sync", panel: "cloud-sync", icon: Cloud },
      { label: "Backup", panel: "project-backup", icon: Save },
      { label: "Export", panel: "export", icon: Download },
    ],
  },
];

/* ─── Quick strip tools (most-used) ─── */

const QUICK_STRIP_TOOLS: ToolDef[] = [
  { label: "Split", icon: Scissors },
  { label: "Trim", icon: Crop },
  { label: "Speed", panel: "speed", icon: Gauge },
  { label: "Text", panel: "text-editor", icon: Type },
  { label: "Color", panel: "adjust", icon: Palette },
  { label: "Effects", panel: "effects", icon: Zap },
  { label: "AI", panel: "auto-edit", icon: Sparkles, ai: true },
  { label: "Audio", panel: "audio-controls", icon: Volume2 },
  { label: "Trans", panel: "transitions", icon: Blend },
  { label: "Mask", panel: "mask", icon: Shapes },
  { label: "Track", panel: "motion-tracking", icon: Crosshair },
  { label: "Export", panel: "export", icon: Download },
];

/* ─── Context-aware organized clip tools ─── */

interface ClipToolSection {
  label: string;
  tools: ToolDef[];
}

function getClipToolSections(clipType: string | null): ClipToolSection[] | null {
  if (!clipType) return null;
  switch (clipType) {
    case "video":
      return [
        {
          label: "CLIP",
          tools: [
            { label: "Split", icon: Scissors },
            { label: "Trim", icon: Crop },
            { label: "Duplicate", icon: CopyPlus },
            { label: "Delete", icon: X as typeof Scissors },
            { label: "Replace", icon: LinkIcon },
          ],
        },
        {
          label: "PLAYBACK",
          tools: [
            { label: "Freeze", icon: Snowflake },
            { label: "Reverse", icon: Rewind },
            { label: "Speed", panel: "speed", icon: Gauge },
          ],
        },
        {
          label: "VIDEO",
          tools: [
            { label: "Adjust", panel: "adjust", icon: SlidersHorizontal },
            { label: "Filters", panel: "filters", icon: Sparkles },
            { label: "Effects", panel: "effects", icon: Zap },
            { label: "Anim", panel: "animation", icon: PlayCircle },
            { label: "Transform", panel: "transform", icon: MoveRight },
          ],
        },
        {
          label: "COMPOSITING",
          tools: [
            { label: "Mask", panel: "mask", icon: Shapes },
            { label: "Keyframe", panel: "keyframe-editor", icon: Diamond },
          ],
        },
      ];
    case "text":
      return [
        {
          label: "CLIP",
          tools: [
            { label: "Split", icon: Scissors },
            { label: "Trim", icon: Crop },
            { label: "Duplicate", icon: CopyPlus },
            { label: "Delete", icon: X as typeof Scissors },
          ],
        },
        {
          label: "TEXT",
          tools: [
            { label: "Edit", panel: "text-editor", icon: Type },
            { label: "Style", panel: "text-editor", icon: Type },
            { label: "Anim", panel: "animation", icon: PlayCircle },
            { label: "Keyframe", panel: "keyframe-editor", icon: Diamond },
          ],
        },
      ];
    case "audio":
      return [
        {
          label: "CLIP",
          tools: [
            { label: "Split", icon: Scissors },
            { label: "Trim", icon: Crop },
            { label: "Duplicate", icon: CopyPlus },
            { label: "Delete", icon: X as typeof Scissors },
          ],
        },
        {
          label: "AUDIO",
          tools: [
            { label: "Volume", panel: "audio-controls", icon: Volume2 },
            { label: "Fade", panel: "audio-controls", icon: Volume2 },
            { label: "Enhance", panel: "audio-controls", icon: Mic, ai: true },
            { label: "Isolate", panel: "audio-controls", icon: Mic2, ai: true },
            { label: "Beat", panel: "beat-workflow", icon: Music },
          ],
        },
      ];
    default:
      return [
        {
          label: "CLIP",
          tools: [
            { label: "Split", icon: Scissors },
            { label: "Trim", icon: Crop },
            { label: "Duplicate", icon: CopyPlus },
            { label: "Delete", icon: X as typeof Scissors },
          ],
        },
        {
          label: "COMPOSITING",
          tools: [
            { label: "Transform", panel: "transform", icon: MoveRight },
            { label: "Mask", panel: "mask", icon: Shapes },
            { label: "Blend", panel: "blend-modes", icon: Blend },
            { label: "Anim", panel: "animation", icon: PlayCircle },
            { label: "Effects", panel: "effects", icon: Zap },
          ],
        },
      ];
  }
}

/* Legacy flat list for search/comparison */
function getContextTools(clipType: string | null): ToolDef[] {
  const sections = getClipToolSections(clipType);
  if (!sections) return QUICK_STRIP_TOOLS;
  return sections.flatMap((s) => s.tools);
}

/* ─── Helper ─── */

function SquareIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
    </svg>
  );
}

/* ─── Panel state type ─── */

type PanelState = "collapsed" | "partial" | "full";

const COLLAPSED_H = 44;
const PARTIAL_H = 120;

/* ════════════════════════════════════════════════════════════════════════════ */
/* ════════════════════════════════════════════════════════════════════════════ */
/* ════════════════════════════════════════════════════════════════════════════ */
/* ═══ FeaturePanel — main export ════════════════════════════════════════════ */
/* ════════════════════════════════════════════════════════════════════════════ */
/* ════════════════════════════════════════════════════════════════════════════ */

export function FeaturePanel() {
  const {
    activePanel,
    setActivePanel,
    selectedClipId,
    getSelectedClip,
    splitClipAtPlayhead,
    trimClipToPlayhead,
    duplicateClip,
    deleteClip,
  } = useEditor();
  const { gate, sheet: gateSheet, hasAccess } = usePremiumGate();
  const [state, setState] = useState<PanelState>("collapsed");
  const [expandedCat, setExpandedCat] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef<{ y: number; state: PanelState }>({ y: 0, state: "collapsed" });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const clipRaw: any = getSelectedClip();
  const clipType: string | null = clipRaw?.kind ?? null;

  /* ─── Real clip actions (context quick strip: Split/Trim/Duplicate/Delete) ─── */
  const runClipAction = useCallback(
    (action: "split" | "trim" | "duplicate" | "delete") => {
      if (!selectedClipId) return;
      if (action === "split") splitClipAtPlayhead(selectedClipId);
      else if (action === "trim") trimClipToPlayhead(selectedClipId);
      else if (action === "duplicate") duplicateClip(selectedClipId);
      else if (action === "delete") deleteClip(selectedClipId);
    },
    [selectedClipId, splitClipAtPlayhead, trimClipToPlayhead, duplicateClip, deleteClip],
  );

  /* ─── Context tools ─── */
  const contextTools = useMemo(() => getContextTools(clipType), [clipType]);
  const clipSections = useMemo(() => getClipToolSections(clipType), [clipType]);

  /* ─── Search ─── */
  const searchResults = useMemo(() => {
    if (!search.trim()) return [];
    const q = search.toLowerCase();
    const results: (ToolDef & { category: string })[] = [];
    for (const cat of CATEGORIES) {
      for (const tool of cat.tools) {
        if (tool.label.toLowerCase().includes(q)) {
          results.push({ ...tool, category: cat.label });
        }
      }
    }
    return results;
  }, [search]);

  /* ─── Arrow cycle ─── */
  const cycleState = useCallback(() => {
    setState((s) => {
      if (s === "collapsed") return "partial";
      if (s === "partial") return "full";
      return "collapsed";
    });
  }, []);

  /* ─── Touch/mouse drag for swipe ─── */
  const onDragStart = useCallback(
    (e: React.TouchEvent | React.MouseEvent) => {
      const clientY = "touches" in e ? (e.touches[0]?.clientY ?? 0) : e.clientY;
      dragStartRef.current = { y: clientY, state };
      setIsDragging(true);
    },
    [state],
  );

  const onDragMove = useCallback(
    (e: React.TouchEvent | React.MouseEvent) => {
      if (!isDragging) return;
      const clientY = "touches" in e ? (e.touches[0]?.clientY ?? 0) : e.clientY;
      const delta = dragStartRef.current.y - clientY; // positive = swipe up
      const startState = dragStartRef.current.state;

      // 100px threshold to change state
      if (startState === "collapsed" && delta > 60) {
        setState("partial");
        dragStartRef.current = { y: clientY, state: "partial" };
      } else if (startState === "partial" && delta > 80) {
        setState("full");
        dragStartRef.current = { y: clientY, state: "full" };
      } else if (startState === "partial" && delta < -60) {
        setState("collapsed");
        dragStartRef.current = { y: clientY, state: "collapsed" };
      } else if (startState === "full" && delta < -80) {
        setState("partial");
        dragStartRef.current = { y: clientY, state: "partial" };
      }
    },
    [isDragging],
  );

  const onDragEnd = useCallback(() => {
    setIsDragging(false);
  }, []);

  /* ─── Tool click handler ─── */
  const handleToolClick = useCallback(
    (tool: ToolDef) => {
      if (!tool.panel) return;
      // Entitlement enforcement (real, not visual): a locked panel opens the
      // upgrade sheet instead of the tool itself.
      const def = getPanel(tool.panel);
      if (def && !hasAccess(def.entitlement)) {
        gate(def.entitlement, { name: def.title, detail: def.subtitle ?? "" });
        return;
      }
      // Tap-to-toggle: open, or close if this same tool is already open.
      setActivePanel(activePanel === tool.panel ? null : tool.panel);
    },
    [activePanel, setActivePanel, hasAccess, gate],
  );

  /* ─── Clip action click handler (Split/Trim/Duplicate/Delete in strips) ─── */
  const handleClipActionClick = useCallback(
    (tool: ToolDef) => {
      const label = tool.label.toLowerCase();
      if (label === "split") return runClipAction("split");
      if (label === "trim") return runClipAction("trim");
      if (label === "duplicate") return runClipAction("duplicate");
      if (label === "delete") return runClipAction("delete");
      return handleToolClick(tool);
    },
    [runClipAction, handleToolClick],
  );

  /* ─── Dynamic height ─── */
  const FULL_H = 320;
  const height = state === "collapsed" ? COLLAPSED_H : state === "partial" ? PARTIAL_H : FULL_H;
  const isFull = state === "full";

  return (
    <>
      {gateSheet}
      <div
        ref={panelRef}
        className="relative flex-shrink-0 bg-[oklch(0.075_0.01_265)] border-t border-border/30 overflow-hidden transition-[height] duration-300 ease-out"
        style={{ height }}
        onTouchMove={isDragging ? (onDragMove as React.TouchEventHandler) : undefined}
        onTouchEnd={isDragging ? (onDragEnd as React.TouchEventHandler) : undefined}
        onMouseMove={isDragging ? (onDragMove as React.MouseEventHandler) : undefined}
        onMouseUp={isDragging ? (onDragEnd as React.MouseEventHandler) : undefined}
      >
        {" "}
        {/* ═══ DRAG HANDLE + ARROW ═══ */}
        <div
          className="flex items-center justify-between px-3 select-none shrink-0"
          style={{ height: COLLAPSED_H }}
          onTouchStart={onDragStart as React.TouchEventHandler}
          onTouchMove={onDragMove as React.TouchEventHandler}
          onTouchEnd={onDragEnd as React.TouchEventHandler}
          onMouseDown={onDragStart as React.MouseEventHandler}
          onMouseMove={isDragging ? (onDragMove as React.MouseEventHandler) : undefined}
          onMouseUp={onDragEnd as React.MouseEventHandler}
          onMouseLeave={isDragging ? (onDragEnd as React.MouseEventHandler) : undefined}
        >
          {/* Left: handle grip */}
          <div className="flex items-center gap-2">
            <div className="w-8 h-1 rounded-full bg-white/15 mx-auto cursor-grab" />
            <span className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-wider">
              {state === "collapsed"
                ? "Tools"
                : state === "partial"
                  ? "Quick Tools"
                  : "All Features"}
            </span>
          </div>

          {/* Center: category dots when collapsed */}
          {state === "collapsed" && (
            <div className="hidden sm:flex items-center gap-1">
              {CATEGORIES.slice(0, 8).map((cat) => {
                const hasActive = cat.tools.some((t) => t.panel && activePanel === t.panel);
                return (
                  <div
                    key={cat.id}
                    className={`w-1.5 h-1.5 rounded-full transition-colors ${
                      hasActive ? "bg-gold" : "bg-white/10"
                    }`}
                  />
                );
              })}
            </div>
          )}

          {/* Right: arrow button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              cycleState();
            }}
            className="rounded-lg bg-white/5 border border-white/10 p-1.5 text-muted-foreground/60 hover:bg-white/10 hover:text-foreground/80 active:scale-90 transition-all"
            aria-label={
              state === "collapsed"
                ? "Open feature panel"
                : state === "partial"
                  ? "Expand all features"
                  : "Collapse panel"
            }
          >
            {state === "collapsed" ? (
              <ChevronUp className="size-3.5" />
            ) : state === "partial" ? (
              <ChevronUp className="size-3.5" />
            ) : (
              <ChevronDown className="size-3.5" />
            )}
          </button>
        </div>
        {/* ═══ COLLAPSED STATE: Quick Context Strip ═══ */}
        {state === "collapsed" && (
          <div
            className="absolute left-0 right-0 flex items-center gap-1 px-3 overflow-x-auto scrollbar-none"
            style={{ top: COLLAPSED_H, height: 0 }}
          >
            {/* shown via quick-strip below */}
          </div>
        )}
        {/* ═══ PARTIAL STATE: Quick Strip ═══ */}
        {state === "partial" && (
          <div className="flex-1 overflow-y-auto px-2 pb-2 scrollbar-thin">
            {clipSections ? (
              /* Organized clip sections when clip selected */
              <div className="space-y-2">
                {clipSections.map((section) => (
                  <div key={section.label}>
                    <span className="text-[7px] font-bold text-muted-foreground/40 uppercase tracking-wider px-1 mb-1 block">
                      {section.label}
                    </span>
                    <div className="flex gap-1 overflow-x-auto scrollbar-none">
                      {section.tools.map((tool) => (
                        <button
                          key={tool.label}
                          type="button"
                          onClick={() => handleClipActionClick(tool)}
                          className={`flex flex-col items-center gap-0.5 rounded-xl border px-2.5 py-2 transition-all active:scale-95 shrink-0 ${
                            tool.panel && activePanel === tool.panel
                              ? "border-primary/30 bg-primary/10 text-primary"
                              : "border-white/5 bg-white/[0.03] text-muted-foreground/50 hover:bg-white/[0.06] hover:text-foreground/70"
                          }`}
                        >
                          <tool.icon className="size-4" />
                          <span className="text-[8px] font-medium whitespace-nowrap">
                            {tool.label}
                          </span>
                          {tool.ai && (
                            <span className="text-[6px] font-bold text-gold/70 bg-gold/10 px-1 rounded">
                              AI
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* Flat quick strip when no clip selected */
              <div className="flex gap-1 min-w-max overflow-x-auto scrollbar-none">
                {contextTools.map((tool) => (
                  <button
                    key={tool.label}
                    type="button"
                    onClick={() => handleClipActionClick(tool)}
                    className={`flex flex-col items-center gap-0.5 rounded-xl border px-2.5 py-2 transition-all active:scale-95 shrink-0 ${
                      tool.panel && activePanel === tool.panel
                        ? "border-primary/30 bg-primary/10 text-primary"
                        : "border-white/5 bg-white/[0.03] text-muted-foreground/50 hover:bg-white/[0.06] hover:text-foreground/70"
                    }`}
                  >
                    <tool.icon className="size-4" />
                    <span className="text-[8px] font-medium whitespace-nowrap">{tool.label}</span>
                    {tool.ai && (
                      <span className="text-[6px] font-bold text-gold/70 bg-gold/10 px-1 rounded">
                        AI
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {/* ═══ FULL STATE: Complete Feature Catalogue ═══ */}
        {isFull && (
          <div className="flex flex-col overflow-hidden" style={{ height: FULL_H - COLLAPSED_H }}>
            {/* Search bar */}
            <div className="px-3 pb-2 shrink-0">
              <div className="flex items-center gap-2 rounded-xl bg-white/[0.04] border border-white/8 px-3 py-2">
                <Search className="size-3.5 text-muted-foreground/40" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search tools..."
                  className="flex-1 bg-transparent text-xs text-foreground/80 placeholder:text-muted-foreground/30 outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="text-muted-foreground/40 hover:text-foreground/70"
                  >
                    <X className="size-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Search results or category grid */}
            <div className="flex-1 overflow-y-auto px-2 pb-3 scrollbar-thin min-h-0">
              {search.trim() ? (
                /* Search results */
                <div className="space-y-1">
                  <p className="text-[9px] text-muted-foreground/40 px-1 py-1">
                    {searchResults.length} result{searchResults.length !== 1 ? "s" : ""}
                  </p>
                  {searchResults.map((tool, i) => (
                    <button
                      key={`${tool.label}-${i}`}
                      type="button"
                      onClick={() => handleToolClick(tool)}
                      className={`flex items-center gap-2 w-full rounded-xl border px-3 py-2 text-left transition-all active:scale-[0.98] ${
                        tool.panel && activePanel === tool.panel
                          ? "border-primary/30 bg-primary/10 text-primary"
                          : "border-white/5 bg-white/[0.02] text-muted-foreground/60 hover:bg-white/[0.05] hover:text-foreground/70"
                      }`}
                    >
                      <tool.icon className="size-3.5 shrink-0" />
                      <span className="text-[11px] font-medium flex-1">{tool.label}</span>
                      <span className="text-[8px] text-muted-foreground/30">{tool.category}</span>
                      {tool.ai && (
                        <span className="text-[6px] font-bold text-gold/70 bg-gold/10 px-1 rounded">
                          AI
                        </span>
                      )}
                      {tool.pro && (
                        <span className="text-[6px] font-bold text-primary/70 bg-primary/10 px-1 rounded">
                          PRO
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                /* Category grid */
                <div className="space-y-2">
                  {CATEGORIES.map((cat) => {
                    const isExpanded = expandedCat === cat.id;
                    const hasActive = cat.tools.some((t) => t.panel && activePanel === t.panel);
                    return (
                      <div
                        key={cat.id}
                        className="rounded-xl border border-white/5 bg-white/[0.02] overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => setExpandedCat(isExpanded ? null : cat.id)}
                          className="flex items-center gap-2 w-full px-3 py-2.5 text-left hover:bg-white/[0.03] transition-colors"
                        >
                          <cat.icon className={`size-3.5 ${cat.color}`} />
                          <span className="text-[11px] font-bold text-foreground/80 flex-1">
                            {cat.label}
                          </span>
                          <span className="text-[8px] text-muted-foreground/30">
                            {cat.tools.length}
                          </span>
                          {hasActive && <div className="w-1.5 h-1.5 rounded-full bg-gold" />}
                          <ChevronDown
                            className={`size-3 text-muted-foreground/30 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                          />
                        </button>
                        {isExpanded && (
                          <div className="px-2 pb-2 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-1">
                            {cat.tools.map((tool) => (
                              <button
                                key={tool.label}
                                type="button"
                                onClick={() => handleClipActionClick(tool)}
                                className={`flex flex-col items-center gap-0.5 rounded-lg border px-1.5 py-2 transition-all active:scale-95 ${
                                  tool.panel && activePanel === tool.panel
                                    ? "border-primary/30 bg-primary/10 text-primary"
                                    : "border-white/5 bg-white/[0.02] text-muted-foreground/45 hover:bg-white/[0.05] hover:text-foreground/70"
                                }`}
                              >
                                <tool.icon className="size-3.5" />
                                <span className="text-[7px] font-medium leading-tight text-center whitespace-nowrap overflow-hidden text-ellipsis w-full">
                                  {tool.label}
                                </span>
                                {tool.ai && (
                                  <span className="text-[5px] font-bold text-gold/60">AI</span>
                                )}
                                {tool.pro && (
                                  <span className="text-[5px] font-bold text-primary/60">PRO</span>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
