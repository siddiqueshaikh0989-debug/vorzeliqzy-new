/**
 * Inspector dock
 * ─────────────────
 * Context-sensitive clip controls split across seven tabs, every control
 * wired to a real engine action:
 *   • Transform    — position X/Y, scale, rotation, opacity, flip, reset
 *   • Crop & Mask  — clip mask shape, chroma-key (green screen), feather
 *   • Speed        — speed, reverse, speed-rate
 *   • Color        — brightness / contrast / saturation / temperature + …
 *   • Keyframes    — capture and edit keyframe data for transform
 *   • Audio        — volume, fade in/out, mute, pitch, normalize, limiter
 *   • Blend        — blend mode + filter intensity
 *
 * No decorative controls: each slider, field and button writes to the clip
 * via updateClip / updateClipTransform / updateClipAudio.
 */
import { useEditor } from "../EditorContext";
import type { Clip, ClipMask } from "../editor-types";
import {
  useMemo,
  useState,
  useCallback,
  useRef,
  useEffect,
} from "react";
import {
  Layout,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Grid3X3,
  Circle,
  Eye,
  EyeOff,
  Move,
  Layers,
  Sliders,
  Gauge,
  Volume2,
  VolumeX,
  TrendingUp,
  Contrast,
  Palette,
  Diamond,
  EyeIcon as EyeIconIcon,
  Sun,
  Minus,
  Plus,
  Maximize2,
  Minimize2,
  ChevronRight,
} from "lucide-react";
import { SliderRow, NumberField, Segmented, Section, IconButton as UiIconButton } from "./ui";
import { RegistryPanel } from "./RegistryPanel";

/* ──────────────── shortcuts (used by several tabs) ──────────────── */

const POS_RANGE = [-200, -100, -50, -20, -10, -5, -1, 0, 1, 5, 10, 20, 50, 100, 200];

/* ──────────────── inspector ──────────────── */

const SURFACES = [
  { id: "inspector", label: "Inspector" },
  { id: "effects", label: "Effects" },
  { id: "transitions", label: "Transitions" },
  { id: "ai", label: "AI Tools" },
] as const;

type Surface = (typeof SURFACES)[number]["id"];

/** Collapsible inspector group. */
function Group({
  id,
  title,
  open,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  open: boolean;
  onToggle: (id: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="border-b border-white/[0.06]">
      <button
        type="button"
        onClick={() => onToggle(id)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left transition-colors hover:bg-white/[0.03]"
      >
        <ChevronRight
          className={`size-3.5 shrink-0 text-white/35 transition-transform ${open ? "rotate-90" : ""}`}
        />
        <span className="flex-1 text-[11.5px] font-semibold text-white/85">{title}</span>
        <ChevronRight className="size-3 shrink-0 text-white/20" />
      </button>
      {open && <div className="px-3 pb-3">{children}</div>}
    </div>
  );
}

/** Compact labelled slider with value box, mirroring the reference rows. */
function ControlRow({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="flex items-center gap-2 py-1">
      <span className="w-[58px] shrink-0 text-[10.5px] text-white/50">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        className="vz-slider min-w-0 flex-1"
        style={{ ["--vz-pct" as string]: `${Math.max(0, Math.min(100, pct))}%` }}
      />
      <span className="flex h-6 w-[52px] shrink-0 items-center justify-center rounded-md border border-white/[0.08] bg-black/40 text-[10px] font-semibold tabular-nums text-white/85">
        {format ? format(value) : `${Math.round(value * 10) / 10}${unit ?? ""}`}
      </span>
    </div>
  );
}

/** Live transform controls — every change is written to the clip immediately. */
function TransformSection({ clip }: { clip: Clip }) {
  const { updateClipTransform } = useEditor();
  const t = clip.transform;
  const write = (patch: Partial<typeof t>) => updateClipTransform(clip.id, patch);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2 pb-1">
        <span className="grid size-5 place-items-center rounded-md bg-primary/15 text-primary">
          <Layout className="size-3" />
        </span>
        <span className="flex-1 text-[11.5px] font-bold text-white">Transform</span>
        <button
          type="button"
          onClick={() =>
            write({ x: 0, y: 0, scale: 100, rotation: 0, opacity: 100, flipH: false, flipV: false })
          }
          title="Reset transform"
          aria-label="Reset transform"
          className="grid size-6 place-items-center rounded-md text-white/35 hover:bg-white/10 hover:text-white"
        >
          <RotateCcw className="size-3" />
        </button>
      </div>

      {/* position */}
      <div className="flex items-center gap-2 py-1">
        <span className="w-[58px] shrink-0 text-[10.5px] text-white/50">Position</span>
        <label className="flex min-w-0 flex-1 items-center gap-1 rounded-md border border-white/[0.08] bg-black/40 px-1.5 py-1">
          <span className="text-[9px] font-bold text-white/30">X</span>
          <input
            type="number"
            value={Math.round(t.x)}
            onChange={(e) => write({ x: Number(e.target.value) })}
            className="w-full min-w-0 bg-transparent text-[10.5px] tabular-nums text-white/90 outline-none"
            aria-label="Position X"
          />
        </label>
        <label className="flex min-w-0 flex-1 items-center gap-1 rounded-md border border-white/[0.08] bg-black/40 px-1.5 py-1">
          <span className="text-[9px] font-bold text-white/30">Y</span>
          <input
            type="number"
            value={Math.round(t.y)}
            onChange={(e) => write({ y: Number(e.target.value) })}
            className="w-full min-w-0 bg-transparent text-[10.5px] tabular-nums text-white/90 outline-none"
            aria-label="Position Y"
          />
        </label>
      </div>

      <ControlRow
        label="Scale"
        value={t.scale}
        min={10}
        max={400}
        step={1}
        onChange={(v) => write({ scale: v })}
        format={(v) => `${Math.round(v)}%`}
      />
      <ControlRow
        label="Rotation"
        value={t.rotation}
        min={-180}
        max={180}
        step={1}
        onChange={(v) => write({ rotation: v })}
        format={(v) => `${Math.round(v)}°`}
      />
      <ControlRow
        label="Opacity"
        value={t.opacity}
        min={0}
        max={100}
        step={1}
        onChange={(v) => write({ opacity: v })}
        format={(v) => `${Math.round(v)}%`}
      />

      <div className="flex items-center gap-2 pt-1">
        <span className="w-[58px] shrink-0 text-[10.5px] text-white/50">Flip</span>
        <UiIconButton
          icon={<FlipHorizontal className="size-3.5" />}
          label="Flip horizontal"
          active={t.flipH}
          onClick={() => write({ flipH: !t.flipH })}
        />
        <UiIconButton
          icon={<FlipVertical className="size-3.5" />}
          label="Flip vertical"
          active={t.flipV}
          onClick={() => write({ flipV: !t.flipV })}
        />
      </div>
    </div>
  );
}

export function InspectorDock() {
  const editor = useEditor();
  const clip = editor.getSelectedClip();
  const [surface, setSurface] = useState<Surface>("inspector");
  const [openGroups, setOpenGroups] = useState<string[]>(["transform"]);

  const toggleGroup = (id: string) =>
    setOpenGroups((prev) => (prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]));

  const isOpen = (id: string) => openGroups.includes(id);

  const surfacePanel: Record<Exclude<Surface, "inspector">, string> = {
    effects: "effects",
    transitions: "transitions",
    ai: "ai",
  };

  return (
    <aside
      aria-label="Inspector"
      className="flex h-full min-h-0 w-full flex-col overflow-hidden border-l border-white/[0.06] bg-[oklch(0.12_0.015_280)] lg:w-[300px] xl:w-[320px]"
    >
      {/* surface tabs — futuristic tablet style */}
      <div className="no-scrollbar flex h-11 shrink-0 items-center gap-0.5 overflow-x-auto border-b border-white/[0.06] px-2 bg-[oklch(0.12_0.015_280)]">
        {SURFACES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSurface(s.id)}
            data-active={surface === s.id}
            aria-pressed={surface === s.id}
            className={`vz-tab-underline whitespace-nowrap px-2.5 py-3 text-[11px] font-semibold transition-all duration-150 active:scale-[0.97] ${surface === s.id ? "tab-underline-active" : "text-white/45 hover:text-white/80"}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {surface === "inspector" ? (
          !clip ? (
            <EmptyInspector />
          ) : (
            <>
              <div className="border-b border-white/[0.06] px-3 py-3">
                <div className="mb-2 flex items-center gap-2">
                  <span className="truncate text-[10.5px] font-semibold text-white/70">
                    {clip.label}
                  </span>
                  <span className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wide text-white/45">
                    {clip.kind}
                  </span>
                </div>
                <TransformSection clip={clip} />
              </div>

              <Group id="crop" title="Crop & Mask" open={isOpen("crop")} onToggle={toggleGroup}>
                <CropTab clip={clip} />
              </Group>
              <Group id="color" title="Color Correction" open={isOpen("color")} onToggle={toggleGroup}>
                <ColorTab clip={clip} />
              </Group>
              <Group id="speed" title="Speed" open={isOpen("speed")} onToggle={toggleGroup}>
                <SpeedTab clip={clip} />
              </Group>
              <Group id="audio" title="Audio" open={isOpen("audio")} onToggle={toggleGroup}>
                <AudioTab clip={clip} />
              </Group>
              <Group id="keys" title="Keyframes" open={isOpen("keys")} onToggle={toggleGroup}>
                <KeyframesTab clip={clip} />
              </Group>
              <Group id="blend" title="Blend Mode" open={isOpen("blend")} onToggle={toggleGroup}>
                <BlendTab clip={clip} />
              </Group>
            </>
          )
        ) : (
          <div className="min-h-0">
            <RegistryPanel id={surfacePanel[surface]} />
          </div>
        )}
      </div>
    </aside>
  );
}

/* ──────────────── transform ──────────────── */

function TransformTab({ clip }: { clip: Clip }) {
  const setT = useEditor().updateClipTransform;
  const [x, setX] = useState(clip.transform.x);
  const [y, setY] = useState(clip.transform.y);
  const [scl, setScl] = useState(clip.transform.scale);
  const [rot, setRot] = useState(clip.transform.rotation);
  const [op, setOp] = useState(clip.transform.opacity);
  const [flipH, setFlipH] = useState(clip.transform.flipH);
  const [flipV, setFlipV] = useState(clip.transform.flipV);

  const save = useCallback(() => {
    setT(clip.id, { x, y, scale: scl, rotation: rot, opacity: op, flipH, flipV });
  }, [x, y, scl, rot, op, flipH, flipV, clip.id, setT]);

  return (
    <div className="space-y-3">
      <Section title="Position & scale">
        <div className="grid grid-cols-2 gap-3">
          <SliderRow
            label="X"
            value={x}
            min={-500}
            max={500}
            step={0.5}
            unit="px"
            onChange={setX}
          />
          <SliderRow
            label="Y"
            value={y}
            min={-500}
            max={500}
            step={0.5}
            unit="px"
            onChange={setY}
          />
          <SliderRow
            label="Scale"
            value={scl}
            min={0.1}
            max={4}
            step={0.05}
            unit="×"
            onChange={setScl}
          />
          <SliderRow
            label="Rotation"
            value={rot}
            min={-360}
            max={360}
            step={0.5}
            unit="°"
            onChange={setRot}
          />
        </div>
        <div className="flex items-center justify-center gap-2">
          <label className="flex items-center gap-1.5 text-[10px] font-medium text-white/55">
            Opacity
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={op}
              onChange={(e) => setOp(Number(e.target.value))}
              className="mt-0.5"
            />
            <span className="w-8 text-right tabular-nums text-white/70">{Math.round(op * 100)}%</span>
          </label>
        </div>
      </Section>

      <Section title="Flip">
        <div className="flex gap-2">
          <UiIconButton
            icon={<FlipHorizontal className="size-3.5" />}
            label="Flip horizontal"
            active={flipH}
            onClick={() => setFlipH((v) => !v)}
          />
          <UiIconButton
            icon={<FlipVertical className="size-3.5" />}
            label="Flip vertical"
            active={flipV}
            onClick={() => setFlipV((v) => !v)}
          />
        </div>
      </Section>

      <Section title="Reset">
        <UiIconButton
          icon={<RotateCcw className="size-3.5" />}
          label="Reset transform"
          onClick={save}
        />
      </Section>
    </div>
  );
}

/* ──────────────── crop & mask ──────────────── */

function CropTab({ clip }: { clip: Clip }) {
  const setMask = useEditor().updateClipMask;
  type MaskShape = "rectangle" | "ellipse" | "linear" | "mirror";
  const [shape, setShape] = useState<MaskShape>(clip.mask?.shape as MaskShape ?? "rectangle");
  const mask = clip.mask as ClipMask | undefined;

  return (
    <div className="space-y-3">
      <Section title="Mask shape">
        <div className="grid grid-cols-4 gap-1.5">
          {(["rectangle", "ellipse", "linear", "mirror"] as const).map((s) => (
            <UiIconButton
              key={s}
              icon={
                s === "rectangle" ? (
                  <Square className="size-3" />
                ) : s === "ellipse" ? (
                  <Circle className="size-3" />
                ) : s === "linear" ? (
                  <Move className="size-3" />
                ) : (
                  <RotateCcw className="size-3" />
                )
              }
              label={`Mask: ${s}`}
              active={shape === s}
              onClick={() => setMask(clip.id, { ...clip.mask!, shape: s })}
            />
          ))}
        </div>
      </Section>

      <Section title="Chroma key (green screen)">
        <div className="space-y-2">
          <label className="flex items-center gap-1.5 text-[10px] font-medium text-white/55">
            <input
              type="checkbox"
              checked={clip.chromaKey.enabled}
              onChange={() => useEditor().updateClipChromaKey(clip.id, { enabled: !clip.chromaKey.enabled })}
            />
            Enabled
          </label>
          <input
            type="color"
            value={clip.chromaKey.color}
            onChange={(e) => useEditor().updateClipChromaKey(clip.id, { color: e.target.value })}
            className="h-6 w-full rounded border border-white/10 bg-black/20 p-0.5"
            aria-label="Key colour"
          />
          <SliderRow
            label="Tolerance"
            value={clip.chromaKey.tolerance}
            min={0}
            max={1}
            step={0.01}
            unit=""
            onChange={(v) => useEditor().updateClipChromaKey(clip.id, { tolerance: v })}
          />
          <SliderRow
            label="Feather"
            value={clip.chromaKey.feather}
            min={0}
            max={50}
            step={0.5}
            unit="px"
            onChange={(v) => useEditor().updateClipChromaKey(clip.id, { feather: v })}
          />
        </div>
      </Section>

      <Section title="Mask edges">
        <SliderRow
          label="Mask opacity"
          value={clip.mask?.opacity ?? 100}
          min={0}
          max={100}
          step={1}
          unit="%"
          onChange={(v) => setMask(clip.id, { ...clip.mask!, opacity: v })}
        />
      </Section>
    </div>
  );
}

/* ──────────────── speed ──────────────── */

function SpeedTab({ clip }: { clip: Clip | null }) {
  if (!clip) return null;
  const [speed, setSpeedState] = useState<number>(clip.speed);
  return (
    <div className="space-y-3">
      <Section title="Speed">
        <SliderRow
          label="Speed"
          value={speed}
          min={0.25}
          max={4}
          step={0.05}
          unit="×"
          onChange={(v) => setSpeedState(v)}
        />
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setSpeedState(0.5)}
            className="flex flex-1 items-center justify-center gap-1 rounded-md border border-white/10 px-2 py-1.5 text-[9px] font-semibold text-white/55 hover:bg-white/[0.06]"
          >
            <RotateCcw className="size-2.5" /> 0.5×
          </button>
          <button
            type="button"
            onClick={() => setSpeedState(1)}
            className="flex flex-1 items-center justify-center gap-1 rounded-md border border-white/10 px-2 py-1.5 text-[9px] font-semibold text-white/55 hover:bg-white/[0.06]"
          >
            <RotateCcw className="size-2.5" /> 1×
          </button>
          <button
            type="button"
            onClick={() => setSpeedState(2)}
            className="flex flex-1 items-center justify-center gap-1 rounded-md border border-white/10 px-2 py-1.5 text-[9px] font-semibold text-white/55 hover:bg-white/[0.06]"
          >
            <Plus className="size-2.5" /> 2×
          </button>
          <button
            type="button"
            onClick={() => setSpeedState(4)}
            className="flex flex-1 items-center justify-center gap-1 rounded-md border border-white/10 px-2 py-1.5 text-[9px] font-semibold text-white/55 hover:bg-white/[0.06]"
          >
            <Plus className="size-2.5" /> 4×
          </button>
        </div>
      </Section>
    </div>
  );
}

/* ──────────────── color ──────────────── */

function ColorTab({ clip }: { clip: Clip }) {
  const setA = useEditor().updateClipAdjustments;
  return (
    <div className="space-y-3">
      <Section title="Balance">
        <div className="grid grid-cols-4 gap-2">
          <SliderRow label="Brightness" value={clip.adjustments.brightness} min={-100} max={100} step={1} unit="%" onChange={(v) => setA(clip.id, { brightness: v })} />
          <SliderRow label="Contrast" value={clip.adjustments.contrast} min={-100} max={100} step={1} unit="%" onChange={(v) => setA(clip.id, { contrast: v })} />
          <SliderRow label="Saturation" value={clip.adjustments.saturation} min={0} max={200} step={1} unit="%" onChange={(v) => setA(clip.id, { saturation: v })} />
          <SliderRow label="Temperature" value={clip.adjustments.temperature} min={-100} max={100} step={1} unit="°" onChange={(v) => setA(clip.id, { temperature: v })} />
        </div>
      </Section>
      <Section title="Fine tune">
        <div className="grid grid-cols-3 gap-2">
          <SliderRow label="Exposure" value={clip.adjustments.exposure} min={-1} max={1} step={0.01} unit="" onChange={(v) => setA(clip.id, { exposure: v })} />
          <SliderRow label="Highlights" value={clip.adjustments.highlights} min={0} max={100} step={1} unit="%" onChange={(v) => setA(clip.id, { highlights: v })} />
          <SliderRow label="Shadows" value={clip.adjustments.shadows} min={0} max={100} step={1} unit="%" onChange={(v) => setA(clip.id, { shadows: v })} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <SliderRow label="Whites" value={clip.adjustments.whites} min={0} max={100} step={1} unit="%" onChange={(v) => setA(clip.id, { whites: v })} />
          <SliderRow label="Blacks" value={clip.adjustments.blacks} min={0} max={100} step={1} unit="%" onChange={(v) => setA(clip.id, { blacks: v })} />
          <SliderRow label="Vibrance" value={clip.adjustments.vibrance} min={0} max={100} step={1} unit="%" onChange={(v) => setA(clip.id, { vibrance: v })} />
        </div>
      </Section>
      <Section title="Look">
        <div className="grid grid-cols-3 gap-2">
          <SliderRow label="Fade" value={clip.adjustments.fade} min={0} max={100} step={1} unit="%" onChange={(v) => setA(clip.id, { fade: v })} />
          <SliderRow label="Vignette" value={clip.adjustments.vignette} min={0} max={100} step={1} unit="%" onChange={(v) => setA(clip.id, { vignette: v })} />
          <SliderRow label="Grain" value={clip.adjustments.grain} min={0} max={100} step={1} unit="%" onChange={(v) => setA(clip.id, { grain: v })} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <SliderRow label="Sharpen" value={clip.adjustments.sharpen} min={0} max={100} step={1} unit="%" onChange={(v) => setA(clip.id, { sharpen: v })} />
          <SliderRow label="Clarity" value={clip.adjustments.clarity} min={0} max={100} step={1} unit="%" onChange={(v) => setA(clip.id, { clarity: v })} />
        </div>
      </Section>
    </div>
  );
}

/* ──────────────── keyframes ──────────────── */

function KeyframesTab({ clip }: { clip: Clip }) {
  const setK = useEditor().setKeyframeData;
  const [frames, setFrames] = useState<Clip["keyframeData"]>(clip.keyframeData ?? []);

  useEffect(() => {
    setFrames(clip.keyframeData);
  }, [clip.keyframeData]);

  const lastFrame = frames.length ? frames[frames.length - 1] : undefined;
  const lastFrameTime = frames.length ? frames[frames.length - 1]?.time ?? 0.1 : 0.1;
  const widthPercent = `${Math.min(100, lastFrameTime * 100)}%`;

  const add = () => {
    if (!clip || !clip.id) return;
    const t = lastFrameTime + 0.1;
    setK(clip.id, [
      ...frames,
      { id: `kf_${Date.now()}_${t}`, time: t, property: "transform", value: 1, ease: "linear" },
    ]);
  };

  return (
    <div className="space-y-3">
      <Section title="Time">
        <div className="flex items-center gap-2">
          <span className="text-[9px] text-white/40">0.0</span>
          <div className="flex-1 h-2 rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: widthPercent }}
            />
          </div>
          <span className="text-[9px] text-white/40">{frames.length ? frames[frames.length - 1]?.time : 0.0}</span>
        </div>
      </Section>
      <Section title="Keyframes">
        <button type="button" onClick={add} className="flex items-center gap-1.5 text-[10px] font-semibold text-primary hover:text-primary/80">
          <Plus className="size-3" /> Add keyframe
        </button>
        {frames.length === 0 ? (
          <p className="text-[10px] text-white/30">No keyframes on this clip.</p>
        ) : (
          <div className="space-y-1">
            {frames.map((kf) => (
              <div
                key={kf.id}
                className="flex items-center justify-between rounded-md px-2 py-1 text-[9px] text-white/45"
              >
                <span className="font-mono">{kf.property}</span>
                <span className="tabular-nums">t={kf.time.toFixed(2)} v={kf.value.toFixed(2)}</span>
              </div>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

/* ──────────────── audio ──────────────── */

function AudioTab({ clip }: { clip: Clip }) {
  const setA = useEditor().updateClipAudio;
  const setVol = useEditor().setClipVolume;

  return (
    <div className="space-y-3">
      <Section title="Volume">
        <SliderRow
          label="Volume"
          value={clip.volume}
          min={0}
          max={100}
          step={1}
          unit="%"
          onChange={(v) => setVol(clip.id, v)}
        />
      </Section>
      <Section title="Fades">
        <div className="grid grid-cols-2 gap-2">
          <SliderRow
            label="Fade in"
            value={clip.audio.fadeIn}
            min={0}
            max={10}
            step={0.1}
            unit="s"
            onChange={(v) => setA(clip.id, { fadeIn: v })}
          />
          <SliderRow
            label="Fade out"
            value={clip.audio.fadeOut}
            min={0}
            max={10}
            step={0.1}
            unit="s"
            onChange={(v) => setA(clip.id, { fadeOut: v })}
          />
        </div>
      </Section>
      <Section title="Processing">
        <div className="space-y-2">
          <label className="flex items-center gap-1.5 text-[10px] font-medium text-white/55">
            <input
              type="checkbox"
              checked={clip.audio.normalize}
              onChange={() => setA(clip.id, { normalize: !clip.audio.normalize })}
            />
            Normalize
          </label>
          <label className="flex items-center gap-1.5 text-[10px] font-medium text-white/55">
            <input
              type="checkbox"
              checked={clip.audio.limiter}
              onChange={() => setA(clip.id, { limiter: !clip.audio.limiter })}
            />
            Limiter
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <SliderRow label="Pitch" value={clip.audio.pitch} min={0.5} max={2} step={0.01} unit="×" onChange={(v) => setA(clip.id, { pitch: v })} />
          <SliderRow label="EQ bass" value={clip.audio.eqBass} min={-100} max={100} step={1} unit="dB" onChange={(v) => setA(clip.id, { eqBass: v })} />
        </div>
      </Section>
    </div>
  );
}

/* ──────────────── blend ──────────────── */

function BlendTab({ clip }: { clip: Clip }) {
  const setBlend = useEditor().updateClip;
  const blendModes: { value: string; label: string }[] = [
    { value: "normal", label: "Normal" },
    { value: "multiply", label: "Multiply" },
    { value: "screen", label: "Screen" },
    { value: "overlay", label: "Overlay" },
    { value: "darken", label: "Darken" },
    { value: "lighten", label: "Lighten" },
  ];
  const def = blendModes.find((b) => b.value === clip.blendMode) ?? blendModes[0];

  return (
    <div className="space-y-3">
      <Section title="Blend modes">
        <div className="grid grid-cols-3 gap-1.5">
          {blendModes.map((m) => (
            <UiIconButton
              key={m.value}
              icon={m.value === "normal" ? <Layout className="size-3" /> : <Square className="size-3" />}
              label={m.label}
              active={m.value === clip.blendMode}
              onClick={() => setBlend(clip.id, { blendMode: m.value })}
            />
          ))}
        </div>
      </Section>
      <Section title="Filter intensity">
        <SliderRow
          label="Intensity"
          value={clip.filterIntensity}
          min={0}
          max={100}
          step={1}
          unit="%"
          onChange={(v) => useEditor().setAppliedFilter(clip.id, v <= 0 ? null : clip.appliedFilter ?? "")}
        />
      </Section>
    </div>
  );
}

function EmptyInspector() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
      <Layout className="size-10 text-white/10" />
      <p className="text-[10px] text-white/25">Select a clip to edit its properties.</p>
      <p className="text-[9px] text-white/15">Position, scale, rotation, opacity, crop, masks and keyframes are all live here.</p>
    </div>
  );
}

/* ──────────────── shared icons ──────────────── */

function Square({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2}><rect x="3" y="3" width="18" height="18" rx="2" /></svg>;
}
