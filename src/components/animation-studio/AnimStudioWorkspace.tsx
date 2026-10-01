/**
 * Vorzeliqzy Animation Studio — Workspace Shell
 * ─────────────────────────────────────────────
 * Professional animation-production workspace with a distinct studio
 * identity (gold hairline, studio mark, save chip), switchable animation
 * views (Stage / X-Sheet / Scene / Character / Camera / Layers / Assets)
 * over a shared stage, the synced scene/shot timeline strip, and the
 * full 17-feature panel system — desktop panels + mobile bottom overlay.
 * Themed with the existing Vorzeliqzy design system (light + dark).
 */

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Film,
  Save,
  Undo2,
  Redo2,
  Plus,
  ChevronLeft,
  ChevronRight,
  Layers,
  Table2,
  LayoutGrid,
  Ruler,
  Clapperboard,
  Package,
  Sparkles,
  Box,
  Palette,
  Mic,
  PenTool,
  Timer,
  Camera,
  GitBranch,
  Grid3X3,
  Waypoints,
  PersonStanding,
  GitMerge,
  Play,
  MonitorPlay,
  User,
  Send,
  SkipForward,
  Sliders,
  StickyNote,
  X,
} from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useAnimStudio } from "@/lib/animation-studio/context";
import { projectDuration, statusColor, type AnimShot } from "@/lib/animation-studio/types";
import { usePersistedState } from "@/lib/persist";
import {
  isTextEntryTarget,
  nextSceneTarget,
  nextShotTarget,
  nextUnfinishedShotTarget,
  prevSceneTarget,
  prevShotTarget,
  resolveSelection,
} from "@/lib/animation-studio/workspace-nav";
import {
  ANIM_ICON_MAP,
  ANIM_TAB_ORDER,
  animTabMeta,
} from "@/lib/animation-studio/feature-registry";
import {
  FeatureLauncher,
  GuidesPanel,
  BlockingPanel,
  SceneInspector,
  ProjectManagerPanel,
  FeaturePanelRouter,
  TimelineStrip,
} from "./WorkspacePanels";
import { AssetPanel, ModelSheetsPanel } from "./FeaturePanels";
import { LayersPanel, InspectorPanel, VideoHandoffPanel } from "./EditingPanels";
import { AnimStage } from "./AnimStage";
import { AnimXSheet } from "./AnimXSheet";

/* Icon resolution comes from the central registry (ANIM_ICON_MAP) — the
   previous local TAB_ICONS duplicate is gone so tab bars can never drift. */

/* ─── View switcher model (synchronized, non-destructive) ─── */

type ViewMode = "stage" | "xsheet" | "scenes" | "character" | "camera" | "layers" | "assets";

const VIEWS: Array<{
  id: ViewMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "stage", label: "Stage", icon: MonitorPlay },
  { id: "xsheet", label: "X-Sheet", icon: Table2 },
  { id: "scenes", label: "Scene", icon: Clapperboard },
  { id: "character", label: "Character", icon: User },
  { id: "camera", label: "Camera", icon: Camera },
  { id: "layers", label: "Layers", icon: Layers },
  { id: "assets", label: "Assets", icon: Package },
];

/* TimelineStrip is now shared — imported from ./WorkspacePanels (single implementation).

/* ─── Main workspace ─── */

export function AnimStudioWorkspace() {
  const {
    project,
    undo,
    redo,
    canUndo,
    canRedo,
    saveNow,
    saveStatus,
    lastSavedAt,
    addScene,
    createXSheet,
    closeProject,
  } = useAnimStudio();
  const navigate = useNavigate();
  /* Workspace preferences persist through the EXISTING usePersistedState
     utility (same hydration/malformed-data safety as the rest of the app).
     Pure UI state — never project content, never animation data. */
  const [activeTab, setActiveTab] = usePersistedState<string>(
    "anim.workspace.activeTab",
    "projects",
  );
  const [panelOpen, setPanelOpen] = usePersistedState<boolean>("anim.workspace.panelOpen", true);
  const [activeSceneId, setActiveSceneId] = useState<string | null>(null);
  const [activeShotId, setActiveShotId] = useState<string | null>(null);
  const [view, setView] = usePersistedState<ViewMode>("anim.workspace.view", "stage" as ViewMode);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  /* Media bridge (AF-215): which project asset ghosts under the stage as
     reference footage. Workspace state (persisted separately from project
     data) — the ANIMATION data never changes because of it. */
  const [referenceAssetId, setReferenceAssetId] = usePersistedState<string>(
    "anim.workspace.referenceAssetId",
    "",
  );
  /* Final completion (AF-205): reduced-motion render mode. Persisted
     accessibility preference (same usePersistedState safety as the rest of
     the shell). Pure render-state — never commits project data. */
  const [reducedMotion, setReducedMotion] = usePersistedState<boolean>(
    "anim.workspace.reducedMotion",
    false,
  );
  const videoAssets = useMemo(
    () =>
      (project?.assets ?? []).filter(
        (a) => typeof a.data === "string" && a.data.startsWith("data:video/"),
      ),
    [project?.assets],
  );
  /* Repair when the chosen asset is deleted or was never a video. */
  const activeReferenceId =
    referenceAssetId && videoAssets.some((a) => a.id === referenceAssetId)
      ? referenceAssetId
      : null;

  // Auto-select first scene/shot when a project opens
  const scenes = project?.scenes ?? [];
  const currentScene = scenes.find((s) => s.id === activeSceneId) ?? scenes[0];
  const currentShot: AnimShot | null =
    currentScene?.shots.find((sh) => sh.id === activeShotId) ?? currentScene?.shots[0] ?? null;

  // Keep layer selection valid when switching shots
  useEffect(() => {
    if (
      selectedLayerId &&
      currentShot &&
      !currentShot.layers.some((l) => l.id === selectedLayerId)
    ) {
      setSelectedLayerId(null);
    }
  }, [currentShot, selectedLayerId]);

  /* Selection safety: deleted/stale scene or shot ids resolve to a valid
     neighbor (scene's first shot) — the stored selection is repaired, not
     just displayed, so no panel can render another shot's data. */
  useEffect(() => {
    if (!project) return;
    const resolved = resolveSelection(project, activeSceneId, activeShotId);
    if (
      activeSceneId !== (resolved?.sceneId ?? null) ||
      activeShotId !== (resolved?.shotId ?? null)
    ) {
      setActiveSceneId(resolved?.sceneId ?? null);
      setActiveShotId(resolved?.shotId ?? null);
    }
  }, [project, activeSceneId, activeShotId]);

  /* ── Workspace navigation over the EXISTING ordering ──
     Applies targets to the shell's selection state; never commits project
     data, so navigation creates no undo history and no autosave churn. */
  const selectShot = useCallback((sceneId: string, shotId: string) => {
    setActiveSceneId(sceneId);
    setActiveShotId(shotId);
  }, []);

  const goPrevShot = () => {
    const t = prevShotTarget(project, currentScene?.id ?? null, currentShot?.id ?? null);
    if (t) selectShot(t.sceneId, t.shotId);
  };
  const goNextShot = () => {
    const t = nextShotTarget(project, currentScene?.id ?? null, currentShot?.id ?? null);
    if (t) selectShot(t.sceneId, t.shotId);
  };
  const goPrevScene = () => {
    const t = prevSceneTarget(project, currentScene?.id ?? null);
    if (t) selectShot(t.sceneId, t.shotId);
  };
  const goNextScene = () => {
    const t = nextSceneTarget(project, currentScene?.id ?? null);
    if (t) selectShot(t.sceneId, t.shotId);
  };
  /** Production workflow: jump to the first shot not marked complete. */
  const jumpToUnfinished = () => {
    const t = nextUnfinishedShotTarget(project);
    if (t) selectShot(t.sceneId, t.shotId);
  };

  /* ── Global keyboard shortcuts (guarded; none existed before) ──
     - Space toggles stage playback via a mount-safe signal (the stage owns
       its transport state; the shell never duplicates it).
     - Shift+←/→ walk the existing shot order; [ ] walk scenes.
     - Escape closes the active panel (existing toggle convention).
     - Ignored while typing in input/textarea/select/contentEditable and
       when any platform modifier is held (undo/redo shortcuts untouched). */
  const [playToggleSignal, setPlayToggleSignal] = useState(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTextEntryTarget(e.target)) {
        return; // never intercept typing
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return; // respect platform shortcuts
      switch (e.key) {
        case " ":
          e.preventDefault();
          setPlayToggleSignal((n) => n + 1);
          break;
        case "Escape":
          setPanelOpen(false);
          break;
        case "ArrowLeft":
          if (e.shiftKey) {
            e.preventDefault();
            const t = prevShotTarget(project, activeSceneId, activeShotId);
            if (t) selectShot(t.sceneId, t.shotId);
          }
          break;
        case "ArrowRight":
          if (e.shiftKey) {
            e.preventDefault();
            const t = nextShotTarget(project, activeSceneId, activeShotId);
            if (t) selectShot(t.sceneId, t.shotId);
          }
          break;
        case "[":
          e.preventDefault();
          {
            const t = prevSceneTarget(project, activeSceneId);
            if (t) selectShot(t.sceneId, t.shotId);
          }
          break;
        case "]":
          e.preventDefault();
          {
            const t = nextSceneTarget(project, activeSceneId);
            if (t) selectShot(t.sceneId, t.shotId);
          }
          break;
        default:
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [project, activeSceneId, activeShotId, selectShot, setPanelOpen]);

  const fps = project?.meta.fps ?? 24;
  const total = useMemo(() => (project ? projectDuration(project) : 0), [project]);

  /* ── Per-view companion panel (shared camera-blocking pattern) ──
     Every non-X-Sheet view keeps the live stage visible and opens its own
     distinct panel below it — exactly what the Camera view already did. */
  let companion: ReactNode = null;
  if (currentScene && currentShot) {
    if (view === "camera") {
      companion = <BlockingPanel sceneId={currentScene.id} shotId={currentShot.id} />;
    } else if (view === "scenes") {
      companion = <SceneInspector sceneId={currentScene.id} />;
    } else if (view === "character") {
      companion = <ModelSheetsPanel />;
    } else if (view === "layers") {
      companion = (
        <LayersPanel
          sceneId={currentScene.id}
          shotId={currentShot.id}
          selectedLayerId={selectedLayerId}
          onSelectLayer={setSelectedLayerId}
        />
      );
    } else if (view === "assets") {
      companion = <AssetPanel />;
    }
  }

  /* ── No project open → landing/projects view with studio branding ── */
  if (!project) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <header className="relative border-b border-gold/15 bg-[oklch(0.08_0.01_265)] px-3 py-2 safe-top">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Link
                to="/"
                className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground active:scale-95"
                aria-label="Back home"
              >
                <ArrowLeft className="size-4" />
              </Link>
              <div className="flex items-center gap-2">
                <span className="grid size-6 place-items-center rounded-lg bg-gradient-to-br from-ember/30 to-gold/20">
                  <Film className="size-3.5 text-gold" />
                </span>
                <div className="leading-none">
                  <span className="block font-display text-sm font-bold tracking-tight">
                    Animation Studio
                  </span>
                  <span className="text-[8px] font-semibold uppercase tracking-[0.18em] text-gold/70">
                    Vorzeliqzy Production Suite
                  </span>
                </div>
              </div>
            </div>
            <span className="hidden rounded-full border border-gold/25 bg-gold/[0.06] px-2 py-0.5 text-[9px] font-bold text-gold sm:block">
              Studio
            </span>
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold/50 to-transparent" />
        </header>
        <div className="mx-auto w-full max-w-lg flex-1">
          <ProjectManagerPanel onOpenProject={() => setActiveTab("scenes")} />
        </div>
      </div>
    );
  }

  const saveLabel =
    saveStatus === "saving"
      ? "Saving…"
      : saveStatus === "dirty"
        ? "Autosaving"
        : saveStatus === "error"
          ? "Save failed"
          : lastSavedAt
            ? `Saved ${new Date(lastSavedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
            : "Saved";

  /* ── Full workspace ── */
  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-background">
      {/* ── Header: distinct Animation Studio identity ── */}
      <header className="relative flex shrink-0 items-center justify-between border-b border-gold/15 bg-[oklch(0.08_0.01_265)] px-2 py-1.5 safe-top">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              saveNow();
              navigate({ to: "/" });
            }}
            className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground active:scale-95"
            aria-label="Back home"
          >
            <ArrowLeft className="size-4" />
          </button>
          <div className="flex items-center gap-2">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-ember/40 to-gold/25 shadow-glow">
              <Film className="size-4 text-gold" />
            </span>
            <div className="min-w-0 leading-none">
              <div className="flex items-center gap-1.5">
                <p className="truncate font-display text-xs font-bold">{project.meta.name}</p>
                <span className="shrink-0 rounded-full border border-gold/25 bg-gold/[0.07] px-1.5 py-px text-[7px] font-bold uppercase tracking-wider text-gold">
                  Animation Studio
                </span>
                {currentShot && (
                  <span
                    className="shrink-0 rounded-full px-1.5 py-px text-[7px] font-bold uppercase tracking-wider text-[oklch(0.15_0.02_260)]"
                    style={{ background: statusColor(currentShot.status ?? "draft") }}
                    title="Current shot production status (edit in Scene view or Episode Outline)"
                  >
                    {currentShot.status ?? "draft"}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-[8px] text-muted-foreground/60">
                {fps} fps · {project.meta.aspect} · {total.toFixed(1)}s ·{" "}
                <span
                  className={
                    saveStatus === "error"
                      ? "text-red-400"
                      : saveStatus === "dirty"
                        ? "text-gold/80"
                        : "text-teal"
                  }
                >
                  {saveLabel}
                </span>
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setReducedMotion((v) => !v)}
            aria-pressed={reducedMotion}
            aria-label={reducedMotion ? "Disable reduced motion" : "Enable reduced motion"}
            title={
              reducedMotion
                ? "Reduced motion is ON — camera shake, procedural motion and jiggle are silenced (authored keyframes unaffected)."
                : "Enable reduced motion (AF-205): silences camera shake, procedural motion and jiggle without touching authored animation."
            }
            className={`rounded-lg p-1.5 transition-colors ${
              reducedMotion
                ? "bg-teal/15 text-teal"
                : "text-muted-foreground/60 hover:text-foreground"
            }`}
          >
            <PersonStanding className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            className="rounded-lg p-1.5 text-muted-foreground/60 disabled:opacity-30 hover:text-foreground"
            aria-label="Undo"
          >
            <Undo2 className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            className="rounded-lg p-1.5 text-muted-foreground/60 disabled:opacity-30 hover:text-foreground"
            aria-label="Redo"
          >
            <Redo2 className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={saveNow}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-bold text-primary-foreground transition-colors ${
              saveStatus === "dirty"
                ? "bg-forge shadow-forge"
                : "bg-surface-raised text-foreground/80"
            }`}
            aria-label="Save"
          >
            <Save className="size-3.5" /> <span className="hidden sm:inline">Save</span>
          </button>
          <button
            type="button"
            onClick={() => {
              closeProject();
            }}
            className="hidden rounded-lg border border-border/30 px-2 py-1.5 text-[10px] font-semibold text-muted-foreground lg:block"
          >
            Close
          </button>
        </div>
        {/* Gold hairline — the studio's signature */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent" />
      </header>

      {/* ── View switcher bar (desktop) ── */}
      <div className="hidden shrink-0 items-center gap-1 border-b border-border/25 bg-[oklch(0.09_0.01_265)] px-2 py-1 lg:flex">
        <span className="mr-1 text-[8px] font-bold uppercase tracking-[0.15em] text-muted-foreground/50">
          Views
        </span>
        {VIEWS.map(({ id, label, icon: Icon }) => {
          const active = view === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                active
                  ? "bg-gold/12 text-gold shadow-[inset_0_-2px_0_0_oklch(0.82_0.16_72/0.6)]"
                  : "text-muted-foreground/60 hover:bg-surface hover:text-foreground"
              }`}
              aria-pressed={active}
            >
              <Icon className="size-3.5" /> {label}
            </button>
          );
        })}
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={goPrevShot}
            className="rounded-lg p-1 text-muted-foreground/70 hover:text-foreground"
            aria-label="Previous shot"
            title="Previous shot (Shift+←)"
          >
            <ChevronLeft className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={goNextShot}
            className="rounded-lg p-1 text-muted-foreground/70 hover:text-foreground"
            aria-label="Next shot"
            title="Next shot (Shift+→)"
          >
            <ChevronRight className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={jumpToUnfinished}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold text-gold hover:text-gold/80"
            aria-label="Jump to first unfinished shot"
            title="Jump to first unfinished shot"
          >
            <SkipForward className="size-3.5" /> unfinished
          </button>
          <span className="h-4 w-px bg-border/40" />
          <button
            type="button"
            onClick={() => {
              setActiveTab("layers");
              setPanelOpen(true);
            }}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold text-muted-foreground/70 hover:text-foreground"
          >
            <Layers className="size-3.5" /> Layers panel
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("inspector");
              setPanelOpen(true);
            }}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold text-muted-foreground/70 hover:text-foreground"
          >
            <Sliders className="size-3.5" /> Inspector
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("handoff");
              setPanelOpen(true);
            }}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold text-teal hover:text-teal/80"
          >
            <Send className="size-3.5" /> Export
          </button>
        </div>
      </div>

      {/* ── Desktop body: sidebar + stage ── */}
      <div className="flex min-h-0 flex-1">
        {/* Sidebar (desktop) */}
        {panelOpen && (
          <aside className="hidden w-[300px] shrink-0 flex-col border-r border-border/30 bg-[oklch(0.075_0.01_265)] lg:flex">
            <div className="flex items-center justify-between border-b border-border/20 px-3 py-2">
              <span className="font-display text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
                {activeTab === "projects"
                  ? "Projects"
                  : activeTab === "launcher"
                    ? "Features"
                    : activeTab === "layers"
                      ? "Layers"
                      : activeTab === "inspector"
                        ? "Inspector"
                        : activeTab === "handoff"
                          ? "Video Studio"
                          : activeTab.replace("_", " ")}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveTab("launcher")}
                  className="rounded-md border border-border/30 px-1.5 py-0.5 text-[9px] font-semibold text-gold"
                >
                  All features
                </button>
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  className="rounded-md p-1 text-muted-foreground/50 hover:text-foreground"
                  aria-label="Collapse panel"
                >
                  <X className="size-3" />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {activeTab === "launcher" ? (
                <FeatureLauncher onOpen={(id) => setActiveTab(id)} activeId={activeTab} />
              ) : activeTab === "layers" ? (
                currentScene && currentShot ? (
                  <LayersPanel
                    sceneId={currentScene.id}
                    shotId={currentShot.id}
                    selectedLayerId={selectedLayerId}
                    onSelectLayer={setSelectedLayerId}
                  />
                ) : (
                  <NoSelection />
                )
              ) : activeTab === "inspector" ? (
                currentScene && currentShot ? (
                  <InspectorPanel
                    sceneId={currentScene.id}
                    shotId={currentShot.id}
                    layerId={selectedLayerId}
                    fps={fps}
                  />
                ) : (
                  <NoSelection />
                )
              ) : activeTab === "handoff" ? (
                <VideoHandoffPanel
                  activeSceneId={currentScene?.id ?? null}
                  activeShotId={currentShot?.id ?? null}
                />
              ) : (
                <FeaturePanelRouter
                  featureId={activeTab}
                  sceneId={currentScene?.id ?? null}
                  shotId={currentShot?.id ?? null}
                  onSelectShot={selectShot}
                  layerId={selectedLayerId}
                />
              )}
            </div>
          </aside>
        )}

        {/* Stage column */}
        <main className="flex min-w-0 flex-1 flex-col">
          {currentScene && currentShot ? (
            view === "xsheet" ? (
              /* X-Sheet as the main viewport view — shares live project state.
                 A sheet is created on demand via the existing createXSheet op,
                 so the view never silently falls back to the stage. */
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                {currentShot.xsheets.length > 0 ? (
                  <AnimXSheet
                    sceneId={currentScene.id}
                    shotId={currentShot.id}
                    sheetId={currentShot.xsheets[0]!.id}
                    fps={fps}
                  />
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
                    <Table2 className="size-8 text-muted-foreground/30" />
                    <p className="text-sm font-semibold">No X-sheet yet</p>
                    <p className="text-[11px] text-muted-foreground">
                      Create one to expose exposure controls for this shot.
                    </p>
                    <button
                      type="button"
                      onClick={() => createXSheet(currentScene.id, currentShot.id)}
                      className="vz-btn-gold px-4 py-2 text-[11px]"
                    >
                      <Plus className="mr-1 inline size-3.5" /> Create X-sheet
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* Stage — with the view's own companion panel (camera/scene/
                 character/layers/assets), replacing the old catch-all that
                 rendered the bare stage for five different views. */
              <>
                {/* Media bridge (AF-215): reference-footage picker — workspace
                    state only; the stage renders the real asset as a ghost. */}
                {videoAssets.length > 0 && (
                  <div className="flex shrink-0 items-center gap-2 border-b border-border/20 px-3 py-1">
                    <span className="text-[8px] font-bold uppercase tracking-wider text-muted-foreground/60">
                      Reference
                    </span>
                    <select
                      value={activeReferenceId ?? ""}
                      onChange={(e) => setReferenceAssetId(e.target.value)}
                      className="min-w-0 max-w-52 flex-1 rounded border border-border/25 bg-surface px-1.5 py-0.5 text-[9px] outline-none"
                      aria-label="Reference video overlay"
                    >
                      <option value="">None</option>
                      {videoAssets.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                    {activeReferenceId && (
                      <span className="text-[8px] text-muted-foreground/50">
                        ghosted at 35% · muted · loops
                      </span>
                    )}
                  </div>
                )}
                <AnimStage
                  sceneId={currentScene.id}
                  shot={currentShot}
                  fps={fps}
                  selectedLayerId={selectedLayerId}
                  onSelectLayer={setSelectedLayerId}
                  playToggleSignal={playToggleSignal}
                  referenceAssetId={activeReferenceId}
                  reducedMotion={reducedMotion}
                />
                {companion && (
                  <div className="max-h-[38%] shrink-0 overflow-y-auto border-t border-border/25 bg-[oklch(0.075_0.01_265)]">
                    {companion}
                  </div>
                )}
              </>
            )
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
              <Film className="size-8 text-muted-foreground/30" />
              <p className="text-sm font-semibold">No shot selected</p>
              <p className="text-[11px] text-muted-foreground">
                Create a scene and shot to start animating.
              </p>
              <button
                type="button"
                onClick={addScene}
                className="vz-btn-gold px-4 py-2 text-[11px]"
              >
                <Plus className="mr-1 inline size-3.5" /> Add scene
              </button>
            </div>
          )}

          {/* Timeline strip — synced scene/shot overview (always visible) */}
          <div className="shrink-0 border-t border-border/30 bg-[oklch(0.075_0.01_265)]">
            <div className="flex items-center justify-between px-3 pt-1.5">
              <span className="text-[8px] font-bold uppercase tracking-wider text-muted-foreground/50">
                Timeline · scenes &amp; shots
              </span>
              <button
                type="button"
                onClick={() => setActiveTab("scenes")}
                className="text-[9px] font-semibold text-gold lg:hidden"
              >
                edit shots
              </button>
            </div>
            <TimelineStrip
              activeSceneId={currentScene?.id ?? null}
              activeShotId={currentShot?.id ?? null}
              onSelectShot={selectShot}
            />
          </div>
        </main>
      </div>

      {/* ── Mobile view chips (swipeable categories) ── */}
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-t border-border/25 bg-[oklch(0.09_0.01_265)] px-2 py-1 scrollbar-none lg:hidden">
        {VIEWS.map(({ id, label, icon: Icon }) => {
          const active = view === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[9px] font-bold transition-colors ${
                active ? "bg-gold/12 text-gold" : "bg-surface text-muted-foreground/60"
              }`}
              aria-pressed={active}
            >
              <Icon className="size-3" /> {label}
            </button>
          );
        })}
      </div>

      {/* ── Mobile panel (bottom, overlays timeline — does not push it) ── */}
      {panelOpen && (
        <div className="absolute inset-x-0 bottom-0 z-30 max-h-[52vh] overflow-hidden rounded-t-2xl border-t border-gold/20 bg-[oklch(0.09_0.01_265)] shadow-panel lg:hidden">
          <div className="flex items-center justify-between border-b border-border/20 px-3 py-2">
            <button
              type="button"
              onClick={() => setActiveTab("launcher")}
              className="flex items-center gap-1 text-[11px] font-bold text-gold"
            >
              {activeTab === "launcher"
                ? "All features"
                : activeTab === "layers"
                  ? "Layers"
                  : activeTab === "inspector"
                    ? "Inspector"
                    : activeTab === "handoff"
                      ? "Video Studio"
                      : activeTab.replace("_", " ")}
              <ChevronRight className="size-3" />
            </button>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              className="rounded-lg bg-surface px-2 py-1 text-[9px] font-semibold text-muted-foreground"
            >
              Collapse
            </button>
          </div>
          <div className="max-h-[44vh] overflow-y-auto">
            {activeTab === "launcher" ? (
              <FeatureLauncher onOpen={(id) => setActiveTab(id)} activeId={activeTab} />
            ) : activeTab === "layers" ? (
              currentScene && currentShot ? (
                <LayersPanel
                  sceneId={currentScene.id}
                  shotId={currentShot.id}
                  selectedLayerId={selectedLayerId}
                  onSelectLayer={setSelectedLayerId}
                />
              ) : (
                <NoSelection />
              )
            ) : activeTab === "inspector" ? (
              currentScene && currentShot ? (
                <InspectorPanel
                  sceneId={currentScene.id}
                  shotId={currentShot.id}
                  layerId={selectedLayerId}
                  fps={fps}
                />
              ) : (
                <NoSelection />
              )
            ) : activeTab === "handoff" ? (
              <VideoHandoffPanel
                activeSceneId={currentScene?.id ?? null}
                activeShotId={currentShot?.id ?? null}
              />
            ) : (
              <FeaturePanelRouter
                featureId={activeTab}
                sceneId={currentScene?.id ?? null}
                shotId={currentShot?.id ?? null}
                onSelectShot={selectShot}
                layerId={selectedLayerId}
              />
            )}
          </div>
        </div>
      )}

      {/* ── Bottom feature tab bar (mobile) — driven by the central registry (ANIM_TAB_ORDER) ── */}
      <nav className="flex shrink-0 items-center gap-0.5 overflow-x-auto border-t border-border/30 bg-[oklch(0.08_0.01_265)] px-1 py-1.5 scrollbar-none lg:hidden">
        <button
          type="button"
          onClick={() => setPanelOpen((o) => !o)}
          className={`flex shrink-0 flex-col items-center gap-0.5 rounded-lg px-2 py-1 ${panelOpen ? "text-gold" : "text-muted-foreground/40"}`}
          aria-label="Toggle panel"
        >
          <LayoutGrid className="size-4" />
          <span className="text-[7px] font-semibold">{panelOpen ? "Hide" : "Panel"}</span>
        </button>
        <div className="mx-0.5 h-6 w-px shrink-0 bg-border/25" />
        {ANIM_TAB_ORDER.map((id) => {
          const meta = animTabMeta(id);
          const Icon = ANIM_ICON_MAP[meta.icon] ?? Film;
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setActiveTab(id);
                setPanelOpen(true);
              }}
              className={`flex shrink-0 flex-col items-center gap-0.5 rounded-lg px-2 py-1 transition-colors ${active ? "bg-gold/10 text-gold" : "text-muted-foreground/40 hover:text-foreground/70"}`}
              aria-pressed={active}
            >
              <Icon className="size-4" />
              <span className="text-[7px] font-semibold">{meta.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ── Desktop sidebar toggle (when collapsed) ── */}
      {!panelOpen && (
        <button
          type="button"
          onClick={() => setPanelOpen(true)}
          className="absolute left-2 top-1/2 z-30 hidden -translate-y-1/2 rounded-lg border border-border/30 bg-surface p-1.5 text-gold shadow-panel lg:block"
          aria-label="Open panel"
        >
          <LayoutGrid className="size-4" />
        </button>
      )}
    </div>
  );
}

function NoSelection() {
  return (
    <div className="m-3 rounded-xl border border-dashed border-border/30 py-8 text-center">
      <Play className="mx-auto size-6 text-muted-foreground/30" />
      <p className="mt-2 text-[11px] text-muted-foreground">Select a scene and shot first.</p>
    </div>
  );
}
