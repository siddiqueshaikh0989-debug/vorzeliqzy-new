import { useState } from "react";
import { Music, Sparkles, Play, Pause, Wand2, ChevronRight, Clock } from "lucide-react";

interface StorySection {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  type: "opening" | "buildup" | "emotional" | "peak" | "ending" | "transition";
  mood: string;
  suggestedMusic: string;
  energy: number;
}

const STORY_SECTIONS: StorySection[] = [
  { id: "s1", name: "Opening Hook", startTime: "00:00", endTime: "00:05", type: "opening", mood: "Intriguing", suggestedMusic: "Mysterious ambient pad", energy: 30 },
  { id: "s2", name: "Introduction", startTime: "00:05", endTime: "00:15", type: "opening", mood: "Welcoming", suggestedMusic: "Light acoustic melody", energy: 40 },
  { id: "s3", name: "Building Context", startTime: "00:15", endTime: "00:30", type: "buildup", mood: "Curious", suggestedMusic: "Gentle piano with soft percussion", energy: 50 },
  { id: "s4", name: "Rising Tension", startTime: "00:30", endTime: "00:50", type: "buildup", mood: "Tense", suggestedMusic: "Building orchestral strings", energy: 65 },
  { id: "s5", name: "Emotional Core", startTime: "00:50", endTime: "01:10", type: "emotional", mood: "Heartfelt", suggestedMusic: "Solo piano with ambient textures", energy: 55 },
  { id: "s6", name: "Climax", startTime: "01:10", endTime: "01:25", type: "peak", mood: "Powerful", suggestedMusic: "Full orchestral crescendo", energy: 90 },
  { id: "s7", name: "Resolution", startTime: "01:25", endTime: "01:40", type: "ending", mood: "Satisfying", suggestedMusic: "Gentle piano resolution", energy: 45 },
  { id: "s8", name: "Closing", startTime: "01:40", endTime: "01:50", type: "ending", mood: "Final", suggestedMusic: "Soft fade with reverb tail", energy: 20 },
];

const ENERGY_COLORS: Record<number, string> = { 0: "bg-emerald-500", 30: "bg-emerald-400", 40: "bg-teal-400", 50: "bg-amber-400", 55: "bg-amber-500", 65: "bg-orange-400", 90: "bg-red-400", 20: "bg-emerald-300" };

const TYPE_ICONS: Record<string, string> = { opening: "🎬", buildup: "📈", emotional: "❤️", peak: "⚡", ending: "🔚", transition: "🔀" };

export function AIScoreDirector({ onClose }: { onClose: () => void }) {
  const [sections, setSections] = useState(STORY_SECTIONS);
  const [analyzing, setAnalyzing] = useState(false);
  const [selectedSection, setSelectedSection] = useState<string | null>(null);
  const [playingSection, setPlayingSection] = useState<string | null>(null);
  const [globalStyle, setGlobalStyle] = useState("cinematic");

  const analyze = () => {
    setAnalyzing(true);
    setTimeout(() => setAnalyzing(false), 2500);
  };

  const toggleSection = (id: string) => {
    setSelectedSection(selectedSection === id ? null : id);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Story energy waveform */}
      <div className="px-3 py-3 border-b border-border/30">
        <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold mb-2">Story Energy Arc</p>
        <div className="flex items-end gap-[2px] h-16 px-1">
          {sections.map((sec, i) => {
            const colorClass = ENERGY_COLORS[sec.energy] ?? "bg-ember";
            return (
              <div key={sec.id} className="flex-1 flex flex-col items-center gap-0.5">
                <div
                  className={`w-full rounded-t transition-all ${colorClass} opacity-80 hover:opacity-100 cursor-pointer`}
                  style={{ height: `${sec.energy * 0.55}px` }}
                  onClick={() => toggleSection(sec.id)}
                />
                <span className="text-[6px] text-muted-foreground">{TYPE_ICONS[sec.type]}</span>
              </div>
            );
          })}
        </div>
        <div className="flex justify-between text-[7px] text-muted-foreground mt-1 px-1">
          <span>00:00</span>
          <span>00:30</span>
          <span>01:00</span>
          <span>01:30</span>
          <span>01:50</span>
        </div>
      </div>

      {/* Style selector */}
      <div className="px-3 py-2 border-b border-border/30 flex gap-1">
        {["cinematic", "dramatic", "upbeat", "minimal", "epic"].map(style => (
          <button
            key={style}
            onClick={() => setGlobalStyle(style)}
            className={`px-2 py-1 rounded-lg text-[9px] font-semibold capitalize transition-all ${
              globalStyle === style ? "bg-ember/20 text-ember" : "bg-surface-raised text-muted-foreground hover:text-foreground"
            }`}
          >
            {style}
          </button>
        ))}
      </div>

      {/* Sections list */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-3 space-y-2">
        <div className="flex items-center justify-between mb-1">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Score Structure</p>
          <button
            onClick={analyze}
            disabled={analyzing}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-ember/10 text-ember text-[9px] font-semibold hover:bg-ember/20 transition-colors"
          >
            {analyzing ? <div className="w-2.5 h-2.5 border-2 border-ember/30 border-t-ember rounded-full animate-spin" /> : <Wand2 className="size-2.5" />}
            {analyzing ? "Analyzing..." : "AI Analyze"}
          </button>
        </div>

        {sections.map((section, i) => {
          const isSelected = selectedSection === section.id;
          return (
            <div key={section.id} className="space-y-1">
              <button
                onClick={() => toggleSection(section.id)}
                className={`w-full p-2.5 rounded-xl border text-left transition-all ${
                  isSelected
                    ? "border-ember/60 bg-ember/10"
                    : "border-border/30 bg-surface-raised hover:border-border/50"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm">{TYPE_ICONS[section.type]}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-[10px] font-bold text-foreground truncate">{section.name}</p>
                      <span className="text-[8px] px-1 py-0.5 rounded bg-surface text-muted-foreground uppercase">{section.type}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[8px] text-muted-foreground flex items-center gap-0.5">
                        <Clock className="size-2" /> {section.startTime} — {section.endTime}
                      </span>
                      <span className="text-[8px] text-muted-foreground">Mood: {section.mood}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="w-10 h-1.5 bg-surface rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${ENERGY_COLORS[section.energy] ?? "bg-ember"}`}
                        style={{ width: `${section.energy}%` }}
                      />
                    </div>
                    <span className="text-[7px] text-muted-foreground">{section.energy}% energy</span>
                  </div>
                </div>
              </button>

              {/* Expanded details */}
              {isSelected && (
                <div className="ml-5 p-2.5 rounded-xl bg-surface border border-border/30 space-y-2">
                  <div>
                    <p className="text-[9px] text-muted-foreground uppercase mb-1">Suggested Music</p>
                    <p className="text-[10px] text-foreground/80">{section.suggestedMusic}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={(e) => { e.stopPropagation(); setPlayingSection(playingSection === section.id ? null : section.id); }}
                      className="flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-raised border border-border/30 text-[9px] text-foreground hover:bg-surface transition-colors"
                    >
                      {playingSection === section.id ? <Pause className="size-2.5" /> : <Play className="size-2.5" />}
                      {playingSection === section.id ? "Stop" : "Preview"}
                    </button>
                    <button className="flex items-center gap-1 px-2 py-1 rounded-lg bg-ember/10 text-ember text-[9px] font-semibold hover:bg-ember/20 transition-colors">
                      <Music className="size-2.5" /> Find Music
                    </button>
                    <button className="flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-raised border border-border/30 text-[9px] text-foreground hover:bg-surface transition-colors">
                      <Sparkles className="size-2.5" /> Generate
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Apply */}
      <div className="p-3 border-t border-border/30">
        <button className="w-full py-2.5 rounded-xl bg-ember text-[11px] font-bold text-white hover:bg-ember/90 transition-all flex items-center justify-center gap-2">
          <Music className="size-3.5" />
          Apply Score Structure to Timeline
        </button>
      </div>
    </div>
  );
}
