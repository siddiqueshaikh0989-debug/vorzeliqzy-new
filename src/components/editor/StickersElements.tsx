import { useState } from "react";
import { Sticker, Smile, Shapes, ArrowUpRight, Image, Frame, Layers, Star, Heart, Zap, Snowflake, CloudSun } from "lucide-react";

const STICKER_CATEGORIES = ["Popular", "Emoji", "Shapes", "Arrows", "Frames", "Animated", "Custom"];

const STICKERS: Record<string, { name: string; preview: string; premium?: boolean }[]> = {
  Popular: [
    { name: "Star Burst", preview: "⭐" },
    { name: "Fire", preview: "🔥" },
    { name: "Lightning", preview: "⚡" },
    { name: "Heart", preview: "❤️" },
    { name: "Sparkle", preview: "✨" },
    { name: "100", preview: "💯" },
    { name: "Crown", preview: "👑" },
    { name: "Diamond", preview: "💎" },
    { name: "Rainbow", preview: "🌈" },
  ],
  Emoji: [
    { name: "Thumbs Up", preview: "👍" },
    { name: "Clap", preview: "👏" },
    { name: "Fire", preview: "🔥" },
    { name: "Cry Laugh", preview: "😂" },
    { name: "Mind Blown", preview: "🤯" },
    { name: "Party", preview: "🎉" },
    { name: "Bicep", preview: "💪" },
    { name: "Eyes", preview: "👀" },
    { name: "Cool", preview: "😎" },
    { name: "Pray", preview: "🙏" },
    { name: "Video", preview: "🎥" },
    { name: "Musical", preview: "🎵" },
  ],
  Shapes: [
    { name: "Circle", preview: "○" },
    { name: "Square", preview: "□" },
    { name: "Triangle", preview: "△" },
    { name: "Star Shape", preview: "☆" },
    { name: "Diamond Shape", preview: "◇" },
    { name: "Hexagon", preview: "⬡" },
    { name: "Heart Shape", preview: "♡" },
    { name: "Arrow Right", preview: "→" },
  ],
  Arrows: [
    { name: "Right Arrow", preview: "➡️" },
    { name: "Up Arrow", preview: "⬆️" },
    { name: "Down Arrow", preview: "⬇️" },
    { name: "Left Arrow", preview: "⬅️" },
    { name: "Pointing", preview: "👉" },
    { name: "Double Arrow", preview: "⏩" },
  ],
  Frames: [
    { name: "Rectangle Frame", preview: "🖼️" },
    { name: "Polaroid", preview: "📸", premium: true },
    { name: "Film Strip", preview: "🎞️", premium: true },
    { name: "Circle Frame", preview: "⭕", premium: true },
  ],
  Animated: [
    { name: "Spinning Star", preview: "💫", premium: true },
    { name: "Bouncing Heart", preview: "💕", premium: true },
    { name: "Pulse Ring", preview: "🔴", premium: true },
    { name: "Confetti", preview: "🎊", premium: true },
  ],
  Custom: [
    { name: "Upload Image", preview: "+" },
    { name: "From Camera", preview: "📷" },
  ],
};

const SHAPES_ELEMENTS = [
  { name: "Rectangle", icon: Shapes, color: "from-blue-500/20 to-blue-600/20" },
  { name: "Circle", icon: Shapes, color: "from-green-500/20 to-green-600/20" },
  { name: "Triangle", icon: Shapes, color: "from-amber-500/20 to-amber-600/20" },
  { name: "Star", icon: Star, color: "from-yellow-500/20 to-yellow-600/20" },
  { name: "Heart", icon: Heart, color: "from-red-500/20 to-red-600/20" },
  { name: "Arrow", icon: ArrowUpRight, color: "from-purple-500/20 to-purple-600/20" },
];

export function StickersElements({ onClose }: { onClose: () => void }) {
  const [selectedCategory, setSelectedCategory] = useState("Popular");
  const [selectedSticker, setSelectedSticker] = useState<string | null>(null);

  const stickers = STICKERS[selectedCategory] ?? [];

  return (
    <div className="pb-6">
      {/* Category tabs */}
      <div className="no-scrollbar flex gap-1 overflow-x-auto px-4 py-2 border-b border-border/20">
        {STICKER_CATEGORIES.map((cat) => (
          <button key={cat} type="button" onClick={() => { setSelectedCategory(cat); setSelectedSticker(null); }}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[9px] font-bold transition-all ${selectedCategory === cat ? "border-gold/40 bg-gold/10 text-gold" : "border-border/20 text-muted-foreground/40 hover:text-foreground/60"}`}>
            {cat}
          </button>
        ))}
      </div>

      {/* Stickers grid */}
      <div className="grid grid-cols-4 gap-2 p-4">
        {stickers.map((s) => (
          <button
            key={s.name}
            type="button"
            onClick={() => setSelectedSticker(s.name)}
            className={`relative flex flex-col items-center gap-1 rounded-xl border p-3 transition-all active:scale-95 ${selectedSticker === s.name ? "border-gold/40 bg-gold/10" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}
          >
            <span className="text-2xl">{s.preview}</span>
            <span className="text-[7px] text-muted-foreground/50 truncate w-full text-center">{s.name}</span>
            {s.premium && <span className="absolute top-0.5 right-0.5 text-[5px] rounded bg-gold/10 text-gold/50 px-0.5 font-bold">PRO</span>}
          </button>
        ))}
      </div>

      {/* Selected sticker controls */}
      {selectedSticker && (
        <div className="mx-4 p-3 rounded-xl border border-border/20 bg-[oklch(0.11_0.01_265)] space-y-2">
          <p className="text-[10px] font-bold text-foreground/60">{selectedSticker}</p>
          <div className="grid grid-cols-3 gap-1.5">
            {["Position", "Scale", "Rotation", "Opacity", "Duration", "Animation"].map((prop) => (
              <div key={prop}>
                <span className="text-[8px] text-muted-foreground/50">{prop}</span>
                <input type="range" min={0} max={100} defaultValue={prop === "Opacity" || prop === "Scale" ? 100 : 50} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
              </div>
            ))}
          </div>
          <button type="button" className="w-full rounded-xl bg-gold/10 border border-gold/20 py-2 text-[10px] font-bold text-gold/70 active:scale-95 transition-all">
            Add to Timeline
          </button>
        </div>
      )}

      {/* Quick shapes section */}
      {selectedCategory === "Shapes" && (
        <div className="px-4 mt-2">
          <p className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50 mb-2">Shape Elements</p>
          <div className="grid grid-cols-3 gap-1.5">
            {SHAPES_ELEMENTS.map(({ name, icon: Icon, color }) => (
              <button key={name} type="button" className={`flex flex-col items-center gap-1 rounded-xl bg-gradient-to-br ${color} border border-border/20 p-3 hover:border-border/30 active:scale-95 transition-all`}>
                <Icon className="size-5 text-foreground/40" />
                <span className="text-[8px] text-muted-foreground/50">{name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
