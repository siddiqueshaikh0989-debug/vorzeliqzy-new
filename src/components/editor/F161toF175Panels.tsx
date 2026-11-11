import { useEditor } from "./EditorContext";
import { useState } from "react";
import {
  measureF161,
  measureF162,
  measureF163,
  measureF164,
  measureF165,
  measureF166,
  measureF167,
  measureF168,
  measureF169,
  measureF170,
  measureF171,
  measureF172,
  measureF173,
  measureF174,
  measureF175,
} from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";
import {
  Mic,
  Music,
  Layers,
  RotateCw,
  Sparkles,
  Move,
  Image,
  Filter,
  Zap,
  Hash,
  Volume2,
  Ghost,
} from "lucide-react";

function fmt(n: number, d = 2) {
  return n.toFixed(d);
}

export function F161PlotSubversionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF161(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Spatial 7.1.4 Auto-Downmixer/Upmixer</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Source channels</span><span className="font-mono">{m.srcCount}</span></div>
      <div className="flex justify-between"><span>Target channels</span><span className="font-mono">{m.dstCount}</span></div>
    </div>
  );
}

export function F162HyperspatialTransitionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF162(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Audio Glitch & Dropout Restorer</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Dropouts fixed</span><span className="font-mono">{m.dropped}</span></div>
      <div className="flex justify-between"><span>Filler signal</span><span className="font-mono">{fmt(m.filler)}</span></div>
    </div>
  );
}

export function F163VisualMetaphorPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF163(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Dynamic Pitch & Formant Shifter</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Semitones</span><span className="font-mono">{fmt(m.semitones)}</span></div>
      <div className="flex justify-between"><span>Formant shift</span><span className="font-mono">{m.formantShift}</span></div>
    </div>
  );
}

export function F164VisualMetaphor2Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF164(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Binaural Spatial Head-Tracking Emulator</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Head rotations</span><span className="font-mono">{m.rotationCount}</span></div>
      <div className="flex justify-between"><span>HRTF applied</span><span className="font-mono">{m.hrtf}</span></div>
    </div>
  );
}

export function F165VisualMetaphor3Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF165(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Dialogue Clarity Maximizer</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Artifacts removed</span><span className="font-mono">{m.artifactCount}</span></div>
      <div className="flex justify-between"><span>Intelligibility gain</span><span className="font-mono">{m.intelligibility}</span></div>
    </div>
  );
}

export function F166VisualMetaphor4Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF166(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Acoustic Wall Reflection & Absorption Modulator</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Reflections modeled</span><span className="font-mono">{m.reflectionCount}</span></div>
      <div className="flex justify-between"><span>Absorption</span><span className="font-mono">{m.absorption}</span></div>
    </div>
  );
}

export function F167VisualMetaphor5Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF167(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Sub-Harmonic Bass Synthesizer</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Sub harmonics</span><span className="font-mono">{m.harmonicCount}</span></div>
      <div className="flex justify-between"><span>Gain</span><span className="font-mono">{fmt(m.gain)}</span></div>
    </div>
  );
}

export function F168VisualMetaphor6Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF168(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Micro-Foley Motion Matching</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Motion vectors</span><span className="font-mono">{m.vectorCount}</span></div>
      <div className="flex justify-between"><span>Impact sync</span><span className="font-mono">{m.sync}</span></div>
    </div>
  );
}

export function F169VisualMetaphor7Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF169(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Audio-Visual Transient Align Core</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Transitions</span><span className="font-mono">{m.transitionCount}</span></div>
      <div className="flex justify-between"><span>Sync error</span><span className="font-mono">{fmt(m.error)}</span></div>
    </div>
  );
}

export function F170VisualMetaphor8Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF170(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Room Tone Synthesizer & Stitcher</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Samples stitched</span><span className="font-mono">{m.stitchCount}</span></div>
      <div className="flex justify-between"><span>Consistency</span><span className="font-mono">{fmt(m.consistency)}</span></div>
    </div>
  );
}

export function F171VisualMetaphor9Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF171(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Voice Cloning & Re-Speech Engine</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Voices cloned</span><span className="font-mono">{m.voiceCount}</span></div>
      <div className="flex justify-between"><span>Consent verified</span><span className="font-mono">{m.consent}</span></div>
    </div>
  );
}

export function F172VisualMetaphor10Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF172(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Dynamic Multiband De-Esser</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Bands</span><span className="font-mono">{m.bandCount}</span></div>
      <div className="flex justify-between"><span>Sibilance reduced</span><span className="font-mono">{m.reduction}</span></div>
    </div>
  );
}

export function F173VisualMetaphor11Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF173(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Cinematic Impact & Sub-Rumble Synthesizer</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Impacts</span><span className="font-mono">{m.impactCount}</span></div>
      <div className="flex justify-between"><span>Rumble</span><span className="font-mono">{m.rumble}</span></div>
    </div>
  );
}

export function F174VisualMetaphor12Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF174(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Spatial Directional Sound Localizer</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Sources</span><span className="font-mono">{m.sourceCount}</span></div>
      <div className="flex justify-between"><span>Azimuth</span><span className="font-mono">{m.azimuth}</span></div>
    </div>
  );
}

export function F175VisualMetaphor13Panel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const m = measureF175(buildEditorState({ selectedClips: selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="space-y-2 text-sm">
      <div className="text-muted-foreground text-xs">Audio Spectral De-Bleed Matrix</div>
      <div className="flex justify-between"><span>Score</span><span className="font-mono">{fmt(m.score)}</span></div>
      <div className="flex justify-between"><span>Channels separated</span><span className="font-mono">{m.sepCount}</span></div>
      <div className="flex justify-between"><span>Bleed removed</span><span className="font-mono">{m.bleedRemoved}</span></div>
    </div>
  );
}
