import { useState, useCallback } from "react";
import {
  BookOpen, Users, Film, Scissors, Type, Music, Clock,
  ChevronRight, Search, Play, Pause, RotateCcw, Wand2,
  Star, Layers, MessageSquare, Mic, Edit3,
} from "lucide-react";

/* ─── Types ─── */

interface TranscriptLine {
  id: string;
  speaker: string;
  text: string;
  startSec: number;
  endSec: number;
  selected: boolean;
}

interface Chapter {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  description: string;
}

interface BRollSuggestion {
  id: string;
  timeRange: string;
  currentShot: string;
  suggestion: string;
  reason: string;
  applied: boolean;
}

/* ─── Sample Data ─── */

const TRANSCRIPT: TranscriptLine[] = [
  { id: "t1", speaker: "Speaker A", text: "Welcome to the tournament finals. The energy is incredible today.", startSec: 0, endSec: 5, selected: true },
  { id: "t2", speaker: "Speaker B", text: "Absolutely. Both teams have been performing at their peak this season.", startSec: 5, endSec: 10, selected: true },
  { id: "t3", speaker: "Speaker A", text: "Let's talk about the opening match. What stood out to you?", startSec: 10, endSec: 15, selected: false },
  { id: "t4", speaker: "Speaker B", text: "The first round was a masterclass in strategy. The coordination was flawless.", startSec: 15, endSec: 22, selected: true },
  { id: "t5", speaker: "Speaker A", text: "And then that unexpected comeback in round three.", startSec: 22, endSec: 27, selected: true },
  { id: "t6", speaker: "Speaker B", text: "That was the turning point. Nobody saw it coming.", startSec: 27, endSec: 32, selected: false },
  { id: "t7", speaker: "Speaker A", text: "Looking ahead, the semifinals promise even more excitement.", startSec: 32, endSec: 38, selected: true },
  { id: "t8", speaker: "Speaker B", text: "Definitely. The bracket is set and it's going to be intense.", startSec: 38, endSec: 44, selected: false },
];

const CHAPTERS: Chapter[] = [
  { id: "ch1", title: "Introduction", startTime: "0:00", endTime: "0:10", description: "Tournament opening and context" },
  { id: "ch2", title: "Opening Match", startTime: "0:10", endTime: "0:32", description: "First round analysis and strategy" },
  { id: "ch3", title: "The Comeback", startTime: "0:22", endTime: "0:32", description: "Round three turning point" },
  { id: "ch4", title: "Looking Ahead", startTime: "0:32", endTime: "0:44", description: "Semifinals preview" },
];

const BROLL_SUGGESTIONS: BRollSuggestion[] = [
  { id: "b1", timeRange: "0:00–0:05", currentShot: "Interview wide", suggestion: "Arena crowd shot", reason: "Sets the atmosphere", applied: false },
  { id: "b2", timeRange: "0:15–0:22", currentShot: "Talking head", suggestion: "Gameplay replay", reason: "Visual evidence of strategy", applied: false },
  { id: "b3", timeRange: "0:22–0:27", currentShot: "Talking head", suggestion: "Slow-motion comeback clip", reason: "Emphasize dramatic moment", applied: false },
];

/* ─── Component ─── */

export function DocumentaryMode({ onClose }: { onClose: () => void }) {
  const [view, setView] = useState<"transcript" | "chapters" | "broll" | "speakers" | "story">("transcript");
  const [transcript, setTranscript] = useState(TRANSCRIPT);
  const [chapters, setChapters] = useState(CHAPTERS);
  const [brollSuggestions, setBRollSuggestions] = useState(BROLL_SUGGESTIONS);
  const [searchQuery, setSearchQuery] = useState("");
  const [editingChapter, setEditingChapter] = useState<string | null>(null);

  const filteredTranscript = transcript.filter(
    (line) => !searchQuery || line.text.toLowerCase().includes(searchQuery.toLowerCase()) || line.speaker.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleLine = useCallback((id: string) => {
    setTranscript((prev) => prev.map((l) => (l.id === id ? { ...l, selected: !l.selected } : l)));
  }, []);

  const selectAll = useCallback(() => {
    setTranscript((prev) => prev.map((l) => ({ ...l, selected: true })));
  }, []);

  const selectNone = useCallback(() => {
    setTranscript((prev) => prev.map((l) => ({ ...l, selected: false })));
  }, []);

  const toggleBRoll = useCallback((id: string) => {
    setBRollSuggestions((prev) => prev.map((b) => (b.id === id ? { ...b, applied: !b.applied } : b)));
  }, []);

  const applyAllBRoll = useCallback(() => {
    setBRollSuggestions((prev) => prev.map((b) => ({ ...b, applied: true })));
  }, []);

  const selectedCount = transcript.filter((l) => l.selected).length;
  const speakerCount = new Set(transcript.map((l) => l.speaker)).size;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center">
            <BookOpen className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white/90">Documentary Mode</h3>
            <p className="text-[10px] text-white/40">Transcript-based editing & story structure</p>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg text-white/40 hover:text-white/70 hover:bg-white/5 transition-colors">
          ×
        </button>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 px-4 py-2 border-b border-white/5 overflow-x-auto no-scrollbar">
        {[
          { id: "transcript" as const, label: "Transcript", icon: Type },
          { id: "chapters" as const, label: "Chapters", icon: BookOpen },
          { id: "broll" as const, label: "B-Roll", icon: Film },
          { id: "speakers" as const, label: "Speakers", icon: Users },
          { id: "story" as const, label: "Story", icon: Layers },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setView(tab.id)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
              view === tab.id ? "bg-teal-500/15 text-teal-400" : "text-white/40 hover:text-white/60 hover:bg-white/5"
            }`}
          >
            <tab.icon className="w-3 h-3" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Stats bar */}
      <div className="flex items-center gap-3 px-4 py-2 border-b border-white/5 text-[10px] text-white/30">
        <span>{selectedCount}/{transcript.length} lines selected</span>
        <span>·</span>
        <span>{speakerCount} speakers</span>
        <span>·</span>
        <span>{chapters.length} chapters</span>
        <span>·</span>
        <span>{brollSuggestions.filter((b) => b.applied).length}/{brollSuggestions.length} B-roll applied</span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {view === "transcript" && (
          <div className="space-y-3">
            {/* Search */}
            <div className="flex items-center gap-2 bg-white/5 rounded-xl px-3 py-2">
              <Search className="w-3.5 h-3.5 text-white/30" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search transcript..."
                className="flex-1 bg-transparent text-xs text-white/80 placeholder-white/30 outline-none"
              />
            </div>

            {/* Actions */}
            <div className="flex gap-1">
              <button onClick={selectAll} className="px-2 py-1 rounded text-[10px] bg-white/5 text-white/40 hover:bg-white/10 transition-colors">Select All</button>
              <button onClick={selectNone} className="px-2 py-1 rounded text-[10px] bg-white/5 text-white/40 hover:bg-white/10 transition-colors">Clear</button>
              <div className="flex-1" />
              <button className="px-2 py-1 rounded text-[10px] bg-teal-500/15 text-teal-400 hover:bg-teal-500/25 transition-colors">
                Create from Selection ({selectedCount})
              </button>
            </div>

            {/* Transcript lines */}
            {filteredTranscript.map((line) => (
              <button
                key={line.id}
                onClick={() => toggleLine(line.id)}
                className={`w-full flex items-start gap-2 px-3 py-2 rounded-xl border text-left transition-all ${
                  line.selected ? "border-teal-500/30 bg-teal-500/5" : "border-white/5 bg-white/[0.02] hover:bg-white/5"
                }`}
              >
                <div className={`w-3 h-3 rounded mt-0.5 flex-shrink-0 border transition-colors ${
                  line.selected ? "bg-teal-500 border-teal-400" : "border-white/20"
                }`}>
                  {line.selected && <span className="text-[8px] text-white flex items-center justify-center leading-none">✓</span>}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[10px] font-semibold text-teal-400/70">{line.speaker}</span>
                    <span className="text-[9px] text-white/20">{line.startSec}s – {line.endSec}s</span>
                  </div>
                  <p className="text-[11px] text-white/60 leading-relaxed">{line.text}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {view === "chapters" && (
          <div className="space-y-2">
            {chapters.map((ch, idx) => (
              <div key={ch.id} className="bg-white/[0.03] rounded-xl p-3 border border-white/5">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-5 h-5 rounded-full bg-teal-500/20 text-teal-400 text-[9px] font-bold flex items-center justify-center">{idx + 1}</span>
                  {editingChapter === ch.id ? (
                    <input
                      autoFocus
                      defaultValue={ch.title}
                      onBlur={(e) => {
                        setChapters((prev) => prev.map((c) => (c.id === ch.id ? { ...c, title: e.target.value } : c)));
                        setEditingChapter(null);
                      }}
                      className="flex-1 bg-white/5 rounded px-2 py-0.5 text-xs text-white/80 outline-none"
                    />
                  ) : (
                    <span className="text-xs font-semibold text-white/70 flex-1">{ch.title}</span>
                  )}
                  <button
                    onClick={() => setEditingChapter(editingChapter === ch.id ? null : ch.id)}
                    className="p-1 rounded hover:bg-white/10 transition-colors"
                  >
                    <Edit3 className="w-3 h-3 text-white/30" />
                  </button>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-white/30 mb-1">
                  <Clock className="w-3 h-3" />
                  <span>{ch.startTime} – {ch.endTime}</span>
                </div>
                <p className="text-[10px] text-white/40">{ch.description}</p>
              </div>
            ))}

            <button
              onClick={() => setChapters((prev) => [...prev, { id: `ch${Date.now()}`, title: "New Chapter", startTime: "0:00", endTime: "0:00", description: "" }])}
              className="w-full py-2 rounded-xl border border-dashed border-white/10 text-[11px] text-white/30 hover:text-white/50 hover:border-white/20 transition-colors"
            >
              + Add Chapter
            </button>
          </div>
        )}

        {view === "broll" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-semibold text-white/60 uppercase tracking-wider">AI B-Roll Suggestions</h4>
              <button onClick={applyAllBRoll} className="px-2 py-1 rounded text-[10px] font-medium bg-teal-500/15 text-teal-400 hover:bg-teal-500/25 transition-colors">
                Apply All
              </button>
            </div>

            {brollSuggestions.map((b) => (
              <div
                key={b.id}
                className={`rounded-xl p-3 border transition-all ${
                  b.applied ? "border-emerald-500/20 bg-emerald-500/5" : "border-white/5 bg-white/[0.03]"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-medium text-white/40">{b.timeRange}</span>
                  <button
                    onClick={() => toggleBRoll(b.id)}
                    className={`px-2 py-0.5 rounded text-[9px] font-medium transition-colors ${
                      b.applied ? "bg-emerald-500/20 text-emerald-400" : "bg-white/5 text-white/40 hover:bg-white/10"
                    }`}
                  >
                    {b.applied ? "Applied" : "Apply"}
                  </button>
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="text-white/40">{b.currentShot}</span>
                  <ChevronRight className="w-3 h-3 text-teal-400/60" />
                  <span className="text-teal-400 font-medium">{b.suggestion}</span>
                </div>
                <p className="text-[10px] text-white/30 mt-1">{b.reason}</p>
              </div>
            ))}
          </div>
        )}

        {view === "speakers" && (
          <div className="space-y-2">
            {Array.from(new Set(transcript.map((l) => l.speaker))).map((speaker) => {
              const lines = transcript.filter((l) => l.speaker === speaker);
              const totalDuration = lines.reduce((acc, l) => acc + (l.endSec - l.startSec), 0);
              return (
                <div key={speaker} className="bg-white/[0.03] rounded-xl p-3 border border-white/5">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-8 h-8 rounded-full bg-teal-500/20 flex items-center justify-center">
                      <Users className="w-4 h-4 text-teal-400" />
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-white/70 block">{speaker}</span>
                      <span className="text-[10px] text-white/30">{lines.length} lines · {totalDuration}s speaking time</span>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-teal-500/40 rounded-full" style={{ width: `${(totalDuration / 50) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {view === "story" && (
          <div className="space-y-3">
            <h4 className="text-[11px] font-semibold text-white/60 uppercase tracking-wider">Story Timeline</h4>
            <div className="relative pl-6 space-y-4">
              <div className="absolute left-2 top-0 bottom-0 w-px bg-teal-500/20" />
              {chapters.map((ch, idx) => (
                <div key={ch.id} className="relative">
                  <div className="absolute -left-4 top-1 w-3 h-3 rounded-full bg-teal-500/30 border-2 border-teal-400" />
                  <div className="bg-white/[0.03] rounded-xl p-3 border border-white/5">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-white/70">{ch.title}</span>
                      <span className="text-[9px] text-teal-400/60">{ch.startTime}</span>
                    </div>
                    <p className="text-[10px] text-white/40">{ch.description}</p>
                    <div className="mt-2 flex gap-1">
                      <button className="px-2 py-0.5 rounded text-[9px] bg-white/5 text-white/30 hover:bg-white/10 transition-colors">
                        <Play className="w-2.5 h-2.5 inline mr-0.5" /> Preview
                      </button>
                      <button className="px-2 py-0.5 rounded text-[9px] bg-white/5 text-white/30 hover:bg-white/10 transition-colors">
                        <Scissors className="w-2.5 h-2.5 inline mr-0.5" /> Cut
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
