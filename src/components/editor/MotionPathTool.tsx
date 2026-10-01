import { useState, useRef, useCallback } from "react";
import {
  Pen,
  Undo2,
  RotateCcw,
  Trash2,
  Check,
  Circle,
  MoveRight,
  Spline,
  ArrowRight,
} from "lucide-react";
import { useEditor } from "./EditorContext";

interface PathPoint {
  x: number;
  y: number;
}

interface MotionPathPreset {
  id: string;
  name: string;
  tier: "free" | "premium" | "premium_plus";
  points: PathPoint[];
}

const PATH_PRESETS: MotionPathPreset[] = [
  {
    id: "linear-right",
    name: "Slide Right",
    tier: "free",
    points: [{ x: 10, y: 50 }, { x: 90, y: 50 }],
  },
  {
    id: "linear-left",
    name: "Slide Left",
    tier: "free",
    points: [{ x: 90, y: 50 }, { x: 10, y: 50 }],
  },
  {
    id: "linear-up",
    name: "Slide Up",
    tier: "free",
    points: [{ x: 50, y: 90 }, { x: 50, y: 10 }],
  },
  {
    id: "linear-down",
    name: "Slide Down",
    tier: "free",
    points: [{ x: 50, y: 10 }, { x: 50, y: 90 }],
  },
  {
    id: "arc-up",
    name: "Arc Up",
    tier: "free",
    points: [{ x: 10, y: 80 }, { x: 50, y: 10 }, { x: 90, y: 80 }],
  },
  {
    id: "arc-down",
    name: "Arc Down",
    tier: "free",
    points: [{ x: 10, y: 20 }, { x: 50, y: 90 }, { x: 90, y: 20 }],
  },
  {
    id: "wave",
    name: "Wave",
    tier: "free",
    points: [
      { x: 5, y: 50 },
      { x: 20, y: 20 },
      { x: 40, y: 80 },
      { x: 60, y: 20 },
      { x: 80, y: 80 },
      { x: 95, y: 50 },
    ],
  },
  {
    id: "circle-cw",
    name: "Circle CW",
    tier: "premium",
    points: [
      { x: 50, y: 15 },
      { x: 85, y: 35 },
      { x: 85, y: 65 },
      { x: 50, y: 85 },
      { x: 15, y: 65 },
      { x: 15, y: 35 },
      { x: 50, y: 15 },
    ],
  },
  {
    id: "figure-eight",
    name: "Figure 8",
    tier: "premium",
    points: [
      { x: 50, y: 30 },
      { x: 80, y: 15 },
      { x: 80, y: 50 },
      { x: 50, y: 70 },
      { x: 20, y: 85 },
      { x: 20, y: 50 },
      { x: 50, y: 30 },
    ],
  },
  {
    id: "spiral",
    name: "Spiral",
    tier: "premium_plus",
    points: [
      { x: 50, y: 50 },
      { x: 60, y: 40 },
      { x: 70, y: 50 },
      { x: 65, y: 65 },
      { x: 50, y: 70 },
      { x: 35, y: 60 },
      { x: 30, y: 40 },
      { x: 45, y: 25 },
    ],
  },
  {
    id: "zigzag",
    name: "Zigzag",
    tier: "free",
    points: [
      { x: 10, y: 80 },
      { x: 30, y: 20 },
      { x: 50, y: 80 },
      { x: 70, y: 20 },
      { x: 90, y: 80 },
    ],
  },
  {
    id: "bounce",
    name: "Bounce",
    tier: "free",
    points: [
      { x: 10, y: 20 },
      { x: 30, y: 80 },
      { x: 50, y: 20 },
      { x: 70, y: 80 },
      { x: 90, y: 20 },
    ],
  },
];

function buildSvgPath(points: PathPoint[]): string {
  if (points.length < 2) return "";
  let d = `M ${points[0]!.x} ${points[0]!.y}`;
  if (points.length === 2) {
    d += ` L ${points[1]!.x} ${points[1]!.y}`;
    return d;
  }
  // Use smooth cubic bezier for 3+ points
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]!;
    const curr = points[i]!;
    const tension = 0.3;
    const dx = (curr.x - prev.x) * tension;
    const dy = (curr.y - prev.y) * tension;
    d += ` C ${prev.x + dx} ${prev.y + dy}, ${curr.x - dx} ${curr.y - dy}, ${curr.x} ${curr.y}`;
  }
  return d;
}

export function MotionPathTool({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip, updateClipTransform, setKeyframeData } = useEditor();
  const clip = getSelectedClip();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<"preset" | "draw">("preset");
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [drawnPoints, setDrawnPoints] = useState<PathPoint[]>([]);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(false);
  const [orientToPath, setOrientToPath] = useState(true);

  const currentPoints = mode === "preset"
    ? (PATH_PRESETS.find((p) => p.id === selectedPresetId)?.points ?? [])
    : drawnPoints;

  const svgPath = buildSvgPath(currentPoints);

  const drawPreview = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Background grid
    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    const step = 20;
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    if (currentPoints.length < 2) return;

    // Draw path
    ctx.strokeStyle = "oklch(0.78 0.18 72)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([]);
    ctx.beginPath();
    const toX = (nx: number) => (nx / 100) * w;
    const toY = (ny: number) => (ny / 100) * h;
    ctx.moveTo(toX(currentPoints[0]!.x), toY(currentPoints[0]!.y));
    for (let i = 1; i < currentPoints.length; i++) {
      ctx.lineTo(toX(currentPoints[i]!.x), toY(currentPoints[i]!.y));
    }
    ctx.stroke();

    // Draw points
    currentPoints.forEach((pt, i) => {
      ctx.fillStyle = i === 0 ? "#22c55e" : i === currentPoints.length - 1 ? "#ef4444" : "oklch(0.78 0.18 72)";
      ctx.beginPath();
      ctx.arc(toX(pt.x), toY(pt.y), 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // Start/end labels
    ctx.font = "10px sans-serif";
    ctx.fillStyle = "#22c55e";
    ctx.fillText("START", toX(currentPoints[0]!.x) + 8, toY(currentPoints[0]!.y) - 8);
    ctx.fillStyle = "#ef4444";
    ctx.fillText("END", toX(currentPoints[currentPoints.length - 1]!.x) + 8, toY(currentPoints[currentPoints.length - 1]!.y) - 8);
  }, [currentPoints]);

  // Draw preview when points change
  if (canvasRef.current) drawPreview();

  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (mode !== "draw") return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      setDrawnPoints((prev) => [...prev, { x: Math.round(x), y: Math.round(y) }]);
    },
    [mode],
  );

  const applyPath = useCallback(() => {
    if (!clip || currentPoints.length < 2) return;
    // Generate keyframes from path points
    const duration = clip.durationSec;
    const keyframes = currentPoints.map((pt, i) => {
      const time = (i / (currentPoints.length - 1)) * duration;
      return [
        { id: `mp_x_${Date.now()}_${i}`, time, property: "x", value: Math.round((pt.x - 50) * 2), ease: "smooth" as const },
        { id: `mp_y_${Date.now()}_${i}`, time, property: "y", value: Math.round((pt.y - 50) * 2), ease: "smooth" as const },
      ];
    }).flat();

    setKeyframeData(clip.id, [...(clip.keyframeData ?? []), ...keyframes]);
    onClose();
  }, [clip, currentPoints, setKeyframeData, onClose]);

  return (
    <div className="flex flex-col max-h-[70vh] overflow-hidden">
      {/* Mode tabs */}
      <div className="flex gap-0.5 px-3 pt-3 pb-1">
        {[
          { id: "preset" as const, label: "Presets", icon: Spline },
          { id: "draw" as const, label: "Draw Path", icon: Pen },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id)}
            className={`flex-1 flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[9px] font-bold transition-all ${
              mode === id
                ? "bg-gold/10 text-gold border-gold/25"
                : "text-muted-foreground/40 border-border/15"
            }`}
          >
            <Icon className="size-3" />
            {label}
          </button>
        ))}
      </div>

      {/* Canvas preview */}
      <div className="px-3 py-2">
        <canvas
          ref={canvasRef}
          width={320}
          height={180}
          onClick={handleCanvasClick}
          className={`w-full rounded-xl border border-border/20 bg-[oklch(0.10_0.01_265)] ${mode === "draw" ? "cursor-crosshair" : ""}`}
        />
      </div>

      {/* Preset grid or draw controls */}
      {mode === "preset" ? (
        <div className="grid grid-cols-3 gap-1.5 px-3 pb-2">
          {PATH_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setSelectedPresetId(preset.id)}
              className={`flex flex-col items-center rounded-xl border p-2 transition-all active:scale-95 ${
                selectedPresetId === preset.id
                  ? "border-gold/40 bg-gold/10"
                  : "border-border/15 hover:border-border/30"
              }`}
            >
              <svg viewBox="0 0 100 100" className="w-8 h-8">
                <path
                  d={buildSvgPath(preset.points)}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  className="text-foreground/40"
                />
              </svg>
              <span className="text-[7px] mt-1 text-foreground/60 font-medium">{preset.name}</span>
              {preset.tier !== "free" && (
                <span className="text-[6px] text-gold/60 mt-0.5 uppercase">{preset.tier === "premium" ? "PRO" : "PRO+"}</span>
              )}
            </button>
          ))}
        </div>
      ) : (
        <div className="px-3 pb-2 space-y-2">
          <p className="text-[9px] text-muted-foreground/50">
            Tap on the canvas to add path points. Green = start, Red = end.
          </p>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setDrawnPoints((p) => p.slice(0, -1))}
              disabled={drawnPoints.length === 0}
              className="flex items-center gap-1 rounded-lg border border-border/20 bg-[oklch(0.12_0.01_265)] px-2.5 py-1.5 text-[9px] font-bold text-muted-foreground/50 disabled:opacity-30"
            >
              <Undo2 className="size-3" /> Undo
            </button>
            <button
              type="button"
              onClick={() => setDrawnPoints([])}
              disabled={drawnPoints.length === 0}
              className="flex items-center gap-1 rounded-lg border border-border/20 bg-[oklch(0.12_0.01_265)] px-2.5 py-1.5 text-[9px] font-bold text-muted-foreground/50 disabled:opacity-30"
            >
              <Trash2 className="size-3" /> Clear
            </button>
          </div>
        </div>
      )}

      {/* Path options */}
      {currentPoints.length >= 2 && (
        <div className="px-3 pb-2 space-y-2 border-t border-border/15 pt-2">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] text-muted-foreground/60">Speed</span>
              <span className="text-[9px] tabular-nums text-muted-foreground/50">{speed.toFixed(1)}×</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={5}
              step={0.1}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer"
            />
          </div>
          <div className="flex gap-2">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} className="accent-gold size-3" />
              <span className="text-[9px] text-muted-foreground/60">Loop</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={orientToPath} onChange={(e) => setOrientToPath(e.target.checked)} className="accent-gold size-3" />
              <span className="text-[9px] text-muted-foreground/60">Orient to Path</span>
            </label>
          </div>
        </div>
      )}

      {/* Apply */}
      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={applyPath}
          disabled={currentPoints.length < 2 || !clip}
          className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-gold/15 border border-gold/25 py-2.5 text-[10px] font-bold text-gold disabled:opacity-30 active:scale-98 transition-all"
        >
          <Check className="size-3.5" />
          Apply Motion Path
        </button>
      </div>
    </div>
  );
}
