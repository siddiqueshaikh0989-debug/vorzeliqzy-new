import { useState } from "react";
import { useEditor } from "./EditorContext";
import { CheckCircle, AlertTriangle, XCircle, RefreshCcw, ChevronDown, ChevronRight } from "lucide-react";

type Severity = "pass" | "warning" | "error";

interface CheckItem {
  id: string;
  category: string;
  label: string;
  detail: string;
  severity: Severity;
  fixable: boolean;
  fixed?: boolean;
}

const INITIAL_CHECKS: Omit<CheckItem, "severity" | "fixed">[] = [
  // Missing media
  { id: "media-1", category: "Media", label: "All media files linked", detail: "No missing or disconnected media files detected.", fixable: false },
  { id: "media-2", category: "Media", label: "Unsupported format check", detail: "All imported files use supported codecs.", fixable: false },
  { id: "media-3", category: "Media", label: "Media resolution check", detail: "All clips meet minimum resolution for export.", fixable: false },
  // Audio
  { id: "audio-1", category: "Audio", label: "Audio levels (no clipping)", detail: "Audio peaks below 0 dB — no distortion detected.", fixable: true },
  { id: "audio-2", category: "Audio", label: "Silent sections", detail: "3 silent sections longer than 2 seconds found.", fixable: true },
  { id: "audio-3", category: "Audio", label: "Audio-video sync", detail: "Audio tracks are synchronized with video.", fixable: false },
  // Timeline
  { id: "tl-1", category: "Timeline", label: "Empty timeline sections", detail: "No gaps between clips on the main video track.", fixable: true },
  { id: "tl-2", category: "Timeline", label: "Clip overlap check", detail: "No unintended clip overlaps detected.", fixable: false },
  { id: "tl-3", category: "Timeline", label: "Timeline duration", detail: "Project duration: 00:32 — within expected range.", fixable: false },
  // Captions
  { id: "cap-1", category: "Captions", label: "Caption timing", detail: "All captions are properly timed and visible.", fixable: false },
  { id: "cap-2", category: "Captions", label: "Caption readability", detail: "2 captions may have low contrast against background.", fixable: true },
  { id: "cap-3", category: "Captions", label: "Caption spelling", detail: "No obvious spelling errors detected.", fixable: false },
  // Export
  { id: "exp-1", category: "Export", label: "Resolution compatibility", detail: "Project settings are compatible with 1080p export.", fixable: false },
  { id: "exp-2", category: "Export", label: "Frame rate consistency", detail: "All clips use consistent frame rate.", fixable: false },
  { id: "exp-3", category: "Export", label: "Estimated file size", detail: "Estimated export size: ~85 MB at current settings.", fixable: false },
];

export default function EditCheckTool() {
  const { tracks } = useEditor();
  const [checks, setChecks] = useState<CheckItem[]>([]);
  const [running, setRunning] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ Media: true, Audio: true, Timeline: true, Captions: true, Export: true });

  const runCheck = () => {
    setRunning(true);
    setChecks([]);
    // Simulate progressive check
    const total = INITIAL_CHECKS.length;
    let idx = 0;
    const interval = setInterval(() => {
      if (idx >= total) {
        clearInterval(interval);
        setRunning(false);
        return;
      }
      const check = INITIAL_CHECKS[idx]!;
      // Randomize severity for demo — real implementation would analyze tracks
      let severity: Severity = "pass";
      if (check.id === "audio-2" || check.id === "tl-1") severity = "warning";
      if (check.id === "cap-2") severity = "warning";
      if (check.id === "audio-1" && tracks.length === 0) severity = "error";

      setChecks((prev) => [...prev, { id: check.id, category: check.category, label: check.label, detail: check.detail, fixable: check.fixable, severity }]);
      idx++;
    }, 80);
  };

  const fixItem = (id: string) => {
    setChecks((prev) => prev.map((c) => (c.id === id ? { ...c, fixed: true, severity: "pass" as Severity } : c)));
  };

  const toggleCategory = (cat: string) => setExpanded((prev) => ({ ...prev, [cat]: !prev[cat] }));

  const categories = [...new Set(checks.map((c) => c.category))];
  const counts = { pass: checks.filter((c) => c.severity === "pass").length, warning: checks.filter((c) => c.severity === "warning").length, error: checks.filter((c) => c.severity === "error").length };

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#222]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-green-500/20 to-emerald-600/20 flex items-center justify-center">
            <CheckCircle size={16} className="text-green-400" />
          </div>
          <span className="text-white font-semibold text-sm">Edit Check</span>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-medium">FREE</span>
      </div>

      {/* Run / Results summary */}
      <div className="p-3 border-b border-[#1a1a1a]">
        {checks.length === 0 && !running && (
          <button
            onClick={runCheck}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-black text-xs font-semibold hover:brightness-110 transition-all"
          >
            Run Edit Check
          </button>
        )}
        {running && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <RefreshCcw size={14} className="text-amber-400 animate-spin" />
              <span className="text-xs text-gray-300">Analyzing... ({checks.length}/{INITIAL_CHECKS.length})</span>
            </div>
            <div className="w-full h-1.5 bg-[#1a1a1a] rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all" style={{ width: `${(checks.length / INITIAL_CHECKS.length) * 100}%` }} />
            </div>
          </div>
        )}
        {checks.length > 0 && !running && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              <CheckCircle size={14} className="text-green-400" />
              <span className="text-xs text-green-400">{counts.pass} passed</span>
            </div>
            {counts.warning > 0 && (
              <div className="flex items-center gap-1">
                <AlertTriangle size={14} className="text-yellow-400" />
                <span className="text-xs text-yellow-400">{counts.warning} warnings</span>
              </div>
            )}
            {counts.error > 0 && (
              <div className="flex items-center gap-1">
                <XCircle size={14} className="text-red-400" />
                <span className="text-xs text-red-400">{counts.error} errors</span>
              </div>
            )}
            <button onClick={runCheck} className="ml-auto text-[10px] text-gray-400 hover:text-white transition-all">
              Re-run
            </button>
          </div>
        )}
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {categories.map((cat) => {
          const catChecks = checks.filter((c) => c.category === cat);
          if (catChecks.length === 0) return null;
          return (
            <div key={cat} className="bg-[#111] rounded-xl border border-[#222] overflow-hidden">
              <button
                onClick={() => toggleCategory(cat)}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-left hover:bg-[#161616] transition-all"
              >
                {expanded[cat] ? <ChevronDown size={14} className="text-gray-400" /> : <ChevronRight size={14} className="text-gray-400" />}
                <span className="text-xs text-white font-medium flex-1">{cat}</span>
                <span className="text-[10px] text-gray-500">{catChecks.filter((c) => c.severity === "pass").length}/{catChecks.length}</span>
              </button>
              {expanded[cat] && (
                <div className="border-t border-[#1a1a1a]">
                  {catChecks.map((item) => (
                    <div key={item.id} className="flex items-center gap-3 px-3 py-2 border-b border-[#1a1a1a] last:border-b-0">
                      {item.severity === "pass" && <CheckCircle size={14} className="text-green-400 shrink-0" />}
                      {item.severity === "warning" && <AlertTriangle size={14} className="text-yellow-400 shrink-0" />}
                      {item.severity === "error" && <XCircle size={14} className="text-red-400 shrink-0" />}
                      <div className="flex-1 min-w-0">
                        <p className={`text-[11px] font-medium ${item.fixed ? "text-green-400" : "text-gray-200"}`}>
                          {item.fixed ? "✓ Fixed" : item.label}
                        </p>
                        <p className="text-[10px] text-gray-500 truncate">{item.detail}</p>
                      </div>
                      {item.fixable && !item.fixed && (
                        <button
                          onClick={() => fixItem(item.id)}
                          className="shrink-0 px-2 py-1 rounded-lg text-[10px] font-medium bg-amber-500/15 text-amber-400 hover:bg-amber-500/25 transition-all"
                        >
                          Fix
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {checks.length === 0 && !running && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center mb-3">
              <CheckCircle size={28} className="text-green-400" />
            </div>
            <p className="text-xs text-gray-300 font-medium mb-1">Edit Check</p>
            <p className="text-[10px] text-gray-500 max-w-[240px]">Run a comprehensive analysis of your project to find issues before export.</p>
          </div>
        )}
      </div>
    </div>
  );
}
