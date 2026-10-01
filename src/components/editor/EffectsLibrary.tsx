import { useState, useMemo } from "react";
import {
  Sparkles,
  Check,
  Search,
  Star,
  StarOff,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
} from "lucide-react";
import { useEditor } from "./EditorContext";
import {
  EFFECT_REGISTRY,
  getEffect,
  getDefaultParams,
  renderEffectCSS,
  type EffectDefinition,
  type EffectCategory,
} from "./effect-registry";
import { getVfxThumbnail, TIER_LABELS } from "@/lib/thumbnail-resolver";

/* ─── Category labels ─── */

const CATEGORY_LABELS: Record<EffectCategory, string> = {
  basic: "Basic",
  stylize: "Stylize",
  distortion: "Distortion",
  light: "Light",
  motion: "Motion",
  film: "Film",
  glitch: "Glitch",
  color: "Color",
  particles: "Particles",
  atmospheric: "Atmospheric",
  party: "Party",
  comic: "Comic",
  trending: "Trending",
};

/* ─── CSS preview generator for effect thumbnails ─── */

function EffectPreviewThumb({ effect }: { effect: EffectDefinition }) {
  // Try to get a real asset thumbnail from the manifest
  const thumb = getVfxThumbnail(effect.id);

  if (thumb && !thumb.url.startsWith("linear")) {
    // Real asset thumbnail image available
    return (
      <img
        src={thumb.url}
        alt={effect.name}
        className="w-full h-full object-cover"
        onError={(e) => {
          // Gracefully degrade to CSS filter preview
          (e.target as HTMLImageElement).style.display = "none";
          const parent = (e.target as HTMLImageElement).parentElement;
          if (parent) {
            const fallback = document.createElement("div");
            fallback.className = "w-full h-full";
            const defaultParams = getDefaultParams(effect.id);
            const cssFilter = renderEffectCSS(effect.id, defaultParams);
            fallback.style.background = `linear-gradient(135deg, oklch(0.55 0.12 140), oklch(0.45 0.10 80), oklch(0.50 0.15 200))`;
            fallback.style.filter = cssFilter || "none";
            parent.appendChild(fallback);
          }
        }}
      />
    );
  }

  // Fallback: CSS filter preview on a gradient base
  const defaultParams = getDefaultParams(effect.id);
  const cssFilter = renderEffectCSS(effect.id, defaultParams);
  const baseStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    background: `linear-gradient(135deg, oklch(0.55 0.12 140), oklch(0.45 0.10 80), oklch(0.50 0.15 200))`,
    filter: cssFilter || "none",
    transition: "filter 0.3s ease",
  };

  return <div style={baseStyle} />;
}

/* ─── Main Component ─── */

export function EffectsLibrary({ onClose }: { onClose: () => void }) {
  const {
    selectedClipId,
    getSelectedClip,
    addEffectToClip,
    removeEffectFromClip,
    updateEffectParams,
    updateClip,
  } = useEditor();
  const clip = getSelectedClip();
  const [selectedCategory, setSelectedCategory] = useState<EffectCategory>("stylize");
  const [selectedEffect, setSelectedEffect] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [showFavOnly, setShowFavOnly] = useState(false);

  // Registry-based effect parameters
  const registryEffect = selectedEffect ? getEffect(selectedEffect) : null;
  const currentParams =
    registryEffect && clip
      ? (clip.effectParams[selectedEffect!] ?? getDefaultParams(selectedEffect!))
      : {};

  const appliedEffects = clip?.effects ?? [];

  const toggleFav = (effectId: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(effectId)) next.delete(effectId);
      else next.add(effectId);
      return next;
    });
  };

  // Filtered effects from the registry
  const effects = useMemo(() => {
    const base = search.trim()
      ? EFFECT_REGISTRY.filter((e) => {
          const q = search.toLowerCase();
          return (
            e.name.toLowerCase().includes(q) ||
            e.category.toLowerCase().includes(q) ||
            e.id.includes(q)
          );
        })
      : EFFECT_REGISTRY.filter((e) => e.category === selectedCategory);

    if (showFavOnly) return base.filter((e) => favorites.has(e.id));
    return base;
  }, [search, selectedCategory, showFavOnly, favorites]);

  const categories = useMemo(() => {
    const cats = new Set<EffectCategory>();
    for (const e of EFFECT_REGISTRY) cats.add(e.category);
    return Array.from(cats);
  }, []);

  return (
    <div className="pb-6 max-h-[70vh] flex flex-col overflow-hidden">
      {/* Search bar */}
      <div className="flex items-center gap-2 px-3 pt-3 pb-1 shrink-0">
        <div className="flex-1 flex items-center gap-1.5 rounded-xl bg-[oklch(0.10_0.01_265)] border border-border/20 px-2.5 py-2">
          <Search className="size-3 text-muted-foreground/30" />
          <input
            type="text"
            placeholder={`Search ${EFFECT_REGISTRY.length} effects...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 bg-transparent text-[10px] text-foreground/80 placeholder:text-muted-foreground/30 outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowFavOnly(!showFavOnly)}
          className={`rounded-xl border px-2 py-2 transition-all ${showFavOnly ? "border-gold/30 bg-gold/10 text-gold" : "border-border/20 text-muted-foreground/40"}`}
        >
          <Star className="size-3" />
        </button>
      </div>

      {/* Category tabs — uses registry categories */}
      <div className="no-scrollbar flex gap-1 overflow-x-auto px-3 py-1.5 border-b border-border/20 shrink-0">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setSelectedCategory(cat);
              setSearch("");
              setSelectedEffect(null);
            }}
            className={`shrink-0 rounded-full border px-2.5 py-1 text-[8px] font-bold transition-all ${
              selectedCategory === cat && !search
                ? "border-gold/40 bg-gold/10 text-gold"
                : "border-border/20 text-muted-foreground/40 hover:text-foreground/60"
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* Results count */}
      {search && (
        <div className="px-3 pt-2 text-[9px] text-muted-foreground/40">
          {effects.length} results for "{search}"
        </div>
      )}

      {/* Effects grid — real CSS filter previews */}
      <div className="flex-1 overflow-y-auto">
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 p-3">
          {effects.map((fx) => {
            const isApplied = appliedEffects.includes(fx.id);
            const isSelected = selectedEffect === fx.id;

            return (
              <button
                key={fx.id}
                type="button"
                onClick={() => setSelectedEffect(fx.id)}
                className={`group relative flex flex-col overflow-hidden rounded-xl border transition-all active:scale-95 ${
                  isSelected ? "border-gold/40" : "border-border/15 hover:border-border/30"
                }`}
              >
                {/* Real CSS filter preview thumbnail */}
                <div className="w-full aspect-[4/3] relative overflow-hidden">
                  <EffectPreviewThumb effect={fx} />

                  {/* Entitlement badge + tier label */}
                  {fx.entitlement === "premium" && (
                    <span className="absolute top-1 right-1 rounded px-1 py-px bg-gold/20 text-[6px] font-bold text-gold border border-gold/30">
                      PRO
                    </span>
                  )}
                  {fx.entitlement === "premium_plus" && (
                    <span className="absolute top-1 right-1 rounded px-1 py-px bg-purple-500/20 text-[6px] font-bold text-purple-400 border border-purple-500/30">
                      PRO+
                    </span>
                  )}

                  {/* Applied indicator */}
                  {isApplied && (
                    <span className="absolute top-1 left-1 rounded px-1 py-px bg-emerald-500/30 text-[6px] font-bold text-emerald-400 border border-emerald-500/30">
                      ON
                    </span>
                  )}

                  {/* Selected checkmark */}
                  {isSelected && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <div className="size-5 rounded-full bg-gold flex items-center justify-center">
                        <Check className="size-3 text-black" />
                      </div>
                    </div>
                  )}

                  {/* Favorite button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFav(fx.id);
                    }}
                    className="absolute top-1 left-1 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    {favorites.has(fx.id) ? (
                      <Star className="size-3 text-gold fill-gold" />
                    ) : (
                      <StarOff className="size-3 text-white/40" />
                    )}
                  </button>
                </div>

                {/* Label */}
                <div className="px-1.5 py-1 bg-[oklch(0.12_0.01_265)]">
                  <span className="text-[7px] text-foreground/55 font-medium truncate block">
                    {fx.name}
                  </span>
                  <span className="text-[6px] text-muted-foreground/30 capitalize">
                    {fx.category}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ═══ APPLIED EFFECTS STACK ═══ */}
      {appliedEffects.length > 0 && !selectedEffect && (
        <div className="mx-3 mb-2 p-2 rounded-xl border border-border/20 bg-[oklch(0.10_0.01_265)] shrink-0">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[8px] font-bold text-gold/50 uppercase tracking-wider">
              Effect Stack ({appliedEffects.length})
            </span>
            <span className="text-[7px] text-muted-foreground/30">Drag to reorder</span>
          </div>
          <div className="space-y-1">
            {appliedEffects.map((effectId, idx) => {
              const def = getEffect(effectId);
              return (
                <div
                  key={`${effectId}-${idx}`}
                  className="flex items-center gap-1.5 rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/15 px-2 py-1.5"
                >
                  <span className="text-[7px] text-gold/40 font-bold w-3 text-right">
                    {idx + 1}
                  </span>
                  <Sparkles className="size-2.5 text-gold/30 shrink-0" />
                  <span className="text-[8px] text-foreground/60 flex-1 truncate">
                    {def?.name ?? effectId}
                  </span>
                  <span className="text-[6px] text-muted-foreground/30 capitalize">
                    {def?.category ?? ""}
                  </span>
                  {/* Move up */}
                  <button
                    type="button"
                    onClick={() => {
                      if (!clip || idx === 0) return;
                      const arr = [...clip.effects];
                      [arr[idx - 1], arr[idx]] = [arr[idx]!, arr[idx - 1]!];
                      updateClip(clip.id, { effects: arr });
                    }}
                    className="p-0.5 text-muted-foreground/20 hover:text-foreground/60"
                    disabled={idx === 0}
                  >
                    <ArrowUp className="size-2" />
                  </button>
                  {/* Move down */}
                  <button
                    type="button"
                    onClick={() => {
                      if (!clip || idx === appliedEffects.length - 1) return;
                      const arr = [...clip.effects];
                      [arr[idx], arr[idx + 1]] = [arr[idx + 1]!, arr[idx]!];
                      updateClip(clip.id, { effects: arr });
                    }}
                    className="p-0.5 text-muted-foreground/20 hover:text-foreground/60"
                    disabled={idx === appliedEffects.length - 1}
                  >
                    <ArrowDown className="size-2" />
                  </button>
                  {/* Remove */}
                  <button
                    type="button"
                    onClick={() => {
                      if (clip) removeEffectFromClip(clip.id, effectId);
                    }}
                    className="p-0.5 text-muted-foreground/20 hover:text-red-400"
                  >
                    <EyeOff className="size-2" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Controls for selected effect */}
      {selectedEffect && (
        <div className="mx-3 mb-3 p-3 rounded-xl border border-gold/20 bg-gold/[0.03] space-y-2 shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[9px] font-bold text-foreground/70">
                {registryEffect?.name ?? selectedEffect}
              </span>
              {registryEffect?.description && (
                <span className="text-[7px] text-muted-foreground/40 block mt-0.5">
                  {registryEffect.description}
                </span>
              )}
            </div>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => toggleFav(selectedEffect)}
                className={`rounded-lg p-1 ${favorites.has(selectedEffect) ? "text-gold" : "text-muted-foreground/30"}`}
              >
                <Star className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!clip || !selectedEffect) return;
                  if (appliedEffects.includes(selectedEffect)) {
                    removeEffectFromClip(clip.id, selectedEffect);
                  } else {
                    addEffectToClip(clip.id, selectedEffect);
                    // Initialize with default params
                    const defaults = getDefaultParams(selectedEffect);
                    if (Object.keys(defaults).length > 0) {
                      updateEffectParams(clip.id, selectedEffect, defaults);
                    }
                  }
                }}
                className="text-[8px] rounded-lg bg-gold/15 px-2.5 py-1 text-gold border border-gold/25 font-bold"
              >
                {appliedEffects.includes(selectedEffect) ? "Remove" : "Apply"}
              </button>
            </div>
          </div>

          {/* Registry effect parameters */}
          {registryEffect &&
            registryEffect.params.length > 0 &&
            appliedEffects.includes(selectedEffect) && (
              <div className="space-y-2 pt-1 border-t border-border/15">
                <span className="text-[8px] font-bold text-gold/50 uppercase tracking-wider">
                  Parameters
                </span>
                {registryEffect.params.map((param) => {
                  const val = currentParams[param.id] ?? param.default;
                  if (param.type === "slider" && typeof val === "number") {
                    return (
                      <div key={param.id}>
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="text-[8px] text-muted-foreground/60">{param.label}</span>
                          <span className="text-[8px] tabular-nums text-gold/70">
                            {val}
                            {param.unit ?? ""}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={param.min ?? 0}
                          max={param.max ?? 100}
                          step={param.step ?? 1}
                          value={val}
                          onChange={(e) => {
                            if (!clip || !selectedEffect) return;
                            const newParams = {
                              ...currentParams,
                              [param.id]: Number(e.target.value),
                            };
                            updateEffectParams(clip.id, selectedEffect, newParams);
                          }}
                          className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer"
                        />
                      </div>
                    );
                  }
                  if (param.type === "toggle" && typeof val === "boolean") {
                    return (
                      <div key={param.id} className="flex items-center justify-between">
                        <span className="text-[8px] text-muted-foreground/60">{param.label}</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (!clip || !selectedEffect) return;
                            const newParams = { ...currentParams, [param.id]: !val };
                            updateEffectParams(clip.id, selectedEffect, newParams);
                          }}
                          className={`w-8 h-4 rounded-full transition-all ${val ? "bg-gold" : "bg-[oklch(0.18_0.01_265)]"}`}
                        >
                          <div
                            className={`size-3 rounded-full bg-white shadow-sm transition-transform mt-0.5 ${val ? "translate-x-4" : "translate-x-0.5"}`}
                          />
                        </button>
                      </div>
                    );
                  }
                  return null;
                })}
              </div>
            )}
        </div>
      )}
    </div>
  );
}
