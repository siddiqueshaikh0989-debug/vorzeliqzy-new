/**
 * S826–S850 catalogue with the three preserved names and honest statuses.
 * "done" means the shading workspace runs the real operation; ray tracing and
 * the wavefront pass are "partial" because this build has no GPU backend.
 */
import { SHADE2_STATUS } from "./stage2";

export interface Stage5Feature {
  id: string;
  original: string;
  professional: string;
  easy: string;
  status: "done" | "partial" | "planned";
  note?: string | undefined;
}

const row = (id: string, original: string, professional: string, easy: string): Stage5Feature => ({
  id,
  original,
  professional,
  easy,
  status: SHADE2_STATUS[id] ?? "partial",
  ...(SHADE2_STATUS[id] === "partial"
    ? { note: "CPU render path only: no GPU ray-tracing or wavefront backend in this build." }
    : {}),
});

export const STAGE5_FEATURES: Stage5Feature[] = [
  row("S826", "Shader Graph Node Group Tool", "Reusable Shader Node Group Editor", "Shader Groups"),
  row(
    "S827",
    "Dermal Sub-Surface Light Shader",
    "Skin Subsurface Lighting Shader",
    "Skin Lighting",
  ),
  row(
    "S828",
    "Render Composite Node Engine",
    "Node-Based Render Compositing Engine",
    "Composite Editor",
  ),
  row(
    "S829",
    "Viewport Shading Resolution Lock",
    "Viewport Resolution Control System",
    "Resolution Lock",
  ),
  row("S830", "Camera Field of View Adjuster", "Camera FOV Adjustment System", "Camera FOV"),
  row(
    "S831",
    "Viewport Ray-Tracing Shader Core",
    "Viewport Ray-Tracing Shader Engine",
    "Ray-Traced View",
  ),
  row(
    "S832",
    "Cel-Shading Highlight Color Tool",
    "Cel-Shading Highlight Control",
    "Anime Highlights",
  ),
  row("S833", "Ink Line Smoothness Filter", "Ink Line Smoothing System", "Smooth Ink Lines"),
  row(
    "S834",
    "HDR Environment Light Balancer",
    "HDR Environment Lighting Balance System",
    "HDR Light Balance",
  ),
  row("S835", "Volumetric Fog Density Slider", "Volumetric Fog Density Controller", "Fog Control"),
  row(
    "S836",
    "Shader Graph Output Node Tool",
    "Shader Graph Output Configuration",
    "Shader Output",
  ),
  row(
    "S837",
    "Skin Sub-Surface Scattering Mesh",
    "Skin Subsurface Scattering Material System",
    "Skin Scattering",
  ),
  row("S838", "Render Layer Masking Engine", "Render Layer Masking System", "Layer Masks"),
  row(
    "S839",
    "Viewport Shading Preview Window",
    "Interactive Viewport Shading Preview",
    "Shader Preview",
  ),
  row(
    "S840",
    "Camera Shutter Angle Controller",
    "Camera Shutter Angle and Motion Blur Control",
    "Shutter Control",
  ),
  row(
    "S841",
    "Photonic Wavefront Renderer",
    "Wavefront-Based Rendering Engine",
    "Wavefront Render",
  ),
  row("S842", "Cel-Shading Color Band Tool", "Cel-Shading Color Band Editor", "Anime Color Bands"),
  row("S843", "Ink Line Texture Overlay Tool", "Ink Line Texture Overlay System", "Ink Textures"),
  row(
    "S844",
    "HDR Environment Rotation Slider",
    "HDR Environment Rotation Controller",
    "HDR Rotation",
  ),
  row("S845", "Volumetric Smoke Density Shader", "Volumetric Smoke Shading System", "Smoke Shader"),
  row("S846", "Custom Shader Node Graph Core", "Custom Shader Node Graph Engine", "Shader Builder"),
  row("S847", "Sub-Surface Dermal Color Shader", "Subsurface Skin Color Shader", "Skin Color"),
  row(
    "S848",
    "Multi-Pass Render Channel Exporter",
    "Multi-Pass Render Channel Export System",
    "Render Pass Export",
  ),
  row(
    "S849",
    "Viewport Shading Render Benchmark",
    "Viewport Rendering Performance Benchmark",
    "Shading Benchmark",
  ),
  row(
    "S850",
    "Optical Lens Distortion Engine",
    "Optical Lens Distortion Processing System",
    "Lens Effects",
  ),
];
