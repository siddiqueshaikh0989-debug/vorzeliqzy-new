import { useState } from "react";
import { Sparkles, Save, Trash2, Star, ChevronDown, ChevronRight, Copy, Plus, Search, Tag, Download, Upload, FileText, Layout, Folder } from "lucide-react";

function Section({ title, icon: Icon, defaultOpen = true, children }: { title: string; icon: typeof Sparkles; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-1.5 px-3 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors">
        {open ? <ChevronDown className="size-3 text-gold/50" /> : <ChevronRight className="size-3 text-muted-foreground/50" />}
        <Icon className="size-3 text-muted-foreground/40" />
        <span className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50">{title}</span>
      </button>
      {open && <div className="px-3 pb-3 space-y-2.5">{children}</div>}
    </div>
  );
}

interface Preset {
  id: string; name: string; type: string; date: string; favorite: boolean;
}

const samplePresets: Preset[] = [
  { id: "p1", name: "Cinematic Warm", type: "color", date: "Today", favorite: true },
  { id: "p2", name: "Fade Glitch Combo", type: "effect", date: "Yesterday", favorite: false },
  { id: "p3", name: "Bold Title Style", type: "text", date: "3 days ago", favorite: true },
  { id: "p4", name: "Smooth Slide Transition", type: "transition", date: "1 week ago", favorite: false },
  { id: "p5", name: "Voice Clean Up", type: "audio", date: "1 week ago", favorite: false },
  { id: "p6", name: "Bounce + Scale In", type: "animation", date: "2 weeks ago", favorite: true },
  { id: "p7", name: "Color Grade Preset", type: "color", date: "2 weeks ago", favorite: false },
  { id: "p8", name: "Adjust All Stack", type: "adjustment", date: "1 month ago", favorite: false },
];

const typeIcons: Record<string, typeof Sparkles> = {
  color: Sparkles, effect: Sparkles, text: Sparkles, transition: Sparkles,
  audio: Sparkles, animation: Sparkles, adjustment: Sparkles,
};

const typeColors: Record<string, string> = {
  color: "text-gold", effect: "text-purple-400", text: "text-cyan-400",
  transition: "text-lime", audio: "text-teal", animation: "text-orange-400", adjustment: "text-pink-400",
};

export function PresetManager({ onClose }: { onClose: () => void }) {
  const [selectedType, setSelectedType] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [showFav, setShowFav] = useState(false);

  const types = ["all", "color", "effect", "text", "transition", "audio", "animation", "adjustment"];

  const filtered = samplePresets.filter((p) => {
    if (selectedType !== "all" && p.type !== selectedType) return false;
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (showFav && !p.favorite) return false;
    return true;
  });

  return (
    <div className="flex flex-col max-h-[70vh] overflow-y-auto">
      <Section title="Save Current" icon={Save}>
        <button type="button" className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gold/10 border border-gold/20 px-3 py-2.5 text-[9px] font-bold text-gold/70 hover:bg-gold/20 active:scale-95 transition-all">
          <Plus className="size-3" /> Save as Preset
        </button>
        <div className="grid grid-cols-3 gap-1.5">
          {["Color", "Effect", "Text", "Transition", "Audio", "Animation"].map((t) => (
            <button key={t} type="button" className="rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] p-2 text-center hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all">
              <span className="text-[8px] font-medium text-foreground/60">{t}</span>
            </button>
          ))}
        </div>
      </Section>

      {/* Filter & search */}
      <div className="px-3 py-2 border-b border-border/20 shrink-0">
        <div className="flex items-center gap-1.5 mb-2">
          <div className="flex-1 flex items-center gap-1.5 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-2.5 py-1.5">
            <Search className="size-3 text-muted-foreground/40" />
            <input type="text" placeholder="Search presets..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-transparent text-[10px] text-foreground/70 placeholder:text-muted-foreground/30 outline-none" />
          </div>
          <button type="button" onClick={() => setShowFav(!showFav)} className={`rounded-lg p-2 transition-all ${showFav ? "text-gold bg-gold/10" : "text-muted-foreground/40"}`}>
            <Star className={`size-3.5 ${showFav ? "fill-gold" : ""}`} />
          </button>
        </div>
        <div className="no-scrollbar flex gap-0.5 overflow-x-auto">
          {types.map((t) => (
            <button key={t} type="button" onClick={() => setSelectedType(t)}
              className={`shrink-0 rounded-lg px-2 py-1 text-[7px] font-bold capitalize transition-all ${selectedType === t ? "bg-gold/10 text-gold border border-gold/20" : "text-muted-foreground/40 border border-transparent"}`}>{t}</button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        <div className="space-y-1">
          {filtered.map((preset) => (
            <div key={preset.id} className="flex items-center gap-2.5 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/15 px-2.5 py-2 hover:bg-[oklch(0.15_0.01_265)] transition-colors">
              <Sparkles className={`size-3.5 shrink-0 ${typeColors[preset.type] || "text-muted-foreground/30"}`} />
              <div className="flex-1 min-w-0">
                <p className="text-[9px] font-bold text-foreground/60 truncate">{preset.name}</p>
                <p className="text-[7px] text-muted-foreground/30 capitalize">{preset.type} · {preset.date}</p>
              </div>
              {preset.favorite && <Star className="size-2.5 text-gold fill-gold shrink-0" />}
              <button type="button" className="rounded-lg p-1.5 text-muted-foreground/30 hover:text-foreground active:scale-90 transition-all"><Copy className="size-3" /></button>
              <button type="button" className="rounded-lg p-1.5 text-muted-foreground/30 hover:text-red-400 active:scale-90 transition-all"><Trash2 className="size-3" /></button>
            </div>
          ))}
        </div>
      </div>

      {/* Import/Export Presets */}
      <Section title="Import / Export" icon={Download} defaultOpen={false}>
        <div className="space-y-2">
          <button type="button" className="flex w-full items-center gap-2 rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] px-3 py-2.5 hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all">
            <Upload className="size-3 text-muted-foreground/40" />
            <div className="flex-1 text-left">
              <p className="text-[9px] font-bold text-foreground/60">Import Presets</p>
              <p className="text-[7px] text-muted-foreground/30">Import .vzp preset files</p>
            </div>
          </button>
          <button type="button" className="flex w-full items-center gap-2 rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] px-3 py-2.5 hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all">
            <Download className="size-3 text-muted-foreground/40" />
            <div className="flex-1 text-left">
              <p className="text-[9px] font-bold text-foreground/60">Export All Presets</p>
              <p className="text-[7px] text-muted-foreground/30">Save all presets as a backup file</p>
            </div>
          </button>
        </div>
      </Section>

      {/* Project Templates */}
      <Section title="Project Templates" icon={Layout} defaultOpen={false}>
        <div className="space-y-1.5">
          {[
            { id: "t1", name: "YouTube Vlog Template", desc: "16:9 · 3 tracks · Standard transitions", icon: FileText },
            { id: "t2", name: "TikTok / Reels Template", desc: "9:16 · 2 tracks · Quick cuts", icon: FileText },
            { id: "t3", name: "Cinematic Template", desc: "16:9 · 4 tracks · Color grade stack", icon: FileText },
            { id: "t4", name: "Tutorial Template", desc: "16:9 · 3 tracks · Text overlays", icon: FileText },
            { id: "t5", name: "Montage Template", desc: "9:16 · 2 tracks · Beat sync ready", icon: FileText },
          ].map((tpl) => (
            <div key={tpl.id} className="flex items-center gap-2.5 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/15 px-2.5 py-2 hover:bg-[oklch(0.15_0.01_265)] transition-colors">
              <tpl.icon className="size-3.5 text-gold/40 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-[9px] font-bold text-foreground/60 truncate">{tpl.name}</p>
                <p className="text-[7px] text-muted-foreground/30">{tpl.desc}</p>
              </div>
              <button type="button" className="rounded-lg bg-gold/10 px-2 py-1 text-[7px] font-bold text-gold/60 border border-gold/15 hover:bg-gold/20 active:scale-95 transition-all">Use</button>
            </div>
          ))}
          <button type="button" className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-border/25 px-3 py-2 text-[8px] text-muted-foreground/40 hover:border-gold/30 hover:text-gold/50 active:scale-95 transition-all">
            <Plus className="size-2.5" /> Save Current as Template
          </button>
        </div>
      </Section>
    </div>
  );
}
