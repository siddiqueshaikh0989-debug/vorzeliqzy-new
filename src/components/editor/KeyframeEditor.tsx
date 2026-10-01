import { useState, useCallback, useMemo } from "react";
import {
  Diamond,
  Plus,
  Trash2,
  Copy,
  ChevronDown,
  ChevronRight,
  Move,
  RotateCcw,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { useEditor, type ClipKeyframe } from "./EditorContext";

function Section({
  title,
  icon: Icon,
  defaultOpen = true,
  children,
}: {
  title: string;
  icon: typeof Diamond;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-1.5 px-3 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors"
      >
        {open ? (
          <ChevronDown className="size-3 text-gold/50" />
        ) : (
          <ChevronRight className="size-3 text-muted-foreground/50" />
        )}
        <Icon className="size-3 text-muted-foreground/40" />
        <span className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50">
          {title}
        </span>
      </button>
      {open && <div className="px-3 pb-3 space-y-2.5">{children}</div>}
    </div>
  );
}

const PROPERTY_OPTIONS = [
  "opacity",
  "scale",
  "x",
  "y",
  "rotation",
  "blur",
  "brightness",
  "contrast",
  "saturation",
  "volume",
  "speed",
];

const EASE_OPTIONS: ClipKeyframe["ease"][] = ["linear", "ease-in", "ease-out", "smooth"];

function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  unit = "",
}: {
  label: string;
  value: number;
  onChange?: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[9px] text-muted-foreground/60 w-14 shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange?.(Number(e.target.value))}
        className="flex-1 h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer"
      />
      <span className="text-[9px] tabular-nums text-muted-foreground/50 w-10 text-right">
        {typeof value === "number" ? (Number.isInteger(value) ? value : value.toFixed(1)) : value}
        {unit}
      </span>
    </div>
  );
}

export function KeyframeEditor({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip, setKeyframeData } = useEditor();
  const clip = getSelectedClip();
  const keyframes: ClipKeyframe[] = useMemo(() => clip?.keyframeData ?? [], [clip?.keyframeData]);

  const [selectedKF, setSelectedKF] = useState<string | null>(null);
  const [easing, setEasing] = useState<ClipKeyframe["ease"]>("smooth");

  const selected = useMemo(
    () => keyframes.find((kf) => kf.id === selectedKF) ?? null,
    [keyframes, selectedKF],
  );

  const addKeyframe = useCallback(() => {
    if (!clip) return;
    const newKf: ClipKeyframe = {
      id: `kf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      time: 0.5,
      property: "opacity",
      value: 100,
      ease: "smooth",
    };
    setKeyframeData(clip.id, [...keyframes, newKf]);
    setSelectedKF(newKf.id);
  }, [clip, keyframes, setKeyframeData]);

  const removeKeyframe = useCallback(
    (kfId: string) => {
      if (!clip) return;
      setKeyframeData(
        clip.id,
        keyframes.filter((kf) => kf.id !== kfId),
      );
      if (selectedKF === kfId) setSelectedKF(null);
    },
    [clip, keyframes, selectedKF, setKeyframeData],
  );

  const updateKeyframe = useCallback(
    (kfId: string, updates: Partial<ClipKeyframe>) => {
      if (!clip) return;
      setKeyframeData(
        clip.id,
        keyframes.map((kf) => (kf.id === kfId ? { ...kf, ...updates } : kf)),
      );
    },
    [clip, keyframes, setKeyframeData],
  );

  const moveKeyframe = useCallback(
    (kfId: string, direction: "up" | "down") => {
      if (!clip) return;
      const idx = keyframes.findIndex((kf) => kf.id === kfId);
      if (idx < 0) return;
      const arr = [...keyframes];
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= arr.length) return;
      [arr[idx], arr[targetIdx]] = [arr[targetIdx]!, arr[idx]!];
      setKeyframeData(clip.id, arr);
    },
    [clip, keyframes, setKeyframeData],
  );

  const duplicateKeyframe = useCallback(
    (kfId: string) => {
      if (!clip) return;
      const kf = keyframes.find((k) => k.id === kfId);
      if (!kf) return;
      const dup: ClipKeyframe = {
        ...kf,
        id: `kf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        time: Math.min(kf.time + 0.5, 99),
      };
      setKeyframeData(clip.id, [...keyframes, dup]);
      setSelectedKF(dup.id);
    },
    [clip, keyframes, setKeyframeData],
  );

  const resetKeyframes = useCallback(() => {
    if (!clip) return;
    setKeyframeData(clip.id, []);
    setSelectedKF(null);
  }, [clip, setKeyframeData]);

  if (!clip) {
    return (
      <div className="flex flex-col items-center justify-center h-48 px-4 text-center">
        <Diamond className="size-8 text-muted-foreground/20 mb-2" />
        <p className="text-[11px] text-muted-foreground/50">Select a clip to edit keyframes</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col max-h-[70vh] overflow-y-auto">
      <Section title={`Keyframes (${keyframes.length})`} icon={Diamond}>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={addKeyframe}
            className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-gold/10 border border-gold/20 px-3 py-2 text-[9px] font-bold text-gold/70 hover:bg-gold/20 active:scale-95 transition-all"
          >
            <Plus className="size-3" /> Add Keyframe
          </button>
          <button
            type="button"
            onClick={resetKeyframes}
            className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2 text-muted-foreground/40 hover:text-red-400 active:scale-95 transition-all"
            title="Clear all keyframes"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>

        {keyframes.length === 0 && (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <Diamond className="size-6 text-muted-foreground/15 mb-2" />
            <p className="text-[9px] text-muted-foreground/35">No keyframes yet</p>
            <p className="text-[8px] text-muted-foreground/25 mt-0.5">Add one to start animating</p>
          </div>
        )}

        <div className="space-y-1 mt-2">
          {keyframes.map((kf, i) => (
            <button
              key={kf.id}
              type="button"
              onClick={() => setSelectedKF(selectedKF === kf.id ? null : kf.id)}
              className={`flex items-center gap-2 w-full rounded-xl px-2.5 py-2 transition-all ${
                selectedKF === kf.id
                  ? "bg-gold/10 border border-gold/20"
                  : "bg-[oklch(0.12_0.01_265)] border border-border/15 hover:bg-[oklch(0.15_0.01_265)]"
              }`}
            >
              <Diamond
                className={`size-2.5 shrink-0 ${selectedKF === kf.id ? "text-gold" : "text-gold/30"}`}
              />
              <span className="text-[9px] text-foreground/60 flex-1 text-left truncate capitalize">
                {kf.property}
              </span>
              <span className="text-[8px] tabular-nums text-muted-foreground/40">
                {kf.time.toFixed(1)}s
              </span>
              <span className="text-[8px] text-gold/40">{kf.value}</span>
              <span className="text-[7px] text-muted-foreground/30 capitalize">{kf.ease}</span>
              <div className="flex items-center gap-px ml-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    moveKeyframe(kf.id, "up");
                  }}
                  className="p-0.5 text-muted-foreground/20 hover:text-foreground/60"
                  disabled={i === 0}
                >
                  <ArrowUp className="size-2" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    moveKeyframe(kf.id, "down");
                  }}
                  className="p-0.5 text-muted-foreground/20 hover:text-foreground/60"
                  disabled={i === keyframes.length - 1}
                >
                  <ArrowDown className="size-2" />
                </button>
              </div>
            </button>
          ))}
        </div>
      </Section>

      {selected && (
        <Section title="Edit Keyframe" icon={Move} defaultOpen={true}>
          <div className="space-y-2">
            {/* Property selector */}
            <div>
              <span className="text-[8px] text-muted-foreground/50 block mb-1">Property</span>
              <div className="flex gap-1 flex-wrap">
                {PROPERTY_OPTIONS.map((prop) => (
                  <button
                    key={prop}
                    type="button"
                    onClick={() => updateKeyframe(selected.id, { property: prop })}
                    className={`rounded-lg border px-2 py-1 text-[7px] font-medium transition-all capitalize ${
                      selected.property === prop
                        ? "border-gold/30 bg-gold/10 text-gold"
                        : "border-border/15 text-muted-foreground/30"
                    }`}
                  >
                    {prop}
                  </button>
                ))}
              </div>
            </div>

            <Slider
              label="Time"
              value={selected.time}
              onChange={(v) => updateKeyframe(selected.id, { time: Math.max(0, v) })}
              min={0}
              max={60}
              step={0.1}
              unit="s"
            />
            <Slider
              label="Value"
              value={selected.value}
              onChange={(v) => updateKeyframe(selected.id, { value: v })}
              min={-500}
              max={500}
              step={1}
            />

            {/* Easing */}
            <div>
              <span className="text-[8px] text-muted-foreground/50 block mb-1">Easing</span>
              <div className="flex gap-1 flex-wrap">
                {EASE_OPTIONS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => updateKeyframe(selected.id, { ease: e })}
                    className={`rounded-lg border px-2 py-1 text-[7px] font-medium transition-all capitalize ${
                      selected.ease === e
                        ? "border-gold/30 bg-gold/10 text-gold"
                        : "border-border/15 text-muted-foreground/30"
                    }`}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => duplicateKeyframe(selected.id)}
                className="flex items-center gap-1 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2 text-[8px] font-bold text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all"
              >
                <Copy className="size-3" /> Duplicate
              </button>
              <button
                type="button"
                onClick={() => removeKeyframe(selected.id)}
                className="flex items-center gap-1 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2 text-[8px] font-bold text-red-400/60 hover:bg-red-500/10 active:scale-95 transition-all"
              >
                <Trash2 className="size-3" /> Delete
              </button>
            </div>
          </div>
        </Section>
      )}

      <Section title="Bulk Operations" icon={Diamond} defaultOpen={false}>
        <Slider label="Nudge forward" value={0} min={-5} max={5} step={0.1} unit="s" />
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (!clip) return;
              setKeyframeData(
                clip.id,
                keyframes.map((kf) => ({ ...kf, time: Math.max(0, kf.time + 0.5) })),
              );
            }}
            className="flex-1 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2 text-[8px] font-bold text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all"
          >
            Nudge +0.5s
          </button>
          <button
            type="button"
            onClick={() => {
              if (!clip) return;
              setKeyframeData(
                clip.id,
                keyframes.map((kf) => ({ ...kf, time: Math.max(0, kf.time - 0.5) })),
              );
            }}
            className="flex-1 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2 text-[8px] font-bold text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all"
          >
            Nudge -0.5s
          </button>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (!clip) return;
              const sorted = [...keyframes].sort((a, b) => a.time - b.time);
              setKeyframeData(clip.id, sorted);
            }}
            className="flex-1 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2 text-[8px] font-bold text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all"
          >
            Sort by Time
          </button>
          <button
            type="button"
            onClick={resetKeyframes}
            className="flex-1 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2 text-[8px] font-bold text-red-400/60 hover:bg-red-500/10 active:scale-95 transition-all"
          >
            Clear All
          </button>
        </div>
      </Section>
    </div>
  );
}
