import { useEditor } from "./EditorContext";
import { useState } from "react";
import { measureF034 } from "@/lib/editor-scene-analysis";
import { ScriptToTimeline } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import { X, LayoutTemplate, CheckCircle, XCircle, AlertTriangle } from "lucide-react";

function fmt(n: number, d = 0) { return n.toFixed(d); }

export function F034ScriptToTimelineMapperPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const measurement: ScriptToTimeline = measuring
    ? measureF034(buildEditorState({ selectedClips, selectedTrackId: null, selectedClipId: null, tracks: [], getSelectedClip: () => null, getSelectedTrack: () => null }))
    : ({} as ScriptToTimeline);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <LayoutTemplate className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F034 Script-to-Timeline Mapper</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {["mapped", "coverage", "unmapped"].map((t) => (
          <button key={t} type="button" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap border border-transparent text-white/35 hover:text-white/55 hover:bg-white/5 transition-all">
            <LayoutTemplate className="size-3" />
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Mapped</div>
            <div className="mt-1 text-xl font-bold text-white">{measurement.mapped}</div>
          </div>
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Coverage</div>
            <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.coverage * 100, 0)}%</div>
          </div>
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Unmapped</div>
            <div className="mt-1 text-xl font-bold text-white">{measurement.unmapped}</div>
          </div>
        </div>

        {measurement.mappedBy.length > 0 && (
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] font-bold text-white/50 uppercase tracking-wider">Mapped By</div>
            <div className="mt-1 space-y-0.5">
              {measurement.mappedBy.map((l) => (
                <div key={l} className="text-[9px] text-white/50 truncate">{l}</div>
              ))}
            </div>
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
