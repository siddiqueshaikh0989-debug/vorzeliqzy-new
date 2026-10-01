import { useState } from "react";
import { Blend, Check } from "lucide-react";

const BLEND_MODES = [
  { id: "normal", label: "Normal", desc: "Default layer blending" },
  { id: "multiply", label: "Multiply", desc: "Darkens by multiplying colors" },
  { id: "screen", label: "Screen", desc: "Lightens by inverting & multiplying" },
  { id: "overlay", label: "Overlay", desc: "Combines multiply & screen" },
  { id: "soft-light", label: "Soft Light", desc: "Gentle contrast adjustment" },
  { id: "hard-light", label: "Hard Light", desc: "Strong contrast effect" },
  { id: "color-dodge", label: "Color Dodge", desc: "Brightens underlying layers" },
  { id: "color-burn", label: "Color Burn", desc: "Darkens with increased contrast" },
  { id: "linear-dodge", label: "Linear Dodge", desc: "Additive brightness" },
  { id: "linear-burn", label: "Linear Burn", desc: "Subtractive darkening" },
  { id: "lighten", label: "Lighten", desc: "Keeps lighter pixels" },
  { id: "darken", label: "Darken", desc: "Keeps darker pixels" },
  { id: "difference", label: "Difference", desc: "Absolute color difference" },
  { id: "exclusion", label: "Exclusion", desc: "Softer difference" },
  { id: "subtract", label: "Subtract", desc: "Subtracts color values" },
  { id: "divide", label: "Divide", desc: "Divides color values" },
  { id: "hue", label: "Hue", desc: "Applies hue only" },
  { id: "saturation", label: "Saturation", desc: "Applies saturation only" },
  { id: "color", label: "Color", desc: "Applies color & saturation" },
  { id: "luminosity", label: "Luminosity", desc: "Applies brightness only" },
];

export function BlendModesTool({ onClose }: { onClose: () => void }) {
  const [active, setActive] = useState("normal");
  const [opacity, setOpacity] = useState(100);

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-2">
          <Blend className="size-4 text-gold" />
          <h3 className="text-sm font-bold">Blend Modes</h3>
          <span className="ml-auto rounded-md bg-green-500/15 px-1.5 py-0.5 text-[9px] font-bold text-green-400">FREE</span>
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] text-muted-foreground/50">Layer Opacity</span>
            <span className="text-[10px] tabular-nums text-gold/70">{opacity}%</span>
          </div>
          <input type="range" min={0} max={100} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
        </div>
      </div>
      <div className="flex-1 overflow-auto p-3 space-y-1.5">
        {BLEND_MODES.map((mode) => (
          <button key={mode.id} type="button" onClick={() => setActive(mode.id)}
            className={`w-full flex items-center gap-3 rounded-xl p-3 text-left transition-all ${active === mode.id ? "bg-gold/15 border border-gold/30" : "bg-[oklch(0.12_0.01_265)] border border-border/20 hover:bg-[oklch(0.15_0.01_265)]"}`}>
            <div className={`size-8 rounded-lg flex items-center justify-center ${active === mode.id ? "bg-gold/20" : "bg-[oklch(0.16_0.01_265)]"}`}>
              {active === mode.id ? <Check className="size-3 text-gold" /> : <Blend className="size-3 text-muted-foreground/30" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className={`text-xs font-bold ${active === mode.id ? "text-gold" : "text-foreground/70"}`}>{mode.label}</p>
              <p className="text-[10px] text-muted-foreground/40 truncate">{mode.desc}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
