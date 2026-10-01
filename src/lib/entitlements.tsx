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

/**
 * Centralized entitlement system for Vorzeliqzy.
 *
 * FREE-FIRST DESIGN:
 *   Free  = Complete editor — full multi-track timeline, effects, text, audio, captions, AI, export
 *   Premium = Professional upgrade — advanced HSL, curves, color wheels, advanced AI, batch, multicam, 2K/60fps
 *   Premium+ = Ultimate creator — VFX stacks, motion graphs, advanced AI editing, 4K, cloud sync, priority AI
 *
 * No payment provider is connected yet, so this NEVER reports a confirmed purchase —
 * upgrades end in an honest "payments not connected" state.
 */

export type Tier = "free" | "premium" | "premium_plus";

export type SubscriptionStatus =
  "none" | "upgrading" | "active" | "failed" | "cancelled" | "expired" | "preview";

export type EntitlementSource = "none" | "purchase" | "preview";

export const TIER_ORDER: Record<Tier, number> = {
  free: 0,
  premium: 1,
  premium_plus: 2,
};

export const TIER_LABEL: Record<Tier, string> = {
  free: "Free",
  premium: "Premium",
  premium_plus: "Premium+",
};

export const TIER_TAGLINE: Record<Tier, string> = {
  free: "Full editing essentials",
  premium: "Advanced creator tools",
  premium_plus: "Ultimate creative studio",
};

export const PLANS = {
  free: {
    tier: "free" as Tier,
    label: "Free",
    tagline: "Full editing essentials",
    price: 0,
    priceLabel: "₹0",
  },
  premium: {
    tier: "premium" as Tier,
    label: "Premium",
    tagline: "Advanced creator tools",
    price: 129,
    priceLabel: "₹129",
  },
  premium_plus: {
    tier: "premium_plus" as Tier,
    label: "Premium+",
    tagline: "Ultimate creative studio",
    price: 379,
    priceLabel: "₹379",
    originalPrice: 499,
    originalPriceLabel: "₹499",
  },
};

export const PAYMENTS_CONNECTED = false;

// ── Feature slugs ──────────────────────────────────────────────────────────

export type FeatureSlug =
  // ── TIMELINE & EDITING (all free) ──
  | "multi_track_timeline"
  | "unlimited_clips"
  | "split_trim_crop"
  | "rotate_resize"
  | "duplicate_replace"
  | "freeze_reverse"
  | "detach_extract_audio"
  | "basic_speed"
  | "basic_speed_curves"
  | "basic_transitions"
  | "basic_animations"
  | "basic_keyframes"
  | "basic_masking"
  | "basic_chroma_key"
  | "picture_in_picture"
  | "overlays"
  | "blend_modes"
  | "opacity"
  | "transform_controls"
  | "undo_redo"
  | "autosave"
  | "project_recovery"
  | "copy_paste"
  | "copy_paste_attributes"

  // ── COLOR & FILTERS (all free) ──
  | "brightness_contrast"
  | "saturation_temperature"
  | "highlights_shadows"
  | "sharpen_fade_vignette"
  | "basic_curves"
  | "free_filter_collection"
  | "free_color_presets"

  // ── EFFECTS (free library) ──
  | "free_effects_library"
  | "shake_effects"
  | "flash_effects"
  | "zoom_effects"
  | "blur_effects"
  | "rgb_effects"
  | "glitch_effects"
  | "distortion_effects"
  | "glow_effects"
  | "light_effects"
  | "retro_effects"
  | "film_grain_effects"
  | "vhs_style_effects"
  | "particle_effects"
  | "atmosphere_effects"
  | "energy_effects"

  // ── ANIMATIONS (free) ──
  | "in_animations"
  | "out_animations"
  | "in_out_animations"
  | "zoom_slide_animations"
  | "fade_shake_animations"
  | "bounce_rotation_animations"

  // ── TEXT (free) ──
  | "full_text_editor"
  | "multiple_fonts"
  | "font_size_color"
  | "stroke_shadow_background"
  | "text_alignment_spacing"
  | "text_animations"
  | "basic_text_presets"
  | "basic_text_keyframes"

  // ── CAPTIONS (free) ──
  | "auto_captions"
  | "manual_captions"
  | "caption_editing_timing"
  | "multiple_caption_styles"
  | "basic_caption_animations"
  | "subtitle_import_export"

  // ── AUDIO (free) ──
  | "audio_tracks"
  | "music_sfx"
  | "voice_recording"
  | "volume_fade"
  | "basic_eq"
  | "basic_noise_reduction"
  | "basic_voice_enhancement"
  | "waveforms"
  | "basic_beat_detection"

  // ── STICKERS & GRAPHICS (free) ──
  | "free_stickers"
  | "emojis_shapes_arrows"
  | "basic_animated_elements"
  | "image_overlays"

  // ── BACKGROUND (free) ──
  | "solid_color_backgrounds"
  | "gradient_backgrounds"
  | "image_video_backgrounds"
  | "basic_background_removal"
  | "basic_chroma_key_bg"

  // ── AI (free with limits) ──
  | "ai_auto_captions"
  | "ai_background_removal"
  | "ai_smart_cut"
  | "ai_silence_detection"
  | "ai_scene_detection"
  | "ai_auto_reframe"
  | "ai_basic_enhancement"

  // ── EXPORT (free) ──
  | "export_720p"
  | "export_1080p"

  // ── NEW FREE FEATURES ──
  | "multicam_basic"
  | "photo_to_video"
  | "custom_fonts"
  | "aspect_ratio_conversion"
  | "thumbnail_maker"
  | "subtitle_translation"
  | "local_project_backup"
  | "standard_frame_rates"
  | "no_watermark"

  // ── ASSET LIBRARY (free) ──
  | "free_filters"
  | "free_effects"
  | "free_transitions"
  | "free_animations"
  | "free_fonts"
  | "free_stickers_assets"
  | "free_music"
  | "free_sfx"
  | "free_templates"
  | "free_backgrounds"

  // ── EXISTING FLAGSHIP FEATURES ──
  | "ai_editor_basic"
  | "storyboard_basic"
  | "broll_recommendations"
  | "record_basic"
  | "screen_record_basic"
  | "present_basic"
  | "collab_basic"
  | "review_basic"
  | "asset_library_basic"
  | "brandkit_basic"
  | "content_pack_basic"
  | "creator_dashboard"
  | "quick_create"
  | "smart_starter"
  | "creator_modes"

  // ══════════════════════════════════════════════════════════════════════════
  // ═══ PREMIUM FEATURES ═══
  // ══════════════════════════════════════════════════════════════════════════

  // ── Advanced color ──
  | "advanced_hsl"
  | "advanced_curves"
  | "color_wheels"
  | "advanced_color_grading"
  | "advanced_filters"

  // ── Advanced editing ──
  | "larger_effects_library"
  | "advanced_vfx"
  | "advanced_transitions"
  | "advanced_motion_effects"
  | "advanced_masking"
  | "advanced_tracking"
  | "advanced_keyframe_graphs"
  | "advanced_speed_curves"

  // ── Advanced audio ──
  | "vocal_isolation"
  | "advanced_noise_reduction"
  | "advanced_audio_processing"

  // ── Advanced captions ──
  | "advanced_captions"

  // ── Advanced AI ──
  | "advanced_ai_tools"

  // ── Advanced workflow ──
  | "batch_editing"
  | "multicam_sync"
  | "custom_presets"
  | "larger_asset_library"

  // ── NEW PREMIUM FEATURES ──
  | "lut_import"
  | "ai_color_matching"
  | "motion_blur"
  | "3d_camera_effects"
  | "advanced_stabilization"
  | "advanced_speed_ramp"
  | "smart_hdr"

  // ── Export ──
  | "export_2k"
  | "export_60fps"
  | "higher_quality_processing"
  | "advanced_export_controls"

  // ── Advanced flagship ──
  | "ai_editor_advanced"
  | "storyboard_advanced"
  | "broll_expanded"
  | "record_advanced"
  | "screen_record_advanced"
  | "present_advanced"
  | "collab_advanced"
  | "review_advanced"
  | "asset_library_advanced"
  | "brandkit_multi"
  | "content_pack_expanded"

  // ══════════════════════════════════════════════════════════════════════════
  // ═══ PREMIUM+ FEATURES ═══
  // ══════════════════════════════════════════════════════════════════════════

  // ── Complete VFX system ──
  | "complete_vfx_system"
  | "full_vfx_stacks"
  | "advanced_particle_effects"
  | "advanced_motion_graph"
  | "advanced_tracking_pro"

  // ── Advanced AI ──
  | "advanced_ai_editing"
  | "ai_assisted_rough_cut"
  | "ai_advanced_enhancement"
  | "ai_relight"
  | "priority_ai"

  // ── Professional audio ──
  | "full_professional_audio"

  // ── Professional color ──
  | "full_professional_color"

  // ── Advanced processing ──
  | "advanced_stabilization"
  | "advanced_upscaling"
  | "frame_interpolation"

  // ── Cloud & collaboration ──
  | "cloud_sync"
  | "cloud_versioning"
  | "team_projects"

  // ── NEW PREMIUM+ FEATURES ──
  | "ai_director"
  | "ai_story_builder"
  | "ai_long_to_short"
  | "ai_podcast_studio"
  | "ai_scene_relighting"
  | "ai_generative_video"
  | "ai_generative_backgrounds"
  | "ai_object_replacement"
  | "ai_style_transformation"
  | "ai_subject_consistency"
  | "ai_broll_generator"
  | "ai_music_composer"
  | "ai_sound_design"
  | "ai_voice_director"
  | "advanced_multilingual_dubbing"
  | "ai_lipsync_dubbing"
  | "ai_video_upscaling"
  | "advanced_frame_interpolation"
  | "3d_text_titles"
  | "advanced_particle_system"
  | "advanced_camera_effects"
  | "collaborative_editing"
  | "advanced_motion_graphics"
  | "priority_ai"
  | "project_version_history"
  | "batch_processing"
  | "export_queue"

  // ── Export ──
  | "export_4k"
  | "advanced_codec_controls"
  | "advanced_bitrate_controls"

  // ── Advanced flagship ──
  | "ai_editor_full"
  | "storyboard_ai"
  | "broll_generation"
  | "record_pro"
  | "present_full"
  | "collab_pro"
  | "brandkit_advanced"
  | "content_pack_full"
  | "script_to_video"
  | "ai_image_generator"
  | "ai_image_expander"

  // ── ANIMATION STUDIO ──
  // Free
  | "anim_height_chart"
  | "anim_xsheet"
  | "anim_blocking"
  | "anim_animatic"
  | "anim_model_sheets"
  | "anim_perspective_guides"
  | "anim_exposure_controls"
  | "anim_asset_management"
  | "anim_timeline_sync"
  | "anim_production_notes"
  | "anim_frame_drawing"
  | "anim_brush_presets"
  | "anim_vector_shapes"
  | "anim_bezier_editor"
  | "anim_motion_paths"
  | "anim_curve_editor"
  | "anim_character_rig"
  // Batch 3 — Camera & Scene
  | "anim_camera_keyframes"
  | "anim_scene_duration"
  | "anim_basic_transitions"
  | "anim_parallax_depth"
  | "anim_multicam"
  | "anim_advanced_transitions"
  | "anim_depth_of_field"
  | "anim_camera_3d"
  | "anim_environment_gen"
  | "anim_pro_tools"
  // Batch 4 — Effects & Motion (free panel hosting gated sub-systems;
  // tier policy: see src/lib/animation-studio/tier-roadmap.ts)
  | "anim_motion_fx"
  // Premium
  | "anim_script_storyboard"
  | "anim_color_palette"
  | "anim_multiplane_camera"
  | "anim_lipsync_preview"
  | "anim_dependency_graph"
  | "anim_vectorizer"
  | "anim_lens_simulator"
  // Premium+
  | "anim_3d_turnaround"

  // ── PHASE 8 — NEW FEATURES ──
  // Free
  | "basic_motion_graphics"
  | "basic_title_builder"
  | "basic_video_quality"
  | "basic_publishing"
  | "basic_edit_check"
  | "basic_video_scopes"
  | "workspace_customization"
  // Premium
  | "advanced_motion_graphics_pro"
  | "advanced_title_designer"
  | "video_restoration"
  | "media_quality_analyzer"
  | "professional_video_scopes"
  | "advanced_publishing"
  | "advanced_workspace_system"
  // Premium+
  | "ai_edit_critique"
  | "ai_retention_assistant"
  | "ai_hook_generator"
  | "ai_pacing_assistant"
  | "ai_visual_style_assistant"
  | "ai_music_matcher"
  | "ai_transition_assistant"
  | "ai_continuity_checker"
  | "ai_story_structure"
  | "ai_content_repurposer"
  | "ai_thumbnail_director"
  | "ai_creator_assistant"
  | "ai_project_health_check"
  | "ai_creative_director"
  | "team_workspaces"
  | "timeline_comments"
  | "review_mode"
  | "cloud_project_history";

/** Minimum tier required for each feature slug. */
export const FEATURE_TIERS: Record<FeatureSlug, Tier> = {
  // ═══ FREE — Complete editor ═══
  // Timeline & editing
  multi_track_timeline: "free",
  unlimited_clips: "free",
  split_trim_crop: "free",
  rotate_resize: "free",
  duplicate_replace: "free",
  freeze_reverse: "free",
  detach_extract_audio: "free",
  basic_speed: "free",
  basic_speed_curves: "free",
  basic_transitions: "free",
  basic_animations: "free",
  basic_keyframes: "free",
  basic_masking: "free",
  basic_chroma_key: "free",
  picture_in_picture: "free",
  overlays: "free",
  blend_modes: "free",
  opacity: "free",
  transform_controls: "free",
  undo_redo: "free",
  autosave: "free",
  project_recovery: "free",
  copy_paste: "free",
  copy_paste_attributes: "free",

  // Color & filters
  brightness_contrast: "free",
  saturation_temperature: "free",
  highlights_shadows: "free",
  sharpen_fade_vignette: "free",
  basic_curves: "free",
  free_filter_collection: "free",
  free_color_presets: "free",

  // Effects
  free_effects_library: "free",
  shake_effects: "free",
  flash_effects: "free",
  zoom_effects: "free",
  blur_effects: "free",
  rgb_effects: "free",
  glitch_effects: "free",
  distortion_effects: "free",
  glow_effects: "free",
  light_effects: "free",
  retro_effects: "free",
  film_grain_effects: "free",
  vhs_style_effects: "free",
  particle_effects: "free",
  atmosphere_effects: "free",
  energy_effects: "free",

  // Animations
  in_animations: "free",
  out_animations: "free",
  in_out_animations: "free",
  zoom_slide_animations: "free",
  fade_shake_animations: "free",
  bounce_rotation_animations: "free",

  // Text
  full_text_editor: "free",
  multiple_fonts: "free",
  font_size_color: "free",
  stroke_shadow_background: "free",
  text_alignment_spacing: "free",
  text_animations: "free",
  basic_text_presets: "free",
  basic_text_keyframes: "free",

  // Captions
  auto_captions: "free",
  manual_captions: "free",
  caption_editing_timing: "free",
  multiple_caption_styles: "free",
  basic_caption_animations: "free",
  subtitle_import_export: "free",

  // Audio
  audio_tracks: "free",
  music_sfx: "free",
  voice_recording: "free",
  volume_fade: "free",
  basic_eq: "free",
  basic_noise_reduction: "free",
  basic_voice_enhancement: "free",
  waveforms: "free",
  basic_beat_detection: "free",

  // Stickers & graphics
  free_stickers: "free",
  emojis_shapes_arrows: "free",
  basic_animated_elements: "free",
  image_overlays: "free",

  // Background
  solid_color_backgrounds: "free",
  gradient_backgrounds: "free",
  image_video_backgrounds: "free",
  basic_background_removal: "free",
  basic_chroma_key_bg: "free",

  // AI
  ai_auto_captions: "free",
  ai_background_removal: "free",
  ai_smart_cut: "free",
  ai_silence_detection: "free",
  ai_scene_detection: "free",
  ai_auto_reframe: "free",
  ai_basic_enhancement: "free",

  // Export
  export_720p: "free",
  export_1080p: "free",
  standard_frame_rates: "free",
  no_watermark: "free",

  // Asset library
  free_filters: "free",
  free_effects: "free",
  free_transitions: "free",
  free_animations: "free",
  free_fonts: "free",
  free_stickers_assets: "free",
  free_music: "free",
  free_sfx: "free",
  free_templates: "free",
  free_backgrounds: "free",

  // Existing flagship — free
  ai_editor_basic: "free",
  storyboard_basic: "free",
  broll_recommendations: "free",
  record_basic: "free",
  screen_record_basic: "free",
  present_basic: "free",
  collab_basic: "free",
  review_basic: "free",
  asset_library_basic: "free",
  brandkit_basic: "free",
  content_pack_basic: "free",
  creator_dashboard: "free",
  quick_create: "free",
  smart_starter: "free",
  creator_modes: "free",

  // ═══ PREMIUM — Professional upgrade ═══
  advanced_hsl: "premium",
  advanced_curves: "premium",
  color_wheels: "premium",
  advanced_color_grading: "premium",
  advanced_filters: "premium",
  larger_effects_library: "premium",
  advanced_vfx: "premium",
  advanced_transitions: "premium",
  advanced_motion_effects: "premium",
  advanced_masking: "premium",
  advanced_tracking: "premium",
  advanced_keyframe_graphs: "premium",
  advanced_speed_curves: "premium",
  vocal_isolation: "premium",
  advanced_noise_reduction: "premium",
  advanced_audio_processing: "premium",
  advanced_captions: "premium",
  advanced_ai_tools: "premium",
  batch_editing: "premium",
  multicam_sync: "premium",
  custom_presets: "premium",
  larger_asset_library: "premium",
  export_2k: "premium",
  export_60fps: "premium",
  higher_quality_processing: "premium",
  advanced_export_controls: "premium",
  ai_editor_advanced: "premium",
  storyboard_advanced: "premium",
  broll_expanded: "premium",
  record_advanced: "premium",
  screen_record_advanced: "premium",
  present_advanced: "premium",
  collab_advanced: "premium",
  review_advanced: "premium",
  asset_library_advanced: "premium",
  brandkit_multi: "premium",
  content_pack_expanded: "premium",

  // ═══ PREMIUM+ — Ultimate creator ═══
  complete_vfx_system: "premium_plus",
  full_vfx_stacks: "premium_plus",
  advanced_particle_effects: "premium_plus",
  advanced_motion_graph: "premium_plus",
  advanced_tracking_pro: "premium_plus",
  advanced_ai_editing: "premium_plus",
  ai_assisted_rough_cut: "premium_plus",
  ai_advanced_enhancement: "premium_plus",
  ai_relight: "premium_plus",
  priority_ai: "premium_plus",
  full_professional_audio: "premium_plus",
  full_professional_color: "premium_plus",
  advanced_stabilization: "premium_plus",
  advanced_upscaling: "premium_plus",
  frame_interpolation: "premium_plus",
  cloud_sync: "premium_plus",
  project_version_history: "premium_plus",
  batch_processing: "premium_plus",
  export_queue: "premium_plus",
  export_4k: "premium_plus",
  advanced_codec_controls: "premium_plus",
  advanced_bitrate_controls: "premium_plus",
  ai_editor_full: "premium_plus",
  storyboard_ai: "premium_plus",
  broll_generation: "premium_plus",
  record_pro: "premium_plus",
  present_full: "premium_plus",
  collab_pro: "premium_plus",
  brandkit_advanced: "premium_plus",
  content_pack_full: "premium_plus",
  script_to_video: "premium_plus",
  ai_image_generator: "premium_plus",
  ai_image_expander: "premium_plus",

  // ═══ NEW FREE FEATURES ═══
  multicam_basic: "free",
  photo_to_video: "free",
  custom_fonts: "free",
  aspect_ratio_conversion: "free",
  thumbnail_maker: "free",
  subtitle_translation: "free",
  local_project_backup: "free",

  // ═══ NEW PREMIUM FEATURES ═══
  lut_import: "premium",
  ai_color_matching: "premium",
  motion_blur: "premium",
  "3d_camera_effects": "premium",
  advanced_speed_ramp: "premium",
  smart_hdr: "premium",

  // ═══ NEW PREMIUM+ FEATURES ═══
  ai_director: "premium_plus",
  ai_story_builder: "premium_plus",
  ai_long_to_short: "premium_plus",
  ai_podcast_studio: "premium_plus",
  ai_scene_relighting: "premium_plus",
  ai_generative_video: "premium_plus",
  ai_generative_backgrounds: "premium_plus",
  ai_object_replacement: "premium_plus",
  ai_style_transformation: "premium_plus",
  ai_subject_consistency: "premium_plus",
  ai_broll_generator: "premium_plus",
  ai_music_composer: "premium_plus",
  ai_sound_design: "premium_plus",
  ai_voice_director: "premium_plus",
  advanced_multilingual_dubbing: "premium_plus",
  ai_lipsync_dubbing: "premium_plus",
  ai_video_upscaling: "premium_plus",
  advanced_frame_interpolation: "premium_plus",
  "3d_text_titles": "premium_plus",
  advanced_particle_system: "premium_plus",
  advanced_camera_effects: "premium_plus",
  collaborative_editing: "premium_plus",
  advanced_motion_graphics: "premium_plus",
  cloud_versioning: "premium_plus",
  team_projects: "premium_plus",

  // ═══ ANIMATION STUDIO ═══
  // Free
  anim_height_chart: "free",
  anim_xsheet: "free",
  anim_blocking: "free",
  anim_animatic: "free",
  anim_model_sheets: "free",
  anim_perspective_guides: "free",
  anim_exposure_controls: "free",
  anim_asset_management: "free",
  anim_timeline_sync: "free",
  anim_production_notes: "free",
  // Batch 1 — Animation & Drawing Foundation (FREE; master tier policy:
  // see src/lib/animation-studio/tier-roadmap.ts)
  anim_frame_drawing: "free",
  anim_brush_presets: "free",
  anim_vector_shapes: "free",
  anim_bezier_editor: "free",
  anim_motion_paths: "free",
  anim_curve_editor: "free",
  anim_character_rig: "premium",
  // Batch 3 — Camera & Scene (tier policy: see tier-roadmap.ts)
  anim_camera_keyframes: "free",
  anim_scene_duration: "free",
  anim_basic_transitions: "free",
  anim_parallax_depth: "free",
  anim_multicam: "premium",
  anim_advanced_transitions: "premium",
  anim_depth_of_field: "premium",
  anim_camera_3d: "premium",
  anim_environment_gen: "premium_plus",
  anim_pro_tools: "premium",
  // Batch 4 — Effects & Motion (panel is free; premium/premium+
  // sub-capabilities gate inside the panel via usePlan)
  anim_motion_fx: "free",
  // Premium
  anim_script_storyboard: "premium",
  anim_color_palette: "premium",
  anim_multiplane_camera: "premium",
  anim_lipsync_preview: "premium",
  anim_dependency_graph: "premium",
  anim_vectorizer: "premium",
  anim_lens_simulator: "premium",
  // Premium+
  anim_3d_turnaround: "premium_plus",

  // ═══ PHASE 8 — NEW FEATURES ═══
  // Free
  basic_motion_graphics: "free",
  basic_title_builder: "free",
  basic_video_quality: "free",
  basic_publishing: "free",
  basic_edit_check: "free",
  basic_video_scopes: "free",
  workspace_customization: "free",

  // Premium
  advanced_motion_graphics_pro: "premium",
  advanced_title_designer: "premium",
  video_restoration: "premium",
  media_quality_analyzer: "premium",
  professional_video_scopes: "premium",
  advanced_publishing: "premium",
  advanced_workspace_system: "premium",

  // Premium+
  ai_edit_critique: "premium_plus",
  ai_retention_assistant: "premium_plus",
  ai_hook_generator: "premium_plus",
  ai_pacing_assistant: "premium_plus",
  ai_visual_style_assistant: "premium_plus",
  ai_music_matcher: "premium_plus",
  ai_transition_assistant: "premium_plus",
  ai_continuity_checker: "premium_plus",
  ai_story_structure: "premium_plus",
  ai_content_repurposer: "premium_plus",
  ai_thumbnail_director: "premium_plus",
  ai_creator_assistant: "premium_plus",
  ai_project_health_check: "premium_plus",
  ai_creative_director: "premium_plus",
  team_workspaces: "premium_plus",
  timeline_comments: "premium_plus",
  review_mode: "premium_plus",
  cloud_project_history: "premium_plus",
};

// ── Plan state & context ────────────────────────────────────────────────────

type PlanState = {
  tier: Tier;
  status: SubscriptionStatus;
  source: EntitlementSource;
  message: string | null;
};

const DEFAULT_STATE: PlanState = {
  tier: "free",
  status: "none",
  source: "none",
  message: null,
};

const STORAGE_KEY = "vorzeliqzy.entitlement.v1";
const TRIAL_KEY = "vorzeliqzy.trial.v1";
const TRIAL_DURATION_MS = 3 * 24 * 60 * 60 * 1000; // 3 days

interface TrialState {
  startedAt: number;
  tier: Tier; // which tier the trial grants
  active: boolean;
}

function getTrialRemaining(): number {
  try {
    const raw = window.localStorage.getItem(TRIAL_KEY);
    if (!raw) return 0;
    const trial = JSON.parse(raw) as TrialState;
    if (!trial.active) return 0;
    const elapsed = Date.now() - trial.startedAt;
    return Math.max(0, TRIAL_DURATION_MS - elapsed);
  } catch {
    return 0;
  }
}

function isTrialActive(): boolean {
  return getTrialRemaining() > 0;
}

function startTrial(): TrialState {
  const trial: TrialState = { startedAt: Date.now(), tier: "premium_plus", active: true };
  try {
    window.localStorage.setItem(TRIAL_KEY, JSON.stringify(trial));
  } catch {
    /* ignore */
  }
  return trial;
}

type PlanContextValue = PlanState & {
  paymentsConnected: boolean;
  isPaid: boolean;
  trialActive: boolean;
  trialRemainingMs: number;
  startTrial: () => void;
  hasAccess: (required: Tier) => boolean;
  hasFeature: (slug: FeatureSlug) => boolean;
  startUpgrade: (target: Exclude<Tier, "free">) => void;
  restorePurchase: () => void;
  cancelSubscription: () => void;
  resumeSubscription: () => void;
  previewTier: (tier: Tier) => void;
  clearMessage: () => void;
};

const PlanContext = createContext<PlanContextValue | null>(null);

export function PlanProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PlanState>(DEFAULT_STATE);
  const [trialActive, setTrialActive] = useState(false);
  const [trialRemainingMs, setTrialRemainingMs] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // On mount: check for existing entitlement + trial state
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PlanState>;
        if (parsed && parsed.tier && parsed.tier in TIER_ORDER) {
          setState({
            tier: parsed.tier,
            status: parsed.status === "active" ? "preview" : (parsed.status ?? "none"),
            source: parsed.tier === "free" ? "none" : "preview",
            message: null,
          });
        }
      } else {
        // New user — auto-start 3-day Premium+ trial
        const trial = startTrial();
        setTrialActive(true);
        setTrialRemainingMs(TRIAL_DURATION_MS);
        setState({
          tier: trial.tier,
          status: "preview",
          source: "preview",
          message: "Welcome! You have 3 days of free Premium+ access.",
        });
      }
    } catch {
      /* ignore corrupted local state */
    }

    // Check trial expiry every 30s
    const interval = setInterval(() => {
      const remaining = getTrialRemaining();
      setTrialRemainingMs(remaining);
      if (remaining <= 0 && trialActive) {
        setTrialActive(false);
        setState({
          tier: "free",
          status: "none",
          source: "none",
          message: "Your 3-day Premium+ trial has ended. Upgrade to keep all features.",
        });
        try {
          window.localStorage.removeItem(TRIAL_KEY);
        } catch {
          /* ignore */
        }
      }
    }, 30000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persist = useCallback((next: PlanState) => {
    setState(next);
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ tier: next.tier, status: next.status }),
      );
    } catch {
      /* storage unavailable */
    }
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const startUpgrade = useCallback((target: Exclude<Tier, "free">) => {
    if (timer.current) clearTimeout(timer.current);
    setState((s) => ({ ...s, status: "upgrading", message: null }));
    timer.current = setTimeout(() => {
      setState((s) => ({
        ...s,
        status: "failed",
        message: `Checkout for ${TIER_LABEL[target]} (${
          target === "premium" ? PLANS.premium.priceLabel : PLANS.premium_plus.priceLabel
        }) could not start — payments aren't connected yet. Nothing was charged.`,
      }));
    }, 1100);
  }, []);

  const restorePurchase = useCallback(() => {
    setState((s) => ({
      ...s,
      message: "No previous purchase found. Restore will work once payments are connected.",
    }));
  }, []);

  const cancelSubscription = useCallback(() => {
    setState((s) =>
      s.tier === "free"
        ? { ...s, message: "You're on the Free plan — there's nothing to cancel." }
        : {
            ...s,
            status: "cancelled",
            message: `${TIER_LABEL[s.tier]} is cancelled. Access stays until the end of the current period.`,
          },
    );
  }, []);

  const resumeSubscription = useCallback(() => {
    setState((s) => ({
      ...s,
      status: s.tier === "free" ? "none" : "preview",
      message: null,
    }));
  }, []);

  const previewTier = useCallback(
    (tier: Tier) => {
      persist({
        tier,
        status: tier === "free" ? "none" : "preview",
        source: tier === "free" ? "none" : "preview",
        message:
          tier === "free"
            ? "Switched back to the Free experience."
            : `Previewing the ${TIER_LABEL[tier]} interface. This is a preview, not a purchase.`,
      });
    },
    [persist],
  );

  const clearMessage = useCallback(() => setState((s) => ({ ...s, message: null })), []);

  const handleStartTrial = useCallback(() => {
    const trial = startTrial();
    setTrialActive(true);
    setTrialRemainingMs(TRIAL_DURATION_MS);
    setState({
      tier: trial.tier,
      status: "preview",
      source: "preview",
      message: "Welcome! Your 3-day Premium+ trial has started.",
    });
  }, []);

  const value = useMemo<PlanContextValue>(() => {
    const effective: Tier = state.status === "expired" ? "free" : state.tier;
    // During active trial, grant the trial tier regardless of stored tier
    const resolvedTier: Tier = trialActive && isTrialActive() ? "premium_plus" : effective;
    return {
      ...state,
      tier: resolvedTier,
      paymentsConnected: PAYMENTS_CONNECTED,
      isPaid: TIER_ORDER[effective] > 0,
      trialActive: trialActive && isTrialActive(),
      trialRemainingMs,
      startTrial: handleStartTrial,
      hasAccess: (required: Tier) => TIER_ORDER[resolvedTier] >= TIER_ORDER[required],
      hasFeature: (slug: FeatureSlug) =>
        TIER_ORDER[resolvedTier] >= TIER_ORDER[FEATURE_TIERS[slug]],
      startUpgrade,
      restorePurchase,
      cancelSubscription,
      resumeSubscription,
      previewTier,
      clearMessage,
    };
  }, [
    state,
    trialActive,
    trialRemainingMs,
    startUpgrade,
    restorePurchase,
    cancelSubscription,
    resumeSubscription,
    previewTier,
    clearMessage,
    handleStartTrial,
  ]);

  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>;
}

export function usePlan() {
  const ctx = useContext(PlanContext);
  if (!ctx) throw new Error("usePlan must be used inside <PlanProvider>");
  return ctx;
}

export const STATUS_LABEL: Record<SubscriptionStatus, string> = {
  none: "No subscription",
  upgrading: "Upgrade in progress",
  active: "Active",
  failed: "Payment not completed",
  cancelled: "Cancelled — access until period end",
  expired: "Expired",
  preview: "Preview (not purchased)",
};
