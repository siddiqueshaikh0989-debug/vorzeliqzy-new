/**
 * Vorzeliqzy Mobile Editor Layout
 * ────────────────────────────────
 * Extracted from ProjectEditor.tsx for maintainability.
 * Contains: MobileToolStrip, MobileToolRow, mobile categories, and the mobile layout shell.
 *
 * Layout order (non-negotiable):
 *   1. VIDEO PREVIEW
 *   2. TIMELINE
 *   3. FEATURE TOOLS
 */

import { useState, useCallback, useRef } from "react";
import {
  Scissors, Crop, Gauge, Type, Volume2, Wand2, Palette, Diamond,
  SlidersHorizontal, Shapes, MoveRight, Blend, Eye, Sparkles, Crosshair,
  BarChart3, Music, Mic, Sticker, Box, Settings, Download, Save, Keyboard,
  Cloud, Layers, LayoutTemplate, Grid3X3, Image, Globe, Captions,
  Pipette, Sun, Film, Camera,
} from "lucide-react";
import { useEditor, clipPreviewStyle, type ToolPanel } from "./EditorContext";
import { Timeline } from "./Timeline";
import { THUMB_PREVIEW_CLIP } from "@/lib/thumb-placeholders";

/* ─── Timecode Helper ─── */

function timecode(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const f = Math.floor((sec % 1) * 30);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
}

/* ─── Mobile Category Definitions ─── */

interface MobileCategory {
  id: string;
  label: string;
  icon: typeof Scissors;
  tools: { icon: typeof Scissors; label: string; panel?: ToolPanel }[];
}

export const mobileCategories: MobileCategory[] = [
  {
    id: "edit",
    label: "Edit",
    icon: Scissors,
    tools: [
      { icon: Scissors, label: "Split" },
      { icon: Crop, label: "Trim" },
      { icon: Gauge, label: "Speed", panel: "speed" },
      { icon: SlidersHorizontal, label: "Color", panel: "adjust" },
      { icon: MoveRight, label: "Transform", panel: "transform" },
      { icon: Sparkles, label: "Filters", panel: "filters" },
      { icon: Wand2, label: "Effects", panel: "effects" },
      { icon: Blend, label: "Trans", panel: "transitions" },
      { icon: Shapes, label: "Mask", panel: "mask" },
      { icon: MoveRight, label: "Anim", panel: "animation" },
      { icon: Diamond, label: "Keyframe", panel: "keyframe-editor" },
    ],
  },
  {
    id: "ai",
    label: "AI",
    icon: Sparkles,
    tools: [
      { icon: Sparkles, label: "AI Core", panel: "ai-command-center" },
      { icon: Sparkles, label: "Copilot", panel: "auto-edit" },
      { icon: Captions, label: "Captions", panel: "captions" },
      { icon: Scissors, label: "SmartCut", panel: "smart-cut" },
      { icon: Eye, label: "BG Remove", panel: "cutout" },
      { icon: Volume2, label: "Voice Chg", panel: "voice-changer" },
      { icon: Crosshair, label: "Tracking", panel: "motion-tracking" },
      { icon: Wand2, label: "Quick Edit", panel: "quick-edit" },
    ],
  },
  {
    id: "audio",
    label: "Audio",
    icon: Volume2,
    tools: [
      { icon: Volume2, label: "Controls", panel: "audio-controls" },
      { icon: BarChart3, label: "Mixer", panel: "audio-mixer" },
      { icon: Music, label: "Music", panel: "music-library" },
      { icon: Mic, label: "Record", panel: "voice-recorder" },
      { icon: Music, label: "Beat", panel: "beat-workflow" },
      { icon: BarChart3, label: "Visualizer", panel: "audio-viz" },
    ],
  },
  {
    id: "text",
    label: "Text",
    icon: Type,
    tools: [
      { icon: Type, label: "Text", panel: "text-editor" },
      { icon: Captions, label: "Captions", panel: "captions" },
      { icon: Globe, label: "Translate", panel: "subtitle-translator" },
      { icon: Type, label: "Teleprompt", panel: "teleprompter" },
      { icon: Box, label: "3D Text", panel: "text-3d" },
      { icon: Sticker, label: "Stickers", panel: "stickers" },
    ],
  },
  {
    id: "pro",
    label: "Studio",
    icon: Layers,
    tools: [
      { icon: Pipette, label: "Chroma", panel: "chroma-key" },
      { icon: Sun, label: "Curves", panel: "curves" },
      { icon: Layers, label: "Overlay", panel: "overlay-tool" },
      { icon: LayoutTemplate, label: "Templates", panel: "templates" },
      { icon: Grid3X3, label: "Collage", panel: "collage" },
      { icon: Film, label: "Multi-Cam", panel: "multicam" },
      { icon: Camera, label: "Photo", panel: "photo-studio" },
      { icon: Image, label: "Thumbnail", panel: "thumbnail-maker" },
    ],
  },
  {
    id: "more",
    label: "More",
    icon: Settings,
    tools: [
      { icon: Grid3X3, label: "Media", panel: "media-bin" },
      { icon: Save, label: "Presets", panel: "presets" },
      { icon: Settings, label: "Project", panel: "project-manager" },
      { icon: Keyboard, label: "Keys", panel: "shortcuts" },
      { icon: Cloud, label: "Cloud", panel: "cloud-sync" },
      { icon: Download, label: "Export", panel: "export" },
    ],
  },
];

/* ─── Mobile Tool Strip (Category + Tool Row) ─── */

export function MobileToolStrip() {
  const { activePanel, setActivePanel } = useEditor();
  const [activeTab, setActiveTab] = useState("edit");
  const [collapsed, setCollapsed] = useState(false);

  const currentCategory = mobileCategories.find((c) => c.id === activeTab)!;

  return (
    <div className="border-t border-border/30 bg-[oklch(0.08_0.01_265)] shrink-0 flex flex-col overflow-hidden safe-bottom">
      {/* Arrow toggle bar — always visible, controls collapse */}
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        className="flex items-center justify-between w-full px-3 py-1.5 active:bg-[oklch(0.10_0.01_265)] transition-colors shrink-0"
      >
        <div className="flex items-center gap-2">
          <div className="w-8 h-0.5 rounded-full bg-white/15" />
          <span className="text-[9px] font-bold text-muted-foreground/50 uppercase tracking-wider">
            {collapsed ? "Tools" : currentCategory.label + " Tools"}
          </span>
        </div>
        {collapsed ? (
          <svg className="size-3.5 text-muted-foreground/50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
        ) : (
          <svg className="size-3.5 text-muted-foreground/50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="18 15 12 9 6 15" /></svg>
        )}
      </button>

      {/* Expandable content — scrolls internally, NEVER covers timeline */}
      {!collapsed && (
        <div className="flex flex-col min-h-0 overflow-hidden">
          {/* Category bar — horizontally scrollable, single row */}
          <div className="flex border-t border-border/20 shrink-0 overflow-x-auto">
            {mobileCategories.map((cat) => {
              const CatIcon = cat.icon;
              const isActive = activeTab === cat.id;
              const hasActiveTool = cat.tools.some((t) => t.panel && activePanel === t.panel);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveTab(cat.id)}
                  className={`flex-1 flex flex-col items-center gap-0.5 py-1.5 transition-all relative ${
                    isActive ? "text-primary" : "text-muted-foreground/40"
                  }`}
                >
                  <CatIcon className="size-3.5" strokeWidth={1.8} />
                  <span className="text-[7px] font-bold">{cat.label}</span>
                  {isActive && (
                    <div className="absolute bottom-0 left-1/4 right-1/4 h-0.5 rounded-full bg-primary" />
                  )}
                  {hasActiveTool && !isActive && (
                    <div className="absolute top-0.5 right-1/4 size-1 rounded-full bg-gold" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Tool row — single horizontal scrollable row */}
          <div className="overflow-x-auto min-h-0 flex-1">
            <div className="flex gap-1.5 p-2 w-max">
              {currentCategory.tools.map(({ icon: Icon, label, panel }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => { if (panel) setActivePanel(activePanel === panel ? null : panel); }}
                  className={`flex flex-col items-center gap-0.5 rounded-xl border px-3 py-2 shrink-0 active:scale-95 transition-all ${
                    panel && activePanel === panel
                      ? "border-primary/30 bg-primary/10 text-primary"
                      : "border-border/15 bg-surface text-muted-foreground/50 active:bg-surface-raised"
                  }`}
                >
                  <Icon className="size-3.5" />
                  <span className="text-[7px] font-medium leading-tight text-center whitespace-nowrap">{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Mobile Editor Layout Shell ─── */

export function MobileEditorLayout() {
  const editor = useEditor();
  const {
    playing, setPlaying, currentTime, setCurrentTime, totalDuration,
    ratio, setRatio, undo, redo, bypassVisuals, setBypassVisuals, selectedClipId, tracks,
  } = editor;

  const clip = selectedClipId
    ? tracks.flatMap((t) => t.clips).find((c) => c.id === selectedClipId) ?? null
    : null;

  return (
    <div className="lg:hidden flex flex-col flex-1 min-h-0 overflow-hidden">
      {/* ═══ Preview — fixed max-height, flex-shrink-1 ═══ */}
      <div className="relative min-h-0 min-w-0 mx-2 mt-2 overflow-hidden rounded-xl bg-black flex-shrink" style={{ flex: "1 1 0", maxHeight: "35vh" }}>
        <div className="h-full w-full flex items-center justify-center">
          <div
            className={`h-full max-w-full ${ratio === "9:16" ? "aspect-[9/16]" : ratio === "16:9" ? "aspect-video" : "aspect-square"}`}
            style={{ background: THUMB_PREVIEW_CLIP, ...clipPreviewStyle(clip, bypassVisuals) }}
            aria-label="Video preview"
          />
        </div>
        {/* Play + progress overlay */}
        <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-linear-to-t from-black/70 to-transparent px-2 pt-6 pb-2">
          <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause" : "Play"} className="grid size-8 place-items-center rounded-full bg-white/90 text-black shadow-lg">
            {playing ? <svg className="size-3.5" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg> : <svg className="size-3.5 ml-0.5" viewBox="0 0 24 24" fill="currentColor"><polygon points="5,3 19,12 5,21" /></svg>}
          </button>
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
            <div className="h-full rounded-full bg-white" style={{ width: `${totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0}%` }} />
          </div>
          <span className="font-display text-[9px] tabular-nums text-white/60">{timecode(currentTime)}</span>
        </div>
        {/* Ratio + back top-left */}
        <div className="absolute top-1.5 left-1.5 flex gap-0.5">
          {(["9:16", "16:9", "1:1"] as const).map((r) => (
            <button key={r} type="button" onClick={() => setRatio(r)} className={`rounded-md px-1.5 py-0.5 text-[7px] font-bold transition-all backdrop-blur-sm ${ratio === r ? "bg-white/90 text-black" : "bg-black/40 text-white/50"}`}>{r}</button>
          ))}
        </div>
        {/* Undo / Redo top-right */}
        <div className="absolute top-1.5 right-1.5 flex gap-1">
          <button type="button" onClick={undo} className="rounded-md bg-black/40 backdrop-blur-sm p-1 text-white/50 active:text-white/80"><svg className="size-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7v6h6" /><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6.69 3L3 13" /></svg></button>
          <button type="button" onClick={redo} className="rounded-md bg-black/40 backdrop-blur-sm p-1 text-white/50 active:text-white/80"><svg className="size-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 7v6h-6" /><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6.69 3L21 13" /></svg></button>
          <button type="button" onClick={() => setBypassVisuals(!bypassVisuals)}
            className={`rounded-md backdrop-blur-sm px-1.5 py-1 text-[7px] font-bold transition-all ${bypassVisuals ? "bg-white/90 text-black" : "bg-black/40 text-white/50"}`}
            title={bypassVisuals ? "Show with effects" : "Show original"}>
            {bypassVisuals ? "BEFORE" : "A/B"}
          </button>
        </div>
        {/* Selected clip info */}
        {clip && (
          <div className="absolute top-1.5 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-md bg-black/50 backdrop-blur-sm px-2 py-0.5">
            <div className="w-1 h-3 rounded-full" style={{ backgroundColor: clip.kind === "audio" ? "oklch(0.50 0.10 140)" : clip.kind === "text" ? "oklch(0.50 0.08 180)" : "oklch(0.50 0.06 260)" }} />
            <span className="text-[8px] text-white/70 font-medium max-w-[120px] truncate">{clip.label}</span>
          </div>
        )}
      </div>

      {/* Timeline + Feature Tools (absolute bottom sheet overlay) */}
      <div className="relative flex-1 min-h-0 overflow-hidden">
        {/* Timeline fills the full container */}
        <div className="min-h-[100px] h-full overflow-hidden">
          <Timeline />
        </div>

        {/* Feature Tools — absolute bottom sheet overlay */}
        <div className="absolute bottom-0 left-0 right-0 z-20">
          <MobileToolStrip />
        </div>
      </div>
    </div>
  );
}
