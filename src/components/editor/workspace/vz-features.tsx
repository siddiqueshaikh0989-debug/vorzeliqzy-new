/**
 * VZ features catalogue
 * ─────────────────────
 * Single source of truth for the 25 VZ Editing features (F001–F025).
 * Used by the left rail, the section workspace, and the feature panel so
 * every list shows the same codes, labels and descriptions.
 */
import {
  RotateCcw,
  RotateCw,
  FlipHorizontal,
  Move,
  Layers,
  Film,
  Volume2,
  Palette,
  Diamond,
  Grid3X3,
  Ruler,
  Eye,
  EyeOff,
  Sliders,
  Plus,
  ArrowRightLeft,
  Wand2,
  Handshake,
  Music,
  Filter,
  Smartphone,
  FileText,
  Type,
  Square,
  PenTool,
  Sun,
  Sparkles,
  Activity,
  Layout,
  Clipboard,
  Clock,
  Bold,
  Wind,
  Monitor,
  FileUp,
  ChartNoAxesColumn,
  Bookmark,
  Maximize2,
  Minimize2,
  Home,
  PanelsLeftRight,
  Columns,
  ArrowDownToLine,
  ListTodo,
  List,
  PictureInPicture,
  Scissors,
  Atom,
  GripVertical,
  GripHorizontal,
  PanelLeft,
  PanelRight,
  PanelBottom,
  Circle,
  MousePointer,
  Spline,
  TrendingUp,
  SkipForward,
  Moon,
  CircleDot,
  BarChart3,
  CheckCircle,
  CircleCheck
} from "lucide-react";
import type { ComponentType } from "react";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type VzFeatureIcon = ComponentType<{ className?: string }>;

export interface VzFeature {
  code: string;
  label: string;
  panel: string;
  icon: VzFeatureIcon;
  description: string;
  group: string;
}



/* ──────────────── the 25 features ──────────────── */

export const VZ_FEATURES: VzFeature[] = [
  { code: "F001", label: "Trim Cursor", panel: "trim-cursor", icon: MousePointer, group: "Timeline", description: "Smart trim cursor for frame-accurate in/out points on any clip." },
  { code: "F002", label: "Ripple Cut", panel: "ripple-cut", icon: Spline, group: "Timeline", description: "Cut a clip and close the gap instantly, no buildup." },
  { code: "F003", label: "Time Shift", panel: "time-shift", icon: ArrowRightLeft, group: "Timeline", description: "Offset a clip in time without moving the playhead." },
  { code: "F004", label: "Speed Ramp", panel: "speed-ramp", icon: TrendingUp, group: "Speed", description: "Keyframed speed changes from slow-mo to fast-forward on one clip." },
  { code: "F005", label: "Clip Overlay", panel: "clip-overlay", icon: Layers, group: "Compositing", description: "Picture-in-picture and picture-out-of-picture overlays." },
  { code: "F006", label: "Inline Slate", panel: "inline-slate", icon: Type, group: "Text", description: "Timed title slate with live text editing." },
  { code: "F007", label: "Edit Anchor", panel: "edit-anchor", icon: Circle, group: "Transform", description: "Custom pivot point for every transform." },
  { code: "F008", label: "Field Slate", panel: "field-slate", icon: List, group: "Text", description: "Split-screen title cards for interviews." },
  { code: "F009", label: "Reframe Center", panel: "reframe-center", icon: Maximize2, group: "Crop", description: "Auto reframes a clip to the action with a centred focus." },
  { code: "F010", label: "Grid Overlay", panel: "grid-overlay", icon: Grid3X3, group: "View", description: "Rule-of-thirds and composition guides." },
  { code: "F011", label: "Slate Grid", panel: "slate-grid", icon: Square, group: "View", description: "Multi-column slate grid for multi-track titles." },
  { code: "F012", label: "Frame Lock", panel: "frame-lock", icon: GripHorizontal, group: "Lock", description: "Lock any clip to the frame so it never drifts." },
  { code: "F013", label: "Retimer Track", panel: "retimer-track", icon: RotateCcw, group: "Motion", description: "Cycle through a track of stills at adjustable frame rates." },
  { code: "F014", label: "Timeline Slate", panel: "timeline-slate", icon: Clock, group: "Time", description: "Add timed slates and markers with one click." },
  { code: "F015", label: "Cycle Playhead", panel: "cycle-playhead", icon: SkipForward, group: "Transport", description: "Step the playhead through clips in sequence." },
  { code: "F016", label: "Fade to Black", panel: "fade-to-black", icon: Moon, group: "Transitions", description: "Fade-to-black transition with duration control." },
  { code: "F017", label: "Edge Sharpen", panel: "edge-sharpen", icon: TrendingUp, group: "Effects", description: "Reel-edge sharpening for clean final output." },
  { code: "F018", label: "Field Mask", panel: "field-mask", icon: CircleDot, group: "Mask", description: "Apply a mask to a single field of a frame." },
  { code: "F019", label: "Field Corridor", panel: "field-corridor", icon: ArrowDownToLine, group: "Mask", description: "Force a clip into a predefined colour corridor." },
  { code: "F020", label: "Video Scopes", panel: "video-scopes", icon: BarChart3, group: "QC", description: "Waveform and vectorscope monitors for colour grading." },
  { code: "F021", label: "Edit Check", panel: "edit-check", icon: CheckCircle, group: "QC", description: "Automated edit-quality checks and fault warnings." },
  { code: "F022", label: "Speed Curve Editor", panel: "speed-curve-editor", icon: Spline, group: "Speed", description: "Graphical speed curve editor for complex ramps." },
  { code: "F023", label: "Effects Preview", panel: "effects-preview", icon: Eye, group: "Effects", description: "Live A/B preview of every effect before applying." },
  { code: "F024", label: "Keyframe Master", panel: "keyframe-editor", icon: Diamond, group: "Animate", description: "Full keyframe graph for positions, scale, rotation and opacity." },
  { code: "F025", label: "Final Quality Control", panel: "final-quality-control", icon: CircleCheck, group: "QC", description: "One-click render check against every QC rule in the project." },
];

export const VZ_FEATURE_COUNT = VZ_FEATURES.length;

export function getVzFeatureByCode(code: string): VzFeature | undefined {
  return VZ_FEATURES.find((f) => f.code === code);
}

export function getVzFeatureByPanel(panel: string): VzFeature | undefined {
  return VZ_FEATURES.find((f) => f.panel === panel);
}
