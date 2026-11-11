import { useEditor } from "./EditorContext";
import { useState } from "react";
import {
  measureF081,
  measureF082,
  measureF083,
  measureF084,
  measureF085,
  measureF086,
  measureF087,
  measureF088,
  measureF089,
  measureF090,
} from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import {
  Cloud,
  Zap,
  Image,
  Sliders,
  Layers,
  Diamond,
  Wand2,
  MousePointer,
  Eye,
  Star,
} from "lucide-react";

function fmt(n: number, d = 2) {
  return n.toFixed(d);
}

export function F081VolumetricCloudPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF081(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF081>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Cloud className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F081 Volumetric Cloud</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Clouds: {fmt(m.cloudCount)}</p>
        <p>Smoke score: {fmt(m.smokeScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Cloud plan — {m.smokeScore > 0.6 ? "volumetric" : "flat"}</div>
      </div>
    </div>
  );
}

export function F082NeuralParticlePanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF082(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF082>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Zap className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F082 Neural Particle</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Particles: {fmt(m.particleCount)}</p>
        <p>Particle score: {fmt(m.particleScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Particle plan — {m.particleScore > 0.6 ? "dense" : "sparse"}</div>
      </div>
    </div>
  );
}

export function F083HDRSpatialPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF083(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF083>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Image className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F083 HDR Spatial Mapper</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Luminance points: {fmt(m.luminanceCount)}</p>
        <p>HDR score: {fmt(m.hdrScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">HDR mapping — {m.hdrScore > 0.6 ? "rich" : "flat"}</div>
      </div>
    </div>
  );
}

export function F084EdgeDeFringePanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF084(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF084>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Sliders className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F084 Edge De-Fringe</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Fringes: {fmt(m.fringCount)}</p>
        <p>Key score: {fmt(m.keyScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Keying plan — {m.keyScore > 0.6 ? "bright" : "dark"}</div>
      </div>
    </div>
  );
}

export function F085DigitalTwinPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF085(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF085>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Diamond className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F085 Digital Twin</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Twins: {fmt(m.twinCount)}</p>
        <p>Twin score: {fmt(m.twinScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Twin plan — {m.twinScore > 0.6 ? "full" : "partial"}</div>
      </div>
    </div>
  );
}

export function F086AtmosphericPhysicsPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF086(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF086>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Zap className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F086 Atmospheric Physics</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Wand2 className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Physics passes: {fmt(m.physicsCount)}</p>
        <p>Physics score: {fmt(m.physicsScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Physics plan — {m.physicsScore > 0.6 ? "dense" : "thin"}</div>
      </div>
    </div>
  );
}

export function F087HyperspectralCalibrationPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF087(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF087>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Image className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F087 Spectral Calibration</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Bands: {fmt(m.bandCount)}</p>
        <p>Calibration score: {fmt(m.calibrationScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Calibration — {m.calibrationScore > 0.6 ? "accurate" : "rough"}</div>
      </div>
    </div>
  );
}

export function F088VolumetricShadowPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF088(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF088>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Zap className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F088 Volumetric Shadow</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Shadows: {fmt(m.shadowCount)}</p>
        <p>Shadow score: {fmt(m.shadowScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Shadow plan — {m.shadowScore > 0.6 ? "deep" : "flat"}</div>
      </div>
    </div>
  );
}

export function F089QuantumMotionBlurPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF089(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF089>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Zap className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F089 Motion Blur</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Blur count: {fmt(m.blurCount)}</p>
        <p>Blur score: {fmt(m.blurScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Blur plan — {m.blurScore > 0.6 ? "heavy" : "light"}</div>
      </div>
    </div>
  );
}

export function F090NeuralLensFlarePanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [measuring, setMeasuring] = useState(true);
  const m = measuring
    ? measureF090(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }))
    : ({} as ReturnType<typeof measureF090>);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden bg-[#0a0a0f]">
      <div className="flex items-center justify-between px-3 pt-2 pb-1 border-b border-[#222] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#232333] flex items-center justify-center">
            <Star className="w-3.5 h-3.5 text-gold" />
          </div>
          <span className="text-xs font-bold text-white">F090 Lens Flare</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-[#222] text-white/30 hover:text-white/60 transition-colors">
          <Zap className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 space-y-1 text-xs text-white/60">
        <p>Flares: {fmt(m.flareCount)}</p>
        <p>Flare score: {fmt(m.flareScore)}</p>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-white/40 text-xs">Flare plan — {m.flareScore > 0.6 ? "bright" : "muted"}</div>
      </div>
    </div>
  );
}
