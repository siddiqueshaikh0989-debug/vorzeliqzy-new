import { useEditor } from "./EditorContext";
import { useState } from "react";
import {
  measureF121,
  measureF122,
  measureF123,
  measureF124,
  measureF125,
  measureF126,
  measureF127,
  measureF128,
  measureF129,
  measureF130,
} from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import {
  Image,
  Grid3x3,
  Zap,
  Filter,
  Layers,
  RotateCw,
  Eye,
  Cloud,
  PenTool,
  Hash,
} from "lucide-react";

function fmt(n: number, d = 2) {
  return n.toFixed(d);
}

export function F121PlotSubversionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF121(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Lightfield Relighting</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Vectors</span><span className="font-mono">{m.vectorCount}</span></div>
      <div className="flex justify-between"><span>Intensity</span><span className="font-mono">{fmt(m.intensity)}</span></div>
    </div>
  );
}

export function F122HyperspatialTransitionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF122(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Volumetric Refraction</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Refraction rays</span><span className="font-mono">{m.rayCount}</span></div>
      <div className="flex justify-between"><span>Bending</span><span className="font-mono">{fmt(m.bending)}</span></div>
    </div>
  );
}

export function F123VisualMetaphorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF123(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Color LUT Latent Synthesizer</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.quality)}</span></div>
      <div className="flex justify-between"><span>LUT nodes</span><span className="font-mono">{m.nodeCount}</span></div>
      <div className="flex justify-between"><span>Saturation</span><span className="font-mono">{m.saturation}</span></div>
    </div>
  );
}

export function F124VisualMetaphor2Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF124(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Sub-Surface Translucency Mapper</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Thickness</span><span className="font-mono">{fmt(m.thickness)}</span></div>
      <div className="flex justify-between"><span>Scattering</span><span className="font-mono">{m.scattering}</span></div>
    </div>
  );
}

export function F125VisualMetaphor3Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF125(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Fluid Velocity Resolver</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Velocity mag</span><span className="font-mono">{fmt(m.velocity)}</span></div>
      <div className="flex justify-between"><span>Particles</span><span className="font-mono">{m.particleCount}</span></div>
    </div>
  );
}

export function F126VisualMetaphor4Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF126(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Light Decomposition</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Channels</span><span className="font-mono">{m.channelCount}</span></div>
      <div className="flex justify-between"><span>Split acc</span><span className="font-mono">{fmt(m.splitAcc)}</span></div>
    </div>
  );
}

export function F127VisualMetaphor5Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF127(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Photonic Lens Glare Sculptor</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Glare peaks</span><span className="font-mono">{m.glareCount}</span></div>
      <div className="flex justify-between"><span>Blowout</span><span className="font-mono">{m.blowout}</span></div>
    </div>
  );
}

export function F128VisualMetaphor6Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF128(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Sub-Pixel Geometry Detail Restorer</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Details restored</span><span className="font-mono">{m.detailCount}</span></div>
      <div className="flex justify-between"><span>Edge clarity</span><span className="font-mono">{fmt(m.edgeClarity)}</span></div>
    </div>
  );
}

export function F129VisualMetaphor7Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF129(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Atmospheric Light Decay</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Distance</span><span className="font-mono">{fmt(m.distance)}</span></div>
      <div className="flex justify-between"><span>Decay</span><span className="font-mono">{m.decayRate}</span></div>
    </div>
  );
}

export function F130VisualMetaphor8Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF130(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Master Color VFX Integration</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Nodes</span><span className="font-mono">{m.nodeCount}</span></div>
      <div className="flex justify-between"><span>Layer count</span><span className="font-mono">{m.layerCount}</span></div>
    </div>
  );
}
