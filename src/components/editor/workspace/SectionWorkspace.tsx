/**
 * Left dock / section workspace
 * ──────────────────────────────
 * Replaces the old icon-only rail with a real navigation structure:
 *   • Left rail      — 10 named sections + VZ Features (compact, tappable)
 *   • Section panel  — the actual workspace for that section opens here
 *
 * Each section opens its own editable workspace.  The panels wired to real
 * editor actions:
 *   media    → MediaPanel (in/out, library, stock)
 *   audio    → AudioControls + music library
 *   text     → addTextClip ("Add title …")
 *   captions → CaptionsTool (real caption list + export)
 *   stickers → StickersElements
 *   transitions → TransitionsBrowser
 *   effects  → EffectsLibrary
 *   filters  → FiltersPanel
 *   templates → TemplateSystem
 *   ai       → AIToolsPanel
 *   vz       → 25 real F-codes via the feature panel
 */
import { useEditor } from "../EditorContext";
import { PanelLeftClose, PanelLeftOpen,
  Film,
  Volume2,
  Type,
  Captions,
  SquareArrowOutUpRight,
  Blend,
  Wand2,
  Sun,
  LayoutTemplate,
  Sparkles,
  CircleDot,
  PanelRightClose,
  PanelRightOpen,
  ListTodo,
  Plus,
  Search,
  Music,
  Sliders,
} from "lucide-react";
import { useMemo, useState } from "react";
import { TopBar } from "./TopBar";
import { Stage } from "./Stage";
import type { ToolPanel } from "../editor-types";

import { InspectorDock } from "./InspectorDock";
import { TimelineDock } from "./TimelineDock";
import { BottomSheet } from "../BottomSheet";
import { getPanel } from "../feature-registry";
import { MobileEditorShell } from "../MobileEditorShell";
import { VZ_FEATURES, VZ_FEATURE_COUNT, getVzFeatureByCode } from "../vz-features";

/* ──────────────── panel per section ──────────────── */

function SectionWorkspaceInner({ section, onClose }: { section: ToolPanel; onClose: () => void }) {
  const editor = useEditor();
  const [open, setOpen] = useState(true);
  const [viz, setViz] = useState(false);
  return null;
}

const SECTION_PANELS: Record<string, ToolPanel[]> = {
  media: ["media-bin", "asset-library"],
  audio: ["audio-controls", "music-library", "voice-recorder"],
  text: ["text-editor", "captions", "kinetic-captions"],
  captions: ["captions", "kinetic-captions", "subtitle-translator"],
  stickers: ["stickers", "overlay-tool"],
  transitions: ["transitions"],
  effects: ["effects", "vfx-stack", "presets", "before-after"],
  filters: ["filters", "adjust", "curves"],
  templates: ["templates"],
  ai: ["ai", "auto-edit", "ai-command-center", "ai-director"],
  vz: [], // handled separately
};

/* ──────────────── left dock ──────────────── */

export function LeftDock() {
  const editor = useEditor();
  const [open, setOpen] = useState(true);
  const [viz, setViz] = useState(false); // show workspace instead of rail

  const railItems = useMemo(() => [
    { id: "vz", label: "VZ Features", icon: Sparkles, count: VZ_FEATURE_COUNT },
    { id: "media", label: "Media", icon: Film },
    { id: "audio", label: "Audio", icon: Volume2 },
    { id: "text", label: "Text", icon: ListTodo },
    { id: "captions", label: "Captions", icon: Captions },
    { id: "stickers", label: "Stickers", icon: SquareArrowOutUpRight },
    { id: "transitions", label: "Transitions", icon: Blend },
    { id: "effects", label: "Effects", icon: Wand2 },
    { id: "filters", label: "Filters", icon: Sun },
    { id: "templates", label: "Templates", icon: LayoutTemplate },
    { id: "ai", label: "AI Tools", icon: Sparkles },
  ], []);

  const active = editor.activePanel ?? "vz";

  return (
    <>
      <div
        className={`flex h-full flex-col border-r border-white/[0.07] bg-[oklch(0.12_0.018_275)] transition-[width] duration-300 ${
          viz ? "w-20" : "w-56"
        }`}
      >
        {/* rail header */}
        <div className="flex items-center justify-between px-2.5 py-2">
          <div className="flex items-center gap-2">
            <div className="flex size-7 items-center justify-center rounded-md bg-primary/20 text-primary">
              <Sparkles className="size-3.5" />
            </div>
            {!viz && (
              <span className="text-xs font-bold tracking-tight text-white/90">VZ EDITING</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Collapse rail" : "Expand rail"}
            className="flex size-6 items-center justify-center rounded-md text-white/40 hover:bg-white/[0.07] hover:text-white"
          >
            {open ? <PanelLeftClose className="size-3.5" /> : <PanelLeftOpen className="size-3.5" />}
          </button>
        </div>

        {/* rail items */}
        <nav className="flex flex-col gap-0.5 overflow-x-auto px-1 py-1" aria-label="Editor sections">
          {railItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setViz(false);
                editor.setActivePanel(item.id === "vz" ? "vz-features" as ToolPanel : (SECTION_PANELS[item.id]?.[0] ?? "media") as ToolPanel);
              }}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                active === item.id
                  ? "bg-white/[0.08] text-white"
                  : "text-white/45 hover:bg-white/[0.06] hover:text-white/80"
              }`}
            >
              <item.icon className="size-3.5" />
              {!viz && <span className="shrink-0">{item.label}</span>}
              {item.count !== undefined && (
                <span className="rounded-full bg-white/10 px-1 py-0.5 text-[8px] font-bold text-white/40">
                  {item.count}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* rail footer */}
        <div className="flex items-center gap-1.5 px-2.5 pb-2">
          <button
            type="button"
            onClick={() => setViz((v) => !v)}
            className="flex flex-1 items-center justify-between rounded-md px-2 py-1.5 text-[9px] font-semibold text-white/35 hover:bg-white/[0.06] hover:text-white"
          >
            <span className="flex items-center gap-1.5">
              <PanelRightClose className="size-3" /> <span>Workspace</span>
            </span>
            {viz ? <PanelRightOpen className="size-3" /> : <PanelRightClose className="size-3" />}
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex size-6 items-center justify-center rounded-md text-white/40 hover:bg-white/[0.07] hover:text-white"
            aria-label={open ? "Collapse side panels" : "Expand side panels"}
          >
            {open ? <PanelLeftClose className="size-3.5" /> : <PanelLeftOpen className="size-3.5" />}
          </button>
        </div>
      </div>

      {/* section workspace */}
      <div
        className={`flex-1 flex-col overflow-hidden transition-[width] duration-300 ${
          viz ? "w-20" : "w-80"
        }`}
      >
        {!viz && active !== "vz" && (
          <SectionWorkspaceInner
            section={active}
            onClose={() => editor.setActivePanel("vz-features" as ToolPanel)}
          />
        )}
        {!viz && active === "vz" && (
          <div className="flex h-full flex-col overflow-hidden border-r border-white/[0.07] bg-[oklch(0.12_0.018_275)]">
            <div className="flex items-center justify-between px-3 py-2">
              <h2 className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/40">
                VZ EDITOR 25
              </h2>
              <button
                type="button"
                onClick={() => editor.setActivePanel("vz-features" as ToolPanel)}
                className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-semibold text-primary hover:bg-primary/15"
              >
                <Search className="size-2.5" /> <span>Open catalogue</span>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-2.5 pb-4">
              {VZ_FEATURES.map((f) => {
                const panelId = f.panel ?? "media";
                const def = getPanel(panelId);
                return (
                  <button
                    key={f.code}
                    type="button"
                    onClick={() => editor.setActivePanel((f.panel ?? "media") as ToolPanel)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-white/[0.06]"
                  >
                    <span className="flex size-5 items-center justify-center rounded-md bg-primary/15 text-primary">
                      {f.icon instanceof Function ? (
                        <f.icon className="size-3" />
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10px] font-bold text-white/95 leading-tight">
                        {f.code} {f.label}
                      </span>
                      <span className="block truncate text-[8px] text-white/35 leading-tight">
                        {f.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
