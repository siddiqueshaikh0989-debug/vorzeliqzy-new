import { useState } from "react";
import { Mic, Square, Pause, Play, Trash2, ChevronDown, ChevronRight, Volume2, Waves } from "lucide-react";

function Section({ title, icon: Icon, defaultOpen = true, children }: { title: string; icon: typeof Mic; defaultOpen?: boolean; children: React.ReactNode }) {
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

export function VoiceRecorder({ onClose }: { onClose: () => void }) {
  const [recording, setRecording] = useState(false);
  const [timer, setTimer] = useState("00:00");
  const [selectedDevice, setSelectedDevice] = useState("default");

  const voiceEffects = ["Deep", "High", "Robot", "Radio", "Echo", "Reverb", "None"];

  return (
    <div className="flex flex-col max-h-[70vh] overflow-y-auto">
      {/* Record section */}
      <Section title="Recording" icon={Mic}>
        <div className="flex flex-col items-center py-4">
          {/* Recording indicator */}
          <div className={`relative size-20 rounded-full flex items-center justify-center mb-4 transition-all ${recording ? "bg-red-500/20 ring-2 ring-red-500/40" : "bg-[oklch(0.14_0.01_265)] border-2 border-border/30"}`}>
            {recording && <div className="absolute inset-0 rounded-full animate-ping bg-red-500/20" />}
            <Mic className={`size-8 ${recording ? "text-red-400" : "text-muted-foreground/30"}`} />
          </div>
          {/* Timer */}
          <p className={`font-display text-2xl tabular-nums mb-3 ${recording ? "text-red-400" : "text-foreground/60"}`}>{timer}</p>
          {/* Controls */}
          <div className="flex items-center gap-3">
            <button type="button" className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-2.5 text-muted-foreground/40 hover:text-foreground active:scale-95 transition-all">
              <Trash2 className="size-4" />
            </button>
            <button type="button" onClick={() => setRecording(!recording)}
              className={`grid size-14 place-items-center rounded-full transition-all shadow-lg active:scale-90 ${recording ? "bg-red-500 text-white" : "bg-gradient-to-br from-gold to-primary text-primary-foreground shadow-forge"}`}>
              {recording ? <Square className="size-5" /> : <Mic className="size-5" />}
            </button>
            <button type="button" className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-2.5 text-muted-foreground/40 hover:text-foreground active:scale-95 transition-all">
              <Waves className="size-4" />
            </button>
          </div>
        </div>

        <Slider label="Input Gain" value={80} min={0} max={100} unit="%" />
        <div className="flex items-center gap-1.5">
          <span className="text-[9px] text-muted-foreground/60 w-14 shrink-0">Device</span>
          <select defaultValue="default" className="flex-1 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-2.5 py-1.5 text-[9px] text-foreground/60 outline-none">
            <option value="default">Default Microphone</option>
            <option value="built-in">Built-in Microphone</option>
            <option value="external">External Microphone</option>
          </select>
        </div>
        <Slider label="Quality" value={90} min={50} max={100} unit="%" />
      </Section>

      <Section title="Voice Effects" icon={Waves} defaultOpen={false}>
        <div className="grid grid-cols-4 gap-1.5">
          {voiceEffects.map((fx) => (
            <button key={fx} type="button" className={`rounded-xl border p-2 text-center transition-all ${fx === "None" ? "border-gold/30 bg-gold/5 text-gold" : "border-border/20 bg-[oklch(0.12_0.01_265)] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"}`}>
              <span className="text-[8px] font-medium">{fx}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Enhancement" icon={Volume2} defaultOpen={false}>
        <Toggle label="Noise reduction" on={true} />
        <Toggle label="Voice enhancement" />
        <Toggle label="Compressor" />
        <Slider label="Pitch" value={0} min={-12} max={12} unit="st" />
        <Slider label="Fade In" value={0} min={0} max={5} step={0.5} unit="s" />
        <Slider label="Fade Out" value={0} min={0} max={5} step={0.5} unit="s" />
      </Section>
    </div>
  );
}
