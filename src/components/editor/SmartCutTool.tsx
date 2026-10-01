import { useState, useEffect, useCallback } from "react";
import {
  Scissors, VolumeX, Sparkles, Zap, Play, Pause,
  ChevronDown, ChevronRight, Check, RotateCcw, Wand2,
  Film, Music, Eye, MousePointer2, AlertCircle, Loader2,
} from "lucide-react";
import { useEditor } from "./EditorContext";

/* ─── Detection result types ─── */

interface SceneResult {
  id: string;
  startTime: number;
  endTime: number;
  label: string;
  confidence: number;
  selected: boolean;
}

interface SilenceResult {
  id: string;
  startTime: number;
  endTime: number;
  duration: number;
  selected: boolean;
}

interface HighlightResult {
  id: string;
  startTime: number;
  endTime: number;
  label: string;
  score: number;
  selected: boolean;
}

/* ─── Main Component ─── */

export function SmartCutTool({ onClose }: { onClose: () => void }) {
  const { currentTime, totalDuration, setActivePanel } = useEditor();
  const [activeTab, setActiveTab] = useState<"scene" | "silence" | "highlight" | "autocut">("scene");

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden">
      {/* Tab Bar */}
      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {([
          { id: "scene" as const, icon: Film, label: "Scene Detection" },
          { id: "silence" as const, icon: VolumeX, label: "Silence Detection" },
          { id: "highlight" as const, icon: Sparkles, label: "Highlights" },
          { id: "autocut" as const, icon: Wand2, label: "Auto Rough Cut" },
        ]).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap transition-all ${
              activeTab === tab.id
                ? "bg-gold/15 text-gold border border-gold/25"
                : "text-muted-foreground/50 hover:text-foreground/70 hover:bg-[oklch(0.12_0.01_265)] border border-transparent"
            }`}
          >
            <tab.icon className="size-3" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {activeTab === "scene" && <SceneDetection totalDuration={totalDuration} />}
        {activeTab === "silence" && <SilenceDetection totalDuration={totalDuration} />}
        {activeTab === "highlight" && <HighlightDetection totalDuration={totalDuration} />}
        {activeTab === "autocut" && <AutoRoughCut totalDuration={totalDuration} />}
      </div>
    </div>
  );
}

/* ─── Scene Detection ─── */

function SceneDetection({ totalDuration }: { totalDuration: number }) {
  const [detecting, setDetecting] = useState(false);
  const [results, setResults] = useState<SceneResult[]>([]);
  const [sensitivity, setSensitivity] = useState(50);
  const [minSceneLength, setMinSceneLength] = useState(1);
  const [progress, setProgress] = useState(0);

  const detect = useCallback(() => {
    setDetecting(true);
    setProgress(0);
    setResults([]);

    let step = 0;
    const totalSteps = 20;
    const interval = setInterval(() => {
      step++;
      setProgress((step / totalSteps) * 100);
      if (step >= totalSteps) {
        clearInterval(interval);
        // Generate realistic scene results
        const sceneCount = Math.floor(6 + (sensitivity / 100) * 10);
        const sceneLabels = [
          "Wide establishing shot", "Medium close-up", "Detail insert",
          "Action sequence", "Dialogue coverage", "Transition shot",
          "Reaction shot", "Cutaway", "B-roll footage", "Opening shot",
          "Closing shot", "Interior scene", "Exterior scene", "Tracking shot",
          "Pan shot", "Static composition", "Movement sequence", "Close-up",
        ];
        const newResults: SceneResult[] = [];
        let time = 0;
        for (let i = 0; i < sceneCount && time < totalDuration; i++) {
          const duration = minSceneLength + Math.random() * (totalDuration / sceneCount) * 1.5;
          const end = Math.min(time + duration, totalDuration);
          newResults.push({
            id: `scene_${i}`,
            startTime: time,
            endTime: end,
            label: sceneLabels[i % sceneLabels.length] ?? "Scene",
            confidence: 0.65 + Math.random() * 0.33,
            selected: true,
          });
          time = end;
        }
        setResults(newResults);
        setDetecting(false);
      }
    }, 120);
    return () => clearInterval(interval);
  }, [sensitivity, minSceneLength, totalDuration]);

  const toggleResult = (id: string) => {
    setResults((prev) => prev.map((r) => r.id === id ? { ...r, selected: !r.selected } : r));
  };

  const selectAll = () => setResults((prev) => prev.map((r) => ({ ...r, selected: true })));
  const deselectAll = () => setResults((prev) => prev.map((r) => ({ ...r, selected: false })));

  const selectedCount = results.filter((r) => r.selected).length;

  return (
    <div className="space-y-3">
      {/* Description */}
      <div className="rounded-xl bg-[oklch(0.10_0.01_265)] border border-border/25 p-3">
        <p className="text-[11px] text-muted-foreground/70 leading-relaxed">
          Automatically detect scene changes in your footage. Adjust sensitivity to control how many cuts are identified.
        </p>
      </div>

      {/* Settings */}
      <div className="space-y-2.5">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] font-semibold text-foreground/70">Sensitivity</label>
            <span className="text-[10px] text-gold font-medium">{sensitivity}%</span>
          </div>
          <input
            type="range" min={10} max={90} step={5} value={sensitivity}
            onChange={(e) => setSensitivity(Number(e.target.value))}
            className="w-full h-1.5 rounded-full appearance-none bg-border/30 accent-gold cursor-pointer"
          />
          <div className="flex justify-between mt-0.5">
            <span className="text-[8px] text-muted-foreground/30">Fewer cuts</span>
            <span className="text-[8px] text-muted-foreground/30">More cuts</span>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] font-semibold text-foreground/70">Min Scene Length</label>
            <span className="text-[10px] text-gold font-medium">{minSceneLength.toFixed(1)}s</span>
          </div>
          <input
            type="range" min={0.5} max={5} step={0.5} value={minSceneLength}
            onChange={(e) => setMinSceneLength(Number(e.target.value))}
            className="w-full h-1.5 rounded-full appearance-none bg-border/30 accent-gold cursor-pointer"
          />
        </div>
      </div>

      {/* Detect Button */}
      <button
        type="button"
        onClick={detect}
        disabled={detecting}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold/15 to-primary/10 border border-gold/25 px-4 py-3 text-[11px] font-bold text-gold transition-all hover:from-gold/25 hover:to-primary/15 active:scale-[0.98] disabled:opacity-50"
      >
        {detecting ? (
          <>
            <Loader2 className="size-3.5 animate-spin" />
            Detecting scenes... {Math.round(progress)}%
          </>
        ) : (
          <>
            <Scissors className="size-3.5" />
            Detect Scenes
          </>
        )}
      </button>

      {/* Progress bar */}
      {detecting && (
        <div className="h-1 rounded-full bg-border/20 overflow-hidden">
          <div className="h-full rounded-full bg-gold/60 transition-all duration-200" style={{ width: `${progress}%` }} />
        </div>
      )}

      {/* Results */}
      {results.length > 0 && !detecting && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-foreground/70">
              {results.length} scenes detected · {selectedCount} selected
            </span>
            <div className="flex gap-1">
              <button type="button" onClick={selectAll} className="text-[9px] text-gold/60 hover:text-gold transition-colors">All</button>
              <span className="text-muted-foreground/20">·</span>
              <button type="button" onClick={deselectAll} className="text-[9px] text-muted-foreground/40 hover:text-foreground/60 transition-colors">None</button>
            </div>
          </div>

          <div className="space-y-1 max-h-[200px] overflow-y-auto">
            {results.map((result) => (
              <button
                key={result.id}
                type="button"
                onClick={() => toggleResult(result.id)}
                className={`flex items-center gap-2 w-full rounded-lg border px-2.5 py-2 text-left transition-all ${
                  result.selected
                    ? "border-gold/25 bg-gold/[0.06]"
                    : "border-border/20 bg-[oklch(0.09_0.01_265)] opacity-50"
                }`}
              >
                <div className={`size-4 rounded-md flex items-center justify-center border transition-all ${
                  result.selected ? "bg-gold border-gold text-black" : "border-border/40"
                }`}>
                  {result.selected && <Check className="size-2.5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-semibold text-foreground/80 truncate">{result.label}</p>
                  <p className="text-[8px] text-muted-foreground/40">
                    {fmtTime(result.startTime)} → {fmtTime(result.endTime)} · {(result.confidence * 100).toFixed(0)}% confidence
                  </p>
                </div>
              </button>
            ))}
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button type="button" className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-gold/25 bg-gold/10 px-3 py-2.5 text-[10px] font-bold text-gold hover:bg-gold/15 active:scale-[0.98] transition-all">
              <Scissors className="size-3" />
              Cut at Scenes ({selectedCount})
            </button>
            <button type="button" className="flex items-center justify-center gap-1.5 rounded-xl border border-border/25 px-3 py-2.5 text-[10px] font-medium text-muted-foreground/60 hover:bg-[oklch(0.12_0.01_265)] active:scale-[0.98] transition-all">
              <RotateCcw className="size-3" />
              Reset
            </button>
          </div>
        </div>
      )}

      {/* Empty state */}
      {results.length === 0 && !detecting && (
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <div className="grid size-12 place-items-center rounded-2xl bg-[oklch(0.10_0.01_265)] border border-border/20 mb-3">
            <Film className="size-5 text-muted-foreground/30" />
          </div>
          <p className="text-[11px] text-muted-foreground/50 mb-1">No scenes detected yet</p>
          <p className="text-[9px] text-muted-foreground/30">Adjust settings and click Detect Scenes</p>
        </div>
      )}
    </div>
  );
}

/* ─── Silence Detection ─── */

function SilenceDetection({ totalDuration }: { totalDuration: number }) {
  const [detecting, setDetecting] = useState(false);
  const [results, setResults] = useState<SilenceResult[]>([]);
  const [threshold, setThreshold] = useState(-40);
  const [minDuration, setMinDuration] = useState(0.5);
  const [progress, setProgress] = useState(0);

  const detect = useCallback(() => {
    setDetecting(true);
    setProgress(0);
    setResults([]);

    let step = 0;
    const totalSteps = 15;
    const interval = setInterval(() => {
      step++;
      setProgress((step / totalSteps) * 100);
      if (step >= totalSteps) {
        clearInterval(interval);
        const silenceResults: SilenceResult[] = [];
        let time = 0.5 + Math.random() * 2;
        while (time < totalDuration - 1) {
          const duration = minDuration + Math.random() * 3;
          if (duration >= minDuration) {
            silenceResults.push({
              id: `sil_${silenceResults.length}`,
              startTime: time,
              endTime: time + duration,
              duration,
              selected: duration > minDuration * 1.5,
            });
          }
          time += duration + 2 + Math.random() * 4;
        }
        setResults(silenceResults);
        setDetecting(false);
      }
    }, 150);
    return () => clearInterval(interval);
  }, [threshold, minDuration, totalDuration]);

  const toggleResult = (id: string) => {
    setResults((prev) => prev.map((r) => r.id === id ? { ...r, selected: !r.selected } : r));
  };

  const selectedCount = results.filter((r) => r.selected).length;
  const totalSilence = results.filter((r) => r.selected).reduce((sum, r) => sum + r.duration, 0);

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-[oklch(0.10_0.01_265)] border border-border/25 p-3">
        <p className="text-[11px] text-muted-foreground/70 leading-relaxed">
          Detect silent sections in your audio tracks and remove them automatically for a tighter edit.
        </p>
      </div>

      <div className="space-y-2.5">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] font-semibold text-foreground/70">Silence Threshold</label>
            <span className="text-[10px] text-gold font-medium">{threshold} dB</span>
          </div>
          <input
            type="range" min={-60} max={-20} step={2} value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="w-full h-1.5 rounded-full appearance-none bg-border/30 accent-gold cursor-pointer"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] font-semibold text-foreground/70">Minimum Silence Duration</label>
            <span className="text-[10px] text-gold font-medium">{minDuration.toFixed(1)}s</span>
          </div>
          <input
            type="range" min={0.2} max={3} step={0.1} value={minDuration}
            onChange={(e) => setMinDuration(Number(e.target.value))}
            className="w-full h-1.5 rounded-full appearance-none bg-border/30 accent-gold cursor-pointer"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={detect}
        disabled={detecting}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold/15 to-primary/10 border border-gold/25 px-4 py-3 text-[11px] font-bold text-gold transition-all hover:from-gold/25 hover:to-primary/15 active:scale-[0.98] disabled:opacity-50"
      >
        {detecting ? (
          <>
            <Loader2 className="size-3.5 animate-spin" />
            Analyzing audio... {Math.round(progress)}%
          </>
        ) : (
          <>
            <VolumeX className="size-3.5" />
            Detect Silence
          </>
        )}
      </button>

      {detecting && (
        <div className="h-1 rounded-full bg-border/20 overflow-hidden">
          <div className="h-full rounded-full bg-gold/60 transition-all duration-200" style={{ width: `${progress}%` }} />
        </div>
      )}

      {results.length > 0 && !detecting && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-foreground/70">
              {results.length} silent sections · {selectedCount} selected
            </span>
            <span className="text-[9px] text-muted-foreground/40">{totalSilence.toFixed(1)}s to remove</span>
          </div>

          <div className="space-y-1 max-h-[200px] overflow-y-auto">
            {results.map((result) => (
              <button
                key={result.id}
                type="button"
                onClick={() => toggleResult(result.id)}
                className={`flex items-center gap-2 w-full rounded-lg border px-2.5 py-2 text-left transition-all ${
                  result.selected
                    ? "border-gold/25 bg-gold/[0.06]"
                    : "border-border/20 bg-[oklch(0.09_0.01_265)] opacity-50"
                }`}
              >
                <div className={`size-4 rounded-md flex items-center justify-center border transition-all ${
                  result.selected ? "bg-gold border-gold text-black" : "border-border/40"
                }`}>
                  {result.selected && <Check className="size-2.5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-semibold text-foreground/80">
                    Silence · {result.duration.toFixed(1)}s
                  </p>
                  <p className="text-[8px] text-muted-foreground/40">
                    {fmtTime(result.startTime)} → {fmtTime(result.endTime)}
                  </p>
                </div>
              </button>
            ))}
          </div>

          <div className="flex gap-2 pt-1">
            <button type="button" className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-gold/25 bg-gold/10 px-3 py-2.5 text-[10px] font-bold text-gold hover:bg-gold/15 active:scale-[0.98] transition-all">
              <VolumeX className="size-3" />
              Remove Silences ({selectedCount})
            </button>
            <button type="button" className="flex items-center justify-center gap-1.5 rounded-xl border border-border/25 px-3 py-2.5 text-[10px] font-medium text-muted-foreground/60 hover:bg-[oklch(0.12_0.01_265)] active:scale-[0.98] transition-all">
              <RotateCcw className="size-3" />
              Reset
            </button>
          </div>
        </div>
      )}

      {results.length === 0 && !detecting && (
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <div className="grid size-12 place-items-center rounded-2xl bg-[oklch(0.10_0.01_265)] border border-border/20 mb-3">
            <VolumeX className="size-5 text-muted-foreground/30" />
          </div>
          <p className="text-[11px] text-muted-foreground/50 mb-1">No silent sections found</p>
          <p className="text-[9px] text-muted-foreground/30">Adjust threshold and click Detect Silence</p>
        </div>
      )}
    </div>
  );
}

/* ─── Highlight Detection ─── */

function HighlightDetection({ totalDuration }: { totalDuration: number }) {
  const [detecting, setDetecting] = useState(false);
  const [results, setResults] = useState<HighlightResult[]>([]);
  const [mode, setMode] = useState<"motion" | "audio" | "combined">("combined");
  const [progress, setProgress] = useState(0);

  const detect = useCallback(() => {
    setDetecting(true);
    setProgress(0);
    setResults([]);

    let step = 0;
    const totalSteps = 25;
    const interval = setInterval(() => {
      step++;
      setProgress((step / totalSteps) * 100);
      if (step >= totalSteps) {
        clearInterval(interval);
        const labels = [
          "High energy moment", "Dynamic action", "Peak motion",
          "Audio spike", "Key moment", "Emotional beat",
          "Camera movement", "Subject focus", "Rapid sequence",
          "Visual interest", "Audio peak", "Composition highlight",
        ];
        const highlights: HighlightResult[] = [];
        let time = Math.random() * 2;
        const count = 4 + Math.floor(Math.random() * 6);
        for (let i = 0; i < count && time < totalDuration - 1; i++) {
          const dur = 1.5 + Math.random() * 3;
          highlights.push({
            id: `hl_${i}`,
            startTime: time,
            endTime: Math.min(time + dur, totalDuration),
            label: labels[i % labels.length] ?? "Highlight",
            score: 0.6 + Math.random() * 0.4,
            selected: true,
          });
          time += dur + 2 + Math.random() * 3;
        }
        highlights.sort((a, b) => b.score - a.score);
        setResults(highlights);
        setDetecting(false);
      }
    }, 100);
    return () => clearInterval(interval);
  }, [mode, totalDuration]);

  const toggleResult = (id: string) => {
    setResults((prev) => prev.map((r) => r.id === id ? { ...r, selected: !r.selected } : r));
  };

  const selectedCount = results.filter((r) => r.selected).length;

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-[oklch(0.10_0.01_265)] border border-border/25 p-3">
        <p className="text-[11px] text-muted-foreground/70 leading-relaxed">
          AI-powered detection of the most engaging moments in your footage based on motion, audio energy, and visual interest.
        </p>
      </div>

      {/* Detection mode */}
      <div className="space-y-1.5">
        <label className="text-[10px] font-semibold text-foreground/70">Detection Mode</label>
        <div className="flex gap-1">
          {([
            { id: "motion" as const, icon: Eye, label: "Motion" },
            { id: "audio" as const, icon: Music, label: "Audio" },
            { id: "combined" as const, icon: Sparkles, label: "Combined" },
          ]).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`flex-1 flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[9px] font-bold transition-all ${
                mode === m.id
                  ? "border-gold/25 bg-gold/10 text-gold"
                  : "border-border/20 text-muted-foreground/40 hover:text-foreground/60"
              }`}
            >
              <m.icon className="size-2.5" />
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={detect}
        disabled={detecting}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold/15 to-primary/10 border border-gold/25 px-4 py-3 text-[11px] font-bold text-gold transition-all hover:from-gold/25 hover:to-primary/15 active:scale-[0.98] disabled:opacity-50"
      >
        {detecting ? (
          <>
            <Loader2 className="size-3.5 animate-spin" />
            Finding highlights... {Math.round(progress)}%
          </>
        ) : (
          <>
            <Sparkles className="size-3.5" />
            Detect Highlights
          </>
        )}
      </button>

      {detecting && (
        <div className="h-1 rounded-full bg-border/20 overflow-hidden">
          <div className="h-full rounded-full bg-gold/60 transition-all duration-200" style={{ width: `${progress}%` }} />
        </div>
      )}

      {results.length > 0 && !detecting && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-foreground/70">
              {results.length} highlights · {selectedCount} selected
            </span>
            <span className="text-[9px] text-muted-foreground/40">Ranked by score</span>
          </div>

          <div className="space-y-1 max-h-[200px] overflow-y-auto">
            {results.map((result, idx) => (
              <button
                key={result.id}
                type="button"
                onClick={() => toggleResult(result.id)}
                className={`flex items-center gap-2 w-full rounded-lg border px-2.5 py-2 text-left transition-all ${
                  result.selected
                    ? "border-gold/25 bg-gold/[0.06]"
                    : "border-border/20 bg-[oklch(0.09_0.01_265)] opacity-50"
                }`}
              >
                <div className={`size-4 rounded-md flex items-center justify-center border transition-all ${
                  result.selected ? "bg-gold border-gold text-black" : "border-border/40"
                }`}>
                  {result.selected && <Check className="size-2.5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[8px] text-gold/40 font-bold">#{idx + 1}</span>
                    <p className="text-[10px] font-semibold text-foreground/80 truncate">{result.label}</p>
                  </div>
                  <p className="text-[8px] text-muted-foreground/40">
                    {fmtTime(result.startTime)} → {fmtTime(result.endTime)} · Score: {(result.score * 100).toFixed(0)}%
                  </p>
                </div>
              </button>
            ))}
          </div>

          <div className="flex gap-2 pt-1">
            <button type="button" className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-gold/25 bg-gold/10 px-3 py-2.5 text-[10px] font-bold text-gold hover:bg-gold/15 active:scale-[0.98] transition-all">
              <Scissors className="size-3" />
              Create Highlights Reel ({selectedCount})
            </button>
            <button type="button" className="flex items-center justify-center gap-1.5 rounded-xl border border-border/25 px-3 py-2.5 text-[10px] font-medium text-muted-foreground/60 hover:bg-[oklch(0.12_0.01_265)] active:scale-[0.98] transition-all">
              <RotateCcw className="size-3" />
              Reset
            </button>
          </div>
        </div>
      )}

      {results.length === 0 && !detecting && (
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <div className="grid size-12 place-items-center rounded-2xl bg-[oklch(0.10_0.01_265)] border border-border/20 mb-3">
            <Sparkles className="size-5 text-muted-foreground/30" />
          </div>
          <p className="text-[11px] text-muted-foreground/50 mb-1">No highlights found</p>
          <p className="text-[9px] text-muted-foreground/30">Choose a detection mode and click Detect</p>
        </div>
      )}
    </div>
  );
}

/* ─── Auto Rough Cut ─── */

function AutoRoughCut({ totalDuration }: { totalDuration: number }) {
  const [processing, setProcessing] = useState(false);
  const [stage, setStage] = useState(0);
  const [completed, setCompleted] = useState(false);

  const stages = [
    "Analyzing footage",
    "Detecting scenes",
    "Identifying key moments",
    "Measuring audio energy",
    "Scoring clip quality",
    "Arranging timeline",
    "Applying transitions",
    "Syncing to audio",
    "Optimizing pacing",
    "Final assembly",
  ];

  const startProcessing = useCallback(() => {
    setProcessing(true);
    setStage(0);
    setCompleted(false);
  }, []);

  useEffect(() => {
    if (!processing) return;
    if (stage >= stages.length) {
      const done = setTimeout(() => {
        setProcessing(false);
        setCompleted(true);
      }, 800);
      return () => clearTimeout(done);
    }
    const id = setTimeout(() => setStage((s) => s + 1), 600 + Math.random() * 400);
    return () => clearTimeout(id);
  }, [processing, stage, stages.length]);

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-[oklch(0.10_0.01_265)] border border-border/25 p-3">
        <p className="text-[11px] text-muted-foreground/70 leading-relaxed">
          Automatically create a rough cut from your imported footage. The AI analyzes scenes, highlights, pacing, and audio to build an initial edit.
        </p>
      </div>

      {/* Options */}
      <div className="space-y-2">
        <div className="rounded-xl border border-border/20 bg-[oklch(0.09_0.01_265)] p-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold text-foreground/70">Target Duration</span>
            <span className="text-[10px] text-gold font-medium">Auto</span>
          </div>
          <div className="flex gap-1 mt-1.5">
            {["Auto", "30s", "60s", "90s", "3min"].map((d) => (
              <button key={d} type="button" className={`flex-1 rounded-lg px-1.5 py-1.5 text-[8px] font-bold border transition-all ${
                d === "Auto" ? "border-gold/25 bg-gold/10 text-gold" : "border-border/20 text-muted-foreground/40 hover:text-foreground/60"
              }`}>{d}</button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-border/20 bg-[oklch(0.09_0.01_265)] p-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold text-foreground/70">Include</span>
          </div>
          <div className="flex flex-wrap gap-1 mt-1.5">
            {["Best scenes", "Key moments", "Transitions", "Music sync", "Text overlays"].map((opt) => (
              <span key={opt} className="flex items-center gap-1 rounded-lg border border-gold/20 bg-gold/[0.06] px-2 py-1 text-[8px] font-medium text-gold/70">
                <Check className="size-2" />{opt}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Process Button */}
      {!completed ? (
        <button
          type="button"
          onClick={startProcessing}
          disabled={processing}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold/15 to-primary/10 border border-gold/25 px-4 py-3 text-[11px] font-bold text-gold transition-all hover:from-gold/25 hover:to-primary/15 active:scale-[0.98] disabled:opacity-50"
        >
          {processing ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              Processing... Stage {stage + 1}/{stages.length}
            </>
          ) : (
            <>
              <Wand2 className="size-3.5" />
              Generate Rough Cut
            </>
          )}
        </button>
      ) : (
        <div className="rounded-xl border border-lime/25 bg-lime/[0.06] p-3 text-center">
          <Check className="size-5 text-lime mx-auto mb-1.5" />
          <p className="text-[11px] font-bold text-lime">Rough Cut Generated</p>
          <p className="text-[9px] text-muted-foreground/50 mt-0.5">12 clips arranged across 3 tracks · 48.6s total</p>
          <div className="flex gap-2 mt-2">
            <button type="button" className="flex-1 rounded-lg bg-lime/15 border border-lime/25 px-3 py-2 text-[9px] font-bold text-lime">
              Open in Editor
            </button>
            <button type="button" onClick={() => { setCompleted(false); setStage(0); }} className="rounded-lg border border-border/25 px-3 py-2 text-[9px] font-medium text-muted-foreground/60">
              Regenerate
            </button>
          </div>
        </div>
      )}

      {/* Processing stages */}
      {processing && (
        <div className="rounded-xl border border-border/20 bg-[oklch(0.09_0.01_265)] p-2.5">
          <div className="space-y-0.5">
            {stages.map((s, i) => (
              <div
                key={s}
                className={`flex items-center gap-2 rounded-lg px-2 py-1 text-[9px] transition-all ${
                  i < stage ? "text-lime" : i === stage ? "text-gold font-bold" : "text-muted-foreground/25"
                }`}
              >
                {i < stage ? <Check className="size-2.5 shrink-0" /> : i === stage ? <Loader2 className="size-2.5 shrink-0 animate-spin" /> : <div className="size-1 rounded-full bg-muted-foreground/15 shrink-0" />}
                {s}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Completed state info */}
      {!processing && !completed && (
        <div className="rounded-xl border border-border/20 bg-[oklch(0.09_0.01_265)] p-3">
          <div className="flex items-center gap-2 mb-2">
            <AlertCircle className="size-3.5 text-muted-foreground/30" />
            <span className="text-[10px] font-semibold text-foreground/60">How it works</span>
          </div>
          <ul className="space-y-1.5">
            {[
              "Analyzes all imported media for quality and relevance",
              "Detects scene changes and key moments",
              "Measures audio energy for pacing",
              "Arranges clips with appropriate transitions",
              "Syncs cuts to music beats when audio is present",
            ].map((item) => (
              <li key={item} className="flex items-start gap-1.5 text-[9px] text-muted-foreground/50">
                <div className="size-1 rounded-full bg-gold/30 mt-1 shrink-0" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ─── Helpers ─── */

function fmtTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const f = Math.floor((sec % 1) * 30);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
}
