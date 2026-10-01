import { useState } from "react";
import { Target, Move, Maximize, RotateCcw, ChevronDown, ChevronRight, Crosshair, MousePointer2 } from "lucide-react";

function Section({ title, icon: Icon, defaultOpen = true, children }: { title: string; icon: typeof Target; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-1.5 px-3 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors">
        {open ? <ChevronDown className="size-3 text-gold/50" /> : <ChevronRight className="size-3 text-muted-foreground/50" />}
        <Icon className="size-3 text-muted-foreground/40" />
        <span className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50">{title}</span>
      </button>
      {open && <div className="px-3 pb-3 space-y-2.5">{children}</div>}
    </div>
  );
}

function Slider({ label, value, min = 0, max = 100, step = 1, unit = "" }: { label: string; value: number; min?: number; max?: number; step?: number; unit?: string; }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[9px] text-muted-foreground/60 w-14 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} defaultValue={value} className="flex-1 h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
      <span className="text-[9px] tabular-nums text-muted-foreground/50 w-10 text-right">{value}{unit}</span>
    </div>
  );
}

function Toggle({ label, on = false, premium }: { label: string; on?: boolean; premium?: boolean }) {
  const [active, setActive] = useState(on);
  return (
    <div className="flex items-center justify-between">
      <span className="text-[10px] text-foreground/50 flex items-center gap-1.5">
        {label}
        {premium && <span className="text-[7px] rounded bg-gold/10 text-gold/60 px-1 py-px font-bold">PRO</span>}
      </span>
      <button type="button" onClick={() => setActive(!active)} className={`w-8 h-4 rounded-full transition-all ${active ? "bg-gold" : "bg-[oklch(0.18_0.01_265)]"}`}>
        <div className={`size-3 rounded-full bg-white shadow-sm transition-transform mt-0.5 ${active ? "translate-x-4" : "translate-x-0.5"}`} />
      </button>
    </div>
  );
}

export function MotionTrackingTool({ onClose }: { onClose: () => void }) {
  const [trackingMode, setTrackingMode] = useState<"object" | "face" | "point">("object");

  return (
    <div className="flex flex-col max-h-[70vh] overflow-y-auto">
      <Section title="Tracking Mode" icon={Crosshair}>
        <div className="grid grid-cols-3 gap-1.5">
          {(["object", "face", "point"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setTrackingMode(m)}
              className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 transition-all ${trackingMode === m ? "border-gold/40 bg-gold/10" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}>
              {m === "object" ? <Target className="size-4 text-foreground/30" /> : m === "face" ? <MousePointer2 className="size-4 text-foreground/30" /> : <Crosshair className="size-4 text-foreground/30" />}
              <span className={`text-[8px] font-bold capitalize ${trackingMode === m ? "text-gold" : "text-foreground/60"}`}>{m}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Tracking Settings" icon={Move}>
        <Slider label="Search Area" value={80} min={20} max={200} unit="%" />
        <Slider label="Confidence" value={70} min={10} max={100} unit="%" />
        <Slider label="Smoothing" value={50} min={0} max={100} unit="%" />
        <Toggle label="Scale Tracking" />
        <Toggle label="Rotation Tracking" />
      </Section>

      <Section title="Track To" icon={Target} defaultOpen={false}>
        <div className="grid grid-cols-2 gap-1.5">
          {["Text", "Image", "Graphic", "Effect"].map((t) => (
            <button key={t} type="button" className="rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] p-2.5 text-center hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all">
              <span className="text-[9px] font-medium text-foreground/60">{t}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Correction" icon={RotateCcw} defaultOpen={false}>
        <Slider label="Stabilize" value={0} min={0} max={100} unit="%" />
        <Slider label="Smoothing" value={30} min={0} max={100} unit="%" />
        <Toggle label="Auto-correct drift" premium />
      </Section>

      <div className="px-3 py-2 border-t border-border/20 flex gap-2">
        <button type="button" className="flex-1 rounded-xl bg-gold/10 border border-gold/20 px-3 py-2 text-[9px] font-bold text-gold/70 hover:bg-gold/20 active:scale-95 transition-all">Start Tracking</button>
      </div>
    </div>
  );
}
