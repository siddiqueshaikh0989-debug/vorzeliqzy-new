import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Sparkles, Wand2, Scissors, Music4, Gauge, Blend, Type, Palette,
  Volume2, Play, Pause, ArrowLeft, Check, X, Loader2, ChevronRight,
  Zap, Mic, Image, Film, Lightbulb, Target, MessageSquare,
  Languages, Eye, Cpu, Mic2, Wand2 as WandIcon, Layers, Brain, Crown,
} from "lucide-react";
import { AppShell, FreeBadge } from "@/components/AppShell";
import { AiProcessing } from "@/components/AiProcessing";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { usePremiumGate } from "@/components/premium/usePremiumGate";
import type { Tier } from "@/lib/entitlements";

export const Route = createFileRoute("/ai-editor")({
  head: () => ({
    meta: [
      { title: "AI Core — Vorzeliqzy Intelligent Editor" },
      { name: "description", content: "AI-powered editing: captions, highlights, voice, reframing, scene detection and natural language editing commands." },
    ],
  }),
  component: AiCoreScreen,
});

/* ─── AI Core Tools ─── */

type AiTool = {
  id: string;
  label: string;
  icon: typeof Sparkles;
  desc: string;
  gradient: string;
  tier: "free" | "premium" | "premium_plus";
  category: string;
};

const aiCoreTools: AiTool[] = [
  { id: "edit", label: "AI Auto Edit", icon: Scissors, desc: "Describe the edit you want", gradient: "from-amber-900/40 to-orange-950/60", tier: "free", category: "Edit" },
  { id: "highlights", label: "AI Highlights", icon: Film, desc: "Best moments from footage", gradient: "from-pink-900/40 to-rose-950/60", tier: "free", category: "Edit" },
  { id: "captions", label: "AI Captions", icon: Type, desc: "Auto speech-to-text captions", gradient: "from-blue-900/40 to-cyan-950/60", tier: "free", category: "Text" },
  { id: "voice", label: "AI Voice", icon: Mic, desc: "Text-to-speech narration", gradient: "from-green-900/40 to-emerald-950/60", tier: "free", category: "Audio" },
  { id: "cleanup", label: "Audio Cleanup", icon: Volume2, desc: "Remove noise and enhance", gradient: "from-teal-900/40 to-teal-950/60", tier: "free", category: "Audio" },
  { id: "reframe", label: "AI Reframe", icon: Target, desc: "Smart aspect ratio conversion", gradient: "from-purple-900/40 to-violet-950/60", tier: "premium", category: "Video" },
  { id: "scenes", label: "Scene Detection", icon: Eye, desc: "Auto detect scene changes", gradient: "from-indigo-900/40 to-blue-950/60", tier: "free", category: "Edit" },
  { id: "silence", label: "Silence Removal", icon: Scissors, desc: "Cut silent sections", gradient: "from-red-900/40 to-red-950/60", tier: "free", category: "Edit" },
  { id: "beat", label: "Beat Matching", icon: Music4, desc: "Sync cuts to music beat", gradient: "from-orange-900/40 to-amber-950/60", tier: "free", category: "Audio" },
  { id: "background", label: "BG Removal", icon: Layers, desc: "Remove or replace background", gradient: "from-violet-900/40 to-purple-950/60", tier: "premium", category: "Video" },
  { id: "relight", label: "AI Relight", icon: Lightbulb, desc: "Fix lighting in footage", gradient: "from-yellow-900/40 to-amber-950/60", tier: "premium", category: "Color" },
  { id: "thumbnail", label: "AI Thumbnail", icon: Image, desc: "Generate video thumbnails", gradient: "from-emerald-900/40 to-green-950/60", tier: "premium", category: "Create" },
  { id: "translate", label: "Translate", icon: Languages, desc: "Multi-language subtitles", gradient: "from-cyan-900/40 to-blue-950/60", tier: "premium_plus", category: "Text" },
  { id: "director", label: "AI Director", icon: Brain, desc: "Full editing assistant", gradient: "from-purple-900/40 to-indigo-950/60", tier: "premium_plus", category: "Edit" },
  { id: "script", label: "Script to Video", icon: MessageSquare, desc: "Write → scene → edit", gradient: "from-fuchsia-900/40 to-purple-950/60", tier: "premium_plus", category: "Create" },
  { id: "copilot", label: "AI Copilot", icon: Cpu, desc: "Real-time editing suggestions", gradient: "from-sky-900/40 to-indigo-950/60", tier: "premium_plus", category: "Edit" },
];

const categories = ["All", "Edit", "Video", "Audio", "Text", "Color", "Create"];

/* ─── Editing Directions ─── */

const editingDirections = [
  { label: "Cinematic", icon: "🎬", color: "from-amber-900/40 to-amber-950/60" },
  { label: "Fast", icon: "⚡", color: "from-orange-900/40 to-red-950/60" },
  { label: "Gaming", icon: "🎮", color: "from-purple-900/40 to-blue-950/60" },
  { label: "Funny", icon: "😂", color: "from-yellow-900/40 to-orange-950/60" },
  { label: "Beat-Sync", icon: "🎵", color: "from-pink-900/40 to-rose-950/60" },
  { label: "Short-form", icon: "📱", color: "from-cyan-900/40 to-blue-950/60" },
  { label: "Documentary", icon: "🎥", color: "from-green-900/40 to-emerald-950/60" },
  { label: "Luxury", icon: "✨", color: "from-yellow-800/40 to-amber-950/60" },
  { label: "Sports", icon: "⚽", color: "from-red-900/40 to-red-950/60" },
];

const planSuggestionCategories = [
  { icon: Scissors, label: "Cuts", desc: "8 suggested cuts" },
  { icon: Music4, label: "Music", desc: "Pacing-aligned music bed" },
  { icon: Gauge, label: "Pacing", desc: "Faster rhythm for energy" },
  { icon: Blend, label: "Transitions", desc: "Smooth cross-dissolves" },
  { icon: Type, label: "Text", desc: "Hook title + captions" },
  { icon: Palette, label: "Color", desc: "Warm cinematic grade" },
  { icon: Volume2, label: "Audio", desc: "Auto-ducking for voice" },
  { icon: Sparkles, label: "Effects", desc: "Subtle motion blur" },
];

type Phase = "idle" | "input" | "analyzing" | "plan" | "applying" | "done";

function AiCoreScreen() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [prompt, setPrompt] = useState("");
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [accepted, setAccepted] = useState<Record<string, boolean>>({});
  const [progress, setProgress] = useState(0);
  const [activeCategory, setActiveCategory] = useState("All");
  const { gate, sheet } = usePremiumGate();

  useEffect(() => {
    if (phase !== "analyzing" && phase !== "applying") return;
    if (progress >= 100) {
      const next: Phase = phase === "analyzing" ? "plan" : "done";
      const done = setTimeout(() => { setPhase(next); setProgress(0); }, 600);
      return () => clearTimeout(done);
    }
    const step = phase === "analyzing" ? 8 : 12;
    const id = setTimeout(() => setProgress((p) => Math.min(100, p + step)), 300);
    return () => clearTimeout(id);
  }, [phase, progress]);

  const handleGenerate = () => {
    if (!prompt.trim() && !selectedStyle) return;
    if (!gate("free", { name: "AI Editor", detail: "Describe your edit in natural language and get an AI-powered editing plan." })) return;
    setPhase("analyzing");
  };

  const toggleAccepted = (key: string) => setAccepted((prev) => ({ ...prev, [key]: !prev[key] }));
  const acceptedCount = Object.values(accepted).filter(Boolean).length;

  const filteredTools = activeCategory === "All"
    ? aiCoreTools
    : aiCoreTools.filter((t) => t.category === activeCategory);

  return (
    <AppShell>
      <div className="vz-page-enter">
        {phase === "idle" && (
          <>
            {/* ── AI Core Header ── */}
            <header className="relative overflow-hidden px-4 pt-6 pb-5">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-purple/5" />
              <div className="relative z-10">
                <div className="flex items-center gap-3 mb-3">
                  <div className="grid size-11 place-items-center rounded-xl bg-ai text-white shadow-glow">
                    <Brain className="size-5" strokeWidth={1.8} />
                  </div>
                  <div>
                    <h1 className="font-display text-2xl font-bold tracking-tight">AI Core</h1>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Your intelligent editing command center</p>
                  </div>
                </div>

                {/* Stats bar */}
                <div className="flex gap-4 mt-3">
                  {[
                    { label: "Tools", value: "16", icon: Cpu },
                    { label: "Free", value: "9", icon: Zap },
                    { label: "Premium", value: "7", icon: Crown },
                  ].map(({ label, value, icon: Icon }) => (
                    <div key={label} className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Icon className="size-3" />
                      <span className="font-semibold text-foreground">{value}</span>
                      <span>{label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </header>

            {/* ── Natural Language Input ── */}
            <section className="px-4">
              <div className="vz-card p-4 vz-card-enter">
                <div className="flex items-center gap-2 mb-3">
                  <MessageSquare className="size-4 text-primary" />
                  <h2 className="text-sm font-bold">What do you want?</h2>
                  <FreeBadge />
                </div>
                <div className="relative">
                  <textarea
                    rows={3}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder='e.g. "Make this cinematic" or "Fast gaming montage for Shorts"'
                    className="w-full vz-input p-3 text-sm outline-none placeholder:text-muted-foreground resize-none"
                  />
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Try: "Make this cinematic", "Energetic vlog", "Professional talking-head edit"
                </p>
              </div>
            </section>

            {/* ── Style Picker ── */}
            <section className="px-4 pt-4">
              <h3 className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase mb-2.5">Pick a style</h3>
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                {editingDirections.map((d) => (
                  <button
                    key={d.label}
                    type="button"
                    onClick={() => setSelectedStyle(selectedStyle === d.label ? null : d.label)}
                    className={`vz-card flex w-[80px] shrink-0 flex-col items-center gap-1.5 px-2 py-3 vz-card-enter ${
                      selectedStyle === d.label
                        ? "border-primary/50 vz-border-glow bg-primary/10"
                        : ""
                    }`}
                  >
                    <span className="text-lg">{d.icon}</span>
                    <span className="text-[10px] font-semibold leading-tight text-center">{d.label}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* ── Generate Button ── */}
            <section className="px-4 pt-4">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={!prompt.trim() && !selectedStyle}
                className="vz-btn-gold flex w-full items-center justify-center gap-2 py-3.5 text-sm disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Sparkles className="size-4" aria-hidden />
                Generate editing plan
              </button>
            </section>

            {/* ── AI Tools Grid ── */}
            <section className="px-4 pt-6">
              <div className="flex items-center gap-2 mb-3">
                <Cpu className="size-3.5 text-primary" />
                <h3 className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">All AI Tools</h3>
              </div>

              {/* Category tabs */}
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-3">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[10px] font-semibold tracking-wide uppercase transition-all ${
                      activeCategory === cat
                        ? "bg-primary text-primary-foreground"
                        : "bg-surface text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 vz-stagger">
                {filteredTools.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      const tierToCheck = tool.tier === "free" ? "free" : tool.tier;
                      if (!gate(tierToCheck as Tier, { name: tool.label, detail: tool.desc })) return;
                    }}
                    className="vz-card group relative flex flex-col overflow-hidden text-left vz-card-enter"
                  >
                    <div className={`absolute inset-0 bg-gradient-to-br ${tool.gradient} opacity-30`} />
                    <div className="relative z-10 p-3">
                      <div className="flex items-center justify-between mb-2">
                        <tool.icon className="size-5 text-primary transition-transform group-hover:scale-110" strokeWidth={1.8} />
                        <PlanBadge tier={tool.tier} size="xs" />
                      </div>
                      <p className="text-[11px] font-bold leading-tight">{tool.label}</p>
                      <p className="mt-0.5 text-[9px] text-muted-foreground">{tool.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* ── How it Works ── */}
            <section className="px-4 pt-6 pb-6">
              <div className="vz-card p-4 vz-card-enter">
                <div className="flex items-center gap-2 mb-2">
                  <Zap className="size-4 text-primary" aria-hidden />
                  <h2 className="text-sm font-bold">How AI Core works</h2>
                </div>
                <ul className="space-y-1.5 text-[11px] text-muted-foreground">
                  {[
                    "AI analyzes your project timeline",
                    "You review and accept individual suggestions",
                    "Apply accepted changes to the timeline",
                    "Original project is never overwritten",
                  ].map((step, i) => (
                    <li key={step} className="flex gap-2">
                      <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[9px] font-bold text-primary">{i + 1}</span>
                      {step}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </>
        )}

        {phase === "analyzing" && (
          <div className="px-4 pt-6">
            <div className="vz-card p-5 text-center vz-card-enter">
              <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-ai/20">
                <Brain className="size-7 text-primary animate-pulse" />
              </div>
              <h2 className="font-display text-lg font-bold">Analyzing your project</h2>
              <p className="mt-1 text-[11px] text-muted-foreground">AI Core is examining your footage, audio and timeline…</p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-raised">
                <div className="h-full bg-gold transition-all duration-300" style={{ width: `${progress}%` }} />
              </div>
            </div>
            <div className="mt-4 space-y-2">
              {["Scanning timeline", "Detecting scenes", "Analyzing audio", "Identifying pacing"].map((step, i) => (
                <div
                  key={step}
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[11px] ${
                    progress > (i + 1) * 20 ? "border-lime/40 bg-lime/10 text-lime" : "border-border bg-surface text-muted-foreground"
                  }`}
                >
                  {progress > (i + 1) * 20 ? (
                    <Check className="size-3.5 shrink-0" />
                  ) : (
                    <Loader2 className="size-3.5 shrink-0 animate-spin" />
                  )}
                  <span className="font-medium">{step}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {phase === "plan" && (
          <section className="space-y-4 px-4 pt-6">
            <div className="vz-card p-4 vz-card-enter">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="grid size-8 place-items-center rounded-lg bg-lime/20">
                      <Check className="size-4 text-lime" />
                    </div>
                    <h2 className="text-base font-bold">Plan ready</h2>
                  </div>
                  <p className="mt-1.5 text-[11px] text-muted-foreground ml-10">
                    {selectedStyle ? `Style: ${selectedStyle}` : "Custom prompt"} · {acceptedCount}/{planSuggestionCategories.length} accepted
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => { setPhase("idle"); setAccepted({}); }}
                  className="rounded-lg bg-surface-raised p-2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <ul className="space-y-2 vz-stagger">
              {planSuggestionCategories.map(({ icon: Icon, label, desc }) => (
                <li key={label} className="vz-card-enter">
                  <button
                    type="button"
                    onClick={() => toggleAccepted(label)}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition-all ${
                      accepted[label]
                        ? "border-lime/50 bg-lime/10"
                        : "border-border bg-surface active:bg-surface-raised"
                    }`}
                  >
                    <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${accepted[label] ? "bg-lime/20" : "bg-surface-raised"}`}>
                      <Icon className={`size-5 ${accepted[label] ? "text-lime" : "text-primary"}`} />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold">{label}</span>
                      <span className="block text-[11px] text-muted-foreground">{desc}</span>
                    </span>
                    <span className={`grid size-7 shrink-0 place-items-center rounded-full border-2 ${accepted[label] ? "border-lime bg-lime/20" : "border-border"}`}>
                      {accepted[label] && <Check className="size-3.5 text-lime" />}
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="flex gap-2.5 pb-6">
              <button
                type="button"
                onClick={() => { setPhase("idle"); setAccepted({}); }}
                className="flex-1 rounded-xl border border-border bg-surface py-3 text-sm font-semibold transition-all hover:bg-surface-raised"
              >
                Reject all
              </button>
              <button
                type="button"
                disabled={acceptedCount === 0}
                onClick={() => setPhase("applying")}
                className="vz-btn-gold flex flex-1 items-center justify-center gap-2 py-3 text-sm disabled:opacity-40"
              >
                <Check className="size-4" /> Apply {acceptedCount}
              </button>
            </div>
          </section>
        )}

        {phase === "applying" && (
          <div className="px-4 pt-6">
            <div className="vz-card p-5 text-center vz-card-enter">
              <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-lime/20">
                <Wand2 className="size-7 text-lime animate-pulse" />
              </div>
              <h2 className="font-display text-lg font-bold">Applying changes</h2>
              <p className="mt-1 text-[11px] text-muted-foreground">Creating a new project version with your accepted changes…</p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-raised">
                <div className="h-full bg-lime transition-all duration-300" style={{ width: `${progress}%` }} />
              </div>
            </div>
          </div>
        )}

        {phase === "done" && (
          <section className="space-y-4 px-4 pt-6">
            <div className="vz-card border-lime/40 bg-lime/10 p-5 text-center vz-card-enter">
              <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-lime/20">
                <Check className="size-6 text-lime" />
              </div>
              <h2 className="font-display text-lg font-bold">Edit applied!</h2>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {acceptedCount} suggestions applied to a new project version.
              </p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">Original project preserved.</p>
            </div>
            <div className="flex gap-2.5 pb-6">
              <Link to="/edit" className="vz-btn-gold flex flex-1 items-center justify-center gap-2 py-3 text-sm">
                <Play className="size-4" /> Open in Editor
              </Link>
              <button
                type="button"
                onClick={() => { setPhase("idle"); setAccepted({}); setPrompt(""); setSelectedStyle(null); }}
                className="flex-1 rounded-xl border border-border bg-surface py-3 text-sm font-semibold transition-all hover:bg-surface-raised"
              >
                New AI edit
              </button>
            </div>
          </section>
        )}

        {sheet}
      </div>
    </AppShell>
  );
}


