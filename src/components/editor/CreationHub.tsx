import { useState, useMemo, useCallback } from "react";
import {
  Sparkles, Film, Camera, Monitor, Presentation, Music4,
  ImagePlus, LayoutGrid, Wand2, Scissors, Mic, Wand2 as WandIcon,
  Search, ChevronRight, Crown, Star, Clock, Zap, Video,
  PenTool, Layers, Palette, Type, MessageSquare, Globe,
  Gamepad2, Clapperboard, Megaphone, Briefcase, GraduationCap,
  Podcast, Lightbulb, Wand, FileVideo, Bot, Tv2,
  FileText, Image, Mic2, Volume2, PlayCircle, Layers3,
  RefreshCw, Shuffle, BookOpen, RectangleHorizontal,
} from "lucide-react";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { usePlan } from "@/lib/entitlements";

/* ─── Types ─── */

type Tier = "free" | "premium" | "premium_plus";
type Category = "All" | "Free" | "AI" | "Record" | "Social" | "Professional" | "Advanced";

interface CreationMode {
  id: string;
  label: string;
  desc: string;
  icon: typeof Scissors;
  tier: Tier;
  category: Category[];
  gradient: string;
  route?: string;
  panelId?: string;
  recent?: boolean;
  popular?: boolean;
}

/* ─── Creation Modes ─── */

const creationModes: CreationMode[] = [
  // ── FREE CREATION ──
  {
    id: "new-video",
    label: "New Video",
    desc: "Start a blank multi-track edit",
    icon: Scissors,
    tier: "free",
    category: ["All", "Free"],
    gradient: "from-amber-900/40 to-amber-950/60",
    route: "/edit",
    recent: true,
    popular: true,
  },
  {
    id: "ai-edit",
    label: "AI Edit",
    desc: "Natural language video editing",
    icon: Sparkles,
    tier: "free",
    category: ["All", "Free", "AI"],
    gradient: "from-teal-900/40 to-teal-950/60",
    route: "/ai-editor",
    popular: true,
  },
  {
    id: "ai-shorts",
    label: "AI Shorts",
    desc: "Auto-generate short-form clips",
    icon: Film,
    tier: "free",
    category: ["All", "Free", "AI", "Social"],
    gradient: "from-purple-900/40 to-pink-950/60",
    route: "/ai-editor",
  },
  {
    id: "record",
    label: "Record",
    desc: "Camera, mic & screen recording",
    icon: Camera,
    tier: "free",
    category: ["All", "Free", "Record"],
    gradient: "from-red-900/40 to-rose-950/60",
    route: "/record",
    recent: true,
  },
  {
    id: "screen-record",
    label: "Screen Record",
    desc: "Capture your screen",
    icon: Monitor,
    tier: "free",
    category: ["All", "Free", "Record"],
    gradient: "from-blue-900/40 to-indigo-950/60",
    route: "/record",
  },
  {
    id: "slideshow",
    label: "Slideshow",
    desc: "Photo slideshow with transitions",
    icon: ImagePlus,
    tier: "free",
    category: ["All", "Free"],
    gradient: "from-green-900/40 to-emerald-950/60",
    route: "/edit",
  },
  {
    id: "ai-present",
    label: "AI Present",
    desc: "Presentation video maker",
    icon: Presentation,
    tier: "free",
    category: ["All", "Free", "AI"],
    gradient: "from-cyan-900/40 to-blue-950/60",
    route: "/present",
  },
  {
    id: "audio-project",
    label: "Audio Project",
    desc: "Music, podcast & voice project",
    icon: Music4,
    tier: "free",
    category: ["All", "Free"],
    gradient: "from-orange-900/40 to-amber-950/60",
    route: "/audio",
  },
  {
    id: "templates",
    label: "Template",
    desc: "38 templates across 19 categories",
    icon: LayoutGrid,
    tier: "free",
    category: ["All", "Free"],
    gradient: "from-violet-900/40 to-purple-950/60",
    route: "/templates",
    popular: true,
  },
  {
    id: "photo-project",
    label: "Photo Project",
    desc: "Edit photos with pro tools",
    icon: Image,
    tier: "free",
    category: ["All", "Free"],
    gradient: "from-pink-900/40 to-rose-950/60",
    route: "/edit",
  },
  {
    id: "collage",
    label: "Collage Project",
    desc: "Multi-image layouts & grids",
    icon: RectangleHorizontal,
    tier: "free",
    category: ["All", "Free"],
    gradient: "from-teal-900/40 to-cyan-950/60",
    route: "/edit",
  },
  {
    id: "blank-project",
    label: "Blank Project",
    desc: "Empty canvas, full creative control",
    icon: FileVideo,
    tier: "free",
    category: ["All", "Free"],
    gradient: "from-zinc-800/60 to-zinc-900/80",
    route: "/edit",
  },

  // ── PREMIUM CREATION ──
  {
    id: "ai-story-video",
    label: "AI Story Video",
    desc: "Turn an idea into a structured story",
    icon: BookOpen,
    tier: "premium",
    category: ["All", "AI", "Professional"],
    gradient: "from-amber-800/40 to-amber-950/60",
    panelId: "premium-creation",
  },
  {
    id: "ai-script-to-video",
    label: "Script to Video",
    desc: "Enter a script, get scenes, voice & timeline",
    icon: FileText,
    tier: "premium",
    category: ["All", "AI", "Professional"],
    gradient: "from-emerald-800/40 to-emerald-950/60",
    panelId: "premium-creation",
  },
  {
    id: "ai-product-video",
    label: "AI Product Video",
    desc: "Promo videos from product images",
    icon: Briefcase,
    tier: "premium",
    category: ["All", "AI", "Professional"],
    gradient: "from-blue-800/40 to-blue-950/60",
    panelId: "premium-creation",
  },
  {
    id: "ai-social-video",
    label: "Social Video Maker",
    desc: "Optimized for social platforms",
    icon: Megaphone,
    tier: "premium",
    category: ["All", "AI", "Social"],
    gradient: "from-pink-800/40 to-rose-950/60",
    panelId: "premium-creation",
  },
  {
    id: "ai-vlog",
    label: "AI Vlog Maker",
    desc: "Structured vlog from raw footage",
    icon: Tv2,
    tier: "premium",
    category: ["All", "AI", "Social"],
    gradient: "from-violet-800/40 to-violet-950/60",
    panelId: "premium-creation",
  },
  {
    id: "ai-gaming",
    label: "AI Gaming Video",
    desc: "Gaming edits with punchy pacing",
    icon: Gamepad2,
    tier: "premium",
    category: ["All", "AI", "Social"],
    gradient: "from-green-800/40 to-green-950/60",
    panelId: "premium-creation",
  },
  {
    id: "ai-music-video",
    label: "AI Music Video",
    desc: "Sync footage to music automatically",
    icon: Volume2,
    tier: "premium",
    category: ["All", "AI", "Professional"],
    gradient: "from-red-800/40 to-red-950/60",
    panelId: "premium-creation",
  },
  {
    id: "ai-photo-animator",
    label: "Photo Animator",
    desc: "Turn stills into motion sequences",
    icon: Image,
    tier: "premium",
    category: ["All", "AI"],
    gradient: "from-cyan-800/40 to-cyan-950/60",
    panelId: "premium-creation",
  },
  {
    id: "ai-avatar",
    label: "AI Avatar",
    desc: "Presenter-style videos with avatars",
    icon: Bot,
    tier: "premium",
    category: ["All", "AI", "Professional"],
    gradient: "from-indigo-800/40 to-indigo-950/60",
    panelId: "premium-creation",
  },
  {
    id: "ai-presentation-pro",
    label: "Presentation Pro",
    desc: "Slides, visuals, narration & captions",
    icon: GraduationCap,
    tier: "premium",
    category: ["All", "AI", "Professional"],
    gradient: "from-amber-700/40 to-amber-950/60",
    panelId: "premium-creation",
  },
  {
    id: "ai-voiceover",
    label: "Voiceover Studio",
    desc: "Script to narration with voice control",
    icon: Mic2,
    tier: "premium",
    category: ["All", "AI", "Professional"],
    gradient: "from-teal-700/40 to-teal-950/60",
    panelId: "premium-creation",
  },
  {
    id: "ai-dubbing",
    label: "Dubbing Studio",
    desc: "Translate & generate dubbed audio",
    icon: Globe,
    tier: "premium",
    category: ["All", "AI", "Professional"],
    gradient: "from-blue-700/40 to-blue-950/60",
    panelId: "premium-creation",
  },
  {
    id: "ai-broll",
    label: "B-Roll Creator",
    desc: "Auto-suggest supporting visuals",
    icon: Layers,
    tier: "premium",
    category: ["All", "AI", "Professional"],
    gradient: "from-purple-700/40 to-purple-950/60",
    panelId: "premium-creation",
  },
  {
    id: "long-to-short",
    label: "Long to Shorts",
    desc: "Turn long video into multiple shorts",
    icon: Shuffle,
    tier: "premium",
    category: ["All", "AI", "Social"],
    gradient: "from-orange-700/40 to-orange-950/60",
    panelId: "premium-creation",
  },
  {
    id: "smart-slideshow-pro",
    label: "Slideshow Pro",
    desc: "Auto-polished slideshows from media",
    icon: PlayCircle,
    tier: "premium",
    category: ["All", "AI"],
    gradient: "from-green-700/40 to-green-950/60",
    panelId: "premium-creation",
  },
  {
    id: "multicam-record",
    label: "Multi-Camera",
    desc: "Record & sync multiple angles",
    icon: Layers3,
    tier: "premium",
    category: ["All", "Record", "Professional"],
    gradient: "from-rose-700/40 to-rose-950/60",
    panelId: "premium-creation",
  },
  {
    id: "batch-ai",
    label: "Batch AI Create",
    desc: "Process multiple media sets with AI",
    icon: RefreshCw,
    tier: "premium",
    category: ["All", "AI", "Professional"],
    gradient: "from-sky-700/40 to-sky-950/60",
    panelId: "premium-creation",
  },

  // ── PREMIUM+ CREATION ──
  {
    id: "ai-director",
    label: "AI Director",
    desc: "Describe your vision, AI builds the edit",
    icon: Clapperboard,
    tier: "premium_plus",
    category: ["All", "AI", "Advanced"],
    gradient: "from-yellow-700/40 to-amber-950/60",
    panelId: "premium-plus-creation",
    popular: true,
  },
  {
    id: "ai-filmmaker",
    label: "AI Film Maker",
    desc: "Script → story → scenes → timeline",
    icon: Film,
    tier: "premium_plus",
    category: ["All", "AI", "Advanced"],
    gradient: "from-amber-700/40 to-orange-950/60",
    panelId: "premium-plus-creation",
  },
  {
    id: "ai-short-factory",
    label: "Short-Form Factory",
    desc: "One project → multiple short edits",
    icon: Shuffle,
    tier: "premium_plus",
    category: ["All", "AI", "Social", "Advanced"],
    gradient: "from-pink-700/40 to-rose-950/60",
    panelId: "premium-plus-creation",
  },
  {
    id: "ai-storyboard-gen",
    label: "Storyboard AI",
    desc: "Script → scenes → shot descriptions",
    icon: LayoutGrid,
    tier: "premium_plus",
    category: ["All", "AI", "Advanced"],
    gradient: "from-violet-700/40 to-violet-950/60",
    panelId: "premium-plus-creation",
  },
  {
    id: "ai-music-composer",
    label: "Music Composer",
    desc: "Generate original music for your project",
    icon: Music4,
    tier: "premium_plus",
    category: ["All", "AI", "Advanced"],
    gradient: "from-emerald-700/40 to-emerald-950/60",
    panelId: "premium-plus-creation",
  },
  {
    id: "ai-sound-designer",
    label: "Sound Designer",
    desc: "AI-generated sound effects synced to video",
    icon: Volume2,
    tier: "premium_plus",
    category: ["All", "AI", "Advanced"],
    gradient: "from-teal-700/40 to-teal-950/60",
    panelId: "premium-plus-creation",
  },
  {
    id: "ai-multilingual",
    label: "Multilingual Video",
    desc: "Translate entire projects with dubs",
    icon: Globe,
    tier: "premium_plus",
    category: ["All", "AI", "Advanced"],
    gradient: "from-blue-700/40 to-blue-950/60",
    panelId: "premium-plus-creation",
  },
  {
    id: "ai-trailer",
    label: "Trailer Maker",
    desc: "Auto-create trailers from footage",
    icon: Clapperboard,
    tier: "premium_plus",
    category: ["All", "AI", "Advanced"],
    gradient: "from-red-700/40 to-red-950/60",
    panelId: "premium-plus-creation",
  },
  {
    id: "ai-documentary",
    label: "Documentary AI",
    desc: "Structure long footage into chapters",
    icon: BookOpen,
    tier: "premium_plus",
    category: ["All", "AI", "Advanced"],
    gradient: "from-stone-700/40 to-stone-950/60",
    panelId: "premium-plus-creation",
  },
  {
    id: "ai-content-factory",
    label: "Content Factory",
    desc: "One source → YouTube, Shorts, social",
    icon: Layers3,
    tier: "premium_plus",
    category: ["All", "AI", "Social", "Advanced"],
    gradient: "from-indigo-700/40 to-indigo-950/60",
    panelId: "premium-plus-creation",
  },
];

const categories: Category[] = ["All", "Free", "AI", "Record", "Social", "Professional", "Advanced"];

/* ─── Component ─── */

interface Props {
  onOpenPanel?: (panelId: string) => void;
}

export default function CreationHub({ onOpenPanel }: Props) {
  const { tier, hasAccess } = usePlan();
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<Category>("All");
  const [showAll, setShowAll] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let modes = creationModes;

    if (activeCategory !== "All") {
      if (activeCategory === "Free") {
        modes = modes.filter((m) => m.tier === "free");
      } else {
        modes = modes.filter((m) => m.category.includes(activeCategory));
      }
    }

    if (q) {
      modes = modes.filter(
        (m) =>
          m.label.toLowerCase().includes(q) ||
          m.desc.toLowerCase().includes(q)
      );
    }

    return modes;
  }, [search, activeCategory]);

  const visible = showAll ? filtered : filtered.slice(0, 12);

  const recentModes = useMemo(
    () => creationModes.filter((m) => m.recent).slice(0, 4),
    []
  );

  const popularModes = useMemo(
    () => creationModes.filter((m) => m.popular).slice(0, 4),
    []
  );

  const handleTap = useCallback(
    (mode: CreationMode) => {
      if (mode.tier !== "free" && !hasAccess(mode.tier)) {
        // Would open premium gate — just navigate for now
      }
      if (mode.panelId && onOpenPanel) {
        onOpenPanel(mode.panelId);
      }
    },
    [hasAccess, onOpenPanel]
  );

  return (
    <div className="space-y-5">
      {/* Create with AI — Hero */}
      <button
        type="button"
        onClick={() => onOpenPanel?.("ai-creation")}
        className="relative w-full overflow-hidden rounded-2xl border border-primary/30 bg-surface p-5 text-left shadow-panel active:scale-[0.99]"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-teal/5" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <div className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-primary to-teal">
              <Wand2 className="size-6 text-white" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h3 className="font-display text-base font-bold">Create with AI</h3>
                <span className="rounded-full bg-teal/20 px-2 py-0.5 text-[10px] font-bold text-teal">
                  NEW
                </span>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Describe what you want — AI builds the edit for you
              </p>
            </div>
            <ChevronRight className="size-5 text-muted-foreground" />
          </div>
          <div className="mt-3 flex gap-2">
            {["Gaming trailer", "Cinematic vlog", "Beat-sync montage", "Product promo"].map(
              (prompt) => (
                <span
                  key={prompt}
                  className="rounded-full border border-border bg-surface-raised px-2.5 py-1 text-[10px] text-muted-foreground"
                >
                  {prompt}
                </span>
              )
            )}
          </div>
        </div>
      </button>

      {/* Search */}
      <div className="px-1">
        <label className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2.5">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="sr-only">Search creation modes</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search creation modes…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>
      </div>

      {/* Category Tabs */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-1">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveCategory(cat)}
            className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition-all ${
              activeCategory === cat
                ? "bg-primary/15 text-primary border border-primary/30"
                : "text-muted-foreground border border-transparent"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Recent */}
      {activeCategory === "All" && !search && (
        <section>
          <h3 className="flex items-center gap-1.5 px-1 text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
            <Clock className="size-3" /> Recently Used
          </h3>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {recentModes.map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleTap(mode)}
                className="flex h-20 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-surface text-center active:bg-surface-raised"
              >
                <mode.icon className="size-5 text-primary" />
                <span className="text-[10px] leading-tight font-medium">{mode.label}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Popular */}
      {activeCategory === "All" && !search && (
        <section>
          <h3 className="flex items-center gap-1.5 px-1 text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
            <Star className="size-3" /> Popular
          </h3>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {popularModes.map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleTap(mode)}
                className="flex h-20 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-surface text-center active:bg-surface-raised"
              >
                <mode.icon className="size-5 text-primary" />
                <span className="text-[10px] leading-tight font-medium">{mode.label}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* All Modes Grid */}
      <section>
        <div className="flex items-center justify-between px-1">
          <h3 className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
            {activeCategory === "All" ? "All Creation Modes" : activeCategory}
          </h3>
          <span className="text-[10px] text-muted-foreground">{filtered.length} modes</span>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {visible.map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => handleTap(mode)}
              className={`relative flex h-24 flex-col items-center justify-center gap-1.5 rounded-xl border text-center transition-all active:scale-[0.97] ${
                mode.tier === "free"
                  ? "border-border bg-surface active:bg-surface-raised"
                  : mode.tier === "premium"
                  ? "border-primary/20 bg-surface active:bg-primary/5"
                  : "border-teal/20 bg-surface active:bg-teal/5"
              }`}
            >
              <div className={`grid size-10 place-items-center rounded-xl bg-gradient-to-br ${mode.gradient}`}>
                <mode.icon className="size-5 text-white/90" />
              </div>
              <span className="text-[10px] leading-tight font-semibold">{mode.label}</span>
              {mode.tier !== "free" && (
                <div className="absolute top-1.5 right-1.5">
                  <PlanBadge tier={mode.tier} size="xs" />
                </div>
              )}
              {mode.popular && (
                <div className="absolute top-1.5 left-1.5">
                  <span className="rounded-full bg-primary/20 px-1.5 py-0.5 text-[8px] font-bold text-primary">
                    HOT
                  </span>
                </div>
              )}
            </button>
          ))}
        </div>
        {filtered.length > 12 && !showAll && (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl border border-border bg-surface py-2.5 text-xs font-semibold text-primary"
          >
            Show all {filtered.length} modes
            <ChevronRight className="size-3.5" />
          </button>
        )}
        {showAll && filtered.length > 12 && (
          <button
            type="button"
            onClick={() => setShowAll(false)}
            className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl border border-border bg-surface py-2.5 text-xs font-semibold text-muted-foreground"
          >
            Show less
          </button>
        )}
      </section>

      {/* Tier Summary */}
      <section className="px-1">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-border bg-surface p-3 text-center">
            <span className="text-lg">🆓</span>
            <p className="mt-1 text-[10px] font-bold">FREE</p>
            <p className="text-[9px] text-muted-foreground">Full editing</p>
          </div>
          <div className="rounded-xl border border-primary/30 bg-surface p-3 text-center">
            <Crown className="mx-auto size-4 text-primary" />
            <p className="mt-1 text-[10px] font-bold">PREMIUM</p>
            <p className="text-[9px] text-muted-foreground">AI creator</p>
          </div>
          <div className="rounded-xl border border-teal/30 bg-surface p-3 text-center">
            <Zap className="mx-auto size-4 text-teal" />
            <p className="mt-1 text-[10px] font-bold">PREMIUM+</p>
            <p className="text-[9px] text-muted-foreground">AI studio</p>
          </div>
        </div>
      </section>
    </div>
  );
}
