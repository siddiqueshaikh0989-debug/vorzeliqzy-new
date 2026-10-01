/**
 * Vorzeliqzy Speed Curve Editor
 * ──────────────────────────────
 * Interactive visual editor for speed ramping curves.
 * Supports Bézier handle manipulation, preset curves,
 * pitch correction toggle, and interpolation mode selection.
 *
 * Layout:
 *   ┌─────────────────────────────────┐
 *   │ Current speed display (dial)    │
 *   │ Speed ramp presets (grid)       │
 *   │ ┌─────────────────────────────┐ │
 *   │ │  Speed curve graph          │ │
 *   │ │  (Bézier handles, points)   │ │
 *   │ └─────────────────────────────┘ │
 *   │ Speed controls / Settings       │
 *   └─────────────────────────────────┘
 */

import { useState, useRef, useCallback, useMemo } from "react";
import {
  Gauge,
  Snowflake,
  RotateCcw,
  Zap,
  ChevronDown,
  ChevronRight,
  Music,
  Film,
  Sparkles,
  Clock,
  TrendingUp,
  TrendingDown,
  Activity,
} from "lucide-react";
import { useEditor } from "./EditorContext";
import {
  evaluateSpeedAt,
  buildSpeedLUT,
  SPEED_RAMP_PRESETS,
  applySpeedPreset,
  createDefaultSpeedCurve,
  generateSpeedPointId,
} from "@/lib/engine/speed-engine";
import type { SpeedPoint, SpeedCurve } from "@/lib/engine/types";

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
  icon?: typeof Gauge;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-1.5 px-4 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors"
      >
        {open ? (
          <ChevronDown className="size-3 text-gold/50" />
        ) : (
          <ChevronRight className="size-3 text-muted-foreground/50" />
        )}
        {Icon && <Icon className="size-3 text-muted-foreground/40" />}
        <span className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50">
          {title}
        </span>
      </button>
      {open && <div className="px-4 pb-3 space-y-2">{children}</div>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   Speed Curve Graph
   ═══════════════════════════════════════════════════ */

const GRAPH_W = 320;
const GRAPH_H = 160;
const PADDING = 20;
const MIN_SPEED = 0.1;
const MAX_SPEED = 10;

const ICON_MAP: Record<string, typeof Gauge> = {
  Zap,
  Clock,
  TrendingUp,
  TrendingDown,
  Film,
  Snowflake,
  Sparkles,
  Activity,
};

function SpeedCurveGraph({
  points,
  onAddPoint,
  onUpdatePoint,
  onDeletePoint,
  onSelectPoint,
  selectedId,
}: {
  points: SpeedPoint[];
  onAddPoint: (time: number, speed: number) => void;
  onUpdatePoint: (id: string, updates: Partial<SpeedPoint>) => void;
  onDeletePoint: (id: string) => void;
  onSelectPoint: (id: string | null) => void;
  selectedId: string | null;
}) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  const sorted = useMemo(
    () => [...points].sort((a, b) => a.time - b.time),
    [points],
  );

  // Convert speed to screen Y (inverted, log scale for better visual)
  const speedToY = useCallback((speed: number): number => {
    const normalized = (Math.log(speed) - Math.log(MIN_SPEED)) / (Math.log(MAX_SPEED) - Math.log(MIN_SPEED));
    return PADDING + (1 - normalized) * (GRAPH_H - PADDING * 2);
  }, []);

  const yToSpeed = useCallback((y: number): number => {
    const normalized = 1 - (y - PADDING) / (GRAPH_H - PADDING * 2);
    const clamped = Math.max(0, Math.min(1, normalized));
    return Math.exp(Math.log(MIN_SPEED) + clamped * (Math.log(MAX_SPEED) - Math.log(MIN_SPEED)));
  }, []);

  const timeToX = useCallback((time: number): number => {
    return PADDING + time * (GRAPH_W - PADDING * 2);
  }, []);

  const xToTime = useCallback((x: number): number => {
    return Math.max(0, Math.min(1, (x - PADDING) / (GRAPH_W - PADDING * 2)));
  }, []);

  // Generate smooth curve path through points
  const curvePath = useMemo(() => {
    if (sorted.length < 2) return "";

    let d = `M ${timeToX(sorted[0]!.time)} ${speedToY(sorted[0]!.speed)}`;
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1]!;
      const curr = sorted[i]!;
      const cp1x = (timeToX(prev.time) + timeToX(curr.time)) / 2;
      const cp1y = speedToY(prev.speed);
      const cp2x = (timeToX(prev.time) + timeToX(curr.time)) / 2;
      const cp2y = speedToY(curr.speed);
      d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${timeToX(curr.time)} ${speedToY(curr.speed)}`;
    }
    return d;
  }, [sorted, speedToY, timeToX]);

  const getPos = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      if (!canvasRef.current) return null;
      const rect = canvasRef.current.getBoundingClientRect();
      const clientX = "touches" in e ? e.touches[0]!.clientX : e.clientX;
      const clientY = "touches" in e ? e.touches[0]!.clientY : e.clientY;
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      return { x, y, time: xToTime(x), speed: yToSpeed(y) };
    },
    [xToTime, yToSpeed],
  );

  const handlePointerDown = useCallback(
    (e: React.MouseEvent) => {
      const pos = getPos(e);
      if (!pos) return;

      // Check if near existing point
      const threshold = 12;
      for (const pt of sorted) {
        const px = timeToX(pt.time);
        const py = speedToY(pt.speed);
        const dx = pos.x - px;
        const dy = pos.y - py;
        if (Math.sqrt(dx * dx + dy * dy) < threshold) {
          onSelectPoint(pt.id);
          setDragging(pt.id);
          return;
        }
      }

      // Add new point
      onAddPoint(pos.time, Math.max(MIN_SPEED, Math.min(MAX_SPEED, pos.speed)));
      onSelectPoint(null);
    },
    [sorted, getPos, timeToX, speedToY, onAddPoint, onSelectPoint],
  );

  const handlePointerMove = useCallback(
    (e: React.MouseEvent) => {
      if (!dragging) return;
      const pos = getPos(e);
      if (!pos) return;

      onUpdatePoint(dragging, {
        time: pos.time,
        speed: Math.max(MIN_SPEED, Math.min(MAX_SPEED, pos.speed)),
      });
    },
    [dragging, getPos, onUpdatePoint],
  );

  const handlePointerUp = useCallback(() => setDragging(null), []);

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
      <svg className="absolute inset-0" width={GRAPH_W} height={GRAPH_H}>
        {/* Horizontal grid */}
        {[0.25, 0.5, 1, 2, 4, 8].map((speed) => {
          const y = speedToY(speed);
          return (
            <g key={speed}>
              <line
                x1={PADDING}
                y1={y}
                x2={GRAPH_W - PADDING}
                y2={y}
                stroke="rgba(255,255,255,0.06)"
                strokeWidth={1}
              />
              <text
                x={PADDING - 4}
                y={y + 3}
                textAnchor="end"
                fill="rgba(255,255,255,0.25)"
                fontSize={8}
              >
                {speed}×
              </text>
            </g>
          );
        })}
        {/* 1× baseline */}
        <line
          x1={PADDING}
          y1={speedToY(1)}
          x2={GRAPH_W - PADDING}
          y2={speedToY(1)}
          stroke="rgba(232,133,12,0.3)"
          strokeWidth={1}
          strokeDasharray="4 4"
        />
        {/* Curve */}
        {curvePath && (
          <path
            d={curvePath}
            fill="none"
            stroke="#e8850c"
            strokeWidth={2}
            strokeLinecap="round"
          />
        )}
        {/* Filled area under curve */}
        {curvePath && (
          <path
            d={`${curvePath} L ${timeToX(sorted[sorted.length - 1]!.time)} ${GRAPH_H - PADDING} L ${timeToX(sorted[0]!.time)} ${GRAPH_H - PADDING} Z`}
            fill="rgba(232,133,12,0.08)"
          />
        )}
        {/* Points */}
        {sorted.map((pt) => {
          const px = timeToX(pt.time);
          const py = speedToY(pt.speed);
          return (
            <g key={pt.id}>
              {pt.id === selectedId && (
                <circle cx={px} cy={py} r={10} fill="none" stroke="#e8850c" strokeWidth={1.5} opacity={0.5} />
              )}
              <circle
                cx={px}
                cy={py}
                r={5}
                fill={pt.id === selectedId ? "#e8850c" : "#ffffff"}
                stroke={pt.id === selectedId ? "#ffffff" : "rgba(255,255,255,0.3)"}
                strokeWidth={1.5}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   Main Component
   ═══════════════════════════════════════════════════ */

export function SpeedCurveEditor({ onClose }: { onClose: () => void }) {
  const { getSelectedClip, selectedClipId, setClipSpeed } = useEditor();
  const clip = getSelectedClip();

  const [speed, setSpeed] = useState(clip?.speed ?? 1);
  const [curve, setCurve] = useState<SpeedCurve>(createDefaultSpeedCurve());
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  const [pitchCorrection, setPitchCorrection] = useState(false);

  if (!clip) {
    return (
      <div className="flex items-center justify-center h-40 text-[11px] text-muted-foreground/50">
        Select a clip to edit speed.
      </div>
    );
  }

  const handleSetSpeed = (s: number) => {
    setSpeed(s);
    setClipSpeed(clip.id, s);
  };

  const handleApplyPreset = (preset: (typeof SPEED_RAMP_PRESETS)[number]) => {
    const newCurve = applySpeedPreset(preset);
    setCurve(newCurve);
    setPitchCorrection(newCurve.pitchCorrection);
  };

  const handleAddPoint = (time: number, speedVal: number) => {
    const newPoint: SpeedPoint = {
      id: generateSpeedPointId(),
      time,
      speed: speedVal,
      handleInX: 0.3,
      handleInY: 0.3,
      handleOutX: 0.7,
      handleOutY: 0.7,
    };
    setCurve((prev) => ({
      ...prev,
      enabled: true,
      points: [...prev.points, newPoint].sort((a, b) => a.time - b.time),
    }));
  };

  const handleUpdatePoint = (id: string, updates: Partial<SpeedPoint>) => {
    setCurve((prev) => ({
      ...prev,
      points: prev.points.map((pt) =>
        pt.id === id ? { ...pt, ...updates } : pt,
      ),
    }));
  };

  const handleDeletePoint = (id: string) => {
    setCurve((prev) => ({
      ...prev,
      points: prev.points.filter((pt) => pt.id !== id),
    }));
    if (selectedPointId === id) setSelectedPointId(null);
  };

  const selectedPoint = curve.points.find((pt) => pt.id === selectedPointId);

  // Compute effective duration
  const lut = useMemo(
    () => buildSpeedLUT(curve.points, clip.durationSec),
    [curve.points, clip.durationSec],
  );

  return (
    <div className="flex flex-col max-h-[70vh] overflow-y-auto">
      {/* Speed display */}
      <div className="flex flex-col items-center py-4 border-b border-border/20">
        <div className="relative w-28 h-28 rounded-full border-4 border-border/30 flex items-center justify-center">
          <svg className="absolute inset-0" viewBox="0 0 120 120">
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke="rgba(232,133,12,0.2)"
              strokeWidth="4"
              strokeDasharray={`${(speed / 10) * 339} 339`}
              strokeDashoffset="85"
              strokeLinecap="round"
            />
          </svg>
          <div className="text-center">
            <span className="text-2xl font-display font-bold text-gold">
              {speed.toFixed(1)}×
            </span>
            <p className="text-[8px] text-muted-foreground/40 mt-0.5">
              {speed < 1 ? "Slow" : speed === 1 ? "Normal" : "Fast"}
            </p>
          </div>
        </div>
      </div>

      {/* Presets */}
      <Section title="Speed Ramp Presets" icon={Zap}>
        <div className="grid grid-cols-2 gap-1.5">
          {SPEED_RAMP_PRESETS.map((preset) => {
            const IconComp = ICON_MAP[preset.icon] ?? Gauge;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset)}
                className={`flex items-start gap-2 rounded-xl border p-2.5 text-left transition-all active:scale-95 ${
                  curve.enabled
                    ? "border-gold/20 bg-gold/5"
                    : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"
                }`}
              >
                <IconComp className="size-3.5 text-gold/50 mt-0.5 shrink-0" />
                <div>
                  <p className="text-[9px] font-bold text-foreground/70">
                    {preset.label}
                  </p>
                  <p className="text-[7px] text-muted-foreground/40">
                    {preset.description}
                  </p>
                  {preset.tier !== "free" && (
                    <span className="text-[6px] rounded bg-gold/10 text-gold/60 px-1 py-px font-bold">
                      {preset.tier === "premium" ? "PRO" : "PRO+"}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </Section>

      {/* Speed curve graph */}
      <Section title="Speed Curve" icon={Activity}>
        <SpeedCurveGraph
          points={curve.points}
          onAddPoint={handleAddPoint}
          onUpdatePoint={handleUpdatePoint}
          onDeletePoint={handleDeletePoint}
          onSelectPoint={setSelectedPointId}
          selectedId={selectedPointId}
        />
      </Section>

      {/* Quick speed buttons */}
      <Section title="Quick Speed" icon={Gauge}>
        <div className="grid grid-cols-5 gap-1.5">
          {[0.1, 0.25, 0.5, 1, 2, 3, 4, 6, 8, 10].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => handleSetSpeed(s)}
              className={`rounded-xl border py-2 text-[10px] font-bold transition-all active:scale-95 ${
                Math.abs(speed - s) < 0.01
                  ? "border-gold/40 bg-gold/10 text-gold"
                  : "border-border/20 bg-[oklch(0.12_0.01_265)] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"
              }`}
            >
              {s}×
            </button>
          ))}
        </div>

        <input
          type="range"
          min={0.1}
          max={10}
          step={0.1}
          value={speed}
          onChange={(e) => handleSetSpeed(parseFloat(e.target.value))}
          className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer mt-1"
        />
      </Section>

      {/* Settings */}
      <Section title="Settings" icon={Gauge}>
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-foreground/50">Pitch correction</span>
          <button
            type="button"
            onClick={() => setPitchCorrection(!pitchCorrection)}
            className={`w-8 h-4 rounded-full transition-all ${
              pitchCorrection ? "bg-gold" : "bg-[oklch(0.18_0.01_265)]"
            }`}
          >
            <div
              className={`size-3 rounded-full bg-white shadow-sm transition-transform mt-0.5 ${
                pitchCorrection ? "translate-x-4" : "translate-x-0.5"
              }`}
            />
          </button>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-foreground/50">Frame interpolation</span>
          <span className="text-[9px] text-foreground/40">Frame blend</span>
        </div>
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-foreground/50">Effective duration</span>
          <span className="text-gold/60 font-mono">{lut.effectiveDuration.toFixed(1)}s</span>
        </div>
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-foreground/50">Original duration</span>
          <span className="text-foreground/40 font-mono">{clip.durationSec.toFixed(1)}s</span>
        </div>
      </Section>
    </div>
  );
}
