import { useState } from "react";
import { useEditor } from "./EditorContext";
import { Layers, Type, Pen, Triangle, Zap, Star, RotateCcw, Plus, BarChart3 } from "lucide-react";

type Tab = "shapes" | "text" | "callouts" | "infographics" | "presets";

const SHAPE_LAYERS = [
  { id: "rect", label: "Rectangle", icon: "◻️" },
  { id: "circle", label: "Circle", icon: "⭕" },
  { id: "triangle", label: "Triangle", icon: "🔺" },
  { id: "star", label: "Star", icon: "⭐" },
  { id: "diamond", label: "Diamond", icon: "💎" },
  { id: "hexagon", label: "Hexagon", icon: "⬡" },
  { id: "arrow", label: "Arrow Path", icon: "➡️" },
  { id: "wave-path", label: "Wave Path", icon: "〰️" },
  { id: "spiral", label: "Spiral", icon: "🌀" },
  { id: "heart", label: "Heart", icon: "❤️" },
  { id: "arrow-shape", label: "Chevron", icon: "⧽" },
  { id: "blob", label: "Blob", icon: "🫧" },
];

const TEXT_EFFECTS = [
  { id: "text-on-path", label: "Text on Path", desc: "Place text along a curved or custom path", tier: "premium" },
  { id: "multi-layer", label: "Multi-Layer Title", desc: "Stack multiple text layers with offsets", tier: "premium" },
  { id: "character-anim", label: "Character Animation", desc: "Animate individual characters", tier: "premium" },
  { id: "word-by-word", label: "Word by Word", desc: "Reveal text one word at a time", tier: "premium" },
  { id: "line-by-line", label: "Line by Line", desc: "Reveal text line by line", tier: "premium" },
  { id: "custom-easing", label: "Custom Easing", desc: "Bezier curve text animation timing", tier: "premium" },
  { id: "outline-glow", label: "Outline + Glow", desc: "Advanced text outlines with glow", tier: "premium" },
  { id: "text-shadow-pro", label: "Pro Shadow", desc: "Multi-layer text shadows", tier: "premium" },
  { id: "gradient-text", label: "Gradient Text", desc: "Multi-stop gradient on text", tier: "premium" },
  { id: "3d-text-extrude", label: "Text Extrude", desc: "Simulated 3D text depth", tier: "premium" },
];

const CALLOUT_TYPES = [
  { id: "animated-arrow", label: "Animated Arrow Callout", anim: "Path animation" },
  { id: "pop-bubble", label: "Pop-up Bubble", anim: "Elastic pop" },
  { id: "circle-pulse", label: "Circle Highlight", anim: "Pulse animation" },
  { id: "bracket-anim", label: "Animated Bracket", anim: "Draw-on" },
  { id: "underline-draw", label: "Draw-on Underline", anim: "Stroke draw" },
  { id: "underline-expand", label: "Expanding Underline", anim: "Width expand" },
  { id: "sticker-style", label: "Sticker Style", anim: "Bounce in" },
  { id: "pointer-hand", label: "Pointer Hand", anim: "Point and shake" },
];

const INFOGRAPHICS = [
  { id: "bar-chart", label: "Animated Bar Chart", desc: "Horizontal bars with values" },
  { id: "pie-chart", label: "Pie Chart", desc: "Animated pie/donut chart" },
  { id: "line-chart", label: "Line Graph", desc: "Animated line graph" },
  { id: "progress-bar", label: "Progress Bar", desc: "Animated progress indicator" },
  { id: "counter", label: "Number Counter", desc: "Counting number animation" },
  { id: "timeline-graphic", label: "Timeline Graphic", desc: "Step-by-step timeline" },
  { id: "comparison", label: "Before / After", desc: "Split comparison graphic" },
  { id: "icon-grid", label: "Icon Grid", desc: "Animated icon grid layout" },
];

const MOTION_PRESETS = [
  { id: "smooth-enter", label: "Smooth Enter", desc: "Scale 0→100 + fade with ease" },
  { id: "bounce-in", label: "Bounce In", desc: "Overshoot bounce animation" },
  { id: "elastic-pop", label: "Elastic Pop", desc: "Elastic spring animation" },
  { id: "slide-spring", label: "Slide Spring", desc: "Slide with spring physics" },
  { id: "flip-reveal", label: "Flip Reveal", desc: "3D flip reveal" },
  { id: "spin-settle", label: "Spin Settle", desc: "Spin and settle in place" },
  { id: "morph-shape", label: "Morph Shape", desc: "Shape morphing between forms" },
  { id: "path-draw", label: "Path Draw", desc: "Stroke draw-on animation" },
  { id: "parallax-drift", label: "Parallax Drift", desc: "Layered parallax movement" },
  { id: "kinetic-text", label: "Kinetic Text", desc: "Dynamic text arrangement" },
];

export default function AdvancedMotionGraphics() {
  const [tab, setTab] = useState<Tab>("shapes");
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [layerCount, setLayerCount] = useState(0);

  const tabs: { key: Tab; label: string; icon: typeof Layers }[] = [
    { key: "shapes", label: "Shapes", icon: Triangle },
    { key: "text", label: "Text FX", icon: Type },
    { key: "callouts", label: "Callouts", icon: Pen },
    { key: "infographics", label: "Infographics", icon: BarChart3 },
    { key: "presets", label: "Presets", icon: Zap },
  ];

  const handleAdd = (id: string) => {
    setSelectedItem(id);
    setLayerCount((c) => c + 1);
  };

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#222]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500/20 to-purple-600/20 flex items-center justify-center">
            <Layers size={16} className="text-violet-400" />
          </div>
          <span className="text-white font-semibold text-sm">Motion Graphics</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-gray-500">{layerCount} layers</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 font-medium">PREMIUM</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto px-2 py-2 gap-1 border-b border-[#1a1a1a]">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
              tab === t.key
                ? "bg-violet-500/20 text-violet-400 border border-violet-500/30"
                : "text-gray-400 hover:text-gray-300 hover:bg-white/5"
            }`}
          >
            <t.icon size={13} />
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {tab === "shapes" && (
          <div className="grid grid-cols-3 gap-2">
            {SHAPE_LAYERS.map((s) => (
              <button
                key={s.id}
                onClick={() => handleAdd(s.id)}
                className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all ${
                  selectedItem === s.id ? "border-violet-500/50 bg-violet-500/10" : "border-[#222] bg-[#111] hover:border-[#333] hover:bg-[#161616]"
                }`}
              >
                <span className="text-2xl">{s.icon}</span>
                <span className="text-[10px] text-gray-400">{s.label}</span>
              </button>
            ))}
          </div>
        )}

        {tab === "text" && (
          <div className="space-y-2">
            {TEXT_EFFECTS.map((t) => (
              <button
                key={t.id}
                onClick={() => handleAdd(t.id)}
                className="w-full flex items-center gap-3 p-3 rounded-xl border border-[#222] bg-[#111] hover:border-[#333] hover:bg-[#161616] transition-all text-left"
              >
                <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
                  <Type size={18} className="text-violet-400" />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-white font-medium">{t.label}</p>
                  <p className="text-[10px] text-gray-500">{t.desc}</p>
                </div>
                <Plus size={14} className="text-gray-500" />
              </button>
            ))}
          </div>
        )}

        {tab === "callouts" && (
          <div className="space-y-2">
            {CALLOUT_TYPES.map((c) => (
              <button
                key={c.id}
                onClick={() => handleAdd(c.id)}
                className="w-full flex items-center gap-3 p-3 rounded-xl border border-[#222] bg-[#111] hover:border-[#333] hover:bg-[#161616] transition-all text-left"
              >
                <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                  <Pen size={18} className="text-amber-400" />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-white font-medium">{c.label}</p>
                  <p className="text-[10px] text-gray-500">{c.anim}</p>
                </div>
                <Plus size={14} className="text-gray-500" />
              </button>
            ))}
          </div>
        )}

        {tab === "infographics" && (
          <div className="space-y-2">
            {INFOGRAPHICS.map((ig) => (
              <button
                key={ig.id}
                onClick={() => handleAdd(ig.id)}
                className="w-full flex items-center gap-3 p-3 rounded-xl border border-[#222] bg-[#111] hover:border-[#333] hover:bg-[#161616] transition-all text-left"
              >
                <div className="w-10 h-10 rounded-lg bg-cyan-500/10 flex items-center justify-center">
                  <Star size={18} className="text-cyan-400" />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-white font-medium">{ig.label}</p>
                  <p className="text-[10px] text-gray-500">{ig.desc}</p>
                </div>
                <Plus size={14} className="text-gray-500" />
              </button>
            ))}
          </div>
        )}

        {tab === "presets" && (
          <div className="grid grid-cols-2 gap-2">
            {MOTION_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => handleAdd(p.id)}
                className="flex flex-col items-center gap-1.5 p-3 rounded-xl border border-[#222] bg-[#111] hover:border-[#333] hover:bg-[#161616] transition-all"
              >
                <div className="w-10 h-10 rounded-lg bg-pink-500/10 flex items-center justify-center">
                  <Zap size={16} className="text-pink-400" />
                </div>
                <span className="text-[10px] text-gray-300 font-medium">{p.label}</span>
                <span className="text-[9px] text-gray-500 text-center">{p.desc}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}


