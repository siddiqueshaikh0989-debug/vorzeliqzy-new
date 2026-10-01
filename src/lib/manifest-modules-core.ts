/**
 * Vorzeliqzy Feature Asset Manifest — Modules 1-2
 * Core Editing & Timeline Operations + Animations Tier Matrix
 */

import type { ModuleDef } from "./feature-asset-manifest";

/* ═══════════════════════════════════════════════════════════════════
   MODULE 1: Core Editing & Timeline Operations
   ═══════════════════════════════════════════════════════════════════ */

export const CORE_EDITING_MODULE: ModuleDef = {
  id: "core_editing",
  label: "Core Editing",
  description: "Timeline operations, clip tools, and fundamental editing capabilities",
  icon: "Scissors",
  features: [
    // ─── FREE ───
    { id: "split_clip", name: "Split Clip", module: "core_editing", tier: "free", icon: "Scissors", description: "Split clip at playhead", panelId: "speed", status: "implemented", parity: "Matches CapCut Free" },
    { id: "trim_clip", name: "Trim Clip", module: "core_editing", tier: "free", icon: "GripVertical", description: "Trim clip start/end", status: "implemented", parity: "Matches CapCut Free" },
    { id: "delete_clip", name: "Delete Clip", module: "core_editing", tier: "free", icon: "Trash2", description: "Remove clip from timeline", status: "implemented", parity: "Matches CapCut Free" },
    { id: "canvas_rotate", name: "Canvas Rotation", module: "core_editing", tier: "free", icon: "RotateCw", description: "Basic canvas rotation", panelId: "transform", status: "implemented", parity: "Matches CapCut Free" },
    { id: "extract_audio", name: "Extract Audio", module: "core_editing", tier: "free", icon: "Music", description: "Extract audio from video clip", status: "implemented", parity: "Matches CapCut Free" },
    { id: "volume_control", name: "Volume Control", module: "core_editing", tier: "free", icon: "Volume2", description: "Adjust clip volume", panelId: "audio-controls", status: "implemented", parity: "Matches CapCut Free" },
    { id: "linear_speed", name: "Linear Speed", module: "core_editing", tier: "free", icon: "Gauge", description: "Speed slider 0.1x to 100x", panelId: "speed", status: "implemented", parity: "Matches CapCut Free" },
    { id: "freeze_frame", name: "Freeze Frame", module: "core_editing", tier: "free", icon: "Pause", description: "Hold a single frame", status: "implemented", parity: "Matches CapCut Free" },
    { id: "reverse_clip", name: "Reverse Clip", module: "core_editing", tier: "free", icon: "RotateCcw", description: "Play clip in reverse", status: "implemented", parity: "Matches CapCut Free" },
    { id: "duplicate_clip", name: "Duplicate Clip", module: "core_editing", tier: "free", icon: "Copy", description: "Duplicate selected clip", status: "implemented", parity: "Matches CapCut Free" },
    { id: "copy_paste_clip", name: "Copy/Paste", module: "core_editing", tier: "free", icon: "Clipboard", description: "Copy and paste clips", status: "implemented", parity: "Matches CapCut Free" },

    // ─── PREMIUM ───
    { id: "speed_curves", name: "Speed Curves", module: "core_editing", tier: "premium", icon: "TrendingUp", description: "Hero, Montage, custom speed ramps", panelId: "speed-curve-editor", status: "implemented", parity: "Matches CapCut Pro" },
    { id: "keyframe_engine", name: "Keyframe Animation", module: "core_editing", tier: "premium", icon: "Diamond", description: "Multi-property keyframe system", panelId: "keyframe-editor", status: "implemented", parity: "Matches CapCut Pro" },
    { id: "mask_shapes", name: "Mask Shapes", module: "core_editing", tier: "premium", icon: "Square", description: "Circle, rectangle, split masks", panelId: "mask", status: "implemented", parity: "Matches CapCut Pro" },
    { id: "chroma_key", name: "Chroma Key", module: "core_editing", tier: "premium", icon: "Palette", description: "Green screen keying", panelId: "chroma-key", status: "implemented", parity: "Matches CapCut Pro" },
    { id: "auto_cutout", name: "Auto Cutout", module: "core_editing", tier: "premium", icon: "User", description: "Portrait matting / background removal", panelId: "cutout", status: "implemented", parity: "Matches CapCut Pro" },
    { id: "advanced_trim", name: "Advanced Trim", module: "core_editing", tier: "premium", icon: "Scissors", description: "Precision trim with ripple", status: "implemented" },
    { id: "scene_detection", name: "Scene Detection", module: "core_editing", tier: "premium", icon: "Film", description: "Automatic scene change detection", panelId: "smart-cut", status: "implemented" },

    // ─── PREMIUM+ ───
    { id: "text_based_editing", name: "Text-Based Editing", module: "core_editing", tier: "premium_plus", icon: "Type", description: "Trim video by deleting transcript text", status: "architecture_only", parity: "CapCut does NOT have this" },
    { id: "ai_silence_remover", name: "AI Silence Remover", module: "core_editing", tier: "premium_plus", icon: "VolumeX", description: "Auto-detect and remove dead air", panelId: "smart-cut", status: "architecture_only" },
    { id: "depth_map_3d", name: "3D Depth Map", module: "core_editing", tier: "premium_plus", icon: "Layers", description: "Generate depth maps for 3D effects", status: "architecture_only" },
    { id: "ai_object_tracking", name: "AI Object Tracking", module: "core_editing", tier: "premium_plus", icon: "Crosshair", description: "Track non-human objects with AI", panelId: "motion-tracking", status: "architecture_only" },
    { id: "multicam_sync", name: "Multi-Camera Sync", module: "core_editing", tier: "premium_plus", icon: "Camera", description: "Sync and switch camera angles", panelId: "multicam", status: "architecture_only" },
    { id: "voice_broll", name: "Voice B-Roll", module: "core_editing", tier: "premium_plus", icon: "Mic", description: "Auto-insert B-Roll from voiceover", status: "architecture_only" },
    { id: "ai_upscaler", name: "AI Video Upscaler", module: "core_editing", tier: "premium_plus", icon: "Maximize", description: "720p → 4K detail restoration", status: "architecture_only" },
    { id: "ai_outpainting", name: "AI Outpainting", module: "core_editing", tier: "premium_plus", icon: "Expand", description: "Generative canvas expansion", status: "architecture_only" },
    { id: "ai_relight", name: "AI Relighting", module: "core_editing", tier: "premium_plus", icon: "Sun", description: "3D light source placement", status: "architecture_only" },
    { id: "optical_flow", name: "Optical Flow", module: "core_editing", tier: "premium_plus", icon: "Zap", description: "Frame interpolation 120fps slow-mo", status: "architecture_only" },
  ],
};

/* ═══════════════════════════════════════════════════════════════════
   MODULE 2: Animations Tier Matrix
   ═══════════════════════════════════════════════════════════════════ */

export const ANIMATIONS_MODULE: ModuleDef = {
  id: "animations",
  label: "Animations",
  description: "In, out, and combo animation presets with kinetic motion",
  icon: "MoveRight",
  features: [
    // ─── IN ANIMATIONS — FREE ───
    { id: "anim_fade_in", name: "Fade In", module: "animations", tier: "free", icon: "Sunrise", description: "Opacity fade entrance", panelId: "animation", status: "implemented", parity: "Matches CapCut Free" },
    { id: "anim_zoom_in", name: "Zoom In", module: "animations", tier: "free", icon: "ZoomIn", description: "Scale up entrance", panelId: "animation", status: "implemented", parity: "Matches CapCut Free" },
    { id: "anim_pop_in", name: "Pop In", module: "animations", tier: "free", icon: "Sparkles", description: "Bouncy pop entrance", panelId: "animation", status: "implemented", parity: "Matches CapCut Free" },
    { id: "anim_slide_right", name: "Slide Right", module: "animations", tier: "free", icon: "ArrowRight", description: "Slide from left", panelId: "animation", status: "implemented", parity: "Matches CapCut Free" },
    { id: "anim_slide_left", name: "Slide Left", module: "animations", tier: "free", icon: "ArrowLeft", description: "Slide from right", panelId: "animation", status: "implemented", parity: "Matches CapCut Free" },
    { id: "anim_slide_up", name: "Slide Up", module: "animations", tier: "free", icon: "ArrowUp", description: "Slide from bottom", panelId: "animation", status: "implemented", parity: "Matches CapCut Free" },
    { id: "anim_slide_down", name: "Slide Down", module: "animations", tier: "free", icon: "ArrowDown", description: "Slide from top", panelId: "animation", status: "implemented", parity: "Matches CapCut Free" },
    { id: "anim_scale_bounce", name: "Scale Bounce", module: "animations", tier: "free", icon: "Maximize", description: "Scale with bounce overshoot", panelId: "animation", status: "implemented", parity: "Matches CapCut Free" },

    // ─── IN ANIMATIONS — PREMIUM ───
    { id: "anim_elastic_zoom", name: "Elastic Zoom", module: "animations", tier: "premium", icon: "MoveRight", description: "Elastic spring zoom entrance", panelId: "animation", status: "implemented", parity: "Matches CapCut Pro" },
    { id: "anim_cw_wipe", name: "Clockwise Wipe", module: "animations", tier: "premium", icon: "RotateCw", description: "Clockwise radial wipe", panelId: "animation", status: "implemented" },
    { id: "anim_split_open", name: "Center Split", module: "animations", tier: "premium", icon: "Columns2", description: "Split open from center", panelId: "animation", status: "implemented" },
    { id: "anim_spin_360", name: "Spin 360°", module: "animations", tier: "premium", icon: "RotateCw", description: "Full rotation entrance", panelId: "animation", status: "implemented" },
    { id: "anim_flip_h", name: "Flip Horizontal", module: "animations", tier: "premium", icon: "FlipHorizontal", description: "Horizontal flip entrance", panelId: "animation", status: "implemented" },
    { id: "anim_flip_v", name: "Flip Vertical", module: "animations", tier: "premium", icon: "FlipVertical", description: "Vertical flip entrance", panelId: "animation", status: "implemented" },
    { id: "anim_roll_in", name: "Roll In", module: "animations", tier: "premium", icon: "RotateCcw", description: "Rolling entrance", panelId: "animation", status: "implemented" },
    { id: "anim_swing_in", name: "Swing In", module: "animations", tier: "premium", icon: "ArrowRight", description: "Pendulum swing entrance", panelId: "animation", status: "implemented" },

    // ─── IN ANIMATIONS — PREMIUM+ ───
    { id: "anim_holo_beam", name: "Holographic Beam In", module: "animations", tier: "premium_plus", icon: "Sparkles", preview: "anim_holo_beam.gif", description: "Holographic light beam entrance", status: "architecture_only" },
    { id: "anim_quantum_in", name: "Quantum Particle Assembly", module: "animations", tier: "premium_plus", icon: "Sparkles", preview: "anim_quantum_in.gif", description: "Particles assemble into shape", status: "architecture_only" },
    { id: "anim_matrix_in", name: "Matrix Digital Cascade", module: "animations", tier: "premium_plus", icon: "Sparkles", preview: "anim_matrix_in.gif", description: "Matrix code rain entrance", status: "architecture_only" },
    { id: "anim_cube_fold", name: "3D Cube Fold In", module: "animations", tier: "premium_plus", icon: "Box", preview: "anim_cube_fold_in.gif", description: "3D cube folding entrance", status: "architecture_only" },
    { id: "anim_flare_pop", name: "Anamorphic Lens Flare", module: "animations", tier: "premium_plus", icon: "Sparkles", preview: "anim_flare_pop.gif", description: "Anamorphic flare pop entrance", status: "architecture_only" },
    { id: "anim_shatter_in", name: "Cyberpunk Shatter", module: "animations", tier: "premium_plus", icon: "Sparkles", preview: "anim_shatter_in.gif", description: "Glass shatter entrance", status: "architecture_only" },

    // ─── OUT ANIMATIONS — FREE ───
    { id: "anim_fade_out", name: "Fade Out", module: "animations", tier: "free", icon: "Sunset", description: "Opacity fade exit", panelId: "animation", status: "implemented", parity: "Matches CapCut Free" },
    { id: "anim_zoom_out", name: "Zoom Out", module: "animations", tier: "free", icon: "ZoomOut", description: "Scale down exit", panelId: "animation", status: "implemented", parity: "Matches CapCut Free" },
    { id: "anim_slide_out_right", name: "Slide Out Right", module: "animations", tier: "free", icon: "ArrowRight", description: "Slide out to right", panelId: "animation", status: "implemented" },
    { id: "anim_slide_out_left", name: "Slide Out Left", module: "animations", tier: "free", icon: "ArrowLeft", description: "Slide out to left", panelId: "animation", status: "implemented" },
    { id: "anim_slide_out_up", name: "Slide Out Up", module: "animations", tier: "free", icon: "ArrowUp", description: "Slide out upward", panelId: "animation", status: "implemented" },
    { id: "anim_slide_out_down", name: "Slide Out Down", module: "animations", tier: "free", icon: "ArrowDown", description: "Slide out downward", panelId: "animation", status: "implemented" },

    // ─── OUT ANIMATIONS — PREMIUM ───
    { id: "anim_shrink_collapse", name: "Shrink Collapse", module: "animations", tier: "premium", icon: "Minimize2", description: "Shrink and disappear", panelId: "animation", status: "implemented" },
    { id: "anim_split_close", name: "Center Split Close", module: "animations", tier: "premium", icon: "Columns2", description: "Split close to center", panelId: "animation", status: "implemented" },
    { id: "anim_h_fold", name: "Horizontal Fold", module: "animations", tier: "premium", icon: "Minimize", description: "Fold horizontally out", panelId: "animation", status: "implemented" },
    { id: "anim_spin_out", name: "Spin Out 360°", module: "animations", tier: "premium", icon: "RotateCw", description: "Full rotation exit", panelId: "animation", status: "implemented" },
    { id: "anim_fall_off", name: "Fall Off Screen", module: "animations", tier: "premium", icon: "ArrowDown", description: "Gravity fall exit", panelId: "animation", status: "implemented" },
    { id: "anim_glitch_out", name: "Glitch Out", module: "animations", tier: "premium", icon: "Zap", description: "Digital glitch exit", panelId: "animation", status: "implemented" },

    // ─── OUT ANIMATIONS — PREMIUM+ ───
    { id: "anim_vortex_out", name: "Black Hole Vortex", module: "animations", tier: "premium_plus", icon: "Sparkles", preview: "anim_vortex_out.gif", description: "Vortex pull-out exit", status: "architecture_only" },
    { id: "anim_pixel_snap", name: "Pixel Disintegration", module: "animations", tier: "premium_plus", icon: "Sparkles", preview: "anim_snap_out.gif", description: "Pixel dissolve exit", status: "architecture_only" },
    { id: "anim_smoke_out", name: "Smoke Dissolve", module: "animations", tier: "premium_plus", icon: "Sparkles", preview: "anim_smoke_out.gif", description: "Smoke collapse exit", status: "architecture_only" },
    { id: "anim_slice_out", name: "Cyber Glitch Slice", module: "animations", tier: "premium_plus", icon: "Sparkles", preview: "anim_slice_out.gif", description: "Cyber slice exit", status: "architecture_only" },
    { id: "anim_page_flip", name: "3D Page Flip", module: "animations", tier: "premium_plus", icon: "BookOpen", preview: "anim_page_flip.gif", description: "3D page turn exit", status: "architecture_only" },
    { id: "anim_crt_off", name: "CRT Power Off", module: "animations", tier: "premium_plus", icon: "Sparkles", preview: "anim_crt_off.gif", description: "CRT TV shutdown effect", status: "architecture_only" },

    // ─── COMBO — FREE ───
    { id: "anim_float_drift", name: "Floating Drift", module: "animations", tier: "free", icon: "Cloud", description: "Gentle floating motion loop", panelId: "animation", status: "implemented" },
    { id: "anim_pulse", name: "Pulse / Heartbeat", module: "animations", tier: "free", icon: "Heart", description: "Rhythmic scale pulse", panelId: "animation", status: "implemented" },
    { id: "anim_wobble", name: "Basic Wobble", module: "animations", tier: "free", icon: "Move", description: "Side-to-side wobble", panelId: "animation", status: "implemented" },

    // ─── COMBO — PREMIUM ───
    { id: "anim_pendulum", name: "Pendulum Swing", module: "animations", tier: "premium", icon: "RotateCcw", description: "Pendulum swing loop", panelId: "animation", status: "implemented" },
    { id: "anim_soft_shake", name: "Soft Shake", module: "animations", tier: "premium", icon: "Vibrate", description: "Gentle shake loop", panelId: "animation", status: "implemented" },
    { id: "anim_bounce_squish", name: "Bounce Squish", module: "animations", tier: "premium", icon: "ArrowDown", description: "Bounce with squash/stretch", panelId: "animation", status: "implemented" },
    { id: "anim_hard_shake", name: "Hard Shake", module: "animations", tier: "premium", icon: "Zap", description: "Intense shake loop", panelId: "animation", status: "implemented" },

    // ─── COMBO — PREMIUM+ ───
    { id: "anim_gyro_shake", name: "Gyro Camera Shake", module: "animations", tier: "premium_plus", icon: "Sparkles", preview: "anim_gyro_shake.gif", description: "Real gyromotion handheld", status: "architecture_only" },
    { id: "anim_zerog", name: "Zero-G Float", module: "animations", tier: "premium_plus", icon: "Sparkles", preview: "anim_zerog.gif", description: "Gravity-defying floating", status: "architecture_only" },
    { id: "anim_neon_strobe", name: "Neon Strobe Pulse", module: "animations", tier: "premium_plus", icon: "Sparkles", preview: "anim_neon_strobe.gif", description: "Neon glow strobe loop", status: "architecture_only" },
    { id: "anim_beat_loop", name: "Audio-Reactive Bounce", module: "animations", tier: "premium_plus", icon: "Sparkles", preview: "anim_beat_loop.gif", description: "Beat-synced bounce loop", status: "architecture_only" },
    { id: "anim_tilt_3d", name: "Spatial 3D Tilt", module: "animations", tier: "premium_plus", icon: "Sparkles", preview: "anim_tilt_3d.gif", description: "3D perspective tilt", status: "architecture_only" },
    { id: "anim_heatwave", name: "Heatwave Distortion", module: "animations", tier: "premium_plus", icon: "Sparkles", preview: "anim_heatwave.gif", description: "Heatwave warp distortion", status: "architecture_only" },
  ],
};
