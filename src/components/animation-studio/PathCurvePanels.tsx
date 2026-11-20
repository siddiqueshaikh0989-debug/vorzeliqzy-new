/**
 * Vorzeliqzy Animation Studio — Path & Curve Panels
 * ─────────────────────────────────────────
 * Batch 1 (#6-#10): vector shape editor with Bézier anchors/handles,
 * motion-path planner with per-key timing, and an animation curve editor
 * over the EXISTING layer keyframes (LayerKeyframe.cubic + layerValueAt).
 * No new timeline, store, or animation engine.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Square,
  Circle,
  Minus,
  Hexagon,
  PenLine,
  MousePointer2,
  Lasso,
  PaintBucket,
  Trash2,
  Copy,
  Route,
  Play,
  Pause,
  AudioWaveform,
  GitCommitHorizontal,
} from "lucide-react";
import { useAnimStudio } from "@/lib/animation-studio/context";
import {
  layerValueAt,
  pathD,
  shapeD,
  pathPosAt,
  defaultVecShape,
  cubicEaseAt,
  snapToGrid,
  lineTaperD,
  clampKeyTime,
  respaceKeyframeTimes,
  easeValueAt,
  type LayerProp,
  type LayerEase,
  type LayerKeyframe,
  type PathPoint,
  type SpacingPreset,
  type VecShape,
  type VecShapeKind,
  type VecGradient,
  type VecShapeUpdates,
} from "@/lib/animation-studio/types";
import { layerShapesAt } from "@/lib/vz-shapekey/engine";

/* ═══════════════ #6/#7 — Vector & Bézier path editor ═══════════════ */

const SHAPE_TOOLS: Array<{
  kind: VecShapeKind;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { kind: "rect", label: "Rect", Icon: Square },
  { kind: "ellipse", label: "Ellipse", Icon: Circle },
  { kind: "line", label: "Line", Icon: Minus },
  { kind: "polygon", label: "Poly", Icon: Hexagon },
  { kind: "bezier", label: "Bézier", Icon: PenLine },
];

export function VectorPanel({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const {
    project,
    addStageLayer,
    addVecShape,
    updateVecShape,
    updateVecShapes,
    removeVecShape,
    updateStageLayer,
  } = useAnimStudio();
  const scene = project?.scenes.find((s) => s.id === sceneId);
  const shot = scene?.shots.find((sh) => sh.id === shotId);
  const [tool, setTool] = useState<VecShapeKind | "select" | "bucket" | "lasso">("rect");
  const [drawState, setDrawState] = useState<{ points: PathPoint[] } | null>(null);
  /* Drawing chunk AF-181/182: multi-shape selection set on the current layer */
  const [selSet, setSelSet] = useState<Set<string>>(new Set());
  /* Drawing chunk AF-184: live lasso polyline (viewport % coords) */
  const [lasso, setLasso] = useState<Array<{ x: number; y: number }> | null>(null);
  /* Drawing chunk AF-184: rect-grid snapping for the vector surface */
  const snapOn = shot?.stage.guides.snap === true;
  const gridSize = shot?.stage.guides.gridSize ?? 5;
  const snapPoint = (pt: PathPoint): PathPoint =>
    snapOn ? { ...pt, x: snapToGrid(pt.x, gridSize), y: snapToGrid(pt.y, gridSize) } : pt;
  const [selected, setSelected] = useState<{ layerId: string; shapeId: string } | null>(null);
  const [dragPt, setDragPt] = useState<{
    shapeId: string;
    ptIdx: number;
    handle: "anchor" | "h1" | "h2";
  } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const layers = shot?.layers ?? [];
  const selLayer = layers.find((l) => l.id === selected?.layerId) ?? null;
  const selShape = selLayer?.paths.find((v) => v.id === selected?.shapeId) ?? null;
  /* The surface draws the evaluated geometry — stored vector frame → shape keys
     → deformer stack — exactly what AnimStage paints, so the panel and the
     stage never disagree. Anchor/handle editing still writes the base paths. */
  const shownShapes = selLayer ? layerShapesAt(selLayer, 0) : [];

  const toLocal = (e: React.PointerEvent): PathPoint => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { id: "tmp", x: 50, y: 50, pressure: 1 };
    return {
      id: "tmp",
      x: Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100)),
      /* AF-161: capture real pointer pressure (mouse ≈ 0.5, pen/touch native) */
      pressure: e.pressure > 0 ? Math.min(1, Math.max(0.1, e.pressure)) : 1,
    };
  };

  /* AF-181: point-in-polygon hit test for lasso/bucket over shape bounds+points */
  const pointInShape = (px: number, py: number, v: VecShape): boolean => {
    if (v.kind === "rect" && v.points.length >= 2) {
      const a = v.points[0]!;
      const b = v.points[1]!;
      return (
        px >= Math.min(a.x, b.x) &&
        px <= Math.max(a.x, b.x) &&
        py >= Math.min(a.y, b.y) &&
        py <= Math.max(a.y, b.y)
      );
    }
    if (v.kind === "ellipse" && v.points.length >= 2) {
      const c = v.points[0]!;
      const r = v.points[1]!;
      const rx = Math.abs(c.x - r.x);
      const ry = Math.abs(c.y - r.y);
      if (rx <= 0 || ry <= 0) return false;
      return ((px - c.x) / rx) ** 2 + ((py - c.y) / ry) ** 2 <= 1;
    }
    if (v.points.length === 0) return false;
    // ray-casting polygon test over the anchor polygon
    let inside = false;
    const pts = v.points;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i]!.x;
      const yi = pts[i]!.y;
      const xj = pts[j]!.x;
      const yj = pts[j]!.y;
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };

  const surfaceDown = (e: React.PointerEvent) => {
    if (!selLayer || selLayer.locked) return;
    const raw = toLocal(e);
    const p = snapPoint(raw);
    if (tool === "lasso") {
      setLasso([raw]);
      return;
    }
    if (tool === "bucket") {
      // AF-170: tap-to-fill the topmost closed shape under the cursor
      const hit = [...shownShapes].reverse().find((v) => v.closed && pointInShape(raw.x, raw.y, v));
      if (!hit) return;
      updateVecShape(sceneId, shotId, selLayer.id, hit.id, { filled: true, color: bucketColor });
      return;
    }
    if (tool === "select") {
      // AF-181: toggle shapes under the cursor in/out of the selection set
      const hit = [...shownShapes].reverse().filter((v) => pointInShape(raw.x, raw.y, v));
      setSelSet((prev) => {
        const next = new Set(prev);
        if (hit.length === 0) {
          next.clear();
        } else {
          for (const v of hit) {
            if (next.has(v.id)) next.delete(v.id);
            else next.add(v.id);
          }
        }
        return next;
      });
      return;
    }
    if (tool === "polygon" || tool === "bezier" || tool === "freeform") {
      setDrawState((s) => ({ points: [...(s?.points ?? []), p] }));
      return;
    }
    // Two-point primitives: first click sets A, second commits
    setDrawState((s) => {
      if (!s) return { points: [p] };
      const shape = defaultVecShape(tool);
      addVecShape(sceneId, shotId, selLayer.id, {
        ...shape,
        points: [s.points[0]!, { ...p }],
      });
      return null;
    });
  };

  const surfaceMove = (e: React.PointerEvent) => {
    if (lasso) {
      setLasso((pts) => (pts ? [...pts, toLocal(e)] : pts));
      return;
    }
    if (dragPt && selLayer && selShape) {
      const p = toLocal(e);
      const points = selShape.points.map((pt, i) => {
        if (i !== dragPt.ptIdx) return pt;
        if (dragPt.handle === "anchor") return snapPoint({ ...pt, x: p.x, y: p.y });
        const hKey = dragPt.handle;
        return { ...pt, [hKey]: { x: p.x, y: p.y } };
      });
      updateVecShape(sceneId, shotId, selLayer.id, selShape.id, { points });
      return;
    }
    if (!drawState || !selLayer) return;
    // Live two-point preview
    if (tool !== "polygon" && tool !== "bezier" && tool !== "freeform") {
      setDrawState((s) => (s ? { ...s, live: toLocal(e) } : s));
    }
  };

  const surfaceUp = () => {
    setDragPt(null);
    if (!lasso) return;
    const poly = lasso;
    setLasso(null);
    if (!selLayer || poly.length < 3) {
      setSelSet(new Set());
      return;
    }
    // AF-181: select shapes whose first anchor falls inside the lasso polygon
    const inside = (x: number, y: number): boolean => {
      let hit = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i]!.x;
        const yi = poly[i]!.y;
        const xj = poly[j]!.x;
        const yj = poly[j]!.y;
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
      }
      return hit;
    };
    setSelSet(
      new Set(
        shownShapes
          .filter((v) => v.points.length > 0 && inside(v.points[0]!.x, v.points[0]!.y))
          .map((v) => v.id),
      ),
    );
  };

  /* AF-182: group affine transform around each shape's centroid — one undoable commit */
  const transformSelection = (scaleF: number, rotateDeg: number) => {
    if (!selLayer || selSet.size === 0) return;
    const rad = (rotateDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const updates: Array<{ shapeId: string; updates: VecShapeUpdates }> = selLayer.paths
      .filter((v) => selSet.has(v.id) && v.points.length > 0)
      .map((v) => {
        const cx = v.points.reduce((a, p) => a + p.x, 0) / v.points.length;
        const cy = v.points.reduce((a, p) => a + p.y, 0) / v.points.length;
        const xf = (px: number, py: number) => ({
          x: cx + ((px - cx) * cos - (py - cy) * sin) * scaleF,
          y: cy + ((px - cx) * sin + (py - cy) * cos) * scaleF,
        });
        return {
          shapeId: v.id,
          updates: {
            points: v.points.map((pt) => {
              const nx = xf(pt.x, pt.y);
              return {
                ...pt,
                x: nx.x,
                y: nx.y,
                ...(pt.h1 ? { h1: xf(pt.h1.x, pt.h1.y) } : {}),
                ...(pt.h2 ? { h2: xf(pt.h2.x, pt.h2.y) } : {}),
              };
            }),
          },
        };
      });
    if (updates.length === 0) return;
    updateVecShapes(sceneId, shotId, selLayer.id, updates);
  };

  const commitOpenPath = () => {
    if (!drawState || !selLayer || drawState.points.length < 2) {
      setDrawState(null);
      return;
    }
    const shape = defaultVecShape(tool === "polygon" ? "polygon" : "bezier");
    addVecShape(sceneId, shotId, selLayer.id, {
      ...shape,
      kind: tool === "polygon" ? "polygon" : "bezier",
      closed: tool === "polygon",
      points: drawState.points,
    });
    setDrawState(null);
  };

  const selectedShape = selShape;
  /* AF-170 bucket color; AF-161 pressure editing of the selected point; AF-179 gradient of the selected shape */
  const [bucketColor, setBucketColor] = useState("#e8c063");

  return (
    <div className="space-y-2.5 p-3">
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => setTool("rect")}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[9px] font-bold ${tool === "rect" ? "bg-gold/15 text-gold" : "bg-surface-raised text-muted-foreground"}`}
        >
          <Square className="size-3" /> Rect
        </button>
        <button
          type="button"
          onClick={() => setTool("ellipse")}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[9px] font-bold ${tool === "ellipse" ? "bg-gold/15 text-gold" : "bg-surface-raised text-muted-foreground"}`}
        >
          <Circle className="size-3" /> Ellipse
        </button>
        <button
          type="button"
          onClick={() => setTool("line")}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[9px] font-bold ${tool === "line" ? "bg-gold/15 text-gold" : "bg-surface-raised text-muted-foreground"}`}
        >
          <Minus className="size-3" /> Line
        </button>
        <button
          type="button"
          onClick={() => setTool("polygon")}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[9px] font-bold ${tool === "polygon" ? "bg-gold/15 text-gold" : "bg-surface-raised text-muted-foreground"}`}
        >
          <Hexagon className="size-3" /> Poly
        </button>
        <button
          type="button"
          onClick={() => setTool("bezier")}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[9px] font-bold ${tool === "bezier" ? "bg-gold/15 text-gold" : "bg-surface-raised text-muted-foreground"}`}
        >
          <PenLine className="size-3" /> Bézier
        </button>
        <button
          type="button"
          onClick={() => {
            setTool("select");
            setSelSet(new Set());
          }}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[9px] font-bold ${tool === "select" ? "bg-teal/15 text-teal" : "bg-surface-raised text-muted-foreground"}`}
          title="AF-181: tap shapes to multi-select; tap empty space to clear"
        >
          <MousePointer2 className="size-3" /> Select
        </button>
        <button
          type="button"
          onClick={() => {
            setTool("bucket");
            setSelSet(new Set());
          }}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[9px] font-bold ${tool === "bucket" ? "bg-teal/15 text-teal" : "bg-surface-raised text-muted-foreground"}`}
          title="AF-170: fill the topmost closed shape under the cursor"
        >
          <PaintBucket className="size-3" /> Bucket
        </button>
        <button
          type="button"
          onClick={() => {
            setTool("lasso");
            setSelSet(new Set());
          }}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[9px] font-bold ${tool === "lasso" ? "bg-teal/15 text-teal" : "bg-surface-raised text-muted-foreground"}`}
          title="AF-181: drag around shapes to select many"
        >
          <Lasso className="size-3" /> Lasso
        </button>
        {tool === "bucket" && (
          <input
            type="color"
            value={bucketColor}
            onChange={(e) => setBucketColor(e.target.value)}
            className="h-6 w-8 cursor-pointer rounded border border-border/30 bg-transparent"
            aria-label="Bucket fill color"
          />
        )}
        {drawState && (tool === "polygon" || tool === "bezier") && (
          <button
            type="button"
            onClick={commitOpenPath}
            className="rounded-lg bg-forge px-2 py-1 text-[9px] font-bold text-primary-foreground"
          >
            Done ({drawState.points.length} pts)
          </button>
        )}
      </div>

      {/* Layer picker (vector shapes live on stage layers) */}
      <div className="flex items-center gap-1.5">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/50">
          Layer
        </span>
        {layers.length === 0 && (
          <button
            type="button"
            onClick={() => {
              const id = addStageLayer(sceneId, shotId, "drawing");
              if (id) setSelected({ layerId: id, shapeId: "" });
            }}
            className="rounded-lg bg-forge px-2 py-0.5 text-[9px] font-bold text-primary-foreground"
          >
            + drawing layer
          </button>
        )}
        {layers.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() =>
              setSelected((s) => ({ layerId: l.id, shapeId: s?.layerId === l.id ? s.shapeId : "" }))
            }
            className={`rounded-lg border px-2 py-0.5 text-[9px] font-semibold ${selected?.layerId === l.id ? "border-gold/50 bg-gold/10 text-gold" : "border-border/30 bg-surface text-muted-foreground"}`}
          >
            {l.name}
          </button>
        ))}
      </div>

      {/* Editable vector surface */}
      <div className="overflow-hidden rounded-xl border border-border/40 bg-[oklch(0.06_0.01_265)]">
        <svg
          ref={svgRef}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="block h-40 w-full touch-none"
          onPointerDown={surfaceDown}
          onPointerMove={surfaceMove}
          onPointerUp={surfaceUp}
          onPointerLeave={surfaceUp}
        >
          <defs>
            {shownShapes
              .filter((v) => v.filled && v.gradient)
              .map((v) =>
                v.gradient!.kind === "linear" ? (
                  <linearGradient
                    key={v.id}
                    id={`grad_${v.id}`}
                    x1="0%"
                    y1="0%"
                    x2={`${Math.round(Math.cos((v.gradient!.angle * Math.PI) / 180) * 100)}%`}
                    y2={`${Math.round(Math.sin((v.gradient!.angle * Math.PI) / 180) * 100)}%`}
                  >
                    <stop offset="0%" stopColor={v.color} />
                    <stop offset="100%" stopColor={v.gradient!.to} />
                  </linearGradient>
                ) : (
                  <radialGradient key={v.id} id={`grad_${v.id}`}>
                    <stop offset="0%" stopColor={v.color} />
                    <stop offset="100%" stopColor={v.gradient!.to} />
                  </radialGradient>
                ),
              )}
          </defs>
          {shot?.stage.guides.showGridRect && (
            <g className="pointer-events-none" opacity={0.5}>
              {Array.from({ length: Math.floor(100 / Math.max(1, gridSize)) }, (_, i) => (
                <line
                  key={"gv" + i}
                  x1={(i + 1) * gridSize}
                  y1={0}
                  x2={(i + 1) * gridSize}
                  y2={100}
                  stroke="oklch(0.79 0.13 190 / 0.35)"
                  strokeWidth={0.2}
                />
              ))}
              {Array.from({ length: Math.floor(100 / Math.max(1, gridSize)) }, (_, i) => (
                <line
                  key={"gh" + i}
                  x1={0}
                  y1={(i + 1) * gridSize}
                  x2={100}
                  y2={(i + 1) * gridSize}
                  stroke="oklch(0.79 0.13 190 / 0.35)"
                  strokeWidth={0.2}
                />
              ))}
            </g>
          )}
          {lasso && lasso.length > 1 && (
            <path
              d={lasso.map((p, i) => (i === 0 ? "M" : "L") + p.x + " " + p.y).join(" ") + " Z"}
              fill="oklch(0.79 0.13 190 / 0.08)"
              stroke="oklch(0.79 0.13 190)"
              strokeWidth={0.4}
              strokeDasharray="1.5 1"
              className="pointer-events-none"
            />
          )}
          {shownShapes.map((v) => (
            <g key={v.id}>
              {v.kind === "line" &&
              v.points.length >= 2 &&
              v.points.some((p) => (p.pressure ?? 1) !== 1) ? (
                <path
                  d={lineTaperD(v.points[0]!, v.points[1]!, v.strokeWidth)}
                  fill={v.color}
                  stroke="none"
                  onClick={() => setSelected({ layerId: selLayer?.id ?? "", shapeId: v.id })}
                  style={{ cursor: "pointer" }}
                />
              ) : null}
              <path
                d={shapeD(v)}
                fill={v.filled && v.gradient ? `url(#grad_${v.id})` : v.filled ? v.color : "none"}
                fillOpacity={v.filled ? 0.25 : 0}
                stroke={v.color}
                strokeWidth={v.strokeWidth / 10}
                vectorEffect="non-scaling-stroke"
                onClick={() => setSelected({ layerId: selLayer?.id ?? "", shapeId: v.id })}
                style={{ cursor: "pointer" }}
              />
              {selSet.has(v.id) && (
                <path
                  d={shapeD(v)}
                  fill="none"
                  stroke="oklch(0.79 0.13 190)"
                  strokeWidth={1.2}
                  strokeDasharray="2 1.5"
                  className="pointer-events-none"
                />
              )}
              {selected?.shapeId === v.id &&
                (selShape?.id === v.id ? selShape.points : []).map((pt, i) => (
                  <g key={pt.id}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={0.9}
                      fill="oklch(0.82 0.16 72)"
                      className="cursor-move"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDragPt({ shapeId: v.id, ptIdx: i, handle: "anchor" });
                      }}
                    />
                    {pt.h1 && (
                      <>
                        <line
                          x1={pt.x}
                          y1={pt.y}
                          x2={pt.h1.x}
                          y2={pt.h1.y}
                          stroke="oklch(0.79 0.13 190 / 0.6)"
                          strokeWidth={0.3}
                        />
                        <circle
                          cx={pt.h1.x}
                          cy={pt.h1.y}
                          r={0.7}
                          fill="oklch(0.79 0.13 190)"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setDragPt({ shapeId: v.id, ptIdx: i, handle: "h1" });
                          }}
                        />
                      </>
                    )}
                    {pt.h2 && (
                      <>
                        <line
                          x1={pt.x}
                          y1={pt.y}
                          x2={pt.h2.x}
                          y2={pt.h2.y}
                          stroke="oklch(0.79 0.13 190 / 0.6)"
                          strokeWidth={0.3}
                        />
                        <circle
                          cx={pt.h2.x}
                          cy={pt.h2.y}
                          r={0.7}
                          fill="oklch(0.79 0.13 190)"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setDragPt({ shapeId: v.id, ptIdx: i, handle: "h2" });
                          }}
                        />
                      </>
                    )}
                  </g>
                ))}
            </g>
          ))}
          {/* Live draw preview */}
          {drawState && drawState.points.length > 0 && (
            <path
              d={
                drawState.points.length === 1
                  ? `M ${drawState.points[0]!.x} ${drawState.points[0]!.y}`
                  : pathD(drawState.points, false)
              }
              stroke="oklch(0.79 0.13 190 / 0.8)"
              strokeWidth={0.5}
              fill="none"
              strokeDasharray="2 1.5"
            />
          )}
        </svg>
      </div>
      <p className="px-1 text-[8px] text-muted-foreground/40">
        {tool === "polygon" || tool === "bezier"
          ? "Click to add points, then press Done. Drag gold anchors; teal dots are Bézier handles."
          : "Click twice on the surface to place the shape's two corners/ends."}
      </p>

      {/* Shape properties + point list */}
      {selectedShape && selLayer && (
        <div className="space-y-2 rounded-xl border border-border/20 bg-surface p-2.5">
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
              {selectedShape.kind} shape
            </span>
            <div className="ml-auto flex gap-1">
              <button
                type="button"
                onClick={() =>
                  updateVecShape(sceneId, shotId, selLayer.id, selectedShape.id, {
                    closed: !selectedShape.closed,
                  })
                }
                className="rounded border border-border/30 px-1.5 py-0.5 text-[8px] font-semibold text-muted-foreground"
              >
                {selectedShape.closed ? "Close" : "Open"}
              </button>
              <button
                type="button"
                onClick={() =>
                  updateVecShape(sceneId, shotId, selLayer.id, selectedShape.id, {
                    filled: !selectedShape.filled,
                  })
                }
                className="rounded border border-border/30 px-1.5 py-0.5 text-[8px] font-semibold text-muted-foreground"
              >
                {selectedShape.filled ? "Fill" : "Stroke"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const spec = defaultVecShape(selectedShape.kind);
                  addVecShape(sceneId, shotId, selLayer.id, {
                    ...spec,
                    kind: selectedShape.kind,
                    points: selectedShape.points,
                    closed: selectedShape.closed,
                    color: selectedShape.color,
                    strokeWidth: selectedShape.strokeWidth,
                    filled: selectedShape.filled,
                  });
                }}
                className="rounded p-1 text-muted-foreground/60 hover:text-gold"
                aria-label="Duplicate shape"
              >
                <Copy className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  removeVecShape(sceneId, shotId, selLayer.id, selectedShape.id);
                  setSelected({ layerId: selLayer.id, shapeId: "" });
                }}
                className="rounded p-1 text-muted-foreground/60 hover:text-red-400"
                aria-label="Delete shape"
              >
                <Trash2 className="size-3" />
              </button>
            </div>
          </div>
          {selSet.size > 0 && selLayer && (
            <div className="flex items-center gap-1.5 rounded-lg border border-teal/30 bg-teal/[0.06] p-1.5">
              <span className="text-[9px] font-bold text-teal">{selSet.size} selected</span>
              <button
                type="button"
                onClick={() => transformSelection(1.1, 0)}
                className="rounded border border-border/30 px-1.5 py-0.5 text-[8px] font-bold text-foreground/70"
              >
                +10%
              </button>
              <button
                type="button"
                onClick={() => transformSelection(0.9, 0)}
                className="rounded border border-border/30 px-1.5 py-0.5 text-[8px] font-bold text-foreground/70"
              >
                −10%
              </button>
              <button
                type="button"
                onClick={() => transformSelection(1, 15)}
                className="rounded border border-border/30 px-1.5 py-0.5 text-[8px] font-bold text-foreground/70"
              >
                ↻15°
              </button>
              <button
                type="button"
                onClick={() => transformSelection(1, -15)}
                className="rounded border border-border/30 px-1.5 py-0.5 text-[8px] font-bold text-foreground/70"
              >
                ↺15°
              </button>
              <button
                type="button"
                onClick={() => setSelSet(new Set())}
                className="ml-auto text-[8px] text-muted-foreground/60 hover:text-foreground"
              >
                clear
              </button>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[9px] font-semibold text-muted-foreground">
              Width: {selectedShape.strokeWidth}
              <input
                type="range"
                min={1}
                max={20}
                value={selectedShape.strokeWidth}
                onChange={(e) =>
                  updateVecShape(sceneId, shotId, selLayer.id, selectedShape.id, {
                    strokeWidth: Number(e.target.value),
                  })
                }
                className="mt-1 w-full accent-gold"
              />
            </label>
            <label className="flex items-end gap-1.5 text-[9px] font-semibold text-muted-foreground">
              Color
              <input
                type="color"
                value={selectedShape.color.startsWith("oklch") ? "#e8c063" : selectedShape.color}
                onChange={(e) =>
                  updateVecShape(sceneId, shotId, selLayer.id, selectedShape.id, {
                    color: e.target.value,
                  })
                }
                className="h-6 w-10 cursor-pointer rounded border border-border/30 bg-transparent"
              />
            </label>
          </div>
          {/* AF-179 gradient fill editor */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                updateVecShape(sceneId, shotId, selLayer.id, selectedShape.id, {
                  gradient: selectedShape.gradient
                    ? undefined
                    : { kind: "linear", to: "oklch(0.79 0.13 190)", angle: 45 },
                })
              }
              className={`rounded border px-1.5 py-0.5 text-[8px] font-semibold ${
                selectedShape.gradient
                  ? "border-teal/40 bg-teal/10 text-teal"
                  : "border-border/30 text-muted-foreground"
              }`}
            >
              {selectedShape.gradient ? "Gradient on" : "Gradient off"}
            </button>
            {selectedShape.gradient && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    updateVecShape(sceneId, shotId, selLayer.id, selectedShape.id, {
                      gradient: {
                        ...selectedShape.gradient!,
                        kind: selectedShape.gradient!.kind === "linear" ? "radial" : "linear",
                      },
                    })
                  }
                  className="rounded border border-border/30 px-1.5 py-0.5 text-[8px] font-semibold text-muted-foreground"
                >
                  {selectedShape.gradient.kind}
                </button>
                <input
                  type="color"
                  value={
                    selectedShape.gradient.to.startsWith("oklch")
                      ? "#2dd4bf"
                      : selectedShape.gradient.to
                  }
                  onChange={(e) =>
                    updateVecShape(sceneId, shotId, selLayer.id, selectedShape.id, {
                      gradient: { ...selectedShape.gradient!, to: e.target.value },
                    })
                  }
                  className="h-6 w-8 cursor-pointer rounded border border-border/30 bg-transparent"
                  aria-label="Gradient end color"
                />
                {selectedShape.gradient.kind === "linear" && (
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={selectedShape.gradient.angle}
                    onChange={(e) =>
                      updateVecShape(sceneId, shotId, selLayer.id, selectedShape.id, {
                        gradient: { ...selectedShape.gradient!, angle: Number(e.target.value) },
                      })
                    }
                    className="w-20 accent-gold"
                    aria-label="Gradient angle"
                  />
                )}
              </>
            )}
          </div>
          {/* Per-point numeric editing + handle toggles */}
          <div className="space-y-1">
            {selectedShape.points.map((pt, i) => (
              <div
                key={pt.id}
                className="flex items-center gap-1.5 text-[9px] text-muted-foreground"
              >
                <span className="w-10 font-mono text-gold/70">P{i + 1}</span>
                <input
                  type="number"
                  value={Math.round(pt.x)}
                  onChange={(e) => {
                    const points = selectedShape.points.map((q, j) =>
                      j === i ? { ...q, x: Number(e.target.value) } : q,
                    );
                    updateVecShape(sceneId, shotId, selLayer.id, selectedShape.id, { points });
                  }}
                  className="w-14 rounded border border-border/30 bg-surface px-1 py-0.5 font-mono"
                  aria-label={`Point ${i + 1} x`}
                />
                <input
                  type="number"
                  value={Math.round(pt.y)}
                  onChange={(e) => {
                    const points = selectedShape.points.map((q, j) =>
                      j === i ? { ...q, y: Number(e.target.value) } : q,
                    );
                    updateVecShape(sceneId, shotId, selLayer.id, selectedShape.id, { points });
                  }}
                  className="w-14 rounded border border-border/30 bg-surface px-1 py-0.5 font-mono"
                  aria-label={`Point ${i + 1} y`}
                />
                <button
                  type="button"
                  onClick={() => {
                    const points = selectedShape.points.map((q, j) =>
                      j === i
                        ? pt.h1
                          ? { ...q, h1: { x: pt.x + 8, y: pt.y - 8 } }
                          : (() => {
                              const { h1: _drop, ...rest } = q;
                              return rest;
                            })()
                        : q,
                    );
                    updateVecShape(sceneId, shotId, selLayer.id, selectedShape.id, { points });
                  }}
                  className={`rounded px-1.5 py-0.5 text-[8px] font-bold ${pt.h1 ? "bg-teal/15 text-teal" : "bg-surface-raised text-muted-foreground/50"}`}
                  title="Toggle Bézier handle"
                >
                  h1
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const points = selectedShape.points.map((q, j) =>
                      j === i
                        ? pt.h2
                          ? { ...q, h2: { x: pt.x - 8, y: pt.y + 8 } }
                          : (() => {
                              const { h2: _drop, ...rest } = q;
                              return rest;
                            })()
                        : q,
                    );
                    updateVecShape(sceneId, shotId, selLayer.id, selectedShape.id, { points });
                  }}
                  className={`rounded px-1.5 py-0.5 text-[8px] font-bold ${pt.h2 ? "bg-teal/15 text-teal" : "bg-surface-raised text-muted-foreground/50"}`}
                  title="Toggle Bézier handle"
                >
                  h2
                </button>
                <label
                  className="ml-auto flex items-center gap-1"
                  title="Pressure at this anchor (drives tapered line width)"
                >
                  <span className="text-[8px] text-muted-foreground/60">P</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round((pt.pressure ?? 1) * 100)}
                    onChange={(ev) => {
                      const points = selectedShape.points.map((q, j) =>
                        j === i ? { ...q, pressure: Number(ev.target.value) / 100 } : q,
                      );
                      updateVecShape(sceneId, shotId, selLayer.id, selectedShape.id, { points });
                    }}
                    className="w-16 accent-teal"
                    aria-label={`Point ${i + 1} pressure`}
                  />
                  <span className="w-6 font-mono text-[8px]">
                    {Math.round((pt.pressure ?? 1) * 100)}
                  </span>
                </label>
                {selectedShape.points.length > 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      const points = selectedShape.points.filter((_, j) => j !== i);
                      updateVecShape(sceneId, shotId, selLayer.id, selectedShape.id, { points });
                    }}
                    className="rounded p-0.5 text-muted-foreground/40 hover:text-red-400"
                    aria-label={`Remove point ${i + 1}`}
                  >
                    <Trash2 className="size-2.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      {selected && selLayer && !selectedShape && (
        <p className="px-1 text-[9px] text-muted-foreground/50">
          {selLayer.paths.length === 0
            ? "Pick a tool above and click the surface to draw."
            : "Click a shape on the surface to edit it."}
        </p>
      )}
      {selLayer && selLayer.paths.length > 0 && (
        <p className="px-1 text-[8px] text-muted-foreground/40">
          {selLayer.paths.length} shape{selLayer.paths.length === 1 ? "" : "s"} on {selLayer.name} —
          render on stage follows the layer's transform &amp; keyframes.
        </p>
      )}
    </div>
  );
}

/* ═══════════════ #8/#9 — Motion path planner & path animation ═══════════════ */

export function MotionPathPanel({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const { project, updateMotionPath } = useAnimStudio();
  const scene = project?.scenes.find((s) => s.id === sceneId);
  const shot = scene?.shots.find((sh) => sh.id === shotId);
  const fps = project?.meta.fps ?? 24;
  const total = shot?.duration ?? 4;
  const mp = shot?.motionPath;
  const layers = shot?.layers ?? [];
  const [mode, setMode] = useState<"edit" | "keys">("edit");
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const rafRef = useRef<number | null>(null);

  /* Playback preview of the attached layer along the path */
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setT((prev) => {
        const next = prev + dt;
        return next >= total ? 0 : next;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [playing, total]);

  const toLocal = (e: React.PointerEvent): PathPoint => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { id: "tmp", x: 50, y: 50, pressure: 1 };
    return {
      id: "tmp",
      x: Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100)),
      /* AF-161: capture real pointer pressure (mouse ≈ 0.5, pen/touch native) */
      pressure: e.pressure > 0 ? Math.min(1, Math.max(0.1, e.pressure)) : 1,
    };
  };

  if (!mp) return null;
  const attached = layers.find((l) => l.id === mp.attachedLayerId) ?? null;

  /** Sample the path timing at time t using the path's keys (existing keyframe model). */
  const uAt = (time: number): number => {
    if (mp.keys.length === 0) return 0;
    const ks = [...mp.keys].sort((a, b) => a.t - b.t);
    if (time <= ks[0]!.t) return ks[0]!.u;
    const lastK = ks[ks.length - 1]!;
    if (time >= lastK.t) return lastK.u;
    for (let i = 0; i < ks.length - 1; i++) {
      const a = ks[i]!;
      const b = ks[i + 1]!;
      if (time >= a.t && time <= b.t) {
        const raw = (time - a.t) / (b.t - a.t || 1);
        const eased =
          b.ease === "ease-in"
            ? raw * raw
            : b.ease === "ease-out"
              ? raw * (2 - raw)
              : b.ease === "ease-in-out"
                ? raw * raw * (3 - 2 * raw)
                : raw;
        return a.u + (b.u - a.u) * eased;
      }
    }
    return 0;
  };

  const pos = pathPosAt(mp.points, uAt(t));
  const dirVec = (() => {
    const u1 = pathPosAt(mp.points, Math.max(0, uAt(t) - 0.02));
    const u2 = pathPosAt(mp.points, Math.min(1, uAt(t) + 0.02));
    if (!u1 || !u2) return null;
    return { dx: u2.x - u1.x, dy: u2.y - u1.y };
  })();

  const surfaceDown = (e: React.PointerEvent) => {
    if (!mp.enabled) return;
    const p = toLocal(e);
    const points = [...mp.points, p];
    // Default timing keys: linear start/end on first creation
    const keys =
      mp.keys.length === 0
        ? [
            { id: `mk_${Date.now()}_a`, t: 0, u: 0, ease: "linear" as LayerEase },
            { id: `mk_${Date.now()}_b`, t: total, u: 1, ease: "linear" as LayerEase },
          ]
        : mp.keys;
    updateMotionPath(sceneId, shotId, { points, keys, enabled: true });
  };

  const surfaceMove = (e: React.PointerEvent) => {
    if (dragIdx == null || !mp.enabled) return;
    const p = toLocal(e);
    const points = mp.points.map((pt, i) => (i === dragIdx ? { ...pt, x: p.x, y: p.y } : pt));
    updateMotionPath(sceneId, shotId, { points });
  };

  return (
    <div className="space-y-2.5 p-3">
      <div className="flex items-center gap-2">
        <Route className="size-3.5 text-gold" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Motion path
        </span>
        <button
          type="button"
          onClick={() => updateMotionPath(sceneId, shotId, { enabled: !mp.enabled })}
          className={`ml-auto rounded-full px-2 py-0.5 text-[9px] font-bold ${mp.enabled ? "bg-gold/15 text-gold" : "bg-surface-raised text-muted-foreground"}`}
        >
          {mp.enabled ? "On" : "Off"}
        </button>
      </div>

      {/* Attach a layer */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/50">
          Follow
        </span>
        {layers.length === 0 && (
          <span className="text-[9px] text-muted-foreground/50">Add a layer first</span>
        )}
        {layers.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => updateMotionPath(sceneId, shotId, { attachedLayerId: l.id })}
            className={`rounded-lg border px-2 py-0.5 text-[9px] font-semibold ${mp.attachedLayerId === l.id ? "border-gold/50 bg-gold/10 text-gold" : "border-border/30 bg-surface text-muted-foreground"}`}
          >
            {l.name}
          </button>
        ))}
        {attached && (
          <label className="ml-1 flex items-center gap-1 text-[9px] font-semibold text-muted-foreground">
            <input
              type="checkbox"
              checked={mp.orient}
              onChange={(e) => updateMotionPath(sceneId, shotId, { orient: e.target.checked })}
              className="accent-gold"
            />
            Orient to path
          </label>
        )}
        {/* Motion & timing core: direction, start offset and stage ghost trail */}
        {attached && (
          <>
            <label className="ml-1 flex items-center gap-1 text-[9px] font-semibold text-muted-foreground">
              <input
                type="checkbox"
                checked={mp.reverse === true}
                onChange={(e) => updateMotionPath(sceneId, shotId, { reverse: e.target.checked })}
                className="accent-gold"
              />
              Reverse
            </label>
            <label className="flex items-center gap-1 text-[9px] font-semibold text-muted-foreground">
              <input
                type="checkbox"
                checked={mp.ghost !== false}
                onChange={(e) => updateMotionPath(sceneId, shotId, { ghost: e.target.checked })}
                className="accent-gold"
              />
              Ghost on stage
            </label>
            <label className="flex items-center gap-1 text-[9px] font-semibold text-muted-foreground">
              Offset {((mp.offset ?? 0) * 1000).toFixed(0)}ms
              <input
                type="range"
                min={0}
                max={Math.max(0.5, total / 2)}
                step={1 / fps}
                value={mp.offset ?? 0}
                onChange={(e) =>
                  updateMotionPath(sceneId, shotId, { offset: Number(e.target.value) })
                }
                className="w-16 accent-gold"
                aria-label="Path start offset"
              />
            </label>
          </>
        )}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => setMode("edit")}
          className={`rounded-lg px-2 py-0.5 text-[9px] font-bold ${mode === "edit" ? "bg-gold/15 text-gold" : "bg-surface-raised text-muted-foreground"}`}
        >
          Path
        </button>
        <button
          type="button"
          onClick={() => setMode("keys")}
          className={`flex items-center gap-1 rounded-lg px-2 py-0.5 text-[9px] font-bold ${mode === "keys" ? "bg-gold/15 text-gold" : "bg-surface-raised text-muted-foreground"}`}
        >
          <GitCommitHorizontal className="size-3" /> Timing
        </button>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="grid size-6 place-items-center rounded-full bg-foreground/90 text-background"
            aria-label={playing ? "Pause" : "Play path preview"}
          >
            {playing ? <Pause className="size-3" /> : <Play className="ml-0.5 size-3" />}
          </button>
          <span className="w-12 text-right font-mono text-[9px] tabular-nums text-muted-foreground">
            {(mp.points.length > 0 ? uAt(t) : 0).toFixed(2)}u
          </span>
        </div>
      </div>

      {/* Surface */}
      <div className="overflow-hidden rounded-xl border border-border/40 bg-[oklch(0.06_0.01_265)]">
        <svg
          ref={svgRef}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="block h-40 w-full touch-none"
          onPointerDown={surfaceDown}
          onPointerMove={surfaceMove}
          onPointerUp={() => setDragIdx(null)}
          onPointerLeave={() => setDragIdx(null)}
        >
          {mp.points.length > 1 && (
            <path
              d={pathD(mp.points, false)}
              stroke="oklch(0.79 0.13 190 / 0.7)"
              strokeWidth={0.6}
              fill="none"
              strokeDasharray="2.5 1.5"
            />
          )}
          {mp.points.map((pt, i) => (
            <circle
              key={pt.id}
              cx={pt.x}
              cy={pt.y}
              r={1.1}
              fill="oklch(0.82 0.16 72)"
              className="cursor-move"
              onPointerDown={(e) => {
                e.stopPropagation();
                setDragIdx(i);
              }}
            />
          ))}
          {/* Attached layer ghost follows the sampled position */}
          {attached && pos && (
            <g
              transform={`translate(${pos.x} ${pos.y})${dirVec && mp.orient ? ` rotate(${(Math.atan2(dirVec.dy, dirVec.dx) * 180) / Math.PI})` : ""}`}
            >
              <rect
                x={-4}
                y={-3}
                width={8}
                height={6}
                rx={1}
                fill={attached.color}
                fillOpacity={0.6}
                stroke={attached.color}
              />
              <text x={0} y={-4.5} textAnchor="middle" fontSize={3} fill={attached.color}>
                {attached.name.slice(0, 8)}
              </text>
            </g>
          )}
        </svg>
      </div>
      <p className="px-1 text-[8px] text-muted-foreground/40">
        {mp.enabled
          ? "Click the surface to add path points. Drag gold dots to reshape. Switch to Timing for start/end + easing."
          : "Enable the path, click to add points, attach a layer, then press play."}
      </p>

      {/* Timing keys — the path animation timeline (uses keyframe model) */}
      {mode === "keys" && (
        <div className="space-y-1.5 rounded-xl border border-border/20 bg-surface p-2.5">
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
              Timing keys
            </span>
            <button
              type="button"
              onClick={() =>
                updateMotionPath(sceneId, shotId, {
                  keys: [
                    ...mp.keys,
                    {
                      id: `mk_${Date.now()}`,
                      t: Math.round(t * 100) / 100,
                      u: Math.round(uAt(t) * 100) / 100,
                      ease: "linear" as LayerEase,
                    },
                  ],
                })
              }
              className="ml-auto rounded bg-forge px-2 py-0.5 text-[8px] font-bold text-primary-foreground"
            >
              + key @ playhead
            </button>
          </div>
          {mp.keys.length === 0 && (
            <p className="text-[9px] text-muted-foreground/50">No timing keys yet.</p>
          )}
          {[...mp.keys]
            .sort((a, b) => a.t - b.t)
            .map((k) => (
              <div
                key={k.id}
                className="flex items-center gap-1.5 text-[9px] text-muted-foreground"
              >
                <span className="font-mono text-gold/70">{k.t.toFixed(2)}s</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(k.u * 100)}
                  onChange={(e) =>
                    updateMotionPath(sceneId, shotId, {
                      keys: mp.keys.map((x) =>
                        x.id === k.id ? { ...x, u: Number(e.target.value) / 100 } : x,
                      ),
                    })
                  }
                  className="min-w-0 flex-1 accent-gold"
                  aria-label={`Progress at ${k.t.toFixed(2)}s`}
                />
                {/* Motion & timing core: editable key time (clamped into the shot,
                    deduped by the same 0.02s rule the layer ops use) */}
                <input
                  type="number"
                  min={0}
                  max={total}
                  step={1 / fps}
                  value={k.t}
                  onChange={(e) => {
                    const nt = clampKeyTime(Number(e.target.value), total);
                    // Reject exact collisions (same 0.02s dedupe rule as layers).
                    if (mp.keys.some((x) => x.id !== k.id && Math.abs(x.t - nt) < 0.02)) return;
                    updateMotionPath(sceneId, shotId, {
                      keys: mp.keys
                        .map((x) => (x.id === k.id ? { ...x, t: nt } : x))
                        .sort((a, b) => a.t - b.t),
                    });
                  }}
                  className="w-12 rounded border border-border/20 bg-transparent px-0.5 text-center font-mono text-[8px] outline-none"
                  aria-label="Key time seconds"
                />
                <select
                  value={k.ease}
                  onChange={(e) =>
                    updateMotionPath(sceneId, shotId, {
                      keys: mp.keys.map((x) =>
                        x.id === k.id ? { ...x, ease: e.target.value as LayerEase } : x,
                      ),
                    })
                  }
                  className="rounded border border-border/30 bg-surface px-0.5 py-0.5 text-[8px]"
                  aria-label="Easing"
                >
                  <option value="linear">lin</option>
                  <option value="ease-in">in</option>
                  <option value="ease-out">out</option>
                  <option value="ease-in-out">in-out</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    updateMotionPath(sceneId, shotId, {
                      keys: mp.keys.filter((x) => x.id !== k.id),
                    })
                  }
                  className="rounded p-0.5 text-muted-foreground/40 hover:text-red-400"
                  aria-label="Remove key"
                >
                  <Trash2 className="size-2.5" />
                </button>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════ #10 — Animation curve editor (existing layer keyframes) ═══════════════ */

const PROPS: Array<{ prop: LayerProp; label: string }> = [
  { prop: "x", label: "X" },
  { prop: "y", label: "Y" },
  { prop: "rotation", label: "Rot" },
  { prop: "scale", label: "Scale" },
  { prop: "opacity", label: "Opacity" },
];

export function CurveEditorPanel({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const { project, updateLayerKeyframe, removeLayerKeyframe, addLayerKeyframe } = useAnimStudio();
  const scene = project?.scenes.find((s) => s.id === sceneId);
  const shot = scene?.shots.find((sh) => sh.id === shotId);
  const fps = project?.meta.fps ?? 24;
  const total = shot?.duration ?? 4;
  const layers = shot?.layers ?? [];
  const [layerId, setLayerId] = useState<string | null>(null);
  const [prop, setProp] = useState<LayerProp>("x");
  const [selKf, setSelKf] = useState<string | null>(null);
  const W = 300;
  const H = 120;

  const layer = layers.find((l) => l.id === layerId) ?? layers[0] ?? null;
  const kfs = useMemo(
    () => (layer ? layer.keyframes.filter((k) => k.prop === prop).sort((a, b) => a.t - b.t) : []),
    [layer, prop],
  );
  const selected = kfs.find((k) => k.id === selKf) ?? null;

  /* Value → chart-y mapping (min/max of this prop's keys ± padding) */
  const { yMin, yMax } = useMemo(() => {
    const vals = kfs.map((k) => k.value);
    if (vals.length === 0) return { yMin: 0, yMax: 100 };
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const pad = Math.max(5, (hi - lo) * 0.15);
    return { yMin: lo - pad, yMax: hi + pad };
  }, [kfs]);

  const toX = (t: number) => (total > 0 ? (t / total) * W : 0);
  const toY = (v: number) => H - ((v - yMin) / (yMax - yMin || 1)) * H;
  const fromX = (x: number) => (W > 0 ? (x / W) * total : 0);

  /** Full curve polyline incl. cubic easing between keys. */
  const curvePts = useMemo(() => {
    if (kfs.length === 0) return "";
    const pts: string[] = [];
    for (let i = 0; i < kfs.length - 1; i++) {
      const a = kfs[i]!;
      const b = kfs[i + 1]!;
      const steps = 24;
      for (let s = 0; s <= steps; s++) {
        const tt = a.t + ((b.t - a.t) * s) / steps;
        pts.push(`${toX(tt).toFixed(1)},${toY(layerValueAt(layer!, prop, tt)).toFixed(1)}`);
      }
    }
    const last = kfs[kfs.length - 1]!;
    pts.push(`${toX(last.t).toFixed(1)},${toY(last.value).toFixed(1)}`);
    return `M ${pts.join(" L ")}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kfs, prop, total, yMin, yMax, layer]);

  /**
   * Pre-curve (raw linear/ease-agnostic) interpolation of VALUES between keys —
   * shows timing shaping independently of value interpolation. Motion & timing
   * core: delegates to the ONE shared sampler (identical math to playback).
   */
  const selectedEaseSample = (
    ease: LayerEase,
    cubic: [number, number, number, number] | undefined,
    raw: number,
  ): number => easeValueAt(ease, cubic, raw);

  return (
    <div className="space-y-2.5 p-3">
      <div className="flex items-center gap-2">
        <AudioWaveform className="size-3.5 text-gold" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Curve editor
        </span>
      </div>

      {/* Layer + property pickers */}
      <div className="flex flex-wrap items-center gap-1.5">
        {layers.length === 0 && (
          <span className="text-[9px] text-muted-foreground/50">
            Add a layer with keyframes first
          </span>
        )}
        {layers.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => {
              setLayerId(l.id);
              setSelKf(null);
            }}
            className={`rounded-lg border px-2 py-0.5 text-[9px] font-semibold ${layer?.id === l.id ? "border-gold/50 bg-gold/10 text-gold" : "border-border/30 bg-surface text-muted-foreground"}`}
          >
            {l.name}
          </button>
        ))}
      </div>
      {layer && (
        <div className="flex items-center gap-1">
          {PROPS.map(({ prop: p, label }) => {
            const count = layer.keyframes.filter((k) => k.prop === p).length;
            return (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setProp(p);
                  setSelKf(null);
                }}
                className={`rounded-lg px-1.5 py-0.5 text-[9px] font-bold ${prop === p ? "bg-gold/15 text-gold" : "bg-surface-raised text-muted-foreground"} ${count === 0 ? "opacity-40" : ""}`}
                title={count === 0 ? "No keyframes on this property" : `${count} keyframes`}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {/* Curve canvas */}
      {layer && (
        <div className="overflow-hidden rounded-xl border border-border/40 bg-[oklch(0.06_0.01_265)]">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="block h-32 w-full"
            role="img"
            aria-label="Animation curve"
          >
            {/* grid */}
            {[0.25, 0.5, 0.75].map((g) => (
              <line
                key={g}
                x1={0}
                y1={H * g}
                x2={W}
                y2={H * g}
                stroke="oklch(1 0 0 / 0.06)"
                strokeWidth={1}
              />
            ))}
            {kfs.length > 1 && (
              <path d={curvePts} stroke="oklch(0.82 0.16 72)" strokeWidth={1.5} fill="none" />
            )}
            {/* keyframe dots — draggable horizontally (time) */}
            {kfs.map((k) => (
              <g key={k.id}>
                <circle
                  cx={toX(k.t)}
                  cy={toY(k.value)}
                  r={4}
                  fill={k.id === selKf ? "oklch(0.96 0.005 250)" : "oklch(0.82 0.16 72)"}
                  className="cursor-ew-resize"
                  onPointerDown={() => setSelKf(k.id)}
                />
                <text
                  x={toX(k.t)}
                  y={toY(k.value) - 7}
                  textAnchor="middle"
                  fontSize={6}
                  fill="oklch(1 0 0 / 0.45)"
                >
                  {k.t.toFixed(2)}s
                </text>
              </g>
            ))}
            {kfs.length === 0 && (
              <text x={W / 2} y={H / 2} textAnchor="middle" fontSize={9} fill="oklch(1 0 0 / 0.35)">
                No keyframes on {prop} — set keys in the Inspector
              </text>
            )}
          </svg>
        </div>
      )}

      {/* Motion & timing core: deterministic spacing workflow (pure math —
          explicitly NOT AI inbetweening). Re-times this property's keys with
          the same curves playback uses; undo steps back one key at a time. */}
      {layer && kfs.length >= 2 && (
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-border/20 bg-surface p-2">
          <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/50">
            Spacing
          </span>
          {(["even", "ease-in", "ease-out", "ease-in-out"] as SpacingPreset[]).map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => {
                const shifted = respaceKeyframeTimes(kfs, sp, 0, total);
                // Applied through the existing per-key update op — each changed
                // key lands as its own undoable commit (ids preserved, order
                // sorted by the op). Honest: undo steps back one key at a time.
                for (const k of shifted) {
                  const cur = kfs.find((x) => x.id === k.id);
                  if (cur && Math.abs(cur.t - k.t) > 1e-6) {
                    updateLayerKeyframe(sceneId, shotId, layer.id, k.id, { t: k.t });
                  }
                }
                setSelKf(null);
              }}
              className="rounded bg-surface-raised px-1.5 py-0.5 text-[8px] font-bold text-muted-foreground hover:text-gold"
              title={`Re-space ${prop} keys: ${sp}`}
            >
              {sp}
            </button>
          ))}
        </div>
      )}

      {/* Selected keyframe editor: time, value, easing, cubic handles */}
      {layer && selected && (
        <div className="space-y-2 rounded-xl border border-gold/25 bg-gold/[0.04] p-2.5">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[9px] font-semibold text-muted-foreground">
              Time: {selected.t.toFixed(2)}s
              <input
                type="range"
                min={0}
                max={total}
                step={1 / fps}
                value={selected.t}
                onChange={(e) =>
                  updateLayerKeyframe(sceneId, shotId, layer.id, selected.id, {
                    t: Number(e.target.value),
                  })
                }
                className="mt-1 w-full accent-gold"
              />
            </label>
            <label className="text-[9px] font-semibold text-muted-foreground">
              Value: {Math.round(selected.value * 10) / 10}
              <input
                type="range"
                min={Math.round(yMin)}
                max={Math.round(yMax)}
                value={Math.round(selected.value)}
                onChange={(e) =>
                  updateLayerKeyframe(sceneId, shotId, layer.id, selected.id, {
                    value: Number(e.target.value),
                  })
                }
                className="mt-1 w-full accent-gold"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {(["linear", "ease-in", "ease-out", "ease-in-out"] as LayerEase[]).map((e) => (
              <button
                key={e}
                type="button"
                onClick={() =>
                  updateLayerKeyframe(sceneId, shotId, layer.id, selected.id, {
                    ease: e,
                    cubic: undefined,
                  })
                }
                className={`rounded px-1.5 py-0.5 text-[8px] font-bold ${selected.ease === e && !selected.cubic ? "bg-gold/20 text-gold" : "bg-surface-raised text-muted-foreground"}`}
              >
                {e}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                updateLayerKeyframe(sceneId, shotId, layer.id, selected.id, {
                  cubic: [0.42, 0, 0.58, 1],
                })
              }
              className={`ml-1 rounded px-1.5 py-0.5 text-[8px] font-bold ${selected.cubic ? "bg-teal/20 text-teal" : "bg-surface-raised text-muted-foreground"}`}
              title="Custom cubic-bézier easing"
            >
              bezier
            </button>
          </div>
          {selected.cubic && (
            <div className="grid grid-cols-4 gap-1.5">
              {(["x1", "y1", "x2", "y2"] as const).map((k, idx) => (
                <label key={k} className="text-[8px] font-semibold text-muted-foreground">
                  {k}: {selected.cubic![idx]}
                  <input
                    type="number"
                    step={0.05}
                    min={k.startsWith("x") ? 0 : -2}
                    max={k.startsWith("x") ? 1 : 3}
                    value={selected.cubic![idx]}
                    onChange={(e) => {
                      const next = [...selected.cubic!] as [number, number, number, number];
                      next[idx] = Number(e.target.value);
                      updateLayerKeyframe(sceneId, shotId, layer.id, selected.id, { cubic: next });
                    }}
                    className="mt-0.5 w-full rounded border border-border/30 bg-surface px-1 py-0.5 font-mono text-[9px]"
                  />
                </label>
              ))}
            </div>
          )}
          {/* Ease preview strip for the selected segment */}
          <div className="flex h-6 items-end gap-px overflow-hidden rounded bg-surface-raised">
            {Array.from({ length: 40 }, (_, i) => {
              const raw = i / 39;
              const v = selectedEaseSample(selected.ease, selected.cubic, raw);
              return (
                <div key={i} className="w-full bg-gold/70" style={{ height: `${8 + v * 88}%` }} />
              );
            })}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                removeLayerKeyframe(sceneId, shotId, layer.id, selected.id);
                setSelKf(null);
              }}
              className="flex items-center gap-1 rounded-lg border border-border/30 px-2 py-0.5 text-[8px] font-semibold text-muted-foreground hover:text-red-400"
            >
              <Trash2 className="size-3" /> Delete key
            </button>
          </div>
        </div>
      )}
      <p className="px-1 text-[8px] text-muted-foreground/40">
        Edits apply to the existing layer keyframes ({kfs.length} on {prop}) — the stage, Inspector
        and timeline all read the same keys. Set new keys by dragging layers on the stage at a
        playhead time.
      </p>
    </div>
  );
}
