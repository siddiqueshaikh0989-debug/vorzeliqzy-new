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

export function FieldMaskTool({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip, setActivePanel, updateClipMask, updateClipTransform } = useEditor();
  const clip = selectedClipId ? getSelectedClip() : null;

  const canMask = !!(clip && selectedClipId);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Circle className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">Field Mask</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {[
          { id: "mask" as const, icon: MoveRight, label: "Mask" },
          { id: "cancel" as const, icon: RotateCcw, label: "Cancel" },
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
        {!clip ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="grid size-12 place-items-center rounded-2xl bg-[#0d0d14] border border-border/20 mb-3">
              <Circle className="size-5 text-muted-foreground/30" />
            </div>
            <p className="text-sm font-semibold text-white/60">No clip selected</p>
            <p className="text-[10px] text-white/25 mt-1">Select a clip to apply a field mask</p>
            <button type="button" onClick={onClose} className="text-xs text-gold/70 font-medium hover:text-gold mt-3">
              Dismiss
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-white/50">{clip.label}</span>
              <span className="text-[10px] text-white/70">{fmt(clip.startSec)} - {fmt(clip.startSec + clip.durationSec)}</span>
            </div>
            {clip.mask ? (
              <div className="space-y-2 text-[10px] text-white/50">
                <div>
                  <span>Mask shape: {clip.mask.shape}</span>
                  <p className="text-foreground/40">{clip.mask.x}% {clip.mask.y}% · {clip.mask.width}% {clip.mask.height}%</p>
                </div>
                <button type="button" onClick={() => updateClipMask(selectedClipId!, null)} className="text-gold/50 hover:text-gold transition-colors">
                  <X className="w-3 h-3 inline mr-1" /> Remove mask
                </button>
              </div>
            ) : (
              <div className="text-[10px] text-white/50">
                No active mask. Click to add one.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
