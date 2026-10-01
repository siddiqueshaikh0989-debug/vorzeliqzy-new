import { useEffect, useState, useRef, useCallback } from "react";
import { AudioEngineProvider } from "@/lib/audio-engine-provider";
import { EditorSync } from "./EditorSync";
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Download,
  Settings,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Maximize2,
  Check,
  Sparkles,
  Scissors,
  Crop,
  Gauge,
  Type,
  Volume2,
  Wand2,
  Palette,
  Diamond,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Film,
  Blend,
  SlidersHorizontal,
  Shapes,
  MoveRight,
  Layers,
  Eye,
  Sticker,
  Zap,
  Sun,
  BarChart3,
  Mic2,
  Music,
  BookOpen,
  Captions,
  Image,
  Snowflake,
  Rewind,
  Focus,
  Aperture,
  Hand,
  Circle,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  ArrowDownToLine,
  Waves,
  Mic,
  Music4,
  Contrast,
  Lightbulb,
  Target,
  Droplets,
  Ruler,
  Camera,
  Columns2,
  Search,
  Smile,
  CopyPlus,
  Hash,
  Box,
  LayoutTemplate,
  Upload,
  List,
  PlayCircle,
  MonitorPlay,
  Video,
  Image as ImageIcon,
  Keyboard,
  Cpu,
  Save,
  Clock,
  Pipette,
  Crosshair,
  MousePointer2,
  Sliders,
  Grid3X3,
  Cloud,
  Link as LinkIcon,
  ArrowLeftRight,
  Globe,
  Smartphone,
  Users,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useEditor, EditorProvider, type ToolPanel } from "./EditorContext";
import { usePremiumGate } from "@/components/premium/usePremiumGate";
import { Timeline } from "./Timeline";
import { TimelineToolbar } from "./TimelineToolbar";
import { MediaPanel } from "./MediaPanel";
import { InspectorPanel } from "./InspectorPanel";
import { ToolRail } from "./ToolRail";
import { AIQuickPanel } from "./AIQuickPanel";
import { FeaturePanel } from "./FeaturePanel";
import { ExportSheet } from "@/components/ExportSheet";

import { BottomSheet } from "./BottomSheet";
import { AdjustPanel } from "./AdjustPanel";
import { CurvesEditor } from "./CurvesEditor";
import { SpeedTool } from "./SpeedTool";
import { TransitionsBrowser } from "./TransitionsBrowser";
import { EffectsLibrary } from "./EffectsLibrary";
import { FiltersPanel } from "./FiltersPanel";
import { MaskingTool } from "./MaskingTool";
import { TransformTool } from "./TransformTool";
import { AudioControls } from "./AudioControls";
import { TextEditor } from "./TextEditor";
import { AIToolsPanel } from "./AIToolsPanel";
import { StickersElements } from "./StickersElements";
import { CutoutTool } from "./CutoutTool";
import { ExportPanel } from "./ExportPanel";
import { PreviewCompositor } from "./PreviewCompositor";

// Feature registry — replaces 117-case switch with declarative lookup
import { getPanel } from "./feature-registry";
import { MobileEditorShell } from "./MobileEditorShell";

function EditorLayout() {
  const editor = useEditor();
  const {
    playing,
    setPlaying,
    currentTime,
    setCurrentTime,
    totalDuration,
    projectName,
    ratio,
    setRatio,
    timelineFullscreen,
    selectedClipId,
    getSelectedClip,
    activePanel,
    setActivePanel,
    undo,
    redo,
    isDirty,
    saveStatus,
    bypassVisuals,
    setBypassVisuals,
    splitClipAtPlayhead,
    deleteClip,
    saveNow,
    toggleSnapping,
    showSafeArea,
    showGrid,
    showRulers,
    toggleSafeArea,
    toggleGrid,
    toggleRulers,
  } = editor;

  const [exportOpen, setExportOpen] = useState(false);
  const [magicOpen, setMagicOpen] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [leftPanelOpen, setLeftPanelOpen] = useState(true);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const rafRef = useRef<number | null>(null);
  const { gate: gatePanel, sheet: gateSheet, hasAccess: hasPanelAccess } = usePremiumGate();

  // AI Command Dock deep link: /edit#tool=<panelId> opens that real tool panel.
  // Runs on mount and on hashchange (the dock may set the hash while the
  // editor is already open). The hash is consumed and stripped either way.
  useEffect(() => {
    const applyHashTool = () => {
      const m = /^#tool=([a-z0-9-]+)$/i.exec(window.location.hash);
      if (!m) return;
      const panelId = m[1]!;
      const def = getPanel(panelId);
      if (!def) return;
      if (!hasPanelAccess(def.entitlement)) {
        gatePanel(def.entitlement, { name: def.title, detail: def.subtitle ?? "" });
      } else {
        setActivePanel(panelId as ToolPanel);
      }
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    };
    applyHashTool();
    window.addEventListener("hashchange", applyHashTool);
    return () => window.removeEventListener("hashchange", applyHashTool);
  }, [setActivePanel, gatePanel, hasPanelAccess]);

  const clip = getSelectedClip();
  const hasSelectedClip = !!selectedClipId;

  useEffect(() => {
    // Only auto-open inspector on desktop (≥1024px) where it's actually visible
    if (hasSelectedClip && !rightPanelOpen && window.innerWidth >= 1024) {
      setRightPanelOpen(true);
    }
  }, [hasSelectedClip]);

  // Canonical playback timer — uses a ref to avoid stale closure on currentTime
  const currentTimeRef = useRef(currentTime);
  const totalDurationRef = useRef(totalDuration);
  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);
  useEffect(() => {
    totalDurationRef.current = totalDuration;
  }, [totalDuration]);

  useEffect(() => {
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    let lastTimestamp = performance.now();
    const animate = (now: number) => {
      const elapsed = (now - lastTimestamp) / 1000;
      lastTimestamp = now;
      // Clamp delta to prevent jumps after tab-sleep or debugger pauses
      const dt = Math.min(elapsed, 0.1);
      const next = currentTimeRef.current + dt;
      const dur = totalDurationRef.current;
      if (next >= dur) {
        setCurrentTime(dur);
        setPlaying(false);
        return;
      }
      setCurrentTime(next);
      rafRef.current = requestAnimationFrame(animate);
    };
    lastTimestamp = performance.now();
    rafRef.current = requestAnimationFrame(animate);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, setCurrentTime, setPlaying]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inTextField =
        !!target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable ||
          target.tagName === "SELECT");

      // Timeline zoom: Ctrl/Cmd + = (zoom in), Ctrl/Cmd + - (zoom out), 0 = reset
      if ((e.metaKey || e.ctrlKey) && (e.key === "=" || e.key === "+")) {
        e.preventDefault();
        editor.setZoom(Math.min(4, editor.zoom + 0.25));
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "-") {
        e.preventDefault();
        editor.setZoom(Math.max(0.25, editor.zoom - 0.25));
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "0") {
        e.preventDefault();
        editor.setZoom(1);
        return;
      }

      // Undo/redo work even in text fields (standard editor behavior)
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && e.shiftKey) {
        e.preventDefault();
        redo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        if (selectedClipId) {
          splitClipAtPlayhead(selectedClipId);
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        saveNow();
        return;
      }

      // Single-key shortcuts must not fire while typing in inputs
      if (inTextField || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        if (selectedClipId) deleteClip(selectedClipId);
        return;
      }
      if (e.key === "Home") {
        e.preventDefault();
        setCurrentTime(0);
        return;
      }
      if (e.key === "End") {
        e.preventDefault();
        setCurrentTime(editor.totalDuration);
        return;
      }
      if (e.key === "s" || e.key === "S") {
        toggleSnapping();
        return;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [
    undo,
    redo,
    selectedClipId,
    splitClipAtPlayhead,
    deleteClip,
    saveNow,
    toggleSnapping,
    setCurrentTime,
    editor,
  ]);

  const timecode = useCallback((sec: number) => {
    const safe = Math.max(0, sec);
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = Math.floor(safe % 60);
    const f = Math.floor((safe % 1) * 30);
    const mm = String(m).padStart(2, "0");
    const ss = String(s).padStart(2, "0");
    const ff = String(f).padStart(2, "0");
    if (h > 0) return `${String(h).padStart(2, "0")}:${mm}:${ss}:${ff}`;
    return `${mm}:${ss}:${ff}`;
  }, []);

  /* Panel content for bottom sheet / overlay */
  const panelContent = activePanel ? getPanel(activePanel) : null;

  return (
    <div className="flex h-dvh flex-col bg-[oklch(0.07_0.01_265)] safe-top overflow-hidden">
      {/* ════════════════════════════════════════════════ */}
      {/* ═══════ TOP TOOLBAR ═══════                     */}
      {/* ════════════════════════════════════════════════ */}
      <header className="flex items-center justify-between border-b border-border/40 px-2 md:px-3 py-1.5 shrink-0 bg-[oklch(0.08_0.01_265)]">
        {/* Left: Back + Project info */}
        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-2 text-muted-foreground hover:bg-[oklch(0.15_0.01_265)] hover:text-foreground active:scale-95 transition-all"
            aria-label="Back to home"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div
            className="hidden sm:block cursor-pointer"
            onClick={() =>
              setActivePanel(activePanel === "project-manager" ? null : "project-manager")
            }
          >
            <p className="text-[11px] font-bold truncate max-w-[180px] md:max-w-[260px] text-foreground/85 hover:text-gold/80 transition-colors">
              {projectName}
            </p>
            <div className="flex items-center gap-1">
              {saveStatus === "saving" ? (
                <>
                  <div className="size-2 rounded-full bg-gold/60 animate-pulse" />
                  <span className="text-[8px] text-gold/50">Saving…</span>
                </>
              ) : saveStatus === "error" ? (
                <>
                  <div className="size-2 rounded-full bg-red-400" />
                  <span className="text-[8px] text-red-400/60">Save failed</span>
                </>
              ) : isDirty ? (
                <>
                  <div className="size-2 rounded-full bg-gold/60" />
                  <span className="text-[8px] text-gold/50">Unsaved</span>
                </>
              ) : (
                <>
                  <Check className="size-2.5 text-lime" />
                  <span className="text-[8px] text-muted-foreground/50">Saved</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Center: Editing tools */}
        <div className="flex items-center gap-0.5 md:gap-1">
          {/* Panel toggle (desktop) */}
          <button
            type="button"
            onClick={() => setLeftPanelOpen(!leftPanelOpen)}
            className="hidden lg:flex rounded-xl p-2 text-muted-foreground/50 hover:bg-[oklch(0.14_0.01_265)] hover:text-foreground active:scale-95 transition-all"
            aria-label={leftPanelOpen ? "Hide media" : "Show media"}
            title="Media panel"
          >
            {leftPanelOpen ? (
              <PanelLeftClose className="size-3.5" />
            ) : (
              <PanelLeftOpen className="size-3.5" />
            )}
          </button>

          <div className="h-4 w-px bg-border/25 hidden lg:block" />

          {/* Undo / Redo */}
          <button
            type="button"
            onClick={undo}
            aria-label="Undo"
            className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/15 p-2 text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] hover:text-foreground active:scale-95 transition-all"
          >
            <Undo2 className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            aria-label="Redo"
            className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/15 p-2 text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] hover:text-foreground active:scale-95 transition-all"
          >
            <Redo2 className="size-3.5" />
          </button>

          <div className="h-4 w-px bg-border/25" />

          {/* Quick tools - core editing */}
          <ToolbarButton
            icon={Scissors}
            label="Split"
            onClick={() => {
              if (selectedClipId) splitClipAtPlayhead(selectedClipId);
            }}
          />
          <ToolbarButton
            icon={Crop}
            label="Trim"
            onClick={() => {
              if (
                selectedClipId &&
                clip &&
                currentTime > clip.startSec &&
                currentTime < clip.startSec + clip.durationSec
              ) {
                editor.trimClipToPlayhead(selectedClipId);
              }
            }}
          />
          <ToolbarButton
            icon={Gauge}
            label="Speed"
            onClick={() => setActivePanel(activePanel === "speed" ? null : "speed")}
            active={activePanel === "speed"}
          />
          <ToolbarButton
            icon={Type}
            label="Text"
            onClick={() => setActivePanel(activePanel === "text-editor" ? null : "text-editor")}
            active={activePanel === "text-editor"}
          />
          <ToolbarButton
            icon={Volume2}
            label="Audio"
            onClick={() =>
              setActivePanel(activePanel === "audio-controls" ? null : "audio-controls")
            }
            active={activePanel === "audio-controls"}
          />
          <ToolbarButton
            icon={Sparkles}
            label="Effects"
            onClick={() => setActivePanel(activePanel === "effects" ? null : "effects")}
            active={activePanel === "effects"}
          />
          <ToolbarButton
            icon={SlidersHorizontal}
            label="Adjust"
            onClick={() => setActivePanel(activePanel === "adjust" ? null : "adjust")}
            active={activePanel === "adjust"}
          />
          <ToolbarButton
            icon={Diamond}
            label="Key"
            onClick={() =>
              setActivePanel(activePanel === "keyframe-editor" ? null : "keyframe-editor")
            }
            active={activePanel === "keyframe-editor"}
          />

          <div className="h-4 w-px bg-border/25" />

          {/* Extended tools - hidden on smaller screens */}
          <div className="hidden 2xl:flex items-center gap-0.5">
            <ToolbarButton
              icon={Wand2}
              label="Trans"
              onClick={() => setActivePanel(activePanel === "transitions" ? null : "transitions")}
              active={activePanel === "transitions"}
            />
            <ToolbarButton
              icon={Shapes}
              label="Mask"
              onClick={() => setActivePanel(activePanel === "mask" ? null : "mask")}
              active={activePanel === "mask"}
            />
            <ToolbarButton
              icon={Pipette}
              label="Chroma"
              onClick={() => setActivePanel(activePanel === "chroma-key" ? null : "chroma-key")}
              active={activePanel === "chroma-key"}
            />
            <ToolbarButton
              icon={MoveRight}
              label="Anim"
              onClick={() => setActivePanel(activePanel === "animation" ? null : "animation")}
              active={activePanel === "animation"}
            />
            <ToolbarButton
              icon={Scissors}
              label="SmartCut"
              onClick={() => setActivePanel(activePanel === "smart-cut" ? null : "smart-cut")}
              active={activePanel === "smart-cut"}
            />
            <ToolbarButton
              icon={Crosshair}
              label="Track"
              onClick={() =>
                setActivePanel(activePanel === "motion-tracking" ? null : "motion-tracking")
              }
              active={activePanel === "motion-tracking"}
            />
            <ToolbarButton
              icon={Captions}
              label="Caption"
              onClick={() => setActivePanel(activePanel === "captions" ? null : "captions")}
              active={activePanel === "captions"}
            />
            <ToolbarButton
              icon={BarChart3}
              label="Mixer"
              onClick={() => setActivePanel(activePanel === "audio-mixer" ? null : "audio-mixer")}
              active={activePanel === "audio-mixer"}
            />
            <ToolbarButton
              icon={Music}
              label="Beat"
              onClick={() =>
                setActivePanel(activePanel === "beat-workflow" ? null : "beat-workflow")
              }
              active={activePanel === "beat-workflow"}
            />
            <ToolbarButton
              icon={LayoutTemplate}
              label="Template"
              onClick={() => setActivePanel(activePanel === "templates" ? null : "templates")}
              active={activePanel === "templates"}
            />
            <ToolbarButton
              icon={Zap}
              label="Quick"
              onClick={() => setActivePanel(activePanel === "quick-create" ? null : "quick-create")}
              active={activePanel === "quick-create"}
            />
            <ToolbarButton
              icon={Wand2}
              label="QE"
              onClick={() => setActivePanel(activePanel === "quick-edit" ? null : "quick-edit")}
              active={activePanel === "quick-edit"}
            />
          </div>

          <div className="h-4 w-px bg-border/25 hidden 2xl:block" />

          {/* AI Button */}
          <button
            type="button"
            onClick={() => setAiPanelOpen(!aiPanelOpen)}
            className="relative inline-flex items-center gap-1 rounded-xl border border-gold/25 bg-gradient-to-r from-gold/[0.06] to-primary/[0.04] px-2.5 py-1.5 text-[10px] font-bold text-gold/80 transition-all hover:from-gold/[0.12] hover:to-primary/[0.08] hover:shadow-[0_0_16px_-4px_oklch(0.82_0.16_82/0.2)] active:scale-95"
          >
            <Sparkles className="size-3.5" />
            <span className="hidden md:inline">AI</span>
          </button>
        </div>

        {/* Right: Export + Settings + Inspector toggle */}
        <div className="flex items-center gap-1">
          {/* Ratio selector */}
          <div className="hidden md:flex items-center gap-0.5 rounded-xl bg-[oklch(0.11_0.01_265)] border border-border/20 px-1">
            {(["9:16", "16:9", "1:1"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRatio(r)}
                className={`rounded-lg px-1.5 py-1 text-[8px] font-bold transition-all ${ratio === r ? "bg-gold text-black" : "text-muted-foreground/50 hover:text-foreground/70"}`}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="h-4 w-px bg-border/25 hidden md:block" />

          <button
            type="button"
            onClick={() => setActivePanel(activePanel === "export" ? null : "export")}
            className="bg-forge inline-flex items-center gap-1.5 rounded-xl px-2.5 md:px-3 py-1.5 md:py-2 text-[10px] md:text-xs font-bold text-primary-foreground shadow-forge active:scale-95 transition-all"
          >
            <Download className="size-3.5" />
            <span className="hidden sm:inline">Export</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setActivePanel(activePanel === "project-manager" ? null : "project-manager")
            }
            className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/15 p-2 text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] hover:text-foreground active:scale-95 transition-all"
            title="Project Settings"
          >
            <Settings className="size-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setRightPanelOpen(!rightPanelOpen)}
            className="hidden lg:flex rounded-xl p-2 text-muted-foreground/50 hover:bg-[oklch(0.14_0.01_265)] hover:text-foreground active:scale-95 transition-all"
            aria-label={rightPanelOpen ? "Hide inspector" : "Show inspector"}
            title="Inspector"
          >
            {rightPanelOpen ? (
              <PanelRightClose className="size-3.5" />
            ) : (
              <PanelRightOpen className="size-3.5" />
            )}
          </button>
        </div>
      </header>

      {/* ════════════════════════════════════════════════ */}
      {/* ═══════ DESKTOP LAYOUT (≥1024px) ═══════        */}
      {/* ════════════════════════════════════════════════ */}
      <div className="hidden lg:flex flex-1 min-h-0">
        {/* Left: Tool Rail (icon-only vertical nav) */}
        {leftPanelOpen && (
          <div className="w-[180px] shrink-0 border-r border-border/30 overflow-hidden">
            <ToolRail />
          </div>
        )}

        {/* Center: Preview + Timeline */}
        <div className="flex flex-col flex-1 min-w-0">
          {/* Preview — real compositor */}
          {!timelineFullscreen && (
            <div
              className="relative flex-shrink-0 bg-black flex items-center justify-center"
              style={{ height: "40%", minHeight: 160 }}
            >
              <PreviewCompositor className="h-full max-w-full" />

              {/* Playhead overlay */}
              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 to-transparent px-3 pt-8 pb-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentTime(Math.max(0, currentTime - 1 / 30))}
                    className="rounded-full bg-white/10 p-1.5 text-white/70 hover:bg-white/20 active:scale-90 transition-all"
                    aria-label="Previous frame"
                  >
                    <SkipBack className="size-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlaying(!playing)}
                    className="grid size-10 place-items-center rounded-full bg-foreground/95 text-background active:scale-90 transition-all shadow-lg"
                    aria-label={playing ? "Pause" : "Play"}
                  >
                    {playing ? <Pause className="size-4" /> : <Play className="size-4 ml-0.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentTime(Math.min(totalDuration, currentTime + 1 / 30))}
                    className="rounded-full bg-white/10 p-1.5 text-white/70 hover:bg-white/20 active:scale-90 transition-all"
                    aria-label="Next frame"
                  >
                    <SkipForward className="size-3" />
                  </button>
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-foreground/20 mx-2">
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-75"
                      style={{
                        width: `${totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <span className="font-display text-[10px] tabular-nums text-foreground/70">
                    {timecode(currentTime)} / {timecode(totalDuration)}
                  </span>
                </div>
              </div>

              {/* Safe area overlay */}
              {showSafeArea && (
                <div className="absolute inset-0 pointer-events-none">
                  {/* Title safe — inner 80% */}
                  <div
                    className="absolute border border-dashed border-cyan-500/30"
                    style={{ top: "10%", left: "10%", right: "10%", bottom: "10%" }}
                  />
                  {/* Action safe — inner 90% */}
                  <div
                    className="absolute border border-dashed border-yellow-500/20"
                    style={{ top: "5%", left: "5%", right: "5%", bottom: "5%" }}
                  />
                  <span className="absolute top-1 left-1 text-[7px] text-cyan-400/50 bg-black/40 px-1 rounded">
                    TITLE SAFE
                  </span>
                </div>
              )}
              {/* Grid overlay */}
              {showGrid && (
                <div className="absolute inset-0 pointer-events-none">
                  {/* Rule of thirds */}
                  <div className="absolute border-l border-white/10" style={{ left: "33.33%" }} />
                  <div className="absolute border-l border-white/10" style={{ left: "66.66%" }} />
                  <div className="absolute border-t border-white/10" style={{ top: "33.33%" }} />
                  <div className="absolute border-t border-white/10" style={{ top: "66.66%" }} />
                  {/* Center crosshair */}
                  <div className="absolute border-l border-primary/20" style={{ left: "50%" }} />
                  <div className="absolute border-t border-primary/20" style={{ top: "50%" }} />
                </div>
              )}
              {/* Rulers */}
              {showRulers && (
                <div className="absolute inset-0 pointer-events-none">
                  {/* Horizontal ruler */}
                  <div className="absolute top-0 inset-x-0 h-3 bg-black/40 flex items-center">
                    {[0, 25, 50, 75, 100].map((pct) => (
                      <span
                        key={pct}
                        className="absolute text-[6px] text-white/30"
                        style={{ left: `${pct}%` }}
                      >
                        {pct}%
                      </span>
                    ))}
                  </div>
                  {/* Vertical ruler */}
                  <div className="absolute left-0 inset-y-0 w-3 bg-black/40 flex flex-col items-center">
                    {[0, 25, 50, 75, 100].map((pct) => (
                      <span
                        key={pct}
                        className="absolute text-[6px] text-white/30"
                        style={{ top: `${pct}%` }}
                      >
                        {pct}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="absolute top-2 right-2 flex gap-1">
                <button
                  type="button"
                  onClick={toggleSafeArea}
                  className={`rounded-lg p-1.5 transition-all ${showSafeArea ? "bg-cyan-500/20 text-cyan-400" : "bg-black/50 text-white/50 hover:bg-black/70 hover:text-white/70"}`}
                  aria-label="Toggle safe area"
                >
                  <Grid3X3 className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={toggleGrid}
                  className={`rounded-lg p-1.5 transition-all ${showGrid ? "bg-primary/20 text-primary" : "bg-black/50 text-white/50 hover:bg-black/70 hover:text-white/70"}`}
                  aria-label="Toggle grid"
                >
                  <Crosshair className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={toggleRulers}
                  className={`rounded-lg p-1.5 transition-all ${showRulers ? "bg-primary/20 text-primary" : "bg-black/50 text-white/50 hover:bg-black/70 hover:text-white/70"}`}
                  aria-label="Toggle rulers"
                >
                  <Ruler className="size-3.5" />
                </button>
                <button
                  type="button"
                  className="rounded-lg bg-black/50 p-1.5 text-white/50 hover:bg-black/70 hover:text-white/70 active:scale-95 transition-all"
                  aria-label="Fullscreen"
                >
                  <Maximize2 className="size-3.5" />
                </button>
              </div>

              {clip && (
                <div className="absolute top-2 left-2 flex items-center gap-1.5 rounded-lg bg-black/60 backdrop-blur-sm border border-white/10 px-2.5 py-1.5">
                  <div
                    className="w-1.5 h-4 rounded-full"
                    style={{
                      backgroundColor:
                        clip.kind === "audio"
                          ? "oklch(0.50 0.10 140)"
                          : clip.kind === "text"
                            ? "oklch(0.50 0.08 180)"
                            : "oklch(0.50 0.06 260)",
                    }}
                  />
                  <span className="text-[9px] text-white/70 font-medium">{clip.label}</span>
                  <span className="text-[8px] text-white/30">{clip.durationSec.toFixed(1)}s</span>
                </div>
              )}
            </div>
          )}{" "}
          {/* Timeline + Feature Panel (absolute bottom sheet) */}
          <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Timeline zone — flex-1 with min-h-0: height is always controlled by
                the viewport, never by track/clip content. Tracks scroll INSIDE the
                Timeline via its own overflow chain. A px floor here (old:
                min-h-[120px]) re-introduced content-driven growth on short
                viewports and pushed the contextual toolbar out of the zone. */}
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <Timeline />
            </div>

            {/* Feature Panel — absolute bottom sheet overlay */}
            <div className="absolute bottom-0 left-0 right-0 z-20">
              <FeaturePanel />
            </div>
          </div>
          {/* Contextual Toolbar */}
          <TimelineToolbar />
        </div>

        {/* Right: Inspector Panel */}
        {rightPanelOpen && (
          <div className="w-[300px] shrink-0 border-l border-border/30 overflow-hidden">
            <InspectorPanel />
          </div>
        )}
      </div>

      {/* ════════════════════════════════════════════════ */}
      {/* ═══════ MOBILE/TABLET LAYOUT (<1024px) ═══════   */}
      {/* ════════════════════════════════════════════════ */}
      <div className="timeline-ancestor lg:hidden flex flex-col flex-1 min-h-0 overflow-hidden">
        <MobileEditorShell />
      </div>

      {/* ═══════ BOTTOM SHEET PANELS — desktop only (mobile renders inline in MobileEditorShell) ═══════ */}
      {panelContent && (
        <div className="hidden lg:block">
          <BottomSheet
            open={true}
            onClose={() => setActivePanel(null)}
            title={panelContent.title}
            subtitle={panelContent.subtitle}
          >
            {panelContent.component}
          </BottomSheet>
        </div>
      )}

      {/* ═══════ OVERLAYS ═══════ */}
      {gateSheet}
      {magicOpen && <MagicOverlay onClose={() => setMagicOpen(false)} />}
      {aiPanelOpen && <AIQuickPanel onClose={() => setAiPanelOpen(false)} />}
      <ExportSheet open={exportOpen} onClose={() => setExportOpen(false)} />
    </div>
  );
}

/* ─── Toolbar Button ─── */

function ToolbarButton({
  icon: Icon,
  label,
  onClick,
  active,
}: {
  icon: typeof Scissors;
  label: string;
  onClick?: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center gap-0.5 rounded-xl px-1.5 py-1 transition-all ${active ? "text-gold bg-gold/10 border border-gold/20" : "text-muted-foreground/40 hover:bg-[oklch(0.14_0.01_265)] hover:text-foreground/70 border border-transparent"}`}
      title={label}
    >
      <Icon className="size-3.5" />
      <span className="text-[7px] hidden xl:block">{label}</span>
    </button>
  );
}

/* ─── Magic Button Overlay ─── */

const MAGIC_DIRECTIONS = [
  {
    id: "cinematic",
    label: "Cinematic",
    desc: "Dramatic pacing, smooth transitions",
    color: "text-gold",
  },
  { id: "fast", label: "Fast", desc: "Quick cuts, high energy", color: "text-foreground/70" },
  {
    id: "gaming",
    label: "Gaming",
    desc: "Action-oriented, hype moments",
    color: "text-purple-400",
  },
  { id: "funny", label: "Funny", desc: "Comedic timing, reaction beats", color: "text-lime" },
  { id: "beat-sync", label: "Beat-Sync", desc: "Cuts synchronized to music", color: "text-teal" },
  {
    id: "short-form",
    label: "Short-form",
    desc: "Optimized for Reels/Shorts/TikTok",
    color: "text-cyan-400",
  },
  {
    id: "documentary",
    label: "Documentary",
    desc: "Storytelling, natural pacing",
    color: "text-muted-foreground",
  },
  { id: "luxury", label: "Luxury", desc: "Slow, elegant, premium feel", color: "text-gold" },
  {
    id: "sports",
    label: "Sports",
    desc: "Dynamic, replay-style edits",
    color: "text-foreground/70",
  },
  { id: "emotional", label: "Emotional", desc: "Heartfelt, mood-driven", color: "text-pink-400" },
];

function MagicOverlay({ onClose }: { onClose: () => void }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [stage, setStage] = useState(0);

  const stages = [
    "Analyzing project",
    "Understanding narrative",
    "Selecting clips",
    "Arranging scenes",
    "Applying pacing",
    "Adding transitions",
    "Syncing audio",
    "Final polish",
    "Ready",
  ];

  useEffect(() => {
    if (!processing || !selected) return;
    if (stage >= stages.length - 1) {
      const done = setTimeout(() => {
        setProcessing(false);
        setStage(0);
        setSelected(null);
        onClose();
      }, 1200);
      return () => clearTimeout(done);
    }
    const id = setTimeout(() => setStage((s) => s + 1), 800 + Math.random() * 600);
    return () => clearTimeout(id);
  }, [processing, stage, selected, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/70 backdrop-blur-sm">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0" />
      <div className="relative w-full max-w-lg mx-auto rounded-t-2xl border-t border-border bg-[oklch(0.09_0.01_265)] p-5 shadow-panel animate-fade-up">
        <div className="flex items-center gap-3 mb-4">
          <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-gold/20 to-primary/20 border border-gold/15">
            <Sparkles className="size-5 text-gold" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold">Magic Button</h2>
            <p className="text-[11px] text-muted-foreground">Choose an editing direction</p>
          </div>
        </div>

        {processing ? (
          <div className="rounded-xl border border-gold/15 bg-gold/[0.03] p-4">
            <p className="text-sm font-bold text-gold/80 mb-3">
              Creating {MAGIC_DIRECTIONS.find((d) => d.id === selected)?.label} edit
            </p>
            <div className="space-y-1.5">
              {stages.map((s, i) => (
                <div
                  key={s}
                  className={`flex items-center gap-2 rounded-lg px-2 py-1 text-[11px] transition-all ${i < stage ? "text-lime" : i === stage ? "text-gold font-bold" : "text-muted-foreground/30"}`}
                >
                  {i < stage ? "✓" : i === stage ? "⟳" : "○"} {s}
                </div>
              ))}
            </div>
            <p className="mt-3 text-center text-[10px] text-muted-foreground/50">
              Your original project is never modified.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              {MAGIC_DIRECTIONS.map((dir) => (
                <button
                  key={dir.id}
                  type="button"
                  onClick={() => {
                    setSelected(dir.id);
                    setProcessing(true);
                    setStage(0);
                  }}
                  className="flex flex-col items-center gap-1 rounded-xl border border-border/40 bg-[oklch(0.12_0.01_265)] p-3 text-center transition-all hover:bg-[oklch(0.15_0.01_265)] hover:border-border/60 active:scale-95"
                >
                  <Sparkles className="size-3 text-muted-foreground/40" />
                  <span className={`text-[11px] font-bold ${dir.color}`}>{dir.label}</span>
                  <span className="text-[8px] text-muted-foreground/40">{dir.desc}</span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-center text-[10px] text-muted-foreground/40">
              Creates an editable first draft. Never overwrites your project.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/* ─── Exported wrapper with provider ─── */

export function ProjectEditor({ projectName }: { projectName?: string }) {
  return (
    <AudioEngineProvider>
      <EditorProvider projectName={projectName ?? "Untitled Project"}>
        <EditorSync />
        <EditorLayout />
      </EditorProvider>
    </AudioEngineProvider>
  );
}
