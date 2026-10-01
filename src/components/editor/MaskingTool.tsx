import { useState, useCallback } from "react";
import { Shapes, Circle, Square, Minus, Pentagon, Edit3, Diamond, ChevronDown, ChevronRight } from "lucide-react";
import { useEditor } from "./EditorContext";
import type { ClipMask } from "./editor-types";

const MASK_SHAPES = [
  { name: "Rectangle", icon: Square, desc: "Standard rectangular mask" },
  { name: "Circle", icon: Circle, desc: "Circular/elliptical mask" },
  { name: "Linear", icon: Minus, desc: "Gradient linear mask" },
  { name: "Mirror", icon: Minus, desc: "Mirrored gradient mask" },
  { name: "Freehand", icon: Edit3, desc: "Draw custom mask shape", premium: true },
];

function Section({ title, icon: Icon, defaultOpen = true, children }: {
  title: string; icon?: typeof Shapes; defaultOpen?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-1.5 px-4 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors">
        {open ? <ChevronDown className="size-3 text-gold/50" /> : <ChevronRight className="size-3 text-muted-foreground/50" />}
        {Icon && <Icon className="size-3 text-muted-foreground/40" />}
        <span className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50">{title}</span>
      </button>
      {open && <div className="px-4 pb-3 space-y-2">{children}</div>}
    </div>
  );
}

export function MaskingTool({ onClose }: { onClose: () => void }) {
  const { getSelectedClip, selectedClipId, updateClipMask } = useEditor();
  const clip = getSelectedClip();
  const existingMask = clip?.mask;

  const [selectedShape, setSelectedShape] = useState<string>(existingMask?.shape ?? "ellipse");
  const [feather, setFeather] = useState(existingMask?.feather ?? 15);
  const [opacity, setOpacity] = useState(existingMask?.opacity ?? 100);
  const [inverted, setInverted] = useState(existingMask?.inverted ?? false);
  const [posX, setPosX] = useState(existingMask?.x ?? 50);
  const [posY, setPosY] = useState(existingMask?.y ?? 50);
  const [maskWidth, setMaskWidth] = useState(existingMask?.width ?? 80);
  const [maskHeight, setMaskHeight] = useState(existingMask?.height ?? 80);

  const shapeMap: Record<string, ClipMask["shape"]> = {
    Rectangle: "rectangle",
    Circle: "ellipse",
    Linear: "linear",
    Mirror: "mirror",
    Freehand: "ellipse",
  };

  const applyMask = useCallback(() => {
    if (!selectedClipId) return;
    const shape = shapeMap[selectedShape] ?? "ellipse";
    updateClipMask(selectedClipId, {
      shape,
      x: posX,
      y: posY,
      width: maskWidth,
      height: maskHeight,
      rotation: 0,
      feather,
      opacity,
      inverted,
    });
  }, [selectedClipId, selectedShape, posX, posY, maskWidth, maskHeight, feather, opacity, inverted, updateClipMask]);

  const removeMask = useCallback(() => {
    if (!selectedClipId) return;
    updateClipMask(selectedClipId, null);
  }, [selectedClipId, updateClipMask]);

  return (
    <div className="pb-6">
      {/* Shape selector */}
      <Section title="Shape" icon={Shapes}>
        <div className="grid grid-cols-5 gap-1.5">
          {MASK_SHAPES.map(({ name, icon: Icon, premium }) => (
            <button
              key={name}
              type="button"
              onClick={() => setSelectedShape(name)}
              className={`relative flex flex-col items-center gap-1 rounded-xl border p-2.5 transition-all active:scale-95 ${selectedShape === name ? "border-gold/40 bg-gold/10" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}
            >
              <Icon className={`size-4 ${selectedShape === name ? "text-gold" : "text-muted-foreground/40"}`} />
              <span className="text-[7px] text-muted-foreground/50">{name}</span>
              {premium && <span className="absolute top-0.5 right-0.5 text-[5px] rounded bg-gold/10 text-gold/50 px-0.5 font-bold">PRO</span>}
            </button>
          ))}
        </div>
      </Section>

      {/* Mask controls */}
      <Section title="Controls" icon={Edit3}>
        <div className="space-y-2">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] text-muted-foreground/60">Feather</span>
              <span className="text-[9px] tabular-nums text-muted-foreground/50">{feather}px</span>
            </div>
            <input type="range" min={0} max={50} value={feather} onChange={(e) => setFeather(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] text-muted-foreground/60">Mask Opacity</span>
              <span className="text-[9px] tabular-nums text-muted-foreground/50">{opacity}%</span>
            </div>
            <input type="range" min={0} max={100} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
          </div>
          {/* Invert toggle */}
          <button type="button" onClick={() => setInverted(!inverted)} className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 transition-all ${inverted ? "border-gold/30 bg-gold/10" : "border-border/20 bg-[oklch(0.12_0.01_265)]"}`}>
            <span className="text-[10px] text-foreground/50">Invert Mask</span>
            <div className={`w-8 h-4 rounded-full transition-all ${inverted ? "bg-gold" : "bg-[oklch(0.18_0.01_265)]"}`}>
              <div className={`size-3.5 rounded-full bg-white shadow-sm mt-0.25 transition-transform ${inverted ? "translate-x-4" : "translate-x-0.5"}`} />
            </div>
          </button>
        </div>
      </Section>

      {/* Position */}
      <Section title="Position & Size" defaultOpen={false}>
        <div className="grid grid-cols-2 gap-2">
          {([
            { label: "X Position", val: posX, set: setPosX },
            { label: "Y Position", val: posY, set: setPosY },
            { label: "Width", val: maskWidth, set: setMaskWidth },
            { label: "Height", val: maskHeight, set: setMaskHeight },
          ] as const).map(({ label, val, set: setter }) => (
            <div key={label}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9px] text-muted-foreground/60">{label}</span>
                <span className="text-[9px] tabular-nums text-muted-foreground/50">{val}%</span>
              </div>
              <input type="range" min={0} max={100} value={val} onChange={(e) => setter(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
            </div>
          ))}
        </div>
      </Section>

      {/* Keyframes */}
      <Section title="Mask Keyframes" icon={Diamond} defaultOpen={false}>
        <div className="flex items-center justify-between">
          <span className="text-[9px] text-muted-foreground/50">Animate mask position and shape over time</span>
          <button type="button" className="rounded-lg bg-gold/10 px-2 py-1 text-[8px] font-bold text-gold/70 border border-gold/20 hover:bg-gold/20 active:scale-95 transition-all">
            + Add Keyframe
          </button>
        </div>
        <p className="text-[8px] text-muted-foreground/30 mt-1">Add keyframes to animate mask position, size, and shape over time.</p>
      </Section>

      {/* Apply / Remove buttons */}
      <div className="px-4 py-3 border-t border-border/20 flex gap-2">
        <button type="button" onClick={applyMask} className="flex-1 rounded-xl bg-gold/10 border border-gold/20 px-3 py-2 text-[9px] font-bold text-gold/70 hover:bg-gold/20 active:scale-95 transition-all">Apply Mask</button>
        <button type="button" onClick={removeMask} className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2 text-[9px] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all">Remove</button>
      </div>
    </div>
  );
}
