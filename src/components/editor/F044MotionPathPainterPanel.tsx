import { PenTool, CheckCircle, AlertTriangle, X } from "lucide-react";
import { useEditor } from "./EditorContext";
import { useState } from "react";
import { measureF044 } from "@/lib/editor-scene-analysis";
import { MotionPathPainter } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";


function fmt(n: number, d = 0) { return n.toFixed(d); }

export function F044MotionPathPainterPanel({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip } = useEditor();
  const clip = selectedClipId ? getSelectedClip() : null;
  const [measuring, setMeasuring] = useState(true);
  const measurement: MotionPathPainter = measuring
    ? measureF044(buildEditorState({ selectedClipId, getSelectedClip }))
    : ({} as MotionPathPainter);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <PenTool className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F044 Motion Path Painter</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {["strokes", "points", "painted"].map((t) => (
          <button key={t} type="button" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap border border-transparent text-white/35 hover:text-white/55 hover:bg-white/5 transition-all">
            <PenTool className="size-3" />
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        {!clip ? (
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-4 text-center">
            <p className="text-sm font-semibold text-white/60">No clip selected</p>
            <p className="text-[10px] text-white/25 mt-1">Select a clip with transform keyframes</p>
            <button onClick={onClose} className="text-xs text-gold/70 font-medium hover:text-gold mt-3">Dismiss</button>
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
              <div className="text-[10px] font-bold text-white/50 uppercase tracking-wider">Waypoints ({measurement.strokes})</div>
              <div className="mt-2 flex gap-[1px]">
                {measurement.points.slice(0, 20).map((p, i) => (
                  <div
                    key={i}
                    className="h-[4px] rounded-sm bg-gradient-to-r from-gold to-amber-400"
                    style={{ width: `${100 / Math.min(20, measurement.points.length)}%` }}
                  />
                ))}
                {measurement.points.length > 20 && (
                  <div className="text-[8px] text-white/30 px-1">+{measurement.points.length - 20} more</div>
                )}
              </div>
            </div>

            <div className={`rounded-xl border p-3 ${measurement.strokes === 0 ? "border-red-500/25 bg-red/5" : "border-emerald-500/25 bg-emerald/5"}`}>
              <div className="flex items-center gap-2">
                {measurement.strokes === 0 ? <AlertTriangle className="size-3 text-red-400" /> : <CheckCircle className="size-3 text-emerald-400" />}
                <span className={`text-[10px] font-bold ${measurement.strokes === 0 ? "text-red-400" : "text-emerald-400"}`}>
                  {measurement.strokes === 0 ? "No path points" : "Path painted"}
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
