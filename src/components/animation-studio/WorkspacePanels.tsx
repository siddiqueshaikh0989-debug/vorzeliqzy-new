/**
 * Vorzeliqzy Animation Studio — Workspace Panels
 * ──────────────────────────────────────────────
 * Perspective Guides (#9), Scene Blocking (#5), Scene/Shot inspector,
 * Project manager (create/open/save/recovery), feature launcher.
 */

import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  Plus,
  Trash2,
  Film,
  FolderOpen,
  Save,
  Undo2,
  Redo2,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Copy,
  SplitSquareHorizontal,
  StickyNote,
  Ruler,
  Table2,
  Waypoints,
  Clapperboard,
  PersonStanding,
  Grid3X3,
  Timer,
  Package,
  GitMerge,
  Layers,
  Camera,
  GitBranch,
  Play,
  Sparkles,
  Box,
  Palette,
  Mic,
  PenTool,
  Download,
  Upload,
  Type,
} from "lucide-react";
import { useAnimStudio } from "@/lib/animation-studio/context";
import {
  PRODUCTION_STATUSES,
  deriveSceneStatus,
  statusColor,
  type ProductionStatus,
  type StoryBibleEntry,
} from "@/lib/animation-studio/types";
import {
  Camera3dPanel,
  AdvancedTransitionsPanel,
  BasicTransitionsPanel,
  CameraKeysPanel,
  DepthOfFieldPanel,
  EnvironmentsPanel,
  MulticamPanel,
  ParallaxDepthPanel,
  SceneDurationPanel,
} from "./SceneCraftPanels";
import { MotionFxPanel } from "./MotionFxPanel";
import { usePlan, TIER_LABEL, type Tier } from "@/lib/entitlements";
import {
  projectDuration,
  sceneDuration,
  type AnimProject,
  type AnimScene,
  type AnimShot,
} from "@/lib/animation-studio/types";
import { exportProjectJSON } from "@/lib/animation-studio/store";
import {
  ANIM_FEATURE_REGISTRY,
  ANIM_ICON_MAP,
  getAnimFeature,
  type AnimFeatureEntry,
} from "@/lib/animation-studio/feature-registry";
import {
  HeightChartPanel,
  ModelSheetsPanel,
  AssetPanel,
  DependencyGraphPanel,
  MultiplanePanel,
  LensPanel,
  AnimaticPanel,
} from "./FeaturePanels";
import {
  ScriptStoryboardPanel,
  TurnaroundPanel,
  PalettePanel,
  LipsyncPanel,
  VectorizerPanel,
} from "./AIFeaturePanels";
import { AnimXSheet } from "./AnimXSheet";
import { AnimStage } from "./AnimStage";
import { DrawingPanel, BrushPresetsPanel } from "./DrawingPanels";
import { VectorPanel, MotionPathPanel, CurveEditorPanel } from "./PathCurvePanels";
import { ProToolsPanel } from "./ProToolsPanel";
import {
  RigPanel,
  PoseLibraryPanel,
  PoseToPosePanel,
  CharacterTemplatesPanel,
  FacePanel,
  LipsyncTimelinePanel,
} from "./CharacterPanels";

/* ═══════════════ Project-scoped timeline strip (scenes → shots, synced) ═══════════════ */

export function TimelineStrip({
  activeSceneId,
  activeShotId,
  onSelectShot,
}: {
  activeSceneId: string | null;
  activeShotId: string | null;
  onSelectShot: (sceneId: string, shotId: string) => void;
}) {
  const { project, duplicateScene } = useAnimStudio();

  const sceneStarts = useMemo(() => {
    const starts: number[] = [];
    let acc = 0;
    for (const s of project?.scenes ?? []) {
      starts.push(acc);
      acc += s.shots.reduce((a, sh) => a + sh.duration, 0);
    }
    return starts;
  }, [project?.scenes]);

  if (!project) return null;
  const fps = project.meta.fps;

  return (
    <div className="min-h-0 overflow-x-auto overflow-y-hidden px-2 pb-1" style={{ maxHeight: 120 }}>
      <div className="flex items-start gap-2 px-1 pt-1">
        {project.scenes.map((scene, si) => (
          <div key={scene.id} className="shrink-0">
            <div className="mb-1 flex items-center gap-1">
              <span className="font-display text-[8px] font-bold uppercase tracking-wider text-gold/70">
                SC{String(si + 1).padStart(2, "0")}
              </span>
              <span className="h-px w-6 bg-gold/30" />
              <button
                type="button"
                onClick={() => duplicateScene(scene.id)}
                className="text-[7px] font-bold text-muted-foreground/40 hover:text-gold"
                aria-label={`Duplicate ${scene.name} with all its shots`}
                title="Duplicate scene (all shots, settings and cels) — one undoable step"
              >
                copy
              </button>
            </div>
            <div className="flex gap-1">
              {scene.shots.map((shot) => {
                const active = scene.id === activeSceneId && shot.id === activeShotId;
                return (
                  <button
                    key={shot.id}
                    type="button"
                    onClick={() => onSelectShot(scene.id, shot.id)}
                    className={`flex h-14 w-20 shrink-0 flex-col justify-between rounded-lg border p-1.5 text-left transition-all active:scale-95 ${
                      active
                        ? "border-gold/50 bg-gold/[0.08]"
                        : "border-border/30 bg-surface hover:border-border/50"
                    }`}
                  >
                    <span className="truncate text-[8px] font-bold">{shot.name}</span>
                    <span className="flex items-center justify-between">
                      <span className="text-[7px] tabular-nums text-muted-foreground/60">
                        {shot.duration.toFixed(1)}s
                      </span>
                      <span className="text-[7px] tabular-nums text-gold/60">
                        {Math.round(shot.duration * fps)}f
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <span className="mt-0.5 block text-[7px] tabular-nums text-muted-foreground/40">
              {sceneStarts[si]?.toFixed(1)}s
            </span>
          </div>
        ))}
        {project.scenes.length === 0 && (
          <p className="py-4 text-[10px] text-muted-foreground">
            No scenes yet — create one from the Projects or Scenes panel.
          </p>
        )}
      </div>
    </div>
  );
}

/* ═══════════════ #17 — Timeline Sync Dashboard (FREE) ═══════════════ */

/**
 * Registry feature #17 — previously a dead launcher card. Renders the real
 * synced strip plus live project-wide sync stats. No fake data: every number
 * is read from the open project state.
 */
export function TimelineSyncPanel({
  onSelectShot,
}: {
  onSelectShot?: ((sceneId: string, shotId: string) => void) | undefined;
}) {
  const { project } = useAnimStudio();
  if (!project) return null;
  const fps = project.meta.fps;
  const shotCount = project.scenes.reduce((a, s) => a + s.shots.length, 0);
  const layerCount = project.scenes.reduce(
    (a, s) => a + s.shots.reduce((b, sh) => b + sh.layers.length, 0),
    0,
  );
  const keyframeCount = project.scenes.reduce(
    (a, s) =>
      a + s.shots.reduce((b, sh) => b + sh.layers.reduce((c, l) => c + l.keyframes.length, 0), 0),
    0,
  );
  const cameraKeyCount = project.scenes.reduce(
    (a, s) => a + s.shots.reduce((b, sh) => b + sh.stage.camera.keys.length, 0),
    0,
  );
  const xsheetCount = project.scenes.reduce(
    (a, s) => a + s.shots.reduce((b, sh) => b + sh.xsheets.length, 0),
    0,
  );
  const stats: Array<{ label: string; value: string | number }> = [
    { label: "Scenes", value: project.scenes.length },
    { label: "Shots", value: shotCount },
    { label: "Duration", value: `${projectDuration(project).toFixed(1)}s` },
    { label: "Frame rate", value: `${fps} fps` },
    { label: "Stage layers", value: layerCount },
    { label: "Layer keyframes", value: keyframeCount },
    { label: "Camera keys", value: cameraKeyCount },
    { label: "X-sheets", value: xsheetCount },
    { label: "Audio cues", value: project.audioCues.length },
  ];
  return (
    <div className="space-y-2 p-3">
      <div className="grid grid-cols-3 gap-1.5">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg border border-border/20 bg-surface px-2 py-1.5">
            <p className="text-[8px] font-bold uppercase tracking-wider text-muted-foreground/50">
              {s.label}
            </p>
            <p className="font-display text-xs font-bold tabular-nums text-gold">{s.value}</p>
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-border/20 bg-surface p-2">
        <p className="mb-1 px-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Synced strip — click a shot to jump
        </p>
        <TimelineStrip
          activeSceneId={null}
          activeShotId={null}
          onSelectShot={(sceneId, shotId) => onSelectShot?.(sceneId, shotId)}
        />
      </div>
      <p className="px-1 text-[9px] leading-relaxed text-muted-foreground/50">
        Scenes, shots, layers, keyframes, X-sheet exposure, camera, audio and dialogue all read from
        the same live project state — the strip below the stage always reflects this project.
      </p>
    </div>
  );
}

/* ═══════════════ Feature launcher — driven by the central registry ═══════════════ */

export function FeatureLauncher({
  onOpen,
  activeId,
}: {
  onOpen: (id: string) => void;
  activeId: string | null;
}) {
  const { hasFeature } = usePlan();
  // Single source of truth: the central feature registry drives this grid.
  const groups = [
    { key: "workspace", label: "Workspace" },
    { key: "foundation", label: "Foundation" },
    { key: "craft", label: "Animation Craft" },
    { key: "ai", label: "AI & Generation" },
  ].map(({ key, label }) => ({
    key: key as AnimFeatureEntry["category"],
    label,
    feats: ANIM_FEATURE_REGISTRY.filter((f) => f.category === key),
  }));

  return (
    <div className="space-y-3 p-3">
      {groups.map(({ key, label, feats }) => (
        <div key={key}>
          <p className="mb-1.5 px-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground/50">
            {label}
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {feats.map((f) => {
              const Icon = ANIM_ICON_MAP[f.icon] ?? Sparkles;
              const unlocked = f.slug ? hasFeature(f.slug as never) : true;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onOpen(f.id)}
                  className={`flex flex-col items-start gap-1 rounded-xl border p-2.5 text-left transition-all active:scale-[0.98] ${
                    activeId === f.id
                      ? "border-gold/40 bg-gold/[0.06]"
                      : "border-border/20 bg-surface hover:border-border/40"
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <Icon
                      className={`size-4 ${unlocked ? "text-primary" : "text-muted-foreground/40"}`}
                    />
                    <span
                      className={`rounded px-1 py-px text-[7px] font-bold ${
                        f.tier === "free"
                          ? "bg-lime/10 text-lime"
                          : f.tier === "premium"
                            ? "bg-gold/10 text-gold"
                            : "bg-purple/10 text-purple"
                      }`}
                    >
                      {TIER_LABEL[f.tier].toUpperCase()}
                    </span>
                  </div>
                  <span className="text-[9px] font-bold leading-tight">
                    {f.number ? `${f.number}. ` : ""}
                    {f.title}
                  </span>
                  <span className="line-clamp-2 text-[8px] leading-snug text-muted-foreground/60">
                    {f.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ═══════════════ #9 — Perspective Guides (FREE) ═══════════════ */

export function GuidesPanel({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const { project, updateGuides } = useAnimStudio();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  if (!shot) return null;
  const g = shot.stage.guides;

  return (
    <div className="space-y-2.5 p-3">
      <div className="flex items-center justify-between rounded-lg border border-border/20 bg-surface px-3 py-2">
        <span className="text-[11px] font-bold">Perspective guides</span>
        <button
          type="button"
          onClick={() => updateGuides(sceneId, shotId, { enabled: !g.enabled })}
          className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${g.enabled ? "border-teal/40 bg-teal/10 text-teal" : "border-border/30 text-muted-foreground"}`}
        >
          {g.enabled ? "ON" : "OFF"}
        </button>
      </div>

      {/* Perspective mode: 1/2/3 point */}
      <div className="flex gap-1.5">
        {(["one", "two", "three"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              const vps =
                m === "one"
                  ? [{ id: "vp1", x: 50, y: g.horizonY }]
                  : m === "two"
                    ? [
                        { id: "vp1", x: 10, y: g.horizonY },
                        { id: "vp2", x: 90, y: g.horizonY },
                      ]
                    : [
                        { id: "vp1", x: 20, y: g.horizonY },
                        { id: "vp2", x: 80, y: g.horizonY },
                        { id: "vp3", x: 50, y: 8 },
                      ];
              updateGuides(sceneId, shotId, { mode: m, points: vps, enabled: true });
            }}
            className={`flex-1 rounded-lg border py-1.5 text-[10px] font-bold ${g.mode === m ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 text-muted-foreground/60"}`}
          >
            {m}-point
          </button>
        ))}
      </div>

      {/* Horizon */}
      <label className="block">
        <span className="flex justify-between text-[10px] text-muted-foreground">
          <span>Horizon line</span>
          <span className="tabular-nums text-foreground/70">{g.horizonY}%</span>
        </span>
        <input
          type="range"
          min={0}
          max={100}
          step={0.5}
          value={g.horizonY}
          onChange={(e) => updateGuides(sceneId, shotId, { horizonY: Number(e.target.value) })}
          className="h-1.5 w-full accent-gold"
        />
      </label>

      {/* Vanishing points */}
      <div className="space-y-1.5">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Vanishing points
        </span>
        {g.points.map((vp, i) => (
          <div
            key={vp.id}
            className="flex items-center gap-2 rounded-lg border border-border/20 bg-surface px-2.5 py-1.5"
          >
            <span className="font-display text-[9px] font-bold text-gold">VP{i + 1}</span>
            <label className="flex flex-1 items-center gap-1 text-[9px] text-muted-foreground">
              X
              <input
                type="range"
                min={-50}
                max={150}
                value={vp.x}
                onChange={(e) =>
                  updateGuides(sceneId, shotId, {
                    points: g.points.map((p) =>
                      p.id === vp.id ? { ...p, x: Number(e.target.value) } : p,
                    ),
                  })
                }
                className="h-1 flex-1 accent-gold"
              />
            </label>
            <label className="flex flex-1 items-center gap-1 text-[9px] text-muted-foreground">
              Y
              <input
                type="range"
                min={-50}
                max={150}
                value={vp.y}
                onChange={(e) =>
                  updateGuides(sceneId, shotId, {
                    points: g.points.map((p) =>
                      p.id === vp.id ? { ...p, y: Number(e.target.value) } : p,
                    ),
                  })
                }
                className="h-1 flex-1 accent-gold"
              />
            </label>
          </div>
        ))}
      </div>

      {/* AF-184: rectangular grid + cell size */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => updateGuides(sceneId, shotId, { showGridRect: !g.showGridRect })}
          className={`flex-1 rounded-lg border py-1.5 text-[9px] font-bold ${g.showGridRect ? "border-teal/40 bg-teal/10 text-teal" : "border-border/30 text-muted-foreground"}`}
        >
          rect grid {g.showGridRect ? "on" : "off"}
        </button>
        {g.showGridRect && (
          <label className="flex flex-1 items-center gap-1 text-[9px] font-semibold text-muted-foreground">
            cell {g.gridSize ?? 5}%
            <input
              type="range"
              min={2}
              max={25}
              step={1}
              value={g.gridSize ?? 5}
              onChange={(e) => updateGuides(sceneId, shotId, { gridSize: Number(e.target.value) })}
              className="min-w-0 flex-1 accent-teal"
              aria-label="Grid cell size"
            />
          </label>
        )}
      </div>
      {/* Grid + snap toggles */}
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => updateGuides(sceneId, shotId, { showGrid: !g.showGrid })}
          className={`flex-1 rounded-lg border py-1.5 text-[9px] font-bold ${g.showGrid ? "border-teal/40 bg-teal/10 text-teal" : "border-border/30 text-muted-foreground"}`}
        >
          grid rays {g.showGrid ? "on" : "off"}
        </button>
        <button
          type="button"
          onClick={() => updateGuides(sceneId, shotId, { snap: !g.snap })}
          className={`flex-1 rounded-lg border py-1.5 text-[9px] font-bold ${g.snap ? "border-teal/40 bg-teal/10 text-teal" : "border-border/30 text-muted-foreground"}`}
        >
          snap-to-grid {g.snap ? "on" : "off"}
        </button>
      </div>
      <p className="text-[9px] leading-relaxed text-muted-foreground/50">
        Guides persist per shot. Snap-to-grid affects blocking placement and the vector editor (grid
        cell size above); blocking uses 5% increments.
      </p>
    </div>
  );
}

/* ═══════════════ #5 — Scene Blocking (FREE) ═══════════════ */

export function BlockingPanel({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const { project, addBlockedItem, removeBlockedItem, updateBlockedItem } = useAnimStudio();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  if (!project || !shot) return null;
  const characters = project.characters;

  return (
    <div className="space-y-2.5 p-3">
      <div>
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Place characters
        </span>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {characters.length === 0 && (
            <p className="text-[10px] text-muted-foreground">
              No characters yet — add some in the Height Chart or Model Sheets first.
            </p>
          )}
          {characters.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() =>
                addBlockedItem(sceneId, shotId, {
                  kind: "character",
                  refId: c.id,
                  x: 40 + shot.stage.items.length * 6,
                  y: 65,
                  label: c.name,
                  color: "oklch(0.79 0.13 190)",
                })
              }
              className="flex items-center gap-1 rounded-full border border-teal/30 bg-teal/[0.06] px-2 py-1 text-[9px] font-semibold text-teal"
            >
              <Plus className="size-3" /> {c.name}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() =>
            addBlockedItem(sceneId, shotId, {
              kind: "prop",
              refId: null,
              x: 60,
              y: 70,
              label: "Prop",
              color: "oklch(0.72 0.2 42)",
            })
          }
          className="flex-1 rounded-lg border border-border/30 bg-surface py-1.5 text-[9px] font-semibold text-muted-foreground"
        >
          + Prop
        </button>
        <button
          type="button"
          onClick={() =>
            addBlockedItem(sceneId, shotId, {
              kind: "camera",
              refId: null,
              x: 50,
              y: 30,
              label: "Camera",
              color: "oklch(0.82 0.16 72)",
            })
          }
          className="flex-1 rounded-lg border border-border/30 bg-surface py-1.5 text-[9px] font-semibold text-muted-foreground"
        >
          + Camera marker
        </button>
      </div>

      <div className="space-y-1">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Placed items ({shot.stage.items.length}) — drag on stage
        </span>
        {shot.stage.items.map((it) => (
          <div
            key={it.id}
            className="group flex items-center gap-2 rounded-lg border border-border/20 bg-surface px-2.5 py-1.5"
          >
            <span className="size-2 shrink-0 rounded-full" style={{ background: it.color }} />
            <input
              value={it.label}
              onChange={(e) => updateBlockedItem(sceneId, shotId, it.id, { label: e.target.value })}
              className="min-w-0 flex-1 bg-transparent text-[10px] font-semibold outline-none"
            />
            <span className="text-[8px] tabular-nums text-muted-foreground/50">
              {it.x},{it.y}
            </span>
            <button
              type="button"
              onClick={() => removeBlockedItem(sceneId, shotId, it.id)}
              className="rounded p-0.5 text-muted-foreground/40 opacity-0 hover:text-red-400 group-hover:opacity-100"
              aria-label="Remove"
            >
              <Trash2 className="size-3" />
            </button>
          </div>
        ))}
      </div>

      <CameraBlockingControls sceneId={sceneId} shotId={shotId} />
    </div>
  );
}

/* ═══════════════ Camera blocking controls (#6) — presets, easing, key list, preset assets ═══════════════ */

const CAMERA_PRESETS: Array<{
  label: string;
  keys: Array<{ t: number; x: number; y: number; zoom: number; rotation: number }>;
  easing: "linear" | "ease-in-out";
}> = [
  { label: "Static hold", keys: [{ t: 0, x: 50, y: 50, zoom: 1, rotation: 0 }], easing: "linear" },
  {
    label: "Slow push-in",
    keys: [
      { t: 0, x: 50, y: 50, zoom: 1, rotation: 0 },
      { t: 1, x: 50, y: 50, zoom: 1.25, rotation: 0 },
    ],
    easing: "ease-in-out",
  },
  {
    label: "Pan right",
    keys: [
      { t: 0, x: 30, y: 50, zoom: 1, rotation: 0 },
      { t: 1, x: 70, y: 50, zoom: 1, rotation: 0 },
    ],
    easing: "linear",
  },
  {
    label: "Tilt up",
    keys: [
      { t: 0, x: 50, y: 65, zoom: 1, rotation: 0 },
      { t: 1, x: 50, y: 35, zoom: 1, rotation: 0 },
    ],
    easing: "ease-in-out",
  },
  {
    label: "Dolly out",
    keys: [
      { t: 0, x: 50, y: 50, zoom: 1.4, rotation: 0 },
      { t: 1, x: 50, y: 50, zoom: 1, rotation: 0 },
    ],
    easing: "ease-in-out",
  },
  {
    label: "Dutch reveal",
    keys: [
      { t: 0, x: 50, y: 50, zoom: 1.1, rotation: -8 },
      { t: 1, x: 50, y: 50, zoom: 1.1, rotation: 0 },
    ],
    easing: "ease-in-out",
  },
];

function CameraBlockingControls({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const { project, updateCameraPath, addCameraKey, removeCameraKey, updateShot, addAsset } =
    useAnimStudio();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  const [presetName, setPresetName] = useState("");
  if (!project || !shot) return null;

  const cameraAssets = project.assets.filter((a) => a.kind === "camera_preset");
  const keys = [...shot.stage.camera.keys].sort((a, b) => a.t - b.t);

  const applyPreset = (p: (typeof CAMERA_PRESETS)[number]) => {
    const dur = shot.duration;
    updateShot(sceneId, shotId, {
      stage: {
        ...shot.stage,
        camera: {
          easing: p.easing,
          keys: p.keys.map((k, i) => ({
            id: `k_${Date.now()}_${i}`,
            t: k.t * dur, // scale normalized key times to the shot duration
            x: k.x,
            y: k.y,
            zoom: k.zoom,
            rotation: k.rotation,
          })),
        },
      },
    });
  };

  const savePresetAsset = () => {
    if (!presetName.trim()) return;
    addAsset({
      kind: "camera_preset",
      name: presetName.trim(),
      data: JSON.stringify({ easing: shot.stage.camera.easing, keys: shot.stage.camera.keys }),
      tags: ["camera"],
    });
    setPresetName("");
  };

  return (
    <div className="space-y-2 rounded-xl border border-border/20 bg-surface p-2.5">
      <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
        Camera blocking
      </span>
      {/* Presets — real camera paths scaled to shot duration (#6) */}
      <div className="flex flex-wrap gap-1">
        {CAMERA_PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => applyPreset(p)}
            className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${
              p.easing === "ease-in-out"
                ? "border-gold/30 text-gold/90"
                : "border-border/30 text-muted-foreground/70"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      {/* Saved preset assets (reuse across shots, #9) */}
      {cameraAssets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[8px] uppercase tracking-wider text-muted-foreground/50">
            saved:
          </span>
          {cameraAssets.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                try {
                  const parsed = JSON.parse(a.data ?? "") as {
                    easing: "linear" | "ease-in-out";
                    keys: Array<{
                      id: string;
                      t: number;
                      x: number;
                      y: number;
                      zoom: number;
                      rotation: number;
                    }>;
                  };
                  if (!Array.isArray(parsed.keys) || parsed.keys.length === 0) return;
                  updateShot(sceneId, shotId, {
                    stage: {
                      ...shot.stage,
                      camera: {
                        easing: parsed.easing,
                        keys: parsed.keys.map((k) => ({
                          ...k,
                          id: `k_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                        })),
                      },
                    },
                  });
                } catch {
                  /* malformed preset — ignore */
                }
              }}
              className="rounded-full border border-teal/30 bg-teal/[0.06] px-2 py-0.5 text-[9px] font-semibold text-teal"
            >
              {a.name}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center gap-1">
        <input
          value={presetName}
          onChange={(e) => setPresetName(e.target.value)}
          placeholder="Save current camera as…"
          className="min-w-0 flex-1 rounded-lg border border-border/25 bg-[oklch(0.12_0.01_265)] px-2 py-1 text-[10px] outline-none placeholder:text-muted-foreground/30"
        />
        <button
          type="button"
          onClick={savePresetAsset}
          disabled={!presetName.trim()}
          className="rounded-lg border border-border/30 px-2 py-1 text-[9px] font-semibold text-foreground/70 disabled:opacity-40"
        >
          Save
        </button>
      </div>
      {/* Easing + add key (#6) */}
      <div className="flex items-center gap-1.5">
        <select
          value={shot.stage.camera.easing}
          onChange={(e) =>
            updateCameraPath(sceneId, shotId, {
              easing: e.target.value as "linear" | "ease-in-out",
            })
          }
          className="flex-1 rounded-lg border border-border/25 bg-[oklch(0.12_0.01_265)] px-2 py-1 text-[10px] outline-none"
          aria-label="Camera easing"
        >
          <option value="linear">linear</option>
          <option value="ease-in-out">ease-in-out</option>
        </select>
        <button
          type="button"
          onClick={() => addCameraKey(sceneId, shotId, shot.duration / 2)}
          className="rounded-lg border border-border/30 px-2 py-1 text-[9px] font-semibold text-foreground/70"
        >
          + key @ midpoint
        </button>
      </div>
      {/* Key list */}
      <div className="space-y-0.5">
        {keys.map((k, i) => (
          <div
            key={k.id}
            className="flex items-center gap-1.5 rounded-lg bg-surface-raised/50 px-2 py-1"
          >
            <span className="font-mono text-[9px] tabular-nums text-gold/80">K{i + 1}</span>
            <span className="font-mono text-[9px] tabular-nums text-muted-foreground">
              {k.t.toFixed(2)}s · {k.x.toFixed(0)},{k.y.toFixed(0)} · {k.zoom.toFixed(2)}× ·{" "}
              {k.rotation.toFixed(0)}°
            </span>
            <div className="flex-1" />
            {keys.length > 1 && (
              <button
                type="button"
                onClick={() => removeCameraKey(sceneId, shotId, k.id)}
                className="rounded p-0.5 text-muted-foreground/40 hover:text-red-400"
                aria-label={`Remove camera key ${i + 1}`}
              >
                <Trash2 className="size-3" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════ Scene & Shot inspector — storyboard cards (#1) ═══════════════ */

function NoteList({
  notes,
  onAdd,
  onUpdate,
  onRemove,
  showTime = false,
}: {
  notes: Array<import("@/lib/animation-studio/types").ProductionNote>;
  onAdd: (text: string, priority: "low" | "normal" | "high") => void;
  onUpdate: (
    noteId: string,
    updates: { status?: "open" | "done"; priority?: "low" | "normal" | "high"; text?: string },
  ) => void;
  onRemove: (noteId: string) => void;
  showTime?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const [pri, setPri] = useState<"low" | "normal" | "high">("normal");
  return (
    <div className="space-y-1">
      {notes.map((n) => (
        <div
          key={n.id}
          className="flex items-center gap-1.5 rounded-lg border border-border/20 bg-surface-raised/60 px-2 py-1"
        >
          <button
            type="button"
            onClick={() => onUpdate(n.id, { status: n.status === "open" ? "done" : "open" })}
            className={`size-3 shrink-0 rounded-full border ${n.status === "done" ? "border-lime bg-lime/60" : "border-border/50"}`}
            aria-label={n.status === "done" ? "Mark open" : "Mark done"}
          />
          <input
            value={n.text}
            onChange={(e) => onUpdate(n.id, { text: e.target.value })}
            className={`min-w-0 flex-1 bg-transparent text-[10px] outline-none ${n.status === "done" ? "text-muted-foreground/40 line-through" : ""}`}
          />
          {showTime && n.t != null && (
            <span className="shrink-0 text-[8px] tabular-nums text-gold/70">
              @{n.t.toFixed(1)}s
            </span>
          )}
          <select
            value={n.priority}
            onChange={(e) =>
              onUpdate(n.id, { priority: e.target.value as "low" | "normal" | "high" })
            }
            className={`shrink-0 rounded border border-border/30 bg-surface px-1 text-[8px] font-bold outline-none ${
              n.priority === "high"
                ? "text-red-400"
                : n.priority === "low"
                  ? "text-muted-foreground/50"
                  : "text-gold/80"
            }`}
            aria-label="Note priority"
          >
            <option value="low">low</option>
            <option value="normal">norm</option>
            <option value="high">HIGH</option>
          </select>
          <button
            type="button"
            onClick={() => onRemove(n.id)}
            className="shrink-0 rounded p-0.5 text-muted-foreground/40 hover:text-red-400"
            aria-label="Remove note"
          >
            <Trash2 className="size-3" />
          </button>
        </div>
      ))}
      <div className="flex items-center gap-1">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && draft.trim()) {
              onAdd(draft.trim(), pri);
              setDraft("");
            }
          }}
          placeholder="New note… (↵)"
          className="min-w-0 flex-1 rounded-lg border border-dashed border-border/30 bg-surface px-2 py-1 text-[10px] outline-none placeholder:text-muted-foreground/30"
        />
        <select
          value={pri}
          onChange={(e) => setPri(e.target.value as "low" | "normal" | "high")}
          className="shrink-0 rounded-lg border border-border/30 bg-surface px-1 py-1 text-[8px] font-bold outline-none"
          aria-label="New note priority"
        >
          <option value="low">low</option>
          <option value="normal">norm</option>
          <option value="high">HIGH</option>
        </select>
      </div>
    </div>
  );
}

const NOTE_DEPTS = ["dialogue", "action", "camera", "lighting", "vfx", "audio"] as const;

export function SceneInspector({ sceneId }: { sceneId: string }) {
  const {
    project,
    updateShot,
    addShot,
    removeShot,
    moveShot,
    duplicateShot,
    splitShot,
    updateScene,
    addSceneNote,
    updateSceneNote,
    removeSceneNote,
    addShotNote,
    updateShotNote,
    removeShotNote,
    createXSheet,
    applyShotTemplate,
    copyShotAnimation,
    saveShotPreset,
    batchUpdateShots,
  } = useAnimStudio();
  const scene = project?.scenes.find((s) => s.id === sceneId);
  const [openShotId, setOpenShotId] = useState<string | null>(null);
  const [splitAt, setSplitAt] = useState<Record<string, string>>({});
  const [copyFrom, setCopyFrom] = useState<Record<string, string>>({});
  if (!project || !scene) return null;
  const sceneIdx = project.scenes.findIndex((s) => s.id === sceneId);

  return (
    <div className="space-y-2 p-3">
      {/* Scene header: number, name, description, duration, notes */}
      <div className="rounded-xl border border-gold/25 bg-gold/[0.03] p-2.5">
        <div className="flex items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-gold/15 font-display text-[10px] font-bold text-gold">
            SC{String(sceneIdx + 1).padStart(2, "0")}
          </span>
          <input
            value={scene.name}
            onChange={(e) => updateScene(scene.id, { name: e.target.value })}
            className="min-w-0 flex-1 bg-transparent font-display text-xs font-bold outline-none"
            aria-label="Scene name"
          />
          <span className="shrink-0 text-[9px] tabular-nums text-muted-foreground/60">
            {sceneDuration(scene).toFixed(1)}s
          </span>
        </div>
        <textarea
          value={scene.notes}
          onChange={(e) => updateScene(scene.id, { notes: e.target.value })}
          placeholder="Scene description / purpose…"
          className="mt-1.5 h-11 w-full resize-none rounded-lg border border-border/25 bg-surface px-2 py-1 text-[10px] outline-none placeholder:text-muted-foreground/30"
        />
        {/* Production status (workflow batch) — one click, undoable, persistent */}
        <div className="mt-1 flex items-center gap-1">
          {PRODUCTION_STATUSES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => updateScene(scene.id, { status: s.id })}
              className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[8px] font-bold ${
                deriveSceneStatus(scene) === s.id
                  ? "bg-surface-raised text-foreground"
                  : "text-muted-foreground/50"
              }`}
              aria-pressed={deriveSceneStatus(scene) === s.id}
            >
              <span className="size-1.5 rounded-full" style={{ background: s.color }} />
              {s.label}
            </button>
          ))}
        </div>
        <details className="mt-1">
          <summary className="flex cursor-pointer items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground/50">
            <StickyNote className="size-3" /> Scene notes ({scene.productionNotes.length})
          </summary>
          <div className="mt-1.5">
            <NoteList
              notes={scene.productionNotes}
              onAdd={(text, priority) => addSceneNote(scene.id, text, priority)}
              onUpdate={(id, u) => updateSceneNote(scene.id, id, u)}
              onRemove={(id) => removeSceneNote(scene.id, id)}
            />
          </div>
        </details>
      </div>

      {scene.shots.map((shot, i) => (
        <div key={shot.id} className="rounded-xl border border-border/20 bg-surface">
          <button
            type="button"
            onClick={() => setOpenShotId(openShotId === shot.id ? null : shot.id)}
            className="flex w-full items-center gap-2 px-3 py-2 text-left"
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-md bg-surface-raised font-display text-[9px] font-bold text-gold">
              {sceneIdx + 1}.{i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[11px] font-bold">{shot.name}</span>
              <span className="block text-[8px] text-muted-foreground/50">
                {shot.duration.toFixed(1)}s · {Math.round(shot.duration * project.meta.fps)}f ·{" "}
                {shot.xsheets.length} X-sheet{shot.xsheets.length === 1 ? "" : "s"} · {shot.framing}
                {shot.notes.dialogue ? " · 💬" : ""}
              </span>
            </span>
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ background: statusColor(shot.status) }}
              title={shot.status ?? "draft"}
              aria-label={`Shot status: ${shot.status ?? "draft"}`}
            />
            <ChevronRight
              className={`size-3.5 shrink-0 text-muted-foreground/40 transition-transform ${openShotId === shot.id ? "rotate-90" : ""}`}
            />
          </button>

          {openShotId === shot.id && (
            <div className="space-y-1.5 border-t border-border/15 px-3 py-2">
              <input
                value={shot.name}
                onChange={(e) => updateShot(scene.id, shot.id, { name: e.target.value })}
                className="w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1 text-[10px] font-semibold outline-none"
                aria-label="Shot name"
              />
              <textarea
                value={shot.description}
                onChange={(e) => updateShot(scene.id, shot.id, { description: e.target.value })}
                placeholder="Shot description…"
                className="h-12 w-full resize-none rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1 text-[10px] outline-none placeholder:text-muted-foreground/30"
              />
              {/* Production status + animation reuse + preset save (workflow batch) */}
              <div className="flex flex-wrap items-center gap-1">
                <select
                  value={shot.status ?? "draft"}
                  onChange={(e) =>
                    updateShot(scene.id, shot.id, { status: e.target.value as ProductionStatus })
                  }
                  className="rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-1.5 py-1 text-[9px]"
                  aria-label="Shot production status"
                >
                  {PRODUCTION_STATUSES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <select
                  value=""
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const [fs, fsh, ch] = e.target.value.split(":");
                    if (fs && fsh && ch) copyShotAnimation(fs, fsh, scene.id, shot.id, ch);
                  }}
                  className="min-w-0 flex-1 rounded-lg border border-border/25 bg-[oklch(0.12_0.01_265)] px-1.5 py-1 text-[9px] outline-none"
                  aria-label="Copy animation track from another shot"
                >
                  <option value="">Copy animation from…</option>
                  {project.scenes
                    .flatMap((s) =>
                      s.shots.flatMap((sh) =>
                        (sh.charTracks ?? [])
                          .filter((t) => t.keyframes.length > 0)
                          .map((t) => {
                            const ch = project.characters.find((c) => c.id === t.characterId);
                            return {
                              value: `${s.id}:${sh.id}:${t.characterId}`,
                              label: `${s.id === scene.id && sh.id === shot.id ? "this shot" : `SC${String(project.scenes.findIndex((x) => x.id === s.id) + 1)}.${String(s.shots.findIndex((x) => x.id === sh.id) + 1)} ${sh.name}`} → ${ch?.name ?? t.characterId}`,
                            };
                          }),
                      ),
                    )
                    .map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const name = window.prompt("Preset name", `${shot.framing} ${shot.duration}s`);
                    if (name) saveShotPreset(name, scene.id, shot.id);
                  }}
                  className="rounded-lg border border-border/30 px-2 py-1 text-[9px] font-semibold text-muted-foreground/70 hover:text-gold"
                  title="Save this shot's timing/framing/cast/stage as a reusable preset"
                >
                  <Copy className="mr-0.5 inline size-3" /> save setup
                </button>
              </div>
              <div className="flex gap-1.5">
                <select
                  value={shot.framing}
                  onChange={(e) => updateShot(scene.id, shot.id, { framing: e.target.value })}
                  className="min-w-0 flex-1 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1 text-[10px] outline-none"
                  aria-label="Camera framing"
                >
                  {[
                    "Extreme Wide",
                    "Wide",
                    "Medium",
                    "Close-up",
                    "Extreme Close-up",
                    "Over-the-shoulder",
                    "POV",
                    "Low angle",
                    "High angle",
                    "Dutch angle",
                  ].map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0.2}
                  step={0.1}
                  value={shot.duration}
                  onChange={(e) =>
                    updateShot(scene.id, shot.id, {
                      duration: Math.max(0.2, Number(e.target.value)),
                    })
                  }
                  className="w-16 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1 text-center text-[10px] tabular-nums outline-none"
                  aria-label="Duration seconds"
                />
              </div>
              {/* Department notes (#1) */}
              <div className="grid grid-cols-2 gap-1">
                {NOTE_DEPTS.map((dept) => (
                  <input
                    key={dept}
                    value={shot.notes[dept]}
                    onChange={(e) =>
                      updateShot(scene.id, shot.id, {
                        notes: { ...shot.notes, [dept]: e.target.value },
                      })
                    }
                    placeholder={dept}
                    title={`Shot ${dept} note`}
                    className={`min-w-0 rounded-lg border border-border/25 bg-[oklch(0.12_0.01_265)] px-1.5 py-1 text-[9px] outline-none placeholder:capitalize placeholder:text-muted-foreground/35 ${
                      shot.notes[dept] ? "border-teal/25" : ""
                    }`}
                  />
                ))}
              </div>
              {/* Characters in shot */}
              <div className="flex flex-wrap gap-1">
                {project.characters.map((c) => {
                  const active = shot.characterIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        updateShot(scene.id, shot.id, {
                          characterIds: active
                            ? shot.characterIds.filter((x) => x !== c.id)
                            : [...shot.characterIds, c.id],
                        })
                      }
                      className={`rounded-full border px-2 py-0.5 text-[8px] font-semibold ${active ? "border-teal/40 bg-teal/10 text-teal" : "border-border/30 text-muted-foreground/60"}`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
              {/* Shot production notes (#13) with timeline stamp */}
              <details>
                <summary className="flex cursor-pointer items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground/50">
                  <StickyNote className="size-3" /> Shot notes ({shot.productionNotes.length})
                </summary>
                <div className="mt-1.5">
                  <NoteList
                    notes={shot.productionNotes}
                    showTime
                    onAdd={(text, priority) => addShotNote(scene.id, shot.id, text, priority, null)}
                    onUpdate={(id, u) => updateShotNote(scene.id, shot.id, id, u)}
                    onRemove={(id) => removeShotNote(scene.id, shot.id, id)}
                  />
                </div>
              </details>
              {/* X-sheet creation (#3) — real entry point */}
              {shot.xsheets.length === 0 && (
                <button
                  type="button"
                  onClick={() =>
                    createXSheet(
                      scene.id,
                      shot.id,
                      `SC${sceneIdx + 1}/${String(i + 1).padStart(2, "0")} A`,
                    )
                  }
                  className="flex w-full items-center justify-center gap-1 rounded-lg border border-teal/30 bg-teal/[0.06] py-1 text-[9px] font-semibold text-teal"
                >
                  <Table2 className="size-3" /> Create X-sheet (
                  {Math.round(shot.duration * project.meta.fps)}f)
                </button>
              )}
              {/* Reorder / duplicate / split / delete (#1) */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={i === 0}
                  onClick={() => moveShot(scene.id, i, i - 1)}
                  className="rounded-lg border border-border/30 p-1 text-muted-foreground/70 disabled:opacity-30"
                  aria-label="Move shot up"
                >
                  <ChevronUp className="size-3.5" />
                </button>
                <button
                  type="button"
                  disabled={i === scene.shots.length - 1}
                  onClick={() => moveShot(scene.id, i, i + 1)}
                  className="rounded-lg border border-border/30 p-1 text-muted-foreground/70 disabled:opacity-30"
                  aria-label="Move shot down"
                >
                  <ChevronDown className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => duplicateShot(scene.id, shot.id)}
                  className="rounded-lg border border-border/30 p-1 text-muted-foreground/70"
                  aria-label="Duplicate shot"
                >
                  <Copy className="size-3.5" />
                </button>
                <input
                  type="number"
                  min={0.2}
                  step={0.1}
                  max={Math.max(0.2, shot.duration - 0.2)}
                  value={splitAt[shot.id] ?? (shot.duration / 2).toFixed(1)}
                  onChange={(e) => setSplitAt((m) => ({ ...m, [shot.id]: e.target.value }))}
                  className="w-14 rounded-lg border border-border/30 bg-surface px-1 py-1 text-center text-[9px] tabular-nums outline-none"
                  aria-label="Split at seconds"
                />
                <button
                  type="button"
                  disabled={shot.duration <= 0.4}
                  onClick={() =>
                    splitShot(
                      scene.id,
                      shot.id,
                      Number(splitAt[shot.id] ?? (shot.duration / 2).toFixed(1)),
                    )
                  }
                  className="flex items-center gap-0.5 rounded-lg border border-border/30 px-1.5 py-1 text-[9px] font-semibold text-muted-foreground/70 disabled:opacity-30"
                  aria-label="Split shot"
                >
                  <SplitSquareHorizontal className="size-3.5" /> split
                </button>
                <div className="flex-1" />
                <button
                  type="button"
                  onClick={() => removeShot(scene.id, shot.id)}
                  className="rounded-lg border border-red-500/20 px-2 py-1 text-[9px] font-semibold text-red-400/80"
                >
                  Delete
                </button>
              </div>
              {/* Reuse stage setup from another shot (#9) — existing applyShotTemplate, previously had no UI */}
              <div className="flex items-center gap-1">
                <select
                  value={copyFrom[shot.id] ?? ""}
                  onChange={(e) => setCopyFrom((m) => ({ ...m, [shot.id]: e.target.value }))}
                  className="min-w-0 flex-1 rounded-lg border border-border/25 bg-[oklch(0.12_0.01_265)] px-1.5 py-1 text-[9px] outline-none"
                  aria-label="Copy stage setup from shot"
                >
                  <option value="">Copy setup from…</option>
                  {project.scenes
                    .flatMap((s) =>
                      s.shots
                        .filter((sh) => sh.id !== shot.id)
                        .map((sh) => ({
                          value: `${s.id}:${sh.id}`,
                          label: `SC${String(project.scenes.findIndex((x) => x.id === s.id) + 1).padStart(2, "0")}.${String(s.shots.findIndex((x) => x.id === sh.id) + 1).padStart(2, "0")} ${sh.name}`,
                        })),
                    )
                    .map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!copyFrom[shot.id]}
                  onClick={() => {
                    const v = copyFrom[shot.id];
                    if (!v) return;
                    const sep = v.indexOf(":");
                    const srcSceneId = v.slice(0, sep);
                    const srcShotId = v.slice(sep + 1);
                    if (srcSceneId && srcShotId)
                      applyShotTemplate(scene.id, shot.id, srcSceneId, srcShotId);
                  }}
                  className="rounded-lg border border-teal/30 bg-teal/[0.06] px-2 py-1 text-[9px] font-semibold text-teal disabled:opacity-40"
                >
                  <Copy className="mr-0.5 inline size-3" /> Apply
                </button>
              </div>
            </div>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() => addShot(sceneId)}
        className="vz-btn-gold w-full py-1.5 text-[11px]"
      >
        <Plus className="mr-1 inline size-3.5" /> Add shot
      </button>
    </div>
  );
}

/* ═══════════════ Project manager (create/open/save/recovery) ═══════════════ */

export function ProjectManagerPanel({ onOpenProject }: { onOpenProject: () => void }) {
  const {
    projects,
    project,
    createProject,
    openProject,
    deleteProject,
    renameProject,
    importProject,
    saveNow,
    saveStatus,
    lastSavedAt,
  } = useAnimStudio();
  const [name, setName] = useState("");
  const [fps, setFps] = useState(24);
  const [aspect, setAspect] = useState<"16:9" | "9:16" | "1:1">("16:9");
  /* Final completion (AF-209): backup / restore. Export serializes the live
     project through the store's bundle format; import accepts such a file and
     registers it as a NEW project (fresh id — never overwrites the original).
     Honest failure feedback for anything that is not a project file. */
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const downloadBackup = () => {
    if (!project) return;
    saveNow(); // bundle the current state, not a stale snapshot
    const blob = new Blob([exportProjectJSON(project)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.meta.name.replace(/[^a-z0-9_-]+/gi, "_") || "project"}.vzanim.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onImportFile = async (file: File) => {
    try {
      const text = await file.text();
      if (importProject(text)) {
        setImportMsg(`Imported "${file.name}" as a new project.`);
        onOpenProject(); // surface the refreshed list
      } else {
        setImportMsg(`"${file.name}" is not a Vorzeliqzy animation project file.`);
      }
    } catch {
      setImportMsg(`Could not read "${file.name}".`);
    }
  };

  return (
    <div className="space-y-3 p-3">
      {/* New project */}
      <div className="space-y-1.5 rounded-xl border border-border/20 bg-surface p-2.5">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          New animation project
        </span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Project name"
          className="w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2.5 py-1.5 text-xs outline-none placeholder:text-muted-foreground/30"
        />
        <div className="flex gap-1.5">
          <select
            value={fps}
            onChange={(e) => setFps(Number(e.target.value))}
            className="flex-1 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-xs outline-none"
            aria-label="Frame rate"
          >
            {[12, 24, 25, 30].map((f) => (
              <option key={f} value={f}>
                {f} fps
              </option>
            ))}
          </select>
          <select
            value={aspect}
            onChange={(e) => setAspect(e.target.value as "16:9")}
            className="flex-1 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-xs outline-none"
            aria-label="Aspect ratio"
          >
            {["16:9", "9:16", "1:1"].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => {
            createProject(name.trim() || "Untitled Animation", fps, aspect);
            setName("");
            onOpenProject();
          }}
          className="vz-btn-gold w-full py-2 text-[11px]"
        >
          <Plus className="mr-1 inline size-3.5" /> Create project
        </button>
      </div>

      {/* Save status / recovery */}
      {project && (
        <div className="flex items-center gap-2 rounded-lg border border-border/20 bg-surface px-3 py-2">
          <Save className={`size-3.5 ${saveStatus === "error" ? "text-red-400" : "text-teal"}`} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[10px] font-bold">{project.meta.name}</p>
            <p className="text-[8px] text-muted-foreground/60">
              {saveStatus === "saving"
                ? "Saving…"
                : saveStatus === "dirty"
                  ? "Unsaved changes — autosaving"
                  : saveStatus === "error"
                    ? "Save failed"
                    : lastSavedAt
                      ? `Saved ${new Date(lastSavedAt).toLocaleTimeString()}`
                      : "Saved"}
            </p>
          </div>
          <button
            type="button"
            onClick={saveNow}
            className="rounded-lg border border-border/30 px-2 py-1 text-[9px] font-semibold text-foreground/70"
          >
            Save now
          </button>
        </div>
      )}

      {/* AF-209 backup / restore (final completion) */}
      {project && (
        <div className="flex items-center gap-1.5 rounded-xl border border-border/20 bg-surface p-2">
          <span className="min-w-0 flex-1 text-[9px] leading-tight text-muted-foreground">
            Backup downloads a portable <span className="font-semibold">.vzanim.json</span>; import
            restores it as a <span className="font-semibold">new</span> project (the original is
            never overwritten).
          </span>
          <button
            type="button"
            onClick={downloadBackup}
            className="flex shrink-0 items-center gap-1 rounded-lg border border-teal/30 bg-teal/[0.06] px-2 py-1 text-[9px] font-semibold text-teal"
            title="Download this project as a JSON backup"
          >
            <Download className="size-3" /> backup
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="flex shrink-0 items-center gap-1 rounded-lg border border-border/30 bg-surface px-2 py-1 text-[9px] font-semibold text-foreground/70"
            title="Import a .vzanim.json backup as a new project"
          >
            <Upload className="size-3" /> import
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            aria-label="Import project backup"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onImportFile(f);
              e.target.value = ""; // allow re-picking the same file
            }}
          />
        </div>
      )}
      {importMsg && (
        <p className="rounded-lg border border-border/20 bg-surface px-2.5 py-1.5 text-[9px] text-muted-foreground">
          {importMsg}
        </p>
      )}

      {/* Project list */}
      <div className="space-y-1">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Your projects ({projects.length})
        </span>
        {projects.length === 0 && (
          <p className="rounded-xl border border-dashed border-border/30 py-5 text-center text-[10px] text-muted-foreground">
            No animation projects yet.
          </p>
        )}
        {projects
          .filter((p) => !p.archived)
          .sort((a, b) => b.updatedAt - a.updatedAt)
          .map((p) => (
            <div
              key={p.id}
              className={`group flex items-center gap-2 rounded-xl border px-2.5 py-2 ${
                project?.meta.id === p.id
                  ? "border-gold/40 bg-gold/[0.05]"
                  : "border-border/20 bg-surface"
              }`}
            >
              <Film className="size-4 shrink-0 text-primary/70" />
              <input
                value={p.name}
                onChange={(e) => renameProject(p.id, e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-[11px] font-semibold outline-none"
                aria-label="Project name"
              />
              <span className="shrink-0 text-[8px] tabular-nums text-muted-foreground/50">
                {p.fps}fps · {p.aspect}
              </span>
              <button
                type="button"
                onClick={() => {
                  openProject(p.id);
                  onOpenProject();
                }}
                className="rounded-lg border border-border/30 px-2 py-1 text-[9px] font-semibold text-teal"
              >
                Open
              </button>
              <button
                type="button"
                onClick={() => deleteProject(p.id)}
                className="rounded p-1 text-muted-foreground/40 opacity-0 hover:text-red-400 group-hover:opacity-100"
                aria-label={`Delete ${p.name}`}
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
      </div>
    </div>
  );
}

/* ═══════════════ Project production notes (#13) ═══════════════ */

/* ═══════ Episode Outline (production batch — assembly view + batch ops) ═══════ */

const STATUS_DOT: Record<ProductionStatus, string> = {
  draft: "bg-muted-foreground/40",
  "in-progress": "bg-teal",
  review: "bg-gold",
  complete: "bg-lime",
};

function EpisodeOutlinePanel({
  activeSceneId,
  onSelectShot,
}: {
  activeSceneId: string | null;
  onSelectShot?: ((sceneId: string, shotId: string) => void) | undefined;
}) {
  const {
    project,
    moveScene,
    moveShot,
    updateScene,
    updateShot,
    addScene,
    duplicateScene,
    batchUpdateShots,
    shotPresets,
    applyShotPreset,
    removeShotPreset,
  } = useAnimStudio();
  const { hasAccess } = usePlan();
  const canBatch = hasAccess("premium");

  const [dragging, setDragging] = useState<{
    kind: "scene" | "shot";
    sceneId: string;
    id: string;
  } | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  /* Final completion (AF-187): batch rename joins the existing batch bar —
     one undoable commit through the existing batchUpdateShots funnel. An
     empty pattern is honestly rejected instead of wiping names. */
  const [renamePattern, setRenamePattern] = useState("");
  const toggleSelect = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (!project) return null;
  const scenes = project.scenes;
  const presets = project.shotPresets ?? [];

  /** Drop a dragged scene/shot onto target — reorders via existing ops. */
  const handleDrop = (kind: "scene" | "shot", sceneId: string, targetIndex: number) => {
    if (!dragging || dragging.kind !== kind) return;
    if (kind === "scene") {
      const from = scenes.findIndex((s) => s.id === dragging.id);
      if (from >= 0 && from !== targetIndex) moveScene(from, targetIndex);
    } else {
      const scene = scenes.find((s) => s.id === sceneId);
      const from = scene?.shots.findIndex((sh) => sh.id === dragging.id) ?? -1;
      if (from >= 0 && from !== targetIndex) moveShot(sceneId, from, targetIndex);
    }
    setDragging(null);
  };

  return (
    <div className="space-y-2 p-3">
      <div className="flex items-center gap-2">
        <Film className="size-3.5 text-gold" />
        <span className="text-[11px] font-bold">Episode outline</span>
        <span className="text-[8px] text-muted-foreground/50">
          drag to reorder · click a shot to open it on the stage
        </span>
        <button
          type="button"
          onClick={addScene}
          className="vz-btn-gold ml-auto px-2 py-1 text-[9px]"
        >
          <Plus className="mr-0.5 inline size-3" /> scene
        </button>
      </div>

      {presets.length > 0 && (
        <details className="rounded-xl border border-border/20 bg-surface p-2">
          <summary className="cursor-pointer text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
            Shot presets ({presets.length})
          </summary>
          <div className="mt-1.5 space-y-1">
            {presets.map((p) => (
              <div key={p.id} className="flex items-center gap-1 text-[9px]">
                <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
                <span className="text-[8px] text-muted-foreground/50">
                  {p.data.duration?.toFixed(1) ?? "—"}s · {p.data.framing ?? "—"}
                </span>
                <button
                  type="button"
                  disabled={!canBatch}
                  onClick={() => {
                    const sid = activeSceneId ?? scenes[0]?.id;
                    const shot = scenes.find((s) => s.id === sid)?.shots[0];
                    if (sid && shot) applyShotPreset(p.id, sid, shot.id);
                  }}
                  className="rounded border border-teal/30 bg-teal/[0.06] px-1.5 py-0.5 font-semibold text-teal disabled:opacity-40"
                  title={
                    canBatch
                      ? "Apply to the first shot of the active scene"
                      : "Preset application requires Premium"
                  }
                >
                  apply
                </button>
                <button
                  type="button"
                  disabled={!canBatch}
                  onClick={() => removeShotPreset(p.id)}
                  className="rounded p-0.5 text-muted-foreground/40 hover:text-red-400 disabled:opacity-40"
                  aria-label={`Delete preset ${p.name}`}
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            ))}
          </div>
        </details>
      )}

      {/* Batch bar (premium) — one undoable commit for the whole selection */}
      {selected.size > 0 && canBatch && (
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-gold/25 bg-gold/[0.04] p-2">
          <span className="text-[9px] font-bold text-gold">{selected.size} selected</span>
          <span className="flex items-center gap-1">
            <Type className="size-3 text-gold/70" aria-hidden />
            <input
              value={renamePattern}
              onChange={(e) => setRenamePattern(e.target.value)}
              placeholder='e.g. "SC1 wide" (append #i per shot)'
              className="w-40 rounded bg-surface-raised px-1.5 py-0.5 text-[8px] outline-none placeholder:text-muted-foreground/30"
              aria-label="Batch rename pattern"
            />
            <button
              type="button"
              onClick={() => {
                const pattern = renamePattern.trim();
                if (!pattern) return; // never wipe names with an empty pattern
                for (const scene of scenes) {
                  const hits = scene.shots.filter((sh) => selected.has(sh.id));
                  if (hits.length === 0) continue;
                  batchUpdateShots(
                    scene.id,
                    hits.map((sh) => sh.id),
                    hits.map((_, i) =>
                      i === 0 ? { name: pattern } : { name: `${pattern} #${i + 1}` },
                    ),
                  );
                }
                setRenamePattern("");
                setSelected(new Set());
              }}
              disabled={!renamePattern.trim()}
              className="rounded bg-surface-raised px-1.5 py-0.5 text-[8px] font-bold text-foreground/80 disabled:opacity-40"
              title="Rename every selected shot (one undoable commit)"
            >
              rename
            </button>
          </span>
          {PRODUCTION_STATUSES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                for (const scene of scenes) {
                  const ids = scene.shots.filter((sh) => selected.has(sh.id)).map((sh) => sh.id);
                  if (ids.length > 0) batchUpdateShots(scene.id, ids, { status: s.id });
                }
                setSelected(new Set());
              }}
              className="flex items-center gap-1 rounded-full bg-surface-raised px-2 py-0.5 text-[8px] font-bold text-foreground/80"
            >
              <span className="size-1.5 rounded-full" style={{ background: s.color }} />
              {s.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="ml-auto text-[8px] font-bold text-muted-foreground/60"
          >
            clear
          </button>
        </div>
      )}

      {/* Episode tree: SCENE → SHOT rows with drag/drop + status */}
      <div className="space-y-1.5">
        {scenes.map((scene, si) => {
          const st = deriveSceneStatus(scene);
          return (
            <div
              key={scene.id}
              onDragOver={(e) => {
                if (dragging?.kind === "scene") e.preventDefault();
              }}
              onDrop={() => handleDrop("scene", scene.id, si)}
              className="rounded-xl border border-border/20 bg-surface p-2"
            >
              <div
                draggable
                onDragStart={() => setDragging({ kind: "scene", sceneId: scene.id, id: scene.id })}
                onDragEnd={() => setDragging(null)}
                className="flex cursor-grab items-center gap-1.5"
              >
                <span className="grid size-6 shrink-0 place-items-center rounded-md bg-gold/15 font-display text-[9px] font-bold text-gold">
                  {String(si + 1).padStart(2, "0")}
                </span>
                <input
                  value={scene.name}
                  onChange={(e) => updateScene(scene.id, { name: e.target.value })}
                  className="min-w-0 flex-1 bg-transparent text-[11px] font-bold outline-none"
                  aria-label="Scene name"
                />
                <span
                  className={`size-2 shrink-0 rounded-full ${STATUS_DOT[st]}`}
                  title={`Scene status: ${st}`}
                />
                <span className="text-[8px] tabular-nums text-muted-foreground/50">
                  {scene.shots.length}sh · {sceneDuration(scene).toFixed(1)}s
                </span>
                <button
                  type="button"
                  onClick={() => duplicateScene(scene.id)}
                  className="rounded p-0.5 text-muted-foreground/40 hover:text-gold"
                  aria-label={`Duplicate ${scene.name}`}
                  title="Duplicate scene (all shots)"
                >
                  <Copy className="size-3" />
                </button>
              </div>
              <div className="mt-1 space-y-px">
                {scene.shots.map((shot, i) => {
                  const ss = shot.status ?? "draft";
                  const isSel = selected.has(shot.id);
                  return (
                    <div
                      key={shot.id}
                      draggable
                      onDragStart={() =>
                        setDragging({ kind: "shot", sceneId: scene.id, id: shot.id })
                      }
                      onDragEnd={() => setDragging(null)}
                      onDragOver={(e) => {
                        if (dragging?.kind === "shot" && dragging.sceneId === scene.id)
                          e.preventDefault();
                      }}
                      onDrop={(e) => {
                        e.stopPropagation();
                        handleDrop("shot", scene.id, i);
                      }}
                      className={`flex items-center gap-1.5 rounded-lg px-1.5 py-1 ${isSel ? "bg-gold/10" : "hover:bg-surface-raised/50"}`}
                    >
                      <input
                        type="checkbox"
                        checked={isSel}
                        disabled={!canBatch}
                        onChange={() => toggleSelect(shot.id)}
                        className="size-3 accent-gold disabled:opacity-30"
                        aria-label={`Select ${shot.name} for batch edit`}
                        title={canBatch ? "Select for batch edit" : "Batch select requires Premium"}
                      />
                      <button
                        type="button"
                        onClick={() => onSelectShot?.(scene.id, shot.id)}
                        className="min-w-0 flex-1 text-left"
                        title="Open this shot on the stage"
                      >
                        <span className="block truncate text-[10px] font-semibold">
                          {si + 1}.{i + 1} {shot.name}
                        </span>
                      </button>
                      <span className="text-[8px] tabular-nums text-muted-foreground/50">
                        {shot.duration.toFixed(1)}s
                      </span>
                      <select
                        value={ss}
                        onChange={(e) =>
                          updateShot(scene.id, shot.id, {
                            status: e.target.value as ProductionStatus,
                          })
                        }
                        className="rounded border border-border/25 bg-surface px-0.5 py-0 text-[8px]"
                        aria-label={`Status of ${shot.name}`}
                      >
                        {PRODUCTION_STATUSES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ═════════ Story Bible (section H — lockable continuity constraints) ═════════ */

const BIBLE_CATEGORIES: Array<StoryBibleEntry["category"]> = [
  "character",
  "location",
  "prop",
  "style",
  "world",
];

function StoryBiblePanel() {
  const { project, addBibleEntry, updateBibleEntry, removeBibleEntry, setBibleEntryLocked } =
    useAnimStudio();
  const [subject, setSubject] = useState("");
  const [fact, setFact] = useState("");
  const [category, setCategory] = useState<StoryBibleEntry["category"]>("character");
  const entries = project?.storyBible?.entries ?? [];
  const lockedCount = entries.filter((e) => e.locked).length;

  return (
    <div className="space-y-2 p-3">
      <div className="flex items-center gap-2">
        <StickyNote className="size-3.5 text-gold" />
        <span className="text-[11px] font-bold">Story Bible</span>
        {lockedCount > 0 && (
          <span className="ml-auto rounded-full bg-gold/10 px-2 py-0.5 text-[9px] font-bold text-gold">
            {lockedCount} locked
          </span>
        )}
      </div>
      <div className="space-y-1.5 rounded-xl border border-border/20 bg-surface p-2.5">
        <div className="flex gap-1">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as StoryBibleEntry["category"])}
            className="rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-1.5 py-1 text-[10px]"
            aria-label="Entry category"
          >
            {BIBLE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject (e.g. Kira)"
            className="min-w-0 flex-1 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1 text-[10px] outline-none"
          />
        </div>
        <textarea
          value={fact}
          onChange={(e) => setFact(e.target.value)}
          rows={2}
          placeholder="Continuity fact (e.g. always wears the red scarf in present-day scenes)"
          className="w-full resize-none rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1 text-[10px] outline-none"
        />
        <button
          type="button"
          disabled={!subject.trim() || !fact.trim()}
          onClick={() => {
            addBibleEntry({ category, subject, fact });
            setSubject("");
            setFact("");
          }}
          className="vz-btn-gold w-full py-1.5 text-[10px] disabled:opacity-40"
        >
          Add to bible
        </button>
      </div>
      {entries.length === 0 && (
        <p className="rounded-xl border border-dashed border-border/30 py-4 text-center text-[10px] text-muted-foreground">
          No bible entries yet — record facts about characters, locations, props, style and world
          rules, then lock the ones production must not contradict.
        </p>
      )}
      <div className="space-y-1">
        {entries.map((e) => (
          <div
            key={e.id}
            className={`rounded-xl border p-2 ${e.locked ? "border-gold/30 bg-gold/[0.04]" : "border-border/20 bg-surface"}`}
          >
            <div className="flex items-center gap-1.5">
              <span className="rounded bg-surface-raised px-1.5 py-px text-[8px] font-bold uppercase tracking-wider text-muted-foreground">
                {e.category}
              </span>
              <input
                value={e.subject}
                readOnly={e.locked}
                onChange={(ev) => updateBibleEntry(e.id, { subject: ev.target.value })}
                className={`min-w-0 flex-1 bg-transparent text-[10px] font-bold outline-none ${e.locked ? "text-gold" : ""}`}
                aria-label="Entry subject"
              />
              <button
                type="button"
                onClick={() => setBibleEntryLocked(e.id, !e.locked)}
                className={`rounded px-1.5 py-0.5 text-[8px] font-bold ${e.locked ? "bg-gold/15 text-gold" : "bg-surface-raised text-muted-foreground"}`}
                title={
                  e.locked ? "Unlock to edit (use sparingly)" : "Lock as a production constraint"
                }
              >
                {e.locked ? "locked" : "lock"}
              </button>
              <button
                type="button"
                onClick={() => removeBibleEntry(e.id)}
                disabled={e.locked}
                className="rounded p-0.5 text-muted-foreground/40 hover:text-red-400 disabled:opacity-30"
                aria-label={`Delete ${e.subject}`}
              >
                <Trash2 className="size-3" />
              </button>
            </div>
            <textarea
              value={e.fact}
              readOnly={e.locked}
              onChange={(ev) => updateBibleEntry(e.id, { fact: ev.target.value })}
              rows={2}
              className={`mt-1 w-full resize-none rounded border bg-transparent px-1.5 py-1 text-[9px] outline-none ${e.locked ? "border-transparent text-muted-foreground" : "border-border/20"}`}
            />
          </div>
        ))}
      </div>
      {lockedCount > 0 && (
        <p className="px-1 text-[8px] leading-tight text-muted-foreground/50">
          Locked entries are production constraints: they cannot be edited or deleted until
          unlocked, and AI/continuity flows must treat them as fixed requirements.
        </p>
      )}
    </div>
  );
}

/* ═══════════════ Project production notes (#13) ═══════════════ */

export function ProductionNotesPanel() {
  const { project, addProjectNote, updateProjectNote, removeProjectNote } = useAnimStudio();
  const [draft, setDraft] = useState("");
  const [priority, setPriority] = useState<"low" | "normal" | "high">("normal");
  const [stamp, setStamp] = useState("");
  if (!project) return null;

  const notes = [...project.productionNotes].sort((a, b) => {
    const rank = { high: 0, normal: 1, low: 2 } as const;
    return rank[a.priority] - rank[b.priority] || b.createdAt - a.createdAt;
  });
  const openCount = project.productionNotes.filter((n) => n.status === "open").length;

  return (
    <div className="space-y-2 p-3">
      <div className="flex items-center gap-2 rounded-lg border border-border/20 bg-surface px-3 py-2">
        <StickyNote className="size-3.5 text-gold" />
        <span className="text-[11px] font-bold">Production notes</span>
        {openCount > 0 ? (
          <span className="ml-auto rounded-full bg-gold/10 px-2 py-0.5 text-[9px] font-bold text-gold">
            {openCount} open
          </span>
        ) : (
          <span className="ml-auto rounded-full bg-lime/10 px-2 py-0.5 text-[9px] font-bold text-lime">
            all clear
          </span>
        )}
      </div>
      <div className="flex gap-1">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && draft.trim()) {
              addProjectNote(draft.trim(), priority, stamp ? Number(stamp) : null);
              setDraft("");
              setStamp("");
            }
          }}
          placeholder="Project note… (↵ to add)"
          className="min-w-0 flex-1 rounded-lg border border-dashed border-border/30 bg-surface px-2 py-1.5 text-[10px] outline-none placeholder:text-muted-foreground/30"
        />
        <input
          type="number"
          min={0}
          step={0.1}
          value={stamp}
          onChange={(e) => setStamp(e.target.value)}
          placeholder="@s"
          className="w-14 shrink-0 rounded-lg border border-border/30 bg-surface px-1 text-center text-[9px] tabular-nums outline-none placeholder:text-muted-foreground/30"
          aria-label="Timeline position seconds (optional)"
        />
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as "low" | "normal" | "high")}
          className="shrink-0 rounded-lg border border-border/30 bg-surface px-1 text-[9px] font-bold outline-none"
          aria-label="Priority"
        >
          <option value="low">low</option>
          <option value="normal">norm</option>
          <option value="high">HIGH</option>
        </select>
      </div>
      {notes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border/30 py-5 text-center text-[10px] text-muted-foreground">
          No project notes yet. Scene and shot notes live in the Scene inspector.
        </p>
      ) : (
        notes.map((n) => (
          <div
            key={n.id}
            className="flex items-center gap-1.5 rounded-lg border border-border/20 bg-surface px-2.5 py-1.5"
          >
            <button
              type="button"
              onClick={() =>
                updateProjectNote(n.id, { status: n.status === "open" ? "done" : "open" })
              }
              className={`size-3.5 shrink-0 rounded-full border ${n.status === "done" ? "border-lime bg-lime/60" : n.priority === "high" ? "border-red-400" : "border-border/50"}`}
              aria-label={n.status === "done" ? "Reopen note" : "Complete note"}
            />
            <input
              value={n.text}
              onChange={(e) => updateProjectNote(n.id, { text: e.target.value })}
              className={`min-w-0 flex-1 bg-transparent text-[10px] outline-none ${n.status === "done" ? "text-muted-foreground/40 line-through" : ""}`}
            />
            {n.t != null && (
              <span className="shrink-0 text-[8px] tabular-nums text-gold/70">
                @{n.t.toFixed(1)}s
              </span>
            )}
            <span
              className={`shrink-0 text-[8px] font-bold ${n.priority === "high" ? "text-red-400" : n.priority === "low" ? "text-muted-foreground/40" : "text-gold/80"}`}
            >
              {n.priority}
            </span>
            <button
              type="button"
              onClick={() => removeProjectNote(n.id)}
              className="shrink-0 rounded p-0.5 text-muted-foreground/40 hover:text-red-400"
              aria-label="Remove note"
            >
              <Trash2 className="size-3" />
            </button>
          </div>
        ))
      )}
    </div>
  );
}

/* ═══════════════ Panel router — registry-driven panel resolution ═══════════════ */

interface PanelCtx {
  project: AnimProject | null;
  activeScene: AnimScene | null;
  activeShot: AnimShot | null;
  /** Jump from a storyboard/animatic card to the workspace shot (#1/#2) */
  onSelectShot?: ((sceneId: string, shotId: string) => void) | undefined;
  /** Stage-selected layer (Batch 4 #36 Motion FX follows the stage selection) */
  layerId?: string | null | undefined;
}

/**
 * Panel renderers keyed by registry feature id. Every ANIM_TAB_ORDER id and
 * every registry id must resolve here — alias ids share a renderer:
 * `perspective_guides` → guides, `exposure` → xsheet (controls live there).
 */
const PANEL_RENDERERS: Record<string, (ctx: PanelCtx) => ReactNode> = {
  projects: () => (
    <ProjectManagerPanel
      onOpenProject={() => {
        /* parent switches tab */
      }}
    />
  ),
  script_storyboard: () => <ScriptStoryboardPanel />,
  turnaround_3d: () => <TurnaroundPanel />,
  height_chart: () => <HeightChartPanel />,
  model_sheets: () => <ModelSheetsPanel />,
  palette: () => <PalettePanel />,
  assets: () => <AssetPanel />,
  dependency_graph: () => <DependencyGraphPanel />,
  production_notes: () => (
    <>
      <ProductionNotesPanel />
      <StoryBiblePanel />
    </>
  ),
  story_bible: () => <StoryBiblePanel />, // deep-link alias
  animatic: ({ onSelectShot }) => <AnimaticPanel onJumpToShot={onSelectShot} />,
  lipsync: () => <LipsyncPanel />,
  vectorizer: () => <VectorizerPanel />,
  scenes: ({ activeScene, onSelectShot }) => (
    <>
      <EpisodeOutlinePanel activeSceneId={activeScene?.id ?? null} onSelectShot={onSelectShot} />
      <SceneInspector sceneId={activeScene?.id ?? ""} />
    </>
  ),
  guides: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <GuidesPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice />
    ),
  // registry id (#9) — same panel as guides, fixes the launcher dead-end
  perspective_guides: (ctx) => PANEL_RENDERERS["guides"]!(ctx),
  blocking: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <BlockingPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice />
    ),
  multiplane: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <MultiplanePanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice />
    ),
  lens_sim: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <LensPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice />
    ),
  xsheet: ({ activeScene, activeShot, project }) =>
    activeScene && activeShot && activeShot.xsheets.length > 0 ? (
      <AnimXSheet
        sceneId={activeScene.id}
        shotId={activeShot.id}
        sheetId={activeShot.xsheets[0]!.id}
        fps={project!.meta.fps}
      />
    ) : (
      <NoShotNotice note="Select a shot and create an X-sheet from the shot toolbar first." />
    ),
  // registry id (#8) — exposure controls live in the X-sheet
  exposure: (ctx) => PANEL_RENDERERS["xsheet"]!(ctx),
  // registry id (#17) — connected to the real synced strip + live project stats
  timeline_sync: ({ onSelectShot }) => <TimelineSyncPanel onSelectShot={onSelectShot} />,
  /* Batch 1 - Animation & Drawing Foundation (#19-#24) */
  drawing: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <DrawingPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice note="Create a scene and shot to start drawing." />
    ),
  brush_presets: () => <BrushPresetsPanel />,
  vector_shapes: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <VectorPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice note="Create a scene and shot to draw shapes." />
    ),
  bezier: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <VectorPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice note="Create a scene and shot to edit paths." />
    ),
  motion_path: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <MotionPathPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice note="Create a scene and shot to plan motion paths." />
    ),
  curve_editor: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <CurveEditorPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice note="Create a scene and shot to edit curves." />
    ),
};

/* Batch 3 — Camera & Scene (master-spec #27-#35) */
const BATCH3_PANELS: Record<string, (ctx: PanelCtx) => ReactNode> = {
  /* Pro Tools (#26) — grouped shot lighting + VFX panel (PREMIUM) */
  pro_tools: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <ProToolsPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice note="Create a scene and shot to use lighting and VFX." />
    ),
  camera_keyframes: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <CameraKeysPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice note="Create a scene and shot to place camera keys." />
    ),
  scene_duration_manager: ({ activeScene }) =>
    activeScene ? (
      <SceneDurationPanel sceneId={activeScene.id} />
    ) : (
      <NoShotNotice note="Create a scene to manage shot durations." />
    ),
  basic_scene_transitions: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <BasicTransitionsPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice note="Create a scene and shot to set transitions." />
    ),
  parallax_depth_layers: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <ParallaxDepthPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice note="Create a scene and shot to set layer depth." />
    ),
  multi_camera_switching: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <MulticamPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice note="Create a scene and shot to manage cameras." />
    ),
  advanced_scene_transitions: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <AdvancedTransitionsPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice note="Create a scene and shot for advanced transitions." />
    ),
  depth_of_field: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <DepthOfFieldPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice note="Create a scene and shot to focus." />
    ),
  camera_3d_movement: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <Camera3dPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice note="Create a scene and shot for 3D camera moves." />
    ),
  environment_generation: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <EnvironmentsPanel sceneId={activeScene.id} shotId={activeShot.id} />
    ) : (
      <NoShotNotice note="Create a scene and shot to generate environments." />
    ),
};

/* Batch 2 — Character Animation (master-spec #25, one top-level id) */
const BATCH2_PANELS: Record<string, (ctx: PanelCtx) => ReactNode> = {
  character_rig: ({ activeScene, activeShot }) =>
    activeScene && activeShot ? (
      <div className="space-y-0.5">
        <RigPanel sceneId={activeScene.id} shotId={activeShot.id} />
        <PoseLibraryPanel />
        <PoseToPosePanel sceneId={activeScene.id} shotId={activeShot.id} />
        <FacePanel />
        <LipsyncTimelinePanel sceneId={activeScene.id} shotId={activeShot.id} />
        {/* Templates belong to the character system — grouped under #25, no extra registry ID */}
        <CharacterTemplatesPanel />
      </div>
    ) : (
      <NoShotNotice note="Create a scene and shot to rig characters." />
    ),
};

/* ═══════════════ Batch 4 — Effects & Motion (#36, grouped panel) ═══════════════ */

const BATCH4_PANELS: Record<string, (ctx: PanelCtx) => ReactNode> = {
  motion_fx: ({ activeScene, activeShot, layerId }) => (
    <MotionFxPanel
      sceneId={activeScene?.id ?? null}
      shotId={activeShot?.id ?? null}
      layerId={layerId ?? null}
    />
  ),
};

export function FeaturePanelRouter({
  featureId,
  sceneId,
  shotId,
  onSelectShot,
  layerId,
}: {
  featureId: string;
  sceneId: string | null;
  shotId: string | null;
  /** Jump from a storyboard/animatic card to the workspace shot (#1/#2) */
  onSelectShot?: (sceneId: string, shotId: string) => void;
  /** Stage-selected layer (Batch 4 #36 Motion FX follows the stage selection) */
  layerId?: string | null | undefined;
}) {
  const { project } = useAnimStudio();

  // Resolve the active shot for shot-scoped panels
  const activeScene = project?.scenes.find((s) => s.id === sceneId) ?? null;
  const activeShot =
    activeScene?.shots.find((sh) => sh.id === shotId) ?? activeScene?.shots[0] ?? null;

  const render =
    PANEL_RENDERERS[featureId] ??
    BATCH2_PANELS[featureId] ??
    BATCH3_PANELS[featureId] ??
    BATCH4_PANELS[featureId];
  if (!render) {
    return (
      <div className="p-4 text-center text-[11px] text-muted-foreground">
        Select a feature from the launcher.
      </div>
    );
  }
  const entry = getAnimFeature(featureId);
  if (entry?.requiresShot && !activeShot) return <NoShotNotice />;
  return <>{render({ project, activeScene, activeShot, onSelectShot, layerId })}</>;
}

function NoShotNotice({ note }: { note?: string }) {
  return (
    <div className="m-3 rounded-xl border border-dashed border-border/30 py-8 text-center">
      <Film className="mx-auto size-6 text-muted-foreground/30" />
      <p className="mt-2 text-[11px] text-muted-foreground">
        {note ?? "No active shot. Create a scene and shot first."}
      </p>
    </div>
  );
}
