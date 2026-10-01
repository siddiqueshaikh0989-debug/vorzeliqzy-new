import { useState, useCallback } from "react";
import {
  BookOpen, FileText, Briefcase, Megaphone, Tv2, Gamepad2,
  Volume2, Image, Bot, GraduationCap, Mic2, Globe, Layers,
  Shuffle, PlayCircle, Layers3, RefreshCw, Sparkles, Check,
  Loader2, X, Wand2,
} from "lucide-react";

/* ─── Types ─── */

type ToolId =
  | "story-video" | "script-to-video" | "product-video" | "social-video"
  | "vlog" | "gaming" | "music-video" | "photo-animator" | "avatar"
  | "presentation-pro" | "voiceover" | "dubbing" | "broll"
  | "long-to-short" | "slideshow-pro" | "multicam-record" | "batch-ai"
  | null;

type Phase = "select" | "configure" | "processing" | "complete" | "error";

interface PremiumTool {
  id: ToolId;
  label: string;
  desc: string;
  icon: typeof BookOpen;
  gradient: string;
  configFields: ConfigField[];
}

interface ConfigField {
  key: string;
  label: string;
  type: "text" | "textarea" | "select" | "toggle" | "number";
  placeholder?: string;
  options?: string[];
  default?: string | number | boolean;
}

const premiumTools: PremiumTool[] = [
  {
    id: "story-video",
    label: "AI Story Video",
    desc: "Turn a topic into a structured story video",
    icon: BookOpen,
    gradient: "from-amber-800/40 to-amber-950/60",
    configFields: [
      { key: "topic", label: "Topic / Idea", type: "textarea", placeholder: "Describe your story concept…" },
      { key: "duration", label: "Target Duration", type: "select", options: ["15s", "30s", "60s", "90s", "2 min", "3 min"], default: "60s" },
      { key: "style", label: "Visual Style", type: "select", options: ["Cinematic", "Modern", "Vintage", "Bold", "Clean"], default: "Cinematic" },
      { key: "narration", label: "Add Narration", type: "toggle", default: true },
    ],
  },
  {
    id: "script-to-video",
    label: "Script to Video",
    desc: "Enter a script, get scenes, voice & timeline",
    icon: FileText,
    gradient: "from-emerald-800/40 to-emerald-950/60",
    configFields: [
      { key: "script", label: "Your Script", type: "textarea", placeholder: "Paste or type your script here…" },
      { key: "voice", label: "Voice Style", type: "select", options: ["Professional", "Casual", "Energetic", "Calm", "Dramatic"], default: "Professional" },
      { key: "captions", label: "Auto Captions", type: "toggle", default: true },
      { key: "music", label: "Background Music", type: "toggle", default: true },
    ],
  },
  {
    id: "product-video",
    label: "AI Product Video",
    desc: "Create promo videos from product images",
    icon: Briefcase,
    gradient: "from-blue-800/40 to-blue-950/60",
    configFields: [
      { key: "product", label: "Product Name", type: "text", placeholder: "Enter product name…" },
      { key: "desc", label: "Product Description", type: "textarea", placeholder: "Describe the product…" },
      { key: "duration", label: "Duration", type: "select", options: ["15s", "30s", "60s"], default: "30s" },
      { key: "style", label: "Style", type: "select", options: ["Clean & Modern", "Bold & Energetic", "Luxury", "Minimal"], default: "Clean & Modern" },
    ],
  },
  {
    id: "social-video",
    label: "Social Video Maker",
    desc: "Optimized short-form social content",
    icon: Megaphone,
    gradient: "from-pink-800/40 to-rose-950/60",
    configFields: [
      { key: "platform", label: "Platform", type: "select", options: ["TikTok", "Instagram Reels", "YouTube Shorts", "X/Twitter"], default: "TikTok" },
      { key: "topic", label: "Topic", type: "text", placeholder: "What's the video about?" },
      { key: "hook", label: "Hook Style", type: "select", options: ["Question", "Bold Statement", "Visual Hook", "Text Hook"], default: "Question" },
    ],
  },
  {
    id: "vlog",
    label: "AI Vlog Maker",
    desc: "Structured vlog from raw footage",
    icon: Tv2,
    gradient: "from-violet-800/40 to-violet-950/60",
    configFields: [
      { key: "topic", label: "Vlog Topic", type: "text", placeholder: "What's the vlog about?" },
      { key: "style", label: "Vlog Style", type: "select", options: ["Casual", "Cinematic", "Day-in-Life", "Travel", "Food"], default: "Casual" },
      { key: "captions", label: "Auto Captions", type: "toggle", default: true },
    ],
  },
  {
    id: "gaming",
    label: "AI Gaming Video",
    desc: "Gaming edits with punchy pacing",
    icon: Gamepad2,
    gradient: "from-green-800/40 to-green-950/60",
    configFields: [
      { key: "game", label: "Game", type: "text", placeholder: "Which game?" },
      { key: "style", label: "Edit Style", type: "select", options: ["Frag Montage", "Highlight Reel", "Funny Moments", "Pro Gameplay"], default: "Frag Montage" },
      { key: "music", label: "Music Sync", type: "toggle", default: true },
      { key: "effects", label: "Motion Effects", type: "toggle", default: true },
    ],
  },
  {
    id: "music-video",
    label: "AI Music Video",
    desc: "Sync footage to music automatically",
    icon: Volume2,
    gradient: "from-red-800/40 to-red-950/60",
    configFields: [
      { key: "genre", label: "Music Genre", type: "select", options: ["Pop", "Hip-Hop", "EDM", "Rock", "Lo-fi", "Cinematic"], default: "Pop" },
      { key: "mood", label: "Mood", type: "select", options: ["Energetic", "Chill", "Dark", "Uplifting", "Aggressive"], default: "Energetic" },
      { key: "beatSync", label: "Beat Sync", type: "toggle", default: true },
    ],
  },
  {
    id: "photo-animator",
    label: "Photo Animator",
    desc: "Turn stills into motion sequences",
    icon: Image,
    gradient: "from-cyan-800/40 to-cyan-950/60",
    configFields: [
      { key: "style", label: "Motion Style", type: "select", options: ["Ken Burns", "Parallax", "Smooth Zoom", "Dynamic Pan", "3D Rotation"], default: "Ken Burns" },
      { key: "duration", label: "Per Photo Duration", type: "select", options: ["2s", "3s", "4s", "5s"], default: "3s" },
      { key: "transitions", label: "Auto Transitions", type: "toggle", default: true },
    ],
  },
  {
    id: "avatar",
    label: "AI Avatar",
    desc: "Presenter-style videos with avatars",
    icon: Bot,
    gradient: "from-indigo-800/40 to-indigo-950/60",
    configFields: [
      { key: "script", label: "Script", type: "textarea", placeholder: "Enter what the avatar should say…" },
      { key: "avatar", label: "Avatar Style", type: "select", options: ["Professional", "Casual", "Animated", "Corporate"], default: "Professional" },
      { key: "bg", label: "Background", type: "select", options: ["Office", "Studio", "Gradient", "Custom"], default: "Studio" },
    ],
  },
  {
    id: "presentation-pro",
    label: "Presentation Pro",
    desc: "Slides, visuals, narration & captions",
    icon: GraduationCap,
    gradient: "from-amber-700/40 to-amber-950/60",
    configFields: [
      { key: "topic", label: "Presentation Topic", type: "textarea", placeholder: "What is the presentation about?" },
      { key: "slides", label: "Number of Slides", type: "number", default: 8 },
      { key: "narration", label: "Add Narration", type: "toggle", default: true },
      { key: "style", label: "Visual Style", type: "select", options: ["Corporate", "Creative", "Minimal", "Bold"], default: "Corporate" },
    ],
  },
  {
    id: "voiceover",
    label: "Voiceover Studio",
    desc: "Script to narration with voice control",
    icon: Mic2,
    gradient: "from-teal-700/40 to-teal-950/60",
    configFields: [
      { key: "script", label: "Script", type: "textarea", placeholder: "Enter your narration script…" },
      { key: "voice", label: "Voice", type: "select", options: ["Male Professional", "Female Professional", "Male Casual", "Female Casual", "Narrator"], default: "Male Professional" },
      { key: "pace", label: "Speaking Pace", type: "select", options: ["Slow", "Normal", "Fast"], default: "Normal" },
    ],
  },
  {
    id: "dubbing",
    label: "Dubbing Studio",
    desc: "Translate & generate dubbed audio",
    icon: Globe,
    gradient: "from-blue-700/40 to-blue-950/60",
    configFields: [
      { key: "targetLang", label: "Target Language", type: "select", options: ["Spanish", "French", "German", "Japanese", "Korean", "Hindi", "Portuguese", "Chinese"], default: "Spanish" },
      { key: "voice", label: "Voice Style", type: "select", options: ["Match Original", "Professional", "Casual"], default: "Match Original" },
    ],
  },
  {
    id: "broll",
    label: "B-Roll Creator",
    desc: "Auto-suggest supporting visuals",
    icon: Layers,
    gradient: "from-purple-700/40 to-purple-950/60",
    configFields: [
      { key: "style", label: "B-Roll Style", type: "select", options: ["Matching", "Contrast", "Cinematic", "Abstract"], default: "Matching" },
      { key: "density", label: "B-Roll Density", type: "select", options: ["Light", "Medium", "Heavy"], default: "Medium" },
    ],
  },
  {
    id: "long-to-short",
    label: "Long to Shorts",
    desc: "Turn long video into multiple shorts",
    icon: Shuffle,
    gradient: "from-orange-700/40 to-orange-950/60",
    configFields: [
      { key: "count", label: "Number of Shorts", type: "select", options: ["3", "5", "7", "10"], default: "5" },
      { key: "duration", label: "Max Duration Each", type: "select", options: ["15s", "30s", "60s", "90s"], default: "30s" },
      { key: "captions", label: "Auto Captions", type: "toggle", default: true },
      { key: "platform", label: "Optimize For", type: "select", options: ["TikTok", "Reels", "Shorts", "All"], default: "All" },
    ],
  },
  {
    id: "slideshow-pro",
    label: "Slideshow Pro",
    desc: "Auto-polished slideshows from media",
    icon: PlayCircle,
    gradient: "from-green-700/40 to-green-950/60",
    configFields: [
      { key: "style", label: "Slideshow Style", type: "select", options: ["Elegant", "Dynamic", "Minimal", "Story", "Corporate"], default: "Elegant" },
      { key: "music", label: "Auto Music", type: "toggle", default: true },
      { key: "transitions", label: "Auto Transitions", type: "toggle", default: true },
    ],
  },
  {
    id: "multicam-record",
    label: "Multi-Camera",
    desc: "Record & sync multiple angles",
    icon: Layers3,
    gradient: "from-rose-700/40 to-rose-950/60",
    configFields: [
      { key: "sources", label: "Camera Sources", type: "select", options: ["2 cameras", "3 cameras", "4 cameras"], default: "2 cameras" },
      { key: "sync", label: "Auto Sync", type: "toggle", default: true },
      { key: "quality", label: "Quality", type: "select", options: ["720p", "1080p", "4K"], default: "1080p" },
    ],
  },
  {
    id: "batch-ai",
    label: "Batch AI Create",
    desc: "Process multiple media sets with AI",
    icon: RefreshCw,
    gradient: "from-sky-700/40 to-sky-950/60",
    configFields: [
      { key: "workflow", label: "AI Workflow", type: "select", options: ["Auto Edit", "Auto Shorts", "Auto Captions", "Auto Color"], default: "Auto Edit" },
      { key: "style", label: "Style", type: "select", options: ["Cinematic", "Modern", "Vintage", "Bold"], default: "Cinematic" },
    ],
  },
];

/* ─── Component ─── */

interface Props {
  onClose?: () => void;
  onComplete?: () => void;
}

export default function PremiumCreationTools({ onClose, onComplete }: Props) {
  const [selectedTool, setSelectedTool] = useState<ToolId>(null);
  const [phase, setPhase] = useState<Phase>("select");
  const [config, setConfig] = useState<Record<string, string | number | boolean>>({});
  const [progress, setProgress] = useState(0);

  const tool = premiumTools.find((t) => t.id === selectedTool);

  const handleSelect = useCallback((id: ToolId) => {
    setSelectedTool(id);
    const t = premiumTools.find((p) => p.id === id);
    if (t) {
      const defaults: Record<string, string | number | boolean> = {};
      t.configFields.forEach((f) => {
        if (f.default !== undefined) defaults[f.key] = f.default;
      });
      setConfig(defaults);
    }
    setPhase("configure");
  }, []);

  const handleProcess = useCallback(() => {
    setPhase("processing");
    setProgress(0);
  }, []);

  // Simulate processing
  const [intervalId, setIntervalId] = useState<ReturnType<typeof setInterval> | null>(null);

  if (phase === "processing" && progress < 100 && !intervalId) {
    const id = setInterval(() => {
      setProgress((p) => {
        const next = Math.min(100, p + 4);
        if (next >= 100) {
          clearInterval(id);
          setIntervalId(null);
          setTimeout(() => setPhase("complete"), 400);
        }
        return next;
      });
    }, 200);
    setIntervalId(id);
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {phase !== "select" && (
            <button
              type="button"
              onClick={() => { setPhase(selectedTool ? "configure" : "select"); if (!selectedTool) setPhase("select"); }}
              className="p-1.5 rounded-lg bg-surface-raised"
            >
              <span className="text-muted-foreground text-xs">←</span>
            </button>
          )}
          <div>
            <h2 className="font-display text-base font-bold">Premium Creation</h2>
            <p className="text-[11px] text-muted-foreground">
              {phase === "select" && "Advanced AI-powered creation tools"}
              {phase === "configure" && tool?.label}
              {phase === "processing" && "Processing…"}
              {phase === "complete" && "Complete!"}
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
          {premiumTools.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelect(t.id)}
              className="flex h-28 flex-col items-center justify-center gap-1.5 rounded-xl border border-primary/20 bg-surface text-center active:bg-primary/5"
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
          <div className={`flex items-center gap-3 rounded-2xl border border-primary/20 bg-surface p-4`}>
            <div className={`grid size-12 place-items-center rounded-2xl bg-gradient-to-br ${tool.gradient}`}>
              <tool.icon className="size-6 text-white/90" />
            </div>
            <div>
              <h3 className="text-sm font-bold">{tool.label}</h3>
              <p className="text-[11px] text-muted-foreground">{tool.desc}</p>
            </div>
          </div>

          <div className="space-y-3">
            {tool.configFields.map((field) => (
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
                    rows={3}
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
                            ? "bg-primary/15 text-primary border border-primary/30"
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
                      config[field.key] ? "bg-primary" : "bg-surface-raised"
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
            onClick={handleProcess}
            className="bg-forge flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold text-primary-foreground shadow-forge active:scale-[0.99]"
          >
            <Wand2 className="size-4" />
            Generate with AI
          </button>
        </div>
      )}

      {/* PROCESSING PHASE */}
      {phase === "processing" && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-primary to-teal">
                <Sparkles className="size-5 text-white animate-pulse" />
              </div>
              <div>
                <p className="text-sm font-bold">Processing</p>
                <p className="text-[11px] text-muted-foreground">This may take a moment</p>
              </div>
            </div>
            <div className="h-2 rounded-full bg-secondary overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-teal transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-2 text-right text-[10px] text-muted-foreground">{Math.round(progress)}%</p>
          </div>
        </div>
      )}

      {/* COMPLETE PHASE */}
      {phase === "complete" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-lime/40 bg-lime/10 p-5 text-center">
            <Check className="mx-auto size-10 text-lime" />
            <h3 className="mt-2 font-display text-lg font-bold">Created!</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Your {tool?.label} project is ready to edit.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setPhase("select"); setSelectedTool(null); setConfig({}); }}
              className="flex-1 rounded-xl border border-border bg-surface py-3 text-sm font-medium"
            >
              Create another
            </button>
            <button
              type="button"
              onClick={onComplete}
              className="flex-1 bg-forge flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-primary-foreground"
            >
              Open in Editor
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
