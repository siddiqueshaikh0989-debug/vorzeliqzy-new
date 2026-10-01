import { useState } from "react";
import { Brain, Copy, RefreshCw, Stethoscope, TrendingUp, Eye, Sparkles, BookOpen, Palette, Volume2, Shield, ChevronRight, Check, Wand2, Settings } from "lucide-react";

type PremiumPlusTool = "brain" | "multi-version" | "repurposer" | "doctor" | "retention" | "media-intel" | "highlight-intel" | "story-structure" | "visual-style" | "audio-director";

const TOOLS: { id: PremiumPlusTool; label: string; icon: typeof Brain; desc: string }[] = [
  { id: "brain", label: "Creator Brain", icon: Brain, desc: "Learn your preferences" },
  { id: "multi-version", label: "Multi-Version", icon: Copy, desc: "Generate multiple edits" },
  { id: "repurposer", label: "Content Repurpose", icon: RefreshCw, desc: "Adapt for platforms" },
  { id: "doctor", label: "Project Doctor", icon: Stethoscope, desc: "Full project analysis" },
  { id: "retention", label: "Retention Optimizer", icon: TrendingUp, desc: "Maximize engagement" },
  { id: "media-intel", label: "Media Intelligence", icon: Eye, desc: "Smart media search" },
  { id: "highlight-intel", label: "Highlight Intel", icon: Sparkles, desc: "Context-aware highlights" },
  { id: "story-structure", label: "Story Engine", icon: BookOpen, desc: "Analyze narrative" },
  { id: "visual-style", label: "Visual Style", icon: Palette, desc: "Consistent look" },
  { id: "audio-director", label: "Audio Director", icon: Volume2, desc: "Mix optimization" },
];

interface MultiVersion { id: string; label: string; desc: string; status: "pending" | "generating" | "done"; }
interface DoctorIssue { id: string; severity: "critical" | "warning" | "suggestion"; label: string; detail: string; fixed: boolean; }
interface MediaItem { id: string; label: string; desc: string; tags: string[]; }
interface StoryPart { id: string; phase: string; label: string; present: boolean; strength: number; }

function formatTime(s: number) { const m = Math.floor(s / 60); const sec = Math.floor(s % 60); return `${m}:${sec.toString().padStart(2, "0")}`; }

export function CreativeIntelligenceTools() {
  const [activeTool, setActiveTool] = useState<PremiumPlusTool>("brain");
  const [processing, setProcessing] = useState(false);
  const [brainEnabled, setBrainEnabled] = useState(true);
  const [brainPrefs, setBrainPrefs] = useState([
    { key: "Preferred pacing", value: "Fast-paced, tight cuts" },
    { key: "Caption style", value: "Bold centered, word highlight" },
    { key: "Transition preference", value: "Hard cuts with occasional zoom" },
    { key: "Color style", value: "Warm, slightly desaturated" },
    { key: "Common format", value: "16:9 YouTube, 9:16 Shorts" },
    { key: "Music style", value: "Upbeat electronic, lo-fi beats" },
  ]);

  const [versions, setVersions] = useState<MultiVersion[]>([]);
  const [doctorIssues, setDoctorIssues] = useState<DoctorIssue[]>([]);

  const [mediaItems] = useState<MediaItem[]>([
    { id: "m1", label: "Outdoor wide shot", desc: "Landscape, natural light, daytime", tags: ["outdoor", "landscape", "daytime", "wide"] },
    { id: "m2", label: "Interview close-up", desc: "Person speaking, studio lighting", tags: ["interview", "indoor", "portrait", "speaking"] },
    { id: "m3", label: "Night city footage", desc: "Urban environment, neon lights, moving", tags: ["night", "urban", "neon", "motion"] },
    { id: "m4", label: "Food preparation", desc: "Hands working, close-up, kitchen", tags: ["food", "kitchen", "close-up", "hands"] },
    { id: "m5", label: "Action sequence", desc: "Fast movement, camera following", tags: ["action", "fast", "motion", "dynamic"] },
  ]);

  const [storyStructure] = useState<StoryPart[]>([
    { id: "s1", phase: "Opening", label: "Hook / Introduction", present: true, strength: 72 },
    { id: "s2", phase: "Setup", label: "Context & Background", present: true, strength: 85 },
    { id: "s3", phase: "Development", label: "Building the narrative", present: true, strength: 68 },
    { id: "s4", phase: "Main Event", label: "Key moment / Climax", present: true, strength: 91 },
    { id: "s5", phase: "Payoff", label: "Resolution / Takeaway", present: false, strength: 0 },
    { id: "s6", phase: "Ending", label: "Conclusion / CTA", present: true, strength: 55 },
  ]);

  const [visualStyle] = useState({
    colorTreatment: "Warm desaturated",
    typography: "Clean sans-serif",
    transitions: "Hard cuts + zoom",
    effectIntensity: "Medium",
    motionStyle: "Dynamic",
    captionDesign: "Bold centered",
  });

  const [audioSuggestions] = useState([
    { label: "Dialogue level", current: "Medium-High", recommended: "Consistent (-6dB)", issue: "Dialogue varies across clips" },
    { label: "Music bed", current: "Loud", recommended: "Lower (-12dB during speech)", issue: "Music masks narration in sections" },
    { label: "SFX timing", current: "Random", recommended: "Beat-aligned", issue: "Effects not synchronized" },
    { label: "Dynamic range", current: "Wide", recommended: "Compressed", issue: "Loud peaks vs quiet sections" },
    { label: "Room tone", current: "Inconsistent", recommended: "Normalized", issue: "Different background noise per clip" },
  ]);

  const [mediaSearchQuery, setMediaSearchQuery] = useState("");

  const runMultiVersion = () => {
    setProcessing(true);
    setVersions([]);
    setTimeout(() => {
      setVersions([
        { id: "v1", label: "📱 Short-form Vertical", desc: "15s, punchy edits, hook-first, captions", status: "generating" },
        { id: "v2", label: "🎬 Cinematic Cut", desc: "Slower pace, dramatic transitions, ambient music", status: "pending" },
        { id: "v3", label: "⚡ Hype Reel", desc: "Fast cuts, beat-synced, energy-driven", status: "pending" },
        { id: "v4", label: "📝 Educational", desc: "Clear structure, longer segments, narration focus", status: "pending" },
      ]);
      setTimeout(() => {
        setVersions((prev) => prev.map((v, i) => i === 0 ? { ...v, status: "done" as const } : v));
        setTimeout(() => {
          setVersions((prev) => prev.map((v, i) => i === 1 ? { ...v, status: "generating" as const } : v));
          setTimeout(() => {
            setVersions((prev) => prev.map((v) => ({ ...v, status: "done" as const })));
            setProcessing(false);
          }, 1500);
        }, 2000);
      }, 2500);
    }, 1500);
  };

  const runDoctor = () => {
    setProcessing(true);
    setDoctorIssues([]);
    setTimeout(() => {
      setDoctorIssues([
        { id: "d1", severity: "critical", label: "Audio clipping in segment 3", detail: "Volume peaks above 0dB at 1:23 — distortion risk", fixed: false },
        { id: "d2", severity: "critical", label: "Missing media detected", detail: "1 clip references a file that was moved or deleted", fixed: false },
        { id: "d3", severity: "warning", label: "Weak opening hook", detail: "First 3 seconds have low engagement potential", fixed: false },
        { id: "d4", severity: "warning", label: "Inconsistent color grading", detail: "3 clips have significantly different white balance", fixed: false },
        { id: "d5", severity: "warning", label: "Caption readability", detail: "Text contrast may be insufficient on light backgrounds", fixed: false },
        { id: "d6", severity: "suggestion", label: "Pacing improvement", detail: "Middle section could benefit from tighter editing", fixed: false },
        { id: "d7", severity: "suggestion", label: "Add visual variety", detail: "Section 4 uses similar shots consecutively", fixed: false },
        { id: "d8", severity: "suggestion", label: "Music transition", detail: "Music change at 2:15 feels abrupt", fixed: false },
      ]);
      setProcessing(false);
    }, 2500);
  };

  const runRetention = () => {
    setProcessing(true);
    setTimeout(() => {
      setProcessing(false);
    }, 2000);
  };

  const filteredMedia = mediaSearchQuery
    ? mediaItems.filter((m) => m.tags.some((t) => t.includes(mediaSearchQuery.toLowerCase())) || m.label.toLowerCase().includes(mediaSearchQuery.toLowerCase()) || m.desc.toLowerCase().includes(mediaSearchQuery.toLowerCase()))
    : mediaItems;

  const fixDoctorIssue = (id: string) => {
    setDoctorIssues((prev) => prev.map((d) => d.id === id ? { ...d, fixed: !d.fixed } : d));
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-2">
          <Brain className="size-4 text-gold" />
          <h3 className="text-sm font-bold">Creative Intelligence</h3>
          <span className="ml-auto rounded-md bg-purple-500/15 px-1.5 py-0.5 text-[9px] font-bold text-purple-400">PREMIUM+</span>
        </div>
        <div className="flex flex-wrap gap-1">
          {TOOLS.map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.id} type="button" onClick={() => { setActiveTool(t.id); setProcessing(false); }}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition-all ${activeTool === t.id ? "bg-gold/15 border border-gold/30 text-gold" : "bg-[oklch(0.12_0.01_265)] border border-border/20 text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"}`}>
                <Icon className="size-3" /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-3 space-y-3">
        {activeTool === "brain" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3">
              <div>
                <p className="text-xs font-bold">Creator Brain</p>
                <p className="text-[10px] text-muted-foreground/50">Learns your editing preferences over time</p>
              </div>
              <button type="button" onClick={() => setBrainEnabled(!brainEnabled)}
                className={`relative w-10 h-5 rounded-full transition-colors ${brainEnabled ? "bg-gold" : "bg-muted-foreground/20"}`}>
                <span className={`absolute top-0.5 size-4 rounded-full bg-white transition-transform ${brainEnabled ? "left-5.5" : "left-0.5"}`} />
              </button>
            </div>
            {brainEnabled && (
              <>
                <p className="text-xs text-muted-foreground/60">Learned preferences (based on your editing patterns):</p>
                {brainPrefs.map((p) => (
                  <div key={p.key} className="flex items-center justify-between rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-2">
                    <span className="text-[10px] text-muted-foreground/60">{p.key}</span>
                    <span className="text-xs font-bold text-foreground/80">{p.value}</span>
                  </div>
                ))}
                <div className="flex gap-2">
                  <button type="button" className="flex-1 rounded-xl bg-gold/10 py-2 text-[10px] font-bold text-gold hover:bg-gold/20">
                    <Settings className="size-3 inline mr-1" /> Manage
                  </button>
                  <button type="button" className="flex-1 rounded-xl bg-red-500/10 py-2 text-[10px] font-bold text-red-400 hover:bg-red-500/20">
                    Reset All
                  </button>
                </div>
                <p className="text-[10px] text-muted-foreground/40">All learning is local. No data is sent externally. You can clear preferences at any time.</p>
              </>
            )}
          </div>
        )}

        {activeTool === "multi-version" && (
          <div className="space-y-3">
            {versions.length === 0 && !processing && (
              <button type="button" onClick={runMultiVersion}
                className="w-full rounded-xl bg-gold/15 py-3 text-xs font-bold text-gold hover:bg-gold/25 transition-colors">
                🎬 Generate Multiple Versions
              </button>
            )}
            {versions.map((v) => (
              <div key={v.id} className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold">{v.label}</p>
                    <p className="text-[10px] text-muted-foreground/50">{v.desc}</p>
                  </div>
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${v.status === "done" ? "bg-green-500/15 text-green-400" : v.status === "generating" ? "bg-gold/15 text-gold animate-pulse" : "bg-muted-foreground/15 text-muted-foreground/50"}`}>
                    {v.status === "done" ? "✓ Ready" : v.status === "generating" ? "⟳ Building..." : "○ Pending"}
                  </span>
                </div>
                {v.status === "done" && (
                  <div className="flex gap-2 mt-2">
                    <button type="button" className="flex-1 rounded-lg bg-gold/10 py-1 text-[9px] font-bold text-gold hover:bg-gold/20">Open in Timeline</button>
                    <button type="button" className="flex-1 rounded-lg bg-[oklch(0.16_0.01_265)] py-1 text-[9px] font-bold text-muted-foreground/60 hover:bg-[oklch(0.18_0.01_265)]">Preview</button>
                  </div>
                )}
              </div>
            ))}
            {versions.length > 0 && (
              <p className="text-[10px] text-muted-foreground/40">Each version is an independent editable project. Original is preserved.</p>
            )}
          </div>
        )}

        {activeTool === "repurposer" && (
          <div className="space-y-2">
            {[
              { icon: "📱", label: "YouTube Shorts", desc: "9:16, 30-60s, hook-first", color: "text-red-400" },
              { icon: "🎵", label: "TikTok", desc: "9:16, 15-30s, trending style", color: "text-pink-400" },
              { icon: "📸", label: "Instagram Reels", desc: "9:16, 15-30s, visual focus", color: "text-purple-400" },
              { icon: "🐦", label: "X/Twitter", desc: "16:9, 30-60s, concise", color: "text-blue-400" },
              { icon: "📺", label: "Long-form YouTube", desc: "16:9, full edit, chapters", color: "text-red-400" },
              { icon: "📐", label: "Square (Feed)", desc: "1:1, 30-60s, caption-optimized", color: "text-orange-400" },
              { icon: "🎬", label: "Teaser", desc: "16:9, 15-20s, curiosity-driven", color: "text-gold" },
              { icon: "🏆", label: "Trailer", desc: "16:9, 30-60s, cinematic", color: "text-teal" },
            ].map((format) => (
              <button key={format.label} type="button"
                className="w-full flex items-center gap-3 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3 text-left hover:bg-[oklch(0.15_0.01_265)] transition-all">
                <span className="text-lg">{format.icon}</span>
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-bold ${format.color}`}>{format.label}</p>
                  <p className="text-[10px] text-muted-foreground/50">{format.desc}</p>
                </div>
                <ChevronRight className="size-3 text-muted-foreground/30" />
              </button>
            ))}
          </div>
        )}

        {activeTool === "doctor" && (
          <div className="space-y-3">
            {doctorIssues.length === 0 && !processing && (
              <button type="button" onClick={runDoctor}
                className="w-full rounded-xl bg-gold/15 py-3 text-xs font-bold text-gold hover:bg-gold/25 transition-colors">
                🩺 Run Full Project Diagnosis
              </button>
            )}
            {doctorIssues.length > 0 && (
              <>
                <div className="flex items-center gap-3 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3">
                  <div className="text-center">
                    <p className="text-lg font-bold text-red-400">{doctorIssues.filter((d) => d.severity === "critical").length}</p>
                    <p className="text-[8px] text-muted-foreground/50">Critical</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-yellow-400">{doctorIssues.filter((d) => d.severity === "warning").length}</p>
                    <p className="text-[8px] text-muted-foreground/50">Warnings</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-blue-400">{doctorIssues.filter((d) => d.severity === "suggestion").length}</p>
                    <p className="text-[8px] text-muted-foreground/50">Tips</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-green-400">{doctorIssues.filter((d) => d.fixed).length}/{doctorIssues.length}</p>
                    <p className="text-[8px] text-muted-foreground/50">Fixed</p>
                  </div>
                </div>
                {doctorIssues.map((issue) => (
                  <div key={issue.id} className={`rounded-xl p-3 border transition-all ${issue.fixed ? "bg-green-500/5 border-green-500/20" : issue.severity === "critical" ? "bg-red-500/5 border-red-500/20" : issue.severity === "warning" ? "bg-yellow-500/5 border-yellow-500/20" : "bg-blue-500/5 border-blue-500/20"}`}>
                    <div className="flex items-start gap-2">
                      <Shield className={`size-4 shrink-0 mt-0.5 ${issue.severity === "critical" ? "text-red-400" : issue.severity === "warning" ? "text-yellow-400" : "text-blue-400"}`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold">{issue.label}</p>
                        <p className="text-[10px] text-muted-foreground/50">{issue.detail}</p>
                      </div>
                      <button type="button" onClick={() => fixDoctorIssue(issue.id)}
                        className={`shrink-0 rounded-lg px-2 py-1 text-[9px] font-bold transition-colors ${issue.fixed ? "bg-green-500/20 text-green-400" : "bg-gold/15 text-gold hover:bg-gold/25"}`}>
                        {issue.fixed ? "✓ Fixed" : "Fix"}
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        )}

        {activeTool === "retention" && (
          <div className="space-y-3">
            {processing ? (
              <div className="flex items-center gap-2 rounded-xl bg-gold/10 border border-gold/20 p-3 text-xs text-gold">
                <TrendingUp className="size-3 animate-pulse" /> Analyzing viewer engagement patterns...
              </div>
            ) : (
              <>
                <button type="button" onClick={runRetention}
                  className="w-full rounded-xl bg-gold/15 py-3 text-xs font-bold text-gold hover:bg-gold/25 transition-colors">
                  📈 Analyze Retention Potential
                </button>
                {[
                  { time: 0, section: "Opening (0:00-0:08)", score: 45, suggestion: "Add a stronger hook — current opening is too slow" },
                  { time: 8, section: "Intro (0:08-0:30)", score: 72, suggestion: "Good pacing, but cut 2 seconds of setup" },
                  { time: 30, section: "Main content (0:30-1:15)", score: 88, suggestion: "Strong segment — maintain this energy" },
                  { time: 75, section: "Mid section (1:15-1:45)", score: 35, suggestion: "⚠️ Low engagement risk — add visual change or pattern interrupt" },
                  { time: 105, section: "Climax (1:45-2:15)", score: 92, suggestion: "Peak moment — consider leading with this in short-form versions" },
                  { time: 135, section: "Closing (2:15-2:30)", score: 60, suggestion: "Add a clear CTA and recap before ending" },
                ].map((r) => (
                  <div key={r.time} className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-xs font-bold">{r.section}</p>
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${r.score >= 80 ? "bg-green-500/15 text-green-400" : r.score >= 50 ? "bg-yellow-500/15 text-yellow-400" : "bg-red-500/15 text-red-400"}`}>
                        {r.score}/100
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted-foreground/10 mb-1.5">
                      <div className={`h-full rounded-full ${r.score >= 80 ? "bg-green-400" : r.score >= 50 ? "bg-yellow-400" : "bg-red-400"}`} style={{ width: `${r.score}%` }} />
                    </div>
                    <p className="text-[10px] text-muted-foreground/60">{r.suggestion}</p>
                  </div>
                ))}
              </>
            )}
          </div>
        )}

        {activeTool === "media-intel" && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <input type="text" value={mediaSearchQuery} onChange={(e) => setMediaSearchQuery(e.target.value)}
                placeholder="Search media: outdoor, night, speaking..."
                className="flex-1 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/30 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/30 outline-none focus:border-gold/40" />
            </div>
            <p className="text-[10px] text-muted-foreground/50">Semantic search across your media library using AI analysis.</p>
            {filteredMedia.map((m) => (
              <div key={m.id} className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3">
                <p className="text-xs font-bold">{m.label}</p>
                <p className="text-[10px] text-muted-foreground/50">{m.desc}</p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {m.tags.map((tag) => (
                    <span key={tag} className="rounded-full bg-gold/10 px-1.5 py-0.5 text-[8px] font-bold text-gold">{tag}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTool === "highlight-intel" && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground/60">Context-aware highlights — analyzing story importance, not just energy:</p>
            {[
              { time: 12, label: "🎯 Story setup complete", context: "Key context established — important for narrative", importance: "high" },
              { time: 45, label: "💡 Key information", context: "Core message delivered clearly — quotable moment", importance: "high" },
              { time: 78, label: "😊 Genuine emotion", context: "Authentic reaction — high engagement potential", importance: "high" },
              { time: 112, label: "🎬 Best visual", context: "Strongest composition in the project", importance: "medium" },
              { time: 156, label: "🔄 Transition moment", context: "Natural story transition — useful for short-form cuts", importance: "medium" },
            ].map((h) => (
              <div key={h.time} className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3 cursor-pointer hover:bg-[oklch(0.15_0.01_265)] transition-all">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-bold">{h.label}</p>
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${h.importance === "high" ? "bg-gold/15 text-gold" : "bg-muted-foreground/15 text-muted-foreground/60"}`}>
                    {h.importance}
                  </span>
                </div>
                <p className="text-[10px] text-muted-foreground/50">{h.context}</p>
                <p className="text-[10px] text-gold/60 tabular-nums mt-1">at {formatTime(h.time)}</p>
              </div>
            ))}
          </div>
        )}

        {activeTool === "story-structure" && (
          <div className="space-y-2">
            {storyStructure.map((part) => (
              <div key={part.id} className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className={`size-2 rounded-full ${part.present ? "bg-green-400" : "bg-red-400"}`} />
                    <div>
                      <p className="text-[9px] text-muted-foreground/40 uppercase">{part.phase}</p>
                      <p className="text-xs font-bold">{part.label}</p>
                    </div>
                  </div>
                  <span className={`text-[9px] font-bold ${part.present ? "text-green-400" : "text-red-400"}`}>
                    {part.present ? `${part.strength}%` : "Missing"}
                  </span>
                </div>
                {part.present && (
                  <div className="h-1 rounded-full bg-muted-foreground/10 mt-1">
                    <div className={`h-full rounded-full ${part.strength >= 80 ? "bg-green-400" : part.strength >= 60 ? "bg-yellow-400" : "bg-red-400"}`} style={{ width: `${part.strength}%` }} />
                  </div>
                )}
              </div>
            ))}
            <p className="text-[10px] text-muted-foreground/40">Suggestions are non-destructive. Apply changes to create an improved version while preserving the original.</p>
          </div>
        )}

        {activeTool === "visual-style" && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground/60">AI-recommended consistent visual style for your project:</p>
            {Object.entries(visualStyle).map(([key, value]) => (
              <div key={key} className="flex items-center justify-between rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-2">
                <span className="text-[10px] text-muted-foreground/60 capitalize">{key.replace(/([A-Z])/g, " $1")}</span>
                <span className="text-xs font-bold text-foreground/80">{value}</span>
              </div>
            ))}
            <button type="button" className="w-full rounded-xl bg-gold/15 py-2 text-xs font-bold text-gold hover:bg-gold/25">
              Apply Recommended Style
            </button>
            <p className="text-[10px] text-muted-foreground/40">Applied as editable adjustments. Original project preserved.</p>
          </div>
        )}

        {activeTool === "audio-director" && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground/60">Audio mix analysis and recommendations:</p>
            {audioSuggestions.map((a) => (
              <div key={a.label} className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-bold">{a.label}</p>
                </div>
                <div className="flex items-center gap-4 text-[10px]">
                  <div>
                    <span className="text-muted-foreground/40">Current: </span>
                    <span className="text-foreground/70">{a.current}</span>
                  </div>
                  <span className="text-muted-foreground/30">→</span>
                  <div>
                    <span className="text-muted-foreground/40">Recommended: </span>
                    <span className="text-green-400">{a.recommended}</span>
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground/50 mt-1">{a.issue}</p>
                <button type="button" className="mt-2 rounded-lg bg-gold/10 px-2 py-1 text-[9px] font-bold text-gold hover:bg-gold/20">
                  Apply Fix
                </button>
              </div>
            ))}
          </div>
        )}

        {processing && (
          <div className="flex items-center gap-2 rounded-xl bg-gold/10 border border-gold/20 p-3 text-xs text-gold">
            <Wand2 className="size-3 animate-pulse" /> Analyzing project...
          </div>
        )}
      </div>
    </div>
  );
}
