/**
 * Photo Editor — Sticker Tools
 */

import { usePhotoEditor } from "../PhotoEditorContext";

const EMOJIS = ["😀", "🔥", "❤️", "⭐", "🎵", "🌈", "🎬", "🎨", "✨", "💪", "🏆", "🚀", "💎", "🎯", "🌸", "🦋", "🎭", "🌊"];
const SHAPES: { label: string; shape: "circle" | "rect" | "triangle" | "star" | "heart" }[] = [
  { label: "Circle", shape: "circle" },
  { label: "Square", shape: "rect" },
  { label: "Triangle", shape: "triangle" },
  { label: "Star", shape: "star" },
  { label: "Heart", shape: "heart" },
];
const COLORS = ["#e8850c", "#ff4444", "#44ff44", "#4444ff", "#ffff44", "#ff44ff", "#44ffff", "#ffffff", "#000000"];

function genId() { return `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`; }

export function StickerTools() {
  const { addStickerLayer } = usePhotoEditor();

  const addEmoji = (emoji: string) => {
    addStickerLayer({
      id: genId(), type: "sticker", emoji,
      x: 0.5, y: 0.5, width: 0.15, height: 0.15,
      rotation: 0, opacity: 1, color: "#ffffff",
      strokeWidth: 0, strokeColor: "#000000",
    });
  };

  const addShape = (shape: "circle" | "rect" | "triangle" | "star" | "heart") => {
    addStickerLayer({
      id: genId(), type: "shape", shape,
      x: 0.5, y: 0.5, width: 0.2, height: 0.2,
      rotation: 0, opacity: 1, color: COLORS[0] ?? "#e8850c",
      strokeWidth: 0, strokeColor: "#ffffff",
    });
  };

  return (
    <div className="space-y-3">
      <p className="text-[9px] text-white/20 tracking-wider uppercase font-bold">EMOJI</p>
      <div className="grid grid-cols-6 gap-1.5">
        {EMOJIS.map((e) => (
          <button key={e} type="button" onClick={() => addEmoji(e)}
            className="aspect-square flex items-center justify-center rounded-lg bg-white/5 text-lg hover:bg-white/10 active:scale-90 transition-all">
            {e}
          </button>
        ))}
      </div>

      <p className="text-[9px] text-white/20 tracking-wider uppercase font-bold pt-1">SHAPES</p>
      <div className="flex gap-1.5 flex-wrap">
        {SHAPES.map((s) => (
          <button key={s.label} type="button" onClick={() => addShape(s.shape)}
            className="px-3 py-1.5 rounded-lg bg-white/5 text-[8px] text-white/30 font-bold hover:bg-white/10 transition-colors">
            {s.label.toUpperCase()}
          </button>
        ))}
      </div>
    </div>
  );
}
