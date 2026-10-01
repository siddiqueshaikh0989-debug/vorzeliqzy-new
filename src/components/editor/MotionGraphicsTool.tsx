import { useState } from "react";
import { useEditor } from "./EditorContext";
import { Shapes, MessageSquare, Type, Image, RotateCcw, Plus, ChevronDown } from "lucide-react";

/* ─── Shape definitions ─── */
const SHAPES = [
  { id: "rect", label: "Rectangle", icon: "◻️" },
  { id: "circle", label: "Circle", icon: "⭕" },
  { id: "triangle", label: "Triangle", icon: "🔺" },
  { id: "star", label: "Star", icon: "⭐" },
  { id: "diamond", label: "Diamond", icon: "💎" },
  { id: "hexagon", label: "Hexagon", icon: "⬡" },
  { id: "arrow-shape", label: "Arrow", icon: "➡️" },
  { id: "line", label: "Line", icon: "➖" },
  { id: "ellipse", label: "Ellipse", icon: "⬭" },
  { id: "pentagon", label: "Pentagon", icon: "⬠" },
  { id: "rounded-rect", label: "Rounded Rect", icon: "▢" },
  { id: "cross", label: "Cross", icon: "➕" },
];

const CALLOUTS = [
  { id: "callout-bubble", label: "Speech Bubble", anim: "Pop In" },
  { id: "callout-arrow", label: "Arrow Callout", anim: "Slide In" },
  { id: "callout-rect", label: "Rectangular Callout", anim: "Fade In" },
  { id: "callout-rounded", label: "Rounded Callout", anim: "Elastic" },
  { id: "callout-bracket", label: "Bracket Callout", anim: "Scale" },
  { id: "callout-underline", label: "Underline Callout", anim: "Wipe" },
];

const LOWER_THIRDS = [
  { id: "lt-modern", label: "Modern Lower Third", desc: "Clean bar with name + title" },
  { id: "lt-minimal", label: "Minimal", desc: "Simple text with accent line" },
  { id: "lt-bold", label: "Bold Bar", desc: "Solid background bar" },
  { id: "lt-gradient", label: "Gradient", desc: "Gradient background" },
  { id: "lt-split", label: "Split", desc: "Name and title separated" },
  { id: "lt-rounded", label: "Rounded", desc: "Rounded pill shape" },
];

const ANIMATED_LOGOS = [
  { id: "logo-fade", label: "Fade In", desc: "Logo fades in with scale" },
  { id: "logo-spin", label: "Spin In", desc: "Logo spins into view" },
  { id: "logo-bounce", label: "Bounce", desc: "Logo bounces into place" },
  { id: "logo-glow", label: "Glow", desc: "Logo appears with glow" },
  { id: "logo-slide", label: "Slide", desc: "Logo slides from edge" },
  { id: "logo-morph", label: "Morph", desc: "Shape morphs into logo" },
];

const MOTION_PRESETS = [
  { id: "pulse", label: "Pulse", desc: "Gentle breathing animation" },
  { id: "float", label: "Float", desc: "Gentle floating motion" },
  { id: "wiggle", label: "Wiggle", desc: "Quick shake motion" },
  { id: "rotate-slow", label: "Slow Rotate", desc: "Continuous slow rotation" },
  { id: "bounce-soft", label: "Soft Bounce", desc: "Gentle bouncing" },
  { id: "shimmer", label: "Shimmer", desc: "Light shimmer effect" },
  { id: "wave", label: "Wave", desc: "Wave-like motion" },
  { id: "orbit", label: "Orbit", desc: "Circular orbit motion" },
];

type Tab = "shapes" | "callouts" | "lower-thirds" | "logos" | "presets";

export default function MotionGraphicsTool() {
  const { setActivePanel } = useEditor();
  const [tab, setTab] = useState<Tab>("shapes");
  const [selectedShape, setSelectedShape] = useState<string | null>(null);
  const [color, setColor] = useState("#FFB800");
  const [opacity, setOpacity] = useState(100);
  const [scale, setScale] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [addedItems, setAddedItems] = useState<{ id: string; label: string; type: string }[]>([]);

  const tabs: { key: Tab; label: string; icon: typeof Shapes }[] = [
    { key: "shapes", label: "Shapes", icon: Shapes },
    { key: "callouts", label: "Callouts", icon: MessageSquare },
    { key: "lower-thirds", label: "Lower Thirds", icon: Type },
    { key: "logos", label: "Logos", icon: Image },
    { key: "presets", label: "Motion", icon: RotateCcw },
  ];

  const handleAdd = (id: string, label: string, type: string) => {
    setSelectedShape(id);
    setAddedItems((prev) => [...prev, { id: `${id}-${Date.now()}`, label, type }]);
  };

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#222]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-600/20 flex items-center justify-center">
            <Shapes size={16} className="text-amber-400" />
          </div>
          <span className="text-white font-semibold text-sm">Motion Graphics</span>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-medium">FREE</span>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto px-2 py-2 gap-1 border-b border-[#1a1a1a]">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
              tab === t.key
                ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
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
        {/* Shapes */}
        {tab === "shapes" && (
          <>
            <p className="text-xs text-gray-500 mb-2">Click to add a shape to the timeline</p>
            <div className="grid grid-cols-3 gap-2">
              {SHAPES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => handleAdd(s.id, s.label, "shape")}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all ${
                    selectedShape === s.id
                      ? "border-amber-500/50 bg-amber-500/10"
                      : "border-[#222] bg-[#111] hover:border-[#333] hover:bg-[#161616]"
                  }`}
                >
                  <span className="text-2xl">{s.icon}</span>
                  <span className="text-[10px] text-gray-400">{s.label}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {/* Callouts */}
        {tab === "callouts" && (
          <>
            <p className="text-xs text-gray-500 mb-2">Animated callout graphics</p>
            <div className="space-y-2">
              {CALLOUTS.map((c) => (
                <button
                  key={c.id}
                  onClick={() => handleAdd(c.id, c.label, "callout")}
                  className="w-full flex items-center gap-3 p-3 rounded-xl border border-[#222] bg-[#111] hover:border-[#333] hover:bg-[#161616] transition-all text-left"
                >
                  <div className="w-10 h-10 rounded-lg bg-orange-500/10 flex items-center justify-center text-orange-400">
                    <MessageSquare size={18} />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-white font-medium">{c.label}</p>
                    <p className="text-[10px] text-gray-500">Animation: {c.anim}</p>
                  </div>
                  <Plus size={14} className="text-gray-500" />
                </button>
              ))}
            </div>
          </>
        )}

        {/* Lower Thirds */}
        {tab === "lower-thirds" && (
          <>
            <p className="text-xs text-gray-500 mb-2">Professional lower-third graphics</p>
            <div className="space-y-2">
              {LOWER_THIRDS.map((lt) => (
                <button
                  key={lt.id}
                  onClick={() => handleAdd(lt.id, lt.label, "lower-third")}
                  className="w-full flex items-center gap-3 p-3 rounded-xl border border-[#222] bg-[#111] hover:border-[#333] hover:bg-[#161616] transition-all text-left"
                >
                  <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                    <div className="w-8 h-3 bg-amber-400/60 rounded" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-white font-medium">{lt.label}</p>
                    <p className="text-[10px] text-gray-500">{lt.desc}</p>
                  </div>
                  <Plus size={14} className="text-gray-500" />
                </button>
              ))}
            </div>
          </>
        )}

        {/* Animated Logos */}
        {tab === "logos" && (
          <>
            <p className="text-xs text-gray-500 mb-2">Logo animation presets</p>
            <div className="space-y-2">
              {ANIMATED_LOGOS.map((l) => (
                <button
                  key={l.id}
                  onClick={() => handleAdd(l.id, l.label, "logo")}
                  className="w-full flex items-center gap-3 p-3 rounded-xl border border-[#222] bg-[#111] hover:border-[#333] hover:bg-[#161616] transition-all text-left"
                >
                  <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
                    <Image size={18} className="text-purple-400" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-white font-medium">{l.label}</p>
                    <p className="text-[10px] text-gray-500">{l.desc}</p>
                  </div>
                  <Plus size={14} className="text-gray-500" />
                </button>
              ))}
            </div>
          </>
        )}

        {/* Motion Presets */}
        {tab === "presets" && (
          <>
            <p className="text-xs text-gray-500 mb-2">Reusable motion presets for any element</p>
            <div className="grid grid-cols-2 gap-2">
              {MOTION_PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => handleAdd(p.id, p.label, "motion")}
                  className="flex flex-col items-center gap-1.5 p-3 rounded-xl border border-[#222] bg-[#111] hover:border-[#333] hover:bg-[#161616] transition-all"
                >
                  <div className="w-10 h-10 rounded-lg bg-cyan-500/10 flex items-center justify-center">
                    <RotateCcw size={16} className="text-cyan-400" />
                  </div>
                  <span className="text-[10px] text-gray-300 font-medium">{p.label}</span>
                  <span className="text-[9px] text-gray-500">{p.desc}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Properties Panel */}
      <div className="border-t border-[#222] p-3 space-y-3">
        <p className="text-[10px] text-gray-500 uppercase tracking-wider font-medium">Properties</p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] text-gray-400 block mb-1">Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-6 h-6 rounded border border-[#333] cursor-pointer"
              />
              <span className="text-[10px] text-gray-400">{color}</span>
            </div>
          </div>
          <div>
            <label className="text-[10px] text-gray-400 block mb-1">Opacity: {opacity}%</label>
            <input
              type="range"
              min={0}
              max={100}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="w-full h-1 accent-amber-500"
            />
          </div>
          <div>
            <label className="text-[10px] text-gray-400 block mb-1">Scale: {scale}%</label>
            <input
              type="range"
              min={10}
              max={300}
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
              className="w-full h-1 accent-amber-500"
            />
          </div>
          <div>
            <label className="text-[10px] text-gray-400 block mb-1">Rotation: {rotation}°</label>
            <input
              type="range"
              min={-180}
              max={180}
              value={rotation}
              onChange={(e) => setRotation(Number(e.target.value))}
              className="w-full h-1 accent-amber-500"
            />
          </div>
        </div>
        <button
          onClick={() => { setRotation(0); setScale(100); setOpacity(100); }}
          className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-[#333] text-xs text-gray-400 hover:text-white hover:border-[#444] transition-all"
        >
          <RotateCcw size={12} />
          Reset Properties
        </button>
      </div>

      {/* Added items */}
      {addedItems.length > 0 && (
        <div className="border-t border-[#222] p-3 max-h-32 overflow-y-auto">
          <p className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-2">
            Added ({addedItems.length})
          </p>
          <div className="space-y-1">
            {addedItems.map((item) => (
              <div key={item.id} className="flex items-center gap-2 py-1 px-2 rounded bg-[#111] border border-[#1a1a1a]">
                <span className="text-[10px] text-gray-400">{item.type}</span>
                <span className="text-[10px] text-white flex-1">{item.label}</span>
                <button
                  onClick={() => setAddedItems((prev) => prev.filter((i) => i.id !== item.id))}
                  className="text-[10px] text-red-400 hover:text-red-300"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
