import { useState, useCallback } from "react";
import { MoveRight, Check, RotateCcw, Sparkles } from "lucide-react";
import { useEditor, type ClipKeyframe } from "./EditorContext";

/* ─── Preset keyframe generator ─── */

interface MotionPreset {
  name: string;
  desc: string;
  tier: "free" | "premium" | "premium_plus";
  preview: string;
  generate: (durationSec: number) => ClipKeyframe[];
}

const PRESETS: MotionPreset[] = [
  // FREE — Core Motion
  {
    name: "Smooth Push",
    desc: "Gentle push in",
    tier: "free",
    preview: "linear-gradient(135deg, #3b82f622, #3b82f644)",
    generate: (d) => [
      { id: `sp_0`, time: 0, property: "scale", value: 100, ease: "smooth" },
      { id: `sp_1`, time: d, property: "scale", value: 120, ease: "smooth" },
    ],
  },
  {
    name: "Smooth Pull",
    desc: "Gentle pull out",
    tier: "free",
    preview: "linear-gradient(135deg, #3b82f644, #3b82f622)",
    generate: (d) => [
      { id: `spl_0`, time: 0, property: "scale", value: 120, ease: "smooth" },
      { id: `spl_1`, time: d, property: "scale", value: 100, ease: "smooth" },
    ],
  },
  {
    name: "Fast Push",
    desc: "Quick punch in",
    tier: "free",
    preview: "linear-gradient(135deg, #f59e0b22, #f59e0b44)",
    generate: (d) => [
      { id: `fp_0`, time: 0, property: "scale", value: 100, ease: "ease-out" },
      { id: `fp_1`, time: d * 0.5, property: "scale", value: 130, ease: "ease-out" },
      { id: `fp_2`, time: d, property: "scale", value: 120, ease: "smooth" },
    ],
  },
  {
    name: "Fast Pull",
    desc: "Quick snap back",
    tier: "free",
    preview: "linear-gradient(135deg, #f59e0b44, #f59e0b22)",
    generate: (d) => [
      { id: `fpl_0`, time: 0, property: "scale", value: 130, ease: "ease-in" },
      { id: `fpl_1`, time: d * 0.6, property: "scale", value: 95, ease: "ease-out" },
      { id: `fpl_2`, time: d, property: "scale", value: 100, ease: "smooth" },
    ],
  },
  {
    name: "Cinematic Zoom",
    desc: "Slow dramatic zoom",
    tier: "free",
    preview: "linear-gradient(135deg, #8b5cf622, #8b5cf644)",
    generate: (d) => [
      { id: `cz_0`, time: 0, property: "scale", value: 100, ease: "linear" },
      { id: `cz_1`, time: d, property: "scale", value: 125, ease: "linear" },
    ],
  },
  {
    name: "Dynamic Zoom",
    desc: "Energy zoom effect",
    tier: "free",
    preview: "linear-gradient(135deg, #ec489922, #ec489944)",
    generate: (d) => [
      { id: `dz_0`, time: 0, property: "scale", value: 100, ease: "ease-in" },
      { id: `dz_1`, time: d * 0.3, property: "scale", value: 140, ease: "ease-out" },
      { id: `dz_2`, time: d * 0.6, property: "scale", value: 110, ease: "smooth" },
      { id: `dz_3`, time: d, property: "scale", value: 120, ease: "smooth" },
    ],
  },
  {
    name: "Punch",
    desc: "Quick impact zoom",
    tier: "free",
    preview: "linear-gradient(135deg, #ef444422, #ef444444)",
    generate: (d) => [
      { id: `pu_0`, time: 0, property: "scale", value: 100, ease: "ease-out" },
      { id: `pu_1`, time: d * 0.2, property: "scale", value: 150, ease: "ease-out" },
      { id: `pu_2`, time: d, property: "scale", value: 130, ease: "smooth" },
    ],
  },
  {
    name: "Bounce",
    desc: "Bouncy movement",
    tier: "free",
    preview: "linear-gradient(135deg, #10b98122, #10b98144)",
    generate: (d) => [
      { id: `bo_0`, time: 0, property: "y", value: 0, ease: "ease-out" },
      { id: `bo_1`, time: d * 0.3, property: "y", value: -20, ease: "ease-out" },
      { id: `bo_2`, time: d * 0.5, property: "y", value: 5, ease: "ease-in" },
      { id: `bo_3`, time: d * 0.7, property: "y", value: -8, ease: "ease-out" },
      { id: `bo_4`, time: d, property: "y", value: 0, ease: "smooth" },
    ],
  },
  {
    name: "Shake",
    desc: "Camera shake",
    tier: "free",
    preview: "linear-gradient(135deg, #6b728022, #6b728044)",
    generate: (d) => [
      { id: `sh_0`, time: 0, property: "x", value: 0, ease: "linear" },
      { id: `sh_1`, time: d * 0.1, property: "x", value: 8, ease: "linear" },
      { id: `sh_2`, time: d * 0.2, property: "x", value: -6, ease: "linear" },
      { id: `sh_3`, time: d * 0.3, property: "x", value: 5, ease: "linear" },
      { id: `sh_4`, time: d * 0.4, property: "x", value: -4, ease: "linear" },
      { id: `sh_5`, time: d * 0.5, property: "x", value: 3, ease: "linear" },
      { id: `sh_6`, time: d * 0.7, property: "x", value: -1, ease: "linear" },
      { id: `sh_7`, time: d, property: "x", value: 0, ease: "smooth" },
    ],
  },
  {
    name: "Swing",
    desc: "Pendulum motion",
    tier: "free",
    preview: "linear-gradient(135deg, #f9731622, #f9731644)",
    generate: (d) => [
      { id: `sw_0`, time: 0, property: "rotation", value: 0, ease: "ease-in-out" },
      { id: `sw_1`, time: d * 0.25, property: "rotation", value: 8, ease: "ease-in-out" },
      { id: `sw_2`, time: d * 0.5, property: "rotation", value: -6, ease: "ease-in-out" },
      { id: `sw_3`, time: d * 0.75, property: "rotation", value: 3, ease: "ease-in-out" },
      { id: `sw_4`, time: d, property: "rotation", value: 0, ease: "smooth" },
    ],
  },
  {
    name: "Float",
    desc: "Gentle floating",
    tier: "free",
    preview: "linear-gradient(135deg, #06b6d422, #06b6d444)",
    generate: (d) => [
      { id: `fl_0`, time: 0, property: "y", value: 0, ease: "ease-in-out" },
      { id: `fl_1`, time: d * 0.5, property: "y", value: -12, ease: "ease-in-out" },
      { id: `fl_2`, time: d, property: "y", value: 0, ease: "ease-in-out" },
    ],
  },
  {
    name: "Drift",
    desc: "Slow drift movement",
    tier: "free",
    preview: "linear-gradient(135deg, #64748b22, #64748b44)",
    generate: (d) => [
      { id: `dr_0`, time: 0, property: "x", value: 0, ease: "linear" },
      { id: `dr_1`, time: d, property: "x", value: 20, ease: "linear" },
      { id: `dr_2`, time: 0, property: "y", value: 0, ease: "linear" },
      { id: `dr_3`, time: d, property: "y", value: -10, ease: "linear" },
    ],
  },
  {
    name: "Snap",
    desc: "Fast snap to position",
    tier: "free",
    preview: "linear-gradient(135deg, #fbbf2422, #fbbf2444)",
    generate: (d) => [
      { id: `sn_0`, time: 0, property: "x", value: -50, ease: "ease-out" },
      { id: `sn_1`, time: d * 0.4, property: "x", value: 5, ease: "ease-out" },
      { id: `sn_2`, time: d, property: "x", value: 0, ease: "smooth" },
    ],
  },
  {
    name: "Pop",
    desc: "Quick pop scale",
    tier: "free",
    preview: "linear-gradient(135deg, #a855f722, #a855f744)",
    generate: (d) => [
      { id: `po_0`, time: 0, property: "scale", value: 0, ease: "ease-out" },
      { id: `po_1`, time: d * 0.5, property: "scale", value: 130, ease: "ease-out" },
      { id: `po_2`, time: d * 0.7, property: "scale", value: 100, ease: "smooth" },
      { id: `po_3`, time: d, property: "scale", value: 100, ease: "smooth" },
    ],
  },
  {
    name: "Elastic",
    desc: "Rubber band bounce",
    tier: "free",
    preview: "linear-gradient(135deg, #f4364c22, #f4364c44)",
    generate: (d) => [
      { id: `el_0`, time: 0, property: "scale", value: 100, ease: "ease-out" },
      { id: `el_1`, time: d * 0.3, property: "scale", value: 140, ease: "ease-out" },
      { id: `el_2`, time: d * 0.5, property: "scale", value: 85, ease: "ease-in-out" },
      { id: `el_3`, time: d * 0.7, property: "scale", value: 115, ease: "ease-out" },
      { id: `el_4`, time: d * 0.85, property: "scale", value: 95, ease: "smooth" },
      { id: `el_5`, time: d, property: "scale", value: 100, ease: "smooth" },
    ],
  },
  {
    name: "Camera Move",
    desc: "Smooth camera pan",
    tier: "free",
    preview: "linear-gradient(135deg, #22c55e22, #22c55e44)",
    generate: (d) => [
      { id: `cm_0`, time: 0, property: "x", value: -20, ease: "smooth" },
      { id: `cm_1`, time: d, property: "x", value: 20, ease: "smooth" },
    ],
  },
  {
    name: "Handheld",
    desc: "Natural handheld shake",
    tier: "free",
    preview: "linear-gradient(135deg, #78716c22, #78716c44)",
    generate: (d) => {
      const kfs: ClipKeyframe[] = [];
      const steps = 8;
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * d;
        const decay = 1 - i / steps;
        kfs.push(
          { id: `hh_x_${i}`, time: t, property: "x", value: Math.sin(i * 2.7) * 3 * decay, ease: "linear" },
          { id: `hh_y_${i}`, time: t, property: "y", value: Math.cos(i * 1.9) * 2 * decay, ease: "linear" },
          { id: `hh_r_${i}`, time: t, property: "rotation", value: Math.sin(i * 3.1) * 0.5 * decay, ease: "linear" },
        );
      }
      return kfs;
    },
  },
  {
    name: "Rotation",
    desc: "Smooth rotation",
    tier: "free",
    preview: "linear-gradient(135deg, #eab30822, #eab30844)",
    generate: (d) => [
      { id: `ro_0`, time: 0, property: "rotation", value: 0, ease: "smooth" },
      { id: `ro_1`, time: d, property: "rotation", value: 360, ease: "linear" },
    ],
  },
  {
    name: "Orbit",
    desc: "Orbital movement",
    tier: "premium",
    preview: "linear-gradient(135deg, #0ea5e922, #0ea5e944)",
    generate: (d) => {
      const kfs: ClipKeyframe[] = [];
      const steps = 12;
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * d;
        const angle = (i / steps) * Math.PI * 2;
        kfs.push(
          { id: `orb_x_${i}`, time: t, property: "x", value: Math.cos(angle) * 30, ease: "linear" },
          { id: `orb_y_${i}`, time: t, property: "y", value: Math.sin(angle) * 20, ease: "linear" },
        );
      }
      return kfs;
    },
  },
  {
    name: "Parallax",
    desc: "Depth parallax",
    tier: "premium",
    preview: "linear-gradient(135deg, #d946ef22, #d946ef44)",
    generate: (d) => [
      { id: `pa_0`, time: 0, property: "scale", value: 110, ease: "smooth" },
      { id: `pa_1`, time: d, property: "scale", value: 100, ease: "smooth" },
      { id: `pa_2`, time: 0, property: "x", value: -15, ease: "smooth" },
      { id: `pa_3`, time: d, property: "x", value: 15, ease: "smooth" },
      { id: `pa_4`, time: 0, property: "opacity", value: 80, ease: "smooth" },
      { id: `pa_5`, time: d, property: "opacity", value: 100, ease: "smooth" },
    ],
  },
];

export function MotionPresets({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip, setKeyframeData } = useEditor();
  const clip = getSelectedClip();
  const [selected, setSelected] = useState<string | null>(null);
  const [duration, setDuration] = useState(1);

  const selectedPreset = PRESETS.find((p) => p.name === selected);

  const applyPreset = useCallback(() => {
    if (!clip || !selectedPreset) return;
    const keyframes = selectedPreset.generate(clip.durationSec * duration);
    // Merge: replace same-property keyframes within the animation range
    const existing = clip.keyframeData ?? [];
    const endT = clip.durationSec * duration;
    const affectedProps = new Set(keyframes.map((kf) => kf.property));
    const filtered = existing.filter(
      (ekf) => !affectedProps.has(ekf.property) || ekf.time > endT,
    );
    setKeyframeData(clip.id, [...filtered, ...keyframes]);
    onClose();
  }, [clip, selectedPreset, duration, setKeyframeData, onClose]);

  return (
    <div className="pb-4">
      <div className="grid grid-cols-2 gap-1.5 p-3">
        {PRESETS.map((p) => (
          <button key={p.name} type="button" onClick={() => setSelected(p.name)}
            className={`group relative flex flex-col overflow-hidden rounded-xl border transition-all active:scale-95 ${selected === p.name ? "border-gold/40" : "border-border/15 hover:border-border/30"}`}>
            <div className="w-full h-16 relative flex items-center justify-center" style={{ background: p.preview }}>
              <MoveRight className="size-4 text-foreground/20 group-hover:text-foreground/40 transition-colors" />
              {selected === p.name && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                  <div className="size-6 rounded-full bg-gold flex items-center justify-center"><Check className="size-3 text-black" /></div>
                </div>
              )}
            </div>
            <div className="px-2 py-1.5 bg-[oklch(0.12_0.01_265)]">
              <span className="text-[8px] font-bold text-foreground/60 block">{p.name}</span>
              <span className="text-[7px] text-muted-foreground/35">{p.desc}</span>
              {p.tier !== "free" && (
                <span className="text-[6px] text-gold/50 uppercase mt-0.5 block">
                  {p.tier === "premium" ? "PRO" : "PRO+"}
                </span>
              )}
            </div>
          </button>
        ))}
      </div>

      {/* Apply panel */}
      {selectedPreset && (
        <div className="mx-3 p-3 rounded-xl border border-gold/20 bg-gold/[0.03] space-y-2">
          <div className="flex items-center gap-2">
            <Sparkles className="size-3 text-gold" />
            <span className="flex-1 text-[10px] font-bold text-foreground/70">{selectedPreset.name}</span>
            <button type="button" onClick={() => setSelected(null)} className="text-[8px] text-muted-foreground/40">Clear</button>
          </div>
          <p className="text-[8px] text-muted-foreground/40">{selectedPreset.desc}</p>

          {/* Duration slider */}
          <div className="flex items-center gap-2">
            <span className="text-[8px] text-muted-foreground/50 w-12">Duration</span>
            <input type="range" min={0.2} max={1} step={0.1} value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="flex-1 h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
            <span className="text-[8px] tabular-nums text-muted-foreground/50 w-8 text-right">{Math.round(duration * 100)}%</span>
          </div>

          <button type="button" onClick={applyPreset} disabled={!clip}
            className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-gold/15 border border-gold/25 py-2 text-[9px] font-bold text-gold disabled:opacity-30 active:scale-98 transition-all">
            <Check className="size-3" />
            Apply {selectedPreset.name}
          </button>
        </div>
      )}
    </div>
  );
}
