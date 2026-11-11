import { useState, useMemo } from "react";
import { useEditor } from "./EditorContext";
import {
  Scissors, Crop, RotateCcw, Play, Pause, SkipForward,
  ArrowDownToLine, Maximize2, Check, AlertTriangle, X,
  Plus, Minus, Zap,
} from "lucide-react";

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const f = Math.floor((sec % 1) * 30);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
}

export function TimeShiftTool({ onClose }: { onClose: () => void }) {
  const { currentTime, selectedClipId, getSelectedClip, setActivePanel, moveClip } = useEditor();
  const [shiftLabel, setShiftLabel] = useState("Forward (playhead forward)");
  const [amount, setAmount] = useState(0);
  const clip = selectedClipId ? getSelectedClip() : null;

  const canShift = !!(clip && selectedClipId);

  const doShift = () => {
    if (!selectedClipId) return;
    const delta = amount > 0 ? amount : 0;
    moveClip(selectedClipId, clip!.startSec + delta);
    setAmount(0);
  };

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <ArrowDownToLine className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">Time Shift</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {[
          { id: "forward" as const, icon: Plus, label: "Forward" },
          { id: "backward" as const, icon: Minus, label: "Backward" },
          { id: "cancel" as const, icon: RotateCcw, label: "Cancel" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setShiftLabel(tab.id === "forward" ? "Forward (playhead forward)" : tab.id === "backward" ? "Backward (playhead backward)" : "Cancel")}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap transition-all ${
              shiftLabel.includes("Forward") && tab.id === "forward"
                ? "bg-gold/15 text-gold border border-gold/25"
                : shiftLabel.includes("Backward") && tab.id === "backward"
                  ? "bg-gold/15 text-gold border border-gold/25"
                  : "text-white/35 hover:text-white/55 hover:bg-white/5 border border-transparent"
            }`}
          >
            <tab.icon className="size-3" />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        {shiftLabel.includes("Forward") && (
          <div className="space-y-2">
            {!clip ? (
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-4 text-center">
                <p className="text-sm font-semibold text-white/60">No clip selected</p>
                <p className="text-[10px] text-white/25 mt-1">Select a clip to shift it forward along the timeline</p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-foreground/50">Current position</span>
                  <span className="text-foreground/70 tabular-nums">{fmt(clip.startSec)}s</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAmount((a) => Math.max(0.1, a + 0.5))}
                    className="w-8 h-8 rounded-lg border border-border/20 text-muted-foreground/40 hover:bg-white/5 transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={0.5}
                    max={60}
                    step={0.5}
                    value={amount}
                    onChange={(e) => setAmount(Math.min(60, Math.max(0.5, Number(e.target.value))))}
                    className="flex-1 rounded-lg border border-border/20 bg-[#0d0d14] px-2 py-1.5 text-[10px] text-white/80 outline-none focus:border-gold/30"
                  />
                  <button
                    type="button"
                    onClick={() => setAmount((a) => a - 0.5)}
                    className="w-8 h-8 rounded-lg border border-border/20 text-muted-foreground/40 hover:bg-white/5 transition-all"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between text-[10px] text-white/50">
                  <span>Preview:</span>
                  <span className="tabular-nums text-gold/70">{clip.startSec + amount < clip.startSec + clip.durationSec ? fmt(clip.startSec + amount) : "—"}</span>
                </div>
                <button
                  type="button"
                  onClick={doShift}
                  disabled={clip.startSec + amount >= clip.startSec + clip.durationSec}
                  className="w-full rounded-xl border border-gold/25 bg-gold/10 px-3 py-2.5 text-[10px] font-bold text-gold hover:bg-gold/15 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Zap className="w-3 h-3 inline mr-1.5" />
                  Shift {fmt(amount)}s
                </button>
              </div>
            )}
          </div>
        )}

        {shiftLabel.includes("Backward") && (
          <div className="space-y-2">
            {!clip ? (
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-4 text-center">
                <p className="text-sm font-semibold text-white/60">No clip selected</p>
                <p className="text-[10px] text-white/25 mt-1">Select a clip to shift it backward along the timeline</p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-foreground/50">Current position</span>
                  <span className="text-foreground/70 tabular-nums">{fmt(clip.startSec)}s</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAmount((a) => a - 0.5)}
                    className="w-8 h-8 rounded-lg border border-border/20 text-muted-foreground/40 hover:bg-white/5 transition-all"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={0.5}
                    max={60}
                    step={0.5}
                    value={amount}
                    onChange={(e) => setAmount(Math.min(60, Math.max(0.5, Number(e.target.value))))}
                    className="flex-1 rounded-lg border border-border/20 bg-[#0d0d14] px-2 py-1.5 text-[10px] text-white/80 outline-none focus:border-gold/30"
                  />
                  <button
                    type="button"
                    onClick={() => setAmount((a) => Math.max(0.5, a + 0.5))}
                    className="w-8 h-8 rounded-lg border border-border/20 text-muted-foreground/40 hover:bg-white/5 transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between text-[10px] text-white/50">
                  <span>Preview:</span>
                  <span className="tabular-nums text-gold/70">{fmt(clip.startSec - amount)}</span>
                </div>
                <button
                  type="button"
                  onClick={doShift}
                  disabled={clip.startSec - amount < 0}
                  className="w-full rounded-xl border border-gold/25 bg-gold/10 px-3 py-2.5 text-[10px] font-bold text-gold hover:bg-gold/15 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Zap className="w-3 h-3 inline mr-1.5" />
                  Shift {fmt(amount)}s
                </button>
              </div>
            )}
          </div>
        )}

        {shiftLabel === "Cancel" && (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="grid size-12 place-items-center rounded-2xl bg-[#0d0d14] border border-border/20 mb-3">
              <RotateCcw className="size-5 text-muted-foreground/30" />
            </div>
            <p className="text-sm font-semibold text-white/70">Time Shift cancelled</p>
            <p className="text-[10px] text-white/25 mt-1">Nothing was changed</p>
            <button type="button" onClick={onClose} className="text-xs text-gold/70 font-medium hover:text-gold mt-3">
              Dismiss
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
