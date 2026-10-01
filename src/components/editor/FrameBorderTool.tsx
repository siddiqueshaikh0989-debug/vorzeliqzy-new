import { useState } from "react";
import { RectangleHorizontal, Check, Film, Smartphone, Monitor, Square } from "lucide-react";

const FRAME_STYLES = [
  { id: "none", label: "No Border", desc: "Full frame", icon: Square },
  { id: "letterbox-239", label: "Letterbox 2.39:1", desc: "Ultra widescreen bars", icon: RectangleHorizontal },
  { id: "letterbox-235", label: "Letterbox 2.35:1", desc: "Cinematic widescreen", icon: RectangleHorizontal },
  { id: "letterbox-185", label: "Letterbox 1.85:1", desc: "Standard widescreen", icon: RectangleHorizontal },
  { id: "pillarbox", label: "Pillarbox", desc: "Side bars for narrow content", icon: Monitor },
  { id: "rounded", label: "Rounded Frame", desc: "Soft rounded corners", icon: Square },
  { id: "instagram", label: "Instagram Frame", desc: "1:1 with decorative border", icon: Smartphone },
  { id: "film", label: "Film Border", desc: "Classic film strip edge", icon: Film },
  { id: "polaroid", label: "Polaroid Frame", desc: "White polaroid-style border", icon: Square },
  { id: "vignette-frame", label: "Vignette Frame", desc: "Soft dark vignette edge", icon: RectangleHorizontal },
];

const BORDER_COLORS = [
  "#000000", "#ffffff", "#1a1a2e", "#2d2d44", "#4a4a6a",
  "#8b7355", "#c9a96e", "#d4a053", "#2dd4bf", "#7c6bff",
];

export function FrameBorderTool({ onClose }: { onClose: () => void }) {
  const [style, setStyle] = useState("none");
  const [borderColor, setBorderColor] = useState("#000000");
  const [borderWidth, setBorderWidth] = useState(8);
  const [cornerRadius, setCornerRadius] = useState(0);
  const [opacity, setOpacity] = useState(100);

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-2">
          <RectangleHorizontal className="size-4 text-gold" />
          <h3 className="text-sm font-bold">Frame & Border</h3>
        </div>
      </div>
      <div className="flex-1 overflow-auto p-3 space-y-3">
        <div>
          <p className="text-[10px] text-muted-foreground/50 mb-2">Frame Style</p>
          <div className="space-y-1.5">
            {FRAME_STYLES.map(({ id, label, desc, icon: Icon }) => (
              <button key={id} type="button" onClick={() => setStyle(id)}
                className={`w-full flex items-center gap-3 rounded-xl p-3 text-left transition-all ${style === id ? "bg-gold/15 border border-gold/30" : "bg-[oklch(0.12_0.01_265)] border border-border/20 hover:bg-[oklch(0.15_0.01_265)]"}`}>
                <div className={`size-7 rounded-lg flex items-center justify-center ${style === id ? "bg-gold/20" : "bg-[oklch(0.16_0.01_265)]"}`}>
                  {style === id ? <Check className="size-3 text-gold" /> : <Icon className="size-3 text-muted-foreground/30" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-bold ${style === id ? "text-gold" : "text-foreground/70"}`}>{label}</p>
                  <p className="text-[10px] text-muted-foreground/40">{desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {style !== "none" && (
          <>
            <div>
              <p className="text-[10px] text-muted-foreground/50 mb-2">Border Color</p>
              <div className="flex flex-wrap gap-1.5">
                {BORDER_COLORS.map((c) => (
                  <button key={c} type="button" onClick={() => setBorderColor(c)}
                    className={`size-7 rounded-lg border-2 transition-all ${borderColor === c ? "border-gold scale-110" : "border-transparent"}`}
                    style={{ backgroundColor: c }} />
                ))}
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] text-muted-foreground/50">Border Width</span>
                <span className="text-[10px] tabular-nums text-gold/70">{borderWidth}px</span>
              </div>
              <input type="range" min={1} max={40} value={borderWidth} onChange={(e) => setBorderWidth(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] text-muted-foreground/50">Corner Radius</span>
                <span className="text-[10px] tabular-nums text-gold/70">{cornerRadius}px</span>
              </div>
              <input type="range" min={0} max={50} value={cornerRadius} onChange={(e) => setCornerRadius(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] text-muted-foreground/50">Opacity</span>
                <span className="text-[10px] tabular-nums text-gold/70">{opacity}%</span>
              </div>
              <input type="range" min={0} max={100} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
