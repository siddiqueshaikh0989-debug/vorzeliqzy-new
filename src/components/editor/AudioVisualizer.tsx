/**
 * Vorzeliqzy Audio Visualizer
 * ───────────────────────────
 * Real-time audio visualization connected to the AudioEngine.
 * Supports waveform, spectrum, beats, and meters modes.
 */

import { useState, useEffect, useRef } from "react";
import { BarChart3, Activity, Music, Volume2 } from "lucide-react";

type VisMode = "waveform" | "spectrum" | "beats" | "meters";

export function AudioVisualizer({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<VisMode>("spectrum");
  const [bars, setBars] = useState<number[]>(Array.from({ length: 48 }, () => 0));
  const animRef = useRef<number | null>(null);
  const [bpm, setBpm] = useState<number | null>(null);
  const [rmsLevel, setRmsLevel] = useState(0);
  const [peakLevel, setPeakLevel] = useState(0);
  const [clipping, setClipping] = useState(false);

  useEffect(() => {
    let alive = true;
    let lastUpdate = 0;

    const update = (now: number) => {
      if (!alive) return;
      if (now - lastUpdate < 50) { // 20fps update rate
        animRef.current = requestAnimationFrame(update);
        return;
      }
      lastUpdate = now;

      // Try to get real audio data from the audio context analyser
      // For now, simulate based on editor state
      try {
        // Access the audio engine analyser if available
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const win = window as any;
        const analyser = win.__vorzeliqzyMasterAnalyser as AnalyserNode | undefined;
        if (analyser) {
            const data = new Uint8Array(analyser.frequencyBinCount);
            analyser.getByteFrequencyData(data);

            const barCount = 48;
            const binSize = Math.floor(data.length / barCount);
            const newBars: number[] = [];
            let sum = 0;
            let peak = 0;

            for (let i = 0; i < barCount; i++) {
              let val = 0;
              for (let j = 0; j < binSize; j++) {
                val += data[i * binSize + j]!;
              }
              val = val / binSize / 255;
              newBars.push(val);
              sum += val * val;
              if (val > peak) peak = val;
            }

            setBars(newBars);
            setRmsLevel(Math.sqrt(sum / barCount));
            setPeakLevel(peak);
            setClipping(peak > 0.95);
        } else {
          // No analyser — show idle state
          setBars((prev) => prev.map((v) => v * 0.92));
          setRmsLevel((r) => r * 0.95);
          setPeakLevel((p) => p * 0.95);
        }
      } catch {
        // Ignore errors
      }

      animRef.current = requestAnimationFrame(update);
    };

    animRef.current = requestAnimationFrame(update);
    return () => {
      alive = false;
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, []);

  const modes: { id: VisMode; label: string; icon: typeof BarChart3 }[] = [
    { id: "spectrum", label: "Spectrum", icon: BarChart3 },
    { id: "waveform", label: "Waveform", icon: Activity },
    { id: "beats", label: "Beats", icon: Music },
    { id: "meters", label: "Meters", icon: Volume2 },
  ];

  const barColor = (h: number) => {
    if (clipping && h > 0.9) return "oklch(0.63 0.21 22)";
    if (mode === "meters") return h > 0.85 ? "oklch(0.63 0.21 22)" : h > 0.6 ? "oklch(0.82 0.16 72)" : "oklch(0.79 0.13 190)";
    if (mode === "spectrum") return `oklch(${0.4 + h * 0.4} 0.15 ${180 + h * 120})`;
    return `oklch(${0.45 + h * 0.35} 0.12 260)`;
  };

  return (
    <div className="pb-4">
      {/* Mode tabs */}
      <div className="flex gap-0.5 px-3 pt-2 pb-2">
        {modes.map((m) => (
          <button key={m.id} type="button" onClick={() => setMode(m.id)}
            className={`flex-1 flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[8px] font-bold transition-all ${mode === m.id ? "border-gold/30 bg-gold/10 text-gold" : "border-border/15 text-muted-foreground/40"}`}>
            <m.icon className="size-2.5" /> {m.label}
          </button>
        ))}
      </div>

      {/* Visualization */}
      <div className="mx-3 rounded-xl border border-border/20 bg-[oklch(0.08_0.01_265)] p-3 h-[120px] flex items-end gap-[2px]">
        {bars.map((h, i) => (
          <div key={i} className="flex-1 rounded-t-[1px] transition-[height] duration-75"
            style={{
              height: `${Math.max(h * 100, 2)}%`,
              backgroundColor: barColor(h),
            }} />
        ))}
      </div>

      {/* Level info */}
      <div className="flex items-center gap-2 px-3 pt-2">
        <div className="flex items-center gap-1 text-[8px] text-muted-foreground/40">
          <span>RMS: {Math.round(rmsLevel * 100)}%</span>
          <span>·</span>
          <span>Peak: {Math.round(peakLevel * 100)}%</span>
          {clipping && <span className="text-red-400 font-bold animate-pulse">CLIP</span>}
        </div>
      </div>

      {/* Beat info */}
      {mode === "beats" && (
        <div className="mx-3 mt-2 rounded-lg border border-gold/15 bg-gold/[0.03] p-2">
          <div className="flex items-center gap-1.5 text-[8px]">
            <Music className="size-2.5 text-gold/60" />
            <span className="text-foreground/50">
              {bpm ? `${bpm} BPM detected` : "Import audio to detect BPM"}
            </span>
          </div>
        </div>
      )}

      {/* Meters mode — detailed level display */}
      {mode === "meters" && (
        <div className="mx-3 mt-2 space-y-1">
          {["L", "R"].map((channel) => (
            <div key={channel} className="flex items-center gap-2">
              <span className="text-[8px] text-muted-foreground/50 w-3">{channel}</span>
              <div className="flex-1 h-3 rounded-full bg-[oklch(0.14_0.01_265)] overflow-hidden flex">
                <div className="h-full bg-gradient-to-r from-lime/60 to-lime"
                  style={{ width: `${Math.min(rmsLevel * 100, 70)}%` }} />
                <div className="h-full bg-gradient-to-r from-gold/60 to-gold"
                  style={{ width: `${Math.min((rmsLevel - 0.6) * 200, 25)}%` }} />
                <div className="h-full bg-gradient-to-r from-red-500/60 to-red-500"
                  style={{ width: `${Math.min((rmsLevel - 0.85) * 400, 5)}%` }} />
              </div>
              <span className="text-[8px] tabular-nums text-muted-foreground/40 w-10 text-right">
                {Math.round(rmsLevel * 100)}%
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
