/**
 * S876–S900 catalogue: the three preserved names plus honest statuses.
 * S881 (hair) and S882 (fracture) are partial: real solvers, documented gaps
 * (no guide-hair simulation; rigid triangle clusters rather than crack growth).
 */
import { VFX4_STATUS } from "./stage4";

export interface Stage7Feature {
  id: string;
  original: string;
  professional: string;
  easy: string;
  status: "done" | "partial" | "planned";
  note?: string | undefined;
}

const NOTES: Record<string, string> = {
  S881: "Strand chains only: no guide hairs, clumping or body collision.",
  S882: "Fragments are rigid triangle clusters; cracks are not stress-propagated.",
};

const row = (id: string, original: string, professional: string, easy: string): Stage7Feature => ({
  id,
  original,
  professional,
  easy,
  status: VFX4_STATUS[id] ?? "partial",
  ...(NOTES[id] ? { note: NOTES[id] } : {}),
});

export const STAGE7_FEATURES: Stage7Feature[] = [
  row(
    "S876",
    "Advanced Particle System Editor",
    "Particle Simulation Editing System",
    "Particle Editor",
  ),
  row(
    "S877",
    "Procedural Fire and Flame Effects Generator",
    "Procedural Fire and Flame Effects System",
    "Fire Effects",
  ),
  row(
    "S878",
    "Real-Time Smoke Simulation Controller",
    "Real-Time Smoke Simulation System",
    "Smoke Simulator",
  ),
  row(
    "S879",
    "Fluid Dynamics Simulation Workspace",
    "Fluid Dynamics Simulation System",
    "Fluid Simulator",
  ),
  row(
    "S880",
    "Cloth and Fabric Physics Simulator",
    "Cloth Physics Simulation System",
    "Cloth Simulator",
  ),
  row("S881", "Hair and Fur Dynamics Controller", "Hair and Fur Simulation System", "Hair Physics"),
  row(
    "S882",
    "Destruction and Fracture Effects Engine",
    "Procedural Destruction and Fracture System",
    "Destruction Effects",
  ),
  row("S883", "Rigid Body Physics Controller", "Rigid Body Simulation System", "Rigid Bodies"),
  row("S884", "Soft Body Deformation Simulator", "Soft Body Deformation System", "Soft Body"),
  row(
    "S885",
    "Wind and Environmental Force Controller",
    "Environmental Force Simulation System",
    "Wind Effects",
  ),
  row(
    "S886",
    "Advanced Particle Collision Manager",
    "Particle Collision System",
    "Particle Collisions",
  ),
  row(
    "S887",
    "Procedural Debris Generation Tool",
    "Procedural Debris Generation System",
    "Debris Generator",
  ),
  row(
    "S888",
    "Dynamic Water Surface Simulator",
    "Dynamic Water Simulation System",
    "Water Simulator",
  ),
  row(
    "S889",
    "Ocean Wave and Surface Generator",
    "Procedural Ocean Wave System",
    "Ocean Generator",
  ),
  row(
    "S890",
    "Simulation Cache and Playback Manager",
    "Simulation Cache Management System",
    "Simulation Cache",
  ),
  row(
    "S891",
    "Advanced Color Grading Workspace",
    "Professional Color Grading System",
    "Color Grading",
  ),
  row(
    "S892",
    "Bloom and Glare Effects Controller",
    "Bloom and Glare Processing System",
    "Bloom Effects",
  ),
  row("S893", "Motion Blur Processing Engine", "Motion Blur Processing System", "Motion Blur"),
  row(
    "S894",
    "Depth of Field Post-Processing Tool",
    "Depth of Field Processing System",
    "Depth of Field",
  ),
  row(
    "S895",
    "Chromatic Aberration Effects Controller",
    "Chromatic Aberration Processing System",
    "Color Fringing",
  ),
  row(
    "S896",
    "Vignette and Lens Shading Controller",
    "Vignette and Lens Shading System",
    "Vignette",
  ),
  row("S897", "Film Grain and Texture Effects Tool", "Film Grain Processing System", "Film Grain"),
  row(
    "S898",
    "Multi-Layer Compositing Workspace",
    "Multi-Layer Compositing System",
    "Layer Compositor",
  ),
  row(
    "S899",
    "Visual Effects Node Graph Editor",
    "Visual Effects Node Graph System",
    "VFX Node Editor",
  ),
  row(
    "S900",
    "Visual Effects Quality Inspector",
    "Visual Effects Validation System",
    "VFX Checker",
  ),
];
