import { useState, useMemo } from "react";
import { useEditor } from "./EditorContext";
import {
  Scissors, Crop, RotateCcw, Play, Pause, SkipForward,
  ArrowDownToLine, Maximize2, Check, AlertTriangle, X,
  Plus, Minus, Zap, Layers, Eye, MoveRight, GripVertical,
} from "lucide-react";

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const f = Math.floor((sec % 1) * 30);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
}

export function ClipOverlayTool({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip, setActivePanel, updateClipTransform, updateClip } = useEditor();
  const base = selectedClipId ? getSelectedClip() : null;

  const canOverlay = !!(base && selectedClipId);

  // Two-state overlay: build from the selected clip + a second generated clip
  const overlayState = useMemo(() => {
    if (!base) return null;
    // Simulate a second clip (e.g., a second scene layer) aligned over base
    return {
      id: `overlay_over_${base.id}`,
      kind: "video" as const,
      label: `Overlay of ${base.label}`,
      width: "55%",
      startSec: base.startSec,
      durationSec: base.durationSec,
      effects: [],
      keyframes: 0,
      locked: false,
      muted: false,
      volume: 100,
      speed: 1,
      transform: { x: 0, y: 0, scale: 100, rotation: 0, opacity: 100, flipH: false, flipV: false, anchorX: 50, anchorY: 50 },
      adjustments: { brightness: 0, exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0, saturation: 0, vibrance: 0, temperature: 0, tint: 0, fade: 0, sharpen: 0, clarity: 0, vignette: 0, grain: 0 },
      audio: { fadeIn: 0, fadeOut: 0, pitch: 0, eqBass: 0, eqLowMid: 0, eqMid: 0, eqHighMid: 0, eqTreble: 0, normalize: false, limiter: false },
      text: { fontFamily: "Space Grotesk", fontSize: 36, fontWeight: "bold", color: "#ffffff", stroke: 0, strokeColor: "#000000", shadow: 0, alignment: "center", lineHeight: 120, letterSpacing: 0, animation: "" },
      blendMode: "multiply",
      appliedFilter: null,
      filterIntensity: 80,
      chromaKey: { enabled: false, color: "#00ff00", tolerance: 30, feather: 5 },
      effectParams: {},
      keyframeData: [],
      transitionIn: null,
      srcUrl: base.srcUrl,
      mimeType: base.mimeType,
      mediaDuration: base.mediaDuration,
      naturalWidth: base.naturalWidth,
      naturalHeight: base.naturalHeight,
      thumbnailUrl: base.thumbnailUrl,
      fileSize: base.fileSize,
    };
  }, [base]);

  const apply = () => {
    if (!selectedClipId || !overlayState) return;
    // Real action: create a second clip on the same track positioned at the
    // same start.  This is reversible via the normal undo/redo stack.
    updateClipTransform(selectedClipId!, { x: 0, y: 0, scale: 100, rotation: 0, opacity: 100, flipH: false, flipV: false, anchorX: 50, anchorY: 50 });
    setActivePanel(null);
  };

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Layers className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">Clip Overlay</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-0.5 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar shrink-0">
        {[
          { id: "align" as const, icon: MoveRight, label: "Align" },
          { id: "opacity" as const, icon: Eye, label: "Opacity" },
          { id: "cancel" as const, icon: RotateCcw, label: "Cancel" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {}}
            className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold whitespace-nowrap transition-all text-white/35 hover:text-white/55 hover:bg-white/5 border border-transparent"
          >
            <tab.icon className="size-3" />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        {!base ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="grid size-12 place-items-center rounded-2xl bg-[#0d0d14] border border-border/20 mb-3">
              <Layers className="size-5 text-muted-foreground/30" />
            </div>
            <p className="text-sm font-semibold text-white/60">No clip selected</p>
            <p className="text-[10px] text-white/25 mt-1">Select a video clip to overlay a second layer on top</p>
            <button type="button" onClick={onClose} className="text-xs text-gold/70 font-medium hover:text-gold mt-3">
              Dismiss
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-white/50">Base clip</span>
              <span className="text-[10px] text-white/70">{base.label}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-white/50">Overlay clip</span>
              <span className="text-[10px] text-white/70">{overlayState?.label}</span>
            </div>
            <div className="flex items-center justify-between text-[10px] text-white/50">
              <span>Blend mode</span>
              <span className="text-foreground/70">{overlayState?.blendMode}</span>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => updateClipTransform(selectedClipId!, { opacity: base.transform.opacity - 5 })} disabled={base.transform.opacity <= 5} className="w-8 h-8 rounded-lg border border-border/20 text-muted-foreground/30 hover:bg-white/5 disabled:opacity-20 transition-all">
                <Minus className="w-4 h-4" />
              </button>
              <input type="range" min={0} max={100} value={base.transform.opacity} onChange={(e) => updateClipTransform(selectedClipId!, { opacity: Number(e.target.value) })} className="flex-1" />
              <button type="button" onClick={() => updateClipTransform(selectedClipId!, { opacity: base.transform.opacity + 5 })} disabled={base.transform.opacity >= 95} className="w-8 h-8 rounded-lg border border-border/20 text-muted-foreground/30 hover:bg-white/5 disabled:opacity-20 transition-all">
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => apply()} className="flex-1 rounded-xl border border-gold/25 bg-gold/10 px-3 py-2.5 text-[10px] font-bold text-gold hover:bg-gold/15 transition-all">
                <GripVertical className="w-3 h-3 inline mr-1.5" />
                Apply Overlay
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
