/**
 * Vorzeliqzy Feature Asset Manifest — Modules 5-8
 * Typography, Export, Audio, AI, Workflow, Studio, 3D/Spatial
 */

import type { ModuleDef } from "./feature-asset-manifest";

/* ═══════════════════════════════════════════════════════════════════
   MODULE 5: Typography & Text Animations
   ═══════════════════════════════════════════════════════════════════ */

export const TYPOGRAPHY_MODULE: ModuleDef = {
  id: "typography",
  label: "Typography",
  description: "Text tools, fonts, styles, and kinetic text animations",
  icon: "Type",
  features: [
    // ─── FREE ───
    { id: "text_fonts", name: "Basic Fonts", module: "typography", tier: "free", icon: "Type", description: "Core font selection", panelId: "text-editor", status: "implemented", parity: "Matches CapCut Free" },
    { id: "text_color_fill", name: "Solid Color Fill", module: "typography", tier: "free", icon: "PaintBucket", description: "Solid text color", panelId: "text-editor", status: "implemented", parity: "Matches CapCut Free" },
    { id: "text_stroke", name: "Outline Stroke", module: "typography", tier: "free", icon: "Pencil", description: "Text outline/border", panelId: "text-editor", status: "implemented", parity: "Matches CapCut Free" },
    { id: "text_shadow", name: "Text Shadow", module: "typography", tier: "free", icon: "Cloud", description: "Drop shadow on text", panelId: "text-editor", status: "implemented", parity: "Matches CapCut Free" },
    { id: "text_typewriter", name: "Typewriter", module: "typography", tier: "free", icon: "Type", description: "Typewriter text animation", panelId: "text-editor", status: "implemented", parity: "Matches CapCut Free" },
    { id: "text_slide_fade", name: "Slide & Fade In", module: "typography", tier: "free", icon: "ArrowRight", description: "Slide/fade text entrance", panelId: "text-editor", status: "implemented", parity: "Matches CapCut Free" },
    { id: "text_size", name: "Font Size", module: "typography", tier: "free", icon: "Type", description: "Adjustable font size", panelId: "text-editor", status: "implemented" },
    { id: "text_align", name: "Alignment", module: "typography", tier: "free", icon: "AlignLeft", description: "Text alignment controls", panelId: "text-editor", status: "implemented" },
    { id: "text_spacing", name: "Letter Spacing", module: "typography", tier: "free", icon: "ArrowLeftRight", description: "Character spacing", panelId: "text-editor", status: "implemented" },
    { id: "text_bg", name: "Text Background", module: "typography", tier: "free", icon: "Square", description: "Background behind text", panelId: "text-editor", status: "implemented" },

    // ─── PREMIUM ───
    { id: "auto_captions", name: "Auto Captions", module: "typography", tier: "premium", icon: "Captions", description: "Speech-to-text captions", panelId: "captions", status: "implemented", parity: "Matches CapCut Pro" },
    { id: "tts_voices", name: "Text-to-Speech", module: "typography", tier: "premium", icon: "Mic", description: "Persona voice synthesis", panelId: "voice-recorder", status: "implemented", parity: "Matches CapCut Pro" },
    { id: "text_gradient", name: "Gradient Text", module: "typography", tier: "premium", icon: "PaintBucket", description: "Gradient color fill", panelId: "text-editor", status: "implemented" },
    { id: "text_curved", name: "Curved Arc Text", module: "typography", tier: "premium", icon: "TrendingUp", description: "Text along a curve", panelId: "text-editor", status: "implemented" },
    { id: "text_kinetic_bounce", name: "Kinetic Bounce In", module: "typography", tier: "premium", icon: "ArrowUp", description: "Bouncy text entrance", panelId: "text-editor", status: "implemented" },
    { id: "text_glitch_in", name: "Glitch Text In", module: "typography", tier: "premium", icon: "Zap", description: "Digital glitch text entrance", panelId: "text-editor", status: "implemented" },
    { id: "text_multiline", name: "Multi-Line Layout", module: "typography", tier: "premium", icon: "AlignLeft", description: "Advanced paragraph controls", panelId: "text-editor", status: "implemented" },
    { id: "caption_timing", name: "Caption Timing", module: "typography", tier: "premium", icon: "Clock", description: "Fine-tune caption timing", panelId: "captions", status: "implemented" },

    // ─── PREMIUM+ ───
    { id: "karaoke_captions", name: "Karaoke Captions", module: "typography", tier: "premium_plus", icon: "Sparkles", preview: "text_karaoke.gif", description: "Audio-synced word highlights", panelId: "kinetic-captions", status: "architecture_only" },
    { id: "chrome_3d_text", name: "3D Chrome Text", module: "typography", tier: "premium_plus", icon: "Sparkles", preview: "text_chrome_3d.png", description: "Metallic chrome with reflections", panelId: "text-3d", status: "architecture_only" },
    { id: "ai_translate_captions", name: "AI Multi-Language", module: "typography", tier: "premium_plus", icon: "Sparkles", preview: "text_ai_translate.png", description: "Auto-translate captions + voiceover", panelId: "subtitle-translator", status: "architecture_only" },
    { id: "neon_liquid_text", name: "Neon Liquid Text", module: "typography", tier: "premium_plus", icon: "Sparkles", preview: "text_neon_liquid.gif", description: "Glowing liquid-flow text fill", status: "architecture_only" },
    { id: "brand_kit_fonts", name: "Brand Kit Fonts", module: "typography", tier: "premium_plus", icon: "Sparkles", preview: "text_brand_kit.png", description: "Custom TTF/OTF upload + brand palette", panelId: "brand-kit", status: "architecture_only" },
  ],
};

/* ═══════════════════════════════════════════════════════════════════
   MODULE 6: Export & Rendering Pipeline
   ═══════════════════════════════════════════════════════════════════ */

export const EXPORT_MODULE: ModuleDef = {
  id: "export",
  label: "Export",
  description: "Rendering pipeline from standard to professional cinema quality",
  icon: "Download",
  features: [
    // ─── FREE ───
    { id: "export_1080p_30", name: "1080p @ 30fps", module: "export", tier: "free", icon: "Monitor", description: "Standard HD export", panelId: "export", status: "implemented", parity: "Matches CapCut Free" },
    { id: "export_720p", name: "720p Export", module: "export", tier: "free", icon: "Monitor", description: "720p export option", panelId: "export", status: "implemented" },

    // ─── PREMIUM ───
    { id: "export_2k_60", name: "2K @ 60fps", module: "export", tier: "premium", icon: "Monitor", description: "2K high frame rate export", panelId: "export", status: "implemented", parity: "Matches CapCut Pro" },
    { id: "export_no_watermark", name: "No Watermark", module: "export", tier: "premium", icon: "BadgeCheck", description: "Automatic watermark removal", panelId: "export", status: "implemented", parity: "Matches CapCut Pro" },
    { id: "export_motion_blur", name: "Motion Blur Export", module: "export", tier: "premium", icon: "Zap", description: "Motion blur processing", panelId: "export", status: "implemented" },
    { id: "export_high_bitrate", name: "High Bitrate", module: "export", tier: "premium", icon: "Gauge", description: "Higher bitrate output", panelId: "export", status: "implemented" },

    // ─── PREMIUM+ ───
    { id: "export_4k_hdr", name: "4K HDR ProRes", module: "export", tier: "premium_plus", icon: "Sparkles", description: "4K 60/120fps HDR export", status: "architecture_only" },
    { id: "export_custom_bitrate", name: "Custom Bitrate", module: "export", tier: "premium_plus", icon: "Sparkles", description: "Up to 100 Mbps pro cinema", status: "architecture_only" },
    { id: "export_batch_multi", name: "Batch Multi-Ratio", module: "export", tier: "premium_plus", icon: "Sparkles", description: "Simultaneous 9:16+16:9+1:1", status: "architecture_only" },
    { id: "export_cloud_render", name: "Cloud Render", module: "export", tier: "premium_plus", icon: "Sparkles", description: "Distributed cloud acceleration", status: "architecture_only" },
    { id: "export_alpha", name: "Alpha Channel Export", module: "export", tier: "premium_plus", icon: "Sparkles", description: "Transparent GIF + ProRes 4444", status: "architecture_only" },
  ],
};

/* ═══════════════════════════════════════════════════════════════════
   MODULE 7: Audio
   ═══════════════════════════════════════════════════════════════════ */

export const AUDIO_MODULE: ModuleDef = {
  id: "audio",
  label: "Audio",
  description: "Audio editing, mixing, effects, and AI audio tools",
  icon: "Music",
  features: [
    // ─── FREE ───
    { id: "audio_music", name: "Music Library", module: "audio", tier: "free", icon: "Music", description: "Built-in music tracks", panelId: "music-library", status: "implemented" },
    { id: "audio_sfx", name: "Sound Effects", module: "audio", tier: "free", icon: "Volume2", description: "SFX library", panelId: "music-library", status: "implemented" },
    { id: "audio_voiceover", name: "Voiceover", module: "audio", tier: "free", icon: "Mic", description: "Record voiceover", panelId: "voice-recorder", status: "implemented" },
    { id: "audio_fade", name: "Audio Fade", module: "audio", tier: "free", icon: "ArrowDown", description: "Fade in/out", panelId: "audio-controls", status: "implemented" },
    { id: "audio_eq", name: "EQ", module: "audio", tier: "free", icon: "SlidersHorizontal", description: "Basic equalizer", panelId: "audio-controls", status: "implemented" },
    { id: "audio_pan", name: "Pan", module: "audio", tier: "free", icon: "ArrowLeftRight", description: "Left/right stereo pan", panelId: "audio-controls", status: "implemented" },
    { id: "audio_ducking", name: "Auto Ducking", module: "audio", tier: "free", icon: "ArrowDown", description: "Auto-attenuate music for voice", panelId: "audio-mixer", status: "implemented" },
    { id: "audio_beat_sync", name: "Beat Sync", module: "audio", tier: "free", icon: "Music", description: "Snap clips to beats", panelId: "beat-workflow", status: "implemented" },
    { id: "audio_mixer", name: "Audio Mixer", module: "audio", tier: "free", icon: "SlidersHorizontal", description: "Multi-track mixer", panelId: "audio-mixer", status: "implemented" },
    { id: "audio_waveform", name: "Waveform Display", module: "audio", tier: "free", icon: "Activity", description: "Audio waveform visualization", panelId: "audio-viz", status: "implemented" },

    // ─── PREMIUM ───
    { id: "audio_compressor", name: "Compressor", module: "audio", tier: "premium", icon: "Gauge", description: "Dynamic range compression", panelId: "audio-controls", status: "implemented" },
    { id: "audio_multiband_eq", name: "Multiband EQ", module: "audio", tier: "premium", icon: "SlidersHorizontal", description: "Advanced parametric EQ", panelId: "audio-controls", status: "implemented" },
    { id: "audio_noise_reduction", name: "Noise Reduction", module: "audio", tier: "premium", icon: "VolumeX", description: "Background noise removal", panelId: "video-enhance", status: "implemented" },
    { id: "audio_voice_enhance", name: "Voice Enhancement", module: "audio", tier: "premium", icon: "Mic", description: "Voice clarity boost", panelId: "audio-controls", status: "implemented" },
    { id: "audio_pitch", name: "Pitch Control", module: "audio", tier: "premium", icon: "Music", description: "Pitch shift up/down", panelId: "audio-controls", status: "implemented" },
    { id: "audio_limiter", name: "Limiter", module: "audio", tier: "premium", icon: "Shield", description: "Brick-wall limiter", panelId: "audio-controls", status: "implemented" },
    { id: "audio_loudness", name: "Loudness Norm", module: "audio", tier: "premium", icon: "Gauge", description: "EBU R128 loudness", panelId: "audio-controls", status: "implemented" },

    // ─── PREMIUM+ ───
    { id: "ai_audio_isolation", name: "AI Audio Isolation", module: "audio", tier: "premium_plus", icon: "Sparkles", description: "Isolate stems from mix", status: "architecture_only" },
    { id: "ai_sound_designer", name: "AI Sound Designer", module: "audio", tier: "premium_plus", icon: "Sparkles", description: "AI event-to-SFX mapping", panelId: "ai-sound-designer", status: "architecture_only" },
    { id: "ai_voice_workflows", name: "AI Voice Workflows", module: "audio", tier: "premium_plus", icon: "Sparkles", description: "AI voice generation & control", panelId: "ai-mix-engineer", status: "architecture_only" },
    { id: "ai_music_composer", name: "AI Music Composer", module: "audio", tier: "premium_plus", icon: "Sparkles", description: "AI-generated music scores", panelId: "ai-score-director", status: "architecture_only" },
    { id: "neural_lipsync", name: "Neural Lip-Sync", module: "audio", tier: "premium_plus", icon: "Sparkles", description: "AI lip-sync dubbing", status: "architecture_only" },
  ],
};

/* ═══════════════════════════════════════════════════════════════════
   MODULE 8: AI Tools
   ═══════════════════════════════════════════════════════════════════ */

export const AI_MODULE: ModuleDef = {
  id: "ai",
  label: "AI Tools",
  description: "AI-powered editing, generation, and intelligent automation",
  icon: "Sparkles",
  features: [
    // ─── FREE ───
    { id: "ai_auto_enhance", name: "Auto Enhance", module: "ai", tier: "free", icon: "Sparkles", description: "One-tap quality boost", panelId: "ai", status: "implemented" },
    { id: "ai_auto_edit", name: "Auto Edit", module: "ai", tier: "free", icon: "Sparkles", description: "AI editing suggestions", panelId: "auto-edit", status: "implemented" },
    { id: "ai_auto_captions", name: "Auto Captions", module: "ai", tier: "free", icon: "Sparkles", description: "Speech-to-text captions", panelId: "captions", status: "implemented" },
    { id: "ai_smart_cut", name: "Smart Cut", module: "ai", tier: "free", icon: "Sparkles", description: "Scene/silence detection", panelId: "smart-cut", status: "implemented" },
    { id: "ai_bg_removal", name: "Background Removal", module: "ai", tier: "free", icon: "Sparkles", description: "Auto background removal", panelId: "cutout", status: "implemented" },
    { id: "ai_voice_changer", name: "Voice Changer", module: "ai", tier: "free", icon: "Sparkles", description: "AI voice transformation", panelId: "voice-changer", status: "implemented" },

    // ─── PREMIUM ───
    { id: "ai_motion_tracking", name: "Motion Tracking", module: "ai", tier: "premium", icon: "Sparkles", description: "Object & face tracking", panelId: "motion-tracking", status: "implemented" },
    { id: "ai_video_enhance", name: "Video Enhancement", module: "ai", tier: "premium", icon: "Sparkles", description: "Sharpen, denoise, upscale", panelId: "video-enhance", status: "implemented" },
    { id: "ai_stabilize", name: "Stabilization", module: "ai", tier: "premium", icon: "Sparkles", description: "Smooth shaky footage", panelId: "stabilize", status: "implemented" },
    { id: "ai_chroma_key", name: "Chroma Key AI", module: "ai", tier: "premium", icon: "Sparkles", description: "Intelligent green screen", panelId: "chroma-key", status: "implemented" },
    { id: "ai_color_match", name: "AI Color Match", module: "ai", tier: "premium", icon: "Sparkles", description: "Match color between clips", status: "implemented" },
    { id: "ai_quick_edit", name: "Quick Edit", module: "ai", tier: "premium", icon: "Sparkles", description: "AI-powered automatic editing", panelId: "quick-edit", status: "implemented" },

    // ─── PREMIUM+ ───
    { id: "ai_director", name: "AI Director", module: "ai", tier: "premium_plus", icon: "Sparkles", description: "AI editing direction & analysis", panelId: "ai-director", status: "architecture_only" },
    { id: "ai_storyboard", name: "AI Storyboard", module: "ai", tier: "premium_plus", icon: "Sparkles", description: "Text → shot storyboard", panelId: "storyboard", status: "architecture_only" },
    { id: "ai_scene_gen", name: "AI Scene Generation", module: "ai", tier: "premium_plus", icon: "Sparkles", description: "Generate video scenes from text", panelId: "ai-generative", status: "architecture_only" },
    { id: "ai_long_to_short", name: "Long → Short", module: "ai", tier: "premium_plus", icon: "Sparkles", description: "Convert long to short clips", panelId: "ai-long-to-short", status: "architecture_only" },
    { id: "ai_podcast", name: "AI Podcast Studio", module: "ai", tier: "premium_plus", icon: "Sparkles", description: "AI podcast editing", panelId: "ai-podcast", status: "architecture_only" },
    { id: "ai_production", name: "AI Production Studio", module: "ai", tier: "premium_plus", icon: "Sparkles", description: "Idea to export pipeline", panelId: "ai-production-center", status: "architecture_only" },
    { id: "ai_content_factory", name: "Content Factory", module: "ai", tier: "premium_plus", icon: "Sparkles", description: "Multi-format from one project", panelId: "ai-content-factory", status: "architecture_only" },
    { id: "ai_creative_director", name: "AI Creative Director", module: "ai", tier: "premium_plus", icon: "Sparkles", description: "AI creative analysis", panelId: "ai-creative-director", status: "architecture_only" },
  ],
};

/* ═══════════════════════════════════════════════════════════════════
   MODULE 9: Workflow & Studio
   ═══════════════════════════════════════════════════════════════════ */

export const WORKFLOW_MODULE: ModuleDef = {
  id: "workflow",
  label: "Workflow",
  description: "Project management, collaboration, and production tools",
  icon: "FolderOpen",
  features: [
    { id: "wf_project_mgr", name: "Project Manager", module: "workflow", tier: "free", icon: "FolderOpen", description: "Project settings & versions", panelId: "project-manager", status: "implemented" },
    { id: "wf_media_bin", name: "Media Bin", module: "workflow", tier: "free", icon: "Film", description: "Media library", panelId: "media-bin", status: "implemented" },
    { id: "wf_presets", name: "Presets", module: "workflow", tier: "free", icon: "Bookmark", description: "Save & load presets", panelId: "presets", status: "implemented" },
    { id: "wf_shortcuts", name: "Shortcuts", module: "workflow", tier: "free", icon: "Keyboard", description: "Keyboard shortcuts", panelId: "shortcuts", status: "implemented" },
    { id: "wf_performance", name: "Performance", module: "workflow", tier: "free", icon: "Gauge", description: "Quality & proxy settings", panelId: "performance", status: "implemented" },
    { id: "wf_export_panel", name: "Export Panel", module: "workflow", tier: "free", icon: "Download", description: "Export settings", panelId: "export", status: "implemented" },
    { id: "wf_storyboard", name: "Storyboard", module: "workflow", tier: "free", icon: "LayoutGrid", description: "Visual planning", panelId: "storyboard", status: "implemented" },
    { id: "wf_quick_create", name: "Quick Create", module: "workflow", tier: "free", icon: "Zap", description: "Auto montage", panelId: "quick-create", status: "implemented" },
    { id: "wf_templates", name: "Templates", module: "workflow", tier: "free", icon: "LayoutTemplate", description: "Edit templates", panelId: "templates", status: "implemented" },
    { id: "wf_font_mgr", name: "Font Manager", module: "workflow", tier: "free", icon: "Type", description: "Import/manage fonts", panelId: "font-manager", status: "implemented" },
    { id: "wf_aspect_ratio", name: "Aspect Ratio", module: "workflow", tier: "free", icon: "RectangleHorizontal", description: "Convert aspect ratios", panelId: "aspect-converter", status: "implemented" },
    { id: "wf_backup", name: "Backup", module: "workflow", tier: "free", icon: "HardDrive", description: "Local project backup", panelId: "project-backup", status: "implemented" },
    { id: "wf_multicam", name: "Multi-Camera", module: "workflow", tier: "premium", icon: "Camera", description: "Sync camera angles", panelId: "multicam", status: "implemented" },
    { id: "wf_compound", name: "Compound Clips", module: "workflow", tier: "premium", icon: "Group", description: "Group clips together", panelId: "compound-clips", status: "implemented" },
    { id: "wf_cloud_sync", name: "Cloud Sync", module: "workflow", tier: "premium_plus", icon: "Cloud", description: "Cross-device workflow", panelId: "cloud-sync", status: "architecture_only" },
    { id: "wf_collab", name: "Collaboration", module: "workflow", tier: "premium_plus", icon: "Users", description: "Real-time team editing", panelId: "collaborative", status: "architecture_only" },
    { id: "wf_team", name: "Team Workspaces", module: "workflow", tier: "premium_plus", icon: "Users", description: "Shared workspace", panelId: "team-workspaces", status: "architecture_only" },
    { id: "wf_batch", name: "Batch Processing", module: "workflow", tier: "premium_plus", icon: "Layers", description: "Process multiple clips", panelId: "batch-processing", status: "architecture_only" },
    { id: "wf_macros", name: "Editing Macros", module: "workflow", tier: "premium_plus", icon: "Workflow", description: "Reusable workflows", panelId: "editing-macros", status: "architecture_only" },
  ],
};

export const STUDIO_MODULE: ModuleDef = {
  id: "studio",
  label: "Studio",
  description: "Creative studio tools: overlays, masks, compositing, and photo editing",
  icon: "Layers",
  features: [
    { id: "st_overlay", name: "Overlay", module: "studio", tier: "free", icon: "Layers", description: "PiP compositing", panelId: "overlay", status: "implemented" },
    { id: "st_masks", name: "Masks", module: "studio", tier: "free", icon: "Square", description: "Shape masks", panelId: "mask", status: "implemented" },
    { id: "st_background", name: "Background", module: "studio", tier: "free", icon: "PaintBucket", description: "Background tools", panelId: "background", status: "implemented" },
    { id: "st_blend_modes", name: "Blend Modes", module: "studio", tier: "free", icon: "Blend", description: "Layer compositing", panelId: "blend-modes", status: "implemented" },
    { id: "st_stickers", name: "Stickers", module: "studio", tier: "free", icon: "Smile", description: "Visual elements", panelId: "stickers", status: "implemented" },
    { id: "st_drawing", name: "Drawing", module: "studio", tier: "free", icon: "PenTool", description: "Annotate & draw", panelId: "drawing", status: "implemented" },
    { id: "st_collage", name: "Collage", module: "studio", tier: "free", icon: "LayoutGrid", description: "Multi-image layouts", panelId: "collage", status: "implemented" },
    { id: "st_photo_studio", name: "Photo Studio", module: "studio", tier: "free", icon: "Image", description: "Photo editing workspace", panelId: "photo-studio", status: "implemented" },
    { id: "st_photo_motion", name: "Photo Motion", module: "studio", tier: "free", icon: "Film", description: "Photos → animated video", panelId: "photo-motion", status: "implemented" },
    { id: "st_chroma_key", name: "Chroma Key", module: "studio", tier: "free", icon: "Palette", description: "Green screen keying", panelId: "chroma-key", status: "implemented" },
    { id: "st_brand_kit", name: "Brand Kit", module: "studio", tier: "free", icon: "Palette", description: "Save logos, colors, fonts", panelId: "brand-kit", status: "implemented" },
    { id: "st_frame_border", name: "Frame & Border", module: "studio", tier: "free", icon: "RectangleHorizontal", description: "Cinematic frames", panelId: "frame-border", status: "implemented" },
  ],
};

export const MOTION_3D_MODULE: ModuleDef = {
  id: "3d_spatial",
  label: "3D & Spatial",
  description: "3D effects, spatial editing, and next-generation creation",
  icon: "Box",
  features: [
    // ─── FREE ───
    { id: "m_keyframes", name: "Keyframe Editor", module: "3d_spatial", tier: "free", icon: "Diamond", description: "Basic keyframe editing", panelId: "keyframe-editor", status: "implemented" },
    { id: "m_animation", name: "Animation Presets", module: "3d_spatial", tier: "free", icon: "MoveRight", description: "In/out/combined presets", panelId: "animation", status: "implemented" },
    { id: "m_motion_presets", name: "Motion Presets", module: "3d_spatial", tier: "free", icon: "Zap", description: "Ready-made motion effects", panelId: "motion-presets", status: "implemented" },
    { id: "m_transform", name: "Transform", module: "3d_spatial", tier: "free", icon: "Move", description: "Position, scale, rotation", panelId: "transform", status: "implemented" },
    { id: "m_motion_path", name: "Motion Path", module: "3d_spatial", tier: "free", icon: "Spline", description: "Draw custom paths", panelId: "motion-path", status: "implemented" },

    // ─── PREMIUM ───
    { id: "m_graph_editor", name: "Graph Editor", module: "3d_spatial", tier: "premium", icon: "TrendingUp", description: "Bézier curve editor", panelId: "motion-graph", status: "implemented" },
    { id: "m_bezier_kf", name: "Bézier Keyframes", module: "3d_spatial", tier: "premium", icon: "Spline", description: "Visual curve handles", panelId: "bezier-keyframe-editor", status: "implemented" },
    { id: "m_speed_curve", name: "Speed Curve", module: "3d_spatial", tier: "premium", icon: "Gauge", description: "Speed ramping curves", panelId: "speed-curve-editor", status: "implemented" },
    { id: "m_camera", name: "Virtual Camera", module: "3d_spatial", tier: "premium", icon: "Camera", description: "Camera movement system", panelId: "virtual-camera", status: "implemented" },
    { id: "m_tracking", name: "Motion Tracking", module: "3d_spatial", tier: "premium", icon: "Crosshair", description: "Track objects & faces", panelId: "motion-tracking", status: "implemented" },
    { id: "m_layer_parenting", name: "Layer Parenting", module: "3d_spatial", tier: "premium", icon: "GitBranch", description: "Parent/child layers", panelId: "layer-parenting", status: "implemented" },
    { id: "m_particles", name: "Particles", module: "3d_spatial", tier: "premium_plus", icon: "Sparkles", description: "Advanced particle system", panelId: "advanced-particles", status: "implemented" },

    // ─── PREMIUM+ ───
    { id: "m_3d_layers", name: "3D Layers", module: "3d_spatial", tier: "premium_plus", icon: "Box", description: "3D depth layers", status: "architecture_only" },
    { id: "m_parallax", name: "Parallax", module: "3d_spatial", tier: "premium_plus", icon: "Sparkles", description: "Depth-based parallax", status: "architecture_only" },
    { id: "m_spatial_camera", name: "Spatial Camera", module: "3d_spatial", tier: "premium_plus", icon: "Sparkles", description: "3D spatial camera", status: "architecture_only" },
    { id: "m_ai_animation", name: "AI Animation", module: "3d_spatial", tier: "premium_plus", icon: "Sparkles", description: "AI-generated animations", status: "architecture_only" },
    { id: "m_ai_camera", name: "AI Camera", module: "3d_spatial", tier: "premium_plus", icon: "Sparkles", description: "Intelligent auto-framing", status: "architecture_only" },
  ],
};
