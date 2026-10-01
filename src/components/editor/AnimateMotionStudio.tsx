import { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  Diamond,
  MoveRight,
  Spline,
  Camera,
  Zap,
  Wand2,
  Layers,
  Gauge,
  Sparkles,
  Image,
  Settings2,
  ChevronRight,
  MousePointer2,
} from "lucide-react";
import { useEditor } from "./EditorContext";
import { AnimationTool } from "./AnimationTool";
import { MotionGraphEditor } from "./MotionGraphEditor";
import { BezierKeyframeEditor } from "./BezierKeyframeEditor";
import { MotionPathTool } from "./MotionPathTool";
import { VirtualCameraTool } from "./VirtualCameraTool";
import { MotionPresets } from "./MotionPresets";
import { MotionTrackingTool } from "./MotionTrackingTool";
import { PhotoMotionTool } from "./PhotoMotionTool";
import { SpeedCurveEditor } from "./SpeedCurveEditor";
import { KeyframeEditor } from "./KeyframeEditor";
import { TransformTool } from "./TransformTool";
import { EasingEditor } from "./EasingEditor";

/* ─── Category definition ─── */

interface MotionCategory {
  id: string;
  label: string;
  icon: typeof Diamond;
  tier: "free" | "premium" | "premium_plus";
  component: React.ComponentType<{ onClose: () => void }>;
  description: string;
}

const MOTION_CATEGORIES: MotionCategory[] = [
  // FREE — Core Motion
  {
    id: "keyframes",
    label: "Keyframes",
    icon: Diamond,
    tier: "free",
    component: KeyframeEditor,
    description: "Multi-property keyframe editing",
  },
  {
    id: "animation",
    label: "Animation",
    icon: MoveRight,
    tier: "free",
    component: AnimationTool,
    description: "In, out & combined presets",
  },
  {
    id: "presets",
    label: "Presets",
    icon: Zap,
    tier: "free",
    component: MotionPresets,
    description: "Ready-made motion effects",
  },
  {
    id: "easing",
    label: "Easing",
    icon: Spline,
    tier: "free",
    component: EasingEditor,
    description: "Bézier curve easing control",
  },
  {
    id: "transform",
    label: "Position",
    icon: MoveRight,
    tier: "free",
    component: TransformTool,
    description: "Position, scale, rotation",
  },
  {
    id: "motion-path",
    label: "Motion Path",
    icon: Spline,
    tier: "free",
    component: MotionPathTool,
    description: "Draw custom motion paths",
  },
  // PREMIUM — Professional Motion
  {
    id: "graph-editor",
    label: "Graph Editor",
    icon: Spline,
    tier: "premium",
    component: MotionGraphEditor,
    description: "Bézier curve editor",
  },
  {
    id: "bezier-keyframes",
    label: "Bézier KF",
    icon: Spline,
    tier: "premium",
    component: BezierKeyframeEditor,
    description: "Visual curve editor with handles",
  },
  {
    id: "speed-curve",
    label: "Speed Curve",
    icon: Gauge,
    tier: "premium",
    component: SpeedCurveEditor,
    description: "Speed ramping & time remap",
  },
  {
    id: "camera",
    label: "Camera",
    icon: Camera,
    tier: "premium",
    component: VirtualCameraTool,
    description: "Virtual camera movement",
  },
  {
    id: "motion-tracking",
    label: "Tracking",
    icon: Wand2,
    tier: "premium",
    component: MotionTrackingTool,
    description: "Track objects & faces",
  },
  {
    id: "layer-parenting",
    label: "Layers",
    icon: Layers,
    tier: "premium",
    component: MotionPresets,
    description: "Layer parenting & hierarchy",
  },
  // PREMIUM+ — AI / Next-Gen
  {
    id: "photo-motion",
    label: "Photo Motion",
    icon: Image,
    tier: "premium_plus",
    component: PhotoMotionTool,
    description: "Turn photos into motion",
  },
  {
    id: "ai-animation",
    label: "AI Animation",
    icon: Sparkles,
    tier: "premium_plus",
    component: AIBoundaryPanel,
    description: "AI-generated animations",
  },
  {
    id: "ai-camera",
    label: "AI Camera",
    icon: Sparkles,
    tier: "premium_plus",
    component: AICameraBoundaryPanel,
    description: "Intelligent auto-framing",
  },
  {
    id: "ai-storyboard",
    label: "AI Storyboard",
    icon: Sparkles,
    tier: "premium_plus",
    component: AIStoryboardBoundaryPanel,
    description: "Text → animated scenes",
  },
];

/* ─── Premium+ AI Architecture Boundary Panels ───
 * These panels clearly describe what AI features require
 * a real backend/provider and do NOT fake any functionality. */

function AIBoundaryPanel({ onClose }: { onClose: () => void }) {
  return (
    <div className="pb-6 px-4">
      <div className="rounded-xl border border-gold/20 bg-gold/[0.03] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-gold" />
          <span className="text-[11px] font-bold text-foreground/80">AI Animation Engine</span>
        </div>
        <p className="text-[9px] text-muted-foreground/50 leading-relaxed">
          This feature requires a backend AI provider to generate animations from text prompts,
          analyze scene content, and produce motion paths.
        </p>
        <div className="space-y-1.5">
          <p className="text-[8px] font-bold tracking-[0.12em] uppercase text-foreground/40">Required Capabilities</p>
          {[
            "Photo → animated scene generation",
            "AI subject animation from text prompts",
            "AI-generated motion paths from description",
            "Scene-aware camera movement planning",
          ].map((feat) => (
            <div key={feat} className="flex items-center gap-1.5">
              <div className="size-1 rounded-full bg-gold/40" />
              <span className="text-[8px] text-foreground/50">{feat}</span>
            </div>
          ))}
        </div>
        <div className="rounded-lg border border-gold/15 bg-[oklch(0.12_0.01_265)] p-3">
          <p className="text-[8px] text-gold/60 font-medium">Architecture Status</p>
          <p className="text-[8px] text-muted-foreground/40 mt-1">
            Ready for integration. Requires: RunwayML, Stability AI, or custom diffusion pipeline.
            Set <code className="text-gold/50">VITE_AI_ANIMATION_URL</code> environment variable.
          </p>
        </div>
      </div>
    </div>
  );
}

function AICameraBoundaryPanel({ onClose }: { onClose: () => void }) {
  return (
    <div className="pb-6 px-4">
      <div className="rounded-xl border border-gold/20 bg-gold/[0.03] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Camera className="size-4 text-gold" />
          <span className="text-[11px] font-bold text-foreground/80">AI Camera Intelligence</span>
        </div>
        <p className="text-[9px] text-muted-foreground/50 leading-relaxed">
          Subject-aware camera framing requires real-time object detection and scene composition analysis.
        </p>
        <div className="space-y-1.5">
          <p className="text-[8px] font-bold tracking-[0.12em] uppercase text-foreground/40">Required Capabilities</p>
          {[
            "Real-time subject detection (person/object/face)",
            "Rule-of-thirds composition scoring",
            "Cinematic shot type classification",
            "Automatic pan/zoom keyframe generation",
          ].map((feat) => (
            <div key={feat} className="flex items-center gap-1.5">
              <div className="size-1 rounded-full bg-gold/40" />
              <span className="text-[8px] text-foreground/50">{feat}</span>
            </div>
          ))}
        </div>
        <div className="rounded-lg border border-gold/15 bg-[oklch(0.12_0.01_265)] p-3">
          <p className="text-[8px] text-gold/60 font-medium">Architecture Status</p>
          <p className="text-[8px] text-muted-foreground/40 mt-1">
            Ready for integration. Requires: MediaPipe Vision + custom composition model.
            The existing VirtualCameraTool provides manual alternatives.
          </p>
        </div>
      </div>
    </div>
  );
}

function AIStoryboardBoundaryPanel({ onClose }: { onClose: () => void }) {
  return (
    <div className="pb-6 px-4">
      <div className="rounded-xl border border-gold/20 bg-gold/[0.03] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="size-4 text-gold" />
          <span className="text-[11px] font-bold text-foreground/80">AI Storyboard Generator</span>
        </div>
        <p className="text-[9px] text-muted-foreground/50 leading-relaxed">
          Converting text descriptions into structured animated scenes requires an LLM for narrative
          decomposition and a diffusion model for scene generation.
        </p>
        <div className="space-y-1.5">
          <p className="text-[8px] font-bold tracking-[0.12em] uppercase text-foreground/40">Required Capabilities</p>
          {[
            "Text → scene breakdown (shot list, timing, mood)",
            "Scene description → keyframe generation",
            "AI-generated scene thumbnails",
            "Timeline auto-population from storyboard",
          ].map((feat) => (
            <div key={feat} className="flex items-center gap-1.5">
              <div className="size-1 rounded-full bg-gold/40" />
              <span className="text-[8px] text-foreground/50">{feat}</span>
            </div>
          ))}
        </div>
        <div className="rounded-lg border border-gold/15 bg-[oklch(0.12_0.01_265)] p-3">
          <p className="text-[8px] text-gold/60 font-medium">Architecture Status</p>
          <p className="text-[8px] text-muted-foreground/40 mt-1">
            Ready for integration. Requires: GPT-4 / Claude API + DALL-E / Flux for scene images.
            The existing AnimationTool + MotionPresets can apply generated keyframes.
          </p>
        </div>
      </div>
    </div>
  );
}

export function AnimateMotionStudio({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip } = useEditor();
  const clip = getSelectedClip();
  const scrollRef = useRef<HTMLDivElement>(null);

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const activeCategory = MOTION_CATEGORIES.find((c) => c.id === selectedCategory);
  const ActiveComponent = activeCategory?.component;

  // Scroll selected category into view
  useEffect(() => {
    if (selectedCategory && scrollRef.current) {
      const el = scrollRef.current.querySelector(`[data-cat="${selectedCategory}"]`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      }
    }
  }, [selectedCategory]);

  if (!clip) {
    return (
      <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
        <Diamond className="size-8 text-foreground/15 mb-2" />
        <p className="text-[10px] font-bold text-foreground/40">Select a clip to start animating</p>
        <p className="text-[8px] text-muted-foreground/30 mt-1">Tap any clip on the timeline</p>
      </div>
    );
  }

  // Active tool view
  if (ActiveComponent) {
    return (
      <div className="flex flex-col overflow-hidden">
        {/* Active tool header */}
        <div className="flex items-center gap-2 px-3 py-2 border-b border-border/15">
          <button
            type="button"
            onClick={() => setSelectedCategory(null)}
            className="flex items-center gap-1 rounded-lg border border-border/20 bg-[oklch(0.12_0.01_265)] px-2 py-1 text-[9px] font-bold text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all"
          >
            <ArrowLeft className="size-3" />
            Back
          </button>
          <activeCategory.icon className="size-3.5 text-gold" />
          <span className="text-[10px] font-bold text-foreground/70">{activeCategory.label}</span>
          <span className="text-[8px] text-muted-foreground/35">{activeCategory.description}</span>
        </div>

        {/* Tool content */}
        <div className="overflow-y-auto max-h-[55vh]">
          <ActiveComponent onClose={() => setSelectedCategory(null)} />
        </div>

        {/* Bottom category quick-switch */}
        <div
          ref={scrollRef}
          className="flex gap-1 overflow-x-auto px-3 py-1.5 border-t border-border/15 bg-[oklch(0.11_0.015_265)]"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {MOTION_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isActive = cat.id === selectedCategory;
            return (
              <button
                key={cat.id}
                type="button"
                data-cat={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex flex-col items-center shrink-0 rounded-lg border px-2 py-1.5 min-w-[52px] transition-all active:scale-95 ${
                  isActive
                    ? "border-gold/30 bg-gold/10"
                    : "border-border/10 hover:border-border/20"
                }`}
              >
                <Icon className={`size-3.5 ${isActive ? "text-gold" : "text-foreground/30"}`} />
                <span className={`text-[7px] font-bold mt-0.5 ${isActive ? "text-gold" : "text-foreground/40"}`}>
                  {cat.label}
                </span>
                {cat.tier !== "free" && (
                  <span className="text-[5px] text-gold/40 uppercase">
                    {cat.tier === "premium" ? "PRO" : "PRO+"}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Category browser view
  return (
    <div className="flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 pt-3 pb-2">
        <Diamond className="size-4 text-gold" />
        <span className="text-[11px] font-bold text-foreground/70">Animate / Motion Studio</span>
        <div className="flex-1" />
        <span className="text-[8px] text-muted-foreground/35">
          {MOTION_CATEGORIES.length} tools
        </span>
      </div>

      {/* Category grid */}
      <div
        ref={scrollRef}
        className="overflow-y-auto max-h-[55vh] px-3 pb-2"
      >
        {/* FREE Section */}
        <p className="text-[8px] font-bold tracking-[0.15em] uppercase text-foreground/30 mb-1.5 mt-1">Free — Core Motion</p>
        <div className="grid grid-cols-3 gap-1.5 mb-3">
          {MOTION_CATEGORIES.filter((c) => c.tier === "free").map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className="flex flex-col items-center rounded-xl border border-border/15 p-2.5 hover:border-gold/20 hover:bg-gold/[0.03] transition-all active:scale-95"
              >
                <Icon className="size-4 text-gold/60 mb-1" />
                <span className="text-[9px] font-bold text-foreground/60">{cat.label}</span>
                <span className="text-[7px] text-muted-foreground/35 mt-0.5 text-center leading-tight">{cat.description}</span>
              </button>
            );
          })}
        </div>

        {/* PREMIUM Section */}
        <p className="text-[8px] font-bold tracking-[0.15em] uppercase text-gold/40 mb-1.5">Premium — Professional</p>
        <div className="grid grid-cols-3 gap-1.5 mb-3">
          {MOTION_CATEGORIES.filter((c) => c.tier === "premium").map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className="flex flex-col items-center rounded-xl border border-gold/10 p-2.5 hover:border-gold/25 hover:bg-gold/[0.05] transition-all active:scale-95"
              >
                <Icon className="size-4 text-gold/50 mb-1" />
                <span className="text-[9px] font-bold text-foreground/60">{cat.label}</span>
                <span className="text-[7px] text-muted-foreground/35 mt-0.5 text-center leading-tight">{cat.description}</span>
                <span className="text-[6px] text-gold/40 mt-0.5 uppercase">PRO</span>
              </button>
            );
          })}
        </div>

        {/* PREMIUM+ Section */}
        <p className="text-[8px] font-bold tracking-[0.15em] uppercase text-gold/30 mb-1.5">Premium+ — AI / Next-Gen</p>
        <div className="grid grid-cols-2 gap-1.5 mb-3">
          {MOTION_CATEGORIES.filter((c) => c.tier === "premium_plus").map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className="flex flex-col items-center rounded-xl border border-gold/10 p-2.5 hover:border-gold/25 hover:bg-gold/[0.05] transition-all active:scale-95"
              >
                <div className="flex items-center gap-1">
                  <Icon className="size-4 text-gold/40" />
                  <Sparkles className="size-2.5 text-gold/30" />
                </div>
                <span className="text-[9px] font-bold text-foreground/60 mt-1">{cat.label}</span>
                <span className="text-[7px] text-muted-foreground/35 mt-0.5 text-center leading-tight">{cat.description}</span>
                <span className="text-[6px] text-gold/30 mt-0.5 uppercase">PRO+</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom scrollable category bar */}
      <div
        className="flex gap-1 overflow-x-auto px-3 py-1.5 border-t border-border/15 bg-[oklch(0.11_0.015_265)]"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {MOTION_CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className="flex flex-col items-center shrink-0 rounded-lg border border-border/10 px-2 py-1.5 min-w-[52px] hover:border-gold/20 transition-all active:scale-95"
            >
              <Icon className="size-3.5 text-foreground/25" />
              <span className="text-[7px] font-bold text-foreground/35 mt-0.5">{cat.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
