import { useState, useMemo } from "react";
import { useEditor } from "./EditorContext";
import {
  Scissors, Crop, RotateCcw, Play, Pause, SkipForward,
  ArrowDownToLine, Maximize2, Check, AlertTriangle, X,
  Plus, Minus, Zap, Gauge, PlayCircle, Film,
} from "lucide-react";

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const f = Math.floor((sec % 1) * 30);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
}

export function SpeedRampTool({ onClose }: { onClose: () => void }) {
  const { currentTime, selectedClipId, getSelectedClip, setActivePanel, setClipSpeed } = useEditor();
  const clip = selectedClipId ? getSelectedClip() : null;

  const canRamp = !!(clip && selectedClipId);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Gauge className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">Speed Ramp</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {[
          { id: "speed" as const, icon: Gauge, label: "Speed" },
          { id: "eased" as const, icon: PlayCircle, label: "Eased" },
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
              <Gauge className="size-5 text-muted-foreground/30" />
            </div>
            <p className="text-sm font-semibold text-white/60">No clip selected</p>
            <p className="text-[10px] text-white/25 mt-1">Select a clip on the timeline to adjust its speed ramp</p>
            <button type="button" onClick={onClose} className="text-xs text-gold/70 font-medium hover:text-gold mt-3">
              Dismiss
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-white/50">{clip.label}</span>
              <span className="text-[10px] text-white/70 tabular-nums">speed {clip.speed.toFixed(2)}x</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setClipSpeed(selectedClipId!, clip.speed - 0.1)}
                disabled={clip.speed <= 0.1}
                className="w-9 h-9 rounded-lg border border-border/20 text-muted-foreground/30 hover:bg-white/5 transition-all disabled:opacity-20 disabled:cursor-not-allowed"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                type="number"
                min={0.1}
                max={16}
                step={0.1}
                value={clip.speed}
                onChange={(e) => setClipSpeed(selectedClipId!, Math.min(16, Math.max(0.1, Number(e.target.value))))}
                className="w-20 rounded-lg border border-border/20 bg-[#0d0d14] px-2 py-1.5 text-[11px] text-white/80 outline-none focus:border-gold/30 tabular-nums"
              />
              <button
                type="button"
                onClick={() => setClipSpeed(selectedClipId!, clip.speed + 0.1)}
                disabled={clip.speed >= 15.9}
                className="w-9 h-9 rounded-lg border border-border/20 text-muted-foreground/30 hover:bg-white/5 transition-all disabled:opacity-20 disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="h-2 rounded-full bg-[#1a1a24] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-gold to-amber-500 transition-all"
                style={{ width: `${Math.min(100, (clip.speed / 3) * 100)}%` }}
              />
            </div>
            <p className="text-[8px] text-white/20">
              Eased speed curve preview — lower speed near playhead, faster on ends
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setClipSpeed(selectedClipId!, 0.5)}
                className="flex-1 rounded-xl border border-gold/25 bg-gold/10 px-3 py-2.5 text-[10px] font-bold text-gold hover:bg-gold/15 transition-all"
              >
                0.5x (Slow)
              </button>
              <button
                type="button"
                onClick={() => setClipSpeed(selectedClipId!, 1)}
                className="flex-1 rounded-xl border border-border/25 bg-white/5 px-3 py-2.5 text-[10px] font-medium text-foreground/60 hover:bg-white/8 transition-all"
              >
                1x (Normal)
              </button>
              <button
                type="button"
                onClick={() => setClipSpeed(selectedClipId!, 2)}
                className="flex-1 rounded-xl border border-gold/25 bg-gold/10 px-3 py-2.5 text-[10px] font-bold text-gold hover:bg-gold/15 transition-all"
              >
                2x (Fast)
              </button>
            </div>
            <p className="text-[8px] text-white/20">
              {clip.speed < 0.8
                ? `Only ${fmt(currentTime - clip.startSec)}s of ${fmt(clip.durationSec)}s is visible at this speed.`
                : `Full ${clip.durationSec.toFixed(2)}s visible.`}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
