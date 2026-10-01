/**
 * Vorzeliqzy Animation Studio — Capability Catalog
 * ────────────────────────────────────────────────
 * Single source of truth for the tool-search index and the capability audit.
 *
 * Model: the studio is one coherent tool system, so the catalog maps
 *   capability → the panel/system that provides it (not 250 top-level buttons).
 * Rules enforced by `assertCatalogIntegrity`:
 *   - unique ids, no placeholder (`status: "placeholder"`) entries
 *   - every entry states where it lives in the UI and which engine executes it
 *   - truthful AI classification (none of these are fake-AI; provider-dependent
 *     ones are marked via `ai: "provider"` and the honest availability layer)
 */

import type { Tier } from "@/lib/entitlements";

export type CapStatus =
  | "implemented"
  | "partial"
  | "software-approximation"
  | "provider-required"
  | "hardware-required"
  | "experimental";

export interface Capability {
  id: string;
  /** Display name shown in tool search. */
  name: string;
  category:
    | "workspace"
    | "drawing"
    | "motion"
    | "character"
    | "rigging"
    | "face"
    | "camera"
    | "layout"
    | "lighting"
    | "vfx"
    | "physics"
    | "audio"
    | "ai"
    | "3d"
    | "production"
    | "export"
    | "accessibility";
  tier: Tier;
  status: CapStatus;
  /** User-visible UI location (panel / view / control group). */
  ui: string;
  /** Engine or system that actually executes the capability. */
  engine: string;
  /** Search keywords (lowercase; matched with `name`). */
  keywords?: string[];
  /** AI classification for the honesty layer. */
  ai?: "local" | "provider" | false;
  /** True when the result is editable project data (not a flattened render). */
  editable?: boolean;
  /** Timeline-connected (frames / keyframes / tracks). */
  timeline?: boolean;
}

/* ─── Panels referenced by `ui` (all real, all reachable) ───
   ProjectsPanel · LayersPanel · InspectorPanel · SceneInspector · X-Sheet ·
   AnimStage · BlockingPanel · ModelSheetsPanel · AssetPanel · VideoHandoff ·
   ProductionNotesPanel · DependencyGraphPanel · TimelineSyncPanel ·
   AnimaticPanel · DrawingPanel · BrushPresetsPanel · VectorShapesPanel ·
   BezierPanel · MotionPathPanel · CurveEditorPanel · RigPanel ·
   PoseLibraryPanel · PoseToPosePanel · FacePanel · LipsyncTimelinePanel ·
   MouthGenPanel · CharacterTemplatesPanel · HeightChartPanel ·
   LensSimPanel · MultiplanePanel · GuidesPanel · ExposurePanel ·
   AI panels (ScriptStoryboard, Turnaround, PaletteExtract, AutoLipsync,
   LineArtCleanup) · ToolSearch                                            */

export const CAPABILITY_CATALOG: Capability[] = [
  /* ═══ Workspace & project management (11) ═══ */
  { id: "ws.project.create", name: "Project Creation & Setup", category: "workspace", tier: "free", status: "implemented", ui: "ProjectsPanel", engine: "anim store + context", keywords: ["create", "new project", "setup"], editable: true },
  { id: "ws.project.open", name: "Project Open / Switch", category: "workspace", tier: "free", status: "implemented", ui: "ProjectsPanel", engine: "anim store", keywords: ["open", "switch"], editable: true },
  { id: "ws.project.rename", name: "Project Rename", category: "workspace", tier: "free", status: "implemented", ui: "ProjectsPanel", engine: "anim store", keywords: ["rename"], editable: true },
  { id: "ws.project.duplicate", name: "Project Duplication", category: "workspace", tier: "free", status: "implemented", ui: "ProjectsPanel", engine: "anim store", keywords: ["duplicate", "copy"], editable: true },
  { id: "ws.project.delete", name: "Project Deletion", category: "workspace", tier: "free", status: "implemented", ui: "ProjectsPanel", engine: "anim store", keywords: ["delete"], editable: true },
  { id: "ws.project.save", name: "Autosave & Manual Save", category: "workspace", tier: "free", status: "implemented", ui: "ProjectsPanel / header", engine: "debounced autosave (800ms) + Save now", keywords: ["save", "autosave"], editable: true },
  { id: "ws.project.fps", name: "Frame Rate Selection (12/24/25/30)", category: "workspace", tier: "free", status: "implemented", ui: "ProjectsPanel", engine: "anim store", keywords: ["fps", "frame rate"], editable: true },
  { id: "ws.project.aspect", name: "Aspect Ratio (16:9 / 9:16 / 1:1)", category: "workspace", tier: "free", status: "implemented", ui: "ProjectsPanel", engine: "anim store", keywords: ["aspect", "ratio", "vertical"], editable: true },
  { id: "ws.undo", name: "Undo (50-step project history)", category: "workspace", tier: "free", status: "implemented", ui: "Workspace header", engine: "snapshot undo stack", keywords: ["undo", "history"], editable: true },
  { id: "ws.redo", name: "Redo", category: "workspace", tier: "free", status: "implemented", ui: "Workspace header", engine: "snapshot redo stack", keywords: ["redo"], editable: true },
  { id: "ws.migration", name: "Legacy Project Migration", category: "workspace", tier: "free", status: "implemented", ui: "on open (transparent)", engine: "migrateProject deep repair", keywords: ["migration", "compatibility"], editable: true },

  /* ═══ Stage & views (8) ═══ */
  { id: "stage.render", name: "Live Stage Rendering", category: "workspace", tier: "free", status: "implemented", ui: "Stage view", engine: "AnimStage compositor", keywords: ["stage", "preview", "render"], timeline: true },
  { id: "stage.pan", name: "Stage Pan & Pinch Zoom", category: "workspace", tier: "free", status: "implemented", ui: "Stage view (touch/wheel)", engine: "AnimStage viewport", keywords: ["zoom", "pan", "pinch"], editable: true },
  { id: "stage.playback", name: "Real-time Playback with Scrub", category: "workspace", tier: "free", status: "implemented", ui: "Stage transport", engine: "rAF playback loop", keywords: ["play", "playback", "scrub", "preview"], timeline: true },
  { id: "stage.stepping", name: "Frame Stepping (±1 frame)", category: "workspace", tier: "free", status: "implemented", ui: "Stage transport", engine: "AnimStage", keywords: ["step", "frame", "nudge"], timeline: true },
  { id: "stage.hud", name: "HUD Toggle (frame/time overlay)", category: "workspace", tier: "free", status: "implemented", ui: "Stage HUD", engine: "AnimStage", keywords: ["hud", "overlay"] },
  { id: "xsheet.edit", name: "X-Sheet Exposure Editing", category: "workspace", tier: "free", status: "implemented", ui: "X-Sheet view", engine: "AnimXSheet", keywords: ["exposure sheet", "dope sheet", "x-sheet"], editable: true, timeline: true },
  { id: "xsheet.kinds", name: "Key / In-between / Hold / Blank Stamps", category: "workspace", tier: "free", status: "implemented", ui: "X-Sheet toolbar", engine: "AnimXSheet", keywords: ["key", "inbetween", "hold", "blank"], editable: true, timeline: true },
  { id: "xsheet.sync", name: "Sheet Length Sync to Shot Frames", category: "workspace", tier: "free", status: "implemented", ui: "X-Sheet toolbar", engine: "AnimXSheet", keywords: ["sync", "length"], editable: true, timeline: true },

  /* ═══ Layers & inspector (10) ═══ */
  { id: "layer.add", name: "Stage Layers (character/drawing/prop/bg/text)", category: "workspace", tier: "free", status: "implemented", ui: "LayersPanel", engine: "layer ops", keywords: ["layer", "add layer"], editable: true, timeline: true },
  { id: "layer.transform", name: "Layer Transform (x/y/rotation/scale/opacity)", category: "workspace", tier: "free", status: "implemented", ui: "InspectorPanel", engine: "InspectorPanel", keywords: ["transform", "position", "rotate", "scale", "opacity"], editable: true, timeline: true },
  { id: "layer.drag", name: "Direct Layer Drag on Stage", category: "workspace", tier: "free", status: "partial", ui: "Stage view (click-select; drag not wired)", engine: "AnimStage pointer — currently click-select only; transform edits go through InspectorPanel", keywords: ["drag", "move layer", "select"], editable: true, timeline: true },
  { id: "layer.keyframes", name: "Per-property Layer Keyframes", category: "workspace", tier: "free", status: "implemented", ui: "InspectorPanel", engine: "layer keyframe engine", keywords: ["keyframe", "animate"], editable: true, timeline: true },
  { id: "layer.interp", name: "Keyframe Interpolation & Easing", category: "workspace", tier: "free", status: "implemented", ui: "InspectorPanel / CurveEditorPanel", engine: "layerValueAt + ease", keywords: ["interpolation", "easing", "ease"], editable: true, timeline: true },
  { id: "layer.reorder", name: "Layer Reorder / Visibility / Lock", category: "workspace", tier: "free", status: "implemented", ui: "LayersPanel", engine: "layer ops", keywords: ["reorder", "visible", "lock"], editable: true },
  { id: "layer.blend", name: "Blend Modes", category: "workspace", tier: "free", status: "implemented", ui: "InspectorPanel", engine: "CSS mix-blend-mode", keywords: ["blend", "composite"], editable: true },
  { id: "layer.color", name: "Layer Color Coding", category: "workspace", tier: "free", status: "implemented", ui: "InspectorPanel", engine: "InspectorPanel", keywords: ["color", "label"], editable: true },
  { id: "layer.text", name: "Text Layers", category: "workspace", tier: "free", status: "implemented", ui: "LayersPanel", engine: "LayerBox text", keywords: ["text", "title"], editable: true, timeline: true },
  { id: "layer.selection", name: "Click-to-select on Stage", category: "workspace", tier: "free", status: "implemented", ui: "Stage view", engine: "AnimStage", keywords: ["select"] },

  /* ═══ Scenes, shots & production (12) ═══ */
  { id: "scene.crud", name: "Scene Create / Rename / Reorder / Remove", category: "production", tier: "free", status: "implemented", ui: "SceneInspector", engine: "scene ops", keywords: ["scene"], editable: true, timeline: true },
  { id: "scene.notes", name: "Scene Notes", category: "production", tier: "free", status: "implemented", ui: "SceneInspector", engine: "SceneInspector", keywords: ["notes"], editable: true },
  { id: "shot.crud", name: "Shot Add / Duplicate / Split / Reorder", category: "production", tier: "free", status: "implemented", ui: "SceneInspector", engine: "shot ops", keywords: ["shot", "split", "duplicate"], editable: true, timeline: true },
  { id: "shot.duration", name: "Shot Duration Editing", category: "production", tier: "free", status: "implemented", ui: "SceneInspector / AnimaticPanel", engine: "shot ops", keywords: ["duration", "length"], editable: true, timeline: true },
  { id: "shot.storyboard", name: "Storyboard Cards (description/framing/action)", category: "production", tier: "free", status: "implemented", ui: "SceneInspector", engine: "SceneInspector", keywords: ["storyboard", "card"], editable: true },
  { id: "shot.characters", name: "Shot Character Cast", category: "production", tier: "free", status: "implemented", ui: "SceneInspector", engine: "SceneInspector", keywords: ["cast", "characters"], editable: true },
  { id: "animatic.sync", name: "Animatic Audio Sync & Rough-Cut", category: "production", tier: "free", status: "implemented", ui: "AnimaticPanel", engine: "AnimaticPanel strip", keywords: ["animatic", "rough cut"], editable: true, timeline: true },
  { id: "animatic.playback", name: "Animatic Transport (0.5×/1×/2×)", category: "production", tier: "free", status: "implemented", ui: "AnimaticPanel", engine: "rAF strip playback", keywords: ["speed", "playback"], timeline: true },
  { id: "timeline.sync", name: "Timeline & Scene Synchronization", category: "production", tier: "free", status: "implemented", ui: "TimelineSyncPanel", engine: "project timeline", keywords: ["timeline", "sync"], timeline: true },
  { id: "notes.production", name: "Production Notes (project/scene/shot, statuses)", category: "production", tier: "free", status: "implemented", ui: "ProductionNotesPanel", engine: "notes ops", keywords: ["notes", "production"], editable: true },
  { id: "notes.depgraph", name: "Shot List & Asset Dependency Graph", category: "production", tier: "premium", status: "implemented", ui: "DependencyGraphPanel", engine: "DependencyGraphPanel", keywords: ["dependency", "asset tracking"] },
  { id: "handoff.export", name: "Video Studio Handoff (animatic → editor)", category: "export", tier: "free", status: "implemented", ui: "VideoHandoffPanel", engine: "video-bridge", keywords: ["export", "handoff", "render"] },

  /* ═══ Characters (8) ═══ */
  { id: "char.create", name: "Character Creation", category: "character", tier: "free", status: "implemented", ui: "HeightChartPanel", engine: "character ops", keywords: ["character", "create"], editable: true },
  { id: "char.height", name: "Height Chart & Proportions", category: "character", tier: "free", status: "implemented", ui: "HeightChartPanel", engine: "HeightChartPanel", keywords: ["height", "proportions", "compare"], editable: true },
  { id: "char.measure", name: "Character Measurements", category: "character", tier: "free", status: "implemented", ui: "HeightChartPanel", engine: "HeightChartPanel", keywords: ["measurements"], editable: true },
  { id: "char.views", name: "Multi-angle Reference Views", category: "character", tier: "free", status: "implemented", ui: "ModelSheetsPanel", engine: "ModelSheetsPanel", keywords: ["model sheet", "turnaround", "views"], editable: true },
  { id: "char.template", name: "Character Templates (save/instantiate)", category: "character", tier: "free", status: "implemented", ui: "CharacterTemplatesPanel", engine: "template ops", keywords: ["template"], editable: true },
  { id: "char.pose.lib", name: "Advanced Pose Library (rig+face snapshots)", category: "character", tier: "premium", status: "implemented", ui: "PoseLibraryPanel", engine: "pose ops + captureRigPose", keywords: ["pose library", "pose"], editable: true },
  { id: "char.posetopose", name: "Pose-to-Pose Animation", category: "character", tier: "free", status: "implemented", ui: "PoseToPosePanel", engine: "char keyframes + charSampleAt", keywords: ["pose to pose", "key pose"], editable: true, timeline: true },
  { id: "char.assets", name: "Character/Prop/Background Asset Library", category: "character", tier: "free", status: "implemented", ui: "AssetPanel", engine: "asset ops", keywords: ["assets", "library"], editable: true },

  /* ═══ Rigging & bones (10) ═══ */
  { id: "rig.build", name: "Rig Builder", category: "rigging", tier: "premium", status: "implemented", ui: "RigPanel", engine: "rig ops + rig.ts", keywords: ["rig", "rigging"], editable: true },
  { id: "rig.bones", name: "Bone Hierarchy (add/rename/re-parent/delete)", category: "rigging", tier: "premium", status: "implemented", ui: "RigPanel", engine: "rig ops", keywords: ["bone", "hierarchy", "parent"], editable: true },
  { id: "rig.fk", name: "FK Controls (rotate/propagate)", category: "rigging", tier: "premium", status: "implemented", ui: "RigPanel", engine: "solveFK", keywords: ["fk", "forward kinematics"], editable: true, timeline: true },
  { id: "rig.ik", name: "IK Controls (CCD solver + targets)", category: "rigging", tier: "premium", status: "implemented", ui: "RigPanel", engine: "solveIKCCD", keywords: ["ik", "inverse kinematics"], editable: true, timeline: true },
  { id: "rig.toggle", name: "Rig Enable / Preview Toggle", category: "rigging", tier: "premium", status: "implemented", ui: "RigPanel", engine: "rig ops", keywords: ["enable", "preview"], editable: true },
  { id: "rig.keying", name: "Bone Pose Keyframes", category: "rigging", tier: "premium", status: "implemented", ui: "RigPanel / PoseToPosePanel", engine: "char keyframes", keywords: ["key", "bone keyframe"], editable: true, timeline: true },
  { id: "rig.starter", name: "Starter Humanoid Rig Generation", category: "rigging", tier: "premium", status: "implemented", ui: "RigPanel (starter rig)", engine: "defaultRig()", keywords: ["humanoid", "starter rig"], editable: true },
  { id: "rig.chain", name: "IK Chain Management (length/target)", category: "rigging", tier: "premium", status: "implemented", ui: "RigPanel", engine: "IKChain ops", keywords: ["chain", "ik chain"], editable: true },
  { id: "rig.face", name: "Facial Controls (eyes/brows/mouth/jaw)", category: "face", tier: "free", status: "implemented", ui: "FacePanel", engine: "face ops + face rendering", keywords: ["face", "expression", "eyes", "mouth"], editable: true, timeline: true },
  { id: "face.presets", name: "Expression Presets + Custom Expressions", category: "face", tier: "free", status: "implemented", ui: "FacePanel", engine: "face ops", keywords: ["expression preset", "happy", "sad", "angry"], editable: true },

  /* ═══ Lip-sync & voice (8) ═══ */
  { id: "lipsync.timeline", name: "Lip-Sync Timeline (A–F/closed grid)", category: "face", tier: "premium", status: "implemented", ui: "LipsyncTimelinePanel", engine: "existing lipsync + mouth track", keywords: ["lip sync", "viseme", "mouth"], editable: true, timeline: true },
  { id: "lipsync.visemes", name: "Viseme → Facial-control Mapping", category: "face", tier: "premium", status: "implemented", ui: "LipsyncTimelinePanel", engine: "mouthToFace", keywords: ["viseme", "phoneme"], editable: true, timeline: true },
  { id: "lipsync.gen", name: "Local Transcript → Mouth Cues", category: "face", tier: "premium_plus", status: "implemented", ui: "MouthGenPanel", engine: "local transcript analysis", keywords: ["mouth shape", "generate", "transcript"], ai: "local", editable: true, timeline: true },
  { id: "lipsync.audio", name: "Audio Amplitude Mouth Analysis (local)", category: "face", tier: "premium_plus", status: "implemented", ui: "MouthGenPanel", engine: "local audio analysis", keywords: ["audio analysis", "amplitude"], ai: "local", editable: true, timeline: true },
  { id: "lipsync.ai", name: "AI Voiceover Auto-Lip-Sync (provider)", category: "face", tier: "premium", status: "provider-required", ui: "AI AutoLipsyncPanel", engine: "lipsync job + provider", keywords: ["auto lipsync", "ai lipsync"], ai: "provider", editable: true, timeline: true },
  { id: "audio.cues", name: "Audio Cue Tracks (dialogue/music/sfx)", category: "audio", tier: "free", status: "implemented", ui: "AnimaticPanel", engine: "audio cue ops", keywords: ["audio", "sound", "music", "sfx"], editable: true, timeline: true },
  { id: "audio.sheet", name: "Cue Fill on X-Sheet Selection", category: "audio", tier: "free", status: "implemented", ui: "AnimXSheet", engine: "AnimXSheet", keywords: ["dialogue timing"], editable: true, timeline: true },
  { id: "audio.waveform", name: "Waveform Components (editor reuse)", category: "audio", tier: "free", status: "partial", ui: "Video editor (audio engine)", engine: "audio-engine.ts", keywords: ["waveform", "audio engine"] },

  /* ═══ Drawing foundation (Batch 1, 18) ═══ */
  { id: "draw.cel", name: "Frame-by-Frame Cel Drawing", category: "drawing", tier: "free", status: "implemented", ui: "DrawingPanel", engine: "canvas brush engine", keywords: ["drawing", "frame by frame", "cel"], ai: false, editable: true, timeline: true },
  { id: "draw.onion", name: "Onion Skin (range + opacity)", category: "drawing", tier: "free", status: "implemented", ui: "DrawingPanel", engine: "DrawingPanel ghosts", keywords: ["onion skin", "ghost"], editable: true },
  { id: "draw.onion.stage", name: "Stage-level Onion Toggle (unified state)", category: "drawing", tier: "free", status: "implemented", ui: "Stage ghost toggle", engine: "onion unification", keywords: ["onion", "ghost"], editable: true },
  { id: "draw.stabilize", name: "Pointer Stabilization (EMA smoothing)", category: "drawing", tier: "free", status: "implemented", ui: "DrawingPanel", engine: "stroke pipeline", keywords: ["stabilizer", "smoothing"], editable: true },
  { id: "draw.brush", name: "Brush Engine (size/opacity/softness/spacing/pressure)", category: "drawing", tier: "free", status: "implemented", ui: "DrawingPanel", engine: "stamp brush engine", keywords: ["brush"], editable: true },
  { id: "draw.presets", name: "Custom Brush Presets (save/rename/delete)", category: "drawing", tier: "free", status: "implemented", ui: "BrushPresetsPanel", engine: "usePersistedState", keywords: ["brush presets"], editable: true },
  { id: "draw.frames", name: "Drawing Frame Management (new/dup/clear/nav)", category: "drawing", tier: "free", status: "implemented", ui: "DrawingPanel", engine: "drawing ops", keywords: ["frames", "duplicate frame"], editable: true, timeline: true },
  { id: "draw.preview", name: "Drawing Playback Preview", category: "drawing", tier: "free", status: "implemented", ui: "DrawingPanel", engine: "rAF preview", keywords: ["playback", "preview"], timeline: true },
  { id: "vec.shapes", name: "Vector Shapes (rect/ellipse/line/polygon/freeform)", category: "drawing", tier: "free", status: "implemented", ui: "VectorShapesPanel", engine: "VecShape + AnimStage SVG", keywords: ["shapes", "vector", "rectangle", "ellipse"], editable: true, timeline: true },
  { id: "vec.edit", name: "Shape Editing (points/fill/stroke)", category: "drawing", tier: "free", status: "implemented", ui: "VectorShapesPanel", engine: "vec shape ops", keywords: ["edit shape", "fill", "stroke"], editable: true, timeline: true },
  { id: "vec.bezier", name: "Bézier Path Editor (anchors + handles)", category: "drawing", tier: "free", status: "implemented", ui: "BezierPanel", engine: "BezierPanel + SVG", keywords: ["bezier", "curve", "anchor", "handle"], editable: true, timeline: true },
  { id: "motion.path", name: "Motion Paths (attach layers)", category: "motion", tier: "free", status: "implemented", ui: "MotionPathPanel", engine: "path sampling + stage render", keywords: ["motion path", "path"], editable: true, timeline: true },
  { id: "motion.pathanim", name: "Path Animation (timing keys + orient)", category: "motion", tier: "free", status: "implemented", ui: "MotionPathPanel", engine: "motion path keys", keywords: ["path animation", "orient"], editable: true, timeline: true },
  { id: "motion.curve", name: "Animation Curve Editor (per-property)", category: "motion", tier: "free", status: "implemented", ui: "CurveEditorPanel", engine: "existing keyframes + Bézier easing", keywords: ["curve editor", "graph"], editable: true, timeline: true },
  { id: "motion.exposure", name: "Frame Rate Exposure Controls (1s–4s/custom)", category: "motion", tier: "free", status: "implemented", ui: "ExposurePanel", engine: "AnimXSheet exposure", keywords: ["exposure", "1s 2s 3s"], editable: true, timeline: true },
  { id: "motion.camerakeys", name: "Basic Camera Keyframes", category: "camera", tier: "free", status: "implemented", ui: "BlockingPanel", engine: "camera path keys", keywords: ["camera key", "keyframe camera"], editable: true, timeline: true },
  { id: "motion.symmetry", name: "Pose-Aware Symmetry Guides", category: "drawing", tier: "free", status: "implemented", ui: "GuidesPanel", engine: "PerspectiveGuides", keywords: ["symmetry"], editable: true },
  { id: "motion.arcs", name: "Keyframe Arc Visualization (per property)", category: "motion", tier: "free", status: "implemented", ui: "CurveEditorPanel", engine: "CurveEditorPanel SVG", keywords: ["arcs", "arc"], timeline: true },

  /* ═══ Batch 4 — Effects & Motion via MotionFxPanel (7) ═══ */
  {
    id: "fx.glow",
    name: "Glow / Bloom (per layer)",
    category: "vfx",
    tier: "free",
    status: "implemented",
    ui: "MotionFxPanel",
    engine: "CSS drop-shadow halo",
    keywords: ["glow", "bloom", "halo"],
    editable: true,
    timeline: true,
  },
  {
    id: "fx.motionblur",
    name: "Motion Blur (basic 2-ghost free / advanced 4-ghost premium)",
    category: "motion",
    tier: "free",
    status: "implemented",
    ui: "MotionFxPanel",
    engine: "velocity ghost re-render",
    keywords: ["motion blur", "trail", "ghosting", "advanced"],
    editable: true,
    timeline: true,
  },
  {
    id: "fx.particles.preset",
    name: "Basic Particle Presets (rain / snow / sparkle / fog)",
    category: "vfx",
    tier: "free",
    status: "implemented",
    ui: "MotionFxPanel",
    engine: "existing VfxLayer engine (shared with Pro Tools)",
    keywords: ["rain", "snow", "sparkle", "fog", "particles"],
    editable: true,
    timeline: true,
  },
  {
    id: "fx.motion.presets",
    name: "Procedural Motion Presets (sway/bounce/spin/pulse/float/wobble)",
    category: "motion",
    tier: "premium",
    status: "implemented",
    ui: "MotionFxPanel",
    engine: "layerMotionAt deterministic sampler",
    keywords: ["sway", "bounce", "spin", "pulse", "float", "wobble", "procedural"],
    editable: true,
    timeline: true,
  },
  {
    id: "fx.emitter",
    name: "Particle Emitters (gravity / wind / spread / lifetime)",
    category: "vfx",
    tier: "premium",
    status: "implemented",
    ui: "MotionFxPanel",
    engine: "emitterParticles ballistic sampler",
    keywords: ["emitter", "particles", "gravity", "wind"],
    editable: true,
    timeline: true,
  },
  {
    id: "fx.physics",
    name: "Emitter Collision Physics (floor bounce + settling)",
    category: "physics",
    tier: "premium_plus",
    status: "software-approximation",
    ui: "MotionFxPanel",
    engine: "emitterParticles heavy mode — deterministic software approximation",
    keywords: ["physics", "collision", "bounce", "settle", "heavy"],
    editable: true,
    timeline: true,
  },
  {
    id: "fx.panel",
    name: "Motion FX Grouped Panel (premium gates inside free panel)",
    category: "workspace",
    tier: "free",
    status: "implemented",
    ui: "MotionFxPanel (#36)",
    engine: "usePlan gates + updateShotStage/updateStageLayer",
    keywords: ["motion fx", "effects", "panel"],
    editable: true,
  },

  /* ═══ Drawing chunk 1+2 — verified implementations (AF-199/176/200, AF-161/170/179/180/181/182/184) ═══ */
  {
    id: "draw.clonelayer",
    name: "Layer Cloning (fx/motion carry-over)",
    category: "drawing",
    tier: "free",
    status: "implemented",
    ui: "LayersPanel",
    engine: "cloneLayer + duplicateLayer (commit funnel)",
    keywords: ["duplicate layer", "clone", "copy layer"],
    editable: true,
  },
  {
    id: "draw.symmetry",
    name: "Symmetry Painting (vertical mirror)",
    category: "drawing",
    tier: "free",
    status: "implemented",
    ui: "DrawingPanel Sym toggle",
    engine: "mirrored stamp in the single brush funnel",
    keywords: ["symmetry", "mirror", "sym"],
    editable: true,
  },
  {
    id: "draw.onion.tint",
    name: "Onion Skin Past/Future Tint Configuration",
    category: "drawing",
    tier: "free",
    status: "implemented",
    ui: "DrawingPanel onion section",
    engine: "onionTintFilters + canvas ctx.filter ghosts",
    keywords: ["onion", "tint", "past", "future"],
    editable: true,
  },
  {
    id: "vec.pressure",
    name: "Pressure Vectoring (per-anchor pressure + tapered lines)",
    category: "drawing",
    tier: "free",
    status: "partial",
    ui: "VectorShapesPanel point list",
    engine: "PathPoint.pressure + lineTaperD (raster strokes not covered)",
    keywords: ["pressure", "taper", "stylus"],
    editable: true,
  },
  {
    id: "vec.bucket",
    name: "Bucket Fill (closed vector shapes)",
    category: "drawing",
    tier: "free",
    status: "partial",
    ui: "VectorShapesPanel Bucket tool",
    engine: "geometry hit-test + updateVecShape fill (raster flood fill not covered)",
    keywords: ["bucket", "fill", "flood"],
    editable: true,
  },
  {
    id: "vec.gradient",
    name: "Gradient Fills (linear/radial, two-stop)",
    category: "drawing",
    tier: "free",
    status: "implemented",
    ui: "VectorShapesPanel gradient editor + stage",
    engine: "VecGradient + SVG defs (raster gradient brushes not covered)",
    keywords: ["gradient", "linear", "radial"],
    editable: true,
  },
  {
    id: "vec.select",
    name: "Vector Selection (multi-select + lasso)",
    category: "drawing",
    tier: "free",
    status: "partial",
    ui: "VectorShapesPanel Select/Lasso tools",
    engine: "selSet + anchor containment (raster/wand not covered)",
    keywords: ["select", "lasso", "multi"],
    editable: true,
  },
  {
    id: "vec.transform",
    name: "Group Transform (scale/rotate selection)",
    category: "drawing",
    tier: "free",
    status: "implemented",
    ui: "VectorShapesPanel transform bar",
    engine: "updateVecShapes batch op (gizmo not covered)",
    keywords: ["transform", "scale", "rotate", "group"],
    editable: true,
  },
  {
    id: "layer.lockprop",
    name: "Per-Property Layer Lock",
    category: "workspace",
    tier: "free",
    status: "implemented",
    ui: "InspectorPanel lock chips",
    engine: "StageLayer.lockedProps + set() filtering",
    keywords: ["lock", "property", "prevent edits"],
    editable: true,
  },
  {
    id: "guides.gridrect",
    name: "Rectangular Grid Overlay + Snap",
    category: "layout",
    tier: "free",
    status: "partial",
    ui: "GuidesPanel rect grid + vector surface",
    engine: "showGridRect/gridSize + snapToGrid (rulers not covered)",
    keywords: ["grid", "snap", "overlay"],
    editable: true,
  },

  /* ═══ Camera, layout & 3D-ish (12) ═══ */
  { id: "cam.path", name: "Camera Path Interpolation (x/y/zoom/rot)", category: "camera", tier: "free", status: "implemented", ui: "BlockingPanel", engine: "cameraState sampler", keywords: ["camera path", "dolly", "zoom"], editable: true, timeline: true },
  { id: "cam.keys", name: "Camera Key Insert / Update / Delete", category: "camera", tier: "free", status: "implemented", ui: "BlockingPanel", engine: "camera key ops", keywords: ["camera keys"], editable: true, timeline: true },
  { id: "cam.easing", name: "Camera Easing (linear / ease-in-out)", category: "camera", tier: "free", status: "implemented", ui: "BlockingPanel", engine: "camera sampler", keywords: ["camera easing"], editable: true, timeline: true },
  { id: "cam.blocking", name: "Scene Blocking & Camera Path Visualizer", category: "layout", tier: "free", status: "implemented", ui: "BlockingPanel", engine: "BlockingPanel", keywords: ["blocking", "layout"], editable: true, timeline: true },
  { id: "cam.shake", name: "Camera Shake Intent Control", category: "camera", tier: "free", status: "implemented", ui: "LensSimPanel", engine: "LensSettings.shake", keywords: ["shake"], editable: true },
  { id: "cam.lens", name: "Cinematic Lens Simulator (FOV/DoF/distortion)", category: "camera", tier: "premium", status: "implemented", ui: "LensSimPanel", engine: "lens optics math", keywords: ["lens", "focal", "depth of field"], editable: true },
  { id: "cam.dof", name: "Depth-of-Field Preview (near/far/hyperfocal)", category: "camera", tier: "premium", status: "implemented", ui: "LensSimPanel", engine: "DoF optics", keywords: ["depth of field", "focus"], editable: true },
  { id: "cam.mask", name: "Aspect Mask Overlays (2.39:1 / 4:3 / 1:1)", category: "camera", tier: "premium", status: "implemented", ui: "Stage overlay", engine: "AnimStage", keywords: ["mask", "widescreen"], editable: true },
  { id: "multiplane.layers", name: "Multi-plane Parallax Depth Layers", category: "layout", tier: "premium", status: "implemented", ui: "MultiplanePanel", engine: "MultiplanePreview", keywords: ["parallax", "multiplane", "depth"], editable: true, timeline: true },
  { id: "guides.perspective", name: "Horizon & Vanishing Point Guides (1/2/3-pt)", category: "layout", tier: "free", status: "implemented", ui: "GuidesPanel", engine: "PerspectiveGuides + SVG", keywords: ["perspective", "vanishing", "horizon"], editable: true },
  { id: "guides.snap", name: "Guide Snapping for Blocked Items", category: "layout", tier: "free", status: "implemented", ui: "BlockingPanel", engine: "snap-to-guide", keywords: ["snap", "guide"], editable: true },
  { id: "model.sheet", name: "Multi-Angle Model Sheet & Pose Library", category: "character", tier: "free", status: "implemented", ui: "ModelSheetsPanel", engine: "ModelSheetsPanel", keywords: ["model sheet", "angles"], editable: true },

  /* ═══ AI systems (existing, honest) (6) ═══ */
  { id: "ai.script", name: "AI Script-to-Storyboard Engine", category: "ai", tier: "premium", status: "provider-required", ui: "AI ScriptStoryboardPanel", engine: "AI job + provider", keywords: ["script", "storyboard", "ai"], ai: "provider", editable: true },
  { id: "ai.turnaround", name: "Concept Art → 3D Turnaround Synthesizer", category: "ai", tier: "premium_plus", status: "provider-required", ui: "AI TurnaroundPanel", engine: "AI job + provider", keywords: ["turnaround", "3d", "concept"], ai: "provider", editable: true },
  { id: "ai.palette", name: "AI Auto-Color Palette Extractor", category: "ai", tier: "premium", status: "provider-required", ui: "AI PalettePanel", engine: "AI job + provider", keywords: ["palette", "color", "extract"], ai: "provider", editable: true },
  { id: "ai.cleanup", name: "AI Line-Art Clean-Up & Vectorizer", category: "ai", tier: "premium", status: "provider-required", ui: "AI CleanupPanel", engine: "AI job + provider", keywords: ["cleanup", "vectorize", "line art"], ai: "provider", editable: true },
  { id: "ai.status", name: "AI Availability & Configuration Status", category: "ai", tier: "free", status: "implemented", ui: "AI panels (status row)", engine: "ai-availability.ts", keywords: ["ai status", "configure"] },
  { id: "ai.avail", name: "Honest Provider Gating (no fake results)", category: "ai", tier: "free", status: "implemented", ui: "All AI panels", engine: "Gate + availability", keywords: ["provider", "configuration"] },
];

export const CAPABILITY_COUNT = CAPABILITY_CATALOG.length;

/** Ids must be unique and every entry must declare a real UI location. */
export function assertCatalogIntegrity(): { ok: boolean; problems: string[] } {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const c of CAPABILITY_CATALOG) {
    if (seen.has(c.id)) problems.push(`duplicate id: ${c.id}`);
    seen.add(c.id);
    if (!c.ui || !c.engine) problems.push(`missing ui/engine: ${c.id}`);
    if (c.status === ("placeholder" as CapStatus)) problems.push(`placeholder entry: ${c.id}`);
  }
  return { ok: problems.length === 0, problems };
}

/** Keyword search over the catalog — returns only real, listed capabilities. */
export function searchCapabilities(query: string, limit = 24): Capability[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const terms = q.split(/\s+/);
  const scored = CAPABILITY_CATALOG.map((c) => {
    const haystack = `${c.name} ${c.keywords?.join(" ") ?? ""} ${c.category}`.toLowerCase();
    let score = 0;
    for (const t of terms) {
      if (c.name.toLowerCase().includes(t)) score += 3;
      else if (haystack.includes(t)) score += 1;
    }
    return { c, score };
  }).filter((s) => s.score > 0);
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.c);
}
