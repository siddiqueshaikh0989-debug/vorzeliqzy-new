import { useState, useMemo } from "react";
import {
  Film, Image, Music, Mic2, Type, Search, Folder, Star, Clock,
  Trash2, MoreHorizontal, Grid3X3, List, Upload, Play, Pause,
  Volume2, ChevronDown, ChevronRight, Tag, Filter, SortAsc, Eye,
  Download, Copy, Plus, Shapes, Sparkles, LayoutTemplate, BookOpen,
  Hash, Layers,
} from "lucide-react";

/* ─── Types ─── */

interface MediaItem {
  id: string;
  name: string;
  type: "video" | "image" | "audio" | "voice" | "graphic" | "preset" | "effect" | "font" | "sticker" | "template";
  duration?: string;
  size?: string;
  date: string;
  favorite: boolean;
  thumbnail: string;
  tags: string[];
}

/* ─── Sample Data ─── */

const mediaItems: MediaItem[] = [
  { id: "m1", name: "market_01.mp4", type: "video", duration: "8.4s", size: "24 MB", date: "Today", favorite: true, thumbnail: "linear-gradient(135deg, oklch(0.3 0.08 260), oklch(0.2 0.06 280))", tags: ["vlog", "market"] },
  { id: "m2", name: "market_02.mp4", type: "video", duration: "5.7s", size: "18 MB", date: "Today", favorite: false, thumbnail: "linear-gradient(135deg, oklch(0.3 0.06 140), oklch(0.2 0.05 160))", tags: ["vlog"] },
  { id: "m3", name: "stall_04.mp4", type: "video", duration: "6.6s", size: "21 MB", date: "Today", favorite: false, thumbnail: "linear-gradient(135deg, oklch(0.3 0.07 47), oklch(0.2 0.05 60))", tags: ["vlog", "food"] },
  { id: "m4", name: "portrait.jpg", type: "image", size: "4.2 MB", date: "Yesterday", favorite: true, thumbnail: "linear-gradient(135deg, oklch(0.35 0.08 320), oklch(0.25 0.06 340))", tags: ["photo"] },
  { id: "m5", name: "lofi_bed.wav", type: "audio", duration: "20.2s", size: "3.1 MB", date: "Yesterday", favorite: true, thumbnail: "linear-gradient(135deg, oklch(0.25 0.06 140), oklch(0.18 0.04 160))", tags: ["music", "lofi"] },
  { id: "m6", name: "vocal_stem.wav", type: "audio", duration: "14.1s", size: "2.2 MB", date: "2 days ago", favorite: false, thumbnail: "linear-gradient(135deg, oklch(0.25 0.05 120), oklch(0.18 0.04 140))", tags: ["voice", "vocal"] },
  { id: "m7", name: "logo_overlay.png", type: "graphic", size: "1.1 MB", date: "3 days ago", favorite: false, thumbnail: "linear-gradient(135deg, oklch(0.3 0.04 290), oklch(0.2 0.03 310))", tags: ["logo", "overlay"] },
  { id: "m8", name: "sfx_whoosh.wav", type: "audio", duration: "0.8s", size: "0.2 MB", date: "1 week ago", favorite: false, thumbnail: "linear-gradient(135deg, oklch(0.25 0.05 100), oklch(0.18 0.04 120))", tags: ["sfx", "whoosh"] },
  { id: "m9", name: "Brand Font", type: "font", date: "2 weeks ago", favorite: true, thumbnail: "linear-gradient(135deg, oklch(0.3 0.03 260), oklch(0.2 0.02 280))", tags: ["brand"] },
  { id: "m10", name: "Cinematic LUT", type: "preset", date: "2 weeks ago", favorite: false, thumbnail: "linear-gradient(135deg, oklch(0.3 0.06 47), oklch(0.2 0.04 60))", tags: ["color", "lut"] },
  { id: "m11", name: "Intro Template", type: "template", date: "1 month ago", favorite: true, thumbnail: "linear-gradient(135deg, oklch(0.3 0.07 260), oklch(0.2 0.05 280))", tags: ["intro"] },
  { id: "m12", name: "Bounce Emoji", type: "sticker", date: "1 month ago", favorite: false, thumbnail: "linear-gradient(135deg, oklch(0.35 0.08 47), oklch(0.25 0.06 60))", tags: ["emoji", "bounce"] },
];

/* ─── Category definitions ─── */

const categories = [
  { id: "all", label: "All", icon: Layers, types: ["video", "image", "audio", "voice", "graphic", "preset", "effect", "font", "sticker", "template"] as const },
  { id: "videos", label: "Videos", icon: Film, types: ["video"] as const },
  { id: "photos", label: "Photos", icon: Image, types: ["image"] as const },
  { id: "audio", label: "Audio", icon: Music, types: ["audio", "voice"] as const },
  { id: "graphics", label: "Graphics", icon: Shapes, types: ["graphic", "sticker"] as const },
  { id: "templates", label: "Templates", icon: LayoutTemplate, types: ["template", "preset", "effect"] as const },
  { id: "fonts", label: "Fonts", icon: BookOpen, types: ["font"] as const },
  { id: "presets", label: "Presets", icon: Sparkles, types: ["preset", "effect"] as const },
];

const typeIcons: Record<string, typeof Film> = {
  video: Film, image: Image, audio: Music, voice: Mic2, graphic: Shapes,
  preset: Sparkles, effect: Sparkles, font: BookOpen, sticker: Shapes, template: LayoutTemplate,
};

const typeColors: Record<string, string> = {
  video: "text-purple-400", image: "text-cyan-400", audio: "text-lime", voice: "text-teal",
  graphic: "text-pink-400", preset: "text-gold", effect: "text-gold", font: "text-foreground/50",
  sticker: "text-orange-400", template: "text-blue-400",
};

/* ═══════════════════════════════════════════════════════════════ */
/* ─── Main Panel ─── */
/* ═══════════════════════════════════════════════════════════════ */

export function MediaBin({ onClose }: { onClose: () => void }) {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortBy, setSortBy] = useState<"name" | "date" | "type">("date");
  const [filterFavorites, setFilterFavorites] = useState(false);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);

  const currentCategory = categories.find((c) => c.id === selectedCategory)!;

  const filteredItems = useMemo(() => {
    const allowedTypes: string[] = [...currentCategory.types];
    let items = mediaItems.filter((item) => allowedTypes.includes(item.type));
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter((item) => item.name.toLowerCase().includes(q) || item.tags.some((t) => t.includes(q)));
    }
    if (filterFavorites) items = items.filter((item) => item.favorite);
    items.sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "type") return a.type.localeCompare(b.type);
      return 0; // date = default order
    });
    return items;
  }, [currentCategory, search, sortBy, filterFavorites]);

  return (
    <div className="flex flex-col h-full bg-[oklch(0.09_0.01_265)]">
      {/* Header */}
      <div className="px-3 pt-3 pb-2 border-b border-border/30 shrink-0">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <Layers className="size-3.5 text-gold/60" />
            <span className="text-[11px] font-bold text-foreground/70">Media Bin</span>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setFilterFavorites(!filterFavorites)}
              className={`rounded-lg p-1.5 transition-all ${filterFavorites ? "text-gold bg-gold/10" : "text-muted-foreground/40 hover:text-foreground/60"}`}>
              <Star className="size-3" />
            </button>
            <button type="button" onClick={() => setViewMode("grid")} className={`rounded-lg p-1.5 transition-all ${viewMode === "grid" ? "text-gold" : "text-muted-foreground/40"}`}>
              <Grid3X3 className="size-3" />
            </button>
            <button type="button" onClick={() => setViewMode("list")} className={`rounded-lg p-1.5 transition-all ${viewMode === "list" ? "text-gold" : "text-muted-foreground/40"}`}>
              <List className="size-3" />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="flex items-center gap-1.5 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-2.5 py-1.5 focus-within:border-gold/30 transition-colors mb-2">
          <Search className="size-3 text-muted-foreground/40" />
          <input type="text" placeholder="Search media, tags..." value={search} onChange={(e) => setSearch(e.target.value)}
            className="flex-1 bg-transparent text-[10px] text-foreground/70 placeholder:text-muted-foreground/30 outline-none" />
          {search && <button type="button" onClick={() => setSearch("")} className="text-muted-foreground/40 hover:text-foreground/60 text-[9px]">✕</button>}
        </div>

        {/* Category tabs */}
        <div className="no-scrollbar flex gap-0.5 overflow-x-auto">
          {categories.map((cat) => {
            const CI = cat.icon;
            return (
              <button key={cat.id} type="button" onClick={() => setSelectedCategory(cat.id)}
                className={`flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[8px] font-bold transition-all ${selectedCategory === cat.id ? "bg-gold/10 text-gold border border-gold/20" : "text-muted-foreground/40 hover:text-foreground/60 border border-transparent"}`}>
                <CI className="size-2.5" />
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-2">
        {/* Sort bar */}
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-[8px] text-muted-foreground/40">{filteredItems.length} items</span>
          <div className="flex items-center gap-1">
            {(["date", "name", "type"] as const).map((s) => (
              <button key={s} type="button" onClick={() => setSortBy(s)}
                className={`text-[7px] font-bold px-1.5 py-0.5 rounded transition-all ${sortBy === s ? "text-gold" : "text-muted-foreground/30"}`}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {viewMode === "grid" ? (
          <div className="grid grid-cols-3 gap-1.5">
            {filteredItems.map((item) => {
              const TI = typeIcons[item.type] || Film;
              return (
                <button key={item.id} type="button" onClick={() => setSelectedItem(selectedItem === item.id ? null : item.id)}
                  className={`rounded-xl border overflow-hidden transition-all ${selectedItem === item.id ? "border-gold/40 ring-1 ring-gold/20" : "border-border/15 hover:border-border/30"}`}>
                  <div className="aspect-square relative" style={{ background: item.thumbnail }}>
                    <div className="absolute inset-0 bg-black/0 hover:bg-black/20 transition-all flex items-center justify-center opacity-0 hover:opacity-100">
                      <Play className="size-5 text-white/80" />
                    </div>
                    {item.favorite && <Star className="absolute top-1 right-1 size-2.5 text-gold fill-gold" />}
                    {item.duration && <span className="absolute bottom-1 right-1 text-[6px] font-bold bg-black/60 text-white/70 px-1 py-0.5 rounded">{item.duration}</span>}
                    <div className={`absolute top-1 left-1 ${typeColors[item.type]}`}>
                      <TI className="size-2.5" />
                    </div>
                  </div>
                  <div className="p-1.5">
                    <p className="text-[7px] font-medium text-foreground/60 truncate">{item.name}</p>
                    <p className="text-[6px] text-muted-foreground/30">{item.size || item.type}</p>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-0.5">
            {filteredItems.map((item) => {
              const TI = typeIcons[item.type] || Film;
              return (
                <button key={item.id} type="button" onClick={() => setSelectedItem(selectedItem === item.id ? null : item.id)}
                  className={`flex items-center gap-2.5 w-full rounded-xl px-2.5 py-2 transition-all ${selectedItem === item.id ? "bg-gold/5 border border-gold/20" : "hover:bg-[oklch(0.11_0.01_265)] border border-transparent"}`}>
                  <div className="w-10 h-7 rounded-lg shrink-0" style={{ background: item.thumbnail }} />
                  <div className="flex-1 min-w-0 text-left">
                    <p className="text-[9px] font-medium text-foreground/60 truncate">{item.name}</p>
                    <p className="text-[7px] text-muted-foreground/30">
                      {item.duration ? `${item.duration} · ` : ""}{item.size || item.type} · {item.date}
                    </p>
                  </div>
                  {item.favorite && <Star className="size-2.5 text-gold fill-gold shrink-0" />}
                  <TI className={`size-3 ${typeColors[item.type]} shrink-0`} />
                </button>
              );
            })}
          </div>
        )}

        {filteredItems.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Search className="size-6 text-muted-foreground/15 mb-2" />
            <p className="text-[10px] text-muted-foreground/30">No media found</p>
          </div>
        )}
      </div>

      {/* Selected item details */}
      {selectedItem && (() => {
        const item = mediaItems.find((m) => m.id === selectedItem);
        if (!item) return null;
        return (
          <div className="px-3 py-2 border-t border-border/20 bg-[oklch(0.10_0.01_265)] space-y-2 shrink-0">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold text-foreground/70 truncate">{item.name}</p>
              <button type="button" onClick={() => setSelectedItem(null)} className="text-muted-foreground/30 hover:text-foreground text-[9px]">✕</button>
            </div>
            {/* Metadata */}
            <div className="grid grid-cols-3 gap-1.5">
              <div className="rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/15 px-2 py-1.5">
                <span className="text-[7px] text-muted-foreground/30 block">Type</span>
                <span className="text-[8px] font-bold text-foreground/60 capitalize">{item.type}</span>
              </div>
              <div className="rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/15 px-2 py-1.5">
                <span className="text-[7px] text-muted-foreground/30 block">Size</span>
                <span className="text-[8px] font-bold text-foreground/60">{item.size || "—"}</span>
              </div>
              <div className="rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/15 px-2 py-1.5">
                <span className="text-[7px] text-muted-foreground/30 block">Duration</span>
                <span className="text-[8px] font-bold text-foreground/60">{item.duration || "—"}</span>
              </div>
            </div>
            {/* Actions */}
            <div className="flex gap-1">
              <button type="button" className="flex-1 rounded-lg border border-border/20 bg-[oklch(0.13_0.01_265)] px-2 py-1.5 text-[7px] font-bold text-muted-foreground/50 hover:bg-[oklch(0.16_0.01_265)] transition-all">
                Generate Proxy
              </button>
              <button type="button" className="flex-1 rounded-lg border border-border/20 bg-[oklch(0.13_0.01_265)] px-2 py-1.5 text-[7px] font-bold text-muted-foreground/50 hover:bg-[oklch(0.16_0.01_265)] transition-all">
                Relink File
              </button>
              <button type="button" className="flex-1 rounded-lg border border-border/20 bg-[oklch(0.13_0.01_265)] px-2 py-1.5 text-[7px] font-bold text-muted-foreground/50 hover:bg-[oklch(0.16_0.01_265)] transition-all">
                Find Duplicates
              </button>
            </div>
          </div>
        );
      })()}

      {/* Import button */}
      <div className="px-3 py-2 border-t border-border/30 shrink-0">
        <button type="button" className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-gold/15 to-primary/10 border border-gold/20 px-3 py-2.5 text-[10px] font-bold text-gold/80 hover:from-gold/25 hover:to-primary/15 active:scale-[0.98] transition-all">
          <Upload className="size-3.5" />
          Import Media
        </button>
      </div>
    </div>
  );
}
