import { useState } from "react";
import { Lightbulb, PenTool, LayoutGrid, Film, Scissors, Eye, Download, ChevronRight, Check, ArrowRight, Sparkles } from "lucide-react";

type WorkspacePhase = "idea" | "script" | "storyboard" | "media" | "edit" | "review" | "export";

interface Phase { id: WorkspacePhase; label: string; icon: typeof Lightbulb; description: string; }

const PHASES: Phase[] = [
  { id: "idea", label: "Idea", icon: Lightbulb, description: "Describe your vision" },
  { id: "script", label: "Script", icon: PenTool, description: "Write or generate script" },
  { id: "storyboard", label: "Storyboard", icon: LayoutGrid, description: "Plan visual sequence" },
  { id: "media", label: "Media", icon: Film, description: "Select your footage" },
  { id: "edit", label: "Edit", icon: Scissors, description: "Build your timeline" },
  { id: "review", label: "Review", icon: Eye, description: "Analyze and refine" },
  { id: "export", label: "Export", icon: Download, description: "Finalize and share" },
];

interface StoryboardCard { id: string; scene: number; description: string; shot: string; duration: string; media: string; }
interface ScriptLine { id: string; type: "narration" | "visual" | "music" | "sfx"; text: string; time: string; }

export function CreativeWorkspace() {
  const [activePhase, setActivePhase] = useState<WorkspacePhase>("idea");
  const [ideaText, setIdeaText] = useState("");
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const [script, setScript] = useState<ScriptLine[]>([
    { id: "sl1", type: "visual", text: "[Opening shot: slow zoom on cityscape at golden hour]", time: "0:00" },
    { id: "sl2", type: "narration", text: "Every great story starts with a single moment of curiosity.", time: "0:03" },
    { id: "sl3", type: "music", text: "[Ambient electronic — building intensity]", time: "0:00" },
    { id: "sl4", type: "visual", text: "[Cut to: person working at desk, close-up on hands]", time: "0:08" },
    { id: "sl5", type: "narration", text: "This is the story of how one idea changed everything.", time: "0:10" },
  ]);

  const [storyboard, setStoryboard] = useState<StoryboardCard[]>([
    { id: "sb1", scene: 1, description: "Establishing shot — golden hour cityscape", shot: "Wide / Drone", duration: "3s", media: "city-golden.mp4" },
    { id: "sb2", scene: 2, description: "Close-up of protagonist at work", shot: "Close-up", duration: "5s", media: "desk-closeup.mp4" },
    { id: "sb3", scene: 3, description: "Wide reveal of workspace", shot: "Medium wide", duration: "4s", media: "workspace-reveal.mp4" },
    { id: "sb4", scene: 4, description: "Detail shots of key objects", shot: "Insert / Macro", duration: "3s", media: "object-details.mp4" },
    { id: "sb5", scene: 5, description: "Emotional moment — reaction shot", shot: "Close-up", duration: "4s", media: "reaction-shot.mp4" },
    { id: "sb6", scene: 6, description: "Closing shot — pull back to wide", shot: "Wide / Pull", duration: "3s", media: "closing-wide.mp4" },
  ]);

  const phaseIndex = PHASES.findIndex((p) => p.id === activePhase);

  const generateFromIdea = () => {
    if (!ideaText.trim() || !selectedStyle) return;
    setGenerating(true);
    setTimeout(() => {
      setGenerating(false);
      setActivePhase("script");
    }, 2500);
  };

  const goToPhase = (phase: WorkspacePhase) => {
    setActivePhase(phase);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Phase header */}
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="size-4 text-gold" />
          <h3 className="text-sm font-bold">Creative Workspace</h3>
          <span className="ml-auto rounded-md bg-purple-500/15 px-1.5 py-0.5 text-[9px] font-bold text-purple-400">PREMIUM+</span>
        </div>
        {/* Phase progress */}
        <div className="flex items-center gap-1">
          {PHASES.map((phase, i) => {
            const Icon = phase.icon;
            const isActive = phase.id === activePhase;
            const isComplete = i < phaseIndex;
            return (
              <div key={phase.id} className="flex items-center">
                <button type="button" onClick={() => goToPhase(phase.id)}
                  className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition-all ${isActive ? "bg-gold/15 text-gold border border-gold/30" : isComplete ? "bg-green-500/10 text-green-400" : "text-muted-foreground/30 hover:text-muted-foreground/50"}`}>
                  {isComplete ? <Check className="size-3" /> : <Icon className="size-3" />}
                  <span className="hidden sm:inline">{phase.label}</span>
                </button>
                {i < PHASES.length - 1 && <ChevronRight className="size-2.5 text-muted-foreground/15 mx-0.5" />}
              </div>
            );
          })}
        </div>
      </div>

      {/* Phase content */}
      <div className="flex-1 overflow-auto p-3 space-y-3">
        {activePhase === "idea" && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground/60">Describe what you want to create. The AI will help build your project from idea to export.</p>
            <textarea value={ideaText} onChange={(e) => setIdeaText(e.target.value)}
              placeholder="Example: Create a 30-second cinematic gaming trailer. Start slowly, build tension, then make the biggest moment hit with the beat."
              className="w-full h-28 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/30 p-3 text-xs text-foreground placeholder:text-muted-foreground/30 outline-none focus:border-gold/40 resize-none" />
            <div>
              <p className="text-[10px] text-muted-foreground/50 mb-2">Choose a style:</p>
              <div className="flex flex-wrap gap-1.5">
                {["Cinematic", "Gaming", "Hype", "Smooth", "Travel", "Vlog", "Minimal", "Documentary", "Dramatic", "Energetic"].map((s) => (
                  <button key={s} type="button" onClick={() => setSelectedStyle(s)}
                    className={`rounded-lg px-2 py-1 text-[10px] font-bold transition-all ${selectedStyle === s ? "bg-gold/15 border border-gold/30 text-gold" : "bg-[oklch(0.12_0.01_265)] border border-border/20 text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"}`}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <button type="button" onClick={generateFromIdea} disabled={!ideaText.trim() || !selectedStyle || generating}
              className="w-full rounded-xl bg-gold/15 py-3 text-xs font-bold text-gold hover:bg-gold/25 transition-colors disabled:opacity-40">
              {generating ? "✨ Generating project plan..." : "✨ Generate from Idea"}
            </button>
            <p className="text-[10px] text-muted-foreground/40">The AI will create a script, storyboard, and editing plan — all fully editable.</p>
          </div>
        )}

        {activePhase === "script" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold">Generated Script</p>
              <button type="button" className="text-[10px] text-gold hover:underline">Edit manually</button>
            </div>
            {script.map((line) => (
              <div key={line.id} className="flex items-start gap-2 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-2">
                <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[8px] font-bold uppercase ${line.type === "narration" ? "bg-blue-500/15 text-blue-400" : line.type === "visual" ? "bg-green-500/15 text-green-400" : line.type === "music" ? "bg-purple-500/15 text-purple-400" : "bg-orange-500/15 text-orange-400"}`}>
                  {line.type}
                </span>
                <div className="flex-1 min-w-0">
                  <textarea defaultValue={line.text}
                    className="w-full bg-transparent text-xs outline-none resize-none border-b border-transparent hover:border-border/40 focus:border-gold/40 transition-colors" rows={1} />
                </div>
                <span className="text-[9px] text-muted-foreground/40 tabular-nums">{line.time}</span>
              </div>
            ))}
            <div className="flex gap-2">
              <button type="button" onClick={() => goToPhase("storyboard")}
                className="flex-1 rounded-xl bg-gold/15 py-2 text-xs font-bold text-gold hover:bg-gold/25 flex items-center justify-center gap-1">
                Next: Storyboard <ArrowRight className="size-3" />
              </button>
            </div>
          </div>
        )}

        {activePhase === "storyboard" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold">Visual Storyboard</p>
              <button type="button" className="text-[10px] text-gold hover:underline">+ Add scene</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {storyboard.map((card) => (
                <div key={card.id} className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-2 cursor-pointer hover:bg-[oklch(0.15_0.01_265)] transition-all">
                  <div className="aspect-video rounded-lg bg-[oklch(0.08_0.01_265)] flex items-center justify-center mb-2">
                    <span className="text-lg text-muted-foreground/20">{card.scene}</span>
                  </div>
                  <p className="text-[10px] font-bold truncate">{card.description}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[8px] text-muted-foreground/40">{card.shot}</span>
                    <span className="text-[8px] text-muted-foreground/30">•</span>
                    <span className="text-[8px] text-muted-foreground/40">{card.duration}</span>
                  </div>
                  <p className="text-[8px] text-gold/50 mt-1 truncate">{card.media}</p>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => goToPhase("media")}
              className="w-full rounded-xl bg-gold/15 py-2 text-xs font-bold text-gold hover:bg-gold/25 flex items-center justify-center gap-1">
              Next: Select Media <ArrowRight className="size-3" />
            </button>
          </div>
        )}

        {activePhase === "media" && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground/60">AI has pre-selected media matching each storyboard scene. Review and adjust:</p>
            {storyboard.map((card) => (
              <div key={card.id} className="flex items-center gap-3 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-2">
                <div className="size-10 rounded-lg bg-[oklch(0.08_0.01_265)] flex items-center justify-center shrink-0">
                  <Film className="size-4 text-muted-foreground/20" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-bold truncate">Scene {card.scene}: {card.description}</p>
                  <p className="text-[8px] text-gold/60">{card.media}</p>
                </div>
                <button type="button" className="text-[9px] text-muted-foreground/50 hover:text-gold">Change</button>
              </div>
            ))}
            <button type="button" onClick={() => goToPhase("edit")}
              className="w-full rounded-xl bg-gold/15 py-2 text-xs font-bold text-gold hover:bg-gold/25 flex items-center justify-center gap-1">
              Next: Build Timeline <ArrowRight className="size-3" />
            </button>
          </div>
        )}

        {activePhase === "edit" && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground/60">The AI has assembled your project on the timeline. All clips, transitions, effects, and timing are editable.</p>
            <div className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3">
              <p className="text-xs font-bold mb-2">Timeline Summary</p>
              {[
                `${storyboard.length} clips arranged`,
                "Beat-synced transitions",
                "Ambient music bed applied",
                "Basic color grading applied",
                "Narration timing aligned",
              ].map((item) => (
                <div key={item} className="flex items-center gap-2 py-1">
                  <Check className="size-3 text-green-400" />
                  <span className="text-[10px] text-muted-foreground/60">{item}</span>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-muted-foreground/40">Open the timeline editor to make any changes. This is a fully editable project.</p>
            <button type="button" onClick={() => goToPhase("review")}
              className="w-full rounded-xl bg-gold/15 py-2 text-xs font-bold text-gold hover:bg-gold/25 flex items-center justify-center gap-1">
              Next: Review <ArrowRight className="size-3" />
            </button>
          </div>
        )}

        {activePhase === "review" && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground/60">AI analysis of your project:</p>
            {[
              { label: "Opening hook", score: 85, note: "Strong curiosity-driven start" },
              { label: "Pacing", score: 78, note: "Good rhythm, slight improvement possible in middle" },
              { label: "Audio balance", score: 92, note: "Well-balanced mix" },
              { label: "Visual consistency", score: 88, note: "Consistent color treatment across clips" },
              { label: "Caption readability", score: 80, note: "Good contrast, consider larger text for mobile" },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-2">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold">{item.label}</span>
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${item.score >= 85 ? "bg-green-500/15 text-green-400" : "bg-yellow-500/15 text-yellow-400"}`}>
                    {item.score}%
                  </span>
                </div>
                <div className="h-1 rounded-full bg-muted-foreground/10 mb-1">
                  <div className="h-full rounded-full bg-gold/60" style={{ width: `${item.score}%` }} />
                </div>
                <p className="text-[10px] text-muted-foreground/50">{item.note}</p>
              </div>
            ))}
            <button type="button" onClick={() => goToPhase("export")}
              className="w-full rounded-xl bg-gold/15 py-2 text-xs font-bold text-gold hover:bg-gold/25 flex items-center justify-center gap-1">
              Next: Export <ArrowRight className="size-3" />
            </button>
          </div>
        )}

        {activePhase === "export" && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground/60">Your project is ready to export:</p>
            {[
              { platform: "YouTube (16:9)", specs: "1080p • 30fps • H.264", size: "~45MB" },
              { platform: "TikTok (9:16)", specs: "1080x1920 • 30fps • H.264", size: "~32MB" },
              { platform: "Instagram Reels (9:16)", specs: "1080x1920 • 30fps • H.264", size: "~28MB" },
            ].map((preset) => (
              <button key={preset.platform} type="button"
                className="w-full flex items-center gap-3 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3 text-left hover:bg-[oklch(0.15_0.01_265)] transition-all">
                <Download className="size-4 text-gold shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold">{preset.platform}</p>
                  <p className="text-[10px] text-muted-foreground/50">{preset.specs} • {preset.size}</p>
                </div>
                <ChevronRight className="size-3 text-muted-foreground/30" />
              </button>
            ))}
            <p className="text-[10px] text-muted-foreground/40">All exports maintain full quality regardless of preview settings.</p>
          </div>
        )}
      </div>
    </div>
  );
}
