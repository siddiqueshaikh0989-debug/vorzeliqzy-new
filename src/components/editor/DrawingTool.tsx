import { useState } from "react";
import { PenTool, Circle, Square, Minus, Type as TypeIcon, Eraser, Palette } from "lucide-react";

const TOOLS = [
  { id: "brush", label: "Brush", icon: PenTool },
  { id: "line", label: "Line", icon: Minus },
  { id: "rectangle", label: "Rectangle", icon: Square },
  { id: "circle", label: "Circle", icon: Circle },
  { id: "text", label: "Text", icon: TypeIcon },
  { id: "eraser", label: "Eraser", icon: Eraser },
];

const BRUSH_COLORS = [
  "#ffffff", "#ff4444", "#ff8800", "#ffcc00", "#44ff44",
  "#00ccff", "#4444ff", "#cc44ff", "#ff44aa", "#000000",
];

const STROKE_WIDTHS = [2, 4, 8, 12, 20];

export function DrawingTool({ onClose }: { onClose: () => void }) {
  const [tool, setTool] = useState("brush");
  const [color, setColor] = useState("#ffffff");
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [opacity, setOpacity] = useState(100);

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-3">
          <PenTool className="size-4 text-gold" />
          <h3 className="text-sm font-bold">Drawing</h3>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {TOOLS.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setTool(id)}
              className={`flex flex-col items-center gap-1 rounded-xl p-2.5 transition-all ${tool === id ? "bg-gold/15 border border-gold/30 text-gold" : "bg-[oklch(0.12_0.01_265)] border border-border/20 text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"}`}>
              <Icon className="size-4" />
              <span className="text-[9px] font-bold">{label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 overflow-auto p-3 space-y-3">
        <div>
          <p className="text-[10px] text-muted-foreground/50 mb-2">Color</p>
          <div className="flex flex-wrap gap-1.5">
            {BRUSH_COLORS.map((c) => (
              <button key={c} type="button" onClick={() => setColor(c)}
                className={`size-7 rounded-lg border-2 transition-all ${color === c ? "border-gold scale-110" : "border-transparent"}`}
                style={{ backgroundColor: c }} />
            ))}
          </div>
          <div className="flex items-center gap-2 mt-2">
            <Palette className="size-3 text-muted-foreground/40" />
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="size-6 cursor-pointer bg-transparent" />
            <span className="text-[10px] text-muted-foreground/40">{color}</span>
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] text-muted-foreground/50">Stroke Width</span>
            <span className="text-[10px] tabular-nums text-gold/70">{strokeWidth}px</span>
          </div>
          <div className="flex gap-1.5">
            {STROKE_WIDTHS.map((w) => (
              <button key={w} type="button" onClick={() => setStrokeWidth(w)}
                className={`flex-1 rounded-xl py-2 text-center transition-all ${strokeWidth === w ? "bg-gold/15 border border-gold/30 text-gold" : "bg-[oklch(0.12_0.01_265)] border border-border/20 text-muted-foreground/50"}`}>
                <div className="mx-auto rounded-full bg-current" style={{ width: Math.min(w * 1.5, 24), height: Math.min(w * 1.5, 24) }} />
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] text-muted-foreground/50">Opacity</span>
            <span className="text-[10px] tabular-nums text-gold/70">{opacity}%</span>
          </div>
          <input type="range" min={0} max={100} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
        </div>
      </div>
    </div>
  );
}
