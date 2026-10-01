import { useState, useCallback } from "react";
import {
  FolderOpen, Save, Copy, Trash2, Clock, RotateCcw, Download, Settings,
  Film, Image, Music, Type, HardDrive, Search, Star, Grid3X3, List,
  ChevronDown, ChevronRight, Check, AlertTriangle, Info, Layers,
  RefreshCw, Archive, Shield, History, Plus, X,  Folder, FileText,
  Layout, Tag, SortAsc, SortDesc, Filter,
  Video, Smartphone, Briefcase, Heart,
} from "lucide-react";
import { useEditor } from "./EditorContext";

/* ─── Types ─── */

interface ProjectVersion {
  id: string;
  name: string;
  date: string;
  clipCount: number;
  duration: string;
}

interface SavedProject {
  id: string;
  name: string;
  date: string;
  ratio: string;
  duration: string;
  thumbnail: string;
  favorite: boolean;
  clips: number;
}

/* ─── Sample Data ─── */

const sampleVersions: ProjectVersion[] = [
  { id: "v1", name: "Version 1 — Initial edit", date: "2 min ago", clipCount: 12, duration: "2:34" },
  { id: "v2", name: "Version 2 — After color grade", date: "1 hour ago", clipCount: 15, duration: "2:48" },
  { id: "v3", name: "Version 3 — Final cut", date: "3 hours ago", clipCount: 18, duration: "3:01" },
];

const sampleProjects: SavedProject[] = [
  { id: "p1", name: "Market Vlog", date: "Today", ratio: "9:16", duration: "3:01", thumbnail: "linear-gradient(135deg, oklch(0.3 0.08 260), oklch(0.2 0.06 280))", favorite: true, clips: 18 },
  { id: "p2", name: "Product Review", date: "Yesterday", ratio: "16:9", duration: "5:22", thumbnail: "linear-gradient(135deg, oklch(0.3 0.06 140), oklch(0.2 0.05 160))", favorite: false, clips: 24 },
  { id: "p3", name: "Travel Reel", date: "3 days ago", ratio: "9:16", duration: "1:15", thumbnail: "linear-gradient(135deg, oklch(0.3 0.07 47), oklch(0.2 0.05 60))", favorite: true, clips: 9 },
  { id: "p4", name: "Tutorial Part 1", date: "1 week ago", ratio: "16:9", duration: "12:45", thumbnail: "linear-gradient(135deg, oklch(0.3 0.05 190), oklch(0.2 0.04 210))", favorite: false, clips: 42 },
  { id: "p5", name: "Birthday Party", date: "2 weeks ago", ratio: "16:9", duration: "8:30", thumbnail: "linear-gradient(135deg, oklch(0.3 0.09 320), oklch(0.2 0.06 340))", favorite: false, clips: 35 },
  { id: "p6", name: "Gaming Highlights", date: "1 month ago", ratio: "16:9", duration: "4:15", thumbnail: "linear-gradient(135deg, oklch(0.3 0.07 260), oklch(0.2 0.05 280))", favorite: true, clips: 12 },
];

/* ─── Section ─── */

function Section({ title, icon: Icon, defaultOpen = true, accent, children }: {
  title: string; icon: typeof Settings; defaultOpen?: boolean; accent?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-1.5 px-3 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors">
        {open ? <ChevronDown className="size-3 text-gold/50" /> : <ChevronRight className="size-3 text-muted-foreground/50" />}
        {Icon && <Icon className={`size-3 ${accent ? "text-gold/60" : "text-muted-foreground/40"}`} />}
        <span className={`text-[9px] font-bold tracking-[0.12em] uppercase ${accent ? "text-gold/60" : "text-foreground/50"}`}>{title}</span>
      </button>
      {open && <div className="px-3 pb-3 space-y-2.5">{children}</div>}
    </div>
  );
}

/* ─── Slider ─── */

function Slider({ label, value, min = 0, max = 100, step = 1, unit = "" }: {
  label: string; value: number; min?: number; max?: number; step?: number; unit?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[9px] text-muted-foreground/60 w-16 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} defaultValue={value} className="flex-1 h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
      <span className="text-[9px] tabular-nums text-muted-foreground/50 w-12 text-right">{value}{unit}</span>
    </div>
  );
}

/* ─── Toggle ─── */

function Toggle({ label, on = false, premium }: { label: string; on?: boolean; premium?: boolean }) {
  const [active, setActive] = useState(on);
  return (
    <div className="flex items-center justify-between">
      <span className="text-[10px] text-foreground/50 flex items-center gap-1.5">
        {label}
        {premium && <span className="text-[7px] rounded bg-gold/10 text-gold/60 px-1 py-px font-bold">PRO</span>}
      </span>
      <button type="button" onClick={() => setActive(!active)} className={`w-8 h-4 rounded-full transition-all ${active ? "bg-gold" : "bg-[oklch(0.18_0.01_265)]"}`}>
        <div className={`size-3 rounded-full bg-white shadow-sm transition-transform mt-0.5 ${active ? "translate-x-4" : "translate-x-0.5"}`} />
      </button>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════ */
/* ─── Main Panel ─── */
/* ═══════════════════════════════════════════════════════════════ */

export function ProjectManager({ onClose }: { onClose: () => void }) {
  const { projectName, setProjectName, ratio, setRatio, totalDuration, tracks } = useEditor();
  const [activeTab, setActiveTab] = useState<"info" | "versions" | "projects" | "recovery" | "folders" | "trash">("info");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"date" | "name" | "ratio">("date");
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const totalClips = tracks.reduce((sum, t) => sum + t.clips.length, 0);
  const totalTracks = tracks.length;

  const fmt = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const tabs = [
    { id: "info" as const, label: "Info", icon: Info },
    { id: "versions" as const, label: "Versions", icon: History },
    { id: "projects" as const, label: "Projects", icon: FolderOpen },
    { id: "folders" as const, label: "Folders", icon: Folder },
    { id: "trash" as const, label: "Trash", icon: Trash2 },
    { id: "recovery" as const, label: "Recovery", icon: Shield },
  ];

  // Sort and filter projects
  const filteredProjects = [...sampleProjects]
    .filter((p) => !search || p.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortBy === "name") return a.name.localeCompare(b.name) * dir;
      if (sortBy === "ratio") return a.ratio.localeCompare(b.ratio) * dir;
      return 0; // date is pre-sorted
    });

  return (
    <div className="flex flex-col max-h-[70vh]">
      {/* Tab bar */}
      <div className="flex gap-0.5 border-b border-border/30 px-2 pt-1 shrink-0">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => setActiveTab(id)}
            className={`flex items-center gap-1.5 rounded-t-lg px-3 py-2 text-[9px] font-bold transition-all ${activeTab === id ? "bg-[oklch(0.13_0.01_265)] text-gold border-b-2 border-gold" : "text-muted-foreground/50 hover:text-foreground/60"}`}>
            <Icon className="size-3" />
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* ─── INFO TAB ─── */}
        {activeTab === "info" && (
          <div className="space-y-0">
            <Section title="Project Details" icon={Film}>
              <div className="space-y-2">
                <div>
                  <label className="text-[8px] font-bold text-muted-foreground/40 uppercase tracking-wider">Project Name</label>
                  <input type="text" value={projectName} onChange={(e) => setProjectName(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2 text-[11px] text-foreground/80 outline-none focus:border-gold/30 transition-colors" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-[oklch(0.11_0.01_265)] border border-border/15 p-2.5">
                    <span className="text-[8px] text-muted-foreground/40 block">Duration</span>
                    <span className="text-[11px] font-bold text-foreground/70">{fmt(totalDuration)}</span>
                  </div>
                  <div className="rounded-xl bg-[oklch(0.11_0.01_265)] border border-border/15 p-2.5">
                    <span className="text-[8px] text-muted-foreground/40 block">Clips</span>
                    <span className="text-[11px] font-bold text-foreground/70">{totalClips}</span>
                  </div>
                  <div className="rounded-xl bg-[oklch(0.11_0.01_265)] border border-border/15 p-2.5">
                    <span className="text-[8px] text-muted-foreground/40 block">Tracks</span>
                    <span className="text-[11px] font-bold text-foreground/70">{totalTracks}</span>
                  </div>
                  <div className="rounded-xl bg-[oklch(0.11_0.01_265)] border border-border/15 p-2.5">
                    <span className="text-[8px] text-muted-foreground/40 block">Ratio</span>
                    <span className="text-[11px] font-bold text-foreground/70">{ratio}</span>
                  </div>
                </div>
              </div>
            </Section>

            <Section title="Resolution & Frame Rate" icon={Settings} defaultOpen={false}>
              <div className="space-y-2">
                <div className="flex gap-1 flex-wrap">
                  {["480p", "720p", "1080p", "2K", "4K"].map((r) => (
                    <button key={r} type="button" className={`rounded-full border px-3 py-1.5 text-[8px] font-medium transition-all ${r === "1080p" ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 bg-[oklch(0.13_0.01_265)] text-muted-foreground/60 hover:bg-[oklch(0.16_0.01_265)]"}`}>{r}</button>
                  ))}
                </div>
                <Slider label="Frame Rate" value={30} min={24} max={120} unit="fps" />
                <div className="flex gap-1 flex-wrap">
                  {["24", "25", "30", "50", "60"].map((f) => (
                    <button key={f} type="button" className={`rounded-full border px-2.5 py-1 text-[8px] font-medium transition-all ${f === "30" ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 bg-[oklch(0.13_0.01_265)] text-muted-foreground/60"}`}>{f} fps</button>
                  ))}
                </div>
              </div>
            </Section>

            <Section title="Aspect Ratio" icon={Grid3X3} defaultOpen={false}>
              <div className="grid grid-cols-3 gap-2">
                {(["9:16", "16:9", "1:1", "4:5", "4:3", "21:9"] as const).map((r) => (
                  <button key={r} type="button" onClick={() => setRatio(r as typeof ratio)}
                    className={`flex flex-col items-center gap-1 rounded-xl border p-3 transition-all ${ratio === r ? "border-gold/40 bg-gold/10" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}>
                    <div className={`border border-current rounded ${r === "9:16" ? "w-3 h-5" : r === "16:9" ? "w-5 h-3" : r === "4:5" ? "w-3.5 h-4.5" : r === "21:9" ? "w-6 h-2.5" : "w-4 h-4"}`} style={{ aspectRatio: r === "9:16" ? "9/16" : r === "16:9" ? "16/9" : r === "1:1" ? "1" : r === "4:5" ? "4/5" : r === "21:9" ? "21/9" : "4/3" }} />
                    <span className={`text-[9px] font-bold ${ratio === r ? "text-gold" : "text-muted-foreground/50"}`}>{r}</span>
                  </button>
                ))}
              </div>
            </Section>

            <Section title="Storage" icon={HardDrive} defaultOpen={false}>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] text-muted-foreground/50">Project size</span>
                  <span className="text-[10px] font-bold text-foreground/60">~24 MB</span>
                </div>
                <div className="h-2 rounded-full bg-[oklch(0.14_0.01_265)] overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-gold/60 to-gold" style={{ width: "12%" }} />
                </div>
                <div className="flex items-center justify-between text-[8px] text-muted-foreground/40">
                  <span>24 MB used</span>
                  <span>500 MB available</span>
                </div>
              </div>
            </Section>

            <Section title="Auto-Save" icon={Save} defaultOpen={false}>
              <Toggle label="Auto-save enabled" on={true} />
              <Slider label="Save interval" value={30} min={5} max={120} unit="s" />
              <Toggle label="Save recovery snapshots" on={true} />
              <Toggle label="Crash recovery" on={true} />
            </Section>
          </div>
        )}

        {/* ─── VERSIONS TAB ─── */}
        {activeTab === "versions" && (
          <div className="space-y-0">
            <div className="px-3 py-2 border-b border-border/20">
              <button type="button" className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gold/10 border border-gold/20 px-3 py-2 text-[9px] font-bold text-gold/70 hover:bg-gold/20 active:scale-95 transition-all">
                <Save className="size-3" />
                Save Current Version
              </button>
            </div>
            {sampleVersions.map((v) => (
              <div key={v.id} className="flex items-center gap-3 px-3 py-2.5 border-b border-border/10 hover:bg-[oklch(0.10_0.01_265)] transition-colors">
                <div className="grid size-8 place-items-center rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/15">
                  <Clock className="size-3.5 text-muted-foreground/40" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-bold text-foreground/70 truncate">{v.name}</p>
                  <p className="text-[8px] text-muted-foreground/40">{v.date} · {v.clipCount} clips · {v.duration}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-gold hover:bg-gold/10 active:scale-90 transition-all" title="Restore">
                    <RotateCcw className="size-3" />
                  </button>
                  <button type="button" className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-foreground hover:bg-[oklch(0.14_0.01_265)] active:scale-90 transition-all" title="Duplicate">
                    <Copy className="size-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ─── PROJECTS TAB ─── */}
        {activeTab === "projects" && (
          <div className="space-y-0">
            {/* Search & view toggle */}
            <div className="flex items-center gap-2 px-3 py-2 border-b border-border/20">
              <div className="flex-1 flex items-center gap-1.5 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-2.5 py-1.5">
                <Search className="size-3 text-muted-foreground/40" />
                <input type="text" placeholder="Search projects..." value={search} onChange={(e) => setSearch(e.target.value)}
                  className="flex-1 bg-transparent text-[10px] text-foreground/70 placeholder:text-muted-foreground/30 outline-none" />
              </div>
              <button type="button" onClick={() => setSortDir(sortDir === "asc" ? "desc" : "asc")} className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-foreground" title="Sort direction">
                {sortDir === "asc" ? <SortAsc className="size-3.5" /> : <SortDesc className="size-3.5" />}
              </button>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} className="rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/20 px-2 py-1.5 text-[9px] text-muted-foreground/50">
                <option value="date">Date</option>
                <option value="name">Name</option>
                <option value="ratio">Ratio</option>
              </select>
              <button type="button" onClick={() => setViewMode("grid")} className={`rounded-lg p-1.5 ${viewMode === "grid" ? "text-gold bg-gold/10" : "text-muted-foreground/40"}`}>
                <Grid3X3 className="size-3.5" />
              </button>
              <button type="button" onClick={() => setViewMode("list")} className={`rounded-lg p-1.5 ${viewMode === "list" ? "text-gold bg-gold/10" : "text-muted-foreground/40"}`}>
                <List className="size-3.5" />
              </button>
            </div>

            {viewMode === "grid" ? (
              <div className="grid grid-cols-2 gap-2 p-3">
                {/* New project card */}
                <button type="button" className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border/30 p-4 hover:border-gold/30 hover:bg-gold/[0.03] active:scale-95 transition-all min-h-[120px]">
                  <div className="grid size-10 place-items-center rounded-xl bg-gold/10 border border-gold/15">
                    <Plus className="size-5 text-gold/60" />
                  </div>
                  <span className="text-[9px] font-bold text-muted-foreground/50">New Project</span>
                </button>
                {filteredProjects.map((p) => (
                  <div key={p.id} className="rounded-xl border border-border/20 overflow-hidden hover:border-border/40 transition-all group">
                    <div className="aspect-video relative" style={{ background: p.thumbnail }}>
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all flex items-center justify-center opacity-0 group-hover:opacity-100">
                        <div className="flex gap-1">
                          <button type="button" className="rounded-lg bg-black/50 p-1.5 text-white/70 hover:bg-black/70 active:scale-90 transition-all" title="Open"><FolderOpen className="size-3" /></button>
                          <button type="button" className="rounded-lg bg-black/50 p-1.5 text-white/70 hover:bg-black/70 active:scale-90 transition-all" title="Duplicate"><Copy className="size-3" /></button>
                          <button type="button" className="rounded-lg bg-black/50 p-1.5 text-white/70 hover:bg-black/70 active:scale-90 transition-all" title="Archive"><Archive className="size-3" /></button>
                          <button type="button" className="rounded-lg bg-black/50 p-1.5 text-white/70 hover:bg-red-500/70 active:scale-90 transition-all" title="Trash"><Trash2 className="size-3" /></button>
                        </div>
                      </div>
                      {p.favorite && <Star className="absolute top-1.5 right-1.5 size-3 text-gold fill-gold" />}
                      <span className="absolute bottom-1.5 right-1.5 text-[7px] font-bold bg-black/60 text-white/70 px-1.5 py-0.5 rounded">{p.ratio}</span>
                    </div>
                    <div className="p-2">
                      <p className="text-[9px] font-bold text-foreground/70 truncate">{p.name}</p>
                      <p className="text-[7px] text-muted-foreground/40">{p.date} · {p.duration} · {p.clips} clips</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-border/10">
                {filteredProjects.map((p) => (
                  <div key={p.id} className="flex items-center gap-3 px-3 py-2 hover:bg-[oklch(0.10_0.01_265)] transition-colors">
                    <div className="w-12 h-8 rounded-lg shrink-0" style={{ background: p.thumbnail }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] font-bold text-foreground/70 truncate">{p.name}</p>
                      <p className="text-[8px] text-muted-foreground/40">{p.date} · {p.ratio} · {p.duration} · {p.clips} clips</p>
                    </div>
                    {p.favorite && <Star className="size-3 text-gold fill-gold shrink-0" />}
                    <div className="flex items-center gap-0.5">
                      <button type="button" className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-foreground active:scale-90 transition-all" title="Duplicate"><Copy className="size-2.5" /></button>
                      <button type="button" className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-foreground active:scale-90 transition-all" title="Archive"><Archive className="size-2.5" /></button>
                      <button type="button" className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-red-400 active:scale-90 transition-all" title="Trash"><Trash2 className="size-2.5" /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ─── FOLDERS TAB ─── */}
        {activeTab === "folders" && (
          <div className="space-y-0">
            <div className="px-3 py-2 border-b border-border/20">
              <button type="button" className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/30 px-3 py-2 text-[9px] font-bold text-muted-foreground/50 hover:border-gold/30 hover:text-gold/60 active:scale-95 transition-all">
                <Plus className="size-3" /> New Folder
              </button>
            </div>
            {[
              { id: "f1", name: "YouTube Videos", count: 4, icon: Video, color: "text-red-400" },
              { id: "f2", name: "Social Media", count: 3, icon: Smartphone, color: "text-pink-400" },
              { id: "f3", name: "Client Projects", count: 2, icon: Briefcase, color: "text-blue-400" },
              { id: "f4", name: "Personal", count: 5, icon: Heart, color: "text-lime" },
              { id: "f5", name: "Archived", count: 8, icon: Archive, color: "text-muted-foreground/40" },
            ].map((folder) => (
              <button key={folder.id} type="button" onClick={() => setSelectedFolder(selectedFolder === folder.id ? null : folder.id)}
                className={`flex items-center gap-3 w-full px-3 py-2.5 border-b border-border/10 transition-all ${selectedFolder === folder.id ? "bg-gold/[0.04]" : "hover:bg-[oklch(0.10_0.01_265)]"}`}>
                <folder.icon className={`size-4 ${folder.color}`} />
                <div className="flex-1 text-left">
                  <p className="text-[10px] font-bold text-foreground/70">{folder.name}</p>
                  <p className="text-[8px] text-muted-foreground/40">{folder.count} projects</p>
                </div>
                <ChevronRight className="size-3 text-muted-foreground/20" />
              </button>
            ))}
          </div>
        )}

        {/* ─── TRASH TAB ─── */}
        {activeTab === "trash" && (
          <div className="space-y-0">
            <div className="px-3 py-2 border-b border-border/20">
              <div className="rounded-xl bg-gold/5 border border-gold/10 p-2.5">
                <p className="text-[9px] text-gold/60 font-bold">Trash automatically empties after 30 days</p>
                <p className="text-[8px] text-muted-foreground/40">Restore projects within this period to recover them.</p>
              </div>
            </div>
            {[
              { id: "t1", name: "Old Draft v2", deleted: "2 days ago", clips: 8 },
              { id: "t2", name: "Test Export", deleted: "5 days ago", clips: 3 },
              { id: "t3", name: "Unused Clips", deleted: "1 week ago", clips: 15 },
            ].map((item) => (
              <div key={item.id} className="flex items-center gap-3 px-3 py-2.5 border-b border-border/10">
                <div className="grid size-8 place-items-center rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/15">
                  <Trash2 className="size-3.5 text-muted-foreground/30" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-bold text-foreground/50 truncate">{item.name}</p>
                  <p className="text-[8px] text-muted-foreground/30">Deleted {item.deleted} · {item.clips} clips</p>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" className="rounded-lg bg-gold/10 px-2 py-1 text-[8px] font-bold text-gold/60 border border-gold/15 hover:bg-gold/20 active:scale-95 transition-all">Restore</button>
                  <button type="button" className="rounded-lg p-1.5 text-red-400/40 hover:text-red-400 hover:bg-red-400/10 active:scale-90 transition-all"><Trash2 className="size-3" /></button>
                </div>
              </div>
            ))}
            <div className="px-3 py-3">
              <button type="button" className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-red-400/10 border border-red-400/15 px-3 py-2 text-[9px] font-bold text-red-400/60 hover:bg-red-400/20 active:scale-95 transition-all">
                Empty Trash
              </button>
            </div>
          </div>
        )}

        {/* ─── RECOVERY TAB ─── */}
        {activeTab === "recovery" && (
          <div className="space-y-0">
            <Section title="Crash Recovery" icon={Shield}>
              <div className="rounded-xl bg-lime/5 border border-lime/15 p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <Check className="size-3.5 text-lime" />
                  <span className="text-[10px] font-bold text-lime/80">Recovery active</span>
                </div>
                <p className="text-[8px] text-muted-foreground/50">Auto-save snapshots are being created every 30 seconds.</p>
                <div className="flex items-center gap-2 text-[8px] text-muted-foreground/40">
                  <Clock className="size-2.5" />
                  <span>Last snapshot: 12 seconds ago</span>
                </div>
              </div>
            </Section>

            <Section title="Recovery Snapshots" icon={History} defaultOpen={false}>
              <div className="space-y-1.5">
                {["Auto-save — 2 min ago", "Auto-save — 5 min ago", "Manual save — 10 min ago", "Auto-save — 15 min ago"].map((s, i) => (
                  <div key={i} className="flex items-center gap-2 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/15 px-3 py-2">
                    <Clock className="size-3 text-muted-foreground/30" />
                    <span className="text-[9px] text-foreground/50 flex-1">{s}</span>
                    <button type="button" className="rounded-lg bg-gold/10 px-2 py-1 text-[8px] font-bold text-gold/60 border border-gold/15 hover:bg-gold/20 active:scale-95 transition-all">Restore</button>
                  </div>
                ))}
              </div>
            </Section>

            <Section title="Recovery Settings" icon={Settings} defaultOpen={false}>
              <Toggle label="Enable crash recovery" on={true} />
              <Toggle label="Enable auto-save snapshots" on={true} />
              <Slider label="Snapshot interval" value={30} min={10} max={300} unit="s" />
              <Slider label="Max snapshots" value={20} min={5} max={50} />
              <Toggle label="Save before export" on={true} />
            </Section>

            <Section title="Unsaved Changes" icon={AlertTriangle} defaultOpen={false}>
              <div className="rounded-xl bg-gold/5 border border-gold/15 p-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <AlertTriangle className="size-3 text-gold/60" />
                  <span className="text-[10px] font-bold text-gold/70">Unsaved changes detected</span>
                </div>
                <p className="text-[8px] text-muted-foreground/50 mb-2">You have unsaved modifications. Save to preserve your work.</p>
                <div className="flex gap-1.5">
                  <button type="button" className="rounded-lg bg-gold/10 px-3 py-1.5 text-[8px] font-bold text-gold border border-gold/20 hover:bg-gold/20 active:scale-95 transition-all">Save Now</button>
                  <button type="button" className="rounded-lg bg-[oklch(0.14_0.01_265)] px-3 py-1.5 text-[8px] font-bold text-muted-foreground/50 border border-border/20 hover:bg-[oklch(0.18_0.01_265)] active:scale-95 transition-all">Discard</button>
                </div>
              </div>
            </Section>
          </div>
        )}
      </div>
    </div>
  );
}
