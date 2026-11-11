import { useState, useCallback } from "react";
import {
  Move, Crop, Gauge, SlidersHorizontal, Sparkles, Shapes, Wand2,
  Volume2, ArrowDownToLine, Waves, Mic2, Mic, Music4,
  Type, BookOpen, Palette, Captions, Diamond, Eye, Play,
  Sun, Contrast, Lightbulb, Zap, RotateCcw, ChevronDown, ChevronRight,
  Copy, Trash2, Lock, Unlock, Key, Star, Minimize2,
  BarChart3, Droplets, Aperture, MousePointer2,
} from "lucide-react";
import { useEditor, type Clip } from "./EditorContext";
import { EFFECT_REGISTRY, getEffect, getDefaultParams } from "./effect-registry";

/* ─── Section ─── */

function Section({ title, icon: Icon, defaultOpen = true, accent, children }: {
  title: string; icon?: typeof Sparkles; defaultOpen?: boolean; accent?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-1.5 px-3 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors">
        {open ? <ChevronDown className="size-3 text-gold/50" /> : <ChevronRight className="size-3 text-muted-foreground/50" />}
        {Icon && <Icon className={`size-3 ${accent ? "text-gold/60" : "text-muted-foreground/40"}`} />}
        <span className={`text-[9px] font-bold tracking-[0.12em] uppercase ${accent ? "text-gold/60" : "text-foreground/50"}`}>{title}</span>
      </button>
      {open && <div className="px-3 pb-3 space-y-2.5">{children}</div>}
    </div>
  );
}

/* ─── Connected Slider — now calls onChange ─── */

function Slider({ label, value, onChange, min = 0, max = 100, step = 1, unit = "" }: {
  label: string; value: number; onChange?: (v: number) => void; min?: number; max?: number; step?: number; unit?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[9px] text-muted-foreground/60 w-14 shrink-0">{label}</span>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange?.(Number(e.target.value))}
        className="flex-1 h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer"
      />
      <span className="text-[9px] tabular-nums text-muted-foreground/50 w-10 text-right">{value > 0 && min < 0 ? "+" : ""}{Math.round(value)}{unit}</span>
    </div>
  );
}

function Toggle({ label, on = false, premium, onChange }: { label: string; on?: boolean; premium?: boolean; onChange?: (v: boolean) => void }) {
  const [active, setActive] = useState(on);
  return (
    <div className="flex items-center justify-between">
      <span className="text-[10px] text-foreground/50 flex items-center gap-1.5">
        {label}
        {premium && <span className="text-[7px] rounded bg-gold/10 text-gold/60 px-1 py-px font-bold">PRO</span>}
      </span>
      <button type="button" onClick={() => { const next = !active; setActive(next); onChange?.(next); }} className={`w-8 h-4 rounded-full transition-all ${active ? "bg-gold" : "bg-[oklch(0.18_0.01_265)]"}`}>
        <div className={`size-3 rounded-full bg-white shadow-sm transition-transform mt-0.5 ${active ? "translate-x-4" : "translate-x-0.5"}`} />
      </button>
    </div>
  );
}

function Swatch({ color, active, onClick }: { color: string; active?: boolean; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`size-6 rounded-lg transition-all ${active ? "ring-2 ring-gold ring-offset-1 ring-offset-[oklch(0.09_0.01_265)]" : "hover:scale-110"}`} style={{ backgroundColor: color }} />
  );
}

function Chip({ label, active, onClick }: { label: string; active?: boolean; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-full border px-2.5 py-1 text-[8px] font-medium transition-all active:scale-95 ${active ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 bg-[oklch(0.13_0.01_265)] text-muted-foreground/60 hover:bg-[oklch(0.16_0.01_265)] hover:text-foreground/70"}`}>
      {label}
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════ */
/* ─── Main Inspector ─── */
/* ═══════════════════════════════════════════════════════════════ */

export function InspectorPanel() {
  const { selectedClipId, getSelectedClip, getSelectedTrack, clipToolbar, duplicateClip, deleteClip, clipNotes, clipColors, setClipNote, setClipColor } = useEditor();
  const clip = getSelectedClip();
  const track = getSelectedTrack();

  if (!clip || !clipToolbar) return <EmptyInspector />;

  return (
    <div className="flex h-full flex-col bg-[oklch(0.09_0.01_265)]">
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-border/40 px-3 py-2 shrink-0">
        <div className="w-1.5 h-5 rounded-full shrink-0" style={{ backgroundColor: track?.group === "video" ? "oklch(0.50 0.06 260)" : track?.group === "text" ? "oklch(0.50 0.08 180)" : "oklch(0.50 0.10 140)" }} />
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold text-foreground/80 truncate">{clip.label}</p>
          <p className="text-[8px] text-muted-foreground/50 capitalize">{clip.kind} · {track?.label}</p>
        </div>
        <div className="flex items-center gap-0.5">
          <button type="button" onClick={() => duplicateClip(clip.id)} className="rounded-lg p-1.5 text-muted-foreground/50 hover:text-foreground hover:bg-[oklch(0.14_0.01_265)] active:scale-90 transition-all" aria-label="Copy"><Copy className="size-3" /></button>
          <button type="button" onClick={() => deleteClip(clip.id)} className="rounded-lg p-1.5 text-muted-foreground/50 hover:text-red-400 hover:bg-red-500/10 active:scale-90 transition-all" aria-label="Delete"><Trash2 className="size-3" /></button>
        </div>
      </div>

      {/* Duration bar */}
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-border/20 bg-[oklch(0.08_0.01_265)]">
        <span className="text-[8px] text-muted-foreground/40">Duration</span>
        <span className="text-[9px] tabular-nums text-gold/70 font-medium">{clip.durationSec.toFixed(1)}s</span>
        <span className="text-[8px] text-muted-foreground/30">·</span>
        <span className="text-[8px] text-muted-foreground/40">Speed</span>
        <span className="text-[9px] tabular-nums text-foreground/60 font-medium">{clip.speed}×</span>
        {clip.keyframes > 0 && (<><span className="text-[8px] text-muted-foreground/30">·</span><Diamond className="size-2.5 text-gold/40" /><span className="text-[9px] tabular-nums text-gold/50">{clip.keyframes}</span></>)}
        {clip.effects.length > 0 && (<><span className="text-[8px] text-muted-foreground/30">·</span><Sparkles className="size-2.5 text-purple-400/50" /><span className="text-[9px] tabular-nums text-purple-400/60">{clip.effects.length}</span></>)}
      </div>

      {/* Clip Notes — NOW FUNCTIONAL */}
      <div className="border-b border-border/15 px-3 py-2">
        <div className="flex items-center gap-1.5 mb-1.5">
          <span className="text-[8px] font-bold tracking-[0.12em] uppercase text-foreground/40">Notes</span>
        </div>
        <textarea value={clipNotes[clip.id] ?? ""} onChange={(e) => setClipNote(clip.id, e.target.value)}
          placeholder="Add a note..." rows={2}
          className="w-full rounded-lg bg-surface border border-border/20 px-2.5 py-1.5 text-[10px] text-foreground/70 placeholder:text-muted-foreground/30 outline-none resize-none focus:border-primary/30" />
      </div>

      {/* Color Labels — NOW FUNCTIONAL */}
      <div className="border-b border-border/15 px-3 py-2">
        <div className="flex items-center gap-1.5 mb-1.5">
          <span className="text-[8px] font-bold tracking-[0.12em] uppercase text-foreground/40">Label</span>
        </div>
        <div className="flex gap-1.5">
          {[{ color: "#3b82f6", label: "Main" }, { color: "#22c55e", label: "B-roll" }, { color: "#f59e0b", label: "Audio" }, { color: "#ef4444", label: "Important" }, { color: "#a855f7", label: "Review" }, { color: "#06b6d4", label: "Final" }].map((c) => (
            <button key={c.label} type="button" onClick={() => setClipColor(clip.id, clipColors[clip.id] === c.color ? "" : c.color)}
              title={c.label}
              className={`size-6 rounded-full border-2 transition-all ${clipColors[clip.id] === c.color ? "border-white scale-110" : "border-transparent hover:scale-105"}`}
              style={{ backgroundColor: c.color }} />
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {clipToolbar === "video-tools" && <VideoInspector clip={clip} />}
        {clipToolbar === "audio-tools" && <AudioInspector clip={clip} />}
        {clipToolbar === "text-tools" && <TextInspector clip={clip} />}
      </div>
    </div>
  );
}

/* ─── Empty State ─── */

function EmptyInspector() {
  return (
    <div className="flex h-full flex-col items-center justify-center bg-[oklch(0.09_0.01_265)] px-4 text-center">
      <div className="grid size-14 place-items-center rounded-2xl bg-[oklch(0.13_0.01_265)] border border-border/30 mb-3">
        <MousePointer2 className="size-6 text-muted-foreground/30" />
      </div>
      <p className="text-[11px] font-bold text-foreground/50 mb-1">Inspector</p>
      <p className="text-[9px] text-muted-foreground/40 leading-relaxed max-w-[180px]">Select a clip on the timeline to view and edit its properties</p>
      <div className="mt-5 space-y-1.5 w-full max-w-[200px]">
        <p className="text-[8px] font-bold tracking-[0.15em] uppercase text-muted-foreground/30">Quick tips</p>
        {["Click a clip to select it", "Right-click for clip menu", "Drag edges to trim"].map((tip) => (
          <div key={tip} className="flex items-center gap-1.5 rounded-lg bg-[oklch(0.12_0.01_265)]/50 px-2.5 py-1.5">
            <div className="size-1 rounded-full bg-gold/30" />
            <span className="text-[8px] text-muted-foreground/40">{tip}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════ */
/* ─── Video Inspector — CONNECTED ─── */
/* ═══════════════════════════════════════════════════════════════ */

const SPEED_PRESETS = [0.25, 0.5, 1, 1.5, 2, 4];

function VideoInspector({ clip }: { clip: Clip }) {
  const { updateClipTransform, updateClipAdjustments, updateClip, setClipSpeed, updateClipChromaKey, toggleEffectOnClip, updateEffectParams, addEffectToClip, removeEffectFromClip } = useEditor();

  const setTransform = useCallback((key: string, value: number | boolean) => {
    updateClipTransform(clip.id, { [key]: value });
  }, [clip.id, updateClipTransform]);

  const setAdj = useCallback((key: string, value: number) => {
    updateClipAdjustments(clip.id, { [key]: value });
  }, [clip.id, updateClipAdjustments]);

  return (
    <>
      {/* Transform */}
      <Section title="Transform" icon={Move}>
        <Slider label="X Position" value={clip.transform.x} onChange={(v) => setTransform("x", v)} min={-100} max={100} />
        <Slider label="Y Position" value={clip.transform.y} onChange={(v) => setTransform("y", v)} min={-100} max={100} />
        <Slider label="Scale" value={clip.transform.scale} onChange={(v) => setTransform("scale", v)} min={10} max={300} unit="%" />
        <Slider label="Rotation" value={clip.transform.rotation} onChange={(v) => setTransform("rotation", v)} min={-360} max={360} unit="°" />
        <Slider label="Opacity" value={clip.transform.opacity} onChange={(v) => setTransform("opacity", v)} unit="%" />
        <div className="flex gap-1 pt-1">
          {["Fit", "Fill", "Stretch"].map((m) => (
            <Chip key={m} label={m} />
          ))}
        </div>
      </Section>

      {/* Speed — NOW CONNECTED */}
      <Section title="Speed" icon={Gauge}>
        <Slider label="Speed" value={Math.round(clip.speed * 100)} onChange={(v) => setClipSpeed(clip.id, v / 100)} min={25} max={400} unit="%" />
        <div className="flex gap-1 pt-0.5">
          {SPEED_PRESETS.map((s) => (
            <Chip key={s} label={`${s}×`} active={Math.abs(clip.speed - s) < 0.01} onClick={() => setClipSpeed(clip.id, s)} />
          ))}
        </div>
      </Section>

      {/* Color & Light — NOW CONNECTED */}
      <Section title="Color & Light" icon={Palette} defaultOpen={false} accent>
        <Slider label="Brightness" value={clip.adjustments.brightness} onChange={(v) => setAdj("brightness", v)} min={-100} max={100} />
        <Slider label="Exposure" value={clip.adjustments.exposure} onChange={(v) => setAdj("exposure", v)} min={-100} max={100} />
        <Slider label="Contrast" value={clip.adjustments.contrast} onChange={(v) => setAdj("contrast", v)} min={-100} max={100} />
        <Slider label="Highlights" value={clip.adjustments.highlights} onChange={(v) => setAdj("highlights", v)} min={-100} max={100} />
        <Slider label="Shadows" value={clip.adjustments.shadows} onChange={(v) => setAdj("shadows", v)} min={-100} max={100} />
        <Slider label="Saturation" value={clip.adjustments.saturation} onChange={(v) => setAdj("saturation", v)} min={-100} max={100} />
        <Slider label="Vibrance" value={clip.adjustments.vibrance} onChange={(v) => setAdj("vibrance", v)} min={-100} max={100} />
        <Slider label="Temperature" value={clip.adjustments.temperature} onChange={(v) => setAdj("temperature", v)} min={-100} max={100} />
        <Slider label="Tint" value={clip.adjustments.tint} onChange={(v) => setAdj("tint", v)} min={-100} max={100} />
        <Slider label="Vignette" value={clip.adjustments.vignette} onChange={(v) => setAdj("vignette", v)} min={0} max={100} />
        <Slider label="Grain" value={clip.adjustments.grain} onChange={(v) => setAdj("grain", v)} min={0} max={100} />
        <Slider label="Sharpen" value={clip.adjustments.sharpen} onChange={(v) => setAdj("sharpen", v)} min={0} max={100} />
        <Slider label="Clarity" value={clip.adjustments.clarity} onChange={(v) => setAdj("clarity", v)} min={0} max={100} />
      </Section>

      {/* Effects — Registry-based with parameters */}
      <Section title="Effects" icon={Sparkles} defaultOpen={false}>
        <div className="grid grid-cols-3 gap-1.5">
          {EFFECT_REGISTRY.filter((e) => e.supportedKinds.includes(clip.kind)).slice(0, 12).map((effect) => {
            const isActive = clip.effects.includes(effect.id);
            return (
              <button key={effect.id} type="button" onClick={() => {
                if (isActive) {
                  removeEffectFromClip(clip.id, effect.id);
                } else {
                  addEffectToClip(clip.id, effect.id);
                  if (effect.params.length > 0) {
                    updateEffectParams(clip.id, effect.id, getDefaultParams(effect.id));
                  }
                }
                <button
                  className={`flex flex-col items-center gap-1 rounded-xl border p-2 transition-all ${isActive ? "border-gold/40 bg-gold/10" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.16_0.01_265)]"} active:scale-95`}
                  type="button"
                  onClick={() => {
                    if (isActive) {
                      removeEffectFromClip(clip.id, effect.id);
                    } else {
                      addEffectToClip(clip.id, effect.id);
                      if (effect.params.length > 0) {
                        updateEffectParams(clip.id, effect.id, getDefaultParams(effect.id));
                      }
                    }
                  }}
                >
                  <Sparkles className={`size-3 ${isActive ? "text-gold" : "text-foreground/30"}`} />
                  <span className={`text-[7px] ${isActive ? "text-gold" : "text-muted-foreground/50"}`}>{effect.name}</span>
                  {isActive && <span className="text-[6px] text-gold/60">ON</span>}
                </button>
            );
          })}
        </div>
        
        {/* Effect parameters for applied effects */}
        {clip.effects.filter((e) => getEffect(e)?.params.length).map((effectId) => {
          const effect = getEffect(effectId);
          if (!effect) return null;
          const params = clip.effectParams[effectId] ?? getDefaultParams(effectId);
          return (
            <div key={effectId} className="mt-2 p-2 rounded-lg border border-border/15 bg-[oklch(0.10_0.01_265)]">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[8px] font-bold text-gold/60">{effect.name}</span>
                <button type="button" onClick={() => removeEffectFromClip(clip.id, effectId)}
                  className="text-[7px] text-red-400/50 hover:text-red-400">Remove</button>
              </div>
              {effect.params.map((param) => {
                const val = params[param.id] ?? param.default;
                if (param.type === "slider" && typeof val === "number") {
                  return (
                    <Slider key={param.id} label={param.label} value={val}
                      onChange={(v) => updateEffectParams(clip.id, effectId, { ...params, [param.id]: v })}
                      min={param.min ?? 0} max={param.max ?? 100} step={param.step ?? 1} unit={param.unit ?? ""} />
                  );
                }
                return null;
              })}
            </div>
          );
        })}
      </Section>

      {/* Mask & Chroma Key — NOW CONNECTED */}
      <Section title="Mask & Chroma Key" icon={Shapes} defaultOpen={false}>
        <Toggle label="Chroma Key" on={clip.chromaKey.enabled} onChange={(v) => updateClipChromaKey(clip.id, { enabled: v })} />
        <Slider label="Tolerance" value={clip.chromaKey.tolerance} onChange={(v) => updateClipChromaKey(clip.id, { tolerance: v })} min={0} max={100} />
        <Slider label="Feather" value={clip.chromaKey.feather} onChange={(v) => updateClipChromaKey(clip.id, { feather: v })} min={0} max={50} />
        <div className="flex gap-1 pt-1">
          {["Circle", "Rectangle", "Custom"].map((m) => <Chip key={m} label={m} />)}
        </div>
      </Section>

      {/* Blend Mode — NOW CONNECTED */}
      <Section title="Blend Mode" icon={Wand2} defaultOpen={false}>
        <div className="flex gap-1 flex-wrap">
          {["normal", "multiply", "screen", "overlay", "darken", "lighten", "color-dodge", "color-burn", "soft-light", "hard-light"].map((mode) => (
            <Chip key={mode} label={mode} active={clip.blendMode === mode} onClick={() => updateClip(clip.id, { blendMode: mode })} />
          ))}
        </div>
      </Section>

      {/* Keyframes */}
      <Section title="Keyframes" icon={Diamond} defaultOpen={false} accent>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Diamond className="size-3 text-gold/60" />
            <span className="text-[10px] text-foreground/50">{clip.keyframes} keyframe{clip.keyframes !== 1 ? "s" : ""}</span>
          </div>
        </div>
      </Section>
    </>
  );
}

/* ═══════════════════════════════════════════════════════════════ */
/* ─── Audio Inspector — CONNECTED ─── */
/* ═══════════════════════════════════════════════════════════════ */

function AudioInspector({ clip }: { clip: Clip }) {
  const { setClipVolume, setClipSpeed, updateClipAudio } = useEditor();

  return (
    <>
      <Section title="Volume" icon={Volume2}>
        <Slider label="Volume" value={clip.volume} onChange={(v) => setClipVolume(clip.id, v)} unit="%" />
        <Slider label="Fade In" value={clip.audio.fadeIn} onChange={(v) => updateClipAudio(clip.id, { fadeIn: v })} max={10} step={0.5} unit="s" />
        <Slider label="Fade Out" value={clip.audio.fadeOut} onChange={(v) => updateClipAudio(clip.id, { fadeOut: v })} max={10} step={0.5} unit="s" />
        <Toggle label="Auto Normalize" on={clip.audio.normalize} onChange={(v) => updateClipAudio(clip.id, { normalize: v })} />
        <Toggle label="Limiter" on={clip.audio.limiter} onChange={(v) => updateClipAudio(clip.id, { limiter: v })} />
      </Section>

      <Section title="Speed & Pitch" icon={Gauge}>
        <Slider label="Speed" value={Math.round(clip.speed * 100)} onChange={(v) => setClipSpeed(clip.id, v / 100)} min={25} max={400} unit="%" />
        <Slider label="Pitch" value={clip.audio.pitch} onChange={(v) => updateClipAudio(clip.id, { pitch: v })} min={-12} max={12} unit="st" />
        <div className="flex gap-1 pt-0.5">
          {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => (
            <Chip key={s} label={`${s}×`} active={Math.abs(clip.speed - s) < 0.01} onClick={() => setClipSpeed(clip.id, s)} />
          ))}
        </div>
      </Section>

      <Section title="Equalizer" icon={BarChart3} defaultOpen={false}>
        <Slider label="Bass (60Hz)" value={clip.audio.eqBass} onChange={(v) => updateClipAudio(clip.id, { eqBass: v })} min={-12} max={12} unit="dB" />
        <Slider label="Low-Mid (250Hz)" value={clip.audio.eqLowMid} onChange={(v) => updateClipAudio(clip.id, { eqLowMid: v })} min={-12} max={12} unit="dB" />
        <Slider label="Mid (1kHz)" value={clip.audio.eqMid} onChange={(v) => updateClipAudio(clip.id, { eqMid: v })} min={-12} max={12} unit="dB" />
        <Slider label="High-Mid (4kHz)" value={clip.audio.eqHighMid} onChange={(v) => updateClipAudio(clip.id, { eqHighMid: v })} min={-12} max={12} unit="dB" />
        <Slider label="Treble (12kHz)" value={clip.audio.eqTreble} onChange={(v) => updateClipAudio(clip.id, { eqTreble: v })} min={-12} max={12} unit="dB" />
        <div className="flex gap-1 pt-0.5">
          {["Voice", "Music", "Bass Boost", "Flat"].map((p) => <Chip key={p} label={p} />)}
        </div>
      </Section>
    </>
  );
}

/* ═══════════════════════════════════════════════════════════════ */
/* ─── Text Inspector — CONNECTED ─── */
/* ═══════════════════════════════════════════════════════════════ */

function TextInspector({ clip }: { clip: Clip }) {
  const { updateClipText } = useEditor();

  return (
    <>
      <Section title="Font & Style" icon={Type}>
        <div className="rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] p-2.5 space-y-2">
          <p className="text-[9px] text-foreground/50 font-bold">Font Family</p>
          <div className="flex gap-1 flex-wrap">
            {["Space Grotesk", "DM Sans", "Impact", "Script", "Mono"].map((f) => (
              <button key={f} type="button" onClick={() => updateClipText(clip.id, { fontFamily: f })}
                className={`rounded-lg border px-2.5 py-1.5 text-[8px] transition-all active:scale-95 ${clip.text.fontFamily === f ? "border-gold/40 bg-gold/10 text-gold" : "border-border/20 bg-[oklch(0.14_0.01_265)] text-muted-foreground/50 hover:bg-[oklch(0.18_0.01_265)]"}`}>
                {f}
              </button>
            ))}
          </div>
        </div>
        <Slider label="Font Size" value={clip.text.fontSize} onChange={(v) => updateClipText(clip.id, { fontSize: v })} min={8} max={200} unit="px" />
        <Slider label="Line Height" value={clip.text.lineHeight} onChange={(v) => updateClipText(clip.id, { lineHeight: v })} min={80} max={200} unit="%" />
        <Slider label="Letter Spacing" value={clip.text.letterSpacing} onChange={(v) => updateClipText(clip.id, { letterSpacing: v })} min={-10} max={20} unit="px" />
      </Section>

      <Section title="Color & Appearance" icon={Palette}>
        <div className="flex gap-1.5 flex-wrap">
          {["#ffffff", "#000000", "#d4a053", "#e84040", "#4a90d9", "#4ad98b", "#9b59b6", "#f39c12"].map((c) => (
            <Swatch key={c} color={c} active={clip.text.color === c} onClick={() => updateClipText(clip.id, { color: c })} />
          ))}
        </div>
        <Slider label="Stroke Width" value={clip.text.stroke} onChange={(v) => updateClipText(clip.id, { stroke: v })} min={0} max={10} unit="px" />
        <Slider label="Shadow" value={clip.text.shadow} onChange={(v) => updateClipText(clip.id, { shadow: v })} min={0} max={20} />
      </Section>

      <Section title="Position & Animation" icon={Move} accent>
        <div className="flex gap-1 flex-wrap">
          {["fade-in", "fade-out", "slide-up", "slide-down", "typewriter", "bounce", "scale", "rotate", "word-highlight"].map((anim) => (
            <Chip key={anim} label={anim} active={clip.text.animation === anim} onClick={() => updateClipText(clip.id, { animation: anim })} />
          ))}
        </div>
      </Section>

      {clip.label.toLowerCase().includes("caption") && (
        <Section title="Caption Settings" icon={Captions} defaultOpen={false}>
          <Slider label="Max Characters/Line" value={42} min={10} max={80} />
          <div className="flex gap-1 flex-wrap">
            {["Classic", "Modern", "Bold", "Karaoke", "Minimal"].map((style) => <Chip key={style} label={style} />)}
          </div>
        </Section>
      )}
    </>
  );
}
