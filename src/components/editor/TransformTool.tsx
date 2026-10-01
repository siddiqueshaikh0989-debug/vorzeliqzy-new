import { useState } from "react";
import { Move, RotateCcw, FlipHorizontal, FlipVertical, Crop, Maximize2, AlignCenter } from "lucide-react";

export function TransformTool({ onClose }: { onClose: () => void }) {
  const [posX, setPosX] = useState(0);
  const [posY, setPosY] = useState(0);
  const [scale, setScale] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [anchorX, setAnchorX] = useState(50);
  const [anchorY, setAnchorY] = useState(50);

  const reset = () => { setPosX(0); setPosY(0); setScale(100); setRotation(0); setFlipH(false); setFlipV(false); setAnchorX(50); setAnchorY(50); };

  return (
    <div className="pb-6 space-y-0">
      {/* Quick actions */}
      <div className="flex items-center gap-1 px-4 py-2 border-b border-border/20">
        {[
          { label: "Fit", icon: Maximize2, action: () => setScale(100) },
          { label: "Fill", icon: AlignCenter, action: () => setScale(130) },
          { label: "Reset", icon: RotateCcw, action: reset },
        ].map(({ label, icon: Icon, action }) => (
          <button key={label} type="button" onClick={action} className="flex items-center gap-1 rounded-lg border border-border/20 bg-[oklch(0.12_0.01_265)] px-2.5 py-1.5 text-[9px] font-bold text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] hover:text-foreground/60 active:scale-95 transition-all">
            <Icon className="size-3" />{label}
          </button>
        ))}
      </div>

      {/* Position */}
      <div className="px-4 py-3 border-b border-border/15">
        <p className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50 mb-2">Position</p>
        <div className="grid grid-cols-2 gap-2">
          {[{ label: "X", value: posX, set: setPosX }, { label: "Y", value: posY, set: setPosY }].map(({ label, value, set }) => (
            <div key={label}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9px] text-muted-foreground/60">{label} Position</span>
                <span className="text-[9px] tabular-nums text-muted-foreground/50">{value > 0 ? "+" : ""}{value}px</span>
              </div>
              <input type="range" min={-500} max={500} value={value} onChange={(e) => set(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
            </div>
          ))}
        </div>
      </div>

      {/* Scale & Rotation */}
      <div className="px-4 py-3 border-b border-border/15">
        <p className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50 mb-2">Scale & Rotation</p>
        <div className="space-y-2">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] text-muted-foreground/60">Scale</span>
              <span className="text-[9px] tabular-nums text-muted-foreground/50">{scale}%</span>
            </div>
            <input type="range" min={10} max={500} value={scale} onChange={(e) => setScale(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] text-muted-foreground/60">Rotation</span>
              <span className="text-[9px] tabular-nums text-muted-foreground/50">{rotation}°</span>
            </div>
            <input type="range" min={-360} max={360} value={rotation} onChange={(e) => setRotation(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
          </div>
        </div>
        {/* Quick rotation buttons */}
        <div className="flex gap-1 mt-2">
          {[-90, -45, 0, 45, 90, 180].map((deg) => (
            <button key={deg} type="button" onClick={() => setRotation(deg)} className={`flex-1 rounded-lg border py-1.5 text-[8px] font-medium transition-all ${rotation === deg ? "border-gold/30 bg-gold/10 text-gold" : "border-border/15 text-muted-foreground/40"}`}>
              {deg}°
            </button>
          ))}
        </div>
      </div>

      {/* Flip */}
      <div className="px-4 py-3 border-b border-border/15">
        <p className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50 mb-2">Flip</p>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setFlipH(!flipH)} className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl border py-2.5 transition-all active:scale-95 ${flipH ? "border-gold/30 bg-gold/10 text-gold" : "border-border/20 bg-[oklch(0.12_0.01_265)] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"}`}>
            <FlipHorizontal className="size-4" />
            <span className="text-[9px] font-medium">Horizontal</span>
          </button>
          <button type="button" onClick={() => setFlipV(!flipV)} className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl border py-2.5 transition-all active:scale-95 ${flipV ? "border-gold/30 bg-gold/10 text-gold" : "border-border/20 bg-[oklch(0.12_0.01_265)] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"}`}>
            <FlipVertical className="size-4" />
            <span className="text-[9px] font-medium">Vertical</span>
          </button>
        </div>
      </div>

      {/* Anchor Point */}
      <div className="px-4 py-3 border-b border-border/15">
        <p className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50 mb-2">Anchor Point</p>
        <div className="grid grid-cols-2 gap-2">
          {[{ label: "X", value: anchorX, set: setAnchorX }, { label: "Y", value: anchorY, set: setAnchorY }].map(({ label, value, set }) => (
            <div key={label}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9px] text-muted-foreground/60">Anchor {label}</span>
                <span className="text-[9px] tabular-nums text-muted-foreground/50">{value}%</span>
              </div>
              <input type="range" min={0} max={100} value={value} onChange={(e) => set(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
            </div>
          ))}
        </div>
      </div>

      {/* Crop */}
      <div className="px-4 py-3">
        <p className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50 mb-2">Crop</p>
        <div className="grid grid-cols-2 gap-2">
          {[{ label: "Top", val: 0 }, { label: "Right", val: 0 }, { label: "Bottom", val: 0 }, { label: "Left", val: 0 }].map(({ label, val }) => (
            <div key={label}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9px] text-muted-foreground/60">{label}</span>
                <span className="text-[9px] tabular-nums text-muted-foreground/50">{val}px</span>
              </div>
              <input type="range" min={0} max={200} defaultValue={val} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
