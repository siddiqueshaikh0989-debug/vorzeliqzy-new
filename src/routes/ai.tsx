import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Captions,
  Mic,
  AudioLines,
  VolumeX,
  Waves,
  Sparkles,
  Wand2,
  Smartphone,
  Music4,
  Film,
  Scissors,
  Play,
} from "lucide-react";
import { AppShell, ScreenHeader, FreeBadge } from "@/components/AppShell";
import { AiProcessing } from "@/components/AiProcessing";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { usePremiumGate } from "@/components/premium/usePremiumGate";
import type { Tier } from "@/lib/entitlements";

export const Route = createFileRoute("/ai")({
  head: () => ({
    meta: [
      { title: "AI Studio — Free Captions, Voices & Voice Changer | Vorzeliqzy" },
      {
        name: "description",
        content:
          "Free AI auto-captions in many languages, natural text-to-speech voices, an original voice changer, silence removal, noise reduction and beat detection.",
      },
      { property: "og:title", content: "Vorzeliqzy AI Studio — free creator tools" },
      {
        property: "og:description",
        content:
          "Auto captions, AI voices, voice changer and smart edit tools that stay free for creators.",
      },
    ],
  }),
  component: AiScreen,
});

const captionStyles = ["Bold Pop", "Karaoke", "Word Punch", "Clean Line", "Neon Bar"];
const languages = ["English", "Hindi", "Spanish", "Portuguese", "German", "Japanese"];

const voices = [
  { name: "Ash", tone: "Warm narrator", gender: "Male" },
  { name: "Vera", tone: "Bright presenter", gender: "Female" },
  { name: "Kobo", tone: "Calm explainer", gender: "Male" },
  { name: "Juno", tone: "Energetic hype", gender: "Female" },
];

const voiceFx = ["Deep", "High", "Robot", "Radio", "Echo", "Cartoon", "Cavern", "Tape"];

const smartTools: { label: string; icon: typeof Waves; tier: Tier; detail: string }[] = [
  { label: "Remove silence", icon: VolumeX, tier: "free", detail: "Cuts dead air out of your timeline automatically." },
  { label: "Noise reduction", icon: Waves, tier: "free", detail: "Removes hiss, hum and room noise." },
  { label: "Voice enhance", icon: Mic, tier: "free", detail: "Evens out and brightens spoken audio." },
  { label: "Background removal", icon: Wand2, tier: "premium", detail: "Cuts your subject out of the shot without a green screen." },
  { label: "Auto resize", icon: Smartphone, tier: "free", detail: "Reframes an edit for Shorts, Reels and TikTok." },
  { label: "Beat detection", icon: Music4, tier: "free", detail: "Finds the BPM grid so cuts land on the beat." },
  { label: "Smart clip detect", icon: Scissors, tier: "premium", detail: "Scans long footage and marks the usable takes." },
  { label: "Highlight reel", icon: Film, tier: "premium", detail: "Builds a short highlight cut from a long recording." },
];

function AiScreen() {
  const [tab, setTab] = useState<"captions" | "voice" | "changer" | "tools">("captions");
  const [style, setStyle] = useState("Bold Pop");
  const [lang, setLang] = useState("English");
  const [voice, setVoice] = useState("Ash");
  const [fx, setFx] = useState("Deep");
  const [speed, setSpeed] = useState(1);
  const [pitch, setPitch] = useState(0);
  const [job, setJob] = useState<{ label: string; progress: number } | null>(null);

  useEffect(() => {
    if (!job) return;
    if (job.progress >= 100) {
      const done = setTimeout(() => setJob(null), 900);
      return () => clearTimeout(done);
    }
    const id = setTimeout(
      () => setJob((j) => (j ? { ...j, progress: Math.min(100, j.progress + 12) } : j)),
      260,
    );
    return () => clearTimeout(id);
  }, [job]);

  const { gate, sheet } = usePremiumGate();
  const run = (label: string) => setJob({ label, progress: 8 });

  return (
    <AppShell>
      <ScreenHeader
        title="AI Studio"
        subtitle="Captions, voices and smart edits — the core stays free"
        action={<Sparkles className="mt-2 size-5 text-teal" aria-hidden />}
      />

      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3">
        {(
          [
            ["captions", "Captions"],
            ["voice", "AI Voice"],
            ["changer", "Voice Changer"],
            ["tools", "Smart Tools"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            aria-pressed={tab === key}
            className={
              tab === key
                ? "bg-forge shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
                : "shrink-0 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-muted-foreground"
            }
          >
            {label}
          </button>
        ))}
      </div>

      {job ? (
        <div className="px-4 pb-3">
          <AiProcessing label={job.label} progress={job.progress} />
        </div>
      ) : null}

      {tab === "captions" ? (
        <section className="space-y-4 px-4">
          <Card
            title="Auto captions from speech"
            badge={<FreeBadge />}
            desc="Transcribes your timeline audio, then lets you fix wording and timing word by word."
          >
            <Chips label="Style" items={captionStyles} value={style} onChange={setStyle} />
            <Chips label="Language" items={languages} value={lang} onChange={setLang} />
            <div className="mt-3 rounded-xl bg-background p-3">
              <p className="text-[10px] text-muted-foreground">Preview · word-by-word highlight</p>
              <p className="mt-1 font-display text-base font-bold">
                this is <span className="rounded bg-primary px-1 text-primary-foreground">how</span>{" "}
                captions land
              </p>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {["Font", "Size & position", "Color"].map((c) => (
                <button
                  key={c}
                  type="button"
                  className="rounded-lg bg-surface-raised px-2 py-2 text-[11px]"
                >
                  {c}
                </button>
              ))}
            </div>
            <Action onClick={() => run("Generating captions")} icon={Captions}>
              Generate captions
            </Action>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Animated styles and the timing editor are included free. Exports never carry a
              watermark.
            </p>
          </Card>
        </section>
      ) : null}

      {tab === "voice" ? (
        <section className="space-y-4 px-4">
          <Card
            title="Text to speech"
            badge={<FreeBadge>FREE DAILY</FreeBadge>}
            desc="Add narration straight to the timeline with original synthetic voices."
          >
            <textarea
              rows={3}
              placeholder="Type what the voice should say…"
              className="w-full rounded-xl border border-border bg-background p-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary"
            />
            <ul className="mt-3 space-y-2">
              {voices.map((v) => (
                <li key={v.name}>
                  <button
                    type="button"
                    onClick={() => setVoice(v.name)}
                    aria-pressed={voice === v.name}
                    className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left ${
                      voice === v.name
                        ? "border-primary bg-primary/10"
                        : "border-border bg-surface-raised"
                    }`}
                  >
                    <span className="bg-ai grid size-8 place-items-center rounded-full text-xs font-bold text-background">
                      {v.name[0]}
                    </span>
                    <span className="flex-1">
                      <span className="block text-sm font-semibold">{v.name}</span>
                      <span className="block text-[11px] text-muted-foreground">
                        {v.gender} · {v.tone}
                      </span>
                    </span>
                    <Play className="size-4 text-muted-foreground" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
            <Slider label={`Speed ${speed.toFixed(1)}x`} min={0.5} max={2} step={0.1} value={speed} onChange={setSpeed} />
            <Slider label={`Pitch ${pitch > 0 ? "+" : ""}${pitch}`} min={-6} max={6} step={1} value={pitch} onChange={setPitch} />
            <Action onClick={() => run("Synthesizing voice")} icon={Mic}>
              Preview & add to timeline
            </Action>
          </Card>
        </section>
      ) : null}

      {tab === "changer" ? (
        <section className="space-y-4 px-4">
          <Card
            title="Voice changer"
            badge={<FreeBadge />}
            desc="Transform your own recorded or imported voice with original effects."
          >
            <ul className="grid grid-cols-4 gap-2">
              {voiceFx.map((f) => (
                <li key={f}>
                  <button
                    type="button"
                    onClick={() => setFx(f)}
                    aria-pressed={fx === f}
                    className={`h-16 w-full rounded-xl border text-[11px] font-medium ${
                      fx === f
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-surface-raised text-muted-foreground"
                    }`}
                  >
                    {f}
                  </button>
                </li>
              ))}
            </ul>
            <Slider label={`Intensity ${Math.round(speed * 50)}%`} min={0.2} max={2} step={0.1} value={speed} onChange={setSpeed} />
            <Action onClick={() => run(`Applying ${fx} voice`)} icon={AudioLines}>
              Apply to selected audio
            </Action>
            <p className="mt-2 text-[11px] text-muted-foreground">
              These are synthetic effects only. Vorzeliqzy does not clone or imitate a real person's
              voice.
            </p>
          </Card>
        </section>
      ) : null}

      {tab === "tools" ? (
        <section className="px-4">
          <ul className="grid grid-cols-2 gap-2">
            {smartTools.map(({ label, icon: Icon, tier, detail }) => (
              <li key={label}>
                <button
                  type="button"
                  onClick={() => {
                    if (!gate(tier, { name: label, detail })) return;
                    run(label);
                  }}
                  className="flex h-24 w-full flex-col items-start justify-between rounded-xl border border-border bg-surface p-3 text-left active:bg-surface-raised"
                >
                  <Icon className="size-5 text-primary" aria-hidden />
                  <span className="text-xs font-semibold">{label}</span>
                  <PlanBadge tier={tier} />
                </button>
              </li>
            ))}
          </ul>
          <p className="pt-4 text-[11px] leading-relaxed text-muted-foreground">
            Heavy AI processing is what Premium pays for — every core editing, caption, voice and
            template feature stays free, including 1080p export.
          </p>
        </section>
      ) : null}
      {sheet}
    </AppShell>
  );
}

function Card({
  title,
  desc,
  badge,
  children,
}: {
  title: string;
  desc: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-center gap-2">
        <h2 className="text-base font-bold">{title}</h2>
        {badge}
      </div>
      <p className="mt-1 mb-3 text-xs text-muted-foreground">{desc}</p>
      {children}
    </div>
  );
}

function Chips({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="mt-3">
      <p className="text-[10px] tracking-wide text-muted-foreground uppercase">{label}</p>
      <div className="no-scrollbar mt-1.5 flex gap-2 overflow-x-auto">
        {items.map((i) => (
          <button
            key={i}
            type="button"
            onClick={() => onChange(i)}
            aria-pressed={value === i}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] ${
              value === i
                ? "bg-secondary font-semibold text-foreground"
                : "bg-surface-raised text-muted-foreground"
            }`}
          >
            {i}
          </button>
        ))}
      </div>
    </div>
  );
}

function Slider({
  label,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="mt-3 block">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 h-1.5 w-full appearance-none rounded-full bg-secondary accent-primary"
      />
    </label>
  );
}

function Action({
  onClick,
  icon: Icon,
  children,
}: {
  onClick: () => void;
  icon: typeof Mic;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="bg-forge mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-primary-foreground shadow-forge active:scale-[0.99]"
    >
      <Icon className="size-4" aria-hidden /> {children}
    </button>
  );
}
