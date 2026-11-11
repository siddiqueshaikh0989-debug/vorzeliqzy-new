import { useEditor } from "./EditorContext";
import { useState } from "react";
import { measureF045 } from "@/lib/editor-scene-analysis";
import { ForeshadowingSort } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import { X, Layers } from "lucide-react";

export function F045ForeshadowingBatchSortPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const measurement: ForeshadowingSort = measuring
    ? measureF045(buildEditorState({ selectedClips, selectedTrackId: null, selectedClipId: null, tracks: [], getSelectedClip: () => null, getSelectedTrack: () => null }))
    : ({} as ForeshadowingSort);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Layers className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F045 Foreshadowing Batch Sort</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {["batch", "ranked", "sorted"].map((t) => (
          <button key={t} type="button" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap border border-transparent text-white/35 hover:text-white/55 hover:bg-white/5 transition-all">
            <Layers className="size-3" />
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        <div className="space-y-1">
          {measurement.sorted.map((s) => (
            <div key={s.clipId} className="flex items-center justify-between rounded-lg border border-border/20 bg-[#0d0d14] px-3 py-1.5">
              <span className="text-[10px] text-white/70">{s.clipId}</span>
              <span className="text-[10px] font-bold text-white/50">rank #{s.rank}</span>
            </div>
          ))}
          {measurement.sorted.length === 0 && (
            <div className="text-[10px] text-white/30">No clips selected</div>
          )}
        </div>

        <div className="rounded-xl border border-gold/25 bg-gold/5 p-3">
          <div className="text-[8px] font-bold text-gold/70 uppercase">Integrity note</div>
          <p className="text-[8px] text-white/40 mt-1">{measurement.note}</p>
        </div>
      </div>
    </div>
  );
}
