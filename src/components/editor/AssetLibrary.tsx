import { useState } from "react";
import { Search, Star, Download, Music, Type, Image, Film, Layers, Sparkles, ChevronDown, ChevronRight, Grid3X3, List, Heart, Clock } from "lucide-react";

type AssetCategory = "fonts" | "stickers" | "sfx" | "music" | "transitions" | "effects" | "overlays" | "frames" | "backgrounds" | "luts" | "presets";

interface Asset { id: string; name: string; category: AssetCategory; thumbnail?: string; duration?: string; favorite: boolean; tags: string[]; premium: boolean; }

const CATEGORY_CONFIG: { id: AssetCategory; label: string; icon: typeof Music }[] = [
  { id: "fonts", label: "Fonts", icon: Type },
  { id: "stickers", label: "Stickers", icon: Image },
  { id: "sfx", label: "SFX", icon: Music },
  { id: "music", label: "Music", icon: Music },
  { id: "transitions", label: "Transitions", icon: Film },
  { id: "effects", label: "Effects", icon: Sparkles },
  { id: "overlays", label: "Overlays", icon: Layers },
  { id: "frames", label: "Frames", icon: Image },
  { id: "backgrounds", label: "BGs", icon: Image },
  { id: "luts", label: "LUTs", icon: Layers },
  { id: "presets", label: "Presets", icon: Sparkles },
];

const SAMPLE_ASSETS: Asset[] = [
  // Fonts
  { id: "f1", name: "Bebas Neue", category: "fonts", favorite: false, tags: ["bold", "display", "cinematic"], premium: false },
  { id: "f2", name: "Montserrat", category: "fonts", favorite: true, tags: ["clean", "modern", "sans"], premium: false },
  { id: "f3", name: "Playfair Display", category: "fonts", favorite: false, tags: ["serif", "elegant", "luxury"], premium: true },
  { id: "f4", name: "Space Grotesk", category: "fonts", favorite: false, tags: ["tech", "modern", "geometric"], premium: false },
  { id: "f5", name: "Oswald", category: "fonts", favorite: false, tags: ["condensed", "bold", "impact"], premium: false },
  // Stickers
  { id: "st1", name: "Fire Emoji Pack", category: "stickers", favorite: false, tags: ["fire", "emoji", "animated"], premium: false },
  { id: "st2", name: "Subscribe Button", category: "stickers", favorite: true, tags: ["subscribe", "youtube", "animated"], premium: false },
  { id: "st3", name: "Neon Arrows", category: "stickers", favorite: false, tags: ["arrow", "neon", "animated"], premium: true },
  // SFX
  { id: "sfx1", name: "Whoosh Impact", category: "sfx", duration: "0.8s", favorite: false, tags: ["whoosh", "impact", "transition"], premium: false },
  { id: "sfx2", name: "Notification Pop", category: "sfx", duration: "0.3s", favorite: false, tags: ["notification", "pop", "ui"], premium: false },
  { id: "sfx3", name: "Epic Boom", category: "sfx", duration: "2.1s", favorite: true, tags: ["boom", "epic", "cinematic"], premium: true },
  // Music
  { id: "m1", name: "Lo-Fi Dreams", category: "music", duration: "2:30", favorite: false, tags: ["lofi", "chill", "ambient"], premium: false },
  { id: "m2", name: "Epic Cinematic", category: "music", duration: "3:45", favorite: false, tags: ["epic", "cinematic", "orchestral"], premium: true },
  { id: "m3", name: "Upbeat Pop", category: "music", duration: "2:15", favorite: true, tags: ["pop", "upbeat", "energetic"], premium: false },
  // Transitions
  { id: "tr1", name: "Smooth Zoom", category: "transitions", duration: "0.5s", favorite: false, tags: ["zoom", "smooth"], premium: false },
  { id: "tr2", name: "Glitch Wipe", category: "transitions", duration: "0.8s", favorite: false, tags: ["glitch", "wipe"], premium: true },
  // Effects
  { id: "fx1", name: "Film Grain Pro", category: "effects", favorite: false, tags: ["grain", "film", "vintage"], premium: true },
  { id: "fx2", name: "Light Leak Pack", category: "effects", favorite: true, tags: ["light", "leak", "cinematic"], premium: false },
  // Overlays
  { id: "ov1", name: "Dust Particles", category: "overlays", favorite: false, tags: ["dust", "particles", "atmospheric"], premium: false },
  { id: "ov2", name: "Film Border", category: "overlays", favorite: false, tags: ["film", "border", "vintage"], premium: false },
  // Frames
  { id: "fr1", name: "Polaroid Frame", category: "frames", favorite: false, tags: ["polaroid", "photo"], premium: false },
  // Backgrounds
  { id: "bg1", name: "Gradient Sunset", category: "backgrounds", favorite: true, tags: ["gradient", "sunset", "warm"], premium: false },
  { id: "bg2", name: "Abstract Mesh", category: "backgrounds", favorite: false, tags: ["abstract", "mesh", "modern"], premium: true },
  // LUTs
  { id: "lut1", name: "Cinematic Teal & Orange", category: "luts", favorite: false, tags: ["cinematic", "teal", "orange"], premium: true },
  { id: "lut2", name: "Vintage Film", category: "luts", favorite: false, tags: ["vintage", "film", "warm"], premium: false },
  // Presets
  { id: "p1", name: "Moody Dark", category: "presets", favorite: false, tags: ["moody", "dark", "cinematic"], premium: false },
  { id: "p2", name: "Bright Clean", category: "presets", favorite: true, tags: ["bright", "clean", "modern"], premium: false },
];

export function AssetLibrary({ onClose }: { onClose: () => void }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<AssetCategory | "all">("all");
  const [showFavorites, setShowFavorites] = useState(false);
  const [assets, setAssets] = useState(SAMPLE_ASSETS);
  const [view, setView] = useState<"grid" | "list">("grid");

  const filtered = assets.filter((a) => {
    const matchCategory = category === "all" || a.category === category;
    const matchSearch = !search || a.name.toLowerCase().includes(search.toLowerCase()) || a.tags.some((t) => t.includes(search.toLowerCase()));
    const matchFav = !showFavorites || a.favorite;
    return matchCategory && matchSearch && matchFav;
  });

  const toggleFavorite = (id: string) => {
    setAssets((prev) => prev.map((a) => a.id === id ? { ...a, favorite: !a.favorite } : a));
  };

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden">
      {/* Search */}
      <div className="px-4 pt-3 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex-1 relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3 text-muted-foreground/40" />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search assets..."
              className="w-full rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 pl-8 pr-3 py-2 text-[11px] text-foreground/70 placeholder:text-muted-foreground/30 focus:outline-none focus:border-gold/30" />
          </div>
          <button type="button" onClick={() => setShowFavorites(!showFavorites)}
            className={`rounded-xl p-2 border transition-all ${showFavorites ? "border-gold/20 bg-gold/10 text-gold" : "border-border/15 text-muted-foreground/40 hover:text-foreground/60"}`}>
            <Heart className={`size-3.5 ${showFavorites ? "fill-gold" : ""}`} />
          </button>
          <button type="button" onClick={() => setView(view === "grid" ? "list" : "grid")}
            className="rounded-xl border border-border/15 p-2 text-muted-foreground/40 hover:text-foreground/60 transition-all">
            {view === "grid" ? <List className="size-3.5" /> : <Grid3X3 className="size-3.5" />}
          </button>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="no-scrollbar flex gap-1 overflow-x-auto px-4 py-2 shrink-0">
        <button type="button" onClick={() => setCategory("all")}
          className={`shrink-0 rounded-lg px-2.5 py-1 text-[9px] font-bold transition-all border ${category === "all" ? "border-gold/30 bg-gold/10 text-gold" : "border-border/15 text-muted-foreground/40 hover:text-foreground/60"}`}>
          All
        </button>
        {CATEGORY_CONFIG.map((cat) => (
          <button key={cat.id} type="button" onClick={() => setCategory(cat.id)}
            className={`shrink-0 rounded-lg px-2.5 py-1 text-[9px] font-bold transition-all border flex items-center gap-1 ${category === cat.id ? "border-gold/30 bg-gold/10 text-gold" : "border-border/15 text-muted-foreground/40 hover:text-foreground/60"}`}>
            <cat.icon className="size-2.5" />{cat.label}
          </button>
        ))}
      </div>

      {/* Assets Grid/List */}
      <div className="flex-1 overflow-y-auto px-4 pb-3">
        {view === "grid" ? (
          <div className="grid grid-cols-3 gap-1.5">
            {filtered.map((asset) => {
              const catConfig = CATEGORY_CONFIG.find((c) => c.id === asset.category);
              return (
                <div key={asset.id} className="group rounded-xl border border-border/15 bg-[oklch(0.10_0.01_265)] overflow-hidden hover:border-border/30 transition-all">
                  <div className="h-14 bg-gradient-to-br from-[oklch(0.15_0.03_260)] to-[oklch(0.12_0.02_280)] flex items-center justify-center relative">
                    {catConfig && <catConfig.icon className="size-4 text-muted-foreground/20" />}
                    <button type="button" onClick={() => toggleFavorite(asset.id)}
                      className="absolute top-1 right-1 p-0.5 rounded bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Star className={`size-2.5 ${asset.favorite ? "fill-gold text-gold" : "text-white/40"}`} />
                    </button>
                    {asset.premium && (
                      <span className="absolute top-1 left-1 text-[6px] font-bold bg-gold/20 text-gold/80 px-1 rounded">PRO</span>
                    )}
                  </div>
                  <div className="p-1.5">
                    <span className="text-[8px] font-bold text-foreground/70 block truncate">{asset.name}</span>
                    {asset.duration && <span className="text-[7px] text-muted-foreground/30">{asset.duration}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-1">
            {filtered.map((asset) => {
              const catConfig = CATEGORY_CONFIG.find((c) => c.id === asset.category);
              return (
                <div key={asset.id} className="flex items-center gap-2.5 rounded-xl bg-[oklch(0.10_0.01_265)] border border-border/10 px-3 py-2 hover:bg-[oklch(0.13_0.01_265)] transition-all">
                  <div className="size-8 rounded-lg bg-gradient-to-br from-[oklch(0.15_0.03_260)] to-[oklch(0.12_0.02_280)] flex items-center justify-center shrink-0">
                    {catConfig && <catConfig.icon className="size-3.5 text-muted-foreground/30" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] font-bold text-foreground/70 block truncate">{asset.name}</span>
                    <span className="text-[8px] text-muted-foreground/30">{catConfig?.label}{asset.duration ? ` · ${asset.duration}` : ""}</span>
                  </div>
                  {asset.premium && <span className="text-[7px] font-bold text-gold/60">PRO</span>}
                  <button type="button" onClick={() => toggleFavorite(asset.id)}>
                    <Star className={`size-3 ${asset.favorite ? "fill-gold text-gold" : "text-muted-foreground/20"}`} />
                  </button>
                  <button type="button" className="rounded-lg bg-gold/10 border border-gold/15 px-2 py-1 text-[8px] font-bold text-gold hover:bg-gold/20 transition-all">
                    Use
                  </button>
                </div>
              );
            })}
          </div>
        )}
        {filtered.length === 0 && (
          <div className="text-center py-8">
            <Search className="size-8 text-muted-foreground/20 mx-auto mb-2" />
            <p className="text-[11px] text-muted-foreground/40">No assets found</p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="mt-auto border-t border-border/20 px-4 py-2.5 bg-[oklch(0.08_0.01_265)] shrink-0">
        <div className="flex items-center justify-between">
          <span className="text-[9px] text-muted-foreground/40">{filtered.length} assets</span>
          <button type="button" onClick={onClose} className="rounded-xl bg-gold/10 border border-gold/20 px-3 py-1.5 text-[10px] font-bold text-gold hover:bg-gold/20 transition-all">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
