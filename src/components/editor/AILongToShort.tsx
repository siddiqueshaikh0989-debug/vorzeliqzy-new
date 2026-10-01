import { useState } from "react";
import {
  Smartphone, Film, Scissors, Sparkles, Check, Loader2, Play,
  Clock, Plus, Download, Eye, Volume2, Type, Zap,
} from "lucide-react";

interface ShortFormResult {
  id: string;
  title: string;
  duration: string;
  platform: string;
  views: string;
  thumbnail: string;
  clips: number;
  hasCaptions: boolean;
}

const sampleResults: ShortFormResult[] = [
  { id: "r1", title: "Best Market Moment", duration: "0:32", platform: "TikTok", views: "High potential", thumbnail: "linear-gradient(135deg, oklch(0.3 0.08 260), oklch(0.2 0.06 280))", clips: 4, hasCaptions: true },
  { id: "r2", title: "Food Stall Highlight", duration: "0:45", platform: "Reels", views: "High potential", thumbnail: "linear-gradient(135deg, oklch(0.3 0.06 47), oklch(0.2 0.05 60))", clips: 6, hasCaptions: true },
  { id: "r3", title: "Quick Tour", duration: "0:15", platform: "Shorts", views: "Medium potential", thumbnail: "linear-gradient(135deg, oklch(0.3 0.07 140), oklch(0.2 0.05 160))", clips: 3, hasCaptions: false },
];

export function AILongToShort({ onClose }: { onClose: () => void }) {
  const [analyzing, setAnalyzing] = useState(false);
  const [results, setResults] = useState<ShortFormResult[]>([]);
  const [targetDuration, setTargetDuration] = useState("30s");
  const [numEdits, setNumEdits] = useState(3);
  const [addCaptions, setAddCaptions] = useState(true);

  const startAnalysis = () => {
    setAnalyzing(true);
    setTimeout(() => {
      setResults(sampleResults.slice(0, numEdits));
      setAnalyzing(false);
    }, 3000);
  };

  return (
    <div className="pb-6">
      <div className="px-4 py-2 border-b border-border/20 bg-gradient-to-r from-purple-500/[0.06] to-pink-500/[0.06]">
        <div className="flex items-center gap-2">
          <Smartphone className="size-4 text-pink-400" />
          <div className="flex-1">
            <p className="text-[10px] font-bold text-foreground/70">AI Long-to-Short Studio</p>
            <p className="text-[8px] text-muted-foreground/40">Premium+ · Convert long videos into multiple short-form edits</p>
          </div>
          <span className="text-[7px] rounded-full bg-purple-500/10 text-purple-400 px-2 py-0.5 font-bold">PREMIUM+</span>
        </div>
      </div>

      {/* Settings */}
      <div className="px-4 my-3 space-y-3">
        <div>
          <label className="text-[8px] text-muted-foreground/40 block mb-1">Target Duration</label>
          <div className="flex gap-1.5">
            {["15s", "30s", "60s", "90s"].map((d) => (
              <button key={d} type="button" onClick={() => setTargetDuration(d)}
                className={`flex-1 rounded-lg border py-1.5 text-[9px] font-medium transition-all ${targetDuration === d ? "border-gold/40 bg-gold/10 text-gold" : "border-border/25 text-muted-foreground/50"}`}>{d}</button>
            ))}
          </div>
        </div>
        <div>
          <label className="text-[8px] text-muted-foreground/40 block mb-1">Number of Edits: {numEdits}</label>
          <input type="range" min={1} max={5} value={numEdits} onChange={(e) => setNumEdits(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
        </div>
        <button type="button" onClick={() => setAddCaptions(!addCaptions)} className="flex items-center justify-between w-full rounded-lg border border-border/20 bg-[oklch(0.11_0.01_265)] px-3 py-2">
          <span className="text-[9px] text-foreground/60">Auto-generate captions</span>
          <div className={`w-7 h-3.5 rounded-full transition-all relative ${addCaptions ? "bg-gold" : "bg-[oklch(0.22_0.01_265)]"}`}>
            <div className={`absolute top-0.5 size-2.5 rounded-full bg-white shadow transition-all ${addCaptions ? "left-3.5" : "left-0.5"}`} />
          </div>
        </button>
      </div>

      {/* Analyzing State */}
      {analyzing && (
        <div className="px-4 mb-3">
          <div className="rounded-xl border border-purple-500/15 bg-purple-500/[0.03] p-4 text-center">
            <Loader2 className="size-6 text-purple-400 animate-spin mx-auto mb-2" />
            <p className="text-[10px] font-bold text-purple-400">Analyzing video...</p>
            <p className="text-[8px] text-muted-foreground/40 mt-1">Detecting highlights, speakers, and key moments</p>
          </div>
        </div>
      )}

      {/* Results */}
      {results.length > 0 && (
        <div className="px-4 space-y-2">
          <p className="text-[9px] font-bold text-foreground/60">Generated Short-form Edits</p>
          {results.map((r) => (
            <div key={r.id} className="rounded-xl border border-border/20 overflow-hidden">
              <div className="flex items-stretch">
                <div className="w-20 h-20 shrink-0 relative" style={{ background: r.thumbnail }}>
                  <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                    <Play className="size-4 text-white/70" />
                  </div>
                  <span className="absolute bottom-1 right-1 text-[7px] font-bold bg-black/60 text-white/70 px-1 py-0.5 rounded">{r.duration}</span>
                </div>
                <div className="flex-1 p-2.5">
                  <p className="text-[10px] font-bold text-foreground/70">{r.title}</p>
                  <p className="text-[8px] text-muted-foreground/40">{r.platform} · {r.clips} clips · {r.views}</p>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    {r.hasCaptions && <span className="text-[7px] bg-teal/10 text-teal px-1.5 py-0.5 rounded-full">Captions</span>}
                    <span className="text-[7px] bg-gold/10 text-gold/60 px-1.5 py-0.5 rounded-full">AI Edited</span>
                  </div>
                  <div className="flex gap-1 mt-2">
                    <button type="button" className="rounded-lg bg-gold/10 px-2 py-1 text-[7px] font-bold text-gold border border-gold/15 active:scale-95 transition-all">Open in Timeline</button>
                    <button type="button" className="rounded-lg bg-[oklch(0.14_0.01_265)] px-2 py-1 text-[7px] font-bold text-muted-foreground/50 border border-border/20 active:scale-95 transition-all"><Eye className="size-2.5" /></button>
                  </div>
                </div>
              </div>
            </div>
          ))}
          <p className="text-[7px] text-center text-muted-foreground/30 mt-2">Each edit is a fully separate, editable project on the timeline.</p>
        </div>
      )}

      {!analyzing && results.length === 0 && (
        <div className="px-4">
          <button type="button" onClick={startAnalysis}
            className="w-full rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 py-2.5 text-[11px] font-bold text-white shadow-lg active:scale-95 transition-all flex items-center justify-center gap-1.5">
            <Sparkles className="size-3.5" /> Analyze & Generate Shorts
          </button>
        </div>
      )}
    </div>
  );
}
