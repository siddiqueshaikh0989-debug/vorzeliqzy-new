/**
 * Photo Editor — Layer Tools
 */

import { usePhotoEditor } from "../PhotoEditorContext";

export function LayerTools() {
  const { state } = usePhotoEditor();
  const totalLayers = state.textLayers.length + state.stickerLayers.length;

  return (
    <div className="space-y-3">
      <p className="text-[9px] text-white/20 tracking-wider uppercase font-bold">LAYERS ({totalLayers})</p>

      {totalLayers === 0 ? (
        <p className="text-[9px] text-white/15 text-center py-4">
          No layers yet. Add text or stickers to create layers.
        </p>
      ) : (
        <div className="space-y-1">
          {/* Sticker layers (bottom) */}
          {[...state.stickerLayers].reverse().map((layer, i) => (
            <div key={layer.id}
              className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-white/5">
              <span className="text-[8px] text-white/15 w-6">#{state.stickerLayers.length - i}</span>
              <span className="text-sm">{layer.emoji ?? "◼"}</span>
              <span className="text-[9px] text-white/30 flex-1">{layer.type === "sticker" ? "Sticker" : "Shape"}</span>
              <span className="text-[8px] text-white/15">{Math.round(layer.opacity * 100)}%</span>
            </div>
          ))}
          {/* Text layers (top) */}
          {[...state.textLayers].reverse().map((layer, i) => (
            <div key={layer.id}
              className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-white/5">
              <span className="text-[8px] text-white/15 w-6">#{totalLayers - i}</span>
              <span className="text-[9px] text-white/30">T</span>
              <span className="text-[9px] text-white/30 flex-1 truncate">{layer.text}</span>
              <span className="text-[8px] text-white/15">{Math.round(layer.opacity * 100)}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
