import { useState } from "react";
import { Layers, Plus, Trash2, Eye, EyeOff, ChevronDown, ChevronRight } from "lucide-react";

interface CompLayer {
  id: string;
  name: string;
  blendMode: string;
  opacity: number;
  visible: boolean;
  locked: boolean;
  type: "video" | "image" | "text" | "shape" | "adjustment";
}

const DEFAULT_LAYERS: CompLayer[] = [
  { id: "l1", name: "Main footage", blendMode: "normal", opacity: 100, visible: true, locked: false, type: "video" },
  { id: "l2", name: "Overlay text", blendMode: "normal", opacity: 85, visible: true, locked: false, type: "text" },
  { id: "l3", name: "Color grade", blendMode: "overlay", opacity: 40, visible: true, locked: false, type: "adjustment" },
];

const TYPE_COLORS: Record<string, string> = {
  video: "bg-blue-500/15 text-blue-400",
  image: "bg-green-500/15 text-green-400",
  text: "bg-purple-500/15 text-purple-400",
  shape: "bg-orange-500/15 text-orange-400",
  adjustment: "bg-pink-500/15 text-pink-400",
};

export function CompositingTool({ onClose }: { onClose: () => void }) {
  const [layers, setLayers] = useState<CompLayer[]>(DEFAULT_LAYERS);
  const [expanded, setExpanded] = useState<string | null>("l1");

  const addLayer = (type: CompLayer["type"]) => {
    setLayers((prev) => [
      { id: `l_${Date.now()}`, name: `New ${type}`, blendMode: "normal", opacity: 100, visible: true, locked: false, type },
      ...prev,
    ]);
  };

  const toggleVis = (id: string) => setLayers((prev) => prev.map((l) => l.id === id ? { ...l, visible: !l.visible } : l));
  const removeLayer = (id: string) => setLayers((prev) => prev.filter((l) => l.id !== id));

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-2">
          <Layers className="size-4 text-gold" />
          <h3 className="text-sm font-bold">Compositing</h3>
        </div>
        <div className="flex gap-1">
          {(["video", "image", "text", "shape", "adjustment"] as const).map((type) => (
            <button key={type} type="button" onClick={() => addLayer(type)}
              className="flex items-center gap-1 rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/20 px-2 py-1 text-[9px] font-bold text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] transition-all">
              <Plus className="size-2.5" /> {type.charAt(0).toUpperCase() + type.slice(1)}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 overflow-auto p-3 space-y-1">
        {layers.map((layer) => {
          const isExpanded = expanded === layer.id;
          return (
            <div key={layer.id} className="rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] overflow-hidden">
              <div className="flex items-center gap-2 p-2 cursor-pointer hover:bg-[oklch(0.15_0.01_265)] transition-all"
                onClick={() => setExpanded(isExpanded ? null : layer.id)}>
                {isExpanded ? <ChevronDown className="size-3 text-muted-foreground/30" /> : <ChevronRight className="size-3 text-muted-foreground/30" />}
                <span className={`rounded px-1.5 py-0.5 text-[8px] font-bold ${TYPE_COLORS[layer.type] ?? ""}`}>{layer.type}</span>
                <span className="text-xs font-bold text-foreground/70 flex-1 truncate">{layer.name}</span>
                <span className="text-[9px] text-muted-foreground/40">{layer.opacity}%</span>
                <button type="button" onClick={(e) => { e.stopPropagation(); toggleVis(layer.id); }} className="p-1 text-muted-foreground/40 hover:text-foreground/60">
                  {layer.visible ? <Eye className="size-3" /> : <EyeOff className="size-3" />}
                </button>
                <button type="button" onClick={(e) => { e.stopPropagation(); removeLayer(layer.id); }} className="p-1 text-muted-foreground/30 hover:text-red-400">
                  <Trash2 className="size-3" />
                </button>
              </div>
              {isExpanded && (
                <div className="px-3 pb-3 space-y-2 border-t border-border/10 pt-2">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[9px] text-muted-foreground/50">Opacity</span>
                      <span className="text-[9px] tabular-nums text-gold/70">{layer.opacity}%</span>
                    </div>
                    <input type="range" min={0} max={100} value={layer.opacity} onChange={(e) => setLayers((prev) => prev.map((l) => l.id === layer.id ? { ...l, opacity: Number(e.target.value) } : l))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
                  </div>
                  <div>
                    <span className="text-[9px] text-muted-foreground/50 block mb-1">Blend Mode</span>
                    <div className="flex flex-wrap gap-1">
                      {["normal", "multiply", "screen", "overlay", "soft-light"].map((bm) => (
                        <button key={bm} type="button" onClick={() => setLayers((prev) => prev.map((l) => l.id === layer.id ? { ...l, blendMode: bm } : l))}
                          className={`rounded-lg px-2 py-1 text-[8px] font-medium transition-all ${layer.blendMode === bm ? "bg-gold/15 border border-gold/30 text-gold" : "border border-border/15 text-muted-foreground/40"}`}>
                          {bm}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
