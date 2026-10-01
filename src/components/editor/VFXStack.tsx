import { useState } from "react";
import {
  Plus, Trash2, GripVertical, Copy, Diamond, ChevronDown, ChevronRight,
  RotateCcw, Save, Sparkles, ArrowUp, ArrowDown,
} from "lucide-react";

interface VFSEffect {
  id: string;
  name: string;
  intensity: number;
  timing: number;
  blendMode: string;
  keyframes: number;
  category: string;
}

const AVAILABLE_EFFECTS = [
  "Shake", "Micro Shake", "Heavy Shake", "Camera Shake", "Impact Shake",
  "Flash", "White Flash", "Black Flash", "RGB Flash", "Strobe",
  "Zoom", "Punch Zoom", "Snap Zoom", "Zoom Blur",
  "Motion Blur", "Directional Blur", "Radial Blur", "Gaussian Blur",
  "RGB Split", "RGB Shift", "Chromatic Aberration",
  "Glitch", "Digital Glitch", "VHS Glitch", "Screen Tear", "Static", "Scanlines",
  "Light Leak", "Light Sweep", "Lens Flare", "Bloom", "Neon Glow",
  "Wave", "Ripple", "Twist", "Swirl", "Fisheye", "Heat Distortion",
  "Film Grain", "Dust", "Scratches", "Film Burn",
  "Energy Burst", "Shockwave",
];

const BLEND_MODES = ["Normal", "Multiply", "Screen", "Overlay", "Soft Light", "Hard Light", "Difference", "Exclusion"];

const PRESETS: { name: string; effects: string[] }[] = [
  { name: "Cinematic Impact", effects: ["Camera Shake", "Flash", "Zoom", "Motion Blur"] },
  { name: "VHS Retro", effects: ["VHS Glitch", "Scanlines", "Film Grain", "RGB Split", "Static"] },
  { name: "Neon Energy", effects: ["Neon Glow", "RGB Split", "Strobe", "Energy Burst"] },
  { name: "Horror Shake", effects: ["Heavy Shake", "Black Flash", "Gaussian Blur", "Film Grain"] },
  { name: "Music Video", effects: ["Beat Shake", "RGB Flash", "Zoom Pulse", "Light Leak"] },
  { name: "Action Cam", effects: ["Camera Shake", "Motion Blur", "Zoom Blur", "Impact Flash"] },
];

export function VFXStack({ onClose }: { onClose: () => void }) {
  const [stack, setStack] = useState<VFSEffect[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [presetName, setPresetName] = useState("");

  const addEffect = (name: string) => {
    const newFx: VFSEffect = {
      id: `vfx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name, intensity: 75, timing: 500, blendMode: "Normal", keyframes: 0,
      category: "Custom",
    };
    setStack((prev) => [...prev, newFx]);
    setShowAdd(false);
  };

  const removeEffect = (id: string) => setStack((prev) => prev.filter((e) => e.id !== id));

  const duplicateEffect = (id: string) => {
    setStack((prev) => {
      const fx = prev.find((e) => e.id === id);
      if (!fx) return prev;
      return [...prev, { ...fx, id: `vfx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` }];
    });
  };

  const moveEffect = (id: string, dir: -1 | 1) => {
    setStack((prev) => {
      const idx = prev.findIndex((e) => e.id === id);
      if (idx < 0) return prev;
      const newIdx = idx + dir;
      if (newIdx < 0 || newIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[newIdx]] = [copy[newIdx]!, copy[idx]!];
      return copy;
    });
  };

  const updateEffect = (id: string, updates: Partial<VFSEffect>) => {
    setStack((prev) => prev.map((e) => e.id === id ? { ...e, ...updates } : e));
  };

  const loadPreset = (preset: typeof PRESETS[0]) => {
    const newStack = preset.effects.map((name, i) => ({
      id: `vfx_${Date.now()}_${i}`,
      name, intensity: 75, timing: 500 + i * 100, blendMode: "Normal", keyframes: 0,
      category: "Preset",
    }));
    setStack(newStack);
  };

  return (
    <div className="flex flex-col max-h-[70vh] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 pt-3 pb-1 shrink-0">
        <div>
          <p className="text-[10px] font-bold text-foreground/70">{stack.length} effects in stack</p>
          <p className="text-[8px] text-muted-foreground/40">Combine effects into custom presets</p>
        </div>
        <button type="button" onClick={() => setShowAdd(!showAdd)}
          className="flex items-center gap-1 rounded-xl bg-gold/15 border border-gold/25 px-2.5 py-1.5 text-[9px] font-bold text-gold">
          <Plus className="size-3" /> Add
        </button>
      </div>

      {/* Quick presets */}
      <div className="flex gap-1 px-3 py-1.5 overflow-x-auto no-scrollbar shrink-0">
        {PRESETS.map((p) => (
          <button key={p.name} type="button" onClick={() => loadPreset(p)}
            className="shrink-0 rounded-lg border border-border/20 bg-[oklch(0.10_0.01_265)] px-2 py-1 text-[8px] text-muted-foreground/50 hover:text-foreground/70 hover:bg-[oklch(0.14_0.01_265)] transition-all">
            {p.name}
          </button>
        ))}
      </div>

      {/* Add effect picker */}
      {showAdd && (
        <div className="mx-3 rounded-xl border border-gold/20 bg-gold/[0.03] p-2 max-h-[200px] overflow-y-auto shrink-0">
          <div className="grid grid-cols-3 gap-1">
            {AVAILABLE_EFFECTS.map((name) => (
              <button key={name} type="button" onClick={() => addEffect(name)}
                className="rounded-lg border border-border/15 bg-[oklch(0.11_0.01_265)] px-1.5 py-1.5 text-[7px] text-muted-foreground/50 hover:bg-gold/10 hover:text-gold hover:border-gold/20 transition-all text-center">
                {name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Effect stack */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5">
        {stack.length === 0 && !showAdd && (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="grid size-12 place-items-center rounded-2xl bg-[oklch(0.10_0.01_265)] border border-border/20 mb-3">
              <Sparkles className="size-5 text-muted-foreground/30" />
            </div>
            <p className="text-[11px] text-muted-foreground/50 mb-1">VFX Stack is empty</p>
            <p className="text-[9px] text-muted-foreground/30">Add effects or load a preset to start building</p>
          </div>
        )}

        {stack.map((fx, idx) => (
          <div key={fx.id} className="rounded-xl border border-border/20 bg-[oklch(0.10_0.01_265)] overflow-hidden">
            <div className="flex items-center gap-1.5 px-2 py-1.5">
              <GripVertical className="size-3 text-muted-foreground/20 shrink-0 cursor-grab" />
              <span className="text-[7px] text-gold/30 font-bold tabular-nums w-4">{idx + 1}</span>
              <button type="button" onClick={() => setExpanded(expanded === fx.id ? null : fx.id)}
                className="flex-1 flex items-center gap-1 text-left">
                {expanded === fx.id ? <ChevronDown className="size-2.5 text-gold/50" /> : <ChevronRight className="size-2.5 text-muted-foreground/40" />}
                <span className="text-[9px] font-semibold text-foreground/70">{fx.name}</span>
              </button>
              <span className="text-[7px] text-muted-foreground/30 tabular-nums">{fx.intensity}%</span>
              <button type="button" onClick={() => moveEffect(fx.id, -1)} className="p-0.5 text-muted-foreground/20 hover:text-foreground/50"><ArrowUp className="size-2.5" /></button>
              <button type="button" onClick={() => moveEffect(fx.id, 1)} className="p-0.5 text-muted-foreground/20 hover:text-foreground/50"><ArrowDown className="size-2.5" /></button>
              <button type="button" onClick={() => duplicateEffect(fx.id)} className="p-0.5 text-muted-foreground/20 hover:text-foreground/50"><Copy className="size-2.5" /></button>
              <button type="button" onClick={() => removeEffect(fx.id)} className="p-0.5 text-muted-foreground/20 hover:text-red-400/60"><Trash2 className="size-2.5" /></button>
            </div>
            {expanded === fx.id && (
              <div className="px-3 pb-2 space-y-1.5 border-t border-border/10 pt-2">
                <SliderRow label="Intensity" value={fx.intensity} onChange={(v) => updateEffect(fx.id, { intensity: v })} />
                <SliderRow label="Timing" value={fx.timing} min={0} max={3000} step={50} unit="ms" onChange={(v) => updateEffect(fx.id, { timing: v })} />
                <div className="flex items-center gap-1.5">
                  <span className="text-[8px] text-muted-foreground/50 w-14">Blend</span>
                  <div className="flex-1 flex gap-0.5 flex-wrap">
                    {BLEND_MODES.map((bm) => (
                      <button key={bm} type="button" onClick={() => updateEffect(fx.id, { blendMode: bm })}
                        className={`rounded px-1.5 py-0.5 text-[6px] font-medium transition-all ${fx.blendMode === bm ? "bg-gold/15 text-gold border border-gold/20" : "text-muted-foreground/30 border border-transparent"}`}>
                        {bm}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Diamond className="size-2.5 text-muted-foreground/30" />
                  <span className="text-[8px] text-muted-foreground/50">Keyframes: {fx.keyframes}</span>
                  <button type="button" onClick={() => updateEffect(fx.id, { keyframes: fx.keyframes + 1 })}
                    className="text-[7px] rounded border border-border/20 px-1.5 py-0.5 text-muted-foreground/40">+1</button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Footer */}
      {stack.length > 0 && (
        <div className="px-3 py-2 border-t border-border/20 space-y-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <input type="text" placeholder="Stack name..." value={presetName} onChange={(e) => setPresetName(e.target.value)}
              className="flex-1 rounded-lg bg-[oklch(0.10_0.01_265)] border border-border/20 px-2 py-1.5 text-[9px] text-foreground/70 outline-none" />
            <button type="button" className="flex items-center gap-1 rounded-lg bg-gold/15 border border-gold/25 px-2.5 py-1.5 text-[9px] font-bold text-gold">
              <Save className="size-3" /> Save
            </button>
          </div>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => setStack([])}
              className="flex items-center justify-center gap-1 rounded-lg border border-border/20 px-2.5 py-1.5 text-[9px] text-muted-foreground/40">
              <RotateCcw className="size-3" /> Clear
            </button>
            <button type="button" className="flex-1 rounded-lg bg-gold/10 border border-gold/20 py-2 text-[9px] font-bold text-gold/80">
              Apply Stack ({stack.length} effects)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SliderRow({ label, value, min = 0, max = 100, step = 1, unit = "%", onChange }: {
  label: string; value: number; min?: number; max?: number; step?: number; unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-[8px] text-muted-foreground/50 w-14 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
      <span className="text-[8px] tabular-nums text-muted-foreground/40 w-10 text-right">{value}{unit}</span>
    </div>
  );
}
