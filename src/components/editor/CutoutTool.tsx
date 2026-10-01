import { useState } from "react";
import { Wand2, Layers, Eye, Circle, Sun, ChevronDown, ChevronRight } from "lucide-react";

function Section({ title, icon: Icon, defaultOpen = true, children }: {
  title: string; icon?: typeof Wand2; defaultOpen?: boolean; children: React.ReactNode;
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

export function CutoutTool({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<"remove" | "chroma" | "auto">("auto");

  return (
    <div className="pb-6">
      {/* Mode selector */}
      <div className="flex gap-1.5 px-4 py-3 border-b border-border/20">
        {[
          { id: "auto" as const, label: "Auto Remove", icon: Wand2, desc: "AI-powered" },
          { id: "chroma" as const, label: "Green Screen", icon: Layers, desc: "Chroma key" },
          { id: "remove" as const, label: "Manual", icon: Eye, desc: "Draw mask" },
        ].map(({ id, label, icon: Icon, desc }) => (
          <button key={id} type="button" onClick={() => setMode(id)}
            className={`flex-1 flex flex-col items-center gap-1 rounded-xl border p-3 transition-all active:scale-95 ${mode === id ? "border-gold/40 bg-gold/10" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}>
            <Icon className={`size-5 ${mode === id ? "text-gold" : "text-muted-foreground/40"}`} />
            <span className="text-[9px] font-bold text-foreground/60">{label}</span>
            <span className="text-[7px] text-muted-foreground/40">{desc}</span>
          </button>
        ))}
      </div>

      {/* Auto Remove */}
      {mode === "auto" && (
        <Section title="Auto Background Removal" icon={Wand2}>
          <button type="button" className="w-full rounded-xl bg-gradient-to-r from-gold/20 to-purple-500/20 border border-gold/20 py-3 text-[10px] font-bold text-gold/80 hover:from-gold/30 hover:to-purple-500/30 active:scale-[0.98] transition-all flex items-center justify-center gap-1.5">
            <Wand2 className="size-3.5" />
            Remove Background
          </button>
          <p className="text-[8px] text-muted-foreground/30 text-center">AI will detect and remove the background from this clip.</p>
          <Toggle label="Edge Refinement" premium />
          <Toggle label="Shadow Generation" premium />
        </Section>
      )}

      {/* Chroma Key */}
      {mode === "chroma" && (
        <Section title="Green Screen / Chroma Key" icon={Layers}>
          <Toggle label="Enable Chroma Key" on />
          <div>
            <p className="text-[9px] text-muted-foreground/60 mb-1.5">Key Color</p>
            <div className="flex gap-1.5">
              {["#00ff00", "#0000ff", "#ff0000", "#ffff00", "#ff00ff"].map((c) => (
                <button key={c} type="button" className="size-7 rounded-lg border-2 border-transparent hover:border-white/20 transition-all" style={{ backgroundColor: c }} />
              ))}
            </div>
          </div>
          <div className="space-y-2">
            {[
              { label: "Tolerance", val: 30 },
              { label: "Edge Feather", val: 5 },
              { label: "Spill Suppression", val: 50 },
              { label: "Opacity", val: 100 },
            ].map(({ label, val }) => (
              <div key={label}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[9px] text-muted-foreground/60">{label}</span>
                  <span className="text-[9px] tabular-nums text-muted-foreground/50">{val}{label.includes("Feather") ? "px" : label === "Opacity" ? "%" : ""}</span>
                </div>
                <input type="range" min={0} max={100} defaultValue={val} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Manual */}
      {mode === "remove" && (
        <Section title="Manual Cutout" icon={Eye}>
          <div className="flex gap-1.5">
            {["Brush", "Eraser", "Lasso"].map((tool) => (
              <button key={tool} type="button" className="flex-1 rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] py-2 text-[9px] font-bold text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all">
                {tool}
              </button>
            ))}
          </div>
          <div className="space-y-2">
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9px] text-muted-foreground/60">Brush Size</span>
                <span className="text-[9px] tabular-nums text-muted-foreground/50">20px</span>
              </div>
              <input type="range" min={1} max={100} defaultValue={20} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9px] text-muted-foreground/60">Softness</span>
                <span className="text-[9px] tabular-nums text-muted-foreground/50">50%</span>
              </div>
              <input type="range" min={0} max={100} defaultValue={50} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
            </div>
          </div>
        </Section>
      )}

      {/* Background replacement */}
      <Section title="Background" icon={Sun} defaultOpen={false}>
        <Toggle label="Replace Background" premium />
        <div className="grid grid-cols-3 gap-1.5">
          {["Blur", "Color", "Image", "Video", "Gradient", "Custom"].map((bg) => (
            <button key={bg} type="button" className="rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] p-2.5 text-center hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all">
              <span className="text-[8px] text-muted-foreground/50">{bg}</span>
            </button>
          ))}
        </div>
      </Section>
    </div>
  );
}
