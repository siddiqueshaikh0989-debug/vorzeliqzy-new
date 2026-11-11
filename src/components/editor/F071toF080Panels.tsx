import { useEditor } from "./EditorContext";
import { useState } from "react";
import {
  measureF071,
  measureF072,
  measureF073,
  measureF074,
  measureF075,
  measureF076,
  measureF077,
  measureF078,
  measureF079,
  measureF080,
} from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import {
  Sun,
  Wand2,
  Cloud,
  Filter,
  Eye,
  Image,
  MoveRight,
  Sliders,
  Layers,
  Zap,
  Waves,
} from "lucide-react";

function fmt(n: number, d = 2) {
  return n.toFixed(d);
}

export function F071TransTemporalRelightingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF071(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF071>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Sun className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F071 Trans-Temporal Relighting</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Lights: {fmt(m.lightCount)}</p>
        <p>Relight score: {fmt(m.relightScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Relighting plan — {m.relightScore > 0.6 ? "dense" : "sparse"}</div>
      </div>
    </div>
  );
}

export function F072MotionVectorRestorerPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF072(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF072>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <MoveRight className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F072 Motion Vector Restorer</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Motion vectors: {fmt(m.motionCount)}</p>
        <p>Flow score: {fmt(m.flowScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Flow correction — {m.flowScore > 0.6 ? "dense" : "thin"}</div>
      </div>
    </div>
  );
}

export function F073VolumetricAtmospherePanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF073(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF073>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Cloud className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F073 Volumetric Atmosphere</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Wand2 className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Atmospheres: {fmt(m.atmosphereCount)}</p>
        <p>Fluid score: {fmt(m.fluidScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Atmosphere plan — {m.fluidScore > 0.6 ? "rich" : "thin"}</div>
      </div>
    </div>
  );
}

export function F074NeuralMatteExtractionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF074(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF074>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Filter className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F074 Neural Matte Extraction</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Mattes: {fmt(m.matteCount)}</p>
        <p>Matte score: {fmt(m.matteScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Matte coverage — {m.matteScore > 0.6 ? "full" : "partial"}</div>
      </div>
    </div>
  );
}

export function F075QuantumLensAberrationPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF075(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF075>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Waves className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F075 Quantum Lens Aberration</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Aberrations: {fmt(m.aberrationCount)}</p>
        <p>Distortion score: {fmt(m.distortionScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Distortion sculpt — {m.distortionScore > 0.6 ? "wild" : "calm"}</div>
      </div>
    </div>
  );
}

export function F076NeuralBokehPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF076(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF076>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Eye className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F076 Neural Bokeh</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Bokeh fields: {fmt(m.bokehCount)}</p>
        <p>Depth score: {fmt(m.depthScore)}</p>
        <p>Bokeh score: {fmt(m.bokehScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Bokeh field — {m.bokehScore > 0.6 ? "wide" : "narrow"}</div>
      </div>
    </div>
  );
}

export function F077ChromaticEmissiveShadingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF077(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF077>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Sun className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F077 Chromatic Emissive</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Shading passes: {fmt(m.shadingCount)}</p>
        <p>Emission score: {fmt(m.emissionScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Emissive plan — {m.emissionScore > 0.6 ? "bright" : "dim"}</div>
      </div>
    </div>
  );
}

export function F078CameraMotionPhotogrammetryPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF078(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF078>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Eye className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F078 Photogrammetry Mesh</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Tracks: {fmt(m.trackCount)}</p>
        <p>Photo score: {fmt(m.photoScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Photogrammetry — {m.photoScore > 0.6 ? "dense" : "sparse"}</div>
      </div>
    </div>
  );
}

export function F079FilmStockGrainPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF079(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF079>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Image className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F079 Film Stock Grain</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Grain count: {fmt(m.grainCount)}</p>
        <p>Grain score: {fmt(m.grainScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Grain plan — {m.grainScore > 0.6 ? "heavy" : "light"}</div>
      </div>
    </div>
  );
}

export function F080AutoCompositingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF080(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF080>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Layers className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F080 Auto-Assembler</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Passes: {fmt(m.passCount)}</p>
        <p>Compose score: {fmt(m.composeScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Compositing plan — {m.composeScore > 0.6 ? "multi-pass" : "single-pass"}</div>
      </div>
    </div>
  );
}
