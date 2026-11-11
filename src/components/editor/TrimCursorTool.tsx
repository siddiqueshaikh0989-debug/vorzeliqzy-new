import { useState, useMemo } from "react";
import { useEditor } from "./EditorContext";
import {
  Scissors, Crop, RotateCcw, Play, Pause, SkipForward,
  ArrowDownToLine, Maximize2, Check, AlertTriangle, X,
} from "lucide-react";

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const f = Math.floor((sec % 1) * 30);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
}

export function TrimCursorTool({ onClose }: { onClose: () => void }) {
  const { currentTime, selectedClipId, getSelectedClip, trimClipToPlayhead, deleteClip, setActivePanel } = useEditor();
  const [mode, setMode] = useState<"trim" | "delete" | "cancel">("trim");
  const clip = selectedClipId ? getSelectedClip() : null;

  const canTrim = !!(clip && selectedClipId);
  const canDelete = !!(clip && selectedClipId && !clip.locked);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      {/* Header */}
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Scissors className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">Trim Cursor</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Mode tabs */}
      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {([
          { id: "trim" as const, icon: Crop, label: "Trim to Playhead" },
          { id: "delete" as const, icon: Scissors, label: "Trim + Delete" },
          { id: "cancel" as const, icon: RotateCcw, label: "Cancel" },
        ]).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMode(tab.id)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap transition-all ${
              mode === tab.id
                ? "bg-gold/15 text-gold border border-gold/25"
                : "text-white/35 hover:text-white/55 hover:bg-white/5 border border-transparent"
            }`}
          >
            <tab.icon className="size-3" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        {mode === "trim" && (
          <div className="space-y-2">
            {!clip ? (
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-4 text-center">
                <p className="text-sm font-semibold text-white/60">No clip selected</p>
                <p className="text-[10px] text-white/25 mt-1">Select a clip on the timeline, then choose Trim to Playhead</p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-white/50">Current</span>
                  <span className="text-[10px] text-white/70 tabular-nums">{fmt(clip.startSec)} / {fmt(clip.durationSec)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-white/50">Playhead</span>
                  <span className="text-[10px] text-gold font-medium tabular-nums">{fmt(currentTime)}</span>
                </div>
                <div className="h-1 rounded-full bg-[#1a1a24] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gold transition-all"
                    style={{ width: `${Math.min(100, (currentTime / (clip.startSec + clip.durationSec)) * 100)}%` }}
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedClipId) trimClipToPlayhead(selectedClipId);
                      setMode("cancel");
                    }}
                    className="flex-1 rounded-xl border border-gold/25 bg-gold/10 px-3 py-2.5 text-[10px] font-bold text-gold hover:bg-gold/15 transition-all"
                  >
                    Apply Trim
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedClipId) deleteClip(selectedClipId);
                      setMode("cancel");
                    }}
                    className="flex-1 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-[10px] font-bold text-red-400 hover:bg-red-500/15 transition-all"
                  >
                    Cancel + Delete
                  </button>
                </div>
                <p className="text-[8px] text-white/20">
                  Result: clip {clip.startSec.toFixed(2)}→{currentTime.toFixed(2)}s · {clip.durationSec.toFixed(2)}→{(currentTime - clip.startSec).toFixed(2)}s
                </p>
              </div>
            )}
          </div>
        )}

        {mode === "delete" && (
          <div className="space-y-2">
            {!clip ? (
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-4 text-center">
                <p className="text-sm font-semibold text-white/60">No clip selected</p>
                <p className="text-[10px] text-white/25 mt-1">Select a clip to trim and delete at the playhead</p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[10px] text-white/50">
                  <AlertTriangle className="size-3.5 text-gold/70" />
                  <span>Keeping only the part of the clip before the playhead. The rest is deleted.</span>
                </div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-foreground/50">Keep</span>
                  <span className="text-foreground/70 tabular-nums">0 → {fmt(currentTime)}</span>
                </div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-red-400/70">Delete</span>
                  <span className="text-red-400/70 tabular-nums">{fmt(currentTime)} → {fmt(clip.startSec + clip.durationSec)}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedClipId) {
                        trimClipToPlayhead(selectedClipId);
                        deleteClip(selectedClipId);
                      }
                      setMode("cancel");
                    }}
                    className="flex-1 rounded-xl border border-lime/25 bg-lime/10 px-3 py-2.5 text-[10px] font-bold text-lime hover:bg-lime/15 transition-all"
                  >
                    Apply Trim + Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {mode === "cancel" && (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="grid size-12 place-items-center rounded-2xl bg-[#0d0d14] border border-border/20 mb-3">
              <RotateCcw className="size-5 text-muted-foreground/30" />
            </div>
            <p className="text-sm font-semibold text-white/70">Trim Cursor cancelled</p>
            <p className="text-[10px] text-white/25 mt-1">Nothing was changed</p>
            <button
              type="button"
              onClick={onClose}
              className="text-xs text-gold/70 font-medium hover:text-gold mt-3"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
