import { useState } from "react";
import { Music, Zap, Play, Pause, Plus, Trash2, RotateCcw, Bookmark, ChevronDown, ChevronRight } from "lucide-react";

interface Beat { id: string; time: number; strength: number; marker?: boolean; }
interface BPMResult { bpm: number; confidence: number; beats: Beat[]; }

const BPM_PRESETS = [
  { label: "Slow", bpm: 70, desc: "Ballad, ambient" },
  { label: "Medium", bpm: 120, desc: "Pop, R&B" },
  { label: "Fast", bpm: 140, desc: "EDM, house" },
  { label: "Very Fast", bpm: 170, desc: "Drum & bass" },
];

function Section({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15 last:border-b-0">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-4 py-2.5 hover:bg-[oklch(0.10_0.01_265)] transition-all">
        {open ? <ChevronDown className="size-3 text-gold/50" /> : <ChevronRight className="size-3 text-gold/50" />}
        <span className="text-[11px] font-bold text-foreground/75">{title}</span>
      </button>
      {open && <div className="px-4 pb-3 space-y-2">{children}</div>}
    </div>
  );
}

export function BeatWorkflowTool({ onClose }: { onClose: () => void }) {
  const [bpm, setBpm] = useState(120);
  const [analyzing, setAnalyzing] = useState(false);
  const [detected, setDetected] = useState<BPMResult | null>(null);
  const [beats, setBeats] = useState<Beat[]>([]);
  const [syncTransitions, setSyncTransitions] = useState(true);
  const [syncEffects, setSyncEffects] = useState(false);
  const [syncText, setSyncText] = useState(false);
  const [autoEdit, setAutoEdit] = useState(false);
  const [snapToBeat, setSnapToBeat] = useState(true);
  const [beatMarkerColor, setBeatMarkerColor] = useState("#d4a053");
  const [totalDuration] = useState(20);
  const [playing, setPlaying] = useState(false);

  const detectBeats = () => {
    setAnalyzing(true);
    setTimeout(() => {
      const interval = 60 / bpm;
      const detectedBeats: Beat[] = [];
      for (let t = 0; t < totalDuration; t += interval) {
        detectedBeats.push({
          id: `beat_${t.toFixed(2)}`,
          time: Math.round(t * 100) / 100,
          strength: 0.5 + Math.random() * 0.5,
          marker: false,
        });
      }
      setBeats(detectedBeats);
      setDetected({ bpm, confidence: 0.85 + Math.random() * 0.12, beats: detectedBeats });
      setAnalyzing(false);
    }, 1500);
  };

  const toggleBeatMarker = (beatId: string) => {
    setBeats((prev) => prev.map((b) => b.id === beatId ? { ...b, marker: !b.marker } : b));
  };

  const addAllMarkers = () => {
    setBeats((prev) => prev.map((b) => ({ ...b, marker: true })));
  };

  const clearMarkers = () => {
    setBeats((prev) => prev.map((b) => ({ ...b, marker: false })));
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const ms = Math.floor((sec % 1) * 100);
    return `${m}:${String(s).padStart(2, "0")}.${String(ms).padStart(2, "0")}`;
  };

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden">
      {/* BPM Detection */}
      <Section title="BPM Detection">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <label className="text-[9px] text-muted-foreground/50 uppercase tracking-wider font-bold">BPM</label>
            <input type="number" value={bpm} onChange={(e) => setBpm(Number(e.target.value) || 60)}
              min={30} max={300}
              className="mt-1 w-full rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2 text-sm font-display text-foreground/80 focus:outline-none focus:border-gold/40" />
          </div>
          <button type="button" onClick={detectBeats} disabled={analyzing}
            className="mt-4 rounded-xl bg-gold/15 border border-gold/20 px-4 py-2 text-[11px] font-bold text-gold hover:bg-gold/25 active:scale-95 transition-all disabled:opacity-50">
            {analyzing ? (
              <span className="flex items-center gap-1.5"><span className="size-3 border-2 border-gold/40 border-t-gold rounded-full animate-spin" /> Analyzing...</span>
            ) : (
              <span className="flex items-center gap-1.5"><Zap className="size-3" /> Detect</span>
            )}
          </button>
        </div>

        {detected && (
          <div className="rounded-xl bg-gold/[0.04] border border-gold/10 p-3 mt-2">
            <div className="flex items-center gap-3">
              <span className="text-2xl font-display font-bold text-gold">{detected.bpm}</span>
              <div>
                <span className="text-[10px] text-foreground/50 font-bold uppercase">BPM</span>
                <div className="flex items-center gap-1 mt-0.5">
                  <div className="h-1.5 w-16 rounded-full bg-foreground/10 overflow-hidden">
                    <div className="h-full rounded-full bg-gold/60" style={{ width: `${detected.confidence * 100}%` }} />
                  </div>
                  <span className="text-[9px] text-gold/60">{Math.round(detected.confidence * 100)}%</span>
                </div>
              </div>
              <span className="ml-auto text-[10px] text-muted-foreground/50">{detected.beats.length} beats</span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-4 gap-1.5 mt-2">
          {BPM_PRESETS.map((preset) => (
            <button key={preset.label} type="button" onClick={() => setBpm(preset.bpm)}
              className={`rounded-lg border px-2 py-1.5 text-center transition-all ${bpm === preset.bpm ? "border-gold/30 bg-gold/10" : "border-border/15 bg-[oklch(0.10_0.01_265)] hover:bg-[oklch(0.13_0.01_265)]"}`}>
              <span className="text-[10px] font-bold text-foreground/70 block">{preset.label}</span>
              <span className="text-[8px] text-muted-foreground/40">{preset.bpm}</span>
            </button>
          ))}
        </div>
      </Section>

      {/* Beat Markers */}
      {beats.length > 0 && (
        <Section title="Beat Markers">
          <div className="flex items-center gap-2 mb-2">
            <button type="button" onClick={addAllMarkers}
              className="rounded-lg bg-gold/10 border border-gold/20 px-2.5 py-1.5 text-[9px] font-bold text-gold hover:bg-gold/20 transition-all">
              <Plus className="size-2.5 inline mr-1" />All Beats
            </button>
            <button type="button" onClick={clearMarkers}
              className="rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/15 px-2.5 py-1.5 text-[9px] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] transition-all">
              Clear
            </button>
            <div className="ml-auto flex items-center gap-1">
              {["#d4a053", "#7c6bff", "#2dd4bf", "#f43f5e"].map((c) => (
                <button key={c} type="button" onClick={() => setBeatMarkerColor(c)}
                  className={`size-4 rounded-full border-2 transition-all ${beatMarkerColor === c ? "border-white scale-110" : "border-transparent"}`}
                  style={{ backgroundColor: c }} />
              ))}
            </div>
          </div>
          <div className="max-h-32 overflow-y-auto space-y-0.5 pr-1">
            {beats.slice(0, 50).map((beat) => (
              <button key={beat.id} type="button" onClick={() => toggleBeatMarker(beat.id)}
                className={`flex items-center gap-2 w-full rounded-lg px-2 py-1 text-[10px] transition-all ${beat.marker ? "bg-gold/10 border border-gold/20" : "hover:bg-[oklch(0.12_0.01_265)] border border-transparent"}`}>
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: beat.marker ? beatMarkerColor : "oklch(0.25 0.01 265)" }} />
                <span className="font-display tabular-nums text-foreground/60">{formatTime(beat.time)}</span>
                <div className="flex-1 h-1 rounded-full bg-foreground/5 overflow-hidden">
                  <div className="h-full rounded-full bg-gold/30" style={{ width: `${beat.strength * 100}%` }} />
                </div>
                <span className="text-[8px] text-muted-foreground/30">{Math.round(beat.strength * 100)}%</span>
              </button>
            ))}
          </div>
          <p className="text-[9px] text-muted-foreground/30 mt-1">{beats.filter((b) => b.marker).length} markers placed</p>
        </Section>
      )}

      {/* Beat Sync Settings */}
      <Section title="Beat Sync" defaultOpen={false}>
        <div className="space-y-2">
          <ToggleRow label="Snap to beat" desc="Timeline clips align to beat markers" value={snapToBeat} onChange={setSnapToBeat} />
          <ToggleRow label="Sync transitions" desc="Apply transitions on beat points" value={syncTransitions} onChange={setSyncTransitions} />
          <ToggleRow label="Sync effects" desc="Trigger effects at beat intervals" value={syncEffects} onChange={setSyncEffects} />
          <ToggleRow label="Sync text" desc="Animate text on beat" value={syncText} onChange={setSyncText} />
        </div>
      </Section>

      {/* Beat-Based Auto Editing */}
      <Section title="Beat-Based Auto Edit" defaultOpen={false}>
        <div className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/15 p-3">
          <ToggleRow label="Auto-cut on beats" desc="Automatically split clips at beat points" value={autoEdit} onChange={setAutoEdit} />
          <div className="mt-2 flex gap-2">
            <button type="button" className="flex-1 rounded-xl bg-gold/10 border border-gold/20 px-3 py-2 text-[10px] font-bold text-gold hover:bg-gold/20 transition-all">
              Beat-Aligned Transitions
            </button>
            <button type="button" className="flex-1 rounded-xl bg-gold/10 border border-gold/20 px-3 py-2 text-[10px] font-bold text-gold hover:bg-gold/20 transition-all">
              Beat-Aligned Effects
            </button>
          </div>
        </div>
      </Section>

      {/* Music Timing Assistant */}
      <Section title="Music Timing Assistant" defaultOpen={false}>
        <div className="space-y-2">
          <div className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/15 p-3 text-center">
            <Music className="size-6 text-gold/30 mx-auto mb-2" />
            <p className="text-[10px] text-muted-foreground/50">Import a music track to get beat markers and timing suggestions</p>
            <button type="button" className="mt-2 rounded-xl bg-gold/10 border border-gold/20 px-4 py-2 text-[10px] font-bold text-gold hover:bg-gold/20 transition-all">
              Import Music
            </button>
          </div>
        </div>
      </Section>

      {/* Footer */}
      <div className="mt-auto border-t border-border/20 px-4 py-2.5 bg-[oklch(0.08_0.01_265)]">
        <div className="flex items-center justify-between">
          <span className="text-[9px] text-muted-foreground/40">
            {beats.filter((b) => b.marker).length} markers · {bpm} BPM
          </span>
          <button type="button" onClick={onClose} className="rounded-xl bg-gold/10 border border-gold/20 px-3 py-1.5 text-[10px] font-bold text-gold hover:bg-gold/20 transition-all">
            Apply to Timeline
          </button>
        </div>
      </div>
    </div>
  );
}

function ToggleRow({ label, desc, value, onChange }: { label: string; desc: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!value)} className="flex items-center justify-between w-full rounded-xl bg-[oklch(0.10_0.01_265)] border border-border/10 px-3 py-2 hover:bg-[oklch(0.13_0.01_265)] transition-all">
      <div>
        <span className="text-[10px] font-bold text-foreground/70 block">{label}</span>
        <span className="text-[8px] text-muted-foreground/40">{desc}</span>
      </div>
      <div className={`w-8 h-4.5 rounded-full transition-all relative ${value ? "bg-gold/30" : "bg-foreground/10"}`}>
        <div className={`absolute top-0.5 size-3.5 rounded-full transition-all ${value ? "left-3.5 bg-gold" : "left-0.5 bg-foreground/30"}`} />
      </div>
    </button>
  );
}
