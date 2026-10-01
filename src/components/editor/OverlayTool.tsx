import { useState } from "react";
import { Layers, Image, Box, ChevronDown, ChevronRight, Move, RotateCcw, Eye } from "lucide-react";

function Section({ title, icon: Icon, defaultOpen = true, children }: { title: string; icon: typeof Layers; defaultOpen?: boolean; children: React.ReactNode }) {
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

const blendModes = ["Normal", "Multiply", "Screen", "Overlay", "Soft Light", "Hard Light", "Darken", "Lighten", "Color Dodge", "Color Burn", "Difference", "Exclusion", "Add", "Subtract"];

const overlayTypes = [
  { id: "pip", label: "Picture in Picture", desc: "Overlay a video/image" },
  { id: "image", label: "Image Overlay", desc: "Add image layer" },
  { id: "video", label: "Video Overlay", desc: "Add video layer" },
  { id: "graphic", label: "Graphic", desc: "Custom graphic layer" },
];

export function OverlayTool({ onClose }: { onClose: () => void }) {
  const [blendMode, setBlendMode] = useState("Normal");
  const [selectedType, setSelectedType] = useState("pip");

  return (
    <div className="flex flex-col max-h-[70vh] overflow-y-auto">
      <Section title="Overlay Type" icon={Layers}>
        <div className="grid grid-cols-2 gap-1.5">
          {overlayTypes.map(({ id, label, desc }) => (
            <button key={id} type="button" onClick={() => setSelectedType(id)}
              className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 transition-all ${selectedType === id ? "border-gold/40 bg-gold/10" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}>
              <span className={`text-[9px] font-bold ${selectedType === id ? "text-gold" : "text-foreground/60"}`}>{label}</span>
              <span className="text-[7px] text-muted-foreground/40">{desc}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Blend Mode" icon={Eye}>
        <div className="grid grid-cols-3 gap-1">
          {blendModes.map((m) => (
            <button key={m} type="button" onClick={() => setBlendMode(m)}
              className={`rounded-lg px-2 py-1.5 text-[7px] font-medium text-center transition-all ${blendMode === m ? "bg-gold/10 text-gold border border-gold/20" : "bg-[oklch(0.12_0.01_265)] text-muted-foreground/50 border border-border/15 hover:bg-[oklch(0.15_0.01_265)]"}`}>
              {m}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Transform" icon={Move} defaultOpen={false}>
        <Slider label="X Position" value={50} min={0} max={100} unit="%" />
        <Slider label="Y Position" value={50} min={0} max={100} unit="%" />
        <Slider label="Scale" value={30} min={5} max={200} unit="%" />
        <Slider label="Rotation" value={0} min={-360} max={360} unit="°" />
        <Slider label="Opacity" value={100} min={0} max={100} unit="%" />
      </Section>

      <Section title="Layer Ordering" icon={Box} defaultOpen={false}>
        <div className="space-y-1">
          {["Main Video", "Overlay 1", "Text", "Sticker"].map((layer, i) => (
            <div key={layer} className="flex items-center gap-2 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/15 px-2.5 py-2">
              <Layers className="size-3 text-muted-foreground/30" />
              <span className="text-[9px] text-foreground/60 flex-1">{layer}</span>
              <span className="text-[7px] text-muted-foreground/30">Layer {i + 1}</span>
            </div>
          ))}
        </div>
      </Section>

      <div className="px-3 py-2 border-t border-border/20">
        <button type="button" className="w-full rounded-xl bg-gold/10 border border-gold/20 px-3 py-2 text-[9px] font-bold text-gold/70 hover:bg-gold/20 active:scale-95 transition-all">Apply Overlay</button>
      </div>
    </div>
  );
}
