/**
 * Vorzeliqzy Photo Editor Shell — Bottom toolbar interaction.
 *
 * Matches the reference image:
 *   MAIN TOOLBAR → TAP CATEGORY → CATEGORY TOOLBAR → HORIZONTAL SWIPE → BACK → MAIN
 *
 * Layout:
 *   [Header]
 *   [Photo Canvas]
 *   [Bottom Toolbar]
 *
 * NO left panel, NO right panel, NO half-screen sheet.
 */

import { useState, useRef, useCallback } from "react";
import {
  ChevronLeft,
  Download,
  Undo2,
  Redo2,
  RotateCcw,
  Home,
  // Edit
  Crop, Maximize, RotateCw, FlipHorizontal2, FlipVertical2, Move, Grid3X3,
  // Adjust
  Sun, Contrast, Droplets, Thermometer, Eye, Sparkles, Aperture, Lightbulb, Waves,
  // Filter
  Wand2,
  // Text
  Type, Bold, Italic, Underline,
  // Stickers
  Smile, Star, Circle, Triangle, Heart, Hexagon,
  // Layers
  Layers, Plus, Trash2, EyeOff, Copy, ArrowUp, ArrowDown,
  // Mask
  BoxSelect, CircleDot, Pen,
  // Retouch
  Paintbrush, Eraser, Target,
  // Background
  PaintBucket, Image,
  // Animation
  Key,
  // AI
  Brain, Wand,
  // More
  Settings, Info,
  // Tools
  Scissors, Clock, Gauge, Volume2, Palette, SlidersHorizontal,
  ZoomIn, ZoomOut,
} from "lucide-react";
import { usePhotoEditor } from "./PhotoEditorContext";
import { PhotoCanvas, exportPhoto } from "./PhotoCanvas";
import { EditTools } from "./tools/EditTools";
import { AdjustTools } from "./tools/AdjustTools";
import { FilterTools } from "./tools/FilterTools";
import { TextTools } from "./tools/TextTools";
import { StickerTools } from "./tools/StickerTools";
import { LayerTools } from "./tools/LayerTools";
import { MaskTools } from "./tools/MaskTools";
import { RetouchTools } from "./tools/RetouchTools";
import { BackgroundTools } from "./tools/BackgroundTools";
import { AnimationTools } from "./tools/AnimationTools";

/* ════════════════════════════════════════════════════════════════
   Category definitions
   ════════════════════════════════════════════════════════════════ */

interface CategoryDef {
  id: string;
  label: string;
  icon: typeof Crop;
  tools: { id: string; label: string; icon: typeof Crop }[];
}

const CATEGORIES: CategoryDef[] = [
  {
    id: "edit", label: "Edit", icon: Crop,
    tools: [
      { id: "crop", label: "Crop", icon: Crop },
      { id: "resize", label: "Resize", icon: Maximize },
      { id: "rotate", label: "Rotate", icon: RotateCw },
      { id: "flip-h", label: "Flip H", icon: FlipHorizontal2 },
      { id: "flip-v", label: "Flip V", icon: FlipVertical2 },
      { id: "straighten", label: "Straighten", icon: Move },
      { id: "perspective", label: "Perspective", icon: Grid3X3 },
    ],
  },
  {
    id: "adjust", label: "Adjust", icon: SlidersHorizontal,
    tools: [
      { id: "brightness", label: "Brightness", icon: Sun },
      { id: "contrast", label: "Contrast", icon: Contrast },
      { id: "exposure", label: "Exposure", icon: Eye },
      { id: "saturation", label: "Saturation", icon: Droplets },
      { id: "vibrance", label: "Vibrance", icon: Sparkles },
      { id: "temperature", label: "Temp", icon: Thermometer },
      { id: "tint", label: "Tint", icon: Palette },
      { id: "highlights", label: "Highlights", icon: Lightbulb },
      { id: "shadows", label: "Shadows", icon: Waves },
      { id: "fade", label: "Fade", icon: Aperture },
      { id: "sharpen", label: "Sharpen", icon: Target },
      { id: "vignette", label: "Vignette", icon: CircleDot },
      { id: "clarity", label: "Clarity", icon: Eye },
      { id: "blacks", label: "Blacks", icon: Contrast },
      { id: "whites", label: "Whites", icon: Sun },
    ],
  },
  {
    id: "filters", label: "Filters", icon: Wand2,
    tools: [
      { id: "filter-gallery", label: "Gallery", icon: Wand2 },
      { id: "filter-intensity", label: "Intensity", icon: SlidersHorizontal },
    ],
  },
  {
    id: "text", label: "Text", icon: Type,
    tools: [
      { id: "add-text", label: "Add Text", icon: Type },
      { id: "font", label: "Font", icon: Type },
      { id: "style", label: "Style", icon: Bold },
      { id: "color", label: "Color", icon: Palette },
      { id: "stroke", label: "Stroke", icon: Pen },
      { id: "shadow", label: "Shadow", icon: Eye },
      { id: "spacing", label: "Spacing", icon: Move },
      { id: "background", label: "BG", icon: PaintBucket },
      { id: "alignment", label: "Align", icon: Grid3X3 },
    ],
  },
  {
    id: "stickers", label: "Stickers", icon: Smile,
    tools: [
      { id: "emoji", label: "Emoji", icon: Smile },
      { id: "shapes", label: "Shapes", icon: Circle },
      { id: "decorative", label: "Decor", icon: Star },
    ],
  },
  {
    id: "layers", label: "Layers", icon: Layers,
    tools: [
      { id: "layer-list", label: "Layers", icon: Layers },
      { id: "add-layer", label: "Add", icon: Plus },
      { id: "duplicate", label: "Duplicate", icon: Copy },
      { id: "delete-layer", label: "Delete", icon: Trash2 },
      { id: "visibility", label: "Visible", icon: EyeOff },
      { id: "opacity", label: "Opacity", icon: SlidersHorizontal },
      { id: "blend", label: "Blend", icon: Layers },
    ],
  },
  {
    id: "mask", label: "Mask", icon: BoxSelect,
    tools: [
      { id: "rect-mask", label: "Rectangle", icon: BoxSelect },
      { id: "circle-mask", label: "Circle", icon: CircleDot },
      { id: "freeform-mask", label: "Freeform", icon: Pen },
      { id: "feather", label: "Feather", icon: Sparkles },
      { id: "invert-mask", label: "Invert", icon: RotateCw },
    ],
  },
  {
    id: "retouch", label: "Retouch", icon: Paintbrush,
    tools: [
      { id: "spot-heal", label: "Spot", icon: Target },
      { id: "smoothing", label: "Smooth", icon: Sparkles },
      { id: "red-eye", label: "Red-eye", icon: Eye },
      { id: "object-erase", label: "Erase", icon: Eraser },
    ],
  },
  {
    id: "background", label: "BG", icon: PaintBucket,
    tools: [
      { id: "solid-bg", label: "Solid", icon: PaintBucket },
      { id: "gradient-bg", label: "Gradient", icon: Palette },
      { id: "blur-bg", label: "Blur", icon: Aperture },
      { id: "remove-bg", label: "Remove", icon: Trash2 },
    ],
  },
  {
    id: "animation", label: "Animate", icon: Key,
    tools: [
      { id: "position-kf", label: "Position", icon: Move },
      { id: "scale-kf", label: "Scale", icon: ZoomIn },
      { id: "rotation-kf", label: "Rotation", icon: RotateCw },
      { id: "opacity-kf", label: "Opacity", icon: Eye },
    ],
  },
];

/* ════════════════════════════════════════════════════════════════
   Component
   ════════════════════════════════════════════════════════════════ */

type ToolbarMode = "main" | "category" | "tool";

interface PhotoEditorShellProps {
  projectId: string;
  projectName: string;
  sourceUrl: string;
  sourceWidth: number;
  sourceHeight: number;
  onBack: () => void;
}

export function PhotoEditorShell({
  projectId,
  projectName,
  sourceUrl,
  sourceWidth,
  sourceHeight,
  onBack,
}: PhotoEditorShellProps) {
  const photo = usePhotoEditor();
  const { state, undo, redo, canUndo, canRedo } = photo;

  const [toolbarMode, setToolbarMode] = useState<ToolbarMode>("main");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const barRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const selectCategory = useCallback((catId: string) => {
    setActiveCategory(catId);
    setToolbarMode("category");
    // Scroll tab into view
    if (barRef.current) {
      const btn = barRef.current.querySelector(`[data-cat="${catId}"]`) as HTMLElement;
      btn?.scrollIntoView({ behavior: "smooth", inline: "center" });
    }
  }, []);

  const selectTool = useCallback((toolId: string) => {
    setActiveTool(toolId);
    setToolbarMode("tool");
  }, []);

  const goBack = useCallback(() => {
    if (toolbarMode === "tool") {
      setToolbarMode("category");
      setActiveTool(null);
    } else if (toolbarMode === "category") {
      setToolbarMode("main");
      setActiveCategory(null);
    }
  }, [toolbarMode]);

  const handleExport = useCallback(async () => {
    setExporting(true);
    try {
      // Load the image
      const img = new window.Image();
      img.crossOrigin = "anonymous";
      img.src = state.sourceUrl;
      await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = rej; });

      const blob = await exportPhoto(img, state);
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${state.name}.${state.exportFormat}`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("Export failed:", err);
    }
    setExporting(false);
  }, [state]);

  const category = CATEGORIES.find((c) => c.id === activeCategory);

  /* ── Render tool content ── */
  const renderToolContent = () => {
    if (!activeCategory) return null;
    switch (activeCategory) {
      case "edit": return <EditTools activeTool={activeTool} onSelectTool={selectTool} />;
      case "adjust": return <AdjustTools activeTool={activeTool} onSelectTool={selectTool} />;
      case "filters": return <FilterTools />;
      case "text": return <TextTools />;
      case "stickers": return <StickerTools />;
      case "layers": return <LayerTools />;
      case "mask": return <MaskTools />;
      case "retouch": return <RetouchTools />;
      case "background": return <BackgroundTools />;
      case "animation": return <AnimationTools />;
      default: return null;
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden" style={{ background: "#08090c" }}>
      {/* ═══ Header ═══ */}
      <header className="shrink-0 flex items-center justify-between px-3 h-11 z-20"
        style={{ background: "#0c0e13", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onBack}
            className="flex items-center justify-center w-8 h-8 rounded-lg hover:bg-white/5 transition-colors">
            <Home className="w-4 h-4 text-white/60" />
          </button>
          <span className="text-[11px] font-bold tracking-wider text-[#d4a56b]">
            VORZELIQZY
          </span>
          <span className="text-[9px] text-white/20 hidden sm:inline">PHOTO</span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={undo} disabled={!canUndo}
            className="flex items-center justify-center w-8 h-8 rounded-lg hover:bg-white/5 disabled:opacity-20 transition-colors">
            <Undo2 className="w-3.5 h-3.5 text-white/60" />
          </button>
          <button type="button" onClick={redo} disabled={!canRedo}
            className="flex items-center justify-center w-8 h-8 rounded-lg hover:bg-white/5 disabled:opacity-20 transition-colors">
            <Redo2 className="w-3.5 h-3.5 text-white/60" />
          </button>
          <button type="button" onClick={handleExport} disabled={exporting}
            className="flex items-center gap-1.5 px-3 h-7 rounded-lg text-[10px] font-bold tracking-wide text-black transition-colors"
            style={{ background: "linear-gradient(135deg, #d4a56b, #e8c080)" }}>
            <Download className="w-3 h-3" />
            <span className="hidden sm:inline">{exporting ? "EXPORTING..." : "EXPORT"}</span>
          </button>
        </div>
      </header>

      {/* ═══ Photo Canvas ═══ */}
      <div className="flex-1 min-h-0 relative overflow-hidden" style={{ background: "#000" }}>
        <PhotoCanvas className="w-full h-full" />
      </div>

      {/* ═══ Bottom Toolbar ═══ */}
      <div className="shrink-0 relative z-20" style={{ background: "#0c0e13", borderTop: "1px solid rgba(255,255,255,0.04)" }}>
        {/* ── MAIN MODE: category tabs ── */}
        {toolbarMode === "main" && (
          <div ref={barRef}
            className="flex overflow-x-auto gap-0.5 px-2 py-2 no-scrollbar"
            style={{ WebkitOverflowScrolling: "touch" }}>
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <button key={cat.id} data-cat={cat.id} type="button"
                  onClick={() => selectCategory(cat.id)}
                  className="flex flex-col items-center gap-0.5 shrink-0 px-3 py-1.5 rounded-xl hover:bg-white/5 transition-colors">
                  <Icon className="w-4 h-4 text-white/50" />
                  <span className="text-[8px] font-bold text-white/40 tracking-wide">{cat.label.toUpperCase()}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* ── CATEGORY MODE: category tools ── */}
        {toolbarMode === "category" && category && (
          <div ref={barRef}
            className="flex overflow-x-auto gap-0.5 px-2 py-2 no-scrollbar"
            style={{ WebkitOverflowScrolling: "touch" }}>
            {/* Back button */}
            <button type="button" onClick={goBack}
              className="flex flex-col items-center gap-0.5 shrink-0 px-3 py-1.5 rounded-xl hover:bg-white/5 transition-colors">
              <ChevronLeft className="w-4 h-4 text-[#e8850c]" />
              <span className="text-[8px] font-bold text-[#e8850c] tracking-wide">BACK</span>
            </button>
            {/* Category name label */}
            <div className="flex items-center shrink-0 px-2">
              <span className="text-[9px] font-bold tracking-widest text-white/20">{category.label.toUpperCase()}</span>
            </div>
            {/* Tools */}
            {category.tools.map((tool) => {
              const Icon = tool.icon;
              const isActive = activeTool === tool.id;
              return (
                <button key={tool.id} type="button"
                  onClick={() => selectTool(tool.id)}
                  className={`flex flex-col items-center gap-0.5 shrink-0 px-3 py-1.5 rounded-xl transition-colors ${
                    isActive ? "bg-[#e8850c]/15" : "hover:bg-white/5"
                  }`}>
                  <Icon className={`w-4 h-4 ${isActive ? "text-[#e8850c]" : "text-white/50"}`} />
                  <span className={`text-[8px] font-bold tracking-wide ${isActive ? "text-[#e8850c]" : "text-white/40"}`}>
                    {tool.label.toUpperCase()}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* ── TOOL MODE: tool controls ── */}
        {toolbarMode === "tool" && (
          <div className="max-h-[200px] overflow-y-auto">
            {/* Top bar: back + category tools */}
            <div ref={barRef}
              className="flex overflow-x-auto gap-0.5 px-2 pt-2 pb-1 no-scrollbar"
              style={{ WebkitOverflowScrolling: "touch" }}>
              <button type="button" onClick={goBack}
                className="flex items-center justify-center shrink-0 w-8 h-8 rounded-lg bg-[#e8850c]/10 hover:bg-[#e8850c]/20 transition-colors">
                <ChevronLeft className="w-4 h-4 text-[#e8850c]" />
              </button>
              {category?.tools.map((tool) => {
                const Icon = tool.icon;
                const isActive = activeTool === tool.id;
                return (
                  <button key={tool.id} type="button"
                    onClick={() => selectTool(tool.id)}
                    className={`flex items-center gap-1 shrink-0 px-2.5 h-8 rounded-lg transition-colors ${
                      isActive ? "bg-[#e8850c]/15" : "hover:bg-white/5"
                    }`}>
                    <Icon className={`w-3.5 h-3.5 ${isActive ? "text-[#e8850c]" : "text-white/40"}`} />
                    <span className={`text-[8px] font-bold tracking-wide ${isActive ? "text-[#e8850c]" : "text-white/40"}`}>
                      {tool.label.toUpperCase()}
                    </span>
                  </button>
                );
              })}
            </div>
            {/* Tool content area */}
            <div className="px-3 pb-3">
              {renderToolContent()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
