/**
 * Rail — the creative tool rail
 * ─────────────────────────────
 * Vertical navigation for the ten creative workspaces plus the VZ tool
 * catalogue entry. The active item is the electrically-purple card from the
 * reference design. Each click changes the panel rendered in ToolColumn.
 */
import {
  Blend,
  Captions,
  Film,
  LayoutTemplate,
  Smile,
  Sparkles,
  Sun,
  Type,
  Volume2,
  Wand2,
  Hexagon,
} from "lucide-react";

export const SECTIONS = [
  { id: "media", label: "Media", icon: Film },
  { id: "audio", label: "Audio", icon: Volume2 },
  { id: "text", label: "Text", icon: Type },
  { id: "captions", label: "Captions", icon: Captions },
  { id: "stickers", label: "Stickers", icon: Smile },
  { id: "transitions", label: "Transitions", icon: Blend },
  { id: "effects", label: "Effects", icon: Wand2 },
  { id: "filters", label: "Filters", icon: Sun },
  { id: "templates", label: "Templates", icon: LayoutTemplate },
  { id: "ai", label: "AI Tools", icon: Sparkles },
] as const;

export type EditorSection = (typeof SECTIONS)[number]["id"];

export function Rail({
  active,
  onChange,
  onOpenVz,
  vzActive,
}: {
  active: EditorSection;
  onChange: (section: EditorSection) => void;
  onOpenVz: () => void;
  vzActive: boolean;
}) {
  return (
    <nav
      aria-label="Editor sections"
      className="flex w-[62px] shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-white/[0.06] bg-[oklch(0.1_0.017_280)] px-1.5 py-2 sm:w-[78px] sm:px-2 xl:w-[86px]"
    >
      {SECTIONS.map((item) => {
        const Icon = item.icon;
        const isActive = active === item.id && !vzActive;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            aria-pressed={isActive}
            aria-label={item.label}
            data-active={isActive}
            className="vz-rail-item shrink-0"
          >
            <Icon className="size-[18px]" strokeWidth={2} />
            <span className="max-w-full truncate text-[9px] font-semibold leading-none tracking-[-0.01em]">
              {item.label}
            </span>
          </button>
        );
      })}

      <div className="mt-1 border-t border-white/[0.06] pt-1">
        <button
          type="button"
          onClick={onOpenVz}
          aria-pressed={vzActive}
          data-active={vzActive}
          aria-label="VZ tools"
          className="vz-rail-item shrink-0"
        >
          <Hexagon className="size-[18px]" strokeWidth={2} />
          <span className="text-[9px] font-semibold leading-none">VZ Tools</span>
        </button>
      </div>
    </nav>
  );
}
