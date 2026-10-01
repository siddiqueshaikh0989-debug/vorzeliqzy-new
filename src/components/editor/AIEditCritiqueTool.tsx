import { useState } from "react";
import { useEditor } from "./EditorContext";
import { Brain, CheckCircle, AlertTriangle, ArrowRight, RefreshCcw, Sparkles, TrendingUp, Eye, Music, Type, Palette, Zap } from "lucide-react";

type AnalysisTab = "overview" | "hook" | "pacing" | "audio" | "visual" | "captions" | "flow";

interface Suggestion {
  id: string;
  category: string;
  severity: "info" | "warning" | "critical";
  title: string;
  detail: string;
  fixLabel: string;
  applied?: boolean;
}

const ALL_SUGGESTIONS: Suggestion[] = [
  // Hook
  { id: "h1", category: "hook", severity: "critical", title: "Opening takes too long to engage", detail: "The first 3 seconds show a slow pan with no clear subject. Viewers decide to stay or leave within 1-2 seconds.", fixLabel: "Add stronger opening" },
  { id: "h2", category: "hook", severity: "warning", title: "No visual hook in first frame", detail: "The opening frame is a neutral scene. Consider starting with the most visually interesting moment.", fixLabel: "Reorder opening" },
  // Pacing
  { id: "p1", category: "pacing", severity: "warning", title: "Middle section has slow pacing", detail: "From 00:12 to 00:22, clip duration averages 4.2s. The rest of the video averages 2.1s. This creates an uneven feel.", fixLabel: "Speed up middle" },
  { id: "p2", category: "pacing", severity: "info", title: "Good rhythm in final section", detail: "The last 10 seconds have well-paced cuts that build energy. Consider matching this pace earlier.",  fixLabel: "" },
  // Audio
  { id: "a1", category: "audio", severity: "warning", title: "Music masks narration at 00:18", detail: "Background music volume is too high during narration sections. Audio ducking would help.", fixLabel: "Add audio ducking" },
  { id: "a2", category: "audio", severity: "info", title: "Audio levels are well-balanced", detail: "Overall mix is clean with good separation between narration and music.",  fixLabel: "" },
  // Visual
  { id: "v1", category: "visual", severity: "warning", title: "Low visual variety in clips 3-5", detail: "Three consecutive clips show similar angles and composition. Break up the visual pattern.", fixLabel: "Add transitions" },
  { id: "v2", category: "visual", severity: "info", title: "Strong color consistency", detail: "Color grading is consistent across clips. The warm tones create a cohesive look.", fixLabel: "" },
  { id: "v3", category: "visual", severity: "critical", title: "Clip 4 has noticeable color shift", detail: "market_04.mp4 has a cooler color temperature than surrounding clips.", fixLabel: "Match color" },
  // Captions
  { id: "c1", category: "captions", severity: "warning", title: "Caption contrast could be stronger", detail: "2 caption segments have white text over bright backgrounds. Consider adding a background or shadow.", fixLabel: "Add caption shadow" },
  { id: "c2", category: "captions", severity: "info", title: "Caption timing is accurate", detail: "Speech-to-text alignment is within 100ms throughout.",  fixLabel: "" },
  // Flow
  { id: "f1", category: "flow", severity: "warning", title: "No clear story arc detected", detail: "The edit jumps between scenes without building toward a clear moment. Consider restructuring for better narrative flow.", fixLabel: "Suggest structure" },
  { id: "f2", category: "flow", severity: "info", title: "Smooth transitions throughout", detail: "Transitions are appropriately placed and don't feel jarring.", fixLabel: "" },
];

const CATEGORIES: { key: AnalysisTab; label: string; icon: typeof Brain; color: string }[] = [
  { key: "overview", label: "Overview", icon: Brain, color: "purple" },
  { key: "hook", label: "Hook", icon: Zap, color: "red" },
  { key: "pacing", label: "Pacing", icon: TrendingUp, color: "amber" },
  { key: "audio", label: "Audio", icon: Music, color: "green" },
  { key: "visual", label: "Visual", icon: Eye, color: "blue" },
  { key: "captions", label: "Captions", icon: Type, color: "cyan" },
  { key: "flow", label: "Story Flow", icon: Palette, color: "pink" },
];

export default function AIEditCritiqueTool() {
  const { setActivePanel } = useEditor();
  const [tab, setTab] = useState<AnalysisTab>("overview");
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzed, setAnalyzed] = useState(false);
  const [progress, setProgress] = useState(0);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);

  const runAnalysis = () => {
    setAnalyzing(true);
    setAnalyzed(false);
    setProgress(0);
    setSuggestions([]);
    let step = 0;
    const total = 12;
    const interval = setInterval(() => {
      step++;
      setProgress(Math.min((step / total) * 100, 100));
      if (step >= total) {
        clearInterval(interval);
        setAnalyzing(false);
        setAnalyzed(true);
        setSuggestions(ALL_SUGGESTIONS);
      }
    }, 200);
  };

  const applyFix = (id: string) => {
    setSuggestions((prev) => prev.map((s) => (s.id === id ? { ...s, applied: true } : s)));
  };

  const filteredSuggestions = tab === "overview" ? suggestions : suggestions.filter((s) => s.category === tab);
  const criticalCount = suggestions.filter((s) => s.severity === "critical").length;
  const warningCount = suggestions.filter((s) => s.severity === "warning").length;
  const infoCount = suggestions.filter((s) => s.severity === "info").length;
  const appliedCount = suggestions.filter((s) => s.applied).length;

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#222]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500/20 to-fuchsia-600/20 flex items-center justify-center">
            <Brain size={16} className="text-purple-400" />
          </div>
          <span className="text-white font-semibold text-sm">AI Edit Critique</span>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-fuchsia-500/15 text-fuchsia-400 font-medium">PREMIUM+</span>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto px-2 py-2 gap-1 border-b border-[#1a1a1a]">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            onClick={() => setTab(cat.key)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-medium whitespace-nowrap transition-all ${
              tab === cat.key
                ? `bg-${cat.color}-500/20 text-${cat.color}-400 border border-${cat.color}-500/30`
                : "text-gray-400 hover:text-gray-300 hover:bg-white/5 border border-transparent"
            }`}
            style={tab === cat.key ? { backgroundColor: `var(--tw-${cat.color}-500, rgba(168,85,247,0.2))`, color: `var(--tw-${cat.color}-400, #a855f7)` } : undefined}
          >
            <cat.icon size={11} />
            {cat.label}
            {cat.key !== "overview" && (
              <span className="ml-0.5">{suggestions.filter((s) => s.category === cat.key && !s.applied).length}</span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Analyze button */}
        {!analyzed && !analyzing && (
          <div className="flex flex-col items-center py-12 text-center">
            <div className="w-16 h-16 rounded-full bg-purple-500/10 flex items-center justify-center mb-3">
              <Brain size={28} className="text-purple-400" />
            </div>
            <p className="text-xs text-gray-300 font-medium mb-1">AI Edit Critique</p>
            <p className="text-[10px] text-gray-500 max-w-[280px] mb-4">
              Analyze your edit for hook strength, pacing, audio balance, visual variety, caption quality, and story flow.
            </p>
            <button
              onClick={runAnalysis}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-500 to-fuchsia-600 text-white text-xs font-semibold hover:brightness-110 transition-all"
            >
              <Sparkles size={14} className="inline mr-1.5" />
              Analyze My Edit
            </button>
          </div>
        )}

        {analyzing && (
          <div className="flex flex-col items-center py-12 text-center">
            <RefreshCcw size={24} className="text-purple-400 animate-spin mb-3" />
            <p className="text-xs text-gray-300 font-medium mb-1">Analyzing your edit...</p>
            <p className="text-[10px] text-gray-500 mb-3">Inspecting hook, pacing, audio, visuals, captions, and story flow</p>
            <div className="w-48 h-1.5 bg-[#1a1a1a] rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-purple-500 to-fuchsia-500 rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        {analyzed && (
          <>
            {/* Summary cards */}
            {tab === "overview" && (
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-[#111] rounded-xl border border-[#222] p-3 text-center">
                  <p className="text-lg font-bold text-red-400">{criticalCount}</p>
                  <p className="text-[9px] text-gray-500">Critical</p>
                </div>
                <div className="bg-[#111] rounded-xl border border-[#222] p-3 text-center">
                  <p className="text-lg font-bold text-yellow-400">{warningCount}</p>
                  <p className="text-[9px] text-gray-500">Warnings</p>
                </div>
                <div className="bg-[#111] rounded-xl border border-[#222] p-3 text-center">
                  <p className="text-lg font-bold text-green-400">{infoCount}</p>
                  <p className="text-[9px] text-gray-500">Good</p>
                </div>
              </div>
            )}

            {/* Suggestions */}
            <div className="space-y-2">
              {filteredSuggestions.map((s) => (
                <div
                  key={s.id}
                  className={`bg-[#111] rounded-xl border p-3 transition-all ${
                    s.applied ? "border-green-500/30 opacity-60" : "border-[#222]"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {s.severity === "critical" && <XCircle size={14} className="text-red-400 shrink-0 mt-0.5" />}
                    {s.severity === "warning" && <AlertTriangle size={14} className="text-yellow-400 shrink-0 mt-0.5" />}
                    {s.severity === "info" && <CheckCircle size={14} className="text-green-400 shrink-0 mt-0.5" />}
                    <div className="flex-1">
                      <p className={`text-xs font-medium ${s.applied ? "text-green-400" : "text-white"}`}>
                        {s.applied ? "✓ Applied" : s.title}
                      </p>
                      <p className="text-[10px] text-gray-500 mt-0.5">{s.detail}</p>
                    </div>
                    {s.fixLabel && !s.applied && (
                      <button
                        onClick={() => applyFix(s.id)}
                        className="shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium bg-purple-500/15 text-purple-400 hover:bg-purple-500/25 transition-all"
                      >
                        {s.fixLabel} <ArrowRight size={10} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {appliedCount > 0 && (
              <p className="text-[10px] text-gray-500 text-center">{appliedCount} suggestion{appliedCount !== 1 ? "s" : ""} applied to timeline</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function XCircle(props: { size: number; className?: string }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={props.className}>
      <circle cx="12" cy="12" r="10" /><path d="m15 9-6 6" /><path d="m9 9 6 6" />
    </svg>
  );
}
