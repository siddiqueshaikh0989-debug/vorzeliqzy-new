import { SlidersHorizontal, CheckCircle, AlertTriangle, X } from "lucide-react";
import { useEditor } from "./EditorContext";
import { useState } from "react";
import { measureF043 } from "@/lib/editor-scene-analysis";
import { CameraPathInterpolate } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";


function fmt(n: number, d = 0) { return n.toFixed(d); }

export function F043CameraPathInterpolatorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip } = useEditor();
  const clip = selectedClipId ? getSelectedClip() : null;
  const [measuring, setMeasuring] = useState(true);
  const measurement: CameraPathInterpolate = measuring
    ? measureF043(buildEditorState({ selectedClipId, getSelectedClip }))
    : ({} as CameraPathInterpolate);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <SlidersHorizontal className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F043 Camera Path Interpolator</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {["sampled", "interpolated", "target"].map((t) => (
          <button key={t} type="button" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap border border-transparent text-white/35 hover:text-white/55 hover:bg-white/5 transition-all">
            <SlidersHorizontal className="size-3" />
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        {!clip ? (
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-4 text-center">
            <p className="text-sm font-semibold text-white/60">No clip selected</p>
            <p className="text-[10px] text-white/25 mt-1">Select a clip with keyframe data</p>
            <button onClick={onClose} className="text-xs text-gold/70 font-medium hover:text-gold mt-3">Dismiss</button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="text-[8px] text-white/40">Sampled</div>
                <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.sampled)}</div>
              </div>
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="text-[8px] text-white/40">Interpolated</div>
                <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.interpolated)}</div>
              </div>
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="text-[8px] text-white/40">Target</div>
                <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.targetCount)}</div>
              </div>
            </div>

            <div className={`rounded-xl border p-3 ${measurement.interpolated === 0 ? "border-emerald-500/25 bg-emerald/5" : "border-amber-500/25 bg-amber/5"}`}>
              <div className="flex items-center gap-2">
                {measurement.interpolated === 0 ? <CheckCircle className="size-3 text-emerald-400" /> : <AlertTriangle className="size-3 text-amber-400" />}
                <span className={`text-[10px] font-bold ${measurement.interpolated === 0 ? "text-emerald-400" : "text-amber-400"}`}>
                  {measurement.interpolated === 0 ? "No interpolation needed" : "Interpolation required"}
                </span>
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
