import { useState } from "react";
import { Search, Mic2, MessageSquare, Clock, Sparkles, Smile, Film, BookOpen, Tag, ChevronRight, Play, Copy } from "lucide-react";

type SearchTool = "scene" | "transcript" | "quotes" | "speakers" | "filler" | "chapters" | "highlights" | "memes";

interface SearchResult { id: string; time: number; label: string; detail: string; confidence: number; }
interface Speaker { id: string; name: string; segments: number; color: string; }
interface Chapter { id: string; time: number; title: string; duration: number; }
interface FillerItem { id: string; time: number; word: string; duration: number; type: "filler" | "pause" | "repetition"; }

const TOOLS: { id: SearchTool; label: string; icon: typeof Search; desc: string; tier: "free" }[] = [
  { id: "scene", label: "Scene Search", icon: Film, desc: "Find clips by description", tier: "free" },
  { id: "transcript", label: "Transcript Search", icon: Search, desc: "Search spoken words", tier: "free" },
  { id: "quotes", label: "Quote Finder", icon: MessageSquare, desc: "Find strong moments", tier: "free" },
  { id: "speakers", label: "Speaker Labels", icon: Mic2, desc: "Identify speakers", tier: "free" },
  { id: "filler", label: "Filler Analyzer", icon: Clock, desc: "Detect pauses & fillers", tier: "free" },
  { id: "chapters", label: "Chapter Builder", icon: BookOpen, desc: "Suggest chapters", tier: "free" },
  { id: "highlights", label: "Highlight Reel", icon: Sparkles, desc: "Best moments", tier: "free" },
  { id: "memes", label: "Meme Moments", icon: Smile, desc: "Funny moments", tier: "free" },
];

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

function ToolButton({ tool, active, onClick }: { tool: typeof TOOLS[number]; active: boolean; onClick: () => void }) {
  const Icon = tool.icon;
  return (
    <button type="button" onClick={onClick}
      className={`flex items-center gap-2 rounded-xl px-3 py-2 text-left transition-all ${active ? "bg-gold/15 border border-gold/30 text-gold" : "bg-[oklch(0.12_0.01_265)] border border-border/20 text-muted-foreground/60 hover:bg-[oklch(0.15_0.01_265)]"}`}>
      <Icon className="size-4 shrink-0" />
      <div className="min-w-0">
        <p className="text-xs font-bold truncate">{tool.label}</p>
        <p className="text-[10px] text-muted-foreground/40 truncate">{tool.desc}</p>
      </div>
    </button>
  );
}

export function AISearchTools() {
  const [activeTool, setActiveTool] = useState<SearchTool>("scene");
  const [query, setQuery] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);

  const [speakers] = useState<Speaker[]>([
    { id: "s1", name: "Speaker 1", segments: 14, color: "bg-blue-500" },
    { id: "s2", name: "Speaker 2", segments: 9, color: "bg-gold" },
    { id: "s3", name: "Speaker 3", segments: 5, color: "bg-teal" },
  ]);

  const [chapters] = useState<Chapter[]>([
    { id: "ch1", time: 0, title: "Introduction", duration: 45 },
    { id: "ch2", time: 45, title: "Main Content", duration: 120 },
    { id: "ch3", time: 165, title: "Key Moment", duration: 35 },
    { id: "ch4", time: 200, title: "Conclusion", duration: 40 },
  ]);

  const [fillers, setFillers] = useState<FillerItem[]>([]);

  const runAnalysis = () => {
    if (!query.trim() && activeTool !== "speakers" && activeTool !== "chapters" && activeTool !== "filler" && activeTool !== "highlights" && activeTool !== "memes") return;
    setAnalyzing(true);
    setResults([]);
    setTimeout(() => {
      if (activeTool === "scene") {
        setResults([
          { id: "r1", time: 12, label: "Opening shot", detail: `Matches "${query}" — wide establishing shot`, confidence: 92 },
          { id: "r2", time: 47, label: "Close-up moment", detail: `Subject visible matching "${query}"`, confidence: 85 },
          { id: "r3", time: 89, label: "Action sequence", detail: `Movement matches "${query}" description`, confidence: 78 },
          { id: "r4", time: 134, label: "Another match", detail: `Visual similarity to "${query}"`, confidence: 71 },
        ]);
      } else if (activeTool === "transcript") {
        setResults([
          { id: "r1", time: 23, label: `Found "${query}"`, detail: "Speaker 1 mentions this during introduction", confidence: 95 },
          { id: "r2", time: 67, label: `Reference to "${query}"`, detail: "Speaker 2 responds about the topic", confidence: 88 },
          { id: "r3", time: 112, label: `Discussion of "${query}"`, detail: "Extended conversation segment", confidence: 82 },
        ]);
      } else if (activeTool === "quotes") {
        setResults([
          { id: "r1", time: 31, label: "Strong opening statement", detail: "Compelling hook — good for social clips", confidence: 94 },
          { id: "r2", time: 78, label: "Key insight delivered", detail: "Clear, quotable statement with impact", confidence: 90 },
          { id: "r3", time: 145, label: "Emotional peak", detail: "Genuine reaction — high engagement potential", confidence: 87 },
          { id: "r4", time: 198, label: "Witty remark", detail: "Humor moment — shareable content", confidence: 76 },
        ]);
      } else if (activeTool === "filler") {
        setFillers([
          { id: "f1", time: 8, word: "um", duration: 0.6, type: "filler" },
          { id: "f2", time: 15, word: "Long pause", duration: 3.2, type: "pause" },
          { id: "f3", time: 29, word: "you know", duration: 0.4, type: "filler" },
          { id: "f4", time: 41, word: "Like...", duration: 0.5, type: "filler" },
          { id: "f5", time: 52, word: "Repetition detected", duration: 1.8, type: "repetition" },
          { id: "f6", time: 68, word: "Long pause", duration: 4.1, type: "pause" },
          { id: "f7", time: 89, word: "Basically", duration: 0.3, type: "filler" },
          { id: "f8", time: 103, word: "Long pause", duration: 2.7, type: "pause" },
        ]);
      } else if (activeTool === "highlights") {
        setResults([
          { id: "r1", time: 23, label: "🎯 Strong hook moment", detail: "Energetic opening — great for teaser", confidence: 95 },
          { id: "r2", time: 67, label: "💡 Key reveal", detail: "Important information delivered clearly", confidence: 91 },
          { id: "r3", time: 112, label: "🔥 Peak energy", detail: "Highest audio energy in the project", confidence: 88 },
          { id: "r4", time: 156, label: "😄 Funny moment", detail: "Audience reaction detected", confidence: 84 },
          { id: "r5", time: 189, label: "🎬 Cinematic shot", detail: "Best visual composition detected", confidence: 80 },
        ]);
      } else if (activeTool === "memes") {
        setResults([
          { id: "r1", time: 45, label: "😄 Unexpected reaction", detail: "Facial expression suggests genuine surprise", confidence: 88 },
          { id: "r2", time: 89, label: "😅 Awkward pause", detail: "Comedic timing — natural pause after statement", confidence: 82 },
          { id: "r3", time: 134, label: "🤣 Double-take moment", detail: "Head movement suggests disbelief", confidence: 76 },
        ]);
      } else if (activeTool === "chapters") {
        setResults([]);
      }
      setAnalyzing(false);
    }, 1500);
  };

  const jumpTo = (time: number) => {
    void time;
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-2">
          <Search className="size-4 text-gold" />
          <h3 className="text-sm font-bold">AI Search Tools</h3>
          <span className="ml-auto rounded-md bg-green-500/15 px-1.5 py-0.5 text-[9px] font-bold text-green-400">FREE</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {TOOLS.map((t) => (
            <ToolButton key={t.id} tool={t} active={activeTool === t.id} onClick={() => { setActiveTool(t.id); setResults([]); setFillers([]); setQuery(""); }} />
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-3 space-y-3">
        {activeTool === "speakers" ? (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground/60">Detected speakers in your media:</p>
            {speakers.map((s) => (
              <div key={s.id} className="flex items-center gap-3 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3">
                <div className={`size-8 rounded-full ${s.color} flex items-center justify-center text-xs font-bold text-black`}>
                  {s.name.split(" ").map((w) => w[0]).join("")}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold">{s.name}</p>
                  <p className="text-[10px] text-muted-foreground/50">{s.segments} segments detected</p>
                </div>
                <button type="button" className="text-[10px] text-gold hover:underline">Rename</button>
              </div>
            ))}
            <p className="text-[10px] text-muted-foreground/40">Speaker labels can be manually corrected.</p>
          </div>
        ) : activeTool === "filler" ? (
          <div className="space-y-2">
            {analyzing ? (
              <div className="flex items-center gap-2 text-gold text-xs"><Clock className="size-3 animate-spin" /> Analyzing audio...</div>
            ) : fillers.length > 0 ? (
              <>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold">Found {fillers.length} items</p>
                  <button type="button" onClick={() => { setFillers([]); setAnalyzing(true); setTimeout(() => { setFillers([]); runAnalysis(); }, 100); }} className="text-[10px] text-gold">Re-analyze</button>
                </div>
                {fillers.map((f) => (
                  <div key={f.id}
                    className={`flex items-center gap-2 rounded-lg p-2 text-xs cursor-pointer hover:bg-[oklch(0.15_0.01_265)] transition-all ${f.type === "pause" ? "bg-amber-500/10 border border-amber-500/20" : f.type === "repetition" ? "bg-red-500/10 border border-red-500/20" : "bg-[oklch(0.12_0.01_265)] border border-border/20"}`}
                    onClick={() => jumpTo(f.time)}>
                    <span className="text-muted-foreground/50 tabular-nums w-10">{formatTime(f.time)}</span>
                    <span className={`font-bold ${f.type === "pause" ? "text-amber-400" : f.type === "repetition" ? "text-red-400" : "text-orange-400"}`}>
                      {f.type === "pause" ? "⏸" : f.type === "repetition" ? "🔄" : "💬"}
                    </span>
                    <span className="flex-1 truncate">{f.word}</span>
                    <span className="text-muted-foreground/40">{f.duration.toFixed(1)}s</span>
                  </div>
                ))}
                <p className="text-[10px] text-muted-foreground/40 mt-2">Suggestions shown for review — nothing is auto-deleted.</p>
              </>
            ) : (
              <div className="text-center py-6">
                <Clock className="size-8 text-muted-foreground/20 mx-auto mb-2" />
                <p className="text-xs text-muted-foreground/50">Detect long pauses, filler words, and repetitions</p>
              </div>
            )}
          </div>
        ) : activeTool === "chapters" ? (
          <div className="space-y-2">
            {analyzing ? (
              <div className="flex items-center gap-2 text-gold text-xs"><BookOpen className="size-3 animate-spin" /> Analyzing structure...</div>
            ) : (
              <>
                <p className="text-xs text-muted-foreground/60">Suggested chapters based on content analysis:</p>
                {chapters.map((ch, i) => (
                  <div key={ch.id} className="flex items-center gap-3 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3">
                    <div className="size-6 rounded-lg bg-gold/15 flex items-center justify-center text-[10px] font-bold text-gold">{i + 1}</div>
                    <div className="flex-1 min-w-0">
                      <input type="text" defaultValue={ch.title}
                        className="bg-transparent text-xs font-bold w-full outline-none border-b border-transparent hover:border-border/40 focus:border-gold/40 transition-colors" />
                      <p className="text-[10px] text-muted-foreground/50">{formatTime(ch.time)} — {ch.duration}s</p>
                    </div>
                    <button type="button" onClick={() => jumpTo(ch.time)} className="text-gold hover:text-gold/80"><Play className="size-3" /></button>
                  </div>
                ))}
                <p className="text-[10px] text-muted-foreground/40">Edit titles above. Chapters are suggestions — you decide what to keep.</p>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex gap-2">
              <input type="text" value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  activeTool === "scene" ? "Describe what to find..." :
                  activeTool === "transcript" ? "Search words or phrases..." :
                  activeTool === "quotes" ? "Find strong moments..." :
                  activeTool === "highlights" ? "Find best moments..." :
                  "Search..."
                }
                className="flex-1 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/30 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/30 outline-none focus:border-gold/40 transition-colors"
                onKeyDown={(e) => { if (e.key === "Enter") runAnalysis(); }} />
              <button type="button" onClick={runAnalysis}
                className="rounded-xl bg-gold/15 px-3 py-2 text-xs font-bold text-gold hover:bg-gold/25 transition-colors">
                <Search className="size-4" />
              </button>
            </div>
            {analyzing && (
              <div className="flex items-center gap-2 rounded-xl bg-gold/10 border border-gold/20 p-3 text-xs text-gold">
                <Search className="size-3 animate-pulse" /> Analyzing content...
              </div>
            )}
            {results.map((r) => (
              <div key={r.id} onClick={() => jumpTo(r.time)}
                className="flex items-start gap-3 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3 cursor-pointer hover:bg-[oklch(0.15_0.01_265)] transition-all group">
                <div className="shrink-0 text-[10px] tabular-nums text-gold font-bold mt-0.5">{formatTime(r.time)}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold truncate">{r.label}</p>
                  <p className="text-[10px] text-muted-foreground/50 truncate">{r.detail}</p>
                </div>
                <div className="shrink-0 flex items-center gap-1.5">
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${r.confidence >= 85 ? "bg-green-500/15 text-green-400" : r.confidence >= 75 ? "bg-yellow-500/15 text-yellow-400" : "bg-orange-500/15 text-orange-400"}`}>
                    {r.confidence}%
                  </span>
                  <Play className="size-3 text-muted-foreground/30 group-hover:text-gold transition-colors" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
