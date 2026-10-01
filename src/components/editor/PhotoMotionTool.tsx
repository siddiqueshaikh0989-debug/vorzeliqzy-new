import { useState, useCallback } from "react";
import {
  Play, Pause, RotateCcw, Check,
  Image, Move, ZoomIn, RotateCw, Sparkles,
} from "lucide-react";
import { useEditor, type ClipKeyframe } from "./EditorContext";

interface PhotoMotionPreset {
  id: string;
  label: string;
  desc: string;
  icon: typeof Move;
  color: string;
  generate: (durationSec: number, intensity: number) => ClipKeyframe[];
}

const MOTION_PRESETS: PhotoMotionPreset[] = [
  {
    id: "ken-burns-in", label: "Ken Burns In", desc: "Slow zoom in", icon: ZoomIn, color: "text-gold",
    generate: (d, int) => {
      const s = 100 + (int / 100) * 20;
      return [
        { id: `kb_in_0`, time: 0, property: "scale", value: 100, ease: "smooth" },
        { id: `kb_in_1`, time: d, property: "scale", value: s, ease: "smooth" },
      ];
    },
  },
  {
    id: "ken-burns-out", label: "Ken Burns Out", desc: "Slow zoom out", icon: ZoomIn, color: "text-gold",
    generate: (d, int) => {
      const s = 100 + (int / 100) * 20;
      return [
        { id: `kb_out_0`, time: 0, property: "scale", value: s, ease: "smooth" },
        { id: `kb_out_1`, time: d, property: "scale", value: 100, ease: "smooth" },
      ];
    },
  },
  {
    id: "pan-left", label: "Pan Left", desc: "Horizontal pan left", icon: Move, color: "text-teal",
    generate: (d, int) => {
      const dist = (int / 100) * 40;
      return [
        { id: `pl_0`, time: 0, property: "x", value: dist, ease: "smooth" },
        { id: `pl_1`, time: d, property: "x", value: -dist, ease: "smooth" },
      ];
    },
  },
  {
    id: "pan-right", label: "Pan Right", desc: "Horizontal pan right", icon: Move, color: "text-teal",
    generate: (d, int) => {
      const dist = (int / 100) * 40;
      return [
        { id: `pr_0`, time: 0, property: "x", value: -dist, ease: "smooth" },
        { id: `pr_1`, time: d, property: "x", value: dist, ease: "smooth" },
      ];
    },
  },
  {
    id: "pan-up", label: "Pan Up", desc: "Vertical pan up", icon: Move, color: "text-purple-400",
    generate: (d, int) => {
      const dist = (int / 100) * 30;
      return [
        { id: `pu_0`, time: 0, property: "y", value: dist, ease: "smooth" },
        { id: `pu_1`, time: d, property: "y", value: -dist, ease: "smooth" },
      ];
    },
  },
  {
    id: "pan-down", label: "Pan Down", desc: "Vertical pan down", icon: Move, color: "text-purple-400",
    generate: (d, int) => {
      const dist = (int / 100) * 30;
      return [
        { id: `pd_0`, time: 0, property: "y", value: -dist, ease: "smooth" },
        { id: `pd_1`, time: d, property: "y", value: dist, ease: "smooth" },
      ];
    },
  },
  {
    id: "zoom-pan", label: "Zoom + Pan", desc: "Combined zoom and pan", icon: Sparkles, color: "text-orange-400",
    generate: (d, int) => {
      const s = 100 + (int / 100) * 15;
      const px = (int / 100) * 20;
      return [
        { id: `zp_0`, time: 0, property: "scale", value: 100, ease: "smooth" },
        { id: `zp_1`, time: d, property: "scale", value: s, ease: "smooth" },
        { id: `zp_2`, time: 0, property: "x", value: -px, ease: "smooth" },
        { id: `zp_3`, time: d, property: "x", value: px, ease: "smooth" },
      ];
    },
  },
  {
    id: "parallax", label: "Parallax", desc: "Depth-based parallax", icon: Sparkles, color: "text-pink-400",
    generate: (d, int) => {
      const px = (int / 100) * 25;
      return [
        { id: `px_0`, time: 0, property: "scale", value: 115, ease: "smooth" },
        { id: `px_1`, time: d, property: "scale", value: 100, ease: "smooth" },
        { id: `px_2`, time: 0, property: "x", value: -px, ease: "smooth" },
        { id: `px_3`, time: d, property: "x", value: px, ease: "smooth" },
        { id: `px_4`, time: 0, property: "opacity", value: 85, ease: "smooth" },
        { id: `px_5`, time: d, property: "opacity", value: 100, ease: "smooth" },
      ];
    },
  },
  {
    id: "rotate-zoom", label: "Rotate + Zoom", desc: "Slow rotation with zoom", icon: RotateCw, color: "text-lime",
    generate: (d, int) => {
      const rot = (int / 100) * 15;
      const s = 100 + (int / 100) * 10;
      return [
        { id: `rz_0`, time: 0, property: "rotation", value: -rot, ease: "smooth" },
        { id: `rz_1`, time: d, property: "rotation", value: rot, ease: "smooth" },
        { id: `rz_2`, time: 0, property: "scale", value: 100, ease: "smooth" },
        { id: `rz_3`, time: d, property: "scale", value: s, ease: "smooth" },
      ];
    },
  },
  {
    id: "drift", label: "Drift", desc: "Gentle random movement", icon: Move, color: "text-cyan-400",
    generate: (d, int) => {
      const px = (int / 100) * 15;
      return [
        { id: `df_0`, time: 0, property: "x", value: 0, ease: "linear" },
        { id: `df_1`, time: d * 0.33, property: "x", value: px, ease: "smooth" },
        { id: `df_2`, time: d * 0.66, property: "x", value: -px * 0.5, ease: "smooth" },
        { id: `df_3`, time: d, property: "x", value: 0, ease: "smooth" },
        { id: `df_4`, time: 0, property: "y", value: 0, ease: "linear" },
        { id: `df_5`, time: d * 0.5, property: "y", value: -px * 0.7, ease: "smooth" },
        { id: `df_6`, time: d, property: "y", value: 0, ease: "smooth" },
      ];
    },
  },
  {
    id: "slide-in", label: "Slide In", desc: "Slide from edge", icon: Move, color: "text-blue-400",
    generate: (d, int) => {
      const dist = (int / 100) * 80 + 20;
      return [
        { id: `si_0`, time: 0, property: "x", value: -dist, ease: "ease-out" },
        { id: `si_1`, time: d * 0.7, property: "x", value: 3, ease: "ease-out" },
        { id: `si_2`, time: d, property: "x", value: 0, ease: "smooth" },
      ];
    },
  },
  {
    id: "reveal", label: "Reveal", desc: "Reveal from center", icon: Sparkles, color: "text-foreground/70",
    generate: (d, int) => {
      return [
        { id: `rv_0`, time: 0, property: "scale", value: 150, ease: "ease-out" },
        { id: `rv_1`, time: d * 0.6, property: "scale", value: 100, ease: "ease-out" },
        { id: `rv_2`, time: d, property: "scale", value: 100, ease: "smooth" },
        { id: `rv_3`, time: 0, property: "opacity", value: 0, ease: "ease-out" },
        { id: `rv_4`, time: d * 0.3, property: "opacity", value: 100, ease: "smooth" },
      ];
    },
  },
];

export function PhotoMotionTool({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip, setKeyframeData } = useEditor();
  const clip = getSelectedClip();

  const [selectedPreset, setSelectedPreset] = useState("ken-burns-in");
  const [duration, setDuration] = useState(4);
  const [intensity, setIntensity] = useState(50);
  const [playing, setPlaying] = useState(false);
  const [easing, setEasing] = useState("smooth");

  const currentPreset = MOTION_PRESETS.find((p) => p.id === selectedPreset);

  const applyMotion = useCallback(() => {
    if (!clip || !currentPreset) return;
    const d = Math.min(duration, clip.durationSec);
    const keyframes = currentPreset.generate(d, intensity);
    // Override ease on all keyframes with selected easing
    const adjusted = keyframes.map((kf) => ({ ...kf, ease: easing as ClipKeyframe["ease"] }));
    // Merge: replace same-property keyframes within range
    const existing = clip.keyframeData ?? [];
    const affectedProps = new Set(adjusted.map((kf) => kf.property));
    const filtered = existing.filter(
      (ekf) => !affectedProps.has(ekf.property) || ekf.time > d,
    );
    setKeyframeData(clip.id, [...filtered, ...adjusted]);
    onClose();
  }, [clip, currentPreset, duration, intensity, easing, setKeyframeData, onClose]);

  return (
    <div className="pb-6">
      {/* Preview */}
      <div className="mx-4 my-3 rounded-xl border border-border/20 bg-black overflow-hidden relative" style={{ aspectRatio: "16/9" }}>
        <div className="absolute inset-0 bg-gradient-to-br from-[oklch(0.3_0.08_260)] to-[oklch(0.2_0.06_280)] flex items-center justify-center">
          <Image className="size-8 text-muted-foreground/20" />
        </div>
        <div className="absolute bottom-2 left-2 right-2 flex items-center gap-2">
          <button type="button" onClick={() => setPlaying(!playing)} className="grid size-7 place-items-center rounded-full bg-white/10 text-white active:scale-90 transition-all">
            {playing ? <Pause className="size-3" /> : <Play className="size-3 ml-0.5" />}
          </button>
          <div className="h-1 flex-1 rounded-full bg-white/20 overflow-hidden">
            <div className="h-full rounded-full bg-gold" style={{ width: `${playing ? "100%" : "0%"}`} } />
          </div>
        </div>
      </div>

      {/* Motion Presets */}
      <div className="px-4 mb-3">
        <p className="text-[9px] font-bold text-foreground/60 mb-2">Motion Presets</p>
        <div className="grid grid-cols-3 gap-1.5">
          {MOTION_PRESETS.map((preset) => (
            <button key={preset.id} type="button" onClick={() => setSelectedPreset(preset.id)}
              className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-center transition-all active:scale-95 ${selectedPreset === preset.id ? "border-gold/40 bg-gold/[0.06]" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}>
              <preset.icon className={`size-3.5 ${selectedPreset === preset.id ? "text-gold" : preset.color}`} />
              <span className={`text-[8px] font-bold ${selectedPreset === preset.id ? "text-gold" : "text-foreground/60"}`}>{preset.label}</span>
              <span className="text-[6px] text-muted-foreground/30">{preset.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="px-4 space-y-3">
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[9px] text-muted-foreground/60">Duration</span>
            <span className="text-[9px] tabular-nums text-gold/70">{duration}s</span>
          </div>
          <input type="range" min={1} max={15} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[9px] text-muted-foreground/60">Intensity</span>
            <span className="text-[9px] tabular-nums text-gold/70">{intensity}%</span>
          </div>
          <input type="range" min={10} max={100} value={intensity} onChange={(e) => setIntensity(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
        </div>
        <div>
          <span className="text-[9px] text-muted-foreground/60 block mb-1">Easing</span>
          <div className="flex gap-1 flex-wrap">
            {["smooth", "linear", "ease-in", "ease-out", "ease-in-out", "spring", "elastic", "bounce"].map((e) => (
              <button key={e} type="button" onClick={() => setEasing(e)} className={`rounded-full border px-2.5 py-1 text-[8px] font-medium capitalize transition-all ${easing === e ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 text-muted-foreground/50"}`}>
                {e}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Apply */}
      <div className="px-4 pt-4">
        <button type="button" onClick={applyMotion} disabled={!clip}
          className="w-full rounded-xl bg-gold py-2.5 text-[11px] font-bold text-black shadow-forge active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-30">
          <Check className="size-3.5" /> Apply Motion to Photo
        </button>
      </div>
    </div>
  );
}
