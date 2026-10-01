import { useState, useRef, useCallback, useEffect } from "react";
import { RotateCcw, Diamond, MoveRight } from "lucide-react";

interface CurvePoint {
  x: number; // 0-1 normalized time
  y: number; // 0-1 normalized value
  cp1x?: number; cp1y?: number; // control point 1
  cp2x?: number; cp2y?: number; // control point 2
}

interface Property {
  name: string;
  points: CurvePoint[];
  color: string;
}

const PROPERTIES: Property[] = [
  { name: "Position", points: [{ x: 0, y: 0 }, { x: 1, y: 1 }], color: "oklch(0.82 0.16 72)" },
  { name: "Scale", points: [{ x: 0, y: 0.5 }, { x: 1, y: 0.5 }], color: "#3b82f6" },
  { name: "Rotation", points: [{ x: 0, y: 0 }, { x: 1, y: 0 }], color: "#8b5cf6" },
  { name: "Opacity", points: [{ x: 0, y: 1 }, { x: 1, y: 1 }], color: "#10b981" },
  { name: "Blur", points: [{ x: 0, y: 0 }, { x: 1, y: 0 }], color: "#f59e0b" },
];

const EASING_PRESETS: { name: string; points: CurvePoint[] }[] = [
  { name: "Linear", points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] },
  { name: "Ease In", points: [{ x: 0, y: 0, cp1x: 0.42, cp1y: 0, cp2x: 1, cp2y: 1 }, { x: 1, y: 1 }] },
  { name: "Ease Out", points: [{ x: 0, y: 0, cp1x: 0, cp1y: 0, cp2x: 0.58, cp2y: 1 }, { x: 1, y: 1 }] },
  { name: "Ease In-Out", points: [{ x: 0, y: 0, cp1x: 0.42, cp1y: 0, cp2x: 0.58, cp2y: 1 }, { x: 1, y: 1 }] },
  { name: "Bounce", points: [{ x: 0, y: 0 }, { x: 0.3, y: 1 }, { x: 0.5, y: 0.6 }, { x: 0.7, y: 1 }, { x: 0.85, y: 0.85 }, { x: 1, y: 1 }] },
  { name: "Elastic", points: [{ x: 0, y: 0 }, { x: 0.15, y: -0.2 }, { x: 0.3, y: 1.2 }, { x: 0.5, y: 0.8 }, { x: 0.7, y: 1.05 }, { x: 0.85, y: 0.98 }, { x: 1, y: 1 }] },
];

export function MotionGraphEditor({ onClose }: { onClose: () => void }) {
  const [activeProperty, setActiveProperty] = useState(0);
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [properties, setProperties] = useState<Property[]>(PROPERTIES);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dragging, setDragging] = useState<number | null>(null);

  const prop = properties[activeProperty]!;

  // Draw the curve
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const pad = 20;

    ctx.clearRect(0, 0, w, h);

    // Grid
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const x = pad + (i / 4) * (w - 2 * pad);
      const y = pad + (i / 4) * (h - 2 * pad);
      ctx.beginPath(); ctx.moveTo(x, pad); ctx.lineTo(x, h - pad); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w - pad, y); ctx.stroke();
    }

    // Draw each property's curve
    properties.forEach((p, pi) => {
      if (p.points.length < 2) return;
      ctx.strokeStyle = pi === activeProperty ? p.color : p.color.replace(")", " / 0.3)").replace("oklch", "oklch");
      ctx.lineWidth = pi === activeProperty ? 2.5 : 1;
      ctx.beginPath();
      const points = p.points;
      const toX = (nx: number) => pad + nx * (w - 2 * pad);
      const toY = (ny: number) => h - pad - ny * (h - 2 * pad);

      ctx.moveTo(toX(points[0]!.x), toY(points[0]!.y));
      for (let i = 1; i < points.length; i++) {
        const prev = points[i - 1]!;
        const curr = points[i]!;
        if (prev.cp1x !== undefined && prev.cp2x !== undefined) {
          ctx.bezierCurveTo(
            toX(prev.cp1x), toY(prev.cp1y!),
            toX(prev.cp2x), toY(prev.cp2y!),
            toX(curr.x), toY(curr.y),
          );
        } else {
          ctx.lineTo(toX(curr.x), toY(curr.y));
        }
      }
      ctx.stroke();

      // Draw points for active property
      if (pi === activeProperty) {
        points.forEach((pt, i) => {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(toX(pt.x), toY(pt.y), i === 0 || i === points.length - 1 ? 5 : 4, 0, Math.PI * 2);
          ctx.fill();

          // Draw control point handles
          if (i < points.length - 1 && pt.cp1x !== undefined) {
            ctx.strokeStyle = "rgba(255,255,255,0.2)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(toX(pt.x), toY(pt.y));
            ctx.lineTo(toX(pt.cp1x), toY(pt.cp1y!));
            ctx.stroke();
          }
        });
      }
    });
  }, [properties, activeProperty]);

  useEffect(() => { draw(); }, [draw]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const pad = 20;
    const nx = (e.clientX - rect.left - pad) / (rect.width - 2 * pad);
    const ny = 1 - (e.clientY - rect.top - pad) / (rect.height - 2 * pad);
    if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return;

    setProperties((prev) => {
      const copy = [...prev];
      const p = { ...copy[activeProperty]! };
      p.points = [...p.points, { x: Math.round(nx * 100) / 100, y: Math.round(ny * 100) / 100 }];
      p.points.sort((a, b) => a.x - b.x);
      copy[activeProperty] = p;
      return copy;
    });
  };

  const applyPreset = (preset: typeof EASING_PRESETS[0]) => {
    setSelectedPreset(preset.name);
    setProperties((prev) => {
      const copy = [...prev];
      copy[activeProperty] = { ...copy[activeProperty]!, points: preset.points.map((p) => ({ ...p })) };
      return copy;
    });
  };

  const resetProperty = () => {
    setProperties((prev) => {
      const copy = [...prev];
      copy[activeProperty] = { ...PROPERTIES[activeProperty]! };
      return copy;
    });
    setSelectedPreset(null);
  };

  return (
    <div className="flex flex-col max-h-[70vh] overflow-hidden">
      {/* Property tabs */}
      <div className="flex gap-0.5 px-3 pt-3 pb-1.5 overflow-x-auto no-scrollbar shrink-0">
        {properties.map((p, i) => (
          <button key={p.name} type="button" onClick={() => setActiveProperty(i)}
            className={`flex items-center gap-1 shrink-0 rounded-lg px-2.5 py-1.5 text-[9px] font-bold transition-all ${i === activeProperty ? "text-white border" : "text-muted-foreground/40 border border-transparent"}`}
            style={i === activeProperty ? { backgroundColor: p.color + "20", borderColor: p.color + "40", color: p.color } : {}}>
            <div className="size-2 rounded-full" style={{ backgroundColor: p.color }} />
            {p.name}
          </button>
        ))}
      </div>

      {/* Graph canvas */}
      <div className="mx-3 rounded-xl border border-border/20 bg-[oklch(0.08_0.01_265)] overflow-hidden shrink-0">
        <canvas ref={canvasRef} width={400} height={200}
          className="w-full h-[180px] cursor-crosshair"
          onClick={handleCanvasClick} />
      </div>

      {/* Easing presets */}
      <div className="px-3 pt-2 pb-1 shrink-0">
        <div className="flex items-center gap-1 mb-1">
          <span className="text-[9px] font-bold text-foreground/50">Easing</span>
        </div>
        <div className="flex gap-1 flex-wrap">
          {EASING_PRESETS.map((ep) => (
            <button key={ep.name} type="button" onClick={() => applyPreset(ep)}
              className={`rounded-lg border px-2 py-1 text-[8px] font-medium transition-all ${selectedPreset === ep.name ? "border-gold/30 bg-gold/10 text-gold" : "border-border/15 text-muted-foreground/40 hover:text-foreground/60"}`}>
              {ep.name}
            </button>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="px-3 py-2 border-t border-border/20 flex gap-1.5 mt-auto shrink-0">
        <button type="button" onClick={resetProperty}
          className="flex items-center gap-1 rounded-lg border border-border/20 px-2.5 py-1.5 text-[9px] text-muted-foreground/40">
          <RotateCcw className="size-3" /> Reset
        </button>
        <button type="button" className="flex-1 rounded-lg bg-gold/10 border border-gold/20 py-2 text-[9px] font-bold text-gold/80">
          Apply Curve
        </button>
      </div>
    </div>
  );
}
