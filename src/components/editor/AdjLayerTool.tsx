import { useState } from "react";
import { SlidersHorizontal, Plus, Trash2, Check, Sun, Contrast, Droplets, Palette, Eye } from "lucide-react";

interface AdjLayer {
  id: string;
  name: string;
  enabled: boolean;
  exposure: number;
  contrast: number;
  highlights: number;
  shadows: number;
  temperature: number;
  tint: number;
  saturation: number;
  vibrance: number;
  sharpness: number;
  vignette: number;
  grain: number;
}

const DEFAULT_LAYER: AdjLayer = {
  id: "adj1", name: "Adjustment Layer 1", enabled: true,
  exposure: 0, contrast: 0, highlights: 0, shadows: 0,
  temperature: 0, tint: 0, saturation: 0, vibrance: 0,
  sharpness: 0, vignette: 0, grain: 0,
};

const SECTIONS = [
  { key: "exposure" as const, label: "Exposure", icon: Sun, min: -3, max: 3, step: 0.1 },
  { key: "contrast" as const, label: "Contrast", icon: Contrast, min: -100, max: 100, step: 1 },
  { key: "highlights" as const, label: "Highlights", icon: Sun, min: -100, max: 100, step: 1 },
  { key: "shadows" as const, label: "Shadows", icon: Sun, min: -100, max: 100, step: 1 },
  { key: "temperature" as const, label: "Temperature", icon: Palette, min: -100, max: 100, step: 1 },
  { key: "tint" as const, label: "Tint", icon: Palette, min: -100, max: 100, step: 1 },
  { key: "saturation" as const, label: "Saturation", icon: Droplets, min: -100, max: 100, step: 1 },
  { key: "vibrance" as const, label: "Vibrance", icon: Droplets, min: -100, max: 100, step: 1 },
  { key: "sharpness" as const, label: "Sharpness", icon: SlidersHorizontal, min: 0, max: 100, step: 1 },
  { key: "vignette" as const, label: "Vignette", icon: Eye, min: -100, max: 100, step: 1 },
  { key: "grain" as const, label: "Film Grain", icon: SlidersHorizontal, min: 0, max: 100, step: 1 },
];

export function AdjLayerTool({ onClose }: { onClose: () => void }) {
  const [layers, setLayers] = useState<AdjLayer[]>([DEFAULT_LAYER]);
  const [activeLayer, setActiveLayer] = useState("adj1");

  const active = layers.find((l) => l.id === activeLayer) ?? layers[0]!;

  const updateLayer = (id: string, key: keyof AdjLayer, val: number) => {
    setLayers((prev) => prev.map((l) => l.id === id ? { ...l, [key]: val } : l));
  };

  const addLayer = () => {
    const id = `adj_${Date.now()}`;
    setLayers((prev) => [...prev, { ...DEFAULT_LAYER, id, name: `Adjustment Layer ${prev.length + 1}` }]);
    setActiveLayer(id);
  };

  const removeLayer = (id: string) => {
    setLayers((prev) => prev.filter((l) => l.id !== id));
    if (activeLayer === id) setActiveLayer(layers[0]?.id ?? "");
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-2">
          <SlidersHorizontal className="size-4 text-gold" />
          <h3 className="text-sm font-bold">Adjustment Layer</h3>
        </div>
        <div className="flex gap-1 flex-wrap">
          {layers.map((l) => (
            <button key={l.id} type="button" onClick={() => setActiveLayer(l.id)}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[9px] font-bold transition-all ${activeLayer === l.id ? "bg-gold/15 border border-gold/30 text-gold" : "bg-[oklch(0.12_0.01_265)] border border-border/20 text-muted-foreground/50"}`}>
              {l.name}
            </button>
          ))}
          <button type="button" onClick={addLayer}
            className="flex items-center gap-1 rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/20 px-2 py-1 text-[9px] font-bold text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]">
            <Plus className="size-2.5" /> Add
          </button>
          {layers.length > 1 && (
            <button type="button" onClick={() => removeLayer(activeLayer)}
              className="flex items-center gap-1 rounded-lg bg-red-500/10 border border-red-500/20 px-2 py-1 text-[9px] font-bold text-red-400">
              <Trash2 className="size-2.5" /> Delete
            </button>
          )}
        </div>
      </div>
      <div className="flex-1 overflow-auto p-3 space-y-3">
        {SECTIONS.map(({ key, label, icon: Icon, min, max, step }) => (
          <div key={key}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-muted-foreground/50 flex items-center gap-1"><Icon className="size-3" /> {label}</span>
              <span className="text-[10px] tabular-nums text-gold/70">{(active[key] as number) > 0 ? "+" : ""}{(active[key] as number)}</span>
            </div>
            <input type="range" min={min} max={max} step={step} value={active[key] as number}
              onChange={(e) => updateLayer(activeLayer, key, Number(e.target.value))}
              className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
          </div>
        ))}
      </div>
    </div>
  );
}
