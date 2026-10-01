import { useState, useEffect } from "react";
import { Sparkles, Play, Pause, Film, Zap, Music, Scissors, Wand2, ChevronDown, ChevronRight, Check } from "lucide-react";

type CreateMode = "montage" | "highlight" | "scene" | "auto-edit";

interface CreateModeOption { id: CreateMode; label: string; desc: string; icon: typeof Sparkles; color: string; steps: string[]; }

const CREATE_MODES: CreateModeOption[] = [
  { id: "montage", label: "Auto Montage", desc: "Detect best moments and create a montage", icon: Film, color: "text-gold", steps: ["Scanning media", "Detecting scenes", "Scoring moments", "Arranging clips", "Adding transitions", "Syncing music", "Final polish"] },
  { id: "highlight", label: "Highlight Reel", desc: "Extract the best moments automatically", icon: Zap, color: "text-lime", steps: ["Analyzing footage", "Detecting highlights", "Scoring energy", "Selecting clips", "Arranging timeline", "Adding effects", "Ready"] },
  { id: "scene", label: "Scene Detection", desc: "Split footage into organized scenes", icon: Scissors, color: "text-cyan-400", steps: ["Detecting scene changes", "Grouping clips", "Labeling scenes", "Creating markers", "Organizing timeline"] },
  { id: "auto-edit", label: "Smart Auto-Edit", desc: "AI-powered complete edit creation", icon: Wand2, color: "text-purple-400", steps: ["Understanding project", "Selecting best clips", "Determining pacing", "Adding transitions", "Syncing music", "Applying effects", "Color grading", "Final render", "Done!"] },
];

export function QuickCreateMode({ onClose }: { onClose: () => void }) {
  const [selectedMode, setSelectedMode] = useState<CreateMode | null>(null);
  const [processing, setProcessing] = useState(false);
  const [stage, setStage] = useState(0);
  const [complete, setComplete] = useState(false);

  // Create settings
  const [transitionStyle, setTransitionStyle] = useState("auto");
  const [musicMatch, setMusicMatch] = useState(true);
  const [includeEffects, setIncludeEffects] = useState(true);
  const [targetDuration, setTargetDuration] = useState("30s");

  const currentMode = CREATE_MODES.find((m) => m.id === selectedMode);

  useEffect(() => {
    if (!processing || !currentMode) return;
    if (stage >= currentMode.steps.length - 1) {
      const done = setTimeout(() => { setComplete(true); setProcessing(false); }, 800);
      return () => clearTimeout(done);
    }
    const id = setTimeout(() => setStage((s) => s + 1), 600 + Math.random() * 800);
    return () => clearTimeout(id);
  }, [processing, stage, currentMode]);

  const startProcessing = (mode: CreateMode) => {
    setSelectedMode(mode);
    setProcessing(true);
    setStage(0);
    setComplete(false);
  };

  const reset = () => {
    setSelectedMode(null);
    setProcessing(false);
    setStage(0);
    setComplete(false);
  };

  if (complete && currentMode) {
    return (
      <div className="flex flex-col items-center justify-center py-8 px-4">
        <div className="size-16 rounded-full bg-lime/10 border border-lime/20 grid place-items-center mb-4">
          <Check className="size-8 text-lime" />
        </div>
        <h3 className="font-display text-lg font-bold text-foreground/85">{currentMode.label} Complete</h3>
        <p className="text-[11px] text-muted-foreground/50 mt-1 text-center max-w-xs">Your edit has been created. Review and customize the result in the timeline.</p>
        <div className="flex gap-2 mt-4">
          <button type="button" onClick={onClose}
            className="rounded-xl bg-gold/15 border border-gold/20 px-5 py-2 text-[11px] font-bold text-gold hover:bg-gold/25 active:scale-95 transition-all">
            <Play className="size-3 inline mr-1.5" />View in Timeline
          </button>
          <button type="button" onClick={reset}
            className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-4 py-2 text-[11px] text-muted-foreground/60 hover:bg-[oklch(0.15_0.01_265)] transition-all">
            Create Another
          </button>
        </div>
      </div>
    );
  }

  if (processing && currentMode) {
    return (
      <div className="px-4 py-6">
        <div className="flex items-center gap-3 mb-4">
          <div className={`size-10 rounded-xl bg-gradient-to-br from-gold/20 to-primary/10 border border-gold/15 grid place-items-center`}>
            <currentMode.icon className={`size-5 ${currentMode.color}`} />
          </div>
          <div>
            <h3 className="font-display text-sm font-bold">{currentMode.label}</h3>
            <p className="text-[10px] text-muted-foreground/50">Creating your edit...</p>
          </div>
        </div>
        <div className="space-y-1.5">
          {currentMode.steps.map((step, i) => (
            <div key={step} className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-[11px] transition-all ${i < stage ? "bg-lime/5 border border-lime/10" : i === stage ? "bg-gold/[0.06] border border-gold/15" : "border border-transparent"}`}>
              <span className={`size-5 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 ${i < stage ? "bg-lime/20 text-lime" : i === stage ? "bg-gold/20 text-gold" : "bg-foreground/5 text-muted-foreground/30"}`}>
                {i < stage ? "✓" : i === stage ? "⟳" : i + 1}
              </span>
              <span className={i < stage ? "text-lime/80" : i === stage ? "text-gold font-bold" : "text-muted-foreground/30"}>{step}</span>
              {i === stage && <span className="ml-auto size-3 border-2 border-gold/40 border-t-gold rounded-full animate-spin" />}
            </div>
          ))}
        </div>
        <p className="mt-3 text-center text-[9px] text-muted-foreground/30">Your original project is never modified.</p>
      </div>
    );
  }

  if (selectedMode && !processing) {
    const mode = CREATE_MODES.find((m) => m.id === selectedMode)!;
    return (
      <div className="px-4 py-4">
        <div className="flex items-center gap-3 mb-4">
          <button type="button" onClick={reset} className="text-muted-foreground/40 hover:text-foreground/60 transition-all">← Back</button>
          <div>
            <h3 className="font-display text-sm font-bold">{mode.label}</h3>
            <p className="text-[10px] text-muted-foreground/50">{mode.desc}</p>
          </div>
        </div>

        <div className="space-y-3">
          {/* Target Duration */}
          <div>
            <label className="text-[9px] text-muted-foreground/50 uppercase tracking-wider font-bold">Target Duration</label>
            <div className="flex gap-1.5 mt-1.5">
              {["10s", "15s", "30s", "60s", "90s", "Auto"].map((d) => (
                <button key={d} type="button" onClick={() => setTargetDuration(d)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[9px] font-bold transition-all ${targetDuration === d ? "border-gold/30 bg-gold/10 text-gold" : "border-border/15 text-muted-foreground/40 hover:text-foreground/60"}`}>
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* Transitions */}
          <div>
            <label className="text-[9px] text-muted-foreground/50 uppercase tracking-wider font-bold">Transitions</label>
            <div className="flex gap-1.5 mt-1.5">
              {["Auto", "Fade", "Cut", "Dissolve", "Slide"].map((t) => (
                <button key={t} type="button" onClick={() => setTransitionStyle(t.toLowerCase())}
                  className={`rounded-lg border px-2.5 py-1.5 text-[9px] font-bold transition-all ${transitionStyle === t.toLowerCase() ? "border-gold/30 bg-gold/10 text-gold" : "border-border/15 text-muted-foreground/40 hover:text-foreground/60"}`}>
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-1.5">
            <ToggleRow label="Match to music beat" value={musicMatch} onChange={setMusicMatch} />
            <ToggleRow label="Include effects" value={includeEffects} onChange={setIncludeEffects} />
          </div>

          <button type="button" onClick={() => startProcessing(selectedMode)}
            className="w-full rounded-xl bg-gradient-to-r from-gold/20 to-primary/15 border border-gold/25 px-4 py-3 text-[11px] font-bold text-gold hover:from-gold/30 hover:to-primary/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 mt-2">
            <mode.icon className="size-4" />
            Create {mode.label}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-4">
      <div className="grid grid-cols-2 gap-2">
        {CREATE_MODES.map((mode) => (
          <button key={mode.id} type="button" onClick={() => setSelectedMode(mode.id)}
            className="flex flex-col items-center gap-2 rounded-xl border border-border/20 bg-[oklch(0.10_0.01_265)] p-4 text-center hover:bg-[oklch(0.13_0.01_265)] hover:border-border/30 active:scale-[0.97] transition-all">
            <div className={`size-10 rounded-xl bg-gradient-to-br from-gold/10 to-primary/5 border border-gold/10 grid place-items-center`}>
              <mode.icon className={`size-5 ${mode.color}`} />
            </div>
            <div>
              <span className={`text-[11px] font-bold block ${mode.color}`}>{mode.label}</span>
              <span className="text-[8px] text-muted-foreground/40 mt-0.5 block">{mode.desc}</span>
            </div>
          </button>
        ))}
      </div>
      <p className="mt-3 text-center text-[9px] text-muted-foreground/30">Creates an editable draft. Your original clips are preserved.</p>
    </div>
  );
}

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!value)} className="flex items-center justify-between w-full rounded-xl bg-[oklch(0.10_0.01_265)] border border-border/10 px-3 py-2 hover:bg-[oklch(0.13_0.01_265)] transition-all">
      <span className="text-[10px] font-bold text-foreground/70">{label}</span>
      <div className={`w-8 h-4.5 rounded-full transition-all relative ${value ? "bg-gold/30" : "bg-foreground/10"}`}>
        <div className={`absolute top-0.5 size-3.5 rounded-full transition-all ${value ? "left-3.5 bg-gold" : "left-0.5 bg-foreground/30"}`} />
      </div>
    </button>
  );
}
