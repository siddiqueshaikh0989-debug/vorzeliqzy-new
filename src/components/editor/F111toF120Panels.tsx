import { useEditor } from "./EditorContext";
import { useState } from "react";
import {
  measureF111,
  measureF112,
  measureF113,
  measureF114,
  measureF115,
  measureF116,
  measureF117,
  measureF118,
  measureF119,
  measureF120,
} from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import {
  Image,
  Grid3x3,
  Layers,
  RotateCw,
  Filter,
  Eye,
  MousePointer,
  Cloud,
  Zap,
  Hash,
} from "lucide-react";

function fmt(n: number, d = 2) {
  return n.toFixed(d);
}

export function F111PlotSubversionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF111(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Sub-Pixel Noise Reduction</div>
      <div className="flex justify-between"><span>Noise score</span><span className="font-mono">{fmt(m.noiseScore)}</span></div>
      <div className="flex justify-between"><span>Pixels reduced</span><span className="font-mono">{m.pixelCount}</span></div>
      <div className="flex justify-between"><span>Contrast retained</span><span className="font-mono">{fmt(m.contrast)}</span></div>
    </div>
  );
}

export function F112HyperspatialTransitionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF112(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Diffraction Pattern Sculptor</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Maxima count</span><span className="font-mono">{m.maxCount}</span></div>
      <div className="flex justify-between"><span>Wave interference</span><span className="font-mono">{fmt(m.interference)}</span></div>
    </div>
  );
}

export function F113VisualMetaphorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF113(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Neural Hair Fur Dynamics</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Hair strands</span><span className="font-mono">{m.strandCount}</span></div>
      <div className="flex justify-between"><span>Wind effect</span><span className="font-mono">{fmt(m.wind)}</span></div>
    </div>
  );
}

export function F114VisualMetaphor2Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF114(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Lens Distortion Matcher</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Radial coef</span><span className="font-mono">{fmt(m.radial)}</span></div>
      <div className="flex justify-between"><span>Tangent coef</span><span className="font-mono">{fmt(m.tangent)}</span></div>
    </div>
  );
}

export function F115VisualMetaphor3Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF115(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Sub-Surface Volumetric Shader</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.thickness)}</span></div>
      <div className="flex justify-between"><span>Subsurface</span><span className="font-mono">{m.subsurface}</span></div>
      <div className="flex justify-between"><span>Translucency</span><span className="font-mono">{m.translucency}</span></div>
    </div>
  );
}

export function F116VisualMetaphor4Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF116(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Trans-Lighting Global Projection</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Light sources</span><span className="font-mono">{m.sourceCount}</span></div>
      <div className="flex justify-between"><span>Illuminance</span><span className="font-mono">{fmt(m.illum)}</span></div>
    </div>
  );
}

export function F117VisualMetaphor5Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF117(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Atmospheric Scattering Haze</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Haze density</span><span className="font-mono">{m.hazeDensity}</span></div>
      <div className="flex justify-between"><span>Scattering</span><span className="font-mono">{fmt(m.scattering)}</span></div>
    </div>
  );
}

export function F118VisualMetaphor6Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF118(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Neural Occlusion Mesh</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Mesh verts</span><span className="font-mono">{m.vertexCount}</span></div>
      <div className="flex justify-between"><span>Occluded Faces</span><span className="font-mono">{m.occludedCount}</span></div>
    </div>
  );
}

export function F119VisualMetaphor7Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF119(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Vignette & Color Shift</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Vignette radius</span><span className="font-mono">{fmt(m.vignette)}</span></div>
      <div className="flex justify-between"><span>Color shift</span><span className="font-mono">{fmt(m.shift)}</span></div>
    </div>
  );
}

export function F120VisualMetaphor8Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF120(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Motion Tracking Stabilizer</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Shake magnitude</span><span className="font-mono">{fmt(m.shake)}</span></div>
      <div className="flex justify-between"><span>Tracking points</span><span className="font-mono">{m.trackCount}</span></div>
    </div>
  );
}
