import { useState, useRef, useEffect, useMemo } from "react";
import {
  Search, X, FileVideo, Image, Music, Type,
  Sliders, Layers, Sparkles, Star, Clock,
  ArrowRight, Filter, Diamond, Camera, Wand2,
  PenTool, LayoutTemplate, Gauge, Sparkle,
} from "lucide-react";
import { getAllPanelIds, getPanel, type PanelDefinition } from "./feature-registry";
import { getPanelCount } from "./feature-registry";

/* ─── Types ─── */

type SearchResultCategory = "all" | "features" | "ai" | "studio" | "workflow" | "edit" | "audio" | "text";

interface SearchResult {
  id: string;
  name: string;
  category: SearchResultCategory;
  type: string;
  description: string;
  icon: typeof FileVideo;
  badge?: string;
  panelId?: string;
  tier?: string;
}

/* ─── Category icon map ─── */

const CATEGORY_ICONS: Record<SearchResultCategory, typeof FileVideo> = {
  all: Search,
  features: Sparkles,
  ai: Wand2,
  studio: Layers,
  workflow: LayoutTemplate,
  edit: Sliders,
  audio: Music,
  text: Type,
};

const TIER_BADGES: Record<string, string> = {
  free: "FREE",
  premium: "PRO",
  premium_plus: "PRO+",
};

const CATEGORY_MAP: Record<string, SearchResultCategory> = {
  edit: "edit",
  audio: "audio",
  text: "text",
  ai: "ai",
  studio: "studio",
  pro: "edit",
  workflow: "workflow",
  creation: "studio",
};

const PANEL_ICONS: Record<string, typeof FileVideo> = {
  adjust: Sliders, curves: Sliders, speed: Gauge, transitions: Layers,
  effects: Sparkles, filters: Sparkles, mask: PenTool, transform: Sliders,
  "audio-controls": Music, "audio-mixer": Music, "music-library": Music,
  "voice-recorder": Music, "text-editor": Type, captions: Type, stickers: Layers,
  ai: Wand2, cutout: Wand2, "smart-cut": Wand2, "auto-edit": Wand2,
  animation: Sparkles, "keyframe-editor": Diamond, "motion-graph": Gauge,
  "motion-presets": Sparkles, templates: LayoutTemplate, export: Sliders,
  "project-manager": FileVideo, "media-bin": Image, "photo-studio": Image,
  "anime-studio": Layers, "animate-motion-studio": Sparkles,
  "bezier-keyframe-editor": Diamond, "speed-curve-editor": Gauge,
  "virtual-camera": Camera, "motion-path": PenTool, storyboard: Layers,
};

/* ─── Build search index from feature registry ─── */

function buildSearchResults(): SearchResult[] {
  const panels = getAllPanelIds();
  const results: SearchResult[] = [];

  for (const panelId of panels) {
    const def: PanelDefinition | undefined = getPanel(panelId);
    if (!def) continue;

    const cat = CATEGORY_MAP[def.category] ?? "features";
    const icon = PANEL_ICONS[panelId] ?? Sparkles;
    const tierBadge = TIER_BADGES[def.entitlement] ?? "FREE";

    const entry: SearchResult = {
      id: panelId,
      name: def.title,
      category: cat,
      type: `${def.category.charAt(0).toUpperCase() + def.category.slice(1)} · ${tierBadge}`,
      description: def.subtitle,
      icon,
      panelId,
      tier: def.entitlement,
    };
    if (tierBadge !== "FREE") entry.badge = tierBadge;
    results.push(entry);
  }

  // Add well-known non-panel features
  const extras: SearchResult[] = [
    { id: "import_video", name: "Import Video", category: "edit", type: "Edit · FREE", description: "Import video files from device", icon: FileVideo },
    { id: "import_image", name: "Import Image", category: "edit", type: "Edit · FREE", description: "Import photos and images", icon: Image },
    { id: "import_audio", name: "Import Audio", category: "audio", type: "Audio · FREE", description: "Import music and sound files", icon: Music },
    { id: "timeline", name: "Timeline Editor", category: "edit", type: "Edit · FREE", description: "Multi-track timeline editing", icon: Sliders },
    { id: "trim", name: "Trim & Split", category: "edit", type: "Edit · FREE", description: "Cut, split, and trim clips", icon: Sliders },
    { id: "speed_control", name: "Speed Control", category: "edit", type: "Edit · FREE", description: "Speed ramping and slow motion", icon: Gauge },
    { id: "crop_rotate", name: "Crop & Rotate", category: "edit", type: "Edit · FREE", description: "Crop, rotate, and resize video", icon: Sliders },
    { id: "color_correction", name: "Color Correction", category: "edit", type: "Edit · FREE", description: "Brightness, contrast, saturation", icon: Sliders },
    { id: "green_screen", name: "Green Screen / Chroma Key", category: "studio", type: "Studio · FREE", description: "Remove green screen backgrounds", icon: Layers },
    { id: "ai_captions", name: "AI Auto Captions", category: "ai", type: "AI · FREE", description: "Generate captions from speech", icon: Sparkles },
    { id: "ai_bg_removal", name: "AI Background Removal", category: "ai", type: "AI · FREE", description: "Remove backgrounds automatically", icon: Sparkles },
    { id: "ai_voice", name: "AI Voice", category: "ai", type: "AI · FREE", description: "Text-to-speech voice generation", icon: Sparkles },
    { id: "4k_export", name: "4K Export", category: "workflow", type: "Workflow · PRO+", description: "Export in 4K Ultra HD resolution", icon: Sparkles, badge: "PRO+" },
    { id: "motion_tracking", name: "Motion Tracking", category: "ai", type: "AI · PRO", description: "Track objects and faces in video", icon: Sparkles, badge: "PRO" },
    { id: "noise_reduction", name: "Noise Reduction", category: "audio", type: "Audio · PRO", description: "Remove background noise", icon: Music, badge: "PRO" },
    { id: "ai_director", name: "AI Director", category: "ai", type: "AI · PRO+", description: "AI editing direction and analysis", icon: Wand2, badge: "PRO+" },
    { id: "ai_video_gen", name: "AI Video Generation", category: "ai", type: "AI · PRO+", description: "Generate video from text prompts", icon: Sparkles, badge: "PRO+" },
  ];

  results.push(...extras);
  return results;
}

// Lazy-init to break the circular import: feature-registry → UniversalSearchTool → feature-registry
// The first call to getAllResults() runs after all modules have finished loading.
let _allResults: SearchResult[] | null = null;
function getAllResults(): SearchResult[] {
  if (!_allResults) _allResults = buildSearchResults();
  return _allResults;
}

/* ─── Component ─── */

export function UniversalSearchTool({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<SearchResultCategory>("all");
  const [showFilters, setShowFilters] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Use getAllResults() lazily to avoid the circular import crash
  const allResults = useRef<SearchResult[]>([]);
  useEffect(() => { allResults.current = getAllResults(); }, []);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const results = useMemo(() => {
    const q = query.toLowerCase();
    const all = allResults.current;
    return all.filter((r) => {
      const matchesCategory = category === "all" || r.category === category;
      const matchesQuery = !q ||
        r.name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [query, category]);

  const categories: { id: SearchResultCategory; label: string }[] = [
    { id: "all", label: "All" },
    { id: "edit", label: "Edit" },
    { id: "audio", label: "Audio" },
    { id: "text", label: "Text" },
    { id: "ai", label: "AI" },
    { id: "studio", label: "Studio" },
    { id: "workflow", label: "Workflow" },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
            <Search className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white/90">Vorzeliqzy Search</h3>
            <p className="text-[10px] text-white/40">{getPanelCount()}+ features · Search tools, effects, AI, transitions</p>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg text-white/40 hover:text-white/70 hover:bg-white/5 transition-colors">×</button>
      </div>

      {/* Search input */}
      <div className="px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2 bg-white/5 rounded-xl px-3 py-2">
          <Search className="w-4 h-4 text-white/30 flex-shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search features, tools, effects, transitions..."
            className="flex-1 bg-transparent text-xs text-white/80 placeholder-white/30 outline-none"
          />
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`p-1 rounded transition-colors ${showFilters ? "bg-white/10 text-white" : "text-white/30 hover:text-white/50"}`}
          >
            <Filter className="w-3.5 h-3.5" />
          </button>
          {query && (
            <button onClick={() => setQuery("")} className="p-1 rounded text-white/30 hover:text-white/50 transition-colors">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex gap-1 px-4 py-2 border-b border-white/5 overflow-x-auto no-scrollbar">
        {categories.map((cat) => {
          const Icon = CATEGORY_ICONS[cat.id];
          return (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.id)}
              className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-medium whitespace-nowrap transition-colors ${
                category === cat.id ? "bg-cyan-500/15 text-cyan-400" : "text-white/35 hover:text-white/55 hover:bg-white/5"
              }`}
            >
              <Icon className="w-3 h-3" />
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {results.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-center">
            <Search className="w-8 h-8 text-white/10 mb-2" />
            <p className="text-xs text-white/30">No results found</p>
            <p className="text-[10px] text-white/20 mt-1">Try a different search term</p>
          </div>
        ) : (
          <div className="space-y-1">
            {results.map((r) => {
              const Icon = r.icon;
              return (
                <button
                  key={r.id}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 transition-colors text-left group"
                  onClick={() => {
                    if (r.panelId) {
                      // Dispatch panel open event
                      window.dispatchEvent(new CustomEvent("vorzeliqzy:openPanel", { detail: { panelId: r.panelId } }));
                    }
                  }}
                >
                  <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0 group-hover:bg-white/10 transition-colors">
                    <Icon className="w-4 h-4 text-white/50" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-medium text-white/70 truncate">{r.name}</span>
                      {r.badge && (
                        <span className={`px-1 py-0.5 rounded text-[8px] font-bold ${
                          r.badge === "PRO+" ? "bg-purple-500/20 text-purple-400" :
                          r.badge === "PRO" ? "bg-amber-500/20 text-amber-400" :
                          "bg-white/10 text-white/40"
                        }`}>{r.badge}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-white/30">{r.type}</span>
                      <span className="text-[10px] text-white/20">·</span>
                      <span className="text-[10px] text-white/25">{r.description}</span>
                    </div>
                  </div>
                  <ArrowRight className="w-3 h-3 text-white/15 group-hover:text-white/40 opacity-0 group-hover:opacity-100 transition-all flex-shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Result count */}
      <div className="px-4 py-2 border-t border-white/5 text-[10px] text-white/20">
        {results.length} results · {allResults.current.length} total features in the Vorzeliqzy registry
      </div>
    </div>
  );
}
