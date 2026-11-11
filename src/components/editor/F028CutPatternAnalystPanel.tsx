import { useEditor } from "./EditorContext";
import { useState } from "react";
import { measureF028 } from "@/lib/editor-scene-analysis";
import { CutPatternMeasurement } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import { X, Scissors, Grid3X3, Layers, AlertTriangle, CheckCircle, XCircle } from "lucide-react";

function fmt(n: number, d = 2) { return n.toFixed(d); }

export function F028CutPatternAnalystPanel({ onClose }: { onClose: () => void }) {
  const { selectedTrackId, getSelectedTrack } = useEditor();
  const track = selectedTrackId ? getSelectedTrack() : null;
  const [measuring, setMeasuring] = useState(true);
  const measurement: CutPatternMeasurement = measuring
    ? measureF028(buildEditorState({ selectedTrackId, getSelectedTrack }))
    : ({} as CutPatternMeasurement);

  const patternConfig: Record<CutPatternMeasurement["pattern"], { color: string; label: string }> = {
    uniform: { color: "text-sky-400", label: "Uniform" },
    clustered: { color: "text-amber-400", label: "Clustered" },
    sparse: { color: "text-muted-foreground", label: "Sparse" },
    unsorted: { color: "text-red-400", label: "Unsorted" },
  };

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Scissors className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F028 Cut Pattern Analyst</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {["count", "ratio", "density"].map((t) => (
          <button key={t} type="button" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap border border-transparent text-white/35 hover:text-white/55 hover:bg-white/5 transition-all">
            <Scissors className="size-3" />
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        {!track ? (
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-4 text-center">
            <p className="text-sm font-semibold text-white/60">No track selected</p>
            <p className="text-[10px] text-white/25 mt-1">Select a track on the timeline</p>
            <button onClick={onClose} className="text-xs text-gold/70 font-medium hover:text-gold mt-3">Dismiss</button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="text-[8px] text-white/40">Cuts</div>
                <div className="mt-1 text-xl font-bold text-white">{measurement.cutCount}</div>
                <div className="text-[8px] text-white/20">of {measurement.totalCandidates}</div>
              </div>
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="text-[8px] text-white/40">Cut Ratio</div>
                <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.cutRatio * 100, 0)}%</div>
                <div className="mt-2 h-1.5 rounded-full bg-[#1a1a24] overflow-hidden">
                  <div className="h-full rounded-full bg-sky-400" style={{ width: `${measurement.cutRatio * 100}%` }} />
                </div>
              </div>
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="text-[8px] text-white/40">Density</div>
                <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.density * 100, 0)}%</div>
                <div className="mt-2 h-1.5 rounded-full bg-[#1a1a24] overflow-hidden">
                  <div className="h-full rounded-full bg-amber-400" style={{ width: `${measurement.density * 100}%` }} />
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-white/50 uppercase tracking-wider">
                <Grid3X3 className="size-3" /> Pattern: {patternConfig[measurement.pattern].label}
              </div>
              <div className={`mt-1 text-[10px] font-medium ${patternConfig[measurement.pattern].color}`}>
                avg cut gap {fmt(measurement.avgCutGapSec)}s · {measurement.totalCandidates} candidates
              </div>
            </div>

            <div className="rounded-xl border border-gold/25 bg-gold/5 p-3">
              <div className="text-[8px] font-bold text-gold/70 uppercase">Integrity note</div>
              <p className="text-[8px] text-white/40 mt-1">{measurement.note}</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
