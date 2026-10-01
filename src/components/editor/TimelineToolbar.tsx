import {
  Scissors, Gauge, Crop, SlidersHorizontal, Sparkles, MoveRight, Shapes, Wand2,
  Volume2, ArrowDownToLine, Waves, Mic2, Mic, Music4,
  Type, BookOpen, Palette, Captions, LayoutTemplate,
  Play, Pause, SkipBack, SkipForward, Maximize2, Diamond,
} from "lucide-react";
import { useEditor, type ClipToolbar } from "./EditorContext";

/* ─── Tool definitions ─── */

interface ClipTool {
  label: string;
  icon: typeof Scissors;
  color?: string;
}

const clipToolbars: Record<string, ClipTool[]> = {
  "video-tools": [
    { label: "Split", icon: Scissors },
    { label: "Trim", icon: Crop },
    { label: "Speed", icon: Gauge },
    { label: "Crop", icon: Crop },
    { label: "Adjust", icon: SlidersHorizontal },
    { label: "Effects", icon: Sparkles },
    { label: "Animation", icon: MoveRight },
    { label: "Mask", icon: Shapes },
    { label: "Remove BG", icon: Wand2 },
    { label: "Keyframes", icon: Diamond },
    { label: "AI", icon: Sparkles, color: "text-gold" },
  ],
  "audio-tools": [
    { label: "Split", icon: Scissors },
    { label: "Volume", icon: Volume2 },
    { label: "Fade", icon: ArrowDownToLine },
    { label: "Clean", icon: Waves },
    { label: "Enhance", icon: Mic2 },
    { label: "Isolate", icon: Mic },
    { label: "Beat", icon: Music4 },
    { label: "EQ", icon: SlidersHorizontal },
    { label: "AI", icon: Sparkles, color: "text-gold" },
  ],
  "text-tools": [
    { label: "Edit", icon: Type },
    { label: "Font", icon: BookOpen },
    { label: "Color", icon: Palette },
    { label: "Style", icon: Wand2 },
    { label: "Animation", icon: MoveRight },
    { label: "Caption", icon: Captions },
  ],
};

/* ─── Timeline Toolbar ─── */

export function TimelineToolbar() {
  const { clipToolbar, playing, setPlaying, currentTime, totalDuration, setCurrentTime } = useEditor();

  return (
    <div className="flex flex-col border-t border-border/40 bg-[oklch(0.07_0.01_265)]">
      {/* Clip-specific toolbar */}
      {clipToolbar && <ClipSpecificToolbar tools={clipToolbars[clipToolbar] ?? []} />}

      {/* Secondary transport + clip info */}
      {clipToolbar && (
        <div className="flex items-center gap-2 px-3 py-2 border-t border-border/20 bg-[oklch(0.08_0.01_265)]">
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setCurrentTime(Math.max(0, currentTime - 1 / 30))} className="rounded-lg bg-[oklch(0.12_0.01_265)] p-2 text-muted-foreground hover:bg-[oklch(0.15_0.01_265)] hover:text-foreground active:scale-90 transition-all" aria-label="Previous frame">
              <SkipBack className="size-3.5" />
            </button>
            <button type="button" onClick={() => setPlaying(!playing)} className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-gold to-primary text-primary-foreground active:scale-90 transition-all shadow-[0_0_12px_oklch(0.82_0.16_72/0.15)]" aria-label={playing ? "Pause" : "Play"}>
              {playing ? <Pause className="size-4" /> : <Play className="size-4 ml-0.5" />}
            </button>
            <button type="button" onClick={() => setCurrentTime(Math.min(totalDuration, currentTime + 1 / 30))} className="rounded-lg bg-[oklch(0.12_0.01_265)] p-2 text-muted-foreground hover:bg-[oklch(0.15_0.01_265)] hover:text-foreground active:scale-90 transition-all" aria-label="Next frame">
              <SkipForward className="size-3.5" />
            </button>
          </div>

          {/* Progress */}
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[oklch(0.14_0.01_265)]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-gold/80 to-gold transition-[width] duration-75"
              style={{ width: `${totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0}%` }}
            />
          </div>

          <button type="button" className="rounded-lg bg-[oklch(0.12_0.01_265)] p-2 text-muted-foreground hover:bg-[oklch(0.15_0.01_265)] hover:text-foreground active:scale-90 transition-all" aria-label="Fullscreen preview">
            <Maximize2 className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ─── Clip-Specific Toolbar ─── */

function ClipSpecificToolbar({ tools }: { tools: ClipTool[] }) {
  return (
    <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 py-2 bg-[oklch(0.09_0.01_265)]">
      {tools.map(({ label, icon: Icon, color }) => (
        <button
          key={label}
          type="button"
          className="flex shrink-0 items-center gap-1.5 rounded-xl border border-border/25 bg-[oklch(0.13_0.01_265)] px-3 py-2 text-[10px] font-semibold text-foreground/60 transition-all hover:bg-[oklch(0.17_0.01_265)] hover:border-border/40 hover:text-foreground/80 active:scale-95"
        >
          <Icon className={`size-3.5 ${color ?? "text-foreground/40"}`} />
          {label}
        </button>
      ))}
    </div>
  );
}
