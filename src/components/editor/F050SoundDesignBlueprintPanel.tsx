import { useEditor } from "./EditorContext";
import { useState } from "react";
import { measureF050 } from "@/lib/editor-scene-analysis";
import { SoundDesignBlueprint } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import { X, Waves, AlertTriangle, CheckCircle, Square } from "lucide-react";

function fmt(n: number, d = 2) { return n.toFixed(d); }

export function F050SoundDesignBlueprintPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);

  const measurement: SoundDesignBlueprint = measuring
    ? measureF050(buildEditorState({ selectedClips, selectedTrackId: null, selectedClipId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as SoundDesignBlueprint);

  const bandColors: Record<string, string> = {
    sub: "bg-violet-500",
    lowMid: "bg-indigo-500",
    mid: "bg-blue-500",
    highMid: "bg-cyan-500",
    air: "bg-slate-400",
  };

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Waves className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F050 Sound Design Blueprint</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {["overall", "sub", "lowMid", "mid", "highMid", "air"].map((t) => (
          <button key={t} type="button" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap border border-transparent text-white/35 hover:text-white/55 hover:bg-white/5 transition-all">
            {t === "overall" ? <Waves className="size-3" /> : t === "sub" ? <Waves className="size-3" /> : <Square className="size-3" />}
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Total Duration</div>
            <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.totalDuration)}s</div>
          </div>
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
            <div className="text-[8px] text-white/40">Overall Density</div>
            <div className="mt-1 text-xl font-bold text-gold">{fmt(measurement.overallDensity, 3)}</div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-[8px] text-white/40 font-bold uppercase">Per-band portrait</div>
          {measurement.bands.map((b) => (
            <div key={b.band} className="flex items-center gap-2 rounded-lg border border-border/20 bg-[#0d0d14] px-3 py-2">
              <div className={`w-2.5 h-2.5 rounded-full ${bandColors[b.band] ?? "bg-slate-500"}`} />
              <div className="flex-1">
                <div className="text-[10px] text-white/80 font-medium">{b.band}</div>
                <div className="text-[8px] text-white/30">{fmt(b.density, 3)} density · {fmt(b.peak, 3)} peak</div>
              </div>
              <div className="h-1.5 flex-1 rounded-full bg-[#1a1a24] overflow-hidden">
                <div className="h-full rounded-full bg-gold" style={{ width: `${Math.min(100, b.density * 100)}%` }} />
              </div>
              <span className={`text-[8px] font-bold ${b.status === "ok" ? "text-emerald-400" : b.status === "warning" ? "text-amber-400" : "text-rose-400"}`}>
                {b.status}
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {measurement.blockReasons.length === 0 ? (
            <CheckCircle className="size-3 text-emerald-400" />
          ) : (
            <AlertTriangle className="size-3 text-amber-400" />
          )}
          <span className={`text-[10px] font-bold ${measurement.blockReasons.length === 0 ? "text-emerald-400" : "text-amber-400"}`}>
            {measurement.blockReasons.length === 0 ? "Blueprint ready" : "Warnings flagged"}
          </span>
        </div>

        {measurement.blockReasons.length > 0 && (
          <div className="space-y-1">
            {measurement.blockReasons.map((r, i) => (
              <div key={i} className="text-[9px] text-amber-300/70 pl-5 border-l border-amber-500/20">{r}</div>
            ))}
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
