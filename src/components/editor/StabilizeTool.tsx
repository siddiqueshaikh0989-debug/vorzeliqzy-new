import { useState } from "react";
import { Move, Check, Activity, Scissors, ZoomIn, Settings2 } from "lucide-react";

const STABILIZE_PROFILES = [
  { id: "tripod", label: "Tripod Mode", desc: "Lock shot to static frame", strength: 100, crop: 15 },
  { id: "smooth", label: "Smooth", desc: "General handheld smoothing", strength: 75, crop: 10 },
  { id: "smooth-more", label: "Smoother", desc: "Heavy motion reduction", strength: 90, crop: 20 },
  { id: "pan", label: "Pan Follow", desc: "Smooths pan while following motion", strength: 60, crop: 5 },
  { id: "sports", label: "Sports", desc: "Preserve fast action, reduce jitter", strength: 50, crop: 8 },
  { id: "custom", label: "Custom", desc: "Manual strength & crop settings", strength: 70, crop: 12 },
];

export function StabilizeTool({ onClose }: { onClose: () => void }) {
  const [profile, setProfile] = useState("smooth");
  const [strength, setStrength] = useState(75);
  const [cropAmount, setCropAmount] = useState(10);
  const [smoothing, setSmoothing] = useState(50);
  const [processing, setProcessing] = useState(false);

  const selectedProfile = STABILIZE_PROFILES.find((p) => p.id === profile);

  const applyProfile = (id: string) => {
    setProfile(id);
    const p = STABILIZE_PROFILES.find((pr) => pr.id === id);
    if (p && id !== "custom") {
      setStrength(p.strength);
      setCropAmount(p.crop);
    }
  };

  const runStabilize = () => {
    setProcessing(true);
    setTimeout(() => setProcessing(false), 2000);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-2">
          <Move className="size-4 text-gold" />
          <h3 className="text-sm font-bold">Stabilization</h3>
          <span className="ml-auto rounded-md bg-green-500/15 px-1.5 py-0.5 text-[9px] font-bold text-green-400">FREE</span>
        </div>
      </div>
      <div className="flex-1 overflow-auto p-3 space-y-3">
        {/* Profiles */}
        <div>
          <p className="text-[10px] text-muted-foreground/50 mb-2">Stabilization Profile</p>
          <div className="space-y-1.5">
            {STABILIZE_PROFILES.map((p) => (
              <button key={p.id} type="button" onClick={() => applyProfile(p.id)}
                className={`w-full flex items-center gap-3 rounded-xl p-3 text-left transition-all ${profile === p.id ? "bg-gold/15 border border-gold/30" : "bg-[oklch(0.12_0.01_265)] border border-border/20 hover:bg-[oklch(0.15_0.01_265)]"}`}>
                <div className={`size-7 rounded-lg flex items-center justify-center ${profile === p.id ? "bg-gold/20" : "bg-[oklch(0.16_0.01_265)]"}`}>
                  {profile === p.id ? <Check className="size-3 text-gold" /> : <Activity className="size-3 text-muted-foreground/30" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-bold ${profile === p.id ? "text-gold" : "text-foreground/70"}`}>{p.label}</p>
                  <p className="text-[10px] text-muted-foreground/40">{p.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Controls */}
        <div className="space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-muted-foreground/50 flex items-center gap-1"><Activity className="size-3" /> Stabilization Strength</span>
              <span className="text-[10px] tabular-nums text-gold/70">{strength}%</span>
            </div>
            <input type="range" min={0} max={100} value={strength} onChange={(e) => { setStrength(Number(e.target.value)); setProfile("custom"); }} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-muted-foreground/50 flex items-center gap-1"><ZoomIn className="size-3" /> Crop Amount</span>
              <span className="text-[10px] tabular-nums text-gold/70">{cropAmount}%</span>
            </div>
            <input type="range" min={0} max={40} value={cropAmount} onChange={(e) => { setCropAmount(Number(e.target.value)); setProfile("custom"); }} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-muted-foreground/50 flex items-center gap-1"><Settings2 className="size-3" /> Smoothing</span>
              <span className="text-[10px] tabular-nums text-gold/70">{smoothing}%</span>
            </div>
            <input type="range" min={0} max={100} value={smoothing} onChange={(e) => setSmoothing(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
          </div>
        </div>

        {/* Preview info */}
        <div className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3">
          <p className="text-[10px] text-muted-foreground/50 mb-1">Estimated crop: ~{cropAmount}%</p>
          <div className="h-1.5 rounded-full bg-[oklch(0.18_0.01_265)] overflow-hidden">
            <div className="h-full rounded-full bg-gold/60" style={{ width: `${strength}%` }} />
          </div>
        </div>

        <button type="button" onClick={runStabilize} disabled={processing}
          className="w-full rounded-xl bg-gold/15 py-2.5 text-xs font-bold text-gold hover:bg-gold/25 transition-colors disabled:opacity-40">
          {processing ? "⟳ Analyzing motion..." : "✨ Apply Stabilization"}
        </button>
      </div>
    </div>
  );
}
