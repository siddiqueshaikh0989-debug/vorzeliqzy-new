import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Play, Pause, Music4, Mic2, Scissors, Sparkles, Waves, Activity,
  Radio, Download, SlidersHorizontal, Shuffle, Volume2, Headphones,
  Gauge, Mic, CircleDot, AudioLines, Timer, Music,
} from "lucide-react";
import { AppShell, ScreenHeader, FreeBadge } from "@/components/AppShell";
import { AiProcessing } from "@/components/AiProcessing";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { usePremiumGate } from "@/components/premium/usePremiumGate";
import { Waveform } from "@/components/Waveform";

export const Route = createFileRoute("/audio")({
  head: () => ({
    meta: [
      { title: "Audio Lab — Professional Audio Studio | Vorzeliqzy" },
      { name: "description", content: "Vocal isolation, beat detection, audio extraction, EQ, fades, noise removal and a royalty-free sound library — all in one professional audio workspace." },
      { property: "og:title", content: "Vorzeliqzy Audio Lab" },
      { property: "og:description", content: "Professional audio editing with vocal isolation, beat detection, and royalty-free music." },
    ],
  }),
  component: AudioLabScreen,
});

/* ─── Data ─── */

const tabs = [
  ["clean", "Clean Up", Waves],
  ["isolate", "Isolate", Headphones],
  ["beats", "Beats", Music],
  ["mix", "Mix", SlidersHorizontal],
  ["library", "Library", Music4],
] as const;

const cleanTools = [
  { label: "Noise reduction", icon: Waves, desc: "Remove background noise" },
  { label: "Voice enhance", icon: Mic2, desc: "Boost vocal clarity" },
  { label: "De-ess & de-hum", icon: SlidersHorizontal, desc: "Remove sibilance & hum" },
  { label: "Remove silence", icon: Scissors, desc: "Cut silent sections" },
  { label: "Loudness match", icon: Activity, desc: "Normalize levels" },
  { label: "Extract audio", icon: Download, desc: "Separate audio from video" },
  { label: "Ducking", icon: Volume2, desc: "Auto lower music for voice" },
  { label: "Limiter", icon: Gauge, desc: "Prevent audio clipping" },
];

const sfx = [
  { name: "Whoosh Deep", len: "0:01", cat: "Transition" },
  { name: "Impact Forge", len: "0:02", cat: "Impact" },
  { name: "Riser Neon", len: "0:03", cat: "Riser" },
  { name: "Pop Click", len: "0:01", cat: "UI" },
  { name: "Crowd Lift", len: "0:04", cat: "Ambience" },
  { name: "Tape Stop", len: "0:02", cat: "Glitch" },
  { name: "Cinematic Hit", len: "0:02", cat: "Impact" },
  { name: "Swoosh Fast", len: "0:01", cat: "Transition" },
  { name: "Digital Glitch", len: "0:03", cat: "Glitch" },
  { name: "Epic Build", len: "0:05", cat: "Riser" },
];

const tracks = [
  { name: "Night Drive", bpm: 92, mood: "Lofi", key: "Am" },
  { name: "Frag Rush", bpm: 148, mood: "Phonk", key: "Em" },
  { name: "Sunbleach", bpm: 104, mood: "Indie", key: "C" },
  { name: "Iron Bloom", bpm: 128, mood: "Cinematic", key: "Dm" },
  { name: "Deep Current", bpm: 100, mood: "Ambient", key: "F" },
  { name: "Neon Pulse", bpm: 136, mood: "Electronic", key: "Gm" },
];

const mixChannels = [
  { label: "Dialogue", icon: Mic2, color: "bg-blue-500" },
  { label: "Music", icon: Music4, color: "bg-amber-500" },
  { label: "Effects", icon: Waves, color: "bg-teal" },
  { label: "Ambience", icon: Radio, color: "bg-purple-500" },
];

/* ─── Audio Lab Screen ─── */

function AudioLabScreen() {
  const [tab, setTab] = useState<(typeof tabs)[number][0]>("clean");
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0.3);
  const [vocal, setVocal] = useState(70);
  const [music, setMusic] = useState(35);
  const [job, setJob] = useState<{ label: string; progress: number } | null>(null);
  const [bpm, setBpm] = useState(112);
  const [fadeIn, setFadeIn] = useState(0.4);
  const { gate, sheet } = usePremiumGate();
  const [fadeOut, setFadeOut] = useState(0.8);
  const [mixLevels, setMixLevels] = useState({ dialogue: 80, music: 50, effects: 60, ambience: 30 });

  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => setProgress((p) => (p > 0.96 ? 0.02 : p + 0.02)), 220);
    return () => clearTimeout(id);
  }, [playing, progress]);

  useEffect(() => {
    if (!job) return;
    if (job.progress >= 100) {
      const done = setTimeout(() => setJob(null), 900);
      return () => clearTimeout(done);
    }
    const id = setTimeout(
      () => setJob((j) => (j ? { ...j, progress: Math.min(100, j.progress + 14) } : j)),
      240,
    );
    return () => clearTimeout(id);
  }, [job]);

  const run = (label: string) => setJob({ label, progress: 10 });

  return (
    <AppShell>
      <div className="vz-page-enter">
        {/* ── Header ── */}
        <header className="relative overflow-hidden px-4 pt-6 pb-5">
          <div className="absolute inset-0 bg-gradient-to-br from-teal/5 via-transparent to-primary/5" />
          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-teal/80 to-teal/60 text-white">
                <Headphones className="size-5" strokeWidth={1.8} />
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight">Audio Lab</h1>
                <p className="text-[11px] text-muted-foreground mt-0.5">Professional audio editing workspace</p>
              </div>
            </div>
          </div>
        </header>

        {/* ── Player ── */}
        <section className="px-4">
          <div className="vz-card p-4 vz-card-enter">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="bg-gold grid size-12 shrink-0 place-items-center rounded-full text-primary-foreground shadow-glow"
              >
                {playing ? <Pause className="size-5" /> : <Play className="size-5 ml-0.5" />}
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">interview_take_03.wav</p>
                <p className="text-[11px] text-muted-foreground">
                  Stereo · 48 kHz · detected {bpm} BPM
                </p>
              </div>
              <span className="font-display text-[11px] tabular-nums text-muted-foreground">
                00:{String(Math.round(progress * 42)).padStart(2, "0")} / 00:42
              </span>
            </div>
            <div className="mt-3">
              <Waveform playing={playing} progress={progress} label="Master" />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Range label={`Fade in ${fadeIn.toFixed(1)}s`} min={0} max={3} step={0.1} value={fadeIn} onChange={setFadeIn} />
              <Range label={`Fade out ${fadeOut.toFixed(1)}s`} min={0} max={3} step={0.1} value={fadeOut} onChange={setFadeOut} />
            </div>
          </div>
        </section>

        {/* ── Tabs ── */}
        <div className="no-scrollbar mt-4 flex gap-1.5 overflow-x-auto px-4 pb-3">
          {tabs.map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`shrink-0 flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11px] font-semibold transition-all ${
                tab === key
                  ? "bg-primary text-primary-foreground shadow-glow"
                  : "bg-surface text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="size-3.5" />
              {label}
            </button>
          ))}
        </div>

        {job && (
          <div className="px-4 pb-3">
            <AiProcessing label={job.label} progress={job.progress} />
          </div>
        )}

        {/* ── Clean Up Tab ── */}
        {tab === "clean" && (
          <section className="px-4 vz-stagger">
            <div className="grid grid-cols-2 gap-2">
              {cleanTools.map(({ label, icon: Icon, desc }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => run(label)}
                  className="vz-card group flex flex-col items-start justify-between p-3.5 text-left vz-card-enter"
                >
                  <Icon className="size-5 text-primary transition-transform group-hover:scale-110" strokeWidth={1.8} />
                  <div className="mt-2">
                    <span className="text-[11px] leading-tight font-semibold block">{label}</span>
                    <span className="text-[9px] text-muted-foreground mt-0.5 block">{desc}</span>
                  </div>
                  <FreeBadge />
                </button>
              ))}
            </div>
            <p className="pt-3 text-[11px] leading-relaxed text-muted-foreground">
              All clean-up runs on your clip only. Your audio stays private.
            </p>
          </section>
        )}

        {/* ── Isolate Tab ── */}
        {tab === "isolate" && (
          <section className="space-y-3 px-4 vz-stagger">
            <div className="vz-card p-4 vz-card-enter">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold">Vocal Isolation</h2>
                <PlanBadge tier="premium" />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Split voice from music, then rebalance both stems independently.
              </p>
              <div className="mt-3 space-y-2">
                <Waveform tone="vocal" playing={playing} progress={progress} label="Vocal stem" />
                <Waveform tone="audio" playing={playing} progress={progress} label="Music stem" />
              </div>
              <Range label={`Vocal level ${vocal}%`} min={0} max={100} step={1} value={vocal} onChange={setVocal} />
              <Range label={`Music level ${music}%`} min={0} max={100} step={1} value={music} onChange={setMusic} />
              <Action
                icon={Mic2}
                onClick={() => {
                  if (!gate("premium", { name: "Vocal isolation", detail: "Splits a track into separate vocal and music stems you can rebalance." })) return;
                  run("Separating vocal and music stems");
                }}
              >
                Isolate stems
              </Action>
            </div>
            <div className="vz-card p-4 vz-card-enter">
              <h2 className="text-base font-bold">Intelligent Audio Match Cut</h2>
              <p className="mt-1 mb-3 text-xs text-muted-foreground">
                Aligns cuts to phrase ends so dialogue never clips mid-word.
              </p>
              <Action icon={Shuffle} onClick={() => run("Finding match cut points")}>
                Find match cuts
              </Action>
            </div>
          </section>
        )}

        {/* ── Beats Tab ── */}
        {tab === "beats" && (
          <section className="space-y-3 px-4 vz-stagger">
            <div className="vz-card p-4 vz-card-enter">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold">Beat Detection</h2>
                <FreeBadge />
              </div>
              <p className="mt-1 mb-3 text-xs text-muted-foreground">
                Markers land on every downbeat so cuts, zooms and text hit in time.
              </p>
              <Waveform tone="beat" playing={playing} progress={progress} label="Beat grid" />
              <div className="mt-3 flex items-center gap-2">
                {[92, 112, 128, 148].map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBpm(b)}
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-all ${
                      bpm === b
                        ? "border border-primary bg-primary/15 text-primary"
                        : "border border-border bg-surface-raised text-muted-foreground"
                    }`}
                  >
                    {b} BPM
                  </button>
                ))}
              </div>
              <Action icon={Activity} onClick={() => run("Detecting beats and building markers")}>
                Snap timeline to beats
              </Action>
            </div>
            <div className="vz-card p-4 vz-card-enter">
              <h2 className="text-base font-bold">Auto Velocity</h2>
              <p className="mt-1 mb-3 text-xs text-muted-foreground">
                Ramps clip speed between beat markers with smooth speed curves.
              </p>
              <Action icon={Sparkles} onClick={() => run("Building velocity ramps")}>
                Generate speed ramps
              </Action>
            </div>
          </section>
        )}

        {/* ── Mix Tab ── */}
        {tab === "mix" && (
          <section className="space-y-3 px-4 vz-stagger">
            <div className="vz-card p-4 vz-card-enter">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold">Audio Mixer</h2>
                <PlanBadge tier="premium" />
              </div>
              <p className="mt-1 mb-4 text-xs text-muted-foreground">
                Adjust volume per track with precise control.
              </p>
              <div className="space-y-4">
                {([
                  { label: "Dialogue", icon: Mic2, color: "bg-blue-500", key: "dialogue" as const },
                  { label: "Music", icon: Music4, color: "bg-amber-500", key: "music" as const },
                  { label: "Effects", icon: Waves, color: "bg-teal", key: "effects" as const },
                  { label: "Ambience", icon: Radio, color: "bg-purple-500", key: "ambience" as const },
                ]).map(({ label, icon: Icon, color, key }) => {
                  return (
                    <div key={label}>
                      <div className="flex items-center gap-2 mb-1.5">
                        <div className={`size-2 rounded-full ${color}`} />
                        <Icon className="size-3.5 text-muted-foreground" />
                        <span className="text-[11px] font-semibold">{label}</span>
                        <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">{mixLevels[key]}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={mixLevels[key]}
                        onChange={(e) => setMixLevels((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
                        className="h-1.5 w-full appearance-none rounded-full bg-surface-raised accent-primary"
                      />
                    </div>
                  );
                })}
              </div>
              <Action icon={Sparkles} onClick={() => run("Auto-balancing audio mix")}>
                AI Auto Mix
              </Action>
            </div>
          </section>
        )}

        {/* ── Library Tab ── */}
        {tab === "library" && (
          <section className="space-y-4 px-4 vz-stagger">
            <div className="vz-card-enter">
              <div className="flex items-center gap-2 mb-2">
                <h2 className="text-sm font-bold">Royalty-Free Music</h2>
                <FreeBadge>COMMERCIAL OK</FreeBadge>
              </div>
              <div className="space-y-2">
                {tracks.map((t) => (
                  <div key={t.name} className="vz-card flex items-center gap-3 p-3 vz-card-enter">
                    <span className="bg-gold grid size-10 place-items-center rounded-lg text-primary-foreground">
                      <Music4 className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{t.name}</span>
                      <span className="block text-[11px] text-muted-foreground">
                        {t.mood} · {t.bpm} BPM · {t.key}
                      </span>
                    </span>
                    <button type="button" className="rounded-lg bg-surface-raised px-3 py-1.5 text-[11px] font-semibold hover:bg-secondary transition-colors">
                      Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div className="vz-card-enter">
              <h2 className="text-sm font-bold mb-2">Sound Effects</h2>
              <div className="grid grid-cols-2 gap-2">
                {sfx.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    className="vz-card flex items-center gap-2 p-2.5 text-left vz-card-enter"
                  >
                    <Radio className="size-4 shrink-0 text-teal" />
                    <span className="min-w-0">
                      <span className="block truncate text-[12px] font-semibold">{s.name}</span>
                      <span className="block text-[10px] text-muted-foreground">{s.cat} · {s.len}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground pb-4">
              Every library item is cleared for commercial use. Your imported media stays yours.
            </p>
          </section>
        )}
        {sheet}
      </div>
    </AppShell>
  );
}

/* ─── Shared Components ─── */

function Range({ label, min, max, step, value, onChange }: {
  label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void;
}) {
  return (
    <label className="mt-3 block">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1.5 h-1.5 w-full appearance-none rounded-full bg-surface-raised accent-primary"
      />
    </label>
  );
}

function Action({ onClick, icon: Icon, children }: {
  onClick: () => void; icon: typeof Mic2; children: React.ReactNode;
}) {
  return (
    <button
      type="button" onClick={onClick}
      className="vz-btn-gold mt-4 flex w-full items-center justify-center gap-2 py-3 text-sm"
    >
      <Icon className="size-4" aria-hidden /> {children}
    </button>
  );
}
