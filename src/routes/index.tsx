/* ─── Helpers ─── */

function formatTimeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return days === 1 ? "Yesterday" : `${days}d ago`;
}

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  }
  return h;
}

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  Captions,
  Mic,
  AudioLines,
  Wand2,
  Scissors,
  Music4,
  ImagePlus,
  Plus,
  ChevronRight,
  ShieldCheck,
  Film,
  Presentation,
  Monitor,
  Camera,
  Sparkles,
  FolderOpen,
  Download,
  LayoutGrid,
  Palette,
  Clock,
  Star,
  Zap,
  LayoutDashboard,
  Crown,
  Search,
  Bell,
  Play,
  ArrowRight,
  Layers,
  Mic2,
  Type,
  Gauge,
  Trash2,
  Clapperboard,
  Store,
  UsersRound,
  Video,
  Boxes,
  GitBranch,
  MousePointer,
  AppWindow,
  FileCode,
} from "lucide-react";
import { AppShell, FreeBadge } from "@/components/AppShell";

const aiTools = [
  { label: "Auto Captions", icon: Captions, free: true, desc: "AI speech-to-text" },
  { label: "AI Voice", icon: Mic, free: true, desc: "Text-to-speech" },
  { label: "Voice Changer", icon: AudioLines, free: true, desc: "12+ voice effects" },
  { label: "Remove BG", icon: Wand2, free: false, desc: "AI cutout" },
  { label: "Beat Sync", icon: Music4, free: true, desc: "Auto beat detection" },
  { label: "AI Highlights", icon: Zap, free: true, desc: "Best moments" },
];

import { useNotifications } from "@/lib/notifications/context";
import { useSearch } from "@/lib/search/context";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { usePlan, TIER_LABEL } from "@/lib/entitlements";
import {
  THUMB_PREVIEW_CLIP,
  THUMB_TPL_GAMING,
  THUMB_TPL_TRAVEL,
  THUMB_TPL_CINEMATIC,
} from "@/lib/thumb-placeholders";
import { getAllProjects, type ProjectMeta } from "@/lib/project-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vorzeliqzy — AI Creative Studio" },
      {
        name: "description",
        content:
          "Professional video, photo and audio editing powered by AI. Free multi-track timeline, AI captions, voice tools, and 1080p watermark-free export.",
      },
      { property: "og:title", content: "Vorzeliqzy — AI Creative Studio" },
      {
        property: "og:description",
        content:
          "Professional video editing with AI captions, voice tools, and watermark-free export.",
      },
    ],
  }),
  component: HomeScreen,
});

/* ─── The three main products ─── */

type Product = {
  id: "editing" | "animation" | "nexus";
  name: string;
  short: string;
  description: string;
  icon: typeof Video;
  route: string;
};

/* ─── Product card ─── */
function ProductCard({ product }: { product: Product }) {
  const Icon = product.icon;
  return (
    <Link
      to={product.route}
      className="vz-product flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-border/40 bg-surface/70 p-5 text-center transition-all duration-200 hover:border-primary/30 hover:bg-surface-raised hover:shadow-glow active:scale-[0.98] sm:w-[220px] sm:flex-row"
    >
      <span className="grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-primary/10 via-primary/5 to-purple/10 p-1 transition-transform duration-200 group-hover:scale-105">
        <Icon className="size-7 text-primary" strokeWidth={1.8} />
      </span>
      <span className="font-display text-xl font-bold tracking-tight">{product.name}</span>
      <span className="text-[10px] uppercase tracking-widest text-primary/70">{product.short}</span>
      <span className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
        {product.description}
      </span>
      <span className="vz-btn-gold mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px]">
        Open <ArrowRight className="size-3.5" />
      </span>
    </Link>
  );
}

const products: Product[] = [
  {
    id: "editing",
    name: "VZ Editing",
    short: "Edit",
    description:
      "Video, photo and audio editing with AI creative tools.",
    icon: Video,
    route: "/edit",
  },
  {
    id: "animation",
    name: "VZ Animation Studio",
    short: "Animate",
    description:
      "Professional 2D and 3D animation workspace with rigging, keyframes, cameras and animation tools.",
    icon: Boxes,
    route: "/animation",
  },
  {
    id: "nexus",
    name: "VZ Nexus",
    short: "Hub",
    description:
      "Separate AI Creative Hub for workflows, AI orchestration and creative project management.",
    icon: GitBranch,
    route: "/nexus",
  },
];

/* ─── Create Actions ─── */

type CreateAction = {
  label: string;
  icon: typeof Scissors;
  to: string;
  desc: string;
  gradient: string;
  tier?: "premium" | "premium_plus";
  featured?: boolean;
};

const createActions: CreateAction[] = [
  {
    label: "New Video",
    icon: Scissors,
    to: "/edit",
    desc: "Multi-track editor",
    gradient: "from-amber-900/40 to-orange-950/60",
    featured: true,
  },
  {
    label: "AI Edit",
    icon: Sparkles,
    to: "/ai-editor",
    desc: "Describe your edit",
    gradient: "from-purple-900/40 to-indigo-950/60",
    featured: true,
  },
  {
    label: "AI Shorts",
    icon: Film,
    to: "/ai-editor",
    desc: "Auto short clips",
    gradient: "from-pink-900/40 to-rose-950/60",
    featured: true,
  },
  {
    label: "Record",
    icon: Camera,
    to: "/record",
    desc: "Camera & mic",
    gradient: "from-red-900/40 to-red-950/60",
  },
  {
    label: "Animation",
    icon: Clapperboard,
    to: "/animation",
    desc: "Anime & cartoon studio",
    gradient: "from-amber-900/40 to-yellow-950/60",
    featured: true,
  },
  {
    label: "Screen Record",
    icon: Monitor,
    to: "/record",
    desc: "Capture screen",
    gradient: "from-slate-900/40 to-slate-950/60",
  },
  {
    label: "Slideshow",
    icon: ImagePlus,
    to: "/edit",
    desc: "Photo slideshow",
    gradient: "from-blue-900/40 to-indigo-950/60",
  },
  {
    label: "AI Present",
    icon: Presentation,
    to: "/present",
    desc: "Presentation maker",
    gradient: "from-green-900/40 to-emerald-950/60",
  },
  {
    label: "Audio Project",
    icon: Music4,
    to: "/audio",
    desc: "Audio editing",
    gradient: "from-teal-900/40 to-teal-950/60",
  },
  {
    label: "Photo Project",
    icon: Palette,
    to: "/edit",
    desc: "Photo editing",
    gradient: "from-purple-900/40 to-violet-950/60",
  },
  {
    label: "Template",
    icon: LayoutGrid,
    to: "/templates",
    desc: "38+ templates",
    gradient: "from-pink-900/40 to-rose-950/60",
  },
];

/* ─── Home Screen ─── */

function HomeScreen() {
  const { tier, hasAccess, trialActive, trialRemainingMs } = usePlan();
  const { unread: notificationsUnread } = useNotifications();
  const { setQuery } = useSearch();
  const navigate = useNavigate();
  const [showAllCreate, setShowAllCreate] = useState(false);

  const displayed = showAllCreate ? createActions : createActions.slice(0, 6);

  // Real recent projects from the store
  const recentProjects = useMemo(() => {
    const all = getAllProjects();
    return all
      .filter((p) => !p.archived)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 5);
  }, []);

  const favoriteCount = useMemo(() => getAllProjects().filter((p) => p.favorite).length, []);

  return (
    <AppShell>
      <div className="vz-page-enter">
        {/* ── Header ── */}
        <header className="px-4 pt-6 pb-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="grid size-10 place-items-center rounded-xl bg-gold font-display text-sm font-bold text-primary-foreground shadow-glow">
                  V
                </div>
                <div className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-background bg-lime" />
              </div>
              <div>
                <p className="font-display text-lg leading-none font-bold tracking-tight">
                  Vorzeliqzy
                </p>
                <p className="text-[11px] tracking-wide text-muted-foreground mt-0.5">
                  AI Creative Studio
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/notifications"
                className="relative grid size-9 place-items-center rounded-xl border border-border bg-surface text-muted-foreground transition-colors hover:bg-surface-raised hover:text-foreground"
                aria-label={
                  notificationsUnread > 0
                    ? `Notifications — ${notificationsUnread} unread`
                    : "Notifications"
                }
              >
                <Bell className="size-4" strokeWidth={1.8} />
                {/* Badge reflects REAL unread notifications only (never faked). */}
                {notificationsUnread > 0 && (
                  <span
                    className="bg-lime absolute -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full px-1 text-[8px] font-bold text-primary-foreground"
                    aria-hidden
                  >
                    {notificationsUnread > 9 ? "9+" : notificationsUnread}
                  </span>
                )}
              </Link>
              <Link
                to="/premium"
                search={{ from: "/" }}
                className="flex items-center gap-1.5 rounded-xl border border-gold/30 bg-gold/10 px-3 py-2 transition-all hover:bg-gold/15"
                aria-label={`Current plan: ${TIER_LABEL[tier]}. View plans`}
              >
                <PlanBadge tier={tier} size="xs" />
                <ChevronRight className="size-3 text-gold" aria-hidden />
              </Link>
            </div>
          </div>
        </header>

        {/* ── Search Bar → Universal Search (one search system) ── */}
        <section className="px-4 pt-3">
          <button
            type="button"
            onClick={() => {
              setQuery("");
              void navigate({ to: "/search" });
            }}
            className="flex w-full items-center gap-2.5 rounded-xl bg-surface border border-border px-3 py-2.5 text-left transition-colors focus-within:border-primary/30 focus-within:bg-surface-raised"
            aria-label="Search Vorzeliqzy"
          >
            <Search className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.8} />
            <span className="flex-1 text-sm text-muted-foreground">
              Search creators, listings, templates, effects…
            </span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded-md border border-border bg-background px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
              ⌘K
            </kbd>
          </button>
        </section>

        {/* ── Creative command center — “What are you creating?” ── */}
        <section className="px-4 pt-5">
          <div className="vz-rise text-center">
            <h2 className="font-display text-[26px] font-bold leading-tight tracking-tight">
              What are you
              <br />
              <span className="vz-ai-text">creating today?</span>
            </h2>
            <p className="mx-auto mt-1.5 max-w-xs text-xs text-muted-foreground">
              Professional video, photo, animation and audio — powered by AI.
            </p>
          </div>

          {/* Primary creation row — floating tools, not cards */}
          <div className="vz-stagger mt-5 grid grid-cols-5 gap-1.5">
            {[
              { to: "/edit", label: "Video", icon: Film },
              { to: "/photo-edit", label: "Image", icon: Palette },
              { to: "/animation", label: "Anim", icon: Clapperboard },
              { to: "/audio", label: "Audio", icon: Music4 },
              { to: "/ai-editor", label: "AI", icon: Sparkles, ai: true },
            ].map(({ to, label, icon: Icon, ai }) => (
              <Link
                key={label}
                to={to}
                className={`group flex flex-col items-center gap-1.5 rounded-2xl border py-3 transition-all active:scale-95 ${
                  ai
                    ? "vz-ai-ring border bg-surface"
                    : "border-transparent hover:border-border/40 hover:bg-surface/60"
                }`}
                aria-label={`Create ${label}`}
              >
                <span
                  className={`grid size-10 place-items-center rounded-xl transition-transform group-hover:scale-105 ${
                    ai
                      ? "bg-ai shadow-[0_0_20px_-6px_oklch(0.62_0.2_290/0.5)]"
                      : "bg-surface-raised"
                  }`}
                >
                  <Icon
                    className={`size-5 ${ai ? "text-white" : "text-primary"}`}
                    strokeWidth={1.8}
                  />
                </span>
                <span className="text-[10px] font-semibold">{label}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* ── Studios — primary surfaces, not boxes ── */}
        <section className="px-4 pt-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Studios
            </h3>
            <Link
              to="/studios"
              className="flex items-center gap-1 text-[11px] font-semibold text-primary"
            >
              All studios <ChevronRight className="size-3" />
            </Link>
          </div>
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
            {[
              {
                to: "/edit",
                label: "Video Studio",
                icon: Film,
                gradient: "from-amber-900/50 to-orange-950/70",
                iconColor: "text-amber-400",
              },
              {
                to: "/photo-edit",
                label: "Photo Studio",
                icon: Palette,
                gradient: "from-pink-900/50 to-rose-950/70",
                iconColor: "text-pink-400",
              },
              {
                to: "/animation",
                label: "Animation Studio",
                icon: Clapperboard,
                gradient: "from-amber-900/50 to-yellow-950/70",
                iconColor: "text-gold",
              },
              {
                to: "/audio",
                label: "Audio Studio",
                icon: Music4,
                gradient: "from-teal-900/50 to-teal-950/70",
                iconColor: "text-teal",
              },
              {
                to: "/marketplace",
                label: "Marketplace",
                icon: Store,
                gradient: "from-yellow-900/40 to-amber-950/60",
                iconColor: "text-gold",
              },
            ].map(({ to, label, icon: Icon, gradient, iconColor }) => (
              <Link
                key={label}
                to={to}
                className="group relative flex h-[104px] w-[150px] shrink-0 flex-col justify-between overflow-hidden rounded-2xl border border-border/40 p-3 transition-all active:scale-[0.98]"
              >
                <div
                  className={`absolute inset-0 bg-gradient-to-br ${gradient} opacity-60 transition-opacity group-hover:opacity-80`}
                  aria-hidden
                />
                <Icon className={`relative z-10 size-6 ${iconColor}`} strokeWidth={1.8} />
                <span className="relative z-10 font-display text-[12px] font-bold leading-tight">
                  {label}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* ── Creator Hub — ecosystem destination ── */}
        <section className="px-4 pt-6">
          <Link
            to="/creator-hub"
            className="vz-card group relative block overflow-hidden vz-card-enter"
            aria-label="Creator Hub — discover creators, share your work"
          >
            <div
              className="absolute inset-0 bg-gradient-to-br from-purple-900/40 to-indigo-950/50 opacity-60 transition-opacity group-hover:opacity-80"
              aria-hidden
            />
            <div className="relative z-10 flex items-center gap-3.5 p-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gold/15">
                <UsersRound className="size-5.5 text-gold" strokeWidth={1.8} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-bold tracking-tight">Creator Hub</p>
                <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                  Discover creators, share your work, showcase projects, and connect with the
                  creator community.
                </p>
              </div>
              <ChevronRight
                className="size-4 shrink-0 text-gold transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </div>
          </Link>
        </section>

        {/* ── Quick Create Grid (compact swipeable tray) ── */}
        <section className="px-4 pt-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
              Create
            </h3>
            <button
              type="button"
              onClick={() => setShowAllCreate(!showAllCreate)}
              className="flex items-center gap-1 text-[11px] font-semibold text-primary hover:text-primary/80"
            >
              {showAllCreate ? "Show less" : "View all"}
              <ChevronRight className="size-3" />
            </button>
          </div>

          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {displayed.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="vz-card group relative flex h-[76px] w-[92px] shrink-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl vz-card-enter"
              >
                {item.featured && (
                  <div
                    className={`absolute inset-0 bg-gradient-to-br ${item.gradient} opacity-40`}
                  />
                )}
                <div className="relative z-10 flex flex-col items-center gap-1">
                  <item.icon
                    className="size-4.5 text-primary transition-transform group-hover:scale-110"
                    strokeWidth={1.8}
                  />
                  <span className="px-1 text-center text-[9px] font-semibold leading-tight">
                    {item.label}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* ── AI Tools ── */}
        <section className="px-4 pt-6">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-primary" />
              <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                AI Tools
              </h3>
            </div>
            <FreeBadge />
          </div>

          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {aiTools.map(({ label, icon: Icon, free, desc }) => (
              <Link
                key={label}
                to="/ai-editor"
                className="vz-card flex w-[120px] shrink-0 flex-col items-center gap-2 px-3 py-4 text-center vz-card-enter"
              >
                <div className="grid size-10 place-items-center rounded-xl bg-surface-raised transition-colors group-hover:bg-primary/10">
                  <Icon className="size-5 text-primary" strokeWidth={1.8} />
                </div>
                <div>
                  <span className="block text-[11px] leading-tight font-semibold">{label}</span>
                  <span className="block text-[9px] text-muted-foreground mt-0.5">{desc}</span>
                </div>
                {free ? <FreeBadge /> : <PlanBadge tier="premium" size="xs" />}
              </Link>
            ))}
          </div>
        </section>

        {/* ── Your Creative Studios ── */}
        <section className="px-4 pt-3">
          <div className="vz-compact-products flex gap-2.5 overflow-x-auto pb-1">
            {products.map((product) => (
              <Link
                key={product.id}
                to={product.route}
                className="vz-compact-product flex shrink-0 flex-col items-center gap-1 rounded-xl border border-border/40 bg-surface/70 px-3 py-2 transition-all duration-200 hover:border-primary/30 hover:bg-surface-raised hover:shadow-glow active:scale-[0.97]"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-primary/10 via-primary/5 to-purple/10 p-1">
                  <product.icon className="size-4 text-primary" strokeWidth={1.8} />
                </span>
                <span className="font-display text-[11px] font-bold tracking-tight text-foreground">
                  {product.name}
                </span>
                <span className="vz-compact-btn inline-flex items-center gap-1 text-[10px] font-semibold text-primary">
                  Open
                  <ArrowRight className="size-3" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* ── Trial Banner (if active) ── */}
        {trialActive && (
          <section className="px-4 pt-4">
            <div
              className="vz-card overflow-hidden vz-card-enter"
              style={{ borderColor: "oklch(0.78 0.18 72 / 0.3)" }}
            >
              <div className="relative p-4">
                <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-purple/5" />
                <div className="relative z-10 flex items-center gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold/15">
                    <Crown className="size-5 text-gold" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-bold">Premium+ Trial Active</p>
                    <p className="text-[11px] text-muted-foreground">
                      {trialRemainingMs != null
                        ? `${Math.ceil(trialRemainingMs / (1000 * 60 * 60 * 24))} days remaining`
                        : "Enjoying full access"}
                    </p>
                  </div>
                  <Link
                    to="/premium"
                    search={{ from: "/" }}
                    className="vz-btn-gold px-3 py-1.5 text-[11px]"
                  >
                    Upgrade
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ── Stats Row ── */}
        <section className="px-4 pt-4">
          <div className="flex gap-2 vz-stagger">
            {[
              {
                icon: FolderOpen,
                label: "Projects",
                count: recentProjects.length,
                to: "/projects",
              },
              { icon: Star, label: "Favorites", count: favoriteCount, to: "/projects" },
              { icon: Zap, label: "AI Tools", count: 24, to: "/ai-editor" },
            ].map((s) => (
              <Link key={s.label} to={s.to} className="vz-card flex-1 p-3 vz-card-enter">
                <div className="flex items-center gap-2 mb-1">
                  <s.icon className="size-3.5 text-primary" />
                  <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
                    {s.label}
                  </span>
                </div>
                <p className="text-lg font-display font-bold">{s.count}</p>
              </Link>
            ))}
          </div>
        </section>

        {/* ── Recent Projects ── */}
        <section className="px-4 pt-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Clock className="size-3.5 text-muted-foreground" />
              <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                Recent
              </h3>
            </div>
            <Link
              to="/projects"
              className="flex items-center gap-1 text-[11px] font-semibold text-primary"
            >
              All projects <ArrowRight className="size-3" />
            </Link>
          </div>

          {recentProjects.length > 0 ? (
            <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
              {recentProjects.map((p) => {
                const ago = formatTimeAgo(p.updatedAt);
                const gradients = [
                  THUMB_PREVIEW_CLIP,
                  THUMB_TPL_GAMING,
                  THUMB_TPL_TRAVEL,
                  THUMB_TPL_CINEMATIC,
                ];
                const gradient = gradients[Math.abs(hashString(p.id)) % gradients.length];
                return (
                  <Link
                    key={p.id}
                    to="/edit"
                    className="vz-card w-36 shrink-0 overflow-hidden vz-card-enter"
                  >
                    <div className="relative h-24 w-full overflow-hidden">
                      <div className="h-full w-full" style={{ background: gradient }} />
                      {p.favorite && (
                        <div className="absolute top-1.5 right-1.5">
                          <Star className="size-3 text-gold" fill="oklch(0.82 0.16 72)" />
                        </div>
                      )}
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity hover:opacity-100">
                        <div className="grid size-10 place-items-center rounded-full bg-black/60 backdrop-blur-sm">
                          <Play className="size-4 text-white" fill="white" />
                        </div>
                      </div>
                    </div>
                    <div className="p-2.5">
                      <p className="truncate text-xs font-semibold">{p.name}</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">{ago}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="vz-card p-6 text-center vz-card-enter">
              <Film className="size-8 text-muted-foreground/30 mx-auto mb-2" />
              <p className="text-xs font-semibold text-muted-foreground">No projects yet</p>
              <p className="text-[10px] text-muted-foreground/60 mt-1">
                Create your first project to see it here
              </p>
              <Link
                to="/edit"
                className="vz-btn-gold inline-flex items-center gap-1.5 px-4 py-2 text-[11px] mt-3"
              >
                <Plus className="size-3" /> Start Creating
              </Link>
            </div>
          )}
        </section>

        {/* ── Templates ── */}
        <section className="px-4 pt-6">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <LayoutGrid className="size-3.5 text-muted-foreground" />
              <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                Templates
              </h3>
            </div>
            <Link
              to="/templates"
              className="flex items-center gap-1 text-[11px] font-semibold text-primary"
            >
              Browse all <ArrowRight className="size-3" />
            </Link>
          </div>

          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {[
              { grad: THUMB_TPL_GAMING, name: "Hyper Frag", meta: "Gaming · 9:16" },
              { grad: THUMB_TPL_TRAVEL, name: "Golden Route", meta: "Travel · 9:16" },
              { grad: THUMB_TPL_CINEMATIC, name: "Cinematic", meta: "Film · 16:9" },
            ].map((t) => (
              <Link
                to="/templates"
                key={t.name}
                className="vz-card w-32 shrink-0 overflow-hidden vz-card-enter"
              >
                <div className="h-40 w-full" style={{ background: t.grad }} />
                <div className="p-2.5">
                  <p className="truncate text-xs font-semibold">{t.name}</p>
                  <p className="text-[10px] text-muted-foreground">{t.meta}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* ── AI Jobs Status ── */}
        <section className="px-4 pt-6">
          <div className="vz-card p-4 vz-card-enter">
            <div className="flex items-center gap-2 mb-2">
              <div className="relative">
                <Zap className="size-4 text-primary" />
                <div className="absolute -right-0.5 -top-0.5 size-1.5 rounded-full bg-lime" />
              </div>
              <h3 className="text-sm font-bold">AI Jobs</h3>
            </div>
            <div className="rounded-xl bg-surface-raised p-3 text-center text-[11px] text-muted-foreground">
              No active jobs · Start an AI edit to track progress here
            </div>
          </div>
        </section>

        {/* ── Upgrade Banner ── */}
        {!hasAccess("premium") && (
          <section className="px-4 pt-6">
            <Link
              to="/premium"
              search={{ from: "/" }}
              className="vz-card block overflow-hidden vz-card-enter"
            >
              <div className="relative p-5">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/8 to-purple/5" />
                <div className="relative z-10">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <Crown className="size-4 text-gold" />
                    <span className="text-sm font-bold">Unlock Vorzeliqzy Black</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    <PlanBadge tier="premium" size="xs" />
                    <PlanBadge tier="premium_plus" size="xs" />
                  </div>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    Premium: advanced AI, 2K export, pro audio tools. Premium+{" "}
                    <span className="line-through">₹499</span>{" "}
                    <span className="font-semibold text-teal">₹379</span> adds 4K, script-to-video
                    and cloud sync.
                  </p>
                  <div className="mt-3 flex items-center gap-1 text-[11px] font-semibold text-primary">
                    View plans <ArrowRight className="size-3" />
                  </div>
                </div>
              </div>
            </Link>
          </section>
        )}

        {/* ── Privacy ── */}
        <section className="px-4 pt-6 pb-6">
          <div className="vz-card p-4 vz-card-enter">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="size-4 text-teal" aria-hidden /> Private by default
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
              Your media stays yours. We never sell your content or personal data. AI steps are
              always labelled and you can delete any project or file at any time.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
