import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { saveProject, getProject, createProject, setCurrentProject } from "@/lib/project-store";
import { renderEffectCSS, getEffect } from "./effect-registry";
import { getSampleVideoUrl } from "@/lib/thumbnail-resolver";
import { getTemplate } from "./template-registry";

/* ─── Types (from editor-types.ts) ─── */
import type {
  ClipKind,
  TimelineMode,
  Marker,
  ClipTransform,
  ClipAdjustments,
  ClipAudio,
  ClipText,
  Clip,
  ClipMask,
  Track,
  TrackGroup,
  ToolPanel,
  ClipToolbar,
  DragState,
  EditorState,
} from "./editor-types";

export type {
  ClipKind,
  TimelineMode,
  Marker,
  ClipTransform,
  ClipAdjustments,
  ClipAudio,
  ClipText,
  ClipKeyframe,
  ClipTransition,
  Clip,
  Track,
  TrackGroup,
  ToolPanel,
  ClipToolbar,
  DragState,
  EditorState,
} from "./editor-types";

/* ─── Types (continued from editor-types.ts) ─── */
import type { FeatureDefinition } from "./editor-types";
export type { FeatureDefinition } from "./editor-types";

/* ─── Default property values ─── */

function defaultTransform(): ClipTransform {
  return {
    x: 0,
    y: 0,
    scale: 100,
    rotation: 0,
    opacity: 100,
    flipH: false,
    flipV: false,
    anchorX: 50,
    anchorY: 50,
  };
}

function defaultAdjustments(): ClipAdjustments {
  return {
    brightness: 0,
    exposure: 0,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    whites: 0,
    blacks: 0,
    saturation: 0,
    vibrance: 0,
    temperature: 0,
    tint: 0,
    fade: 0,
    sharpen: 0,
    clarity: 0,
    vignette: 0,
    grain: 0,
  };
}

function defaultAudio(): ClipAudio {
  return {
    fadeIn: 0,
    fadeOut: 0,
    pitch: 0,
    eqBass: 0,
    eqLowMid: 0,
    eqMid: 0,
    eqHighMid: 0,
    eqTreble: 0,
    normalize: false,
    limiter: false,
  };
}

function defaultText(): ClipText {
  return {
    fontFamily: "Space Grotesk",
    fontSize: 36,
    fontWeight: "bold",
    color: "#ffffff",
    stroke: 0,
    strokeColor: "#000000",
    shadow: 0,
    alignment: "center",
    lineHeight: 120,
    letterSpacing: 0,
    animation: "",
  };
}

function defaultChromaKey() {
  return { enabled: false, color: "#00ff00", tolerance: 30, feather: 5 };
}

function ensureClipDefaults(clip: Clip): Clip {
  return {
    ...clip,
    transform: clip.transform ?? defaultTransform(),
    adjustments: clip.adjustments ?? defaultAdjustments(),
    audio: clip.audio ?? defaultAudio(),
    text: clip.text ?? defaultText(),
    blendMode: clip.blendMode ?? "normal",
    appliedFilter: clip.appliedFilter ?? null,
    filterIntensity: clip.filterIntensity ?? 80,
    chromaKey: clip.chromaKey ?? defaultChromaKey(),
    mask: clip.mask ?? null,
    effectParams: clip.effectParams ?? {},
    keyframeData: clip.keyframeData ?? [],
    transitionIn: clip.transitionIn ?? null,
  };
}

/* ─── Default tracks ─── */

const defaultTracks: Track[] = [
  {
    id: "v1",
    kind: "video",
    label: "Main Video",
    color: "bg-[oklch(0.35_0.06_260)]",
    locked: false,
    visible: true,
    group: "video",
    clips: [
      {
        id: "c1",
        kind: "video",
        label: "market_01",
        width: "38%",
        startSec: 0,
        durationSec: 8.4,
        effects: [],
        keyframes: 4,
        locked: false,
        muted: false,
        volume: 100,
        speed: 1,
        srcUrl: getSampleVideoUrl(0),
        mimeType: "video/mp4",
        transform: defaultTransform(),
        adjustments: defaultAdjustments(),
        audio: defaultAudio(),
        text: defaultText(),
        blendMode: "normal",
        appliedFilter: null,
        filterIntensity: 80,
        chromaKey: defaultChromaKey(),
        effectParams: {},
        keyframeData: [],
        transitionIn: null,
      },
      {
        id: "c2",
        kind: "video",
        label: "market_02",
        width: "26%",
        startSec: 8.4,
        durationSec: 5.7,
        effects: [],
        keyframes: 2,
        locked: false,
        muted: false,
        volume: 100,
        speed: 1.5,
        transform: defaultTransform(),
        adjustments: defaultAdjustments(),
        audio: defaultAudio(),
        text: defaultText(),
        blendMode: "normal",
        appliedFilter: null,
        filterIntensity: 80,
        chromaKey: defaultChromaKey(),
        effectParams: {},
        keyframeData: [],
        transitionIn: null,
      },
      {
        id: "c3",
        kind: "video",
        label: "stall_04",
        width: "30%",
        startSec: 14.1,
        durationSec: 6.6,
        effects: ["motion blur"],
        keyframes: 6,
        locked: false,
        muted: false,
        volume: 100,
        speed: 1,
        transform: defaultTransform(),
        adjustments: defaultAdjustments(),
        audio: defaultAudio(),
        text: defaultText(),
        blendMode: "normal",
        appliedFilter: null,
        filterIntensity: 80,
        chromaKey: defaultChromaKey(),
        effectParams: {},
        keyframeData: [],
        transitionIn: null,
      },
    ],
  },
  {
    id: "pip1",
    kind: "overlay",
    label: "PIP",
    color: "bg-[oklch(0.38_0.05_220)]",
    locked: false,
    visible: true,
    group: "video",
    clips: [
      {
        id: "c4",
        kind: "overlay",
        label: "cam_b (duet)",
        width: "44%",
        startSec: 2,
        durationSec: 9.7,
        effects: [],
        keyframes: 3,
        locked: false,
        muted: false,
        volume: 100,
        speed: 1,
        transform: { ...defaultTransform(), x: 30, y: -30, scale: 40 },
        adjustments: defaultAdjustments(),
        audio: defaultAudio(),
        text: defaultText(),
        blendMode: "normal",
        appliedFilter: null,
        filterIntensity: 80,
        chromaKey: defaultChromaKey(),
        effectParams: {},
        keyframeData: [],
        transitionIn: null,
      },
    ],
  },
  {
    id: "fx1",
    kind: "overlay",
    label: "Graphics",
    color: "bg-[oklch(0.32_0.04_290)]",
    locked: false,
    visible: true,
    group: "video",
    clips: [
      {
        id: "c7",
        kind: "overlay",
        label: "Motion blur",
        width: "30%",
        startSec: 1,
        durationSec: 6.6,
        effects: ["motion blur"],
        keyframes: 1,
        locked: false,
        muted: false,
        volume: 0,
        speed: 1,
        transform: defaultTransform(),
        adjustments: defaultAdjustments(),
        audio: defaultAudio(),
        text: defaultText(),
        blendMode: "normal",
        appliedFilter: null,
        filterIntensity: 80,
        chromaKey: defaultChromaKey(),
        effectParams: {},
        keyframeData: [],
        transitionIn: null,
      },
      {
        id: "c8",
        kind: "overlay",
        label: "Adjust layer",
        width: "40%",
        startSec: 8,
        durationSec: 8.8,
        effects: ["adjustment"],
        keyframes: 3,
        locked: false,
        muted: false,
        volume: 0,
        speed: 1,
        transform: defaultTransform(),
        adjustments: defaultAdjustments(),
        audio: defaultAudio(),
        text: defaultText(),
        blendMode: "normal",
        appliedFilter: null,
        filterIntensity: 80,
        chromaKey: defaultChromaKey(),
        effectParams: {},
        keyframeData: [],
        transitionIn: null,
      },
    ],
  },
  {
    id: "t1",
    kind: "text",
    label: "Captions",
    color: "bg-[oklch(0.40_0.08_180)]",
    locked: false,
    visible: true,
    group: "text",
    clips: [
      {
        id: "c6",
        kind: "text",
        label: "Captions",
        width: "58%",
        startSec: 5,
        durationSec: 12.8,
        effects: [],
        keyframes: 0,
        locked: false,
        muted: false,
        volume: 0,
        speed: 1,
        transform: defaultTransform(),
        adjustments: defaultAdjustments(),
        audio: defaultAudio(),
        text: { ...defaultText(), fontSize: 28, animation: "word-highlight" },
        blendMode: "normal",
        appliedFilter: null,
        filterIntensity: 80,
        chromaKey: defaultChromaKey(),
        effectParams: {},
        keyframeData: [],
        transitionIn: null,
      },
    ],
  },
  {
    id: "t2",
    kind: "text",
    label: "Titles",
    color: "bg-[oklch(0.38_0.07_160)]",
    locked: false,
    visible: true,
    group: "text",
    clips: [
      {
        id: "c5",
        kind: "text",
        label: "Hook title",
        width: "22%",
        startSec: 0,
        durationSec: 4.8,
        effects: [],
        keyframes: 2,
        locked: false,
        muted: false,
        volume: 0,
        speed: 1,
        transform: defaultTransform(),
        adjustments: defaultAdjustments(),
        audio: defaultAudio(),
        text: { ...defaultText(), fontSize: 48, animation: "fade-in" },
        blendMode: "normal",
        appliedFilter: null,
        filterIntensity: 80,
        chromaKey: defaultChromaKey(),
        effectParams: {},
        keyframeData: [],
        transitionIn: null,
      },
    ],
  },
  {
    id: "a1",
    kind: "audio",
    label: "Music",
    color: "bg-[oklch(0.42_0.10_140)]",
    locked: false,
    visible: true,
    group: "audio",
    solo: false,
    clips: [
      {
        id: "c9",
        kind: "audio",
        label: "lofi_bed.wav",
        width: "92%",
        startSec: 0,
        durationSec: 20.2,
        effects: [],
        keyframes: 0,
        locked: false,
        muted: false,
        volume: 75,
        speed: 1,
        transform: defaultTransform(),
        adjustments: defaultAdjustments(),
        audio: { ...defaultAudio(), fadeIn: 0.5, fadeOut: 1.0 },
        text: defaultText(),
        blendMode: "normal",
        appliedFilter: null,
        filterIntensity: 80,
        chromaKey: defaultChromaKey(),
        effectParams: {},
        keyframeData: [],
        transitionIn: null,
      },
    ],
  },
  {
    id: "v2",
    kind: "audio",
    label: "Voice",
    color: "bg-[oklch(0.40_0.08_120)]",
    locked: false,
    visible: true,
    group: "audio",
    solo: false,
    clips: [
      {
        id: "c10",
        kind: "audio",
        label: "vocal_stem",
        width: "64%",
        startSec: 1,
        durationSec: 14.1,
        effects: ["noise reduction"],
        keyframes: 0,
        locked: false,
        muted: false,
        volume: 90,
        speed: 1,
        transform: defaultTransform(),
        adjustments: defaultAdjustments(),
        audio: { ...defaultAudio(), normalize: true },
        text: defaultText(),
        blendMode: "normal",
        appliedFilter: null,
        filterIntensity: 80,
        chromaKey: defaultChromaKey(),
        effectParams: {},
        keyframeData: [],
        transitionIn: null,
      },
    ],
  },
  {
    id: "s1",
    kind: "audio",
    label: "SFX",
    color: "bg-[oklch(0.36_0.06_100)]",
    locked: false,
    visible: true,
    group: "audio",
    solo: false,
    clips: [],
  },
  {
    id: "st1",
    kind: "sticker",
    label: "Sticker",
    color: "bg-[oklch(0.35_0.05_200)]",
    locked: false,
    visible: true,
    group: "video",
    clips: [],
  },
];

const defaultMarkers: Marker[] = [
  { id: "m1", time: 0, label: "Intro", color: "#d4a053" },
  { id: "m2", time: 8.4, label: "Scene 2", color: "#7c6bff" },
  { id: "m3", time: 14.1, label: "Finale", color: "#2dd4bf" },
];

/* ─── Context ─── */

const EditorContext = createContext<EditorState | null>(null);

/* ─── Snapshot helper for undo/redo ─── */

function snapshotTracks(tracks: Track[]): Track[][] {
  return [JSON.parse(JSON.stringify(tracks))];
}

export function EditorProvider({
  children,
  projectName: initialName,
}: {
  children: ReactNode;
  projectName?: string;
}) {
  const [tracks, setTracks] = useState<Track[]>(defaultTracks);
  const [markers, setMarkers] = useState<Marker[]>(defaultMarkers);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [selectedClips, setSelectedClips] = useState<string[]>([]);
  const [activePanel, setActivePanel] = useState<ToolPanel>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [projectName, setProjectName] = useState(initialName ?? "Untitled Project");
  const [ratio, setRatio] = useState<"9:16" | "16:9" | "1:1">("9:16");
  const [timelineMode, setTimelineMode] = useState<TimelineMode>("pro");
  const [snapping, setSnapping] = useState(true);
  const [timelineFullscreen, setTimelineFullscreen] = useState(false);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<TrackGroup, boolean>>({
    video: false,
    text: false,
    audio: false,
  });
  const [undoStack, setUndoStack] = useState<Track[][]>([]);
  const [redoStack, setRedoStack] = useState<Track[][]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const projectIdRef = useRef<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [clipNotes, setClipNotesState] = useState<Record<string, string>>({});
  const [clipColors, setClipColorsState] = useState<Record<string, string>>({});
  const [showSafeArea, setShowSafeArea] = useState(false);
  const [clipboard, setClipboard] = useState<Clip | null>(null);
  const [bypassVisuals, setBypassVisuals] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [showRulers, setShowRulers] = useState(false);

  // Push state to undo stack before every mutation
  const pushUndo = useCallback(() => {
    setUndoStack((prev) => [...prev.slice(-49), JSON.parse(JSON.stringify(tracks))]);
    setRedoStack([]);
  }, [tracks]);

  const totalDuration = useMemo(() => {
    let max = 0;
    for (const track of tracks) {
      for (const clip of track.clips) {
        const end = clip.startSec + clip.durationSec;
        if (end > max) max = end;
      }
    }
    return max;
  }, [tracks]);

  /* ─── Autosave ─── */
  const performSave = useCallback(() => {
    setSaveStatus("saving");
    try {
      if (!projectIdRef.current) {
        const proj = createProject(projectName, tracks, markers, ratio);
        projectIdRef.current = proj.meta.id;
        setCurrentProject(proj.meta.id);
      }
      const data = getProject(projectIdRef.current);
      if (data) {
        data.tracks = JSON.parse(JSON.stringify(tracks));
        data.markers = JSON.parse(JSON.stringify(markers));
        data.meta.updatedAt = Date.now();
        data.meta.duration = totalDuration;
        saveProject(data);
      }
      setLastSaved(new Date());
      setSaveStatus("saved");
      setIsDirty(false);
    } catch {
      setSaveStatus("error");
    }
  }, [tracks, markers, projectName, ratio, totalDuration]);

  /** Manual save — flushes pending changes to the project store immediately. */
  const saveNow = useCallback(() => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    performSave();
  }, [performSave]);

  useEffect(() => {
    if (!isDirty) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      performSave();
    }, 2000);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [isDirty, performSave]);

  const clipToolbar: ClipToolbar = useMemo(() => {
    if (!selectedClipId) return null;
    const clip = tracks.flatMap((t) => t.clips).find((c) => c.id === selectedClipId);
    if (!clip) return null;
    if (clip.kind === "video" || clip.kind === "overlay" || clip.kind === "sticker")
      return "video-tools";
    if (clip.kind === "audio") return "audio-tools";
    if (clip.kind === "text") return "text-tools";
    return null;
  }, [selectedClipId, tracks]);

  /* ─── Selection ─── */

  const selectClip = useCallback((clipId: string | null, trackId: string | null) => {
    setSelectedClipId(clipId);
    setSelectedTrackId(trackId);
    setSelectedClips(clipId ? [clipId] : []);
    if (clipId) setActivePanel(null);
  }, []);

  const toggleClipSelection = useCallback((clipId: string) => {
    setSelectedClips((prev) =>
      prev.includes(clipId) ? prev.filter((id) => id !== clipId) : [...prev, clipId],
    );
  }, []);

  const selectMultiple = useCallback((clipIds: string[]) => setSelectedClips(clipIds), []);

  /* ─── Track operations ─── */

  const toggleTrackLock = useCallback(
    (trackId: string) => {
      pushUndo();
      setTracks((prev) => prev.map((t) => (t.id === trackId ? { ...t, locked: !t.locked } : t)));
      setIsDirty(true);
    },
    [pushUndo],
  );
  const toggleTrackVisibility = useCallback((trackId: string) => {
    setTracks((prev) => prev.map((t) => (t.id === trackId ? { ...t, visible: !t.visible } : t)));
  }, []);
  const toggleTrackSolo = useCallback((trackId: string) => {
    setTracks((prev) => prev.map((t) => (t.id === trackId ? { ...t, solo: !t.solo } : t)));
  }, []);
  const toggleTrackCollapse = useCallback((trackId: string) => {
    setTracks((prev) =>
      prev.map((t) => (t.id === trackId ? { ...t, collapsed: !t.collapsed } : t)),
    );
  }, []);

  const addTrack = useCallback(
    (kind: ClipKind, label: string) => {
      pushUndo();
      const group: TrackGroup = kind === "audio" ? "audio" : kind === "text" ? "text" : "video";
      const newTrack: Track = {
        id: `track_${Date.now()}`,
        kind,
        label,
        color:
          group === "video"
            ? "bg-[oklch(0.35_0.06_260)]"
            : group === "text"
              ? "bg-[oklch(0.40_0.08_180)]"
              : "bg-[oklch(0.42_0.10_140)]",
        clips: [],
        locked: false,
        visible: true,
        group,
      };
      setTracks((prev) => [...prev, newTrack]);
      setIsDirty(true);
    },
    [pushUndo],
  );

  const removeTrack = useCallback(
    (trackId: string) => {
      pushUndo();
      setTracks((prev) => prev.filter((t) => t.id !== trackId));
      setIsDirty(true);
    },
    [pushUndo],
  );
  const renameTrack = useCallback((trackId: string, label: string) => {
    setTracks((prev) => prev.map((t) => (t.id === trackId ? { ...t, label } : t)));
  }, []);

  /* ─── CLIP MUTATIONS — THE CRITICAL CONNECTION ─── */

  const updateClip = useCallback(
    (
      clipId: string,
      updates: Partial<
        Pick<
          Clip,
          | "label"
          | "volume"
          | "speed"
          | "muted"
          | "locked"
          | "effects"
          | "blendMode"
          | "appliedFilter"
          | "filterIntensity"
        >
      >,
    ) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) =>
            c.id === clipId ? ensureClipDefaults({ ...c, ...updates }) : c,
          ),
        })),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  const updateClipTransform = useCallback(
    (clipId: string, updates: Partial<ClipTransform>) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) =>
            c.id === clipId
              ? ensureClipDefaults({ ...c, transform: { ...c.transform, ...updates } })
              : c,
          ),
        })),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  const updateClipAdjustments = useCallback(
    (clipId: string, updates: Partial<ClipAdjustments>) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) =>
            c.id === clipId
              ? ensureClipDefaults({ ...c, adjustments: { ...c.adjustments, ...updates } })
              : c,
          ),
        })),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  const updateClipAudio = useCallback(
    (clipId: string, updates: Partial<ClipAudio>) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) =>
            c.id === clipId ? ensureClipDefaults({ ...c, audio: { ...c.audio, ...updates } }) : c,
          ),
        })),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  const updateClipText = useCallback(
    (clipId: string, updates: Partial<ClipText>) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) =>
            c.id === clipId ? ensureClipDefaults({ ...c, text: { ...c.text, ...updates } }) : c,
          ),
        })),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  const updateClipChromaKey = useCallback(
    (clipId: string, updates: Partial<Clip["chromaKey"]>) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) =>
            c.id === clipId
              ? ensureClipDefaults({ ...c, chromaKey: { ...c.chromaKey, ...updates } })
              : c,
          ),
        })),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  const updateClipMask = useCallback(
    (clipId: string, mask: ClipMask | null) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) => (c.id === clipId ? ensureClipDefaults({ ...c, mask }) : c)),
        })),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  const setClipVolume = useCallback((clipId: string, volume: number) => {
    setTracks((prev) =>
      prev.map((t) => ({
        ...t,
        clips: t.clips.map((c) => (c.id === clipId ? { ...c, volume } : c)),
      })),
    );
    setIsDirty(true);
  }, []);

  const setClipSpeed = useCallback(
    (clipId: string, speed: number) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) => (c.id === clipId ? { ...c, speed } : c)),
        })),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  const addEffectToClip = useCallback(
    (clipId: string, effectName: string) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) => {
            if (c.id !== clipId) return c;
            if (c.effects.includes(effectName)) return c;
            return { ...c, effects: [...c.effects, effectName], keyframes: c.keyframes + 1 };
          }),
        })),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  const removeEffectFromClip = useCallback(
    (clipId: string, effectName: string) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) => {
            if (c.id !== clipId) return c;
            return {
              ...c,
              effects: c.effects.filter((e) => e !== effectName),
              keyframes: Math.max(0, c.keyframes - 1),
            };
          }),
        })),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  const toggleEffectOnClip = useCallback(
    (clipId: string, effectName: string) => {
      const clip = tracks.flatMap((t) => t.clips).find((c) => c.id === clipId);
      if (!clip) return;
      if (clip.effects.includes(effectName)) {
        removeEffectFromClip(clipId, effectName);
      } else {
        addEffectToClip(clipId, effectName);
      }
    },
    [tracks, addEffectToClip, removeEffectFromClip],
  );

  const setAppliedFilter = useCallback(
    (clipId: string, filterName: string | null) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) => (c.id === clipId ? { ...c, appliedFilter: filterName } : c)),
        })),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  /* ─── Effect parameters ─── */
  const updateEffectParams = useCallback(
    (clipId: string, effectId: string, params: Record<string, number | boolean | string>) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) =>
            c.id === clipId ? { ...c, effectParams: { ...c.effectParams, [effectId]: params } } : c,
          ),
        })),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  /* ─── Keyframe data ─── */
  const setKeyframeData = useCallback(
    (clipId: string, keyframes: Clip["keyframeData"]) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) => (c.id === clipId ? { ...c, keyframeData: keyframes } : c)),
        })),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  /* ─── Transition at clip start ─── */
  const setTransitionIn = useCallback(
    (clipId: string, transition: Clip["transitionIn"]) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) => (c.id === clipId ? { ...c, transitionIn: transition } : c)),
        })),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  /* ─── Copy/paste adjustments between clips ─── */
  const copyAdjustments = useCallback(
    (clipId: string) => {
      const clip = tracks.flatMap((t) => t.clips).find((c) => c.id === clipId);
      if (clip)
        setClipboard({ ...JSON.parse(JSON.stringify(clip)), id: "__adjustments_only__" } as Clip);
    },
    [tracks],
  );

  const pasteAdjustments = useCallback(
    (clipId: string) => {
      if (!clipboard || !clipboard.adjustments) return;
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) =>
            c.id === clipId ? { ...c, adjustments: { ...clipboard.adjustments } } : c,
          ),
        })),
      );
      setIsDirty(true);
    },
    [clipboard, pushUndo],
  );

  /* ─── Clip operations ─── */

  const addStickerClip = useCallback(
    (label: string) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) =>
          t.kind === "sticker"
            ? {
                ...t,
                clips: [
                  ...t.clips,
                  {
                    id: `sticker_${Date.now()}`,
                    kind: "sticker" as ClipKind,
                    label: `${label}-${t.clips.length + 1}`,
                    width: "18%",
                    startSec: currentTime,
                    durationSec: 3,
                    effects: [],
                    keyframes: 0,
                    locked: false,
                    muted: false,
                    volume: 0,
                    speed: 1,
                    transform: defaultTransform(),
                    adjustments: defaultAdjustments(),
                    audio: defaultAudio(),
                    text: defaultText(),
                    blendMode: "normal",
                    appliedFilter: null,
                    filterIntensity: 80,
                    chromaKey: defaultChromaKey(),
                    effectParams: {},
                    keyframeData: [],
                    transitionIn: null,
                  },
                ],
              }
            : t,
        ),
      );
      setIsDirty(true);
    },
    [currentTime, pushUndo],
  );

  const applyTemplateToTimeline = useCallback(
    (
      templateId: string,
      slotAssignments?: Record<
        string,
        {
          srcUrl: string;
          label: string;
          mimeType?: string;
          thumbnailUrl?: string;
          duration?: number;
          naturalWidth?: number;
          naturalHeight?: number;
        }
      >,
    ) => {
      const templateDef = getTemplate(templateId);
      if (!templateDef) return;
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => {
          const templateForTrack = templateDef.timelineClips.filter((tc) => {
            if (t.kind === "video" && (tc.kind === "video" || tc.kind === "overlay")) return true;
            if (t.kind === "audio" && tc.kind === "audio") return true;
            if (t.kind === "text" && tc.kind === "text") return true;
            return false;
          });
          if (templateForTrack.length === 0) return t;
          const newClips = templateForTrack.map((tc) => {
            // Resolve media slot assignment
            const rawAssignment = tc.mediaSlotId && slotAssignments?.[tc.mediaSlotId];
            const assignment =
              rawAssignment && typeof rawAssignment === "object" && "srcUrl" in rawAssignment
                ? rawAssignment
                : null;
            const clip: Clip = {
              id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              kind: assignment
                ? assignment.mimeType?.startsWith("video/")
                  ? "video"
                  : assignment.mimeType?.startsWith("audio/")
                    ? "audio"
                    : "video"
                : tc.kind,
              label: assignment ? assignment.label : tc.label,
              width: `${Math.round((tc.duration / Math.max(templateDef.totalDuration, 1)) * 100)}%`,
              startSec: tc.start,
              durationSec:
                assignment && assignment.duration != null
                  ? Math.min(assignment.duration, tc.duration)
                  : tc.duration,
              effects: tc.effects ?? [],
              effectParams: tc.effectParams ?? {},
              keyframes: 0,
              keyframeData: tc.keyframeData ?? [],
              transitionIn:
                tc.transitionIn != null
                  ? {
                      type: tc.transitionIn.type,
                      duration: tc.transitionIn.duration,
                      params: tc.transitionIn.params ?? {},
                    }
                  : null,
              locked: false,
              muted: false,
              volume: tc.volume ?? (tc.kind === "audio" ? 75 : 0),
              speed: 1,
              transform: defaultTransform(),
              adjustments: { ...defaultAdjustments(), ...tc.adjustments },
              audio: defaultAudio(),
              text:
                tc.kind === "text"
                  ? {
                      ...defaultText(),
                      fontSize: 28,
                      ...(tc.textContent ? { color: "#ffffff" } : {}),
                    }
                  : defaultText(),
              blendMode: "normal",
              appliedFilter: tc.filter ?? null,
              filterIntensity: tc.filterIntensity ?? 80,
              chromaKey: defaultChromaKey(),
              ...(tc.opacity !== undefined ? { opacity: tc.opacity } : {}),
              // Real media source from slot assignment
              ...(assignment
                ? {
                    srcUrl: assignment.srcUrl,
                    mimeType: assignment.mimeType,
                    thumbnailUrl: assignment.thumbnailUrl,
                    naturalWidth: assignment.naturalWidth,
                    naturalHeight: assignment.naturalHeight,
                  }
                : {}),
            };
            return clip;
          });
          return { ...t, clips: [...t.clips, ...newClips] };
        }),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  const splitClipAtPlayhead = useCallback(
    (clipId: string) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.flatMap((c) => {
            if (c.id !== clipId) return [c];
            if (c.locked) return [c];
            if (currentTime <= c.startSec || currentTime >= c.startSec + c.durationSec) return [c];
            const splitPoint = currentTime - c.startSec;
            const clip1: Clip = { ...c, durationSec: splitPoint };
            const clip2: Clip = {
              ...c,
              id: `${c.id}_split_${Date.now()}`,
              startSec: currentTime,
              durationSec: c.durationSec - splitPoint,
            };
            return [clip1, clip2];
          }),
        })),
      );
      setIsDirty(true);
    },
    [currentTime, pushUndo],
  );

  const trimClipToPlayhead = useCallback(
    (clipId: string) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) => {
            if (c.id !== clipId) return c;
            if (c.locked) return c;
            if (currentTime <= c.startSec || currentTime >= c.startSec + c.durationSec) return c;
            return { ...c, durationSec: currentTime - c.startSec };
          }),
        })),
      );
      setIsDirty(true);
    },
    [currentTime, pushUndo],
  );

  const duplicateClip = useCallback(
    (clipId: string) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.flatMap((c) => {
            if (c.id !== clipId) return [c];
            const dup: Clip = {
              ...JSON.parse(JSON.stringify(c)),
              id: `${c.id}_dup_${Date.now()}`,
              startSec: c.startSec + c.durationSec + 0.1,
            };
            return [c, dup];
          }),
        })),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  const deleteClip = useCallback(
    (clipId: string) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({ ...t, clips: t.clips.filter((c) => c.id !== clipId) })),
      );
      if (selectedClipId === clipId) {
        setSelectedClipId(null);
        setSelectedTrackId(null);
      }
      setIsDirty(true);
    },
    [selectedClipId, pushUndo],
  );

  const toggleClipLock = useCallback((clipId: string) => {
    setTracks((prev) =>
      prev.map((t) => ({
        ...t,
        clips: t.clips.map((c) => (c.id === clipId ? { ...c, locked: !c.locked } : c)),
      })),
    );
    setIsDirty(true);
  }, []);

  /* ─── Clip replacement — preserves all editing properties ─── */

  /* ─── Move clip to new position (with optional track change) ─── */
  const moveClip = useCallback(
    (clipId: string, newStartSec: number, newTrackId?: string) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => {
          // Remove clip from current track
          const clip = t.clips.find((c) => c.id === clipId);
          if (!clip) return t;
          if (t.locked) return t;
          // If moving to a different track
          if (newTrackId && newTrackId !== t.id) {
            return { ...t, clips: t.clips.filter((c) => c.id !== clipId) };
          }
          // Same track — update position
          return {
            ...t,
            clips: t.clips.map((c) =>
              c.id === clipId ? { ...c, startSec: Math.max(0, newStartSec) } : c,
            ),
          };
        }),
      );
      // If moving to a different track, add clip there
      if (newTrackId) {
        setTracks((prev) =>
          prev.map((t) => {
            if (t.id !== newTrackId) return t;
            const movedClip = tracks.flatMap((tt) => tt.clips).find((c) => c.id === clipId);
            if (!movedClip) return t;
            return {
              ...t,
              clips: [...t.clips, { ...movedClip, startSec: Math.max(0, newStartSec) }],
            };
          }),
        );
      }
      setIsDirty(true);
    },
    [tracks, pushUndo],
  );

  /* ─── Copy clip to clipboard ─── */
  const copyClip = useCallback(
    (clipId: string) => {
      const clip = tracks.flatMap((t) => t.clips).find((c) => c.id === clipId);
      if (clip) setClipboard(JSON.parse(JSON.stringify(clip)));
    },
    [tracks],
  );

  /* ─── Paste clip from clipboard ─── */
  const pasteClip = useCallback(() => {
    if (!clipboard) return;
    pushUndo();
    const newClip: Clip = {
      ...JSON.parse(JSON.stringify(clipboard)),
      id: `${clipboard.id}_paste_${Date.now()}`,
      startSec: currentTime,
    };
    setTracks((prev) =>
      prev.map((t) => {
        // Paste to the same kind of track
        if (
          t.kind === newClip.kind ||
          (t.group === "video" && (newClip.kind === "video" || newClip.kind === "overlay"))
        ) {
          return { ...t, clips: [...t.clips, newClip] };
        }
        return t;
      }),
    );
    setIsDirty(true);
  }, [clipboard, currentTime, pushUndo]);

  /* ─── Add media clip directly to timeline ─── */
  const addMediaClip = useCallback(
    (
      kind: ClipKind,
      label: string,
      startSec: number,
      trackId?: string,
      srcUrl?: string,
      durationSec?: number,
      mimeType?: string,
      thumbnailUrl?: string,
      naturalWidth?: number,
      naturalHeight?: number,
      fileSize?: number,
    ) => {
      pushUndo();
      const computedDuration = durationSec ?? 5;
      const computedWidth = `${Math.min(95, Math.max(10, Math.round((computedDuration / (totalDuration || 20)) * 100)))}%`;
      const newClip: Clip = {
        id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind,
        label,
        width: computedWidth,
        startSec,
        durationSec: computedDuration,
        effects: [],
        effectParams: {},
        keyframes: 0,
        keyframeData: [],
        transitionIn: null,
        locked: false,
        muted: false,
        volume: kind === "audio" ? 75 : 0,
        speed: 1,
        transform: defaultTransform(),
        adjustments: defaultAdjustments(),
        audio: defaultAudio(),
        text: defaultText(),
        blendMode: "normal",
        appliedFilter: null,
        filterIntensity: 80,
        chromaKey: defaultChromaKey(),
        ...(srcUrl != null ? { srcUrl } : {}),
        ...(mimeType != null ? { mimeType } : {}),
        ...(durationSec != null ? { mediaDuration: durationSec } : {}),
        ...(thumbnailUrl != null ? { thumbnailUrl } : {}),
        ...(naturalWidth != null ? { naturalWidth } : {}),
        ...(naturalHeight != null ? { naturalHeight } : {}),
        ...(fileSize != null ? { fileSize } : {}),
      };
      setTracks((prev) =>
        prev.map((t) => {
          const targetTrack = trackId
            ? t.id === trackId
            : t.kind === kind || (t.group === "video" && (kind === "video" || kind === "overlay"));
          if (!targetTrack) return t;
          return { ...t, clips: [...t.clips, newClip] };
        }),
      );
      setSelectedClipId(newClip.id);
      setIsDirty(true);
    },
    [pushUndo, totalDuration],
  );

  const replaceClipMedia = useCallback(
    (clipId: string, newLabel: string) => {
      pushUndo();
      setTracks((prev) =>
        prev.map((t) => ({
          ...t,
          clips: t.clips.map((c) => (c.id === clipId ? { ...c, label: newLabel } : c)),
        })),
      );
      setIsDirty(true);
    },
    [pushUndo],
  );

  /* ─── Safe area / guides ─── */

  const toggleSafeArea = useCallback(() => setShowSafeArea((s) => !s), []);
  const toggleGrid = useCallback(() => setShowGrid((s) => !s), []);
  const toggleRulers = useCallback(() => setShowRulers((s) => !s), []);

  /* ─── Markers ─── */

  const setClipNote = useCallback((clipId: string, note: string) => {
    setClipNotesState((prev) => ({ ...prev, [clipId]: note }));
  }, []);

  const setClipColor = useCallback((clipId: string, color: string) => {
    setClipColorsState((prev) => ({ ...prev, [clipId]: color }));
  }, []);

  const addMarker = useCallback((time: number, label: string) => {
    setMarkers((prev) => [...prev, { id: `m_${Date.now()}`, time, label, color: "#d4a053" }]);
  }, []);
  const removeMarker = useCallback((markerId: string) => {
    setMarkers((prev) => prev.filter((m) => m.id !== markerId));
  }, []);

  /* ─── Timeline ─── */

  const toggleSnapping = useCallback(() => setSnapping((s) => !s), []);
  const toggleTimelineFullscreen = useCallback(() => setTimelineFullscreen((s) => !s), []);
  const toggleGroupCollapse = useCallback((group: TrackGroup) => {
    setCollapsedGroups((prev) => ({ ...prev, [group]: !prev[group] }));
  }, []);

  /* ─── Undo / Redo — REAL IMPLEMENTATION ─── */

  const undo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      const snapshot = next.pop()!;
      setRedoStack((r) => [...r, JSON.parse(JSON.stringify(tracks))]);
      setTracks(snapshot);
      return next;
    });
  }, [tracks]);

  const redo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      const snapshot = next.pop()!;
      setUndoStack((u) => [...u, JSON.parse(JSON.stringify(tracks))]);
      setTracks(snapshot);
      return next;
    });
  }, [tracks]);

  /* ─── Getters ─── */

  const getSelectedClip = useCallback(() => {
    if (!selectedClipId) return null;
    for (const track of tracks) {
      const clip = track.clips.find((c) => c.id === selectedClipId);
      if (clip) return ensureClipDefaults(clip);
    }
    return null;
  }, [selectedClipId, tracks]);

  const getSelectedTrack = useCallback(() => {
    if (!selectedTrackId) return null;
    return tracks.find((t) => t.id === selectedTrackId) ?? null;
  }, [selectedTrackId, tracks]);

  /* ─── Value ─── */

  const value = useMemo<EditorState>(
    () => ({
      tracks,
      markers,
      selectedClipId,
      selectedTrackId,
      selectedClips,
      activePanel,
      clipToolbar,
      lastSaved,
      saveStatus,
      saveNow,
      playing,
      currentTime,
      totalDuration,
      zoom,
      projectName,
      ratio,
      timelineMode,
      snapping,
      timelineFullscreen,
      dragState,
      collapsedGroups,
      undoStack,
      redoStack,
      isDirty,
      showSafeArea,
      showGrid,
      showRulers,
      clipboard,
      bypassVisuals,
      setBypassVisuals,
      selectClip,
      toggleClipSelection,
      selectMultiple,
      setActivePanel,
      setPlaying,
      setCurrentTime,
      setZoom,
      setRatio,
      setProjectName,
      toggleTrackLock,
      toggleTrackVisibility,
      toggleTrackSolo,
      toggleTrackCollapse,
      addTrack,
      removeTrack,
      renameTrack,
      updateClip,
      updateClipTransform,
      updateClipAdjustments,
      updateClipAudio,
      updateClipText,
      updateClipChromaKey,
      updateClipMask,
      setClipVolume,
      setClipSpeed,
      toggleEffectOnClip,
      addEffectToClip,
      removeEffectFromClip,
      setAppliedFilter,
      updateEffectParams,
      setKeyframeData,
      setTransitionIn,
      copyAdjustments,
      pasteAdjustments,
      splitClipAtPlayhead,
      trimClipToPlayhead,
      duplicateClip,
      deleteClip,
      toggleClipLock,
      addStickerClip,
      applyTemplateToTimeline,
      moveClip,
      copyClip,
      pasteClip,
      addMediaClip,
      replaceClipMedia,
      toggleSafeArea,
      toggleGrid,
      toggleRulers,
      addMarker,
      removeMarker,
      clipNotes,
      clipColors,
      setClipNote,
      setClipColor,
      setTimelineMode,
      toggleSnapping,
      toggleTimelineFullscreen,
      setDragState,
      toggleGroupCollapse,
      undo,
      redo,
      projectId: projectIdRef.current,
      initProjectId: (id: string) => {
        projectIdRef.current = id;
      },
      getSelectedClip,
      getSelectedTrack,
    }),
    [
      tracks,
      markers,
      selectedClipId,
      selectedTrackId,
      selectedClips,
      activePanel,
      clipToolbar,
      lastSaved,
      saveStatus,
      projectName,
      ratio,
      clipboard,
      undoStack,
      redoStack,
      isDirty,
      showSafeArea,
      showGrid,
      showRulers,
      playing,
      currentTime,
      totalDuration,
      zoom,
      projectName,
      ratio,
      timelineMode,
      snapping,
      timelineFullscreen,
      dragState,
      collapsedGroups,
      undoStack,
      redoStack,
      isDirty,
      showSafeArea,
      showGrid,
      showRulers,
      selectClip,
      toggleClipSelection,
      selectMultiple,
      setActivePanel,
      setPlaying,
      setCurrentTime,
      setZoom,
      setRatio,
      setProjectName,
      toggleTrackLock,
      toggleTrackVisibility,
      toggleTrackSolo,
      toggleTrackCollapse,
      addTrack,
      removeTrack,
      renameTrack,
      updateClip,
      updateClipTransform,
      updateClipAdjustments,
      updateClipAudio,
      updateClipText,
      updateClipChromaKey,
      updateClipMask,
      setClipVolume,
      setClipSpeed,
      toggleEffectOnClip,
      addEffectToClip,
      removeEffectFromClip,
      setAppliedFilter,
      splitClipAtPlayhead,
      trimClipToPlayhead,
      duplicateClip,
      deleteClip,
      toggleClipLock,
      addStickerClip,
      applyTemplateToTimeline,
      replaceClipMedia,
      toggleSafeArea,
      toggleGrid,
      toggleRulers,
      addMarker,
      removeMarker,
      setTimelineMode,
      toggleSnapping,
      toggleTimelineFullscreen,
      saveNow,
      setDragState,
      toggleGroupCollapse,
      undo,
      redo,
      getSelectedClip,
      getSelectedTrack,
    ],
  );

  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
}

export function useEditor() {
  const ctx = useContext(EditorContext);
  if (!ctx) throw new Error("useEditor must be used inside <EditorProvider>");
  return ctx;
}

/* ─── Preview CSS helpers ─── */

const EFFECT_FILTER_MAP: Record<string, string> = {
  "Motion Blur": "blur(1.5px)",
  "Gaussian Blur": "blur(3px)",
  "Lens Blur": "blur(2px)",
  "Tilt Shift": "blur(1px)",
  "Dream Blur": "blur(2px) saturate(1.3)",
  "Film Grain": "contrast(1.1) saturate(0.9)",
  "Sepia Tone": "sepia(0.6)",
  Polaroid: "sepia(0.3) contrast(1.1) brightness(1.05)",
  Lomo: "sepia(0.4) contrast(1.2) saturate(1.3)",
  Blockbuster: "contrast(1.2) saturate(0.9) brightness(0.95)",
  "Teal & Orange": "sepia(0.2) hue-rotate(-10deg) saturate(1.4)",
  "Film Noir": "grayscale(1) contrast(1.3) brightness(0.9)",
  "Golden Hour": "sepia(0.3) saturate(1.4) brightness(1.05)",
  Dramatic: "contrast(1.4) brightness(0.9)",
  "Cold Tone": "hue-rotate(20deg) saturate(0.8) brightness(1.05)",
  "80s Neon": "saturate(1.6) hue-rotate(10deg)",
  "Classic B&W": "grayscale(1)",
  "High Contrast": "grayscale(1) contrast(1.5)",
  "Soft B&W": "grayscale(1) brightness(1.1)",
  "Color Offset": "hue-rotate(30deg) saturate(1.2)",
  "VHS Glitch": "saturate(1.3) contrast(1.1) hue-rotate(-5deg)",
  "Motion blur": "blur(1.5px)",
};

const FILTER_CSS_MAP: Record<string, string> = {
  Blockbuster: "sepia(0.15) contrast(1.2) saturate(0.85)",
  "Indie Film": "sepia(0.35) contrast(1.05) saturate(1.1)",
  Hollywood: "sepia(0.25) brightness(1.05) contrast(1.1)",
  Dramatic: "contrast(1.3) brightness(0.95) saturate(0.8)",
  "Soft Skin": "brightness(1.05) saturate(0.9) contrast(0.95)",
  "Studio Pro": "brightness(1.02) contrast(1.05) saturate(0.95)",
  Glamour: "brightness(1.08) saturate(1.1) contrast(0.95)",
  "Vivid Nature": "saturate(1.4) contrast(1.1) brightness(1.02)",
  "Golden Meadow": "sepia(0.15) saturate(1.3) brightness(1.05)",
  "Blue Hour": "hue-rotate(10deg) saturate(0.9) brightness(0.95)",
  "Warm Plate": "sepia(0.2) saturate(1.2) brightness(1.05)",
  Fresh: "saturate(1.3) brightness(1.05)",
  "60s": "sepia(0.5) contrast(1.05) saturate(1.1)",
  "70s": "sepia(0.4) contrast(1.1) saturate(1.2)",
  "80s": "saturate(1.4) hue-rotate(5deg) contrast(1.05)",
  "Kodak Gold": "sepia(0.25) saturate(1.2) contrast(1.05)",
  "Fuji Velvia": "saturate(1.5) contrast(1.1) hue-rotate(-5deg)",
  Portra: "sepia(0.15) saturate(0.95) brightness(1.02)",
  "Classic B&W": "grayscale(1)",
  "High Contrast": "grayscale(1) contrast(1.5)",
  "Soft B&W": "grayscale(1) brightness(1.1)",
  Moonlight: "hue-rotate(20deg) saturate(0.7) brightness(0.9)",
  "Neon Night": "saturate(1.5) hue-rotate(-10deg) brightness(0.95)",
  Wanderlust: "sepia(0.15) saturate(1.2) contrast(1.05)",
  Postcard: "saturate(1.3) brightness(1.05) hue-rotate(-5deg)",
  Lomo: "sepia(0.3) saturate(1.3) contrast(1.2)",
  "Cross Process": "hue-rotate(15deg) saturate(1.2) contrast(1.1)",
};

export function clipPreviewStyle(clip: Clip | null, bypass = false): React.CSSProperties {
  if (!clip || bypass) return {};
  const filters: string[] = [];
  const adj = clip.adjustments;

  // Adjustments → CSS
  if (adj.brightness !== 0) filters.push(`brightness(${1 + adj.brightness / 200})`);
  if (adj.exposure !== 0) filters.push(`brightness(${1 + adj.exposure / 100})`);
  if (adj.contrast !== 0) filters.push(`contrast(${1 + adj.contrast / 100})`);
  if (adj.saturation !== 0) filters.push(`saturate(${1 + adj.saturation / 100})`);
  if (adj.vibrance !== 0) filters.push(`saturate(${1 + adj.vibrance / 150})`);
  if (adj.temperature !== 0) filters.push(`hue-rotate(${adj.temperature * 0.3}deg)`);
  if (adj.sharpen !== 0) filters.push(`contrast(${1 + adj.sharpen / 400})`);
  if (adj.grain !== 0) filters.push(`contrast(${1 + adj.grain / 500})`);
  if (adj.fade !== 0) filters.push(`brightness(${1 + adj.fade / 200})`);
  if (adj.vignette !== 0) filters.push(`contrast(${1 + Math.abs(adj.vignette) / 200})`);
  if (adj.highlights !== 0) filters.push(`brightness(${1 + adj.highlights / 300})`);
  if (adj.shadows !== 0) filters.push(`brightness(${1 + adj.shadows / 300})`);
  if (adj.clarity !== 0) filters.push(`contrast(${1 + adj.clarity / 200})`);

  // Applied filter → CSS
  if (clip.appliedFilter) {
    const filterCSS = FILTER_CSS_MAP[clip.appliedFilter];
    if (filterCSS) filters.push(filterCSS);
  }

  // Transition at clip start → fade-in opacity effect
  if (clip.transitionIn) {
    const transType = clip.transitionIn.type;
    const transDur = clip.transitionIn.duration;
    if (transType === "fade" || transType === "crossfade" || transType === "dissolve") {
      // Fade: start transparent, reach full at end of transition
      // Note: this is a simplified preview — full rendering needs adjacent clip awareness
      filters.push(`brightness(1.05)`);
    } else if (transType === "blur_trans") {
      filters.push(`blur(${transDur * 2}px)`);
    } else if (transType === "flash") {
      filters.push(`brightness(1.8)`);
    }
    // Effects → CSS (stack all enabled effects with their parameters)
    for (const effectName of clip.effects) {
    // First try the registry (with parameters)
    const effectDef = getEffect(effectName);
    if (effectDef) {
      const params = clip.effectParams[effectName] ?? {};
      const css = renderEffectCSS(effectName, params);
      if (css) filters.push(css);
    } else {
      // Fallback to legacy EFFECT_FILTER_MAP
      const fxFilter = EFFECT_FILTER_MAP[effectName];
      if (fxFilter) filters.push(fxFilter);
    }
    }
  }
  // Transform
  const t = clip.transform;
  const transforms: string[] = [];
  if (t.scale !== 100) transforms.push(`scale(${t.scale / 100})`);
  if (t.rotation !== 0) transforms.push(`rotate(${t.rotation}deg)`);
  if (t.flipH) transforms.push("scaleX(-1)");
  if (t.flipV) transforms.push("scaleY(-1)");

  const style: React.CSSProperties = {};
  if (filters.length > 0) style.filter = filters.join(" ");
  if (transforms.length > 0) style.transform = transforms.join(" ");
  if (t.opacity !== 100) style.opacity = t.opacity / 100;

  return style;
}
