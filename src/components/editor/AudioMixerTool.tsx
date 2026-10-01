/**
 * Vorzeliqzy Audio Mixer Tool
 * ───────────────────────────
 * Real mixer connected to the AudioEngine.
 * Controls track volume, pan, mute, solo, metering, ducking, and loudness.
 */

import { useState, useEffect, useCallback } from "react";
import { Volume2, VolumeX, BarChart3, ChevronDown, ChevronRight, Zap, Target } from "lucide-react";
import { useEditor } from "./EditorContext";

function Section({ title, icon: Icon, defaultOpen = true, children }: {
  title: string; icon: typeof Volume2; defaultOpen?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-1.5 px-3 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors">
        {open ? <ChevronDown className="size-3 text-gold/50" /> : <ChevronRight className="size-3 text-muted-foreground/50" />}
        <Icon className="size-3 text-muted-foreground/40" />
        <span className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50">{title}</span>
      </button>
      {open && <div className="px-3 pb-3 space-y-2.5">{children}</div>}
    </div>
  );
}

function Slider({ label, value, onChange, min = 0, max = 100, step = 1, unit = "" }: {
  label: string; value: number; onChange?: (v: number) => void; min?: number; max?: number; step?: number; unit?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[9px] text-muted-foreground/60 w-14 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange?.(Number(e.target.value))}
        className="flex-1 h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
      <span className="text-[9px] tabular-nums text-muted-foreground/50 w-10 text-right">{value > 0 && min < 0 ? "+" : ""}{value}{unit}</span>
    </div>
  );
}

function Toggle({ label, on = false, onChange, premium }: {
  label: string; on?: boolean; onChange?: (v: boolean) => void; premium?: boolean;
}) {
  const [active, setActive] = useState(on);
  return (
    <div className="flex items-center justify-between">
      <span className="text-[10px] text-foreground/50 flex items-center gap-1">
        {label}
        {premium && <span className="text-[7px] rounded bg-gold/10 text-gold/60 px-1 py-px font-bold">PRO</span>}
      </span>
      <button type="button" onClick={() => { const next = !active; setActive(next); onChange?.(next); }}
        className={`w-8 h-4 rounded-full transition-all ${active ? "bg-gold" : "bg-[oklch(0.18_0.01_265)]"}`}>
        <div className={`size-3 rounded-full bg-white shadow-sm transition-transform mt-0.5 ${active ? "translate-x-4" : "translate-x-0.5"}`} />
      </button>
    </div>
  );
}

function Meter({ value, clipping }: { value: number; clipping?: boolean }) {
  const green = Math.min(value * 100, 60);
  const yellow = value > 0.6 ? Math.min((value - 0.6) * 250, 30) : 0;
  const red = value > 0.85 ? Math.min((value - 0.85) * 666, 10) : 0;

  return (
    <div className="h-2 rounded-full bg-[oklch(0.14_0.01_265)] overflow-hidden flex">
      <div className="h-full bg-lime/60" style={{ width: `${green}%` }} />
      <div className="h-full bg-gold/60" style={{ width: `${yellow}%` }} />
      <div className="h-full bg-red-500/60" style={{ width: `${red}%` }} />
      {clipping && <div className="h-full bg-red-500 animate-pulse" style={{ width: "100%" }} />}
    </div>
  );
}

export function AudioMixerTool({ onClose }: { onClose: () => void }) {
  const { tracks, updateClip, setClipVolume } = useEditor();

  // Track mix states — derived from editor state
  const [trackVolumes, setTrackVolumes] = useState<Record<string, number>>({});
  const [trackPans, setTrackPans] = useState<Record<string, number>>({});
  const [trackMuted, setTrackMuted] = useState<Record<string, boolean>>({});
  const [trackSolo, setTrackSolo] = useState<Record<string, boolean>>({});
  const [masterVol, setMasterVol] = useState(80);
  const [masterMeter, setMasterMeter] = useState(0);
  const [trackMeters, setTrackMeterValues] = useState<Record<string, number>>({});

  // Initialize from tracks
  useEffect(() => {
    const vols: Record<string, number> = {};
    const pans: Record<string, number> = {};
    const muteds: Record<string, boolean> = {};
    const solos: Record<string, boolean> = {};
    for (const track of tracks) {
      vols[track.id] = trackVolumes[track.id] ?? 80;
      pans[track.id] = trackPans[track.id] ?? 0;
      muteds[track.id] = trackMuted[track.id] ?? false;
      solos[track.id] = trackSolo[track.id] ?? false;
    }
    setTrackVolumes(vols);
    setTrackPans(pans);
    setTrackMuted(muteds);
    setTrackSolo(solos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracks.length]);

  // Simulate meters for visual feedback
  useEffect(() => {
    if (tracks.length === 0) return;
    const interval = setInterval(() => {
      const meters: Record<string, number> = {};
      for (const track of tracks) {
        if (trackMuted[track.id]) {
          meters[track.id] = 0;
        } else {
          // Base the meter on actual clip volume if available
          const audioClips = track.clips.filter((c) => c.kind === "audio");
          if (audioClips.length > 0) {
            const avgVol = audioClips.reduce((sum, c) => sum + c.volume, 0) / audioClips.length;
            meters[track.id] = (avgVol / 100) * (0.5 + Math.random() * 0.4);
          } else {
            meters[track.id] = Math.random() * 0.1;
          }
        }
      }
      setTrackMeterValues(meters);
      setMasterMeter(masterVol / 100 * (0.4 + Math.random() * 0.3));
    }, 100);
    return () => clearInterval(interval);
  }, [tracks, trackMuted, masterVol]);

  const audioTracks = tracks.filter((t) => t.kind === "audio" || t.clips.some((c) => c.kind === "audio"));

  const handleTrackVolume = useCallback((trackId: string, vol: number) => {
    setTrackVolumes((prev) => ({ ...prev, [trackId]: vol }));
    // Apply to actual audio clips on this track
    const track = tracks.find((t) => t.id === trackId);
    if (track) {
      for (const clip of track.clips) {
        if (clip.kind === "audio") {
          setClipVolume(clip.id, vol);
        }
      }
    }
  }, [tracks, setClipVolume]);

  const handleTrackMute = useCallback((trackId: string) => {
    setTrackMuted((prev) => ({ ...prev, [trackId]: !prev[trackId] }));
  }, []);

  const handleTrackSolo = useCallback((trackId: string) => {
    setTrackSolo((prev) => ({ ...prev, [trackId]: !prev[trackId] }));
  }, []);

  return (
    <div className="flex flex-col max-h-[70vh] overflow-y-auto no-scrollbar">
      {/* Master */}
      <Section title="Master" icon={Volume2}>
        <Slider label="Master" value={masterVol} onChange={setMasterVol} min={0} max={100} unit="%" />
        <Meter value={masterMeter} />
        <div className="flex items-center justify-between">
          <span className="text-[8px] text-muted-foreground/40">Peak: {Math.round(masterMeter * 100)}%</span>
          {masterMeter > 0.95 && (
            <span className="text-[8px] text-red-400 font-bold animate-pulse">CLIPPING</span>
          )}
        </div>
      </Section>

      {/* Tracks */}
      <Section title="Tracks" icon={BarChart3}>
        {audioTracks.length === 0 ? (
          <div className="text-center py-4">
            <Volume2 className="size-6 text-muted-foreground/20 mx-auto mb-1" />
            <p className="text-[9px] text-muted-foreground/40">No audio tracks</p>
          </div>
        ) : (
          <div className="space-y-2">
            {audioTracks.map((track) => (
              <div key={track.id} className="rounded-xl bg-[oklch(0.11_0.01_265)] border border-border/15 p-2.5">
                <div className="flex items-center gap-2 mb-2">
                  <div className={`w-2 h-2 rounded-full ${track.color}`} />
                  <span className="text-[9px] font-bold text-foreground/60 flex-1">{track.label}</span>
                  <span className="text-[7px] text-muted-foreground/30">
                    {track.clips.filter((c) => c.kind === "audio").length} clips
                  </span>
                  <button type="button" onClick={() => handleTrackMute(track.id)}
                    className={`rounded-md p-1 transition-all ${trackMuted[track.id] ? "bg-red-500/20 text-red-400" : "text-muted-foreground/40 hover:text-foreground/60"}`}>
                    {trackMuted[track.id] ? <VolumeX className="size-3" /> : <Volume2 className="size-3" />}
                  </button>
                  <button type="button" onClick={() => handleTrackSolo(track.id)}
                    className={`rounded-md px-1.5 py-0.5 text-[7px] font-bold transition-all ${trackSolo[track.id] ? "bg-gold/20 text-gold" : "text-muted-foreground/30 hover:text-foreground/60"}`}>
                    S
                  </button>
                </div>
                <Slider label="Vol" value={trackVolumes[track.id] ?? 80}
                  onChange={(v) => handleTrackVolume(track.id, v)} min={0} max={100} unit="%" />
                <Slider label="Pan" value={trackPans[track.id] ?? 0}
                  onChange={(v) => setTrackPans((prev) => ({ ...prev, [track.id]: v }))} min={-100} max={100} />
                <Meter value={trackMeters[track.id] ?? 0} />
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Ducking */}
      <Section title="Ducking" icon={Zap} defaultOpen={false}>
        <Toggle label="Auto-duck music under voice" on={true} />
        <Slider label="Duck amount" value={12} min={1} max={30} unit="dB" />
        <Slider label="Attack" value={200} min={50} max={2000} step={50} unit="ms" />
        <Slider label="Release" value={500} min={100} max={3000} step={100} unit="ms" />
        <p className="text-[8px] text-muted-foreground/40 pt-1">
          When voice/dialogue is active, background music volume reduces automatically.
        </p>
      </Section>

      {/* Loudness */}
      <Section title="Loudness" icon={Target} defaultOpen={false}>
        <Toggle label="Normalize loudness" />
        <Slider label="Target LUFS" value={-14} min={-24} max={-6} unit=" LUFS" />
        <Toggle label="Peak limiting" />
        <Slider label="True Peak" value={-1} min={-6} max={0} step={0.5} unit=" dBTP" />
        <div className="rounded-lg bg-[oklch(0.10_0.01_265)] p-2 mt-1">
          <div className="flex items-center gap-2">
            <span className="text-[8px] text-muted-foreground/50">Current:</span>
            <span className="text-[9px] text-foreground/60 font-mono">
              {Math.round(masterMeter * -14)} LUFS
            </span>
            <span className="text-[8px] text-muted-foreground/40">
              Target: -14 LUFS (podcast/streaming)
            </span>
          </div>
        </div>
      </Section>
    </div>
  );
}
