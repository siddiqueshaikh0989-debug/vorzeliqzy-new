import { useEditor } from "./EditorContext";
import { useState } from "react";
import { measureF035 } from "@/lib/editor-scene-analysis";
import { VisualLeadIn } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import { X, ArrowRightLeft, ZoomIn, ZoomOut, AlertTriangle, CheckCircle } from "lucide-react";

function fmt(n: number, d = 0) { return n.toFixed(d); }

export function F035VisualLeadInPanel({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip } = useEditor();
  const clip = selectedClipId ? getSelectedClip() : null;
  const [measuring, setMeasuring] = useState(true);
  const measurement: VisualLeadIn = measuring
    ? measureF035(buildEditorState({ selectedClipId, getSelectedClip }))
    : ({} as VisualLeadIn);

  const dirConfig: Record<VisualLeadIn["leadDirection"], { color: string; icon: typeof ArrowRightLeft }> = {
    "zoom-in": { color: "text-emerald-400", icon: ZoomIn },
    "zoom-out": { color: "text-amber-400", icon: ZoomOut },
    in: { color: "text-blue-400", icon: ArrowRightLeft },
    out: { color: "text-muted-foreground", icon: ArrowRightLeft },
    none: { color: "text-red-400", icon: AlertTriangle },
  };

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <ArrowRightLeft className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F035 Visual Lead-In</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {["direction", "count", "predicted"].map((t) => (
          <button key={t} type="button" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap border border-transparent text-white/35 hover:text-white/55 hover:bg-white/5 transition-all">
            <ArrowRightLeft className="size-3" />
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
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="text-[8px] text-white/40">Lead Count</div>
                <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.leadCount)}</div>
              </div>
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="text-[8px] text-white/40">Direction</div>
                <div className="mt-1 flex items-center gap-2">
                  {(() => {
                    const cfg = dirConfig[measurement.leadDirection];
                    if (!cfg) return null;
                    return <cfg.icon className={"size-3 " + cfg.color} />;
                  })()}
                  <span className="text-[10px] font-medium text-white">{measurement.leadDirection}</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
              <div className="text-[10px] font-bold text-white/50 uppercase tracking-wider">Predicted At</div>
              <div className="mt-1 text-[10px] text-white/70">{measurement.predictedAt}</div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
