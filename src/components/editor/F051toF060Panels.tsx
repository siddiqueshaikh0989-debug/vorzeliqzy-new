import { useEditor } from "./EditorContext";
import { useState } from "react";
import {
  measureF051,
  measureF052,
  measureF053,
  measureF054,
  measureF055,
  measureF056,
  measureF057,
  measureF058,
  measureF059,
  measureF060,
} from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import {
  BookOpen,
  Zap,
  Layers,
  Eye,
  Brain,
  Globe,
  Clock,
  Award,
  Palette,
  FileText,
  Mic2,
  RotateCw,
  BarChart3,
} from "lucide-react";

function fmt(n: number, d = 2) {
  return n.toFixed(d);
}

export function F051PlotSubversionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF051(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF051>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <BookOpen className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F051 Plot Subversion</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Scenes: {fmt(m.sceneCount)}</p>
        <p>Subplots: {fmt(m.subplotCount)}</p>
        <p>Pivot scenes: {m.pivotScenes.length}</p>
        <p>Twist density: {fmt(m.twistDensity)}</p>
        <p>Meta-twist score: {fmt(m.metaTwistScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Plot analysis — {m.metaTwistScore > 0.7 ? "high twist density" : "moderate"}</div>
      </div>
    </div>
  );
}

export function F052HyperspatialTransitionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF052(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF052>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Layers className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F052 Hyperspatial Transition</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Eye className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Transitions: {fmt(m.transitionCount)}</p>
        <p>Phases: {fmt(m.phaseCount)}</p>
        <p>Latent phase score: {fmt(m.latentPhaseScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Transition phase scan — {m.latentPhaseScore > 0.6 ? "fluid" : "segmented"}</div>
      </div>
    </div>
  );
}

export function F053MultiViewParallaxPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF053(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF053>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Layers className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F053 Multi-View Parallax</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Eye className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Views: {fmt(m.viewCount)}</p>
        <p>Parallax rows: {fmt(m.parallaxRows)}</p>
        <p>Depth anchor: {fmt(m.depthAnchor)}</p>
        <p>Parallax score: {fmt(m.parallaxScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Parallax profile — {m.parallaxScore > 0.6 ? "deep" : "flat"}</div>
      </div>
    </div>
  );
}

export function F054SubFrameCameraDynamicsPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF054(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF054>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Clock className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F054 Sub-Frame Camera Dynamics</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <RotateCw className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Frames: {fmt(m.frameCount)}</p>
        <p>Sub-frames: {fmt(m.subFrameCount)}</p>
        <p>Camera beat score: {fmt(m.cameraBeatScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Sub-frame dynamics — {m.cameraBeatScore > 0.6 ? "rhythmic" : "steady"}</div>
      </div>
    </div>
  );
}

export function F055CognitivePacingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF055(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF055>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Brain className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F055 Cognitive Pacing</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Clock className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Scenes: {fmt(m.sceneCount)}</p>
        <p>Fatigue index: {fmt(m.fatigueIndex)}</p>
        <p>Pacing score: {fmt(m.pacingScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Pacing — {m.pacingScore > 0.6 ? "well-paced" : "needs rhythm adjustment"}</div>
      </div>
    </div>
  );
}

export function F056GenreParadigmPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF056(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF056>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Award className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F056 Genre Paradigm</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Palette className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Genre tags: {m.genreTags.join(", ")}</p>
        <p>Paradigm score: {fmt(m.paradigmScore)}</p>
        <p>Structural score: {fmt(m.structuralScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Genre structure — {m.structuralScore > 0.6 ? "coherent" : "hybrid"}</div>
      </div>
    </div>
  );
}

export function F057TransMediaAssetPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF057(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF057>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Globe className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F057 Trans-Media Assets</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Assets: {fmt(m.assetCount)}</p>
        <p>Media sources: {fmt(m.mediaCount)}</p>
        <p>Asset score: {fmt(m.assetScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Trans-media planning — {m.assetScore > 0.6 ? "rich" : "sparse"}</div>
      </div>
    </div>
  );
}

export function F058MicroPausePanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF058(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF058>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Clock className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F058 Micro-Pause</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Clock className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Pauses: {fmt(m.pauseCount)}</p>
        <p>Cadence score: {fmt(m.cadenceScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Pause cadence — {m.cadenceScore > 0.6 ? "breathed" : "rushed"}</div>
      </div>
    </div>
  );
}

export function F059InfiniteFrameRatePanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF059(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF059>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Zap className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F059 Infinite Frame-Rate</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Eye className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>FPS estimate: {fmt(m.fps)}</p>
        <p>Flow stability: {fmt(m.flowStability)}</p>
        <p>Flow score: {fmt(m.flowScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Flow score — {m.flowScore > 0.6 ? "stable" : "volatile"}</div>
      </div>
    </div>
  );
}

export function F060SyntheticPanPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF060(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF060>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <RotateCw className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F060 Synthetic Pan</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Pans: {fmt(m.panCount)}</p>
        <p>Re-angles: {fmt(m.reAngleCount)}</p>
        <p>Synthetic pan score: {fmt(m.syntheticPanScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Synthetic pan plan — {m.syntheticPanScore > 0.6 ? "dynamic" : "static"}</div>
      </div>
    </div>
  );
}
