import { useState } from "react";
import {
  Image, Type, Download, Copy, RotateCcw, Layout, Sparkles,
  ChevronDown, ChevronRight,
} from "lucide-react";

const TEMPLATES = [
  { id: "clean", label: "Clean", desc: "Minimal overlay" },
  { id: "bold-text", label: "Bold Text", desc: "Large centered text" },
  { id: "split", label: "Split", desc: "50/50 layout" },
  { id: "frame", label: "Frame", desc: "Bordered frame" },
  { id: "gradient", label: "Gradient", desc: "Text over gradient" },
  { id: "contrast", label: "Contrast", desc: "High contrast text" },
];

export function ThumbnailMaker({ onClose }: { onClose: () => void }) {
  const [template, setTemplate] = useState("bold-text");
  const [title, setTitle] = useState("Your Title Here");
  const [fontSize, setFontSize] = useState(48);
  const [fontColor, setFontColor] = useState("#FFFFFF");
  const [bgOpacity, setBgOpacity] = useState(60);

  return (
    <div className="pb-6">
      {/* Preview */}
      <div className="mx-4 my-3 rounded-xl border border-border/20 overflow-hidden" style={{ aspectRatio: "16/9" }}>
        <div className="w-full h-full bg-gradient-to-br from-[oklch(0.3_0.08_260)] to-[oklch(0.2_0.06_280)] relative flex items-center justify-center">
          <div className="absolute inset-0 bg-black" style={{ opacity: bgOpacity / 100 }} />
          <div className="relative z-10 text-center px-4">
            <p style={{ fontSize: `${fontSize}px`, color: fontColor, fontWeight: 700, lineHeight: 1.1, textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>{title}</p>
          </div>
        </div>
      </div>

      {/* Template */}
      <div className="px-4 mb-3">
        <p className="text-[9px] font-bold text-foreground/60 mb-2">Template</p>
        <div className="grid grid-cols-3 gap-1.5">
          {TEMPLATES.map((t) => (
            <button key={t.id} type="button" onClick={() => setTemplate(t.id)}
              className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition-all active:scale-95 ${template === t.id ? "border-gold/40 bg-gold/[0.06]" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}>
              <Layout className={`size-3.5 ${template === t.id ? "text-gold" : "text-muted-foreground/40"}`} />
              <span className={`text-[8px] font-bold ${template === t.id ? "text-gold" : "text-foreground/60"}`}>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="px-4 space-y-3">
        <div>
          <label className="text-[8px] text-muted-foreground/40 block mb-1">Title Text</label>
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2 text-[11px] text-foreground/80 outline-none focus:border-gold/30 transition-colors" />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[9px] text-muted-foreground/60">Font Size</span>
            <span className="text-[9px] tabular-nums text-gold/70">{fontSize}px</span>
          </div>
          <input type="range" min={16} max={96} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[9px] text-muted-foreground/60">Background Opacity</span>
            <span className="text-[9px] tabular-nums text-gold/70">{bgOpacity}%</span>
          </div>
          <input type="range" min={0} max={100} value={bgOpacity} onChange={(e) => setBgOpacity(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
        </div>
        <div>
          <label className="text-[8px] text-muted-foreground/40 block mb-1">Font Color</label>
          <div className="flex gap-2">
            {["#FFFFFF", "#000000", "#FFD700", "#FF4444", "#44FF44", "#4444FF"].map((c) => (
              <button key={c} type="button" onClick={() => setFontColor(c)}
                className={`size-7 rounded-lg border-2 transition-all ${fontColor === c ? "border-gold scale-110" : "border-border/30"}`}
                style={{ backgroundColor: c }} />
            ))}
          </div>
        </div>
      </div>

      <div className="px-4 pt-4 flex gap-2">
        <button type="button" className="flex-1 rounded-xl bg-gold py-2.5 text-[11px] font-bold text-black shadow-forge active:scale-95 transition-all flex items-center justify-center gap-1.5">
          <Download className="size-3.5" /> Save Thumbnail
        </button>
        <button type="button" className="rounded-xl border border-border/25 px-4 py-2.5 text-[10px] text-muted-foreground/50 hover:bg-[oklch(0.14_0.01_265)] active:scale-95 transition-all">
          <Copy className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
