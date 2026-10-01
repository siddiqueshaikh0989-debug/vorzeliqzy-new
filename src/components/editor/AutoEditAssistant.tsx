import { useState, useCallback, useEffect } from "react";
import {
  Sparkles, Scissors, Wand2, Zap, Type, VolumeX, Music,
  Check, RotateCcw, Loader2, Eye, ChevronDown, ChevronRight,
} from "lucide-react";

interface Suggestion {
  id: string;
  type: "cut" | "transition" | "effect" | "zoom" | "motion" | "caption" | "silence" | "beat";
  label: string;
  time: string;
  desc: string;
  approved: boolean;
  icon: typeof Scissors;
}

const SUGGESTION_TYPES = [
  { type: "cut" as const, label: "Where to Cut", icon: Scissors, color: "text-gold" },
  { type: "transition" as const, label: "Transitions", icon: Wand2, color: "text-purple-400" },
  { type: "effect" as const, label: "Effects", icon: Sparkles, color: "text-pink-400" },
  { type: "zoom" as const, label: "Zoom", icon: Eye, color: "text-blue-400" },
  { type: "motion" as const, label: "Motion", icon: Zap, color: "text-orange-400" },
  { type: "caption" as const, label: "Captions", icon: Type, color: "text-teal" },
  { type: "silence" as const, label: "Silence Removal", icon: VolumeX, color: "text-red-400" },
  { type: "beat" as const, label: "Beat Cuts", icon: Music, color: "text-lime" },
];

export function AutoEditAssistant({ onClose }: { onClose: () => void }) {
  const [analyzing, setAnalyzing] = useState(false);
  const [stage, setStage] = useState(0);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [expandedType, setExpandedType] = useState<string | null>(null);
  const [selectAll, setSelectAll] = useState(true);

  const stages = [
    "Analyzing timeline structure",
    "Detecting scene changes",
    "Measuring audio energy",
    "Identifying visual interest",
    "Detecting beats and rhythm",
    "Analyzing pacing and flow",
    "Generating suggestions",
    "Ranking recommendations",
  ];

  const generateSuggestions = useCallback(() => {
    setAnalyzing(true);
    setStage(0);
    setSuggestions([]);
  }, []);

  useEffect(() => {
    if (!analyzing) return;
    if (stage >= stages.length) {
      const done = setTimeout(() => {
        const allSuggestions: Suggestion[] = [
          { id: "s1", type: "cut", label: "Split at 8.4s", time: "00:08:12", desc: "Scene change detected between market footage", approved: true, icon: Scissors },
          { id: "s2", type: "cut", label: "Split at 14.1s", time: "00:14:03", desc: "Major movement transition point", approved: true, icon: Scissors },
          { id: "s3", type: "transition", label: "Add dissolve at 8.4s", time: "00:08:12", desc: "Smooth transition between scenes", approved: true, icon: Wand2 },
          { id: "s4", type: "transition", label: "Add slide at 14.1s", time: "00:14:03", desc: "Dynamic transition for finale", approved: false, icon: Wand2 },
          { id: "s5", type: "effect", label: "Add light leak at 2s", time: "00:02:00", desc: "Enhance opening energy", approved: true, icon: Sparkles },
          { id: "s6", type: "effect", label: "Add motion blur at 14s", time: "00:14:00", desc: "Cinematic motion enhancement", approved: false, icon: Sparkles },
          { id: "s7", type: "zoom", label: "Punch zoom at 8.4s", time: "00:08:12", desc: "Emphasize scene transition", approved: true, icon: Eye },
          { id: "s8", type: "motion", label: "Slow push at 10s", time: "00:10:00", desc: "Dynamic movement for engagement", approved: false, icon: Zap },
          { id: "s9", type: "caption", label: "Add hook caption at 0s", time: "00:00:00", desc: "Opening text for viewer retention", approved: true, icon: Type },
          { id: "s10", type: "silence", label: "Remove silence at 5.2s", time: "00:05:06", desc: "0.8s silent gap in voice track", approved: false, icon: VolumeX },
          { id: "s11", type: "beat", label: "Beat cut at 3.2s", time: "00:03:06", desc: "Strong beat detected — cut for impact", approved: true, icon: Music },
          { id: "s12", type: "beat", label: "Beat cut at 6.4s", time: "00:06:12", desc: "Beat-aligned cut for rhythm", approved: true, icon: Music },
        ];
        setSuggestions(allSuggestions);
        setAnalyzing(false);
      }, 500);
      return () => clearTimeout(done);
    }
    const id = setTimeout(() => setStage((s) => s + 1), 500 + Math.random() * 300);
    return () => clearTimeout(id);
  }, [analyzing, stage, stages.length]);

  const toggleSuggestion = (id: string) => {
    setSuggestions((prev) => prev.map((s) => s.id === id ? { ...s, approved: !s.approved } : s));
  };

  const approvedCount = suggestions.filter((s) => s.approved).length;

  const grouped = SUGGESTION_TYPES.map((st) => ({
    ...st,
    items: suggestions.filter((s) => s.type === st.type),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="flex flex-col max-h-[70vh] overflow-hidden">
      {/* Analyze button */}
      <div className="px-3 pt-3 pb-2 shrink-0">
        <button type="button" onClick={generateSuggestions} disabled={analyzing}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold/15 to-primary/10 border border-gold/25 px-4 py-3 text-[11px] font-bold text-gold transition-all hover:from-gold/25 hover:to-primary/15 active:scale-[0.98] disabled:opacity-50">
          {analyzing ? (
            <><Loader2 className="size-3.5 animate-spin" /> Analyzing... {Math.round((stage / stages.length) * 100)}%</>
          ) : suggestions.length > 0 ? (
            <><RotateCcw className="size-3.5" /> Re-analyze Timeline</>
          ) : (
            <><Sparkles className="size-3.5" /> Analyze Timeline & Suggest Edits</>
          )}
        </button>
      </div>

      {/* Progress */}
      {analyzing && (
        <div className="px-3 pb-2 space-y-0.5 shrink-0">
          {stages.map((s, i) => (
            <div key={s} className={`flex items-center gap-1.5 text-[8px] px-2 py-0.5 rounded transition-all ${i < stage ? "text-lime" : i === stage ? "text-gold font-bold" : "text-muted-foreground/20"}`}>
              {i < stage ? <Check className="size-2" /> : i === stage ? <Loader2 className="size-2 animate-spin" /> : <div className="size-1 rounded-full bg-muted-foreground/15" />}
              {s}
            </div>
          ))}
        </div>
      )}

      {/* Suggestions */}
      {suggestions.length > 0 && !analyzing && (
        <>
          {/* Summary bar */}
          <div className="flex items-center justify-between px-3 py-1.5 border-b border-border/20 shrink-0">
            <span className="text-[9px] font-bold text-foreground/60">{approvedCount}/{suggestions.length} approved</span>
            <div className="flex gap-1">
              <button type="button" onClick={() => { setSuggestions((prev) => prev.map((s) => ({ ...s, approved: true }))); }}
                className="text-[8px] text-gold/60 hover:text-gold">Select All</button>
              <span className="text-muted-foreground/20">·</span>
              <button type="button" onClick={() => { setSuggestions((prev) => prev.map((s) => ({ ...s, approved: false }))); }}
                className="text-[8px] text-muted-foreground/40">None</button>
            </div>
          </div>

          {/* Grouped suggestions */}
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
            {grouped.map((group) => (
              <div key={group.type} className="rounded-xl border border-border/15 bg-[oklch(0.09_0.01_265)] overflow-hidden">
                <button type="button" onClick={() => setExpandedType(expandedType === group.type ? null : group.type)}
                  className="flex items-center gap-1.5 w-full px-2.5 py-2">
                  {expandedType === group.type ? <ChevronDown className="size-2.5 text-gold/50" /> : <ChevronRight className="size-2.5 text-muted-foreground/40" />}
                  <group.icon className={`size-3 ${group.color}`} />
                  <span className="text-[9px] font-bold text-foreground/60">{group.label}</span>
                  <span className="ml-auto text-[8px] text-muted-foreground/30">{group.items.length}</span>
                </button>
                {expandedType === group.type && (
                  <div className="px-2.5 pb-2 space-y-1">
                    {group.items.map((item) => (
                      <button key={item.id} type="button" onClick={() => toggleSuggestion(item.id)}
                        className={`flex items-center gap-2 w-full rounded-lg border px-2 py-1.5 text-left transition-all ${item.approved ? "border-gold/20 bg-gold/[0.04]" : "border-border/10 opacity-50"}`}>
                        <div className={`size-3.5 rounded flex items-center justify-center border transition-all ${item.approved ? "bg-gold border-gold" : "border-border/30"}`}>
                          {item.approved && <Check className="size-2 text-black" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[9px] font-semibold text-foreground/70">{item.label}</p>
                          <p className="text-[7px] text-muted-foreground/35">{item.desc}</p>
                        </div>
                        <span className="text-[7px] text-gold/40 tabular-nums font-mono">{item.time}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Apply */}
          <div className="px-3 py-2 border-t border-border/20 shrink-0">
            <button type="button" className="w-full rounded-xl bg-gold/10 border border-gold/20 py-2.5 text-[10px] font-bold text-gold/80">
              Apply {approvedCount} Suggestion{approvedCount !== 1 ? "s" : ""} to Timeline
            </button>
          </div>
        </>
      )}

      {/* Empty state */}
      {suggestions.length === 0 && !analyzing && (
        <div className="flex flex-col items-center justify-center py-8 text-center flex-1">
          <div className="grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-gold/10 to-primary/10 border border-gold/15 mb-3">
            <Sparkles className="size-6 text-gold/40" />
          </div>
          <p className="text-[12px] font-bold text-foreground/60 mb-1">Auto Edit Assistant</p>
          <p className="text-[9px] text-muted-foreground/40 max-w-[200px]">
            Analyze your timeline and get smart suggestions for cuts, transitions, effects, zoom, captions, and more.
          </p>
        </div>
      )}
    </div>
  );
}
