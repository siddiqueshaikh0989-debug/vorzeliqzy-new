import { useEditor } from "./EditorContext";
import { useState } from "react";
import {
  measureF101,
  measureF102,
  measureF103,
  measureF104,
  measureF105,
  measureF106,
  measureF107,
  measureF108,
  measureF109,
  measureF110,
} from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import {
  Bomb,
  Grid3x3,
  Flame,
  Focus,
  Cloud,
  Image,
  Filter,
  RotateCw,
  Layers,
  Zap,
} from "lucide-react";

function fmt(n: number, d = 2) {
  return n.toFixed(d);
}

export function F101PlotSubversionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF101(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Destructive Physics Intensity</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.severity)}</span></div>
      <div className="flex justify-between"><span>Explosions detected</span><span className="font-mono">{m.explosionCount}</span></div>
      <div className="flex justify-between"><span>Shatter events</span><span className="font-mono">{m.shatterCount}</span></div>
    </div>
  );
}

export function F102HyperspatialTransitionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF102(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Micro-Texture Severity</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.severity)}</span></div>
      <div className="flex justify-between"><span>Scratches detected</span><span className="font-mono">{m.scratchCount}</span></div>
      <div className="flex justify-between"><span>Powder details</span><span className="font-mono">{fmt(m.detailScore)}</span></div>
    </div>
  );
}

export function F103VisualMetaphorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF103(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Fire Spark Plasma Synth</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.heat)}</span></div>
      <div className="flex justify-between"><span>Flame sources</span><span className="font-mono">{m.fireCount}</span></div>
      <div className="flex justify-between"><span>Plasma intensity</span><span className="font-mono">{fmt(m.plasma)}</span></div>
    </div>
  );
}

export function F104VisualMetaphor2Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF104(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Desqueeze & Field Curvature</div>
      <div className="flex justify-between"><span>Correction score</span><span className="font-mono">{fmt(m.correction)}</span></div>
      <div className="flex justify-between"><span>Distortion detected</span><span className="font-mono">{m.distortion}</span></div>
      <div className="flex justify-between"><span>Focal length</span><span className="font-mono">{fmt(m.focal)}</span></div>
    </div>
  );
}

export function F105VisualMetaphor3Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF105(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Volumetric Fog Depth</div>
      <div className="flex justify-between"><span>Fog density</span><span className="font-mono">{fmt(m.density)}</span></div>
      <div className="flex justify-between"><span>Extinction</span><span className="font-mono">{fmt(m.extinction)}</span></div>
      <div className="flex justify-between"><span>Scattering</span><span className="font-mono">{fmt(m.scattering)}</span></div>
    </div>
  );
}

export function F106VisualMetaphor4Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF106(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">HSM Matte Refinement</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Edges refined</span><span className="font-mono">{m.edgeCount}</span></div>
      <div className="flex justify-between"><span>Spectral bands</span><span className="font-mono">{m.bandCount}</span></div>
    </div>
  );
}

export function F107VisualMetaphor5Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF107(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Color Perception Tuner</div>
      <div className="flex justify-between"><span>Perception score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Contrast sensitivity</span><span className="font-mono">{m.contrast}</span></div>
      <div className="flex justify-between"><span>Chromatic adaptation</span><span className="font-mono">{m.adaptation}</span></div>
    </div>
  );
}

export function F108VisualMetaphor6Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF108(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Multi-Camera Color Harmonization</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Cameras matched</span><span className="font-mono">{m.matchCount}</span></div>
      <div className="flex justify-between"><span>Delta avg</span><span className="font-mono">{fmt(m.deltaAvg)}</span></div>
    </div>
  );
}

export function F109VisualMetaphor7Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF109(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Reflection Fresnel Synth</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Reflection sources</span><span className="font-mono">{m.reflectionCount}</span></div>
      <div className="flex justify-between"><span>Fresnel intensity</span><span className="font-mono">{fmt(m.fresnel)}</span></div>
    </div>
  );
}

export function F110VisualMetaphor8Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF110(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Volumetric Light Shafts</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Shaft count</span><span className="font-mono">{m.shaftCount}</span></div>
      <div className="flex justify-between"><span>Vance rate</span><span className="font-mono">{m.vanceRate}</span></div>
    </div>
  );
}
