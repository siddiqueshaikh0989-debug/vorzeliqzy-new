/**
 * QuickActionBar — Context-sensitive toolbar above the timeline.
 * Adapts to the selected clip type: video, text, audio.
 */
import {
  Scissors, Crop, Gauge, Volume2, SlidersHorizontal, Sparkles,
  MoveRight, Diamond, Type, Captions, Palette, Music4, Mic2,
  Crosshair, Eye, Wand2, Shapes, Pipette, Layers, Sun, Clapperboard,
} from "lucide-react";
import { useEditor, type ToolPanel } from "./EditorContext";

interface QuickAction {
  label: string;
  icon: typeof Scissors;
  panel: ToolPanel;
}

const videoActions: QuickAction[] = [
  { label: "Split", icon: Scissors, panel: "speed" },
  { label: "Transform", icon: Crop, panel: "transform" },
  { label: "Speed", icon: Gauge, panel: "speed" },
  { label: "Color", icon: SlidersHorizontal, panel: "adjust" },
  { label: "Effects", icon: Sparkles, panel: "effects" },
  { label: "Animate", icon: MoveRight, panel: "animation" },
  { label: "Anime", icon: Clapperboard, panel: "anime-studio" },
  { label: "Keyframe", icon: Diamond, panel: "keyframe-editor" },
  { label: "AI", icon: Sparkles, panel: "ai" },
];

const textActions: QuickAction[] = [
  { label: "Edit", icon: Type, panel: "text-editor" },
  { label: "Style", icon: Palette, panel: "text-editor" },
  { label: "Animate", icon: MoveRight, panel: "animation" },
  { label: "Track", icon: Crosshair, panel: "motion-tracking" },
  { label: "AI", icon: Sparkles, panel: "ai" },
];

const audioActions: QuickAction[] = [
  { label: "Volume", icon: Volume2, panel: "audio-controls" },
  { label: "Fade", icon: Sun, panel: "audio-controls" },
  { label: "Enhance", icon: Sparkles, panel: "audio-controls" },
  { label: "Isolate", icon: Mic2, panel: "audio-controls" },
  { label: "Beat", icon: Music4, panel: "beat-workflow" },
  { label: "Mixer", icon: Volume2, panel: "audio-mixer" },
  { label: "AI", icon: Sparkles, panel: "ai" },
];

const overlayActions: QuickAction[] = [
  { label: "Transform", icon: Crop, panel: "transform" },
  { label: "Mask", icon: Shapes, panel: "mask" },
  { label: "Blend", icon: Layers, panel: "blend-modes" },
  { label: "Chroma", icon: Pipette, panel: "chroma-key" },
  { label: "Track", icon: Crosshair, panel: "motion-tracking" },
  { label: "Animate", icon: MoveRight, panel: "animation" },
  { label: "Effects", icon: Sparkles, panel: "effects" },
];

export function QuickActionBar() {
  const { selectedClipId, getSelectedClip, activePanel, setActivePanel } = useEditor();
  const clip = getSelectedClip();

  if (!clip) return null;

  let actions: QuickAction[];
  switch (clip.kind) {
    case "text":
      actions = textActions;
      break;
    case "audio":
      actions = audioActions;
      break;
    case "overlay":
      actions = overlayActions;
      break;
    default:
      actions = videoActions;
  }

  const kindColors: Record<string, string> = {
    video: "bg-[oklch(0.35_0.06_260)]",
    text: "bg-[oklch(0.40_0.08_180)]",
    audio: "bg-[oklch(0.42_0.10_140)]",
    overlay: "bg-[oklch(0.38_0.05_220)]",
  };

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 border-b border-border/20 bg-[oklch(0.085_0.01_265)] shrink-0">
      {/* Clip indicator */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className={`w-1 h-4 rounded-full ${kindColors[clip.kind] ?? "bg-foreground/30"}`} />
        <span className="text-[9px] font-bold text-foreground/60 truncate max-w-[80px]">{clip.label}</span>
      </div>

      <div className="h-3 w-px bg-border/20 shrink-0" />

      {/* Quick actions */}
      <div className="flex gap-0.5 overflow-x-auto no-scrollbar">
        {actions.map((action) => {
          const ActionIcon = action.icon;
          const isActive = activePanel === action.panel;
          return (
            <button
              key={action.label}
              type="button"
              onClick={() => setActivePanel(isActive ? null : action.panel)}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[9px] font-semibold whitespace-nowrap transition-all ${
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground/50 hover:bg-surface hover:text-foreground/70"
              }`}
            >
              <ActionIcon className="size-3" />
              <span className="hidden sm:inline">{action.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
