/**
 * Photo Editor — Animation/Keyframe Tools
 */

import { usePhotoEditor, type AnimationKeyframe } from "../PhotoEditorContext";

function genId() { return `kf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`; }

export function AnimationTools() {
  const { state, addKeyframe, updateKeyframe, removeKeyframe } = usePhotoEditor();
  const keyframes = state.animationKeyframes;

  const addKf = (property: AnimationKeyframe["property"]) => {
    addKeyframe({
      id: genId(),
      time: keyframes.length > 0 ? Math.min(1, Math.max(...keyframes.map(k => k.time)) + 0.1) : 0,
      property,
      value: 100,
      easing: "ease-in-out",
    });
  };

  return (
    <div className="space-y-3">
      <p className="text-[9px] text-white/20 tracking-wider uppercase font-bold">ANIMATION KEYFRAMES</p>

      {/* Add keyframe buttons */}
      <div className="grid grid-cols-2 gap-1.5">
        {(["x", "y", "scale", "rotation", "opacity"] as const).map((prop) => (
          <button key={prop} type="button" onClick={() => addKf(prop)}
            className="py-2 rounded-lg bg-white/5 text-[8px] text-white/30 font-bold hover:bg-white/10 transition-colors">
            + {prop.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Keyframe list */}
      {keyframes.length > 0 ? (
        <div className="space-y-1 pt-2 border-t border-white/5">
          {keyframes.map((kf) => (
            <div key={kf.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-white/5">
              <span className="text-[8px] text-[#e8850c] w-12">{kf.property.toUpperCase()}</span>
              <input type="range" min={0} max={1} step={0.01} value={kf.time}
                onChange={(e) => updateKeyframe(kf.id, { time: Number(e.target.value) })}
                className="flex-1 h-1 appearance-none rounded-full bg-white/10 accent-[#e8850c] cursor-pointer" />
              <span className="text-[8px] text-white/20 w-8">{Math.round(kf.time * 100)}%</span>
              <button type="button" onClick={() => removeKeyframe(kf.id)}
                className="text-[8px] text-red-400/40 hover:text-red-400">✕</button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[8px] text-white/15 text-center py-3">
          No keyframes. Tap + to add one.
        </p>
      )}
    </div>
  );
}
