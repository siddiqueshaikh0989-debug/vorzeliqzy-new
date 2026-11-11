import { useEditor } from "./EditorContext";
import { useState } from "react";
import { measureF047 } from "@/lib/editor-scene-analysis";
import { RenderForeman } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import { X, Play, AlertTriangle, CheckCircle, Clock, } from "lucide-react";

function fmt(n: number, d = 0) { return n.toFixed(d); }

export function F047RenderForemanPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips, getSelectedClip, totalDuration } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const measurement: RenderForeman = measuring
    ? measureF047(buildEditorState({ selectedClips, selectedTrackId: null, selectedClipId: null, tracks: [], getSelectedClip, getSelectedTrack: () => null }))
    : ({} as RenderForeman);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Play className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F047 Render Foreman</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {["status", "frames", "blocked"].map((t) => (
          <button key={t} type="button" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap border border-transparent text-white/35 hover:text-white/55 hover:bg-white/5 transition-all">
            <Play className="size-3" />
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        <div className={`rounded-xl border p-3 ${measurement.foremanReady ? "border-emerald-500/25 bg-emerald/5" : "border-red-500/25 bg-red/5"}`}>
          <div className="flex items-center gap-2">
            {measurement.foremanReady ? <CheckCircle className="size-3 text-emerald-400" /> : <AlertTriangle className="size-3 text-red-400" />}
            <span className={`text-[10px] font-bold ${measurement.foremanReady ? "text-emerald-400" : "text-red-400"}`}>
              {measurement.foremanReady ? "RENDER READY" : "BLOCKING ISSUES"}
            </span>
          </div>
          <div className="text-[10px] text-white/60 mt-1">{measurement.renderable} clips renderable</div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Estimated Frames</div>
            <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.estimatedFrames)}</div>
          </div>
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Blocking</div>
            <div className="mt-1 text-xl font-bold text-red-400">{measurement.blocking.length}</div>
          </div>
        </div>

        {measurement.blocking.length > 0 && (
          <div className="rounded-xl border border-red-500/25 bg-red-500/5 p-3">
            <div className="text-[8px] font-bold text-red-400/70 uppercase">Blocking</div>
            <ul className="mt-1 list-inside text-[8px] text-white/40 space-y-0.5">
              {measurement.blocking.map((b) => <li key={b}>{b}</li>)}
            </ul>
          </div>
        )}

        <div className="rounded-xl border border-gold/25 bg-gold/5 p-3">
          <div className="text-[8px] font-bold text-gold/70 uppercase">Integrity note</div>
          <p className="text-[8px] text-white/40 mt-1">{measurement.note}</p>
        </div>
      </div>
    </div>
  );
}
