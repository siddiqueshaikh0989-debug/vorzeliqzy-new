import { useEditor } from "./EditorContext";
import { useState } from "react";
import {
  measureF216, measureF217, measureF218, measureF219, measureF220,
  measureF221, measureF222, measureF223, measureF224, measureF225,
  measureF226, measureF227, measureF228, measureF229, measureF230,
  measureF231, measureF232, measureF233, measureF234, measureF235,
} from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";

function fmt(n: number, d = 2) { return n.toFixed(d); }

export function F216TextureUpscalePanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF216(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F216</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Upscales</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.upscaleCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Scale</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.scale.toFixed(1)}x</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Detail</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.detail)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F217SceneGraphConverterPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF217(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F217</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Nodes</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.nodeCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Edges</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.edgeCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Conversion</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.conversion)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F218ProceduralWeatherPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF218(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F218</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Weather</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.weatherCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Particles</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.particleCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Intensity</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.intensity)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F219CharacterAnimationMorphingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF219(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F219</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Morphs</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.morphCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Frames</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.frameCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Blend</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.blend)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F220SoftBodyPhysicsPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF220(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F220</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Bodies</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.bodyCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Vertices</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.vertexCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Stiffness</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.stiffness)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F221VehicleGeneratorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF221(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F221</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Vehicles</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.vehicleCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Engines</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.engineCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Detail</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.detail)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F222LODOptimizerPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF222(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F222</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">LODs</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.lodCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Poly Reduction</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.polyReduction)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Quality</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.quality)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F223ShaderGraphConverterPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF223(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F223</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Nodes</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.nodeCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Inputs</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.inputCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Conversion</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.conversion)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F224RelightingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF224(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F224</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Lights</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.lightCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Shadows</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.shadowCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Irradiance</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.irradiance)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F225CrowdDynamicsPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF225(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F225</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Crowd</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.crowdCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Agents</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.agentCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Behaviour</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.behaviour)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F226MotionBlendingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF226(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F226</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Blends</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.blendCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Blends2</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.blendCount2}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Smoothness</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.smoothness)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F227MotionBlurPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF227(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F227</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Blur</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.blurCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Intensity</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.intensity)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Velocity</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.velocity)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F228SpaceEnvironmentPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF228(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F228</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Planets</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.planetCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Stars</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.starCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Nebula</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.nebula)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F229SceneGraphSynchronizerPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF229(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F229</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Syncs</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.syncCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Nodes</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.nodeCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Error</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.error)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F230EdgeSmoothingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF230(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F230</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Smooths</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.smoothCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Edges</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.edgeCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Quality</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.quality)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F231ShaderNetworkDecompilingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF231(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F231</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Shaders</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.shaderCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Nodes</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.nodeCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Fidelity</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.fidelity)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F232OceanSynthesizerPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF232(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F232</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Surfaces</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.surfaceCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Vertices</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.vertexCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Wave</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.wave)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F233CreatureGaitPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF233(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F233</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Gaits</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.gaitCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Legs</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.legCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Cycle</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.cycle)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F234KeyframeInterpolationPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF234(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F234</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Interpolations</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.interCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Keyframes</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.keyframeCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Smoothness</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.smoothness)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F235PropSetGeneratorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF235(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F235</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Props</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.propCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Assets</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.assetCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Detail</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.detail)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}
