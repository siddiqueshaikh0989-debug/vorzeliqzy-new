/**
 * S851–S875 catalogue: the three preserved names plus honest statuses.
 * S870 is partial because temporal history is session-scoped; everything else
 * runs the real operation on the open project.
 */
import { SHADE3_STATUS } from "./stage3";

export interface Stage6Feature {
  id: string;
  original: string;
  professional: string;
  easy: string;
  status: "done" | "partial" | "planned";
  note?: string | undefined;
}

const row = (id: string, original: string, professional: string, easy: string): Stage6Feature => ({
  id,
  original,
  professional,
  easy,
  status: SHADE3_STATUS[id] ?? "partial",
  ...(SHADE3_STATUS[id] === "partial"
    ? {
        note: "Temporal history lives in the session: reopening the project starts a fresh accumulation.",
      }
    : {}),
});

export const STAGE6_FEATURES: Stage6Feature[] = [
  row(
    "S851",
    "Advanced Global Illumination Controller",
    "Global Illumination Control System",
    "Global Lighting",
  ),
  row(
    "S852",
    "Dynamic Shadow Resolution Manager",
    "Adaptive Shadow Resolution System",
    "Shadow Quality",
  ),
  row(
    "S853",
    "Physically Based Material Editor",
    "Physically Based Material Editing System",
    "Material Editor",
  ),
  row(
    "S854",
    "Real-Time Reflection Probe Manager",
    "Real-Time Reflection Probe System",
    "Reflection Probes",
  ),
  row(
    "S855",
    "Ambient Occlusion Quality Controller",
    "Ambient Occlusion Quality System",
    "AO Quality",
  ),
  row(
    "S856",
    "High Dynamic Range Exposure Controller",
    "HDR Exposure Control System",
    "HDR Exposure",
  ),
  row(
    "S857",
    "Light Temperature Calibration Tool",
    "Light Color Temperature Calibration",
    "Light Temperature",
  ),
  row("S858", "Area Light Shape Editor", "Area Light Geometry Editing System", "Area Light Shape"),
  row(
    "S859",
    "Shadow Softness and Penumbra Controller",
    "Shadow Softness Control System",
    "Soft Shadows",
  ),
  row(
    "S860",
    "Screen-Space Reflection Quality Manager",
    "Screen-Space Reflection Quality System",
    "Reflection Quality",
  ),
  row(
    "S861",
    "Physically Based Surface Roughness Editor",
    "Surface Roughness Editing System",
    "Surface Roughness",
  ),
  row(
    "S862",
    "Metallic Surface Response Controller",
    "Metallic Material Response System",
    "Metallic Control",
  ),
  row(
    "S863",
    "Transmission and Refraction Material Tool",
    "Material Transmission and Refraction System",
    "Glass Materials",
  ),
  row(
    "S864",
    "Normal Map Strength Controller",
    "Normal Map Strength Adjustment System",
    "Normal Strength",
  ),
  row("S865", "Displacement Mapping Editor", "Displacement Mapping System", "Surface Displacement"),
  row(
    "S866",
    "Light Linking and Exclusion Manager",
    "Light Linking and Exclusion System",
    "Light Linking",
  ),
  row("S867", "Volumetric Light Beam Controller", "Volumetric Light Beam System", "Light Beams"),
  row(
    "S868",
    "Color Management and View Transform Editor",
    "Color Management and View Transform System",
    "Color Management",
  ),
  row(
    "S869",
    "Render Sampling Quality Controller",
    "Adaptive Render Sampling System",
    "Render Samples",
  ),
  row(
    "S870",
    "Temporal Anti-Aliasing Controller",
    "Temporal Anti-Aliasing System",
    "Smooth Rendering",
  ),
  row(
    "S871",
    "Material Library and Preset Manager",
    "Reusable Material Library System",
    "Material Library",
  ),
  row(
    "S872",
    "Environment Lighting and Background Editor",
    "Environment Lighting Editor",
    "Environment Light",
  ),
  row(
    "S873",
    "Light Intensity and Falloff Editor",
    "Light Intensity and Attenuation System",
    "Light Strength",
  ),
  row("S874", "Render Denoising Quality Controller", "Render Denoising System", "Render Denoiser"),
  row(
    "S875",
    "Lighting and Material Quality Inspector",
    "Lighting and Material Validation System",
    "Lighting Checker",
  ),
];
