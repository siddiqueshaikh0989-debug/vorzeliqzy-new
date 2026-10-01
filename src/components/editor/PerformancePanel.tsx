import { useState } from "react";
import { Zap, Monitor, Cpu, HardDrive, ChevronDown, ChevronRight, RotateCcw, Clock, BarChart3 } from "lucide-react";

function Section({ title, icon: Icon, defaultOpen = true, children }: { title: string; icon: typeof Zap; defaultOpen?: boolean; children: React.ReactNode }) {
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

function Toggle({ label, on = false }: { label: string; on?: boolean }) {
  const [active, setActive] = useState(on);
  return (
    <div className="flex items-center justify-between">
      <span className="text-[10px] text-foreground/50">{label}</span>
      <button type="button" onClick={() => setActive(!active)} className={`w-8 h-4 rounded-full transition-all ${active ? "bg-gold" : "bg-[oklch(0.18_0.01_265)]"}`}>
        <div className={`size-3 rounded-full bg-white shadow-sm transition-transform mt-0.5 ${active ? "translate-x-4" : "translate-x-0.5"}`} />
      </button>
    </div>
  );
}

export function PerformancePanel({ onClose }: { onClose: () => void }) {
  const [previewQuality, setPreviewQuality] = useState("full");
  const [proxyEnabled, setProxyEnabled] = useState(false);

  return (
    <div className="flex flex-col max-h-[70vh] overflow-y-auto">
      <Section title="Preview Quality" icon={Monitor}>
        <div className="grid grid-cols-4 gap-1.5">
          {(["full", "half", "quarter", "auto"] as const).map((q) => (
            <button key={q} type="button" onClick={() => setPreviewQuality(q)}
              className={`rounded-xl border p-2 text-center transition-all ${previewQuality === q ? "border-gold/40 bg-gold/10" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}>
              <span className={`text-[8px] font-bold capitalize ${previewQuality === q ? "text-gold" : "text-foreground/60"}`}>{q}</span>
            </button>
          ))}
        </div>
        <Toggle label="Low-resolution preview mode" />
        <Toggle label="Adaptive quality based on performance" />
      </Section>

      <Section title="Proxy Media" icon={HardDrive} defaultOpen={false}>
        <Toggle label="Enable proxy media" on={proxyEnabled} />
        {proxyEnabled && (
          <>
            <Slider label="Proxy resolution" value={50} min={10} max={100} unit="%" />
            <div className="grid grid-cols-2 gap-1.5">
              {["50%", "25%", "10%"].map((r) => (
                <button key={r} type="button" className="rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] p-2 text-center hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all">
                  <span className="text-[8px] font-medium text-foreground/60">{r}</span>
                </button>
              ))}
            </div>
            <Toggle label="Auto-generate proxies for large files" />
          </>
        )}
      </Section>

      <Section title="Render Queue" icon={Clock} defaultOpen={false}>
        <div className="space-y-1.5">
          <div className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/15 px-2.5 py-2">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] font-bold text-foreground/60">Background render</span>
              <span className="text-[7px] text-lime">Active</span>
            </div>
            <div className="h-1.5 rounded-full bg-[oklch(0.18_0.01_265)] overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-gold/60 to-gold" style={{ width: "65%" }} />
            </div>
            <div className="flex items-center justify-between mt-1">
              <span className="text-[7px] text-muted-foreground/40">65% complete</span>
              <span className="text-[7px] text-muted-foreground/40">~2 min remaining</span>
            </div>
          </div>
        </div>
        <Toggle label="Background rendering" on={true} />
        <Slider label="Max background jobs" value={2} min={1} max={4} />
      </Section>

      <Section title="Hardware" icon={Cpu} defaultOpen={false}>
        <Toggle label="Hardware acceleration" on={true} />
        <Toggle label="GPU rendering" />
        <Toggle label="Memory-aware processing" on={true} />
        <Slider label="Memory limit" value={70} min={30} max={95} unit="%" />
      </Section>

      <Section title="Timeline Performance" icon={BarChart3} defaultOpen={false}>
        <Toggle label="Timeline virtualization" on={true} />
        <Toggle label="Lazy asset loading" on={true} />
        <Toggle label="Progressive loading" />
        <Toggle label="Cleanup unused resources" on={true} />
      </Section>
    </div>
  );
}
