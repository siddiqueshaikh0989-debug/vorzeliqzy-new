import { useState, useCallback, useEffect } from "react";
import {
  Clapperboard, Film, Shuffle, LayoutGrid, Music4, Volume2,
  Globe, BookOpen, Layers3, Sparkles, Check, Loader2, X,
  Wand2, Zap, Play,
} from "lucide-react";

/* ─── Types ─── */

type ToolId =
  | "director" | "filmmaker" | "short-factory" | "storyboard-ai"
  | "music-composer" | "sound-designer" | "multilingual" | "trailer"
  | "documentary" | "content-factory"
  | null;

type Phase = "select" | "configure" | "processing" | "complete";

interface PPTool {
  id: ToolId;
  label: string;
  desc: string;
  icon: typeof Clapperboard;
  gradient: string;
  fields: Field[];
}

interface Field {
  key: string;
  label: string;
  type: "text" | "textarea" | "select" | "toggle" | "number";
  placeholder?: string;
  options?: string[];
  default?: string | number | boolean;
}

const tools: PPTool[] = [
  {
    id: "director",
    label: "AI Director",
    desc: "Describe your vision, AI builds the edit",
    icon: Clapperboard,
    gradient: "from-yellow-700/40 to-amber-950/60",
    fields: [
      { key: "vision", label: "Your Vision", type: "textarea", placeholder: "Describe the video you want to create. Be specific about pacing, mood, and structure…" },
      { key: "duration", label: "Target Duration", type: "select", options: ["15s", "30s", "60s", "90s", "2 min", "3 min", "5 min"], default: "60s" },
      { key: "style", label: "Visual Style", type: "select", options: ["Cinematic", "Documentary", "Commercial", "Artistic", "Social", "Gaming", "Luxury"], default: "Cinematic" },
      { key: "music", label: "Music Synchronization", type: "toggle", default: true },
      { key: "captions", label: "Auto Captions", type: "toggle", default: true },
      { key: "effects", label: "AI Effects", type: "toggle", default: true },
    ],
  },
  {
    id: "filmmaker",
    label: "AI Film Maker",
    desc: "Script → story → scenes → timeline",
    icon: Film,
    gradient: "from-amber-700/40 to-orange-950/60",
    fields: [
      { key: "script", label: "Script / Story", type: "textarea", placeholder: "Enter your script or describe the story…" },
      { key: "genre", label: "Genre", type: "select", options: ["Drama", "Action", "Comedy", "Documentary", "Horror", "Sci-Fi", "Romance"], default: "Drama" },
      { key: "duration", label: "Target Duration", type: "select", options: ["30s", "60s", "2 min", "5 min", "10 min"], default: "2 min" },
      { key: "narration", label: "AI Narration", type: "toggle", default: true },
      { key: "regenerateScenes", label: "Allow Per-Scene Regeneration", type: "toggle", default: true },
    ],
  },
  {
    id: "short-factory",
    label: "Short-Form Factory",
    desc: "One project → multiple short edits",
    icon: Shuffle,
    gradient: "from-pink-700/40 to-rose-950/60",
    fields: [
      { key: "count", label: "Number of Shorts", type: "select", options: ["3", "5", "7", "10"], default: "5" },
      { key: "duration", label: "Max Duration Each", type: "select", options: ["15s", "30s", "60s", "90s"], default: "30s" },
      { key: "platforms", label: "Optimize For", type: "select", options: ["TikTok", "Reels", "Shorts", "All Platforms"], default: "All Platforms" },
      { key: "differentHooks", label: "Different Hooks Per Short", type: "toggle", default: true },
      { key: "captions", label: "Auto Captions", type: "toggle", default: true },
      { key: "thumbnails", label: "Generate Thumbnails", type: "toggle", default: true },
    ],
  },
  {
    id: "storyboard-ai",
    label: "Storyboard AI",
    desc: "Script → scenes → shot descriptions",
    icon: LayoutGrid,
    gradient: "from-violet-700/40 to-violet-950/60",
    fields: [
      { key: "script", label: "Script / Idea", type: "textarea", placeholder: "Enter your script or describe the story…" },
      { key: "shots", label: "Shot Style", type: "select", options: ["Cinematic", "Documentary", "Commercial", "Artistic"], default: "Cinematic" },
      { key: "narration", label: "Include Narration Notes", type: "toggle", default: true },
      { key: "convertToTimeline", label: "Auto-Convert to Timeline", type: "toggle", default: true },
    ],
  },
  {
    id: "music-composer",
    label: "Music Composer",
    desc: "Generate original music for your project",
    icon: Music4,
    gradient: "from-emerald-700/40 to-emerald-950/60",
    fields: [
      { key: "mood", label: "Mood", type: "select", options: ["Energetic", "Calm", "Epic", "Dark", "Uplifting", "Suspenseful", "Romantic"], default: "Energetic" },
      { key: "genre", label: "Genre", type: "select", options: ["Cinematic", "Electronic", "Orchestral", "Lo-fi", "Hip-Hop", "Rock", "Ambient"], default: "Cinematic" },
      { key: "bpm", label: "BPM", type: "number", default: 120 },
      { key: "duration", label: "Duration", type: "select", options: ["15s", "30s", "60s", "2 min", "3 min"], default: "60s" },
      { key: "syncToTimeline", label: "Sync to Timeline", type: "toggle", default: true },
    ],
  },
  {
    id: "sound-designer",
    label: "Sound Designer",
    desc: "AI-generated sound effects synced to video",
    icon: Volume2,
    gradient: "from-teal-700/40 to-teal-950/60",
    fields: [
      { key: "style", label: "Sound Style", type: "select", options: ["Realistic", "Cinematic", "Abstract", "Minimal"], default: "Cinematic" },
      { key: "density", label: "Effect Density", type: "select", options: ["Light", "Medium", "Heavy"], default: "Medium" },
      { key: "syncToEvents", label: "Sync to Visual Events", type: "toggle", default: true },
      { key: "syncToBeats", label: "Sync to Beats", type: "toggle", default: true },
    ],
  },
  {
    id: "multilingual",
    label: "Multilingual Video",
    desc: "Translate entire projects with dubs",
    icon: Globe,
    gradient: "from-blue-700/40 to-blue-950/60",
    fields: [
      { key: "languages", label: "Target Languages", type: "select", options: ["Spanish", "French", "German", "Japanese", "Korean", "Hindi", "Portuguese", "Chinese", "Arabic"], default: "Spanish" },
      { key: "dubbing", label: "Generate Dubbed Audio", type: "toggle", default: true },
      { key: "captions", label: "Translated Captions", type: "toggle", default: true },
      { key: "preserveTiming", label: "Preserve Original Timing", type: "toggle", default: true },
    ],
  },
  {
    id: "trailer",
    label: "Trailer Maker",
    desc: "Auto-create trailers from footage",
    icon: Clapperboard,
    gradient: "from-red-700/40 to-red-950/60",
    fields: [
      { key: "style", label: "Trailer Style", type: "select", options: ["Action", "Drama", "Comedy", "Documentary", "Thriller", "Epic"], default: "Action" },
      { key: "duration", label: "Trailer Duration", type: "select", options: ["15s", "30s", "60s", "90s", "2 min"], default: "60s" },
      { key: "music", label: "Music Synchronization", type: "toggle", default: true },
      { key: "captions", label: "Text Overlays", type: "toggle", default: true },
      { key: "buildUp", label: "Build-Up Structure", type: "toggle", default: true },
    ],
  },
  {
    id: "documentary",
    label: "Documentary AI",
    desc: "Structure long footage into chapters",
    icon: BookOpen,
    gradient: "from-stone-700/40 to-stone-950/60",
    fields: [
      { key: "chapters", label: "Number of Chapters", type: "select", options: ["3", "5", "7", "10"], default: "5" },
      { key: "narration", label: "AI Narration", type: "toggle", default: true },
      { key: "captions", label: "Chapter Titles", type: "toggle", default: true },
      { key: "broll", label: "Auto B-Roll Suggestions", type: "toggle", default: true },
    ],
  },
  {
    id: "content-factory",
    label: "Content Factory",
    desc: "One source → YouTube, Shorts, social",
    icon: Layers3,
    gradient: "from-indigo-700/40 to-indigo-950/60",
    fields: [
      { key: "outputs", label: "Output Formats", type: "select", options: ["YouTube + Shorts", "All Platforms", "Social Only", "YouTube Only"], default: "All Platforms" },
      { key: "shortCount", label: "Short-Form Versions", type: "select", options: ["3", "5", "7"], default: "5" },
      { key: "thumbnails", label: "Thumbnail Concepts", type: "toggle", default: true },
      { key: "titles", label: "Title Suggestions", type: "toggle", default: true },
      { key: "descriptions", label: "Description Suggestions", type: "toggle", default: true },
    ],
  },
];

/* ─── Component ─── */

interface Props {
  onClose?: () => void;
  onComplete?: () => void;
}

export default function PremiumPlusCreation({ onClose, onComplete }: Props) {
  const [selectedTool, setSelectedTool] = useState<ToolId>(null);
  const [phase, setPhase] = useState<Phase>("select");
  const [config, setConfig] = useState<Record<string, string | number | boolean>>({});
  const [progress, setProgress] = useState(0);

  const tool = tools.find((t) => t.id === selectedTool);

  const handleSelect = useCallback((id: ToolId) => {
    setSelectedTool(id);
    const t = tools.find((p) => p.id === id);
    if (t) {
      const defaults: Record<string, string | number | boolean> = {};
      t.fields.forEach((f) => {
        if (f.default !== undefined) defaults[f.key] = f.default;
      });
      setConfig(defaults);
    }
    setPhase("configure");
  }, []);

  // Simulate processing
  useEffect(() => {
    if (phase !== "processing") return;
    if (progress >= 100) {
      const done = setTimeout(() => setPhase("complete"), 400);
      return () => clearTimeout(done);
    }
    const id = setTimeout(() => setProgress((p) => Math.min(100, p + 3)), 150);
    return () => clearTimeout(id);
  }, [phase, progress]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {phase !== "select" && (
            <button
              type="button"
              onClick={() => {
                if (phase === "configure") setPhase("select");
                else if (phase === "complete") { setPhase("select"); setSelectedTool(null); }
              }}
              className="p-1.5 rounded-lg bg-surface-raised"
            >
              <span className="text-muted-foreground text-xs">←</span>
            </button>
          )}
          <div>
            <h2 className="font-display text-base font-bold">AI Production Studio</h2>
            <p className="text-[11px] text-muted-foreground">
              {phase === "select" && "Premium+ exclusive AI workflows"}
              {phase === "configure" && tool?.label}
              {phase === "processing" && "AI is working…"}
              {phase === "complete" && "Done!"}
            </p>
          </div>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-surface-raised">
            <X className="size-4 text-muted-foreground" />
          </button>
        )}
      </div>

      {/* SELECT PHASE */}
      {phase === "select" && (
        <div className="grid grid-cols-2 gap-2">
          {tools.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelect(t.id)}
              className="flex h-28 flex-col items-center justify-center gap-1.5 rounded-xl border border-teal/20 bg-surface text-center active:bg-teal/5"
            >
              <div className={`grid size-10 place-items-center rounded-xl bg-gradient-to-br ${t.gradient}`}>
                <t.icon className="size-5 text-white/90" />
              </div>
              <span className="text-[11px] leading-tight font-semibold">{t.label}</span>
              <span className="text-[9px] text-muted-foreground line-clamp-1 px-2">{t.desc}</span>
            </button>
          ))}
        </div>
      )}

      {/* CONFIGURE PHASE */}
      {phase === "configure" && tool && (
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-2xl border border-teal/20 bg-surface p-4">
            <div className={`grid size-12 place-items-center rounded-2xl bg-gradient-to-br ${tool.gradient}`}>
              <tool.icon className="size-6 text-white/90" />
            </div>
            <div>
              <h3 className="text-sm font-bold">{tool.label}</h3>
              <p className="text-[11px] text-muted-foreground">{tool.desc}</p>
            </div>
          </div>

          <div className="space-y-3">
            {tool.fields.map((field) => (
              <div key={field.key}>
                <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                  {field.label}
                </label>
                {field.type === "text" && (
                  <input
                    value={String(config[field.key] ?? "")}
                    onChange={(e) => setConfig((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    placeholder={field.placeholder}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary"
                  />
                )}
                {field.type === "textarea" && (
                  <textarea
                    value={String(config[field.key] ?? "")}
                    onChange={(e) => setConfig((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    placeholder={field.placeholder}
                    rows={4}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary resize-none"
                  />
                )}
                {field.type === "select" && (
                  <div className="flex flex-wrap gap-1.5">
                    {field.options?.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setConfig((prev) => ({ ...prev, [field.key]: opt }))}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                          config[field.key] === opt
                            ? "bg-teal/15 text-teal border border-teal/30"
                            : "bg-surface-raised text-muted-foreground border border-transparent"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
                {field.type === "toggle" && (
                  <button
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, [field.key]: !prev[field.key] }))}
                    className={`relative h-7 w-12 rounded-full transition-colors ${
                      config[field.key] ? "bg-teal" : "bg-surface-raised"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-transform ${
                        config[field.key] ? "translate-x-5" : "translate-x-0.5"
                      }`}
                    />
                  </button>
                )}
                {field.type === "number" && (
                  <input
                    type="number"
                    value={Number(config[field.key] ?? 0)}
                    onChange={(e) => setConfig((prev) => ({ ...prev, [field.key]: Number(e.target.value) }))}
                    className="w-20 rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => { setPhase("processing"); setProgress(0); }}
            className="bg-gradient-to-r from-teal to-primary flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold text-white shadow-lg active:scale-[0.99]"
          >
            <Wand2 className="size-4" />
            Generate with AI Director
          </button>
        </div>
      )}

      {/* PROCESSING PHASE */}
      {phase === "processing" && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-teal to-primary">
                <Sparkles className="size-5 text-white animate-pulse" />
              </div>
              <div>
                <p className="text-sm font-bold">{tool?.label} is working</p>
                <p className="text-[11px] text-muted-foreground">Advanced AI processing</p>
              </div>
            </div>
            <div className="h-2 rounded-full bg-secondary overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal to-primary transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-2 text-right text-[10px] text-muted-foreground">{Math.round(progress)}%</p>
          </div>

          <div className="space-y-1.5">
            {["Analyzing media", "Planning structure", "Selecting clips", "Building timeline", "Applying effects", "Finalizing"].map(
              (step, i) => {
                const done = progress > (i + 1) * 15;
                const active = progress > i * 15 && !done;
                return (
                  <div
                    key={step}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] ${
                      done
                        ? "border-lime/40 bg-lime/10 text-lime"
                        : active
                        ? "border-teal/40 bg-teal/10 text-teal"
                        : "border-border bg-surface text-muted-foreground"
                    }`}
                  >
                    {done ? <Check className="size-3 shrink-0" /> : active ? <Loader2 className="size-3 shrink-0 animate-spin" /> : <div className="size-3 shrink-0 rounded-full border border-current" />}
                    {step}
                  </div>
                );
              }
            )}
          </div>
        </div>
      )}

      {/* COMPLETE PHASE */}
      {phase === "complete" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-lime/40 bg-lime/10 p-5 text-center">
            <Check className="mx-auto size-10 text-lime" />
            <h3 className="mt-2 font-display text-lg font-bold">AI Director complete!</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              A fully editable project has been created from your {tool?.label} request.
            </p>
            <p className="mt-1 text-[10px] text-muted-foreground">
              Every element is non-destructive — modify any clip, effect, transition or caption.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setPhase("select"); setSelectedTool(null); setConfig({}); setProgress(0); }}
              className="flex-1 rounded-xl border border-border bg-surface py-3 text-sm font-medium"
            >
              Create another
            </button>
            <button
              type="button"
              onClick={onComplete}
              className="flex-1 bg-forge flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-primary-foreground"
            >
              <Play className="size-4" /> Open in Editor
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
