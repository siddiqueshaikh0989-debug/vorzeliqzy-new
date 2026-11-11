import { useEditor } from "./EditorContext";
import { useState } from "react";
import { measureF048 } from "@/lib/editor-scene-analysis";
import { VisualBudgetSegment } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import { X, LayoutGrid, AlertTriangle, CheckCircle, TrendingUp } from "lucide-react";

function fmt(n: number, d = 2) { return n.toFixed(d); }

export function F048VisualBudgetOptimizerPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);

  const measurement: VisualBudgetSegment = measuring
    ? measureF048(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as VisualBudgetSegment);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <TrendingUp className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F048 Visual Budget Optimizer</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {["over", "balanced", "under"].map((v) => (
          <button key={v} type="button" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap border border-transparent text-white/35 hover:text-white/55 hover:bg-white/5 transition-all">
            {v === "over" ? <AlertTriangle className="size-3" /> : v === "balanced" ? <CheckCircle className="size-3" /> : <TrendingUp className="size-3" />}
            {v}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Active Tracks</div>
            <div className="mt-1 text-xl font-bold text-white">{measurement.activeTrackCount}</div>
            <p className="text-[8px] text-white/20 mt-1">{fmt(measurement.totalDuration)}s timeline, {measurement.activeTrackCount} tracks</p>
          </div>
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Total Duration</div>
            <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.totalDuration)}s</div>
          </div>
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Budget Score</div>
            <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.budgetScore * 100, 0)}%</div>
          </div>
        </div>

        <div className={`rounded-xl border p-3 ${measurement.verdict === "over" ? "border-rose-500/25 bg-rose/5" : measurement.verdict === "under" ? "border-emerald-500/25 bg-emerald/5" : "border-amber-500/25 bg-amber/5"}`}>
          <div className="flex items-center gap-2">
            {measurement.verdict === "over" ? <AlertTriangle className="size-3 text-rose-400" /> : measurement.verdict === "under" ? <CheckCircle className="size-3 text-emerald-400" /> : <TrendingUp className="size-3 text-amber-400" />}
            <span className={`text-[10px] font-bold ${measurement.verdict === "over" ? "text-rose-400" : measurement.verdict === "under" ? "text-emerald-400" : "text-amber-400"}`}>
              {measurement.verdict.toUpperCase()}
            </span>
          </div>
          <p className="text-[10px] text-white/60 mt-1">
            {measurement.verdict === "over" ? "Over-budget seconds detected — composite will be heavy." :
             measurement.verdict === "under" ? "All seconds within budget — lightly composited." :
             "Mixed budget usage — some seconds near the cap."}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Over-budget sec</div>
            <div className="mt-1 text-lg font-bold text-rose-400">{measurement.overBudget.length}</div>
            <p className="text-[8px] text-white/20 mt-1">seconds above the per-track cap</p>
          </div>
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Under-budget sec</div>
            <div className="mt-1 text-lg font-bold text-emerald-400">{measurement.underBudget.length}</div>
            <p className="text-[8px] text-white/20 mt-1">seconds below the cap</p>
          </div>
        </div>

        <div className="rounded-xl border border-gold/25 bg-gold/5 p-3">
          <div className="text-[8px] font-bold text-gold/70 uppercase">Integrity note</div>
          <p className="text-[8px] text-white/40 mt-1">{measurement.note}</p>
        </div>
      </div>
    </div>
  );
}
