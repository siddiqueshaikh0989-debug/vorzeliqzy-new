/**
 * Photo Editor — Mask Tools
 */

import { usePhotoEditor } from "../PhotoEditorContext";

export function MaskTools() {
  const { state, setMask } = usePhotoEditor();
  const { mask } = state;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[9px] text-white/20 tracking-wider uppercase font-bold">MASK</p>
        <button type="button"
          onClick={() => setMask({ enabled: !mask.enabled })}
          className={`px-2 py-1 rounded text-[8px] font-bold transition-colors ${
            mask.enabled ? "bg-[#e8850c]/15 text-[#e8850c]" : "bg-white/5 text-white/30"
          }`}>
          {mask.enabled ? "ON" : "OFF"}
        </button>
      </div>

      <div className="flex gap-1.5">
        {(["none", "rect", "circle", "freeform"] as const).map((type) => (
          <button key={type} type="button"
            onClick={() => setMask({ type, enabled: type !== "none" })}
            className={`flex-1 py-1.5 rounded text-[8px] font-bold transition-colors ${
              mask.type === type ? "bg-[#e8850c]/15 text-[#e8850c]" : "bg-white/5 text-white/30"
            }`}>
            {type.toUpperCase()}
          </button>
        ))}
      </div>

      {mask.enabled && mask.type !== "none" && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-[9px] text-white/30 w-16">Feather</span>
            <input type="range" min={0} max={100} value={mask.feather}
              onChange={(e) => setMask({ feather: Number(e.target.value) })}
              className="flex-1 h-1 appearance-none rounded-full bg-white/10 accent-[#e8850c] cursor-pointer" />
            <span className="text-[9px] text-white/20 w-8 text-right">{mask.feather}</span>
          </div>
          <button type="button"
            onClick={() => setMask({ invert: !mask.invert })}
            className={`w-full py-1.5 rounded text-[9px] font-bold transition-colors ${
              mask.invert ? "bg-[#e8850c]/15 text-[#e8850c]" : "bg-white/5 text-white/30"
            }`}>
            {mask.invert ? "INVERTED" : "INVERT MASK"}
          </button>
        </div>
      )}
    </div>
  );
}
