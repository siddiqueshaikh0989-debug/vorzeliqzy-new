import { useState } from "react";
import {
  Type, RotateCcw, Sparkles, Lightbulb, Move, Palette,
  ChevronDown, ChevronRight, Check,
} from "lucide-react";

const MATERIALS = [
  { id: "metal", label: "Metal", color: "bg-gradient-to-b from-gray-300 to-gray-500" },
  { id: "gold", label: "Gold", color: "bg-gradient-to-b from-yellow-300 to-yellow-600" },
  { id: "chrome", label: "Chrome", color: "bg-gradient-to-b from-blue-200 to-gray-400" },
  { id: "glass", label: "Glass", color: "bg-gradient-to-b from-white/60 to-blue-200/40" },
  { id: "neon", label: "Neon", color: "bg-gradient-to-b from-cyan-300 to-purple-500" },
  { id: "wood", label: "Wood", color: "bg-gradient-to-b from-amber-600 to-amber-800" },
];

export function Text3DTool({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState("YOUR TEXT");
  const [material, setMaterial] = useState("gold");
  const [depth, setDepth] = useState(30);
  const [rotationX, setRotationX] = useState(-15);
  const [rotationY, setRotationY] = useState(25);
  const [lightIntensity, setLightIntensity] = useState(70);
  const [lightAngle, setLightAngle] = useState(45);

  return (
    <div className="pb-6">
      <div className="px-4 py-2 border-b border-border/20 bg-gradient-to-r from-purple-500/[0.06] to-gold/[0.06]">
        <div className="flex items-center gap-2">
          <Type className="size-4 text-gold" />
          <div className="flex-1">
            <p className="text-[10px] font-bold text-foreground/70">3D Text & Titles</p>
            <p className="text-[8px] text-muted-foreground/40">Premium+ · 3D depth, lighting, rotation, materials</p>
          </div>
          <span className="text-[7px] rounded-full bg-purple-500/10 text-purple-400 px-2 py-0.5 font-bold">PREMIUM+</span>
        </div>
      </div>

      {/* Preview */}
      <div className="mx-4 my-3 rounded-xl border border-border/20 bg-black aspect-video flex items-center justify-center overflow-hidden relative">
        <div className="text-3xl font-black text-foreground/80" style={{ textShadow: `${rotationY * 0.5}px ${rotationX * 0.5}px ${depth * 0.3}px rgba(0,0,0,0.6), ${-rotationY * 0.2}px ${-rotationX * 0.2}px 2px rgba(255,215,0,0.15)`, transform: `perspective(500px) rotateX(${rotationX}deg) rotateY(${rotationY}deg)` }}>
          {text}
        </div>
      </div>

      {/* Text Input */}
      <div className="px-4 mb-3">
        <input type="text" value={text} onChange={(e) => setText(e.target.value)}
          className="w-full rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2 text-[11px] text-foreground/80 outline-none focus:border-gold/30 transition-colors text-center font-bold" />
      </div>

      {/* Materials */}
      <div className="px-4 mb-3">
        <p className="text-[9px] font-bold text-foreground/60 mb-2">Material</p>
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {MATERIALS.map((m) => (
            <button key={m.id} type="button" onClick={() => setMaterial(m.id)}
              className={`shrink-0 flex flex-col items-center gap-1 rounded-xl border p-2 transition-all ${material === m.id ? "border-gold/40" : "border-border/20"}`}>
              <div className={`w-8 h-8 rounded-lg ${m.color}`} />
              <span className={`text-[7px] font-medium ${material === m.id ? "text-gold" : "text-muted-foreground/40"}`}>{m.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="px-4 space-y-3">
        <Slider label="Depth" value={depth} min={0} max={80} onChange={setDepth} />
        <Slider label="Rotation X" value={rotationX} min={-90} max={90} onChange={setRotationX} unit="°" />
        <Slider label="Rotation Y" value={rotationY} min={-90} max={90} onChange={setRotationY} unit="°" />
        <Slider label="Light Intensity" value={lightIntensity} min={0} max={100} onChange={setLightIntensity} unit="%" />
        <Slider label="Light Angle" value={lightAngle} min={0} max={360} onChange={setLightAngle} unit="°" />
      </div>

      <div className="px-4 pt-4">
        <button type="button" className="w-full rounded-xl bg-gold py-2.5 text-[11px] font-bold text-black shadow-forge active:scale-95 transition-all flex items-center justify-center gap-1.5">
          <Type className="size-3.5" /> Apply 3D Text
        </button>
      </div>
    </div>
  );
}

function Slider({ label, value, min, max, onChange, unit = "" }: {
  label: string; value: number; min: number; max: number; onChange: (v: number) => void; unit?: string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-[9px] text-muted-foreground/60">{label}</span>
        <span className="text-[9px] tabular-nums text-gold/70">{value}{unit}</span>
      </div>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
    </div>
  );
}
