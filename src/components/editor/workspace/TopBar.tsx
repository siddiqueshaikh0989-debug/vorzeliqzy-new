/**
 * TopBar — VZ Editing header
 * ──────────────────────────
 * Brand → home → File / Edit / View / Help → undo / redo → Premium+ →
 * project name → save state → preview quality → export resolution → Export.
 *
 * Only implemented operations are listed in the menus. Every entry calls a
 * real EditorContext action (or a real navigation), never a stub.
 */
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Check,
  ChevronDown,
  Copy,
  Crown,
  Download,
  Home,
  Pencil,
  Redo2,
  Scissors,
  Trash2,
  Undo2,
  Upload,
  Layers,
  Magnet,
  Grid3X3,
  Ruler,
  Maximize2,
  Keyboard,
} from "lucide-react";
import { useEditor } from "../EditorContext";
import { MenuDropdown, type MenuItem } from "./ui";

/* ──────────────── small pieces ──────────────── */

function Brand() {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="VZ — home">
      <span
        className="grid size-10 shrink-0 place-items-center rounded-[13px] text-[15px] font-black italic tracking-tighter text-white"
        style={{
          backgroundImage:
            "linear-gradient(145deg, oklch(0.68 0.24 300), oklch(0.5 0.24 288) 55%, oklch(0.42 0.2 275))",
          boxShadow: "0 10px 24px -12px oklch(0.62 0.25 297 / 0.95), inset 0 1px 0 oklch(1 0 0 / 0.25)",
        }}
      >
        VZ
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate text-[13px] font-extrabold tracking-[-0.01em] text-white sm:text-[15px]">
          VZ EDITING
        </span>
        <span className="hidden truncate text-[9.5px] font-medium tracking-[0.02em] text-white/35 sm:block">
          Create Beyond Limits
        </span>
      </span>
    </Link>
  );
}

function Pill({
  children,
  onClick,
  className = "",
  title,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-white/[0.07] bg-white/[0.03] px-2.5 text-[11.5px] font-semibold text-white/70 transition-colors hover:border-white/15 hover:bg-white/[0.06] hover:text-white ${className}`}
    >
      {children}
    </button>
  );
}

/* ──────────────── top bar ──────────────── */

export function TopBar({
  onExport,
  onOpenMedia,
  resolution,
  onResolution,
}: {
  onExport: () => void;
  onOpenMedia?: () => void;
  resolution: string;
  onResolution: (value: string) => void;
}) {
  const editor = useEditor();
  const canUndo = editor.undoStack.length > 0;
  const canRedo = editor.redoStack.length > 0;
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(editor.projectName);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingName) nameRef.current?.select();
  }, [editingName]);

  useEffect(() => setDraftName(editor.projectName), [editor.projectName]);

  const commitName = () => {
    const next = draftName.trim();
    if (next && next !== editor.projectName) editor.setProjectName(next);
    else setDraftName(editor.projectName);
    setEditingName(false);
  };

  const FILTER_ITEMS: MenuItem[] = [
    { kind: "header", label: "Project" },
    { kind: "item", label: "Save project", shortcut: "⌘S", onSelect: () => editor.saveNow() },
    { kind: "item", label: "Rename project", onSelect: () => setEditingName(true) },
    { kind: "sep" },
    { kind: "header", label: "Media" },
    { kind: "item", label: "Import media…", shortcut: "⌘I", onSelect: () => onOpenMedia?.() },
    { kind: "sep" },
    { kind: "header", label: "Delivery" },
    { kind: "item", label: "Export video…", onSelect: onExport },
  ];

  const EDIT_ITEMS: MenuItem[] = [
    { kind: "header", label: "History" },
    { kind: "item", label: "Undo", shortcut: "⌘Z", onSelect: () => editor.undo(), disabled: !canUndo },
    { kind: "item", label: "Redo", shortcut: "⇧⌘Z", onSelect: () => editor.redo(), disabled: !canRedo },
    { kind: "sep" },
    { kind: "header", label: "Clip" },
    {
      kind: "item",
      label: "Split at playhead",
      shortcut: "⌘K",
      disabled: !editor.selectedClipId,
      onSelect: () => editor.selectedClipId && editor.splitClipAtPlayhead(editor.selectedClipId),
    },
    {
      kind: "item",
      label: "Duplicate",
      disabled: !editor.selectedClipId,
      onSelect: () => editor.selectedClipId && editor.duplicateClip(editor.selectedClipId),
    },
    {
      kind: "item",
      label: "Copy",
      disabled: !editor.selectedClipId,
      onSelect: () => editor.selectedClipId && editor.copyClip(editor.selectedClipId),
    },
    { kind: "item", label: "Paste", disabled: !editor.clipboard, onSelect: () => editor.pasteClip() },
    {
      kind: "item",
      label: "Copy adjustments",
      disabled: !editor.selectedClipId,
      onSelect: () => editor.selectedClipId && editor.copyAdjustments(editor.selectedClipId),
    },
    {
      kind: "item",
      label: "Paste adjustments",
      disabled: !editor.selectedClipId,
      onSelect: () => editor.selectedClipId && editor.pasteAdjustments(editor.selectedClipId),
    },
    { kind: "sep" },
    {
      kind: "item",
      label: "Ripple delete",
      shortcut: "⌫",
      disabled: !editor.selectedClipId,
      onSelect: () => editor.selectedClipId && editor.rippleDeleteClip(editor.selectedClipId),
    },
  ];

  const VIEW_ITEMS: MenuItem[] = [
    { kind: "header", label: "Overlays" },
    { kind: "item", label: `${editor.showSafeArea ? "Hide" : "Show"} safe area`, onSelect: () => editor.toggleSafeArea() },
    { kind: "item", label: `${editor.showGrid ? "Hide" : "Show"} grid`, onSelect: () => editor.toggleGrid() },
    { kind: "item", label: `${editor.showRulers ? "Hide" : "Show"} rulers`, onSelect: () => editor.toggleRulers() },
    { kind: "sep" },
    { kind: "header", label: "Timeline" },
    { kind: "item", label: `${editor.snapping ? "Disable" : "Enable"} snapping`, onSelect: () => editor.toggleSnapping() },
    { kind: "item", label: "Reset zoom to 100%", onSelect: () => editor.setZoom(1) },
    {
      kind: "item",
      label: editor.timelineFullscreen ? "Exit timeline focus" : "Timeline focus mode",
      onSelect: () => editor.toggleTimelineFullscreen(),
    },
  ];

  const HELP_ITEMS: MenuItem[] = [
    { kind: "header", label: "Help" },
    { kind: "item", label: "Keyboard shortcuts", onSelect: () => setShortcutsOpen(true) },
    { kind: "sep" },
    {
      kind: "item",
      label: "VZ feature catalogue (25 tools)",
      onSelect: () => editor.setActivePanel("final-quality-control"),
    },
  ];

  const qualityOptions: { id: "full" | "half" | "draft"; label: string }[] = [
    { id: "full", label: "Full" },
    { id: "half", label: "Half" },
    { id: "draft", label: "Draft" },
  ];
  const activeQuality = editor.bypassVisuals ? "draft" : "full";

  return (
    <header className="relative z-40 shrink-0 border-b border-white/[0.06] bg-[oklch(0.095_0.016_280)]">
      <div className="flex h-14 items-center gap-2 px-2.5 sm:h-16 sm:gap-3 sm:px-4">
        <Brand />

        {/* ── centre: home + menus + history (desktop) ── */}
        <div className="ml-2 hidden items-center gap-0.5 xl:flex">
          <Link
            to="/"
            className="grid size-9 place-items-center rounded-[10px] text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white"
            aria-label="Home"
            title="Home"
          >
            <Home className="size-4" />
          </Link>
          <div className="mx-1 h-5 w-px bg-white/10" />
          <MenuDropdown label="File" items={FILTER_ITEMS} />
          <MenuDropdown label="Edit" items={EDIT_ITEMS} />
          <MenuDropdown label="View" items={VIEW_ITEMS} />
          <MenuDropdown label="Help" items={HELP_ITEMS} />
          <div className="mx-1 h-5 w-px bg-white/10" />
          <button
            type="button"
            onClick={() => editor.undo()}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo (⌘Z)"
            className="grid size-9 place-items-center rounded-[10px] text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-25"
          >
            <Undo2 className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.redo()}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo (⇧⌘Z)"
            className="grid size-9 place-items-center rounded-[10px] text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-25"
          >
            <Redo2 className="size-4" />
          </button>
        </div>

        {/* ── right cluster ── */}
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {/* mobile undo / redo */}
          <div className="flex items-center gap-0.5 xl:hidden">
            <button
              type="button"
              onClick={() => editor.undo()}
              disabled={!canUndo}
              aria-label="Undo"
              className="grid size-8 place-items-center rounded-lg text-white/60 disabled:opacity-25"
            >
              <Undo2 className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => editor.redo()}
              disabled={!canRedo}
              aria-label="Redo"
              className="grid size-8 place-items-center rounded-lg text-white/40 disabled:opacity-25"
            >
              <Redo2 className="size-4" />
            </button>
            <div className="mx-1 h-5 w-px bg-white/10" />
          </div>

          <Link
            to="/premium"
            className="vz-premium-pill inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[10px] px-2 text-[11px] font-bold sm:h-9 sm:px-3 sm:text-[11.5px]"
            title="Premium+"
          >
            <Crown className="size-3.5" />
            <span className="hidden md:inline">Premium+</span>
          </Link>

          {/* project name */}
          <div className="hidden items-center rounded-[10px] border border-white/[0.07] bg-white/[0.03] pl-2.5 pr-1 md:flex">
            {editingName ? (
              <input
                ref={nameRef}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={commitName}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitName();
                  if (e.key === "Escape") {
                    setDraftName(editor.projectName);
                    setEditingName(false);
                  }
                }}
                autoFocus
                className="h-9 w-36 bg-transparent text-[11.5px] font-semibold text-white outline-none"
                aria-label="Project name"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingName(true)}
                className="flex h-9 max-w-[180px] items-center gap-1.5 text-[11.5px] font-semibold text-white/85"
                title="Rename project"
              >
                <span className="truncate">{editor.projectName}</span>
                <ChevronDown className="size-3 shrink-0 text-white/35" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditingName((v) => !v)}
              aria-label="Rename project"
              className="ml-1 grid size-7 place-items-center rounded-md text-white/40 hover:bg-white/[0.07] hover:text-white"
            >
              <Pencil className="size-3" />
            </button>
          </div>

          {/* save state */}
          <span
            className={`hidden h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-[11px] font-semibold lg:inline-flex ${
              editor.isDirty ? "text-amber-300/90" : "text-emerald-400"
            }`}
            title={editor.isDirty ? "Unsaved changes" : "All changes saved"}
          >
            <span
              className={`grid size-4 place-items-center rounded-full ${
                editor.isDirty ? "bg-amber-400/15" : "bg-emerald-500/20"
              }`}
            >
              <Check className="size-2.5" />
            </span>
            <span className="hidden xl:inline">{editor.saveStatus === "saving" ? "Saving" : editor.isDirty ? "Unsaved" : "Saved"}</span>
          </span>

          {/* preview quality */}
          <div className="hidden items-center gap-1.5 text-[11.5px] text-white/55 lg:flex">
            <span className="text-white/35">Preview</span>
            <MenuDropdown
              label={activeQuality === "draft" ? "Draft" : "Full"}
              align="right"
              items={qualityOptions.map((q) => ({
                kind: "item" as const,
                label: q.id === activeQuality ? `✓ ${q.label}` : q.label,
                onSelect: () => editor.setBypassVisuals(q.id === "draft"),
              }))}
            />
          </div>

          {/* export resolution */}
          <div className="hidden sm:block">
            <MenuDropdown
              label={resolution}
              align="right"
              items={[
                { kind: "header", label: "Export resolution" },
                ...["720P", "1080P", "2K", "4K"].map((r) => ({
                  kind: "item" as const,
                  label: r === resolution ? `✓ ${r}` : r,
                  onSelect: () => onResolution(r),
                })),
              ]}
            />
          </div>

          <button
            type="button"
            onClick={onExport}
            className="vz-primary-btn inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[12px] font-bold sm:px-3.5"
          >
            <Download className="size-4" />
            <span className="hidden sm:inline">Export</span>
            <ChevronDown className="hidden size-3 opacity-70 sm:block" />
          </button>
        </div>
      </div>

      {shortcutsOpen && (
        <div className="fixed inset-0 z-[320] grid place-items-center bg-black/65 p-4" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="Close"
            className="absolute inset-0"
            onClick={() => setShortcutsOpen(false)}
          />
          <div className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-white/10 bg-[oklch(0.16_0.022_279)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
              <span className="flex items-center gap-2 text-[12px] font-bold text-white">
                <Keyboard className="size-3.5 text-primary" /> Keyboard shortcuts
              </span>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="rounded-md px-2 py-1 text-[10px] font-semibold text-white/50 hover:text-white"
              >
                Close
              </button>
            </div>
            <ul className="divide-y divide-white/[0.05] px-4 py-2">
              {[
                ["Space", "Play / pause"],
                ["⌘/Ctrl + Z", "Undo"],
                ["⇧⌘/Ctrl + Z", "Redo"],
                ["⌘/Ctrl + S", "Save project"],
                ["⌘/Ctrl + I", "Open media import"],
                ["Delete", "Ripple delete selection"],
                ["← / →", "Step 0.1s"],
                ["F", "Timeline focus mode"],
                ["S", "Toggle snapping"],
              ].map(([key, label]) => (
                <li key={key} className="flex items-center justify-between gap-3 py-1.5">
                  <span className="text-[11px] text-white/60">{label}</span>
                  <kbd className="rounded border border-white/10 bg-black/40 px-1.5 py-0.5 text-[10px] font-semibold text-white/70">
                    {key}
                  </kbd>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </header>
  );
}

/* re-exported so other docks can reuse the same icon set */
export const TopBarIcons = { Scissors, Trash2, Copy, Layers, Magnet, Grid3X3, Ruler, Maximize2, Upload };
