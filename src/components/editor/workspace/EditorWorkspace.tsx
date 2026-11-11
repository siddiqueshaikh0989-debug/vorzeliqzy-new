/**
 * EditorWorkspace — VZ Editing professional workspace
 * ──────────────────────────────────────────────────
 *   ┌───────────────────────────────────────────────────────────────┐
 *   │ TopBar  brand · menus · history · Premium+ · project · export │
 *   ├──────┬────────────┬──────────────────────────┬────────────────┤
 *   │ Rail │ ToolColumn │        Stage             │  Inspector     │
 *   │      │ (media/    │  preview + transport     │  (transform,   │
 *   │      │  tools)    │                          │   effects…)    │
 *   │      │            ├──────────────────────────┤                │
 *   │      │            │        Timeline          │                │
 *   └──────┴────────────┴──────────────────────────┴────────────────┘
 *
 * Phones get the same panels as bottom sheets plus a touch quick-edit bar;
 * nothing is duplicated, the panel DOM node is reused in both layouts.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { SlidersHorizontal, X, Wand2, Sparkles, Plus, Scissors, Gauge, Star, Activity, Trash2, Filter, PanelBottomClose } from "lucide-react";
import { useEditor } from "../EditorContext";
import { TopBar } from "./TopBar";
import { Rail, type EditorSection } from "./Rail";
import { ToolColumn } from "./ToolColumn";
import { Stage } from "./Stage";
import { InspectorDock } from "./InspectorDock";
import { TimelineDock } from "./TimelineDock";
import { ExportSheet } from "@/components/ExportSheet";
import { MagicOverlay } from "./MagicOverlay";
import { AIToolsPanel } from "../AIToolsPanel";

/* ──────────────── shortcuts ──────────────── */

function useEditorShortcuts() {
  const editor = useEditor();
  const onKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const inField =
        target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        editor.saveNow();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "z") {
        e.preventDefault();
        if (e.shiftKey) editor.redo();
        else editor.undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "y") {
        e.preventDefault();
        editor.redo();
        return;
      }
      if (inField) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        if (!editor.selectedClipId) return;
        e.preventDefault();
        editor.rippleDeleteClip(editor.selectedClipId);
        return;
      }
      if (e.key === " ") {
        e.preventDefault();
        editor.setPlaying(!editor.playing);
        return;
      }
      if (e.key === "f") {
        e.preventDefault();
        editor.toggleTimelineFullscreen();
        return;
      }
      if (e.key === "s") {
        e.preventDefault();
        editor.toggleSnapping();
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        editor.setCurrentTime(Math.max(0, editor.currentTime - 0.1));
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        editor.setCurrentTime(Math.min(editor.totalDuration, editor.currentTime + 0.1));
      }
    },
    [editor],
  );

  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onKeyDown]);
}

/* ──────────────── mobile sheet ──────────────── */

function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[320] flex items-end bg-black/65 backdrop-blur-sm lg:hidden" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close panel" className="absolute inset-0" onClick={onClose} />
      <div className="relative flex h-[82dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-white/10 bg-[oklch(0.128_0.018_280)] shadow-2xl">
        <div className="flex shrink-0 items-center gap-2 border-b border-white/[0.06] px-3 py-2">
          <div className="mx-auto h-1 w-10 rounded-full bg-white/20" />
          <span className="absolute left-3 text-[10px] font-bold uppercase tracking-[0.14em] text-white/40">
            {title}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="ml-auto grid size-7 place-items-center rounded-md text-white/50 hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      </div>
    </div>
  );
}

/* ──────────────── quick docks ──────────────── */

function QuickDock({
  onSection,
  onExport,
}: {
  onSection: (s: EditorSection, panel?: string) => void;
  onExport: () => void;
}) {
  const items: { label: string; icon: React.ReactNode; run: () => void }[] = [
    { label: "Effects", icon: <Wand2 className="size-3.5" />, run: () => onSection("effects", "effects") },
    { label: "Filters", icon: <Sparkles className="size-3.5" />, run: () => onSection("filters", "filters") },
    { label: "Stickers", icon: <Star className="size-3.5" />, run: () => onSection("stickers", "stickers") },
    { label: "Templates", icon: <PanelBottomClose className="size-3.5" />, run: () => onSection("templates", "templates") },
    { label: "Adjust", icon: <Activity className="size-3.5" />, run: () => onSection("filters", "adjust") },
  ];
  return (
    <div className="pointer-events-auto flex w-full flex-col gap-1.5">
      <div className="vz-quick-dock grid grid-cols-2 gap-0.5 p-1.5">
        {items.map((it) => (
          <button
            key={it.label}
            type="button"
            onClick={it.run}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[10.5px] font-semibold text-white/65 transition-colors hover:bg-white/[0.07] hover:text-white"
          >
            <span className="grid size-5 shrink-0 place-items-center rounded-md bg-primary/18 text-primary">{it.icon}</span>
            {it.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onExport}
        className="vz-primary-btn flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] font-bold"
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 16V4m0 0L8 8m4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" />
        </svg>
        Export Project
      </button>
    </div>
  );
}

function MobileQuickBar({
  onSection,
  onAdd,
}: {
  onSection: (s: EditorSection) => void;
  onAdd: () => void;
}) {
  const editor = useEditor();
  const split = () => {
    if (editor.selectedClipId) editor.splitClipAtPlayhead(editor.selectedClipId);
    else if (editor.tracks[0]?.clips[0]) editor.splitClipAtPlayhead(editor.tracks[0].clips[0].id);
  };
  const actions = [
    { label: "Split", icon: <Scissors className="size-4" />, run: split },
    { label: "Speed", icon: <Gauge className="size-4" />, run: () => editor.setActivePanel("speed") },
    { label: "Animation", icon: <Activity className="size-4" />, run: () => editor.setActivePanel("animation") },
    { label: "Effects", icon: <Star className="size-4" />, run: () => onSection("effects") },
    { label: "Filters", icon: <Filter className="size-4" />, run: () => onSection("filters") },
    { label: "Adjust", icon: <SlidersHorizontal className="size-4" />, run: () => editor.setActivePanel("adjust") },
    {
      label: "Delete",
      icon: <Trash2 className="size-4" />,
      run: () => editor.selectedClipId && editor.rippleDeleteClip(editor.selectedClipId),
    },
  ];

  return (
    <div className="flex shrink-0 items-center gap-1.5 border-t border-white/[0.06] bg-[oklch(0.1_0.017_280)] px-2 py-2 lg:hidden">
      <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
        <button
          type="button"
          onClick={() => editor.toggleTimelineFullscreen()}
          aria-label="Timeline focus"
          className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/20 text-primary"
        >
          <PanelBottomClose className="size-4" />
        </button>
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={a.run}
            className="flex h-13 w-[56px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-white/[0.06] bg-white/[0.03] py-2 text-white/70 active:scale-95"
          >
            {a.icon}
            <span className="text-[9px] font-semibold leading-none">{a.label}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onAdd}
        aria-label="Add media"
        className="vz-primary-btn grid size-12 shrink-0 place-items-center rounded-full"
      >
        <Plus className="size-5" />
      </button>
    </div>
  );
}

/* ──────────────── workspace ──────────────── */

export function EditorWorkspace() {
  const editor = useEditor();
  const [section, setSection] = useState<EditorSection>("media");
  const [presetPanel, setPresetPanel] = useState<string | null>(null);
  const [vzOpen, setVzOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [resolution, setResolution] = useState("1080P");
  const [aiOpen, setAiOpen] = useState(false);
  const [magicOpen, setMagicOpen] = useState(false);
  const [toolsSheet, setToolsSheet] = useState(false);
  const [inspectorSheet, setInspectorSheet] = useState(false);
  const pendingTool = useRef<EditorSection | null>(null);

  useEditorShortcuts();

  /* select the first clip once so the inspector opens on real controls */
  const autoSelected = useRef(false);
  useEffect(() => {
    if (autoSelected.current || editor.selectedClipId) return;
    const first = editor.tracks.flatMap((t) => t.clips)[0];
    if (first) {
      autoSelected.current = true;
      editor.selectClip(first.id, editor.tracks.find((t) => t.clips.some((c) => c.id === first.id))?.id ?? null);
    }
  }, [editor, editor.tracks]);

  const pickSection = (s: EditorSection, panel?: string) => {
    setSection(s);
    setPresetPanel(panel ?? null);
    setVzOpen(false);
    pendingTool.current = s;
    setToolsSheet(true);
  };

  /* keep the engine's active panel aligned with the rail */
  useEffect(() => {
    if (!pendingTool.current) return;
    setToolsSheet(true);
    pendingTool.current = null;
  }, [section]);

  return (
    <div className="editor-theme flex h-dvh flex-col overflow-hidden bg-[oklch(0.105_0.017_280)] safe-top">
      <TopBar
        onExport={() => setExportOpen(true)}
        onOpenMedia={() => pickSection("media")}
        resolution={resolution}
        onResolution={setResolution}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Rail
          active={section}
          onChange={(s) => {
            setSection(s);
            setVzOpen(false);
            setToolsSheet(true);
          }}
          onOpenVz={() => {
            setVzOpen(true);
            setToolsSheet(true);
          }}
          vzActive={vzOpen}
        />

        {/* tool column: static on desktop, sheet on phones */}
        <div className="hidden lg:flex lg:h-full lg:min-h-0">
          <ToolColumn
            section={section}
            vzOpen={vzOpen}
            presetPanel={presetPanel}
            onCloseVz={() => setVzOpen(false)}
            onOpenAi={() => setAiOpen(true)}
          />
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 p-2">
          <Stage onOpenInspector={() => setInspectorSheet(true)} />
          <TimelineDock />
        </div>

        {/* inspector + quick dock: static column on desktop, sheet on phones */}
        <div className="hidden h-full min-h-0 flex-col border-l border-white/[0.06] lg:flex">
          <div className="min-h-0 flex-1 overflow-hidden">
            <InspectorDock />
          </div>
          <div className="hidden shrink-0 p-2 xl:block">
            <QuickDock
              onSection={(s, panel) => {
                setSection(s);
                setPresetPanel(panel ?? null);
                setVzOpen(false);
              }}
              onExport={() => setExportOpen(true)}
            />
          </div>
        </div>
      </div>

      <MobileQuickBar onSection={pickSection} onAdd={() => pickSection("media")} />

      {/* mobile sheets */}
      <Sheet open={toolsSheet} title="Creative tools" onClose={() => setToolsSheet(false)}>
        <ToolColumn
          section={section}
          vzOpen={vzOpen}
          presetPanel={presetPanel}
          onCloseVz={() => setVzOpen(false)}
          onOpenAi={() => setAiOpen(true)}
        />
      </Sheet>

      <Sheet open={inspectorSheet} title="Inspector" onClose={() => setInspectorSheet(false)}>
        <InspectorDock />
      </Sheet>

      <ExportSheet open={exportOpen} onClose={() => setExportOpen(false)} initialResolution={resolution} />

      {magicOpen && <MagicOverlay onClose={() => setMagicOpen(false)} />}

      {aiOpen && (
        <div className="fixed inset-0 z-[330] flex items-end bg-black/70 backdrop-blur-sm" role="dialog" aria-modal="true">
          <button type="button" aria-label="Close AI tools" className="absolute inset-0" onClick={() => setAiOpen(false)} />
          <div className="relative flex h-[85dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-white/10 bg-[oklch(0.128_0.018_280)]">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2">
              <span className="flex items-center gap-2 text-[11px] font-bold text-white">
                <Sparkles className="size-3.5 text-primary" /> AI Tools
              </span>
              <button
                type="button"
                onClick={() => setAiOpen(false)}
                className="rounded-md px-2 py-1 text-[10px] font-semibold text-white/50 hover:text-white"
              >
                Close
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <AIToolsPanel onClose={() => setAiOpen(false)} />
            </div>
          </div>
        </div>
      )}

      {magicOpen && null}
    </div>
  );
}
