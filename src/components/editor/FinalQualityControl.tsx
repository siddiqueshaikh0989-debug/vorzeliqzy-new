import { useState, useCallback } from "react";
import {
  ShieldCheck, AlertTriangle, AlertCircle, Info, Check,
  X, ChevronDown, ChevronRight, Wand2, Eye, Play,
  RotateCcw, Zap, Volume2, Type, Palette, Film, Layers,
  Clock, Target, Sparkles,
} from "lucide-react";

/* ─── Types ─── */

type Severity = "critical" | "warning" | "recommendation";
type CheckCategory = "video" | "audio" | "color" | "captions" | "vfx" | "timeline" | "export";

interface QualityIssue {
  id: string;
  category: CheckCategory;
  severity: Severity;
  title: string;
  description: string;
  timeRange?: string;
  fixable: boolean;
  fixed: boolean;
}

/* ─── Sample issues ─── */

const SAMPLE_ISSUES: QualityIssue[] = [
  { id: "q1", category: "audio", severity: "critical", title: "Audio clipping detected", description: "Voice track exceeds 0dB at 0:32-0:34. May cause distortion.", timeRange: "0:32–0:34", fixable: true, fixed: false },
  { id: "q2", category: "video", severity: "warning", title: "Low resolution clip", description: "clip_03.mp4 is 480p while project is 1080p.", fixable: false, fixed: false },
  { id: "q3", category: "captions", severity: "warning", title: "Caption overflow", description: "Caption at 0:15 exceeds safe zone boundaries.", timeRange: "0:15", fixable: true, fixed: false },
  { id: "q4", category: "audio", severity: "warning", title: "Sudden volume change", description: "Volume spike between background music tracks at 1:05.", timeRange: "1:05", fixable: true, fixed: false },
  { id: "q5", category: "color", severity: "recommendation", title: "Color temperature inconsistency", description: "Clips 2-4 have noticeably warmer temperature than surrounding clips.", fixable: true, fixed: false },
  { id: "q6", category: "timeline", severity: "critical", title: "Missing media detected", description: "1 clip references a file that is not in the media bin.", fixable: false, fixed: false },
  { id: "q7", category: "vfx", severity: "recommendation", title: "Motion blur mismatch", description: "Motion blur applied to clip 3 but not to adjacent fast-motion clips.", fixable: true, fixed: false },
  { id: "q8", category: "export", severity: "warning", title: "FPS mismatch", description: "Some clips are 30fps while project is 60fps. May cause smoothness issues.", fixable: true, fixed: false },
  { id: "q9", category: "audio", severity: "recommendation", title: "Silent section detected", description: "3.2s of silence at 2:18–2:21 with no background audio.", timeRange: "2:18–2:21", fixable: true, fixed: false },
  { id: "q10", category: "timeline", severity: "recommendation", title: "Empty track", description: "SFX track has no clips. Consider adding sound effects or removing the track.", fixable: true, fixed: false },
  { id: "q11", category: "video", severity: "recommendation", title: "Safe zone violation", description: "Text at 0:08 may be cut off on some displays.", timeRange: "0:08", fixable: true, fixed: false },
  { id: "q12", category: "captions", severity: "warning", title: "Caption timing gap", description: "No caption between 1:45–1:52 during speech.", timeRange: "1:45–1:52", fixable: true, fixed: false },
];

const CATEGORY_LABELS: Record<CheckCategory, string> = {
  video: "Video", audio: "Audio", color: "Color", captions: "Captions",
  vfx: "VFX", timeline: "Timeline", export: "Export",
};

const SEVERITY_CONFIG: Record<Severity, { icon: typeof AlertTriangle; color: string; bg: string; label: string }> = {
  critical: { icon: AlertCircle, color: "text-red-400", bg: "bg-red-500/10 border-red-500/20", label: "CRITICAL" },
  warning: { icon: AlertTriangle, color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/20", label: "WARNING" },
  recommendation: { icon: Info, color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/20", label: "RECOMMENDATION" },
};

const CATEGORY_ICONS: Record<CheckCategory, typeof ShieldCheck> = {
  video: Film, audio: Volume2, color: Palette, captions: Type,
  vfx: Sparkles, timeline: Layers, export: Target,
};

/* ─── Component ─── */

export function FinalQualityControl({ onClose }: { onClose: () => void }) {
  const [issues, setIssues] = useState<QualityIssue[]>(SAMPLE_ISSUES);
  const [scanning, setScanning] = useState(false);
  const [scanComplete, setScanComplete] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<CheckCategory | "all">("all");
  const [expandedIssue, setExpandedIssue] = useState<string | null>(null);

  const toggleFix = useCallback((id: string) => {
    setIssues((prev) => prev.map((i) => (i.id === id ? { ...i, fixed: !i.fixed } : i)));
  }, []);

  const fixAll = useCallback(() => {
    setIssues((prev) => prev.map((i) => (i.fixable ? { ...i, fixed: true } : i)));
  }, []);

  const resetAll = useCallback(() => {
    setIssues((prev) => prev.map((i) => ({ ...i, fixed: false })));
  }, []);

  const rescan = useCallback(() => {
    setScanning(true);
    setScanComplete(false);
    setTimeout(() => {
      setScanning(false);
      setScanComplete(true);
    }, 2000);
  }, []);

  const filteredIssues = issues.filter(
    (i) => selectedCategory === "all" || i.category === selectedCategory
  );

  const criticalCount = issues.filter((i) => i.severity === "critical").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  const recCount = issues.filter((i) => i.severity === "recommendation").length;
  const fixedCount = issues.filter((i) => i.fixed).length;
  const fixableCount = issues.filter((i) => i.fixable).length;

  const overallScore = Math.max(0, 100 - criticalCount * 15 - warningCount * 5 - recCount * 2);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
            <ShieldCheck className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white/90">Quality Control</h3>
            <p className="text-[10px] text-white/40">Vorzeliqzy Quality Check</p>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg text-white/40 hover:text-white/70 hover:bg-white/5 transition-colors">×</button>
      </div>

      {/* Score card */}
      <div className="px-4 py-4 border-b border-white/5">
        <div className="bg-white/[0.03] rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-semibold text-white/60 uppercase tracking-wider">Overall Score</h4>
            <div className="flex items-center gap-1">
              {scanning && <span className="text-[10px] text-white/30 animate-pulse">Scanning...</span>}
              {!scanning && scanComplete && <span className="text-[10px] text-emerald-400">✓ Complete</span>}
            </div>
          </div>

          {/* Score ring */}
          <div className="flex items-center gap-6 mb-3">
            <div className="relative w-16 h-16 flex-shrink-0">
              <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                <circle cx="32" cy="32" r="28" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="4" />
                <circle
                  cx="32" cy="32" r="28" fill="none"
                  stroke={overallScore >= 80 ? "#22c55e" : overallScore >= 60 ? "#f59e0b" : "#ef4444"}
                  strokeWidth="4" strokeDasharray={`${(overallScore / 100) * 176} 176`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-lg font-bold text-white/90">{overallScore}</span>
              </div>
            </div>

            <div className="flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-500" />
                <span className="text-[11px] text-white/50">Critical</span>
                <span className="text-[11px] font-bold text-red-400 ml-auto">{criticalCount}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span className="text-[11px] text-white/50">Warning</span>
                <span className="text-[11px] font-bold text-amber-400 ml-auto">{warningCount}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                <span className="text-[11px] text-white/50">Recommendation</span>
                <span className="text-[11px] font-bold text-blue-400 ml-auto">{recCount}</span>
              </div>
            </div>
          </div>

          {/* Category breakdown */}
          <div className="grid grid-cols-4 gap-1 mb-3">
            {(Object.keys(CATEGORY_LABELS) as CheckCategory[]).map((cat) => {
              const catIssues = issues.filter((i) => i.category === cat);
              const hasCritical = catIssues.some((i) => i.severity === "critical");
              const hasWarning = catIssues.some((i) => i.severity === "warning");
              const Icon = CATEGORY_ICONS[cat];
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(selectedCategory === cat ? "all" : cat)}
                  className={`flex flex-col items-center gap-1 py-2 rounded-lg transition-colors ${
                    selectedCategory === cat ? "bg-white/10" : "bg-white/[0.02] hover:bg-white/5"
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${hasCritical ? "text-red-400" : hasWarning ? "text-amber-400" : "text-white/30"}`} />
                  <span className="text-[9px] text-white/40">{CATEGORY_LABELS[cat]}</span>
                  {catIssues.length > 0 && (
                    <span className={`text-[9px] font-bold ${hasCritical ? "text-red-400" : hasWarning ? "text-amber-400" : "text-white/30"}`}>
                      {catIssues.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Issues list */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
        {filteredIssues.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-center">
            <Check className="w-8 h-8 text-emerald-400/50 mb-2" />
            <p className="text-xs text-white/40">All checks passed for this category</p>
          </div>
        ) : (
          filteredIssues.map((issue) => {
            const config = SEVERITY_CONFIG[issue.severity];
            const Icon = config.icon;
            const expanded = expandedIssue === issue.id;

            return (
              <div
                key={issue.id}
                className={`rounded-xl border transition-all ${config.bg} ${issue.fixed ? "opacity-50" : ""}`}
              >
                <button
                  onClick={() => setExpandedIssue(expanded ? null : issue.id)}
                  className="w-full flex items-center gap-2 px-3 py-2.5 text-left"
                >
                  <Icon className={`w-3.5 h-3.5 ${config.color} flex-shrink-0`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10px] font-bold ${config.color}`}>{config.label}</span>
                      <span className="text-[9px] text-white/20 uppercase">{issue.category}</span>
                    </div>
                    <span className="text-[11px] text-white/70 font-medium block">{issue.title}</span>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {issue.fixable && (
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleFix(issue.id); }}
                        className={`px-2 py-0.5 rounded text-[9px] font-medium transition-colors ${
                          issue.fixed ? "bg-emerald-500/20 text-emerald-400" : "bg-white/5 text-white/40 hover:bg-white/10"
                        }`}
                      >
                        {issue.fixed ? "Fixed" : "Fix"}
                      </button>
                    )}
                    {!issue.fixable && (
                      <span className="text-[9px] text-white/20">Manual fix</span>
                    )}
                    {expanded ? <ChevronDown className="w-3 h-3 text-white/20" /> : <ChevronRight className="w-3 h-3 text-white/20" />}
                  </div>
                </button>
                {expanded && (
                  <div className="px-3 pb-3 pt-0 ml-5">
                    <p className="text-[10px] text-white/40 leading-relaxed">{issue.description}</p>
                    {issue.timeRange && (
                      <div className="mt-1 flex items-center gap-1 text-[9px] text-white/25">
                        <Clock className="w-2.5 h-2.5" />
                        <span>{issue.timeRange}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Actions bar */}
      <div className="px-4 py-3 border-t border-white/5 flex items-center gap-2">
        <button
          onClick={rescan}
          disabled={scanning}
          className="flex items-center gap-1 px-3 py-2 rounded-lg bg-white/5 text-white/40 text-[11px] font-medium hover:bg-white/10 disabled:opacity-50 transition-colors"
        >
          <RotateCcw className={`w-3 h-3 ${scanning ? "animate-spin" : ""}`} />
          Rescan
        </button>
        <button
          onClick={fixAll}
          className="flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-500/15 text-emerald-400 text-[11px] font-medium hover:bg-emerald-500/25 transition-colors"
        >
          <Wand2 className="w-3 h-3" />
          Fix All ({fixableCount - fixedCount})
        </button>
        <button
          onClick={resetAll}
          className="flex items-center gap-1 px-3 py-2 rounded-lg bg-white/5 text-white/40 text-[11px] font-medium hover:bg-white/10 transition-colors"
        >
          Reset
        </button>
        <div className="flex-1" />
        <span className="text-[10px] text-white/20">
          {fixedCount}/{fixableCount} fixed
        </span>
      </div>
    </div>
  );
}
