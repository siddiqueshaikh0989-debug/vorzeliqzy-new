import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  FolderOpen,
  Search,
  Star,
  Clock,
  Film,
  Image,
  Music4,
  Type,
  Wand2,
  Layers,
  Plus,
  Grid2x2,
  List,
  SlidersHorizontal,
} from "lucide-react";
import { AppShell, ScreenHeader, FreeBadge } from "@/components/AppShell";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { usePremiumGate } from "@/components/premium/usePremiumGate";

export const Route = createFileRoute("/assets")({
  head: () => ({
    meta: [
      { title: "Asset Library — Media, Music, Fonts & Presets | Vorzeliqzy" },
      { name: "description", content: "Organize videos, photos, audio, music, SFX, fonts, presets, templates and brand assets in one place." },
    ],
  }),
  component: AssetLibraryScreen,
});

type AssetTab = "all" | "videos" | "photos" | "audio" | "music" | "sfx" | "fonts" | "presets" | "templates" | "brand";

type Asset = {
  id: string;
  name: string;
  type: AssetTab;
  size: string;
  date: string;
  favorite: boolean;
};

const mockAssets: Asset[] = [
  { id: "a1", name: "market_01.mp4", type: "videos", size: "42 MB", date: "Today", favorite: true },
  { id: "a2", name: "interview_raw.mov", type: "videos", size: "128 MB", date: "Yesterday", favorite: false },
  { id: "a3", name: "city_skyline.jpg", type: "photos", size: "3.2 MB", date: "2 days ago", favorite: true },
  { id: "a4", name: "lofi_bed.wav", type: "audio", size: "8.4 MB", date: "1 week ago", favorite: false },
  { id: "a5", name: "funk_groove.mp3", type: "music", size: "4.1 MB", date: "3 days ago", favorite: true },
  { id: "a6", name: "whoosh_deep.wav", type: "sfx", size: "0.2 MB", date: "1 week ago", favorite: false },
  { id: "a7", name: "SpaceGrotesk-Bold.ttf", type: "fonts", size: "48 KB", date: "2 weeks ago", favorite: false },
  { id: "a8", name: "Cinematic Grade", type: "presets", size: "—", date: "1 week ago", favorite: true },
  { id: "a9", name: "Gaming Intro", type: "templates", size: "—", date: "3 days ago", favorite: false },
  { id: "a10", name: "Brand Logo.png", type: "brand", size: "1.2 MB", date: "1 month ago", favorite: true },
];

const tabs: { key: AssetTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "videos", label: "Videos" },
  { key: "photos", label: "Photos" },
  { key: "audio", label: "Audio" },
  { key: "music", label: "Music" },
  { key: "sfx", label: "SFX" },
  { key: "fonts", label: "Fonts" },
  { key: "presets", label: "Presets" },
  { key: "templates", label: "Templates" },
  { key: "brand", label: "Brand" },
];

const typeIcons: Record<AssetTab, typeof Film> = {
  all: Layers,
  videos: Film,
  photos: Image,
  audio: Music4,
  music: Music4,
  sfx: Music4,
  fonts: Type,
  presets: Wand2,
  templates: Layers,
  brand: Star,
};

function AssetLibraryScreen() {
  const [tab, setTab] = useState<AssetTab>("all");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"grid" | "list">("list");
  const [favorites, setFavorites] = useState<Set<string>>(
    new Set(mockAssets.filter((a) => a.favorite).map((a) => a.id))
  );
  const { gate, sheet } = usePremiumGate();

  const filtered = mockAssets.filter((a) => {
    if (tab !== "all" && a.type !== tab) return false;
    if (query && !a.name.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  const toggleFav = (id: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  return (
    <AppShell>
      <ScreenHeader
        title="Asset Library"
        subtitle="All your media, organized"
        action={<FolderOpen className="mt-2 size-5 text-teal" aria-hidden />}
      />

      <div className="px-4">
        <div className="flex items-center gap-2">
          <label className="flex flex-1 items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2.5">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search assets…" className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          </label>
          <button type="button" onClick={() => setView(view === "list" ? "grid" : "list")} className="grid size-10 place-items-center rounded-xl border border-border bg-surface">
            {view === "list" ? <Grid2x2 className="size-4" /> : <List className="size-4" />}
          </button>
        </div>
      </div>

      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4 pb-3">
        {tabs.map((t) => (
          <button key={t.key} type="button" onClick={() => setTab(t.key)} className={tab === t.key ? "bg-forge shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold text-primary-foreground" : "shrink-0 rounded-full border border-border bg-surface px-3 py-1.5 text-[11px] font-medium text-muted-foreground"}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="px-4 mb-3 flex items-center justify-between">
        <span className="text-[11px] text-muted-foreground">{filtered.length} assets</span>
        <button type="button" className="flex items-center gap-1 text-[11px] text-primary"><SlidersHorizontal className="size-3" /> Filter</button>
      </div>

      <div className="px-4 space-y-2">
        {filtered.map((asset) => {
          const Icon = typeIcons[asset.type];
          return (
            <div key={asset.id} className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-raised">
                <Icon className="size-4 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{asset.name}</p>
                <p className="text-[11px] text-muted-foreground">{asset.size} · {asset.date}</p>
              </div>
              <button type="button" onClick={() => toggleFav(asset.id)} className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-raised">
                <Star className={`size-4 ${favorites.has(asset.id) ? "fill-current text-primary" : "text-muted-foreground"}`} />
              </button>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">No assets match this filter.</p>
        )}
      </div>

      {gate("premium", { name: "Advanced Asset Library", detail: "Search, filter, create collections and organize assets with favorites and recently used." }) && null}
      {sheet}
    </AppShell>
  );
}
