import { useEditor } from "./EditorContext";
import { useState } from "react";
import {
  measureF131,
  measureF132,
  measureF133,
  measureF134,
  measureF135,
  measureF136,
  measureF137,
  measureF138,
  measureF139,
  measureF140,
} from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import {
  Mic,
  Volume2,
  Waves,
  Sliders,
  Music,
  Settings2,
  Film,
  Ghost,
  Image,
} from "lucide-react";

function fmt(n: number, d = 2) {
  return n.toFixed(d);
}

export function F131PlotSubversionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF131(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">RIR Neural Reconstruction</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>RIR peaks</span><span className="font-mono">{m.peakCount}</span></div>
      <div className="flex justify-between"><span>RT60</span><span className="font-mono">{fmt(m.rt60)}</span></div>
    </div>
  );
}

export function F132HyperspatialTransitionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF132(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Sub-Frequency Dialogue Isolation</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Sub-bass removed</span><span className="font-mono">{m.removed}</span></div>
      <div className="flex justify-between"><span>Dialogue preserved</span><span className="font-mono">{m.preserved}</span></div>
    </div>
  );
}

export function F133VisualMetaphorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF133(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Neural Vocoder / Timbre Rester</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Formants retained</span><span className="font-mono">{m.formantCount}</span></div>
      <div className="flex justify-between"><span>Warmth</span><span className="font-mono">{fmt(m.warmth)}</span></div>
    </div>
  );
}

export function F134VisualMetaphor2Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF134(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Spatial 3D Ambisonic Renderer</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Channels</span><span className="font-mono">{m.channelCount}</span></div>
      <div className="flex justify-between"><span>Width</span><span className="font-mono">{m.width}</span></div>
    </div>
  );
}

export function F135VisualMetaphor3Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF135(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Acoustic Reflection Echo Eliminator</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Echo removed</span><span className="font-mono">{m.echoCount}</span></div>
      <div className="flex justify-between"><span>Clarity</span><span className="font-mono">{m.clarity}</span></div>
    </div>
  );
}

export function F136VisualMetaphor4Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF136(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Psychoacoustic Dynamic Masking</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Masking bands</span><span className="font-mono">{m.bandCount}</span></div>
      <div className="flex justify-between"><span>Threshold shift</span><span className="font-mono">{fmt(m.shift)}</span></div>
    </div>
  );
}

export function F137VisualMetaphor5Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF137(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Dialogue Vocal Restoration</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Artifacts removed</span><span className="font-mono">{m.artifactCount}</span></div>
      <div className="flex justify-between"><span>Clarity gain</span><span className="font-mono">{fmt(m.clarityGain)}</span></div>
    </div>
  );
}

export function F138VisualMetaphor6Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF138(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Multi-Track Phase Realignment</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Tracks aligned</span><span className="font-mono">{m.alignmentCount}</span></div>
      <div className="flex justify-between"><span>Phase error</span><span className="font-mono">{fmt(m.phaseError)}</span></div>
    </div>
  );
}

export function F139VisualMetaphor7Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF139(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Cinematic Foley Auto-Synthesizer</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Foley events</span><span className="font-mono">{m.eventCount}</span></div>
      <div className="flex justify-between"><span>Reverb match</span><span className="font-mono">{fmt(m.reverb)}</span></div>
    </div>
  );
}

export function F140VisualMetaphor8Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF140(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">De-Noise & De-Click</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Artifacts removed</span><span className="font-mono">{m.artifactCount}</span></div>
      <div className="flex justify-between"><span>Noise floor</span><span className="font-mono">{fmt(m.noiseFloor)}</span></div>
    </div>
  );
}
