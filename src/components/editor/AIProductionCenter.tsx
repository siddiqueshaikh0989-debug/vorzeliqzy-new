import { useState } from "react";
import {
  Lightbulb, PenTool, LayoutGrid, Camera, Film, Scissors, Sparkles,
  Palette, Headphones, Eye, Globe, Download, ChevronRight, Check,
  ArrowRight, Wand2, Zap, Clock, Star,
} from "lucide-react";

/* ─── Types ─── */

type PipelineStage =
  | "idea" | "script" | "storyboard" | "shot-plan" | "media"
  | "rough-cut" | "ai-edit" | "color" | "audio" | "review"
  | "multi-format" | "export";

interface StageInfo {
  id: PipelineStage;
  label: string;
  icon: typeof Lightbulb;
  desc: string;
  aiPowered: boolean;
}

const PIPELINE: StageInfo[] = [
  { id: "idea", label: "Idea", icon: Lightbulb, desc: "Describe your vision", aiPowered: false },
  { id: "script", label: "Script", icon: PenTool, desc: "Write or generate script", aiPowered: true },
  { id: "storyboard", label: "Storyboard", icon: LayoutGrid, desc: "Plan visual sequence", aiPowered: true },
  { id: "shot-plan", label: "Shot Plan", icon: Camera, desc: "Plan recording shots", aiPowered: true },
  { id: "media", label: "Media", icon: Film, desc: "Select your footage", aiPowered: false },
  { id: "rough-cut", label: "Rough Cut", icon: Scissors, desc: "AI builds first edit", aiPowered: true },
  { id: "ai-edit", label: "AI Edit", icon: Sparkles, desc: "Refine with AI", aiPowered: true },
  { id: "color", label: "Color", icon: Palette, desc: "Color grade project", aiPowered: true },
  { id: "audio", label: "Audio", icon: Headphones, desc: "Mix and master audio", aiPowered: true },
  { id: "review", label: "Review", icon: Eye, desc: "Quality analysis", aiPowered: true },
  { id: "multi-format", label: "Multi-Format", icon: Globe, desc: "Create all formats", aiPowered: true },
  { id: "export", label: "Export", icon: Download, desc: "Finalize and deliver", aiPowered: false },
];

/* ─── Stage Components ─── */

function IdeaStage({ onNext }: { onNext: () => void }) {
  const [idea, setIdea] = useState("");
  const [style, setStyle] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const STYLES = ["Cinematic", "Gaming", "Hype", "Smooth", "Travel", "Vlog", "Documentary", "Dramatic", "Energetic", "Commercial"];

  const generate = () => {
    if (!idea.trim() || !style) return;
    setGenerating(true);
    setTimeout(() => { setGenerating(false); onNext(); }, 2000);
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground/60">Describe your project. The AI will help build every stage.</p>
      <textarea value={idea} onChange={(e) => setIdea(e.target.value)}
        placeholder="Create a 30-second cinematic gaming trailer. Start slow, build tension, then hit with the beat."
        className="w-full h-24 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/30 p-3 text-xs text-foreground placeholder:text-muted-foreground/30 outline-none focus:border-gold/40 resize-none" />
      <div>
        <p className="text-[10px] text-muted-foreground/50 mb-2">Choose a style:</p>
        <div className="flex flex-wrap gap-1.5">
          {STYLES.map((s) => (
            <button key={s} type="button" onClick={() => setStyle(s)}
              className={`rounded-lg px-2 py-1 text-[10px] font-bold transition-all ${style === s ? "bg-gold/15 border border-gold/30 text-gold" : "bg-[oklch(0.12_0.01_265)] border border-border/20 text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"}`}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <button type="button" onClick={generate} disabled={!idea.trim() || !style || generating}
        className="w-full rounded-xl bg-gold/15 py-3 text-xs font-bold text-gold hover:bg-gold/25 transition-colors disabled:opacity-40">
        {generating ? "✨ Building project plan..." : "✨ Generate from Idea"}
      </button>
    </div>
  );
}

function GenericStage({ stage, onNext }: { stage: StageInfo; onNext: () => void }) {
  const [processing, setProcessing] = useState(false);

  const run = () => {
    setProcessing(true);
    setTimeout(() => { setProcessing(false); onNext(); }, 1500);
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground/60">{stage.desc}. AI will analyze and prepare suggestions.</p>
      <button type="button" onClick={run} disabled={processing}
        className="w-full rounded-xl bg-gold/15 py-3 text-xs font-bold text-gold hover:bg-gold/25 transition-colors disabled:opacity-40">
        {processing ? "⟳ AI Processing..." : `✨ Run ${stage.label} Analysis`}
      </button>
    </div>
  );
}

function ReviewStage() {
  const items = [
    { label: "Opening hook", score: 87, note: "Strong curiosity start" },
    { label: "Pacing", score: 78, note: "Good rhythm, slight mid-section lag" },
    { label: "Audio balance", score: 92, note: "Well-balanced mix" },
    { label: "Color consistency", score: 85, note: "Consistent across clips" },
    { label: "Caption readability", score: 82, note: "Good contrast" },
    { label: "Visual variety", score: 74, note: "Consider more angles in middle" },
  ];

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground/60">AI analysis of your project:</p>
      {items.map((item) => (
        <div key={item.label} className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3">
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
    </div>
  );
}

function MultiFormatStage() {
  const formats = [
    { ratio: "16:9", label: "YouTube", desc: "Full widescreen master", status: "ready" },
    { ratio: "9:16", label: "TikTok / Shorts / Reels", desc: "Vertical optimized", status: "ready" },
    { ratio: "1:1", label: "Instagram Feed", desc: "Square format", status: "ready" },
  ];

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground/60">AI intelligently reframes for each format:</p>
      {formats.map((f) => (
        <div key={f.ratio} className="flex items-center gap-3 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3">
          <div className="size-8 rounded-lg bg-gold/15 flex items-center justify-center text-[10px] font-bold text-gold">{f.ratio}</div>
          <div className="flex-1">
            <p className="text-xs font-bold">{f.label}</p>
            <p className="text-[10px] text-muted-foreground/50">{f.desc}</p>
          </div>
          <Check className="size-3.5 text-green-400" />
        </div>
      ))}
    </div>
  );
}

function ExportStage() {
  const presets = [
    { platform: "YouTube (16:9)", specs: "1080p · 30fps · H.264", size: "~45MB" },
    { platform: "TikTok (9:16)", specs: "1080×1920 · 30fps · H.264", size: "~32MB" },
    { platform: "Instagram Reels (9:16)", specs: "1080×1920 · 30fps · H.264", size: "~28MB" },
    { platform: "Instagram Feed (1:1)", specs: "1080×1080 · 30fps · H.264", size: "~25MB" },
  ];

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground/60">All formats are ready to export:</p>
      {presets.map((p) => (
        <button key={p.platform} type="button"
          className="w-full flex items-center gap-3 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3 text-left hover:bg-[oklch(0.15_0.01_265)] transition-all">
          <Download className="size-4 text-gold shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold">{p.platform}</p>
            <p className="text-[10px] text-muted-foreground/50">{p.specs} · {p.size}</p>
          </div>
          <ChevronRight className="size-3 text-muted-foreground/30" />
        </button>
      ))}
    </div>
  );
}

/* ─── Main Component ─── */

export function AIProductionCenter({ onClose }: { onClose: () => void }) {
  const [activeStage, setActiveStage] = useState<PipelineStage>("idea");
  const [completedStages, setCompletedStages] = useState<Set<PipelineStage>>(new Set());

  const stageIndex = PIPELINE.findIndex((s) => s.id === activeStage);
  const activeInfo = PIPELINE[stageIndex];

  const goToStage = (id: PipelineStage) => setActiveStage(id);

  const completeAndNext = () => {
    setCompletedStages((prev) => new Set([...prev, activeStage]));
    const next = PIPELINE[stageIndex + 1];
    if (next) setActiveStage(next.id);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-3">
          <div className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-gold to-primary">
            <Wand2 className="size-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-bold">AI Production Studio</h3>
            <p className="text-[10px] text-muted-foreground/50">Idea → Export pipeline</p>
          </div>
          <span className="ml-auto rounded-md bg-purple-500/15 px-1.5 py-0.5 text-[9px] font-bold text-purple-400">PREMIUM+</span>
        </div>

        {/* Pipeline progress */}
        <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar pb-1">
          {PIPELINE.map((stage, i) => {
            const Icon = stage.icon;
            const isActive = stage.id === activeStage;
            const isComplete = completedStages.has(stage.id);
            return (
              <div key={stage.id} className="flex items-center">
                <button type="button" onClick={() => goToStage(stage.id)}
                  className={`flex items-center gap-1 rounded-lg px-1.5 py-1 text-[8px] font-bold transition-all shrink-0 ${isActive ? "bg-gold/15 text-gold border border-gold/30" : isComplete ? "bg-green-500/10 text-green-400" : "text-muted-foreground/30 hover:text-muted-foreground/50"}`}>
                  {isComplete ? <Check className="size-2.5" /> : <Icon className="size-2.5" />}
                  <span className="hidden sm:inline">{stage.label}</span>
                </button>
                {i < PIPELINE.length - 1 && <ArrowRight className="size-2 text-muted-foreground/10 mx-0.5 shrink-0" />}
              </div>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          {activeInfo && <activeInfo.icon className="size-4 text-gold" />}
          <h4 className="text-sm font-bold">{activeInfo?.label}</h4>
          {activeInfo?.aiPowered && <span className="rounded bg-purple-500/15 px-1.5 py-0.5 text-[8px] font-bold text-purple-400">AI</span>}
        </div>

        {activeStage === "idea" && <IdeaStage onNext={completeAndNext} />}
        {activeStage === "review" && <ReviewStage />}
        {activeStage === "multi-format" && <MultiFormatStage />}
        {activeStage === "export" && <ExportStage />}
        {!["idea", "review", "multi-format", "export"].includes(activeStage) && activeInfo && (
          <GenericStage stage={activeInfo} onNext={completeAndNext} />
        )}

        <p className="text-[10px] text-muted-foreground/30 text-center mt-4">
          All stages remain fully editable. AI generates suggestions — you decide what to keep.
        </p>
      </div>
    </div>
  );
}
