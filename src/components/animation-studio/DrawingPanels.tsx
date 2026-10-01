/**
 * Vorzeliqzy Animation Studio — Frame-by-Frame Drawing Engine
 * ───────────────────────────────────────────────────────────
 * Batch 1 (#1-#5): raster cel drawing on <canvas> with a real brush engine
 * (size/opacity/softness/spacing/pressure), pointer stabilization, onion
 * skin, frame management and playback preview. State lives on the shot
 * (DrawingDoc) through the existing AnimStudio context ops; brush presets
 * persist via the existing usePersistedState architecture. No new store,
 * no new persistence system, no new timeline.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Play,
  Pause,
  Copy,
  Trash2,
  Plus,
  Ghost,
  Hand,
  Save,
  ChevronLeft,
  ChevronRight,
  Brush,
  FlipHorizontal2,
  Eraser,
  PaintBucket,
  SquareDashedMousePointer,
  Pipette,
  Crop,
  Ruler,
  Scissors,
  ClipboardPaste,
  MousePointer,
} from "lucide-react";
import { useAnimStudio } from "@/lib/animation-studio/context";
import { usePlan } from "@/lib/entitlements";
import { useBrushStore, pressureRadius } from "@/lib/animation-studio/brush";
import {
  applyColorKeyToDataUrl,
  defaultColorKey,
  DEFAULT_BRUSH_PRESETS,
  DEFAULT_ONION_TINTS,
  onionTintFilters,
  type AnimShot,
  type ColorKeyConfig,
  type RGBAColor,
  parseRgba,
  mixRgba,
  floodFillRegion,
  fillRegion,
  fillGradientRegion,
  fillRadialGradientRegion,
  regionBounds,
  transformRegionToBuffer,
  clientToCel,
  celToClientPct,
  type RasterSelection,
  type TransformParams,
} from "@/lib/animation-studio/types";

const CANVAS_W = 960;
const CANVAS_H = 540;
const MAX_FRAMES = 240;

/* ─── Batch 6 — drawing tool model (pure UI state; pixels persist, tools don't) ─── */

type DrawTool = "brush" | "eraser" | "fill" | "select" | "gradient" | "transform";
type SelMode = "rect" | "flood";

/** Which drag interaction the pointer is currently performing on the canvas. */
type DragKind =
  | { kind: "paint" }
  | { kind: "erase" }
  | { kind: "selRect"; anchor: { x: number; y: number } }
  | { kind: "grad"; anchor: { x: number; y: number } }
  | {
      kind: "transform";
      start: TransformParams;
      grabX: number;
      grabY: number;
      mode: "move" | "scale" | "rotate";
      baseAngle: number;
      baseDist: number;
    }
  | { kind: "guide"; id: string };

/** Batch 6 (D): a guide line in cel pixel space (transient workspace state). */
interface GuideLine {
  id: string;
  orient: "h" | "v";
  value: number;
  color: string;
}

const NULL_SELECTION: RasterSelection | null = null;

/** Clamp a value into [lo,hi]. */
const clampNum = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Standalone brush-preset manager (registry id `brush_presets`) —
 * same preset library as the drawing panel, no separate state. */
export function BrushPresetsPanel() {
  const brushStore = useBrushStore();
  const { brush, setBrush, presets, savePreset, renamePreset, deletePreset, applyPreset } =
    brushStore;
  const [presetName, setPresetName] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);

  return (
    <div className="space-y-2.5 p-3">
      <div className="flex items-center gap-2">
        <Ghost className="size-3.5 text-gold" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Custom brush presets
        </span>
        <span className="ml-auto text-[9px] text-muted-foreground/50">{presets.length} saved</span>
      </div>
      <div className="space-y-1.5">
        {presets.map((p) => (
          <div key={p.id} className="flex items-center gap-1.5">
            {renamingId === p.id ? (
              <input
                autoFocus
                defaultValue={p.name}
                onBlur={(e) => {
                  renamePreset(p.id, e.target.value);
                  setRenamingId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    renamePreset(p.id, (e.target as HTMLInputElement).value);
                    setRenamingId(null);
                  }
                }}
                className="min-w-0 flex-1 rounded border border-gold/40 bg-surface px-1.5 py-0.5 text-[10px] outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => applyPreset(p)}
                className={`min-w-0 flex-1 truncate rounded-lg border px-2 py-1 text-left text-[10px] font-semibold ${brush.size === p.size && brush.opacity === p.opacity ? "border-gold/50 bg-gold/10 text-gold" : "border-border/30 bg-surface-raised hover:border-gold/40"}`}
                title="Apply preset"
              >
                <span
                  className="mr-1.5 inline-block size-2.5 rounded-full align-middle"
                  style={{ background: p.color }}
                />
                {p.name}
                <span className="ml-1.5 text-[8px] font-normal text-muted-foreground/60">
                  {p.size}px · {p.opacity}% · soft {p.softness}%
                </span>
                {p.builtin && (
                  <span className="ml-1 text-[8px] text-muted-foreground/40">built-in</span>
                )}
              </button>
            )}
            {!p.builtin && renamingId !== p.id && (
              <>
                <button
                  type="button"
                  onClick={() => setRenamingId(p.id)}
                  className="rounded p-1 text-[9px] text-muted-foreground/50 hover:text-gold"
                  aria-label={`Rename ${p.name}`}
                >
                  Aa
                </button>
                <button
                  type="button"
                  onClick={() => deletePreset(p.id)}
                  className="rounded p-1 text-muted-foreground/50 hover:text-red-400"
                  aria-label={`Delete ${p.name}`}
                >
                  <Trash2 className="size-3" />
                </button>
              </>
            )}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-1.5">
        <input
          value={presetName}
          onChange={(e) => setPresetName(e.target.value)}
          placeholder="Preset name"
          className="min-w-0 flex-1 rounded-lg border border-border/30 bg-surface px-2 py-1 text-[10px] outline-none placeholder:text-muted-foreground/30"
        />
        <button
          type="button"
          onClick={() => {
            savePreset(presetName, brush);
            setPresetName("");
          }}
          className="flex items-center gap-1 rounded-lg bg-forge px-2 py-1 text-[9px] font-bold text-primary-foreground"
        >
          <Save className="size-3" /> Save current brush
        </button>
      </div>
      <p className="px-1 text-[8px] text-muted-foreground/40">
        Current brush: {brush.size}px / {brush.opacity}% / soft {brush.softness}% / spacing{" "}
        {brush.spacing}%. Presets persist per user via the app's standard preference storage.
      </p>
    </div>
  );
}

/** AF-009/010: green-screen color key applied to this shot's cels (premium). */
function ColorKeySection({
  sceneId,
  shotId,
  shot,
}: {
  sceneId: string;
  shotId: string;
  shot: AnimShot | null | undefined;
}) {
  const { updateDrawingDoc, setDrawingFrame } = useAnimStudio();
  const { hasAccess } = usePlan();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!shot) return null;
  const can = hasAccess("premium");
  const key = shot.drawing.colorKey ?? defaultColorKey();
  const patch = (u: Partial<ColorKeyConfig>) =>
    updateDrawingDoc(sceneId, shotId, { colorKey: { ...key, ...u } });

  /** Bake transparency into every cel (one undoable commit per cel). */
  const applyKey = async () => {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    const canvas = document.createElement("canvas");
    let done = 0;
    let failed = 0;
    for (const f of shot.drawing.frames) {
      try {
        const out = await applyColorKeyToDataUrl(f.dataUrl, key, canvas);
        setDrawingFrame(sceneId, shotId, f.frame, out);
        done++;
      } catch {
        failed++;
      }
    }
    setBusy(false);
    setMsg(
      failed === 0
        ? `Keyed ${done} cel${done === 1 ? "" : "s"}.`
        : `Keyed ${done}, failed ${failed}.`,
    );
  };

  return (
    <div className="rounded-xl border border-border/20 bg-surface p-2.5">
      <div className="flex items-center gap-2">
        <Eraser className={`size-3.5 ${key.enabled ? "text-teal" : "text-muted-foreground/40"}`} />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Color key
        </span>
        <button
          type="button"
          disabled={!can}
          onClick={() => patch({ enabled: !key.enabled })}
          title={can ? "Live-keys matching pixels on the stage" : "Color key requires Premium"}
          className={`ml-auto rounded-full px-2 py-0.5 text-[9px] font-bold disabled:opacity-40 ${
            key.enabled ? "bg-teal/15 text-teal" : "bg-surface-raised text-muted-foreground"
          }`}
        >
          {key.enabled ? "On" : "Off"}
        </button>
      </div>
      {key.enabled && (
        <>
          <div className="mt-2 flex items-center gap-1.5">
            <span className="w-16 shrink-0 text-[9px] text-muted-foreground">Key color</span>
            <input
              type="color"
              value={key.color}
              onChange={(e) => patch({ color: e.target.value })}
              className="size-5 shrink-0 cursor-pointer rounded border border-border/30 bg-transparent"
              aria-label="Key color"
            />
            <button
              type="button"
              onClick={() => patch({ color: "#00b140" })}
              className="rounded border border-border/30 px-1.5 py-0.5 text-[8px] font-semibold text-muted-foreground"
            >
              green
            </button>
            <button
              type="button"
              onClick={() => patch({ color: "#0047bb" })}
              className="rounded border border-border/30 px-1.5 py-0.5 text-[8px] font-semibold text-muted-foreground"
            >
              blue
            </button>
          </div>
          <label className="mt-1.5 block text-[9px] font-semibold text-muted-foreground">
            Tolerance: {key.tolerance}
            <input
              type="range"
              min={0}
              max={100}
              value={key.tolerance}
              onChange={(e) => patch({ tolerance: Number(e.target.value) })}
              className="mt-1 w-full accent-teal"
            />
          </label>
          <label className="block text-[9px] font-semibold text-muted-foreground">
            Softness: {key.softness}
            <input
              type="range"
              min={0}
              max={100}
              value={key.softness}
              onChange={(e) => patch({ softness: Number(e.target.value) })}
              className="mt-1 w-full accent-teal"
            />
          </label>
          <label className="block text-[9px] font-semibold text-muted-foreground">
            Spill suppression: {key.spill}
            <input
              type="range"
              min={0}
              max={100}
              value={key.spill}
              onChange={(e) => patch({ spill: Number(e.target.value) })}
              className="mt-1 w-full accent-teal"
            />
          </label>
          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              disabled={busy || shot.drawing.frames.length === 0}
              onClick={applyKey}
              className="vz-btn-gold px-2 py-1 text-[9px] disabled:opacity-40"
            >
              {busy ? "keying…" : `key all cels (${shot.drawing.frames.length})`}
            </button>
            {msg && <span className="text-[8px] font-semibold text-teal">{msg}</span>}
          </div>
          <p className="mt-1 text-[8px] leading-tight text-muted-foreground/50">
            Baking makes key-colored pixels transparent (undoable per cel). While on, the stage also
            live-keys matching pixels on every layer.
          </p>
        </>
      )}
    </div>
  );
}

export function DrawingPanel({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const {
    project,
    setDrawingFrame,
    removeDrawingFrame,
    moveDrawingFrame,
    updateDrawingDoc,
    holdDrawingFrame,
  } = useAnimStudio();
  const brushStore = useBrushStore();
  const { brush, setBrush, presets, savePreset, renamePreset, deletePreset, applyPreset } =
    brushStore;

  const scene = project?.scenes.find((s) => s.id === sceneId);
  const shot = scene?.shots.find((sh) => sh.id === shotId);
  const fps = project?.meta.fps ?? 24;
  const totalFrames = useMemo(
    () => Math.max(1, Math.round((shot?.duration ?? 4) * fps)),
    [shot?.duration, fps],
  );

  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [holdCount, setHoldCount] = useState(2); // AF-186 frames to hold
  const [showPresets, setShowPresets] = useState(false);
  const [presetName, setPresetName] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number; p: number } | null>(null);
  /** Smoothed pointer for stabilization (EMA in canvas space). */
  const smoothRef = useRef<{ x: number; y: number; p: number } | null>(null);
  const accRef = useRef(0);
  const dirtyRef = useRef(false);
  /** Batch 6: which non-paint interaction the current drag performs. */
  const dragRef = useRef<DragKind | null>(null);
  /** Batch 6: real pointer pressure (0 = mouse fallback → shape constant). */
  const pressureRef = useRef<number | null>(null);
  /** Batch 6: live drag outlines (rect select / gradient line / transform box). */
  const [dragOutline, setDragOutline] = useState<
    | { kind: "selRect"; x0: number; y0: number; x1: number; y1: number }
    | { kind: "grad"; x0: number; y0: number; x1: number; y1: number }
    | { kind: "transform"; x0: number; y0: number; x1: number; y1: number }
    | null
  >(null);
  /** Batch 6: one-shot status line per action (honest feedback, no fake state). */
  const [toolMsg, setToolMsg] = useState<string | null>(null);
  /** Batch 6: clipboard of selected pixels (session-only, by design). */
  const clipRef = useRef<{ w: number; h: number; pixels: Uint8ClampedArray } | null>(null);
  /** Batch 6: decoded current cel image for the eyedropper sampler. */
  const curImageRef = useRef<HTMLImageElement | null>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const onion = shot?.drawing.onion ?? { enabled: false, range: 1, opacity: 35 };
  const symmetry = shot?.drawing.symmetry ?? false;
  const stabilization = shot?.drawing.stabilization ?? 45;
  const frames = useMemo(() => shot?.drawing.frames ?? [], [shot?.drawing.frames]);
  const frameAt = (f: number) => frames.find((x) => x.frame === f) ?? null;

  /* ─── Batch 6: drawing tool state (pixel ops flow through the same commit funnel) ─── */
  const [tool, setTool] = useState<DrawTool>("brush");
  const [selMode, setSelMode] = useState<SelMode>("rect");
  const [fillTolerance, setFillTolerance] = useState(24);
  const [fillColor, setFillColor] = useState("#d9a441");
  const gradToRef = useRef<string>("#7d5bd6");
  const [gradKind, setGradKind] = useState<"linear" | "radial">("linear");
  const gradKindRef = useRef(gradKind);
  useEffect(() => {
    gradKindRef.current = gradKind;
  }, [gradKind]);
  const [showGuides, setShowGuides] = useState(false);
  const [showAxes, setShowAxes] = useState(false);
  const [rulersOn, setRulersOn] = useState(false);
  const [guideSnapOn, setGuideSnapOn] = useState(false);
  /** Batch 6 (D): guide lines (workspace state — never written into project data). */
  const [guides, setGuides] = useState<GuideLine[]>([]);
  const [coord, setCoord] = useState<{ x: number; y: number } | null>(null);
  const [cursorPx, setCursorPx] = useState<{ x: number; y: number } | null>(null);
  const [cursorCol, setCursorCol] = useState<string | null>(null);
  /** Batch 6: the raster selection is project data on the DrawingDoc —
      frame-scoped, persisted + undoable through updateDrawingDoc. */
  const storedSel = shot?.drawing.selection ?? NULL_SELECTION;
  /** Ref mirrors so pointer handlers read current values without re-binding. */
  const storedSelRef = useRef(storedSel);
  const fillColorRef = useRef(fillColor);
  const cursorPxRef = useRef(cursorPx);
  const lastOutlineRef = useRef(dragOutline);
  useEffect(() => {
    storedSelRef.current = storedSel;
    fillColorRef.current = fillColor;
    cursorPxRef.current = cursorPx;
    lastOutlineRef.current = dragOutline;
  });
  /** Refs for handlers (kept stable; see stroke-funnel comment above). */
  const updateDrawingDocRef = useRef(updateDrawingDoc);
  const setDrawingFrameRef = useRef(setDrawingFrame);
  const sceneIdRef = useRef(sceneId);
  const shotIdRef = useRef(shotId);
  const frameRef = useRef(frame);
  useEffect(() => {
    updateDrawingDocRef.current = updateDrawingDoc;
    setDrawingFrameRef.current = setDrawingFrame;
    sceneIdRef.current = sceneId;
    shotIdRef.current = shotId;
    frameRef.current = frame;
  });
  const setSel = useCallback((sel: RasterSelection | null) => {
    // exactOptionalPropertyTypes: explicit undefined removes the optional
    // key (same pattern as the AF-179 gradient-off path).
    updateDrawingDocRef.current(sceneIdRef.current, shotIdRef.current, {
      selection: sel ?? undefined,
    });
    setSelShape(null);
  }, []);
  const [selShape, setSelShape] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);
  const [tf, setTf] = useState({ dx: 0, dy: 0, scaleX: 1, scaleY: 1, rotation: 0 });
  const tfRef = useRef(tf);
  useEffect(() => {
    tfRef.current = tf;
  }, [tf]);
  const [tfPivot, setTfPivot] = useState<{ x: number; y: number } | null>(null);
  const tfPivotRef = useRef(tfPivot);
  useEffect(() => {
    tfPivotRef.current = tfPivot;
  }, [tfPivot]);

  /* ── AF-186 frame holds: which later frames copy this cel verbatim ── */
  const holdRuns = useMemo(() => {
    const m = new Map<number, number>();
    for (const f of frames) {
      let n = 0;
      let g = f.frame + 1;
      while (
        frames.some((x) => x.frame === g) &&
        frames.find((x) => x.frame === g)!.dataUrl === f.dataUrl
      ) {
        n++;
        g++;
      }
      if (n > 0) m.set(f.frame, n);
    }
    return m;
  }, [frames]);

  /* ── Playback (rAF; one commit at stop, not per frame) ── */
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const step = (now: number) => {
      acc += (now - last) / 1000;
      last = now;
      const stepT = 1 / fps;
      while (acc >= stepT) {
        acc -= stepT;
        setFrame((f) => (f + 1) % totalFrames);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, fps, totalFrames]);

  /* ── Rendering: onion ghosts under the live cel ── */
  const repaint = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    if (onion.enabled) {
      const tints = onionTintFilters(onion);
      for (let d = 1; d <= onion.range; d++) {
        for (const dir of [-1, 1] as const) {
          const gf = frame + dir * d;
          if (gf < 0 || gf >= totalFrames) continue;
          const cel = frameAt(gf);
          if (!cel) continue;
          const img = new Image();
          img.onload = () => {
            ctx.save();
            ctx.globalAlpha = (onion.opacity / 100) * (1 - (d - 1) / (onion.range + 1)) * 0.9;
            ctx.filter = dir === -1 ? tints.past : tints.future;
            ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
            ctx.restore();
          };
          img.src = cel.dataUrl;
        }
      }
    }
    const cur = frameAt(frame);
    if (cur) {
      const img = new Image();
      // Batch 6: keep the decoded cel for the eyedropper sampler.
      img.onload = () => {
        ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
        curImageRef.current = img;
      };
      img.src = cur.dataUrl;
    } else {
      curImageRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    frame,
    onion.enabled,
    onion.range,
    onion.opacity,
    onion.tintPast,
    onion.tintFuture,
    totalFrames,
    frames,
  ]);

  useEffect(() => {
    repaint();
  }, [repaint]);

  /* ── Brush stamping ── */
  /* AF-176: mirror switch read through a ref so the single stamp funnel stays
     stable across re-renders; every stamp (down + spaced moves) mirrors once. */
  const symmetryRef = useRef(symmetry);
  useEffect(() => {
    symmetryRef.current = symmetry;
  }, [symmetry]);

  const stamp = useCallback(
    (ctx: CanvasRenderingContext2D, x: number, y: number, pressure: number, erase = false) => {
      const mirror = symmetryRef.current;
      // Batch 6: single-source pressure→radius mapping (mouse = null → full size).
      const r = pressureRadius(
        brush.size,
        pressureRef.current ?? (pressure > 0 && pressure !== 0.5 ? pressure : null),
        brush.pressure,
      );
      const paint = (cx2: number) => {
        ctx.save();
        if (erase) ctx.globalCompositeOperation = "destination-out";
        ctx.globalAlpha = brush.opacity / 100;
        if (!erase && brush.softness > 0) {
          const g = ctx.createRadialGradient(cx2, y, r * (1 - brush.softness / 100), cx2, y, r);
          g.addColorStop(0, brush.color);
          g.addColorStop(1, "transparent");
          ctx.fillStyle = g;
        } else {
          ctx.fillStyle = erase ? "rgb(0 0 0)" : brush.color;
        }
        ctx.beginPath();
        ctx.arc(cx2, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      paint(x);
      if (mirror) paint(CANVAS_W - x);
    },
    [brush, symmetryRef],
  );

  const toCanvas = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    // The ONE authoritative mapping (client→cel, zoom/pan-proof by rect).
    const p = clientToCel(e.clientX, e.clientY, rect, CANVAS_W, CANVAS_H);
    // Real PointerEvent.pressure only — never simulated (audit kept).
    pressureRef.current = e.pressure > 0 ? e.pressure : null;
    // Rulers (D): honest live coordinate readout via the same mapping.
    setCoord({ x: p.x, y: p.y });
    // Guide snap: quantize the *raw* pointer (no smoothing) for new anchors.
    if (guideSnapOn) {
      return { x: Math.round(p.x / 20) * 20, y: Math.round(p.y / 20) * 20, p: pressure() };
    }
    return { x: p.x, y: p.y, p: pressure() };
  };

  const pressure = () => pressureRef.current ?? 0.5;

  /* ─── Batch 6: pixel operations — every mutation lands in setDrawingFrame
      (the same commit → autosave → undo funnel strokes use). Selection ops
      go through updateDrawingDoc; nothing here touches a second store. ─── */

  /** Commit a mutated offscreen canvas as the current cel (one undo step). */
  const commitImage = (canvas: HTMLCanvasElement) => {
    setDrawingFrameRef.current(
      sceneIdRef.current,
      shotIdRef.current,
      frameRef.current,
      canvas.toDataURL("image/png"),
    );
  };

  /** Load the current cel into an offscreen canvas and run `fn` on its pixels. */
  const withCel = (fn: (ctx: CanvasRenderingContext2D, imageData: ImageData) => void) => {
    const canvas = document.createElement("canvas");
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const run = () => fn(ctx, ctx.getImageData(0, 0, CANVAS_W, CANVAS_H));
    const cur = frameAt(frameRef.current);
    if (!cur) {
      run();
      return;
    }
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
      run();
    };
    img.onerror = run;
    img.src = cur.dataUrl;
  };

  /** Build a pixel mask from the frame-scoped selection (null = whole cel). */
  const maskFromSel = (sel: RasterSelection | null | undefined): Uint8Array | null => {
    if (!sel || sel.frame !== frameRef.current || sel.indices.length === 0) return null;
    const m = new Uint8Array(CANVAS_W * CANVAS_H);
    for (const idx of sel.indices) if (idx >= 0 && idx < m.length) m[idx] = 1;
    return m;
  };

  const maskRegion = (mask: Uint8Array | null): Set<number> => {
    if (!mask) {
      const all = new Set<number>();
      for (let i = 0; i < CANVAS_W * CANVAS_H; i++) all.add(i);
      return all;
    }
    const s = new Set<number>();
    for (let i = 0; i < mask.length; i++) if (mask[i]) s.add(i);
    return s;
  };

  /** C. Linear gradient along a drag axis: t = projection length / axis length. */
  const fillLinearGradientProjected = (
    data: Uint8ClampedArray,
    region: Set<number>,
    width: number,
    from: RGBAColor,
    to: RGBAColor,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1) {
      fillRegion(data, region, from);
      return;
    }
    for (const idx of region) {
      const px = idx % width;
      const py = (idx - px) / width;
      const t = clampNum(((px - x0) * dx + (py - y0) * dy) / len2, 0, 1);
      const c = mixRgba(from, to, t);
      const i = idx * 4;
      data[i] = c.r;
      data[i + 1] = c.g;
      data[i + 2] = c.b;
      data[i + 3] = c.a;
    }
  };

  /** A. Raster flood fill — iterative scanline, tolerance + selection-aware. */
  const fillAt = (x: number, y: number, colorCss: string, tolerance: number) => {
    if (toolMsg) setToolMsg(null);
    withCel((ctx, imageData) => {
      const mask = maskFromSel(storedSelRef.current);
      const region = floodFillRegion(
        imageData.data,
        CANVAS_W,
        CANVAS_H,
        x,
        y,
        (tolerance / 100) * 441.67,
        mask,
      );
      if (region.size === 0) {
        setToolMsg("fill: seed out of bounds or blocked by the selection");
        return;
      }
      fillRegion(imageData.data, region, parseRgba(colorCss));
      ctx.putImageData(imageData, 0, 0);
      commitImage(ctx.canvas);
      setToolMsg(`filled ${region.size.toLocaleString()} px (tolerance ${tolerance})`);
    });
  };

  /** B. Color-match (magic wand) selection — same engine as fill. */
  const floodSelectAt = (x: number, y: number) => {
    withCel((_ctx, imageData) => {
      const region = floodFillRegion(
        imageData.data,
        CANVAS_W,
        CANVAS_H,
        x,
        y,
        (fillTolerance / 100) * 441.67,
        null,
      );
      if (region.size === 0) {
        setToolMsg("select: seed out of bounds");
        return;
      }
      const indices = [...region].sort((a, b) => a - b);
      setSel({ frame: frameRef.current, indices, kind: "flood" });
      setToolMsg(`selected ${indices.length.toLocaleString()} px (color match)`);
    });
  };

  /** B. Rectangular selection — pure geometry, no pixel read needed. */
  const commitRectSelection = (x0: number, y0: number, x1: number, y1: number) => {
    const minX = clampNum(Math.floor(Math.min(x0, x1)), 0, CANVAS_W - 1);
    const maxX = clampNum(Math.floor(Math.max(x0, x1)), 0, CANVAS_W - 1);
    const minY = clampNum(Math.floor(Math.min(y0, y1)), 0, CANVAS_H - 1);
    const maxY = clampNum(Math.floor(Math.max(y0, y1)), 0, CANVAS_H - 1);
    if (maxX <= minX || maxY <= minY) {
      setSel(null);
      return;
    }
    const indices: number[] = [];
    for (let y = minY; y <= maxY; y++) {
      const row = y * CANVAS_W;
      for (let x = minX; x <= maxX; x++) indices.push(row + x);
    }
    setSel({ frame: frameRef.current, indices, kind: "rect" });
    const count = (maxX - minX + 1) * (maxY - minY + 1);
    setToolMsg(`selected ${count.toLocaleString()} px`);
  };

  /** C. Honest raster gradient fill (stop-pair along the drag axis). */
  const applyGradientStroke = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    kind: "linear" | "radial",
  ) => {
    withCel((ctx, imageData) => {
      const mask = maskFromSel(storedSelRef.current);
      const region = maskRegion(mask);
      if (region.size === 0) {
        setToolMsg("gradient: the selection on this frame is empty");
        return;
      }
      const from = parseRgba(fillColorRef.current);
      const to = parseRgba(gradToRef.current);
      if (kind === "linear") {
        fillLinearGradientProjected(imageData.data, region, CANVAS_W, from, to, x0, y0, x1, y1);
      } else {
        fillRadialGradientRegion(
          imageData.data,
          region,
          CANVAS_W,
          from,
          to,
          x0,
          y0,
          Math.hypot(x1 - x0, y1 - y0),
        );
      }
      ctx.putImageData(imageData, 0, 0);
      commitImage(ctx.canvas);
      setToolMsg(`gradient (${kind}) over ${region.size.toLocaleString()} px`);
    });
  };

  /** E. Free transform — begin a drag on the selection bounds. */
  const startTransformDrag = (x: number, y: number, mode: "move" | "scale" | "rotate") => {
    const sel = storedSelRef.current;
    if (!sel || sel.frame !== frameRef.current || sel.indices.length === 0) {
      setToolMsg("transform: create a selection first (rect or color-match)");
      return;
    }
    if (!frameAt(frameRef.current)) {
      setToolMsg("transform: this frame has no pixels yet");
      return;
    }
    const b = regionBounds(new Set(sel.indices), CANVAS_W);
    if (!b) return;
    const pivot = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
    // Chain gestures: if a transform is already pending on this selection,
    // continue from it instead of silently discarding the pending values.
    const pending = tfPivotRef.current ? tfRef.current : null;
    const start: TransformParams = {
      dx: pending?.dx ?? 0,
      dy: pending?.dy ?? 0,
      scaleX: pending?.scaleX ?? 1,
      scaleY: pending?.scaleY ?? 1,
      rotation: pending?.rotation ?? 0,
      pivotX: pivot.x,
      pivotY: pivot.y,
    };
    setTfPivot(pivot);
    if (!pending) setTf({ dx: 0, dy: 0, scaleX: 1, scaleY: 1, rotation: 0 });
    dragRef.current = {
      kind: "transform",
      start,
      grabX: x,
      grabY: y,
      mode,
      baseAngle: (Math.atan2(y - pivot.y, x - pivot.x) * 180) / Math.PI,
      baseDist: Math.max(4, Math.hypot(x - pivot.x, y - pivot.y)),
    };
    setDragOutline({ kind: "transform", x0: b.minX, y0: b.minY, x1: b.maxX, y1: b.maxY });
  };

  const moveTransformDrag = (x: number, y: number) => {
    const drag = dragRef.current;
    if (!drag || drag.kind !== "transform") return;
    if (drag.mode === "move") {
      setTf((t) => ({
        ...t,
        dx: clampNum(drag.start.dx + (x - drag.grabX), -CANVAS_W, CANVAS_W),
        dy: clampNum(drag.start.dy + (y - drag.grabY), -CANVAS_H, CANVAS_H),
      }));
    } else if (drag.mode === "scale") {
      const p = tfPivotRef.current ?? { x: drag.start.pivotX, y: drag.start.pivotY };
      const s = clampNum(
        drag.start.scaleX * (Math.hypot(x - p.x, y - p.y) / drag.baseDist),
        0.05,
        8,
      );
      setTf((t) => ({ ...t, dx: 0, dy: 0, scaleX: s, scaleY: s }));
    } else {
      const p = tfPivotRef.current ?? { x: drag.start.pivotX, y: drag.start.pivotY };
      const ang = (Math.atan2(y - p.y, x - p.x) * 180) / Math.PI;
      const r = clampNum(drag.start.rotation + (ang - drag.baseAngle), -180, 180);
      setTf((t) => ({ ...t, dx: 0, dy: 0, rotation: r }));
    }
  };

  /** E. Apply the pending transform to (selected) pixels — one undo step. */
  const applyTransform = () => {
    const sel = storedSelRef.current;
    const pivot = tfPivotRef.current;
    if (!pivot) {
      setToolMsg("transform: nothing to apply (drag the selection first)");
      return;
    }
    const { dx, dy, scaleX, scaleY, rotation } = tfRef.current;
    if (dx === 0 && dy === 0 && scaleX === 1 && scaleY === 1 && rotation === 0) {
      setToolMsg("transform: no change to apply");
      return;
    }
    withCel((ctx, imageData) => {
      const src = new Uint8ClampedArray(imageData.data);
      const mask = sel && sel.frame === frameRef.current ? maskFromSel(sel) : null;
      if (mask) {
        // Move only the selected pixels: blank the source outside the mask.
        for (let i = 0; i < mask.length; i++) {
          if (!mask[i]) {
            const j = i * 4;
            src[j] = 0;
            src[j + 1] = 0;
            src[j + 2] = 0;
            src[j + 3] = 0;
          }
        }
      }
      const out = transformRegionToBuffer(src, CANVAS_W, CANVAS_H, {
        dx,
        dy,
        scaleX,
        scaleY,
        rotation,
        pivotX: pivot.x,
        pivotY: pivot.y,
      });
      if (mask) {
        // Clear the original selection area, then composite the moved pixels.
        for (let i = 0; i < mask.length; i++) {
          if (mask[i]) imageData.data[i * 4 + 3] = 0;
        }
        for (let i = 0; i < out.length; i += 4) {
          if (out[i + 3]! > 0) {
            imageData.data[i] = out[i]!;
            imageData.data[i + 1] = out[i + 1]!;
            imageData.data[i + 2] = out[i + 2]!;
            imageData.data[i + 3] = out[i + 3]!;
          }
        }
      } else {
        imageData.data.set(out);
      }
      ctx.putImageData(imageData, 0, 0);
      commitImage(ctx.canvas);
      setTf({ dx: 0, dy: 0, scaleX: 1, scaleY: 1, rotation: 0 });
      setTfPivot(null);
      setSel(null);
      setToolMsg(
        `transformed (raster, not lossless): move ${Math.round(dx)},${Math.round(dy)} · scale ${scaleX.toFixed(2)}×${scaleY.toFixed(2)} · rotate ${rotation.toFixed(1)}°`,
      );
    });
  };

  /** B. Delete the selected pixels (erase to transparent). */
  const eraseSelection = () => {
    const sel = storedSelRef.current;
    if (!sel || sel.frame !== frameRef.current) {
      setToolMsg("erase selection: no selection on this frame");
      return;
    }
    withCel((ctx, imageData) => {
      const mask = maskFromSel(sel);
      if (!mask) return;
      for (let i = 0; i < mask.length; i++) if (mask[i]) imageData.data[i * 4 + 3] = 0;
      ctx.putImageData(imageData, 0, 0);
      commitImage(ctx.canvas);
      setSel(null);
      setToolMsg("cleared selected pixels");
    });
  };

  /** B. Copy/cut the selection bounding box into the session clipboard. */
  const copySelection = (cut: boolean) => {
    const sel = storedSelRef.current;
    if (!sel || sel.frame !== frameRef.current) {
      setToolMsg(`${cut ? "cut" : "copy"}: no selection on this frame`);
      return;
    }
    const b = regionBounds(new Set(sel.indices), CANVAS_W);
    if (!b) return;
    const w = b.maxX - b.minX + 1;
    const h = b.maxY - b.minY + 1;
    withCel((ctx, imageData) => {
      const mask = new Uint8Array(CANVAS_W * CANVAS_H);
      for (const idx of sel.indices) if (idx >= 0 && idx < mask.length) mask[idx] = 1;
      const buf = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const gi = (b.minY + y) * CANVAS_W + b.minX + x;
          if (!mask[gi]) continue;
          const s = gi * 4;
          const d = (y * w + x) * 4;
          buf[d] = imageData.data[s]!;
          buf[d + 1] = imageData.data[s + 1]!;
          buf[d + 2] = imageData.data[s + 2]!;
          buf[d + 3] = imageData.data[s + 3]!;
        }
      }
      clipRef.current = { w, h, pixels: buf };
      if (cut) {
        for (let i = 0; i < mask.length; i++) if (mask[i]) imageData.data[i * 4 + 3] = 0;
        ctx.putImageData(imageData, 0, 0);
        commitImage(ctx.canvas);
        setSel(null);
        setToolMsg(`cut ${w}×${h} px to clipboard`);
      } else {
        setToolMsg(`copied ${w}×${h} px to clipboard`);
      }
    });
  };

  /** B. Paste the clipboard centered on the last pointer position. */
  const pasteClipboard = () => {
    const clip = clipRef.current;
    if (!clip) {
      setToolMsg("paste: clipboard is empty (copy or cut a selection first)");
      return;
    }
    withCel((ctx) => {
      const tmp = document.createElement("canvas");
      tmp.width = clip.w;
      tmp.height = clip.h;
      const tctx = tmp.getContext("2d");
      if (!tctx) return;
      const id = tctx.createImageData(clip.w, clip.h);
      id.data.set(clip.pixels);
      tctx.putImageData(id, 0, 0);
      const cx = cursorPxRef.current ? cursorPxRef.current.x - clip.w / 2 : (CANVAS_W - clip.w) / 2;
      const cy = cursorPxRef.current ? cursorPxRef.current.y - clip.h / 2 : (CANVAS_H - clip.h) / 2;
      ctx.drawImage(tmp, Math.round(cx), Math.round(cy));
      commitImage(ctx.canvas);
      setToolMsg(`pasted ${clip.w}×${clip.h} px`);
    });
  };

  /** Eyedropper: sample the real pixel under the cursor from the live cel. */
  const samplePixel = (px: number, py: number): RGBAColor | null => {
    const img = curImageRef.current;
    if (!img) return null;
    let sc = sampleCanvasRef.current;
    if (!sc) {
      sc = document.createElement("canvas");
      sc.width = CANVAS_W;
      sc.height = CANVAS_H;
      sampleCanvasRef.current = sc;
    }
    const c = sc.getContext("2d", { willReadFrequently: true });
    if (!c) return null;
    c.clearRect(0, 0, CANVAS_W, CANVAS_H);
    c.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
    const d = c.getImageData(
      clampNum(px, 0, CANVAS_W - 1),
      clampNum(py, 0, CANVAS_H - 1),
      1,
      1,
    ).data;
    return { r: d[0]!, g: d[1]!, b: d[2]!, a: d[3]! };
  };

  const rgbToCss = (c: RGBAColor) => `rgb(${c.r} ${c.g} ${c.b} / ${(c.a / 255).toFixed(2)})`;
  const rgbToHex = (c: RGBAColor) =>
    `#${[c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;

  /** Selection bounds for overlay rendering (frame-scoped). */
  const selBounds = useMemo(
    () =>
      storedSel && storedSel.frame === frame
        ? regionBounds(new Set(storedSel.indices), CANVAS_W)
        : null,
    [storedSel, frame],
  );

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (playing) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toCanvas(e);
    if (tool === "brush" || tool === "eraser") {
      drawingRef.current = true;
      dragRef.current = tool === "brush" ? { kind: "paint" } : { kind: "erase" };
      smoothRef.current = pt;
      lastPointRef.current = pt;
      accRef.current = 0;
      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) stamp(ctx, pt.x, pt.y, pt.p, tool === "eraser");
      // eraser stamps continue below via the same spacing loop (erase = paint α=0)
      dirtyRef.current = true;
      return;
    }
    if (tool === "select") {
      if (selMode === "rect") {
        dragRef.current = { kind: "selRect", anchor: { x: pt.x, y: pt.y } };
        setDragOutline({ kind: "selRect", x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y });
      } else {
        floodSelectAt(pt.x, pt.y);
      }
      return;
    }
    if (tool === "fill") {
      fillAt(pt.x, pt.y, fillColor, fillTolerance);
      return;
    }
    if (tool === "gradient") {
      dragRef.current = { kind: "grad", anchor: { x: pt.x, y: pt.y } };
      setDragOutline({ kind: "grad", x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y });
      return;
    }
    if (tool === "transform") {
      // Shift = rotate, default = move; scale/rotate stay on toolbar buttons.
      startTransformDrag(pt.x, pt.y, e.shiftKey ? "rotate" : "move");
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Batch 6: eyedropper preview everywhere (real pixel under the cursor).
    if (!drawingRef.current && dragRef.current == null) {
      const rect = e.currentTarget.getBoundingClientRect();
      const hp = clientToCel(e.clientX, e.clientY, rect, CANVAS_W, CANVAS_H);
      setCursorPx(hp);
      const c = samplePixel(hp.x, hp.y);
      setCursorCol(c ? rgbToCss(c) : null);
    }
    const drag = dragRef.current;
    if (drag && drag.kind !== "paint" && drag.kind !== "erase" && drag.kind !== "guide") {
      // Same authoritative mapping for drag interactions (rect, gradient,
      // transform) — raw, unsmoothed pixel space.
      const rect = e.currentTarget.getBoundingClientRect();
      const p = clientToCel(e.clientX, e.clientY, rect, CANVAS_W, CANVAS_H);
      if (drag.kind === "selRect") {
        setDragOutline({
          kind: "selRect",
          x0: drag.anchor.x,
          y0: drag.anchor.y,
          x1: p.x,
          y1: p.y,
        });
      } else if (drag.kind === "grad") {
        setDragOutline({ kind: "grad", x0: drag.anchor.x, y0: drag.anchor.y, x1: p.x, y1: p.y });
      } else if (drag.kind === "transform") {
        moveTransformDrag(p.x, p.y);
      }
      return;
    }
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const raw = toCanvas(e);
    const alpha = 1 - stabilization / 100;
    const s = smoothRef.current ?? raw;
    const np = {
      x: s.x + (raw.x - s.x) * alpha,
      y: s.y + (raw.y - s.y) * alpha,
      p: s.p + (raw.p - s.p) * alpha,
    };
    smoothRef.current = np;
    const last = lastPointRef.current ?? np;
    const dist = Math.hypot(np.x - last.x, np.y - last.y);
    const spacingPx = Math.max(1, (brush.size * brush.spacing) / 100);
    accRef.current += dist;
    while (accRef.current >= spacingPx) {
      const t = spacingPx / Math.max(dist, 0.001);
      const sx = last.x + (np.x - last.x) * t;
      const sy = last.y + (np.y - last.y) * t;
      // Erase mode travels through the same stamp funnel (destination-out).
      stamp(ctx, sx, sy, np.p, dragRef.current?.kind === "erase");
      accRef.current -= spacingPx;
      lastPointRef.current = { x: sx, y: sy, p: np.p };
      if (accRef.current < spacingPx) break;
    }
  };

  const endStroke = () => {
    // Batch 6: finish any drag interaction (rect select / gradient / transform)
    // before the paint path; pointerup + pointercancel share this funnel.
    const drag = dragRef.current;
    if (drag) {
      dragRef.current = null;
      drawingRef.current = false;
      if (drag.kind === "selRect") {
        const o = lastOutlineRef.current;
        setDragOutline(null);
        if (o && o.kind === "selRect") commitRectSelection(o.x0, o.y0, o.x1, o.y1);
      } else if (drag.kind === "grad") {
        const o = lastOutlineRef.current;
        setDragOutline(null);
        if (o && o.kind === "grad" && Math.hypot(o.x1 - o.x0, o.y1 - o.y0) > 2) {
          applyGradientStroke(o.x0, o.y0, o.x1, o.y1, gradKindRef.current);
        }
      }
      // transform drags commit inside moveTransformDrag; nothing to do here.
      return;
    }
    if (!drawingRef.current) return;
    drawingRef.current = false;
    smoothRef.current = null;
    lastPointRef.current = null;
    accRef.current = 0;
    const canvas = canvasRef.current;
    if (canvas && dirtyRef.current) {
      setDrawingFrameRef.current(
        sceneIdRef.current,
        shotIdRef.current,
        frameRef.current,
        canvas.toDataURL("image/png"),
      );
      dirtyRef.current = false;
    }
  };

  /* ── Frame ops (existing context ops) ── */
  const nextEmpty = () => {
    for (let f = 0; f < totalFrames; f++) if (!frameAt(f)) return f;
    return Math.min(frames.length, totalFrames - 1);
  };

  const duplicateFrame = () => {
    const cur = frameAt(frame);
    if (!cur) return;
    const target = nextEmpty();
    if (target === frame) return;
    setDrawingFrame(sceneId, shotId, target, cur.dataUrl);
    setFrame(target);
  };

  const clearFrame = () => {
    removeDrawingFrame(sceneId, shotId, frame);
  };

  const newFrame = () => {
    const target = nextEmpty();
    setFrame(target);
  };

  const shiftFrame = (dir: -1 | 1) => {
    const to = frame + dir;
    if (to < 0 || to >= totalFrames) return;
    if (frameAt(frame)) moveDrawingFrame(sceneId, shotId, frame, to);
    setFrame(to);
  };

  /* ── Preset management (existing usePersistedState persistence) ── */
  const doSavePreset = () => {
    savePreset(presetName, { ...brush, stabilization });
    setPresetName("");
  };

  return (
    <div className="space-y-2.5 p-3">
      {/* Header: frame counter + transport */}
      <div className="flex items-center gap-2 rounded-xl border border-gold/25 bg-gold/[0.03] p-2">
        <button
          type="button"
          onClick={() => setFrame((f) => Math.max(0, f - 1))}
          className="rounded p-1 text-muted-foreground hover:text-foreground"
          aria-label="Previous frame"
        >
          <ChevronLeft className="size-3.5" />
        </button>
        <span className="min-w-14 text-center font-mono text-[11px] font-bold tabular-nums text-gold">
          F{String(frame + 1).padStart(3, "0")}/{totalFrames}
        </span>
        <button
          type="button"
          onClick={() => setFrame((f) => Math.min(totalFrames - 1, f + 1))}
          className="rounded p-1 text-muted-foreground hover:text-foreground"
          aria-label="Next frame"
        >
          <ChevronRight className="size-3.5" />
        </button>
        <div className="mx-0.5 h-4 w-px bg-border/40" />
        <button
          type="button"
          onClick={() => newFrame()}
          className="flex items-center gap-1 rounded-lg border border-border/30 bg-surface px-2 py-1 text-[9px] font-semibold text-foreground/70"
        >
          <Plus className="size-3" /> New
        </button>
        <button
          type="button"
          onClick={duplicateFrame}
          disabled={!frameAt(frame)}
          className="flex items-center gap-1 rounded-lg border border-border/30 bg-surface px-2 py-1 text-[9px] font-semibold text-foreground/70 disabled:opacity-40"
        >
          <Copy className="size-3" /> Dup
        </button>
        <button
          type="button"
          onClick={clearFrame}
          disabled={!frameAt(frame)}
          className="flex items-center gap-1 rounded-lg border border-border/30 bg-surface px-2 py-1 text-[9px] font-semibold text-foreground/70 disabled:opacity-40"
        >
          <Trash2 className="size-3" /> Clear
        </button>
        {/* AF-186 hold: extend this cel across the next N frames */}
        <select
          value={holdCount}
          onChange={(e) => setHoldCount(Number(e.target.value))}
          className="rounded-lg border border-border/30 bg-surface px-1 py-1 text-[9px] font-semibold text-foreground/70"
          aria-label="Hold length in frames"
        >
          {[2, 3, 4, 6, 8, 12].map((n) => (
            <option key={n} value={n}>
              {n}f
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => holdDrawingFrame(sceneId, shotId, frame, holdCount)}
          disabled={!frameAt(frame) || frame + holdCount >= MAX_FRAMES}
          className="flex items-center gap-1 rounded-lg border border-border/30 bg-surface px-2 py-1 text-[9px] font-semibold text-foreground/70 disabled:opacity-40"
          title={`Copy this cel across the next ${holdCount} frames (hold)`}
        >
          <Pause className="size-3" /> Hold
        </button>
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="ml-auto grid size-7 place-items-center rounded-full bg-foreground/90 text-background"
          aria-label={playing ? "Pause preview" : "Play preview"}
        >
          {playing ? <Pause className="size-3" /> : <Play className="ml-0.5 size-3" />}
        </button>
        <button
          type="button"
          onClick={() => updateDrawingDoc(sceneId, shotId, { symmetry: !symmetry })}
          className={`ml-auto flex items-center gap-1 rounded-lg border px-2 py-1 text-[9px] font-semibold ${
            symmetry
              ? "border-teal/50 bg-teal/10 text-teal"
              : "border-border/30 bg-surface text-foreground/70"
          }`}
          aria-pressed={symmetry}
          title="Mirror strokes around the canvas center line"
        >
          <FlipHorizontal2 className="size-3" /> Sym
        </button>
      </div>

      {/* Canvas */}
      <div className="relative overflow-hidden rounded-xl border border-border/40 bg-[oklch(0.06_0.01_265)]">
        {/* Batch 6 (D): pixel rulers with a real coordinate scale — the same
            client→cel mapping the tools use, so readouts stay correct under
            any panel width. Toggle off = zero layout impact. */}
        {rulersOn && (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-4 select-none bg-surface/80">
            {Array.from({ length: Math.floor(CANVAS_W / 60) + 1 }, (_, i) => (
              <span
                key={`rl${i}`}
                className="absolute top-0 border-l border-border/40 pl-0.5 font-mono text-[7px] leading-4 text-muted-foreground/70"
                style={{ left: `${celToClientPct(i * 60, CANVAS_W)}%` }}
              >
                {i * 60}
              </span>
            ))}
          </div>
        )}
        {rulersOn && (
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex w-4 select-none flex-col bg-surface/80">
            {Array.from({ length: Math.floor(CANVAS_H / 60) + 1 }, (_, i) => (
              <span
                key={`rt${i}`}
                className="absolute left-0 w-full border-t border-border/40 pl-0.5 font-mono text-[7px] leading-3 text-muted-foreground/70"
                style={{ top: `${celToClientPct(i * 60, CANVAS_H)}%` }}
              >
                {i * 60}
              </span>
            ))}
          </div>
        )}
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="block w-full touch-none select-none"
          style={{
            aspectRatio: "16/9",
            cursor: playing ? "default" : tool === "brush" ? "crosshair" : "cell",
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endStroke}
          onPointerCancel={endStroke}
          onPointerLeave={() => {
            setCoord(null);
            setCursorPx(null);
            setCursorCol(null);
            endStroke();
          }}
        />
        {/* Batch 6 (D): center axes + editable guide lines (workspace state). */}
        {showAxes && (
          <div className="pointer-events-none absolute inset-0 z-10">
            <div className="absolute inset-y-0 left-1/2 w-px bg-gold/35" />
            <div className="absolute inset-x-0 top-1/2 h-px bg-gold/35" />
          </div>
        )}
        {showGuides && (
          <div className="absolute inset-0 z-10">
            {(guides ?? []).map((g) => (
              <div
                key={g.id}
                className="absolute group"
                style={
                  g.orient === "v"
                    ? {
                        left: `${(g.value / CANVAS_W) * 100}%`,
                        top: 0,
                        bottom: 0,
                        width: 12,
                        marginLeft: -6,
                        cursor: "ew-resize",
                      }
                    : {
                        top: `${(g.value / CANVAS_H) * 100}%`,
                        left: 0,
                        right: 0,
                        height: 12,
                        marginTop: -6,
                        cursor: "ns-resize",
                      }
                }
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  dragRef.current = { kind: "guide", id: g.id };
                }}
                onPointerMove={(e) => {
                  if (dragRef.current?.kind !== "guide" || dragRef.current.id !== g.id) return;
                  const r = e.currentTarget.parentElement?.getBoundingClientRect();
                  if (!r) return;
                  const v =
                    g.orient === "v"
                      ? clampNum(((e.clientX - r.left) / r.width) * CANVAS_W, 0, CANVAS_W - 1)
                      : clampNum(((e.clientY - r.top) / r.height) * CANVAS_H, 0, CANVAS_H - 1);
                  setGuides((gs) =>
                    (gs ?? []).map((x) => (x.id === g.id ? { ...x, value: v } : x)),
                  );
                }}
                onPointerUp={() => {
                  if (dragRef.current?.kind === "guide" && dragRef.current.id === g.id)
                    dragRef.current = null;
                }}
              >
                <div
                  className={`h-full w-full ${g.orient === "v" ? "w-px" : "h-px"}`}
                  style={{ background: g.color }}
                />
              </div>
            ))}
          </div>
        )}
        {/* Batch 6: selection / gradient / transform drag outlines. */}
        {dragOutline && (
          <div
            className={`pointer-events-none absolute z-20 border border-dashed ${
              dragOutline.kind === "transform"
                ? "border-gold"
                : dragOutline.kind === "selRect"
                  ? "border-teal"
                  : "border-gold/70"
            }`}
            style={{
              left: `${(Math.min(dragOutline.x0, dragOutline.x1) / CANVAS_W) * 100}%`,
              top: `${(Math.min(dragOutline.y0, dragOutline.y1) / CANVAS_H) * 100}%`,
              width: `${(Math.abs(dragOutline.x1 - dragOutline.x0) / CANVAS_W) * 100}%`,
              height: `${(Math.abs(dragOutline.y1 - dragOutline.y0) / CANVAS_H) * 100}%`,
            }}
          />
        )}
        {/* Committed selection outline (marching-ants stand-in, non-interactive). */}
        {selBounds && (
          <div
            className="pointer-events-none absolute z-20 border border-dashed border-teal/80"
            style={{
              left: `${((selBounds.minX - 0.5) / CANVAS_W) * 100}%`,
              top: `${((selBounds.minY - 0.5) / CANVAS_H) * 100}%`,
              width: `${((selBounds.maxX - selBounds.minX + 1) / CANVAS_W) * 100}%`,
              height: `${((selBounds.maxY - selBounds.minY + 1) / CANVAS_H) * 100}%`,
            }}
          />
        )}
        {/* Transform pivot marker while a transform is pending. */}
        {tfPivot && (
          <div
            className="pointer-events-none absolute z-20 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-gold bg-background/60"
            style={{
              left: `${(tfPivot.x / CANVAS_W) * 100}%`,
              top: `${(tfPivot.y / CANVAS_H) * 100}%`,
            }}
          />
        )}
        {playing && (
          <div className="pointer-events-none absolute inset-x-0 top-1 text-center text-[9px] font-bold text-gold/80">
            previewing · draw paused
          </div>
        )}
      </div>

      {/* Batch 6: tool rail + per-tool controls (pure UI state; pixels persist) */}
      <div className="rounded-xl border border-border/20 bg-surface p-2.5">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setTool("brush")}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[9px] font-semibold ${tool === "brush" ? "border-gold/50 bg-gold/10 text-gold" : "border-border/30 bg-surface-raised text-foreground/70"}`}
            title="Brush (B)"
          >
            <Brush className="size-3" /> Brush
          </button>
          <button
            type="button"
            onClick={() => setTool("eraser")}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[9px] font-semibold ${tool === "eraser" ? "border-gold/50 bg-gold/10 text-gold" : "border-border/30 bg-surface-raised text-foreground/70"}`}
            title="Eraser — removes pixels (E)"
          >
            <Eraser className="size-3" /> Erase
          </button>
          <button
            type="button"
            onClick={() => setTool("fill")}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[9px] font-semibold ${tool === "fill" ? "border-gold/50 bg-gold/10 text-gold" : "border-border/30 bg-surface-raised text-foreground/70"}`}
            title="Flood fill the tapped color region (F)"
          >
            <PaintBucket className="size-3" /> Fill
          </button>
          <button
            type="button"
            onClick={() => setTool("select")}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[9px] font-semibold ${tool === "select" ? "border-gold/50 bg-gold/10 text-gold" : "border-border/30 bg-surface-raised text-foreground/70"}`}
            title="Rect / color-match selection (S)"
          >
            <SquareDashedMousePointer className="size-3" /> Select
          </button>
          <button
            type="button"
            onClick={() => setTool("gradient")}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[9px] font-semibold ${tool === "gradient" ? "border-gold/50 bg-gold/10 text-gold" : "border-border/30 bg-surface-raised text-foreground/70"}`}
            title="Drag a start→end gradient fill (G)"
          >
            <Pipette className="size-3" /> Gradient
          </button>
          <button
            type="button"
            onClick={() => setTool("transform")}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[9px] font-semibold ${tool === "transform" ? "border-gold/50 bg-gold/10 text-gold" : "border-border/30 bg-surface-raised text-foreground/70"}`}
            title="Move / rotate the selection (drag to move, Shift+drag to rotate)"
          >
            <Crop className="size-3" /> Transform
          </button>
          <div className="mx-1 h-4 w-px bg-border/40" />
          <button
            type="button"
            onClick={() => setRulersOn((v) => !v)}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[9px] font-semibold ${rulersOn ? "border-teal/50 bg-teal/10 text-teal" : "border-border/30 bg-surface-raised text-foreground/70"}`}
            title="Pixel rulers with coordinate scale"
          >
            <Ruler className="size-3" /> Rulers
          </button>
          <button
            type="button"
            onClick={() => setShowAxes((v) => !v)}
            className={`rounded-lg border px-2 py-1 text-[9px] font-semibold ${showAxes ? "border-teal/50 bg-teal/10 text-teal" : "border-border/30 bg-surface-raised text-foreground/70"}`}
            title="Center axes"
          >
            Axes
          </button>
          <button
            type="button"
            onClick={() => setShowGuides((v) => !v)}
            className={`rounded-lg border px-2 py-1 text-[9px] font-semibold ${showGuides ? "border-teal/50 bg-teal/10 text-teal" : "border-border/30 bg-surface-raised text-foreground/70"}`}
            title="Guide lines (drag to reposition)"
          >
            Guides
          </button>
          <button
            type="button"
            onClick={() => setGuideSnapOn((v) => !v)}
            className={`rounded-lg border px-2 py-1 text-[9px] font-semibold ${guideSnapOn ? "border-teal/50 bg-teal/10 text-teal" : "border-border/30 bg-surface-raised text-foreground/70"}`}
            title="Snap new anchors to a 20px grid"
          >
            Snap
          </button>
          <span className="ml-auto font-mono text-[9px] tabular-nums text-muted-foreground/70">
            {coord ? `x${coord.x} · y${coord.y}` : "x– · y–"}
            {cursorCol ? ` · ${cursorCol}` : ""}
          </span>
        </div>

        {tool === "fill" && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-[9px] font-semibold text-muted-foreground">
              Color
              <input
                type="color"
                value={fillColor}
                onChange={(e) => setFillColor(e.target.value)}
                className="h-5 w-8 cursor-pointer rounded border border-border/30 bg-transparent"
                aria-label="Fill color"
              />
            </label>
            <label className="min-w-36 flex-1 text-[9px] font-semibold text-muted-foreground">
              Tolerance: {fillTolerance}%
              <input
                type="range"
                min={0}
                max={100}
                value={fillTolerance}
                onChange={(e) => setFillTolerance(Number(e.target.value))}
                className="mt-1 w-full accent-gold"
              />
            </label>
          </div>
        )}
        {tool === "select" && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelMode("rect")}
              className={`rounded-lg border px-2 py-0.5 text-[9px] font-semibold ${selMode === "rect" ? "border-gold/50 bg-gold/10 text-gold" : "border-border/30 bg-surface-raised text-foreground/70"}`}
            >
              Rect
            </button>
            <button
              type="button"
              onClick={() => setSelMode("flood")}
              className={`rounded-lg border px-2 py-0.5 text-[9px] font-semibold ${selMode === "flood" ? "border-gold/50 bg-gold/10 text-gold" : "border-border/30 bg-surface-raised text-foreground/70"}`}
              title="Color-match selection at the tapped pixel"
            >
              Magic wand
            </button>
            {selMode === "flood" && (
              <span className="text-[8px] text-muted-foreground/60">
                tolerance {fillTolerance}%
              </span>
            )}
            <div className="mx-1 h-4 w-px bg-border/40" />
            <button
              type="button"
              disabled={!storedSel || storedSel.frame !== frame}
              onClick={() => copySelection(false)}
              className="rounded-lg border border-border/30 bg-surface-raised px-2 py-0.5 text-[9px] font-semibold text-foreground/70 disabled:opacity-40"
            >
              Copy
            </button>
            <button
              type="button"
              disabled={!storedSel || storedSel.frame !== frame}
              onClick={() => copySelection(true)}
              className="flex items-center gap-1 rounded-lg border border-border/30 bg-surface-raised px-2 py-0.5 text-[9px] font-semibold text-foreground/70 disabled:opacity-40"
            >
              <Scissors className="size-3" /> Cut
            </button>
            <button
              type="button"
              disabled={!clipRef.current}
              onClick={pasteClipboard}
              className="flex items-center gap-1 rounded-lg border border-border/30 bg-surface-raised px-2 py-0.5 text-[9px] font-semibold text-foreground/70 disabled:opacity-40"
              title="Paste at the last pointer position"
            >
              <ClipboardPaste className="size-3" /> Paste
            </button>
            <button
              type="button"
              disabled={!storedSel || storedSel.frame !== frame}
              onClick={eraseSelection}
              className="flex items-center gap-1 rounded-lg border border-border/30 bg-surface-raised px-2 py-0.5 text-[9px] font-semibold text-foreground/70 disabled:opacity-40"
            >
              <Trash2 className="size-3" /> Delete pixels
            </button>
            <button
              type="button"
              onClick={() => setSel(null)}
              className="flex items-center gap-1 rounded-lg border border-border/30 bg-surface-raised px-2 py-0.5 text-[9px] font-semibold text-foreground/70"
            >
              <MousePointer className="size-3" /> Clear sel
            </button>
            {storedSel && (
              <span className="text-[8px] text-muted-foreground/60">
                {storedSel.kind} · f{storedSel.frame + 1} ·{" "}
                {storedSel.indices.length.toLocaleString()} px
              </span>
            )}
          </div>
        )}
        {tool === "gradient" && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-[9px] font-semibold text-muted-foreground">
              From
              <input
                type="color"
                value={fillColor}
                onChange={(e) => setFillColor(e.target.value)}
                className="h-5 w-8 cursor-pointer rounded border border-border/30 bg-transparent"
                aria-label="Gradient start color"
              />
            </label>
            <label className="flex items-center gap-1.5 text-[9px] font-semibold text-muted-foreground">
              To
              <input
                type="color"
                value={gradToRef.current}
                onChange={(e) => {
                  gradToRef.current = e.target.value;
                  setGradKind((k) => k);
                }}
                className="h-5 w-8 cursor-pointer rounded border border-border/30 bg-transparent"
                aria-label="Gradient end color"
              />
            </label>
            <button
              type="button"
              onClick={() => setGradKind((k) => (k === "linear" ? "radial" : "linear"))}
              className="rounded-lg border border-border/30 bg-surface-raised px-2 py-0.5 text-[9px] font-semibold text-foreground/70"
            >
              {gradKind === "linear" ? "Linear (drag axis)" : "Radial (drag = radius)"}
            </button>
            <span className="text-[8px] text-muted-foreground/60">honors the active selection</span>
          </div>
        )}
        {tool === "transform" && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!selBounds}
              onClick={() =>
                selBounds &&
                startTransformDrag(
                  (selBounds.minX + selBounds.maxX) / 2,
                  selBounds.maxY + 14,
                  "scale",
                )
              }
              className="rounded-lg border border-border/30 bg-surface-raised px-2 py-0.5 text-[9px] font-semibold text-foreground/70 disabled:opacity-40"
              title="Start a scale drag below the selection"
            >
              Scale…
            </button>
            <button
              type="button"
              disabled={!selBounds}
              onClick={() =>
                selBounds &&
                startTransformDrag(
                  (selBounds.minX + selBounds.maxX) / 2,
                  selBounds.minY - 14,
                  "rotate",
                )
              }
              className="rounded-lg border border-border/30 bg-surface-raised px-2 py-0.5 text-[9px] font-semibold text-foreground/70 disabled:opacity-40"
              title="Start a rotate drag above the selection"
            >
              Rotate…
            </button>
            <span className="font-mono text-[8px] text-muted-foreground/70">
              dx {tf.dx.toFixed(0)} · dy {tf.dy.toFixed(0)} · {tf.scaleX.toFixed(2)}× ·{" "}
              {tf.rotation.toFixed(1)}°
            </span>
            <button
              type="button"
              disabled={!tfPivot}
              onClick={applyTransform}
              className="vz-btn-gold px-2 py-0.5 text-[9px] disabled:opacity-40"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={() => {
                setTf({ dx: 0, dy: 0, scaleX: 1, scaleY: 1, rotation: 0 });
                setTfPivot(null);
              }}
              className="rounded-lg border border-border/30 bg-surface-raised px-2 py-0.5 text-[9px] font-semibold text-foreground/70"
            >
              Reset
            </button>
          </div>
        )}
        {toolMsg && <p className="mt-1.5 px-1 text-[8px] font-semibold text-teal">{toolMsg}</p>}
      </div>

      {/* Frame filmstrip */}
      <div className="flex gap-1 overflow-x-auto pb-1 scrollbar-none">
        {Array.from({ length: totalFrames }, (_, f) => {
          const cel = frameAt(f);
          return (
            <button
              key={f}
              type="button"
              onClick={() => setFrame(f)}
              className={`relative h-8 w-12 shrink-0 overflow-hidden rounded border ${
                f === frame
                  ? "border-gold bg-gold/10"
                  : cel
                    ? "border-border/40 bg-surface"
                    : "border-border/20 bg-transparent opacity-50"
              }`}
              title={`Frame ${f + 1}${cel ? "" : " (empty)"}`}
            >
              {cel && <img src={cel.dataUrl} alt="" className="h-full w-full object-cover" />}
              <span className="absolute bottom-0 right-0.5 font-mono text-[7px] text-foreground/60">
                {f + 1}
              </span>
              {holdRuns.get(f) != null && (
                <span
                  className="absolute bottom-0 left-0.5 rounded bg-teal/20 px-0.5 font-mono text-[6px] font-bold text-teal"
                  title="Cel holds across the next N frames"
                >
                  ×{holdRuns.get(f)! + 1}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Onion skin */}
      <div className="rounded-xl border border-border/20 bg-surface p-2.5">
        <div className="flex items-center gap-2">
          <Ghost
            className={`size-3.5 ${onion.enabled ? "text-gold" : "text-muted-foreground/40"}`}
          />
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
            Onion skin
          </span>
          <button
            type="button"
            onClick={() =>
              updateDrawingDoc(sceneId, shotId, { onion: { ...onion, enabled: !onion.enabled } })
            }
            className={`ml-auto rounded-full px-2 py-0.5 text-[9px] font-bold ${onion.enabled ? "bg-gold/15 text-gold" : "bg-surface-raised text-muted-foreground"}`}
          >
            {onion.enabled ? "On" : "Off"}
          </button>
        </div>
        {onion.enabled && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="text-[9px] font-semibold text-muted-foreground">
              Range: {onion.range}
              <input
                type="range"
                min={1}
                max={3}
                value={onion.range}
                onChange={(e) =>
                  updateDrawingDoc(sceneId, shotId, {
                    onion: { ...onion, range: Number(e.target.value) },
                  })
                }
                className="mt-1 w-full accent-gold"
              />
            </label>
            <label className="text-[9px] font-semibold text-muted-foreground">
              Opacity: {onion.opacity}%
              <input
                type="range"
                min={5}
                max={80}
                value={onion.opacity}
                onChange={(e) =>
                  updateDrawingDoc(sceneId, shotId, {
                    onion: { ...onion, opacity: Number(e.target.value) },
                  })
                }
                className="mt-1 w-full accent-gold"
              />
            </label>
            <label className="text-[9px] font-semibold text-muted-foreground">
              Past tint: {onion.tintPast ?? DEFAULT_ONION_TINTS.past}°
              <input
                type="range"
                min={-180}
                max={180}
                value={onion.tintPast ?? DEFAULT_ONION_TINTS.past}
                onChange={(e) =>
                  updateDrawingDoc(sceneId, shotId, {
                    onion: { ...onion, tintPast: Number(e.target.value) },
                  })
                }
                className="mt-1 w-full accent-gold"
              />
            </label>
            <label className="text-[9px] font-semibold text-muted-foreground">
              Future tint: {onion.tintFuture ?? DEFAULT_ONION_TINTS.future}°
              <input
                type="range"
                min={-180}
                max={180}
                value={onion.tintFuture ?? DEFAULT_ONION_TINTS.future}
                onChange={(e) =>
                  updateDrawingDoc(sceneId, shotId, {
                    onion: { ...onion, tintFuture: Number(e.target.value) },
                  })
                }
                className="mt-1 w-full accent-gold"
              />
            </label>
          </div>
        )}
      </div>

      {/* AF-009/010 color key — green screen / background removal (premium) */}
      <ColorKeySection sceneId={sceneId} shotId={shotId} shot={shot} />

      {/* Brush engine + presets */}
      <div className="rounded-xl border border-border/20 bg-surface p-2.5">
        <div className="flex items-center gap-2">
          <Brush className="size-3.5 text-gold" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
            Brush
          </span>
          <button
            type="button"
            onClick={() => setShowPresets((v) => !v)}
            className="ml-auto rounded-lg border border-border/30 px-2 py-0.5 text-[9px] font-semibold text-gold"
          >
            Presets ({presets.length})
          </button>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <label className="text-[9px] font-semibold text-muted-foreground">
            Size: {brush.size}px
            <input
              type="range"
              min={1}
              max={64}
              value={brush.size}
              onChange={(e) => setBrush((b) => ({ ...b, size: Number(e.target.value) }))}
              className="mt-1 w-full accent-gold"
            />
          </label>
          <label className="text-[9px] font-semibold text-muted-foreground">
            Opacity: {brush.opacity}%
            <input
              type="range"
              min={5}
              max={100}
              value={brush.opacity}
              onChange={(e) => setBrush((b) => ({ ...b, opacity: Number(e.target.value) }))}
              className="mt-1 w-full accent-gold"
            />
          </label>
          <label className="text-[9px] font-semibold text-muted-foreground">
            Softness: {brush.softness}%
            <input
              type="range"
              min={0}
              max={100}
              value={brush.softness}
              onChange={(e) => setBrush((b) => ({ ...b, softness: Number(e.target.value) }))}
              className="mt-1 w-full accent-gold"
            />
          </label>
          <label className="text-[9px] font-semibold text-muted-foreground">
            Spacing: {brush.spacing}%
            <input
              type="range"
              min={2}
              max={60}
              value={brush.spacing}
              onChange={(e) => setBrush((b) => ({ ...b, spacing: Number(e.target.value) }))}
              className="mt-1 w-full accent-gold"
            />
          </label>
          <label className="flex items-center gap-1.5 text-[9px] font-semibold text-muted-foreground">
            <input
              type="checkbox"
              checked={brush.pressure}
              onChange={(e) => setBrush((b) => ({ ...b, pressure: e.target.checked }))}
              className="accent-gold"
            />
            Pressure size (pen)
          </label>
          <label className="text-[9px] font-semibold text-muted-foreground">
            <span className="flex items-center gap-1">
              <Hand className="size-3" /> Stabilize: {stabilization}%
            </span>
            <input
              type="range"
              min={0}
              max={95}
              value={stabilization}
              onChange={(e) =>
                updateDrawingDoc(sceneId, shotId, { stabilization: Number(e.target.value) })
              }
              className="mt-1 w-full accent-gold"
            />
          </label>
        </div>
        <label className="mt-2 flex items-center gap-2 text-[9px] font-semibold text-muted-foreground">
          Color
          <input
            type="color"
            value={brush.color.startsWith("oklch") ? "#e8e8ef" : brush.color}
            onChange={(e) => setBrush((b) => ({ ...b, color: e.target.value }))}
            className="h-6 w-10 cursor-pointer rounded border border-border/30 bg-transparent"
          />
          <span className="font-mono text-[8px] opacity-60">{brush.color}</span>
        </label>

        {showPresets && (
          <div className="mt-2 space-y-1.5 border-t border-border/20 pt-2">
            {presets.map((p) => (
              <div key={p.id} className="flex items-center gap-1.5">
                {renamingId === p.id ? (
                  <input
                    autoFocus
                    defaultValue={p.name}
                    onBlur={(e) => {
                      renamePreset(p.id, e.target.value);
                      setRenamingId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        renamePreset(p.id, (e.target as HTMLInputElement).value);
                        setRenamingId(null);
                      }
                    }}
                    className="min-w-0 flex-1 rounded border border-gold/40 bg-surface px-1.5 py-0.5 text-[10px] outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => applyPreset(p)}
                    className="min-w-0 flex-1 truncate rounded-lg border border-border/30 bg-surface-raised px-2 py-1 text-left text-[10px] font-semibold hover:border-gold/40"
                    title={`${p.name} — apply`}
                  >
                    <span
                      className="mr-1.5 inline-block size-2.5 rounded-full align-middle"
                      style={{ background: p.color }}
                    />
                    {p.name}
                    <span className="ml-1.5 text-[8px] font-normal text-muted-foreground/60">
                      {p.size}px · {p.opacity}%
                    </span>
                    {p.builtin && (
                      <span className="ml-1 text-[8px] text-muted-foreground/40">built-in</span>
                    )}
                  </button>
                )}
                {!p.builtin && renamingId !== p.id && (
                  <>
                    <button
                      type="button"
                      onClick={() => setRenamingId(p.id)}
                      className="rounded p-1 text-[9px] text-muted-foreground/50 hover:text-gold"
                      aria-label={`Rename ${p.name}`}
                    >
                      Aa
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePreset(p.id)}
                      className="rounded p-1 text-muted-foreground/50 hover:text-red-400"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </>
                )}
              </div>
            ))}
            <div className="flex items-center gap-1.5 pt-1">
              <input
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Preset name"
                className="min-w-0 flex-1 rounded-lg border border-border/30 bg-surface px-2 py-1 text-[10px] outline-none placeholder:text-muted-foreground/30"
              />
              <button
                type="button"
                onClick={doSavePreset}
                className="flex items-center gap-1 rounded-lg bg-forge px-2 py-1 text-[9px] font-bold text-primary-foreground"
              >
                <Save className="size-3" /> Save current
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Honest limitation note */}
      <p className="px-1 text-[8px] leading-relaxed text-muted-foreground/40">
        Cels are raster snapshots tied to this shot's frame slots ({frames.length}/{totalFrames}{" "}
        filled). Drawing frames preview at the project's {fps} fps. Built-in brushes:{" "}
        {DEFAULT_BRUSH_PRESETS.map((b) => b.name).join(", ")}.
      </p>
    </div>
  );
}
