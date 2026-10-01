/**
 * Photo Editor — Background Tools
 */

import { usePhotoEditor } from "../PhotoEditorContext";

const SOLID_COLORS = ["#000000", "#ffffff", "#e8850c", "#d4a56b", "#1a1a2e", "#16213e", "#0f3460", "#533483"];

export function BackgroundTools() {
  const { state, setBackground } = usePhotoEditor();
  const { background } = state;

  return (
    <div className="space-y-3">
      <p className="text-[9px] text-white/20 tracking-wider uppercase font-bold">BACKGROUND</p>

      {/* Type selector */}
      <div className="flex gap-1.5">
        {(["none", "solid", "gradient", "blur"] as const).map((type) => (
          <button key={type} type="button"
            onClick={() => setBackground({ type })}
            className={`flex-1 py-1.5 rounded text-[8px] font-bold transition-colors ${
              background.type === type ? "bg-[#e8850c]/15 text-[#e8850c]" : "bg-white/5 text-white/30"
            }`}>
            {type.toUpperCase()}
          </button>
        ))}
      </div>

      {background.type === "solid" && (
        <div className="flex gap-1.5 flex-wrap">
          {SOLID_COLORS.map((c) => (
            <button key={c} type="button" onClick={() => setBackground({ color: c })}
              className={`w-7 h-7 rounded-full border-2 transition-colors ${
                background.color === c ? "border-[#e8850c]" : "border-transparent"
              }`} style={{ background: c }} />
          ))}
          <input type="color" value={background.color}
            onChange={(e) => setBackground({ color: e.target.value })}
            className="w-7 h-7 rounded-full cursor-pointer border-0 bg-transparent" />
        </div>
      )}

      {background.type === "gradient" && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <div className="flex items-center gap-2 flex-1">
              <span className="text-[8px] text-white/20">START</span>
              <input type="color" value={background.gradientStart}
                onChange={(e) => setBackground({ gradientStart: e.target.value })}
                className="w-6 h-6 rounded cursor-pointer" />
            </div>
            <div className="flex items-center gap-2 flex-1">
              <span className="text-[8px] text-white/20">END</span>
              <input type="color" value={background.gradientEnd}
                onChange={(e) => setBackground({ gradientEnd: e.target.value })}
                className="w-6 h-6 rounded cursor-pointer" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[9px] text-white/30 w-16">Angle</span>
            <input type="range" min={0} max={360} value={background.gradientAngle}
              onChange={(e) => setBackground({ gradientAngle: Number(e.target.value) })}
              className="flex-1 h-1 appearance-none rounded-full bg-white/10 accent-[#e8850c] cursor-pointer" />
            <span className="text-[9px] text-white/20 w-8 text-right">{background.gradientAngle}°</span>
          </div>
          {/* Preview */}
          <div className="h-6 rounded-lg" style={{
            background: `linear-gradient(${background.gradientAngle}deg, ${background.gradientStart}, ${background.gradientEnd})`
          }} />
        </div>
      )}

      {background.type === "blur" && (
        <div className="flex items-center gap-2">
          <span className="text-[9px] text-white/30 w-16">Blur</span>
          <input type="range" min={1} max={50} value={background.blurAmount}
            onChange={(e) => setBackground({ blurAmount: Number(e.target.value) })}
            className="flex-1 h-1 appearance-none rounded-full bg-white/10 accent-[#e8850c] cursor-pointer" />
          <span className="text-[9px] text-white/20 w-8 text-right">{background.blurAmount}px</span>
        </div>
      )}
    </div>
  );
}
