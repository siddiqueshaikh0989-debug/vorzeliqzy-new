import { useEditor } from "./EditorContext";
import { useState } from "react";
import { measureF041 } from "@/lib/editor-scene-analysis";
import { MultiCamCoverage } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import { X, LayoutGrid, CheckCircle, AlertTriangle } from "lucide-react";

function fmt(n: number, d = 2) { return n.toFixed(d); }

export function F041MultiCamCoverageAnalyzerPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips, getSelectedClip } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const measurement: MultiCamCoverage = measuring
    ? measureF041(buildEditorState({ selectedClips, selectedTrackId: null, selectedClipId: null, tracks: [], getSelectedClip, getSelectedTrack: () => null }))
    : ({} as MultiCamCoverage);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <LayoutGrid className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F041 Multi-Cam Coverage Analyzer</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {["total", "covered", "coverage"].map((t) => (
          <button key={t} type="button" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap border border-transparent text-white/35 hover:text-white/55 hover:bg-white/5 transition-all">
            <LayoutGrid className="size-3" />
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Total Duration</div>
            <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.totalDuration)}s</div>
          </div>
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Covered</div>
            <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.coveredSec)}s</div>
          </div>
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Gap</div>
            <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.gapSec)}s</div>
          </div>
        </div>

        <div className={`rounded-xl border p-3 ${measurement.coverage >= 0.9 ? "border-emerald-500/25 bg-emerald/5" : "border-amber-500/25 bg-amber/5"}`}>
          <div className="flex items-center gap-2">
            {measurement.coverage >= 0.9 ? <CheckCircle className="size-3 text-emerald-400" /> : <AlertTriangle className="size-3 text-amber-400" />}
            <span className={`text-[10px] font-bold ${measurement.coverage >= 0.9 ? "text-emerald-400" : "text-amber-400"}`}>
              {fmt(measurement.coverage * 100, 0)}% coverage
            </span>
          </div>
          <div className="text-[10px] text-white/60 mt-1">{measurement.coverage >= 0.9 ? "Full coverage" : "Some gaps in multi-cam coverage"}</div>
        </div>

        <div className="rounded-xl border border-gold/25 bg-gold/5 p-3">
          <div className="text-[8px] font-bold text-gold/70 uppercase">Integrity note</div>
          <p className="text-[8px] text-white/40 mt-1">{measurement.note}</p>
        </div>
      </div>
    </div>
  );
}
