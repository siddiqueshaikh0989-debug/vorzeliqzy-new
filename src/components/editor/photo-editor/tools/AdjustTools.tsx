/**
 * Photo Editor — Adjust Tools: Brightness, Contrast, Exposure, Saturation, etc.
 */

import { usePhotoEditor, type Adjustments } from "../PhotoEditorContext";

interface AdjSliderProps {
  label: string;
  field: keyof Adjustments;
  min?: number;
  max?: number;
}

function AdjSlider({ label, field, min = -100, max = 100 }: AdjSliderProps) {
  const { state, setAdjustment, resetAdjustment } = usePhotoEditor();
  const value = state.adjustments[field];

  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => resetAdjustment(field)}
        className="text-[9px] text-white/30 w-16 shrink-0 text-left hover:text-white/60 transition-colors">
        {label}
      </button>
      <input type="range" min={min} max={max} step={1} value={value}
        onChange={(e) => setAdjustment(field, Number(e.target.value))}
        className="flex-1 h-1 appearance-none rounded-full bg-white/10 accent-[#e8850c] cursor-pointer" />
      <span className="text-[9px] tabular-nums text-white/20 w-12 text-right">
        {value > 0 ? "+" : ""}{value}
      </span>
    </div>
  );
}

export function AdjustTools({ activeTool, onSelectTool }: { activeTool: string | null; onSelectTool: (id: string) => void }) {
  const { resetAdjustments } = usePhotoEditor();

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[9px] text-white/20 tracking-wider uppercase font-bold">
          {activeTool ? activeTool.toUpperCase() : "ALL ADJUSTMENTS"}
        </p>
        <button type="button" onClick={resetAdjustments}
          className="text-[8px] text-[#e8850c]/60 hover:text-[#e8850c] transition-colors">
          RESET ALL
        </button>
      </div>

      <div className="space-y-2">
        <AdjSlider label="Brightness" field="brightness" />
        <AdjSlider label="Contrast" field="contrast" />
        <AdjSlider label="Exposure" field="exposure" />
        <AdjSlider label="Saturation" field="saturation" />
        <AdjSlider label="Vibrance" field="vibrance" />
        <AdjSlider label="Temperature" field="temperature" />
        <AdjSlider label="Tint" field="tint" />
        <AdjSlider label="Highlights" field="highlights" />
        <AdjSlider label="Shadows" field="shadows" />
        <AdjSlider label="Fade" field="fade" />
        <AdjSlider label="Sharpen" field="sharpen" />
        <AdjSlider label="Vignette" field="vignette" />
        <AdjSlider label="Clarity" field="clarity" />
        <AdjSlider label="Blacks" field="blacks" />
        <AdjSlider label="Whites" field="whites" />
      </div>

      <div className="pt-2 border-t border-white/5">
        <p className="text-[9px] text-white/20 tracking-wider uppercase font-bold mb-2">HSL</p>
        <div className="space-y-2">
          <AdjSlider label="Red" field="hueRed" />
          <AdjSlider label="Orange" field="hueOrange" />
          <AdjSlider label="Yellow" field="hueYellow" />
          <AdjSlider label="Green" field="hueGreen" />
          <AdjSlider label="Cyan" field="hueCyan" />
          <AdjSlider label="Blue" field="hueBlue" />
          <AdjSlider label="Purple" field="huePurple" />
          <AdjSlider label="Magenta" field="hueMagenta" />
        </div>
      </div>
    </div>
  );
}
