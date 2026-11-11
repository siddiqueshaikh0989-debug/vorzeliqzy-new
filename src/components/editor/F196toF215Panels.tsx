import { useEditor } from "./EditorContext";
import { useState } from "react";
import {
  measureF196, measureF197, measureF198, measureF199, measureF200,
  measureF201, measureF202, measureF203, measureF204, measureF205,
  measureF206, measureF207, measureF208, measureF209, measureF210,
  measureF211, measureF212, measureF213, measureF214, measureF215,
} from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";

function fmt(n: number, d = 2) { return n.toFixed(d); }

export function F196VolumetricMeshPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF196(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F196</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Meshes</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.meshCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Polygons</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.polyCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">UVs</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.uvCount)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F197MotionCaptureRigPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF197(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F197</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Rigs</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.rigCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Bones</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.boneCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Weights</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.weightCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F198NeuralRiggingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF198(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F198</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Bones</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.boneCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Joints</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.jointCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Auto Weight</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.autoWeight)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F199DynamicAssetWeaverPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF199(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F199</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Weavers</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.weaverCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Layers</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.layerCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Coherence</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.coherence)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F200UniversalDecompilerPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF200(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F200</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Decompiles</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.decompCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Formats</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.formatCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Fidelity</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.fidelity)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F201HairFurClothPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF201(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F201</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Surfaces</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.surfaceCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Vertices</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.vertexCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Physics</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.physicsCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F202SpriteUpscalePanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF202(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F202</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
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

export function F203CreatureGeneratorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF203(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F203</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Creatures</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.creatureCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Joints</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.jointCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Morphology</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.morphology)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F204EnvironmentSynthesizerPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF204(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F204</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Envs</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.envCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Terrain</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.terrainCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Detail</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.detail)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F205MotionDiffusionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF205(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F205</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Diffusions</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.diffusionCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Frames</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.frameCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Smoothness</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.smoothness)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F206VolumetricStreamPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF206(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F206</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Streams</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.streamCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Resolution</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.resolution)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Stream Rate</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.streamRate)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F207AssetLightingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF207(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F207</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Lights</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.lightCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Intensity</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.intensity)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Shadow</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.shadow)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F208FacialRiggingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF208(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F208</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Faces</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.faceCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Controls</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.controlCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Blend Shape</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.blendShape)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F209SubsurfaceBakingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF209(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F209</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Bakes</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.bakeCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Tex Size</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.texSize.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Shading</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.shading)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F210DepthExtractorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF210(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F210</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Depths</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.depthCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Accuracy</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.accuracy)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Resolution</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.resolution)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F211ArchitectureSynthesizerPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF211(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F211</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Arches</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.archCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Polygons</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.polyCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Detail</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.detail)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F212AssetDestructionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF212(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F212</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Destroys</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.destroyCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Fragments</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.fragmentCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Impact</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.impact)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F213MotionStyleTransferPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF213(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F213</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Styles</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.styleCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Frames</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.frameCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Transfer</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.transfer)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F214FoliageEcosystemPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF214(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F214</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Foliage</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.foliageCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Plants</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.plantCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Ecosystem</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.ecosystem)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F215CameraRigPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF215(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F215</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Rigs</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.rigCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Focal</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.focalCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Stabilisation</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.stabilisation)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}
