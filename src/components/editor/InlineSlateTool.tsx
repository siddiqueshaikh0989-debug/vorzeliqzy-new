import { useState, useMemo } from "react";
import { useEditor } from "./EditorContext";
import {
  Scissors, Crop, RotateCcw, Play, Pause, SkipForward,
  ArrowDownToLine, Maximize2, Check, AlertTriangle, X,
  Plus, Minus, Zap, LayoutGrid, GripVertical, Circle,
} from "lucide-react";

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const f = Math.floor((sec % 1) * 30);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
}

export function InlineSlateTool({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip, setActivePanel, updateClipText, updateClipTransform } = useEditor();
  const base = selectedClipId ? getSelectedClip() : null;

  const canInline = !!(base && selectedClipId && base.kind === "text");

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Circle className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">Inline Slate</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {[
          { id: "size" as const, label: "Size" },
          { id: "opacity" as const, label: "Opacity" },
          { id: "color" as const, label: "Color" },
          { id: "cancel" as const, label: "Cancel" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {}}
            className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap transition-all text-white/35 hover:text-white/55 hover:bg-white/5 border border-transparent"
          >{ tab.id === "size" && <Circle className="size-3" />}
            {tab.id === "opacity" && <GripVertical className="size-3" />}
            {tab.id === "color" && <LayoutGrid className="size-3" />}
            {tab.id === "cancel" && <RotateCcw className="size-3" />}
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        {base && !canInline && (
          <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-3">
            <p className="text-[10px] text-red-400/70">Inline Slate requires a text clip.</p>
          </div>
        )}

        {!base ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="grid size-12 place-items-center rounded-2xl bg-[#0d0d14] border border-border/20 mb-3">
              <Circle className="size-5 text-muted-foreground/30" />
            </div>
            <p className="text-sm font-semibold text-white/60">No clip selected</p>
            <p className="text-[10px] text-white/25 mt-1">Select a text clip to apply an Inline Slate</p>
            <button type="button" onClick={onClose} className="text-xs text-gold/70 font-medium hover:text-gold mt-3">
              Dismiss
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-white/50">{base.label}</span>
              <span className="text-[10px] text-white/70">{base.text.fontSize}px</span>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => updateClipText(selectedClipId!, { fontSize: Math.max(8, base.text.fontSize - 2) })} disabled={base.text.fontSize <= 8} className="w-8 h-8 rounded-lg border border-border/20 text-muted-foreground/30 hover:bg-white/5 disabled:opacity-20 transition-all">
                <Minus className="w-4 h-4" />
              </button>
              <input type="number" min={8} max={240} value={base.text.fontSize} onChange={(e) => updateClipText(selectedClipId!, { fontSize: Math.min(240, Math.max(8, Number(e.target.value))) })} className="w-20 rounded-lg border border-border/20 bg-[#0d0d14] px-2 py-1.5 text-[11px] text-white/80 outline-none focus:border-gold/30" />
              <button type="button" onClick={() => updateClipText(selectedClipId!, { fontSize: Math.min(240, base.text.fontSize + 2) })} disabled={base.text.fontSize >= 238} className="w-8 h-8 rounded-lg border border-border/20 text-muted-foreground/30 hover:bg-white/5 disabled:opacity-20 transition-all">
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => updateClipText(selectedClipId!, { opacity: base.text.opacity - 5 })} disabled={base.text.opacity <= 5} className="w-8 h-8 rounded-lg border border-border/20 text-muted-foreground/30 hover:bg-white/5 disabled:opacity-20 transition-all">
                <Minus className="w-4 h-4" />
              </button>
              <input type="range" min={0} max={100} value={base.text.opacity} onChange={(e) => updateClipText(selectedClipId!, { opacity: Number(e.target.value) })} className="flex-1" />
              <button type="button" onClick={() => updateClipText(selectedClipId!, { opacity: Math.min(100, base.text.opacity + 5) })} disabled={base.text.opacity >= 95} className="w-8 h-8 rounded-lg border border-border/20 text-muted-foreground/30 hover:bg-white/5 disabled:opacity-20 transition-all">
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => updateClipText(selectedClipId!, { fontWeight: "normal" })} className="w-8 h-8 rounded-lg border border-border/20 text-muted-foreground/30 hover:bg-white/5 transition-all">
                <Circle className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => updateClipText(selectedClipId!, { fontWeight: "bold" })} className="w-8 h-8 rounded-lg border border-border/20 text-muted-foreground/30 hover:bg-white/5 transition-all">
                <Circle className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => updateClipText(selectedClipId!, { fontSize: 12 })} className="flex-1 rounded-xl border border-gold/25 bg-gold/10 px-3 py-2.5 text-[10px] font-bold text-gold hover:bg-gold/15 transition-all">
                12px Slate
              </button>
              <button type="button" onClick={() => updateClipText(selectedClipId!, { fontSize: 24 })} className="flex-1 rounded-xl border border-gold/25 bg-gold/10 px-3 py-2.5 text-[10px] font-bold text-gold hover:bg-gold/15 transition-all">
                24px Slate
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
