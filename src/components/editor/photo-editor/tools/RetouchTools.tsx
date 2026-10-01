/**
 * Photo Editor — Retouch Tools
 */

import { useState, useCallback } from "react";
import { usePhotoEditor, type RetouchSpot } from "../PhotoEditorContext";

export function RetouchTools() {
  const { state, addRetouchSpot, removeRetouchSpot } = usePhotoEditor();
  const [brushSize, setBrushSize] = useState(20);
  const [strength, setStrength] = useState(50);

  const spots = state.retouch.spots;

  return (
    <div className="space-y-3">
      <p className="text-[9px] text-white/20 tracking-wider uppercase font-bold">RETOUCH</p>

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-[9px] text-white/30 w-16">Brush Size</span>
          <input type="range" min={5} max={100} value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="flex-1 h-1 appearance-none rounded-full bg-white/10 accent-[#e8850c] cursor-pointer" />
          <span className="text-[9px] text-white/20 w-8 text-right">{brushSize}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[9px] text-white/30 w-16">Strength</span>
          <input type="range" min={1} max={100} value={strength}
            onChange={(e) => setStrength(Number(e.target.value))}
            className="flex-1 h-1 appearance-none rounded-full bg-white/10 accent-[#e8850c] cursor-pointer" />
          <span className="text-[9px] text-white/20 w-8 text-right">{strength}</span>
        </div>
      </div>

      {/* Tools */}
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" onClick={() => {
          const spot: RetouchSpot = {
            id: `spot_${Date.now()}`, x: 0.5, y: 0.5,
            radius: brushSize / 200, strength: strength / 100,
          };
          addRetouchSpot(spot);
        }}
          className="py-2 rounded-lg bg-white/5 text-[9px] text-white/30 font-bold hover:bg-white/10 transition-colors">
          SPOT HEAL
        </button>
        <button type="button" className="py-2 rounded-lg bg-white/5 text-[9px] text-white/30 font-bold hover:bg-white/10 transition-colors">
          SMOOTH
        </button>
        <button type="button" className="py-2 rounded-lg bg-white/5 text-[9px] text-white/30 font-bold hover:bg-white/10 transition-colors">
          RED-EYE
        </button>
        <button type="button" className="py-2 rounded-lg bg-white/5 text-[9px] text-white/30 font-bold hover:bg-white/10 transition-colors">
          ERASE
        </button>
      </div>

      {spots.length > 0 && (
        <div className="space-y-1 pt-2 border-t border-white/5">
          <p className="text-[8px] text-white/15">{spots.length} spot(s) applied</p>
        </div>
      )}
    </div>
  );
}
