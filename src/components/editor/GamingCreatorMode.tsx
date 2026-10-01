import { useState, useCallback } from "react";
import {
  Gamepad2, Sparkles, Music, Film, Wand2, Scissors,
  Trophy, Zap, Layout, Star, Clock, Copy, Play,
  ChevronRight, Crown, MonitorPlay, Swords, Target,
} from "lucide-react";

/* ─── Types ─── */

type GameStyle = "montage" | "highlight" | "review" | "funny" | "competitive" | "tutorial";

interface GameTemplate {
  id: string;
  name: string;
  desc: string;
  style: GameStyle;
  icon: typeof Gamepad2;
  tier: "free" | "premium" | "premium_plus";
}

interface HighlightResult {
  id: string;
  time: string;
  label: string;
  score: number;
  type: "kill" | "win" | "funny" | "skill" | "team";
}

/* ─── Templates ─── */

const GAME_TEMPLATES: GameTemplate[] = [
  { id: "frag-montage", name: "Frag Montage", desc: "Fast-paced kill compilation", style: "montage", icon: Swords, tier: "free" },
  { id: "win-montage", name: "Victory Montage", desc: "Best wins and clutches", style: "montage", icon: Trophy, tier: "free" },
  { id: "funny-moments", name: "Funny Moments", desc: "Comedic compilation", style: "funny", icon: Gamepad2, tier: "free" },
  { id: "skill-highlight", name: "Skill Highlights", desc: "Showcase best plays", style: "highlight", icon: Target, tier: "premium" },
  { id: "beat-sync", name: "Beat Sync Montage", desc: "Cuts synced to music beats", style: "montage", icon: Music, tier: "premium" },
  { id: "competitive", name: "Competitive Reel", desc: "Tournament highlights", style: "competitive", icon: Trophy, tier: "premium" },
  { id: "review", name: "Game Review", desc: "Analytical breakdown", style: "review", icon: MonitorPlay, tier: "premium" },
  { id: "ai-montage", name: "AI Auto Montage", desc: "AI picks the best moments", style: "montage", icon: Sparkles, tier: "premium_plus" },
  { id: "ai-hype", name: "AI Hype Reel", desc: "AI creates hype content", style: "competitive", icon: Zap, tier: "premium_plus" },
];

const HIGHLIGHT_RESULTS: HighlightResult[] = [
  { id: "h1", time: "0:32", label: "Quad Kill", score: 98, type: "kill" },
  { id: "h2", time: "1:15", label: "Clutch 1v3", score: 95, type: "win" },
  { id: "h3", time: "2:44", label: "Funny Fail", score: 87, type: "funny" },
  { id: "h4", time: "3:08", label: "Ace", score: 96, type: "skill" },
  { id: "h5", time: "4:21", label: "Team Wipe", score: 92, type: "team" },
  { id: "h6", time: "5:55", label: "Insane Shot", score: 99, type: "skill" },
  { id: "h7", time: "7:12", label: "Victory", score: 90, type: "win" },
];

const STYLE_COLORS: Record<string, string> = {
  kill: "bg-red-500/20 text-red-400",
  win: "bg-emerald-500/20 text-emerald-400",
  funny: "bg-yellow-500/20 text-yellow-400",
  skill: "bg-purple-500/20 text-purple-400",
  team: "bg-blue-500/20 text-blue-400",
};

/* ─── Component ─── */

export function GamingCreatorMode({ onClose }: { onClose: () => void }) {
  const [view, setView] = useState<"templates" | "highlights" | "beat-sync" | "settings">("templates");
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [highlights, setHighlights] = useState<HighlightResult[]>(HIGHLIGHT_RESULTS);
  const [selectedHighlights, setSelectedHighlights] = useState<Set<string>>(new Set(["h1", "h2", "h4", "h6"]));
  const [beatBPM, setBeatBPM] = useState(128);
  const [beatSnap, setBeatSnap] = useState(true);
  const [facecamLayout, setFacecamLayout] = useState<"none" | "corner" | "side" | "pip">("corner");
  const [effectsIntensity, setEffectsIntensity] = useState(7);
  const [autoHighlight, setAutoHighlight] = useState(false);

  const toggleHighlight = useCallback((id: string) => {
    setSelectedHighlights((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const addAllHighlights = useCallback(() => {
    setSelectedHighlights(new Set(highlights.map((h) => h.id)));
  }, [highlights]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-red-500 to-orange-600 flex items-center justify-center">
            <Gamepad2 className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white/90">Gaming Creator</h3>
            <p className="text-[10px] text-white/40">Gaming edit templates & tools</p>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg text-white/40 hover:text-white/70 hover:bg-white/5 transition-colors">
          ×
        </button>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 px-4 py-2 border-b border-white/5">
        {[
          { id: "templates" as const, label: "Templates", icon: Layout },
          { id: "highlights" as const, label: "Highlights", icon: Star },
          { id: "beat-sync" as const, label: "Beat Sync", icon: Music },
          { id: "settings" as const, label: "Settings", icon: Zap },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setView(tab.id)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
              view === tab.id ? "bg-red-500/15 text-red-400" : "text-white/40 hover:text-white/60 hover:bg-white/5"
            }`}
          >
            <tab.icon className="w-3 h-3" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {view === "templates" && (
          <div className="space-y-2">
            {GAME_TEMPLATES.map((t) => {
              const Icon = t.icon;
              const isSelected = selectedTemplate === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setSelectedTemplate(isSelected ? null : t.id)}
                  className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl border transition-all ${
                    isSelected
                      ? "border-red-500/30 bg-red-500/10"
                      : "border-white/5 bg-white/[0.02] hover:bg-white/5"
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-white/60" />
                  </div>
                  <div className="flex-1 text-left">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-white/80">{t.name}</span>
                      {t.tier === "premium" && <span className="px-1 py-0.5 rounded text-[8px] font-bold bg-amber-500/20 text-amber-400">PRO</span>}
                      {t.tier === "premium_plus" && <span className="px-1 py-0.5 rounded text-[8px] font-bold bg-purple-500/20 text-purple-400">BLACK</span>}
                    </div>
                    <span className="text-[10px] text-white/40">{t.desc}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-white/20" />
                </button>
              );
            })}
          </div>
        )}

        {view === "highlights" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-semibold text-white/60 uppercase tracking-wider">Detected Highlights</h4>
              <div className="flex gap-1">
                <button
                  onClick={() => setAutoHighlight(!autoHighlight)}
                  className={`px-2 py-1 rounded text-[10px] font-medium transition-colors ${
                    autoHighlight ? "bg-emerald-500/20 text-emerald-400" : "bg-white/5 text-white/40 hover:bg-white/10"
                  }`}
                >
                  {autoHighlight ? "Auto: ON" : "Auto: OFF"}
                </button>
                <button onClick={addAllHighlights} className="px-2 py-1 rounded text-[10px] font-medium bg-white/5 text-white/40 hover:bg-white/10 transition-colors">
                  Select All
                </button>
              </div>
            </div>

            {highlights.map((h) => {
              const selected = selectedHighlights.has(h.id);
              return (
                <button
                  key={h.id}
                  onClick={() => toggleHighlight(h.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all ${
                    selected ? "border-emerald-500/30 bg-emerald-500/5" : "border-white/5 bg-white/[0.02] hover:bg-white/5"
                  }`}
                >
                  <div className={`w-2 h-2 rounded-full ${selected ? "bg-emerald-400" : "bg-white/20"}`} />
                  <div className="flex-1 text-left">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-white/70">{h.label}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-medium ${STYLE_COLORS[h.type]}`}>{h.type}</span>
                    </div>
                    <span className="text-[10px] text-white/30">{h.time}</span>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center gap-1">
                      <Star className="w-3 h-3 text-amber-400" />
                      <span className="text-[11px] font-semibold text-amber-400">{h.score}</span>
                    </div>
                  </div>
                </button>
              );
            })}

            {selectedHighlights.size > 0 && (
              <button className="w-full py-2.5 rounded-xl bg-gradient-to-r from-red-500 to-orange-500 text-white text-xs font-semibold hover:opacity-90 transition-opacity">
                Create Montage ({selectedHighlights.size} clips)
              </button>
            )}
          </div>
        )}

        {view === "beat-sync" && (
          <div className="space-y-4">
            <div className="bg-white/[0.03] rounded-xl p-4 space-y-4">
              <h4 className="text-xs font-semibold text-white/70">Beat Detection</h4>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] text-white/40">Detected BPM</span>
                  <span className="text-sm font-bold text-red-400">{beatBPM}</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={200}
                  value={beatBPM}
                  onChange={(e) => setBeatBPM(Number(e.target.value))}
                  className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-red-500"
                />
                <div className="flex justify-between mt-1">
                  <span className="text-[9px] text-white/20">60</span>
                  <span className="text-[9px] text-white/20">200</span>
                </div>
              </div>

              {/* Beat grid preview */}
              <div className="bg-black/30 rounded-lg p-3">
                <div className="flex items-end gap-1 h-12">
                  {Array.from({ length: 32 }, (_, i) => {
                    const isBeat = i % 4 === 0;
                    const isSnare = i % 8 === 4;
                    const height = isBeat ? 48 : isSnare ? 32 : 12 + Math.random() * 8;
                    return (
                      <div
                        key={i}
                        className={`flex-1 rounded-sm transition-all ${
                          isBeat ? "bg-red-500" : isSnare ? "bg-orange-500/60" : "bg-white/15"
                        }`}
                        style={{ height: `${height}%` }}
                      />
                    );
                  })}
                </div>
                <p className="text-[9px] text-white/30 mt-2 text-center">Beat grid · {beatBPM} BPM · 32 steps</p>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-white/50">Snap cuts to beats</span>
                <button
                  onClick={() => setBeatSnap(!beatSnap)}
                  className={`w-10 h-5 rounded-full transition-colors ${beatSnap ? "bg-red-500" : "bg-white/10"}`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${beatSnap ? "translate-x-5.5" : "translate-x-0.5"}`} />
                </button>
              </div>
            </div>

            <button className="w-full py-2.5 rounded-xl bg-gradient-to-r from-red-500 to-orange-500 text-white text-xs font-semibold hover:opacity-90 transition-opacity">
              Sync Timeline to Beat
            </button>
          </div>
        )}

        {view === "settings" && (
          <div className="space-y-4">
            <div className="bg-white/[0.03] rounded-xl p-4 space-y-3">
              <h4 className="text-xs font-semibold text-white/70">Facecam Layout</h4>
              <div className="grid grid-cols-4 gap-1">
                {(["none", "corner", "side", "pip"] as const).map((layout) => (
                  <button
                    key={layout}
                    onClick={() => setFacecamLayout(layout)}
                    className={`py-2 rounded-lg text-[10px] font-medium capitalize transition-colors ${
                      facecamLayout === layout ? "bg-red-500/20 text-red-400" : "bg-white/5 text-white/40 hover:bg-white/10"
                    }`}
                  >
                    {layout}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white/[0.03] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-white/70">Effects Intensity</h4>
                <span className="text-xs font-bold text-red-400">{effectsIntensity}/10</span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={effectsIntensity}
                onChange={(e) => setEffectsIntensity(Number(e.target.value))}
                className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-red-500"
              />
              <div className="flex justify-between text-[9px] text-white/20">
                <span>Subtle</span>
                <span>Intense</span>
              </div>
            </div>

            <div className="bg-white/[0.03] rounded-xl p-4 space-y-3">
              <h4 className="text-xs font-semibold text-white/70">Quick Effects</h4>
              <div className="grid grid-cols-2 gap-1.5">
                {["Glitch", "RGB Split", "Shake", "Flash", "Speed Ramp", "Zoom Hit", "VHS", "Film Grain"].map((fx) => (
                  <button key={fx} className="px-2 py-1.5 rounded-lg bg-white/5 text-[10px] text-white/50 hover:bg-white/10 transition-colors">
                    {fx}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
