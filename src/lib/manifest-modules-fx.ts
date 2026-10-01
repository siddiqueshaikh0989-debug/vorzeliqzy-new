/**
 * Vorzeliqzy Feature Asset Manifest — Modules 3-4
 * Transitions Engine + VFX & Color Filters
 */

import type { ModuleDef } from "./feature-asset-manifest";

/* ═══════════════════════════════════════════════════════════════════
   MODULE 3: Transitions Engine
   ═══════════════════════════════════════════════════════════════════ */

export const TRANSITIONS_MODULE: ModuleDef = {
  id: "transitions",
  label: "Transitions",
  description: "Scene transitions from basic cuts to cinematic effects",
  icon: "ArrowLeftRight",
  features: [
    // ─── FREE ───
    { id: "trans_dissolve", name: "Dissolve", module: "transitions", tier: "free", icon: "Blend", description: "Classic dissolve transition", panelId: "transitions", status: "implemented", parity: "Matches CapCut Free" },
    { id: "trans_crossfade", name: "Crossfade", module: "transitions", tier: "free", icon: "Blend", description: "Cross-fade between clips", panelId: "transitions", status: "implemented", parity: "Matches CapCut Free" },
    { id: "trans_pan_left", name: "Pan Left", module: "transitions", tier: "free", icon: "ArrowLeft", description: "Pan transition left", panelId: "transitions", status: "implemented", parity: "Matches CapCut Free" },
    { id: "trans_pan_right", name: "Pan Right", module: "transitions", tier: "free", icon: "ArrowRight", description: "Pan transition right", panelId: "transitions", status: "implemented", parity: "Matches CapCut Free" },
    { id: "trans_fade_black", name: "Fade to Black", module: "transitions", tier: "free", icon: "Moon", description: "Fade through black", panelId: "transitions", status: "implemented", parity: "Matches CapCut Free" },
    { id: "trans_white_flash", name: "White Flash", module: "transitions", tier: "free", icon: "Sun", description: "Flash through white", panelId: "transitions", status: "implemented", parity: "Matches CapCut Free" },
    { id: "trans_push", name: "Push", module: "transitions", tier: "free", icon: "ArrowRight", description: "Push transition", panelId: "transitions", status: "implemented" },
    { id: "trans_wipe", name: "Wipe", module: "transitions", tier: "free", icon: "ArrowRight", description: "Basic wipe transition", panelId: "transitions", status: "implemented" },

    // ─── PREMIUM ───
    { id: "trans_zoom_in", name: "Camera Zoom In", module: "transitions", tier: "premium", icon: "ZoomIn", description: "Zoom in transition", panelId: "transitions", status: "implemented", parity: "Matches CapCut Pro" },
    { id: "trans_zoom_out", name: "Camera Zoom Out", module: "transitions", tier: "premium", icon: "ZoomOut", description: "Zoom out transition", panelId: "transitions", status: "implemented" },
    { id: "trans_spin", name: "Clockwise Spin", module: "transitions", tier: "premium", icon: "RotateCw", description: "Spinning transition", panelId: "transitions", status: "implemented" },
    { id: "trans_tilt_roll", name: "Tilt Shift Roll", module: "transitions", tier: "premium", icon: "RotateCcw", description: "Tilt-shift rolling transition", panelId: "transitions", status: "implemented" },
    { id: "trans_page_turn", name: "Page Turn", module: "transitions", tier: "premium", icon: "BookOpen", description: "3D page turn transition", panelId: "transitions", status: "implemented" },
    { id: "trans_rgb_split", name: "RGB Split", module: "transitions", tier: "premium", icon: "Palette", description: "RGB color split glitch", panelId: "transitions", status: "implemented" },
    { id: "trans_glitch", name: "Glitch Slice", module: "transitions", tier: "premium", icon: "Zap", description: "Digital glitch transition", panelId: "transitions", status: "implemented" },
    { id: "trans_3d_cube", name: "3D Cube", module: "transitions", tier: "premium", icon: "Box", description: "3D cube rotation", panelId: "transitions", status: "implemented" },

    // ─── PREMIUM+ ───
    { id: "trans_ai_morph", name: "AI Fluid Morph", module: "transitions", tier: "premium_plus", icon: "Sparkles", preview: "trans_ai_morph.png", description: "AI seamless morph transition", status: "architecture_only" },
    { id: "trans_glass_break", name: "Glass Break", module: "transitions", tier: "premium_plus", icon: "Sparkles", preview: "trans_glass_break.png", description: "Spatial glass shatter", status: "architecture_only" },
    { id: "trans_hyperjump", name: "Hyper-Speed Lightjump", module: "transitions", tier: "premium_plus", icon: "Sparkles", preview: "trans_hyperjump.png", description: "Star Wars style light jump", status: "architecture_only" },
    { id: "trans_liquid_melt", name: "Liquid Mercury Melt", module: "transitions", tier: "premium_plus", icon: "Sparkles", preview: "trans_liquid_melt.png", description: "Mercury blob melt transition", status: "architecture_only" },
    { id: "trans_thermal_wipe", name: "Thermal X-Ray Wipe", module: "transitions", tier: "premium_plus", icon: "Sparkles", preview: "trans_thermal_wipe.png", description: "Thermal imaging wipe", status: "architecture_only" },
    { id: "trans_anamorphic", name: "Anamorphic Streak Wipe", module: "transitions", tier: "premium_plus", icon: "Sparkles", preview: "trans_anamorphic.png", description: "Anamorphic lens streak", status: "architecture_only" },
    { id: "trans_film_tear", name: "Film Burn & Grain Tear", module: "transitions", tier: "premium_plus", icon: "Sparkles", preview: "trans_film_tear.png", description: "Cinematic film burn tear", status: "architecture_only" },
    { id: "trans_portal_warp", name: "Portal Warp Horizon", module: "transitions", tier: "premium_plus", icon: "Sparkles", preview: "trans_portal_warp.png", description: "Portal warp effect", status: "architecture_only" },
  ],
};

/* ═══════════════════════════════════════════════════════════════════
   MODULE 4: VFX & Color Grading
   ═══════════════════════════════════════════════════════════════════ */

export const VFX_MODULE: ModuleDef = {
  id: "vfx",
  label: "VFX & Color",
  description: "Special effects, filters, and professional color grading tools",
  icon: "Wand2",
  features: [
    // ─── VFX — FREE ───
    { id: "vfx_blur", name: "Basic Blur", module: "vfx", tier: "free", icon: "CircleDot", description: "Simple blur effect", panelId: "effects", status: "implemented", parity: "Matches CapCut Free" },
    { id: "vfx_vignette", name: "Vignette", module: "vfx", tier: "free", icon: "Circle", description: "Edge darkening", panelId: "effects", status: "implemented", parity: "Matches CapCut Free" },
    { id: "vfx_sepia", name: "Sepia", module: "vfx", tier: "free", icon: "Sun", description: "Sepia tone filter", panelId: "filters", status: "implemented", parity: "Matches CapCut Free" },
    { id: "vfx_bw_vintage", name: "B&W Vintage", module: "vfx", tier: "free", icon: "Contrast", description: "Black & white vintage", panelId: "filters", status: "implemented", parity: "Matches CapCut Free" },
    { id: "vfx_film_grain", name: "Film Grain", module: "vfx", tier: "free", icon: "Film", description: "Film grain overlay", panelId: "effects", status: "implemented" },
    { id: "vfx_retro", name: "Retro", module: "vfx", tier: "free", icon: "Tv", description: "Retro VHS look", panelId: "effects", status: "implemented" },

    // ─── VFX — PREMIUM ───
    { id: "vfx_bokeh", name: "Bokeh Lights", module: "vfx", tier: "premium", icon: "CircleDot", description: "Bokeh light particles", panelId: "effects", status: "implemented", parity: "Matches CapCut Pro" },
    { id: "vfx_dust", name: "Dust Particles", module: "vfx", tier: "premium", icon: "Sparkles", description: "Floating dust overlay", panelId: "effects", status: "implemented" },
    { id: "vfx_rain", name: "Rain Drops", module: "vfx", tier: "premium", icon: "CloudRain", description: "Rain drop overlay", panelId: "effects", status: "implemented" },
    { id: "vfx_snow", name: "Snowfall", module: "vfx", tier: "premium", icon: "Snowflake", description: "Snowfall overlay", panelId: "effects", status: "implemented" },
    { id: "vfx_scanlines", name: "Retro Scanlines", module: "vfx", tier: "premium", icon: "Minus", description: "CRT scanline effect", panelId: "effects", status: "implemented" },
    { id: "vfx_mirror", name: "Mirror 2x2", module: "vfx", tier: "premium", icon: "Grid3x3", description: "Mirror quadrants", panelId: "effects", status: "implemented" },
    { id: "vfx_vhs_noise", name: "VHS Noise", module: "vfx", tier: "premium", icon: "Tv", description: "VHS noise overlay", panelId: "effects", status: "implemented" },
    { id: "vfx_8mm_grain", name: "8mm Grain", module: "vfx", tier: "premium", icon: "Film", description: "8mm film grain", panelId: "effects", status: "implemented" },
    { id: "vfx_lens_flare", name: "Lens Flare", module: "vfx", tier: "premium", icon: "Sun", description: "Lens flare overlay", panelId: "effects", status: "implemented" },
    { id: "vfx_light_leak", name: "Light Leak", module: "vfx", tier: "premium", icon: "Sun", description: "Light leak overlay", panelId: "effects", status: "implemented" },
    { id: "vfx_chromatic", name: "Chromatic Aberration", module: "vfx", tier: "premium", icon: "Palette", description: "RGB fringe effect", panelId: "effects", status: "implemented" },

    // ─── VFX — PREMIUM+ ───
    { id: "vfx_ai_anime", name: "AI Anime Filter", module: "vfx", tier: "premium_plus", icon: "Sparkles", preview: "vfx_ai_anime.png", description: "AI generative anime overlay", status: "architecture_only" },
    { id: "vfx_god_rays", name: "Volumetric Sun Rays", module: "vfx", tier: "premium_plus", icon: "Sparkles", preview: "vfx_god_rays.png", description: "Volumetric light rays", status: "architecture_only" },
    { id: "vfx_neon_edge", name: "Cyberpunk Neon Edge", module: "vfx", tier: "premium_plus", icon: "Sparkles", preview: "vfx_neon_edge.png", description: "Real-time neon edge shader", status: "architecture_only" },
    { id: "vfx_storm", name: "Atmospheric Storm", module: "vfx", tier: "premium_plus", icon: "Sparkles", preview: "vfx_storm.png", description: "Fog & lightning effects", status: "architecture_only" },
    { id: "vfx_blue_flare", name: "Anamorphic Blue Flare", module: "vfx", tier: "premium_plus", icon: "Sparkles", preview: "vfx_blue_flare.png", description: "Hollywood anamorphic flare pack", status: "architecture_only" },
    { id: "vfx_matrix_rain", name: "Matrix Code Rain", module: "vfx", tier: "premium_plus", icon: "Sparkles", preview: "vfx_matrix_rain.png", description: "Matrix-style code rain overlay", status: "architecture_only" },
    { id: "vfx_thermal", name: "Thermal Infrared", module: "vfx", tier: "premium_plus", icon: "Sparkles", preview: "vfx_thermal_heat.png", description: "Thermal vision heatmap", status: "architecture_only" },
    { id: "vfx_synth_grid", name: "Synthwave Grid", module: "vfx", tier: "premium_plus", icon: "Sparkles", preview: "vfx_synth_grid.png", description: "Retro synthwave horizon", status: "architecture_only" },
    { id: "vfx_ai_beauty", name: "AI Beauty/Age FX", module: "vfx", tier: "premium_plus", icon: "Sparkles", preview: "vfx_ai_age.png", description: "AI facial transformation", status: "architecture_only" },
    { id: "vfx_speed_lines", name: "Speed Streak Lines", module: "vfx", tier: "premium_plus", icon: "Sparkles", preview: "vfx_speed_lines.png", description: "Motion blur speed streaks", status: "architecture_only" },

    // ─── COLOR — FREE ───
    { id: "filter_natural_warm", name: "Natural Warm", module: "color_grading", tier: "free", icon: "Sun", description: "Warm natural tones", panelId: "filters", status: "implemented", parity: "Matches CapCut Free" },
    { id: "filter_bright_pop", name: "Bright Pop", module: "color_grading", tier: "free", icon: "Sunrise", description: "Vibrant bright filter", panelId: "filters", status: "implemented", parity: "Matches CapCut Free" },
    { id: "filter_noir_bw", name: "Noir B&W", module: "color_grading", tier: "free", icon: "Contrast", description: "Noir black & white", panelId: "filters", status: "implemented", parity: "Matches CapCut Free" },
    { id: "adjust_brightness", name: "Brightness", module: "color_grading", tier: "free", icon: "Sun", description: "Brightness control", panelId: "adjust", status: "implemented" },
    { id: "adjust_contrast", name: "Contrast", module: "color_grading", tier: "free", icon: "Contrast", description: "Contrast control", panelId: "adjust", status: "implemented" },
    { id: "adjust_saturation", name: "Saturation", module: "color_grading", tier: "free", icon: "Palette", description: "Saturation control", panelId: "adjust", status: "implemented" },
    { id: "adjust_temperature", name: "Temperature", module: "color_grading", tier: "free", icon: "Thermometer", description: "Color temperature", panelId: "adjust", status: "implemented" },
    { id: "adjust_highlights", name: "Highlights", module: "color_grading", tier: "free", icon: "Sun", description: "Highlight recovery", panelId: "adjust", status: "implemented" },
    { id: "adjust_shadows", name: "Shadows", module: "color_grading", tier: "free", icon: "Moon", description: "Shadow recovery", panelId: "adjust", status: "implemented" },
    { id: "adjust_sharpen", name: "Sharpen", module: "color_grading", tier: "free", icon: "Triangle", description: "Sharpening control", panelId: "adjust", status: "implemented" },

    // ─── COLOR — PREMIUM ───
    { id: "filter_teal_orange", name: "Teal & Orange", module: "color_grading", tier: "premium", icon: "Palette", description: "Cinematic teal & orange", panelId: "filters", status: "implemented", parity: "Matches CapCut Pro" },
    { id: "filter_sunset_glow", name: "Sunset Glow", module: "color_grading", tier: "premium", icon: "Sunset", description: "Warm sunset tones", panelId: "filters", status: "implemented" },
    { id: "filter_creamy_pastel", name: "Creamy Pastel", module: "color_grading", tier: "premium", icon: "Palette", description: "Soft pastel tones", panelId: "filters", status: "implemented" },
    { id: "filter_moody_dark", name: "Moody Dark", module: "color_grading", tier: "premium", icon: "Moon", description: "Dark cinematic mood", panelId: "filters", status: "implemented" },
    { id: "filter_bleach_bypass", name: "Bleach Bypass", module: "color_grading", tier: "premium", icon: "Droplets", description: "Desaturated high-contrast", panelId: "filters", status: "implemented" },
    { id: "curves_rgb", name: "RGB Curves", module: "color_grading", tier: "premium", icon: "TrendingUp", description: "Per-channel curve editor", panelId: "curves", status: "implemented" },
    { id: "adjust_vibrance", name: "Vibrance", module: "color_grading", tier: "premium", icon: "Palette", description: "Smart saturation", panelId: "adjust", status: "implemented" },
    { id: "adjust_tint", name: "Tint", module: "color_grading", tier: "premium", icon: "Palette", description: "Green-magenta tint", panelId: "adjust", status: "implemented" },
    { id: "adjust_fade", name: "Fade", module: "color_grading", tier: "premium", icon: "Sun", description: "Fade/washed-out look", panelId: "adjust", status: "implemented" },
    { id: "adjust_vignette", name: "Vignette Adjust", module: "color_grading", tier: "premium", icon: "Circle", description: "Vignette strength", panelId: "adjust", status: "implemented" },
    { id: "adjust_clarity", name: "Clarity", module: "color_grading", tier: "premium", icon: "Focus", description: "Midtone contrast", panelId: "adjust", status: "implemented" },
    { id: "adjust_grain", name: "Grain", module: "color_grading", tier: "premium", icon: "Film", description: "Film grain amount", panelId: "adjust", status: "implemented" },

    // ─── COLOR — PREMIUM+ ───
    { id: "lut_import", name: "3D LUT Import", module: "color_grading", tier: "premium_plus", icon: "FileDown", preview: "filter_lut_import.png", description: "Import .cube / .3dl LUT files", status: "architecture_only" },
    { id: "film_stock", name: "Film Stock Emulation", module: "color_grading", tier: "premium_plus", icon: "Film", preview: "filter_film_stock.png", description: "Kodak 5219, Fuji 3510 emulations", status: "architecture_only" },
    { id: "hdr_enhancer", name: "HDR Color Enhancer", module: "color_grading", tier: "premium_plus", icon: "Sparkles", preview: "filter_hdr_boost.png", description: "HDR color enhancement shader", status: "architecture_only" },
    { id: "duotone_cyber", name: "Dual-Tone Cyber-Lit", module: "color_grading", tier: "premium_plus", icon: "Sparkles", preview: "filter_duotone.png", description: "Dual-tone cyberpunk grading", status: "architecture_only" },
  ],
};
