import { useState } from "react";
import { Image, Palette, Sun, Droplets, Minus, ChevronDown, ChevronRight, RotateCcw } from "lucide-react";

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

export function BackgroundTool({ onClose }: { onClose: () => void }) {
  const [bgType, setBgType] = useState<"none" | "color" | "blur" | "image" | "gradient">("none");
  const [bgColor, setBgColor] = useState("#000000");
  const [blurStrength, setBlurStrength] = useState(50);
  const [edgeRefine, setEdgeRefine] = useState(50);
  const [feather, setFeather] = useState(20);

  const bgOptions = [
    { id: "none" as const, label: "None", desc: "Transparent" },
    { id: "color" as const, label: "Color", desc: "Solid color" },
    { id: "blur" as const, label: "Blur", desc: "Blur original" },
    { id: "image" as const, label: "Image", desc: "Custom image" },
    { id: "gradient" as const, label: "Gradient", desc: "Color gradient" },
  ];

  return (
    <div className="flex flex-col max-h-[70vh] overflow-y-auto">
      <Section title="Background Type" icon={Image}>
        <div className="grid grid-cols-3 gap-1.5">
          {bgOptions.map(({ id, label, desc }) => (
            <button key={id} type="button" onClick={() => setBgType(id)}
              className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 transition-all ${bgType === id ? "border-gold/40 bg-gold/10" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}>
              <span className={`text-[9px] font-bold ${bgType === id ? "text-gold" : "text-foreground/60"}`}>{label}</span>
              <span className="text-[7px] text-muted-foreground/40">{desc}</span>
            </button>
          ))}
        </div>
      </Section>

      {bgType === "color" && (
        <Section title="Color" icon={Palette}>
          <div className="flex items-center gap-2">
            <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="size-8 rounded-lg border border-border/20 cursor-pointer bg-transparent" />
            <div className="flex-1 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-2.5 py-1.5 text-[10px] text-foreground/60 font-mono">{bgColor}</div>
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {["#000000", "#ffffff", "#1a1a2e", "#16213e", "#0f3460", "#533483", "#2b2d42", "#8d99ae"].map((c) => (
              <button key={c} type="button" onClick={() => setBgColor(c)}
                className={`w-6 h-6 rounded-lg border transition-all ${bgColor === c ? "ring-2 ring-gold ring-offset-1 ring-offset-[oklch(0.09_0.01_265)]" : "border-border/20 hover:scale-110"}`}
                style={{ backgroundColor: c }} />
            ))}
          </div>
        </Section>
      )}

      {bgType === "blur" && (
        <Section title="Blur Settings" icon={Droplets}>
          <Slider label="Blur" value={blurStrength} min={0} max={100} unit="%" />
          <Slider label="Edge Feather" value={feather} min={0} max={50} />
        </Section>
      )}

      <Section title="Subject Cutout" icon={Sun} defaultOpen={false}>
        <Toggle label="Auto subject detection" on={true} />
        <Toggle label="Hair/edge preservation" />
        <Slider label="Edge Refine" value={edgeRefine} min={0} max={100} unit="%" />
        <Slider label="Feather" value={feather} min={0} max={50} />
        <Toggle label="Shadow" />
        <Slider label="Shadow Opacity" value={30} min={0} max={100} unit="%" />
      </Section>

      <div className="px-3 py-2 border-t border-border/20 flex gap-2">
        <button type="button" className="flex-1 rounded-xl bg-gold/10 border border-gold/20 px-3 py-2 text-[9px] font-bold text-gold/70 hover:bg-gold/20 active:scale-95 transition-all">Apply</button>
        <button type="button" className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2 text-[9px] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all"><RotateCcw className="size-3.5" /></button>
      </div>
    </div>
  );
}
