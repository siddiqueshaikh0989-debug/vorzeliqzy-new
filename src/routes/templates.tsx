import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useMemo, useCallback } from "react";
import { Clock, Layers, Search, Heart, Star } from "lucide-react";
import { AppShell, ScreenHeader, FreeBadge } from "@/components/AppShell";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { usePlan } from "@/lib/entitlements";
import { TemplateCardThumb } from "@/components/TemplateCardThumb";
import { TEMPLATE_REGISTRY } from "@/components/editor/template-registry";

export const Route = createFileRoute("/templates")({
  head: () => ({
    meta: [
      { title: "Templates — Gaming, Reels, TikTok & More | Vorzeliqzy" },
      {
        name: "description",
        content:
          "Customizable Vorzeliqzy templates for gaming, memes, Shorts, Reels, TikTok, sports, travel, cinematic and motivational edits — all free.",
      },
      { property: "og:title", content: "Free customizable video templates | Vorzeliqzy" },
      {
        property: "og:description",
        content:
          "Drop your clips into ready-made beat-synced templates for every platform and format.",
      },
    ],
  }),
  component: TemplatesScreen,
});

/* ─── Template catalog ─── */

interface CatalogTemplate {
  name: string;
  cat: string;
  /** Links to template-registry if available, otherwise unique browse ID */
  registryId?: string;
  clips: number;
  len: string;
  ratio: "9:16" | "16:9" | "1:1";
}

const catalog: CatalogTemplate[] = [
  // Map to real registry IDs where possible
  { name: "Cinematic Travel", cat: "Cinematic", registryId: "tpl_cinematic_travel", clips: 12, len: "0:44", ratio: "16:9" },
  { name: "Quick Cuts Reel", cat: "Reels", registryId: "tpl_quick_cuts", clips: 8, len: "0:10", ratio: "9:16" },
  { name: "Gaming Montage", cat: "Gaming", registryId: "tpl_gaming_montage", clips: 10, len: "0:30", ratio: "16:9" },
  { name: "Vlog Intro", cat: "Vlog", registryId: "tpl_vlog_intro", clips: 5, len: "0:16", ratio: "16:9" },
  { name: "TikTok Trend", cat: "TikTok", registryId: "tpl_tiktok_trend", clips: 6, len: "0:08", ratio: "9:16" },
  { name: "Travel Montage", cat: "Travel", registryId: "tpl_travel_montage", clips: 14, len: "0:50", ratio: "16:9" },
  { name: "Product Showcase", cat: "Product", registryId: "tpl_product_showcase", clips: 8, len: "0:25", ratio: "16:9" },
  { name: "Music Video Flow", cat: "Reels", registryId: "tpl_music_flow", clips: 15, len: "0:40", ratio: "16:9" },
  { name: "Minimal Slideshow", cat: "Slideshow", registryId: "tpl_minimal_slides", clips: 8, len: "0:30", ratio: "16:9" },
  // Additional browse-only templates (not in registry, but rendered with real canvas previews)
  { name: "Hyper Frag", cat: "Gaming", clips: 8, len: "0:18", ratio: "9:16" },
  { name: "Killcam Loop", cat: "Gaming", clips: 10, len: "0:22", ratio: "9:16" },
  { name: "Golden Route", cat: "Travel", clips: 6, len: "0:24", ratio: "9:16" },
  { name: "Map Pins", cat: "Travel", clips: 8, len: "0:30", ratio: "9:16" },
  { name: "Slow Burn", cat: "Cinematic", clips: 5, len: "0:30", ratio: "9:16" },
  { name: "Anamorphic Night", cat: "Cinematic", clips: 7, len: "0:35", ratio: "16:9" },
  { name: "Night Market", cat: "Reels", clips: 7, len: "0:15", ratio: "9:16" },
  { name: "Beat Snap", cat: "Reels", clips: 12, len: "0:20", ratio: "9:16" },
  { name: "Punchline", cat: "Memes", clips: 4, len: "0:09", ratio: "1:1" },
  { name: "Zoom Bonk", cat: "Memes", clips: 5, len: "0:11", ratio: "9:16" },
  { name: "Full Time", cat: "Sports", clips: 9, len: "0:20", ratio: "16:9" },
  { name: "Slow-Mo Goal", cat: "Sports", clips: 6, len: "0:16", ratio: "9:16" },
  { name: "Rise Up", cat: "Motivational", clips: 6, len: "0:27", ratio: "9:16" },
  { name: "Quote Stack", cat: "Motivational", clips: 4, len: "0:14", ratio: "9:16" },
  { name: "Loop Hook", cat: "TikTok", clips: 5, len: "0:12", ratio: "9:16" },
  { name: "Trend Swap", cat: "TikTok", clips: 6, len: "0:15", ratio: "9:16" },
  { name: "Retention Ramp", cat: "Shorts", clips: 9, len: "0:29", ratio: "9:16" },
  { name: "Three Beat Hook", cat: "Shorts", clips: 5, len: "0:18", ratio: "9:16" },
  { name: "Memory Reel", cat: "Slideshow", clips: 14, len: "0:32", ratio: "9:16" },
  { name: "Photo Push", cat: "Slideshow", clips: 10, len: "0:24", ratio: "1:1" },
  { name: "Side by Side", cat: "Duet", clips: 4, len: "0:20", ratio: "9:16" },
  { name: "Green Frame Duet", cat: "Duet", clips: 3, len: "0:16", ratio: "9:16" },
  { name: "Corner Cam", cat: "Reaction", clips: 5, len: "0:22", ratio: "9:16" },
  { name: "Split Reaction", cat: "Reaction", clips: 4, len: "0:18", ratio: "9:16" },
  { name: "Mic Two-Up", cat: "Podcast", clips: 6, len: "0:45", ratio: "9:16" },
  { name: "Quote Waveform", cat: "Podcast", clips: 3, len: "0:30", ratio: "1:1" },
  { name: "Day in Six", cat: "Vlog", clips: 12, len: "0:38", ratio: "9:16" },
  { name: "Morning Routine", cat: "Vlog", clips: 9, len: "0:28", ratio: "9:16" },
  { name: "Unbox Snap", cat: "Product", clips: 7, len: "0:19", ratio: "9:16" },
  { name: "Feature Cards", cat: "Product", clips: 6, len: "0:22", ratio: "1:1" },
  { name: "Sizzle Plate", cat: "Food", clips: 8, len: "0:21", ratio: "9:16" },
  { name: "Recipe Steps", cat: "Food", clips: 11, len: "0:34", ratio: "9:16" },
  { name: "Rep Counter", cat: "Fitness", clips: 7, len: "0:25", ratio: "9:16" },
  { name: "Transform Split", cat: "Fitness", clips: 4, len: "0:15", ratio: "9:16" },
  { name: "First Look", cat: "Wedding", clips: 9, len: "0:40", ratio: "16:9" },
  { name: "Vow Letters", cat: "Wedding", clips: 6, len: "0:33", ratio: "9:16" },
  { name: "Sakura Glitch", cat: "Anime", clips: 8, len: "0:17", ratio: "9:16" },
  { name: "Manga Panels", cat: "Anime", clips: 10, len: "0:20", ratio: "9:16" },
];

const categories = [
  "All",
  "Gaming",
  "Memes",
  "Shorts",
  "Reels",
  "TikTok",
  "Sports",
  "Travel",
  "Cinematic",
  "Motivational",
  "Slideshow",
  "Duet",
  "Reaction",
  "Podcast",
  "Vlog",
  "Product",
  "Food",
  "Fitness",
  "Wedding",
  "Anime",
];

const STORAGE_KEY = "vorzeliqzy.tpl.favorites";

function loadFavorites(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}

function TemplatesScreen() {
  const [active, setActive] = useState("All");
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<Set<string>>(loadFavorites);
  const [showFavs, setShowFavs] = useState(false);
  const { hasAccess } = usePlan();

  const toggleFav = useCallback(
    (name: string) => {
      setFavorites((prev) => {
        const next = new Set(prev);
        if (next.has(name)) next.delete(name);
        else next.add(name);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
        } catch {
          /* ignore */
        }
        return next;
      });
    },
    [],
  );

  const shown = useMemo(() => {
    let list = catalog;
    if (showFavs) list = list.filter((t) => favorites.has(t.name));
    else if (active !== "All") list = list.filter((t) => t.cat === active);
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (t) => t.name.toLowerCase().includes(q) || t.cat.toLowerCase().includes(q),
      );
    }
    return list;
  }, [active, query, favorites, showFavs]);

  /** Build the link destination for a template */
  const getTemplateLink = (t: CatalogTemplate) => {
    if (t.registryId) {
      // Link to editor with template pre-selected
      return { to: "/edit" as const, search: { template: t.registryId } };
    }
    // Browse-only template: link to editor without pre-selection
    return { to: "/edit" as const };
  };

  return (
    <AppShell>
      <ScreenHeader
        title="Templates"
        subtitle="Beat-synced, fully editable, free to use"
        action={<FreeBadge>ALL FREE</FreeBadge>}
      />

      {/* Search */}
      <div className="px-4 pb-2">
        <div className="flex items-center gap-2 rounded-xl border border-border/40 bg-surface px-3 py-2">
          <Search className="size-4 text-muted-foreground/40" />
          <input
            type="text"
            placeholder="Search templates..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground/40 outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-[10px] text-muted-foreground/50"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Categories */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-2">
        <button
          type="button"
          onClick={() => {
            setShowFavs(!showFavs);
            setActive("All");
          }}
          className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${showFavs ? "bg-rose-500/15 text-rose-400 border border-rose-500/30" : "border border-border bg-surface text-muted-foreground"}`}
        >
          <Heart className="inline size-3 mr-1" /> Favorites{" "}
          {favorites.size > 0 && `(${favorites.size})`}
        </button>
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setActive(c);
              setShowFavs(false);
            }}
            aria-pressed={active === c && !showFavs}
            className={
              active === c && !showFavs
                ? "bg-forge shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
                : "shrink-0 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-muted-foreground"
            }
          >
            {c}
          </button>
        ))}
      </div>

      {/* Premium upsell */}
      <div className="px-4 pb-3">
        <Link
          to="/premium"
          search={{ from: "/templates" }}
          className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-surface p-3"
        >
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold">Auto-cut smart templates</span>
              <PlanBadge tier="premium" size="xs" />
            </span>
            <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">
              {hasAccess("premium")
                ? "Included in your plan — templates that re-cut themselves to your footage."
                : "Every template here is free. Premium adds templates that re-cut themselves to your footage."}
            </span>
          </span>
          <span className="shrink-0 text-[11px] font-semibold text-primary">
            {hasAccess("premium") ? "Plan" : "View"}
          </span>
        </Link>
      </div>

      {/* Template Grid — canvas-rendered thumbnails */}
      <ul className="grid grid-cols-2 gap-3 px-4 pt-1">
        {shown.map((t) => (
          <li key={t.name}>
            <Link
              {...getTemplateLink(t)}
              className="block overflow-hidden rounded-2xl border border-border bg-surface active:opacity-90"
            >
              <div className="relative">
                <TemplateCardThumb
                  name={t.name}
                  category={t.cat}
                  width={220}
                  height={192}
                  className="h-48 w-full"
                />
                <span className="absolute top-2 right-2 rounded-md bg-background/80 px-1.5 py-0.5 text-[10px] font-semibold backdrop-blur-sm">
                  {t.ratio}
                </span>
                {/* Favorite button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    toggleFav(t.name);
                  }}
                  className="absolute top-2 left-2 p-1 rounded-full bg-background/60 backdrop-blur-sm active:scale-90 transition-all"
                  aria-label={
                    favorites.has(t.name) ? "Remove from favorites" : "Add to favorites"
                  }
                >
                  <Star
                    className={`size-3.5 ${favorites.has(t.name) ? "fill-amber-400 text-amber-400" : "text-white/60"}`}
                  />
                </button>
              </div>
              <div className="p-2.5">
                <p className="truncate text-sm font-semibold">{t.name}</p>
                <div className="mt-1 flex items-center gap-3 text-[10px] text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Layers className="size-3" aria-hidden /> {t.clips} clips
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="size-3" aria-hidden /> {t.len}
                  </span>
                  <span className="ml-auto text-[9px] text-muted-foreground/50">{t.cat}</span>
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {shown.length === 0 ? (
        <div className="px-4 py-10 text-center">
          <Layers className="size-8 text-muted-foreground/20 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">
            {showFavs
              ? "No favorite templates yet. Tap ☆ to add some."
              : "No templates found. Try a different search or category."}
          </p>
        </div>
      ) : null}
    </AppShell>
  );
}
