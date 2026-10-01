import { useState } from "react";
import { Sparkles, Check, Zap, Sun, Eye, Focus, Droplets } from "lucide-react";

const ENHANCE_OPTIONS = [
  { id: "sharpen", label: "Sharpen", icon: Focus, desc: "Enhance edge detail", tier: "free" as const },
  { id: "denoise", label: "Denoise", icon: Eye, desc: "Remove noise & grain", tier: "free" as const },
  { id: "brightness", label: "Auto Brightness", icon: Sun, desc: "Auto-exposure correction", tier: "free" as const },
  { id: "clarity", label: "Clarity", icon: Sparkles, desc: "Enhance mid-tone contrast", tier: "free" as const },
  { id: "vignette", label: "Vignette", icon: Focus, desc: "Subtle edge darkening", tier: "free" as const },
  { id: "dehaze", label: "Dehaze", icon: Droplets, desc: "Remove atmospheric haze", tier: "premium" as const },
  { id: "hdr", label: "HDR Tone Mapping", icon: Zap, desc: "Map HDR to SDR display", tier: "premium" as const },
  { id: "super-res", label: "Super Resolution", icon: Sparkles, desc: "AI upscale detail", tier: "premium" as const },
];

export function VideoEnhanceTool({ onClose }: { onClose: () => void }) {
  const [enabled, setEnabled] = useState<Record<string, boolean>>({});
  const [intensity, setIntensity] = useState(50);

  const toggle = (id: string) => setEnabled((p) => ({ ...p, [id]: !p[id] }));

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="size-4 text-gold" />
          <h3 className="text-sm font-bold">Video Enhancement</h3>
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] text-muted-foreground/50">Enhancement Intensity</span>
            <span className="text-[10px] tabular-nums text-gold/70">{intensity}%</span>
          </div>
          <input type="range" min={0} max={100} value={intensity} onChange={(e) => setIntensity(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
        </div>
      </div>
      <div className="flex-1 overflow-auto p-3 space-y-1.5">
        {ENHANCE_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = !!enabled[opt.id];
          return (
            <button key={opt.id} type="button" onClick={() => toggle(opt.id)}
              className={`w-full flex items-center gap-3 rounded-xl p-3 text-left transition-all ${active ? "bg-gold/15 border border-gold/30" : "bg-[oklch(0.12_0.01_265)] border border-border/20 hover:bg-[oklch(0.15_0.01_265)]"}`}>
              <div className={`size-8 rounded-lg flex items-center justify-center ${active ? "bg-gold/20" : "bg-[oklch(0.16_0.01_265)]"}`}>
                <Icon className={`size-3.5 ${active ? "text-gold" : "text-muted-foreground/40"}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className={`text-xs font-bold ${active ? "text-gold" : "text-foreground/70"}`}>{opt.label}</p>
                  {opt.tier === "premium" && <span className="rounded bg-gold/15 px-1 py-0.5 text-[7px] font-bold text-gold">PRO</span>}
                </div>
                <p className="text-[10px] text-muted-foreground/40">{opt.desc}</p>
              </div>
              {active ? <Check className="size-3.5 text-gold shrink-0" /> : <div className="size-3.5 rounded-full border border-border/30 shrink-0" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
