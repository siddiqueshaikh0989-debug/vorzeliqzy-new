/**
 * Vorzeliqzy Advanced Engine Types
 * ────────────────────────────────
 * Extended type definitions for the keyframe, speed, color, audio,
 * and caption engine systems. These extend the base editor-types
 * without modifying them.
 */

/* ═══════════════════════════════════════════════════
   Pillar 1: Keyframe Engine & Spatial Motion
   ═══════════════════════════════════════════════════ */

/** Bézier control point with handle coordinates */
export interface BezierPoint {
  /** Anchor X (0-1 normalized time) */
  x: number;
  /** Anchor Y (0-1 normalized value) */
  y: number;
  /** Incoming handle X relative to anchor */
  handleInX: number;
  /** Incoming handle Y relative to anchor */
  handleInY: number;
  /** Outgoing handle X relative to anchor */
  handleOutX: number;
  /** Outgoing handle Y relative to anchor */
  handleOutY: number;
}

/** Extended keyframe with Bézier curve support */
export interface BezierKeyframe {
  id: string;
  /** Time relative to clip start (0-1) */
  time: number;
  /** Property name (x, y, scale, rotation, opacity, blur, volume, etc.) */
  property: string;
  /** Target value at this keyframe */
  value: number;
  /** Bézier easing handles (null = use ease preset) */
  bezier: BezierPoint | null;
  /** Preset easing fallback */
  ease: "linear" | "ease-in" | "ease-out" | "smooth" | "ease-in-out" | "spring" | "elastic" | "bounce" | "snap";
  /** Lock handle movement */
  locked: boolean;
}

/** Per-clip advanced keyframe data */
export interface ClipKeyframeData {
  /** All keyframes for this clip */
  keyframes: BezierKeyframe[];
  /** Currently selected keyframe ID (for editor UI) */
  selectedId: string | null;
  /** Visible property tracks in the graph editor */
  visibleProperties: string[];
}

/* ═══════════════════════════════════════════════════
   Pillar 1: Speed Ramping & Curve Editor
   ═══════════════════════════════════════════════════ */

/** A single point on a speed curve */
export interface SpeedPoint {
  id: string;
  /** Normalized time position (0-1) */
  time: number;
  /** Speed multiplier at this point (0.1 - 100) */
  speed: number;
  /** Bézier handles for smooth speed transitions */
  handleInX: number;
  handleInY: number;
  handleOutX: number;
  handleOutY: number;
}

/** Speed curve configuration for a clip */
export interface SpeedCurve {
  enabled: boolean;
  /** Points defining the speed curve */
  points: SpeedPoint[];
  /** Pitch correction when changing speed */
  pitchCorrection: boolean;
  /** Frame interpolation method */
  interpolation: "none" | "frame-blend" | "optical-flow";
}

/** Predefined speed ramp presets */
export interface SpeedRampPreset {
  id: string;
  label: string;
  description: string;
  /** Icon name from lucide */
  icon: string;
  /** Pre-configured speed curve points */
  points: Omit<SpeedPoint, "id">[];
  tier: "free" | "premium" | "premium_plus";
}

/* ═══════════════════════════════════════════════════
   Pillar 1: Color Grading & Spatial Pipeline
   ═══════════════════════════════════════════════════ */

/** 3D LUT data structure (parsed from .cube format) */
export interface LUT3D {
  id: string;
  name: string;
  /** Title from .cube file */
  title: string;
  /** LUT domain min/max */
  domainMin: [number, number, number];
  domainMax: [number, number, number];
  /** 3D lookup table: [R][G][B] → [R', G', B'] (0-1 floats) */
  table: Float32Array[];
  /** LUT grid size (typically 17, 33, or 65) */
  size: number;
}

/** Lift / Gamma / Gain color grading controls */
export interface ColorWheels {
  /** Shadow area (0-1 each channel) */
  lift: { r: number; g: number; b: number; luminance: number };
  /** Midtone area */
  gamma: { r: number; g: number; b: number; luminance: number };
  /** Highlight area */
  gain: { r: number; g: number; b: number; luminance: number };
  /** Global offset */
  offset: { r: number; g: number; b: number; luminance: number };
}

/** HSL Secondary adjustment */
export interface HSLSecondary {
  /** Hue range to target (0-360) */
  hueCenter: number;
  hueRange: number;
  /** Saturation range */
  satMin: number;
  satMax: number;
  /** Luminance range */
  lumMin: number;
  lumMax: number;
  /** Adjustments to apply to matched pixels */
  hueShift: number;
  saturation: number;
  luminance: number;
}

/** Complete color grading state for a clip */
export interface ColorGradingState {
  /** Applied LUT */
  lutId: string | null;
  /** LUT intensity (0-1) */
  lutIntensity: number;
  /** Lift/Gamma/Gain wheels */
  colorWheels: ColorWheels;
  /** HSL Secondary adjustments (array for multiple) */
  hslSecondaries: HSLSecondary[];
  /** Chromatic aberration amount (0-100) */
  chromaticAberration: number;
  /** Film grain simulation (0-100) */
  filmGrain: number;
  /** Color temperature (-100 to 100, warm to cool) */
  temperature: number;
  /** Color tint (-100 to 100, green to magenta) */
  tint: number;
}

/* ═══════════════════════════════════════════════════
   Pillar 2: Dynamic Kinetic Captions
   ═══════════════════════════════════════════════════ */

/** Individual word timing data from STT */
export interface CaptionWord {
  id: string;
  text: string;
  startMs: number;
  endMs: number;
  confidence: number;
}

/** A single caption segment */
export interface CaptionSegment {
  id: string;
  text: string;
  startMs: number;
  endMs: number;
  /** Word-level timing for kinetic animation */
  words: CaptionWord[];
  /** Style override */
  style?: CaptionStyle;
}

/** Caption visual style */
export interface CaptionStyle {
  fontFamily: string;
  fontSize: number;
  fontWeight: string;
  color: string;
  strokeColor: string;
  strokeWidth: number;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  backgroundColor: string | null;
  backgroundPadding: number;
  backgroundRadius: number;
  alignment: "left" | "center" | "right";
  letterSpacing: number;
  wordSpacing: number;
  position: { x: number; y: number };
}

/** Caption animation type */
export type CaptionAnimation =
  | "none"
  | "word-highlight"
  | "typewriter"
  | "bounce"
  | "pop"
  | "slide-up"
  | "fade-scale"
  | "karaoke"
  | "glitch"
  | "neon-glow"
  | "wave"
  | "spin-in";

/** Complete caption track data */
export interface CaptionTrack {
  id: string;
  label: string;
  segments: CaptionSegment[];
  defaultStyle: CaptionStyle;
  animation: CaptionAnimation;
  /** Language code (en, es, fr, etc.) */
  language: string;
  /** Whether this was auto-generated */
  isAutoGenerated: boolean;
}

/* ═══════════════════════════════════════════════════
   Pillar 2: Text-Based Video Editing
   ═══════════════════════════════════════════════════ */

/** Transcript segment linked to timeline */
export interface TranscriptSegment {
  id: string;
  text: string;
  startMs: number;
  endMs: number;
  /** Whether this segment is marked for deletion */
  isDeleted: boolean;
  /** Associated clip IDs affected by this segment */
  clipIds: string[];
  /** Confidence from STT */
  confidence: number;
}

/** Silent gap detection result */
export interface SilentGap {
  id: string;
  startMs: number;
  endMs: number;
  /** Duration in milliseconds */
  durationMs: number;
  /** Whether this gap is selected for removal */
  isSelected: boolean;
}

/* ═══════════════════════════════════════════════════
   Pillar 2: Background Matting & Keying
   ═══════════════════════════════════════════════════ */

/** ML-based background removal config */
export interface BackgroundMattingConfig {
  enabled: boolean;
  /** Method: green-screen keying or ML segmentation */
  method: "chroma-key" | "ml-portrait" | "ml-general";
  /** Edge feathering (0-50 px) */
  edgeFeather: number;
  /** Background replacement type */
  replaceWith: "transparent" | "color" | "image" | "video" | "blur";
  /** Replacement color/image/video URL */
  replacementValue: string;
  /** Blur amount for background replacement */
  blurAmount: number;
  /** Invert mask */
  invert: boolean;
  /** Confidence threshold for ML segmentation */
  threshold: number;
}

/* ═══════════════════════════════════════════════════
   Pillar 2: Beat-Sync & Auto-Fit
   ═══════════════════════════════════════════════════ */

/** Detected audio beat */
export interface DetectedBeat {
  id: string;
  /** Time in seconds */
  time: number;
  /** Beat strength (0-1) */
  strength: number;
  /** Whether this is a downbeat */
  isDownbeat: boolean;
  /** BPM at this point (for variable-BPM tracks) */
  localBpm: number;
}

/** Beat analysis result */
export interface BeatAnalysis {
  /** Overall BPM */
  bpm: number;
  /** Confidence (0-1) */
  confidence: number;
  /** Detected beats */
  beats: DetectedBeat[];
  /** Whether the track has consistent tempo */
  isConsistent: boolean;
  /** Detected time signature */
  timeSignature: string;
}

/** Beat sync configuration */
export interface BeatSyncConfig {
  enabled: boolean;
  /** Snap clip transitions to beats */
  snapTransitions: boolean;
  /** Snap effect changes to beats */
  snapEffects: boolean;
  /** Snap text animations to beats */
  snapText: boolean;
  /** Auto-edit timing to match beats */
  autoEdit: boolean;
  /** Beat strength threshold for auto-edit */
  threshold: number;
}

/* ═══════════════════════════════════════════════════
   Pillar 2: AI Smart Reframe & Subject Tracking
   ═══════════════════════════════════════════════════ */

/** Tracked subject bounding box */
export interface SubjectTrack {
  id: string;
  /** Label (person, face, object, etc.) */
  label: string;
  /** Bounding boxes per frame: { frameIndex: { x, y, w, h } } */
  keyframes: Record<number, { x: number; y: number; w: number; h: number }>;
  /** Confidence per frame */
  confidence: Record<number, number>;
  /** Track color for visualization */
  color: string;
}

/** Smart reframe configuration */
export interface SmartReframeConfig {
  enabled: boolean;
  /** Target aspect ratio */
  targetRatio: "9:16" | "16:9" | "1:1" | "4:5" | "3:4";
  /** Tracking mode */
  trackingMode: "center" | "follow-subject" | "smart-crop";
  /** Smoothing amount (0-1) */
  smoothing: number;
  /** Subject tracks */
  tracks: SubjectTrack[];
  /** Pan speed limit */
  panSpeedLimit: number;
  /** Zoom speed limit */
  zoomSpeedLimit: number;
}

/* ═══════════════════════════════════════════════════
   Pillar 3: Multi-Track Audio Sub-Mix
   ═══════════════════════════════════════════════════ */

/** Per-track audio mix state */
export interface TrackAudioMix {
  trackId: string;
  /** Gain in dB (-60 to +12) */
  gain: number;
  /** Pan (-1 left to +1 right) */
  pan: number;
  /** Parametric EQ bands */
  eqBands: EQBand[];
  /** Compression settings */
  compression: CompressionConfig;
  /** Muted */
  muted: boolean;
  /** Solo */
  solo: boolean;
  /** Automation points for volume */
  volumeAutomation: VolumePoint[];
}

/** Parametric EQ band */
export interface EQBand {
  id: string;
  /** Filter type */
  type: "low-shelf" | "peaking" | "high-shelf" | "low-pass" | "high-pass";
  /** Center frequency in Hz */
  frequency: number;
  /** Gain in dB (-24 to +24) */
  gain: number;
  /** Q factor (0.1 to 30) */
  q: number;
  /** Whether band is enabled */
  enabled: boolean;
}

/** Compression config */
export interface CompressionConfig {
  enabled: boolean;
  threshold: number; // dB (-60 to 0)
  ratio: number; // (1:1 to 20:1)
  attack: number; // ms (0.1 to 100)
  release: number; // ms (10 to 1000)
  knee: number; // dB (0 to 40)
  makeupGain: number; // dB (0 to 24)
}

/** Volume automation point */
export interface VolumePoint {
  id: string;
  timeMs: number;
  value: number; // dB
  ease: "linear" | "ease-in" | "ease-out" | "smooth";
}

/* ═══════════════════════════════════════════════════
   Pillar 3: Batch Multi-Ratio Export
   ═══════════════════════════════════════════════════ */

/** Export preset for a specific platform */
export interface ExportPreset {
  id: string;
  label: string;
  /** Target platform */
  platform: "tiktok" | "instagram-reels" | "instagram-feed" | "youtube" | "youtube-shorts" | "twitter" | "custom";
  /** Aspect ratio */
  ratio: "9:16" | "16:9" | "1:1" | "4:5" | "3:4";
  /** Resolution */
  width: number;
  height: number;
  /** Frame rate */
  fps: number;
  /** Bitrate in Mbps */
  bitrate: number;
  /** Audio bitrate in kbps */
  audioBitrate: number;
  /** Codec */
  codec: "h264" | "h265" | "vp9" | "av1";
}

/** Batch export job state */
export interface BatchExportJob {
  id: string;
  presetId: string;
  preset: ExportPreset;
  status: "queued" | "rendering" | "done" | "error";
  progress: number; // 0-100
  outputPath?: string;
  error?: string;
  /** File size in bytes when done */
  fileSize?: number;
}

/* ═══════════════════════════════════════════════════
   Pillar 3: Hybrid Render Architecture
   ═══════════════════════════════════════════════════ */

/** Render pipeline configuration */
export interface RenderPipeline {
  /** Client-side preview quality */
  previewQuality: "low" | "medium" | "high";
  /** Whether to use WebGL for preview */
  useWebGL: boolean;
  /** WASM FFmpeg availability */
  ffmpegAvailable: boolean;
  /** Cloud render endpoint */
  cloudEndpoint: string | null;
  /** Whether cloud rendering is enabled */
  cloudEnabled: boolean;
  /** Max concurrent render jobs */
  maxConcurrentJobs: number;
}

/* ═══════════════════════════════════════════════════
   Extended Project Metadata
   ═══════════════════════════════════════════════════ */

/** Extended project metadata */
export interface ProjectMetadata {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  /** Project duration in seconds */
  duration: number;
  /** Canvas dimensions */
  canvasWidth: number;
  canvasHeight: number;
  /** Frame rate */
  fps: number;
  /** Aspect ratio */
  ratio: "9:16" | "16:9" | "1:1" | "4:5" | "3:4";
  /** Render pipeline config */
  renderPipeline: RenderPipeline;
  /** Color grading state (project-wide) */
  colorGrading: ColorGradingState;
  /** Beat sync config */
  beatSync: BeatSyncConfig;
  /** Smart reframe config */
  smartReframe: SmartReframeConfig;
  /** Audio mix state per track */
  audioMixes: TrackAudioMix[];
  /** Caption tracks */
  captionTracks: CaptionTrack[];
  /** Export presets */
  exportPresets: ExportPreset[];
  /** Version for migration */
  version: number;
}
