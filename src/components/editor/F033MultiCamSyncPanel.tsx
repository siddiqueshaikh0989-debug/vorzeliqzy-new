import { useEditor } from "./EditorContext";
import { useState } from "react";
import { measureF033 } from "@/lib/editor-scene-analysis";
import { MultiCamSync } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import { X, LayoutGrid, Clock, CheckCircle, XCircle, AlertTriangle } from "lucide-react";

export function F033MultiCamSyncPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const measurement: MultiCamSync = measuring
    ? measureF033(buildEditorState({ selectedClips, selectedTrackId: null, selectedClipId: null, tracks: [], getSelectedClip: () => null, getSelectedTrack: () => null }))
    : ({} as MultiCamSync);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <LayoutGrid className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F033 Multi-Cam Sync</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {["gap", "frames", "sync"].map((t) => (
          <button key={t} type="button" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap border border-transparent text-white/35 hover:text-white/55 hover:bg-white/5 transition-all">
            <Clock className="size-3" />
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
          <div className="text-[10px] font-bold text-white/50 uppercase tracking-wider">Selected Clips</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {measurement.inputClipIds.map((id) => (
              <span key={id} className="rounded-md bg-[#1a1a24] px-2 py-1 text-[9px] text-white/50">{id}</span>
            ))}
          </div>
          <div className="mt-2 text-[10px] text-white/70">
            {measurement.maxSyncGapSec.toFixed(3)}s max start gap
            <span className="ml-2">
              {measurement.frameSyncOk ? <CheckCircle className="size-3 text-emerald-400" /> : <XCircle className="size-3 text-red-400" />}
              {measurement.frameSyncOk ? "sync OK" : "at least one frame off"}
            </span>
            <span className="ml-2 text-[8px] text-white/30">{measurement.framesAt} frames</span>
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
