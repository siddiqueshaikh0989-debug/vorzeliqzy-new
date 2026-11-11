import { useEditor } from "./EditorContext";
import { useState } from "react";
import {
  measureF091,
  measureF092,
  measureF093,
  measureF094,
  measureF095,
  measureF096,
  measureF097,
  measureF098,
  measureF099,
  measureF100,
} from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import {
  Diamond,
  Layers,
  Zap,
  Eye,
  Image,
  Cloud,
  PenTool,
  Hash,
  Star,
  RotateCcw,
} from "lucide-react";

function fmt(n: number, d = 2) {
  return n.toFixed(d);
}

export function F091SubSurfaceDermalPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF091(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF091>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Diamond className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F091 Dermal Scattering</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Dermal points: {fmt(m.dermalCount)}</p>
        <p>Scatter score: {fmt(m.scatterScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Scattering plan — {m.scatterScore > 0.6 ? "rich" : "flat"}</div>
      </div>
    </div>
  );
}

export function F092TransColorGradingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF092(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF092>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Layers className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F092 Trans Color Grading</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Grade passes: {fmt(m.gradeCount)}</p>
        <p>Grade score: {fmt(m.gradeScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Grade plan — {m.gradeScore > 0.6 ? "diverse" : "uniform"}</div>
      </div>
    </div>
  );
}

export function F093ShadowOcclusionResolverPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF093(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF093>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Zap className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F093 Shadow/Occlusion Resolver</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Occlusions: {fmt(m.occlusionCount)}</p>
        <p>Occl score: {fmt(m.occlScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Occlusion plan — {m.occlScore > 0.6 ? "dense" : "sparse"}</div>
      </div>
    </div>
  );
}

export function F094ClothSimulationPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF094(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF094>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <PenTool className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F094 Cloth Simulation</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Cloth points: {fmt(m.clothCount)}</p>
        <p>Cloth score: {fmt(m.clothScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Cloth plan — {m.clothScore > 0.6 ? "dense" : "thin"}</div>
      </div>
    </div>
  );
}

export function F095DepthMapReconstructionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF095(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF095>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Eye className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F095 Depth Map Reconstruction</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Depth maps: {fmt(m.depthCount)}</p>
        <p>Up-res score: {fmt(m.upresScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Depth plan — {m.upresScore > 0.6 ? "high-res" : "low-res"}</div>
      </div>
    </div>
  );
}

export function F096NeuralLensRelightingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF096(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF096>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Zap className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F096 Neural Lens Relighting</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Specular points: {fmt(m.specularCount)}</p>
        <p>Specular score: {fmt(m.specularScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Relighting plan — {m.specularScore > 0.6 ? "bright" : "dim"}</div>
      </div>
    </div>
  );
}

export function F097VolumetricCausticsPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF097(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF097>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Cloud className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F097 Volumetric Caustics</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Caustics: {fmt(m.causticCount)}</p>
        <p>Caustic score: {fmt(m.causticScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Caustic plan — {m.causticScore > 0.6 ? "volumetric" : "flat"}</div>
      </div>
    </div>
  );
}

export function F098EdgeRefractionKeyerPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF098(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF098>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Zap className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F098 Edge Refraction Keyer</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Edge points: {fmt(m.edgeCount)}</p>
        <p>Edge score: {fmt(m.edgeScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Refraction key plan — {m.edgeScore > 0.6 ? "rich" : "sparse"}</div>
      </div>
    </div>
  );
}

export function F099ColorConsistencyPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF099(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF099>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Hash className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F099 Color Consistency</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Consistency: {fmt(m.consistencyScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Consistency score — {m.consistencyScore > 0.6 ? "stable" : "fluctuating"}</div>
      </div>
    </div>
  );
}

export function F100GIReflectionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF100(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF100>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <RotateCcw className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F100 GI Reflection</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>GI passes: {fmt(m.giCount)}</p>
        <p>GI score: {fmt(m.giScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">GI plan — {m.giScore > 0.6 ? "reflective" : "flat"}</div>
      </div>
    </div>
  );
}
