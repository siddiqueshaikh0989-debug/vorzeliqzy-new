import { useState, useMemo } from "react";
import { Blend, Play, Check, Wand2 } from "lucide-react";
import { useEditor } from "./EditorContext";
import {
  TRANSITION_REGISTRY,
  getTransitionsByCategory,
  type TransitionDefinition,
} from "./effect-registry";
import { getTransitionThumbnail, TIER_LABELS, getFallbackGradient } from "@/lib/thumbnail-resolver";

const CATEGORIES = ["All", "Basic", "Movement", "Dynamic", "Flash", "Wipe", "Creative"];

export function TransitionsBrowser({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip, setTransitionIn } = useEditor();
  const clip = getSelectedClip();
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedTransition, setSelectedTransition] = useState<TransitionDefinition | null>(null);
  const [duration, setDuration] = useState(0.5);

  const filtered = useMemo(() => getTransitionsByCategory(selectedCategory), [selectedCategory]);

  const activeTransition = clip?.transitionIn;

  const applyTransition = () => {
    if (!selectedClipId || !selectedTransition) return;
    setTransitionIn(selectedClipId, {
      type: selectedTransition.id,
      duration,
      params: {},
    });
    onClose();
  };

  const removeTransition = () => {
    if (!selectedClipId) return;
    setTransitionIn(selectedClipId, null);
  };

  return (
    <div className="pb-6">
      {/* Current transition indicator */}
      {activeTransition && (
        <div className="mx-4 mt-3 p-2 rounded-xl border border-gold/20 bg-gold/[0.04] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Blend className="size-3 text-gold/60" />
            <span className="text-[9px] font-bold text-foreground/60">
              {TRANSITION_REGISTRY.find((t) => t.id === activeTransition.type)?.name ??
                activeTransition.type}
            </span>
            <span className="text-[8px] text-muted-foreground/40">
              ({activeTransition.duration}s)
            </span>
          </div>
          <button
            type="button"
            onClick={removeTransition}
            className="text-[8px] text-red-400/60 hover:text-red-400 font-bold"
          >
            Remove
          </button>
        </div>
      )}

      {/* Category tabs */}
      <div className="no-scrollbar flex gap-1 overflow-x-auto px-4 py-2 border-b border-border/20">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setSelectedCategory(cat);
              setSelectedTransition(null);
            }}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[9px] font-bold transition-all ${
              selectedCategory === cat
                ? "border-gold/40 bg-gold/10 text-gold"
                : "border-border/20 text-muted-foreground/40 hover:text-foreground/60"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Transition grid */}
      <div className="grid grid-cols-3 gap-2 p-4">
        {filtered.map((t) => {
          const isActive = selectedTransition?.id === t.id;
          const isApplied = activeTransition?.type === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTransition(isActive ? null : t)}
              className={`group relative flex flex-col items-center gap-1.5 rounded-xl border p-3 transition-all active:scale-95 ${
                isActive
                  ? "border-gold/40 bg-gold/10"
                  : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)] hover:border-border/30"
              }`}
            >
              {/* Preview box — real asset thumbnail or gradient fallback */}
              {(() => {
                const thumb = getTransitionThumbnail(t.id);
                const bg = thumb ? thumb.url : getFallbackGradient("transition");
                const isGradient = !thumb || bg.startsWith("linear");
                return (
                  <div className="w-full h-14 rounded-lg border border-border/15 flex items-center justify-center overflow-hidden relative">
                    {isGradient ? (
                      <div className="flex w-full h-full" style={{ background: bg }}>
                        <div className="flex-1 bg-gradient-to-br from-blue-900/40 to-purple-900/40" />
                        <div className="flex-1 bg-gradient-to-br from-amber-900/40 to-red-900/40" />
                      </div>
                    ) : (
                      <img
                        src={bg}
                        alt={t.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = "none";
                        }}
                      />
                    )}
                    {/* Preview on hover */}
                    <button
                      type="button"
                      onClick={(e) => e.stopPropagation()}
                      className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <div className="size-6 rounded-full bg-white/20 flex items-center justify-center">
                        <Play className="size-2.5 text-white" />
                      </div>
                    </button>
                    {isActive && (
                      <div className="absolute top-1 right-1 size-4 rounded-full bg-gold flex items-center justify-center">
                        <Check className="size-2.5 text-black" />
                      </div>
                    )}
                    {isApplied && (
                      <div className="absolute top-1 left-1 size-3 rounded-full bg-emerald-500/30 flex items-center justify-center">
                        <Wand2 className="size-2 text-emerald-400" />
                      </div>
                    )}
                    {t.entitlement !== "free" && (
                      <span className="absolute bottom-1 right-1 text-[5px] font-bold text-gold/50 px-1 rounded bg-black/30">
                        {TIER_LABELS[(t.entitlement as "free" | "premium" | "premium_plus") ?? "free"]}
                      </span>
                    )}
                  </div>
                );
              })()}
              <span className="text-[8px] text-muted-foreground/60 font-medium leading-tight text-center">
                {t.name}
              </span>
            </button>
          );
        })}
      </div>

      {/* Duration + Apply */}
      {selectedTransition && (
        <div className="mx-4 p-3 rounded-xl border border-border/20 bg-[oklch(0.11_0.01_265)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[9px] font-bold text-foreground/50">
              {selectedTransition.name}
            </span>
            <span className="text-[10px] tabular-nums text-gold font-bold">{duration}s</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={3}
            step={0.1}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer"
          />
          <div className="flex gap-1 mt-2 flex-wrap">
            {[0.2, 0.3, 0.5, 0.8, 1, 1.5, 2].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDuration(d)}
                className={`rounded-full border px-2 py-1 text-[8px] font-medium transition-all ${
                  duration === d
                    ? "border-gold/30 bg-gold/10 text-gold"
                    : "border-border/15 text-muted-foreground/40"
                }`}
              >
                {d}s
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={applyTransition}
            disabled={!selectedClipId}
            className="w-full mt-3 rounded-xl bg-gold/15 border border-gold/25 px-3 py-2.5 text-[10px] font-bold text-gold hover:bg-gold/25 active:scale-[0.98] transition-all disabled:opacity-30"
          >
            Apply Transition
          </button>
        </div>
      )}

      {!selectedClipId && (
        <div className="mx-4 mt-2 p-3 rounded-xl border border-border/15 bg-[oklch(0.10_0.01_265)] text-center">
          <p className="text-[9px] text-muted-foreground/40">Select a clip to apply a transition</p>
        </div>
      )}
    </div>
  );
}
