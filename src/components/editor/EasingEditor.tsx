import { useState, useCallback } from "react";
import { Check, Diamond } from "lucide-react";
import { useEditor, type ClipKeyframe } from "./EditorContext";
import { easeToBezier, evaluateCubicBezier } from "@/lib/engine/keyframe-engine";

/* ─── SVG Bézier curve preview ─── */

function EasingCurveSVG({ ease, active }: { ease: ClipKeyframe["ease"]; active?: boolean }) {
  const { cp1x, cp1y, cp2x, cp2y } = easeToBezier(ease);

  // Generate curve path points
  const points: string[] = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const solved = ease === "linear" ? t : (() => {
      // Approximate x → t mapping for visual
      let lo = 0, hi = 1, tt = t;
      for (let j = 0; j < 12; j++) {
        const u = 1 - tt;
        const bx = 3 * u * u * t * cp1x + 3 * u * t * t * cp2x + tt * tt * tt;
        if (Math.abs(bx - t) < 1e-4) break;
        if (bx < t) lo = tt; else hi = tt;
        tt = (lo + hi) / 2;
      }
      return tt;
    })();
    const y = ease === "linear" ? t : evaluateCubicBezier(solved, cp1x, cp1y, cp2x, cp2y);
    // SVG coords: x=0..120, y=120..0 (inverted)
    points.push(`${i === 0 ? "M" : "L"} ${t * 120} ${120 - y * 120}`);
  }

  return (
    <svg viewBox="0 0 120 120" className="w-full h-full">
      {/* Grid */}
      <line x1="0" y1="120" x2="120" y2="120" stroke="oklch(0.25 0.01 265)" strokeWidth="1" />
      <line x1="0" y1="0" x2="0" y2="120" stroke="oklch(0.25 0.01 265)" strokeWidth="1" />
      {/* Diagonal reference */}
      <line x1="0" y1="120" x2="120" y2="0" stroke="oklch(0.20 0.01 265)" strokeWidth="0.5" strokeDasharray="3,3" />
      {/* Curve */}
      <path d={points.join(" ")} fill="none" stroke={active ? "oklch(0.82 0.16 72)" : "oklch(0.50 0.10 190)"} strokeWidth="2.5" strokeLinecap="round" />
      {/* Control point handles */}
      {!active && ease !== "linear" && (
        <>
          <circle cx={cp1x * 120} cy={120 - cp1y * 120} r="3" fill="oklch(0.50 0.10 190)" opacity="0.4" />
          <circle cx={cp2x * 120} cy={120 - cp2y * 120} r="3" fill="oklch(0.50 0.10 190)" opacity="0.4" />
        </>
      )}
    </svg>
  );
}

/* ─── Easing definitions ─── */

interface EasingDef {
  id: ClipKeyframe["ease"];
  label: string;
  tier: "free" | "premium" | "premium_plus";
  desc: string;
}

const EASINGS: EasingDef[] = [
  { id: "linear", label: "Linear", tier: "free", desc: "Constant speed" },
  { id: "ease-in", label: "Ease In", tier: "free", desc: "Starts slow" },
  { id: "ease-out", label: "Ease Out", tier: "free", desc: "Ends slow" },
  { id: "ease-in-out", label: "Ease In/Out", tier: "free", desc: "Smooth both ends" },
  { id: "smooth", label: "Smooth", tier: "free", desc: "Default smooth" },
  { id: "spring", label: "Spring", tier: "premium", desc: "Overshoot bounce" },
  { id: "elastic", label: "Elastic", tier: "premium", desc: "Rubber band" },
  { id: "bounce", label: "Bounce", tier: "premium", desc: "Bounce effect" },
];

export function EasingEditor({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip, setKeyframeData } = useEditor();
  const clip = getSelectedClip();

  const [selectedEasing, setSelectedEasing] = useState<ClipKeyframe["ease"]>("smooth");

  const applyEasingToAll = useCallback(() => {
    if (!clip) return;
    const keyframes = clip.keyframeData ?? [];
    if (keyframes.length === 0) return;
    const updated = keyframes.map((kf) => ({ ...kf, ease: selectedEasing }));
    setKeyframeData(clip.id, updated);
    onClose();
  }, [clip, selectedEasing, setKeyframeData, onClose]);

  const applyEasingToProperty = useCallback((property: string) => {
    if (!clip) return;
    const keyframes = clip.keyframeData ?? [];
    const updated = keyframes.map((kf) =>
      kf.property === property ? { ...kf, ease: selectedEasing } : kf,
    );
    setKeyframeData(clip.id, updated);
  }, [clip, selectedEasing, setKeyframeData]);

  const keyframeProps = clip?.keyframeData
    ? [...new Set(clip.keyframeData.map((kf) => kf.property))]
    : [];

  return (
    <div className="pb-4">
      {/* Preview of selected easing */}
      <div className="mx-3 mb-3 rounded-xl border border-border/20 bg-[oklch(0.10_0.01_265)] p-3">
        <div className="flex items-center gap-2 mb-2">
          <Diamond className="size-3 text-gold" />
          <span className="text-[10px] font-bold text-foreground/70">Easing Preview</span>
          <div className="flex-1" />
          <span className="text-[9px] font-bold text-gold capitalize">{selectedEasing}</span>
        </div>
        <div className="w-full aspect-square max-w-[160px] mx-auto">
          <EasingCurveSVG ease={selectedEasing} active />
        </div>
      </div>

      {/* Easing grid */}
      <div className="grid grid-cols-3 gap-1.5 px-3 pb-3">
        {EASINGS.map((e) => (
          <button key={e.id} type="button" onClick={() => setSelectedEasing(e.id)}
            className={`flex flex-col items-center rounded-xl border p-2 transition-all active:scale-95 ${
              selectedEasing === e.id ? "border-gold/40 bg-gold/10" : "border-border/15 hover:border-border/30"
            }`}>
            <div className="w-full aspect-square max-w-[48px] mb-1">
              <EasingCurveSVG ease={e.id} active={selectedEasing === e.id} />
            </div>
            <span className={`text-[8px] font-bold ${selectedEasing === e.id ? "text-gold" : "text-foreground/60"}`}>{e.label}</span>
            <span className="text-[6px] text-muted-foreground/35">{e.desc}</span>
            {e.tier !== "free" && (
              <span className="text-[5px] text-gold/40 uppercase mt-0.5">
                {e.tier === "premium" ? "PRO" : "PRO+"}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Apply buttons */}
      <div className="px-3 space-y-2">
        <button type="button" onClick={applyEasingToAll} disabled={!clip || (clip.keyframeData?.length ?? 0) === 0}
          className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-gold/15 border border-gold/25 py-2 text-[9px] font-bold text-gold disabled:opacity-30 active:scale-98 transition-all">
          <Check className="size-3" />
          Apply to All Keyframes
        </button>

        {keyframeProps.length > 0 && (
          <div className="space-y-1">
            <p className="text-[8px] font-bold tracking-[0.12em] uppercase text-foreground/40 px-1">Apply to Property</p>
            {keyframeProps.map((prop) => (
              <button key={prop} type="button" onClick={() => applyEasingToProperty(prop)}
                className="w-full flex items-center justify-between rounded-lg border border-border/15 bg-[oklch(0.12_0.01_265)] px-3 py-2 text-[9px] hover:border-gold/20 active:scale-98 transition-all">
                <span className="font-medium text-foreground/60 capitalize">{prop}</span>
                <span className="text-gold/60">→ {selectedEasing}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
