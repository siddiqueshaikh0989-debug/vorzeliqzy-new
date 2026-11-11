import { useEditor } from "./EditorContext";
import { useState } from "react";
import { measureF039 } from "@/lib/editor-scene-analysis";
import { ContinuityGate } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import { X, CheckCircle, XCircle, AlertTriangle, Eye, Volume2, Layers } from "lucide-react";

function fmt(n: number, d = 2) { return n.toFixed(d); }

export function F039ShotSceneContinuityGatePanel({ onClose }: { onClose: () => void }) {
  const { selectedClips, getSelectedClip } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const measurement: ContinuityGate = measuring
    ? measureF039(buildEditorState({ selectedClips, selectedTrackId: null, selectedClipId: null, tracks: [], getSelectedClip, getSelectedTrack: () => null }))
    : ({} as ContinuityGate);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Eye className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F039 Shot/Scene Continuity Gate</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {["camera", "audio", "parallax"].map((t) => (
          <button key={t} type="button" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap border border-transparent text-white/35 hover:text-white/55 hover:bg-white/5 transition-all">
            <Eye className="size-3" />
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Camera Score</div>
            <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.cameraScore * 100, 0)}%</div>
            <div className={`mt-2 h-1.5 rounded-full bg-[#1a1a24] overflow-hidden`}>
              <div className={`h-full rounded-full ${measurement.cameraScore < 0.6 ? "bg-emerald-400" : "bg-red-400"}`} style={{ width: `${measurement.cameraScore * 100}%` }} />
            </div>
          </div>
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Audio Score</div>
            <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.audioScore * 100, 0)}%</div>
            <div className={`mt-2 h-1.5 rounded-full bg-[#1a1a24] overflow-hidden`}>
              <div className={`h-full rounded-full ${measurement.audioScore > 0.4 ? "bg-emerald-400" : "bg-red-400"}`} style={{ width: `${measurement.audioScore * 100}%` }} />
            </div>
          </div>
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Parallax Score</div>
            <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.parallaxScore * 100, 0)}%</div>
            <div className={`mt-2 h-1.5 rounded-full bg-[#1a1a24] overflow-hidden`}>
              <div className={`h-full rounded-full ${measurement.parallaxScore < 0.7 ? "bg-emerald-400" : "bg-red-400"}`} style={{ width: `${measurement.parallaxScore * 100}%` }} />
            </div>
          </div>
        </div>

        <div className={`rounded-xl border p-3 ${measurement.gatePass ? "border-emerald-500/25 bg-emerald/5" : "border-red-500/25 bg-red/5"}`}>
          <div className="flex items-center gap-2">
            {measurement.gatePass ? <CheckCircle className="size-3 text-emerald-400" /> : <XCircle className="size-3 text-red-400" />}
            <span className={`text-[10px] font-bold ${measurement.gatePass ? "text-emerald-400" : "text-red-400"}`}>
              {measurement.gatePass ? "Gate PASSED" : "Gate FAILED"}
            </span>
          </div>
          <div className="text-[10px] text-white/60 mt-1">{measurement.summary}</div>
        </div>

        <div className="rounded-xl border border-gold/25 bg-gold/5 p-3">
          <div className="text-[8px] font-bold text-gold/70 uppercase">Integrity note</div>
          <p className="text-[8px] text-white/40 mt-1">{measurement.note}</p>
        </div>
      </div>
    </div>
  );
}
