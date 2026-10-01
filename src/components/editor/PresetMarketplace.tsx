import { useState } from "react";
import { Search, Star, Download, Trash2, Sparkles, TrendingUp, Clock, Crown, Check } from "lucide-react";

interface MarketplacePreset {
  id: string;
  name: string;
  author: string;
  category: string;
  rating: number;
  downloads: number;
  installed: boolean;
  featured?: boolean;
  trending?: boolean;
  preview: string;
}

const CATEGORIES = ["All", "Effects", "Transitions", "Color", "Animation", "Audio", "Text", "Templates"];

const PRESETS: MarketplacePreset[] = [
  { id: "m1", name: "Cinematic Pack", author: "Vorzeliqzy", category: "Color", rating: 4.9, downloads: 12400, installed: true, featured: true, preview: "linear-gradient(135deg, #1a1a2eaa, #008080aa)" },
  { id: "m2", name: "VHS Essentials", author: "Vorzeliqzy", category: "Effects", rating: 4.7, downloads: 8900, installed: true, preview: "linear-gradient(135deg, #33003388, #00333388)" },
  { id: "m3", name: "Smooth Transitions", author: "Vorzeliqzy", category: "Transitions", rating: 4.8, downloads: 15600, installed: false, featured: true, preview: "linear-gradient(135deg, #3b82f644, #8b5cf644)" },
  { id: "m4", name: "Beat Sync Pro", author: "Vorzeliqzy", category: "Audio", rating: 4.6, downloads: 6700, installed: false, trending: true, preview: "linear-gradient(135deg, #10b98144, #06b6d444)" },
  { id: "m5", name: "Kinetic Text", author: "Vorzeliqzy", category: "Text", rating: 4.5, downloads: 4200, installed: false, preview: "linear-gradient(135deg, #f59e0b44, #ef444444)" },
  { id: "m6", name: "Motion Graphics", author: "Vorzeliqzy", category: "Animation", rating: 4.8, downloads: 9100, installed: false, trending: true, preview: "linear-gradient(135deg, #ec489944, #8b5cf644)" },
  { id: "m7", name: "YouTube Starter", author: "Vorzeliqzy", category: "Templates", rating: 4.9, downloads: 22000, installed: true, featured: true, preview: "linear-gradient(135deg, #ff000044, #ff880044)" },
  { id: "m8", name: "Neon Glow Set", author: "Community", category: "Effects", rating: 4.4, downloads: 3400, installed: false, preview: "linear-gradient(135deg, #ff00ff44, #00ffff44)" },
];

export function PresetMarketplace({ onClose }: { onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<"browse" | "installed" | "my">("browse");
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [presets, setPresets] = useState(PRESETS);

  const toggleInstall = (id: string) => {
    setPresets((prev) => prev.map((p) => p.id === id ? { ...p, installed: !p.installed, downloads: p.installed ? p.downloads - 1 : p.downloads + 1 } : p));
  };

  const filtered = presets.filter((p) => {
    if (activeTab === "installed" && !p.installed) return false;
    if (activeTab === "my" && p.author !== "Vorzeliqzy") return false;
    if (category !== "All" && p.category !== category) return false;
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="flex flex-col max-h-[70vh] overflow-hidden">
      {/* Tabs */}
      <div className="flex gap-0.5 px-3 pt-3 pb-1">
        {(["browse", "installed", "my"] as const).map((tab) => (
          <button key={tab} type="button" onClick={() => setActiveTab(tab)}
            className={`flex-1 rounded-lg border px-2 py-1.5 text-[9px] font-bold transition-all ${activeTab === tab ? "border-gold/30 bg-gold/10 text-gold" : "border-border/15 text-muted-foreground/40"}`}>
            {tab === "browse" ? "Browse" : tab === "installed" ? "Installed" : "My Presets"}
          </button>
        ))}
      </div>

      {/* Search + Categories */}
      <div className="px-3 pb-2 space-y-1.5 shrink-0">
        <div className="flex items-center gap-1.5 rounded-xl bg-[oklch(0.10_0.01_265)] border border-border/20 px-2.5 py-1.5">
          <Search className="size-3 text-muted-foreground/30" />
          <input type="text" placeholder="Search presets..." value={search} onChange={(e) => setSearch(e.target.value)}
            className="flex-1 bg-transparent text-[10px] text-foreground/80 placeholder:text-muted-foreground/30 outline-none" />
        </div>
        <div className="no-scrollbar flex gap-1 overflow-x-auto">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" onClick={() => setCategory(c)}
              className={`shrink-0 rounded-full border px-2 py-0.5 text-[7px] font-bold transition-all ${category === c ? "border-gold/30 bg-gold/10 text-gold" : "border-border/15 text-muted-foreground/30"}`}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Presets grid */}
      <div className="flex-1 overflow-y-auto px-3 pb-3">
        <div className="grid grid-cols-2 gap-1.5">
          {filtered.map((p) => (
            <div key={p.id} className="rounded-xl border border-border/15 bg-[oklch(0.10_0.01_265)] overflow-hidden">
              <div className="w-full h-16 relative" style={{ background: p.preview }}>
                {p.featured && <span className="absolute top-1 left-1 rounded px-1 py-px bg-gold/20 text-[6px] font-bold text-gold border border-gold/30">Featured</span>}
                {p.trending && <span className="absolute top-1 left-1 rounded px-1 py-px bg-orange-500/20 text-[6px] font-bold text-orange-400 border border-orange-500/30"><TrendingUp className="size-2 inline mr-0.5" />Hot</span>}
              </div>
              <div className="p-2 space-y-1">
                <p className="text-[8px] font-bold text-foreground/70 truncate">{p.name}</p>
                <p className="text-[7px] text-muted-foreground/30">by {p.author}</p>
                <div className="flex items-center gap-1">
                  <Star className="size-2 text-gold fill-gold" />
                  <span className="text-[7px] text-foreground/50">{p.rating}</span>
                  <span className="text-[7px] text-muted-foreground/20">·</span>
                  <Download className="size-2 text-muted-foreground/30" />
                  <span className="text-[7px] text-muted-foreground/30">{(p.downloads / 1000).toFixed(1)}k</span>
                </div>
                <button type="button" onClick={() => toggleInstall(p.id)}
                  className={`w-full rounded-lg py-1 text-[8px] font-bold transition-all ${p.installed ? "bg-lime/10 border border-lime/20 text-lime" : "bg-gold/10 border border-gold/20 text-gold"}`}>
                  {p.installed ? <><Check className="size-2 inline mr-0.5" />Installed</> : <><Download className="size-2 inline mr-0.5" />Install</>}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
