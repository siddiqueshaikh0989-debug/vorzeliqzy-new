import { useEditor } from "./EditorContext";
import { useState } from "react";
import { measureF049 } from "@/lib/editor-scene-analysis";
import { RadioScan } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import { X, LayoutGrid, Pill, Square } from "lucide-react";

function fmt(n: number, d = 2) { return n.toFixed(d); }

export function F049RadioScanPanel({ onClose }: { onClose: () => void }) {
  const [measuring, setMeasuring] = useState(true);

  const measurement: RadioScan = measuring
    ? measureF049(buildEditorState({ selectedClips: [], selectedTrackId: null, selectedClipId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as RadioScan);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Pill className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F049 Radio Scan</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {["16:9", "9:16", "1:1"].map((r) => (
          <button key={r} type="button" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap border border-transparent text-white/35 hover:text-white/55 hover:bg-white/5 transition-all">
            <LayoutGrid className="size-3" />
            {r}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Ratio</div>
            <div className="mt-1 text-xl font-bold text-white">{measurement.ratio}</div>
          </div>
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Frames</div>
            <div className="mt-1 text-xl font-bold text-white">{measurement.frameCount}</div>
          </div>
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Best Row</div>
            <div className="mt-1 text-xl font-bold text-gold">{measurement.bestRow}</div>
          </div>
        </div>

        <div className="space-y-1">
          <div className="text-[8px] text-white/40 font-bold uppercase">Rows (sky · subject · ground)</div>
          {measurement.rows.map((row) => (
            <div key={row.row} className="flex items-center gap-2 text-[10px]">
              <span className="text-white/30 w-4">{row.row}</span>
              <span className="w-3 h-3 rounded-full bg-sky-500/40" />
              <span className="w-3 h-3 rounded-full bg-amber-500/40" />
              <span className="w-3 h-3 rounded-full bg-emerald-500/40" />
              <span className="text-white/60 ml-auto">sky {row.sky} · subj {row.subject} · ground {row.ground}</span>
              <div className="ml-auto h-1.5 rounded-full bg-[#1a1a24] overflow-hidden w-16">
                <div className="h-full rounded-full bg-gold" style={{ width: `${row.score * 100}%` }} />
              </div>
              <span className="text-[8px] text-white/20 w-10 text-right">{fmt(row.score * 100, 0)}%</span>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-gold/25 bg-gold/5 p-3">
          <div className="text-[8px] font-bold text-gold/70 uppercase">Integrity note</div>
          <p className="text-[8px] text-white/40 mt-1">{measurement.note}</p>
        </div>
      </div>
    </div>
  );
}
