import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Aperture, Sparkles, Wand2, Layers, Camera, Type, Palette, Gauge,
  Grid2x2, CloudCog, Video, Search, ChevronDown, ChevronRight,
  Scissors, Mic2, Music, Blend, Eye, Sun, Snowflake, Focus,
  Camera as CamIcon, Box, Shield, PaintBucket, PenTool, Lightbulb, Brain,
} from "lucide-react";
import { AppShell, FreeBadge } from "@/components/AppShell";
import { AiProcessing } from "@/components/AiProcessing";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { usePremiumGate } from "@/components/premium/usePremiumGate";
import type { Tier } from "@/lib/entitlements";

export const Route = createFileRoute("/studio")({
  head: () => ({
    meta: [
      { title: "Pro Studio — Professional Editing Tools | Vorzeliqzy" },
      { name: "description", content: "Advanced video enhancements, creative effects, color grading, motion tools, compositing and AI generation — all organized in one professional studio." },
      { property: "og:title", content: "Vorzeliqzy Pro Studio" },
      { property: "og:description", content: "Professional editing tools for video, color, audio, motion and compositing." },
    ],
  }),
  component: StudioScreen,
});

type Tool = { label: string; premium?: boolean; tier?: Tier; desc?: string };

const sections: {
  name: string;
  icon: typeof Wand2;
  desc: string;
  color: string;
  tools: Tool[];
}[] = [
  {
    name: "Video",
    icon: Video,
    desc: "Enhance, stabilize and refine footage",
    color: "text-blue-400",
    tools: [
      { label: "Motion blur", tier: "free", desc: "Add motion to elements" },
      { label: "Video stabilization", tier: "free", desc: "Smooth shaky footage" },
      { label: "Smart flash", tier: "free", desc: "Auto brightness boost" },
      { label: "Relight", tier: "premium", desc: "Fix lighting issues" },
      { label: "Smart HDR", tier: "free", desc: "Dynamic range enhancement" },
      { label: "Color match", tier: "free", desc: "Match between clips" },
      { label: "Density & grain", tier: "free", desc: "Film texture control" },
      { label: "Stabilize Pro", tier: "premium", desc: "Advanced motion tracking" },
    ],
  },
  {
    name: "Audio",
    icon: Mic2,
    desc: "Clean, enhance and balance audio",
    color: "text-green-400",
    tools: [
      { label: "Noise reduction", tier: "free", desc: "Remove background noise" },
      { label: "Voice enhance", tier: "free", desc: "Boost vocal clarity" },
      { label: "EQ", tier: "premium", desc: "Frequency shaping" },
      { label: "Compressor", tier: "premium", desc: "Dynamic range control" },
      { label: "Audio ducking", tier: "free", desc: "Auto volume balance" },
      { label: "Beat detection", tier: "free", desc: "Find music beats" },
    ],
  },
  {
    name: "Color",
    icon: Palette,
    desc: "Professional color grading tools",
    color: "text-amber-400",
    tools: [
      { label: "Color wheels", tier: "free", desc: "Lift / gamma / gain" },
      { label: "Curves & levels", tier: "free", desc: "Precise tonal control" },
      { label: "HSL controls", tier: "premium", desc: "Hue / saturation / light" },
      { label: "LUT looks", tier: "free", desc: "Import & apply LUTs" },
      { label: "Skin-tone protect", tier: "free", desc: "Preserve skin tones" },
      { label: "Scopes", tier: "free", desc: "Waveform, histogram, vectorscope" },
    ],
  },
  {
    name: "Effects",
    icon: Sparkles,
    desc: "Creative visual effects and overlays",
    color: "text-purple-400",
    tools: [
      { label: "Chroma key", tier: "free", desc: "Green screen removal" },
      { label: "Masking", tier: "free", desc: "Shape & brush masks" },
      { label: "Blur effects", tier: "free", desc: "Lens / linear / radial" },
      { label: "Adjustment layers", tier: "free", desc: "Apply effects to layers" },
      { label: "Body effects", tier: "premium_plus", desc: "Track body effects" },
      { label: "Particle effects", tier: "premium", desc: "Advanced particles" },
    ],
  },
  {
    name: "Motion",
    icon: Gauge,
    desc: "Speed, curves and motion paths",
    color: "text-orange-400",
    tools: [
      { label: "Speed curves", tier: "free", desc: "Smooth speed ramps" },
      { label: "Auto velocity", tier: "free", desc: "Beat-synced speed" },
      { label: "Keyframe graph", tier: "free", desc: "Bezier animation curves" },
      { label: "Reverse & freeze", tier: "free", desc: "Time manipulation" },
      { label: "Motion paths", tier: "premium", desc: "Animated trajectories" },
      { label: "Motion tracking", tier: "premium", desc: "Follow subjects" },
    ],
  },
  {
    name: "Text",
    icon: Type,
    desc: "Typography, titles and captions",
    color: "text-cyan-400",
    tools: [
      { label: "Text editor", tier: "free", desc: "Fonts, colors, animation" },
      { label: "Auto captions", tier: "free", desc: "Speech-to-text" },
      { label: "Text presets", tier: "free", desc: "Title & lower third styles" },
      { label: "Animated text", tier: "premium", desc: "Kinetic typography" },
      { label: "3D text", tier: "premium_plus", desc: "Three-dimensional titles" },
      { label: "Text behind subject", tier: "free", desc: "Depth-aware text" },
    ],
  },
  {
    name: "AI",
    icon: Brain,
    desc: "AI-powered editing and generation",
    color: "text-pink-400",
    tools: [
      { label: "Script to video", tier: "premium_plus", desc: "Write → scene → edit" },
      { label: "AI image generator", tier: "premium_plus", desc: "Create visual assets" },
      { label: "AI highlights", tier: "free", desc: "Best moment detection" },
      { label: "AI-assisted edit", tier: "free", desc: "Smart editing suggestions" },
      { label: "AI refocus", tier: "premium", desc: "Smart reframing" },
      { label: "AI director", tier: "premium_plus", desc: "Full editing assistant" },
    ],
  },
  {
    name: "Export",
    icon: CloudCog,
    desc: "Format, quality and delivery settings",
    color: "text-lime",
    tools: [
      { label: "1080p export", tier: "free", desc: "HD quality" },
      { label: "4K export", tier: "premium_plus", desc: "Ultra HD" },
      { label: "Custom FPS", tier: "premium", desc: "24/30/60 fps" },
      { label: "Bitrate control", tier: "premium", desc: "Quality vs size" },
      { label: "Export presets", tier: "free", desc: "YouTube, TikTok, etc." },
      { label: "Multi-format", tier: "premium_plus", desc: "Batch export" },
    ],
  },
];

/* ─── Studio Screen ─── */

function StudioScreen() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>("Video");
  const [job, setJob] = useState<{ label: string; progress: number } | null>(null);
  const { gate, sheet } = usePremiumGate();

  useEffect(() => {
    if (!job) return;
    if (job.progress >= 100) {
      const done = setTimeout(() => setJob(null), 900);
      return () => clearTimeout(done);
    }
    const id = setTimeout(
      () => setJob((j) => (j ? { ...j, progress: Math.min(100, j.progress + 13) } : j)),
      240,
    );
    return () => clearTimeout(id);
  }, [job]);

  const q = query.trim().toLowerCase();
  const shown = sections
    .map((s) => ({
      ...s,
      tools: q ? s.tools.filter((t) => t.label.toLowerCase().includes(q) || (t.desc && t.desc.toLowerCase().includes(q))) : s.tools,
    }))
    .filter((s) => s.tools.length > 0);

  const totalTools = sections.reduce((acc, s) => acc + s.tools.length, 0);

  return (
    <AppShell>
      <div className="vz-page-enter">
        {/* ── Header ── */}
        <header className="relative overflow-hidden px-4 pt-6 pb-5">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-amber-900/5" />
          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-primary/80 to-amber-700/80 text-primary-foreground shadow-glow">
                <Wand2 className="size-5" strokeWidth={1.8} />
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight">Pro Studio</h1>
                <p className="text-[11px] text-muted-foreground mt-0.5">{totalTools} professional tools across {sections.length} categories</p>
              </div>
            </div>
          </div>
        </header>

        {/* ── Search ── */}
        <section className="px-4">
          <div className="vz-card flex items-center gap-2.5 p-3 vz-card-enter">
            <Search className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.8} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tools — masking, 4K, stabilize…"
              className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
        </section>

        {job && (
          <div className="px-4 pt-3">
            <AiProcessing label={job.label} progress={job.progress} />
          </div>
        )}

        {/* ── Category Sections ── */}
        <div className="mt-4 space-y-2 px-4 vz-stagger">
          {shown.map(({ name, icon: Icon, desc, color, tools }) => {
            const expanded = q ? true : open === name;
            return (
              <section key={name} className="vz-card overflow-hidden vz-card-enter">
                <button
                  type="button"
                  onClick={() => setOpen(expanded && !q ? null : name)}
                  aria-expanded={expanded}
                  className="flex w-full items-center gap-3 p-4 text-left"
                >
                  <span className={`grid size-10 shrink-0 place-items-center rounded-xl bg-surface-raised`}>
                    <Icon className={`size-5 ${color}`} strokeWidth={1.8} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{name}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{desc}</span>
                  </span>
                  <span className="text-[10px] font-semibold text-muted-foreground tabular-nums">{tools.length}</span>
                  <ChevronDown
                    className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
                  />
                </button>
                {expanded && (
                  <ul className="grid grid-cols-2 gap-2 px-4 pb-4">
                    {tools.map((t) => (
                      <li key={t.label}>
                        <button
                          type="button"
                          onClick={() => {
                            const tierToCheck = t.tier ?? "free";
                            if (!gate(tierToCheck, { name: t.label, detail: `${t.label} — ${t.desc || name} tool.` })) return;
                            setJob({ label: t.label, progress: 10 });
                          }}
                          className="vz-card group flex flex-col items-start justify-between p-3 text-left vz-card-enter"
                        >
                          <div className="flex items-center justify-between w-full mb-2">
                            <Video className="size-4 text-teal opacity-60" strokeWidth={1.8} />
                            <PlanBadge tier={t.tier ?? "free"} size="xs" />
                          </div>
                          <span className="text-[11px] leading-tight font-semibold block">{t.label}</span>
                          {t.desc && <span className="text-[9px] text-muted-foreground mt-0.5 block">{t.desc}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
          {shown.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No tool matches "{query}"
            </p>
          )}
        </div>

        {/* ── Export Info ── */}
        <section className="mt-4 px-4 pb-6">
          <div className="vz-card p-4 vz-card-enter">
            <div className="flex items-center gap-2">
              <Grid2x2 className="size-4 text-primary" />
              <h2 className="text-sm font-bold">Export Ceiling</h2>
              <FreeBadge>UP TO 1080P FREE</FreeBadge>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
              4K / 60fps, smart codec selection and direct share pipelines live in the editor's export panel.
              Nothing here adds a watermark.
            </p>
          </div>
        </section>
        {sheet}
      </div>
    </AppShell>
  );
}


