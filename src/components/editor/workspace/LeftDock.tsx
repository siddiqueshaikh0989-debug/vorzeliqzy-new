/**
 * Left dock — rail + section workspace
 * ────────────────────────────────────
 * Left rail: 10 sections + VZ Features (all 25 F-codes).
 * Section panel: renders the REAL panel component from feature-registry for the
 * active section / VZ feature. Nothing is a dead end — every entry resolves to a
 * mounted panel that drives `useEditor()`.
 *
 * Desktop (lg+): persistent rail + 320px panel column.
 * Mobile: compact icon rail; the panel opens as a bottom sheet.
 */
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Blend,
  Captions,
  ChevronRight,
  Film,
  LayoutTemplate,
  PanelLeftClose,
  PanelLeftOpen,
  SquareArrowOutUpRight,
  Sparkles,
  Sun,
  Type,
  Volume2,
  Wand2,
} from "lucide-react";
import { useEditor } from "../EditorContext";
import type { ToolPanel } from "../editor-types";
import { getPanel } from "../feature-registry";
import { VZ_FEATURES, VZ_FEATURE_COUNT } from "../vz-features";

/* ──────────────── section → panels (futuristic) ──────────────── */

const SECTION_PANELS: Record<string, string[]> = {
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
};

const RAIL_ITEMS: { id: string; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
  { id: "vz", label: "VZ Tools", icon: Sparkles, count: VZ_FEATURE_COUNT },
  { id: "media", label: "Media", icon: Film },
  { id: "audio", label: "Audio", icon: Volume2 },
  { id: "text", label: "Text", icon: Type },
  { id: "captions", label: "Captions", icon: Captions },
  { id: "stickers", label: "Stickers", icon: SquareArrowOutUpRight },
  { id: "transitions", label: "Transitions", icon: Blend },
  { id: "effects", label: "Effects", icon: Wand2 },
  { id: "filters", label: "Filters", icon: Sun },
  { id: "templates", label: "Templates", icon: LayoutTemplate },
  { id: "ai", label: "AI Tools", icon: Sparkles },
] as const;

const RAIL_SECTION_MAP: Record<string, string[]> = SECTION_PANELS;

export function LeftDock() {
  const editor = useEditor();

  const [section, setSection] = useState<string>("vz");
  /** An explicitly opened VZ feature panel (F001–F025). */
  const [openFeature, setOpenFeature] = useState<ToolPanel | null>(null);
  const [panelIndex, setPanelIndex] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [railCollapsed, setRailCollapsed] = useState(false);

  const sectionPanels = SECTION_PANELS[section] ?? [];
  const panelId = (openFeature ?? sectionPanels[panelIndex] ?? "media-bin") as ToolPanel;
  const panelDef = getPanel(String(panelId));
  const showFeatureList = section === "vz" && !openFeature;

  const activeFeature = useMemo(
    () => VZ_FEATURES.find((f) => f.panel === panelId),
    [panelId],
  );

  const selectSection = (id: string) => {
    setSection(id);
    setOpenFeature(null);
    setPanelIndex(0);
    const first = id === "vz" ? null : SECTION_PANELS[id]?.[0];
    if (first) editor.setActivePanel(first as ToolPanel);
    setSheetOpen(true);
  };

  const openVzFeature = (panel: string) => {
    setOpenFeature(panel as ToolPanel);
    editor.setActivePanel(panel as ToolPanel);
    setSheetOpen(true);
  };

  const showPanel = (panel: ToolPanel, index: number) => {
    setOpenFeature(null);
    setPanelIndex(index);
    editor.setActivePanel(panel);
  };

  /* ── panel body: real registry component ── */
  const panelBody = (
    <div className="flex h-full min-h-0 flex-col">
      {/* Feature list (VZ section home) */}
      {showFeatureList ? (
        <>
          <div className="flex items-center justify-between border-b border-white/[0.07] px-3 py-2">
            <h2 className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/40">
              VZ Editor · 25 Tools
            </h2>
            <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[8px] font-bold text-primary">
              {VZ_FEATURE_COUNT}
            </span>
          </div>
          <div className="flex-1 overflow-y-auto px-1.5 py-1.5">
            {VZ_FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <button
                  key={f.code}
                  type="button"
                  onClick={() => openVzFeature(f.panel)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-white/[0.06] active:bg-white/[0.1]"
                >
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary">
                    <Icon className="size-3" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[10px] font-bold leading-tight text-white/95">
                      {f.code} {f.label}
                    </span>
                    <span className="block truncate text-[8px] leading-tight text-white/35">
                      {f.description}
                    </span>
                  </span>
                  <ChevronRight className="size-3 shrink-0 text-white/20" />
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <>
          {/* Panel header */}
          <div className="flex items-center gap-2 border-b border-white/[0.07] px-2 py-2">
            {openFeature && (
              <button
                type="button"
                onClick={() => setOpenFeature(null)}
                aria-label="Back to VZ tools"
                className="flex size-6 shrink-0 items-center justify-center rounded-md text-white/50 hover:bg-white/[0.07] hover:text-white"
              >
                <ArrowLeft className="size-3.5" />
              </button>
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11px] font-bold leading-tight text-white/95">
                {activeFeature ? `${activeFeature.code} · ${panelDef?.title ?? activeFeature.label}` : (panelDef?.title ?? "Panel")}
              </div>
              <div className="truncate text-[8px] leading-tight text-white/35">
                {panelDef?.subtitle ?? ""}
              </div>
            </div>
          </div>

          {/* Section tabs */}
          {!openFeature && sectionPanels.length > 1 && (
            <div className="flex gap-1 overflow-x-auto border-b border-white/[0.05] px-2 py-1.5">
              {sectionPanels.map((id, i) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => showPanel(id as ToolPanel, i)}
                  className={`whitespace-nowrap rounded px-2 py-1 text-[9px] font-semibold transition-colors ${
                    i === panelIndex
                      ? "bg-white/[0.1] text-white"
                      : "text-white/40 hover:bg-white/[0.06] hover:text-white/70"
                  }`}
                >
                  {getPanel(String(id))?.title ?? id}
                </button>
              ))}
            </div>
          )}

          {/* The real panel */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {panelDef ? (
              panelDef.component
            ) : (
              <div className="p-4 text-[10px] text-white/40">
                Panel “{panelId}” is not registered.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

  const sheetTitle = activeFeature
    ? `${activeFeature.code} · ${activeFeature.label}`
    : showFeatureList
      ? "VZ Tools"
      : (panelDef?.title ?? "Panel");

  const railWidth = railCollapsed ? "w-12 lg:w-12" : "w-12 lg:w-48";

  return (
    <>
      {/* ── rail: icon-only on mobile, labelled on desktop ── */}
      <div
        className={`flex h-full shrink-0 flex-col border-r border-white/[0.07] bg-[oklch(0.12_0.018_275)] ${railWidth}`}
      >
        <div className="flex items-center justify-between px-2 py-2">
          <div className="flex items-center gap-2">
            <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-vz-purple to-vz-cyan text-white shadow-[0_0_16px_-4px_var(--vz-purple)]">
              <Sparkles className="size-3.5" />
            </div>
            {!railCollapsed && (
              <span className="hidden truncate text-[11px] font-bold tracking-tight text-white/90 lg:inline">
                VZ EDITING
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setRailCollapsed((v) => !v)}
            aria-label={railCollapsed ? "Expand rail" : "Collapse rail"}
            className="hidden size-6 items-center justify-center rounded-md text-white/40 hover:bg-white/[0.07] hover:text-white lg:flex"
          >
            {railCollapsed ? <PanelLeftOpen className="size-3.5" /> : <PanelLeftClose className="size-3.5" />}
          </button>
        </div>

        <nav className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1 py-1" aria-label="Editor sections">
          {RAIL_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                aria-pressed={isActive}
                aria-label={item.label}
                className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-[11px] font-semibold transition-all duration-150 active:scale-[0.97] ${
                  isActive
                    ? "bg-gradient-to-r from-vz-purple/20 to-vz-cyan/20 text-white shadow-[0_0_12px_-4px_var(--vz-purple)]"
                    : "text-white/45 hover:bg-[oklch(0.16_0.02_278)] hover:text-white/80 hover:shadow-[0_0_12px_-4px_var(--vz-purple)/0.15]"
                }`}
              >
                <Icon className="size-4 shrink-0" />
                {!railCollapsed && (
                  <span className="hidden truncate lg:inline">{item.label}</span>
                )}
                {item.count !== undefined && !railCollapsed && (
                  <span className="ml-auto hidden rounded-full bg-white/10 px-1 py-0.5 text-[8px] font-bold text-white/40 lg:inline">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/*
        ── section panel ──
        Closed  : hidden on mobile, static 320px column on desktop
        Open    : full-bottom-sheet on mobile, still a static column on desktop
        One DOM node only — the panel is never mounted twice.
      */}
      <div
        className={
          sheetOpen
            ? "fixed inset-0 z-[300] flex items-end justify-center bg-black/60 backdrop-blur-sm lg:static lg:z-auto lg:block lg:w-80 lg:shrink-0 lg:bg-transparent lg:backdrop-blur-none"
            : "hidden lg:flex lg:w-80 lg:shrink-0"
        }
        onClick={sheetOpen ? () => setSheetOpen(false) : undefined}
        role={sheetOpen ? "dialog" : undefined}
        aria-label={sheetOpen ? sheetTitle : undefined}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex h-[78vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border-t border-white/10 bg-[oklch(0.12_0.018_275)] shadow-2xl lg:h-full lg:max-w-none lg:rounded-none lg:border-0 lg:border-r lg:border-white/[0.07] lg:shadow-none"
        >
          {/* mobile sheet handle + close */}
          <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-1.5 lg:hidden">
            <div className="mx-auto h-1 w-10 rounded-full bg-white/20" />
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              aria-label="Close panel"
              className="rounded-md px-2 py-0.5 text-[10px] font-semibold text-white/50 hover:text-white"
            >
              Close
            </button>
          </div>
          {panelBody}
        </div>
      </div>
    </>
  );
}
