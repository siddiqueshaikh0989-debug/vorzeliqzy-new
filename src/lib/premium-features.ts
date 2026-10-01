import type { Tier } from "./entitlements";

/**
 * Which Vorzeliqzy capability sits at which tier.
 * Every row maps to something that exists or is being added to the app.
 */
export type FeatureRow = {
  name: string;
  detail: string;
  /** minimum tier required — "free" means available to everyone */
  tier: Tier;
};

export type FeatureCategory = {
  category: string;
  rows: FeatureRow[];
};

export const FEATURE_MATRIX: FeatureCategory[] = [
  // ── Core Editing ──────────────────────────────────────────────────────────
  {
    category: "Editing",
    rows: [
      { name: "Multi-track timeline", detail: "Video, text, sticker, PIP, FX and audio tracks", tier: "free" },
      { name: "Trim, split, crop, rotate", detail: "Core clip tools, trim gestures, split at playhead", tier: "free" },
      { name: "Keyframes & speed curves", detail: "Graph editor, auto velocity, freeze frame, reverse", tier: "free" },
      { name: "Motion graph editor", detail: "Bezier curve editor for position, scale, rotation, opacity", tier: "free" },
      { name: "Layer parenting & compound clips", detail: "Parent-child layers, group clips into compounds", tier: "free" },
      { name: "Auto editing assistant", detail: "AI analyzes timeline and suggests cuts, transitions, effects", tier: "free" },
      { name: "Batch editing", detail: "Apply one change across many clips", tier: "premium" },
      { name: "Cloud & tablet sync", detail: "Continue an edit on another device", tier: "premium_plus" },
    ],
  },
  // ── Audio ─────────────────────────────────────────────────────────────────
  {
    category: "Audio",
    rows: [
      { name: "Waveforms, fades, volume", detail: "Auto waveforms and fade in/out", tier: "free" },
      { name: "Noise reduction & voice enhance", detail: "Audio Lab clean-up tools, basic EQ", tier: "free" },
      { name: "Beat detection & sync", detail: "BPM detection, beat markers, beat-synced cuts", tier: "free" },
      { name: "Audio visualizer", detail: "Waveform, spectrum, beats, and meters display", tier: "free" },
      { name: "Voice recording & music library", detail: "Record voiceover, browse music and SFX", tier: "free" },
      { name: "Vocal isolation & advanced audio", detail: "Split voice and music, advanced processing", tier: "premium" },
      { name: "Studio voice & full pro audio", detail: "Highest-quality separation, full professional workspace", tier: "premium_plus" },
    ],
  },
  // ── AI ────────────────────────────────────────────────────────────────────
  {
    category: "AI",
    rows: [
      { name: "Auto captions", detail: "Speech to captions, styles and timing editor", tier: "free" },
      { name: "AI voices & voice changer", detail: "Free daily text-to-speech and 8 voice effects", tier: "free" },
      { name: "Basic background removal", detail: "Cut the subject out without a green screen", tier: "free" },
      { name: "Smart cut & silence detection", detail: "Scene detection, highlight detection, auto rough cut", tier: "free" },
      { name: "Basic auto reframe & enhancement", detail: "Reframe for different aspect ratios, basic AI boost", tier: "free" },
      { name: "Advanced AI editing plans", detail: "Full AI plans for larger projects with priority", tier: "premium" },
      { name: "Script to video & AI generation", detail: "Turn a script into an assembled edit, generate visuals", tier: "premium_plus" },
    ],
  },
  // ── Effects ───────────────────────────────────────────────────────────────
  {
    category: "Effects",
    rows: [
      { name: "130+ free effects library", detail: "Shake, Flash, Zoom, Blur, RGB, Glitch, Distortion, Light, Retro, Film, VHS, Particles, Atmosphere, Energy", tier: "free" },
      { name: "Masking & chroma key", detail: "Green screen, shape masks, feather, inversion", tier: "free" },
      { name: "21 IN + 21 OUT + 17 Combined animations", detail: "Full animation library with custom timing and easing", tier: "free" },
      { name: "20 motion presets", detail: "Smooth, cinematic, elastic, handheld, parallax", tier: "free" },
      { name: "Advanced VFX & particle effects", detail: "Larger library, advanced distortion and particles", tier: "premium" },
      { name: "Complete VFX stack system", detail: "Combine multiple effects with blend modes and keyframes", tier: "premium_plus" },
    ],
  },
  // ── Templates ─────────────────────────────────────────────────────────────
  {
    category: "Templates",
    rows: [
      { name: "Full template library", detail: "38 templates across 19 categories", tier: "free" },
      { name: "Auto cut smart templates", detail: "Templates that cut to your footage", tier: "premium" },
    ],
  },
  // ── Export ────────────────────────────────────────────────────────────────
  {
    category: "Export",
    rows: [
      { name: "720p & 1080p, no watermark", detail: "Never a forced watermark on any tier", tier: "free" },
      { name: "GIF export & share pipelines", detail: "TikTok, Reels, Shorts, WhatsApp", tier: "free" },
      { name: "2K export at 60fps", detail: "Sharper delivery for bigger screens", tier: "premium" },
      { name: "4K export & smart codec", detail: "Highest quality with codec auto-pick", tier: "premium_plus" },
    ],
  },
  // ── Creator tools ─────────────────────────────────────────────────────────
  {
    category: "Creator tools",
    rows: [
      { name: "Teleprompter camera", detail: "Read your script while recording", tier: "free" },
      { name: "Duet, split screen, reactions", detail: "Overlay layouts for response videos", tier: "free" },
      { name: "Multi-camera sync", detail: "Align every angle automatically", tier: "premium" },
    ],
  },
  // ── Cloud / workflow ──────────────────────────────────────────────────────
  {
    category: "Cloud / workflow",
    rows: [
      { name: "Local autosave & private media", detail: "Projects stay on your device", tier: "free" },
      { name: "Direct TikTok sync", detail: "Push finished edits straight out", tier: "premium" },
      { name: "Priority AI processing", detail: "Front of the queue for heavy AI jobs", tier: "premium_plus" },
    ],
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  NEW FLAGSHIP FEATURES — 16 categories
  // ══════════════════════════════════════════════════════════════════════════

  // 1. AI Editor
  {
    category: "AI Editor",
    rows: [
      { name: "Natural-language editing", detail: "Describe the edit you want in plain words", tier: "free" },
      { name: "Basic editing suggestions", detail: "AI suggests cuts, music, pacing", tier: "free" },
      { name: "Advanced editing plans", detail: "Full AI plans for larger projects", tier: "premium" },
      { name: "Full AI editing workflow", detail: "Priority processing, unlimited plans", tier: "premium_plus" },
    ],
  },
  // 2. Storyboard
  {
    category: "Storyboard",
    rows: [
      { name: "Visual scene cards", detail: "Organize footage into drag-and-drop scene cards", tier: "free" },
      { name: "Basic scene organization", detail: "Add, split, merge and replace scenes", tier: "free" },
      { name: "Advanced scene organization", detail: "Scene durations, audio status, timeline sync", tier: "premium" },
      { name: "AI-assisted story organization", detail: "AI arranges scenes for strongest narrative", tier: "premium_plus" },
    ],
  },
  // 3. AI B-Roll
  {
    category: "AI B-Roll",
    rows: [
      { name: "B-roll recommendations", detail: "AI identifies moments that need additional footage", tier: "free" },
      { name: "Expanded B-roll assistance", detail: "Suggested durations, reasons and visuals", tier: "premium" },
      { name: "Advanced AI B-roll generation", detail: "Generate and insert B-roll automatically", tier: "premium_plus" },
    ],
  },
  // 4. Creator Recording Studio
  {
    category: "Recording Studio",
    rows: [
      { name: "Camera & microphone recording", detail: "Record with timer, pause/resume, device selection", tier: "free" },
      { name: "Higher recording quality", detail: "Advanced controls and quality options", tier: "premium" },
      { name: "Advanced creator recording", detail: "Camera + screen, mic monitoring, pro workflow", tier: "premium_plus" },
    ],
  },
  // 5. Screen Recorder
  {
    category: "Screen Recording",
    rows: [
      { name: "Full screen & window capture", detail: "Record your screen with timer and controls", tier: "free" },
      { name: "Screen + camera & custom area", detail: "Camera bubble, movable overlay, mic monitoring", tier: "premium" },
    ],
  },
  // 6. AI Presentation Maker
  {
    category: "AI Presentations",
    rows: [
      { name: "Basic presentation creation", detail: "Turn topic, images and clips into a video", tier: "free" },
      { name: "Advanced layouts & voice tools", detail: "Professional sections, voiceover and transitions", tier: "premium" },
      { name: "Full AI presentation workflow", detail: "Title cards, captions, auto-arrange and export", tier: "premium_plus" },
    ],
  },
  // 7. Video Collaboration
  {
    category: "Collaboration",
    rows: [
      { name: "Project comments", detail: "Leave comments on specific timestamps", tier: "free" },
      { name: "Advanced collaboration", detail: "Invite collaborators, assign review status, share links", tier: "premium" },
      { name: "Advanced creator workflow", detail: "Review organization, resolve comments, status tracking", tier: "premium_plus" },
    ],
  },
  // 8. Review Mode
  {
    category: "Review Mode",
    rows: [
      { name: "Distraction-free video review", detail: "Play, pause, frame step, timeline, comments", tier: "free" },
      { name: "Advanced review tools", detail: "Markers, approve/request changes, timestamp comments", tier: "premium" },
    ],
  },
  // 9. Asset Library
  {
    category: "Asset Library",
    rows: [
      { name: "Organized media library", detail: "Videos, photos, audio, music, SFX in one place", tier: "free" },
      { name: "Advanced asset management", detail: "Search, filters, favorites, collections, recently used", tier: "premium" },
    ],
  },
  // 10. Brand Kit
  {
    category: "Brand Kit",
    rows: [
      { name: "Basic brand kit", detail: "Save logo, colors, fonts, intro and outro", tier: "free" },
      { name: "Multiple brand presets", detail: "Save several brand kits and switch between them", tier: "premium" },
      { name: "Advanced brand systems", detail: "Project-wide brand application, watermark and caption style", tier: "premium_plus" },
    ],
  },
  // 11. AI Content Pack
  {
    category: "AI Content Pack",
    rows: [
      { name: "Basic content suggestions", detail: "Title ideas and description drafts after export", tier: "free" },
      { name: "Expanded content package", detail: "Hashtags, thumbnail concepts, caption variations", tier: "premium" },
      { name: "Full AI content package", detail: "Short-form versions, complete social media package", tier: "premium_plus" },
    ],
  },
  // 12. Creator Dashboard (all free)
  {
    category: "Creator Dashboard",
    rows: [
      { name: "Recent & active projects", detail: "Dashboard shows all your work at a glance", tier: "free" },
      { name: "AI jobs & storage overview", detail: "Monitor processing jobs and device storage", tier: "free" },
      { name: "Quick create + templates", detail: "One-tap entry into any creation workflow", tier: "free" },
    ],
  },
  // 13. Quick Create (all free)
  {
    category: "Quick Create",
    rows: [
      { name: "+ Create universal button", detail: "New Video, AI Edit, AI Shorts, Record, Screen Record, Slideshow, AI Present, Audio, Template", tier: "free" },
      { name: "Smart project starter", detail: "Blank, Template, AI Edit, Import, Record — with aspect ratio, resolution, FPS", tier: "free" },
    ],
  },
  // 14. Creator Modes (all free)
  {
    category: "Creator Modes",
    rows: [
      { name: "Workspace modes", detail: "EDIT · SOCIAL · AI · AUDIO · RECORD · REVIEW — rearrange UI around workflow", tier: "free" },
    ],
  },
];
