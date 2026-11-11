import { useState } from "react";
import { useEditor } from "./EditorContext";
import { usePremiumGate } from "@/components/premium/usePremiumGate";
import {
  Play, Pause, SkipForward, RotateCcw, X, Grid3X3, Crosshair,
  Square, ChevronDown, Plus,
} from "lucide-react";

export function GridOverlayTool({ onClose }: { onClose: () => void }) {
  const { setActivePanel, showSafeArea, showGrid, showRulers, toggleSafeArea, toggleGrid, toggleRulers } = useEditor();
  const { hasAccess } = usePremiumGate();
  const [mode, setMode] = useState<"grid" | "safe" | "rulers">("grid");

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Grid3X3 className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">Grid Overlay</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {[
          { id: "grid" as const, icon: Grid3X3, label: "Grid" },
          { id: "safe" as const, icon: Crosshair, label: "Safe Area" },
          { id: "rulers" as const, icon: Square, label: "Rulers" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMode(tab.id)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap transition-all ${
              mode === tab.id
                ? "bg-gold/15 text-gold border border-gold/25"
                : "text-white/35 hover:text-white/55 hover:bg-white/5 border border-transparent"
            }`}
          >
            <tab.icon className="size-3" />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-2">
        {mode === "grid" && (
          <>
            <div className="flex items-center justify-between text-[10px] text-white/50">
              <span>Show grid lines</span>
              <button
                type="button"
                onClick={toggleGrid}
                className={`rounded-lg px-3 py-1.5 text-[9px] font-bold transition-all ${showGrid ? "bg-gold/15 text-gold border border-gold/25" : "bg-[#1a1a24] text-white/40 hover:text-foreground/60 border border-transparent"}`}
              >
                {showGrid ? "On" : "Off"}
              </button>
            </div>
            <div className="flex items-center justify-between text-[10px] text-white/50">
              <span>Show rulers</span>
              <button
                type="button"
                onClick={toggleRulers}
                className={`rounded-lg px-3 py-1.5 text-[9px] font-bold transition-all ${showRulers ? "bg-gold/15 text-gold border border-gold/25" : "bg-[#1a1a24] text-white/40 hover:text-foreground/60 border border-transparent"}`}
              >
                {showRulers ? "On" : "Off"}
              </button>
            </div>
            <div className="flex items-center justify-between text-[10px] text-white/50">
              <span>Show safe area mask</span>
              <button
                type="button"
                onClick={toggleSafeArea}
                className={`rounded-lg px-3 py-1.5 text-[9px] font-bold transition-all ${showSafeArea ? "bg-gold/15 text-gold border border-gold/25" : "bg-[#1a1a24] text-white/40 hover:text-foreground/60 border border-transparent"}`}
              >
                {showSafeArea ? "On" : "Off"}
              </button>
            </div>
            <p className="text-[8px] text-white/20">
              Standard grid (16:9, 9:16, 1:1) · Safe action area (80%) · Title safe (90%)
            </p>
          </>
        )}

        {mode === "safe" && (
          <>
            <div className="flex items-center justify-between text-[10px] text-white/50">
              <span>Show safe area mask</span>
              <button
                type="button"
                onClick={toggleSafeArea}
                className={`rounded-lg px-3 py-1.5 text-[9px] font-bold transition-all ${showSafeArea ? "bg-gold/15 text-gold border border-gold/25" : "bg-[#1a1a24] text-white/40 hover:text-foreground/60 border border-transparent"}`}
              >
                {showSafeArea ? "On" : "Off"}
              </button>
            </div>
            <div className="flex items-center justify-between text-[10px] text-white/50">
              <span>Show action safe (90%)</span>
              <button
                type="button"
                onClick={() => toggleGrid()}
                className={`rounded-lg px-3 py-1.5 text-[9px] font-bold transition-all ${showGrid ? "bg-gold/15 text-gold border border-gold/25" : "bg-[#1a1a24] text-white/40 hover:text-foreground/60 border border-transparent"}`}
              >
                {showGrid ? "On" : "Off"}
              </button>
            </div>
            <p className="text-[8px] text-white/20">Action safe (inner 90%) leaves margin for safe fallbacks.</p>
          </>
        )}

        {mode === "rulers" && (
          <>
            <div className="flex items-center justify-between text-[10px] text-white/50">
              <span>Show rulers</span>
              <button
                type="button"
                onClick={toggleRulers}
                className={`rounded-lg px-3 py-1.5 text-[9px] font-bold transition-all ${showRulers ? "bg-gold/15 text-gold border border-gold/25" : "bg-[#1a1a24] text-white/40 hover:text-foreground/60 border border-transparent"}`}
              >
                {showRulers ? "On" : "Off"}
              </button>
            </div>
            <p className="text-[8px] text-white/20">Ruler overlay in percentage of timeline width.</p>
          </>
        )}
      </div>
    </div>
  );
}
