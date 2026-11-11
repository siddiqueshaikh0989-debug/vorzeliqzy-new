/**
 * TimelineDock — professional multitrack timeline shell
 * ────────────────────────────────────────────────────
 * The toolbar exposes the editing commands from the reference design; the
 * tracks, ruler, clips, waveforms and playhead are the existing Timeline
 * engine (drag / trim / split / snapping / zoom all live there).
 */
import {
  ClipboardPaste,
  CopyPlus,
  Maximize2,
  Scissors,
  Trash2,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Type,
  MapPin,
} from "lucide-react";
import { useEditor } from "../EditorContext";
import { Timeline } from "../Timeline";
import { MenuDropdown } from "./ui";

function ToolButton({
  icon,
  label,
  onClick,
  disabled,
  active,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`grid size-8 shrink-0 place-items-center rounded-lg transition-colors disabled:opacity-25 ${
        active
          ? "bg-primary/20 text-primary"
          : "text-white/55 hover:bg-white/[0.07] hover:text-white"
      }`}
    >
      {icon}
    </button>
  );
}

export function TimelineDock() {
  const editor = useEditor();
  const hasSelection = !!editor.selectedClipId;

  return (
    <section
      aria-label="Timeline"
      className="vz-card flex min-h-0 shrink-0 flex-col overflow-hidden bg-[oklch(0.12_0.015_280)]"
      style={{ height: "min(44vh, 380px)" }}
    >
      {/* toolbar — futuristic timeline chrome */}
      <div className="no-scrollbar flex h-10 shrink-0 items-center gap-0.5 overflow-x-auto border-b border-white/[0.06] px-2 bg-[oklch(0.12_0.015_280)]">
        <div className="flex items-center gap-1">
          <div className={"sync-indicator flex items-center gap-1.5"}>
            <div className={"sync-indicator-dot"} />
            <span className={"text-[10px] font-bold tracking-wider " + (editor.playing ? "text-vz-cyan" : "text-white/40")}>
              TR
            </span>
          </div>
        </div>

        <ToolButton icon={<Undo2 className="size-4" />} label="Undo" onClick={() => editor.undo()} disabled={!editor.undoStack.length} />
        <ToolButton icon={<Redo2 className="size-4" />} label="Redo" onClick={() => editor.redo()} disabled={!editor.redoStack.length} />

        <div className="mx-1 h-5 w-px shrink-0 bg-white/10" />

        <ToolButton
          icon={<Scissors className="size-4" />}
          label="Split at playhead"
          disabled={!hasSelection}
          onClick={() => editor.selectedClipId && editor.splitClipAtPlayhead(editor.selectedClipId)}
        />
        <ToolButton
          icon={<Trash2 className="size-4" />}
          label="Ripple delete"
          disabled={!hasSelection}
          onClick={() => editor.selectedClipId && editor.rippleDeleteClip(editor.selectedClipId)}
        />
        <ToolButton
          icon={<CopyPlus className="size-4" />}
          label="Duplicate clip"
          disabled={!hasSelection}
          onClick={() => editor.selectedClipId && editor.duplicateClip(editor.selectedClipId)}
        />
        <ToolButton
          icon={<ClipboardPaste className="size-4" />}
          label="Paste"
          disabled={!editor.clipboard}
          onClick={() => editor.pasteClip()}
        />
        <ToolButton icon={<Type className="size-4" />} label="Add text" onClick={() => editor.addTextClip("New Title")} />
        <ToolButton icon={<MapPin className="size-4" />} label="Add marker" onClick={() => editor.addMarker(editor.currentTime, "Marker")} />

        <div className="mx-1 h-5 w-px shrink-0 bg-white/10" />

        <MenuDropdown
          label={editor.timelineMode === "pro" ? "Timeline" : "Easy"}
          items={[
            { kind: "header", label: "Timeline mode" },
            {
              kind: "item",
              label: editor.timelineMode === "pro" ? "✓ Pro mode" : "Pro mode",
              onSelect: () => editor.setTimelineMode("pro"),
            },
            {
              kind: "item",
              label: editor.timelineMode === "easy" ? "✓ Easy mode" : "Easy mode",
              onSelect: () => editor.setTimelineMode("easy"),
            },
            { kind: "sep" },
            {
              kind: "item",
              label: editor.snapping ? "Disable snapping" : "Enable snapping",
              onSelect: () => editor.toggleSnapping(),
            },
            {
              kind: "item",
              label: editor.timelineFullscreen ? "Exit focus mode" : "Timeline focus mode",
              onSelect: () => editor.toggleTimelineFullscreen(),
            },
          ]}
        />

        <div className="ml-auto flex shrink-0 items-center gap-1 pl-2">
          <ToolButton
            icon={<ZoomOut className="size-4" />}
            label="Zoom out"
            onClick={() => editor.setZoom(Math.max(0.1, editor.zoom - 0.15))}
          />
          <input
            type="range"
            min={0.1}
            max={4}
            step={0.05}
            value={editor.zoom}
            onChange={(e) => editor.setZoom(Number(e.target.value))}
            aria-label="Timeline zoom"
            className="vz-slider w-16 sm:w-24"
            style={{ ["--vz-pct" as string]: `${Math.round(((editor.zoom - 0.1) / 3.9) * 100)}%` }}
          />
          <ToolButton
            icon={<ZoomIn className="size-4" />}
            label="Zoom in"
            onClick={() => editor.setZoom(Math.min(4, editor.zoom + 0.15))}
          />
          <ToolButton
            icon={<Maximize2 className="size-4" />}
            label={editor.timelineFullscreen ? "Exit focus mode" : "Focus mode"}
            onClick={() => editor.toggleTimelineFullscreen()}
          />
        </div>
      </div>

      {/* engine */}
      <div className="min-h-0 flex-1">
        <Timeline chrome={false} />
      </div>
    </section>
  );
}
