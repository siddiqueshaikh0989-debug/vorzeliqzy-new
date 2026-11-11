import { useEditor } from "./EditorContext";
import { useState } from "react";
import {
  measureF236, measureF237, measureF238, measureF239, measureF240,
  measureF241, measureF242, measureF243, measureF244, measureF245,
  measureF246, measureF247, measureF248, measureF249, measureF250,
} from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";

function fmt(n: number, d = 2) { return n.toFixed(d); }

export function F236TextureDecompilingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF236(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F236</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Maps</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.mapCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Textures</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.textureCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Resolution</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.resolution)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F237LightDispersionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF237(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F237</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Dispersions</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.dispersionCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Rays</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.rayCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Caustics</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.caustics)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F2382DTo3DMeshPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF238(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F238</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Meshes</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.meshCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Vertices</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.vertexCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Quality</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.quality)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F239CityGeneratorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF239(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F239</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Cities</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.cityCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Buildings</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.buildingCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Detail</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.detail)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F240MotionInterpolationPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF240(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F240</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Interpolations</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.interCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Frames</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.frameCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Quality</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.quality)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F241ClothCollisionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF241(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F241</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Collisions</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.collCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Vertices</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.vertexCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Friction</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.friction)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F242VolumetricFireSmokePanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF242(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F242</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Flames</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.flameCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Particles</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.particleCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Intensity</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.intensity)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F243RigRemappingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF243(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F243</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Remaps</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.remapCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Bones</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.boneCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Match</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.match)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F244DetailPreservationPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF244(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F244</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Details</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.detailCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Polygons</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.polyCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Preservation</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.preservation)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F245MaterialsGraphSynthesizerPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF245(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F245</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Graphs</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.graphCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Nodes</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.nodeCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Complexity</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.complexity)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F246SciFiGeneratorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF246(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F246</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Parts</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.partCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Geometry</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.geometryCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Detail</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.detail)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F247CameraLensRendererPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF247(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F247</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Lenses</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.lensCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Frames</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.frameCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Match</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.match)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F248MotionPredictorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF248(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F248</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Predictions</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.predCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Frames</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.frameCount.toFixed(0)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Accuracy</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.accuracy)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F249AssetIntegrationPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF249(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F249</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Assets</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.assetCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Tracks</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.trackCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Sync</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.sync)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}

export function F250MasterImportEnginePanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF250(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2"><span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F250</span><span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span></div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Imports</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.importCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Models</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.modelCount}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Fidelity</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.fidelity)}</div></div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700"><div className="text-gray-500 dark:text-gray-400">Score</div><div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div></div>
        </div>
        <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button></div>
      </div>
    </div>
  );
}
