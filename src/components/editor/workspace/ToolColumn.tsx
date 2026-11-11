/**
 * ToolColumn — the left creative panel
 * ─────────────────────────────────────
 * Hosts the workspace for the section picked in the rail:
 *   media                       → LibraryPanel (Local / Stock / AI Generated)
 *   audio, text, captions, …    → the real registry panels for that section
 *   VZ tools                    → the F001–F025 catalogue and each panel
 *
 * Nothing here is a placeholder: every entry resolves through
 * `getPanel(id).component`, which renders components wired to EditorContext.
 */
import { useMemo, useState } from "react";
import { ArrowLeft, ChevronRight, Hexagon, PanelLeftClose, Sparkles } from "lucide-react";
import { useEditor } from "../EditorContext";
import type { ToolPanel } from "../editor-types";
import { VZ_FEATURES, VZ_FEATURE_COUNT } from "../vz-features";
import { LibraryPanel } from "./LibraryPanel";
import { RegistryPanel, panelTitle } from "./RegistryPanel";
import { SECTIONS, type EditorSection } from "./Rail";

const SECTION_PANELS: Record<EditorSection, ToolPanel[]> = {
  media: ["media-bin"],
  audio: ["audio-controls", "music-library", "voice-recorder"],
  text: ["text-editor", "captions", "kinetic-captions"],
  captions: ["captions", "kinetic-captions", "subtitle-translator"],
  stickers: ["stickers", "overlay-tool"],
  transitions: ["transitions"],
  effects: ["effects", "vfx-stack", "presets", "before-after"],
  filters: ["filters", "adjust", "curves"],
  templates: ["templates"],
  ai: ["ai", "auto-edit", "ai-command-center", "ai-director"],
};

export function ToolColumn({
  section,
  vzOpen,
  onCloseVz,
  onOpenAi,
  presetPanel,
}: {
  section: EditorSection;
  vzOpen: boolean;
  onCloseVz: () => void;
  onOpenAi: () => void;
  presetPanel?: string | null;
}) {
  const editor = useEditor();
  const [panelIndex, setPanelIndex] = useState(0);
  const [openFeature, setOpenFeature] = useState<ToolPanel | null>(null);

  /* a quick-dock tile can request a specific panel inside the section */
  const presetIndex = presetPanel ? (SECTION_PANELS[section] ?? []).indexOf(presetPanel as ToolPanel) : -1;
  const effectiveIndex = presetIndex >= 0 ? presetIndex : panelIndex;

  const sectionMeta = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0];
  const SectionIcon = sectionMeta.icon;
  const panels = SECTION_PANELS[section] ?? [];
  const panelId = (openFeature ?? panels[Math.min(effectiveIndex, panels.length - 1)] ?? "media-bin") as ToolPanel;
  const activeFeature = useMemo(() => VZ_FEATURES.find((f) => f.panel === panelId), [panelId]);

  const title = vzOpen
    ? activeFeature
      ? `${activeFeature.code} · ${activeFeature.label}`
      : "VZ Tools"
    : openFeature
      ? panelTitle(String(panelId))
      : sectionMeta.label;

  return (
    <section
      aria-label={`${sectionMeta.label} panel`}
      className="flex h-full min-h-0 w-full shrink-0 flex-col border-r border-white/[0.06] bg-[oklch(0.125_0.018_280)] lg:w-[286px] xl:w-[300px]"
    >
      {/* header */}
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-white/[0.06] px-3">
        {openFeature ? (
          <button
            type="button"
            onClick={() => setOpenFeature(null)}
            aria-label="Back"
            className="grid size-6 place-items-center rounded-md text-white/50 hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="size-3.5" />
          </button>
        ) : (
          <span className="grid size-6 place-items-center rounded-md bg-primary/15 text-primary">
            {vzOpen ? <Hexagon className="size-3.5" /> : <SectionIcon className="size-3.5" />}
          </span>
        )}
        <h2 className="min-w-0 flex-1 truncate text-[11.5px] font-bold text-white/90">{title}</h2>
        {vzOpen && (
          <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[9px] font-bold text-primary">
            {VZ_FEATURE_COUNT}
          </span>
        )}
        <button
          type="button"
          aria-label="Collapse panel"
          className="hidden size-6 place-items-center rounded-md text-white/30 hover:bg-white/10 hover:text-white lg:grid"
          title="Panels stay available on mobile as a bottom sheet"
        >
          <PanelLeftClose className="size-3.5" />
        </button>
      </div>

      {/* section tabs (non-media) */}
      {!vzOpen && section !== "media" && panels.length > 1 && (
        <div className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto border-b border-white/[0.05] px-2 py-1.5">
          {panels.map((id, i) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setPanelIndex(i);
                setOpenFeature(null);
                editor.setActivePanel(id as ToolPanel);
              }}
              className={`whitespace-nowrap rounded-md px-2 py-1 text-[10px] font-semibold transition-colors ${
                effectiveIndex === i ? "bg-primary/20 text-primary" : "text-white/40 hover:bg-white/[0.06] hover:text-white/75"
              }`}
            >
              {panelTitle(String(id))}
            </button>
          ))}
        </div>
      )}

      {/* body */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {vzOpen && !openFeature ? (
          <div className="p-1.5">
            {VZ_FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <button
                  key={f.code}
                  type="button"
                  onClick={() => setOpenFeature(f.panel as ToolPanel)}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/[0.06]"
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-md bg-primary/12 text-primary">
                    <Icon className="size-3" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[10.5px] font-semibold text-white/90">
                      <span className="text-primary/80">{f.code}</span> {f.label}
                    </span>
                    <span className="block truncate text-[8.5px] text-white/30">{f.description}</span>
                  </span>
                  <ChevronRight className="size-3 shrink-0 text-white/20" />
                </button>
              );
            })}
          </div>
        ) : section === "media" && !openFeature ? (
          <LibraryPanel onOpenAi={onOpenAi} />
        ) : (
          <>
            {activeFeature && (
              <div className="flex items-center gap-1.5 border-b border-white/[0.05] px-3 py-1.5 text-[9px] font-semibold text-primary/80">
                <Sparkles className="size-2.5" /> VZ {activeFeature.code}
              </div>
            )}
            <RegistryPanel id={String(panelId)} />
          </>
        )}
      </div>

      {vzOpen && (
        <button
          type="button"
          onClick={onCloseVz}
          className="shrink-0 border-t border-white/[0.06] py-2 text-[10px] font-semibold text-white/40 hover:text-white"
        >
          Back to {sectionMeta.label}
        </button>
      )}
    </section>
  );
}
