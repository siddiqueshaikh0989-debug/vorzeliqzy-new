/**
 * Vorzeliqzy Editor Types
 * ───────────────────────
 * Centralized type definitions for the entire editor system.
 * Imported by EditorContext, Timeline, ProjectEditor, and all tool panels.
 */

/* ─── Clip & Track Types ─── */

export type ClipKind = "video" | "audio" | "text" | "overlay" | "sticker";

export type TimelineMode = "easy" | "pro";

export interface Marker {
  id: string;
  time: number;
  label: string;
  color: string;
}

export interface ClipTransform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  flipH: boolean;
  flipV: boolean;
  anchorX: number;
  anchorY: number;
}

export interface ClipAdjustments {
  brightness: number;
  exposure: number;
  contrast: number;
  highlights: number;
  shadows: number;
  whites: number;
  blacks: number;
  saturation: number;
  vibrance: number;
  temperature: number;
  tint: number;
  fade: number;
  sharpen: number;
  clarity: number;
  vignette: number;
  grain: number;
}

export interface ClipAudio {
  fadeIn: number;
  fadeOut: number;
  pitch: number;
  eqBass: number;
  eqLowMid: number;
  eqMid: number;
  eqHighMid: number;
  eqTreble: number;
  normalize: boolean;
  limiter: boolean;
}

export interface ClipText {
  fontFamily: string;
  fontSize: number;
  fontWeight: string;
  color: string;
  stroke: number;
  strokeColor: string;
  shadow: number;
  alignment: string;
  lineHeight: number;
  letterSpacing: number;
  animation: string;
}

export interface ClipKeyframe {
  id: string;
  time: number; // relative to clip start (0-1)
  property: string; // transform prop name or "volume" etc.
  value: number;
  ease:
    | "linear"
    | "ease-in"
    | "ease-out"
    | "ease-in-out"
    | "smooth"
    | "spring"
    | "bounce"
    | "elastic"
    | "snap";
}

export interface ClipTransition {
  type: string; // transition ID from effect-registry
  duration: number; // seconds
  params: Record<string, number>;
}

export interface ClipMask {
  shape: "rectangle" | "ellipse" | "linear" | "mirror";
  x: number; // 0-100 percentage
  y: number; // 0-100 percentage
  width: number; // 0-100 percentage
  height: number; // 0-100 percentage
  rotation: number; // degrees
  feather: number; // 0-50 pixels
  opacity: number; // 0-100 percentage
  inverted: boolean;
}

export interface Clip {
  id: string;
  kind: ClipKind;
  label: string;
  width: string;
  startSec: number;
  durationSec: number;
  effects: string[];
  /** Per-effect parameter values: { effectId: { paramId: value } } */
  effectParams: Record<string, Record<string, number | boolean | string>>;
  keyframes: number;
  /** Actual keyframe data for animation */
  keyframeData: ClipKeyframe[];
  locked: boolean;
  muted: boolean;
  volume: number;
  speed: number;
  color?: string;
  collapsed?: boolean;
  // Connected editing state
  transform: ClipTransform;
  adjustments: ClipAdjustments;
  audio: ClipAudio;
  text: ClipText;
  blendMode: string;
  appliedFilter: string | null;
  filterIntensity: number;
  chromaKey: { enabled: boolean; color: string; tolerance: number; feather: number };
  /** Clip mask */
  mask?: ClipMask | null;
  /** Transition at the start of this clip */
  transitionIn: ClipTransition | null;
  /** Real media source — blob URL or data URL */
  srcUrl?: string;
  /** Original file MIME type */
  mimeType?: string;
  /** Actual media duration in seconds (from file metadata) */
  mediaDuration?: number;
  /** Natural width in pixels */
  naturalWidth?: number;
  /** Natural height in pixels */
  naturalHeight?: number;
  /** Thumbnail blob URL for visual media */
  thumbnailUrl?: string;
  /** Original file size in bytes */
  fileSize?: number;
}

export interface Track {
  id: string;
  kind: ClipKind;
  label: string;
  color: string;
  clips: Clip[];
  locked: boolean;
  visible: boolean;
  solo?: boolean;
  collapsed?: boolean;
  group: TrackGroup;
  colorLabel?: string;
}

export type TrackGroup = "video" | "text" | "audio";

/* ─── Tool Panel Types ─── */

export type ToolPanel =
  | "media"
  | "edit"
  | "audio"
  | "text"
  | "effects"
  | "adjust"
  | "ai"
  | "transitions"
  | "overlay"
  | "templates"
  | "speed"
  | "filters"
  | "mask"
  | "transform"
  | "curves"
  | "stickers"
  | "cutout"
  | "export"
  | "text-editor"
  | "audio-controls"
  | "project-manager"
  | "media-bin"
  | "chroma-key"
  | "background"
  | "motion-tracking"
  | "keyframe-editor"
  | "animation"
  | "captions"
  | "audio-mixer"
  | "music-library"
  | "voice-recorder"
  | "overlay-tool"
  | "blend-modes"
  | "presets"
  | "shortcuts"
  | "performance"
  | "drawing"
  | "image-edit"
  | "video-enhance"
  | "stabilize"
  | "compositing"
  | "adj-layer"
  | "frame-border"
  | "beat-workflow"
  | "quick-create"
  | "storyboard"
  | "teleprompter"
  | "collage"
  | "cloud-sync"
  | "asset-library"
  | "smart-cut"
  | "vfx-stack"
  | "motion-graph"
  | "motion-presets"
  | "auto-edit"
  | "audio-viz"
  | "layer-parenting"
  | "compound-clips"
  | "before-after"
  | "marketplace"
  | "quick-edit"
  | "multicam"
  | "photo-motion"
  | "font-manager"
  | "aspect-converter"
  | "thumbnail-maker"
  | "subtitle-translator"
  | "project-backup"
  | "ai-director"
  | "ai-long-to-short"
  | "ai-podcast"
  | "ai-generative"
  | "collaborative"
  | "text-3d"
  | "advanced-particles"
  | "creation-hub"
  | "ai-creation"
  | "premium-creation"
  | "premium-plus-creation"
  | "motion-graphics"
  | "video-scopes"
  | "edit-check"
  | "publishing-assistant"
  | "workspace-customizer"
  | "adv-motion-graphics"
  | "adv-title-designer"
  | "video-restoration"
  | "media-quality"
  | "ai-edit-critique"
  | "ai-creative-director"
  | "ai-creator-assistant"
  | "team-workspaces"
  | "timeline-comments"
  | "review-mode"
  | "ai-search-tools"
  | "premium-intelligence"
  | "creative-intelligence"
  | "creative-workspace"
  | "photo-studio"
  | "brand-kit"
  | "ai-production-center"
  | "ai-content-factory"
  | "ai-rough-cut"
  | "ai-broll-director"
  | "ai-mix-engineer"
  | "ai-command-center"
  | "ai-style-profiles"
  | "gaming-creator"
  | "documentary-mode"
  | "ab-versions"
  | "universal-search"
  | "quality-control"
  | "voice-changer"
  | "photo-batch"
  | "ai-score-director"
  | "ai-sound-designer"
  | "ai-repair-queue"
  | "effects-preview"
  | "batch-processing"
  | "editing-macros"
  | "version-compare"
  | "ai-test-dashboard"
  // Engine UI (Pillar 1-3)
  | "bezier-keyframe-editor"
  | "speed-curve-editor"
  | "kinetic-captions"
  // Animate / Motion Studio
  | "animate-motion-studio"
  | "motion-path"
  | "virtual-camera"
  // Anime & Cartoon Studio
  | "anime-studio"
  | null;

export type ClipToolbar = "video-tools" | "audio-tools" | "text-tools" | null;

/* ─── Drag & Drop ─── */

export interface DragState {
  clipId: string;
  sourceTrackId: string;
  offsetX: number;
  offsetY: number;
  x: number;
  y: number;
}

/* ─── Feature Registry ─── */

export interface FeatureDefinition {
  id: string;
  panelId: ToolPanel;
  label: string;
  subtitle: string;
  entitlement: "free" | "premium" | "premium_plus";
  category: "edit" | "ai" | "audio" | "text" | "studio" | "more" | "pro" | "creation" | "workflow";
}

/* ─── Editor State Interface ─── */

export interface EditorState {
  tracks: Track[];
  markers: Marker[];
  selectedClipId: string | null;
  selectedTrackId: string | null;
  activePanel: ToolPanel;
  clipToolbar: ClipToolbar;
  playing: boolean;
  currentTime: number;
  totalDuration: number;
  zoom: number;
  projectName: string;
  ratio: "9:16" | "16:9" | "1:1";
  timelineMode: TimelineMode;
  snapping: boolean;
  timelineFullscreen: boolean;
  dragState: DragState | null;
  collapsedGroups: Record<TrackGroup, boolean>;
  selectedClips: string[];
  undoStack: Track[][];
  redoStack: Track[][];
  isDirty: boolean;
  lastSaved: Date | null;
  saveStatus: "idle" | "saving" | "saved" | "error";
  projectId: string | null;
  /** Manual save: flushes pending changes to the project store immediately. */
  saveNow: () => void;
  initProjectId: (id: string) => void;

  // Selection
  selectClip: (clipId: string | null, trackId: string | null) => void;
  toggleClipSelection: (clipId: string) => void;
  selectMultiple: (clipIds: string[]) => void;
  setActivePanel: (panel: ToolPanel) => void;
  setPlaying: (playing: boolean) => void;
  setCurrentTime: (time: number) => void;
  setZoom: (zoom: number) => void;
  setRatio: (ratio: "9:16" | "16:9" | "1:1") => void;
  setProjectName: (name: string) => void;

  // Track operations
  toggleTrackLock: (trackId: string) => void;
  toggleTrackVisibility: (trackId: string) => void;
  toggleTrackSolo: (trackId: string) => void;
  toggleTrackCollapse: (trackId: string) => void;
  addTrack: (kind: ClipKind, label: string) => void;
  removeTrack: (trackId: string) => void;
  renameTrack: (trackId: string, label: string) => void;

  // Clip mutations
  updateClip: (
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
  ) => void;
  updateClipTransform: (clipId: string, updates: Partial<ClipTransform>) => void;
  updateClipAdjustments: (clipId: string, updates: Partial<ClipAdjustments>) => void;
  updateClipAudio: (clipId: string, updates: Partial<ClipAudio>) => void;
  updateClipText: (clipId: string, updates: Partial<ClipText>) => void;
  updateClipChromaKey: (clipId: string, updates: Partial<Clip["chromaKey"]>) => void;
  updateClipMask: (clipId: string, mask: ClipMask | null) => void;
  setClipVolume: (clipId: string, volume: number) => void;
  setClipSpeed: (clipId: string, speed: number) => void;
  toggleEffectOnClip: (clipId: string, effectName: string) => void;
  addEffectToClip: (clipId: string, effectName: string) => void;
  removeEffectFromClip: (clipId: string, effectName: string) => void;
  setAppliedFilter: (clipId: string, filterName: string | null) => void;
  updateEffectParams: (
    clipId: string,
    effectId: string,
    params: Record<string, number | boolean | string>,
  ) => void;
  setKeyframeData: (clipId: string, keyframes: ClipKeyframe[]) => void;
  setTransitionIn: (clipId: string, transition: ClipTransition | null) => void;
  copyAdjustments: (clipId: string) => void;
  pasteAdjustments: (clipId: string) => void;

  // Clip operations
  splitClipAtPlayhead: (clipId: string) => void;
  trimClipToPlayhead: (clipId: string) => void;
  duplicateClip: (clipId: string) => void;
  deleteClip: (clipId: string) => void;
  toggleClipLock: (clipId: string) => void;
  addStickerClip: (label: string) => void;
  applyTemplateToTimeline: (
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
  ) => void;

  // Markers
  addMarker: (time: number, label: string) => void;
  removeMarker: (markerId: string) => void;

  // Timeline
  setTimelineMode: (mode: TimelineMode) => void;
  toggleSnapping: () => void;
  toggleTimelineFullscreen: () => void;
  setDragState: (state: DragState | null) => void;
  toggleGroupCollapse: (group: TrackGroup) => void;

  // Clip replacement
  replaceClipMedia: (clipId: string, newLabel: string) => void;

  // Safe area / guides
  showSafeArea: boolean;
  showGrid: boolean;
  showRulers: boolean;
  toggleSafeArea: () => void;
  toggleGrid: () => void;
  toggleRulers: () => void;

  // Clip metadata
  clipNotes: Record<string, string>;
  clipColors: Record<string, string>;
  setClipNote: (clipId: string, note: string) => void;
  setClipColor: (clipId: string, color: string) => void;

  // History
  undo: () => void;
  redo: () => void;

  // Getters
  getSelectedClip: () => Clip | null;
  getSelectedTrack: () => Track | null;

  // Clip movement
  moveClip: (clipId: string, newStartSec: number, newTrackId?: string) => void;

  // Clipboard
  clipboard: Clip | null;
  copyClip: (clipId: string) => void;
  pasteClip: () => void;
  bypassVisuals: boolean;
  setBypassVisuals: (b: boolean) => void;

  // Media import
  addMediaClip: (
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
  ) => void;
}
