/**
 * Photo Editor — Filter Tools
 */

import { useState } from "react";
import { usePhotoEditor } from "../PhotoEditorContext";

const FILTER_CATEGORIES = ["Cinematic", "Portrait", "Landscape", "Vintage", "Film", "B&W", "Night", "Travel", "Retro"];

const FILTERS: Record<string, { name: string; gradient: string }[]> = {
  Cinematic: [
    { name: "Blockbuster", gradient: "linear-gradient(135deg, #1a2a3a, #2d4a6a, #1a2a3a)" },
    { name: "Indie Film", gradient: "linear-gradient(135deg, #3a2a1a, #6a4a2a, #3a2a1a)" },
    { name: "Hollywood", gradient: "linear-gradient(135deg, #2a1a0a, #8a6a3a, #2a1a0a)" },
    { name: "Dramatic", gradient: "linear-gradient(135deg, #0a0a1a, #2a2a4a, #0a0a1a)" },
  ],
  Portrait: [
    { name: "Soft Skin", gradient: "linear-gradient(135deg, #f5e6d3, #e8d5c0, #f5e6d3)" },
    { name: "Studio Pro", gradient: "linear-gradient(135deg, #e0d0c0, #f0e0d0, #e0d0c0)" },
    { name: "Glamour", gradient: "linear-gradient(135deg, #ffd4e8, #ffe8f0, #ffd4e8)" },
  ],
  Landscape: [
    { name: "Vivid Nature", gradient: "linear-gradient(135deg, #2d5a27, #4a8a3a, #2d5a27)" },
    { name: "Golden Meadow", gradient: "linear-gradient(135deg, #8a7a2a, #caba4a, #8a7a2a)" },
    { name: "Blue Hour", gradient: "linear-gradient(135deg, #1a2a4a, #3a5a8a, #1a2a4a)" },
  ],
  Vintage: [
    { name: "60s", gradient: "linear-gradient(135deg, #d4a053, #e8c080, #d4a053)" },
    { name: "70s", gradient: "linear-gradient(135deg, #c08040, #e0a060, #c08040)" },
    { name: "80s", gradient: "linear-gradient(135deg, #a040c0, #c060e0, #a040c0)" },
  ],
  Film: [
    { name: "Kodak Gold", gradient: "linear-gradient(135deg, #c09040, #e0b060, #c09040)" },
    { name: "Fuji Velvia", gradient: "linear-gradient(135deg, #2040a0, #4060c0, #2040a0)" },
    { name: "Portra", gradient: "linear-gradient(135deg, #d0a080, #f0c0a0, #d0a080)" },
  ],
  "B&W": [
    { name: "Classic B&W", gradient: "linear-gradient(135deg, #222, #888, #222)" },
    { name: "High Contrast", gradient: "linear-gradient(135deg, #000, #fff, #000)" },
    { name: "Soft B&W", gradient: "linear-gradient(135deg, #444, #aaa, #444)" },
  ],
  Night: [
    { name: "Moonlight", gradient: "linear-gradient(135deg, #0a1a2a, #1a3a5a, #0a1a2a)" },
    { name: "Neon Night", gradient: "linear-gradient(135deg, #1a0a3a, #3a1a5a, #1a0a3a)" },
  ],
  Travel: [
    { name: "Wanderlust", gradient: "linear-gradient(135deg, #4a6a2a, #7a9a4a, #4a6a2a)" },
    { name: "Postcard", gradient: "linear-gradient(135deg, #3a7ac0, #5a9ae0, #3a7ac0)" },
  ],
  Retro: [
    { name: "Lomo", gradient: "linear-gradient(135deg, #8a4a2a, #ba6a4a, #8a4a2a)" },
    { name: "Polaroid", gradient: "linear-gradient(135deg, #f0e0c0, #fff0d0, #f0e0c0)" },
    { name: "Cross Process", gradient: "linear-gradient(135deg, #2a8a6a, #4aba8a, #2a8a6a)" },
  ],
};

export function FilterTools() {
  const { state, setFilter, clearFilter } = usePhotoEditor();
  const [selectedCat, setSelectedCat] = useState("Cinematic");
  const filters = FILTERS[selectedCat] ?? [];
  const activeFilter = state.filter.name;

  return (
    <div className="space-y-3">
      {/* Category tabs */}
      <div className="flex gap-1 overflow-x-auto no-scrollbar" style={{ WebkitOverflowScrolling: "touch" }}>
        {FILTER_CATEGORIES.map((cat) => (
          <button key={cat} type="button" onClick={() => setSelectedCat(cat)}
            className={`shrink-0 px-2.5 py-1 rounded-lg text-[8px] font-bold tracking-wide transition-colors ${
              selectedCat === cat ? "bg-[#e8850c]/15 text-[#e8850c]" : "bg-white/5 text-white/30"
            }`}>
            {cat.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Intensity slider */}
      {activeFilter && (
        <div className="flex items-center gap-2">
          <span className="text-[9px] text-white/30 w-16">Intensity</span>
          <input type="range" min={0} max={100} value={state.filter.intensity}
            onChange={(e) => setFilter({ intensity: Number(e.target.value) })}
            className="flex-1 h-1 appearance-none rounded-full bg-white/10 accent-[#e8850c] cursor-pointer" />
          <span className="text-[9px] tabular-nums text-white/20 w-8 text-right">{state.filter.intensity}%</span>
        </div>
      )}

      {/* Filter grid */}
      <div className="grid grid-cols-3 gap-1.5">
        {filters.map((f) => {
          const isActive = activeFilter === f.name;
          return (
            <button key={f.name} type="button"
              onClick={() => isActive ? clearFilter() : setFilter({ name: f.name })}
              className="flex flex-col items-center gap-1 p-1 rounded-lg hover:bg-white/5 transition-colors">
              <div className={`w-full aspect-[3/2] rounded-md border-2 transition-colors ${
                isActive ? "border-[#e8850c]" : "border-transparent"
              }`} style={{ background: f.gradient }} />
              <span className={`text-[7px] font-bold ${isActive ? "text-[#e8850c]" : "text-white/30"}`}>
                {f.name.toUpperCase()}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
