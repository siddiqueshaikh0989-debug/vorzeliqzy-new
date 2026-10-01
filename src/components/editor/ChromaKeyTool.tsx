import { useState, useCallback } from "react";
import { Pipette, Droplets, Sun, Minus, ChevronDown, ChevronRight, RotateCcw } from "lucide-react";
import { useEditor } from "./EditorContext";

function Section({ title, icon: Icon, defaultOpen = true, children }: { title: string; icon: typeof Sun; defaultOpen?: boolean; children: React.ReactNode }) {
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

export function ChromaKeyTool({ onClose }: { onClose: () => void }) {
  const { getSelectedClip, selectedClipId, updateClipChromaKey } = useEditor();
  const clip = getSelectedClip();
  const ck = clip?.chromaKey ?? { enabled: false, color: "#00ff00", tolerance: 30, feather: 5 };

  const [keyColor, setKeyColor] = useState(ck.color);
  const [strength, setStrength] = useState(70);
  const [threshold, setThreshold] = useState(ck.tolerance);
  const [feather, setFeather] = useState(ck.feather);
  const [spill, setSpill] = useState(50);
  const [edgeRefine, setEdgeRefine] = useState(30);

  const apply = useCallback(() => {
    if (!selectedClipId) return;
    updateClipChromaKey(selectedClipId, {
      enabled: true,
      color: keyColor,
      tolerance: threshold,
      feather,
    });
  }, [selectedClipId, keyColor, threshold, feather, updateClipChromaKey]);

  const reset = useCallback(() => {
    if (!selectedClipId) return;
    updateClipChromaKey(selectedClipId, {
      enabled: false,
      color: "#00ff00",
      tolerance: 30,
      feather: 5,
    });
    setKeyColor("#00ff00");
    setThreshold(30);
    setFeather(10);
    setSpill(50);
    setEdgeRefine(30);
    setStrength(70);
  }, [selectedClipId, updateClipChromaKey]);

  const presetColors = [
    { label: "Green", color: "#00ff00" }, { label: "Blue", color: "#0066ff" },
    { label: "Red", color: "#ff0000" }, { label: "White", color: "#ffffff" },
    { label: "Black", color: "#000000" }, { label: "Yellow", color: "#ffff00" },
  ];

  if (!clip) {
    return (
      <div className="flex items-center justify-center h-40 text-[11px] text-muted-foreground/50">
        Select a clip to adjust chroma key settings.
      </div>
    );
  }

  return (
    <div className="flex flex-col max-h-[70vh] overflow-y-auto">
      <Section title="Key Color" icon={Pipette}>
        <div className="flex items-center gap-2">
          <input type="color" value={keyColor} onChange={(e) => setKeyColor(e.target.value)} className="size-8 rounded-lg border border-border/20 cursor-pointer bg-transparent" />
          <div className="flex-1 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-2.5 py-1.5 text-[10px] text-foreground/60 font-mono">{keyColor}</div>
          <button type="button" className="rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/20 p-2 text-muted-foreground/40 hover:text-foreground active:scale-95 transition-all" title="Pick from preview">
            <Pipette className="size-3.5" />
          </button>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {presetColors.map(({ label, color }) => (
            <button key={label} type="button" onClick={() => setKeyColor(color)}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[8px] font-medium transition-all ${keyColor === color ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 bg-[oklch(0.13_0.01_265)] text-muted-foreground/60"}`}>
              <div className="w-2.5 h-2.5 rounded-full border border-white/20" style={{ backgroundColor: color }} />
              {label}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Key Settings" icon={Droplets}>
        <Slider label="Strength" value={strength} min={0} max={100} unit="%" />
        <Slider label="Threshold" value={threshold} min={0} max={100} unit="%" />
        <Slider label="Feather" value={feather} min={0} max={50} />
        <Slider label="Spill Suppression" value={spill} min={0} max={100} unit="%" />
        <Slider label="Edge Refine" value={edgeRefine} min={0} max={100} unit="%" />
      </Section>

      <Section title="Advanced" icon={Sun} defaultOpen={false}>
        <Slider label="Shadow Preservation" value={20} min={0} max={100} unit="%" />
        <Slider label="Denoise" value={10} min={0} max={50} />
        <div className="flex gap-1.5 flex-wrap pt-0.5">
          {["Default", "Balanced", "Aggressive", "Soft Edge"].map((p) => (
            <button key={p} type="button" className={`rounded-full border px-2.5 py-1 text-[8px] font-medium transition-all ${p === "Balanced" ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 bg-[oklch(0.13_0.01_265)] text-muted-foreground/60"}`}>{p}</button>
          ))}
        </div>
      </Section>

      <Section title="Background Replacement" icon={Sun} defaultOpen={false}>
        <div className="grid grid-cols-3 gap-2">
          {["None", "Color", "Blur", "Image", "Video", "Gradient"].map((opt) => (
            <button key={opt} type="button" className={`rounded-xl border p-2.5 text-center transition-all ${opt === "None" ? "border-gold/30 bg-gold/5 text-gold" : "border-border/20 bg-[oklch(0.12_0.01_265)] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"}`}>
              <span className="text-[9px] font-medium">{opt}</span>
            </button>
          ))}
        </div>
      </Section>

      <div className="px-3 py-2 border-t border-border/20 flex gap-2">
        <button type="button" onClick={apply} className="flex-1 rounded-xl bg-gold/10 border border-gold/20 px-3 py-2 text-[9px] font-bold text-gold/70 hover:bg-gold/20 active:scale-95 transition-all">Apply</button>
        <button type="button" onClick={reset} className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2 text-[9px] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all"><RotateCcw className="size-3.5" /></button>
      </div>
    </div>
  );
}
