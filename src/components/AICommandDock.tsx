/**
 * Vorzeliqzy — Global AI Command Dock
 * ───────────────────────────────────
 * Persistent, unobtrusive AI entry point (floating pill → panel).
 * Understands the current studio context and routes natural commands to
 * REAL, already-implemented tools. When a capability has no backend, it
 * says so plainly — no fake results, no fake progress.
 */

import { useMemo, useState, useEffect } from "react";
import { Mic2 as SpeakerIcon } from "lucide-react";
import { getVoices } from "@/lib/assistant/character";
import {
  Sparkles,
  X,
  Captions,
  Eye,
  Scissors,
  Wand2,
  Film,
  Music4,
  Mic2,
  User,
  MonitorPlay,
  Image as ImageIcon,
  Clapperboard,
  Type,
  ArrowRight,
} from "lucide-react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { getAIStatus, AI_UNAVAILABLE_MESSAGE } from "@/lib/animation-studio/ai-availability";
import { usePlan } from "@/lib/entitlements";
import {
  AssistantCharacter,
  useAssistantRuntime,
  useDockEmotion,
  useCharacterRuntime,
} from "@/components/assistant";

type StudioContext = "video" | "photo" | "animation" | "audio" | "present" | "record" | "general";

interface CommandRoute {
  /** Match keywords (lowercase, substring match) */
  match: string[];
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Real destination route for the implementing tool */
  to?: string;
  /** Real in-editor panel for the implementing tool (Video Studio) */
  panel?: string;
  /** Studio this route applies to (undefined = all studios) */
  studios?: StudioContext[];
  /** Minimum tier required by the implementing feature */
  tier?: "free" | "premium" | "premium_plus";
}

/**
 * Command registry — every entry maps to a REAL destination:
 * either an existing route or an existing Video Studio tool panel.
 * Nothing here fabricates results; it navigates to the real tool.
 */
const ROUTES: CommandRoute[] = [
  // Universal
  {
    match: ["caption", "subtitle"],
    label: "Captions",
    desc: "AI speech-to-text caption tool",
    icon: Captions,
    to: "/ai-editor",
    tier: "free",
  },
  {
    match: ["remove the background", "remove background", "cutout", "background removal"],
    label: "Background removal",
    desc: "AI cutout tool",
    icon: Eye,
    to: "/ai-editor",
    tier: "free",
  },
  {
    match: ["cinematic", "color grade", "color grade", "lut", "filter"],
    label: "Filters & looks",
    desc: "Color grading tools",
    icon: Wand2,
    to: "/ai-editor",
    tier: "free",
  },
  {
    match: ["short", "clip from", "highlights"],
    label: "AI Shorts",
    desc: "Auto-generate short clips",
    icon: Film,
    to: "/ai-editor",
    tier: "premium_plus",
  },
  {
    match: ["anime", "cartoon", "animation from"],
    label: "Animation Studio",
    desc: "Anime & cartoon creation workspace",
    icon: Clapperboard,
    to: "/animation",
    tier: "free",
  },

  // Video Studio panels (in /edit)
  {
    match: ["cut", "split", "trim"],
    label: "Smart Cut",
    desc: "Scene & silence detection",
    icon: Scissors,
    panel: "smart-cut",
    studios: ["video"],
    tier: "free",
  },
  {
    match: ["music quieter", "ducking", "quiet when", "volume"],
    label: "Audio controls",
    desc: "Volume, ducking & fades",
    icon: Music4,
    panel: "audio-controls",
    studios: ["video"],
    tier: "free",
  },
  {
    match: ["voice", "narrate", "text to speech"],
    label: "AI Voice",
    desc: "Text-to-speech narration",
    icon: Mic2,
    panel: "voice-recorder",
    studios: ["video", "audio"],
    tier: "free",
  },
  {
    match: ["retouch", "smooth skin", "blemish"],
    label: "Photo retouching",
    desc: "Retouch tools",
    icon: ImageIcon,
    panel: "retouch",
    studios: ["photo"],
    tier: "free",
  },
  {
    match: ["add text", "title", "subtitle text"],
    label: "Text editor",
    desc: "Animated text & captions",
    icon: Type,
    panel: "text-editor",
    studios: ["video"],
    tier: "free",
  },

  // Animation Studio
  {
    match: ["character", "pose", "model sheet", "rig"],
    label: "Character tools",
    desc: "Height chart, model sheets & poses",
    icon: User,
    to: "/animation",
    studios: ["animation"],
    tier: "free",
  },
  {
    match: ["storyboard", "script to"],
    label: "Script-to-Storyboard",
    desc: "Requires a connected AI provider",
    icon: Sparkles,
    to: "/animation",
    studios: ["animation"],
    tier: "premium",
  },

  // Photo Studio
  {
    match: ["crop", "straighten"],
    label: "Crop & transform",
    desc: "Photo transform tools",
    icon: ImageIcon,
    panel: "edit",
    studios: ["photo"],
    tier: "free",
  },
];

function detectStudio(pathname: string): StudioContext {
  if (pathname.startsWith("/edit") || pathname.startsWith("/ai-editor")) return "video";
  if (pathname.startsWith("/photo-edit")) return "photo";
  if (pathname.startsWith("/animation")) return "animation";
  if (pathname.startsWith("/audio")) return "audio";
  if (pathname.startsWith("/present")) return "present";
  if (pathname.startsWith("/record")) return "record";
  return "general";
}

const STUDIO_LABEL: Record<StudioContext, string> = {
  video: "Video Studio",
  photo: "Photo Studio",
  animation: "Animation Studio",
  audio: "Audio Studio",
  present: "AI Present",
  record: "Recorder",
  general: "Vorzeliqzy",
};

const STUDIO_ICON: Record<StudioContext, React.ComponentType<{ className?: string }>> = {
  video: MonitorPlay,
  photo: ImageIcon,
  animation: Clapperboard,
  audio: Music4,
  present: Sparkles,
  record: Sparkles,
  general: Sparkles,
};

export function AICommandDock() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { hasAccess } = usePlan();
  // Central character runtime — the dock drives it with REAL UI events only.
  const character = useCharacterRuntime();
  // ONE persistent assistant runtime: conversation + context + real pipeline.
  const assistant = useAssistantRuntime();

  const studio = detectStudio(pathname);
  const StudioIcon = STUDIO_ICON[studio];
  const ai = useMemo(() => getAIStatus(), []);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ROUTES.filter((r) => {
      // context filter
      if (r.studios && !r.studios.includes(studio)) return false;
      // keyword match when the user typed something
      if (q)
        return (
          r.match.some((m) => q.includes(m) || m.includes(q)) || r.label.toLowerCase().includes(q)
        );
      // default: show a few context-relevant ones
      return r.studios?.includes(studio) || !r.studios;
    }).slice(0, 6);
  }, [query, studio]);

  /* Character emotion — visual-only reflection of REAL dock UI states:
     open (greeting), typing (thinking), empty results (surprised). It never
     implies AI processing; routing/tier behavior below is unchanged. */
  const emotion = useDockEmotion({
    open,
    query,
    hasMatches: suggestions.length > 0,
    hasAI: ai.configured,
  });

  /* Real input events → central runtime. Focus is a genuine "user is being
     listened to" moment; blur/clear settles it. No fake AI states here. */
  const handleInputFocus = () => character.send({ type: "AWAITING_INPUT" });
  const handleInputBlur = () => {
    if (query.trim().length === 0) character.send({ type: "INPUT_SETTLED" });
  };
  const handleInputChange = (value: string) => {
    setQuery(value);
    if (value.trim().length === 0) character.send({ type: "INPUT_SETTLED" });
  }; /* Real voice affordance (§10/§12): plays a genuine Web Speech intro via
     the ONE TTS system (lib/assistant/character/speech). SPEAKING begins
     only when real audio starts. Gated on the mount + ACTUAL installed
     voices: a browser that exposes the API but ships zero voices honestly
     shows no voice button instead of a control that can never work. */
  const [canSpeak, setCanSpeak] = useState(false); // false on server & first client render: no hydration mismatch
  useEffect(() => {
    let cancelled = false;
    void getVoices().then((voices) => {
      if (!cancelled) setCanSpeak(voices.length > 0);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const handleSpeakIntro = () => {
    if (character.state === "SPEAKING") {
      character.stopSpeaking();
      return;
    }
    void character.speak({
      text: "Hi! I'm the Vorzeliqzy assistant. I route you to the real tools in this studio.",
      lang: "en-US",
      rate: 1.04,
      pitch: 1.25,
    });
  };

  /* Honest state caption — mirrors the REAL runtime state, never fake AI. */
  const STATE_CAPTION: Record<string, string> = {
    IDLE: `Real tools in ${STUDIO_LABEL[studio]} — nothing is simulated.`,
    LISTENING: "Listening — describe what you want to do.",
    THINKING: "Working — a real AI operation is running…",
    SPEAKING: "Speaking — real browser text-to-speech is playing.",
    SUCCESS: "Done — the real operation completed.",
    ERROR: "That didn't complete — see the message and try again.",
  };
  const stateCaption = STATE_CAPTION[assistant.state] ?? STATE_CAPTION["IDLE"] ?? "";

  /* ONE pipeline: user message → validate → context → THINKING → provider seam
     → real reply → SUCCESS/ERROR. No scripted responses anywhere. */
  const submitMessage = () => {
    if (assistant.isThinking) return;
    void assistant.sendMessage(query);
    setQuery("");
  };

  /* Leaving the assistant releases its runtime resources cleanly (§17). */
  const closeDock = () => {
    setOpen(false);
    setQuery("");
    character.stopSpeaking();
  };

  const openRoute = (r: CommandRoute) => {
    if (r.tier && !hasAccess(r.tier)) {
      navigate({ to: "/premium", search: { from: pathname } });
      return;
    }
    if (r.panel) {
      // Real in-editor tool: navigate into the studio, deep link via hash
      navigate({ to: "/edit" });
      // Editor reads location.hash after mount for tool deep links
      window.location.hash = `#tool=${r.panel}`;
      closeDock();
      return;
    }
    if (r.to) {
      navigate({ to: r.to });
      closeDock();
    }
  };

  return (
    <>
      {/* Floating AI control — brand-accented, unobtrusive, above bottom nav */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="vz-ai-ring vz-sheen fixed bottom-[calc(env(safe-area-inset-bottom,0px)+72px)] left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border bg-[oklch(0.14_0.015_265/0.92)] px-4 py-2 shadow-panel backdrop-blur-md transition-transform active:scale-95 lg:left-[84px] lg:translate-x-0"
        aria-label="Ask Vorzeliqzy AI"
      >
        <span className="relative flex size-5 items-center justify-center">
          <AssistantCharacter emotion={emotion} className="size-5" />
          <span className="absolute -right-0.5 -top-0.5 size-1.5 rounded-full bg-[oklch(0.69_0.17_350)]" />
        </span>
        <span className="hidden text-[11px] font-semibold text-muted-foreground sm:block">
          Ask Vorzeliqzy AI…
        </span>
        <span className="text-[11px] font-bold text-[oklch(0.85_0.09_300)] sm:hidden">AI</span>
      </button>

      {/* Command panel */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
          <button
            type="button"
            aria-label="Close"
            onClick={closeDock}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <div className="relative w-full max-w-lg overflow-hidden rounded-t-2xl border border-gold/20 bg-[oklch(0.09_0.01_265)] shadow-panel sm:rounded-2xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border/30 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-gold/25 to-primary/15">
                  <Sparkles className="size-4 text-gold" />
                </span>
                <div className="leading-tight">
                  <p className="font-display text-sm font-bold">AI Command</p>
                  <p className="flex items-center gap-1 text-[9px] text-muted-foreground">
                    <StudioIcon className="size-2.5" /> {STUDIO_LABEL[studio]}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDock}
                className="rounded-lg bg-surface p-1.5 text-muted-foreground hover:text-foreground"
                aria-label="Close AI command dock"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Assistant identity — visual only. Honest copy: routes to real
                tools, never claims understanding or generation. */}
            <div className="flex items-center gap-3 border-b border-border/20 bg-gradient-to-r from-[oklch(0.62_0.2_290/0.08)] to-transparent px-4 py-3">
              <AssistantCharacter emotion={emotion} className="size-14 sm:size-16" />
              <div className="min-w-0 flex-1">
                <p className="vz-ai-text font-display text-sm font-bold">Vorzeliqzy Assistant</p>
                <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
                  {stateCaption}
                </p>
              </div>
              {canSpeak && (
                <button
                  type="button"
                  onClick={handleSpeakIntro}
                  aria-label={
                    character.state === "SPEAKING"
                      ? "Stop assistant voice"
                      : "Hear the assistant introduction"
                  }
                  className={`shrink-0 rounded-lg p-2 transition-colors ${
                    character.state === "SPEAKING"
                      ? "bg-gold/20 text-gold"
                      : "bg-surface text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <SpeakerIcon className="size-3.5" />
                </button>
              )}
            </div>

            {/* Conversation — the persistent assistant runtime. The user's message
                shows immediately, THINKING runs only for a real provider request,
                and either the real reply or an honest ERROR appears. Nothing here
                is scripted. */}
            {assistant.messages.length > 0 && (
              <div className="max-h-[34vh] overflow-y-auto border-b border-border/20 px-4 py-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-muted-foreground/50">
                    Conversation
                  </p>
                  <button
                    type="button"
                    onClick={assistant.clearConversation}
                    className="rounded-md px-1.5 py-0.5 text-[9px] text-muted-foreground/60 hover:bg-surface hover:text-foreground"
                  >
                    Clear
                  </button>
                </div>
                <div className="space-y-2">
                  {assistant.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[85%] whitespace-pre-line rounded-xl border px-2.5 py-2 text-[11px] leading-relaxed ${
                          m.role === "user"
                            ? "border-[oklch(0.62_0.2_290/0.3)] bg-[oklch(0.62_0.2_290/0.18)] text-foreground"
                            : m.status === "error"
                              ? "border-amber-500/25 bg-amber-500/[0.07] text-amber-100"
                              : "border-border/30 bg-surface text-muted-foreground"
                        }`}
                      >
                        {m.text}
                      </div>
                    </div>
                  ))}
                  {assistant.isThinking && (
                    <div className="flex justify-start">
                      <div className="flex gap-1 rounded-xl border border-border/30 bg-surface px-3 py-2">
                        <span
                          className="size-1.5 animate-bounce rounded-full bg-gold/60"
                          style={{ animationDelay: "0ms" }}
                        />
                        <span
                          className="size-1.5 animate-bounce rounded-full bg-gold/60"
                          style={{ animationDelay: "150ms" }}
                        />
                        <span
                          className="size-1.5 animate-bounce rounded-full bg-gold/60"
                          style={{ animationDelay: "300ms" }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Input — routes commands AND carries the real message pipeline */}
            <div className="flex items-center gap-2 border-b border-border/20 px-4 py-3">
              <input
                autoFocus
                value={query}
                onChange={(e) => handleInputChange(e.target.value)}
                onFocus={handleInputFocus}
                onBlur={handleInputBlur}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    submitMessage();
                  }
                }}
                placeholder='Try "remove the background" or "add captions"…'
                className="min-w-0 flex-1 rounded-xl border border-border/30 bg-[oklch(0.12_0.01_265)] px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground/40 focus:border-gold/40"
                aria-label="Describe what you want to do"
              />
              <button
                type="button"
                onClick={submitMessage}
                disabled={assistant.isThinking}
                className="shrink-0 rounded-xl bg-gold/20 px-3 py-2.5 text-[11px] font-bold text-gold transition-colors hover:bg-gold/30 disabled:opacity-40"
                aria-label="Send message to the assistant"
              >
                Send
              </button>
            </div>

            {/* Routes */}
            <div className="max-h-[46vh] overflow-y-auto p-3">
              {suggestions.length === 0 ? (
                <div className="px-2 py-6 text-center">
                  <p className="text-[11px] font-semibold">No matching tool</p>
                  <p className="mx-auto mt-1 max-w-xs text-[10px] leading-relaxed text-muted-foreground">
                    Vorzeliqzy routes commands to real tools — it never simulates results. Try
                    “captions”, “cut”, “background”, “cinematic”, “music quieter”…
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  {suggestions.map((r) => {
                    const locked = r.tier ? !hasAccess(r.tier) : false;
                    const Icon = r.icon;
                    return (
                      <button
                        key={r.label}
                        type="button"
                        onClick={() => openRoute(r)}
                        className="group flex w-full items-center gap-3 rounded-xl border border-transparent px-2.5 py-2 text-left hover:border-border/40 hover:bg-surface active:scale-[0.99]"
                      >
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-raised text-primary">
                          <Icon className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-[12px] font-semibold">{r.label}</span>
                            {locked && (
                              <span className="shrink-0 rounded bg-gold/10 px-1 text-[7px] font-bold uppercase text-gold">
                                {r.tier === "premium_plus" ? "Premium+" : "Premium"}
                              </span>
                            )}
                          </span>
                          <span className="block truncate text-[10px] text-muted-foreground">
                            {r.desc}
                          </span>
                        </span>
                        <ArrowRight className="size-3.5 shrink-0 text-muted-foreground/40 group-hover:text-gold" />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Honest AI availability state */}
              {!ai.configured && (
                <div className="mt-2 rounded-xl border border-amber-500/20 bg-amber-500/[0.05] px-3 py-2.5">
                  <p className="text-[10px] font-bold text-amber-300">
                    Generative AI not connected
                  </p>
                  <p className="mt-0.5 text-[9px] leading-relaxed text-muted-foreground">
                    {AI_UNAVAILABLE_MESSAGE}
                  </p>
                </div>
              )}

              <p className="mt-2 px-2 text-center text-[8px] text-muted-foreground/40">
                Commands open the real tool in {STUDIO_LABEL[studio]}. No simulated outputs.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
