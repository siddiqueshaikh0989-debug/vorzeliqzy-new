import { useState } from "react";
import { PenTool, Camera, AlertTriangle, Smile, Subtitles, Palette, Zap, Flag, Film, Headphones, ChevronRight, Check, X, Wand2 } from "lucide-react";

type PremiumTool = "script" | "shot" | "continuity" | "reactions" | "transcript-edit" | "subtitle-style" | "hooks" | "endings" | "trailers" | "audio-repair";

const TOOLS: { id: PremiumTool; label: string; icon: typeof PenTool; desc: string }[] = [
  { id: "script", label: "Script Doctor", icon: PenTool, desc: "Improve your script" },
  { id: "shot", label: "Shot Planner", icon: Camera, desc: "Plan recording shots" },
  { id: "continuity", label: "Continuity Check", icon: AlertTriangle, desc: "Detect inconsistencies" },
  { id: "reactions", label: "Reaction Detector", icon: Smile, desc: "Find emotional moments" },
  { id: "transcript-edit", label: "Transcript Editing", icon: Subtitles, desc: "Edit video via transcript" },
  { id: "subtitle-style", label: "Subtitle Styles", icon: Palette, desc: "AI caption styling" },
  { id: "hooks", label: "Hook Generator", icon: Zap, desc: "Create opening hooks" },
  { id: "endings", label: "Ending Generator", icon: Flag, desc: "Generate CTAs/endings" },
  { id: "trailers", label: "Trailer Variations", icon: Film, desc: "Multiple trailer styles" },
  { id: "audio-repair", label: "Audio Repair", icon: Headphones, desc: "Fix audio issues" },
];

interface Suggestion { id: string; type: "hook" | "ending" | "trailer" | "audio"; label: string; detail: string; applied: boolean; }
interface TranscriptLine { id: string; speaker: string; text: string; time: number; selected: boolean; }

function formatTime(s: number) { const m = Math.floor(s / 60); const sec = Math.floor(s % 60); return `${m}:${sec.toString().padStart(2, "0")}`; }

export function PremiumIntelligenceTools() {
  const [activeTool, setActiveTool] = useState<PremiumTool>("script");
  const [processing, setProcessing] = useState(false);
  const [scriptText, setScriptText] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [transcript, setTranscript] = useState<TranscriptLine[]>([
    { id: "t1", speaker: "Speaker 1", text: "Welcome to today's video where we're going to explore something incredible.", time: 0, selected: false },
    { id: "t2", speaker: "Speaker 1", text: "Um, so basically, the first thing you need to know is that this topic is really important.", time: 5, selected: false },
    { id: "t3", speaker: "Speaker 2", text: "Yeah, I totally agree. Let me show you what I mean.", time: 12, selected: false },
    { id: "t4", speaker: "Speaker 1", text: "So if you look at this example, you can see the difference clearly.", time: 18, selected: false },
    { id: "t5", speaker: "Speaker 2", text: "And that's exactly why we prepared this demonstration for you.", time: 24, selected: false },
  ]);

  const [continuityIssues] = useState([
    { id: "c1", time: 34, type: "warning" as const, label: "Lighting change detected", detail: "Significant brightness shift between adjacent clips" },
    { id: "c2", time: 67, type: "error" as const, label: "Audio jump", detail: "Sudden volume change at scene transition" },
    { id: "c3", time: 89, type: "warning" as const, label: "Repeated shot", detail: "Similar visual composition used twice in sequence" },
    { id: "c4", time: 112, type: "suggestion" as const, label: "Color inconsistency", detail: "White balance differs between consecutive clips" },
  ]);

  const runScriptDoctor = () => {
    setProcessing(true);
    setSuggestions([]);
    setTimeout(() => {
      setSuggestions([
        { id: "s1", type: "hook", label: "Stronger opening hook", detail: "Start with a question or bold statement instead of 'Welcome to today's video'. Try: 'What if I told you everything you know about this is wrong?'", applied: false },
        { id: "s2", type: "hook", label: "Better pacing in intro", detail: "Remove filler words ('um', 'basically') and cut the introduction by 30% for a tighter start.", applied: false },
        { id: "s3", type: "hook", label: "Add curiosity gap", detail: "Promise a reveal: 'By the end of this video, you'll understand exactly why this changes everything.'", applied: false },
        { id: "s4", type: "hook", label: "Stronger ending CTA", detail: "The conclusion is passive. Add a specific action: 'Subscribe for part 2 where I reveal the advanced technique.'", applied: false },
      ]);
      setProcessing(false);
    }, 2000);
  };

  const runHookGenerator = () => {
    setProcessing(true);
    setSuggestions([]);
    setTimeout(() => {
      setSuggestions([
        { id: "h1", type: "hook", label: "🔥 Curiosity Hook", detail: "'Nobody is talking about this technique, and it's changing everything...'", applied: false },
        { id: "h2", type: "hook", label: "❓ Question Hook", detail: "'Did you know that 90% of people get this completely wrong?'", applied: false },
        { id: "h3", type: "hook", label: "⚡ Fast-Paced Hook", detail: "'3 things. 60 seconds. Everything you need to know.'", applied: false },
        { id: "h4", type: "hook", label: "📖 Story Hook", detail: "'Last week, something happened that completely changed how I see this...'", applied: false },
        { id: "h5", type: "hook", label: "🎓 Educational Hook", detail: "'Here's what experts won't tell you about this topic.'", applied: false },
        { id: "h6", type: "hook", label: "🎬 Dramatic Hook", detail: "'This is the moment everything changed.'", applied: false },
      ]);
      setProcessing(false);
    }, 1800);
  };

  const runEndingGenerator = () => {
    setProcessing(true);
    setSuggestions([]);
    setTimeout(() => {
      setSuggestions([
        { id: "e1", type: "ending", label: "CTA: Subscribe", detail: "'If this helped you, hit subscribe — I drop new tutorials every week.'", applied: false },
        { id: "e2", type: "ending", label: "Teaser: Next Part", detail: "'In the next video, I'll show you the advanced technique that takes this to the next level.'", applied: false },
        { id: "e3", type: "ending", label: "Engagement: Question", detail: "'What's your biggest challenge with this? Drop it in the comments — I read every one.'", applied: false },
        { id: "e4", type: "ending", label: "Recap + CTA", detail: "'So to recap: [key points]. If you found this useful, share it with someone who needs it.'", applied: false },
      ]);
      setProcessing(false);
    }, 1500);
  };

  const runTrailerVariations = () => {
    setProcessing(true);
    setSuggestions([]);
    setTimeout(() => {
      setSuggestions([
        { id: "tv1", type: "trailer", label: "🎬 Cinematic", detail: "Slow build, dramatic cuts, atmospheric music. Focus on visual beauty.", applied: false },
        { id: "tv2", type: "trailer", label: "⚡ Hype", detail: "Fast cuts, beat-synced, energy-driven. Maximum impact in 15 seconds.", applied: false },
        { id: "tv3", type: "trailer", label: "💭 Emotional", detail: "Slower pacing, intimate moments, soft music. Story-driven approach.", applied: false },
        { id: "tv4", type: "trailer", label: "🏃 Fast-Paced", detail: "Quick montage, no pauses, constant motion. High information density.", applied: false },
        { id: "tv5", type: "trailer", label: "✨ Minimal", detail: "Clean, simple. One key moment, elegant presentation, less is more.", applied: false },
      ]);
      setProcessing(false);
    }, 2000);
  };

  const runAudioRepair = () => {
    setProcessing(true);
    setSuggestions([]);
    setTimeout(() => {
      setSuggestions([
        { id: "a1", type: "audio", label: "🔇 Hum Removal", detail: "Detected 50Hz electrical hum in background. Removal strength: 85%", applied: false },
        { id: "a2", type: "audio", label: "💨 Plosive Reduction", detail: "3 plosive sounds detected in speech segments. Recommended: gentle reduction", applied: false },
        { id: "a3", type: "audio", label: "🏠 Room Tone", detail: "Inconsistent room tone across clips. Normalization recommended", applied: false },
        { id: "a4", type: "audio", label: "🗣️ Dialogue Cleanup", detail: "Background noise detected in 4 dialogue segments. Cleanup available", applied: false },
      ]);
      setProcessing(false);
    }, 2200);
  };

  const toggleSuggestion = (id: string) => {
    setSuggestions((prev) => prev.map((s) => s.id === id ? { ...s, applied: !s.applied } : s));
  };

  const toggleTranscriptLine = (id: string) => {
    setTranscript((prev) => prev.map((t) => t.id === id ? { ...t, selected: !t.selected } : t));
  };

  const deleteSelectedTranscript = () => {
    setTranscript((prev) => prev.filter((t) => !t.selected));
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-2">
          <Wand2 className="size-4 text-gold" />
          <h3 className="text-sm font-bold">Premium Intelligence</h3>
          <span className="ml-auto rounded-md bg-gold/15 px-1.5 py-0.5 text-[9px] font-bold text-gold">PREMIUM</span>
        </div>
        <div className="flex flex-wrap gap-1">
          {TOOLS.map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.id} type="button" onClick={() => { setActiveTool(t.id); setSuggestions([]); setProcessing(false); }}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition-all ${activeTool === t.id ? "bg-gold/15 border border-gold/30 text-gold" : "bg-[oklch(0.12_0.01_265)] border border-border/20 text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"}`}>
                <Icon className="size-3" /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-3 space-y-3">
        {activeTool === "script" && (
          <div className="space-y-3">
            <textarea value={scriptText} onChange={(e) => setScriptText(e.target.value)}
              placeholder="Paste or type your script here..."
              className="w-full h-32 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/30 p-3 text-xs text-foreground placeholder:text-muted-foreground/30 outline-none focus:border-gold/40 resize-none" />
            <button type="button" onClick={runScriptDoctor} disabled={processing || !scriptText.trim()}
              className="w-full rounded-xl bg-gold/15 py-2 text-xs font-bold text-gold hover:bg-gold/25 transition-colors disabled:opacity-40">
              {processing ? "Analyzing script..." : "🩺 Analyze Script"}
            </button>
          </div>
        )}

        {activeTool === "hooks" && (
          <button type="button" onClick={runHookGenerator} disabled={processing}
            className="w-full rounded-xl bg-gold/15 py-2 text-xs font-bold text-gold hover:bg-gold/25 transition-colors disabled:opacity-40">
            {processing ? "Generating hooks..." : "⚡ Generate Hook Variations"}
          </button>
        )}

        {activeTool === "endings" && (
          <button type="button" onClick={runEndingGenerator} disabled={processing}
            className="w-full rounded-xl bg-gold/15 py-2 text-xs font-bold text-gold hover:bg-gold/25 transition-colors disabled:opacity-40">
            {processing ? "Generating endings..." : "🏁 Generate Endings & CTAs"}
          </button>
        )}

        {activeTool === "trailers" && (
          <button type="button" onClick={runTrailerVariations} disabled={processing}
            className="w-full rounded-xl bg-gold/15 py-2 text-xs font-bold text-gold hover:bg-gold/25 transition-colors disabled:opacity-40">
            {processing ? "Creating trailer variations..." : "🎬 Generate Trailer Variations"}
          </button>
        )}

        {activeTool === "audio-repair" && (
          <button type="button" onClick={runAudioRepair} disabled={processing}
            className="w-full rounded-xl bg-gold/15 py-2 text-xs font-bold text-gold hover:bg-gold/25 transition-colors disabled:opacity-40">
            {processing ? "Analyzing audio..." : "🎧 Analyze & Repair Audio"}
          </button>
        )}

        {activeTool === "shot" && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground/60">AI Shot Planner analyzes your script and suggests a recording plan:</p>
            {["Establishing wide shot — set the scene", "Medium shot — introduce the subject", "Close-up — capture key detail", "Insert shot — show important objects", "Reaction shot — capture response"].map((shot, i) => (
              <div key={shot} className="flex items-center gap-3 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3">
                <div className="size-6 rounded-lg bg-gold/15 flex items-center justify-center text-[10px] font-bold text-gold">{i + 1}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold">{(shot.split("—")[0] ?? shot).trim()}</p>
                  <p className="text-[10px] text-muted-foreground/50">{shot.split("—")[1]?.trim() ?? ""}</p>
                </div>
                <Camera className="size-3 text-muted-foreground/30" />
              </div>
            ))}
          </div>
        )}

        {activeTool === "continuity" && (
          <div className="space-y-2">
            {continuityIssues.map((issue) => (
              <div key={issue.id} className="flex items-start gap-3 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3">
                <AlertTriangle className={`size-4 shrink-0 mt-0.5 ${issue.type === "error" ? "text-red-400" : issue.type === "warning" ? "text-yellow-400" : "text-blue-400"}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold">{issue.label}</p>
                  <p className="text-[10px] text-muted-foreground/50">{issue.detail}</p>
                  <p className="text-[10px] text-gold mt-1 tabular-nums">at {formatTime(issue.time)}</p>
                </div>
                <button type="button" className="shrink-0 rounded-lg bg-gold/10 px-2 py-1 text-[9px] font-bold text-gold hover:bg-gold/20">Fix</button>
              </div>
            ))}
            <p className="text-[10px] text-muted-foreground/40">Suggestions only — nothing is changed automatically.</p>
          </div>
        )}

        {activeTool === "reactions" && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground/60">Detected emotional and reaction moments:</p>
            {[
              { time: 23, label: "😄 Genuine laugh", confidence: 91 },
              { time: 45, label: "😮 Surprise reaction", confidence: 87 },
              { time: 78, label: "🔥 Peak excitement", confidence: 83 },
              { time: 112, label: "😢 Emotional moment", confidence: 79 },
              { time: 156, label: "🤔 Thoughtful pause", confidence: 74 },
            ].map((r) => (
              <div key={r.time} className="flex items-center gap-3 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3 cursor-pointer hover:bg-[oklch(0.15_0.01_265)]">
                <span className="text-lg">{r.label.split(" ")[0]}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold">{r.label.split(" ").slice(1).join(" ")}</p>
                  <p className="text-[10px] text-muted-foreground/50">at {formatTime(r.time)}</p>
                </div>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-green-500/15 text-green-400">{r.confidence}%</span>
              </div>
            ))}
          </div>
        )}

        {activeTool === "transcript-edit" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground/60">Edit video by editing text. Select lines to remove:</p>
              {transcript.some((t) => t.selected) && (
                <button type="button" onClick={deleteSelectedTranscript}
                  className="flex items-center gap-1 rounded-lg bg-red-500/15 px-2 py-1 text-[10px] font-bold text-red-400 hover:bg-red-500/25">
                  <X className="size-3" /> Delete selected
                </button>
              )}
            </div>
            {transcript.map((line) => (
              <div key={line.id} onClick={() => toggleTranscriptLine(line.id)}
                className={`flex items-start gap-2 rounded-xl p-2 cursor-pointer transition-all ${line.selected ? "bg-red-500/15 border border-red-500/30" : "bg-[oklch(0.12_0.01_265)] border border-border/20 hover:bg-[oklch(0.15_0.01_265)]"}`}>
                <div className={`shrink-0 mt-0.5 size-4 rounded border-2 flex items-center justify-center transition-all ${line.selected ? "bg-red-500 border-red-500" : "border-muted-foreground/30"}`}>
                  {line.selected && <Check className="size-2.5 text-white" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[9px] text-gold font-bold">{line.speaker}</span>
                    <span className="text-[9px] text-muted-foreground/40 tabular-nums">{formatTime(line.time)}</span>
                  </div>
                  <p className={`text-xs ${line.selected ? "line-through text-muted-foreground/40" : ""}`}>{line.text}</p>
                </div>
              </div>
            ))}
            <p className="text-[10px] text-muted-foreground/40">Deleting a transcript line will remove the corresponding section from the timeline.</p>
          </div>
        )}

        {activeTool === "subtitle-style" && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground/60">AI-generated caption styles based on your content:</p>
            {[
              { name: "Bold & Punchy", mood: "Energetic content", style: "Large text, word highlight, fast animation" },
              { name: "Cinematic", mood: "Story-driven content", style: "Subtle fade, serif font, low position" },
              { name: "Modern Minimal", mood: "Clean, professional", style: "Sans-serif, centered, smooth reveal" },
              { name: "Social Media", mood: "Short-form content", style: "Large centered, bounce-in, color emphasis" },
              { name: "Documentary", mood: "Informative content", style: "Lower-third placement, small text, neutral style" },
            ].map((s) => (
              <div key={s.name} className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3 cursor-pointer hover:bg-[oklch(0.15_0.01_265)] transition-all">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-bold">{s.name}</p>
                  <button type="button" className="text-[9px] text-gold hover:underline">Apply</button>
                </div>
                <p className="text-[10px] text-muted-foreground/40">{s.mood}</p>
                <p className="text-[10px] text-muted-foreground/60 mt-1">{s.style}</p>
              </div>
            ))}
            <button type="button" className="w-full rounded-xl bg-gold/10 py-2 text-[10px] font-bold text-gold hover:bg-gold/20">
              Save current style as preset
            </button>
          </div>
        )}

        {processing && (
          <div className="flex items-center gap-2 rounded-xl bg-gold/10 border border-gold/20 p-3 text-xs text-gold">
            <Wand2 className="size-3 animate-pulse" /> Processing...
          </div>
        )}

        {suggestions.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-bold">Suggestions ({suggestions.length})</p>
            {suggestions.map((s) => (
              <div key={s.id} className={`rounded-xl p-3 transition-all ${s.applied ? "bg-green-500/10 border border-green-500/20" : "bg-[oklch(0.12_0.01_265)] border border-border/20"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold">{s.label}</p>
                    <p className="text-[10px] text-muted-foreground/60 mt-1">{s.detail}</p>
                  </div>
                  <button type="button" onClick={() => toggleSuggestion(s.id)}
                    className={`shrink-0 rounded-lg px-2 py-1 text-[9px] font-bold transition-colors ${s.applied ? "bg-green-500/20 text-green-400" : "bg-gold/15 text-gold hover:bg-gold/25"}`}>
                    {s.applied ? "✓ Applied" : "Apply"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
