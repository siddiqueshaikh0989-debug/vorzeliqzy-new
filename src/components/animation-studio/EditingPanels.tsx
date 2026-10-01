/**
 * Vorzeliqzy Animation Studio — Editing Panels
 * ────────────────────────────────────────────
 * Normal-editing foundation inside Animation Studio:
 *   • LayersPanel   — animation layer stack (add/reorder/visibility/lock)
 *   • InspectorPanel — per-layer transform, opacity, blend, text, keyframes
 *   • VideoHandoffPanel — real export into the existing Video Studio store
 * Every control performs a real mutation on the animation project.
 */

import { useEffect, useMemo, useState } from "react";
import {
  Trash2,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  ChevronUp,
  ChevronDown,
  Diamond,
  Copy,
  Send,
  ExternalLink,
  Film,
  User,
  PenLine,
  Type,
  Box,
  AlertTriangle,
  Image as ImageIcon,
  AlignHorizontalJustifyStart,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyEnd,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useAnimStudio } from "@/lib/animation-studio/context";
import {
  alignLayer,
  BLEND_MODES,
  type LayerKind,
  type LayerProp,
  type StageLayer,
} from "@/lib/animation-studio/types";
import {
  exportToVideoStudio,
  listVideoExports,
  planDelivery,
  shotStillSource,
  type DeliveryRange,
} from "@/lib/animation-studio/video-bridge";
import { usePlan } from "@/lib/entitlements";

const KIND_ICON: Record<LayerKind, React.ComponentType<{ className?: string }>> = {
  character: User,
  drawing: PenLine,
  text: Type,
  prop: Box,
  background: ImageIcon,
};

const SWATCHES = [
  "#7dd3fc",
  "#fbbf24",
  "#f472b6",
  "#a3e635",
  "#c084fc",
  "#f87171",
  "#2dd4bf",
  "#ffffff",
];

const PROPS: Array<{ prop: LayerProp; label: string; min: number; max: number; step: number }> = [
  { prop: "x", label: "Position X", min: 0, max: 100, step: 1 },
  { prop: "y", label: "Position Y", min: 0, max: 100, step: 1 },
  { prop: "rotation", label: "Rotation", min: -180, max: 180, step: 1 },
  { prop: "scale", label: "Scale", min: 0.2, max: 4, step: 0.1 },
  { prop: "opacity", label: "Opacity", min: 0, max: 100, step: 1 },
];

/* ═══════════════ Layer stack (animation layers) ═══════════════ */

export function LayersPanel({
  sceneId,
  shotId,
  selectedLayerId,
  onSelectLayer,
}: {
  sceneId: string;
  shotId: string;
  selectedLayerId: string | null;
  onSelectLayer: (id: string | null) => void;
}) {
  const {
    project,
    addStageLayer,
    updateStageLayer,
    removeStageLayer,
    reorderStageLayer,
    duplicateLayer,
  } = useAnimStudio();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  if (!project || !shot) return null;

  const layers = shot.layers;
  // Topmost layer renders last — display reversed like a real stack
  const display = [...layers].reverse();

  const addBtn = (
    kind: LayerKind,
    label: string,
    Icon: React.ComponentType<{ className?: string }>,
  ) => (
    <button
      key={kind}
      type="button"
      onClick={() => {
        const id = addStageLayer(sceneId, shotId, kind);
        if (id) onSelectLayer(id);
      }}
      className="flex flex-1 flex-col items-center gap-0.5 rounded-lg border border-border/30 bg-surface py-1.5 text-[8px] font-semibold text-muted-foreground hover:border-teal/40 hover:text-teal"
    >
      <Icon className="size-3.5" />
      {label}
    </button>
  );

  return (
    <div className="space-y-2.5 p-3">
      <div className="flex gap-1">
        {addBtn("character", "Char", User)}
        {addBtn("drawing", "Draw", PenLine)}
        {addBtn("text", "Text", Type)}
        {addBtn("prop", "Prop", Box)}
        {addBtn("background", "BG", ImageIcon)}
      </div>

      {layers.length === 0 && (
        <p className="rounded-xl border border-dashed border-border/30 py-6 text-center text-[10px] text-muted-foreground">
          No layers yet. Add a character or drawing layer — then drag it on the stage and keyframe
          it in the Inspector.
        </p>
      )}

      <div className="space-y-1">
        {display.map((layer) => {
          const Icon = KIND_ICON[layer.kind];
          const selected = layer.id === selectedLayerId;
          return (
            <div
              key={layer.id}
              className={`group flex items-center gap-1.5 rounded-lg border px-2 py-1.5 ${
                selected ? "border-gold/50 bg-gold/[0.06]" : "border-border/20 bg-surface"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectLayer(layer.id)}
                className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                aria-label={`Select ${layer.name}`}
              >
                <span
                  className="grid size-5 shrink-0 place-items-center rounded-md"
                  style={{ background: `${layer.color}22`, color: layer.color }}
                >
                  <Icon className="size-3" />
                </span>
                <span className="min-w-0 flex-1 truncate text-[10px] font-semibold">
                  {layer.name}
                </span>
                {layer.keyframes.length > 0 && (
                  <span className="flex shrink-0 items-center gap-0.5 rounded bg-teal/10 px-1 text-[7px] font-bold text-teal">
                    <Diamond className="size-2" /> {layer.keyframes.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  updateStageLayer(sceneId, shotId, layer.id, { visible: !layer.visible })
                }
                className={`rounded p-0.5 ${layer.visible ? "text-foreground/60" : "text-muted-foreground/30"}`}
                aria-label={layer.visible ? "Hide layer" : "Show layer"}
              >
                {layer.visible ? <Eye className="size-3" /> : <EyeOff className="size-3" />}
              </button>
              <button
                type="button"
                onClick={() =>
                  updateStageLayer(sceneId, shotId, layer.id, { locked: !layer.locked })
                }
                className={`rounded p-0.5 ${layer.locked ? "text-gold" : "text-muted-foreground/40"}`}
                aria-label={layer.locked ? "Unlock layer" : "Lock layer"}
              >
                {layer.locked ? <Lock className="size-3" /> : <Unlock className="size-3" />}
              </button>
              <div className="flex shrink-0 flex-col">
                <button
                  type="button"
                  onClick={() => reorderStageLayer(sceneId, shotId, layer.id, 1)}
                  className="text-muted-foreground/40 hover:text-foreground"
                  aria-label="Move layer up"
                >
                  <ChevronUp className="size-2.5" />
                </button>
                <button
                  type="button"
                  onClick={() => reorderStageLayer(sceneId, shotId, layer.id, -1)}
                  className="text-muted-foreground/40 hover:text-foreground"
                  aria-label="Move layer down"
                >
                  <ChevronDown className="size-2.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  const newId = duplicateLayer(sceneId, shotId, layer.id);
                  if (newId) onSelectLayer(newId);
                }}
                className="rounded p-0.5 text-muted-foreground/40 hover:text-teal"
                aria-label={`Duplicate ${layer.name}`}
                title="Duplicate layer (fx & motion carry over)"
              >
                <Copy className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  removeStageLayer(sceneId, shotId, layer.id);
                  if (selected) onSelectLayer(null);
                }}
                className="rounded p-0.5 text-muted-foreground/30 hover:text-red-400"
                aria-label={`Delete ${layer.name}`}
              >
                <Trash2 className="size-3" />
              </button>
            </div>
          );
        })}
      </div>
      <p className="text-[9px] leading-relaxed text-muted-foreground/50">
        Top of list renders in front. Drag layers directly on the stage — if a layer already has
        position keyframes, dragging writes new keys at the playhead (auto-key).
      </p>
    </div>
  );
}

/* ═══════════════ Per-layer inspector (normal editing controls) ═══════════════ */

export function InspectorPanel({
  sceneId,
  shotId,
  layerId,
  fps,
}: {
  sceneId: string;
  shotId: string;
  layerId: string | null;
  fps: number;
}) {
  const { project, updateStageLayer, addLayerKeyframe, updateLayerKeyframe, removeLayerKeyframe } =
    useAnimStudio();
  const [keyFrame, setKeyFrame] = useState(0);

  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  const layer = shot?.layers.find((l) => l.id === layerId) ?? null;

  if (!layer || !shot) {
    return (
      <div className="m-3 rounded-xl border border-dashed border-border/30 py-8 text-center">
        <Box className="mx-auto size-6 text-muted-foreground/30" />
        <p className="mt-2 text-[11px] text-muted-foreground">
          Select a layer on the stage or in the Layers panel to edit its transform, blend mode and
          keyframes.
        </p>
      </div>
    );
  }

  /* AF-180: property-scoped lock — blocked properties fall back to the stored value */
  const isLocked = (prop: LayerProp) => (layer.lockedProps ?? []).includes(prop);
  const set = (updates: Partial<StageLayer>) => {
    const lp = layer.lockedProps ?? [];
    if (lp.length === 0) {
      updateStageLayer(sceneId, shotId, layer.id, updates);
      return;
    }
    const allowed = Object.fromEntries(
      Object.entries(updates).filter(([k]) => !lp.includes(k as LayerProp)),
    ) as Partial<StageLayer>;
    updateStageLayer(sceneId, shotId, layer.id, allowed);
  };

  const insertKeys = () => {
    const t = Math.max(0, Math.min(shot.duration, keyFrame / fps));
    const lp = layer.lockedProps ?? [];
    for (const { prop } of PROPS) {
      if (lp.includes(prop)) continue;
      const current =
        prop === "x"
          ? layer.x
          : prop === "y"
            ? layer.y
            : prop === "rotation"
              ? layer.rotation
              : prop === "scale"
                ? layer.scale
                : layer.opacity;
      addLayerKeyframe(sceneId, shotId, layer.id, Math.round(t * 100) / 100, prop, current);
    }
  };

  return (
    <div className="space-y-3 p-3">
      {/* Identity */}
      <input
        value={layer.name}
        onChange={(e) => set({ name: e.target.value })}
        className="w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2.5 py-1.5 text-[11px] font-bold outline-none"
        aria-label="Layer name"
      />

      {/* Transform */}
      <div className="space-y-2 rounded-xl border border-border/20 bg-surface p-2.5">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Transform
        </span>
        {PROPS.map(({ prop, label, min, max, step }) => {
          const value =
            prop === "x"
              ? layer.x
              : prop === "y"
                ? layer.y
                : prop === "rotation"
                  ? layer.rotation
                  : prop === "scale"
                    ? layer.scale
                    : layer.opacity;
          const locked = isLocked(prop);
          return (
            <div key={prop} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const lp = layer.lockedProps ?? [];
                  set({
                    lockedProps: locked ? lp.filter((p) => p !== prop) : [...lp, prop],
                  });
                }}
                className={`rounded p-0.5 ${locked ? "text-gold" : "text-muted-foreground/30 hover:text-foreground"}`}
                aria-label={`Lock ${label}`}
                title="Property lock (AF-180)"
              >
                <Lock className="size-2.5" />
              </button>
              <span className="w-16 shrink-0 text-[9px] text-muted-foreground">{label}</span>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                disabled={locked}
                onChange={(e) => set({ [prop]: Number(e.target.value) })}
                className="h-1 min-w-0 flex-1 accent-gold disabled:opacity-40"
                aria-label={label}
              />
              <span className="w-9 shrink-0 text-right text-[9px] tabular-nums text-foreground/70">
                {prop === "scale" ? value.toFixed(1) : Math.round(value)}
              </span>
              <button
                type="button"
                onClick={() =>
                  addLayerKeyframe(
                    sceneId,
                    shotId,
                    layer.id,
                    Math.round((keyFrame / fps) * 100) / 100,
                    prop,
                    value,
                  )
                }
                className="rounded p-0.5 text-muted-foreground/50 hover:text-gold"
                aria-label={`Keyframe ${label} at key frame`}
                title="Keyframe this property"
              >
                <Diamond className="size-3" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Blend + color + text */}
      <div className="space-y-2 rounded-xl border border-border/20 bg-surface p-2.5">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Appearance
        </span>
        <label className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
          Blend mode
          <select
            value={layer.blendMode}
            onChange={(e) => set({ blendMode: e.target.value })}
            className="w-32 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1 text-[10px] outline-none"
            aria-label="Blend mode"
          >
            {BLEND_MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1.5">
          <span className="text-[9px] text-muted-foreground">Color</span>
          {SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => set({ color: c })}
              className={`size-4 rounded-full border ${layer.color === c ? "border-gold ring-1 ring-gold/50" : "border-border/40"}`}
              style={{ background: c }}
              aria-label={`Color ${c}`}
            />
          ))}
        </div>
        {layer.kind === "text" && (
          <input
            value={layer.text}
            onChange={(e) => set({ text: e.target.value })}
            placeholder="Text content…"
            className="w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1 text-[10px] outline-none placeholder:text-muted-foreground/30"
            aria-label="Text content"
          />
        )}
      </div>

      {/* AF-183 align to stage (final completion) — pure layout math, one
          undoable commit per click through the existing updateStageLayer op.
          Uses the layer's declared w/h box; layers without one align centered
          on the anchor axis. Property locks (AF-180) are respected by `set`. */}
      <div className="rounded-xl border border-border/20 bg-surface p-2.5">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Align to stage
        </span>
        <div className="mt-1.5 flex items-center justify-center gap-1">
          {(
            [
              { a: "left", icon: AlignHorizontalJustifyStart, label: "Align left edge" },
              { a: "center", icon: AlignHorizontalJustifyCenter, label: "Center horizontally" },
              { a: "right", icon: AlignHorizontalJustifyEnd, label: "Align right edge" },
              { a: "top", icon: AlignVerticalJustifyStart, label: "Align top edge" },
              { a: "bottom", icon: AlignVerticalJustifyEnd, label: "Align bottom edge" },
            ] as const
          ).map(({ a, icon: Icon, label }) => (
            <button
              key={a}
              type="button"
              onClick={() => {
                const pos = alignLayer(layer, a);
                set({ x: pos.x, y: pos.y });
              }}
              className="rounded p-1 text-muted-foreground/60 hover:bg-surface-raised hover:text-gold"
              aria-label={label}
              title={`${label} (keeps x/y keyframes by writing a base value)`}
            >
              <Icon className="size-3.5" />
            </button>
          ))}
        </div>
      </div>

      {/* Keyframes */}
      <div className="space-y-2 rounded-xl border border-border/20 bg-surface p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
            Keyframes ({layer.keyframes.length})
          </span>
          <div className="flex items-center gap-1">
            <span className="text-[9px] text-muted-foreground">frame</span>
            <input
              type="number"
              min={0}
              max={Math.round(shot.duration * fps)}
              value={keyFrame}
              onChange={(e) => setKeyFrame(Math.max(0, Number(e.target.value)))}
              className="w-14 rounded border border-border/30 bg-[oklch(0.12_0.01_265)] px-1 py-0.5 text-center text-[9px] tabular-nums outline-none"
              aria-label="Key insertion frame"
            />
            <button
              type="button"
              onClick={insertKeys}
              className="rounded bg-gold/15 px-1.5 py-0.5 text-[9px] font-bold text-gold"
            >
              + all
            </button>
          </div>
        </div>
        {layer.keyframes.length === 0 && (
          <p className="text-[9px] text-muted-foreground/50">
            No keys yet. Diamond buttons above key individual properties; “+ all” keys every
            transform property at the chosen frame.
          </p>
        )}
        {[...layer.keyframes]
          .sort((a, b) => a.t - b.t)
          .map((k) => (
            <div
              key={k.id}
              className="flex items-center gap-1.5 rounded-lg border border-border/15 bg-[oklch(0.12_0.01_265)] px-2 py-1"
            >
              <Diamond className="size-2.5 shrink-0 text-gold" />
              <span className="w-14 shrink-0 text-[8px] font-bold uppercase text-foreground/70">
                {k.prop}
              </span>
              {/* Motion & timing core: ±1-frame nudge with shot-boundary clamping
                  (the op clamps + keeps order; invalid input never stores NaN). */}
              <button
                type="button"
                onClick={() =>
                  updateLayerKeyframe(sceneId, shotId, layer.id, k.id, {
                    t: Math.max(0, k.t - 1 / fps),
                  })
                }
                className="rounded px-0.5 text-[9px] text-muted-foreground/60 hover:text-gold"
                aria-label="Nudge key one frame earlier"
              >
                −
              </button>
              <input
                type="number"
                min={0}
                max={Math.round(shot.duration * fps)}
                step={1 / fps}
                value={k.t}
                onChange={(e) =>
                  updateLayerKeyframe(sceneId, shotId, layer.id, k.id, {
                    t: Math.max(0, Number(e.target.value)),
                  })
                }
                className="w-14 rounded border border-border/20 px-1 text-center text-[9px] tabular-nums outline-none"
                aria-label="Key time seconds"
              />
              <button
                type="button"
                onClick={() =>
                  updateLayerKeyframe(sceneId, shotId, layer.id, k.id, {
                    t: Math.min(shot.duration, k.t + 1 / fps),
                  })
                }
                className="rounded px-0.5 text-[9px] text-muted-foreground/60 hover:text-gold"
                aria-label="Nudge key one frame later"
              >
                +
              </button>
              <span className="text-[8px] text-muted-foreground/50">f{Math.round(k.t * fps)}</span>
              <input
                type="number"
                value={k.value}
                step={k.prop === "scale" ? 0.1 : 1}
                onChange={(e) =>
                  updateLayerKeyframe(sceneId, shotId, layer.id, k.id, {
                    value: Number(e.target.value),
                  })
                }
                className="w-14 rounded border border-border/20 px-1 text-center text-[9px] tabular-nums outline-none"
                aria-label="Key value"
              />
              <select
                value={k.ease}
                onChange={(e) =>
                  updateLayerKeyframe(sceneId, shotId, layer.id, k.id, {
                    ease: e.target.value as StageLayer["keyframes"][number]["ease"],
                  })
                }
                className="min-w-0 flex-1 rounded border border-border/20 bg-transparent px-0.5 text-[8px] outline-none"
                aria-label="Key easing"
              >
                {["linear", "ease-in-out", "ease-in", "ease-out"].map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => removeLayerKeyframe(sceneId, shotId, layer.id, k.id)}
                className="rounded p-0.5 text-muted-foreground/40 hover:text-red-400"
                aria-label="Delete keyframe"
              >
                <Trash2 className="size-2.5" />
              </button>
            </div>
          ))}
      </div>
    </div>
  );
}

/* ═══════════════ Video Studio handoff (real export) ═══════════════ */

export function VideoHandoffPanel({
  activeSceneId,
  activeShotId,
}: {
  activeSceneId?: string | null;
  activeShotId?: string | null;
} = {}) {
  const { project, saveNow } = useAnimStudio();
  const { hasAccess } = usePlan();
  /** Premium: delivering to an explicit scene/shot range is an advanced
   *  delivery convenience; whole-project delivery stays free. */
  const canRangeExport = hasAccess("premium");
  const [exports, setExports] = useState<Array<{ id: string; name: string; updatedAt: number }>>(
    [],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rangeType, setRangeType] = useState<"project" | "scene" | "shot">("project");
  const [includeAudio, setIncludeAudio] = useState(true);
  const [includeStills, setIncludeStills] = useState(true);
  /** Honest job states only: idle | working | done | failed. The handoff is
   *  deterministic local work — no rendering progress to measure, so no
   *  fake percentage is ever shown. */
  const [jobState, setJobState] = useState<"idle" | "working" | "done" | "failed">("idle");
  const [doneId, setDoneId] = useState<string | null>(null);

  const animId = project?.meta.id;

  const refresh = useMemo(
    () => () => {
      if (animId) setExports(listVideoExports(animId));
    },
    [animId],
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  /* Range + settings → REAL delivery plan (validated, ordered, honest).
     Falls back to whole-project when the selected ids are not deliverable
     or the range is premium-locked (never silently pretends). */
  const range: DeliveryRange = useMemo(() => {
    if (rangeType === "scene" && activeSceneId) return { type: "scene", sceneId: activeSceneId };
    if (rangeType === "shot" && activeSceneId && activeShotId) {
      return { type: "shot", sceneId: activeSceneId, shotId: activeShotId };
    }
    return { type: "project" };
  }, [rangeType, activeSceneId, activeShotId]);

  const plan = useMemo(() => {
    if (!project) return null;
    return planDelivery(project, range, includeAudio, project.meta.fps);
  }, [project, range, includeAudio]);

  /* Media bridge: honest preview of what the visual stills track will carry. */
  const stillsPreview = useMemo(() => {
    if (!plan || !project) return null;
    let clips = 0;
    let skipped = 0;
    for (const unit of plan.units) {
      if (shotStillSource(project, unit.sceneId, unit.shotId)) clips++;
      else skipped++;
    }
    return { clips, skipped };
  }, [plan, project]);

  const planInvalid =
    plan === null ||
    (rangeType === "scene" && range.type !== "scene") ||
    (rangeType === "shot" && range.type !== "shot");

  if (!project) return null;

  const shots = project.scenes.reduce((a, s) => a + s.shots.length, 0);
  const textLayers = project.scenes.reduce(
    (a, s) =>
      a + s.shots.reduce((x, sh) => x + sh.layers.filter((l) => l.kind === "text").length, 0),
    0,
  );

  const doExport = () => {
    if (!plan || planInvalid) return;
    setBusy(true);
    setError(null);
    setJobState("working");
    try {
      saveNow();
      const id = exportToVideoStudio(project, { range, includeAudio, includeStills });
      setDoneId(id);
      setJobState("done");
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Handoff failed — storage may be full.");
      setJobState("failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2.5 p-3">
      <div className="rounded-xl border border-border/20 bg-surface p-2.5">
        <div className="flex items-center gap-2">
          <Send className="size-4 text-teal" />
          <span className="text-[11px] font-bold">Send to Video Studio</span>
        </div>
        <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
          Creates a real Video Studio project from this animation: scene markers, action beats and
          text layers as editable text clips with preserved keyframes. It opens like any other
          project in the editor with the full normal toolset — final encoding (WebM/MP4 via
          MediaRecorder) happens there, in the existing video pipeline.
        </p>

        {/* ── Delivery range ── */}
        <div className="mt-2 space-y-1.5 rounded-lg border border-border/20 bg-surface-raised/40 p-2">
          <span className="text-[8px] font-bold uppercase tracking-wider text-muted-foreground/60">
            Deliver
          </span>
          <div className="flex gap-1">
            {(["project", "scene", "shot"] as const).map((rt) => {
              const needsPremium = rt !== "project";
              const blocked = needsPremium && !canRangeExport;
              return (
                <button
                  key={rt}
                  type="button"
                  onClick={() => setRangeType(rt)}
                  disabled={busy}
                  className={`flex-1 rounded-md border py-1 text-[9px] font-semibold capitalize ${rangeType === rt ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 text-muted-foreground/60"}`}
                  title={blocked ? "Scene/shot range — Premium" : undefined}
                >
                  {rt}
                  {blocked ? " 🔒" : undefined}
                </button>
              );
            })}
          </div>
          {rangeType !== "project" && !canRangeExport && (
            <p className="text-[8px] text-amber-300/80">
              Scene/shot range delivery needs Premium — whole-project delivery is free.
            </p>
          )}
          {rangeType !== "project" && canRangeExport && (
            <>
              <p className="text-[9px] text-muted-foreground/70">
                Uses the {rangeType === "scene" ? "scene" : "shot"} currently open in the workspace
                (from the episode outline or timeline strip).
              </p>
              <p className="text-[9px] text-muted-foreground/70">
                Select it from Scene view first if the field looks wrong.
              </p>
            </>
          )}
          {planInvalid && rangeType !== "project" && (
            <p className="flex items-start gap-1 text-[8px] leading-relaxed text-amber-300/80">
              <AlertTriangle className="mt-0.5 size-3 shrink-0" />
              The selected {rangeType} is empty or no longer exists — delivery falls back to the
              whole project.
            </p>
          )}
        </div>

        {/* ── Audio inclusion ── */}
        <label className="mt-2 flex items-center gap-2 text-[10px] text-muted-foreground">
          <input
            type="checkbox"
            checked={includeAudio}
            onChange={(e) => setIncludeAudio(e.target.checked)}
            disabled={busy}
            className="size-3 accent-[oklch(0.82_0.16_72)]"
          />
          Include audio cues that have a real audio asset
          {plan && plan.audioSkippedNoAsset > 0 && (
            <span className="text-amber-300/80">
              ({plan.audioSkippedNoAsset} skipped — no asset)
            </span>
          )}
        </label>
        <p className="mt-0.5 text-[8px] text-muted-foreground/50">
          Cue volume, fades, mute and solo travel with the clips and are applied by Video Studio
          playback. No silent placeholder audio is ever generated.
        </p>

        {/* ── Media bridge: real visual content ── */}
        <label className="mt-2 flex items-center gap-2 text-[10px] text-muted-foreground">
          <input
            type="checkbox"
            checked={includeStills}
            onChange={(e) => setIncludeStills(e.target.checked)}
            disabled={busy}
            className="size-3 accent-[oklch(0.82_0.16_72)]"
          />
          Include shot imagery (drawing cels / placed assets as real image clips)
        </label>
        <p className="mt-0.5 text-[8px] text-muted-foreground/50">
          Stills are the project's actual image data on the editor's image-clip track — not rendered
          frames. Shots without imagery are skipped and counted, never faked.
        </p>

        {/* ── Real delivery summary (no estimates) ── */}
        {plan && (
          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 rounded-lg border border-border/20 bg-surface-raised/40 p-2 text-[9px] tabular-nums text-muted-foreground/80">
            <span>
              {
                plan.units.filter((u, i, arr) => i === 0 || arr[i - 1]!.sceneId !== u.sceneId)
                  .length
              }{" "}
              scenes · {plan.units.length} shots
            </span>
            <span>{plan.durationSec.toFixed(1)}s total</span>
            <span>
              {plan.frameCount} frames @ {project.meta.fps} fps
            </span>
            <span>{project.meta.aspect} (project aspect)</span>
            <span>
              audio:{" "}
              {includeAudio
                ? `${plan.audioDelivered} cue${plan.audioDelivered === 1 ? "" : "s"}`
                : "excluded"}
            </span>
            <span>format: editable video project</span>
            {stillsPreview && (
              <>
                <span>
                  stills:{" "}
                  {includeStills
                    ? `${stillsPreview.clips} clip${stillsPreview.clips === 1 ? "" : "s"}`
                    : "excluded"}
                </span>
                <span>
                  {stillsPreview.skipped > 0
                    ? `${stillsPreview.skipped} shot${stillsPreview.skipped === 1 ? "" : "s"} without imagery (no placeholder will be made)`
                    : "every shot has real imagery"}
                </span>
              </>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={doExport}
          disabled={busy || shots === 0 || planInvalid}
          className="vz-btn-gold mt-2.5 w-full py-2 text-[11px] disabled:opacity-40"
        >
          <Send className="mr-1 inline size-3.5" />
          {jobState === "working" ? "Preparing…" : "Export to Video Studio"}
        </button>
        {shots === 0 && (
          <p className="mt-1 text-[9px] text-amber-300/80">
            Add at least one shot before exporting.
          </p>
        )}
        {jobState === "done" && doneId && (
          <p className="mt-1 text-[9px] text-teal">
            Delivered — a real Video Studio project was created. Open it below to edit and encode.
          </p>
        )}
        {jobState === "failed" && error && (
          <p className="mt-1 flex items-start gap-1 text-[9px] text-red-400">
            <AlertTriangle className="mt-0.5 size-3 shrink-0" />
            {error}
          </p>
        )}
      </div>

      {exports.length > 0 && (
        <div className="space-y-1">
          <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
            Exports ({exports.length})
          </span>
          {exports
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .map((x) => (
              <Link
                key={x.id}
                to="/edit"
                className="flex items-center gap-2 rounded-lg border border-border/20 bg-surface px-2.5 py-1.5 hover:border-teal/40"
              >
                <Film className="size-3.5 shrink-0 text-teal" />
                <span className="min-w-0 flex-1 truncate text-[10px] font-semibold">{x.name}</span>
                <span className="shrink-0 text-[8px] tabular-nums text-muted-foreground/50">
                  {new Date(x.updatedAt).toLocaleTimeString()}
                </span>
                <ExternalLink className="size-3 shrink-0 text-muted-foreground/50" />
              </Link>
            ))}
          <p className="text-[9px] text-muted-foreground/50">
            Open in the editor (Projects → open) to continue with the full video toolset.
          </p>
        </div>
      )}
    </div>
  );
}
