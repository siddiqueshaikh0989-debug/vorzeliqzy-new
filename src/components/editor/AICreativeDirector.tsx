import { useState } from "react";
import { useEditor } from "./EditorContext";
import { Sparkles, Brain, ArrowRight, Check, RotateCcw, Wand2, Zap, Eye, Music, Type, Palette, Scissors, TrendingUp } from "lucide-react";

interface DirectorAction {
  id: string;
  icon: typeof Brain;
  label: string;
  description: string;
  category: string;
}

interface AnalysisStep {
  label: string;
  status: "pending" | "running" | "done";
}

interface SuggestedChange {
  id: string;
  category: string;
  title: string;
  detail: string;
  impact: "high" | "medium" | "low";
  applied: boolean;
}

const QUICK_ACTIONS: DirectorAction[] = [
  { id: "improve-pacing", icon: TrendingUp, label: "Improve Pacing", description: "Optimize clip timing and rhythm", category: "pacing" },
  { id: "improve-hook", icon: Zap, label: "Improve Hook", description: "Strengthen the opening to grab attention", category: "hook" },
  { id: "improve-audio", icon: Music, label: "Improve Audio", description: "Balance levels, add ducking, clean noise", category: "audio" },
  { id: "improve-captions", icon: Type, label: "Improve Captions", description: "Better readability and timing", category: "captions" },
  { id: "find-weak", icon: Eye, label: "Find Weak Sections", description: "Identify and fix low-engagement moments", category: "weak" },
  { id: "cinematic", icon: Palette, label: "More Cinematic", description: "Add film grain, color grading, letterbox", category: "style" },
  { id: "energetic", icon: Scissors, label: "More Energetic", description: "Faster cuts, effects, motion", category: "energy" },
  { id: "clean", icon: Sparkles, label: "Make It Cleaner", description: "Simplify, remove clutter, polish", category: "clean" },
  { id: "optimize-short", icon: Wand2, label: "Optimize for Short-form", description: "Reframe and pace for vertical/shorts", category: "short" },
];

const ANALYSIS_STEPS: AnalysisStep[] = [
  { label: "Analyzing project structure", status: "pending" },
  { label: "Inspecting pacing and rhythm", status: "pending" },
  { label: "Evaluating audio balance", status: "pending" },
  { label: "Checking visual consistency", status: "pending" },
  { label: "Reviewing caption quality", status: "pending" },
  { label: "Identifying weak sections", status: "pending" },
  { label: "Planning improvements", status: "pending" },
  { label: "Generating suggestions", status: "pending" },
];

const MOCK_CHANGES: SuggestedChange[] = [
  { id: "ch1", category: "pacing", title: "Tighten opening sequence", detail: "Trim first clip from 4.2s to 2.1s and add a stronger visual hook", impact: "high", applied: false },
  { id: "ch2", category: "hook", title: "Reorder for stronger hook", detail: "Move the most visually striking clip (market_02) to the first position", impact: "high", applied: false },
  { id: "ch3", category: "audio", title: "Add audio ducking", detail: "Reduce music volume by 8dB during narration sections", impact: "medium", applied: false },
  { id: "ch4", category: "audio", title: "Remove silent section", detail: "Cut 2.3s of dead air at 00:25-00:28", impact: "medium", applied: false },
  { id: "ch5", category: "style", title: "Add cinematic color grade", detail: "Apply orange-teal split toning with subtle film grain", impact: "medium", applied: false },
  { id: "ch6", category: "captions", title: "Improve caption contrast", detail: "Add semi-transparent background to captions on bright scenes", impact: "low", applied: false },
  { id: "ch7", category: "energy", title: "Add beat-synced effects", detail: "Apply shake effects on 3 beat drops for impact", impact: "medium", applied: false },
  { id: "ch8", category: "pacing", title: "Speed ramp key moments", detail: "Add 0.5x → 1.5x speed ramp at the climax section (00:19-00:23)", impact: "high", applied: false },
];

export default function AICreativeDirector() {
  const { setActivePanel } = useEditor();
  const [selectedAction, setSelectedAction] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzed, setAnalyzed] = useState(false);
  const [steps, setSteps] = useState<AnalysisStep[]>(ANALYSIS_STEPS);
  const [changes, setChanges] = useState<SuggestedChange[]>([]);
  const [customPrompt, setCustomPrompt] = useState("");

  const startAnalysis = (actionId: string) => {
    setSelectedAction(actionId);
    setAnalyzing(true);
    setAnalyzed(false);
    setChanges([]);
    setSteps(ANALYSIS_STEPS.map((s) => ({ ...s, status: "pending" as const })));

    let stepIdx = 0;
    const interval = setInterval(() => {
      if (stepIdx >= ANALYSIS_STEPS.length) {
        clearInterval(interval);
        setAnalyzing(false);
        setAnalyzed(true);
        setChanges(MOCK_CHANGES);
        return;
      }
      setSteps((prev) =>
        prev.map((s, i) => ({
          ...s,
          status: i < stepIdx ? "done" : i === stepIdx ? "running" : "pending",
        }))
      );
      stepIdx++;
    }, 300);
  };

  const applyChange = (id: string) => {
    setChanges((prev) => prev.map((c) => (c.id === id ? { ...c, applied: true } : c)));
  };

  const applyAll = () => {
    setChanges((prev) => prev.map((c) => ({ ...c, applied: true })));
  };

  const reset = () => {
    setAnalyzing(false);
    setAnalyzed(false);
    setSelectedAction(null);
    setChanges([]);
    setSteps(ANALYSIS_STEPS.map((s) => ({ ...s, status: "pending" as const })));
  };

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#222]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-600/20 flex items-center justify-center">
            <Sparkles size={16} className="text-amber-400" />
          </div>
          <span className="text-white font-semibold text-sm">AI Creative Director</span>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-fuchsia-500/15 text-fuchsia-400 font-medium">PREMIUM+</span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Custom prompt */}
        {!analyzing && !analyzed && (
          <div>
            <label className="text-[10px] text-gray-500 uppercase tracking-wider font-medium block mb-1.5">
              Describe what you want
            </label>
            <div className="flex gap-2">
              <textarea
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder='e.g., "Create a 30-second cinematic gaming trailer. Start slow, build tension, then hit hard with the music drop."'
                className="flex-1 bg-[#111] border border-[#222] rounded-xl px-3 py-2 text-xs text-white placeholder:text-gray-600 focus:border-amber-500/50 focus:outline-none resize-none h-16"
              />
            </div>
          </div>
        )}

        {/* Quick actions */}
        {!analyzing && !analyzed && (
          <div>
            <label className="text-[10px] text-gray-500 uppercase tracking-wider font-medium block mb-2">Quick Actions</label>
            <div className="grid grid-cols-3 gap-2">
              {QUICK_ACTIONS.map((a) => (
                <button
                  key={a.id}
                  onClick={() => startAnalysis(a.id)}
                  className={`flex flex-col items-center gap-1 p-3 rounded-xl border transition-all ${
                    selectedAction === a.id
                      ? "border-amber-500/50 bg-amber-500/10"
                      : "border-[#222] bg-[#111] hover:border-[#333] hover:bg-[#161616]"
                  }`}
                >
                  <a.icon size={18} className="text-amber-400" />
                  <span className="text-[10px] text-gray-300 font-medium text-center">{a.label}</span>
                </button>
              ))}
            </div>
            {customPrompt.trim() && (
              <button
                onClick={() => startAnalysis("custom")}
                className="w-full mt-2 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-black text-xs font-semibold hover:brightness-110 transition-all"
              >
                <Sparkles size={14} className="inline mr-1.5" />
                Direct AI with Custom Prompt
              </button>
            )}
          </div>
        )}

        {/* Analysis progress */}
        {analyzing && (
          <div className="space-y-2 py-4">
            <div className="flex items-center gap-2 mb-3">
              <Brain size={18} className="text-amber-400 animate-pulse" />
              <span className="text-xs text-gray-300 font-medium">AI Creative Director is analyzing...</span>
            </div>
            {steps.map((s, i) => (
              <div key={i} className="flex items-center gap-2 px-2">
                {s.status === "done" && <Check size={12} className="text-green-400" />}
                {s.status === "running" && <RotateCcw size={12} className="text-amber-400 animate-spin" />}
                {s.status === "pending" && <div className="w-3 h-3 rounded-full border border-[#333]" />}
                <span className={`text-[11px] ${s.status === "done" ? "text-gray-500" : s.status === "running" ? "text-amber-400" : "text-gray-600"}`}>
                  {s.label}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Results */}
        {analyzed && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-white font-medium">
                {changes.length} suggested changes
              </p>
              <div className="flex gap-2">
                <button
                  onClick={applyAll}
                  className="px-3 py-1.5 rounded-lg text-[10px] font-medium bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 transition-all"
                >
                  Apply All
                </button>
                <button onClick={reset} className="px-3 py-1.5 rounded-lg text-[10px] font-medium border border-[#333] text-gray-400 hover:text-white transition-all">
                  Start Over
                </button>
              </div>
            </div>

            {changes.map((ch) => (
              <div key={ch.id} className={`bg-[#111] rounded-xl border p-3 transition-all ${ch.applied ? "border-green-500/30 opacity-60" : "border-[#222]"}`}>
                <div className="flex items-start gap-2">
                  <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-[9px] font-bold shrink-0 mt-0.5 ${
                    ch.impact === "high" ? "bg-red-500/15 text-red-400" : ch.impact === "medium" ? "bg-amber-500/15 text-amber-400" : "bg-gray-500/15 text-gray-400"
                  }`}>
                    {ch.impact === "high" ? "H" : ch.impact === "medium" ? "M" : "L"}
                  </div>
                  <div className="flex-1">
                    <p className={`text-xs font-medium ${ch.applied ? "text-green-400" : "text-white"}`}>
                      {ch.applied ? "✓ Applied" : ch.title}
                    </p>
                    <p className="text-[10px] text-gray-500 mt-0.5">{ch.detail}</p>
                  </div>
                  {!ch.applied && (
                    <button
                      onClick={() => applyChange(ch.id)}
                      className="shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium bg-amber-500/15 text-amber-400 hover:bg-amber-500/25 transition-all"
                    >
                      Apply <ArrowRight size={10} />
                    </button>
                  )}
                </div>
              </div>
            ))}

            <p className="text-[10px] text-gray-500 text-center pt-2">
              Original project preserved. Undo any change with Ctrl+Z.
            </p>
          </div>
        )}

        {/* Empty state */}
        {!analyzing && !analyzed && !customPrompt.trim() && (
          <div className="flex flex-col items-center py-8 text-center">
            <div className="w-16 h-16 rounded-full bg-amber-500/10 flex items-center justify-center mb-3">
              <Sparkles size={28} className="text-amber-400" />
            </div>
            <p className="text-xs text-gray-300 font-medium mb-1">Vorzeliqzy AI Creative Director</p>
            <p className="text-[10px] text-gray-500 max-w-[280px]">
              Describe what you want or choose a quick action. The AI will analyze your entire project and suggest improvements across pacing, audio, visuals, captions, and style.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
