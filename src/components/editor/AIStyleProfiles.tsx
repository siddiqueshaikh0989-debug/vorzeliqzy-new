import { useState, useCallback } from "react";
import {
  Sparkles, Plus, Trash2, Check, X, Edit3, Copy, Power,
  Palette, Music, Type, Film, Zap, Scissors, Volume2, Eye,
  ChevronDown, ChevronRight, Save, RotateCcw,
} from "lucide-react";

/* ─── Types ─── */

interface StyleProfile {
  id: string;
  name: string;
  active: boolean;
  config: StyleConfig;
}

interface StyleConfig {
  // Pacing
  pacing: "fast" | "moderate" | "slow" | "adaptive";
  cutFrequency: number; // 1-10
  avgShotDuration: number; // seconds

  // Transitions
  transitionStyle: "clean" | "dynamic" | "cinematic" | "glitch" | "seamless" | "none";
  transitionFrequency: "rare" | "moderate" | "frequent";

  // Color
  colorStyle: "natural" | "cinematic" | "warm" | "cool" | "desaturated" | "vivid" | "custom";
  contrastLevel: number; // 1-10
  saturationBoost: number; // -5 to 5

  // Audio
  audioStyle: "balanced" | "voice-forward" | "music-forward" | "atmospheric" | "punchy";
  musicType: "none" | "lo-fi" | "cinematic" | "electronic" | "acoustic" | "orchestral" | "custom";
  duckingIntensity: number; // 1-10

  // Captions
  captionStyle: "minimal" | "bold" | "animated" | "karaoke" | "elegant" | "none";
  captionPosition: "bottom" | "center" | "top";
  captionSize: "small" | "medium" | "large";

  // Visual
  preferredEffects: string[];
  preferredAspect: "16:9" | "9:16" | "1:1" | "4:5";

  // Hook
  hookStyle: "direct" | "question" | "statement" | "action" | "visual";

  // Brand
  introStyle: "none" | "logo" | "text" | "animated";
  outroStyle: "none" | "subscribe" | "logo" | "fade";

  // Intro/Outro duration in seconds
  introDuration: number;
  outroDuration: number;
}

/* ─── Default presets ─── */

const DEFAULT_CONFIGS: Record<string, Partial<StyleConfig>> = {
  "Cinematic Film": {
    pacing: "moderate", cutFrequency: 5, avgShotDuration: 4,
    transitionStyle: "cinematic", transitionFrequency: "moderate",
    colorStyle: "cinematic", contrastLevel: 7, saturationBoost: -1,
    audioStyle: "atmospheric", musicType: "cinematic", duckingIntensity: 6,
    captionStyle: "elegant", captionPosition: "bottom", captionSize: "small",
    hookStyle: "visual", introStyle: "none", outroStyle: "fade",
    preferredEffects: ["film grain", "light leak", "color grade"],
  },
  "Fast Gaming": {
    pacing: "fast", cutFrequency: 9, avgShotDuration: 1.5,
    transitionStyle: "glitch", transitionFrequency: "frequent",
    colorStyle: "vivid", contrastLevel: 8, saturationBoost: 2,
    audioStyle: "punchy", musicType: "electronic", duckingIntensity: 8,
    captionStyle: "bold", captionPosition: "center", captionSize: "large",
    hookStyle: "action", introStyle: "animated", outroStyle: "subscribe",
    preferredEffects: ["glitch", "shake", "flash", "rgb split"],
  },
  "Clean Tutorial": {
    pacing: "slow", cutFrequency: 3, avgShotDuration: 8,
    transitionStyle: "clean", transitionFrequency: "rare",
    colorStyle: "natural", contrastLevel: 5, saturationBoost: 0,
    audioStyle: "voice-forward", musicType: "lo-fi", duckingIntensity: 3,
    captionStyle: "minimal", captionPosition: "bottom", captionSize: "medium",
    hookStyle: "direct", introStyle: "logo", outroStyle: "subscribe",
    preferredEffects: [],
  },
  "Social Viral": {
    pacing: "fast", cutFrequency: 8, avgShotDuration: 2,
    transitionStyle: "dynamic", transitionFrequency: "frequent",
    colorStyle: "vivid", contrastLevel: 7, saturationBoost: 3,
    audioStyle: "punchy", musicType: "electronic", duckingIntensity: 7,
    captionStyle: "animated", captionPosition: "center", captionSize: "large",
    hookStyle: "question", introStyle: "none", outroStyle: "none",
    preferredEffects: ["zoom", "glitch", "shake", "flash"],
  },
  "Documentary": {
    pacing: "slow", cutFrequency: 3, avgShotDuration: 6,
    transitionStyle: "seamless", transitionFrequency: "rare",
    colorStyle: "desaturated", contrastLevel: 6, saturationBoost: -2,
    audioStyle: "atmospheric", musicType: "acoustic", duckingIntensity: 5,
    captionStyle: "elegant", captionPosition: "bottom", captionSize: "small",
    hookStyle: "statement", introStyle: "text", outroStyle: "fade",
    preferredEffects: ["film grain", "vignette"],
  },
};

const DEFAULT_STYLE: StyleConfig = {
  pacing: "moderate", cutFrequency: 5, avgShotDuration: 4,
  transitionStyle: "clean", transitionFrequency: "moderate",
  colorStyle: "natural", contrastLevel: 5, saturationBoost: 0,
  audioStyle: "balanced", musicType: "lo-fi", duckingIntensity: 5,
  captionStyle: "minimal", captionPosition: "bottom", captionSize: "medium",
  preferredEffects: [], preferredAspect: "16:9",
  hookStyle: "direct", introStyle: "none", outroStyle: "none",
  introDuration: 0, outroDuration: 0,
};

/* ─── Component ─── */

export function AIStyleProfiles({ onClose }: { onClose: () => void }) {
  const [profiles, setProfiles] = useState<StyleProfile[]>([
    { id: "default", name: "My Style", active: true, config: { ...DEFAULT_STYLE } },
  ]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showPresets, setShowPresets] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>("pacing");

  const activeProfile = profiles.find((p) => p.active);

  const addProfile = useCallback((name: string, config?: Partial<StyleConfig>) => {
    const newProfile: StyleProfile = {
      id: `profile-${Date.now()}`,
      name,
      active: false,
      config: { ...DEFAULT_STYLE, ...config },
    };
    setProfiles((prev) => [...prev, newProfile]);
  }, []);

  const deleteProfile = useCallback((id: string) => {
    setProfiles((prev) => {
      const filtered = prev.filter((p) => p.id !== id);
      if (filtered.length > 0 && filtered[0] && !filtered.some((p) => p.active)) {
        filtered[0] = { ...filtered[0], active: true };
      }
      return filtered;
    });
  }, []);

  const duplicateProfile = useCallback((id: string) => {
    const source = profiles.find((p) => p.id === id);
    if (source) {
      addProfile(`${source.name} (Copy)`, { ...source.config });
    }
  }, [profiles, addProfile]);

  const toggleActive = useCallback((id: string) => {
    setProfiles((prev) =>
      prev.map((p) => ({ ...p, active: p.id === id }))
    );
  }, []);

  const updateConfig = useCallback((key: keyof StyleConfig, value: unknown) => {
    setProfiles((prev) =>
      prev.map((p) =>
        p.active ? { ...p, config: { ...p.config, [key]: value } } : p
      )
    );
  }, []);

  const Section = ({ id, title, icon: Icon, children }: { id: string; title: string; icon: typeof Palette; children: React.ReactNode }) => {
    const expanded = expandedSection === id;
    return (
      <div className="border border-white/5 rounded-xl overflow-hidden">
        <button
          onClick={() => setExpandedSection(expanded ? null : id)}
          className="w-full flex items-center gap-2 px-3 py-2.5 hover:bg-white/5 transition-colors"
        >
          <Icon className="w-3.5 h-3.5 text-amber-400/70" />
          <span className="text-xs font-medium text-white/70 flex-1 text-left">{title}</span>
          {expanded ? <ChevronDown className="w-3 h-3 text-white/30" /> : <ChevronRight className="w-3 h-3 text-white/30" />}
        </button>
        {expanded && <div className="px-3 pb-3 space-y-3">{children}</div>}
      </div>
    );
  };

  const SelectField = ({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) => (
    <div>
      <label className="text-[10px] text-white/40 block mb-1">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white/80 outline-none focus:border-amber-500/50"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-[oklch(0.16_0.012_265)]">{o.label}</option>
        ))}
      </select>
    </div>
  );

  const SliderField = ({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) => (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className="text-[10px] text-white/40">{label}</label>
        <span className="text-[10px] text-amber-400/70 font-medium">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-amber-500"
      />
    </div>
  );

  if (!activeProfile) return null;

  const config = activeProfile.config;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white/90">Editing Style</h3>
            <p className="text-[10px] text-white/40">Configure how AI edits for you</p>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg text-white/40 hover:text-white/70 hover:bg-white/5 transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Profile selector */}
      <div className="px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {profiles.map((p) => (
            <button
              key={p.id}
              onClick={() => toggleActive(p.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors ${
                p.active
                  ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30"
                  : "bg-white/5 text-white/50 hover:bg-white/10"
              }`}
            >
              {p.active && <Power className="w-3 h-3" />}
              {p.name}
            </button>
          ))}
          <button
            onClick={() => addProfile("New Style")}
            className="flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-medium bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/60 transition-colors"
          >
            <Plus className="w-3 h-3" />
            New
          </button>
        </div>

        {/* Preset dropdown */}
        <div className="mt-2">
          <button
            onClick={() => setShowPresets(!showPresets)}
            className="flex items-center gap-1.5 text-[10px] text-amber-400/60 hover:text-amber-400 transition-colors"
          >
            <Copy className="w-3 h-3" />
            Start from a preset
            {showPresets ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          </button>
          {showPresets && (
            <div className="mt-2 grid grid-cols-2 gap-1">
              {Object.entries(DEFAULT_CONFIGS).map(([name, presetConfig]) => (
                <button
                  key={name}
                  onClick={() => {
                    setProfiles((prev) =>
                      prev.map((p) =>
                        p.active ? { ...p, config: { ...DEFAULT_STYLE, ...presetConfig } } : p
                      )
                    );
                    setShowPresets(false);
                  }}
                  className="px-2 py-1.5 rounded-lg bg-white/5 text-[10px] text-white/60 hover:bg-white/10 hover:text-white/80 transition-colors text-left"
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Config sections */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
        <Section id="pacing" title="Pacing & Rhythm" icon={Film}>
          <SelectField
            label="Overall Pacing"
            value={config.pacing}
            options={[
              { value: "fast", label: "Fast — Quick cuts, high energy" },
              { value: "moderate", label: "Moderate — Balanced flow" },
              { value: "slow", label: "Slow — Deliberate, cinematic" },
              { value: "adaptive", label: "Adaptive — Match content energy" },
            ]}
            onChange={(v) => updateConfig("pacing", v)}
          />
          <SliderField label="Cut Frequency" value={config.cutFrequency} min={1} max={10} onChange={(v) => updateConfig("cutFrequency", v)} />
          <SliderField label="Average Shot Duration (sec)" value={config.avgShotDuration} min={0.5} max={15} onChange={(v) => updateConfig("avgShotDuration", v)} />
        </Section>

        <Section id="transitions" title="Transitions" icon={Scissors}>
          <SelectField
            label="Transition Style"
            value={config.transitionStyle}
            options={[
              { value: "clean", label: "Clean — Simple cuts & fades" },
              { value: "dynamic", label: "Dynamic — Energetic transitions" },
              { value: "cinematic", label: "Cinematic — Film-style transitions" },
              { value: "glitch", label: "Glitch — Digital disruption" },
              { value: "seamless", label: "Seamless — Invisible transitions" },
              { value: "none", label: "None — Hard cuts only" },
            ]}
            onChange={(v) => updateConfig("transitionStyle", v)}
          />
          <SelectField
            label="Transition Frequency"
            value={config.transitionFrequency}
            options={[
              { value: "rare", label: "Rare — Only when needed" },
              { value: "moderate", label: "Moderate — At scene changes" },
              { value: "frequent", label: "Frequent — Every few cuts" },
            ]}
            onChange={(v) => updateConfig("transitionFrequency", v)}
          />
        </Section>

        <Section id="color" title="Color & Look" icon={Palette}>
          <SelectField
            label="Color Style"
            value={config.colorStyle}
            options={[
              { value: "natural", label: "Natural — True to source" },
              { value: "cinematic", label: "Cinematic — Film look" },
              { value: "warm", label: "Warm — Golden tones" },
              { value: "cool", label: "Cool — Blue tones" },
              { value: "desaturated", label: "Desaturated — Muted" },
              { value: "vivid", label: "Vivid — Punchy colors" },
              { value: "custom", label: "Custom — Manual control" },
            ]}
            onChange={(v) => updateConfig("colorStyle", v)}
          />
          <SliderField label="Contrast" value={config.contrastLevel} min={1} max={10} onChange={(v) => updateConfig("contrastLevel", v)} />
          <SliderField label="Saturation Boost" value={config.saturationBoost} min={-5} max={5} onChange={(v) => updateConfig("saturationBoost", v)} />
        </Section>

        <Section id="audio" title="Audio" icon={Volume2}>
          <SelectField
            label="Audio Style"
            value={config.audioStyle}
            options={[
              { value: "balanced", label: "Balanced — Even mix" },
              { value: "voice-forward", label: "Voice Forward — Prioritize speech" },
              { value: "music-forward", label: "Music Forward — Music dominant" },
              { value: "atmospheric", label: "Atmospheric — Ambient focus" },
              { value: "punchy", label: "Punchy — Dynamic, compressed" },
            ]}
            onChange={(v) => updateConfig("audioStyle", v)}
          />
          <SelectField
            label="Music Preference"
            value={config.musicType}
            options={[
              { value: "none", label: "None" },
              { value: "lo-fi", label: "Lo-fi" },
              { value: "cinematic", label: "Cinematic" },
              { value: "electronic", label: "Electronic" },
              { value: "acoustic", label: "Acoustic" },
              { value: "orchestral", label: "Orchestral" },
              { value: "custom", label: "Custom" },
            ]}
            onChange={(v) => updateConfig("musicType", v)}
          />
          <SliderField label="Ducking Intensity" value={config.duckingIntensity} min={1} max={10} onChange={(v) => updateConfig("duckingIntensity", v)} />
        </Section>

        <Section id="captions" title="Captions" icon={Type}>
          <SelectField
            label="Caption Style"
            value={config.captionStyle}
            options={[
              { value: "none", label: "None" },
              { value: "minimal", label: "Minimal — Clean, simple" },
              { value: "bold", label: "Bold — High impact" },
              { value: "animated", label: "Animated — Word by word" },
              { value: "karaoke", label: "Karaoke — Highlighted words" },
              { value: "elegant", label: "Elegant — Refined typography" },
            ]}
            onChange={(v) => updateConfig("captionStyle", v)}
          />
          <SelectField
            label="Position"
            value={config.captionPosition}
            options={[
              { value: "bottom", label: "Bottom" },
              { value: "center", label: "Center" },
              { value: "top", label: "Top" },
            ]}
            onChange={(v) => updateConfig("captionPosition", v)}
          />
          <SelectField
            label="Size"
            value={config.captionSize}
            options={[
              { value: "small", label: "Small" },
              { value: "medium", label: "Medium" },
              { value: "large", label: "Large" },
            ]}
            onChange={(v) => updateConfig("captionSize", v)}
          />
        </Section>

        <Section id="hook" title="Hook & Branding" icon={Zap}>
          <SelectField
            label="Hook Style"
            value={config.hookStyle}
            options={[
              { value: "direct", label: "Direct — Jump right in" },
              { value: "question", label: "Question — Engage curiosity" },
              { value: "statement", label: "Statement — Bold opening" },
              { value: "action", label: "Action — Start with motion" },
              { value: "visual", label: "Visual — Cinematic opening" },
            ]}
            onChange={(v) => updateConfig("hookStyle", v)}
          />
          <SelectField
            label="Intro Style"
            value={config.introStyle}
            options={[
              { value: "none", label: "None" },
              { value: "logo", label: "Logo Reveal" },
              { value: "text", label: "Text Intro" },
              { value: "animated", label: "Animated Intro" },
            ]}
            onChange={(v) => updateConfig("introStyle", v)}
          />
          <SelectField
            label="Outro Style"
            value={config.outroStyle}
            options={[
              { value: "none", label: "None" },
              { value: "subscribe", label: "Subscribe CTA" },
              { value: "logo", label: "Logo End" },
              { value: "fade", label: "Fade Out" },
            ]}
            onChange={(v) => updateConfig("outroStyle", v)}
          />
        </Section>
      </div>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-white/5">
        <div className="flex items-center gap-2">
          {editingId && (
            <>
              <button
                onClick={() => deleteProfile(editingId)}
                className="p-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => duplicateProfile(editingId)}
                className="p-2 rounded-lg bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/60 transition-colors"
              >
                <Copy className="w-4 h-4" />
              </button>
            </>
          )}
          <div className="flex-1" />
          <span className="text-[10px] text-white/30">
            {profiles.find((p) => p.active)?.name} active
          </span>
          <Check className="w-4 h-4 text-emerald-400" />
        </div>
      </div>
    </div>
  );
}
