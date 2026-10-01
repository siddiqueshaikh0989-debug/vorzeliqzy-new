import { useState } from "react";
import { LayoutGrid, Plus, Trash2, Image, ChevronDown, ChevronRight, Palette, Grid3X3, Maximize2 } from "lucide-react";

interface CollageImage { id: string; label: string; thumbnail: string; }

const LAYOUT_PRESETS = [
  { id: "2h", label: "2 Horizontal", grid: "grid-cols-2", desc: "2 cells side by side" },
  { id: "2v", label: "2 Vertical", grid: "grid-rows-2", desc: "2 cells stacked" },
  { id: "3c", label: "3 Column", grid: "grid-cols-3", desc: "3 columns" },
  { id: "3l", label: "3 Layout", grid: "grid-cols-2", desc: "1 large + 2 small" },
  { id: "4g", label: "4 Grid", grid: "grid-cols-2 grid-rows-2", desc: "2×2 grid" },
  { id: "5p", label: "5 Panel", grid: "grid-cols-3", desc: "5-cell layout" },
  { id: "6g", label: "6 Grid", grid: "grid-cols-3 grid-rows-2", desc: "3×2 grid" },
  { id: "9g", label: "9 Grid", grid: "grid-cols-3 grid-rows-3", desc: "3×3 grid" },
];

const SAMPLE_IMAGES: CollageImage[] = [
  { id: "img1", label: "Landscape", thumbnail: "linear-gradient(135deg, oklch(0.25 0.08 140), oklch(0.20 0.06 180))" },
  { id: "img2", label: "Portrait", thumbnail: "linear-gradient(135deg, oklch(0.25 0.10 300), oklch(0.20 0.08 340))" },
  { id: "img3", label: "City", thumbnail: "linear-gradient(135deg, oklch(0.22 0.06 260), oklch(0.18 0.04 300))" },
  { id: "img4", label: "Food", thumbnail: "linear-gradient(135deg, oklch(0.25 0.08 72), oklch(0.20 0.06 100))" },
  { id: "img5", label: "Nature", thumbnail: "linear-gradient(135deg, oklch(0.22 0.10 120), oklch(0.18 0.08 160))" },
  { id: "img6", label: "Abstract", thumbnail: "linear-gradient(135deg, oklch(0.25 0.12 320), oklch(0.20 0.10 280))" },
];

export function CollageTool({ onClose }: { onClose: () => void }) {
  const [layout, setLayout] = useState("4g");
  const [spacing, setSpacing] = useState(4);
  const [borderRadius, setBorderRadius] = useState(8);
  const [borderWidth, setBorderWidth] = useState(0);
  const [borderColor, setBorderColor] = useState("#d4a053");
  const [backgroundColor, setBackgroundColor] = useState("#000000");
  const [images, setImages] = useState<CollageImage[]>(SAMPLE_IMAGES.slice(0, 4));
  const [animate, setAnimate] = useState(true);

  const removeImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  const addImage = () => {
    const remaining = SAMPLE_IMAGES.filter((img) => !images.find((i) => i.id === img.id));
    if (remaining.length > 0) {
      setImages((prev) => [...prev, remaining[0]!]);
    }
  };

  const currentLayout = LAYOUT_PRESETS.find((l) => l.id === layout);
  const cellCount = layout === "9g" ? 9 : layout === "6g" ? 6 : layout === "4g" ? 4 : layout === "5p" ? 5 : layout === "3l" ? 3 : layout === "3c" ? 3 : 2;

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden">
      {/* Preview */}
      <div className="mx-4 mt-3 rounded-xl border border-border/20 overflow-hidden" style={{ backgroundColor }}>
        <div className={`p-1 gap-[${spacing}px]`} style={{ display: "grid", gridTemplateColumns: currentLayout?.grid.includes("grid-cols-3") ? "repeat(3, 1fr)" : "repeat(2, 1fr)", gridTemplateRows: currentLayout?.grid.includes("grid-rows-3") ? "repeat(3, 1fr)" : currentLayout?.grid.includes("grid-rows-2") ? "repeat(2, 1fr)" : "1fr", gap: spacing, padding: spacing }}>
          {Array.from({ length: cellCount }, (_, i) => {
            const img = images[i % images.length];
            return (
              <div key={i} className="relative aspect-square overflow-hidden"
                style={{ borderRadius, borderWidth, borderColor, borderStyle: borderWidth > 0 ? "solid" : "none" }}>
                {img ? (
                  <div className="w-full h-full" style={{ background: img.thumbnail }}>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                    <span className="absolute bottom-1 left-1 text-[7px] text-white/60 font-bold">{img.label}</span>
                  </div>
                ) : (
                  <div className="w-full h-full bg-foreground/5 flex items-center justify-center">
                    <Image className="size-4 text-muted-foreground/20" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Controls */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {/* Layout */}
        <div>
          <label className="text-[9px] text-muted-foreground/50 uppercase tracking-wider font-bold">Layout</label>
          <div className="grid grid-cols-4 gap-1.5 mt-1.5">
            {LAYOUT_PRESETS.map((preset) => (
              <button key={preset.id} type="button" onClick={() => setLayout(preset.id)}
                className={`rounded-lg border p-2 text-center transition-all ${layout === preset.id ? "border-gold/30 bg-gold/10" : "border-border/15 bg-[oklch(0.10_0.01_265)] hover:bg-[oklch(0.13_0.01_265)]"}`}>
                <LayoutGrid className="size-3.5 mx-auto text-muted-foreground/40" />
                <span className="text-[8px] text-muted-foreground/40 mt-0.5 block">{preset.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Spacing */}
        <div>
          <div className="flex items-center justify-between">
            <label className="text-[9px] text-muted-foreground/50 uppercase tracking-wider font-bold">Spacing</label>
            <span className="text-[10px] font-display text-gold tabular-nums">{spacing}px</span>
          </div>
          <input type="range" min={0} max={16} step={1} value={spacing} onChange={(e) => setSpacing(Number(e.target.value))} className="slider-gold mt-1 w-full" />
        </div>

        {/* Border Radius */}
        <div>
          <div className="flex items-center justify-between">
            <label className="text-[9px] text-muted-foreground/50 uppercase tracking-wider font-bold">Rounded Corners</label>
            <span className="text-[10px] font-display text-gold tabular-nums">{borderRadius}px</span>
          </div>
          <input type="range" min={0} max={24} step={2} value={borderRadius} onChange={(e) => setBorderRadius(Number(e.target.value))} className="slider-gold mt-1 w-full" />
        </div>

        {/* Border */}
        <div>
          <div className="flex items-center justify-between">
            <label className="text-[9px] text-muted-foreground/50 uppercase tracking-wider font-bold">Border</label>
            <span className="text-[10px] font-display text-gold tabular-nums">{borderWidth}px</span>
          </div>
          <input type="range" min={0} max={6} step={1} value={borderWidth} onChange={(e) => setBorderWidth(Number(e.target.value))} className="slider-gold mt-1 w-full" />
          {borderWidth > 0 && (
            <div className="flex gap-1.5 mt-1.5">
              {["#d4a053", "#ffffff", "#000000", "#7c6bff", "#2dd4bf"].map((c) => (
                <button key={c} type="button" onClick={() => setBorderColor(c)}
                  className={`size-5 rounded-full border-2 transition-all ${borderColor === c ? "border-white scale-110" : "border-transparent"}`}
                  style={{ backgroundColor: c }} />
              ))}
            </div>
          )}
        </div>

        {/* Background Color */}
        <div>
          <label className="text-[9px] text-muted-foreground/50 uppercase tracking-wider font-bold">Background</label>
          <div className="flex gap-1.5 mt-1.5">
            {["#000000", "#1a1a1a", "#ffffff", "#1a0a2e", "#0a2e1a"].map((c) => (
              <button key={c} type="button" onClick={() => setBackgroundColor(c)}
                className={`size-6 rounded-lg border-2 transition-all ${backgroundColor === c ? "border-gold" : "border-border/20"}`}
                style={{ backgroundColor: c }} />
            ))}
          </div>
        </div>

        {/* Images */}
        <div>
          <div className="flex items-center justify-between">
            <label className="text-[9px] text-muted-foreground/50 uppercase tracking-wider font-bold">Images ({images.length})</label>
            <button type="button" onClick={addImage} disabled={images.length >= SAMPLE_IMAGES.length}
              className="text-[9px] text-gold/60 hover:text-gold transition-all disabled:opacity-30">+ Add</button>
          </div>
          <div className="flex gap-1.5 mt-1.5 overflow-x-auto pb-1">
            {images.map((img) => (
              <div key={img.id} className="relative group shrink-0">
                <div className="w-12 h-12 rounded-lg border border-border/20" style={{ background: img.thumbnail }} />
                <button type="button" onClick={() => removeImage(img.id)}
                  className="absolute -top-1 -right-1 size-3.5 rounded-full bg-red-500/80 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Trash2 className="size-2 text-white" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-auto border-t border-border/20 px-4 py-2.5 bg-[oklch(0.08_0.01_265)] shrink-0">
        <div className="flex items-center justify-between">
          <span className="text-[9px] text-muted-foreground/40">{cellCount} cells · {currentLayout?.label}</span>
          <button type="button" onClick={onClose} className="rounded-xl bg-gold/15 border border-gold/20 px-4 py-2 text-[10px] font-bold text-gold hover:bg-gold/25 active:scale-95 transition-all">
            Apply Collage
          </button>
        </div>
      </div>
    </div>
  );
}
