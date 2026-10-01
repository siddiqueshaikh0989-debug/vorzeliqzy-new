import { useState } from "react";
import {
  Sparkles, Wind, Droplets, Cloud, Sun, Snowflake, Star,
  ChevronDown, ChevronRight, Check,
} from "lucide-react";

const PARTICLE_TYPES = [
  { id: "dust", label: "Dust", icon: Cloud, color: "text-amber-400" },
  { id: "sparks", label: "Sparks", icon: Sparkles, color: "text-orange-400" },
  { id: "smoke", label: "Smoke", icon: Cloud, color: "text-gray-400" },
  { id: "light", label: "Light Particles", icon: Sun, color: "text-yellow-300" },
  { id: "rain", label: "Rain", icon: Droplets, color: "text-blue-400" },
  { id: "snow", label: "Snow", icon: Snowflake, color: "text-white/70" },
  { id: "fire", label: "Fire", icon: Sparkles, color: "text-red-400" },
  { id: "energy", label: "Energy", icon: Star, color: "text-purple-400" },
  { id: "confetti", label: "Confetti", icon: Sparkles, color: "text-pink-400" },
  { id: "bubbles", label: "Bubbles", icon: Droplets, color: "text-cyan-300" },
];

export function AdvancedParticleTool({ onClose }: { onClose: () => void }) {
  const [selectedType, setSelectedType] = useState("dust");
  const [count, setCount] = useState(200);
  const [size, setSize] = useState(3);
  const [speed, setSpeed] = useState(50);
  const [lifetime, setLifetime] = useState(3);
  const [density, setDensity] = useState(50);
  const [opacity, setOpacity] = useState(70);
  const [direction, setDirection] = useState(90);

  return (
    <div className="pb-6">
      <div className="px-4 py-2 border-b border-border/20 bg-gradient-to-r from-purple-500/[0.06] to-gold/[0.06]">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-gold" />
          <div className="flex-1">
            <p className="text-[10px] font-bold text-foreground/70">Advanced Particle System</p>
            <p className="text-[8px] text-muted-foreground/40">Premium+ · Dust, sparks, smoke, rain, snow, energy particles</p>
          </div>
          <span className="text-[7px] rounded-full bg-purple-500/10 text-purple-400 px-2 py-0.5 font-bold">PREMIUM+</span>
        </div>
      </div>

      {/* Preview */}
      <div className="mx-4 my-3 rounded-xl border border-border/20 bg-black aspect-video flex items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0">
          {Array.from({ length: Math.min(count / 20, 30) }).map((_, i) => {
            const x = Math.random() * 100;
            const y = Math.random() * 100;
            const delay = Math.random() * 2;
            return (
              <div key={i} className="absolute rounded-full bg-white/40 animate-pulse" style={{ left: `${x}%`, top: `${y}%`, width: `${size}px`, height: `${size}px`, animationDelay: `${delay}s`, opacity: opacity / 100 }} />
            );
          })}
        </div>
        <p className="relative z-10 text-[10px] text-foreground/30">Preview — {PARTICLE_TYPES.find((p) => p.id === selectedType)?.label}</p>
      </div>

      {/* Particle Type */}
      <div className="px-4 mb-3">
        <p className="text-[9px] font-bold text-foreground/60 mb-2">Particle Type</p>
        <div className="grid grid-cols-5 gap-1.5">
          {PARTICLE_TYPES.map((pt) => (
            <button key={pt.id} type="button" onClick={() => setSelectedType(pt.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl border p-2 transition-all active:scale-95 ${selectedType === pt.id ? "border-gold/40 bg-gold/[0.06]" : "border-border/20 bg-[oklch(0.12_0.01_265)]"}`}>
              <pt.icon className={`size-3.5 ${selectedType === pt.id ? "text-gold" : pt.color}`} />
              <span className={`text-[6px] font-medium ${selectedType === pt.id ? "text-gold" : "text-muted-foreground/40"}`}>{pt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="px-4 space-y-3">
        <Slider label="Count" value={count} min={10} max={500} onChange={setCount} />
        <Slider label="Size" value={size} min={1} max={10} onChange={setSize} unit="px" />
        <Slider label="Speed" value={speed} min={0} max={100} onChange={setSpeed} unit="%" />
        <Slider label="Lifetime" value={lifetime} min={0.5} max={10} onChange={setLifetime} unit="s" />
        <Slider label="Density" value={density} min={0} max={100} onChange={setDensity} unit="%" />
        <Slider label="Opacity" value={opacity} min={0} max={100} onChange={setOpacity} unit="%" />
        <Slider label="Direction" value={direction} min={0} max={360} onChange={setDirection} unit="°" />
      </div>

      <div className="px-4 pt-4">
        <button type="button" className="w-full rounded-xl bg-gold py-2.5 text-[11px] font-bold text-black shadow-forge active:scale-95 transition-all flex items-center justify-center gap-1.5">
          <Sparkles className="size-3.5" /> Apply Particles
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
      <input type="range" min={min} max={max} step={unit === "s" ? 0.5 : 1} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
    </div>
  );
}
