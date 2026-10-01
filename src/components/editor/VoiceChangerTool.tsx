import { useState } from "react";
import { Mic, Sparkles, Volume2, Play, Pause, Download, ChevronRight } from "lucide-react";

interface VoiceEffect {
  id: string;
  name: string;
  category: "free" | "premium" | "premium+";
  icon: string;
  description: string;
}

interface AIVoice {
  id: string;
  name: string;
  gender: string;
  accent: string;
  category: "free" | "premium" | "premium+";
  preview: string;
}

const VOICE_EFFECTS: VoiceEffect[] = [
  { id: "robot", name: "Robot", category: "free", icon: "🤖", description: "Classic robotic voice effect" },
  { id: "deep", name: "Deep Voice", category: "free", icon: "🎙️", description: "Lower pitch and deeper tone" },
  { id: "high", name: "High Pitch", category: "free", icon: "🔔", description: "Raise pitch for lighter tone" },
  { id: "echo", name: "Echo", category: "free", icon: "🔊", description: "Add echo and reverb" },
  { id: "radio", name: "Radio Voice", category: "premium", icon: "📻", description: "Vintage radio broadcast style" },
  { id: "megaphone", name: "Megaphone", category: "premium", icon: "📢", description: "Amplified megaphone effect" },
  { id: "underwater", name: "Underwater", category: "premium", icon: "🌊", description: "Muffled underwater sound" },
  { id: "telephone", name: "Telephone", category: "premium", icon: "📞", description: "Phone call quality" },
  { id: "alien", name: "Alien", category: "premium", icon: "👽", description: "Otherworldly alien voice" },
  { id: "monster", name: "Monster", category: "premium", icon: "👹", description: "Deep growling monster voice" },
  { id: "cinematic", name: "Cinematic Narrator", category: "premium+", icon: "🎬", description: "Movie trailer narration style" },
  { id: "whisper", name: "ASMR Whisper", category: "premium+", icon: "🤫", description: "Soft whispering tone" },
];

const AI_VOICES: AIVoice[] = [
  { id: "v1", name: "Alex", gender: "Male", accent: "American", category: "free", preview: "Professional narrator" },
  { id: "v2", name: "Sarah", gender: "Female", accent: "American", category: "free", preview: "Warm and friendly" },
  { id: "v3", name: "James", gender: "Male", accent: "British", category: "premium", preview: "Refined British accent" },
  { id: "v4", name: "Emma", gender: "Female", accent: "British", category: "premium", preview: "Elegant British accent" },
  { id: "v5", name: "Hiro", gender: "Male", accent: "Japanese", category: "premium", preview: "Clear Japanese accent" },
  { id: "v6", name: "Sofia", gender: "Female", accent: "Spanish", category: "premium", preview: "Warm Spanish accent" },
  { id: "v7", name: "Cinematic Pro", gender: "Male", accent: "American", category: "premium+", preview: "Deep cinematic narration" },
  { id: "v8", name: "Documentary", gender: "Female", accent: "British", category: "premium+", preview: "Professional documentary" },
  { id: "v9", name: "Energetic", gender: "Male", accent: "American", category: "premium+", preview: "High energy for gaming/social" },
  { id: "v10", name: "Soothing", gender: "Female", accent: "Australian", category: "premium+", preview: "Calm and soothing narration" },
];

const PITCH_PRESETS = [
  { id: "very-low", label: "Very Low", value: 0.7 },
  { id: "low", label: "Low", value: 0.85 },
  { id: "normal", label: "Normal", value: 1.0 },
  { id: "high", label: "High", value: 1.2 },
  { id: "very-high", label: "Very High", value: 1.4 },
];

export function VoiceChangerTool({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<"effects" | "ai-voice" | "processing">("effects");
  const [selectedEffect, setSelectedEffect] = useState<string | null>(null);
  const [selectedVoice, setSelectedVoice] = useState<string | null>(null);
  const [pitch, setPitch] = useState(1.0);
  const [speed, setSpeed] = useState(1.0);
  const [intensity, setIntensity] = useState(0.7);
  const [processing, setProcessing] = useState(false);
  const [previewPlaying, setPreviewPlaying] = useState<string | null>(null);
  const [filterTier, setFilterTier] = useState<"all" | "free" | "premium" | "premium+">("all");

  const filteredEffects = VOICE_EFFECTS.filter(e => filterTier === "all" || e.category === filterTier);
  const filteredVoices = AI_VOICES.filter(v => filterTier === "all" || v.category === filterTier);

  const tierBadge = (tier: string) => {
    if (tier === "free") return <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold">FREE</span>;
    if (tier === "premium") return <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-bold">PRO</span>;
    return <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-400 font-bold">PRO+</span>;
  };

  const handleApply = () => {
    setProcessing(true);
    setTimeout(() => setProcessing(false), 2000);
  };

  const handlePreview = (id: string) => {
    setPreviewPlaying(previewPlaying === id ? null : id);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Tabs */}
      <div className="flex border-b border-border/40">
        {(["effects", "ai-voice", "processing"] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-2.5 text-[11px] font-semibold tracking-wide uppercase transition-colors ${
              tab === t ? "text-ember border-b-2 border-ember" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t === "effects" ? "Voice Effects" : t === "ai-voice" ? "AI Voice" : "Processing"}
          </button>
        ))}
      </div>

      {/* Tier filter */}
      <div className="flex gap-1 p-2 border-b border-border/30">
        {(["all", "free", "premium", "premium+"] as const).map(tier => (
          <button
            key={tier}
            onClick={() => setFilterTier(tier)}
            className={`px-2 py-1 rounded-lg text-[10px] font-semibold uppercase transition-all ${
              filterTier === tier
                ? "bg-ember/20 text-ember"
                : "bg-surface-raised text-muted-foreground hover:text-foreground"
            }`}
          >
            {tier === "all" ? "All" : tier === "premium" ? "Pro" : tier === "premium+" ? "Pro+" : "Free"}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3 no-scrollbar">
        {tab === "effects" && (
          <>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Voice Effects</p>
            <div className="grid grid-cols-2 gap-2">
              {filteredEffects.map(effect => (
                <button
                  key={effect.id}
                  onClick={() => setSelectedEffect(selectedEffect === effect.id ? null : effect.id)}
                  className={`relative p-3 rounded-xl border text-left transition-all ${
                    selectedEffect === effect.id
                      ? "border-ember/60 bg-ember/10 shadow-[0_0_12px_oklch(0.7_0.19_47/0.15)]"
                      : "border-border/30 bg-surface-raised hover:border-border/50"
                  }`}
                >
                  <div className="absolute top-1.5 right-1.5">{tierBadge(effect.category)}</div>
                  <span className="text-xl block mb-1">{effect.icon}</span>
                  <p className="text-[11px] font-bold text-foreground">{effect.name}</p>
                  <p className="text-[9px] text-muted-foreground mt-0.5">{effect.description}</p>
                  <button
                    onClick={(e) => { e.stopPropagation(); handlePreview(effect.id); }}
                    className="mt-2 flex items-center gap-1 text-[9px] text-ember hover:text-ember/80 transition-colors"
                  >
                    {previewPlaying === effect.id ? <Pause className="size-3" /> : <Play className="size-3" />}
                    {previewPlaying === effect.id ? "Stop" : "Preview"}
                  </button>
                </button>
              ))}
            </div>
            {filteredEffects.length === 0 && (
              <div className="text-center py-8 text-muted-foreground text-[11px]">No effects in this tier</div>
            )}
          </>
        )}

        {tab === "ai-voice" && (
          <>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">AI Voice Generation</p>
            <div className="space-y-2">
              {filteredVoices.map(voice => (
                <button
                  key={voice.id}
                  onClick={() => setSelectedVoice(selectedVoice === voice.id ? null : voice.id)}
                  className={`w-full p-3 rounded-xl border text-left transition-all flex items-center gap-3 ${
                    selectedVoice === voice.id
                      ? "border-ember/60 bg-ember/10"
                      : "border-border/30 bg-surface-raised hover:border-border/50"
                  }`}
                >
                  <div className="w-9 h-9 rounded-full bg-surface flex items-center justify-center text-lg shrink-0">
                    {voice.gender === "Male" ? "👨" : "👩"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-[11px] font-bold text-foreground">{voice.name}</p>
                      {tierBadge(voice.category)}
                    </div>
                    <p className="text-[9px] text-muted-foreground">{voice.gender} · {voice.accent} · {voice.preview}</p>
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={(e) => { e.stopPropagation(); handlePreview(voice.id); }}
                      className="p-1.5 rounded-lg bg-surface hover:bg-surface-raised transition-colors"
                    >
                      {previewPlaying === voice.id ? <Pause className="size-3 text-ember" /> : <Play className="size-3 text-muted-foreground" />}
                    </button>
                    <ChevronRight className="size-3 text-muted-foreground" />
                  </div>
                </button>
              ))}
            </div>
            {filteredVoices.length === 0 && (
              <div className="text-center py-8 text-muted-foreground text-[11px]">No voices in this tier</div>
            )}

            {/* Text input for AI voice */}
            <div className="mt-3 p-3 rounded-xl border border-border/30 bg-surface-raised space-y-2">
              <p className="text-[10px] font-semibold text-foreground/80 uppercase tracking-wider">Text to Speak</p>
              <textarea
                placeholder="Enter text for AI voice generation..."
                className="w-full h-16 bg-surface border border-border/30 rounded-lg px-3 py-2 text-[11px] text-foreground placeholder:text-muted-foreground/50 resize-none focus:outline-none focus:border-ember/50"
              />
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-[9px] text-muted-foreground uppercase">Language</label>
                  <select className="w-full bg-surface border border-border/30 rounded-lg px-2 py-1.5 text-[10px] text-foreground mt-0.5">
                    <option>English</option>
                    <option>Spanish</option>
                    <option>French</option>
                    <option>German</option>
                    <option>Japanese</option>
                    <option>Portuguese</option>
                    <option>Arabic</option>
                  </select>
                </div>
                <div className="flex-1">
                  <label className="text-[9px] text-muted-foreground uppercase">Emotion</label>
                  <select className="w-full bg-surface border border-border/30 rounded-lg px-2 py-1.5 text-[10px] text-foreground mt-0.5">
                    <option>Neutral</option>
                    <option>Happy</option>
                    <option>Serious</option>
                    <option>Excited</option>
                    <option>Dramatic</option>
                  </select>
                </div>
              </div>
            </div>
          </>
        )}

        {tab === "processing" && (
          <>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Voice Processing Controls</p>
            
            {/* Pitch control */}
            <div className="p-3 rounded-xl border border-border/30 bg-surface-raised space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-foreground">Pitch</span>
                <span className="text-[10px] text-ember font-mono">{pitch.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2.0"
                step="0.05"
                value={pitch}
                onChange={e => setPitch(parseFloat(e.target.value))}
                className="w-full accent-ember h-1.5"
              />
              <div className="flex gap-1">
                {PITCH_PRESETS.map(p => (
                  <button
                    key={p.id}
                    onClick={() => setPitch(p.value)}
                    className={`flex-1 py-1 rounded text-[9px] font-medium transition-colors ${
                      Math.abs(pitch - p.value) < 0.01 ? "bg-ember/20 text-ember" : "bg-surface text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Speed control */}
            <div className="p-3 rounded-xl border border-border/30 bg-surface-raised space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-foreground">Speed</span>
                <span className="text-[10px] text-ember font-mono">{speed.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min="0.25"
                max="3.0"
                step="0.05"
                value={speed}
                onChange={e => setSpeed(parseFloat(e.target.value))}
                className="w-full accent-ember h-1.5"
              />
              <div className="flex justify-between text-[8px] text-muted-foreground">
                <span>0.25x</span><span>1.0x</span><span>3.0x</span>
              </div>
            </div>

            {/* Intensity */}
            <div className="p-3 rounded-xl border border-border/30 bg-surface-raised space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-foreground">Effect Intensity</span>
                <span className="text-[10px] text-ember font-mono">{Math.round(intensity * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={intensity}
                onChange={e => setIntensity(parseFloat(e.target.value))}
                className="w-full accent-ember h-1.5"
              />
            </div>

            {/* Processing chain */}
            <div className="p-3 rounded-xl border border-border/30 bg-surface-raised space-y-2">
              <p className="text-[10px] font-semibold text-foreground/80 uppercase tracking-wider">Processing Chain</p>
              {[
                { label: "Noise Removal", enabled: true, tier: "free" },
                { label: "Voice Isolation", enabled: true, tier: "premium" },
                { label: "EQ Enhancement", enabled: true, tier: "premium" },
                { label: "Compression", enabled: false, tier: "premium" },
                { label: "De-esser", enabled: false, tier: "premium+" },
                { label: "AI Voice Finishing", enabled: false, tier: "premium+" },
              ].map((proc, i) => (
                <div key={i} className="flex items-center justify-between py-1.5 border-b border-border/20 last:border-0">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${proc.enabled ? "bg-emerald-500" : "bg-muted-foreground/30"}`} />
                    <span className="text-[10px] text-foreground/80">{proc.label}</span>
                    {tierBadge(proc.tier)}
                  </div>
                  <button
                    className={`w-8 h-4 rounded-full transition-colors relative ${proc.enabled ? "bg-ember" : "bg-surface"}`}
                  >
                    <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${proc.enabled ? "left-4" : "left-0.5"}`} />
                  </button>
                </div>
              ))}
            </div>

            {/* Preview waveform */}
            <div className="p-3 rounded-xl border border-border/30 bg-surface-raised">
              <p className="text-[10px] font-semibold text-foreground/80 uppercase tracking-wider mb-2">Processed Audio Preview</p>
              <div className="flex items-end gap-[2px] h-12">
                {Array.from({ length: 48 }).map((_, i) => {
                  const h = Math.abs(Math.sin(i * 0.3) * Math.cos(i * 0.1)) * 100;
                  return (
                    <div
                      key={i}
                      className="flex-1 rounded-full bg-ember/60 transition-all"
                      style={{ height: `${Math.max(8, h)}%` }}
                    />
                  );
                })}
              </div>
              <div className="flex gap-2 mt-2">
                <button
                  onClick={() => setPreviewPlaying(previewPlaying === "processed" ? null : "processed")}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface border border-border/30 text-[10px] text-foreground hover:bg-surface-raised transition-colors"
                >
                  {previewPlaying === "processed" ? <Pause className="size-3" /> : <Play className="size-3" />}
                  {previewPlaying === "processed" ? "Stop" : "Play"}
                </button>
                <button className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface border border-border/30 text-[10px] text-foreground hover:bg-surface-raised transition-colors">
                  <Volume2 className="size-3" /> A/B Compare
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Apply button */}
      <div className="p-3 border-t border-border/30">
        <button
          onClick={handleApply}
          disabled={processing || (!selectedEffect && !selectedVoice)}
          className="w-full py-2.5 rounded-xl bg-ember text-[11px] font-bold text-white hover:bg-ember/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
        >
          {processing ? (
            <>
              <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <Mic className="size-3.5" />
              Apply Voice Effect
            </>
          )}
        </button>
      </div>
    </div>
  );
}
