import { useState } from "react";
import { Music4, Play, Pause, Search, Star, Clock, Heart, Zap, ChevronDown, ChevronRight } from "lucide-react";

function Section({ title, icon: Icon, defaultOpen = true, children }: { title: string; icon: typeof Music4; defaultOpen?: boolean; children: React.ReactNode }) {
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

interface Track {
  id: string; name: string; category: string; bpm: number; duration: string; favorite: boolean; tags: string[];
}

const musicTracks: Track[] = [
  { id: "m1", name: "Lo-Fi Dreams", category: "Ambient", bpm: 85, duration: "2:34", favorite: true, tags: ["chill", "lofi"] },
  { id: "m2", name: "Neon Pulse", category: "Electronic", bpm: 128, duration: "3:12", favorite: false, tags: ["edm", "synth"] },
  { id: "m3", name: "Acoustic Morning", category: "Cinematic", bpm: 90, duration: "2:58", favorite: true, tags: ["guitar", "warm"] },
  { id: "m4", name: "Epic Build", category: "Cinematic", bpm: 110, duration: "3:45", favorite: false, tags: ["orchestral", "epic"] },
  { id: "m5", name: "Urban Beat", category: "Gaming", bpm: 140, duration: "2:22", favorite: false, tags: ["hiphop", "urban"] },
  { id: "m6", name: "Sunset Drive", category: "Travel", bpm: 100, duration: "3:08", favorite: true, tags: ["summer", "chill"] },
  { id: "m7", name: "Deep Focus", category: "Ambient", bpm: 70, duration: "4:15", favorite: false, tags: ["ambient", "focus"] },
  { id: "m8", name: "Drop Incoming", category: "Energetic", bpm: 150, duration: "2:48", favorite: false, tags: ["edm", "bass"] },
];

const sfxTracks: Track[] = [
  { id: "s1", name: "Whoosh", category: "Transition", bpm: 0, duration: "0.8s", favorite: false, tags: ["transition", "whoosh"] },
  { id: "s2", name: "Impact Hit", category: "Impact", bpm: 0, duration: "0.5s", favorite: true, tags: ["impact", "hit"] },
  { id: "s3", name: "Camera Shutter", category: "UI", bpm: 0, duration: "0.3s", favorite: false, tags: ["camera", "click"] },
  { id: "s4", name: "Thunder", category: "Nature", bpm: 0, duration: "3.2s", favorite: false, tags: ["nature", "thunder"] },
  { id: "s5", name: "Pop", category: "UI", bpm: 0, duration: "0.2s", favorite: false, tags: ["ui", "pop"] },
  { id: "s6", name: "Rewind", category: "Transition", bpm: 0, duration: "1.1s", favorite: true, tags: ["transition", "rewind"] },
];

const categories = ["All", "Ambient", "Cinematic", "Electronic", "Gaming", "Travel", "Energetic", "Emotional"];

export function MusicLibrary({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<"music" | "sfx">("music");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [playing, setPlaying] = useState<string | null>(null);
  const [showFav, setShowFav] = useState(false);

  const items = tab === "music" ? musicTracks : sfxTracks;
  const filtered = items.filter((t) => {
    if (search && !t.name.toLowerCase().includes(search.toLowerCase()) && !t.tags.some((tag) => tag.includes(search.toLowerCase()))) return false;
    if (showFav && !t.favorite) return false;
    if (tab === "music" && selectedCategory !== "All" && t.category !== selectedCategory) return false;
    return true;
  });

  return (
    <div className="flex flex-col max-h-[70vh] overflow-y-auto">
      {/* Tabs */}
      <div className="flex border-b border-border/30 px-2 pt-1 shrink-0">
        {(["music", "sfx"] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)}
            className={`flex items-center gap-1.5 rounded-t-lg px-3 py-2 text-[9px] font-bold transition-all ${tab === t ? "bg-[oklch(0.13_0.01_265)] text-gold border-b-2 border-gold" : "text-muted-foreground/50"}`}>
            {t === "music" ? <Music4 className="size-3" /> : <Zap className="size-3" />}
            {t.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Search & filter */}
      <div className="px-3 py-2 border-b border-border/20 shrink-0">
        <div className="flex items-center gap-1.5 mb-2">
          <div className="flex-1 flex items-center gap-1.5 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-2.5 py-1.5">
            <Search className="size-3 text-muted-foreground/40" />
            <input type="text" placeholder={`Search ${tab}...`} value={search} onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-transparent text-[10px] text-foreground/70 placeholder:text-muted-foreground/30 outline-none" />
          </div>
          <button type="button" onClick={() => setShowFav(!showFav)}
            className={`rounded-lg p-2 transition-all ${showFav ? "text-gold bg-gold/10" : "text-muted-foreground/40"}`}>
            <Heart className={`size-3.5 ${showFav ? "fill-gold" : ""}`} />
          </button>
        </div>
        {tab === "music" && (
          <div className="no-scrollbar flex gap-0.5 overflow-x-auto">
            {categories.map((c) => (
              <button key={c} type="button" onClick={() => setSelectedCategory(c)}
                className={`shrink-0 rounded-lg px-2 py-1 text-[7px] font-bold transition-all ${selectedCategory === c ? "bg-gold/10 text-gold border border-gold/20" : "text-muted-foreground/40 border border-transparent"}`}>{c}</button>
            ))}
          </div>
        )}
      </div>

      {/* Track list */}
      <div className="flex-1 overflow-y-auto">
        <div className="space-y-0.5 p-2">
          {filtered.map((track) => (
            <button key={track.id} type="button" onClick={() => setPlaying(playing === track.id ? null : track.id)}
              className={`flex items-center gap-2.5 w-full rounded-xl px-2.5 py-2 transition-all ${playing === track.id ? "bg-gold/5 border border-gold/15" : "hover:bg-[oklch(0.11_0.01_265)] border border-transparent"}`}>
              <button type="button" className="grid size-7 place-items-center rounded-lg bg-[oklch(0.14_0.01_265)] border border-border/15 text-muted-foreground/40 hover:text-gold transition-all">
                {playing === track.id ? <Pause className="size-3" /> : <Play className="size-3 ml-0.5" />}
              </button>
              <div className="flex-1 min-w-0 text-left">
                <p className="text-[9px] font-bold text-foreground/60 truncate">{track.name}</p>
                <div className="flex items-center gap-1.5">
                  <span className="text-[7px] text-muted-foreground/30">{track.category}</span>
                  {track.bpm > 0 && <><span className="text-[7px] text-muted-foreground/20">·</span><span className="text-[7px] text-muted-foreground/30">{track.bpm} BPM</span></>}
                  <span className="text-[7px] text-muted-foreground/20">·</span>
                  <span className="text-[7px] text-muted-foreground/30">{track.duration}</span>
                </div>
              </div>
              {track.favorite && <Heart className="size-2.5 text-gold fill-gold shrink-0" />}
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="text-center py-8">
              <Search className="size-5 text-muted-foreground/15 mx-auto mb-2" />
              <p className="text-[10px] text-muted-foreground/30">No tracks found</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
