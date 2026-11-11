import { useEditor } from "./EditorContext";
import { useState } from "react";
import { measureF027 } from "@/lib/editor-scene-analysis";
import { MotionArcStabilizerMeasurement } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import { X, Gauge, RotateCcw, ArrowRightLeft, Maximize2, AlertTriangle } from "lucide-react";

function fmt(n: number, d = 2) { return n.toFixed(d); }

export function F027MotionArcStabilizerPanel({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip } = useEditor();
  const clip = selectedClipId ? getSelectedClip() : null;
  const [measuring, setMeasuring] = useState(true);
  const measurement: MotionArcStabilizerMeasurement = measuring
    ? measureF027(buildEditorState({ selectedClipId, getSelectedClip }))
    : ({} as MotionArcStabilizerMeasurement);

  const bars = [
    { label: "Motion Score", value: measurement.motionScore, color: "from-sky-400 to-blue-500" },
    { label: "Arc Angle", value: measurement.arcAngleDeg / 90, color: "from-amber-400 to-orange-500" },
    { label: "Settle Score", value: measurement.settleScore, color: "from-emerald-400 to-green-500" },
  ];

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Gauge className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F027 Motion Arc Stabilizer</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {["motion", "arc", "settle"].map((t) => (
          <button key={t} type="button" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap border border-transparent text-white/35 hover:text-white/55 hover:bg-white/5 transition-all">
            <Gauge className="size-3" />
            {t === "motion" ? "Motion" : t === "arc" ? "Arc" : "Settle"}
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
            <div className="grid grid-cols-3 gap-3">
              {bars.map((b) => (
                <div key={b.label} className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                  <div className="text-[8px] text-white/40">{b.label}</div>
                  <div className="mt-1 text-xl font-bold text-white">{fmt(b.value * 100, 0)}%</div>
                  <div className="mt-2 h-1.5 rounded-full bg-[#1a1a24] overflow-hidden">
                    <div className={`h-full rounded-full bg-gradient-to-r ${b.color}`} style={{ width: `${b.value * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
              <div className="text-[10px] font-bold text-white/50 uppercase tracking-wider">Dominant Axis</div>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] font-medium text-white">{measurement.dominantAxis}</span>
                <ArrowRightLeft className="size-3 text-gold/60" />
                <span className="text-[10px] text-white/60">arc ≈ {fmt(measurement.arcAngleDeg, 1)}°</span>
              </div>
            </div>

            <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
              <div className="text-[10px] font-bold text-white/50 uppercase tracking-wider">Recommendation</div>
              <div className="mt-1 text-[10px] text-white/70">{measurement.recommendedAction}</div>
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
