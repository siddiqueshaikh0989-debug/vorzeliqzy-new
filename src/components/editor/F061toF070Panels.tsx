import { useEditor } from "./EditorContext";
import { useState } from "react";
import {
  measureF061,
  measureF062,
  measureF063,
  measureF064,
  measureF065,
  measureF066,
  measureF067,
  measureF068,
  measureF069,
  measureF070,
} from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import {
  Sparkles,
  HeartPulse,
  Grid3x3,
  Hash,
  Map,
  Zap,
  BarChart3,
  PenTool,
  Star,
  FileText,
  Award,
  Palette,
} from "lucide-react";

function fmt(n: number, d = 2) {
  return n.toFixed(d);
}

export function F061NarrativeHyperCompressionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF061(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF061>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <FileText className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F061 Narrative Hyper-Compression</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Summary length: {fmt(m.summaryLength)}</p>
        <p>Compression ratio: {fmt(m.compressionRatio)}</p>
        <p>Key scenes: {fmt(m.keySceneCount)}</p>
        <p>Summary score: {fmt(m.summaryScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Compression — {m.summaryScore > 0.6 ? "high yield" : "needs detail"}</div>
      </div>
    </div>
  );
}

export function F062ClimaxSubtextPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF062(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF062>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <HeartPulse className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F062 Climax-Subtext Sync</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Sparkles className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Climaxes: {fmt(m.climaxCount)}</p>
        <p>Sync score: {fmt(m.syncScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Climax-subtext sync — {m.syncScore > 0.6 ? "strong" : "uneven"}</div>
      </div>
    </div>
  );
}

export function F063MicroActionPeakPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF063(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF063>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Grid3x3 className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F063 Micro-Action Peaks</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <PenTool className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Peaks: {fmt(m.peakCount)}</p>
        <p>Peak score: {fmt(m.peakScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Peak mesh — {m.peakScore > 0.6 ? "dense action" : "sparse"}</div>
      </div>
    </div>
  );
}

export function F064VisualMetaphorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF064(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF064>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Hash className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F064 Visual Metaphors</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Metaphors: {fmt(m.metaphorCount)}</p>
        <p>Metaphor score: {fmt(m.metaphorScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Metaphor plan — {m.metaphorScore > 0.6 ? "rich imagery" : "sparse"}</div>
      </div>
    </div>
  );
}

export function F065TransSingularityPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF065(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF065>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Zap className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F065 Trans-Singularity</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Award className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Narrative density: {fmt(m.narrativeDensity)}</p>
        <p>Mastery score: {fmt(m.masteryScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Mastery — {m.masteryScore > 0.6 ? "peaked" : "still rising"}</div>
      </div>
    </div>
  );
}

export function F066VolumetricRenderPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF066(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF066>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Star className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F066 Volumetric Render</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Volumes: {fmt(m.volumeCount)}</p>
        <p>Density: {fmt(m.density)}</p>
        <p>Absorption: {fmt(m.absorption)}</p>
        <p>Render score: {fmt(m.renderScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Render budget — {m.renderScore > 0.6 ? "volumetric" : "flat"}</div>
      </div>
    </div>
  );
}

export function F067RayTracingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF067(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF067>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <BarChart3 className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F067 Ray-Tracing Engine</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Rays: {fmt(m.rayCount)}</p>
        <p>Reflections: {fmt(m.reflectionCount)}</p>
        <p>Refractions: {fmt(m.refractionCount)}</p>
        <p>RTZ score: {fmt(m.rtzScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">RTZ score — {m.rtzScore > 0.6 ? "ray-dense" : "flat"}</div>
      </div>
    </div>
  );
}

export function F068QuantumBRDFPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF068(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF068>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <PenTool className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F068 Quantum BRDF</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Star className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Materials: {fmt(m.materialCount)}</p>
        <p>SS density: {fmt(m.ssDensity)}</p>
        <p>BRDF score: {fmt(m.brdfScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">BRDF profile — {m.brdfScore > 0.6 ? "rich" : "flat"}</div>
      </div>
    </div>
  );
}

export function F069NeRFGeometryPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF069(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF069>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Grid3x3 className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F069 NeRF Geometry</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Geometry: {fmt(m.geometryCount)}</p>
        <p>Depth score: {fmt(m.depthScore)}</p>
        <p>NeRF score: {fmt(m.nerfScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">NeRF plan — {m.nerfScore > 0.6 ? "multi-view rich" : "single-view"}</div>
      </div>
    </div>
  );
}

export function F070HyperspectralColorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF070(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF070>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Palette className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F070 Hyperspectral Color</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Bands: {fmt(m.bandCount)}</p>
        <p>Color score: {fmt(m.colorScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Spectral profile — {m.colorScore > 0.6 ? "broad" : "narrow"}</div>
      </div>
    </div>
  );
}
