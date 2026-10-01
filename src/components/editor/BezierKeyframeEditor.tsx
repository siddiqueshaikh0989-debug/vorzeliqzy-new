/**
 * Vorzeliqzy Bézier Keyframe Editor
 * ──────────────────────────────────
 * Interactive visual editor for keyframe curves with Bézier handles.
 * Supports drag-to-manipulate control points, handle adjustment,
 * and real-time preview of animation curves.
 *
 * Layout:
 *   ┌─────────────────────────────────┐
 *   │ Property selector               │
 *   │ ┌─────────────────────────────┐ │
 *   │ │  Graph area with curves     │ │
 *   │ │  (Bézier handles, keyframes)│ │
 *   │ └─────────────────────────────┘ │
 *   │ Keyframe list / Easing presets  │
 *   └─────────────────────────────────┘
 */

import { useState, useRef, useCallback, useMemo } from "react";
import {
  Diamond,
  Plus,
  Trash2,
  Copy,
  ChevronDown,
  ChevronRight,
  Lock,
  Unlock,
  RotateCcw,
  Eye,
  EyeOff,
} from "lucide-react";
import { useEditor, type ClipKeyframe } from "./EditorContext";
import {
  interpolateProperty,
  createDefaultKeyframe,
  ANIMATABLE_PROPERTIES,
} from "@/lib/engine/keyframe-engine";
import type { BezierKeyframe } from "@/lib/engine/types";

/* ═══════════════════════════════════════════════════
   Section Component
   ═══════════════════════════════════════════════════ */

function Section({
  title,
  icon: Icon,
  defaultOpen = true,
  children,
}: {
  title: string;
  icon: typeof Diamond;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-1.5 px-3 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors"
      >
        {open ? (
          <ChevronDown className="size-3 text-gold/50" />
        ) : (
          <ChevronRight className="size-3 text-muted-foreground/50" />
        )}
        <Icon className="size-3 text-muted-foreground/40" />
        <span className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50">
          {title}
        </span>
      </button>
      {open && <div className="px-3 pb-3 space-y-2.5">{children}</div>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   Graph Canvas
   ═══════════════════════════════════════════════════ */

const GRAPH_W = 320;
const GRAPH_H = 180;
const PADDING = 20;

interface GraphPoint {
  screenX: number;
  screenY: number;
  keyframe: BezierKeyframe;
}

function KeyframeGraph({
  keyframes,
  property,
  selectedId,
  onSelect,
  onUpdate,
}: {
  keyframes: BezierKeyframe[];
  property: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onUpdate: (id: string, updates: Partial<Omit<BezierKeyframe, "id">>) => void;
}) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragHandle, setDragHandle] = useState<"anchor" | "in" | "out" | null>(null);

  const propInfo = ANIMATABLE_PROPERTIES[property];
  const minVal = propInfo?.min ?? 0;
  const maxVal = propInfo?.max ?? 100;

  const relevant = useMemo(
    () =>
      keyframes
        .filter((kf) => kf.property === property)
        .sort((a, b) => a.time - b.time),
    [keyframes, property],
  );

  const graphPoints = useMemo(
    () =>
      relevant.map((kf) => ({
        screenX: PADDING + kf.time * (GRAPH_W - PADDING * 2),
        screenY:
          PADDING +
          (1 - (kf.value - minVal) / (maxVal - minVal)) *
            (GRAPH_H - PADDING * 2),
        keyframe: kf,
      })),
    [relevant, minVal, maxVal],
  );

  // Generate curve path with Bézier interpolation
  const curvePath = useMemo(() => {
    if (graphPoints.length < 2) return "";

    let d = `M ${graphPoints[0]!.screenX} ${graphPoints[0]!.screenY}`;
    for (let i = 1; i < graphPoints.length; i++) {
      const prev = graphPoints[i - 1]!;
      const curr = graphPoints[i]!;

      // Simple cubic Bézier between points
      const cp1x = (prev.screenX + curr.screenX) / 2;
      const cp1y = prev.screenY;
      const cp2x = (prev.screenX + curr.screenX) / 2;
      const cp2y = curr.screenY;

      d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${curr.screenX} ${curr.screenY}`;
    }
    return d;
  }, [graphPoints]);

  const getPos = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      if (!canvasRef.current) return null;
      const rect = canvasRef.current.getBoundingClientRect();
      const clientX = "touches" in e ? e.touches[0]!.clientX : e.clientX;
      const clientY = "touches" in e ? e.touches[0]!.clientY : e.clientY;
      const x = (clientX - rect.left) / rect.width;
      const y = (clientY - rect.top) / rect.height;
      return {
        time: Math.max(0, Math.min(1, x)),
        value: minVal + (1 - Math.max(0, Math.min(1, y))) * (maxVal - minVal),
      };
    },
    [minVal, maxVal],
  );

  const handlePointerDown = useCallback(
    (e: React.MouseEvent) => {
      const pos = getPos(e);
      if (!pos) return;

      // Check if near existing keyframe
      const threshold = 15;
      for (const gp of graphPoints) {
        const dx = e.clientX - (canvasRef.current?.getBoundingClientRect().left ?? 0) - gp.screenX;
        const dy = e.clientY - (canvasRef.current?.getBoundingClientRect().top ?? 0) - gp.screenY;
        if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) {
          onSelect(gp.keyframe.id);
          setDragging(gp.keyframe.id);
          setDragHandle("anchor");
          return;
        }
      }

      // Add new keyframe at click position
      const newKf = createDefaultKeyframe(property, pos.time, pos.value);
      onUpdate(newKf.id, { ...newKf });
    },
    [graphPoints, getPos, property, onSelect, onUpdate],
  );

  const handlePointerMove = useCallback(
    (e: React.MouseEvent) => {
      if (!dragging || !dragHandle) return;
      const pos = getPos(e);
      if (!pos) return;

      if (dragHandle === "anchor") {
        onUpdate(dragging, { time: pos.time, value: pos.value });
      }
    },
    [dragging, dragHandle, getPos, onUpdate],
  );

  const handlePointerUp = useCallback(() => {
    setDragging(null);
    setDragHandle(null);
  }, []);

  return (
    <div
      ref={canvasRef}
      className="relative cursor-crosshair rounded-xl border border-border/15 bg-[oklch(0.08_0.01_265)] overflow-hidden"
      style={{ width: GRAPH_W, height: GRAPH_H }}
      onMouseDown={handlePointerDown}
      onMouseMove={handlePointerMove}
      onMouseUp={handlePointerUp}
      onMouseLeave={handlePointerUp}
    >
      {/* Grid lines */}
      <svg className="absolute inset-0" width={GRAPH_W} height={GRAPH_H}>
        {/* Horizontal grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <line
            key={f}
            x1={PADDING}
            y1={PADDING + f * (GRAPH_H - PADDING * 2)}
            x2={GRAPH_W - PADDING}
            y2={PADDING + f * (GRAPH_H - PADDING * 2)}
            stroke="rgba(255,255,255,0.05)"
            strokeWidth={1}
          />
        ))}
        {/* Vertical grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <line
            key={f}
            x1={PADDING + f * (GRAPH_W - PADDING * 2)}
            y1={PADDING}
            x2={PADDING + f * (GRAPH_W - PADDING * 2)}
            y2={GRAPH_H - PADDING}
            stroke="rgba(255,255,255,0.05)"
            strokeWidth={1}
          />
        ))}
        {/* Curve */}
        {curvePath && (
          <path
            d={curvePath}
            fill="none"
            stroke="#e8850c"
            strokeWidth={2}
            strokeLinecap="round"
            opacity={0.8}
          />
        )}
        {/* Keyframe diamonds */}
        {graphPoints.map((gp) => (
          <g key={gp.keyframe.id}>
            {/* Selection ring */}
            {gp.keyframe.id === selectedId && (
              <circle
                cx={gp.screenX}
                cy={gp.screenY}
                r={10}
                fill="none"
                stroke="#e8850c"
                strokeWidth={1.5}
                opacity={0.5}
              />
            )}
            {/* Diamond shape */}
            <rect
              x={gp.screenX - 5}
              y={gp.screenY - 5}
              width={10}
              height={10}
              rx={2}
              transform={`rotate(45 ${gp.screenX} ${gp.screenY})`}
              fill={
                gp.keyframe.id === selectedId
                  ? "#e8850c"
                  : "rgba(255,255,255,0.7)"
              }
              stroke={
                gp.keyframe.id === selectedId
                  ? "#ffffff"
                  : "rgba(255,255,255,0.3)"
              }
              strokeWidth={1}
            />
          </g>
        ))}
      </svg>

      {/* Time indicator line */}
      <div
        className="absolute top-0 bottom-0 w-px bg-gold/30 pointer-events-none"
        style={{ left: PADDING }}
      />
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   Main Component
   ═══════════════════════════════════════════════════ */

export function BezierKeyframeEditor({ onClose }: { onClose: () => void }) {
  const { getSelectedClip, selectedClipId, setKeyframeData } = useEditor();
  const clip = getSelectedClip();

  const [selectedProperty, setSelectedProperty] = useState("opacity");
  const [selectedKfId, setSelectedKfId] = useState<string | null>(null);
  const [activeProperties, setActiveProperties] = useState<string[]>(["opacity"]);

  if (!clip) {
    return (
      <div className="flex items-center justify-center h-40 text-[11px] text-muted-foreground/50">
        Select a clip to edit keyframes.
      </div>
    );
  }

  // Convert existing keyframe data to BezierKeyframe format
  const bezierKeyframes: BezierKeyframe[] = useMemo(() => {
    return clip.keyframeData.map((kf) => ({
      ...kf,
      bezier: null,
      ease: kf.ease as BezierKeyframe["ease"],
      locked: false,
    }));
  }, [clip.keyframeData]);

  const handleUpdate = useCallback(
    (id: string, updates: Partial<Omit<BezierKeyframe, "id">>) => {
      const updated = bezierKeyframes.map((kf) =>
        kf.id === id ? { ...kf, ...updates } : kf,
      );
      // Convert back to ClipKeyframe format for the editor context
      setKeyframeData(
        clip.id,
        updated.map((bkf) => ({
          id: bkf.id,
          time: bkf.time,
          property: bkf.property,
          value: bkf.value,
          ease: bkf.ease as ClipKeyframe["ease"],
        })),
      );
    },
    [bezierKeyframes, clip.id, setKeyframeData],
  );

  const addKeyframe = useCallback(() => {
    const newKf = createDefaultKeyframe(selectedProperty, 0.5, 50);
    const updated = [...bezierKeyframes, newKf];
    setKeyframeData(
      clip.id,
      updated.map((bkf) => ({
        id: bkf.id,
        time: bkf.time,
        property: bkf.property,
        value: bkf.value,
        ease: bkf.ease as ClipKeyframe["ease"],
      })),
    );
    setSelectedKfId(newKf.id);
  }, [selectedProperty, bezierKeyframes, clip.id, setKeyframeData]);

  const deleteKeyframe = useCallback(
    (id: string) => {
      const updated = bezierKeyframes.filter((kf) => kf.id !== id);
      setKeyframeData(
        clip.id,
        updated.map((bkf) => ({
          id: bkf.id,
          time: bkf.time,
          property: bkf.property,
          value: bkf.value,
          ease: bkf.ease as ClipKeyframe["ease"],
        })),
      );
      if (selectedKfId === id) setSelectedKfId(null);
    },
    [bezierKeyframes, clip.id, setKeyframeData, selectedKfId],
  );

  const selectedKf = bezierKeyframes.find((kf) => kf.id === selectedKfId);

  return (
    <div className="flex flex-col max-h-[70vh] overflow-y-auto">
      {/* Property selector */}
      <Section title="Property" icon={Eye}>
        <div className="flex flex-wrap gap-1">
          {Object.entries(ANIMATABLE_PROPERTIES).map(([key, info]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedProperty(key)}
              className={`rounded-lg px-2 py-1 text-[9px] font-medium transition-all ${
                selectedProperty === key
                  ? "bg-gold/15 text-gold border border-gold/30"
                  : "bg-[oklch(0.12_0.01_265)] text-foreground/50 border border-border/15 hover:bg-[oklch(0.15_0.01_265)]"
              }`}
            >
              {info.label}
            </button>
          ))}
        </div>
      </Section>

      {/* Graph */}
      <div className="px-3 py-3 flex justify-center">
        <KeyframeGraph
          keyframes={bezierKeyframes}
          property={selectedProperty}
          selectedId={selectedKfId}
          onSelect={setSelectedKfId}
          onUpdate={handleUpdate}
        />
      </div>

      {/* Keyframe list */}
      <Section title="Keyframes" icon={Diamond}>
        <div className="flex items-center gap-2 mb-2">
          <button
            type="button"
            onClick={addKeyframe}
            className="flex items-center gap-1 rounded-lg bg-gold/10 border border-gold/20 px-2.5 py-1.5 text-[9px] font-bold text-gold/70 hover:bg-gold/15 active:scale-95 transition-all"
          >
            <Plus className="size-3" />
            Add Keyframe
          </button>
        </div>

        {bezierKeyframes.filter((kf) => kf.property === selectedProperty).length === 0 && (
          <p className="text-[9px] text-muted-foreground/40 text-center py-2">
            No keyframes for this property. Click "Add Keyframe" or click on the graph.
          </p>
        )}

        <div className="space-y-1 max-h-32 overflow-y-auto">
          {bezierKeyframes
            .filter((kf) => kf.property === selectedProperty)
            .sort((a, b) => a.time - b.time)
            .map((kf) => (
              <div
                key={kf.id}
                onClick={() => setSelectedKfId(kf.id)}
                className={`flex items-center gap-2 rounded-lg px-2 py-1.5 cursor-pointer transition-all ${
                  kf.id === selectedKfId
                    ? "bg-gold/10 border border-gold/20"
                    : "bg-[oklch(0.12_0.01_265)] border border-border/10 hover:bg-[oklch(0.15_0.01_265)]"
                }`}
              >
                <Diamond className="size-3 text-gold/50" />
                <span className="text-[9px] text-foreground/60 flex-1">
                  {Math.round(kf.time * 100)}%
                </span>
                <span className="text-[9px] text-foreground/40">
                  {Math.round(kf.value)}
                  {ANIMATABLE_PROPERTIES[selectedProperty]?.unit ?? ""}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteKeyframe(kf.id);
                  }}
                  className="text-red-400/50 hover:text-red-400"
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            ))}
        </div>
      </Section>

      {/* Easing presets for selected keyframe */}
      {selectedKf && (
        <Section title="Easing" icon={RotateCcw}>
          <div className="grid grid-cols-4 gap-1.5">
            {(["linear", "ease-in", "ease-out", "smooth", "ease-in-out", "spring", "elastic", "bounce"] as const).map(
              (ease) => (
                <button
                  key={ease}
                  type="button"
                  onClick={() => handleUpdate(selectedKf.id, { ease })}
                  className={`rounded-lg border py-2 text-[8px] font-bold transition-all active:scale-95 ${
                    selectedKf.ease === ease
                      ? "border-gold/40 bg-gold/10 text-gold"
                      : "border-border/20 bg-[oklch(0.12_0.01_265)] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"
                  }`}
                >
                  {ease}
                </button>
              ),
            )}
          </div>
        </Section>
      )}
    </div>
  );
}
