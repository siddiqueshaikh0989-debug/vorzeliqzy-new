import { useState, useCallback, useEffect } from "react";
import {
  Wand2, Sparkles, Check, Loader2, X, Play, ArrowLeft,
  Music4, Scissors, Type, Palette, Volume2, Film, Gauge,
  Layers, Wand2 as WandIcon, Zap, ChevronRight,
} from "lucide-react";

/* ─── Types ─── */

type Phase = "input" | "analyzing" | "plan" | "building" | "complete" | "error";

interface AIStep {
  id: string;
  label: string;
  icon: typeof Scissors;
  tool: string;
  description: string;
  accepted: boolean;
}

interface Props {
  onClose?: () => void;
  onComplete?: () => void;
}

const suggestedPrompts = [
  { text: "Create a 30-second cinematic gaming trailer. Start slow, build tension, then make the biggest moment hit with the beat.", emoji: "🎮" },
  { text: "Make a smooth travel vlog edit with warm colors and gentle transitions.", emoji: "✈️" },
  { text: "Turn these clips into a fast-paced hype montage for TikTok.", emoji: "🔥" },
  { text: "Create a professional product video with clean text overlays.", emoji: "📦" },
  { text: "Edit a 60-second motivational reel with captions and epic music.", emoji: "💪" },
  { text: "Make a beat-synced dance video with flash transitions.", emoji: "🎵" },
];

const stylePresets = [
  { id: "cinematic", label: "Cinematic", icon: "🎬", color: "from-amber-900/40 to-amber-950/60" },
  { id: "gaming", label: "Gaming", icon: "🎮", color: "from-purple-900/40 to-blue-950/60" },
  { id: "vlog", label: "Vlog", icon: "📱", color: "from-cyan-900/40 to-blue-950/60" },
  { id: "hype", label: "Hype", icon: "⚡", color: "from-red-900/40 to-red-950/60" },
  { id: "smooth", label: "Smooth", icon: "🌊", color: "from-teal-900/40 to-teal-950/60" },
  { id: "minimal", label: "Minimal", icon: "✨", color: "from-zinc-700/40 to-zinc-900/60" },
  { id: "travel", label: "Travel", icon: "🌍", color: "from-green-900/40 to-green-950/60" },
  { id: "documentary", label: "Documentary", icon: "🎥", color: "from-orange-900/40 to-orange-950/60" },
  { id: "luxury", label: "Luxury", icon: "👑", color: "from-yellow-800/40 to-yellow-950/60" },
];

const mockSteps: AIStep[] = [
  { id: "1", label: "Scene Detection", icon: Film, tool: "SmartCut", description: "Analyzing footage for key scenes and moments", accepted: true },
  { id: "2", label: "Beat Detection", icon: Music4, tool: "BeatSync", description: "Mapping audio beats for rhythm-aligned editing", accepted: true },
  { id: "3", label: "Smart Cutting", icon: Scissors, tool: "SmartCut", description: "Selecting best clips and trimming unnecessary parts", accepted: true },
  { id: "4", label: "Pacing & Rhythm", icon: Gauge, tool: "QuickEdit", description: "Building timing structure aligned with your style", accepted: true },
  { id: "5", label: "Transitions", icon: Layers, tool: "Transitions", description: "Placing transitions at cut points", accepted: true },
  { id: "6", label: "Color Grade", icon: Palette, tool: "Filters", description: "Applying visual treatment matching the style", accepted: true },
  { id: "7", label: "Text & Captions", icon: Type, tool: "TextEditor", description: "Adding hook title, captions and on-screen text", accepted: true },
  { id: "8", label: "Audio Mix", icon: Volume2, tool: "AudioMixer", description: "Balancing music, voice and effects", accepted: true },
  { id: "9", label: "Effects", icon: Wand2, tool: "EffectsLib", description: "Adding motion effects and visual polish", accepted: true },
  { id: "10", label: "Final Assembly", icon: Sparkles, tool: "Timeline", description: "Building the complete editable timeline", accepted: true },
];

export default function AICreationPanel({ onClose, onComplete }: Props) {
  const [phase, setPhase] = useState<Phase>("input");
  const [prompt, setPrompt] = useState("");
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [steps, setSteps] = useState(mockSteps);
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState(0);

  // Simulate analysis
  useEffect(() => {
    if (phase !== "analyzing" && phase !== "building") return;
    if (progress >= 100) {
      const next: Phase = phase === "analyzing" ? "plan" : "complete";
      const done = setTimeout(() => {
        setPhase(next);
        setProgress(0);
        setCurrentStep(0);
      }, 600);
      return () => clearTimeout(done);
    }
    const step = phase === "analyzing" ? 6 : 10;
    const id = setTimeout(() => {
      setProgress((p) => Math.min(100, p + step));
      const newStep = Math.floor((progress + step) / 10);
      if (newStep !== currentStep && newStep < steps.length) {
        setCurrentStep(newStep);
      }
    }, 250);
    return () => clearTimeout(id);
  }, [phase, progress, currentStep, steps.length]);

  const handleGenerate = useCallback(() => {
    if (!prompt.trim() && !selectedStyle) return;
    setPhase("analyzing");
  }, [prompt, selectedStyle]);

  const handleBuild = useCallback(() => {
    setPhase("building");
  }, []);

  const toggleStep = useCallback((id: string) => {
    setSteps((prev) =>
      prev.map((s) => (s.id === id ? { ...s, accepted: !s.accepted } : s))
    );
  }, []);

  const acceptedCount = steps.filter((s) => s.accepted).length;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {phase !== "input" && (
            <button type="button" onClick={() => setPhase("input")} className="p-1.5 rounded-lg bg-surface-raised">
              <ArrowLeft className="size-4 text-muted-foreground" />
            </button>
          )}
          <div>
            <h2 className="font-display text-base font-bold">Create with AI</h2>
            <p className="text-[11px] text-muted-foreground">
              {phase === "input" && "Describe what you want to create"}
              {phase === "analyzing" && "AI is analyzing your project…"}
              {phase === "plan" && "Review the AI editing plan"}
              {phase === "building" && "Building your timeline…"}
              {phase === "complete" && "Your edit is ready!"}
            </p>
          </div>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-surface-raised">
            <X className="size-4 text-muted-foreground" />
          </button>
        )}
      </div>

      {/* INPUT PHASE */}
      {phase === "input" && (
        <div className="space-y-4">
          {/* Prompt Input */}
          <div className="rounded-2xl border border-border bg-surface p-4">
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder='e.g. "Create a cinematic gaming trailer — start slow, build tension, hit the beat drop"'
              className="w-full rounded-xl border border-border bg-background p-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary resize-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {suggestedPrompts.slice(0, 3).map((sp) => (
                <button
                  key={sp.text}
                  type="button"
                  onClick={() => setPrompt(sp.text)}
                  className="rounded-full border border-border bg-surface-raised px-2.5 py-1 text-[10px] text-muted-foreground hover:text-foreground"
                >
                  {sp.emoji} {sp.text.slice(0, 40)}…
                </button>
              ))}
            </div>
          </div>

          {/* Style Presets */}
          <div>
            <h3 className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase mb-2">
              Or choose a style
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {stylePresets.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedStyle(selectedStyle === s.id ? null : s.id)}
                  className={`flex h-16 flex-col items-center justify-center gap-1 rounded-xl border text-center transition-all ${
                    selectedStyle === s.id
                      ? "border-primary bg-primary/15 shadow-sm"
                      : "border-border bg-surface active:bg-surface-raised"
                  }`}
                >
                  <span className="text-base">{s.icon}</span>
                  <span className="text-[10px] font-semibold">{s.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Generate Button */}
          <button
            type="button"
            onClick={handleGenerate}
            disabled={!prompt.trim() && !selectedStyle}
            className="bg-forge flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold text-primary-foreground shadow-forge disabled:opacity-50 active:scale-[0.99]"
          >
            <Sparkles className="size-4" />
            Generate editing plan
          </button>

          {/* How it works */}
          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center gap-2">
              <Zap className="size-4 text-primary" />
              <h3 className="text-sm font-bold">How it works</h3>
            </div>
            <ul className="mt-2 space-y-1.5 text-[11px] text-muted-foreground">
              <li className="flex gap-2"><Check className="mt-0.5 size-3 shrink-0 text-lime" /> AI analyzes your request and available media</li>
              <li className="flex gap-2"><Check className="mt-0.5 size-3 shrink-0 text-lime" /> Suggests cuts, transitions, effects, music & text</li>
              <li className="flex gap-2"><Check className="mt-0.5 size-3 shrink-0 text-lime" /> You review and accept individual suggestions</li>
              <li className="flex gap-2"><Check className="mt-0.5 size-3 shrink-0 text-lime" /> AI builds a fully editable timeline</li>
              <li className="flex gap-2"><Check className="mt-0.5 size-3 shrink-0 text-lime" /> Every generated element can be modified or removed</li>
            </ul>
          </div>
        </div>
      )}

      {/* ANALYZING PHASE */}
      {phase === "analyzing" && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-primary to-teal">
                <Wand2 className="size-5 text-white animate-pulse" />
              </div>
              <div>
                <p className="text-sm font-bold">Analyzing your request</p>
                <p className="text-[11px] text-muted-foreground">This usually takes a few seconds</p>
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

          <div className="space-y-2">
            {["Understanding prompt", "Scanning media", "Detecting scenes", "Analyzing audio beats", "Mapping pacing", "Planning structure"].map(
              (step, i) => (
                <div
                  key={step}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] ${
                    progress > (i + 1) * 15
                      ? "border-lime/40 bg-lime/10 text-lime"
                      : "border-border bg-surface text-muted-foreground"
                  }`}
                >
                  {progress > (i + 1) * 15 ? (
                    <Check className="size-3 shrink-0" />
                  ) : progress > i * 15 ? (
                    <Loader2 className="size-3 shrink-0 animate-spin" />
                  ) : (
                    <div className="size-3 shrink-0 rounded-full border border-current" />
                  )}
                  {step}
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* PLAN PHASE */}
      {phase === "plan" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold">AI Editing Plan</p>
                <p className="text-[11px] text-muted-foreground">
                  {selectedStyle ? `Style: ${selectedStyle}` : "Custom prompt"} · {acceptedCount}/{steps.length} accepted
                </p>
              </div>
            </div>
          </div>

          <ul className="space-y-2">
            {steps.map((step) => (
              <li key={step.id}>
                <button
                  type="button"
                  onClick={() => toggleStep(step.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                    step.accepted
                      ? "border-lime/50 bg-lime/10"
                      : "border-border bg-surface active:bg-surface-raised"
                  }`}
                >
                  <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${
                    step.accepted ? "bg-lime/20" : "bg-surface-raised"
                  }`}>
                    <step.icon className={`size-4 ${step.accepted ? "text-lime" : "text-primary"}`} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold">{step.label}</span>
                    <span className="block text-[11px] text-muted-foreground">{step.description}</span>
                    <span className="block text-[10px] text-primary/70 mt-0.5">Tool: {step.tool}</span>
                  </span>
                  <span className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${
                    step.accepted ? "border-lime bg-lime/20" : "border-border"
                  }`}>
                    {step.accepted && <Check className="size-3 text-lime" />}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setPhase("input"); setSteps(mockSteps); }}
              className="flex-1 rounded-xl border border-border bg-surface py-3 text-sm font-medium"
            >
              Reject all
            </button>
            <button
              type="button"
              disabled={acceptedCount === 0}
              onClick={handleBuild}
              className="flex-1 bg-forge flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              <Check className="size-4" /> Build {acceptedCount} steps
            </button>
          </div>
        </div>
      )}

      {/* BUILDING PHASE */}
      {phase === "building" && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-primary to-teal">
                <Sparkles className="size-5 text-white animate-pulse" />
              </div>
              <div>
                <p className="text-sm font-bold">Building your timeline</p>
                <p className="text-[11px] text-muted-foreground">Creating editable elements</p>
              </div>
            </div>
            <div className="h-2 rounded-full bg-secondary overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-teal transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            {steps.filter((s) => s.accepted).map((step, i) => {
              const stepProgress = Math.min(100, Math.max(0, (progress - i * 10) * 10));
              const isComplete = stepProgress >= 100;
              const isActive = stepProgress > 0 && !isComplete;
              return (
                <div
                  key={step.id}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] ${
                    isComplete
                      ? "border-lime/40 bg-lime/10 text-lime"
                      : isActive
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border bg-surface text-muted-foreground"
                  }`}
                >
                  {isComplete ? (
                    <Check className="size-3 shrink-0" />
                  ) : isActive ? (
                    <Loader2 className="size-3 shrink-0 animate-spin" />
                  ) : (
                    <div className="size-3 shrink-0 rounded-full border border-current" />
                  )}
                  {step.label}
                  {isComplete && <span className="ml-auto text-[10px]">✓</span>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* COMPLETE PHASE */}
      {phase === "complete" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-lime/40 bg-lime/10 p-5 text-center">
            <Check className="mx-auto size-10 text-lime" />
            <h3 className="mt-2 font-display text-lg font-bold">Edit created!</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {acceptedCount} steps applied to a new editable timeline.
            </p>
            <p className="mt-1 text-[10px] text-muted-foreground">
              Every element is fully editable — you can modify any cut, effect, transition or text.
            </p>
          </div>

          {/* Preview of what was created */}
          <div className="rounded-2xl border border-border bg-surface p-4">
            <h4 className="text-xs font-bold mb-2">What was created</h4>
            <div className="space-y-1.5">
              {steps.filter((s) => s.accepted).map((step) => (
                <div key={step.id} className="flex items-center gap-2 text-[11px]">
                  <Check className="size-3 text-lime shrink-0" />
                  <span className="font-medium">{step.label}</span>
                  <span className="text-muted-foreground">— {step.tool}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setPhase("input"); setSteps(mockSteps); setPrompt(""); setSelectedStyle(null); }}
              className="flex-1 rounded-xl border border-border bg-surface py-3 text-sm font-medium"
            >
              New AI edit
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
