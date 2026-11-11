import { useEditor } from "./EditorContext";
import { useState } from "react";
import {
  measureF141,
  measureF142,
  measureF143,
  measureF144,
  measureF145,
  measureF146,
  measureF147,
  measureF148,
  measureF149,
  measureF150,
} from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import {
  Sparkles,
  Volume2,
  Waves,
  Image,
  Mic,
  Move,
  Layers,
  RotateCw,
  Zap,
} from "lucide-react";

function fmt(n: number, d = 2) {
  return n.toFixed(d);
}

export function F141PlotSubversionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF141(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Lip-Sync Phase Synchronizer</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Frames offset</span><span className="font-mono">{m.offset}</span></div>
      <div className="flex justify-between"><span>Sync error</span><span className="font-mono">{fmt(m.error)}</span></div>
    </div>
  );
}

export function F142HyperspatialTransitionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF142(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Harmonic Overtone Generator</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Overtones</span><span className="font-mono">{m.overtoneCount}</span></div>
      <div className="flex justify-between"><span>Gain</span><span className="font-mono">{fmt(m.gain)}</span></div>
    </div>
  );
}

export function F143VisualMetaphorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF143(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Acoustic Background Noise Separator</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Noise isolated</span><span className="font-mono">{m.noiseCount}</span></div>
      <div className="flex justify-between"><span>Speech preserved</span><span className="font-mono">{m.preserved}</span></div>
    </div>
  );
}

export function F144VisualMetaphor2Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF144(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Spatial Panning & Distance Engine</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Stereo width</span><span className="font-mono">{m.width}</span></div>
      <div className="flex justify-between"><span>Distance factor</span><span className="font-mono">{m.distance}</span></div>
    </div>
  );
}

export function F145VisualMetaphor3Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF145(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Sub-Bass Harmonic Resonator</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Resonance</span><span className="font-mono">{m.resonance}</span></div>
      <div className="flex justify-between"><span>Gain boost</span><span className="font-mono">{fmt(m.gain)}</span></div>
    </div>
  );
}

export function F146VisualMetaphor4Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF146(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Voice Age & Emotion Sculptor</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Age factor</span><span className="font-mono">{m.ageFactor}</span></div>
      <div className="flex justify-between"><span>Emotion gain</span><span className="font-mono">{fmt(m.emotionGain)}</span></div>
    </div>
  );
}

export function F147VisualMetaphor5Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF147(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Dialogue Ducking & Sidechain Engine</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Duck depth</span><span className="font-mono">{m.duckDepth}</span></div>
      <div className="flex justify-between"><span>Attack</span><span className="font-mono">{m.attack}</span></div>
    </div>
  );
}

export function F148VisualMetaphor6Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF148(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Acoustic Shadow & Occlusion Simulator</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Shadows</span><span className="font-mono">{m.shadowCount}</span></div>
      <div className="flex justify-between"><span>Absorption</span><span className="font-mono">{m.absorption}</span></div>
    </div>
  );
}

export function F149VisualMetaphor7Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF149(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">De-Blinking & Mouth Click Eliminator</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Blips removed</span><span className="font-mono">{m.blipCount}</span></div>
      <div className="flex justify-between"><span>Clarity</span><span className="font-mono">{m.clarity}</span></div>
    </div>
  );
}

export function F150VisualMetaphor8Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF150(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Multi-Mic Phase Homogenizer</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Mic phases</span><span className="font-mono">{m.phaseCount}</span></div>
      <div className="flex justify-between"><span>Phase drift</span><span className="font-mono">{fmt(m.drift)}</span></div>
    </div>
  );
}
