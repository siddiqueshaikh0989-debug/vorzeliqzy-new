import { useState } from "react";
import {
  Type, Upload, Search, Star, Folder, Trash2, Plus, Download,
  ChevronDown, ChevronRight, Check, Copy,
} from "lucide-react";

interface FontItem {
  id: string;
  name: string;
  family: string;
  style: string;
  date: string;
  favorite: boolean;
  sample: string;
}

const sampleFonts: FontItem[] = [
  { id: "f1", name: "Inter", family: "Inter", style: "Regular", date: "System", favorite: true, sample: "Aa Bb Cc" },
  { id: "f2", name: "Space Grotesk", family: "Space Grotesk", style: "Bold", date: "System", favorite: false, sample: "Aa Bb Cc" },
  { id: "f3", name: "Playfair Display", family: "Playfair Display", style: "Regular", date: "Imported", favorite: true, sample: "Aa Bb Cc" },
  { id: "f4", name: "Montserrat", family: "Montserrat", style: "Medium", date: "Imported", favorite: false, sample: "Aa Bb Cc" },
  { id: "f5", name: "Bebas Neue", family: "Bebas Neue", style: "Regular", date: "Imported", favorite: false, sample: "Aa Bb Cc" },
  { id: "f6", name: "Oswald", family: "Oswald", style: "SemiBold", date: "Imported", favorite: true, sample: "Aa Bb Cc" },
];

export function FontManager({ onClose }: { onClose: () => void }) {
  const [fonts, setFonts] = useState(sampleFonts);
  const [search, setSearch] = useState("");
  const [showFav, setShowFav] = useState(false);
  const [selectedFont, setSelectedFont] = useState<string | null>(null);

  const filtered = fonts.filter((f) => {
    if (search && !f.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (showFav && !f.favorite) return false;
    return true;
  });

  return (
    <div className="pb-6">
      {/* Import */}
      <div className="px-4 mb-3">
        <button type="button" className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-gold/30 bg-gold/[0.04] px-3 py-3 text-[10px] font-bold text-gold/70 hover:bg-gold/[0.08] active:scale-95 transition-all">
          <Upload className="size-3.5" /> Import Font (TTF, OTF, WOFF2)
        </button>
      </div>

      {/* Search & Filter */}
      <div className="px-4 mb-3 flex gap-2">
        <div className="flex-1 flex items-center gap-1.5 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-2.5 py-1.5 focus-within:border-gold/30 transition-colors">
          <Search className="size-3 text-muted-foreground/40" />
          <input type="text" placeholder="Search fonts..." value={search} onChange={(e) => setSearch(e.target.value)}
            className="flex-1 bg-transparent text-[10px] text-foreground/70 placeholder:text-muted-foreground/30 outline-none" />
        </div>
        <button type="button" onClick={() => setShowFav(!showFav)} className={`rounded-lg p-2 transition-all ${showFav ? "text-gold bg-gold/10" : "text-muted-foreground/40"}`}>
          <Star className={`size-3.5 ${showFav ? "fill-gold" : ""}`} />
        </button>
      </div>

      {/* Font List */}
      <div className="px-4 space-y-1.5">
        {filtered.map((font) => (
          <div key={font.id} onClick={() => setSelectedFont(selectedFont === font.id ? null : font.id)}
            className={`rounded-xl border p-3 cursor-pointer transition-all ${selectedFont === font.id ? "border-gold/40 bg-gold/[0.04]" : "border-border/15 hover:bg-[oklch(0.11_0.01_265)]"}`}>
            <div className="flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold text-foreground/70" style={{ fontFamily: font.family }}>{font.name}</p>
                <p className="text-[8px] text-muted-foreground/40">{font.style} · {font.date}</p>
              </div>
              {font.favorite && <Star className="size-2.5 text-gold fill-gold shrink-0" />}
              <button type="button" className="rounded-lg p-1.5 text-muted-foreground/30 hover:text-foreground active:scale-90 transition-all"><Copy className="size-3" /></button>
              <button type="button" className="rounded-lg p-1.5 text-muted-foreground/30 hover:text-red-400 active:scale-90 transition-all"><Trash2 className="size-3" /></button>
            </div>
            <p className="mt-2 text-lg text-foreground/50" style={{ fontFamily: font.family }}>{font.sample}</p>
          </div>
        ))}
      </div>

      <p className="text-[8px] text-center text-muted-foreground/30 mt-4">Supported formats: TTF, OTF, WOFF, WOFF2</p>
    </div>
  );
}
