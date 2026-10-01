import { useState } from "react";
import {
  Sun, Contrast, Droplets, Thermometer, Eye, Aperture, Sparkles, Circle,
  Target, Palette, SlidersHorizontal, ChevronDown, ChevronRight, RotateCcw,
  Save, Check, Wand2, Layers, MousePointer2, Square, Paintbrush,
} from "lucide-react";

/* ─── Types ─── */

type Tab = "light" | "color" | "detail" | "effects" | "selective" | "presets";

interface PhotoParams {
  exposure: number; contrast: number; highlights: number; shadows: number;
  whites: number; blacks: number; temperature: number; tint: number;
  saturation: number; vibrance: number; clarity: number; dehaze: number;
  texture: number; sharpen: number; noiseReduction: number; colorNoise: number;
  vignette: number; grain: number; fade: number; perspectiveCorrection: number;
  lensDistortion: number; chromaticAberration: number;
  // HSL
  hslRedHue: number; hslRedSat: number; hslRedLum: number;
  hslOrangeHue: number; hslOrangeSat: number; hslOrangeLum: number;
  hslYellowHue: number; hslYellowSat: number; hslYellowLum: number;
  hslGreenHue: number; hslGreenSat: number; hslGreenLum: number;
  hslCyanHue: number; hslCyanSat: number; hslCyanLum: number;
  hslBlueHue: number; hslBlueSat: number; hslBlueLum: number;
  hslPurpleHue: number; hslPurpleSat: number; hslPurpleLum: number;
  hslMagentaHue: number; hslMagentaSat: number; hslMagentaLum: number;
}

const DEFAULT_PARAMS: PhotoParams = {
  exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0,
  temperature: 0, tint: 0, saturation: 0, vibrance: 0, clarity: 0, dehaze: 0,
  texture: 0, sharpen: 0, noiseReduction: 0, colorNoise: 0,
  vignette: 0, grain: 0, fade: 0, perspectiveCorrection: 0,
  lensDistortion: 0, chromaticAberration: 0,
  hslRedHue: 0, hslRedSat: 0, hslRedLum: 0, hslOrangeHue: 0, hslOrangeSat: 0, hslOrangeLum: 0,
  hslYellowHue: 0, hslYellowSat: 0, hslYellowLum: 0, hslGreenHue: 0, hslGreenSat: 0, hslGreenLum: 0,
  hslCyanHue: 0, hslCyanSat: 0, hslCyanLum: 0, hslBlueHue: 0, hslBlueSat: 0, hslBlueLum: 0,
  hslPurpleHue: 0, hslPurpleSat: 0, hslPurpleLum: 0, hslMagentaHue: 0, hslMagentaSat: 0, hslMagentaLum: 0,
};

const HSL_COLORS = [
  { name: "Red", hueKey: "hslRedHue" as const, satKey: "hslRedSat" as const, lumKey: "hslRedLum" as const, color: "#ff4444" },
  { name: "Orange", hueKey: "hslOrangeHue" as const, satKey: "hslOrangeSat" as const, lumKey: "hslOrangeLum" as const, color: "#ff8844" },
  { name: "Yellow", hueKey: "hslYellowHue" as const, satKey: "hslYellowSat" as const, lumKey: "hslYellowLum" as const, color: "#ffcc44" },
  { name: "Green", hueKey: "hslGreenHue" as const, satKey: "hslGreenSat" as const, lumKey: "hslGreenLum" as const, color: "#44cc44" },
  { name: "Cyan", hueKey: "hslCyanHue" as const, satKey: "hslCyanSat" as const, lumKey: "hslCyanLum" as const, color: "#44ccff" },
  { name: "Blue", hueKey: "hslBlueHue" as const, satKey: "hslBlueSat" as const, lumKey: "hslBlueLum" as const, color: "#4444ff" },
  { name: "Purple", hueKey: "hslPurpleHue" as const, satKey: "hslPurpleSat" as const, lumKey: "hslPurpleLum" as const, color: "#8844ff" },
  { name: "Magenta", hueKey: "hslMagentaHue" as const, satKey: "hslMagentaSat" as const, lumKey: "hslMagentaLum" as const, color: "#ff44ff" },
];

const PHOTO_PRESETS = [
  { name: "Portrait", values: { contrast: 10, clarity: 15, warmth: 5, saturation: -10, vignette: -20 } },
  { name: "Landscape", values: { contrast: 15, clarity: 25, saturation: 10, vibrance: 15, dehaze: 10 } },
  { name: "Cinematic", values: { contrast: 20, saturation: -15, fade: 10, temperature: -10, vignette: -30 } },
  { name: "Black & White", values: { saturation: -100, contrast: 20, clarity: 10 } },
  { name: "Vintage", values: { fade: 25, grain: 30, saturation: -20, temperature: 15, vignette: -25 } },
  { name: "Clean", values: { clarity: 20, sharpen: 30, noiseReduction: 20, dehaze: 5 } },
  { name: "Moody", values: { contrast: 25, shadows: -20, clarity: 10, saturation: -20, fade: 15 } },
  { name: "Vibrant", values: { saturation: 25, vibrance: 30, contrast: 10, clarity: 10 } },
  { name: "Matte", values: { fade: 35, blacks: 20, contrast: -10, saturation: -10 } },
  { name: "HDR", values: { clarity: 30, dehaze: 20, contrast: 15, shadows: 30, highlights: -20 } },
];

const SELECTIVE_MASKS = [
  { id: "subject", label: "Subject", icon: MousePointer2, desc: "Auto-detect subject" },
  { id: "sky", label: "Sky", icon: Sun, desc: "Auto-detect sky" },
  { id: "background", label: "Background", icon: Square, desc: "Everything behind subject" },
  { id: "brush", label: "Brush", icon: Paintbrush, desc: "Paint your own mask" },
  { id: "linear", label: "Linear Gradient", icon: Layers, desc: "Gradient mask" },
  { id: "radial", label: "Radial Gradient", icon: Circle, desc: "Circle mask" },
];

/* ─── Helpers ─── */

function Slider({ label, value, onChange, min = -100, max = 100, step = 1 }: {
  label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[9px] text-muted-foreground/60 w-24 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
      <span className="text-[9px] tabular-nums text-muted-foreground/50 w-10 text-right">{value > 0 ? "+" : ""}{value}</span>
    </div>
  );
}

function Section({ title, icon: Icon, defaultOpen = true, children }: {
  title: string; icon: typeof Sun; defaultOpen?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-1.5 px-4 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors">
        {open ? <ChevronDown className="size-3 text-gold/50" /> : <ChevronRight className="size-3 text-muted-foreground/50" />}
        <Icon className="size-3 text-muted-foreground/40" />
        <span className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50">{title}</span>
      </button>
      {open && <div className="px-4 pb-3 space-y-2">{children}</div>}
    </div>
  );
}

/* ─── Main Component ─── */

export function PhotoStudio({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("light");
  const [params, setParams] = useState<PhotoParams>({ ...DEFAULT_PARAMS });
  const [activeMask, setActiveMask] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<string | null>(null);

  const set = (key: keyof PhotoParams, val: number) => setParams((p) => ({ ...p, [key]: val }));

  const resetAll = () => { setParams({ ...DEFAULT_PARAMS }); setActivePreset(null); };

  const applyPreset = (name: string, values: Record<string, number>) => {
    setActivePreset(name);
    const next = { ...DEFAULT_PARAMS };
    for (const [k, v] of Object.entries(values)) {
      if (k in next) (next as Record<string, number>)[k] = v;
    }
    setParams(next);
  };

  const TABS: { id: Tab; label: string; icon: typeof Sun }[] = [
    { id: "light", label: "Light", icon: Sun },
    { id: "color", label: "Color", icon: Droplets },
    { id: "detail", label: "Detail", icon: Aperture },
    { id: "effects", label: "Effects", icon: Sparkles },
    { id: "selective", label: "Select", icon: Target },
    { id: "presets", label: "Presets", icon: Palette },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-2">
          <Palette className="size-4 text-gold" />
          <h3 className="text-sm font-bold">Photo Studio</h3>
          <span className="ml-auto rounded-md bg-green-500/15 px-1.5 py-0.5 text-[9px] font-bold text-green-400">FREE</span>
        </div>
        {/* Tabs */}
        <div className="flex gap-0.5 overflow-x-auto no-scrollbar">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setTab(id)}
              className={`flex items-center gap-1 shrink-0 rounded-lg px-2 py-1.5 text-[9px] font-bold transition-all ${tab === id ? "bg-gold/15 border border-gold/30 text-gold" : "text-muted-foreground/40 hover:text-foreground/60 border border-transparent"}`}>
              <Icon className="size-3" /> {label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto no-scrollbar">
        {/* LIGHT TAB */}
        {tab === "light" && (
          <div>
            <Section title="Exposure" icon={Sun}>
              <Slider label="Exposure" value={params.exposure} onChange={(v) => set("exposure", v)} min={-3} max={3} step={0.1} />
              <Slider label="Contrast" value={params.contrast} onChange={(v) => set("contrast", v)} />
              <Slider label="Highlights" value={params.highlights} onChange={(v) => set("highlights", v)} />
              <Slider label="Shadows" value={params.shadows} onChange={(v) => set("shadows", v)} />
              <Slider label="Whites" value={params.whites} onChange={(v) => set("whites", v)} />
              <Slider label="Blacks" value={params.blacks} onChange={(v) => set("blacks", v)} />
            </Section>
          </div>
        )}

        {/* COLOR TAB */}
        {tab === "color" && (
          <div>
            <Section title="White Balance" icon={Thermometer}>
              <Slider label="Temperature" value={params.temperature} onChange={(v) => set("temperature", v)} />
              <Slider label="Tint" value={params.tint} onChange={(v) => set("tint", v)} />
            </Section>
            <Section title="Vibrance & Saturation" icon={Droplets}>
              <Slider label="Saturation" value={params.saturation} onChange={(v) => set("saturation", v)} />
              <Slider label="Vibrance" value={params.vibrance} onChange={(v) => set("vibrance", v)} />
            </Section>
            <Section title="HSL / Color Mix" icon={Palette} defaultOpen={false}>
              <div className="space-y-3">
                {HSL_COLORS.map(({ name, hueKey, satKey, lumKey, color }) => (
                  <div key={name} className="flex items-center gap-2">
                    <div className="size-3 rounded-full shrink-0" style={{ backgroundColor: color }} />
                    <span className="text-[9px] font-bold text-foreground/60 w-14 shrink-0">{name}</span>
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-1">
                        <span className="text-[7px] text-muted-foreground/30 w-4">H</span>
                        <input type="range" min={-30} max={30} value={params[hueKey]} onChange={(e) => set(hueKey, Number(e.target.value))} className="flex-1 h-0.5 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[7px] text-muted-foreground/30 w-4">S</span>
                        <input type="range" min={-100} max={100} value={params[satKey]} onChange={(e) => set(satKey, Number(e.target.value))} className="flex-1 h-0.5 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[7px] text-muted-foreground/30 w-4">L</span>
                        <input type="range" min={-100} max={100} value={params[lumKey]} onChange={(e) => set(lumKey, Number(e.target.value))} className="flex-1 h-0.5 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          </div>
        )}

        {/* DETAIL TAB */}
        {tab === "detail" && (
          <div>
            <Section title="Texture & Clarity" icon={Aperture}>
              <Slider label="Texture" value={params.texture} onChange={(v) => set("texture", v)} />
              <Slider label="Clarity" value={params.clarity} onChange={(v) => set("clarity", v)} />
              <Slider label="Dehaze" value={params.dehaze} onChange={(v) => set("dehaze", v)} />
            </Section>
            <Section title="Sharpen" icon={Sparkles}>
              <Slider label="Sharpen" value={params.sharpen} onChange={(v) => set("sharpen", v)} min={0} max={150} />
            </Section>
            <Section title="Noise Reduction" icon={Eye}>
              <Slider label="Luminance NR" value={params.noiseReduction} onChange={(v) => set("noiseReduction", v)} min={0} max={100} />
              <Slider label="Color NR" value={params.colorNoise} onChange={(v) => set("colorNoise", v)} min={0} max={100} />
            </Section>
            <Section title="Lens Corrections" icon={Circle} defaultOpen={false}>
              <Slider label="Perspective" value={params.perspectiveCorrection} onChange={(v) => set("perspectiveCorrection", v)} />
              <Slider label="Distortion" value={params.lensDistortion} onChange={(v) => set("lensDistortion", v)} />
              <Slider label="Chromatic Aberration" value={params.chromaticAberration} onChange={(v) => set("chromaticAberration", v)} />
            </Section>
          </div>
        )}

        {/* EFFECTS TAB */}
        {tab === "effects" && (
          <div>
            <Section title="Vignette" icon={Circle}>
              <Slider label="Vignette" value={params.vignette} onChange={(v) => set("vignette", v)} />
            </Section>
            <Section title="Grain" icon={SlidersHorizontal}>
              <Slider label="Film Grain" value={params.grain} onChange={(v) => set("grain", v)} min={0} max={100} />
            </Section>
            <Section title="Fade" icon={Eye}>
              <Slider label="Fade" value={params.fade} onChange={(v) => set("fade", v)} min={0} max={100} />
            </Section>
          </div>
        )}

        {/* SELECTIVE TAB */}
        {tab === "selective" && (
          <div className="p-3 space-y-2">
            <p className="text-[10px] text-muted-foreground/50 mb-2">Selective adjustments — paint or auto-detect a region to adjust independently.</p>
            {SELECTIVE_MASKS.map(({ id, label, icon: Icon, desc }) => (
              <button key={id} type="button" onClick={() => setActiveMask(activeMask === id ? null : id)}
                className={`w-full flex items-center gap-3 rounded-xl p-3 text-left transition-all ${activeMask === id ? "bg-gold/15 border border-gold/30" : "bg-[oklch(0.12_0.01_265)] border border-border/20 hover:bg-[oklch(0.15_0.01_265)]"}`}>
                <div className={`size-8 rounded-lg flex items-center justify-center ${activeMask === id ? "bg-gold/20" : "bg-[oklch(0.16_0.01_265)]"}`}>
                  <Icon className={`size-3.5 ${activeMask === id ? "text-gold" : "text-muted-foreground/40"}`} />
                </div>
                <div className="flex-1">
                  <p className={`text-xs font-bold ${activeMask === id ? "text-gold" : "text-foreground/70"}`}>{label}</p>
                  <p className="text-[10px] text-muted-foreground/40">{desc}</p>
                </div>
              </button>
            ))}
            {activeMask && (
              <div className="mt-3 space-y-2 p-3 rounded-xl border border-gold/20 bg-gold/[0.03]">
                <p className="text-[9px] font-bold text-gold/70">Adjustments for {activeMask}</p>
                <Slider label="Exposure" value={0} onChange={() => {}} />
                <Slider label="Contrast" value={0} onChange={() => {}} />
                <Slider label="Saturation" value={0} onChange={() => {}} />
                <Slider label="Temperature" value={0} onChange={() => {}} />
                <Slider label="Sharpness" value={0} onChange={() => {}} />
              </div>
            )}
          </div>
        )}

        {/* PRESETS TAB */}
        {tab === "presets" && (
          <div className="p-3 space-y-2">
            <p className="text-[10px] text-muted-foreground/50 mb-2">One-tap photo presets. All adjustments remain editable.</p>
            {PHOTO_PRESETS.map((preset) => (
              <button key={preset.name} type="button" onClick={() => applyPreset(preset.name, preset.values)}
                className={`w-full flex items-center gap-3 rounded-xl p-3 text-left transition-all ${activePreset === preset.name ? "bg-gold/15 border border-gold/30" : "bg-[oklch(0.12_0.01_265)] border border-border/20 hover:bg-[oklch(0.15_0.01_265)]"}`}>
                <div className={`size-8 rounded-lg flex items-center justify-center ${activePreset === preset.name ? "bg-gold/20" : "bg-[oklch(0.16_0.01_265)]"}`}>
                  {activePreset === preset.name ? <Check className="size-3 text-gold" /> : <Palette className="size-3 text-muted-foreground/30" />}
                </div>
                <div className="flex-1">
                  <p className={`text-xs font-bold ${activePreset === preset.name ? "text-gold" : "text-foreground/70"}`}>{preset.name}</p>
                </div>
              </button>
            ))}
            <button type="button" className="w-full mt-2 rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] p-3 text-center text-xs font-bold text-gold hover:bg-[oklch(0.15_0.01_265)] transition-all">
              <Save className="size-3 inline mr-1" /> Save current as preset
            </button>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-border/20 shrink-0">
        <div className="flex gap-2">
          <button type="button" onClick={resetAll}
            className="flex items-center gap-1.5 rounded-xl border border-border/25 bg-[oklch(0.12_0.01_265)] px-3 py-2 text-[10px] font-bold text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] transition-all">
            <RotateCcw className="size-3" /> Reset
          </button>
          <button type="button" className="flex-1 rounded-xl bg-gold/15 py-2 text-[10px] font-bold text-gold hover:bg-gold/25 transition-all">
            Apply to Clip
          </button>
        </div>
      </div>
    </div>
  );
}
