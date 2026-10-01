import { useState } from "react";
import { Image, Crop, FlipHorizontal, FlipVertical, RotateCw, Sun, Contrast, Droplets, Eraser } from "lucide-react";

const TOOLS = [
  { id: "crop", label: "Crop", icon: Crop },
  { id: "flip-h", label: "Flip H", icon: FlipHorizontal },
  { id: "flip-v", label: "Flip V", icon: FlipVertical },
  { id: "rotate", label: "Rotate", icon: RotateCw },
  { id: "brightness", label: "Brightness", icon: Sun },
  { id: "contrast", label: "Contrast", icon: Contrast },
  { id: "saturation", label: "Saturation", icon: Droplets },
  { id: "remove-bg", label: "Remove BG", icon: Eraser },
];

export function ImageEditTool({ onClose }: { onClose: () => void }) {
  const [active, setActive] = useState("crop");
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [saturation, setSaturation] = useState(0);

  const sliderValue = active === "brightness" ? brightness : active === "contrast" ? contrast : active === "saturation" ? saturation : 0;
  const setSlider = active === "brightness" ? setBrightness : active === "contrast" ? setContrast : active === "saturation" ? setSaturation : () => {};

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-2">
          <Image className="size-4 text-gold" />
          <h3 className="text-sm font-bold">Image Edit</h3>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {TOOLS.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setActive(id)}
              className={`flex flex-col items-center gap-1 rounded-xl p-2 transition-all ${active === id ? "bg-gold/15 border border-gold/30 text-gold" : "bg-[oklch(0.12_0.01_265)] border border-border/20 text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"}`}>
              <Icon className="size-3.5" />
              <span className="text-[8px] font-bold">{label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 overflow-auto p-3 space-y-3">
        {(active === "brightness" || active === "contrast" || active === "saturation") && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-muted-foreground/50 capitalize">{active}</span>
              <span className="text-[10px] tabular-nums text-gold/70">{sliderValue > 0 ? "+" : ""}{sliderValue}</span>
            </div>
            <input type="range" min={-100} max={100} value={sliderValue} onChange={(e) => setSlider(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
          </div>
        )}
        {active === "crop" && (
          <div className="space-y-2">
            <p className="text-[10px] text-muted-foreground/50">Crop ratios</p>
            {["Free", "16:9", "9:16", "1:1", "4:3", "3:2"].map((r) => (
              <button key={r} type="button" className="w-full rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3 text-left hover:bg-[oklch(0.15_0.01_265)] transition-all">
                <span className="text-xs font-bold text-foreground/70">{r}</span>
              </button>
            ))}
          </div>
        )}
        {active === "rotate" && (
          <div className="space-y-2">
            {["90° CW", "90° CCW", "180°", "Custom angle"].map((o) => (
              <button key={o} type="button" className="w-full rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3 text-left hover:bg-[oklch(0.15_0.01_265)] transition-all">
                <span className="text-xs font-bold text-foreground/70">{o}</span>
              </button>
            ))}
          </div>
        )}
        {(active === "flip-h" || active === "flip-v" || active === "remove-bg") && (
          <div className="text-center py-6">
            <p className="text-xs text-muted-foreground/50">
              {active === "remove-bg" ? "AI background removal applied to the selected clip" : `Flip applied to the selected clip`}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
