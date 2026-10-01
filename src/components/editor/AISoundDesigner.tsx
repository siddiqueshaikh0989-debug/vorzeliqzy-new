import { useState } from "react";
import { Volume2, Sparkles, Play, Pause, Wand2, Zap, ChevronRight } from "lucide-react";

interface SFXSuggestion {
  id: string;
  timestamp: string;
  visualEvent: string;
  suggestedSFX: string;
  category: string;
  confidence: number;
  applied: boolean;
}

const SFX_SUGGESTIONS: SFXSuggestion[] = [
  { id: "s1", timestamp: "00:02.1", visualEvent: "Camera zoom in", suggestedSFX: "Whoosh (medium)", category: "motion", confidence: 92, applied: false },
  { id: "s2", timestamp: "00:05.3", visualEvent: "Scene transition", suggestedSFX: "Swipe transition SFX", category: "transition", confidence: 88, applied: false },
  { id: "s3", timestamp: "00:08.7", visualEvent: "Text appears on screen", suggestedSFX: "Typewriter click", category: "text", confidence: 85, applied: false },
  { id: "s4", timestamp: "00:12.4", visualEvent: "Fast motion / whip pan", suggestedSFX: "Whoosh (fast)", category: "motion", confidence: 95, applied: false },
  { id: "s5", timestamp: "00:15.0", visualEvent: "Impact / landing", suggestedSFX: "Bass impact hit", category: "impact", confidence: 90, applied: false },
  { id: "s6", timestamp: "00:18.2", visualEvent: "Flash effect", suggestedSFX: "Flash burst SFX", category: "effect", confidence: 87, applied: false },
  { id: "s7", timestamp: "00:22.1", visualEvent: "Slow motion segment", suggestedSFX: "Ambient pad (slow)", category: "atmosphere", confidence: 82, applied: false },
  { id: "s8", timestamp: "00:28.5", visualEvent: "Fade to black", suggestedSFX: "Fade out reverb", category: "transition", confidence: 91, applied: false },
  { id: "s9", timestamp: "00:32.0", visualEvent: "Logo / brand reveal", suggestedSFX: "Cinematic reveal", category: "branding", confidence: 89, applied: false },
  { id: "s10", timestamp: "00:35.8", visualEvent: "Door opens", suggestedSFX: "Door creak (subtle)", category: "realistic", confidence: 78, applied: false },
];

const SFX_CATEGORIES = [
  { id: "all", label: "All", icon: "🎵" },
  { id: "motion", label: "Motion", icon: "💨" },
  { id: "transition", label: "Transition", icon: "🔀" },
  { id: "impact", label: "Impact", icon: "💥" },
  { id: "effect", label: "Effect", icon: "✨" },
  { id: "atmosphere", label: "Atmosphere", icon: "🌊" },
  { id: "text", label: "Text", icon: "✏️" },
  { id: "branding", label: "Branding", icon: "🏷️" },
  { id: "realistic", label: "Realistic", icon: "🎬" },
];

export function AISoundDesigner({ onClose }: { onClose: () => void }) {
  const [suggestions, setSuggestions] = useState(SFX_SUGGESTIONS);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [analyzing, setAnalyzing] = useState(false);
  const [playingSFX, setPlayingSFX] = useState<string | null>(null);
  const [expandedSuggestion, setExpandedSuggestion] = useState<string | null>(null);

  const filtered = suggestions.filter(s => selectedCategory === "all" || s.category === selectedCategory);
  const appliedCount = suggestions.filter(s => s.applied).length;

  const analyze = () => {
    setAnalyzing(true);
    setTimeout(() => setAnalyzing(false), 3000);
  };

  const toggleApplied = (id: string) => {
    setSuggestions(prev => prev.map(s => s.id === id ? { ...s, applied: !s.applied } : s));
  };

  const applyAll = () => {
    setSuggestions(prev => prev.map(s => ({ ...s, applied: true })));
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header stats */}
      <div className="px-3 py-2 border-b border-border/30 flex items-center justify-between">
        <div>
          <p className="text-[11px] font-bold text-foreground">{suggestions.length} events detected</p>
          <p className="text-[9px] text-muted-foreground">{appliedCount}/{suggestions.length} SFX applied</p>
        </div>
        <button
          onClick={analyze}
          disabled={analyzing}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-ember/10 text-ember text-[9px] font-semibold hover:bg-ember/20 transition-colors"
        >
          {analyzing ? <div className="w-2.5 h-2.5 border-2 border-ember/30 border-t-ember rounded-full animate-spin" /> : <Wand2 className="size-2.5" />}
          {analyzing ? "Scanning..." : "AI Detect Events"}
        </button>
      </div>

      {/* Category tabs */}
      <div className="flex gap-1 p-2 border-b border-border/30 overflow-x-auto no-scrollbar">
        {SFX_CATEGORIES.map(cat => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.id)}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-semibold whitespace-nowrap transition-all ${
              selectedCategory === cat.id ? "bg-ember/20 text-ember" : "bg-surface-raised text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>{cat.icon}</span>
            {cat.label}
          </button>
        ))}
      </div>

      {/* Suggestions list */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-3 space-y-2">
        {filtered.map(suggestion => {
          const isExpanded = expandedSuggestion === suggestion.id;
          return (
            <div key={suggestion.id} className="space-y-1">
              <button
                onClick={() => setExpandedSuggestion(isExpanded ? null : suggestion.id)}
                className={`w-full p-2.5 rounded-xl border text-left transition-all ${
                  suggestion.applied
                    ? "border-emerald-500/40 bg-emerald-500/5"
                    : isExpanded
                    ? "border-ember/60 bg-ember/10"
                    : "border-border/30 bg-surface-raised hover:border-border/50"
                }`}
              >
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-surface flex items-center justify-center shrink-0">
                    <Volume2 className={`size-3.5 ${suggestion.applied ? "text-emerald-400" : "text-muted-foreground"}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[10px] font-bold text-foreground truncate">{suggestion.suggestedSFX}</p>
                      {suggestion.applied && <span className="text-[7px] px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold">APPLIED</span>}
                    </div>
                    <p className="text-[8px] text-muted-foreground">"{suggestion.visualEvent}" at {suggestion.timestamp}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`text-[8px] font-bold ${suggestion.confidence >= 90 ? "text-emerald-400" : suggestion.confidence >= 80 ? "text-amber-400" : "text-muted-foreground"}`}>
                      {suggestion.confidence}%
                    </div>
                    <span className="text-[7px] text-muted-foreground">confidence</span>
                  </div>
                </div>
              </button>

              {isExpanded && (
                <div className="ml-5 p-2.5 rounded-xl bg-surface border border-border/30 space-y-2">
                  <div className="grid grid-cols-2 gap-2 text-[9px]">
                    <div>
                      <span className="text-muted-foreground">Visual Event:</span>
                      <p className="text-foreground/80">{suggestion.visualEvent}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Timestamp:</span>
                      <p className="text-foreground/80 font-mono">{suggestion.timestamp}</p>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={(e) => { e.stopPropagation(); setPlayingSFX(playingSFX === suggestion.id ? null : suggestion.id); }}
                      className="flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-raised border border-border/30 text-[9px] text-foreground hover:bg-surface transition-colors"
                    >
                      {playingSFX === suggestion.id ? <Pause className="size-2.5" /> : <Play className="size-2.5" />}
                      Preview
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); toggleApplied(suggestion.id); }}
                      className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-semibold transition-colors ${
                        suggestion.applied
                          ? "bg-emerald-500/20 text-emerald-400"
                          : "bg-ember/10 text-ember hover:bg-ember/20"
                      }`}
                    >
                      {suggestion.applied ? "✓ Applied" : "Apply"}
                    </button>
                    <button className="flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-raised border border-border/30 text-[9px] text-foreground hover:bg-surface transition-colors">
                      Swap
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer actions */}
      <div className="p-3 border-t border-border/30 space-y-2">
        <div className="flex gap-2">
          <button
            onClick={applyAll}
            className="flex-1 py-2 rounded-xl bg-surface border border-border/30 text-[10px] font-semibold text-foreground hover:bg-surface-raised transition-colors"
          >
            Apply All ({suggestions.length})
          </button>
          <button className="flex-1 py-2 rounded-xl bg-ember text-[10px] font-bold text-white hover:bg-ember/90 transition-colors flex items-center justify-center gap-1">
            <Sparkles className="size-3" />
            Apply Selected ({appliedCount})
          </button>
        </div>
      </div>
    </div>
  );
}
