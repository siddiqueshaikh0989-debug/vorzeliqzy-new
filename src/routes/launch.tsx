import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import {
  ArrowRight,
  Camera,
  Clapperboard,
  Crown,
  Film,
  MonitorPlay,
  Music4,
  Palette,
  Sparkles,
  Store,
  Users,
  UsersRound,
  Briefcase,
} from "lucide-react";
import { useGrowth } from "@/lib/growth/context";

export const Route = createFileRoute("/launch")({
  head: () => ({
    meta: [
      { title: "Vorzeliqzy — Edit. Create. Post. Free." },
      {
        name: "description",
        content:
          "Vorzeliqzy is a mobile video editor with free AI captions, AI voices, a voice changer and watermark-free 1080p export — plus photo, audio and animation studios, Creator Hub, marketplace and jobs.",
      },
    ],
  }),
  component: LaunchPage,
});

const studioSections = [
  {
    icon: MonitorPlay,
    name: "Video Studio",
    desc: "Multi-track timeline editing with transitions, filters, captions and watermark-free 1080p export.",
    to: "/edit",
    color: "text-amber-400",
  },
  {
    icon: Camera,
    name: "Photo Studio",
    desc: "Layers, curves, retouching and filters for stills — a real photo workspace on your phone.",
    to: "/photo-edit",
    color: "text-pink-400",
  },
  {
    icon: Music4,
    name: "Audio Studio",
    desc: "Mixer, EQ and voice tools for podcasts, voiceovers and sound design.",
    to: "/audio",
    color: "text-teal",
  },
  {
    icon: Clapperboard,
    name: "Animation Studio",
    desc: "X-sheets, frame-by-frame drawing, characters, camera paths and animatics.",
    to: "/animation",
    color: "text-gold",
  },
] as const;

const ecosystemSections = [
  {
    icon: UsersRound,
    name: "Creator Hub",
    desc: "Publish public posts, follow creators and build an audience.",
    to: "/creator-hub",
    color: "text-purple-400",
  },
  {
    icon: Store,
    name: "Marketplace",
    desc: "Sell templates, effects, presets and assets to other creators.",
    to: "/marketplace",
    color: "text-gold",
  },
  {
    icon: Briefcase,
    name: "Jobs & Gigs",
    desc: "Find creator work or post opportunities for editors, animators and designers.",
    to: "/jobs",
    color: "text-teal",
  },
  {
    icon: Users,
    name: "Collaboration",
    desc: "Organize team workspaces with roles, invitations and shared project access.",
    to: "/collaborate",
    color: "text-blue-400",
  },
] as const;

function LaunchPage() {
  const growth = useGrowth();

  // Real local event: the launch page was genuinely viewed.
  useEffect(() => {
    growth.track({ type: "launch_page_viewed", dedupeKey: "launch-page" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const trackCta = (target: string) => {
    growth.track({ type: "cta_clicked", dedupeKey: `launch:${target}` });
  };

  return (
    <div className="min-h-screen bg-background pb-16">
      {/* ── Nav ── */}
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 pt-5">
        <div className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-gold font-display text-sm font-bold text-primary-foreground shadow-glow">
            V
          </span>
          <span className="font-display text-sm font-bold tracking-tight">Vorzeliqzy</span>
        </div>
        <Link
          to="/"
          className="vz-btn-gold rounded-xl px-4 py-2 text-xs font-bold"
          onClick={() => trackCta("open-app")}
        >
          Open the app
        </Link>
      </header>

      {/* ── Hero ── */}
      <section className="mx-auto max-w-5xl px-4 pt-12 text-center">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-[11px] font-semibold text-gold">
          <Sparkles className="size-3" aria-hidden /> Free to start · no watermark on 1080p exports
        </p>
        <h1 className="mx-auto mt-4 max-w-2xl font-display text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
          Edit. Create. Post.
          <br />
          <span className="text-gold">All from your phone.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Vorzeliqzy is a mobile-first creation suite: a real multi-track video editor with free AI
          captions and AI voices, plus photo, audio and animation studios — and a creator ecosystem
          to share, sell and find work.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link
            to="/"
            className="vz-btn-gold inline-flex items-center gap-1.5 rounded-xl px-5 py-3 text-sm font-bold"
            onClick={() => trackCta("start-creating")}
          >
            Start creating <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link
            to="/creator-hub"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-5 py-3 text-sm font-semibold"
            onClick={() => trackCta("explore-hub")}
          >
            Explore Creator Hub
          </Link>
        </div>
      </section>

      {/* ── Studios ── */}
      <section className="mx-auto max-w-5xl px-4 pt-14">
        <h2 className="text-center font-display text-2xl font-bold tracking-tight">
          Four real studios
        </h2>
        <p className="mx-auto mt-2 max-w-md text-center text-[13px] text-muted-foreground">
          Everything below ships in the app today — no vaporware.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {studioSections.map((s) => (
            <Link
              key={s.name}
              to={s.to}
              className="vz-card group flex items-start gap-3 p-4"
              onClick={() => trackCta(`studio:${s.name}`)}
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-raised">
                <s.icon className={`size-5 ${s.color}`} strokeWidth={1.8} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">{s.name}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">
                  {s.desc}
                </span>
              </span>
              <ArrowRight
                className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
          ))}
        </div>
      </section>

      {/* ── AI (honest: only what exists) ── */}
      <section className="mx-auto max-w-5xl px-4 pt-10">
        <div className="vz-card p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" aria-hidden />
            <h3 className="text-sm font-bold">Free AI built in</h3>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
            AI captions, AI voices and a voice changer are included free in the video editor.
            AI-assisted editing lives in the AI Editor workspace. Nothing here claims capabilities
            that don't ship.
          </p>
          <Link
            to="/ai-editor"
            className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-primary"
            onClick={() => trackCta("ai-editor")}
          >
            Open the AI Editor <ArrowRight className="size-3" aria-hidden />
          </Link>
        </div>
      </section>

      {/* ── Ecosystem ── */}
      <section className="mx-auto max-w-5xl px-4 pt-10">
        <h2 className="text-center font-display text-2xl font-bold tracking-tight">
          A creator ecosystem
        </h2>
        <p className="mx-auto mt-2 max-w-md text-center text-[13px] text-muted-foreground">
          Create, share, sell, get hired, collaborate.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {ecosystemSections.map((s) => (
            <Link
              key={s.name}
              to={s.to}
              className="vz-card group flex items-start gap-3 p-4"
              onClick={() => trackCta(`eco:${s.name}`)}
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-raised">
                <s.icon className={`size-5 ${s.color}`} strokeWidth={1.8} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">{s.name}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">
                  {s.desc}
                </span>
              </span>
              <ArrowRight
                className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
          ))}
        </div>
      </section>

      {/* ── Showcase entry ── */}
      <section className="mx-auto max-w-5xl px-4 pt-10">
        <Link
          to="/growth"
          className="vz-card group flex items-center gap-3 p-4"
          onClick={() => trackCta("showcase")}
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold/15">
            <Film className="size-5 text-gold" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">Made with Vorzeliqzy</span>
            <span className="block text-[11px] text-muted-foreground">
              See what creators make, share yours, and join creation challenges.
            </span>
          </span>
          <ArrowRight
            className="size-4 shrink-0 text-gold transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      </section>

      {/* ── Pricing reference (existing tiers only) ── */}
      <section className="mx-auto max-w-5xl px-4 pt-10">
        <div className="vz-card p-5 text-center">
          <div className="flex items-center justify-center gap-2">
            <Crown className="size-4 text-gold" aria-hidden />
            <h3 className="text-sm font-bold">Free, Premium & Premium+</h3>
          </div>
          <p className="mx-auto mt-2 max-w-md text-[11px] leading-relaxed text-muted-foreground">
            Start free forever. Premium adds advanced AI, 2K export and pro audio. Premium+ adds 4K,
            script-to-video and cloud sync. Full details and current pricing live in the app's Plans
            page — we don't show stale prices here.
          </p>
          <Link
            to="/premium"
            search={{ from: "/launch" }}
            className="vz-btn-gold mt-3 inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
            onClick={() => trackCta("plans")}
          >
            Compare plans <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </section>

      {/* ── Closing CTA ── */}
      <section className="mx-auto max-w-5xl px-4 pt-12 text-center">
        <h2 className="font-display text-2xl font-bold tracking-tight">
          Your next edit starts now
        </h2>
        <p className="mx-auto mt-2 max-w-md text-[13px] text-muted-foreground">
          No account required to try. Private by default — your media stays yours.
        </p>
        <Link
          to="/"
          className="vz-btn-gold mt-5 inline-flex items-center gap-1.5 rounded-xl px-6 py-3 text-sm font-bold"
          onClick={() => trackCta("final")}
        >
          Open Vorzeliqzy <ArrowRight className="size-4" aria-hidden />
        </Link>
        <p className="mt-6 text-[10px] text-muted-foreground/50">
          Made with Vorzeliqzy · {new Date().getFullYear()}
        </p>
      </section>
    </div>
  );
}
