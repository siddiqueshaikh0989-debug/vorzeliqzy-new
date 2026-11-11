import { useState, useMemo } from "react";
import { useEditor } from "./EditorContext";
import {
  Scissors, Crop, RotateCcw, Play, Pause, SkipForward,
  ArrowDownToLine, Maximize2, Check, AlertTriangle, X,
  Plus, Minus, Zap, GripVertical, Circle, MoveRight,
} from "lucide-react";

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const f = Math.floor((sec % 1) * 30);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
}

export function EditAnchorTool({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip, setActivePanel, updateClipTransform } = useEditor();
  const base = selectedClipId ? getSelectedClip() : null;

  const canAnchor = !!(base && selectedClipId);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <GripVertical className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">Edit Anchor</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {[
          { id: "anchor" as const, icon: MoveRight, label: "Anchor" },
          { id: "opacity" as const, icon: Circle, label: "Opacity" },
          { id: "cancel" as const, icon: X, label: "Cancel" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {}}
            className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap transition-all text-white/35 hover:text-white/55 hover:bg-white/5 border border-transparent"
          >
            <tab.icon className="size-3" />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        {!base ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="grid size-12 place-items-center rounded-2xl bg-[#0d0d14] border border-border/20 mb-3">
              <Crop className="size-5 text-muted-foreground/30" />
            </div>
            <p className="text-sm font-semibold text-white/60">No clip selected</p>
            <p className="text-[10px] text-white/25 mt-1">Select a clip to set its anchor point</p>
            <button type="button" onClick={onClose} className="text-xs text-gold/70 font-medium hover:text-gold mt-3">
              Dismiss
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[10px] text-white/50">
              <span>Anchor X</span>
              <span className="tabular-nums text-foreground/70">{base.transform.anchorX.toFixed(2)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={base.transform.anchorX}
              onChange={(e) => updateClipTransform(selectedClipId!, { anchorX: Number(e.target.value) })}
              className="flex-1"
            />
            <div className="flex items-center justify-between text-[10px] text-white/50">
              <span>Anchor Y</span>
              <span className="tabular-nums text-foreground/70">{base.transform.anchorY.toFixed(2)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={base.transform.anchorY}
              onChange={(e) => updateClipTransform(selectedClipId!, { anchorY: Number(e.target.value) })}
              className="flex-1"
            />
            <p className="text-[8px] text-white/20">
              Anchor point determines the pivot for scale, rotation, and position. Centered at 50% 50%.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
