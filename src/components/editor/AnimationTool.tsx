import { useState, useCallback, useMemo } from "react";
import { MoveRight, RotateCcw, Diamond, ArrowLeftRight, Check } from "lucide-react";
import { useEditor, type ClipKeyframe } from "./EditorContext";
import { ANIMATION_PRESETS, getAnimationPresets, type AnimationPreset } from "./effect-registry";

/* ─── Animation categories with metadata ─── */

interface AnimCategory {
  id: "in" | "out" | "combined";
  label: string;
  presets: AnimationPreset[];
}

function getCategories(): AnimCategory[] {
  return [
    { id: "in", label: "In", presets: getAnimationPresets("in") },
    { id: "out", label: "Out", presets: getAnimationPresets("out") },
    { id: "combined", label: "Combined", presets: getAnimationPresets("combined") },
  ];
}

const EASINGS: ClipKeyframe["ease"][] = ["linear", "ease-in", "ease-out", "smooth"];

export function AnimationTool({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip, setKeyframeData } = useEditor();
  const clip = getSelectedClip();

  const [animTab, setAnimTab] = useState<"in" | "out" | "combined">("in");
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [duration, setDuration] = useState(500); // ms
  const [delay, setDelay] = useState(0); // ms
  const [easing, setEasing] = useState<ClipKeyframe["ease"]>("smooth");

  const categories = useMemo(getCategories, []);
  const currentCategory = categories.find((c) => c.id === animTab)!;
  const selectedPreset = selectedPresetId
    ? (ANIMATION_PRESETS.find((p) => p.id === selectedPresetId) ?? null)
    : null;

  const applyAnimation = useCallback(() => {
    if (!clip || !selectedPreset) return;

    const delaySec = delay / 1000;
    const durationSec = duration / 1000;

    // Convert preset keyframes to clip keyframes with actual timing
    const newKeyframes: ClipKeyframe[] = selectedPreset.keyframes.map((pkf, i) => ({
      id: `anim_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      time: delaySec + pkf.time * durationSec,
      property: pkf.property,
      value: pkf.value,
      ease: easing,
    }));

    // Merge with existing keyframes (replace same-property keyframes within the animation range if type is in/out)
    const existingKeyframes = clip.keyframeData ?? [];
    const animStartTime = delaySec;
    const animEndTime = delaySec + durationSec;
    const affectedProps = new Set(newKeyframes.map((kf) => kf.property));

    // Remove old keyframes that overlap the animation range for the same properties
    const filtered = existingKeyframes.filter((kf) => {
      if (!affectedProps.has(kf.property)) return true;
      if (selectedPreset.type === "in" && kf.time <= animEndTime) return false;
      if (selectedPreset.type === "out" && kf.time >= animStartTime) return false;
      if (kf.time >= animStartTime && kf.time <= animEndTime) return false;
      return true;
    });

    setKeyframeData(
      clip.id,
      [...filtered, ...newKeyframes].sort((a, b) => a.time - b.time),
    );
    setSelectedPresetId(null);
    onClose();
  }, [clip, selectedPreset, duration, delay, easing, setKeyframeData, onClose]);

  const tabs = [
    { id: "in" as const, label: "In", count: categories[0]?.presets.length ?? 0 },
    { id: "out" as const, label: "Out", count: categories[1]?.presets.length ?? 0 },
    { id: "combined" as const, label: "Combined", count: categories[2]?.presets.length ?? 0 },
  ];

  return (
    <div className="flex flex-col max-h-[70vh] overflow-hidden">
      {/* Tab selector */}
      <div className="flex gap-0.5 px-3 pt-3 pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setAnimTab(t.id);
              setSelectedPresetId(null);
            }}
            className={`flex-1 flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[9px] font-bold transition-all ${
              animTab === t.id
                ? "bg-gold/10 text-gold border-gold/25"
                : "text-muted-foreground/40 border-border/15"
            }`}
          >
            {t.label}
            <span className="text-[7px] opacity-50">{t.count}</span>
          </button>
        ))}
      </div>

      {/* Animation grid */}
      <div className="flex-1 overflow-y-auto px-3 py-2">
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
          {currentCategory.presets.map((preset) => {
            const isSelected = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setSelectedPresetId(isSelected ? null : preset.id)}
                className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 transition-all active:scale-95 ${
                  isSelected
                    ? "border-gold/40 bg-gold/10"
                    : "border-border/15 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-lg flex items-center justify-center ${isSelected ? "bg-gold/20" : "bg-[oklch(0.16_0.01_265)]"}`}
                >
                  {isSelected ? (
                    <Check className="size-3 text-gold" />
                  ) : (
                    <MoveRight className="size-3 text-foreground/20" />
                  )}
                </div>
                <span
                  className={`text-[7px] font-medium text-center leading-tight ${isSelected ? "text-gold" : "text-muted-foreground/50"}`}
                >
                  {preset.name}
                </span>
                {preset.entitlement !== "free" && (
                  <span className="text-[5px] font-bold text-gold/40 uppercase">
                    {preset.entitlement === "premium" ? "PRO" : "PRO+"}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Settings for selected preset */}
      {selectedPreset && (
        <div className="px-3 py-2 border-t border-border/20 space-y-2 shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-bold text-foreground/60">
              {selectedPreset.name} (
              {animTab === "in" ? "Entrance" : animTab === "out" ? "Exit" : "Combined"})
            </span>
            <span className="text-[8px] text-muted-foreground/40">
              {selectedPreset.keyframes.length} keyframes
            </span>
          </div>

          {[
            {
              label: "Duration",
              value: duration,
              set: setDuration,
              min: 100,
              max: 3000,
              step: 50,
              unit: "ms",
            },
            {
              label: "Delay",
              value: delay,
              set: setDelay,
              min: 0,
              max: 2000,
              step: 50,
              unit: "ms",
            },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-2">
              <span className="text-[8px] text-muted-foreground/50 w-14 shrink-0">{s.label}</span>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={s.step ?? 1}
                value={s.value}
                onChange={(e) => s.set(Number(e.target.value))}
                className="flex-1 h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer"
              />
              <span className="text-[8px] tabular-nums text-muted-foreground/40 w-10 text-right">
                {s.value}
                {s.unit}
              </span>
            </div>
          ))}

          {/* Easing */}
          <div>
            <span className="text-[8px] text-muted-foreground/50 block mb-1">Easing</span>
            <div className="flex gap-1 flex-wrap">
              {EASINGS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEasing(e)}
                  className={`rounded-lg border px-2 py-1 text-[7px] font-medium transition-all capitalize ${
                    easing === e
                      ? "border-gold/30 bg-gold/10 text-gold"
                      : "border-border/15 text-muted-foreground/30"
                  }`}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="px-3 py-2 border-t border-border/20 flex gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setSelectedPresetId(null)}
          className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-2 text-muted-foreground/40 hover:text-foreground active:scale-95 transition-all"
        >
          <RotateCcw className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={applyAnimation}
          disabled={!selectedPreset || !clip}
          className="flex-1 rounded-xl bg-gold/10 border border-gold/20 py-2 text-[10px] font-bold text-gold/80 disabled:opacity-30 disabled:cursor-not-allowed active:scale-[0.98] transition-all"
        >
          {clip ? "Apply Animation" : "Select a clip first"}
        </button>
      </div>
    </div>
  );
}
