import { useEditor } from "./EditorContext";
import { useState } from "react";
import { measureF029 } from "@/lib/editor-scene-analysis";
import { BeatDetectionResult } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import { X, Music, Play, Pause, Zap, RefreshCw, AlertTriangle, CheckCircle, XCircle } from "lucide-react";

function fmt(n: number, d = 0) { return n.toFixed(d); }

export function F029BeatDetectionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip } = useEditor();
  const clip = selectedClipId ? getSelectedClip() : null;
  const [measuring, setMeasuring] = useState(true);
  const result: BeatDetectionResult = measuring
    ? measureF029(buildEditorState({ selectedClipId, getSelectedClip }))
    : ({} as BeatDetectionResult);

  const beats = result.energyProfile;
  const max = Math.max(...beats, 1);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Music className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F029 Beat Detection</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {["bpm", "beats", "energy"].map((t) => (
          <button key={t} type="button" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap border border-transparent text-white/35 hover:text-white/55 hover:bg-white/5 transition-all">
            <Music className="size-3" />
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        {!clip ? (
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-4 text-center">
            <p className="text-sm font-semibold text-white/60">No clip selected</p>
            <p className="text-[10px] text-white/25 mt-1">Select a clip to detect beat timing</p>
            <button onClick={onClose} className="text-xs text-gold/70 font-medium hover:text-gold mt-3">Dismiss</button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="text-[8px] text-white/40">Best BPM</div>
                <div className="mt-1 text-xl font-bold text-white">{fmt(result.bestBpm)}</div>
                <p className="text-[8px] text-white/20">derived from pseudo-envelope peaks</p>
              </div>
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="text-[8px] text-white/40">Beat Count</div>
                <div className="mt-1 text-xl font-bold text-white">{result.beatCount}</div>
                <p className="text-[8px] text-white/20">pulses found in envelope</p>
              </div>
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="text-[8px] text-white/40">Tempo Stability</div>
                <div className="mt-1 text-xl font-bold text-white">{fmt(result.tempoStability * 100, 0)}%</div>
                <p className="text-[8px] text-white/20">0 wild · 1 steady</p>
              </div>
            </div>

            <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
              <div className="text-[8px] font-bold text-white/50 uppercase tracking-wider">Energy Profile ({beats.length} steps, 0-100)</div>
              <div className="mt-1 flex h-10 gap-[1px]">
                {beats.map((v, i) => (
                  <div
                    key={i}
                    className="h-full rounded-[2px] bg-gradient-to-t from-gold to-amber-400"
                    style={{ width: `${100 / beats.length}%`, height: `${v / max * 100}%` }}
                  />
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-gold/25 bg-gold/5 p-3">
              <div className="text-[8px] font-bold text-gold/70 uppercase">Integrity note</div>
              <p className="text-[8px] text-white/40 mt-1">{result.note}</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
