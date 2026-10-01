import { useState } from "react";
import { Layers, Plus, Trash2, Edit3, Copy, Eye, EyeOff, ChevronDown, ChevronRight } from "lucide-react";

interface CompoundClip {
  id: string;
  name: string;
  clipCount: number;
  duration: string;
  children: string[];
  collapsed: boolean;
}

const DEFAULT_COMPOUNDS: CompoundClip[] = [
  { id: "cc1", name: "Intro Sequence", clipCount: 3, duration: "4.8s", children: ["market_01", "Hook title", "cam_b (duet)"], collapsed: true },
  { id: "cc2", name: "Main Content", clipCount: 2, duration: "8.4s", children: ["market_02", "stall_04"], collapsed: true },
];

export function CompoundClipsTool({ onClose }: { onClose: () => void }) {
  const [compounds, setCompounds] = useState<CompoundClip[]>(DEFAULT_COMPOUNDS);
  const [selectedClip, setSelectedClip] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleExpand = (id: string) => setExpandedId(expandedId === id ? null : id);

  const deleteCompound = (id: string) => setCompounds((prev) => prev.filter((c) => c.id !== id));

  const duplicateCompound = (c: CompoundClip) => {
    setCompounds((prev) => [...prev, { ...c, id: `cc_${Date.now()}`, name: `${c.name} (copy)` }]);
  };

  return (
    <div className="pb-4 max-h-[60vh] overflow-y-auto">
      <div className="px-3 pt-2 pb-2">
        <button type="button" className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/30 py-2.5 text-[9px] text-muted-foreground/40 hover:border-gold/30 hover:text-gold/60 transition-all">
          <Plus className="size-3" /> Create Compound from Selected Clips
        </button>
      </div>
      <div className="px-3 space-y-1">
        {compounds.map((c) => (
          <div key={c.id} className="rounded-xl border border-border/20 bg-[oklch(0.10_0.01_265)] overflow-hidden">
            <div className="flex items-center gap-1.5 px-2.5 py-2">
              <button type="button" onClick={() => toggleExpand(c.id)} className="shrink-0">
                {expandedId === c.id ? <ChevronDown className="size-2.5 text-gold/50" /> : <ChevronRight className="size-2.5 text-muted-foreground/40" />}
              </button>
              <Layers className="size-3 text-gold/40" />
              <span className="text-[9px] font-bold text-foreground/70 flex-1">{c.name}</span>
              <span className="text-[7px] text-muted-foreground/30">{c.clipCount} clips · {c.duration}</span>
              <button type="button" onClick={() => duplicateCompound(c)} className="p-0.5 text-muted-foreground/20 hover:text-foreground/50"><Copy className="size-2.5" /></button>
              <button type="button" onClick={() => deleteCompound(c.id)} className="p-0.5 text-muted-foreground/20 hover:text-red-400/60"><Trash2 className="size-2.5" /></button>
            </div>
            {expandedId === c.id && (
              <div className="px-2.5 pb-2 border-t border-border/10 pt-1.5 space-y-1">
                {c.children.map((child) => (
                  <div key={child} className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[oklch(0.08_0.01_265)]">
                    <div className="size-1.5 rounded-full bg-gold/30" />
                    <span className="text-[8px] text-foreground/50">{child}</span>
                  </div>
                ))}
                <div className="flex gap-1 pt-1">
                  <button type="button" className="flex-1 rounded-lg border border-border/15 py-1.5 text-[8px] text-muted-foreground/40 hover:bg-gold/10 hover:text-gold transition-all">
                    <Edit3 className="size-2.5 inline mr-1" /> Open
                  </button>
                  <button type="button" className="rounded-lg border border-border/15 py-1.5 px-2 text-[8px] text-muted-foreground/40 hover:bg-red-400/10 hover:text-red-400 transition-all">
                    Ungroup
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
