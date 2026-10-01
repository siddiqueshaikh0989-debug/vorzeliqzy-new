/**
 * Photo Editor — Edit Tools: Crop, Resize, Rotate, Flip, Straighten, Perspective
 */

import { usePhotoEditor } from "../PhotoEditorContext";

const ASPECT_RATIOS = [
  { label: "Free", value: null },
  { label: "1:1", value: "1:1" },
  { label: "4:3", value: "4:3" },
  { label: "3:4", value: "3:4" },
  { label: "16:9", value: "16:9" },
  { label: "9:16", value: "9:16" },
  { label: "3:2", value: "3:2" },
  { label: "2:3", value: "2:3" },
];

function Slider({
  label, value, onChange, min = -100, max = 100, step = 1, unit = "",
}: {
  label: string; value: number; onChange: (v: number) => void;
  min?: number; max?: number; step?: number; unit?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[9px] text-white/30 w-16 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 h-1 appearance-none rounded-full bg-white/10 accent-[#e8850c] cursor-pointer" />
      <span className="text-[9px] tabular-nums text-white/20 w-12 text-right">
        {value > 0 ? "+" : ""}{value}{unit}
      </span>
    </div>
  );
}

export function EditTools({ activeTool, onSelectTool }: { activeTool: string | null; onSelectTool: (id: string) => void }) {
  const { state, setCrop, setCropAspect, rotateLeft, rotateRight, flipH, flipV, setTransform } = usePhotoEditor();

  if (!activeTool || activeTool === "crop") {
    return (
      <div className="space-y-3">
        <p className="text-[9px] text-white/20 tracking-wider uppercase font-bold">ASPECT RATIO</p>
        <div className="flex gap-1.5 flex-wrap">
          {ASPECT_RATIOS.map((ar) => (
            <button key={ar.label} type="button" onClick={() => setCropAspect(ar.value)}
              className={`px-3 py-1.5 rounded-lg text-[9px] font-bold tracking-wide transition-colors ${
                state.crop.aspectRatio === ar.value
                  ? "bg-[#e8850c]/15 text-[#e8850c]"
                  : "bg-white/5 text-white/30 hover:bg-white/10"
              }`}>
              {ar.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (activeTool === "rotate") {
    return (
      <div className="space-y-3">
        <p className="text-[9px] text-white/20 tracking-wider uppercase font-bold">ROTATE</p>
        <div className="flex gap-2">
          <button type="button" onClick={rotateLeft}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-white/5 text-white/40 text-[10px] font-bold hover:bg-white/10 transition-colors">
            ↺ 90° LEFT
          </button>
          <button type="button" onClick={rotateRight}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-white/5 text-white/40 text-[10px] font-bold hover:bg-white/10 transition-colors">
            ↻ 90° RIGHT
          </button>
        </div>
        <Slider label="Fine" value={state.transform.rotate % 360}
          onChange={(v) => setTransform({ rotate: v })} min={-180} max={180} unit="°" />
      </div>
    );
  }

  if (activeTool === "flip-h" || activeTool === "flip-v") {
    return (
      <div className="space-y-3">
        <p className="text-[9px] text-white/20 tracking-wider uppercase font-bold">FLIP</p>
        <div className="flex gap-2">
          <button type="button" onClick={flipH}
            className={`flex-1 py-2.5 rounded-lg text-[10px] font-bold transition-colors ${
              state.transform.flipH ? "bg-[#e8850c]/15 text-[#e8850c]" : "bg-white/5 text-white/40 hover:bg-white/10"
            }`}>
            ↔ FLIP HORIZONTAL
          </button>
          <button type="button" onClick={flipV}
            className={`flex-1 py-2.5 rounded-lg text-[10px] font-bold transition-colors ${
              state.transform.flipV ? "bg-[#e8850c]/15 text-[#e8850c]" : "bg-white/5 text-white/40 hover:bg-white/10"
            }`}>
            ↕ FLIP VERTICAL
          </button>
        </div>
      </div>
    );
  }

  if (activeTool === "straighten") {
    return (
      <div className="space-y-3">
        <p className="text-[9px] text-white/20 tracking-wider uppercase font-bold">STRAIGHTEN</p>
        <Slider label="Angle" value={state.transform.straighten}
          onChange={(v) => setTransform({ straighten: v })} min={-45} max={45} unit="°" />
      </div>
    );
  }

  if (activeTool === "perspective") {
    return (
      <div className="space-y-3">
        <p className="text-[9px] text-white/20 tracking-wider uppercase font-bold">PERSPECTIVE</p>
        <Slider label="Perspective" value={state.transform.perspective}
          onChange={(v) => setTransform({ perspective: v })} min={-100} max={100} />
      </div>
    );
  }

  if (activeTool === "resize") {
    return (
      <div className="space-y-3">
        <p className="text-[9px] text-white/20 tracking-wider uppercase font-bold">RESIZE</p>
        <div className="grid grid-cols-2 gap-2">
          <div className="text-center p-2 rounded-lg bg-white/5">
            <p className="text-[18px] font-bold text-white/60">{state.exportWidth}</p>
            <p className="text-[8px] text-white/20">WIDTH</p>
          </div>
          <div className="text-center p-2 rounded-lg bg-white/5">
            <p className="text-[18px] font-bold text-white/60">{state.exportHeight}</p>
            <p className="text-[8px] text-white/20">HEIGHT</p>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
