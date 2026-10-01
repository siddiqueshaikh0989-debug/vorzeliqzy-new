import { useState, useCallback } from "react";
import {
  SlidersHorizontal,
  RotateCcw,
  Copy,
  Clipboard,
  Save,
  ChevronDown,
  ChevronRight,
  Sun,
  Contrast,
  Droplets,
  Thermometer,
  Eye,
  Sparkles,
  Aperture,
  Lightbulb,
  Waves,
  Zap,
  Target,
  Circle,
  BarChart3,
} from "lucide-react";
import { useEditor } from "./EditorContext";

function AdjSlider({
  label,
  value,
  onChange,
  min = -100,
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
      <span className="text-[9px] text-muted-foreground/60 w-20 shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange?.(Number(e.target.value))}
        className="flex-1 h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer"
      />
      <span className="text-[9px] tabular-nums text-muted-foreground/50 w-12 text-right">
        {value > 0 ? "+" : ""}
        {value}
        {unit}
      </span>
    </div>
  );
}

function Section({
  title,
  icon: Icon,
  defaultOpen = true,
  accent,
  children,
}: {
  title: string;
  icon?: typeof SlidersHorizontal | React.ComponentType<{ className?: string }>;
  defaultOpen?: boolean;
  accent?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-1.5 px-4 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors"
      >
        {open ? (
          <ChevronDown className="size-3 text-gold/50" />
        ) : (
          <ChevronRight className="size-3 text-muted-foreground/50" />
        )}
        {Icon && (
          <Icon className={`size-3 ${accent ? "text-gold/60" : "text-muted-foreground/40"}`} />
        )}
        <span
          className={`text-[9px] font-bold tracking-[0.12em] uppercase ${accent ? "text-gold/60" : "text-foreground/50"}`}
        >
          {title}
        </span>
      </button>
      {open && <div className="px-4 pb-3 space-y-2">{children}</div>}
    </div>
  );
}

/* ─── Adjustment presets with real values ─── */

interface AdjustPreset {
  name: string;
  gradient: string;
  values: Record<string, number>;
}

const ADJUST_PRESETS: AdjustPreset[] = [
  {
    name: "Cinematic",
    gradient: "linear-gradient(135deg, #2c1810, #8b4513, #d4a053)",
    values: { contrast: 20, saturation: -10, temperature: 15, fade: 5, vignette: 10 },
  },
  {
    name: "Moody",
    gradient: "linear-gradient(135deg, #1a1a2e, #16213e, #0f3460)",
    values: { contrast: 15, saturation: -15, brightness: -8, temperature: -10, shadows: -10 },
  },
  {
    name: "Warm",
    gradient: "linear-gradient(135deg, #ff6b35, #f7c59f, #efefd0)",
    values: { temperature: 25, saturation: 10, brightness: 5, exposure: 5 },
  },
  {
    name: "Cool",
    gradient: "linear-gradient(135deg, #00b4d8, #0077b6, #023e8a)",
    values: { temperature: -25, saturation: -5, brightness: 3, highlights: 5 },
  },
  {
    name: "Vintage",
    gradient: "linear-gradient(135deg, #d4a373, #ccd5ae, #e9edc9)",
    values: { saturation: -20, fade: 15, contrast: 10, grain: 10, temperature: 10 },
  },
  {
    name: "Film",
    gradient: "linear-gradient(135deg, #2d2d2d, #5a5a5a, #8b8b8b)",
    values: { contrast: 15, saturation: -25, fade: 5, grain: 8 },
  },
  {
    name: "Clean",
    gradient: "linear-gradient(135deg, #f8f9fa, #e9ecef, #dee2e6)",
    values: { exposure: 8, contrast: 5, saturation: 5, brightness: 5 },
  },
  {
    name: "HDR",
    gradient: "linear-gradient(135deg, #ff006e, #8338ec, #3a86ff)",
    values: { contrast: 35, saturation: 20, clarity: 25, highlights: -15, shadows: 15 },
  },
  {
    name: "Night",
    gradient: "linear-gradient(135deg, #0d1b2a, #1b263b, #415a77)",
    values: { brightness: -15, contrast: 20, temperature: -15, saturation: -10, shadows: 10 },
  },
  {
    name: "Sunset",
    gradient: "linear-gradient(135deg, #ff6b6b, #ffa07a, #ffd700)",
    values: { temperature: 30, saturation: 15, exposure: 5, highlights: 10, vibrance: 15 },
  },
  {
    name: "B&W",
    gradient: "linear-gradient(135deg, #000000, #555555, #ffffff)",
    values: { saturation: -100, contrast: 20 },
  },
  {
    name: "Faded Film",
    gradient: "linear-gradient(135deg, #c9b1a0, #a89080, #8b7355)",
    values: { fade: 25, saturation: -20, contrast: -10, grain: 5, temperature: 5 },
  },
];

const HSL_COLORS = ["Red", "Orange", "Yellow", "Green", "Cyan", "Blue", "Purple", "Magenta"];

export function AdjustPanel({ onClose }: { onClose: () => void }) {
  const {
    selectedClipId,
    getSelectedClip,
    updateClipAdjustments,
    copyAdjustments,
    pasteAdjustments,
  } = useEditor();
  const clip = getSelectedClip();
  const [beforeAfter, setBeforeAfter] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [hslState, setHslState] = useState<
    Record<string, { hue: number; sat: number; lum: number }>
  >({});

  const adj = clip?.adjustments;

  const setAdj = useCallback(
    (key: string, value: number) => {
      if (clip) updateClipAdjustments(clip.id, { [key]: value });
    },
    [clip, updateClipAdjustments],
  );

  if (!clip || !adj) {
    return (
      <div className="flex flex-col items-center justify-center h-48 px-4 text-center">
        <SlidersHorizontal className="size-8 text-muted-foreground/20 mb-2" />
        <p className="text-[11px] text-muted-foreground/50">Select a clip to adjust</p>
      </div>
    );
  }

  const resetAll = () => {
    updateClipAdjustments(clip.id, {
      brightness: 0,
      exposure: 0,
      contrast: 0,
      highlights: 0,
      shadows: 0,
      whites: 0,
      blacks: 0,
      saturation: 0,
      vibrance: 0,
      temperature: 0,
      tint: 0,
      fade: 0,
      sharpen: 0,
      clarity: 0,
      vignette: 0,
      grain: 0,
    });
    setSelectedPreset(null);
    setHslState({});
  };

  const applyPreset = (preset: AdjustPreset) => {
    if (selectedPreset === preset.name) {
      // Toggle off — reset
      resetAll();
      return;
    }
    // Reset first, then apply preset values
    const zeros: Record<string, number> = {
      brightness: 0,
      exposure: 0,
      contrast: 0,
      highlights: 0,
      shadows: 0,
      whites: 0,
      blacks: 0,
      saturation: 0,
      vibrance: 0,
      temperature: 0,
      tint: 0,
      fade: 0,
      sharpen: 0,
      clarity: 0,
      vignette: 0,
      grain: 0,
    };
    updateClipAdjustments(clip.id, { ...zeros, ...preset.values });
    setSelectedPreset(preset.name);
  };

  const setHsl = (color: string, channel: "hue" | "sat" | "lum", value: number) => {
    setHslState((prev) => ({
      ...prev,
      [color]: { ...(prev[color] ?? { hue: 0, sat: 0, lum: 0 }), [channel]: value },
    }));
  };

  return (
    <div className="pb-6">
      {/* Action bar */}
      <div className="flex items-center gap-1.5 px-4 py-2 border-b border-border/20">
        <button
          type="button"
          onClick={() => setBeforeAfter(!beforeAfter)}
          className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[9px] font-bold transition-all ${beforeAfter ? "bg-gold/15 text-gold border border-gold/25" : "text-muted-foreground/50 border border-border/20 hover:bg-[oklch(0.13_0.01_265)]"}`}
        >
          <Eye className="size-3" /> Before/After
        </button>
        <button
          type="button"
          onClick={resetAll}
          className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[9px] font-bold text-muted-foreground/50 border border-border/20 hover:bg-red-500/10 hover:text-red-400 transition-all"
        >
          <RotateCcw className="size-3" /> Reset
        </button>
        <button
          type="button"
          onClick={() => copyAdjustments(clip.id)}
          className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[9px] font-bold text-muted-foreground/50 border border-border/20 hover:bg-[oklch(0.13_0.01_265)] transition-all"
        >
          <Copy className="size-3" />
        </button>
        <button
          type="button"
          onClick={() => pasteAdjustments(clip.id)}
          className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[9px] font-bold text-muted-foreground/50 border border-border/20 hover:bg-[oklch(0.13_0.01_265)] transition-all"
        >
          <Clipboard className="size-3" />
        </button>
      </div>

      {/* Basic Adjustments */}
      <Section title="Basic" icon={SlidersHorizontal}>
        {[
          { label: "brightness", name: "Brightness", icon: Sun },
          { label: "exposure", name: "Exposure", icon: Sun },
          { label: "contrast", name: "Contrast", icon: Contrast },
          { label: "highlights", name: "Highlights", icon: Lightbulb },
          { label: "shadows", name: "Shadows", icon: Eye },
          { label: "saturation", name: "Saturation", icon: Droplets },
          { label: "vibrance", name: "Vibrance", icon: Sparkles },
          { label: "temperature", name: "Temperature", icon: Thermometer },
          { label: "tint", name: "Tint", icon: Droplets },
          { label: "fade", name: "Fade", icon: Waves },
          { label: "sharpen", name: "Sharpen", icon: Zap },
          { label: "clarity", name: "Clarity", icon: Aperture },
          { label: "vignette", name: "Vignette", icon: Circle },
          { label: "grain", name: "Grain", icon: BarChart3 },
        ].map(({ label, name }) => (
          <AdjSlider
            key={label}
            label={name}
            value={adj[label as keyof typeof adj] ?? 0}
            onChange={(v) => setAdj(label, v)}
          />
        ))}
      </Section>

      {/* Professional — Black/White Point */}
      <Section title="Professional" icon={Target} defaultOpen={false} accent>
        {[
          { label: "blacks", name: "Black Point" },
          { label: "whites", name: "White Point" },
        ].map(({ label, name }) => (
          <AdjSlider
            key={label}
            label={name}
            value={adj[label as keyof typeof adj] ?? 0}
            onChange={(v) => setAdj(label, v)}
          />
        ))}
      </Section>

      {/* Color Wheels — mapped to temperature/tint/exposure */}
      <Section title="Color Wheels" icon={ColorPalette} defaultOpen={false} accent>
        <ColorWheels adj={adj} setAdj={setAdj} />
      </Section>

      {/* HSL */}
      <Section title="HSL" icon={Droplets} defaultOpen={false}>
        {HSL_COLORS.map((color) => {
          const state = hslState[color] ?? { hue: 0, sat: 0, lum: 0 };
          return (
            <div
              key={color}
              className="rounded-xl border border-border/15 bg-[oklch(0.11_0.01_265)] p-2.5 space-y-1.5"
            >
              <div className="flex items-center gap-1.5">
                <div
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: getColorHex(color) }}
                />
                <p className="text-[9px] font-bold text-foreground/50">{color}</p>
              </div>
              <AdjSlider
                label="Hue"
                value={state.hue}
                onChange={(v) => setHsl(color, "hue", v)}
                min={-180}
                max={180}
                unit="°"
              />
              <AdjSlider
                label="Saturation"
                value={state.sat}
                onChange={(v) => setHsl(color, "sat", v)}
                min={-100}
                max={100}
              />
              <AdjSlider
                label="Lightness"
                value={state.lum}
                onChange={(v) => setHsl(color, "lum", v)}
                min={-100}
                max={100}
              />
            </div>
          );
        })}
      </Section>

      {/* Presets — NOW FULLY CONNECTED */}
      <Section title="Presets" icon={Sparkles} defaultOpen={false}>
        <div className="grid grid-cols-3 gap-1.5">
          {ADJUST_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => applyPreset(preset)}
              className={`rounded-xl border p-2.5 text-center transition-all active:scale-95 ${
                selectedPreset === preset.name
                  ? "border-gold/40 bg-gold/10"
                  : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"
              }`}
            >
              <div
                className="w-full h-8 rounded-lg mb-1.5"
                style={{ background: preset.gradient }}
              />
              <span className="text-[8px] text-muted-foreground/60 font-medium">{preset.name}</span>
              {selectedPreset === preset.name && (
                <div className="mt-1">
                  <span className="text-[6px] text-gold font-bold">APPLIED</span>
                </div>
              )}
            </button>
          ))}
        </div>
      </Section>
    </div>
  );
}

/* ─── Color Wheels ─── */

function ColorWheels({
  adj,
  setAdj,
}: {
  adj: {
    temperature: number;
    tint: number;
    exposure: number;
    brightness: number;
    contrast: number;
    highlights: number;
    shadows: number;
  };
  setAdj: (key: string, value: number) => void;
}) {
  return (
    <div className="space-y-3">
      {/* Shadows — mapped to brightness + tint */}
      <ColorWheelControl
        label="Shadows"
        color="#3b82f6"
        temperature={adj.brightness < 0 ? Math.abs(adj.brightness) : 0}
        tint={0}
        onTemperatureChange={(v) => setAdj("brightness", -v)}
      />
      {/* Midtones — mapped to temperature + tint */}
      <ColorWheelControl
        label="Midtones"
        color="#a855f7"
        temperature={adj.temperature}
        tint={adj.tint}
        onTemperatureChange={(v) => setAdj("temperature", v)}
        onTintChange={(v) => setAdj("tint", v)}
      />
      {/* Highlights — mapped to highlights */}
      <ColorWheelControl
        label="Highlights"
        color="#f59e0b"
        temperature={adj.highlights > 0 ? adj.highlights : 0}
        tint={0}
        onTemperatureChange={(v) => setAdj("highlights", v)}
      />

      {/* Quick color adjustments */}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <AdjSlider
          label="Temp"
          value={adj.temperature}
          onChange={(v) => setAdj("temperature", v)}
          min={-100}
          max={100}
          unit="°"
        />
        <AdjSlider
          label="Tint"
          value={adj.tint}
          onChange={(v) => setAdj("tint", v)}
          min={-100}
          max={100}
        />
      </div>
    </div>
  );
}

function ColorWheelControl({
  label,
  color,
  temperature,
  tint,
  onTemperatureChange,
  onTintChange,
}: {
  label: string;
  color: string;
  temperature: number;
  tint: number;
  onTemperatureChange?: (v: number) => void;
  onTintChange?: (v: number) => void;
}) {
  const handleChange = onTemperatureChange ?? (() => {});
  return (
    <div className="rounded-xl border border-border/15 bg-[oklch(0.11_0.01_265)] p-2.5">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[8px] font-bold text-foreground/50 uppercase tracking-wider">
          {label}
        </span>
        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
      </div>

      {/* Visual wheel */}
      <div className="relative w-full aspect-square max-w-[80px] mx-auto mb-2">
        <div
          className="w-full h-full rounded-full border border-border/20"
          style={{
            background: `conic-gradient(
              oklch(0.4 0.15 0), oklch(0.4 0.15 30), oklch(0.4 0.15 60),
              oklch(0.4 0.15 90), oklch(0.4 0.15 120), oklch(0.4 0.15 150),
              oklch(0.4 0.15 180), oklch(0.4 0.15 210), oklch(0.4 0.15 240),
              oklch(0.4 0.15 270), oklch(0.4 0.15 300), oklch(0.4 0.15 330),
              oklch(0.4 0.15 360)
            )`,
          }}
        />
        {/* Center indicator */}
        <div
          className="absolute size-3 rounded-full bg-white border border-white/30 shadow-lg -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${50 + (tint / 100) * 30}%`,
            top: `${50 - (temperature / 100) * 30}%`,
          }}
        />
      </div>

      <div className="space-y-1">
        <AdjSlider
          label="Warmth"
          value={temperature}
          onChange={handleChange}
          min={-100}
          max={100}
        />
        {onTintChange && (
          <AdjSlider
            label="Tint"
            value={tint}
            onChange={(v) => onTintChange(v)}
            min={-100}
            max={100}
          />
        )}
      </div>
    </div>
  );
}

/* ─── Helpers ─── */

function getColorHex(color: string): string {
  const map: Record<string, string> = {
    Red: "#ef4444",
    Orange: "#f97316",
    Yellow: "#eab308",
    Green: "#22c55e",
    Cyan: "#06b6d4",
    Blue: "#3b82f6",
    Purple: "#a855f7",
    Magenta: "#ec4899",
  };
  return map[color] ?? "#888";
}

function ColorPalette({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="13.5" cy="6.5" r="0.5" fill="currentColor" />
      <circle cx="17.5" cy="10.5" r="0.5" fill="currentColor" />
      <circle cx="8.5" cy="7.5" r="0.5" fill="currentColor" />
      <circle cx="6.5" cy="12.5" r="0.5" fill="currentColor" />
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
    </svg>
  );
}
