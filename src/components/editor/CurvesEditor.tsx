import { useState, useRef, useCallback, useEffect } from "react";
import { RotateCcw, Plus, Trash2 } from "lucide-react";

interface ControlPoint { x: number; y: number; }

function generatePath(points: ControlPoint[], width: number, height: number): string {
  if (points.length < 2) return "";
  const sorted = [...points].sort((a, b) => a.x - b.x);
  let d = `M ${sorted[0]!.x * width} ${(1 - sorted[0]!.y) * height}`;
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!;
    const curr = sorted[i]!;
    const cpx1 = (prev.x + curr.x) / 2 * width;
    const cpy1 = (1 - prev.y) * height;
    const cpx2 = (prev.x + curr.x) / 2 * width;
    const cpy2 = (1 - curr.y) * height;
    d += ` C ${cpx1} ${cpy1}, ${cpx2} ${cpy2}, ${curr.x * width} ${(1 - curr.y) * height}`;
  }
  return d;
}

function CurveCanvas({ points, onChange, color, label }: {
  points: ControlPoint[]; onChange: (pts: ControlPoint[]) => void; color: string; label: string;
}) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const W = 200, H = 200;

  const getPos = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!canvasRef.current) return null;
    const rect = canvasRef.current.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0]!.clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0]!.clientY : e.clientY;
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    return { x, y };
  }, []);

  const handlePointerDown = useCallback((e: React.MouseEvent) => {
    const pos = getPos(e);
    if (!pos) return;
    // Check if clicking near an existing point
    const idx = points.findIndex((p) => Math.abs(p.x - pos.x) < 0.05 && Math.abs(p.y - pos.y) < 0.05);
    if (idx >= 0) { setDragging(idx); return; }
    // Add new point
    const newPoints = [...points, pos].sort((a, b) => a.x - b.x);
    onChange(newPoints);
  }, [points, onChange, getPos]);

  const handlePointerMove = useCallback((e: React.MouseEvent) => {
    if (dragging === null) return;
    const pos = getPos(e);
    if (!pos) return;
    const newPoints = [...points];
    newPoints[dragging] = pos;
    onChange(newPoints.sort((a, b) => a.x - b.x));
  }, [dragging, points, onChange, getPos]);

  const handlePointerUp = useCallback(() => setDragging(null), []);

  const removePoint = (idx: number) => {
    if (points.length <= 2) return;
    onChange(points.filter((_, i) => i !== idx));
  };

  const path = generatePath(points, W, H);

  return (
    <div className="rounded-xl border border-border/15 bg-[oklch(0.11_0.01_265)] p-2.5">
      <p className="text-[8px] text-muted-foreground/50 font-medium mb-1.5">{label}</p>
      <div
        ref={canvasRef}
        className="relative cursor-crosshair"
        style={{ width: W, height: H }}
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        onMouseUp={handlePointerUp}
        onMouseLeave={handlePointerUp}
      >
        {/* Grid */}
        <svg width={W} height={H} className="absolute inset-0">
          <defs>
            <pattern id={`grid-${label}`} width={W / 4} height={H / 4} patternUnits="userSpaceOnUse">
              <path d={`M ${W / 4} 0 L 0 0 0 ${H / 4}`} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width={W} height={H} fill={`url(#grid-${label})`} />
          {/* Diagonal reference */}
          <line x1={0} y1={H} x2={W} y2={0} stroke="rgba(255,255,255,0.08)" strokeWidth="1" strokeDasharray="4" />
          {/* Curve */}
          {path && <path d={path} fill="none" stroke={color} strokeWidth="2" />}
          {/* Control points */}
          {points.map((p, i) => (
            <circle
              key={i}
              cx={p.x * W}
              cy={(1 - p.y) * H}
              r={dragging === i ? 6 : 5}
              fill={color}
              stroke="rgba(0,0,0,0.5)"
              strokeWidth="1.5"
              className="cursor-grab active:cursor-grabbing"
              style={{ filter: dragging === i ? `drop-shadow(0 0 4px ${color})` : undefined }}
            />
          ))}
        </svg>
      </div>
      <div className="flex gap-1 mt-1.5">
        <button type="button" onClick={() => onChange([...points, { x: 0.5, y: 0.5 }].sort((a, b) => a.x - b.x))} className="rounded-lg border border-border/20 bg-[oklch(0.12_0.01_265)] p-1 text-muted-foreground/40 hover:text-foreground/60 transition-all">
          <Plus className="size-3" />
        </button>
        {points.length > 2 && (
          <button type="button" onClick={() => removePoint(points.length - 1)} className="rounded-lg border border-border/20 bg-[oklch(0.12_0.01_265)] p-1 text-muted-foreground/40 hover:text-red-400 transition-all">
            <Trash2 className="size-3" />
          </button>
        )}
      </div>
    </div>
  );
}

export function CurvesEditor({ onClose }: { onClose: () => void }) {
  const [activeChannel, setActiveChannel] = useState<"RGB" | "Red" | "Green" | "Blue">("RGB");

  const [curves, setCurves] = useState<Record<string, ControlPoint[]>>({
    RGB: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
    Red: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
    Green: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
    Blue: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
  });

  const colors: Record<string, string> = { RGB: "#ffffff", Red: "#ff4444", Green: "#44ff44", Blue: "#4488ff" };

  const updateCurve = (channel: string, points: ControlPoint[]) => {
    setCurves((p) => ({ ...p, [channel]: points }));
  };

  return (
    <div className="pb-6">
      <div className="px-4 py-3 border-b border-border/20">
        <div className="flex gap-1">
          {(["RGB", "Red", "Green", "Blue"] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setActiveChannel(ch)}
              className={`rounded-lg px-3 py-1.5 text-[9px] font-bold transition-all ${activeChannel === ch ? "bg-white/10 text-foreground" : "text-muted-foreground/40 hover:text-foreground/60"}`}
            >
              {ch}
            </button>
          ))}
          <div className="flex-1" />
          <button type="button" onClick={() => updateCurve(activeChannel, [{ x: 0, y: 0 }, { x: 1, y: 1 }])} className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-foreground/60 transition-all" title="Reset curve">
            <RotateCcw className="size-3" />
          </button>
        </div>
      </div>
      <div className="flex justify-center p-4">
        <CurveCanvas
          points={curves[activeChannel]!}
          onChange={(pts) => updateCurve(activeChannel, pts)}
          color={colors[activeChannel] ?? "#ffffff"}
          label={`${activeChannel} Curve — Click to add points, drag to adjust`}
        />
      </div>
      <p className="text-center text-[9px] text-muted-foreground/30 px-4">
        Click on the curve to add control points. Drag points to shape the curve. Each channel can be adjusted independently.
      </p>
    </div>
  );
}
