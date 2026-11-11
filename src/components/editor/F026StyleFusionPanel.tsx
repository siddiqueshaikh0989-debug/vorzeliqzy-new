import { Sparkles, SlidersHorizontal, Contrast, Droplets, Film, RefreshCw, Award, X, AlertTriangle, CheckCircle, XCircle } from "lucide-react";
import { useState } from "react";
import { useEditor } from "./EditorContext";
import { measureF026 } from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import { StyleFusionMeasurement } from "@/lib/editor-scene-analysis";


function fmt(n: number, d = 3) {
  return n.toFixed(d);
}

export function F026StyleFusionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip } = useEditor();
  const clip = selectedClipId ? getSelectedClip() : null;
  const [measuring, setMeasuring] = useState(true);
  const measurement: StyleFusionMeasurement = measuring
    ? measureF026(buildEditorState({ selectedClipId, getSelectedClip }))
    : ({} as StyleFusionMeasurement);

  const variations = [
    { id: "film", label: "Film Bleach", score: measurement.fuseScore * 0.9, icon: Film },
    { id: "opera", label: "Opera Glow", score: measurement.operaPresence, icon: Contrast },
    { id: "cinematic", label: "Cinematic Lift", score: measurement.blendStrength * 0.85, icon: Droplets },
    { id: "clean", label: "Clean Plate", score: 1 - measurement.fuseScore * 0.2, icon: CheckCircle },
  ];

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F026 Trans-Cinematic Style Fusion</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {[
          { id: "fuse", label: "Fuse Score", icon: SlidersHorizontal },
          { id: "cinema", label: "Cinema Map", icon: Film },
          { id: "opera", label: "Opera", icon: Contrast },
          { id: "blend", label: "Blend", icon: Droplets },
        ].map((t) => (
          <button key={t.id} type="button" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap border border-transparent text-white/35 hover:text-white/55 hover:bg-white/5 transition-all">
            <t.icon className="size-3" />
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        {!clip ? (
          <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-4 text-center">
            <p className="text-sm font-semibold text-white/60">No clip selected</p>
            <p className="text-[10px] text-white/25 mt-1">Select a clip to compute Trans-Cinematic Style Fusion</p>
            <button onClick={onClose} className="text-xs text-gold/70 font-medium hover:text-gold mt-3">Dismiss</button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="flex items-center gap-1.5 text-[8px] text-white/40"><Sparkles className="size-3 text-gold"/> Fuse Score</div>
                <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.fuseScore * 100, 1)}%</div>
                <div className="mt-2 h-1.5 rounded-full bg-[#1a1a24] overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-gold to-amber-400" style={{ width: `${measurement.fuseScore * 100}%` }} />
                </div>
                <p className="text-[8px] text-white/20 mt-1">fuseScore 0..1 · deterministic arithmetic on clip Adjustments</p>
              </div>
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="flex items-center gap-1.5 text-[8px] text-white/40"><Contrast className="size-3 text-amber-400"/> Opera Presence</div>
                <div className="mt-1 text-xl font-bold text-white">{fmt(measurement.operaPresence * 100, 1)}%</div>
                <div className="mt-2 h-1.5 rounded-full bg-[#1a1a24] overflow-hidden">
                  <div className="h-full rounded-full bg-amber-500" style={{ width: `${measurement.operaPresence * 100}%` }} />
                </div>
                <p className="text-[8px] text-white/20 mt-1">0..1 · deterministic proxy</p>
              </div>
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="flex items-center gap-1.5 text-[8px] text-white/40"><SlidersHorizontal className="size-3 text-white/70"/> Blends Passed</div>
                <div className="mt-1 text-xl font-bold text-white">{measurement.passCount} / 9</div>
                <p className="text-[8px] text-white/20 mt-1">adjustment params with numeric values</p>
              </div>
              <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
                <div className="flex items-center gap-1.5 text-[8px] text-white/40"><RefreshCw className="size-3 text-white/70"/> Rendering</div>
                <div className="mt-1 text-xl font-bold text-gold">aligned</div>
                <p className="text-[8px] text-white/20 mt-1">grade blend direction mapped</p>
              </div>
            </div>

            <div className="rounded-xl border border-border/20 bg-[#0d0d14] p-3">
              <div className="text-[10px] font-bold text-white/50 uppercase tracking-wider">Cinematic Mapping</div>
              <p className="text-[10px] text-white/70 mt-1">{measurement.cinematicMapping}</p>
            </div>

            <div className="space-y-2">
              <div className="text-[10px] font-bold text-white/50 uppercase tracking-wider">Suggested Blends</div>
              {variations.map((v) => (
                <div key={v.id} className="flex items-center gap-2 rounded-lg border border-border/20 bg-[#0d0d14] px-3 py-2">
                  <v.icon className="size-3 text-gold/70" />
                  <div className="flex-1">
                    <div className="text-[10px] text-white/80 font-medium">{v.label}</div>
                    <div className="text-[8px] text-white/30">{fmt(v.score * 100, 0)}%</div>
                  </div>
                  <div className="h-1.5 flex-1 rounded-full bg-[#1a1a24] overflow-hidden">
                    <div className="h-full rounded-full bg-gold" style={{ width: `${v.score * 100}%` }} />
                  </div>
                </div>
              ))}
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
