import { createFileRoute, Link } from "@tanstack/react-router";
import {
  MonitorPlay,
  Palette,
  Clapperboard,
  Music4,
  ArrowRight,
  Presentation,
  Camera,
  Monitor,
  LayoutGrid,
  Sparkles,
  Layers,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { getAllProjects } from "@/lib/project-store";
import { useMemo } from "react";

export const Route = createFileRoute("/studios")({
  head: () => ({
    meta: [
      { title: "Studios — Vorzeliqzy" },
      {
        name: "description",
        content: "Video, Photo, Animation, Audio and VZ studios in one professional creative suite.",
      },
    ],
  }),
  component: StudiosRoute,
});

const STUDIOS = [
  {
    to: "/edit",
    name: "Video Studio",
    desc: "Multi-track timeline, keyframes, effects and AI editing tools",
    icon: MonitorPlay,
    accent: "from-amber-900/40 to-orange-950/60",
    iconColor: "text-amber-400",
    featured: true,
  },
  {
    to: "/photo-edit",
    name: "Photo Studio",
    desc: "Curves, HSL, retouching, masks, layers and AI cutout",
    icon: Palette,
    accent: "from-pink-900/40 to-rose-950/60",
    iconColor: "text-pink-400",
    featured: true,
  },
  {
    to: "/animation",
    name: "Animation Studio",
    desc: "X-sheets, exposure, characters, camera paths and animatics",
    icon: Clapperboard,
    accent: "from-amber-900/40 to-yellow-950/60",
    iconColor: "text-gold",
    featured: true,
  },
  {
    to: "/audio",
    name: "Audio Studio",
    desc: "Mixer, EQ, compression, voice tools and metering",
    icon: Music4,
    accent: "from-teal-900/40 to-teal-950/60",
    iconColor: "text-teal",
    featured: true,
  },
  {
    to: "/vz-animation-studio",
    name: "VZ Animation",
    desc: "Scene studio, multi-track timeline, AI tools and render pipeline",
    icon: Clapperboard,
    accent: "from-violet-900/40 to-purple-950/60",
    iconColor: "text-violet-400",
    featured: true,
  },
  {
    to: "/vz-studio",
    name: "VZ Studio",
    desc: "Rigging, 2D drawing, 3D modelling, UV and retopology tools",
    icon: Layers,
    accent: "from-violet-900/40 to-indigo-950/60",
    iconColor: "text-violet-400",
    featured: true,
  },
] as const;

function StudiosRoute() {
  // Real recent project counts from the video project store
  const counts = useMemo(() => {
    const all = getAllProjects().filter((p) => !p.archived);
    return {
      video: all.length,
      photo: 0, // photo store is per-session; surfaced via the studio itself
      animation: 0,
      audio: 0,
    };
  }, []);

  return (
    <AppShell>
      <header className="px-4 pb-1 pt-6 safe-top">
        <h1 className="font-display text-2xl font-bold tracking-tight">Studios</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Six professional workspaces, one creative suite.
        </p>
      </header>

      {/* Studio entries — full-bleed rows with distinct identity, not boxes */}
      <section className="space-y-2.5 px-4 pb-2 pt-4">
        {STUDIOS.map(({ to, name, desc, icon: Icon, accent, iconColor, featured }) => (
          <Link
            key={to}
            to={to}
            className="group relative flex items-center gap-3.5 overflow-hidden rounded-2xl border border-border/40 bg-surface p-4 transition-all hover:border-border/60 active:scale-[0.99]"
          >
            <div
              className={`absolute inset-0 bg-gradient-to-br ${accent} opacity-25 transition-opacity group-hover:opacity-45`}
              aria-hidden
            />
            <span className="relative z-10 grid size-12 shrink-0 place-items-center rounded-xl bg-black/30 backdrop-blur-sm">
              <Icon className={`size-6 ${iconColor}`} strokeWidth={1.8} />
            </span>
            <span className="relative z-10 min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="font-display text-base font-bold tracking-tight">{name}</span>
                {featured && <PlanBadge tier="free" size="xs" />}
              </span>
              <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
                {desc}
              </span>
            </span>
            <ArrowRight className="relative z-10 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-gold" />
          </Link>
        ))}
      </section>

      {/* Supporting tools (existing routes) */}
      <section className="px-4 pb-24 pt-3">
        <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          More tools
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {[
            { to: "/ai-editor", label: "AI Core", icon: Sparkles },
            { to: "/present", label: "AI Present", icon: Presentation },
            { to: "/record", label: "Record", icon: Camera },
            { to: "/record", label: "Screen Record", icon: Monitor },
            { to: "/templates", label: "Templates", icon: LayoutGrid },
            { to: "/assets", label: "Asset Library", icon: LayoutGrid },
          ].map(({ to, label, icon: Icon }) => (
            <Link
              key={label}
              to={to}
              className="flex items-center gap-2 rounded-xl border border-border/30 bg-surface px-3 py-2.5 text-[11px] font-semibold transition-colors hover:bg-surface-raised"
            >
              <Icon className="size-4 text-primary" />
              {label}
            </Link>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
