import { useState } from "react";
import { Captions, Type, Palette, Clock, ChevronDown, ChevronRight, Plus, Trash2, Mic2, Upload } from "lucide-react";

function Section({ title, icon: Icon, defaultOpen = true, children }: { title: string; icon: typeof Captions; defaultOpen?: boolean; children: React.ReactNode }) {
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

const sampleCaptions = [
  { id: "cap1", text: "Welcome to the market tour", start: "0:00", end: "0:04", wordTiming: true },
  { id: "cap2", text: "This is an amazing place", start: "0:04", end: "0:08", wordTiming: true },
  { id: "cap3", text: "Check out these colors", start: "0:08", end: "0:12", wordTiming: false },
];

export function CaptionsTool({ onClose }: { onClose: () => void }) {
  const [selectedCaption, setSelectedCaption] = useState<string | null>(null);
  const [captionStyle, setCaptionStyle] = useState("modern");

  const captionStyles = ["Classic", "Modern", "Bold", "Karaoke", "Minimal", "Neon", "Glitch", "Clean"];

  return (
    <div className="flex flex-col max-h-[70vh] overflow-y-auto">
      <Section title="Generate Captions" icon={Mic2}>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="flex flex-col items-center gap-1.5 rounded-xl border border-gold/20 bg-gold/5 p-3 hover:bg-gold/10 active:scale-95 transition-all">
            <Mic2 className="size-4 text-gold/60" />
            <span className="text-[9px] font-bold text-gold/70">Auto Captions</span>
            <span className="text-[7px] text-muted-foreground/40">AI speech-to-text</span>
          </button>
          <button type="button" className="flex flex-col items-center gap-1.5 rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] p-3 hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all">
            <Upload className="size-4 text-foreground/30" />
            <span className="text-[9px] font-bold text-foreground/60">Import</span>
            <span className="text-[7px] text-muted-foreground/40">SRT / VTT</span>
          </button>
        </div>
        <Toggle label="Word-by-word highlight" on={true} />
        <Toggle label="Auto-sync with audio" on={true} />
        <Toggle label="Multi-language" premium />
      </Section>

      <Section title="Caption List" icon={Captions}>
        <div className="space-y-1">
          {sampleCaptions.map((cap) => (
            <button key={cap.id} type="button" onClick={() => setSelectedCaption(selectedCaption === cap.id ? null : cap.id)}
              className={`flex items-center gap-2 w-full rounded-xl px-2.5 py-2 transition-all ${selectedCaption === cap.id ? "bg-gold/10 border border-gold/20" : "bg-[oklch(0.12_0.01_265)] border border-border/15 hover:bg-[oklch(0.15_0.01_265)]"}`}>
              <div className="w-1 h-6 rounded-full bg-gold/30 shrink-0" />
              <div className="flex-1 text-left min-w-0">
                <p className="text-[9px] text-foreground/60 truncate">{cap.text}</p>
                <p className="text-[7px] text-muted-foreground/30">{cap.start} → {cap.end}</p>
              </div>
              {cap.wordTiming && <span className="text-[6px] rounded bg-gold/10 text-gold/50 px-1 py-px font-bold">WORD</span>}
            </button>
          ))}
        </div>
        <button type="button" className="flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-border/30 px-3 py-2 text-[8px] text-muted-foreground/40 hover:border-gold/30 hover:text-gold/50 active:scale-95 transition-all">
          <Plus className="size-3" /> Add Caption
        </button>
      </Section>

      <Section title="Style" icon={Palette} defaultOpen={false}>
        <div className="grid grid-cols-4 gap-1.5">
          {captionStyles.map((s) => (
            <button key={s} type="button" onClick={() => setCaptionStyle(s.toLowerCase())}
              className={`rounded-xl border p-2 text-center transition-all ${captionStyle === s.toLowerCase() ? "border-gold/40 bg-gold/10" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}>
              <span className={`text-[8px] font-medium ${captionStyle === s.toLowerCase() ? "text-gold" : "text-foreground/50"}`}>{s}</span>
            </button>
          ))}
        </div>
        <Slider label="Font Size" value={32} min={12} max={80} unit="px" />
        <Slider label="Stroke" value={2} min={0} max={10} unit="px" />
        <Slider label="Background" value={60} min={0} max={100} unit="%" />
        <div className="flex gap-1.5 flex-wrap">
          {["#ffffff", "#000000", "#d4a053", "#e84040", "#4a90d9", "#4ad98b"].map((c) => (
            <button key={c} type="button" className="w-5 h-5 rounded-md border border-white/20" style={{ backgroundColor: c }} />
          ))}
        </div>
      </Section>

      <Section title="Timing" icon={Clock} defaultOpen={false}>
        <Slider label="Caption duration" value={4} min={1} max={10} step={0.5} unit="s" />
        <Slider label="Max characters/line" value={42} min={10} max={80} />
        <Toggle label="Auto-break long lines" on={true} />
      </Section>
    </div>
  );
}
