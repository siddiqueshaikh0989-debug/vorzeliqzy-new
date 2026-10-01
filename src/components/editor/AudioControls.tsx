import { useState } from "react";
import {
  Volume2, ArrowDownToLine, Waves, Mic2, Mic, Music4, BarChart3, Gauge, Diamond,
  ChevronDown, ChevronRight, RotateCcw, Settings2,
} from "lucide-react";
import { useEditor } from "./EditorContext";

function Section({ title, icon: Icon, defaultOpen = true, children }: {
  title: string; icon?: typeof Volume2; defaultOpen?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-1.5 px-4 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors">
        {open ? <ChevronDown className="size-3 text-gold/50" /> : <ChevronRight className="size-3 text-muted-foreground/50" />}
        {Icon && <Icon className="size-3 text-muted-foreground/40" />}
        <span className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50">{title}</span>
      </button>
      {open && <div className="px-4 pb-3 space-y-2">{children}</div>}
    </div>
  );
}

function Slider({ label, value, onChange, min = 0, max = 100, step = 1, unit = "" }: {
  label: string; value: number; onChange?: (v: number) => void; min?: number; max?: number; step?: number; unit?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[9px] text-muted-foreground/60 w-20 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange?.(Number(e.target.value))} className="flex-1 h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
      <span className="text-[9px] tabular-nums text-muted-foreground/50 w-12 text-right">{value > 0 && min < 0 ? "+" : ""}{value}{unit}</span>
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

function Chip({ label, active, onClick }: { label: string; active?: boolean; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-full border px-2.5 py-1 text-[8px] font-medium transition-all active:scale-95 ${active ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 bg-[oklch(0.13_0.01_265)] text-muted-foreground/60 hover:bg-[oklch(0.16_0.01_265)]"}`}>
      {label}
    </button>
  );
}

export function AudioControls({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip, setClipVolume, setClipSpeed, updateClipAudio } = useEditor();
  const clip = getSelectedClip();

  if (!clip) {
    return (
      <div className="flex flex-col items-center justify-center h-48 px-4 text-center">
        <Volume2 className="size-8 text-muted-foreground/20 mb-2" />
        <p className="text-[11px] text-muted-foreground/50">Select an audio clip to edit</p>
      </div>
    );
  }

  return (
    <div className="pb-6">
      {/* Volume — CONNECTED */}
      <Section title="Volume" icon={Volume2}>
        <Slider label="Volume" value={clip.volume} onChange={(v) => setClipVolume(clip.id, v)} unit="%" />
        <Slider label="Fade In" value={clip.audio.fadeIn} onChange={(v) => updateClipAudio(clip.id, { fadeIn: v })} max={10} step={0.5} unit="s" />
        <Slider label="Fade Out" value={clip.audio.fadeOut} onChange={(v) => updateClipAudio(clip.id, { fadeOut: v })} max={10} step={0.5} unit="s" />
        <Toggle label="Auto Normalize" on={clip.audio.normalize} onChange={(v) => updateClipAudio(clip.id, { normalize: v })} />
        <Toggle label="Hard Limiter" on={clip.audio.limiter} onChange={(v) => updateClipAudio(clip.id, { limiter: v })} />
      </Section>

      {/* Speed & Pitch — CONNECTED */}
      <Section title="Speed & Pitch" icon={Gauge} defaultOpen={false}>
        <Slider label="Speed" value={Math.round(clip.speed * 100)} onChange={(v) => setClipSpeed(clip.id, v / 100)} min={25} max={400} unit="%" />
        <Slider label="Pitch" value={clip.audio.pitch} onChange={(v) => updateClipAudio(clip.id, { pitch: v })} min={-12} max={12} unit="st" />
        <div className="flex gap-1 pt-0.5">
          {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => (
            <Chip key={s} label={`${s}×`} active={Math.abs(clip.speed - s) < 0.01} onClick={() => setClipSpeed(clip.id, s)} />
          ))}
        </div>
      </Section>

      {/* Equalizer — CONNECTED */}
      <Section title="Equalizer" icon={BarChart3} defaultOpen={false}>
        <Slider label="Bass (60Hz)" value={clip.audio.eqBass} onChange={(v) => updateClipAudio(clip.id, { eqBass: v })} min={-12} max={12} unit="dB" />
        <Slider label="Low-Mid (250Hz)" value={clip.audio.eqLowMid} onChange={(v) => updateClipAudio(clip.id, { eqLowMid: v })} min={-12} max={12} unit="dB" />
        <Slider label="Mid (1kHz)" value={clip.audio.eqMid} onChange={(v) => updateClipAudio(clip.id, { eqMid: v })} min={-12} max={12} unit="dB" />
        <Slider label="High-Mid (4kHz)" value={clip.audio.eqHighMid} onChange={(v) => updateClipAudio(clip.id, { eqHighMid: v })} min={-12} max={12} unit="dB" />
        <Slider label="Treble (12kHz)" value={clip.audio.eqTreble} onChange={(v) => updateClipAudio(clip.id, { eqTreble: v })} min={-12} max={12} unit="dB" />
        <div className="flex gap-1 pt-0.5">
          {["Voice", "Music", "Bass Boost", "Flat"].map((p) => (
            <Chip key={p} label={p} onClick={() => {
              const presets: Record<string, { eqBass: number; eqLowMid: number; eqMid: number; eqHighMid: number; eqTreble: number }> = {
                Voice: { eqBass: -2, eqLowMid: 2, eqMid: 4, eqHighMid: 2, eqTreble: 0 },
                Music: { eqBass: 3, eqLowMid: 1, eqMid: 0, eqHighMid: 1, eqTreble: 3 },
                "Bass Boost": { eqBass: 8, eqLowMid: 4, eqMid: 0, eqHighMid: -2, eqTreble: -1 },
                Flat: { eqBass: 0, eqLowMid: 0, eqMid: 0, eqHighMid: 0, eqTreble: 0 },
              };
              const preset = presets[p];
              if (preset) updateClipAudio(clip.id, preset);
            }} />
          ))}
        </div>
      </Section>
    </div>
  );
}
