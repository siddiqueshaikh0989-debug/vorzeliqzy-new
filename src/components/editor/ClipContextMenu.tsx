import {
  Scissors, Crop, Copy, Trash2, Snowflake, Rewind, Gauge, SlidersHorizontal, Sparkles, MoveRight,
  Shapes, Diamond, Clipboard, RefreshCw, Lock, Unlock, ChevronRight,
} from "lucide-react";

export interface ContextMenuItem {
  label: string;
  icon: typeof Scissors;
  kbd?: string;
  danger?: boolean;
  premium?: boolean;
  submenu?: string;
}

const CLIP_MENU_ITEMS: ContextMenuItem[] = [
  { label: "Split at Playhead", icon: Scissors, kbd: "S" },
  { label: "Trim", icon: Crop },
  { label: "Duplicate", icon: Copy, kbd: "⌘D" },
  { label: "Delete", icon: Trash2, kbd: "⌫", danger: true },
  { divider: true } as any,
  { label: "Freeze Frame", icon: Snowflake },
  { label: "Reverse", icon: Rewind },
  { label: "Speed", icon: Gauge, submenu: "speed" },
  { label: "Adjust", icon: SlidersHorizontal, submenu: "adjust" },
  { label: "Filters", icon: Sparkles, submenu: "filters" },
  { label: "Effects", icon: Sparkles, submenu: "effects" },
  { divider: true } as any,
  { label: "Animation", icon: MoveRight, submenu: "animation" },
  { label: "Transform", icon: Shapes, submenu: "transform" },
  { label: "Mask", icon: Shapes, submenu: "mask" },
  { label: "Keyframes", icon: Diamond, submenu: "keyframes" },
  { divider: true } as any,
  { label: "Copy", icon: Clipboard, kbd: "⌘C" },
  { label: "Paste", icon: Clipboard, kbd: "⌘V" },
  { label: "Replace", icon: RefreshCw },
];

interface ClipContextMenuProps {
  x: number;
  y: number;
  onClose: () => void;
  onAction?: (action: string) => void;
}

export function ClipContextMenu({ x, y, onClose, onAction }: ClipContextMenuProps) {
  const maxX = typeof window !== "undefined" ? window.innerWidth - 220 : x;
  const maxY = typeof window !== "undefined" ? window.innerHeight - 500 : y;

  return (
    <div
      className="fixed z-50 rounded-xl border border-border/50 bg-[oklch(0.10_0.01_265)] shadow-[0_16px_48px_-16px_rgba(0,0,0,0.7)] p-1 min-w-[200px] max-h-[80vh] overflow-y-auto"
      style={{ left: Math.min(x, maxX), top: Math.min(y, maxY) }}
      onClick={(e) => e.stopPropagation()}
    >
      {CLIP_MENU_ITEMS.map((item, i) => {
        if ("divider" in item && item.divider) {
          return <div key={i} className="my-1 border-t border-border/20" />;
        }
        const { label, icon: Icon, kbd, danger, premium, submenu } = item as ContextMenuItem;
        return (
          <button
            key={label}
            type="button"
            onClick={() => { onAction?.(label.toLowerCase()); onClose(); }}
            className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[11px] font-medium transition-all group ${
              danger ? "text-red-400 hover:bg-red-500/10" : "text-foreground/80 hover:bg-[oklch(0.15_0.01_265)]"
            }`}
          >
            <Icon className="size-3.5 shrink-0" />
            <span className="flex-1 text-left">{label}</span>
            {premium && <span className="text-[7px] rounded bg-gold/10 text-gold/50 px-1 py-px font-bold shrink-0">PRO</span>}
            {kbd && <kbd className="text-[8px] text-muted-foreground/30 font-mono shrink-0">{kbd}</kbd>}
            {submenu && <ChevronRight className="size-3 text-muted-foreground/30 shrink-0" />}
          </button>
        );
      })}
    </div>
  );
}
