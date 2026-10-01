import { useState } from "react";
import { Headphones, Volume2, Music, Mic, VolumeX, AlertTriangle, Check, Sparkles, ArrowRight } from "lucide-react";

interface MixChannel {
  name: string;
  icon: typeof Volume2;
  beforeDb: number;
  proposedDb: number;
  issues: string[];
}

const SAMPLE_CHANNELS: MixChannel[] = [
  { name: "Dialogue", icon: Mic, beforeDb: -6, proposedDb: -12, issues: ["Slightly loud compared to music", "Peak at 0:12 near clipping"] },
  { name: "Music", icon: Music, beforeDb: -10, proposedDb: -18, issues: ["Competes with dialogue", "Should duck during speech"] },
  { name: "SFX", icon: Volume2, beforeDb: -8, proposedDb: -14, issues: ["Transition swoosh too loud"] },
  { name: "Background", icon: VolumeX, beforeDb: -20, proposedDb: -26, issues: ["Inconsistent levels"] },
];

interface AnalysisItem {
  label: string;
  severity: "info" | "warning" | "error";
  detail: string;
}

const SAMPLE_ISSUES: AnalysisItem[] = [
  { label: "Clipping detected", severity: "error", detail: "Audio peaks above 0dB at 0:12, 0:34" },
  { label: "Frequency conflict", severity: "warning", detail: "Music and dialogue overlap at 2-4kHz" },
  { label: "Loudness", severity: "info", detail: "Current loudness: -14 LUFS (target: -14 LUFS ✓)" },
  { label: "Sudden volume change", severity: "warning", detail: "Jump at 0:28 between clips" },
  { label: "Silence gap", severity: "info", detail: "1.2s silence at 0:45 — intentional?" },
  { label: "Hum detected", severity: "warning", detail: "50Hz electrical hum in background track" },
];

export function AIMixEngineer({ onClose }: { onClose: () => void }) {
  const [channels, setChannels] = useState(SAMPLE_CHANNELS);
  const [analyzing, setAnalyzing] = useState(false);
  const [showProposed, setShowProposed] = useState(false);
  const [approved, setApproved] = useState(false);

  const analyze = () => {
    setAnalyzing(true);
    setTimeout(() => { setAnalyzing(false); setShowProposed(true); }, 2000);
  };

  const updateProposed = (name: string, db: number) => {
    setChannels((prev) => prev.map((c) => c.name === name ? { ...c, proposedDb: db } : c));
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-2">
          <Headphones className="size-4 text-gold" />
          <h3 className="text-sm font-bold">AI Mix Engineer</h3>
          <span className="ml-auto rounded-md bg-purple-500/15 px-1.5 py-0.5 text-[9px] font-bold text-purple-400">PREMIUM+</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {!showProposed ? (
          <div className="text-center py-8">
            <Headphones className="size-8 text-muted-foreground/20 mx-auto mb-3" />
            <p className="text-xs text-muted-foreground/50 mb-4">AI analyzes dialogue, music, SFX, loudness, clipping, and frequency conflicts.</p>
            <button type="button" onClick={analyze} disabled={analyzing}
              className="rounded-xl bg-gold/15 px-4 py-2.5 text-xs font-bold text-gold hover:bg-gold/25 transition-colors disabled:opacity-40">
              {analyzing ? "⟳ Analyzing mix..." : "✨ Analyze Audio Mix"}
            </button>
          </div>
        ) : (
          <>
            {/* Issues */}
            <div>
              <p className="text-[10px] font-bold text-foreground/70 mb-2">Detected Issues</p>
              {SAMPLE_ISSUES.map((issue, i) => (
                <div key={i} className="flex items-start gap-2 rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/15 p-2 mb-1">
                  <AlertTriangle className={`size-3 mt-0.5 shrink-0 ${issue.severity === "error" ? "text-red-400" : issue.severity === "warning" ? "text-yellow-400" : "text-blue-400"}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-bold text-foreground/70">{issue.label}</p>
                    <p className="text-[9px] text-muted-foreground/40">{issue.detail}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Channel Mixer */}
            <div>
              <p className="text-[10px] font-bold text-foreground/70 mb-2">Proposed Mix</p>
              {channels.map((ch) => {
                const Icon = ch.icon;
                return (
                  <div key={ch.name} className="rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/15 p-2.5 mb-1.5">
                    <div className="flex items-center gap-2 mb-1.5">
                      <Icon className="size-3 text-muted-foreground/40" />
                      <span className="text-[10px] font-bold text-foreground/70">{ch.name}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mb-1.5">
                      <div>
                        <span className="text-[8px] text-muted-foreground/30">Before</span>
                        <div className="flex items-center gap-1">
                          <div className="flex-1 h-1.5 rounded-full bg-[oklch(0.18_0.01_265)] overflow-hidden">
                            <div className="h-full rounded-full bg-red-400/60" style={{ width: `${Math.min(100, Math.abs(ch.beforeDb) * 6)}%` }} />
                          </div>
                          <span className="text-[8px] tabular-nums text-red-400/60">{ch.beforeDb}dB</span>
                        </div>
                      </div>
                      <div>
                        <span className="text-[8px] text-green-400/60">Proposed</span>
                        <div className="flex items-center gap-1">
                          <div className="flex-1 h-1.5 rounded-full bg-[oklch(0.18_0.01_265)] overflow-hidden">
                            <div className="h-full rounded-full bg-green-400/60" style={{ width: `${Math.min(100, Math.abs(ch.proposedDb) * 6)}%` }} />
                          </div>
                          <span className="text-[8px] tabular-nums text-green-400/60">{ch.proposedDb}dB</span>
                        </div>
                      </div>
                    </div>
                    {ch.issues.length > 0 && (
                      <p className="text-[9px] text-yellow-400/60">{ch.issues[0]}</p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              <button type="button" onClick={() => setApproved(true)}
                className="flex-1 rounded-xl bg-green-500/15 py-2.5 text-xs font-bold text-green-400 hover:bg-green-500/25 transition-all">
                <Check className="size-3 inline mr-1" /> {approved ? "✓ Applied" : "Apply Mix"}
              </button>
              <button type="button" className="flex-1 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 py-2.5 text-xs font-bold text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] transition-all">
                Before / After
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
