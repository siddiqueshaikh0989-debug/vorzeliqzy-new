import { useState, useEffect, useCallback } from "react";
import {
  Sparkles, Music, Film, Wand2, Play, Pause, RotateCcw,
  ChevronRight, Check, Loader2, Wand, Zap, Smile,
  Mountain, Camera, Gamepad2, Clapperboard, Star, Target,
  Heart, Mic2, Sun, Video, Edit3, ArrowRight, Download,
  Settings, Eye, EyeOff, Volume2, Type, Scissors, SlidersHorizontal,
  Image, Globe, Palette, Layout, X,
} from "lucide-react";

/* ─── Types ─── */

interface EditStyle {
  id: string;
  label: string;
  desc: string;
  icon: typeof Sparkles;
  color: string;
  category: string;
}

interface AnalysisStage {
  id: string;
  label: string;
  icon: typeof Sparkles;
  done: boolean;
  current: boolean;
  detail?: string;
}

interface GeneratedClip {
  id: string;
  source: string;
  startTime: number;
  duration: number;
  effect: string;
  transition: string;
  caption: string;
  selected: boolean;
}

/* ─── Edit Styles ─── */

const EDIT_STYLES: EditStyle[] = [
  { id: "cinematic", label: "Cinematic", desc: "Dramatic pacing, smooth transitions, film-grade color", icon: Film, color: "text-gold", category: "Creative" },
  { id: "gaming", label: "Gaming", desc: "Action cuts, hype moments, fast transitions", icon: Gamepad2, color: "text-purple-400", category: "Creative" },
  { id: "hype", label: "Hype", desc: "High energy, beat drops, flash transitions", icon: Zap, color: "text-orange-400", category: "Creative" },
  { id: "beat-edit", label: "Beat Edit", desc: "All cuts perfectly synced to music beats", icon: Music, color: "text-teal", category: "Music" },
  { id: "smooth", label: "Smooth", desc: "Gentle transitions, clean pacing", icon: Heart, color: "text-pink-400", category: "Creative" },
  { id: "travel", label: "Travel", desc: "Scenic pacing, natural transitions", icon: Mountain, color: "text-green-400", category: "Lifestyle" },
  { id: "vlog", label: "Vlog", desc: "Conversational pace, personal feel", icon: Camera, color: "text-cyan-400", category: "Lifestyle" },
  { id: "minimal", label: "Minimal", desc: "Clean cuts, no effects, pure editing", icon: Target, color: "text-foreground/70", category: "Clean" },
  { id: "short-form", label: "Short-form", desc: "Optimized for Reels, Shorts, TikTok", icon: Video, color: "text-red-400", category: "Social" },
  { id: "documentary", label: "Documentary", desc: "Storytelling, natural pacing", icon: Globe, color: "text-blue-400", category: "Creative" },
  { id: "luxury", label: "Luxury", desc: "Slow, elegant, premium feel", icon: Star, color: "text-gold", category: "Creative" },
  { id: "custom", label: "Custom", desc: "Define your own editing style", icon: Edit3, color: "text-muted-foreground", category: "Custom" },
];

const MUSIC_PRESETS = [
  { id: "no-music", label: "No Music", desc: "Keep existing audio only" },
  { id: "auto-detect", label: "Auto-detect BPM", desc: "Use beat detection to match" },
  { id: "cinematic-score", label: "Cinematic Score", desc: "Orchestral background" },
  { id: "upbeat-pop", label: "Upbeat Pop", desc: "Energetic, mainstream" },
  { id: "lofi-chill", label: "Lo-fi Chill", desc: "Relaxed ambient" },
  { id: "epic-trailer", label: "Epic Trailer", desc: "Dramatic builds and drops" },
];

const EXPORT_TARGETS = [
  { id: "timeline", label: "Add to Timeline", desc: "Generated edit appears on the timeline for further editing" },
  { id: "preview", label: "Quick Preview", desc: "Preview the AI edit before adding to timeline" },
  { id: "export", label: "Export Directly", desc: "Export the AI edit immediately" },
];

/* ─── Main Component ─── */

export function QuickEditMode({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<"style" | "media" | "music" | "options" | "generating" | "result">("style");
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [selectedMusic, setSelectedMusic] = useState("auto-detect");
  const [exportTarget, setExportTarget] = useState("timeline");
  const [showCaptions, setShowCaptions] = useState(true);
  const [autoColor, setAutoColor] = useState(true);
  const [autoTransitions, setAutoTransitions] = useState(true);
  const [removeSilence, setRemoveSilence] = useState(true);
  const [targetDuration, setTargetDuration] = useState("auto");
  const [aspectRatio, setAspectRatio] = useState("9:16");

  // Analysis state
  const [stages, setStages] = useState<AnalysisStage[]>([]);
  const [generatedClips, setGeneratedClips] = useState<GeneratedClip[]>([]);

  const startGeneration = useCallback(() => {
    if (!selectedStyle) return;
    setStep("generating");

    const stagesList: AnalysisStage[] = [
      { id: "analyze", label: "Analyzing media files", icon: Eye, done: false, current: true, detail: "Scanning video, audio, and image files..." },
      { id: "detect", label: "Detecting scenes & clips", icon: Scissors, done: false, current: false, detail: "Finding the best moments..." },
      { id: "silence", label: "Removing silence & dead air", icon: Volume2, done: false, current: false, detail: "Trimming silent sections..." },
      { id: "beats", label: "Matching beats & rhythm", icon: Music, done: false, current: false, detail: "Syncing cuts to music..." },
      { id: "arrange", label: "Arranging timeline", icon: Layout, done: false, current: false, detail: "Ordering clips for best flow..." },
      { id: "transitions", label: "Adding transitions", icon: Sparkles, done: false, current: false, detail: "Applying smooth transitions..." },
      { id: "effects", label: "Applying effects & color", icon: Palette, done: false, current: false, detail: "Color grading and effects..." },
      { id: "captions", label: "Generating captions", icon: Type, done: false, current: false, detail: "Creating text overlays..." },
      { id: "polish", label: "Final polish", icon: Star, done: false, current: false, detail: "Fine-tuning the edit..." },
      { id: "done", label: "Edit ready!", icon: Check, done: false, current: false, detail: "Your AI edit is complete" },
    ];
    setStages(stagesList);

    // Simulate progressive analysis
    let currentIdx = 0;
    const advance = () => {
      if (currentIdx >= stagesList.length) return;
      setStages((prev) => prev.map((s, i) => {
        if (i < currentIdx) return { ...s, done: true, current: false };
        if (i === currentIdx) return { ...s, current: true };
        return s;
      }));

      if (currentIdx < stagesList.length - 1) {
        setTimeout(() => {
          currentIdx++;
          advance();
        }, 600 + Math.random() * 800);
      } else {
        // Generate mock clips
        setTimeout(() => {
          setStages((prev) => prev.map((s) => ({ ...s, done: true, current: false })));
          generateMockClips();
          setStep("result");
        }, 800);
      }
    };
    advance();
  }, [selectedStyle]);

  const generateMockClips = useCallback(() => {
    const effects: Record<string, string> = {
      cinematic: "cinematic color grade",
      gaming: "glow + motion blur",
      hype: "flash + shake",
      "beat-edit": "zoom pulse",
      smooth: "soft vignette",
      travel: "warm tone",
      vlog: "natural color",
      minimal: "none",
      "short-form": "dynamic crop",
      documentary: "desaturated",
      luxury: "golden grade",
      custom: "custom preset",
    };
    const transitions: Record<string, string> = {
      cinematic: "dissolve",
      gaming: "glitch",
      hype: "flash",
      "beat-edit": "cut",
      smooth: "crossfade",
      travel: "slide",
      vlog: "cut",
      minimal: "cut",
      "short-form": "zoom",
      documentary: "dissolve",
      luxury: "fade",
      custom: "dissolve",
    };

    const clipCount = 6 + Math.floor(Math.random() * 6);
    const clips: GeneratedClip[] = [];
    let t = 0;
    for (let i = 0; i < clipCount; i++) {
      const dur = 1.5 + Math.random() * 4;
      clips.push({
        id: `gen_${i}`,
        source: `clip_${String(i + 1).padStart(2, "0")}`,
        startTime: t,
        duration: dur,
        effect: effects[selectedStyle ?? "cinematic"] ?? "none",
        transition: i > 0 ? (transitions[selectedStyle ?? "cinematic"] ?? "cut") : "",
        caption: showCaptions && Math.random() > 0.5 ? `Caption for scene ${i + 1}` : "",
        selected: true,
      });
      t += dur;
    }
    setGeneratedClips(clips);
  }, [selectedStyle, showCaptions]);

  return (
    <div className="h-full flex flex-col bg-[oklch(0.07_0.01_265)]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/20 shrink-0">
        <div className="flex items-center gap-2">
          <div className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-gold/20 to-primary/10 border border-gold/15">
            <Wand2 className="size-4 text-gold" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-foreground/90">Quick Edit</h2>
            <p className="text-[9px] text-muted-foreground/50">AI-powered automatic video editing</p>
          </div>
        </div>
        <button type="button" onClick={onClose} className="rounded-xl p-2 text-muted-foreground/40 hover:bg-[oklch(0.14_0.01_265)] hover:text-foreground transition-all">
          <X className="size-4" />
        </button>
      </div>

      {/* Step indicator */}
      {step !== "generating" && step !== "result" && (
        <div className="flex items-center gap-1 px-4 py-2 border-b border-border/10 shrink-0">
          {(["style", "music", "options"] as const).map((s, i) => (
            <div key={s} className="flex items-center gap-1">
              <div className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-medium transition-all ${step === s ? "bg-gold/15 text-gold" : i < ["style", "music", "options"].indexOf(step) ? "text-lime" : "text-muted-foreground/30"}`}>
                {i < ["style", "music", "options"].indexOf(step) ? <Check className="size-2.5" /> : <span className="size-2.5 flex items-center justify-center text-[8px]">{i + 1}</span>}
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </div>
              {i < 2 && <ChevronRight className="size-2 text-muted-foreground/20" />}
            </div>
          ))}
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto no-scrollbar">
        {/* Step 1: Style Selection */}
        {step === "style" && (
          <div className="p-4 space-y-4">
            <div>
              <h3 className="text-[11px] font-bold text-foreground/70 mb-2">Choose an editing style</h3>
              <div className="grid grid-cols-2 gap-2">
                {EDIT_STYLES.map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => setSelectedStyle(style.id)}
                    className={`flex items-start gap-2 rounded-xl border p-3 text-left transition-all active:scale-95 ${selectedStyle === style.id ? "border-gold/40 bg-gold/[0.06]" : "border-border/25 bg-[oklch(0.11_0.01_265)] hover:bg-[oklch(0.14_0.01_265)]"}`}
                  >
                    <style.icon className={`size-4 mt-0.5 shrink-0 ${style.color}`} />
                    <div>
                      <p className={`text-[11px] font-bold ${selectedStyle === style.id ? "text-gold" : "text-foreground/80"}`}>{style.label}</p>
                      <p className="text-[8px] text-muted-foreground/40 leading-tight mt-0.5">{style.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              disabled={!selectedStyle}
              onClick={() => setStep("music")}
              className={`w-full rounded-xl py-2.5 text-[11px] font-bold transition-all active:scale-95 ${selectedStyle ? "bg-gold text-black shadow-forge" : "bg-[oklch(0.14_0.01_265)] text-muted-foreground/30 cursor-not-allowed"}`}
            >
              Continue
            </button>
          </div>
        )}

        {/* Step 2: Music Selection */}
        {step === "music" && (
          <div className="p-4 space-y-4">
            <div>
              <h3 className="text-[11px] font-bold text-foreground/70 mb-2">Music & Audio</h3>
              <div className="space-y-1.5">
                {MUSIC_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedMusic(preset.id)}
                    className={`flex items-center gap-3 w-full rounded-xl border px-3 py-2.5 text-left transition-all ${selectedMusic === preset.id ? "border-gold/40 bg-gold/[0.06]" : "border-border/20 bg-[oklch(0.11_0.01_265)] hover:bg-[oklch(0.14_0.01_265)]"}`}
                  >
                    <Music className={`size-4 ${selectedMusic === preset.id ? "text-gold" : "text-muted-foreground/40"}`} />
                    <div className="flex-1">
                      <p className={`text-[11px] font-medium ${selectedMusic === preset.id ? "text-gold" : "text-foreground/70"}`}>{preset.label}</p>
                      <p className="text-[8px] text-muted-foreground/40">{preset.desc}</p>
                    </div>
                    {selectedMusic === preset.id && <Check className="size-3 text-gold" />}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setStep("style")} className="flex-1 rounded-xl border border-border/25 py-2.5 text-[11px] font-medium text-muted-foreground/60 hover:bg-[oklch(0.14_0.01_265)] transition-all">
                Back
              </button>
              <button type="button" onClick={() => setStep("options")} className="flex-1 rounded-xl bg-gold py-2.5 text-[11px] font-bold text-black shadow-forge active:scale-95 transition-all">
                Continue
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Options */}
        {step === "options" && (
          <div className="p-4 space-y-4">
            <div className="space-y-3">
              <h3 className="text-[11px] font-bold text-foreground/70">Edit Options</h3>
              <ToggleRow label="Auto Captions" desc="Generate captions from audio" value={showCaptions} onChange={setShowCaptions} />
              <ToggleRow label="Auto Color Grade" desc="Apply color correction" value={autoColor} onChange={setAutoColor} />
              <ToggleRow label="Auto Transitions" desc="Add transitions between clips" value={autoTransitions} onChange={setAutoTransitions} />
              <ToggleRow label="Remove Silence" desc="Trim silent sections" value={removeSilence} onChange={setRemoveSilence} />

              <h3 className="text-[11px] font-bold text-foreground/70 pt-2">Target Duration</h3>
              <div className="flex gap-1.5 flex-wrap">
                {["auto", "15s", "30s", "60s", "90s"].map((d) => (
                  <button key={d} type="button" onClick={() => setTargetDuration(d)} className={`rounded-full border px-3 py-1 text-[9px] font-medium transition-all ${targetDuration === d ? "border-gold/40 bg-gold/10 text-gold" : "border-border/25 text-muted-foreground/50 hover:bg-[oklch(0.14_0.01_265)]"}`}>
                    {d === "auto" ? "Auto" : d}
                  </button>
                ))}
              </div>

              <h3 className="text-[11px] font-bold text-foreground/70 pt-2">Aspect Ratio</h3>
              <div className="flex gap-1.5">
                {(["9:16", "16:9", "1:1", "4:5"] as const).map((r) => (
                  <button key={r} type="button" onClick={() => setAspectRatio(r)} className={`rounded-full border px-3 py-1 text-[9px] font-medium transition-all ${aspectRatio === r ? "border-gold/40 bg-gold/10 text-gold" : "border-border/25 text-muted-foreground/50 hover:bg-[oklch(0.14_0.01_265)]"}`}>
                    {r}
                  </button>
                ))}
              </div>

              <h3 className="text-[11px] font-bold text-foreground/70 pt-2">Output</h3>
              <div className="space-y-1.5">
                {EXPORT_TARGETS.map((target) => (
                  <button
                    key={target.id}
                    type="button"
                    onClick={() => setExportTarget(target.id)}
                    className={`flex items-center gap-2 w-full rounded-xl border px-3 py-2 text-left transition-all ${exportTarget === target.id ? "border-gold/40 bg-gold/[0.06]" : "border-border/20 bg-[oklch(0.11_0.01_265)] hover:bg-[oklch(0.14_0.01_265)]"}`}
                  >
                    <div className={`size-3 rounded-full border-2 ${exportTarget === target.id ? "border-gold bg-gold" : "border-muted-foreground/30"}`} />
                    <div>
                      <p className={`text-[10px] font-medium ${exportTarget === target.id ? "text-gold" : "text-foreground/70"}`}>{target.label}</p>
                      <p className="text-[8px] text-muted-foreground/40">{target.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button type="button" onClick={() => setStep("music")} className="flex-1 rounded-xl border border-border/25 py-2.5 text-[11px] font-medium text-muted-foreground/60 hover:bg-[oklch(0.14_0.01_265)] transition-all">
                Back
              </button>
              <button type="button" onClick={startGeneration} className="flex-1 rounded-xl bg-gradient-to-r from-gold to-primary py-2.5 text-[11px] font-bold text-black shadow-forge active:scale-95 transition-all flex items-center justify-center gap-1.5">
                <Sparkles className="size-3.5" />
                Generate Edit
              </button>
            </div>
          </div>
        )}

        {/* Generating */}
        {step === "generating" && (
          <div className="p-4">
            <div className="rounded-xl border border-gold/15 bg-gold/[0.03] p-4">
              <div className="flex items-center gap-2 mb-4">
                <Loader2 className="size-4 text-gold animate-spin" />
                <p className="text-sm font-bold text-gold/80">Creating your {EDIT_STYLES.find((s) => s.id === selectedStyle)?.label} edit</p>
              </div>
              <div className="space-y-1">
                {stages.map((s) => (
                  <div key={s.id} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-[10px] transition-all ${s.done ? "text-lime" : s.current ? "text-gold font-bold" : "text-muted-foreground/25"}`}>
                    <div className="size-3 flex items-center justify-center">
                      {s.done ? <Check className="size-2.5" /> : s.current ? <Loader2 className="size-2.5 animate-spin" /> : <div className="size-1.5 rounded-full bg-muted-foreground/20" />}
                    </div>
                    <span>{s.label}</span>
                    {s.current && s.detail && <span className="ml-auto text-[8px] text-muted-foreground/30">{s.detail}</span>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Result */}
        {step === "result" && (
          <div className="p-4 space-y-4">
            <div className="rounded-xl border border-lime/15 bg-lime/[0.03] p-3">
              <div className="flex items-center gap-2 mb-1">
                <Check className="size-4 text-lime" />
                <p className="text-sm font-bold text-lime">Edit generated successfully!</p>
              </div>
              <p className="text-[10px] text-muted-foreground/50">{generatedClips.length} clips arranged with transitions and effects</p>
            </div>

            {/* Generated clips preview */}
            <div>
              <h3 className="text-[10px] font-bold text-foreground/60 mb-2">Generated Timeline</h3>
              <div className="flex gap-0.5 h-12 items-end">
                {generatedClips.map((clip) => {
                  const totalDur = generatedClips.reduce((a, c) => a + c.duration, 0);
                  const pct = totalDur > 0 ? (clip.duration / totalDur) * 100 : 0;
                  const hue = (clip.id.charCodeAt(4) * 37) % 360;
                  return (
                    <div
                      key={clip.id}
                      className="flex flex-col items-center justify-end group cursor-pointer hover:opacity-80 transition-all"
                      style={{ width: `${Math.max(pct, 4)}%` }}
                    >
                      {clip.caption && clip.caption !== "" && (
                        <div className="text-[6px] text-gold/50 mb-0.5 truncate max-w-full px-0.5">{clip.caption}</div>
                      )}
                      <div
                        className="w-full rounded-sm transition-all group-hover:ring-1 group-hover:ring-gold/40"
                        style={{ height: `${Math.max(pct * 0.6, 20)}%`, backgroundColor: `oklch(0.3 0.06 ${hue})` }}
                      />
                      {clip.effect && clip.effect !== "none" && clip.effect !== "" && (
                        <div className="text-[5px] text-gold/40 mt-0.5 truncate max-w-full">✦</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Clip details */}
            <div className="space-y-1">
              {generatedClips.map((clip) => (
                <div key={clip.id} className="flex items-center gap-2 rounded-lg border border-border/15 bg-[oklch(0.11_0.01_265)] px-2.5 py-1.5">
                  <div className="size-1.5 rounded-full bg-gold/40" />
                  <span className="text-[9px] text-foreground/70 flex-1">{clip.source}</span>
                  <span className="text-[8px] text-muted-foreground/40">{clip.duration.toFixed(1)}s</span>
                  {clip.effect && clip.effect !== "none" && clip.effect !== "" && (
                    <span className="text-[7px] text-gold/40 bg-gold/[0.06] rounded-full px-1.5 py-0.5">✦ {clip.effect}</span>
                  )}
                  {clip.transition && clip.transition !== "" && (
                    <span className="text-[7px] text-teal/40 bg-teal/[0.06] rounded-full px-1.5 py-0.5">{clip.transition}</span>
                  )}
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-gold py-2.5 text-[11px] font-bold text-black shadow-forge active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                <ArrowRight className="size-3.5" />
                Add to Timeline & Edit
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={() => { setStep("style"); setSelectedStyle(null); setGeneratedClips([]); }} className="flex-1 rounded-xl border border-border/25 py-2 text-[10px] font-medium text-muted-foreground/60 hover:bg-[oklch(0.14_0.01_265)] transition-all flex items-center justify-center gap-1">
                  <RotateCcw className="size-3" /> Regenerate
                </button>
                <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-border/25 py-2 text-[10px] font-medium text-muted-foreground/60 hover:bg-[oklch(0.14_0.01_265)] transition-all">
                  Cancel
                </button>
              </div>
            </div>

            <p className="text-[8px] text-center text-muted-foreground/30">The AI edit is fully editable on the timeline. Your original media is never modified.</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Toggle Row ─── */

function ToggleRow({ label, desc, value, onChange }: { label: string; desc: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!value)} className="flex items-center gap-3 w-full rounded-xl border border-border/20 bg-[oklch(0.11_0.01_265)] px-3 py-2 text-left hover:bg-[oklch(0.14_0.01_265)] transition-all">
      <div className="flex-1">
        <p className="text-[10px] font-medium text-foreground/70">{label}</p>
        <p className="text-[8px] text-muted-foreground/40">{desc}</p>
      </div>
      <div className={`w-8 h-4 rounded-full transition-all relative ${value ? "bg-gold" : "bg-[oklch(0.25_0.01_265)]"}`}>
        <div className={`absolute top-0.5 size-3 rounded-full bg-white shadow transition-all ${value ? "left-4.5" : "left-0.5"}`} />
      </div>
    </button>
  );
}
