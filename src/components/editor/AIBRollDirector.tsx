import { useState } from "react";
import { Layers, Plus, Check, X, ArrowRight, Sparkles, Eye, Film } from "lucide-react";

interface BRollSuggestion {
  id: string;
  currentTime: string;
  currentShot: string;
  suggestion: string;
  reason: string;
  status: "pending" | "added" | "replaced" | "ignored";
  confidence: number;
}

const SAMPLE_SUGGESTIONS: BRollSuggestion[] = [
  { id: "b1", currentTime: "0:05", currentShot: "Speaker talking head", suggestion: "City skyline wide shot", reason: "Speaker mentions 'the city' — visual reinforces context", status: "pending", confidence: 91 },
  { id: "b2", currentTime: "0:12", currentShot: "Speaker talking head", suggestion: "Close-up hands working", reason: "Speaker describes making something — show the process", status: "pending", confidence: 87 },
  { id: "b3", currentTime: "0:25", currentShot: "Static product shot", suggestion: "People using the product", reason: "Add human element to product description", status: "pending", confidence: 83 },
  { id: "b4", currentTime: "0:38", currentShot: "Speaker talking head", suggestion: "Document/screen recording", reason: "Speaker references data — visual evidence adds credibility", status: "pending", confidence: 79 },
  { id: "b5", currentTime: "0:52", currentShot: "Speaker talking head", suggestion: "Reaction/emotion shot", reason: "Emotional peak in narration — match visual intensity", status: "pending", confidence: 85 },
  { id: "b6", currentTime: "1:05", currentShot: "Transition to black", suggestion: "Slow-motion nature shot", reason: "Pacing suggests breathing room — nature B-roll works well", status: "pending", confidence: 74 },
];

export function AIBRollDirector({ onClose }: { onClose: () => void }) {
  const [suggestions, setSuggestions] = useState<BRollSuggestion[]>(SAMPLE_SUGGESTIONS as BRollSuggestion[]);
  const [analyzing, setAnalyzing] = useState(false);

  const updateStatus = (id: string, status: BRollSuggestion["status"]) => {
    setSuggestions((prev) => prev.map((s) => s.id === id ? { ...s, status } : s));
  };

  const pending = suggestions.filter((s) => s.status === "pending");
  const resolved = suggestions.filter((s) => s.status !== "pending");

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-2">
          <Layers className="size-4 text-gold" />
          <h3 className="text-sm font-bold">B-Roll Director</h3>
          <span className="ml-auto rounded-md bg-purple-500/15 px-1.5 py-0.5 text-[9px] font-bold text-purple-400">PREMIUM+</span>
        </div>
        <p className="text-[10px] text-muted-foreground/50">AI analyzes narration and suggests B-roll to improve visual storytelling.</p>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {pending.length === 0 && resolved.length > 0 ? (
          <div className="text-center py-8">
            <Check className="size-8 text-green-400 mx-auto mb-3" />
            <p className="text-xs text-foreground/70 font-bold">All suggestions reviewed</p>
            <p className="text-[10px] text-muted-foreground/50 mt-1">{resolved.filter((s) => s.status === "added").length} added · {resolved.filter((s) => s.status === "ignored").length} ignored</p>
          </div>
        ) : (
          suggestions.map((s) => (
            <div key={s.id} className={`rounded-xl border p-3 transition-all ${s.status === "added" ? "bg-green-500/5 border-green-500/20" : s.status === "ignored" ? "bg-[oklch(0.12_0.01_265)] border-border/15 opacity-50" : "bg-[oklch(0.12_0.01_265)] border-border/20"}`}>
              <div className="flex items-start gap-3">
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <div className="size-7 rounded-lg bg-[oklch(0.16_0.01_265)] flex items-center justify-center">
                    <Film className="size-3 text-muted-foreground/30" />
                  </div>
                  <ArrowRight className="size-2.5 text-gold" />
                  <div className="size-7 rounded-lg bg-gold/15 flex items-center justify-center">
                    <Sparkles className="size-3 text-gold" />
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[9px] tabular-nums text-gold font-bold">{s.currentTime}</span>
                    <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${s.confidence >= 85 ? "bg-green-500/15 text-green-400" : "bg-yellow-500/15 text-yellow-400"}`}>
                      {s.confidence}%
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground/40 line-through">{s.currentShot}</p>
                  <p className="text-xs font-bold text-foreground/80">{s.suggestion}</p>
                  <p className="text-[10px] text-muted-foreground/50 mt-0.5">{s.reason}</p>
                </div>
              </div>
              {s.status === "pending" && (
                <div className="flex gap-1.5 mt-2">
                  <button type="button" onClick={() => updateStatus(s.id, "added")}
                    className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-green-500/15 py-1.5 text-[9px] font-bold text-green-400 hover:bg-green-500/25 transition-all">
                    <Plus className="size-2.5" /> Add B-Roll
                  </button>
                  <button type="button" onClick={() => updateStatus(s.id, "ignored")}
                    className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-[oklch(0.14_0.01_265)] border border-border/20 py-1.5 text-[9px] font-bold text-muted-foreground/50 hover:bg-[oklch(0.18_0.01_265)] transition-all">
                    <X className="size-2.5" /> Ignore
                  </button>
                </div>
              )}
              {s.status === "added" && (
                <div className="mt-2 flex items-center gap-1 text-[9px] font-bold text-green-400">
                  <Check className="size-3" /> B-Roll added to timeline
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
