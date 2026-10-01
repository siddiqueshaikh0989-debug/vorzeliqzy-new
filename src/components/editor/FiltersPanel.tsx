import { useState } from "react";
import { Wand2, Check } from "lucide-react";
import { useEditor } from "./EditorContext";
import { getFilterThumbnail, TIER_LABELS, type Tier } from "@/lib/thumbnail-resolver";

const FILTER_CATEGORIES = ["Cinematic", "Portrait", "Landscape", "Food", "Vintage", "Film", "B&W", "Night", "Travel", "Retro"];

/** Map filter names to VFX_FILTERS manifest IDs for real thumbnail lookup */
const FILTER_MANIFEST_MAP: Record<string, string> = {
  "Blockbuster": "vfx_glitch",
  "Indie Film": "vfx_retro",
  "Hollywood": "vfx_lens_flare",
  "Dramatic": "vfx_god_rays",
  "Soft Skin": "vfx_ai_portrait",
  "Studio Pro": "vfx_bokeh",
  "Glamour": "vfx_light_leak",
  "Vivid Nature": "vfx_weather",
  "Golden Meadow": "vfx_warm",
  "Blue Hour": "vfx_neon_edge",
  "Warm Plate": "vfx_sepia",
  "Fresh": "vfx_blur",
  "60s": "vfx_8mm",
  "70s": "vfx_scanlines",
  "80s": "vfx_vhs",
  "Kodak Gold": "vfx_grain",
  "Fuji Velvia": "vfx_blue_flare",
  "Portra": "vfx_light_leak",
  "Classic B&W": "vfx_bw",
  "High Contrast": "vfx_neon_edge",
  "Soft B&W": "vfx_vignette",
  "Moonlight": "vfx_matrix_rain",
  "Neon Night": "vfx_synth_grid",
  "Wanderlust": "vfx_weather",
  "Postcard": "vfx_god_rays",
  "Lomo": "vfx_chromatic",
  "Polaroid": "vfx_sepia",
  "Cross Process": "vfx_mirror",
};

function tierColor(tier: Tier): string {
  if (tier === "free") return "oklch(0.72 0.16 160)";
  if (tier === "premium") return "oklch(0.82 0.16 72)";
  return "oklch(0.65 0.18 290)";
}

const FILTERS: Record<string, { name: string; gradient: string }[]> = {
  Cinematic: [
    { name: "Blockbuster", gradient: "linear-gradient(135deg, #1a2a3a, #2d4a6a, #1a2a3a)" },
    { name: "Indie Film", gradient: "linear-gradient(135deg, #3a2a1a, #6a4a2a, #3a2a1a)" },
    { name: "Hollywood", gradient: "linear-gradient(135deg, #2a1a0a, #8a6a3a, #2a1a0a)" },
    { name: "Dramatic", gradient: "linear-gradient(135deg, #0a0a1a, #2a2a4a, #0a0a1a)" },
  ],
  Portrait: [
    { name: "Soft Skin", gradient: "linear-gradient(135deg, #f5e6d3, #e8d5c0, #f5e6d3)" },
    { name: "Studio Pro", gradient: "linear-gradient(135deg, #e0d0c0, #f0e0d0, #e0d0c0)" },
    { name: "Glamour", gradient: "linear-gradient(135deg, #ffd4e8, #ffe8f0, #ffd4e8)" },
  ],
  Landscape: [
    { name: "Vivid Nature", gradient: "linear-gradient(135deg, #2d5a27, #4a8a3a, #2d5a27)" },
    { name: "Golden Meadow", gradient: "linear-gradient(135deg, #8a7a2a, #caba4a, #8a7a2a)" },
    { name: "Blue Hour", gradient: "linear-gradient(135deg, #1a2a4a, #3a5a8a, #1a2a4a)" },
  ],
  Food: [
    { name: "Warm Plate", gradient: "linear-gradient(135deg, #c08040, #e0a060, #c08040)" },
    { name: "Fresh", gradient: "linear-gradient(135deg, #4a8a4a, #6aaa5a, #4a8a4a)" },
  ],
  Vintage: [
    { name: "60s", gradient: "linear-gradient(135deg, #d4a053, #e8c080, #d4a053)" },
    { name: "70s", gradient: "linear-gradient(135deg, #c08040, #e0a060, #c08040)" },
    { name: "80s", gradient: "linear-gradient(135deg, #a040c0, #c060e0, #a040c0)" },
  ],
  Film: [
    { name: "Kodak Gold", gradient: "linear-gradient(135deg, #c09040, #e0b060, #c09040)" },
    { name: "Fuji Velvia", gradient: "linear-gradient(135deg, #2040a0, #4060c0, #2040a0)" },
    { name: "Portra", gradient: "linear-gradient(135deg, #d0a080, #f0c0a0, #d0a080)" },
  ],
  "B&W": [
    { name: "Classic B&W", gradient: "linear-gradient(135deg, #222, #888, #222)" },
    { name: "High Contrast", gradient: "linear-gradient(135deg, #000, #fff, #000)" },
    { name: "Soft B&W", gradient: "linear-gradient(135deg, #444, #aaa, #444)" },
  ],
  Night: [
    { name: "Moonlight", gradient: "linear-gradient(135deg, #0a1a2a, #1a3a5a, #0a1a2a)" },
    { name: "Neon Night", gradient: "linear-gradient(135deg, #1a0a3a, #3a1a5a, #1a0a3a)" },
  ],
  Travel: [
    { name: "Wanderlust", gradient: "linear-gradient(135deg, #4a6a2a, #7a9a4a, #4a6a2a)" },
    { name: "Postcard", gradient: "linear-gradient(135deg, #3a7ac0, #5a9ae0, #3a7ac0)" },
  ],
  Retro: [
    { name: "Lomo", gradient: "linear-gradient(135deg, #8a4a2a, #ba6a4a, #8a4a2a)" },
    { name: "Polaroid", gradient: "linear-gradient(135deg, #f0e0c0, #fff0d0, #f0e0c0)" },
    { name: "Cross Process", gradient: "linear-gradient(135deg, #2a8a6a, #4aba8a, #2a8a6a)" },
  ],
};

export function FiltersPanel({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip, setAppliedFilter } = useEditor();
  const clip = getSelectedClip();
  const [selectedCategory, setSelectedCategory] = useState("Cinematic");
  const [intensity, setIntensity] = useState(80);

  const filters = FILTERS[selectedCategory] ?? [];
  const activeFilter = clip?.appliedFilter ?? null;

  const applyFilter = (filterName: string) => {
    if (!clip) return;
    if (activeFilter === filterName) {
      setAppliedFilter(clip.id, null);
    } else {
      setAppliedFilter(clip.id, filterName);
    }
  };

  return (
    <div className="pb-6">
      {!clip && (
        <div className="flex flex-col items-center justify-center h-32 px-4 text-center">
          <Wand2 className="size-6 text-muted-foreground/20 mb-2" />
          <p className="text-[11px] text-muted-foreground/50">Select a clip to apply a filter</p>
        </div>
      )}

      {/* Category tabs */}
      <div className="relative">
        <div className="flex gap-1 overflow-x-auto px-4 py-2 border-b border-border/20" style={{ scrollbarWidth: "none" }}>
          {FILTER_CATEGORIES.map((cat) => (
            <button key={cat} type="button" onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[9px] font-bold transition-all ${selectedCategory === cat ? "border-gold/40 bg-gold/10 text-gold" : "border-border/20 text-muted-foreground/40 hover:text-foreground/60"}`}>
              {cat}
            </button>
          ))}
        </div>
        <div className="absolute right-0 top-0 bottom-0 w-8 pointer-events-none bg-gradient-to-l from-[oklch(0.11_0.015_265)] to-transparent" />
      </div>

      {/* Filters grid — real asset thumbnails with gradient fallback */}
      <div className="grid grid-cols-3 gap-2 p-4">
        {filters.map((f) => {
          const isActive = activeFilter === f.name;
          const manifestId = FILTER_MANIFEST_MAP[f.name];
          const thumb = manifestId ? getFilterThumbnail(manifestId) : getFilterThumbnail(f.name);
          const hasRealThumb = thumb && !thumb.url.startsWith("linear");
          return (
            <button key={f.name} type="button" onClick={() => applyFilter(f.name)}
              className={`group rounded-xl border overflow-hidden transition-all active:scale-95 ${isActive ? "border-gold/50 shadow-[0_0_12px_-4px_oklch(0.78_0.18_72_/_0.3)]" : "border-border/20 hover:border-border/40"}`}>
              <div className="h-16 w-full relative overflow-hidden">
                {hasRealThumb ? (
                  <img
                    src={thumb.url}
                    alt={f.name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = "none";
                      (e.currentTarget as HTMLImageElement).nextElementSibling?.setAttribute("style", "display:block");
                    }}
                  />
                ) : null}
                <div
                  className="absolute inset-0"
                  style={{ background: f.gradient, display: hasRealThumb ? "none" : "block" }}
                />
              </div>
              <div className="flex items-center justify-between px-2 py-1.5 bg-[oklch(0.12_0.01_265)]">
                <span className="text-[8px] font-medium text-foreground/60">{f.name}</span>
                <div className="flex items-center gap-1">
                  {thumb && (
                    <span className="text-[6px] font-bold px-1 rounded bg-black/30" style={{ color: tierColor(thumb.tier) }}>
                      {TIER_LABELS[thumb.tier]}
                    </span>
                  )}
                  {isActive && <Check className="size-3 text-gold" />}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Intensity slider */}
      {clip && activeFilter && (
        <div className="px-4">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[9px] text-muted-foreground/60">Intensity</span>
            <span className="text-[9px] tabular-nums text-gold/70">{intensity}%</span>
          </div>
          <input type="range" min={0} max={100} value={intensity} onChange={(e) => setIntensity(Number(e.target.value))}
            className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
        </div>
      )}
    </div>
  );
}
