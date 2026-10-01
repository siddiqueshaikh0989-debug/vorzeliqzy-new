import { useState } from "react";
import {
  Grid3X3, Monitor, Smartphone, Play, RotateCcw, Check,
  ChevronRight, Maximize2, Crop,
} from "lucide-react";

const ASPECT_RATIOS = [
  { id: "9:16", label: "9:16", desc: "Vertical — TikTok, Reels, Shorts", icon: Smartphone, w: 9, h: 16 },
  { id: "16:9", label: "16:9", desc: "Landscape — YouTube, TV", icon: Monitor, w: 16, h: 9 },
  { id: "1:1", label: "1:1", desc: "Square — Instagram, Social", icon: Crop, w: 1, h: 1 },
  { id: "4:5", label: "4:5", desc: "Portrait — Instagram Feed", icon: Smartphone, w: 4, h: 5 },
  { id: "4:3", label: "4:3", desc: "Classic — Standard Display", icon: Monitor, w: 4, h: 3 },
  { id: "21:9", label: "21:9", desc: "Ultrawide — Cinema", icon: Maximize2, w: 21, h: 9 },
];

export function AspectRatioConverter({ onClose }: { onClose: () => void }) {
  const [sourceRatio, setSourceRatio] = useState("16:9");
  const [targetRatio, setTargetRatio] = useState("9:16");
  const [reposition, setReposition] = useState(true);
  const [smartCrop, setSmartCrop] = useState(true);
  const [converting, setConverting] = useState(false);

  return (
    <div className="pb-6">
      {/* Preview */}
      <div className="mx-4 my-3 flex items-center gap-3">
        <div className="flex-1 flex flex-col items-center gap-1">
          <div className="border border-border/30 rounded-lg overflow-hidden" style={{ aspectRatio: sourceRatio === "9:16" ? "9/16" : sourceRatio === "16:9" ? "16/9" : sourceRatio === "1:1" ? "1" : sourceRatio === "4:5" ? "4/5" : sourceRatio === "21:9" ? "21/9" : "4/3", width: "80px", maxHeight: "100px" }}>
            <div className="w-full h-full bg-gradient-to-br from-purple-500/30 to-blue-500/30 flex items-center justify-center">
              <span className="text-[8px] text-foreground/30">Source</span>
            </div>
          </div>
          <span className="text-[9px] font-bold text-foreground/60">{sourceRatio}</span>
        </div>
        <ChevronRight className="size-4 text-gold/50" />
        <div className="flex-1 flex flex-col items-center gap-1">
          <div className="border border-gold/30 rounded-lg overflow-hidden" style={{ aspectRatio: targetRatio === "9:16" ? "9/16" : targetRatio === "16:9" ? "16/9" : targetRatio === "1:1" ? "1" : targetRatio === "4:5" ? "4/5" : targetRatio === "21:9" ? "21/9" : "4/3", width: "80px", maxHeight: "100px" }}>
            <div className="w-full h-full bg-gradient-to-br from-gold/20 to-primary/20 flex items-center justify-center">
              <span className="text-[8px] text-gold/40">Target</span>
            </div>
          </div>
          <span className="text-[9px] font-bold text-gold/60">{targetRatio}</span>
        </div>
      </div>

      {/* Target Selection */}
      <div className="px-4 mb-3">
        <p className="text-[9px] font-bold text-foreground/60 mb-2">Convert To</p>
        <div className="grid grid-cols-3 gap-1.5">
          {ASPECT_RATIOS.map((r) => (
            <button key={r.id} type="button" onClick={() => setTargetRatio(r.id)}
              className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-center transition-all active:scale-95 ${targetRatio === r.id ? "border-gold/40 bg-gold/[0.06]" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}>
              <r.icon className={`size-3.5 ${targetRatio === r.id ? "text-gold" : "text-muted-foreground/40"}`} />
              <span className={`text-[9px] font-bold ${targetRatio === r.id ? "text-gold" : "text-foreground/60"}`}>{r.label}</span>
              <span className="text-[6px] text-muted-foreground/30 leading-tight">{r.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Options */}
      <div className="px-4 space-y-2">
        <button type="button" onClick={() => setReposition(!reposition)} className="flex items-center justify-between w-full rounded-xl border border-border/20 bg-[oklch(0.11_0.01_265)] px-3 py-2 hover:bg-[oklch(0.14_0.01_265)] transition-all">
          <span className="text-[9px] text-foreground/60">Auto-reposition subject</span>
          <div className={`w-7 h-3.5 rounded-full transition-all relative ${reposition ? "bg-gold" : "bg-[oklch(0.22_0.01_265)]"}`}>
            <div className={`absolute top-0.5 size-2.5 rounded-full bg-white shadow transition-all ${reposition ? "left-3.5" : "left-0.5"}`} />
          </div>
        </button>
        <button type="button" onClick={() => setSmartCrop(!smartCrop)} className="flex items-center justify-between w-full rounded-xl border border-border/20 bg-[oklch(0.11_0.01_265)] px-3 py-2 hover:bg-[oklch(0.14_0.01_265)] transition-all">
          <span className="text-[9px] text-foreground/60">Smart crop (AI-assisted)</span>
          <div className={`w-7 h-3.5 rounded-full transition-all relative ${smartCrop ? "bg-gold" : "bg-[oklch(0.22_0.01_265)]"}`}>
            <div className={`absolute top-0.5 size-2.5 rounded-full bg-white shadow transition-all ${smartCrop ? "left-3.5" : "left-0.5"}`} />
          </div>
        </button>
      </div>

      <div className="px-4 pt-4">
        <button type="button" onClick={() => { setConverting(true); setTimeout(() => setConverting(false), 2000); }}
          className="w-full rounded-xl bg-gold py-2.5 text-[11px] font-bold text-black shadow-forge active:scale-95 transition-all flex items-center justify-center gap-1.5">
          {converting ? <><RotateCcw className="size-3.5 animate-spin" /> Converting...</> : <><Crop className="size-3.5" /> Convert Aspect Ratio</>}
        </button>
      </div>
    </div>
  );
}
