import { useEditor } from "./EditorContext";
import { useState } from "react";
import { measureF031 } from "@/lib/editor-scene-analysis";
import { SceneStitch } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import { X, ArrowRightLeft, Film, CheckCircle, AlertTriangle, Zap } from "lucide-react";

function fmt(n: number, d = 0) { return n.toFixed(d); }

export function F031SceneStitchPanel({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip } = useEditor();
  const clip = selectedClipId ? getSelectedClip() : null;
  const [measuring, setMeasuring] = useState(true);
  const measurement: SceneStitch = measuring
    ? measureF031(buildEditorState({ selectedClipId, getSelectedClip }))
    : ({} as SceneStitch);

  const transConfig: Record<string, { color: string; icon: typeof Zap }> = {
    "cross-dissolve": { color: "text-sky-400", icon: Film },
    "dip-to-black": { color: "text-indigo-400", icon: Film },
    cut: { color: "text-muted-foreground", icon: Zap },
  };

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <ArrowRightLeft className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F031 Scene Stitch</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {["score", "transition", "cost"].map((t) => (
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
            <p className="text-[10px] text-white/25 mt-1">Select a clip with transition metadata</p>
            <button onClick={onClose} className="text-xs text-gold/70 font-medium hover:text-gold mt-3">Dismiss</button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="text-[8px] text-white/40">Seam Score</div>
                <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.seamScore * 100, 0)}%</div>
                <div className="mt-2 h-1.5 rounded-full bg-[#1a1a24] overflow-hidden">
                  <div className="h-full rounded-full bg-sky-400" style={{ width: `${measurement.seamScore * 100}%` }} />
                </div>
              </div>
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="text-[8px] text-white/40">Suggested</div>
                <div className="mt-1 text-xl font-bold text-white">{measurement.suggestedTransition}</div>
                <div className="mt-1 text-[8px] text-white/20">{measurement.estimatedCost}</div>
              </div>
            </div>

            <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
              <div className="text-[10px] font-bold text-white/50 uppercase tracking-wider">Transition Preview</div>
              <div className="mt-1 flex items-center gap-2">
                {Object.entries(transConfig).map(([k, v]) => (
                  <button
                    key={k}
                    type="button"
                    className={`rounded-lg px-3 py-1.5 text-[10px] font-medium border ${
                      measurement.suggestedTransition === k
                        ? "border-gold/30 bg-gold/10 text-gold"
                        : "border-border/20 text-white/40 hover:text-white/60 hover:bg-white/5"
                    }`}
                  >
                    <v.icon className="size-3 inline mr-1.5" />
                    {k}
                  </button>
                ))}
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
