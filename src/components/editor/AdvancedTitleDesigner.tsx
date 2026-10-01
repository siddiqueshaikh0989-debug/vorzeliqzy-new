import { useState } from "react";
import { useEditor } from "./EditorContext";
import { Type, Plus, Palette, Sparkles } from "lucide-react";

type Tab = "presets" | "layers" | "animation" | "style";

interface TitlePreset {
  id: string;
  name: string;
  desc: string;
  layers: number;
  animated: boolean;
}

const TITLE_PRESETS: TitlePreset[] = [
  { id: "minimal-clean", name: "Minimal Clean", desc: "Simple white text with subtle fade", layers: 1, animated: true },
  { id: "bold-statement", name: "Bold Statement", desc: "Large bold title with subtitle", layers: 2, animated: true },
  { id: "cinematic-reveal", name: "Cinematic Reveal", desc: "Letter-by-letter reveal with glow", layers: 1, animated: true },
  { id: "split-name", name: "Split Name Title", desc: "Name and title separated by line", layers: 2, animated: true },
  { id: "lower-third-modern", name: "Modern Lower Third", desc: "Clean bar with name and role", layers: 2, animated: true },
  { id: "chapter-marker", name: "Chapter Marker", desc: "Numbered chapter with underline", layers: 2, animated: true },
  { id: "kinetic-word", name: "Kinetic Word", desc: "Words appear with motion", layers: 1, animated: true },
  { id: "split-screen", name: "Split Screen Title", desc: "Title divided across screen halves", layers: 3, animated: true },
  { id: "neon-glow", name: "Neon Glow", desc: "Neon-style glowing text", layers: 1, animated: true },
  { id: "typewriter", name: "Typewriter", desc: "Typewriter-style text reveal", layers: 1, animated: true },
  { id: "ribbon", name: "Ribbon Title", desc: "Text on animated ribbon banner", layers: 2, animated: true },
  { id: "data-overlay", name: "Data Overlay", desc: "Info-style text with data points", layers: 3, animated: false },
];

const ANIMATION_TYPES = [
  { id: "character-by-character", label: "Character by Character", desc: "Each letter animates independently" },
  { id: "word-by-word", label: "Word by Word", desc: "Words appear sequentially" },
  { id: "line-by-line", label: "Line by Line", desc: "Text lines animate in order" },
  { id: "fade-scale", label: "Fade + Scale", desc: "Fade in with scale animation" },
  { id: "slide-bounce", label: "Slide + Bounce", desc: "Slide in with bounce physics" },
  { id: "glitch-reveal", label: "Glitch Reveal", desc: "Glitch effect text reveal" },
  { id: "stroke-draw", label: "Stroke Draw", desc: "Text outline draws on" },
  { id: "morph-in", label: "Morph In", desc: "Shape morphs into text" },
];

const STYLE_OPTIONS = [
  { label: "Font Weight", options: ["Thin", "Light", "Regular", "Medium", "Bold", "Black"] },
  { label: "Text Transform", options: ["None", "Uppercase", "Lowercase", "Capitalize"] },
  { label: "Shadow Style", options: ["None", "Soft", "Hard", "Glow", "Neon", "Long"] },
  { label: "Outline Style", options: ["None", "Thin", "Medium", "Thick", "Double"] },
];

export default function AdvancedTitleDesigner() {
  const { setActivePanel } = useEditor();
  const [tab, setTab] = useState<Tab>("presets");
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [titleText, setTitleText] = useState("Your Title Here");
  const [subtitleText, setSubtitleText] = useState("Subtitle");
  const [titleColor, setTitleColor] = useState("#FFFFFF");
  const [bgColor, setBgColor] = useState("#000000");
  const [bgOpacity, setBgOpacity] = useState(0);
  const [strokeWidth, setStrokeWidth] = useState(0);
  const [fontSize, setFontSize] = useState(48);
  const [letterSpacing, setLetterSpacing] = useState(0);
  const [lineHeight, setLineHeight] = useState(120);
  const [selectedStyle, setSelectedStyle] = useState<Record<string, string>>({
    "Font Weight": "Bold",
    "Text Transform": "None",
    "Shadow Style": "Soft",
    "Outline Style": "None",
  });

  const tabs: { key: Tab; label: string }[] = [
    { key: "presets", label: "Presets" },
    { key: "layers", label: "Layers" },
    { key: "animation", label: "Animation" },
    { key: "style", label: "Style" },
  ];

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#222]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500/20 to-purple-600/20 flex items-center justify-center">
            <Type size={16} className="text-violet-400" />
          </div>
          <span className="text-white font-semibold text-sm">Title Designer</span>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 font-medium">PREMIUM</span>
      </div>

      {/* Preview */}
      <div className="mx-3 mt-3 rounded-xl border border-[#222] overflow-hidden" style={{ backgroundColor: bgColor, opacity: 1 }}>
        <div className="relative w-full h-32 flex flex-col items-center justify-center px-4">
          <p
            className="font-bold text-center"
            style={{
              color: titleColor,
              fontSize: `${Math.min(fontSize, 28)}px`,
              letterSpacing: `${letterSpacing}px`,
              lineHeight: `${lineHeight}%`,
              textShadow: selectedStyle["Shadow Style"] !== "None" ? "0 2px 8px rgba(0,0,0,0.5)" : "none",
              WebkitTextStroke: selectedStyle["Outline Style"] !== "None" ? "1px rgba(255,255,255,0.3)" : "none",
              textTransform: selectedStyle["Text Transform"] === "Uppercase" ? "uppercase" : selectedStyle["Text Transform"] === "Lowercase" ? "lowercase" : "none",
            }}
          >
            {titleText}
          </p>
          <p className="text-[10px] text-gray-400 mt-1" style={{ textTransform: "none" }}>{subtitleText}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto px-2 py-2 gap-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
              tab === t.key
                ? "bg-violet-500/20 text-violet-400 border border-violet-500/30"
                : "text-gray-400 hover:text-gray-300 hover:bg-white/5"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {tab === "presets" && (
          <div className="grid grid-cols-2 gap-2">
            {TITLE_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => setSelectedPreset(p.id)}
                className={`flex flex-col items-start gap-1 p-3 rounded-xl border transition-all text-left ${
                  selectedPreset === p.id ? "border-violet-500/50 bg-violet-500/10" : "border-[#222] bg-[#111] hover:border-[#333]"
                }`}
              >
                <span className="text-[11px] text-white font-medium">{p.name}</span>
                <span className="text-[9px] text-gray-500">{p.desc}</span>
                <div className="flex gap-1 mt-1">
                  <span className="text-[8px] px-1 py-0.5 rounded bg-[#1a1a1a] text-gray-500">{p.layers} layer{p.layers > 1 ? "s" : ""}</span>
                  {p.animated && <span className="text-[8px] px-1 py-0.5 rounded bg-violet-500/10 text-violet-400">Animated</span>}
                </div>
              </button>
            ))}
          </div>
        )}

        {tab === "layers" && (
          <div className="space-y-3">
            <div className="bg-[#111] rounded-xl border border-[#222] p-3">
              <label className="text-[10px] text-gray-400 block mb-1">Title Text</label>
              <input value={titleText} onChange={(e) => setTitleText(e.target.value)} className="w-full bg-[#0a0a0a] border border-[#222] rounded-lg px-3 py-1.5 text-xs text-white focus:border-violet-500/50 focus:outline-none" />
            </div>
            <div className="bg-[#111] rounded-xl border border-[#222] p-3">
              <label className="text-[10px] text-gray-400 block mb-1">Subtitle</label>
              <input value={subtitleText} onChange={(e) => setSubtitleText(e.target.value)} className="w-full bg-[#0a0a0a] border border-[#222] rounded-lg px-3 py-1.5 text-xs text-white focus:border-violet-500/50 focus:outline-none" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-[#111] rounded-xl border border-[#222] p-3">
                <label className="text-[10px] text-gray-400 block mb-1">Font Size: {fontSize}px</label>
                <input type="range" min={12} max={120} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full h-1 accent-violet-500" />
              </div>
              <div className="bg-[#111] rounded-xl border border-[#222] p-3">
                <label className="text-[10px] text-gray-400 block mb-1">Letter Spacing: {letterSpacing}px</label>
                <input type="range" min={-5} max={20} value={letterSpacing} onChange={(e) => setLetterSpacing(Number(e.target.value))} className="w-full h-1 accent-violet-500" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-[#111] rounded-xl border border-[#222] p-3">
                <label className="text-[10px] text-gray-400 block mb-1">Title Color</label>
                <div className="flex items-center gap-2">
                  <input type="color" value={titleColor} onChange={(e) => setTitleColor(e.target.value)} className="w-6 h-6 rounded border border-[#333] cursor-pointer" />
                  <span className="text-[10px] text-gray-400">{titleColor}</span>
                </div>
              </div>
              <div className="bg-[#111] rounded-xl border border-[#222] p-3">
                <label className="text-[10px] text-gray-400 block mb-1">Background</label>
                <div className="flex items-center gap-2">
                  <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="w-6 h-6 rounded border border-[#333] cursor-pointer" />
                  <span className="text-[10px] text-gray-400">Opacity: {bgOpacity}%</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === "animation" && (
          <div className="space-y-2">
            {ANIMATION_TYPES.map((a) => (
              <button
                key={a.id}
                className="w-full flex items-center gap-3 p-3 rounded-xl border border-[#222] bg-[#111] hover:border-[#333] hover:bg-[#161616] transition-all text-left"
              >
                <div className="w-8 h-8 rounded-lg bg-violet-500/10 flex items-center justify-center">
                  <Sparkles size={14} className="text-violet-400" />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-white font-medium">{a.label}</p>
                  <p className="text-[10px] text-gray-500">{a.desc}</p>
                </div>
                <Plus size={14} className="text-gray-500" />
              </button>
            ))}
          </div>
        )}

        {tab === "style" && (
          <div className="space-y-3">
            {STYLE_OPTIONS.map((s) => (
              <div key={s.label} className="bg-[#111] rounded-xl border border-[#222] p-3">
                <p className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-2">{s.label}</p>
                <div className="flex flex-wrap gap-1">
                  {s.options.map((opt) => (
                    <button
                      key={opt}
                      onClick={() => setSelectedStyle((prev) => ({ ...prev, [s.label]: opt }))}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-medium transition-all ${
                        selectedStyle[s.label] === opt
                          ? "bg-violet-500/20 text-violet-400 border border-violet-500/30"
                          : "bg-[#0a0a0a] text-gray-400 border border-[#222] hover:border-[#333]"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
