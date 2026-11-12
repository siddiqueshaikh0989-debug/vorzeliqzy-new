import { useEffect, useMemo, useRef, useState } from "react";
import type { TouchEvent as ReactTouchEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  Sparkles,
  Home,
  FolderOpen,
  Boxes,
  Brush,
  Grid3X3,
  Settings,
  Crown,
  Search,
  Bell,
  PenTool,
  Box,
  Gem,
  Wand2,
  Film,
  Check,
  Layers,
  ChevronRight,
  Brain,
  Palette,
  ShieldCheck,
  Menu,
  X,
} from "lucide-react";
import { VZ_CATEGORIES, VZ_FEATURES, featureCounts, searchFeatures } from "../../lib/vz/registry";
import type { VzCategory, VzFeature, VzStatus } from "../../lib/vz/registry";
import { runFeature } from "../../lib/vz/run";
import { getAllProjects } from "../../lib/project-store";

const STATUS_STYLE: Record<VzStatus, string> = {
  done: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  partial: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  config: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  planned: "bg-white/5 text-muted-foreground border-white/10",
};

const STATUS_LABEL: Record<VzStatus, string> = {
  done: "Working",
  partial: "Partial",
  config: "Needs setup",
  planned: "Not built",
};

const TABS: Array<{ id: VzCategory | "all"; label: string }> = [
  { id: "all", label: "All Features" },
  { id: "2d-drawing", label: "2D Drawing" },
  { id: "3d-modelling", label: "3D Modelling" },
  { id: "uv-retopology", label: "UV & Retopology" },
];

const CATEGORY_META: Record<VzCategory, { icon: typeof PenTool; tint: string; ring: string }> = {
  "2d-drawing": {
    icon: Palette,
    tint: "from-fuchsia-600/25 via-violet-700/10 to-transparent",
    ring: "text-fuchsia-300",
  },
  "3d-modelling": {
    icon: Box,
    tint: "from-violet-600/25 via-indigo-700/10 to-transparent",
    ring: "text-violet-300",
  },
  "uv-retopology": {
    icon: Layers,
    tint: "from-teal-500/25 via-cyan-700/10 to-transparent",
    ring: "text-teal-300",
  },
};

const QUICK_TOOLS: Array<{ label: string; icon: typeof PenTool; category: VzCategory; tone: string }> = [
  { label: "Sketch", icon: PenTool, category: "2d-drawing", tone: "from-amber-500/30 to-orange-600/20" },
  { label: "Sculpt", icon: Gem, category: "3d-modelling", tone: "from-violet-500/30 to-indigo-600/20" },
  { label: "Model", icon: Box, category: "3d-modelling", tone: "from-sky-500/30 to-blue-600/20" },
  { label: "UV Edit", icon: Layers, category: "uv-retopology", tone: "from-teal-500/30 to-cyan-600/20" },
  { label: "Animate", icon: Film, category: "2d-drawing", tone: "from-fuchsia-500/30 to-purple-600/20" },
  { label: "Render", icon: Wand2, category: "3d-modelling", tone: "from-rose-500/30 to-red-600/20" },
];

type RailItem = {
  label: string;
  icon: typeof PenTool;
  to?: "/projects" | "/library" | "/settings";
  category?: VzCategory | "all";
  status?: VzStatus;
};

/* Drawer panel width — keep in sync with the w-[248px] class below. */
const DRAWER_W = 248;

/* Left rail from the reference: real routes where a page exists, otherwise a
   live filter over the real registry. */
const RAIL: RailItem[] = [
  { label: "Home", icon: Home, category: "all" },
  { label: "Projects", icon: FolderOpen, to: "/projects" },
  { label: "Assets", icon: Boxes, to: "/library" },
  { label: "Brushes", icon: Brush, category: "2d-drawing" },
  { label: "Materials", icon: Palette, category: "2d-drawing" },
  { label: "Textures", icon: Layers, category: "3d-modelling" },
  { label: "Models", icon: Box, category: "3d-modelling" },
  { label: "Animations", icon: Film, category: "2d-drawing" },
  { label: "UV Tools", icon: Grid3X3, category: "uv-retopology" },
  { label: "Retopology", icon: Gem, category: "uv-retopology" },
  { label: "AI Tools", icon: Brain, status: "config" },
  { label: "Settings", icon: Settings, to: "/settings" },
];

export function VzStudioPanel() {
  const [category, setCategory] = useState<VzCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<VzStatus | "all">("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  /* Mobile rail drawer (desktop keeps the static rail). */
  const [railOpen, setRailOpen] = useState(false);
  /* Horizontal drag offset for swipe-to-close; negative = dragging left. */
  const [dragX, setDragX] = useState(0);
  const dragOrigin = useRef<number | null>(null);
  const dragActive = useRef(false);
  const closeTimer = useRef<number | null>(null);
  const openRaf = useRef<number | null>(null);

  /* Cancel a pending two-frame open so it can't animate a closed drawer. */
  const cancelOpenRaf = () => {
    if (openRaf.current !== null) {
      window.cancelAnimationFrame(openRaf.current);
      openRaf.current = null;
    }
  };

  /* Animated close: finish the slide-out and fade the backdrop, then unmount. */
  const closeDrawer = () => {
    cancelOpenRaf();
    setDragX(-DRAWER_W * 1.6);
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      setRailOpen(false);
      setDragX(0);
      closeTimer.current = null;
    }, 180);
  };
  /* Animated open, mirroring closeDrawer: mount fully off-screen (backdrop at
     0), then let the existing 180ms transforms carry both in. Two frames are
     needed so the off-screen state is painted before the transition starts. */
  const openDrawer = () => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    cancelOpenRaf();
    setDragX(-DRAWER_W * 1.6);
    setRailOpen(true);
    openRaf.current = window.requestAnimationFrame(() => {
      openRaf.current = window.requestAnimationFrame(() => {
        openRaf.current = null;
        setDragX(0);
      });
    });
  };

  /* Clear a pending close on unmount so no timer touches dead state. */
  useEffect(
    () => () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
      if (openRaf.current !== null) window.cancelAnimationFrame(openRaf.current);
    },
    [],
  );

  /* Escape closes the drawer (and only while it is open). */
  useEffect(() => {
    if (!railOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeDrawer();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [railOpen]);

  useEffect(() => {
    if (!railOpen) {
      setDragX(0);
      dragOrigin.current = null;
      dragActive.current = false;
    }
  }, [railOpen]);

  const onDrawerTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    dragOrigin.current = e.touches[0]?.clientX ?? null;
    dragActive.current = true;
  };
  const onDrawerTouchMove = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (!dragActive.current || dragOrigin.current == null) return;
    const dx = (e.touches[0]?.clientX ?? dragOrigin.current) - dragOrigin.current;
    setDragX(Math.min(0, dx)); // leftward only
  };
  const onDrawerTouchEnd = () => {
    if (!dragActive.current) return;
    dragActive.current = false;
    dragOrigin.current = null;
    // Close past a fifth of the panel width, otherwise snap back.
    if (dragX < -60) closeDrawer();
    else setDragX(0);
  };
  const toolsRef = useRef<HTMLDivElement | null>(null);

  const counts = useMemo(() => featureCounts(), []);
  const perCategory = useMemo(() => {
    const map = new Map<VzCategory, VzFeature[]>();
    for (const c of VZ_CATEGORIES) map.set(c.id, VZ_FEATURES.filter((f) => f.category === c.id));
    return map;
  }, []);

  const aiFeatures = useMemo(() => VZ_FEATURES.filter((f) => f.status === "config"), []);
  const recent = useMemo(() => {
    try {
      return getAllProjects().slice(0, 4);
    } catch {
      return [];
    }
  }, []);

  const list = useMemo(() => {
    let items = searchFeatures(query);
    if (category !== "all") items = items.filter((f) => f.category === category);
    if (status !== "all") items = items.filter((f) => f.status === status);
    return items;
  }, [category, query, status]);

  const active = selected ? VZ_FEATURES.find((f) => f.id === selected) ?? null : null;

  const scrollToTools = (next?: VzCategory) => {
    if (next) setCategory(next);
    toolsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const railAction = (item: RailItem) => {
    setCategory(item.category ?? "all");
    setStatus(item.status ?? "all");
    toolsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleRun = (feature: VzFeature) => {
    const out = runFeature(feature.id);
    setResult(`${feature.easy}: ${out.message}`);
  };

  /* Backdrop dims in step with the swipe: 0.7 at rest, 0 once dragged clear. */
  const backdropAlpha = Math.max(0, Math.min(0.7, 0.7 * (1 + dragX / DRAWER_W)));

  /* One list for both the static desktop rail and the mobile drawer. */
  const railItems = (onNavigate?: () => void) => (
    <ul className="flex flex-col gap-0.5 px-2">
      {RAIL.map((item) => {
        const Icon = item.icon;
        const active = !item.to && (item.status ? status === item.status : category === (item.category ?? "all"));
        const cls = `flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[11px] font-medium transition-colors ${
          active
            ? "bg-violet-500/20 text-violet-200 ring-1 ring-inset ring-violet-400/30"
            : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
        }`;
        const inner = (
          <>
            <Icon className="size-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </>
        );
        return (
          <li key={item.label}>
            {item.to ? (
              <Link to={item.to} className={cls} onClick={onNavigate}>
                {inner}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  railAction(item);
                  onNavigate?.();
                }}
                className={cls}
              >
                {inner}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="flex min-h-0 bg-[oklch(0.09_0.02_285)] text-foreground">
      {/* left tool rail — desktop */}
      <aside className="hidden w-[186px] shrink-0 flex-col border-r border-white/5 bg-[oklch(0.075_0.02_285)] py-3 lg:flex">
        {railItems()}
      </aside>

      {/* left tool rail — mobile slide-over */}
      {railOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Studio menu">
          <button
            type="button"
            aria-label="Close menu"
            onClick={closeDrawer}
            className="absolute inset-0"
            style={{
              backgroundColor: `rgba(0,0,0,${backdropAlpha})`,
              transition: dragActive.current ? "none" : "background-color 180ms ease-out",
            }}
          />
          <div
            className="absolute inset-y-0 left-0 flex w-[248px] max-w-[82vw] flex-col border-r border-white/10 bg-[oklch(0.075_0.02_285)] py-3 shadow-2xl"
            style={{
              transform: dragX ? `translateX(${dragX}px)` : undefined,
              transition: dragActive.current ? "none" : "transform 180ms ease-out",
              touchAction: "pan-y",
            }}
            onTouchStart={onDrawerTouchStart}
            onTouchMove={onDrawerTouchMove}
            onTouchEnd={onDrawerTouchEnd}
            onTouchCancel={onDrawerTouchEnd}
            aria-label="Studio menu. Swipe left or press Escape to close."
          >
            <div className="mb-2 flex items-center justify-between px-3">
              <span className="font-display text-sm font-bold">VZ Animation</span>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close menu"
                className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
            {railItems(closeDrawer)}
          </div>
        </div>
      )}

      <div className="min-w-0 flex-1 pb-6">
      {/* top bar */}
      <div className="flex flex-wrap items-center gap-3 border-b border-white/10 px-3 py-3 sm:px-4">
        <button
          type="button"
          onClick={openDrawer}
          aria-label="Open tool menu"
          aria-expanded={railOpen}
          className="grid size-9 place-items-center rounded-lg border border-white/10 bg-white/5 lg:hidden"
        >
          <Menu className="size-4" />
        </button>
        <div className="flex items-center gap-2">
          <div className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 font-display text-sm font-bold text-white shadow-lg shadow-violet-900/40">
            V
          </div>
          <span className="font-display text-sm font-bold tracking-tight">VZ Animation</span>
        </div>

        <nav className="hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto md:flex">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => scrollToTools(t.id === "all" ? undefined : t.id)}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                category === t.id ? "bg-white/10 text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
            <Search className="size-3.5 text-muted-foreground" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search 150+ ASI features…"
              className="w-40 bg-transparent text-xs outline-none placeholder:text-muted-foreground sm:w-56"
            />
          </label>
          <button
            type="button"
            aria-label="Notifications"
            className="grid size-9 place-items-center rounded-xl border border-white/10 bg-white/5"
          >
            <Bell className="size-4 text-muted-foreground" aria-hidden />
          </button>
        </div>
      </div>

      {/* hero + right rail */}
      <div className="grid grid-cols-1 gap-4 p-3 sm:p-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section
          className="relative overflow-hidden rounded-2xl border border-violet-500/25 p-6"
          style={{
            background:
              "radial-gradient(120% 100% at 15% 0%, rgba(124,58,237,0.45) 0%, rgba(49,16,94,0.55) 45%, rgba(9,7,20,0.9) 100%)",
          }}
        >
          <img
            src="/vz/art-2d-drawing.jpg"
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full object-cover object-[68%_28%] opacity-75"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(95deg, rgba(10,6,24,0.97) 0%, rgba(26,10,56,0.9) 40%, rgba(18,8,40,0.3) 72%, rgba(10,6,24,0.65) 100%)",
            }}
          />
          <div
            className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full opacity-60 blur-3xl"
            style={{ background: "radial-gradient(circle, rgba(217,70,239,0.55), transparent 70%)" }}
          />
          <div className="relative">
            <p className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest text-violet-200">
              <Sparkles className="size-3" aria-hidden /> ASI Edition
            </p>
            <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
              ASI Level Power
            </h1>
            <p className="mt-2 text-sm font-medium text-violet-100">
              {VZ_FEATURES.length} Advanced Features · Unlimited Creativity
            </p>
            <p className="mt-1 text-sm text-violet-200/80">Draw · Model · Sculpt · Animate · Render</p>
            <button
              type="button"
              onClick={() => scrollToTools()}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 transition-transform active:scale-[0.98]"
            >
              Explore All ASI Features <ChevronRight className="size-4" aria-hidden />
            </button>
            <p className="mt-3 text-[11px] text-violet-200/60">
              {counts.done} working · {counts.partial} partial · {counts.config} need setup · {counts.planned} not
              built
            </p>
          </div>
        </section>

        <aside className="flex flex-col gap-3">
          <div className="rounded-2xl border border-amber-400/25 bg-amber-400/5 p-4">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 text-black shadow-lg shadow-amber-900/30">
                <Crown className="size-5" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold">VZ Animation</p>
                <p className="text-xs text-amber-200">ASI Edition</p>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">The ultimate creative suite</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="mb-3 text-xs font-semibold">Feature Categories</p>
            <ul className="space-y-2.5">
              {VZ_CATEGORIES.map((c) => {
                const meta = CATEGORY_META[c.id];
                const Icon = meta.icon;
                const items = perCategory.get(c.id) ?? [];
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => scrollToTools(c.id)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-white/5"
                    >
                      <span className={`grid size-8 shrink-0 place-items-center rounded-lg bg-white/5 ${meta.ring}`}>
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-medium">{c.label}</span>
                        <span className="block text-[10px] text-muted-foreground">
                          {items.length} features · {c.range}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
      </div>

      {/* category cards */}
      <div className="grid grid-cols-1 gap-4 px-3 sm:px-4 lg:grid-cols-3">
        {VZ_CATEGORIES.map((c) => {
          const meta = CATEGORY_META[c.id];
          const Icon = meta.icon;
          const items = perCategory.get(c.id) ?? [];
          const preview = items.filter((f) => f.status === "done").slice(0, 5);
          const working = items.filter((f) => f.status === "done").length;
          return (
            <section key={c.id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className={`grid size-7 place-items-center rounded-lg bg-white/5 ${meta.ring}`}>
                    <Icon className="size-3.5" aria-hidden />
                  </span>
                  <p className="truncate text-sm font-semibold">{c.label}</p>
                </div>
                <span className="shrink-0 text-[10px] text-muted-foreground">{items.length} ASI Features</span>
              </div>

              <div className={`relative h-32 overflow-hidden bg-gradient-to-br ${meta.tint}`}>
                <img
                  src={`/vz/art-${c.id}.jpg`}
                  alt={`${c.label} artwork`}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                <div className="absolute bottom-2 left-3 flex items-center gap-1.5">
                  {QUICK_TOOLS.filter((q) => q.category === c.id)
                    .slice(0, 4)
                    .map((q) => {
                      const QIcon = q.icon;
                      return (
                        <span
                          key={q.label}
                          className="grid size-7 place-items-center rounded-md bg-black/40 ring-1 ring-white/10"
                        >
                          <QIcon className="size-3.5 text-white/80" aria-hidden />
                        </span>
                      );
                    })}
                </div>
              </div>

              <ul className="space-y-1.5 px-4 py-3">
                {preview.length === 0 && (
                  <li className="text-[11px] text-muted-foreground">Nothing working in this category yet.</li>
                )}
                {preview.map((f) => (
                  <li key={f.id} className="flex items-center gap-2 text-[11px]">
                    <Check className="size-3 shrink-0 text-emerald-400" aria-hidden />
                    <span className="truncate">{f.easy}</span>
                  </li>
                ))}
                <li className="pt-1 text-[11px] text-muted-foreground">
                  … and {Math.max(0, items.length - preview.length)} more ({working} working)
                </li>
              </ul>

              <button
                type="button"
                onClick={() => scrollToTools(c.id)}
                className="w-full border-t border-white/10 px-4 py-2.5 text-left text-[11px] font-medium text-violet-300 hover:bg-white/5"
              >
                Open {c.label} →
              </button>
            </section>
          );
        })}
      </div>

      {/* quick tools / AI / recent */}
      <div className="mt-4 grid grid-cols-1 gap-4 px-3 sm:px-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
          <p className="mb-3 text-sm font-semibold">Quick Tools</p>
          <div className="grid grid-cols-3 gap-2">
            {QUICK_TOOLS.map((q) => {
              const Icon = q.icon;
              return (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => scrollToTools(q.category)}
                  className="flex flex-col items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-2 py-3 transition-colors hover:bg-white/[0.07]"
                >
                  <span className={`grid size-9 place-items-center rounded-lg bg-gradient-to-br ${q.tone}`}>
                    <Icon className="size-4 text-white/90" aria-hidden />
                  </span>
                  <span className="text-[10px] font-medium">{q.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
          <p className="mb-2 text-sm font-semibold">AI-Powered Features</p>
          <div className="flex items-start gap-3">
            <div className="grid size-14 shrink-0 place-items-center rounded-xl bg-violet-500/10 text-violet-300">
              <Brain className="size-7" aria-hidden />
            </div>
            <ul className="min-w-0 flex-1 space-y-1">
              {aiFeatures.slice(0, 6).map((f) => (
                <li key={f.id} className="flex items-center gap-1.5 text-[11px]">
                  <Check className="size-3 shrink-0 text-violet-300" aria-hidden />
                  <span className="truncate">{f.easy}</span>
                </li>
              ))}
              <li className="pt-0.5 text-[10px] text-muted-foreground">
                {aiFeatures.length} AI tools require a configured model
              </li>
            </ul>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-semibold">Recent Projects</p>
            <span className="text-[10px] text-violet-300">View all →</span>
          </div>
          {recent.length === 0 ? (
            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="aspect-square rounded-lg border border-dashed border-white/10 bg-white/[0.02]" />
              ))}
            </div>
          ) : (
            <ul className="grid grid-cols-4 gap-2">
              {recent.map((p) => (
                <li
                  key={p.id}
                  className="aspect-square overflow-hidden rounded-lg border border-white/10 bg-white/[0.03] p-1.5"
                >
                  <span className="line-clamp-3 text-[9px] leading-tight text-muted-foreground">{p.name}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* tool browser */}
      <div ref={toolsRef} className="mt-6 scroll-mt-4 px-3 sm:px-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold">All features</h2>
            <p className="text-[11px] text-muted-foreground">
              {list.length} of {VZ_FEATURES.length} tools · easy names visible, professional name on hover
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {(["all", "done", "partial", "config", "planned"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`rounded-lg border px-2 py-1 text-[10px] ${
                  status === s
                    ? "border-violet-400/40 bg-violet-500/15 text-violet-200"
                    : "border-white/10 text-muted-foreground"
                }`}
              >
                {s === "all" ? "All" : STATUS_LABEL[s]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
          <ul className="space-y-1.5">
            {list.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(f.id);
                    setResult(null);
                  }}
                  title={f.professional}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                    selected === f.id
                      ? "border-violet-400/40 bg-violet-500/10"
                      : "border-white/10 hover:bg-white/[0.04]"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm">{f.easy}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{f.professional}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-[10px] text-muted-foreground">{f.id}</span>
                    <span className={`rounded border px-1.5 py-0.5 text-[10px] ${STATUS_STYLE[f.status]}`}>
                      {STATUS_LABEL[f.status]}
                    </span>
                  </span>
                </button>
              </li>
            ))}
            {list.length === 0 && (
              <li className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-muted-foreground">
                No tools match this filter.
              </li>
            )}
          </ul>

          <aside className="h-fit rounded-2xl border border-white/10 bg-white/[0.02] p-4 lg:sticky lg:top-4">
            {!active ? (
              <p className="text-sm text-muted-foreground">Select a tool to see details.</p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-muted-foreground">{active.id}</span>
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] ${STATUS_STYLE[active.status]}`}>
                    {STATUS_LABEL[active.status]}
                  </span>
                </div>
                <h3 className="text-base font-semibold">{active.easy}</h3>
                <p className="text-xs text-muted-foreground">{active.professional}</p>

                <dl className="space-y-1 text-[11px]">
                  <dt className="text-muted-foreground">Original catalogue name</dt>
                  <dd className="mb-2">{active.original}</dd>
                  {active.engine && (
                    <>
                      <dt className="text-muted-foreground">Engine</dt>
                      <dd className="mb-2 font-mono">{active.engine}</dd>
                    </>
                  )}
                  {active.note && (
                    <>
                      <dt className="text-muted-foreground">Limitation</dt>
                      <dd className="mb-2">{active.note}</dd>
                    </>
                  )}
                </dl>

                <button
                  type="button"
                  disabled={active.status === "planned" || active.status === "config"}
                  onClick={() => handleRun(active)}
                  className="w-full rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-600 px-3 py-2 text-sm font-semibold text-white disabled:from-white/10 disabled:to-white/10 disabled:text-muted-foreground"
                >
                  {active.status === "planned"
                    ? "Not implemented yet"
                    : active.status === "config"
                      ? "Requires model configuration"
                      : "Run tool"}
                </button>

                {result && (
                  <p className="rounded-lg border border-white/10 bg-black/30 p-2 text-[11px] leading-relaxed">{result}</p>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* footer */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 pt-3 text-[10px] text-muted-foreground">
        <div className="flex items-center gap-2">
          <Sparkles className="size-3 text-violet-300" aria-hidden />
          <span>VZ Animation · ASI Edition</span>
          <span className="text-white/20">|</span>
          <span>{VZ_FEATURES.length} Features Ready</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-emerald-400" />
            All Systems Operational
          </span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="size-3" aria-hidden /> v2.0.0
          </span>
        </div>
      </div>
      </div>
    </div>
  );
}

export default VzStudioPanel;
