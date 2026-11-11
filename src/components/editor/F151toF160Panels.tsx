import { useEditor } from "./EditorContext";
import { useState } from "react";
import {
  measureF151,
  measureF152,
  measureF153,
  measureF154,
  measureF155,
  measureF156,
  measureF157,
  measureF158,
  measureF159,
  measureF160,
} from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import {
  Sliders,
  Music,
  Waves,
  Film,
  Mic,
  RotateCw,
  Layers,
  Settings2,
  Eye,
  Volume2,
} from "lucide-react";

function fmt(n: number, d = 2) {
  return n.toFixed(d);
}

export function F151PlotSubversionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF151(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Dynamic EQ & Spectral Balancer</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Bands</span><span className="font-mono">{m.bandCount}</span></div>
      <div className="flex justify-between"><span>Gain shift</span><span className="font-mono">{fmt(m.gainShift)}</span></div>
    </div>
  );
}

export function F152HyperspatialTransitionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF152(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Cinematic Score Emotion Matcher</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Emotions tracked</span><span className="font-mono">{m.emotionCount}</span></div>
      <div className="flex justify-between"><span>Tempo match</span><span className="font-mono">{m.tempoMatch}</span></div>
    </div>
  );
}

export function F153VisualMetaphorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF153(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Spatial Reverb Matching</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Reverb time</span><span className="font-mono">{m.rt60}</span></div>
      <div className="flex justify-between"><span>Diffusion</span><span className="font-mono">{m.diffusion}</span></div>
    </div>
  );
}

export function F154VisualMetaphor2Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF154(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Sub-Frequency Transient Shaper</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Transients</span><span className="font-mono">{m.transientCount}</span></div>
      <div className="flex justify-between"><span>Shaping gain</span><span className="font-mono">{fmt(m.gain)}</span></div>
    </div>
  );
}

export function F155VisualMetaphor3Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF155(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Dialogue Resynthesis & Accent Resolver</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Frames processed</span><span className="font-mono">{m.frameCount}</span></div>
      <div className="flex justify-between"><span>Accent correction</span><span className="font-mono">{m.corrections}</span></div>
    </div>
  );
}

export function F156VisualMetaphor4Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF156(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Multi-Lingual Dubbing Emulation</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Languages</span><span className="font-mono">{m.languageCount}</span></div>
      <div className="flex justify-between"><span>Timing offset</span><span className="font-mono">{fmt(m.offset)}</span></div>
    </div>
  );
}

export function F157VisualMetaphor5Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF157(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Acoustic Geometry Spatializer</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Reflections</span><span className="font-mono">{m.reflectionCount}</span></div>
      <div className="flex justify-between"><span>Directivity</span><span className="font-mono">{m.directivity}</span></div>
    </div>
  );
}

export function F158VisualMetaphor6Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF158(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Dynamic Range Expansion & Compression</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Ratio</span><span className="font-mono">{fmt(m.ratio)}</span></div>
      <div className="flex justify-between"><span>Range shift</span><span className="font-mono">{fmt(m.shift)}</span></div>
    </div>
  );
}

export function F159VisualMetaphor7Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF159(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Vocal Breath & Sibilance Sculptor</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Breaths removed</span><span className="font-mono">{m.breathCount}</span></div>
      <div className="flex justify-between"><span>Sibilance reduced</span><span className="font-mono">{m.sibilance}</span></div>
    </div>
  );
}

export function F160VisualMetaphor8Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF160(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Score-to-Cut Beat Synchronizer</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Beats detected</span><span className="font-mono">{m.beatCount}</span></div>
      <div className="flex justify-between"><span>Sync error</span><span className="font-mono">{fmt(m.error)}</span></div>
    </div>
  );
}
