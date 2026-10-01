import { useState } from "react";
import { Eye, ArrowLeftRight, Maximize2, Check } from "lucide-react";

type CompareMode = "side" | "split" | "toggle" | "stack";

const MODES: { id: CompareMode; label: string; desc: string }[] = [
  { id: "split", label: "Split View", desc: "Drag divider" },
  { id: "side", label: "Side by Side", desc: "Left & Right" },
  { id: "toggle", label: "Toggle", desc: "Tap to switch" },
  { id: "stack", label: "Stacked", desc: "Overlay blend" },
];

export function BeforeAfterTool({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<CompareMode>("split");
  const [splitPos, setSplitPos] = useState(50);
  const [showAfter, setShowAfter] = useState(true);
  const [adjustments, setAdjustments] = useState([
    { name: "Brightness", before: 0, after: 15 },
    { name: "Contrast", before: 0, after: 12 },
    { name: "Saturation", before: 0, after: 20 },
    { name: "Temperature", before: 0, after: -5 },
    { name: "Highlights", before: 0, after: -10 },
    { name: "Shadows", before: 0, after: 8 },
  ]);

  return (
    <div className="pb-4">
      {/* Mode selector */}
      <div className="flex gap-1 px-3 pt-2 pb-2">
        {MODES.map((m) => (
          <button key={m.id} type="button" onClick={() => setMode(m.id)}
            className={`flex-1 flex flex-col items-center gap-0.5 rounded-xl border px-2 py-2 text-center transition-all ${mode === m.id ? "border-gold/30 bg-gold/10 text-gold" : "border-border/15 text-muted-foreground/40"}`}>
            <span className="text-[8px] font-bold">{m.label}</span>
            <span className="text-[6px] opacity-50">{m.desc}</span>
          </button>
        ))}
      </div>

      {/* Preview comparison */}
      <div className="mx-3 rounded-xl border border-border/20 bg-[oklch(0.08_0.01_265)] h-[140px] relative overflow-hidden">
        {/* Before side */}
        <div className="absolute inset-0 bg-gradient-to-br from-[oklch(0.25_0.01_265)] to-[oklch(0.20_0.01_265)] flex items-center justify-center">
          <span className="text-[10px] text-muted-foreground/30 font-bold">BEFORE</span>
        </div>

        {/* After side */}
        <div className={`absolute inset-0 bg-gradient-to-br from-[oklch(0.30_0.04_47)] to-[oklch(0.25_0.03_265)] flex items-center justify-center ${mode === "toggle" && !showAfter ? "opacity-0" : ""}`}
          style={mode === "split" ? { clipPath: `inset(0 0 0 ${splitPos}%)` } : mode === "stack" ? { mixBlendMode: "overlay", opacity: 0.5 } : undefined}>
          <span className="text-[10px] text-gold/40 font-bold">AFTER</span>
        </div>

        {/* Split divider */}
        {mode === "split" && (
          <div className="absolute top-0 bottom-0 w-0.5 bg-gold z-10" style={{ left: `${splitPos}%` }}>
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-5 rounded-full bg-gold flex items-center justify-center cursor-col-resize shadow-lg">
              <ArrowLeftRight className="size-2.5 text-black" />
            </div>
          </div>
        )}

        {/* Labels */}
        <div className="absolute top-2 left-2 rounded-lg bg-black/50 px-1.5 py-0.5 text-[7px] text-white/50 font-bold">Before</div>
        <div className="absolute top-2 right-2 rounded-lg bg-gold/20 px-1.5 py-0.5 text-[7px] text-gold/70 font-bold">After</div>
      </div>

      {/* Split slider */}
      {mode === "split" && (
        <div className="mx-3 mt-2">
          <div className="flex items-center gap-2">
            <span className="text-[8px] text-muted-foreground/50">Split</span>
            <input type="range" min={10} max={90} value={splitPos}
              onChange={(e) => setSplitPos(Number(e.target.value))}
              className="flex-1 h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
            <span className="text-[8px] text-gold/60 tabular-nums">{splitPos}%</span>
          </div>
        </div>
      )}

      {/* Toggle mode */}
      {mode === "toggle" && (
        <div className="mx-3 mt-2 flex gap-1.5">
          <button type="button" onClick={() => setShowAfter(false)}
            className={`flex-1 rounded-lg border py-2 text-[9px] font-bold transition-all ${!showAfter ? "border-white/30 bg-white/10 text-white" : "border-border/15 text-muted-foreground/40"}`}>
            Before
          </button>
          <button type="button" onClick={() => setShowAfter(true)}
            className={`flex-1 rounded-lg border py-2 text-[9px] font-bold transition-all ${showAfter ? "border-gold/30 bg-gold/10 text-gold" : "border-border/15 text-muted-foreground/40"}`}>
            After
          </button>
        </div>
      )}

      {/* Adjustment diff */}
      <div className="mx-3 mt-3 space-y-1">
        <p className="text-[9px] font-bold text-foreground/50 mb-1">Adjustments Applied</p>
        {adjustments.map((adj) => (
          <div key={adj.name} className="flex items-center gap-2 rounded-lg bg-[oklch(0.09_0.01_265)] border border-border/10 px-2 py-1">
            <span className="text-[8px] text-muted-foreground/50 w-20">{adj.name}</span>
            <div className="flex-1 h-1 rounded-full bg-border/20 relative">
              <div className="absolute h-full rounded-full bg-gold/40" style={{ left: "50%", width: `${Math.abs(adj.after) / 50 * 50}%` }} />
            </div>
            <span className={`text-[8px] font-medium tabular-nums ${adj.after > 0 ? "text-lime/70" : adj.after < 0 ? "text-red-400/70" : "text-muted-foreground/30"}`}>
              {adj.after > 0 ? "+" : ""}{adj.after}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
