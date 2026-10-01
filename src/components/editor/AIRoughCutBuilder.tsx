import { useState } from "react";
import { Scissors, Check, X, Minus, Play, Eye, Trash2, AlertTriangle } from "lucide-react";

interface FootageClip {
  id: string;
  label: string;
  duration: string;
  type: "video" | "photo" | "audio";
  rating: "strong" | "good" | "weak" | "duplicate" | "pause" | "bad-take";
  confidence: number;
  note: string;
}

const SAMPLE_FOOTAGE: FootageClip[] = [
  { id: "f1", label: "Opening wide shot", duration: "0:00–0:08", type: "video", rating: "strong", confidence: 94, note: "Great establishing shot with strong composition" },
  { id: "f2", label: "Intro dialogue take 1", duration: "0:08–0:15", type: "video", rating: "strong", confidence: 91, note: "Clear dialogue, good energy" },
  { id: "f3", label: "Intro dialogue take 2", duration: "0:15–0:22", type: "video", rating: "duplicate", confidence: 88, note: "Similar to take 1 but slightly better audio" },
  { id: "f4", label: "Long pause", duration: "0:22–0:26", type: "video", rating: "pause", confidence: 96, note: "4s dead air — no useful content" },
  { id: "f5", label: "Action sequence A", duration: "0:26–0:38", type: "video", rating: "strong", confidence: 89, note: "High energy, well-framed" },
  { id: "f6", label: "Action sequence B", duration: "0:38–0:48", type: "video", rating: "good", confidence: 76, note: "Decent but slightly shaky" },
  { id: "f7", label: "Reaction shot", duration: "0:48–0:52", type: "video", rating: "strong", confidence: 92, note: "Genuine reaction — great for engagement" },
  { id: "f8", label: "B-roll cityscape", duration: "0:52–1:00", type: "video", rating: "good", confidence: 82, note: "Nice establishing B-roll" },
  { id: "f9", label: "Bad lighting take", duration: "1:00–1:08", type: "video", rating: "bad-take", confidence: 85, note: "Significantly underexposed" },
  { id: "f10", label: "Key reveal moment", duration: "1:08–1:15", type: "video", rating: "strong", confidence: 93, note: "Critical story moment — must keep" },
  { id: "f11", label: "Wind noise clip", duration: "1:15–1:22", type: "audio", rating: "bad-take", confidence: 90, note: "Heavy wind noise obscures audio" },
  { id: "f12", label: "Closing statement", duration: "1:22–1:30", type: "video", rating: "strong", confidence: 87, note: "Solid closing with clear CTA" },
];

const RATING_CONFIG: Record<string, { label: string; color: string; bgColor: string; icon: typeof Check }> = {
  strong: { label: "KEEP", color: "text-green-400", bgColor: "bg-green-500/15 border-green-500/30", icon: Check },
  good: { label: "KEEP", color: "text-green-400", bgColor: "bg-green-500/10 border-green-500/20", icon: Check },
  duplicate: { label: "MAYBE", color: "text-yellow-400", bgColor: "bg-yellow-500/10 border-yellow-500/20", icon: Minus },
  pause: { label: "REMOVE", color: "text-red-400", bgColor: "bg-red-500/10 border-red-500/20", icon: X },
  "bad-take": { label: "REMOVE", color: "text-red-400", bgColor: "bg-red-500/10 border-red-500/20", icon: Trash2 },
  weak: { label: "MAYBE", color: "text-yellow-400", bgColor: "bg-yellow-500/10 border-yellow-500/20", icon: Minus },
};

export function AIRoughCutBuilder({ onClose }: { onClose: () => void }) {
  const [clips, setClips] = useState(SAMPLE_FOOTAGE);
  const [analyzing, setAnalyzing] = useState(false);
  const [filter, setFilter] = useState<"all" | "strong" | "good" | "duplicate" | "pause" | "bad-take">("all");

  const analyzed = clips.length > 0;
  const filtered = filter === "all" ? clips : clips.filter((c) => c.rating === filter);
  const counts = {
    strong: clips.filter((c) => c.rating === "strong").length,
    good: clips.filter((c) => c.rating === "good").length,
    duplicate: clips.filter((c) => c.rating === "duplicate").length,
    pause: clips.filter((c) => c.rating === "pause").length,
    "bad-take": clips.filter((c) => c.rating === "bad-take").length,
  };

  const updateRating = (id: string, rating: FootageClip["rating"]) => {
    setClips((prev) => prev.map((c) => c.id === id ? { ...c, rating } : c));
  };

  const runAnalysis = () => {
    setAnalyzing(true);
    setTimeout(() => setAnalyzing(false), 2000);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-2">
          <Scissors className="size-4 text-gold" />
          <h3 className="text-sm font-bold">Rough Cut Builder</h3>
          <span className="ml-auto rounded-md bg-purple-500/15 px-1.5 py-0.5 text-[9px] font-bold text-purple-400">PREMIUM+</span>
        </div>
        {analyzed && (
          <div className="flex gap-1 flex-wrap">
            {(["all", "strong", "good", "duplicate", "pause", "bad-take"] as const).map((f) => (
              <button key={f} type="button" onClick={() => setFilter(f)}
                className={`rounded-full px-2 py-1 text-[9px] font-bold transition-all ${filter === f ? "bg-gold/15 border border-gold/30 text-gold" : "border border-border/20 text-muted-foreground/40"}`}>
                {f === "all" ? `All (${clips.length})` : f === "strong" ? `Strong (${counts.strong})` : f === "good" ? `Good (${counts.good})` : f === "duplicate" ? `Dup (${counts.duplicate})` : f === "pause" ? `Pauses (${counts.pause})` : `Bad (${counts["bad-take"]})`}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {!analyzed ? (
          <div className="text-center py-8">
            <Scissors className="size-8 text-muted-foreground/20 mx-auto mb-3" />
            <p className="text-xs text-muted-foreground/50 mb-4">AI analyzes all footage and suggests what to keep, consider, or remove.</p>
            <button type="button" onClick={runAnalysis} disabled={analyzing}
              className="rounded-xl bg-gold/15 px-4 py-2.5 text-xs font-bold text-gold hover:bg-gold/25 transition-colors disabled:opacity-40">
              {analyzing ? "⟳ Analyzing footage..." : "✨ Analyze Footage"}
            </button>
          </div>
        ) : (
          filtered.map((clip) => {
            const config = RATING_CONFIG[clip.rating]!;
            const Icon = config.icon;
            return (
              <div key={clip.id} className={`rounded-xl border p-3 transition-all ${config.bgColor}`}>
                <div className="flex items-start gap-3">
                  <div className="shrink-0 mt-0.5">
                    <div className="flex gap-0.5">
                      {(["strong", "good", "duplicate", "pause", "bad-take"] as const).map((r) => {
                        const rc = RATING_CONFIG[r]!;
                        const RIcon = rc.icon;
                        return (
                          <button key={r} type="button" onClick={() => updateRating(clip.id, r)}
                            className={`size-5 rounded flex items-center justify-center transition-all ${clip.rating === r ? rc.bgColor + " border" : "bg-[oklch(0.14_0.01_265)] border border-transparent hover:bg-[oklch(0.18_0.01_265)]"}`}
                            title={RATING_CONFIG[r]?.label}>
                            <RIcon className={`size-2.5 ${clip.rating === r ? rc.color : "text-muted-foreground/30"}`} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <p className="text-xs font-bold text-foreground/80 truncate">{clip.label}</p>
                      <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${config.color} ${config.bgColor.split(" ").slice(0, 1).join(" ")}`}>
                        {config.label}
                      </span>
                    </div>
                    <p className="text-[10px] text-muted-foreground/50">{clip.note}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[9px] text-muted-foreground/30 tabular-nums">{clip.duration}</span>
                      <span className="text-[9px] text-muted-foreground/20">•</span>
                      <span className="text-[9px] text-muted-foreground/30">{clip.type}</span>
                      <span className="text-[9px] text-muted-foreground/20">•</span>
                      <span className={`text-[9px] font-bold ${clip.confidence >= 85 ? "text-green-400" : "text-yellow-400"}`}>{clip.confidence}%</span>
                    </div>
                  </div>
                  <button type="button" className="shrink-0 rounded-lg p-1 text-muted-foreground/30 hover:text-foreground/50">
                    <Play className="size-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {analyzed && (
        <div className="p-3 border-t border-border/20 shrink-0">
          <div className="flex gap-2">
            <div className="flex-1 text-center">
              <p className="text-[10px] text-muted-foreground/50">Keep: {counts.strong + counts.good}</p>
            </div>
            <div className="flex-1 text-center">
              <p className="text-[10px] text-yellow-400/70">Maybe: {counts.duplicate}</p>
            </div>
            <div className="flex-1 text-center">
              <p className="text-[10px] text-red-400/70">Remove: {counts.pause + counts["bad-take"]}</p>
            </div>
          </div>
          <button type="button" className="w-full mt-2 rounded-xl bg-gold/15 py-2.5 text-xs font-bold text-gold hover:bg-gold/25 transition-all">
            Build Rough Cut from Selection
          </button>
        </div>
      )}
    </div>
  );
}
