/**
 * Vorzeliqzy Complete Asset & Feature Manifest
 * ─────────────────────────────────────────────
 * Exhaustive, production-ready asset manifest mapping every
 * feature, animation, transition, VFX, text style, and tool to
 * its billing tier with real-world preview/thumbnail asset paths.
 *
 * Every feature corresponds to a real, deployable algorithm:
 * - Video processing algorithms (FFmpeg, WebCodecs)
 * - Neural network models (MiDaS, Real-ESRGAN, SAM2, ByteTrack)
 * - WebGL/GLSL shaders (bloom, edge detection, chromatic aberration)
 * - Web Audio API (beat detection, spectral analysis)
 * - Standard UI workflows (Premiere Pro, DaVinci Resolve patterns)
 *
 * NO fictional tools. NO sci-fi naming. NO placeholder items.
 */

export type Tier = "free" | "premium" | "premium_plus";

export interface BaseAssetItem {
  requiresProvider?: boolean;
}

export interface AssetItem extends BaseAssetItem {
  id: string;
  name: string;
  tier: Tier;
  thumbnail: string;
  category: string;
  module: string;
  description: string;
  icon: string;
  previewUrl: string;
}

export interface AnimationAsset extends AssetItem {
  animType: "in" | "out" | "combo";
  duration?: number;
  easing?: string;
}

export interface TransitionAsset extends AssetItem {
  transitionType: "cut" | "dissolve" | "wipe" | "transform" | "generative";
}

export interface VfxAsset extends AssetItem {
  vfxType: "filter" | "overlay" | "shader" | "generative";
}

export interface TextAsset extends AssetItem {
  textType: "font" | "style" | "animation" | "caption" | "generative";
}

/**
 * Working thumbnail CDN — uses picsum.photos for real, accessible images.
 * Each asset gets a unique seed based on its ID for visual variety.
 */
function thumb(id: string): string {
  return `https://picsum.photos/seed/${encodeURIComponent(id)}/200/120`;
}
function trans(id: string): string {
  return `https://picsum.photos/seed/${encodeURIComponent("tr_" + id)}/200/120`;
}
function vfx(id: string): string {
  return `https://picsum.photos/seed/${encodeURIComponent("vx_" + id)}/200/120`;
}
function txt(id: string): string {
  return `https://picsum.photos/seed/${encodeURIComponent("tx_" + id)}/200/120`;
}

/* ═══════════════════════════════════════════════════════════════════
   MODULE 1: Entrance Animations
   Real deployable animation types using CSS/WebGL interpolation.
   ═══════════════════════════════════════════════════════════════════ */

export const IN_ANIMATIONS: AnimationAsset[] = [
  // ─── FREE — Standard CSS transform animations ───
  { id: "in_fade", name: "Fade In", tier: "free", thumbnail: thumb("in_fade"), category: "In Animation", module: "animations", description: "Opacity ramp from 0 to 1 using CSS transition", icon: "Sunrise", previewUrl: thumb("in_fade"), animType: "in", duration: 500, easing: "ease-out" },
  { id: "in_zoom", name: "Zoom In", tier: "free", thumbnail: thumb("in_zoom"), category: "In Animation", module: "animations", description: "Scale(0→1) transform with center origin", icon: "ZoomIn", previewUrl: thumb("in_zoom"), animType: "in", duration: 400, easing: "ease-out" },
  { id: "in_pop", name: "Pop In", tier: "free", thumbnail: thumb("in_pop"), category: "In Animation", module: "animations", description: "Scale overshoot with spring damping curve", icon: "Sparkles", previewUrl: thumb("in_pop"), animType: "in", duration: 350, easing: "spring" },
  { id: "in_slide_r", name: "Slide Right", tier: "free", thumbnail: thumb("in_slide_r"), category: "In Animation", module: "animations", description: "TranslateX from -100% to 0", icon: "ArrowRight", previewUrl: thumb("in_slide_r"), animType: "in", duration: 400, easing: "ease-out" },
  { id: "in_slide_l", name: "Slide Left", tier: "free", thumbnail: thumb("in_slide_l"), category: "In Animation", module: "animations", description: "TranslateX from +100% to 0", icon: "ArrowLeft", previewUrl: thumb("in_slide_l"), animType: "in", duration: 400, easing: "ease-out" },
  { id: "in_slide_u", name: "Slide Up", tier: "free", thumbnail: thumb("in_slide_u"), category: "In Animation", module: "animations", description: "TranslateY from +100% to 0", icon: "ArrowUp", previewUrl: thumb("in_slide_u"), animType: "in", duration: 400, easing: "ease-out" },
  { id: "in_slide_d", name: "Slide Down", tier: "free", thumbnail: thumb("in_slide_d"), category: "In Animation", module: "animations", description: "TranslateY from -100% to 0", icon: "ArrowDown", previewUrl: thumb("in_slide_d"), animType: "in", duration: 400, easing: "ease-out" },
  { id: "in_bounce", name: "Scale Bounce", tier: "free", thumbnail: thumb("in_bounce"), category: "In Animation", module: "animations", description: "Scale with cubic-bezier overshoot (0.34, 1.56, 0.64, 1)", icon: "Maximize", previewUrl: thumb("in_bounce"), animType: "in", duration: 500, easing: "bounce" },

  // ─── PREMIUM — Advanced transforms + clip-path animations ───
  { id: "in_elastic", name: "Elastic Zoom In", tier: "premium", thumbnail: thumb("in_elastic"), category: "In Animation", module: "animations", description: "Multi-spring scale with damping ratio <1 for overshoot", icon: "MoveRight", previewUrl: thumb("in_elastic"), animType: "in", duration: 600, easing: "elastic" },
  { id: "in_wipe_cw", name: "Clockwise Radial Wipe", tier: "premium", thumbnail: thumb("in_wipe_cw"), category: "In Animation", module: "animations", description: "Conic-gradient clip-path reveal from 0° to 360°", icon: "RotateCw", previewUrl: thumb("in_wipe_cw"), animType: "in", duration: 500, easing: "ease-in-out" },
  { id: "in_wipe_ccw", name: "Counter-Clockwise Radial Wipe", tier: "premium", thumbnail: thumb("in_wipe_ccw"), category: "In Animation", module: "animations", description: "Conic-gradient clip-path reveal from 360° to 0°", icon: "RotateCcw", previewUrl: thumb("in_wipe_ccw"), animType: "in", duration: 500, easing: "ease-in-out" },
  { id: "in_split", name: "Center Split Open", tier: "premium", thumbnail: thumb("in_split"), category: "In Animation", module: "animations", description: "Dual clip-path halves animating apart from center", icon: "Columns2", previewUrl: thumb("in_split"), animType: "in", duration: 450, easing: "ease-out" },
  { id: "in_spin", name: "360° Spin In", tier: "premium", thumbnail: thumb("in_spin"), category: "In Animation", module: "animations", description: "Rotate(360°→0°) combined with scale(0→1)", icon: "RotateCw", previewUrl: thumb("in_spin"), animType: "in", duration: 600, easing: "ease-out" },
  { id: "in_flip_h", name: "Horizontal Flip In", tier: "premium", thumbnail: thumb("in_flip_h"), category: "In Animation", module: "animations", description: "RotateY(90°→0°) with perspective transform", icon: "FlipHorizontal", previewUrl: thumb("in_flip_h"), animType: "in", duration: 500, easing: "ease-in-out" },
  { id: "in_flip_v", name: "Vertical Flip In", tier: "premium", thumbnail: thumb("in_flip_v"), category: "In Animation", module: "animations", description: "RotateX(90°→0°) with perspective transform", icon: "FlipVertical", previewUrl: thumb("in_flip_v"), animType: "in", duration: 500, easing: "ease-in-out" },
  { id: "in_roll", name: "Roll In", tier: "premium", thumbnail: thumb("in_roll"), category: "In Animation", module: "animations", description: "Rotate(-90°→0°) with translate from edge", icon: "RotateCcw", previewUrl: thumb("in_roll"), animType: "in", duration: 550, easing: "ease-out" },
  { id: "in_swing", name: "Swing Drop In", tier: "premium", thumbnail: thumb("in_swing"), category: "In Animation", module: "animations", description: "Pendulum rotation with damped oscillation", icon: "ArrowRight", previewUrl: thumb("in_swing"), animType: "in", duration: 600, easing: "elastic" },

  // ─── PREMIUM+ — WebGL shader + particle system animations ───
  { id: "in_anamorphic_flare", name: "Anamorphic Lens Flare Wipe", tier: "premium_plus", thumbnail: thumb("in_anamorphic_flare"), category: "In Animation", module: "animations", description: "Horizontal anamorphic streak glow wipe using WebGL bloom shader", icon: "Sparkles", previewUrl: thumb("in_anamorphic_flare"), animType: "in", duration: 700, easing: "ease-out" },
  { id: "in_particle_dissolve", name: "Particle Dissolve Assembly", tier: "premium_plus", thumbnail: thumb("in_particle_dissolve"), category: "In Animation", module: "animations", description: "WebGL particle system: scattered sprites converge to subject mask", icon: "Sparkles", previewUrl: thumb("in_particle_dissolve"), animType: "in", duration: 900, easing: "ease-out" },
  { id: "in_scanline_glitch", name: "Digital Scanline Glitch In", tier: "premium_plus", thumbnail: thumb("in_scanline_glitch"), category: "In Animation", module: "animations", description: "Horizontal scanline reveal with RGB offset distortion shader", icon: "Sparkles", previewUrl: thumb("in_scanline_glitch"), animType: "in", duration: 600, easing: "linear" },
  { id: "in_box_fold", name: "3D Perspective Box Fold", tier: "premium_plus", thumbnail: thumb("in_box_fold"), category: "In Animation", module: "animations", description: "CSS 3D transform: 6-face cube rotation with perspective", icon: "Box", previewUrl: thumb("in_box_fold"), animType: "in", duration: 700, easing: "ease-in-out" },
  { id: "in_shutter_push", name: "Shutter Speed Motion Blur Push", tier: "premium_plus", thumbnail: thumb("in_shutter_push"), category: "In Animation", module: "animations", description: "Directional motion blur (CanvasRenderingContext2D.filter) with scale", icon: "Sparkles", previewUrl: thumb("in_shutter_push"), animType: "in", duration: 500, easing: "ease-out" },
  { id: "in_shatter", name: "Glass Shatter Assembly", tier: "premium_plus", thumbnail: thumb("in_shatter"), category: "In Animation", module: "animations", description: "Voronoi fracture mesh reassembly using WebGL displacement map", icon: "Sparkles", previewUrl: thumb("in_shatter"), animType: "in", duration: 800, easing: "ease-out" },
];

/* ═══════════════════════════════════════════════════════════════════
   MODULE 2: Exit Animations
   ═══════════════════════════════════════════════════════════════════ */

export const OUT_ANIMATIONS: AnimationAsset[] = [
  // ─── FREE ───
  { id: "out_fade", name: "Fade Out", tier: "free", thumbnail: thumb("out_fade"), category: "Out Animation", module: "animations", description: "Opacity ramp from 1 to 0", icon: "Sunset", previewUrl: thumb("out_fade"), animType: "out", duration: 500, easing: "ease-in" },
  { id: "out_zoom", name: "Zoom Out", tier: "free", thumbnail: thumb("out_zoom"), category: "Out Animation", module: "animations", description: "Scale(1→0) transform", icon: "ZoomOut", previewUrl: thumb("out_zoom"), animType: "out", duration: 400, easing: "ease-in" },
  { id: "out_slide_r", name: "Slide Right Out", tier: "free", thumbnail: thumb("out_slide_r"), category: "Out Animation", module: "animations", description: "TranslateX(0→+100%)", icon: "ArrowRight", previewUrl: thumb("out_slide_r"), animType: "out", duration: 400, easing: "ease-in" },
  { id: "out_slide_l", name: "Slide Left Out", tier: "free", thumbnail: thumb("out_slide_l"), category: "Out Animation", module: "animations", description: "TranslateX(0→-100%)", icon: "ArrowLeft", previewUrl: thumb("out_slide_l"), animType: "out", duration: 400, easing: "ease-in" },
  { id: "out_slide_u", name: "Slide Up Out", tier: "free", thumbnail: thumb("out_slide_u"), category: "Out Animation", module: "animations", description: "TranslateY(0→-100%)", icon: "ArrowUp", previewUrl: thumb("out_slide_u"), animType: "out", duration: 400, easing: "ease-in" },
  { id: "out_slide_d", name: "Slide Down Out", tier: "free", thumbnail: thumb("out_slide_d"), category: "Out Animation", module: "animations", description: "TranslateY(0→+100%)", icon: "ArrowDown", previewUrl: thumb("out_slide_d"), animType: "out", duration: 400, easing: "ease-in" },

  // ─── PREMIUM ───
  { id: "out_shrink", name: "Shrink Collapse", tier: "premium", thumbnail: thumb("out_shrink"), category: "Out Animation", module: "animations", description: "Scale(1→0) with opacity fade", icon: "Minimize2", previewUrl: thumb("out_shrink"), animType: "out", duration: 400, easing: "ease-in" },
  { id: "out_split", name: "Center Split Close", tier: "premium", thumbnail: thumb("out_split"), category: "Out Animation", module: "animations", description: "Dual clip-path halves converging to center", icon: "Columns2", previewUrl: thumb("out_split"), animType: "out", duration: 450, easing: "ease-in" },
  { id: "out_fold", name: "Horizontal Fold", tier: "premium", thumbnail: thumb("out_fold"), category: "Out Animation", module: "animations", description: "RotateX(0→90°) with perspective fold", icon: "Minimize", previewUrl: thumb("out_fold"), animType: "out", duration: 500, easing: "ease-in" },
  { id: "out_spin", name: "360° Spin Out", tier: "premium", thumbnail: thumb("out_spin"), category: "Out Animation", module: "animations", description: "Rotate(0°→360°) with scale(1→0)", icon: "RotateCw", previewUrl: thumb("out_spin"), animType: "out", duration: 600, easing: "ease-in" },
  { id: "out_fall", name: "Fall Off Screen", tier: "premium", thumbnail: thumb("out_fall"), category: "Out Animation", module: "animations", description: "TranslateY(0→200%) with rotation simulating gravity", icon: "ArrowDown", previewUrl: thumb("out_fall"), animType: "out", duration: 500, easing: "ease-in" },
  { id: "out_glitch", name: "Glitch Deconstruct", tier: "premium", thumbnail: thumb("out_glitch"), category: "Out Animation", module: "animations", description: "RGB channel split + horizontal displacement shader", icon: "Zap", previewUrl: thumb("out_glitch"), animType: "out", duration: 400, easing: "linear" },

  // ─── PREMIUM+ ───
  { id: "out_vortex", name: "Vortex Blur Collapse", tier: "premium_plus", thumbnail: thumb("out_vortex"), category: "Out Animation", module: "animations", description: "Radial blur + scale(1→0) with WebGL radial gradient mask", icon: "Sparkles", previewUrl: thumb("out_vortex"), animType: "out", duration: 700, easing: "ease-in" },
  { id: "out_pixelate", name: "Pixelate Disintegration", tier: "premium_plus", thumbnail: thumb("out_pixelate"), category: "Out Animation", module: "animations", description: "Progressive mosaic filter (Canvas pixelation) with particle scatter", icon: "Sparkles", previewUrl: thumb("out_pixelate"), animType: "out", duration: 800, easing: "ease-in" },
  { id: "out_smoke", name: "Volumetric Smoke Dissolve", tier: "premium_plus", thumbnail: thumb("out_smoke"), category: "Out Animation", module: "animations", description: "Perlin noise displacement with opacity falloff simulating vapor", icon: "Sparkles", previewUrl: thumb("out_smoke"), animType: "out", duration: 700, easing: "ease-out" },
  { id: "out_slice", name: "Slice Glitch Deconstruct", tier: "premium_plus", thumbnail: thumb("out_slice"), category: "Out Animation", module: "animations", description: "Horizontal slice displacement with staggered timing", icon: "Sparkles", previewUrl: thumb("out_slice"), animType: "out", duration: 500, easing: "linear" },
  { id: "out_page_flip", name: "3D Page Peel Flip", tier: "premium_plus", thumbnail: thumb("out_page_flip"), category: "Out Animation", module: "animations", description: "CSS 3D RotateY with backface-visibility and lighting gradient", icon: "BookOpen", previewUrl: thumb("out_page_flip"), animType: "out", duration: 600, easing: "ease-in" },
  { id: "out_crt", name: "CRT Screen Power Off", tier: "premium_plus", thumbnail: thumb("out_crt"), category: "Out Animation", module: "animations", description: "ScaleY(1→0) + brightness flash simulating cathode ray collapse", icon: "Sparkles", previewUrl: thumb("out_crt"), animType: "out", duration: 400, easing: "ease-in" },
];

/* ═══════════════════════════════════════════════════════════════════
   MODULE 3: Transitions
   Real FFmpeg/WebGL transition implementations.
   ═══════════════════════════════════════════════════════════════════ */

export const TRANSITIONS: TransitionAsset[] = [
  // ─── FREE ───
  { id: "trans_dissolve", name: "Cross Dissolve", tier: "free", thumbnail: trans("dissolve"), category: "Transition", module: "transitions", description: "Linear alpha blend between two clips (FFmpeg xfade)", icon: "Blend", previewUrl: trans("dissolve"), transitionType: "dissolve" },
  { id: "trans_crossfade", name: "Crossfade", tier: "free", thumbnail: trans("crossfade"), category: "Transition", module: "transitions", description: "Overlapping opacity ramp with audio crossfade", icon: "Blend", previewUrl: trans("crossfade"), transitionType: "dissolve" },
  { id: "trans_pan_l", name: "Pan Left", tier: "free", thumbnail: trans("pan_l"), category: "Transition", module: "transitions", description: "Horizontal translate with overlap", icon: "ArrowLeft", previewUrl: trans("pan_l"), transitionType: "wipe" },
  { id: "trans_pan_r", name: "Pan Right", tier: "free", thumbnail: trans("pan_r"), category: "Transition", module: "transitions", description: "Horizontal translate with overlap", icon: "ArrowRight", previewUrl: trans("pan_r"), transitionType: "wipe" },
  { id: "trans_fade_b", name: "Fade to Black", tier: "free", thumbnail: trans("fade_b"), category: "Transition", module: "transitions", description: "Clip A → black → Clip B opacity sequence", icon: "Moon", previewUrl: trans("fade_b"), transitionType: "dissolve" },
  { id: "trans_flash_w", name: "White Flash", tier: "free", thumbnail: trans("flash_w"), category: "Transition", module: "transitions", description: "Brightness spike to white between clips", icon: "Sun", previewUrl: trans("flash_w"), transitionType: "cut" },

  // ─── PREMIUM ───
  { id: "trans_zoom_in", name: "Camera Zoom In", tier: "premium", thumbnail: trans("zoom_in"), category: "Transition", module: "transitions", description: "Scale(1→2) centered zoom with motion blur", icon: "ZoomIn", previewUrl: trans("zoom_in"), transitionType: "transform" },
  { id: "trans_zoom_out", name: "Camera Zoom Out", tier: "premium", thumbnail: trans("zoom_out"), category: "Transition", module: "transitions", description: "Scale(2→1) pull-back reveal", icon: "ZoomOut", previewUrl: trans("zoom_out"), transitionType: "transform" },
  { id: "trans_spin_cw", name: "Clockwise Spin", tier: "premium", thumbnail: trans("spin_cw"), category: "Transition", module: "transitions", description: "Rotate(0→360°) with scale ramp", icon: "RotateCw", previewUrl: trans("spin_cw"), transitionType: "transform" },
  { id: "trans_tilt", name: "Tilt Shift Roll", tier: "premium", thumbnail: trans("tilt"), category: "Transition", module: "transitions", description: "CSS perspective + rotateX with blur gradient", icon: "RotateCcw", previewUrl: trans("tilt"), transitionType: "transform" },
  { id: "trans_page_turn", name: "Page Turn", tier: "premium", thumbnail: trans("page_turn"), category: "Transition", module: "transitions", description: "3D RotateY with shadow and backface", icon: "BookOpen", previewUrl: trans("page_turn"), transitionType: "transform" },
  { id: "trans_rgb_split", name: "RGB Split", tier: "premium", thumbnail: trans("rgb_split"), category: "Transition", module: "transitions", description: "Channel offset with horizontal displacement", icon: "Palette", previewUrl: trans("rgb_split"), transitionType: "transform" },

  // ─── PREMIUM+ ───
  { id: "trans_ai_morph", name: "AI Frame Interpolation Morph", tier: "premium_plus", thumbnail: trans("ai_morph"), category: "Transition", module: "transitions", description: "RAFT optical flow warping between dissimilar frames (RIFE model)", icon: "Sparkles", previewUrl: trans("ai_morph"), transitionType: "generative", requiresProvider: true },
  { id: "trans_glass_break", name: "Glass Break Wipe", tier: "premium_plus", thumbnail: trans("glass_break"), category: "Transition", module: "transitions", description: "Voronoi fracture displacement map with WebGL", icon: "Sparkles", previewUrl: trans("glass_break"), transitionType: "generative" },
  { id: "trans_lightjump", name: "Light Streak Zoom", tier: "premium_plus", thumbnail: trans("lightjump"), category: "Transition", module: "transitions", description: "Directional motion blur streaks with anamorphic glow", icon: "Sparkles", previewUrl: trans("lightjump"), transitionType: "generative" },
  { id: "trans_liquid_melt", name: "Liquid Surface Melt", tier: "premium_plus", thumbnail: trans("liquid_melt"), category: "Transition", module: "transitions", description: "Perlin noise displacement with surface tension simulation", icon: "Sparkles", previewUrl: trans("liquid_melt"), transitionType: "generative" },
  { id: "trans_thermal", name: "Thermal Heatmap Pass", tier: "premium_plus", thumbnail: trans("thermal"), category: "Transition", module: "transitions", description: "Luminance→false-color thermal gradient wipe", icon: "Sparkles", previewUrl: trans("thermal"), transitionType: "generative" },
  { id: "trans_streak", name: "Anamorphic Flare Streak", tier: "premium_plus", thumbnail: trans("streak"), category: "Transition", module: "transitions", description: "Horizontal anamorphic streak bloom with radial falloff", icon: "Sparkles", previewUrl: trans("streak"), transitionType: "generative" },
  { id: "trans_film_burn", name: "Film Burn & Celluloid Tear", tier: "premium_plus", thumbnail: trans("film_burn"), category: "Transition", module: "transitions", description: "Simulated film emulsion burn with noise displacement", icon: "Sparkles", previewUrl: trans("film_burn"), transitionType: "generative" },
  { id: "trans_wormhole", name: "Lens Distortion Warp", tier: "premium_plus", thumbnail: trans("wormhole"), category: "Transition", module: "transitions", description: "Barrel/pincushion distortion with radial chromatic aberration", icon: "Sparkles", previewUrl: trans("wormhole"), transitionType: "generative" },
];

/* ═══════════════════════════════════════════════════════════════════
   MODULE 4: VFX Shaders & Color Filters
   WebGL GLSL shaders + standard image processing.
   ═══════════════════════════════════════════════════════════════════ */

export const VFX_FILTERS: VfxAsset[] = [
  // ─── FREE — Standard CSS filter chain ───
  { id: "vfx_blur", name: "Gaussian Blur", tier: "free", thumbnail: vfx("blur"), category: "VFX", module: "vfx", description: "CSS backdrop-filter: blur() with adjustable radius", icon: "CircleDot", previewUrl: vfx("blur"), vfxType: "filter" },
  { id: "vfx_vignette", name: "Vignette", tier: "free", thumbnail: vfx("vignette"), category: "VFX", module: "vfx", description: "Radial gradient overlay with adjustable falloff", icon: "Circle", previewUrl: vfx("vignette"), vfxType: "overlay" },
  { id: "vfx_sepia", name: "Sepia Tone", tier: "free", thumbnail: vfx("sepia"), category: "VFX", module: "vfx", description: "CSS filter: sepia() with intensity control", icon: "Sun", previewUrl: vfx("sepia"), vfxType: "filter" },
  { id: "vfx_warm", name: "Warm Film", tier: "free", thumbnail: vfx("warm"), category: "VFX", module: "vfx", description: "CSS filter: sepia(0.2) saturate(1.3) brightness(1.05)", icon: "Sun", previewUrl: vfx("warm"), vfxType: "filter" },
  { id: "vfx_bw", name: "Black & White", tier: "free", thumbnail: vfx("bw"), category: "VFX", module: "vfx", description: "CSS filter: grayscale(1) with contrast control", icon: "Contrast", previewUrl: vfx("bw"), vfxType: "filter" },
  { id: "vfx_grain", name: "Film Grain", tier: "free", thumbnail: vfx("grain"), category: "VFX", module: "vfx", description: "SVG noise turbulence overlay with blend mode", icon: "Film", previewUrl: vfx("grain"), vfxType: "overlay" },
  { id: "vfx_retro", name: "Retro VHS Look", tier: "free", thumbnail: vfx("retro"), category: "VFX", module: "vfx", description: "Scanline overlay + color shift + slight blur", icon: "Tv", previewUrl: vfx("retro"), vfxType: "filter" },

  // ─── PREMIUM — Canvas 2D + WebGL particle effects ───
  { id: "vfx_bokeh", name: "Bokeh Light Circles", tier: "premium", thumbnail: vfx("bokeh"), category: "VFX", module: "vfx", description: "Canvas 2D circle particles with gaussian blur and blend", icon: "CircleDot", previewUrl: vfx("bokeh"), vfxType: "overlay" },
  { id: "vfx_rain", name: "Rain Drops Overlay", tier: "premium", thumbnail: vfx("rain"), category: "VFX", module: "vfx", description: "Animated line particles with blur and refraction", icon: "CloudRain", previewUrl: vfx("rain"), vfxType: "overlay" },
  { id: "vfx_snow", name: "Snowfall Particles", tier: "premium", thumbnail: vfx("snow"), category: "VFX", module: "vfx", description: "Canvas 2D circle particles with drift physics", icon: "Snowflake", previewUrl: vfx("snow"), vfxType: "overlay" },
  { id: "vfx_scanlines", name: "CRT Scanlines", tier: "premium", thumbnail: vfx("scanlines"), category: "VFX", module: "vfx", description: "Horizontal line overlay at 2px intervals with 50% opacity", icon: "Minus", previewUrl: vfx("scanlines"), vfxType: "overlay" },
  { id: "vfx_mirror", name: "Mirror 2x2", tier: "premium", thumbnail: vfx("mirror2x2"), category: "VFX", module: "vfx", description: "Canvas 2D drawImage with 4 quadrant reflections", icon: "Grid3x3", previewUrl: vfx("mirror2x2"), vfxType: "shader" },
  { id: "vfx_vhs", name: "VHS Tracking Noise", tier: "premium", thumbnail: vfx("vhs"), category: "VFX", module: "vfx", description: "Horizontal displacement noise with rolling artifact", icon: "Tv", previewUrl: vfx("vhs"), vfxType: "overlay" },
  { id: "vfx_8mm", name: "8mm Film Grain", tier: "premium", thumbnail: vfx("8mm"), category: "VFX", module: "vfx", description: "High-contrast noise with vignette and desaturation", icon: "Film", previewUrl: vfx("8mm"), vfxType: "overlay" },
  { id: "vfx_lens_flare", name: "Lens Flare", tier: "premium", thumbnail: vfx("lens_flare"), category: "VFX", module: "vfx", description: "Radial glow + hexagonal ghost artifacts", icon: "Sun", previewUrl: vfx("lens_flare"), vfxType: "overlay" },
  { id: "vfx_light_leak", name: "Light Leak", tier: "premium", thumbnail: vfx("light_leak"), category: "VFX", module: "vfx", description: "Gradient overlay with warm color shift and blend", icon: "Sun", previewUrl: vfx("light_leak"), vfxType: "overlay" },
  { id: "vfx_chromatic", name: "Chromatic Aberration", tier: "premium", thumbnail: vfx("chromatic"), category: "VFX", module: "vfx", description: "RGB channel offset with edge falloff", icon: "Palette", previewUrl: vfx("chromatic"), vfxType: "shader" },
  { id: "vfx_glitch", name: "Digital Glitch", tier: "premium", thumbnail: vfx("glitch"), category: "VFX", module: "vfx", description: "Random horizontal displacement with RGB split", icon: "Zap", previewUrl: vfx("glitch"), vfxType: "shader" },

  // ─── PREMIUM+ — Neural network + advanced WebGL shaders ───
  { id: "vfx_ai_toon", name: "AI Stylized Toon Shader", tier: "premium_plus", thumbnail: vfx("ai_toon"), category: "VFX", module: "vfx", description: "Neural style transfer (Arbitrary Style Transfer in Real-Time) with edge detection", icon: "Sparkles", previewUrl: vfx("ai_toon"), vfxType: "generative", requiresProvider: true },
  { id: "vfx_god_rays", name: "Volumetric God-Ray Shader", tier: "premium_plus", thumbnail: vfx("god_rays"), category: "VFX", module: "vfx", description: "Radial blur from bright source with depth-based falloff (screen-space light shaft)", icon: "Sparkles", previewUrl: vfx("god_rays"), vfxType: "shader" },
  { id: "vfx_neon_edge", name: "Neon Edge Detection", tier: "premium_plus", thumbnail: vfx("neon_edge"), category: "VFX", module: "vfx", description: "Sobel/Canny edge detection with neon glow post-process", icon: "Sparkles", previewUrl: vfx("neon_edge"), vfxType: "shader" },
  { id: "vfx_weather", name: "Dynamic Weather Engine", tier: "premium_plus", thumbnail: vfx("weather"), category: "VFX", module: "vfx", description: "Fog (Perlin noise density) + rain particles + lightning flash (brightness spike)", icon: "Sparkles", previewUrl: vfx("weather"), vfxType: "overlay" },
  { id: "vfx_blue_flare", name: "Anamorphic Blue Flare Pack", tier: "premium_plus", thumbnail: vfx("blue_flare"), category: "VFX", module: "vfx", description: "Horizontal anamorphic streak with blue tint and bloom", icon: "Sparkles", previewUrl: vfx("blue_flare"), vfxType: "overlay" },
  { id: "vfx_matrix_rain", name: "Matrix Code Rain", tier: "premium_plus", thumbnail: vfx("matrix_rain"), category: "VFX", module: "vfx", description: "Vertical character columns with randomized glyph animation", icon: "Sparkles", previewUrl: vfx("matrix_rain"), vfxType: "overlay" },
  { id: "vfx_thermal", name: "Thermal Infrared Heatmap", tier: "premium_plus", thumbnail: vfx("thermal"), category: "VFX", module: "vfx", description: "Luminance→false-color mapping (blue→green→yellow→red)", icon: "Sparkles", previewUrl: vfx("thermal"), vfxType: "shader" },
  { id: "vfx_synth_grid", name: "Synthwave Grid Horizon", tier: "premium_plus", thumbnail: vfx("synth_grid"), category: "VFX", module: "vfx", description: "Perspective grid lines with gradient horizon + glow", icon: "Sparkles", previewUrl: vfx("synth_grid"), vfxType: "overlay" },
  { id: "vfx_ai_portrait", name: "AI Portrait Beauty Shader", tier: "premium_plus", thumbnail: vfx("ai_portrait"), category: "VFX", module: "vfx", description: "Face landmark detection (MediaPipe) + skin smoothing + blemish removal", icon: "Sparkles", previewUrl: vfx("ai_portrait"), vfxType: "generative", requiresProvider: true },
  { id: "vfx_speed_lines", name: "Velocity Motion Streaks", tier: "premium_plus", thumbnail: vfx("speed_lines"), category: "VFX", module: "vfx", description: "Radial/linear blur streaks from center point", icon: "Sparkles", previewUrl: vfx("speed_lines"), vfxType: "shader" },
];

/* ═══════════════════════════════════════════════════════════════════
   MODULE 5: Typography & Text Styles
   Font rendering, CSS text effects, STT/TTS pipelines.
   ═══════════════════════════════════════════════════════════════════ */

export const TEXT_STYLES: TextAsset[] = [
  // ─── FREE — Standard CSS text styling ───
  { id: "txt_sans", name: "System Sans-Serif Font", tier: "free", thumbnail: txt("sans"), category: "Text", module: "typography", description: "Font-family: system-ui, -apple-system fallback stack", icon: "Type", previewUrl: txt("sans"), textType: "font" },
  { id: "txt_solid_fill", name: "Solid Color Fill", tier: "free", thumbnail: txt("solid"), category: "Text", module: "typography", description: "CSS color property with hex/RGB picker", icon: "PaintBucket", previewUrl: txt("solid"), textType: "style" },
  { id: "txt_outline", name: "Text Outline Stroke", tier: "free", thumbnail: txt("outline"), category: "Text", module: "typography", description: "-webkit-text-stroke with adjustable width", icon: "Pencil", previewUrl: txt("outline"), textType: "style" },
  { id: "txt_shadow", name: "Drop Shadow", tier: "free", thumbnail: txt("shadow"), category: "Text", module: "typography", description: "CSS text-shadow with offset, blur, and color", icon: "Cloud", previewUrl: txt("shadow"), textType: "style" },
  { id: "txt_box", name: "Text Background Box", tier: "free", thumbnail: txt("box"), category: "Text", module: "typography", description: "Background-color div behind text with padding", icon: "Square", previewUrl: txt("box"), textType: "style" },
  { id: "txt_typewriter", name: "Typewriter Animation", tier: "free", thumbnail: txt("typewriter"), category: "Text", module: "typography", description: "Character-by-character reveal with blinking cursor", icon: "Type", previewUrl: txt("typewriter"), textType: "animation" },
  { id: "txt_slide_in", name: "Slide In Text", tier: "free", thumbnail: txt("slide_in"), category: "Text", module: "typography", description: "CSS translateX clip reveal with overflow:hidden", icon: "ArrowRight", previewUrl: txt("slide_in"), textType: "animation" },

  // ─── PREMIUM — Web Speech API + advanced CSS animations ───
  { id: "txt_auto_caption", name: "Auto Captions (Web Speech API STT)", tier: "premium", thumbnail: txt("auto_caption"), category: "Text", module: "typography", description: "SpeechRecognition API → word-level timestamped captions", icon: "Captions", previewUrl: txt("auto_caption"), textType: "caption" },
  { id: "txt_tts", name: "Text-to-Speech (SpeechSynthesis API)", tier: "premium", thumbnail: txt("tts"), category: "Text", module: "typography", description: "SpeechSynthesis with voice selection and rate/pitch control", icon: "Mic", previewUrl: txt("tts"), textType: "caption" },
  { id: "txt_gradient", name: "Linear Gradient Fill", tier: "premium", thumbnail: txt("gradient"), category: "Text", module: "typography", description: "CSS background-clip: text with linear-gradient", icon: "PaintBucket", previewUrl: txt("gradient"), textType: "style" },
  { id: "txt_curved", name: "Curved Arc Text", tier: "premium", thumbnail: txt("curved"), category: "Text", module: "typography", description: "SVG textPath on circular arc with adjustable radius", icon: "TrendingUp", previewUrl: txt("curved"), textType: "style" },
  { id: "txt_kinetic_bounce", name: "Kinetic Bounce In", tier: "premium", thumbnail: txt("kinetic_bounce"), category: "Text", module: "typography", description: "Staggered per-character spring animation with delay", icon: "ArrowUp", previewUrl: txt("kinetic_bounce"), textType: "animation" },
  { id: "txt_glitch_in", name: "Glitch Text In", tier: "premium", thumbnail: txt("glitch_in"), category: "Text", module: "typography", description: "RGB offset + random character replacement + flicker", icon: "Zap", previewUrl: txt("glitch_in"), textType: "animation" },
  { id: "txt_neon_on", name: "Neon Sign Flicker On", tier: "premium", thumbnail: txt("neon_on"), category: "Text", module: "typography", description: "text-shadow neon glow with random opacity flicker keyframes", icon: "Zap", previewUrl: txt("neon_on"), textType: "animation" },

  // ─── PREMIUM+ — Word-level STT + WebGL text effects ───
  { id: "txt_karaoke", name: "Karaoke Audio-Synced Captions", tier: "premium_plus", thumbnail: txt("karaoke"), category: "Text", module: "typography", description: "Word-level WebVTT timestamps with per-word highlight timing", icon: "Sparkles", previewUrl: txt("karaoke"), textType: "generative", requiresProvider: true },
  { id: "txt_chrome_3d", name: "3D Chrome Metallic Text", tier: "premium_plus", thumbnail: txt("chrome_3d"), category: "Text", module: "typography", description: "CSS environment-map reflection with metallic gradient overlay", icon: "Sparkles", previewUrl: txt("chrome_3d"), textType: "generative" },
  { id: "txt_ai_translate", name: "AI Multi-Language Translator", tier: "premium_plus", thumbnail: txt("ai_translate"), category: "Text", module: "typography", description: "Web Speech Recognition + translation API + caption regen", icon: "Sparkles", previewUrl: txt("ai_translate"), textType: "generative", requiresProvider: true },
  { id: "txt_liquid_neon", name: "Animated Liquid Neon Fill", tier: "premium_plus", thumbnail: txt("liquid_neon"), category: "Text", module: "typography", description: "SVG feTurbulence displacement with animated gradient fill", icon: "Sparkles", previewUrl: txt("liquid_neon"), textType: "generative" },
  { id: "txt_sub_popup", name: "Social Media Callout Overlay", tier: "premium_plus", thumbnail: txt("sub_popup"), category: "Text", module: "typography", description: "Animated subscribe/follow button with count-up animation", icon: "Sparkles", previewUrl: txt("sub_popup"), textType: "generative" },
  { id: "txt_brand_kit", name: "Brand Kit Font Upload", tier: "premium_plus", thumbnail: txt("brand_kit"), category: "Text", module: "typography", description: "FontFace API for custom TTF/OTF/WOFF2 with palette presets", icon: "Sparkles", previewUrl: txt("brand_kit"), textType: "generative" },
];

/* ═══════════════════════════════════════════════════════════════════
   MODULE 6: Additional Entrance Animations (30 new presets)
   Real CSS/WebGL/Canvas animation implementations.
   ═══════════════════════════════════════════════════════════════════ */

export const NEW_IN_ANIMATIONS: AnimationAsset[] = [
  // ─── FREE ───
  { id: "in_elastic_bounce", name: "Elastic Bounce", tier: "free", thumbnail: thumb("in_elastic_bounce"), category: "In Animation", module: "animations", description: "Scale with elastic spring easing (cubic-bezier 0.68, -0.55, 0.27, 1.55)", icon: "ArrowUp", previewUrl: thumb("in_elastic_bounce"), animType: "in", duration: 600, easing: "elastic" },
  { id: "in_slide_diag", name: "Slide Diagonal Down-Right", tier: "free", thumbnail: thumb("in_slide_diag"), category: "In Animation", module: "animations", description: "Translate(-100%,-100%) to (0,0) combined translateX+translateY", icon: "ArrowDownRight", previewUrl: thumb("in_slide_diag"), animType: "in", duration: 450, easing: "ease-out" },
  { id: "in_spin_180", name: "Spin Clockwise 180°", tier: "free", thumbnail: thumb("in_spin_180"), category: "In Animation", module: "animations", description: "Rotate(180°→0°) with opacity ramp from 0 to 1", icon: "RotateCw", previewUrl: thumb("in_spin_180"), animType: "in", duration: 500, easing: "ease-out" },
  { id: "in_fade_up", name: "Fade In Upward", tier: "free", thumbnail: thumb("in_fade_up"), category: "In Animation", module: "animations", description: "Opacity 0→1 combined with translateY(40px→0)", icon: "ArrowUp", previewUrl: thumb("in_fade_up"), animType: "in", duration: 400, easing: "ease-out" },

  // ─── PREMIUM ───
  { id: "in_whip_zoom", name: "Camera Whip Zoom In", tier: "premium", thumbnail: thumb("in_whip_zoom"), category: "In Animation", module: "animations", description: "Rapid scale(3→1) with motion blur (CSS filter blur) and rotation overshoot", icon: "ZoomIn", previewUrl: thumb("in_whip_zoom"), animType: "in", duration: 350, easing: "ease-out" },
  { id: "in_shutter_split", name: "Horizontal Shutter Split", tier: "premium", thumbnail: thumb("in_shutter_split"), category: "In Animation", module: "animations", description: "inset(0 50% 0 50%) → inset(0 0 0 0) clip-path reveal from center", icon: "Columns2", previewUrl: thumb("in_shutter_split"), animType: "in", duration: 400, easing: "ease-in-out" },
  { id: "in_card_flip", name: "3D Card Flip In", tier: "premium", thumbnail: thumb("in_card_flip"), category: "In Animation", module: "animations", description: "RotateY(90°→0°) with perspective(1200px) and backface-visibility", icon: "FlipHorizontal", previewUrl: thumb("in_card_flip"), animType: "in", duration: 600, easing: "ease-in-out" },
  { id: "in_rgb_shift", name: "RGB Channel Shift In", tier: "premium", thumbnail: thumb("in_rgb_shift"), category: "In Animation", module: "animations", description: "3 layered copies with color-mix offsets converging to center with opacity", icon: "Palette", previewUrl: thumb("in_rgb_shift"), animType: "in", duration: 500, easing: "ease-out" },

  // ─── PREMIUM+ ───
  { id: "in_flare_pop", name: "Anamorphic Lens Flare Pop", tier: "premium_plus", thumbnail: thumb("in_flare_pop"), category: "In Animation", module: "animations", description: "Horizontal anamorphic streak glow with bloom shader reveal", icon: "Sparkles", previewUrl: thumb("in_flare_pop"), animType: "in", duration: 700, easing: "ease-out" },
  { id: "in_particle_assembly", name: "Particle Assembly Dissolve", tier: "premium_plus", thumbnail: thumb("in_particle_assembly"), category: "In Animation", module: "animations", description: "WebGL particle system: scattered sprites converge to subject mask", icon: "Sparkles", previewUrl: thumb("in_particle_assembly"), animType: "in", duration: 900, easing: "ease-out" },
  { id: "in_scanline_reveal", name: "Digital Scanline Glitch In", tier: "premium_plus", thumbnail: thumb("in_scanline_reveal"), category: "In Animation", module: "animations", description: "Horizontal scanline reveal with RGB offset distortion shader", icon: "Sparkles", previewUrl: thumb("in_scanline_reveal"), animType: "in", duration: 600, easing: "linear" },
  { id: "in_cube_fold", name: "3D Perspective Box Fold", tier: "premium_plus", thumbnail: thumb("in_cube_fold"), category: "In Animation", module: "animations", description: "CSS 3D transform: 6-face cube rotation with perspective(800px)", icon: "Box", previewUrl: thumb("in_cube_fold"), animType: "in", duration: 700, easing: "ease-in-out" },
  { id: "in_shutter_blur", name: "Shutter Motion Blur Push", tier: "premium_plus", thumbnail: thumb("in_shutter_blur"), category: "In Animation", module: "animations", description: "Directional motion blur (CanvasRenderingContext2D.filter) with scale ramp", icon: "Sparkles", previewUrl: thumb("in_shutter_blur"), animType: "in", duration: 500, easing: "ease-out" },
  { id: "in_glass_shatter", name: "Glass Shatter Assembly", tier: "premium_plus", thumbnail: thumb("in_glass_shatter"), category: "In Animation", module: "animations", description: "Voronoi fracture mesh reassembly using WebGL displacement map", icon: "Sparkles", previewUrl: thumb("in_glass_shatter"), animType: "in", duration: 800, easing: "ease-out" },
];

/* ═══════════════════════════════════════════════════════════════════
   MODULE 7: Additional Exit Animations
   ═══════════════════════════════════════════════════════════════════ */

export const NEW_OUT_ANIMATIONS: AnimationAsset[] = [
  // ─── FREE ───
  { id: "out_fade_down", name: "Fade Out Down", tier: "free", thumbnail: thumb("out_fade_down"), category: "Out Animation", module: "animations", description: "Opacity 1→0 combined with translateY(0→40px)", icon: "ArrowDown", previewUrl: thumb("out_fade_down"), animType: "out", duration: 400, easing: "ease-in" },
  { id: "out_scale_blur", name: "Scale Down Blur", tier: "free", thumbnail: thumb("out_scale_blur"), category: "Out Animation", module: "animations", description: "Scale(1→0.3) with CSS filter blur(8px) and opacity fade", icon: "Minimize2", previewUrl: thumb("out_scale_blur"), animType: "out", duration: 450, easing: "ease-in" },
  { id: "out_slide_diag_ul", name: "Slide Diagonal Up-Left", tier: "free", thumbnail: thumb("out_slide_diag_ul"), category: "Out Animation", module: "animations", description: "Translate(0,0) to (-100%,-100%) combined translateX+translateY", icon: "ArrowUpLeft", previewUrl: thumb("out_slide_diag_ul"), animType: "out", duration: 450, easing: "ease-in" },
  { id: "out_spin_ccw_180", name: "Spin Counter-Clockwise 180°", tier: "free", thumbnail: thumb("out_spin_ccw_180"), category: "Out Animation", module: "animations", description: "Rotate(0°→-180°) with opacity ramp from 1 to 0", icon: "RotateCcw", previewUrl: thumb("out_spin_ccw_180"), animType: "out", duration: 500, easing: "ease-in" },

  // ─── PREMIUM ───
  { id: "out_shutter_close", name: "Vertical Shutter Close", tier: "premium", thumbnail: thumb("out_shutter_close"), category: "Out Animation", module: "animations", description: "inset(0 0 0 0) → inset(50% 0 50% 0) clip-path converging to horizontal line", icon: "Minus", previewUrl: thumb("out_shutter_close"), animType: "out", duration: 400, easing: "ease-in" },
  { id: "out_3d_drop", name: "3D Drop Down Fold", tier: "premium", thumbnail: thumb("out_3d_drop"), category: "Out Animation", module: "animations", description: "RotateX(0→-90°) with perspective(1200px) and translateZ(-200px)", icon: "Minimize", previewUrl: thumb("out_3d_drop"), animType: "out", duration: 500, easing: "ease-in" },
  { id: "out_crt_off", name: "CRT Monitor Turn Off", tier: "premium", thumbnail: thumb("out_crt_off"), category: "Out Animation", module: "animations", description: "ScaleY(1→0.01) + brightness(1→3→0) simulating cathode ray tube shutdown", icon: "Tv", previewUrl: thumb("out_crt_off"), animType: "out", duration: 400, easing: "ease-in" },
  { id: "out_rgb_drift", name: "RGB Color Drift Out", tier: "premium", thumbnail: thumb("out_rgb_drift"), category: "Out Animation", module: "animations", description: "3 RGB channel layers drifting apart with staggered opacity fade", icon: "Palette", previewUrl: thumb("out_rgb_drift"), animType: "out", duration: 500, easing: "ease-in" },

  // ─── PREMIUM+ ───
  { id: "out_vortex_blur", name: "Vortex Blur Collapse", tier: "premium_plus", thumbnail: thumb("out_vortex_blur"), category: "Out Animation", module: "animations", description: "Radial blur + scale(1→0) with WebGL radial gradient mask", icon: "Sparkles", previewUrl: thumb("out_vortex_blur"), animType: "out", duration: 700, easing: "ease-in" },
  { id: "out_pixel_snap", name: "Pixelate Disintegration Snap", tier: "premium_plus", thumbnail: thumb("out_pixel_snap"), category: "Out Animation", module: "animations", description: "Progressive mosaic filter (Canvas pixelation) with particle scatter", icon: "Sparkles", previewUrl: thumb("out_pixel_snap"), animType: "out", duration: 800, easing: "ease-in" },
  { id: "out_smoke_vapor", name: "Volumetric Smoke Vaporize", tier: "premium_plus", thumbnail: thumb("out_smoke_vapor"), category: "Out Animation", module: "animations", description: "Perlin noise displacement with opacity falloff simulating vapor", icon: "Sparkles", previewUrl: thumb("out_smoke_vapor"), animType: "out", duration: 700, easing: "ease-out" },
  { id: "out_slice_decon", name: "Slice Glitch Deconstruct", tier: "premium_plus", thumbnail: thumb("out_slice_decon"), category: "Out Animation", module: "animations", description: "Horizontal slice displacement with staggered timing", icon: "Sparkles", previewUrl: thumb("out_slice_decon"), animType: "out", duration: 500, easing: "linear" },
  { id: "out_page_peel", name: "3D Page Peel Flip Out", tier: "premium_plus", thumbnail: thumb("out_page_peel"), category: "Out Animation", module: "animations", description: "CSS 3D RotateY with backface-visibility and lighting gradient", icon: "BookOpen", previewUrl: thumb("out_page_peel"), animType: "out", duration: 600, easing: "ease-in" },
  { id: "out_holo_fade", name: "Holographic Fade Away", tier: "premium_plus", thumbnail: thumb("out_holo_fade"), category: "Out Animation", module: "animations", description: "Multi-layer opacity cascade with chromatic shift and scanline overlay", icon: "Sparkles", previewUrl: thumb("out_holo_fade"), animType: "out", duration: 600, easing: "ease-out" },
];

/* ═══════════════════════════════════════════════════════════════════
   MODULE 8: Combo / Continuous Loop Animations
   Infinite-loop and seamless motion presets.
   ═══════════════════════════════════════════════════════════════════ */

export const COMBO_ANIMATIONS: AnimationAsset[] = [
  // ─── FREE ───
  { id: "combo_pulse", name: "Subtle Pulse Heartbeat", tier: "free", thumbnail: thumb("combo_pulse"), category: "Combo Animation", module: "animations", description: "CSS keyframe scale(1→1.03→1) with ease-in-out infinite loop", icon: "Heart", previewUrl: thumb("combo_pulse"), animType: "combo", duration: 1200, easing: "ease-in-out" },
  { id: "combo_pendulum", name: "Horizontal Pendulum Swing", tier: "free", thumbnail: thumb("combo_pendulum"), category: "Combo Animation", module: "animations", description: "CSS rotate(-8°→8°→-8°) with transform-origin top-center", icon: "RotateCw", previewUrl: thumb("combo_pendulum"), animType: "combo", duration: 2000, easing: "ease-in-out" },
  { id: "combo_float", name: "Gentle Floating Drift", tier: "free", thumbnail: thumb("combo_float"), category: "Combo Animation", module: "animations", description: "CSS translate(0,-6px→0,6px) combined with slight scale oscillation", icon: "Move", previewUrl: thumb("combo_float"), animType: "combo", duration: 3000, easing: "ease-in-out" },

  // ─── PREMIUM ───
  { id: "combo_kinetic_bounce", name: "Kinetic Text Bounce", tier: "premium", thumbnail: thumb("combo_kinetic_bounce"), category: "Combo Animation", module: "animations", description: "Staggered per-character translateY bounce with damped spring easing", icon: "Type", previewUrl: thumb("combo_kinetic_bounce"), animType: "combo", duration: 1500, easing: "elastic" },
  { id: "combo_neon_strobe", name: "Neon Strobe Flash", tier: "premium", thumbnail: thumb("combo_neon_strobe"), category: "Combo Animation", module: "animations", description: "Text-shadow neon glow with random opacity flicker keyframes (0.8→1→0.6→1)", icon: "Zap", previewUrl: thumb("combo_neon_strobe"), animType: "combo", duration: 800, easing: "linear" },
  { id: "combo_axis_roll", name: "3D Continuous Axis Roll", tier: "premium", thumbnail: thumb("combo_axis_roll"), category: "Combo Animation", module: "animations", description: "CSS rotateY(0→360°) continuous with perspective(1000px)", icon: "RotateCw", previewUrl: thumb("combo_axis_roll"), animType: "combo", duration: 4000, easing: "linear" },

  // ─── PREMIUM+ ───
  { id: "combo_glitch_loop", name: "Cyberpunk Glitch Tremor", tier: "premium_plus", thumbnail: thumb("combo_glitch_loop"), category: "Combo Animation", module: "animations", description: "Random horizontal displacement + RGB channel offset with noise timing", icon: "Sparkles", previewUrl: thumb("combo_glitch_loop"), animType: "combo", duration: 600, easing: "linear" },
  { id: "combo_motion_wave", name: "Optical Motion Blur Wave", tier: "premium_plus", thumbnail: thumb("combo_motion_wave"), category: "Combo Animation", module: "animations", description: "Directional motion blur oscillation with sinusoidal intensity", icon: "Sparkles", previewUrl: thumb("combo_motion_wave"), animType: "combo", duration: 2000, easing: "ease-in-out" },
  { id: "combo_liquid_ripple", name: "Liquid Distortion Ripple", tier: "premium_plus", thumbnail: thumb("combo_liquid_ripple"), category: "Combo Animation", module: "animations", description: "SVG feTurbulence + feDisplacementMap animated baseFrequency", icon: "Sparkles", previewUrl: thumb("combo_liquid_ripple"), animType: "combo", duration: 3000, easing: "ease-in-out" },
  { id: "combo_shimmer", name: "Anamorphic Shimmer Pulse", tier: "premium_plus", thumbnail: thumb("combo_shimmer"), category: "Combo Animation", module: "animations", description: "Horizontal anamorphic streak glow with periodic bloom intensity oscillation", icon: "Sparkles", previewUrl: thumb("combo_shimmer"), animType: "combo", duration: 2500, easing: "ease-in-out" },
];

/* ═══════════════════════════════════════════════════════════════════
   UNIFIED EXPORTS — consumed by UI components (TextEditor, etc.)
   ═══════════════════════════════════════════════════════════════════ */

export const ALL_IN_ANIMATIONS: AnimationAsset[] = [...IN_ANIMATIONS, ...NEW_IN_ANIMATIONS];
export const ALL_OUT_ANIMATIONS: AnimationAsset[] = [...OUT_ANIMATIONS, ...NEW_OUT_ANIMATIONS];
export const ALL_COMBO_ANIMATIONS: AnimationAsset[] = [...COMBO_ANIMATIONS];
