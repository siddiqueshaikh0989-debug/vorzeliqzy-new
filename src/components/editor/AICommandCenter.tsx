import { useState, useCallback, useRef, useEffect } from "react";
import {
  Sparkles, Send, Clock, Star, ArrowRight, X, Search,
  Wand2, Scissors, Music, Type, Palette, Film, Volume2,
  Zap, Globe, RotateCcw, Loader2, Check, ChevronDown,
} from "lucide-react";

/* ─── Types ─── */

interface CommandSuggestion {
  id: string;
  label: string;
  category: string;
  description: string;
  icon: typeof Sparkles;
  panelId?: string;
  premium?: boolean;
}

interface CommandHistory {
  id: string;
  command: string;
  timestamp: number;
  status: "completed" | "failed" | "pending";
  result?: string;
  panelId?: string;
}

interface AIMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
  actions?: CommandAction[];
}

interface CommandAction {
  label: string;
  panelId: string;
  description: string;
}

/* ─── Predefined suggestions ─── */

const SUGGESTIONS: CommandSuggestion[] = [
  { id: "find-best", label: "Find my best clips", category: "Search", description: "AI analyzes footage and identifies strongest moments", icon: Search, panelId: "ai-search-tools" },
  { id: "short-version", label: "Make a 30 second version", category: "Edit", description: "Create a condensed version of your timeline", icon: Scissors, panelId: "ai-content-factory", premium: true },
  { id: "cinematic", label: "Make this more cinematic", category: "Color", description: "Apply cinematic color treatment and effects", icon: Palette, panelId: "ai-production-center", premium: true },
  { id: "fix-audio", label: "Fix the audio", category: "Audio", description: "Analyze and repair audio issues", icon: Volume2, panelId: "ai-mix-engineer", premium: true },
  { id: "match-colors", label: "Match the colors", category: "Color", description: "Match color between clips", icon: Palette, panelId: "adjust", premium: true },
  { id: "captions", label: "Create captions", category: "Text", description: "Auto-generate captions from speech", icon: Type, panelId: "captions" },
  { id: "vertical", label: "Make a vertical version", category: "Format", description: "Create 9:16 portrait version", icon: Globe, panelId: "aspect-converter" },
  { id: "three-openings", label: "Create three different openings", category: "Edit", description: "Generate multiple intro options", icon: Film, panelId: "creative-workspace", premium: true },
  { id: "continuity", label: "Find continuity problems", category: "Review", description: "Analyze for visual/audio inconsistencies", icon: RotateCcw, panelId: "premium-intelligence", premium: true },
  { id: "social", label: "Prepare for social media", category: "Export", description: "Optimize settings for social platforms", icon: Zap, panelId: "publishing-assistant" },
  { id: "remove-silence", label: "Remove silences", category: "Edit", description: "Cut long pauses from the timeline", icon: Scissors, panelId: "smart-cut" },
  { id: "highlight-reel", label: "Create a highlight reel", category: "Edit", description: "AI picks the best moments into a sequence", icon: Star, panelId: "ai-rough-cut", premium: true },
  { id: "beat-sync", label: "Sync to music beats", category: "Audio", description: "Align cuts and transitions to music", icon: Music, panelId: "beat-workflow" },
  { id: "quality-check", label: "Run quality check", category: "Review", description: "Full project quality analysis", icon: Check, panelId: "edit-check" },
  { id: "sound-design", label: "Add sound design", category: "Audio", description: "AI suggests and adds sound effects", icon: Volume2, panelId: "ai-mix-engineer", premium: true },
  { id: "brand-apply", label: "Apply my brand kit", category: "Brand", description: "Apply saved brand colors, fonts, logo", icon: Palette, panelId: "brand-kit" },
];

const CATEGORIES = ["All", "Search", "Edit", "Color", "Audio", "Text", "Format", "Review", "Export", "Brand"];

/* ─── AI Command Center ─── */

export function AICommandCenter({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [history, setHistory] = useState<CommandHistory[]>([]);
  const [category, setCategory] = useState("All");
  const [isProcessing, setIsProcessing] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const filteredSuggestions = SUGGESTIONS.filter(
    (s) => category === "All" || s.category === category
  );

  const processCommand = useCallback(async (command: string) => {
    if (!command.trim()) return;

    const userMsg: AIMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: command,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setQuery("");
    setIsProcessing(true);

    // Simulate AI processing
    await new Promise((r) => setTimeout(r, 1200 + Math.random() * 800));

    // Match command to existing tools
    const lowerCmd = command.toLowerCase();
    const actions: CommandAction[] = [];
    let responseText = "";

    if (lowerCmd.includes("caption") || lowerCmd.includes("subtitle") || lowerCmd.includes("text")) {
      actions.push({ label: "Open Captions", panelId: "captions", description: "Auto-generate captions" });
      if (lowerCmd.includes("translat")) {
        actions.push({ label: "Open Translator", panelId: "subtitle-translator", description: "Translate to other languages" });
      }
      responseText = "I'll open the caption tools for you. The AI caption generator will transcribe speech and create styled subtitles. You can also use the subtitle translator for multi-language support.";
    } else if (lowerCmd.includes("audio") || lowerCmd.includes("sound") || lowerCmd.includes("music") || lowerCmd.includes("voice")) {
      if (lowerCmd.includes("mix") || lowerCmd.includes("fix") || lowerCmd.includes("clean")) {
        actions.push({ label: "Open Mix Engineer", panelId: "ai-mix-engineer", description: "AI audio analysis & repair" });
        responseText = "Opening the AI Mix Engineer. It will analyze your audio tracks, detect issues like clipping, frequency conflicts, and loudness inconsistencies, then propose an optimized mix.";
      } else {
        actions.push({ label: "Open Audio Mixer", panelId: "audio-mixer", description: "Multi-track audio controls" });
        responseText = "Opening the Audio Mixer with full multi-track controls including volume, EQ, compression, and effects.";
      }
    } else if (lowerCmd.includes("color") || lowerCmd.includes("grade") || lowerCmd.includes("cinematic") || lowerCmd.includes("look")) {
      actions.push({ label: "Open Color Tools", panelId: "adjust", description: "Color correction & grading" });
      actions.push({ label: "Open Curves", panelId: "curves", description: "RGB curve editor" });
      responseText = "Opening the color correction tools. I'll help you achieve the look you want — from cinematic warm tones to dramatic contrast.";
    } else if (lowerCmd.includes("effect") || lowerCmd.includes("vfx") || lowerCmd.includes("filter")) {
      actions.push({ label: "Open Effects", panelId: "effects", description: "Effects library" });
      actions.push({ label: "Open Filters", panelId: "filters", description: "Filter presets" });
      responseText = "Opening the effects and filters library. Choose from 100+ visual effects organized by style.";
    } else if (lowerCmd.includes("export") || lowerCmd.includes("render") || lowerCmd.includes("share") || lowerCmd.includes("social")) {
      actions.push({ label: "Open Export", panelId: "export", description: "Advanced export settings" });
      if (lowerCmd.includes("social")) {
        actions.push({ label: "Publishing Assistant", panelId: "publishing-assistant", description: "Platform-optimized settings" });
      }
      responseText = "Opening export settings. I'll help you configure the perfect output format for your target platform.";
    } else if (lowerCmd.includes("short") || lowerCmd.includes("reel") || lowerCmd.includes("tiktok") || lowerCmd.includes("vertical")) {
      actions.push({ label: "Content Factory", panelId: "ai-content-factory", description: "Multi-format creation" });
      actions.push({ label: "Aspect Ratio", panelId: "aspect-converter", description: "Convert aspect ratios" });
      responseText = "Opening the Content Factory. I can help you create vertical, short, or social-optimized versions from your main project.";
    } else if (lowerCmd.includes("cut") || lowerCmd.includes("trim") || lowerCmd.includes("silence") || lowerCmd.includes("pause")) {
      actions.push({ label: "Smart Cut", panelId: "smart-cut", description: "Scene/silence detection" });
      responseText = "Opening Smart Cut tools. I'll analyze your footage for silence, scene changes, and unnecessary pauses.";
    } else if (lowerCmd.includes("track") || lowerCmd.includes("follow") || lowerCmd.includes("motion")) {
      actions.push({ label: "Motion Tracking", panelId: "motion-tracking", description: "Track objects & faces" });
      responseText = "Opening the motion tracking panel. Select an object in the preview to start tracking.";
    } else if (lowerCmd.includes("transition")) {
      actions.push({ label: "Transitions", panelId: "transitions", description: "Browse transitions" });
      responseText = "Opening the transitions browser with 50+ transitions organized by style.";
    } else if (lowerCmd.includes("text") || lowerCmd.includes("title") || lowerCmd.includes("lower third")) {
      actions.push({ label: "Text Editor", panelId: "text-editor", description: "Professional text tools" });
      responseText = "Opening the text editor with animated presets, custom fonts, and professional typography tools.";
    } else if (lowerCmd.includes("rough cut") || lowerCmd.includes("best clip") || lowerCmd.includes("highlight")) {
      actions.push({ label: "Rough Cut Builder", panelId: "ai-rough-cut", description: "AI footage analysis" });
      actions.push({ label: "B-Roll Director", panelId: "ai-broll-director", description: "AI B-roll suggestions" });
      responseText = "Opening AI analysis tools. I'll review your footage, identify strong takes, and suggest improvements.";
    } else if (lowerCmd.includes("continuity") || lowerCmd.includes("quality") || lowerCmd.includes("check")) {
      actions.push({ label: "Edit Check", panelId: "edit-check", description: "Pre-export quality analysis" });
      responseText = "Running a quality check on your project. I'll analyze video, audio, captions, and timeline for issues.";
    } else if (lowerCmd.includes("green screen") || lowerCmd.includes("chroma") || lowerCmd.includes("key")) {
      actions.push({ label: "Chroma Key", panelId: "chroma-key", description: "Green screen keying" });
      responseText = "Opening the chroma key panel for green screen removal.";
    } else if (lowerCmd.includes("speed") || lowerCmd.includes("slow") || lowerCmd.includes("fast") || lowerCmd.includes("ramp")) {
      actions.push({ label: "Speed Control", panelId: "speed", description: "Speed control & ramps" });
      responseText = "Opening speed controls. You can set constant speed, create speed ramps, or apply curve-based timing.";
    } else {
      responseText = `I can help with that. Here are the tools best suited for your request. Click any action to open the relevant panel.`;
      actions.push({ label: "AI Tools", panelId: "ai", description: "Browse all AI tools" });
    }

    // Add to history
    const historyEntry: CommandHistory = {
      id: `h-${Date.now()}`,
      command,
      timestamp: Date.now(),
      status: "completed",
      result: responseText,
      ...(actions[0]?.panelId ? { panelId: actions[0].panelId } : {}),
    };
    setHistory((prev) => [historyEntry, ...prev].slice(0, 50));

    const assistantMsg: AIMessage = {
      id: `a-${Date.now()}`,
      role: "assistant",
      content: responseText,
      timestamp: Date.now(),
      actions,
    };
    setMessages((prev) => [...prev, assistantMsg]);
    setIsProcessing(false);
  }, []);

  const handleSuggestionClick = useCallback((s: CommandSuggestion) => {
    processCommand(s.label);
  }, [processCommand]);

  const handleHistoryClick = useCallback((h: CommandHistory) => {
    processCommand(h.command);
  }, [processCommand]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white/90">AI Command Center</h3>
            <p className="text-[10px] text-white/40">Type any editing command</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowHistory(!showHistory)}
            className={`p-1.5 rounded-lg transition-colors ${showHistory ? "bg-white/10 text-white" : "text-white/40 hover:text-white/70 hover:bg-white/5"}`}
          >
            <Clock className="w-4 h-4" />
          </button>
          <button onClick={onClose} className="p-1.5 rounded-lg text-white/40 hover:text-white/70 hover:bg-white/5 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* History Panel */}
      {showHistory && (
        <div className="border-b border-white/5 max-h-48 overflow-y-auto">
          <div className="px-4 py-2">
            <h4 className="text-[10px] font-semibold text-white/40 uppercase tracking-wider mb-2">Recent Commands</h4>
            {history.length === 0 ? (
              <p className="text-xs text-white/30">No commands yet</p>
            ) : (
              <div className="space-y-1">
                {history.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => handleHistoryClick(h)}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left hover:bg-white/5 transition-colors group"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${h.status === "completed" ? "bg-emerald-400" : h.status === "failed" ? "bg-red-400" : "bg-amber-400"}`} />
                    <span className="text-xs text-white/60 truncate flex-1">{h.command}</span>
                    <ArrowRight className="w-3 h-3 text-white/20 group-hover:text-white/50 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-600/20 flex items-center justify-center mb-4">
              <Sparkles className="w-8 h-8 text-amber-400/60" />
            </div>
            <h3 className="text-sm font-semibold text-white/70 mb-1">What would you like to do?</h3>
            <p className="text-xs text-white/40 max-w-[240px]">Type a command or choose a suggestion below</p>
          </div>
        )}

        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-xl px-3 py-2 ${
              msg.role === "user"
                ? "bg-amber-500/20 text-amber-100"
                : "bg-white/5 text-white/70"
            }`}>
              <p className="text-xs leading-relaxed">{msg.content}</p>
              {msg.actions && msg.actions.length > 0 && (
                <div className="mt-2 space-y-1">
                  {msg.actions.map((action) => (
                    <button
                      key={action.panelId}
                      onClick={() => {
                        // Dispatch a custom event to open the panel
                        window.dispatchEvent(new CustomEvent("vorz-open-panel", { detail: { panelId: action.panelId } }));
                      }}
                      className="flex items-center gap-2 w-full px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 transition-colors text-left group"
                    >
                      <ArrowRight className="w-3 h-3 text-amber-400 group-hover:text-amber-300" />
                      <div>
                        <span className="text-[11px] font-medium text-white/80 block">{action.label}</span>
                        <span className="text-[10px] text-white/40">{action.description}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {isProcessing && (
          <div className="flex justify-start">
            <div className="bg-white/5 rounded-xl px-3 py-2 flex items-center gap-2">
              <Loader2 className="w-3 h-3 text-amber-400 animate-spin" />
              <span className="text-xs text-white/50">Analyzing...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Category filters */}
      {messages.length === 0 && (
        <div className="px-4 pb-2">
          <div className="flex gap-1 overflow-x-auto no-scrollbar">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-medium whitespace-nowrap transition-colors ${
                  category === cat
                    ? "bg-amber-500/20 text-amber-300"
                    : "text-white/40 hover:text-white/60 hover:bg-white/5"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Suggestions */}
      {messages.length === 0 && (
        <div className="px-4 pb-2 max-h-44 overflow-y-auto">
          <div className="grid grid-cols-1 gap-1">
            {filteredSuggestions.map((s) => {
              const Icon = s.icon;
              return (
                <button
                  key={s.id}
                  onClick={() => handleSuggestionClick(s)}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 transition-colors text-left group"
                >
                  <div className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0 group-hover:bg-white/10 transition-colors">
                    <Icon className="w-3.5 h-3.5 text-white/50" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-white/70 font-medium truncate">{s.label}</span>
                      {s.premium && (
                        <span className="px-1 py-0.5 rounded text-[8px] font-semibold bg-gradient-to-r from-amber-500/30 to-orange-500/30 text-amber-300">PRO</span>
                      )}
                    </div>
                    <span className="text-[10px] text-white/30 truncate block">{s.description}</span>
                  </div>
                  <ArrowRight className="w-3 h-3 text-white/20 group-hover:text-white/50 opacity-0 group-hover:opacity-100 transition-all flex-shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="px-4 pb-4 pt-2 border-t border-white/5">
        <div className="flex items-center gap-2 bg-white/5 rounded-xl px-3 py-2">
          <Wand2 className="w-4 h-4 text-amber-400/60 flex-shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !isProcessing) processCommand(query);
            }}
            placeholder="Describe what you want to do..."
            className="flex-1 bg-transparent text-xs text-white/80 placeholder-white/30 outline-none"
            disabled={isProcessing}
          />
          <button
            onClick={() => !isProcessing && processCommand(query)}
            disabled={!query.trim() || isProcessing}
            className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
