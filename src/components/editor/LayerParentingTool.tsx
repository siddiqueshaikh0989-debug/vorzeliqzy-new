import { useState } from "react";
import { Link, Unlink, Eye, EyeOff, ChevronDown, ChevronRight } from "lucide-react";

interface Layer {
  id: string;
  name: string;
  type: string;
  parentId: string | null;
  children: string[];
  color: string;
}

const DEFAULT_LAYERS: Layer[] = [
  { id: "l1", name: "Main Video", type: "video", parentId: null, children: ["l3", "l4"], color: "oklch(0.50 0.06 260)" },
  { id: "l2", name: "B-Roll", type: "video", parentId: null, children: [], color: "oklch(0.50 0.06 260)" },
  { id: "l3", name: "Title Text", type: "text", parentId: "l1", children: [], color: "oklch(0.50 0.08 180)" },
  { id: "l4", name: "Logo Sticker", type: "sticker", parentId: "l1", children: [], color: "oklch(0.50 0.10 140)" },
  { id: "l5", name: "Music", type: "audio", parentId: null, children: [], color: "oklch(0.50 0.10 140)" },
];

export function LayerParentingTool({ onClose }: { onClose: () => void }) {
  const [layers, setLayers] = useState<Layer[]>(DEFAULT_LAYERS);
  const [selectedLayer, setSelectedLayer] = useState<string | null>(null);
  const [expandedLayers, setExpandedLayers] = useState<Set<string>>(new Set(["l1"]));

  const rootLayers = layers.filter((l) => l.parentId === null);

  const toggleExpand = (id: string) => {
    setExpandedLayers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const parentLayer = (childId: string, parentId: string) => {
    setLayers((prev) => {
      const updated = prev.map((l) => {
        if (l.id === childId) return { ...l, parentId };
        if (l.id === parentId) return { ...l, children: [...l.children, childId] };
        if (l.children.includes(childId)) return { ...l, children: l.children.filter((c) => c !== childId) };
        return l;
      });
      return updated;
    });
  };

  const unparentLayer = (childId: string) => {
    setLayers((prev) => {
      const child = prev.find((l) => l.id === childId);
      if (!child?.parentId) return prev;
      return prev.map((l) => {
        if (l.id === childId) return { ...l, parentId: null };
        if (l.id === child.parentId) return { ...l, children: l.children.filter((c) => c !== childId) };
        return l;
      });
    });
  };

  const renderLayer = (layer: Layer, depth: number) => {
    const children = layers.filter((l) => l.parentId === layer.id);
    const hasChildren = children.length > 0;
    const isExpanded = expandedLayers.has(layer.id);

    return (
      <div key={layer.id}>
        <button type="button" onClick={() => setSelectedLayer(layer.id)}
          className={`flex items-center gap-1.5 w-full rounded-lg border px-2 py-1.5 text-left transition-all ${selectedLayer === layer.id ? "border-gold/25 bg-gold/[0.05]" : "border-transparent hover:bg-[oklch(0.10_0.01_265)]"}`}
          style={{ paddingLeft: `${8 + depth * 16}px` }}>
          {hasChildren ? (
            <button type="button" onClick={(e) => { e.stopPropagation(); toggleExpand(layer.id); }} className="shrink-0">
              {isExpanded ? <ChevronDown className="size-2.5 text-gold/50" /> : <ChevronRight className="size-2.5 text-muted-foreground/40" />}
            </button>
          ) : <div className="w-2.5" />}
          <div className="size-2 rounded-full shrink-0" style={{ backgroundColor: layer.color }} />
          <span className="text-[9px] font-semibold text-foreground/70 flex-1">{layer.name}</span>
          <span className="text-[7px] text-muted-foreground/30">{layer.type}</span>
          {layer.parentId && <Link className="size-2.5 text-gold/40" />}
          {selectedLayer === layer.id && layer.parentId && (
            <button type="button" onClick={(e) => { e.stopPropagation(); unparentLayer(layer.id); }}
              className="text-red-400/50 hover:text-red-400"><Unlink className="size-2.5" /></button>
          )}
        </button>
        {isExpanded && children.map((child) => renderLayer(child, depth + 1))}
      </div>
    );
  };

  return (
    <div className="pb-4 max-h-[60vh] overflow-y-auto">
      <div className="px-3 pt-2 pb-1">
        <p className="text-[9px] text-muted-foreground/50">Parent controls move children automatically</p>
      </div>
      <div className="px-3 space-y-0.5">
        {rootLayers.map((l) => renderLayer(l, 0))}
      </div>
      {selectedLayer && (
        <div className="mx-3 mt-2 p-2.5 rounded-xl border border-border/20 bg-[oklch(0.10_0.01_265)]">
          <p className="text-[9px] font-bold text-foreground/60 mb-1">Parent Layer To:</p>
          <div className="flex flex-wrap gap-1">
            {layers.filter((l) => l.id !== selectedLayer && l.type !== "audio").map((l) => (
              <button key={l.id} type="button" onClick={() => parentLayer(selectedLayer, l.id)}
                className="rounded-lg border border-border/20 px-2 py-1 text-[8px] text-muted-foreground/40 hover:bg-gold/10 hover:text-gold hover:border-gold/20 transition-all">
                {l.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
