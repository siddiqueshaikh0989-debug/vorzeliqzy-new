import { useEditor } from "./EditorContext";
import { useState } from "react";
import {
  measureF176, measureF177, measureF178, measureF179, measureF180,
  measureF181, measureF182, measureF183, measureF184, measureF185,
  measureF186, measureF187, measureF188, measureF189, measureF190,
  measureF191, measureF192, measureF193, measureF194, measureF195,
  measureF196, measureF197, measureF198, measureF199, measureF200,
  measureF201, measureF202, measureF203, measureF204, measureF205,
  measureF206, measureF207, measureF208, measureF209, measureF210,
  measureF211, measureF212, measureF213, measureF214, measureF215,
  measureF216, measureF217, measureF218, measureF219, measureF220,
  measureF221, measureF222, measureF223, measureF224, measureF225,
  measureF226, measureF227, measureF228, measureF229, measureF230,
  measureF231, measureF232, measureF233, measureF234, measureF235,
  measureF236, measureF237, measureF238, measureF239, measureF240,
  measureF241, measureF242, measureF243, measureF244, measureF245,
  measureF246, measureF247, measureF248, measureF249, measureF250,
} from "@/lib/editor-scene-analysis";
import { buildEditorState } from "@/lib/editor-scene-analysis";

function fmt(n: number, d = 2) { return n.toFixed(d); }

export function F176DialogueCadencePanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF176(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F176</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Rhythm Error</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.rhythmError)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Regularity</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.regularity)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Offset (ms)</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.offset.toFixed(0)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F177AcousticSurfacePanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF177(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F177</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Reflections</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.reflectionCount}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Absorption</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.absorption)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Reverb Time</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.reverbTime, 2)}s</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F178PsychoacousticLoudnessPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF178(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F178</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Loudness</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.loudness)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Masking</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.maskingCount)}/30</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Dynamic Range</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.dynamicRange)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F179StemSeparationPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF179(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F179</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Stems</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.stemCount}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Separation</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.separation)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Articulation</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.articulation)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F180SpatialAcousticTransferPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF180(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F180</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Transfers</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.transferCount}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Match</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.match)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Tail</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.tail)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F181DialogueLevelingPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF181(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F181</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Leveling</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.levelling)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Noise Floor</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.noiseFloor)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Consistency</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.consistency)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F182TransientSnapPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF182(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F182</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Snap Count</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.snapCount}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Alignment</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.alignment)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Timing Error</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.timingError)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F183DePlosivePanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF183(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F183</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Plosives</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.plosiveCount}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Reduction</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.reduction)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Clarity</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.clarity)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F184SpatialAutoAlignerPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF184(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F184</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Alignments</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.alignCount}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Error</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.error)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Latency</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.latency)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F185DopplerShifterPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF185(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F185</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Shifts</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.shiftCount}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Velocity</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.velocity)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Pitch Shift</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.pitchShift)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F186VoiceIntonationPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF186(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F186</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Pitch Count</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.pitchCount}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Intonation</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.intonation)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Drift</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.drift)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F187HarmonicDistortionPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF187(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F187</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Harmonics</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.harmonicCount}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Distortion</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.distortion)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Purity</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.purity)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F188PhaseCoherencePanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF188(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F188</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Coherence</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.coherenceCount}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Phase Error</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.phaseError)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Correlation</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.correlation)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F189SoundEffectSearchPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF189(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F189</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Searches</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.searchCount}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Result Distance</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.resultDistance)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Relevance</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.relevance)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F190SpatialDistancePanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF190(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F190</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Distance</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.distance)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Attenuation</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.attenuation)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Depth</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.depth)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F191VocalDynamicsPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF191(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F191</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Dynamics</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.dynamicsCount}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Smoothness</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.smoothness)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Gain</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.gain)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F192AudioVisualSyncPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF192(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F192</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Sync Count</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.syncCount}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Alignment</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.alignment)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Latency</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.latency)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F193MicroAcousticDetailPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF193(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F193</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Details</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.detailCount}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Enhancement</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.enhancement)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Noise</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.noise)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F194SpatialMasterPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF194(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F194</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Channels</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.channelCount}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Balance</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.balance)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Width</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.width)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}

export function F195AcousticRestorationPanel({ onClose }: { onClose: () => void }) {
  const { selectedClips } = useEditor();
  const [running, setRunning] = useState(false);
  const m = measureF195(buildEditorState({ selectedClips, selectedClipId: null, selectedTrackId: null, tracks: [], getSelectedTrack: () => null }));
  return (
    <div className="w-full min-w-0">
      <div className="bg-white rounded-lg border border-border light:bg-white dark:bg-gray-800 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">F195</span>
          <span className="text-xs font-bold text-gray-800 dark:text-gray-100">{m.score.toFixed(3)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Artifacts</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{m.artifactCount}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Restoration</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.restoration)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Fidelity</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.fidelity)}</div>
          </div>
          <div className="p-2 rounded bg-gray-50 dark:bg-gray-700">
            <div className="text-gray-500 dark:text-gray-400">Score</div>
            <div className="font-mono font-bold text-gray-800 dark:text-gray-100">{fmt(m.score)}</div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={onClose} className="flex-1 py-2 text-xs font-semibold rounded border border-border hover:bg-gray-50 dark:hover:bg-gray-700 transition">Close</button>
        </div>
      </div>
    </div>
  );
}
