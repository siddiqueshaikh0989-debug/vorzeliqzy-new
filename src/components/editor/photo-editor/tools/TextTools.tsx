/**
 * Photo Editor — Text Tools
 */

import { useState } from "react";
import { usePhotoEditor, type TextLayer } from "../PhotoEditorContext";

const FONTS = ["Space Grotesk", "DM Sans", "Inter", "Georgia", "Arial", "Courier New", "Impact", "Trebuchet MS"];
const FONT_SIZES = [12, 16, 20, 24, 32, 40, 48, 64, 80];
const COLORS = ["#ffffff", "#000000", "#e8850c", "#d4a56b", "#ff4444", "#44ff44", "#4444ff", "#ffff44", "#ff44ff", "#44ffff"];

function genId() { return `txt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`; }

export function TextTools() {
  const { state, addTextLayer, updateTextLayer, removeTextLayer } = usePhotoEditor();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = state.textLayers.find((l) => l.id === selectedId);

  const addText = () => {
    const layer: TextLayer = {
      id: genId(), text: "Your Text", x: 0.5, y: 0.5,
      fontSize: 24, fontFamily: "Space Grotesk", color: "#ffffff",
      strokeColor: "#000000", strokeWidth: 0, shadowColor: "rgba(0,0,0,0.5)",
      shadowBlur: 4, shadowOffsetX: 2, shadowOffsetY: 2,
      backgroundColor: "transparent", backgroundPadding: 8,
      opacity: 1, rotation: 0, alignment: "center",
      letterSpacing: 0, lineHeight: 1.2, bold: false, italic: false, underline: false,
    };
    addTextLayer(layer);
    setSelectedId(layer.id);
  };

  return (
    <div className="space-y-3">
      <button type="button" onClick={addText}
        className="w-full py-2 rounded-lg bg-[#e8850c]/10 text-[#e8850c] text-[10px] font-bold tracking-wide hover:bg-[#e8850c]/20 transition-colors">
        + ADD TEXT
      </button>

      {/* Layer list */}
      {state.textLayers.length > 0 && (
        <div className="space-y-1">
          {state.textLayers.map((layer) => (
            <div key={layer.id}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer transition-colors ${
                selectedId === layer.id ? "bg-[#e8850c]/10" : "bg-white/5 hover:bg-white/8"
              }`}
              onClick={() => setSelectedId(layer.id)}>
              <span className="text-[9px] text-white/40 flex-1 truncate">{layer.text}</span>
              <button type="button" onClick={(e) => { e.stopPropagation(); removeTextLayer(layer.id); }}
                className="text-[8px] text-red-400/60 hover:text-red-400">✕</button>
            </div>
          ))}
        </div>
      )}

      {/* Editing controls */}
      {selected && (
        <div className="space-y-2 pt-2 border-t border-white/5">
          {/* Text input */}
          <input type="text" value={selected.text}
            onChange={(e) => updateTextLayer(selected.id, { text: e.target.value })}
            className="w-full px-3 py-2 rounded-lg bg-white/5 text-white text-[11px] border border-white/10 focus:border-[#e8850c]/40 outline-none"
            placeholder="Enter text..." />

          {/* Font */}
          <div className="flex gap-1 overflow-x-auto no-scrollbar">
            {FONTS.map((f) => (
              <button key={f} type="button"
                onClick={() => updateTextLayer(selected.id, { fontFamily: f })}
                className={`shrink-0 px-2 py-1 rounded text-[7px] font-bold transition-colors ${
                  selected.fontFamily === f ? "bg-[#e8850c]/15 text-[#e8850c]" : "bg-white/5 text-white/30"
                }`}>
                {f.toUpperCase()}
              </button>
            ))}
          </div>

          {/* Size */}
          <div className="flex gap-1 overflow-x-auto no-scrollbar">
            {FONT_SIZES.map((s) => (
              <button key={s} type="button"
                onClick={() => updateTextLayer(selected.id, { fontSize: s })}
                className={`shrink-0 w-8 h-8 rounded text-[9px] font-bold flex items-center justify-center transition-colors ${
                  selected.fontSize === s ? "bg-[#e8850c]/15 text-[#e8850c]" : "bg-white/5 text-white/30"
                }`}>
                {s}
              </button>
            ))}
          </div>

          {/* Colors */}
          <div className="flex gap-1 flex-wrap">
            {COLORS.map((c) => (
              <button key={c} type="button"
                onClick={() => updateTextLayer(selected.id, { color: c })}
                className={`w-6 h-6 rounded-full border-2 transition-colors ${
                  selected.color === c ? "border-[#e8850c]" : "border-transparent"
                }`} style={{ background: c }} />
            ))}
          </div>

          {/* Style toggles */}
          <div className="flex gap-1">
            <button type="button"
              onClick={() => updateTextLayer(selected.id, { bold: !selected.bold })}
              className={`px-3 py-1.5 rounded text-[9px] font-bold transition-colors ${
                selected.bold ? "bg-[#e8850c]/15 text-[#e8850c]" : "bg-white/5 text-white/30"
              }`}>
              B
            </button>
            <button type="button"
              onClick={() => updateTextLayer(selected.id, { italic: !selected.italic })}
              className={`px-3 py-1.5 rounded text-[9px] italic transition-colors ${
                selected.italic ? "bg-[#e8850c]/15 text-[#e8850c]" : "bg-white/5 text-white/30"
              }`}>
              I
            </button>
            <button type="button"
              onClick={() => updateTextLayer(selected.id, { underline: !selected.underline })}
              className={`px-3 py-1.5 rounded text-[9px] underline transition-colors ${
                selected.underline ? "bg-[#e8850c]/15 text-[#e8850c]" : "bg-white/5 text-white/30"
              }`}>
              U
            </button>
          </div>

          {/* Opacity */}
          <div className="flex items-center gap-2">
            <span className="text-[9px] text-white/30 w-16">Opacity</span>
            <input type="range" min={0} max={100} value={Math.round(selected.opacity * 100)}
              onChange={(e) => updateTextLayer(selected.id, { opacity: Number(e.target.value) / 100 })}
              className="flex-1 h-1 appearance-none rounded-full bg-white/10 accent-[#e8850c] cursor-pointer" />
          </div>
        </div>
      )}
    </div>
  );
}
