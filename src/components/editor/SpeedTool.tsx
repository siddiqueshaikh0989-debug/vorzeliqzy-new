import { useState } from "react";
import { Gauge, Snowflake, RotateCcw, Zap, ChevronDown, ChevronRight } from "lucide-react";

const RAMP_PRESETS = [
  { label: "Slow→Fast", desc: "Gradual acceleration", curve: "0.5,1,2,4" },
  { label: "Fast→Slow", desc: "Deceleration ramp", curve: "4,2,1,0.5" },
  { label: "Smooth Slow", desc: "Buttery slow motion", curve: "0.25,0.25,0.25,0.25" },
  { label: "Quick Zoom", desc: "Dramatic speed burst", curve: "1,2,6,1" },
  { label: "Freeze→Play", desc: "Freeze then resume", curve: "0,0,1,1" },
  { label: "Bounce", desc: "Speed up then back", curve: "1,3,3,1" },
];

function Section({ title, icon: Icon, defaultOpen = true, children }: {
  title: string; icon?: typeof Gauge; defaultOpen?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-1.5 px-4 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors">
        {open ? <ChevronDown className="size-3 text-gold/50" /> : <ChevronRight className="size-3 text-muted-foreground/50" />}
        {Icon && <Icon className="size-3 text-muted-foreground/40" />}
        <span className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50">{title}</span>
      </button>
      {open && <div className="px-4 pb-3 space-y-2">{children}</div>}
    </div>
  );
}

export function SpeedTool({ onClose }: { onClose: () => void }) {
  const [speed, setSpeed] = useState(1);
  const [reverse, setReverse] = useState(false);
  const [smoothSlowmo, setSmoothSlowmo] = useState(false);
  const [freezeFrame, setFreezeFrame] = useState(false);
  const [customSpeed, setCustomSpeed] = useState("1.0");

  return (
    <div className="pb-6">
      {/* Current speed display */}
      <div className="flex flex-col items-center py-5 border-b border-border/20">
        <div className="relative w-28 h-28 rounded-full border-4 border-border/30 flex items-center justify-center">
          <svg className="absolute inset-0" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="54" fill="none" stroke="rgba(212,160,83,0.2)" strokeWidth="4"
              strokeDasharray={`${(speed / 10) * 339} 339`} strokeDashoffset="85" strokeLinecap="round" />
          </svg>
          <div className="text-center">
            <span className="text-2xl font-display font-bold text-gold">{speed}×</span>
            <p className="text-[8px] text-muted-foreground/40 mt-0.5">{speed < 1 ? "Slow" : speed === 1 ? "Normal" : "Fast"}</p>
          </div>
        </div>
      </div>

      {/* Quick speed buttons */}
      <Section title="Speed" icon={Gauge}>
        <div className="grid grid-cols-5 gap-1.5">
          {[0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4, 5, 6, 8, 10].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => { setSpeed(s); setCustomSpeed(s.toString()); }}
              className={`rounded-xl border py-2 text-[10px] font-bold transition-all active:scale-95 ${speed === s ? "border-gold/40 bg-gold/10 text-gold" : "border-border/20 bg-[oklch(0.12_0.01_265)] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"}`}
            >
              {s}×
            </button>
          ))}
        </div>
        {/* Custom speed input */}
        <div className="flex items-center gap-2 mt-2">
          <span className="text-[9px] text-muted-foreground/60">Custom</span>
          <input
            type="number"
            min={0.1}
            max={10}
            step={0.1}
            value={customSpeed}
            onChange={(e) => { setCustomSpeed(e.target.value); setSpeed(Number(e.target.value) || 1); }}
            className="flex-1 rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] px-3 py-2 text-[10px] text-foreground/70 outline-none focus:border-gold/30"
          />
          <span className="text-[9px] text-muted-foreground/40">× speed</span>
        </div>
        <input
          type="range"
          min={0.1}
          max={10}
          step={0.1}
          value={speed}
          onChange={(e) => { const v = Number(e.target.value); setSpeed(v); setCustomSpeed(v.toFixed(1)); }}
          className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer mt-2"
        />
      </Section>

      {/* Options */}
      <Section title="Options" icon={Zap}>
        <div className="space-y-1.5">
          <button type="button" onClick={() => setReverse(!reverse)} className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-all active:scale-[0.98] ${reverse ? "border-red-400/30 bg-red-500/10" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}>
            <RotateCcw className={`size-4 ${reverse ? "text-red-400" : "text-muted-foreground/40"}`} />
            <div className="text-left flex-1">
              <p className="text-[10px] text-foreground/60 font-medium">Reverse</p>
              <p className="text-[8px] text-muted-foreground/40">Play clip backwards</p>
            </div>
            <div className={`w-8 h-4 rounded-full transition-all ${reverse ? "bg-red-400" : "bg-[oklch(0.18_0.01_265)]"}`}>
              <div className={`size-3.5 rounded-full bg-white shadow-sm mt-0.25 transition-transform ${reverse ? "translate-x-4" : "translate-x-0.5"}`} />
            </div>
          </button>

          <button type="button" onClick={() => setSmoothSlowmo(!smoothSlowmo)} className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-all active:scale-[0.98] ${smoothSlowmo ? "border-gold/30 bg-gold/10" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}>
            <Zap className={`size-4 ${smoothSlowmo ? "text-gold" : "text-muted-foreground/40"}`} />
            <div className="text-left flex-1">
              <p className="text-[10px] text-foreground/60 font-medium">Smooth Slow Motion</p>
              <p className="text-[8px] text-muted-foreground/40">Frame blending for silky slowmo</p>
            </div>
            <div className={`w-8 h-4 rounded-full transition-all ${smoothSlowmo ? "bg-gold" : "bg-[oklch(0.18_0.01_265)]"}`}>
              <div className={`size-3.5 rounded-full bg-white shadow-sm mt-0.25 transition-transform ${smoothSlowmo ? "translate-x-4" : "translate-x-0.5"}`} />
            </div>
          </button>

          <button type="button" onClick={() => setFreezeFrame(!freezeFrame)} className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-all active:scale-[0.98] ${freezeFrame ? "border-cyan-400/30 bg-cyan-500/10" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}>
            <Snowflake className={`size-4 ${freezeFrame ? "text-cyan-400" : "text-muted-foreground/40"}`} />
            <div className="text-left flex-1">
              <p className="text-[10px] text-foreground/60 font-medium">Freeze Frame</p>
              <p className="text-[8px] text-muted-foreground/40">Hold current frame as still image</p>
            </div>
            <div className={`w-8 h-4 rounded-full transition-all ${freezeFrame ? "bg-cyan-400" : "bg-[oklch(0.18_0.01_265)]"}`}>
              <div className={`size-3.5 rounded-full bg-white shadow-sm mt-0.25 transition-transform ${freezeFrame ? "translate-x-4" : "translate-x-0.5"}`} />
            </div>
          </button>
        </div>
      </Section>

      {/* Speed Ramps */}
      <Section title="Speed Ramps" icon={Gauge} defaultOpen={false}>
        <div className="grid grid-cols-2 gap-1.5">
          {RAMP_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="flex flex-col items-start rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] p-2.5 hover:bg-[oklch(0.15_0.01_265)] hover:border-border/30 active:scale-95 transition-all"
            >
              <span className="text-[9px] font-bold text-foreground/60">{preset.label}</span>
              <span className="text-[7px] text-muted-foreground/40">{preset.desc}</span>
              <div className="w-full h-4 mt-1.5 flex items-end gap-px">
                {preset.curve.split(",").map((v, i) => (
                  <div key={i} className="flex-1 rounded-t bg-gold/30" style={{ height: `${Number(v) / 6 * 100}%` }} />
                ))}
              </div>
            </button>
          ))}
        </div>
      </Section>

      {/* Speed Curve */}
      <Section title="Speed Curve" icon={Gauge} defaultOpen={false}>
        <p className="text-[9px] text-muted-foreground/40 text-center py-4">
          Draw a custom speed curve to create variable speed ramps within the clip.
        </p>
        <div className="w-full h-32 rounded-xl border border-border/20 bg-[oklch(0.11_0.01_265)] relative overflow-hidden">
          {/* Reference diagonal */}
          <svg width="100%" height="100%" className="absolute inset-0">
            <line x1="0" y1="100%" x2="100%" y2="0" stroke="rgba(255,255,255,0.06)" strokeWidth="1" strokeDasharray="4" />
            <path d="M 0 100 Q 50 20, 100 50 T 200 0" fill="none" stroke="rgba(212,160,83,0.5)" strokeWidth="2" />
          </svg>
          <div className="absolute bottom-1.5 left-2 text-[7px] text-muted-foreground/30">Start</div>
          <div className="absolute top-1.5 right-2 text-[7px] text-muted-foreground/30">End</div>
          <div className="absolute left-1/2 top-1 text-[7px] text-muted-foreground/30 -translate-x-1/2">1× Normal</div>
        </div>
      </Section>
    </div>
  );
}
