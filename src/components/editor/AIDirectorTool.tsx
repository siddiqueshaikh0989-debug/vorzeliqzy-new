import { useState } from "react";
import {
  Sparkles, Film, Music, Scissors, Type, Wand2, Play, Pause,
  RotateCcw, Check, Loader2, X, Zap, Eye,
} from "lucide-react";

const STYLE_SUGGESTIONS = [
  "Create a 30-second cinematic gaming trailer. Start slowly, build tension, then make the biggest moment hit with the music drop.",
  "Make a smooth travel vlog montage with warm tones and gentle transitions. Keep it relaxed and dreamy.",
  "Build a high-energy product showcase with fast cuts, zoom effects, and dynamic text overlays.",
  "Create an emotional wedding highlight reel with soft transitions and romantic music.",
];

interface AnalysisStage {
  id: string;
  label: string;
  done: boolean;
  current: boolean;
}

export function AIDirectorTool({ onClose }: { onClose: () => void }) {
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [stages, setStages] = useState<AnalysisStage[]>([]);
  const [result, setResult] = useState(false);

  const startGeneration = () => {
    if (!prompt.trim()) return;
    setGenerating(true);
    const stagesList: AnalysisStage[] = [
      { id: "analyze", label: "Analyzing footage", done: false, current: true },
      { id: "understand", label: "Understanding narrative intent", done: false, current: false },
      { id: "plan", label: "Building editing plan", done: false, current: false },
      { id: "select", label: "Selecting best moments", done: false, current: false },
      { id: "arrange", label: "Arranging story arc", done: false, current: false },
      { id: "pacing", label: "Coordinating music & pacing", done: false, current: false },
      { id: "transitions", label: "Suggesting transitions", done: false, current: false },
      { id: "effects", label: "Applying visual treatment", done: false, current: false },
      { id: "captions", label: "Generating captions", done: false, current: false },
      { id: "polish", label: "Final polish", done: false, current: false },
      { id: "done", label: "Director's cut ready!", done: false, current: false },
    ];
    setStages(stagesList);

    let idx = 0;
    const advance = () => {
      if (idx >= stagesList.length) return;
      setStages((prev) => prev.map((s, i) => ({ ...s, done: i < idx, current: i === idx })));
      if (idx < stagesList.length - 1) {
        setTimeout(() => { idx++; advance(); }, 700 + Math.random() * 600);
      } else {
        setTimeout(() => {
          setStages((prev) => prev.map((s) => ({ ...s, done: true, current: false })));
          setGenerating(false);
          setResult(true);
        }, 800);
      }
    };
    advance();
  };

  return (
    <div className="pb-6">
      {/* Premium+ Badge */}
      <div className="px-4 py-3 border-b border-border/20 bg-gradient-to-r from-purple-500/[0.06] to-gold/[0.06]">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-purple-400" />
          <div>
            <p className="text-[10px] font-bold text-foreground/70">AI Director</p>
            <p className="text-[8px] text-muted-foreground/40">Premium+ · Describe your vision, get a complete edit</p>
          </div>
          <span className="ml-auto text-[7px] rounded-full bg-purple-500/10 text-purple-400 px-2 py-0.5 font-bold">PREMIUM+</span>
        </div>
      </div>

      {/* Prompt Input */}
      <div className="px-4 my-3">
        <label className="text-[9px] font-bold text-foreground/60 block mb-1.5">Describe your vision</label>
        <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)}
          placeholder="e.g., Create a 30-second cinematic gaming trailer..."
          className="w-full rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2.5 text-[10px] text-foreground/80 outline-none focus:border-gold/30 transition-colors resize-none h-20 placeholder:text-muted-foreground/30" />
      </div>

      {/* Suggested Prompts */}
      <div className="px-4 mb-3">
        <p className="text-[8px] text-muted-foreground/40 mb-1.5">Suggestions:</p>
        <div className="space-y-1">
          {STYLE_SUGGESTIONS.map((s, i) => (
            <button key={i} type="button" onClick={() => setPrompt(s)}
              className="w-full text-left rounded-lg border border-border/15 bg-[oklch(0.11_0.01_265)] px-2.5 py-1.5 text-[8px] text-muted-foreground/50 hover:bg-[oklch(0.14_0.01_265)] hover:text-foreground/60 transition-all">
              "{s.slice(0, 80)}..."
            </button>
          ))}
        </div>
      </div>

      {/* Generation Progress */}
      {generating && (
        <div className="px-4 mb-3">
          <div className="rounded-xl border border-purple-500/15 bg-purple-500/[0.03] p-3">
            <div className="flex items-center gap-2 mb-2">
              <Loader2 className="size-3.5 text-purple-400 animate-spin" />
              <p className="text-[10px] font-bold text-purple-400">AI Director is working...</p>
            </div>
            <div className="space-y-0.5">
              {stages.map((s) => (
                <div key={s.id} className={`flex items-center gap-2 text-[9px] py-0.5 ${s.done ? "text-lime" : s.current ? "text-purple-400 font-bold" : "text-muted-foreground/20"}`}>
                  {s.done ? "✓" : s.current ? "⟳" : "○"} {s.label}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="px-4 mb-3">
          <div className="rounded-xl border border-lime/15 bg-lime/[0.03] p-3">
            <div className="flex items-center gap-2 mb-2">
              <Check className="size-4 text-lime" />
              <p className="text-[10px] font-bold text-lime">Director's cut generated!</p>
            </div>
            <div className="space-y-1 text-[8px] text-muted-foreground/50">
              <p>• 12 clips selected from 45 available</p>
              <p>• 3 transitions applied (dissolve, cut, flash)</p>
              <p>• Music sync: 3 beat-aligned cuts</p>
              <p>• Color grade: Cinematic warm tone</p>
              <p>• Captions: 8 lines generated</p>
              <p>• Duration: 30.2s</p>
            </div>
            <div className="mt-2 flex gap-1.5">
              <button type="button" className="flex-1 rounded-lg bg-gold/10 px-2 py-1.5 text-[8px] font-bold text-gold border border-gold/15 active:scale-95 transition-all">Add to Timeline</button>
              <button type="button" onClick={() => { setResult(false); setPrompt(""); }} className="flex-1 rounded-lg bg-[oklch(0.14_0.01_265)] px-2 py-1.5 text-[8px] font-bold text-muted-foreground/50 border border-border/20 active:scale-95 transition-all">Regenerate</button>
            </div>
          </div>
          <p className="text-[7px] text-muted-foreground/30 mt-2 text-center">All results are fully editable on the timeline. Original media is untouched.</p>
        </div>
      )}

      {/* Generate Button */}
      {!generating && !result && (
        <div className="px-4">
          <button type="button" onClick={startGeneration} disabled={!prompt.trim()}
            className="w-full rounded-xl bg-gradient-to-r from-purple-500 to-gold py-2.5 text-[11px] font-bold text-white shadow-lg active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed">
            <Sparkles className="size-3.5" /> AI Director — Create Edit
          </button>
        </div>
      )}
    </div>
  );
}
