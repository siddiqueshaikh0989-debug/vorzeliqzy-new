/**
 * S901–S925 catalogue: three preserved names plus honest statuses.
 * The documented gaps are listed with each partial id.
 */
import { PHYS5_STATUS } from "./stage5";

export interface Stage8Feature {
  id: string;
  original: string;
  professional: string;
  easy: string;
  status: "done" | "partial" | "planned";
  note?: string | undefined;
}

const NOTES: Record<string, string> = {
  S904: "1-DOF hinge with a PD drive; no 6-DOF, gear or friction joints.",
  S905: "Torque estimate from gravity + inertial terms on point-mass bones.",
  S906: "Nearest-bone mesh skinning; no volumetric muscle simulation.",
  S909: "2D inverted-pendulum recovery; no stepping or arm response.",
  S911: "Kinematic gait; motion is not driven by ground contact forces.",
  S914: "Capsule proxies for whole characters; no per-limb interaction.",
  S919: "One-way coupling to a 2D speed field.",
  S920: "2D Laplace-pressure droplets; not a 3D two-phase solve.",
};

const row = (id: string, original: string, professional: string, easy: string): Stage8Feature => ({
  id,
  original,
  professional,
  easy,
  status: PHYS5_STATUS[id] ?? "partial",
  ...(NOTES[id] ? { note: NOTES[id] } : {}),
});

export const STAGE8_FEATURES: Stage8Feature[] = [
  row(
    "S901",
    "Advanced Physics Constraint Editor",
    "Physics Constraint Editing System",
    "Physics Constraints",
  ),
  row(
    "S902",
    "Collision Shape Authoring Workspace",
    "Collision Shape Editing System",
    "Collision Shapes",
  ),
  row(
    "S903",
    "Multi-Body Physics Simulation Manager",
    "Multi-Body Physics Simulation System",
    "Body Simulator",
  ),
  row(
    "S904",
    "Advanced Joint Dynamics Controller",
    "Joint Dynamics Control System",
    "Joint Dynamics",
  ),
  row("S905", "Inverse Dynamics Motion Solver", "Inverse Dynamics Solving System", "Motion Solver"),
  row(
    "S906",
    "Procedural Muscle Deformation System",
    "Procedural Muscle Deformation Engine",
    "Muscle Deformation",
  ),
  row(
    "S907",
    "Advanced Skeletal Deformation Controller",
    "Skeletal Deformation Control System",
    "Skeletal Deformation",
  ),
  row(
    "S908",
    "Character Ground Contact Solver",
    "Character Ground Contact Solving System",
    "Ground Contact",
  ),
  row(
    "S909",
    "Dynamic Balance Recovery Simulator",
    "Dynamic Balance Recovery System",
    "Balance Recovery",
  ),
  row(
    "S910",
    "Advanced Motion Trajectory Optimizer",
    "Motion Trajectory Optimization System",
    "Motion Optimizer",
  ),
  row(
    "S911",
    "Physics-Based Character Locomotion Controller",
    "Physics-Based Locomotion System",
    "Character Movement",
  ),
  row(
    "S912",
    "Advanced Foot IK and Grounding Solver",
    "Foot Inverse Kinematics and Grounding System",
    "Foot IK",
  ),
  row(
    "S913",
    "Dynamic Body Weight Distribution Tool",
    "Body Weight Distribution Analysis System",
    "Weight Distribution",
  ),
  row(
    "S914",
    "Multi-Character Physics Interaction System",
    "Multi-Character Physics Interaction Engine",
    "Character Interaction",
  ),
  row(
    "S915",
    "Advanced Physical Animation Blending Tool",
    "Physics-Driven Animation Blending System",
    "Physics Blending",
  ),
  row(
    "S916",
    "Procedural Rope and Cable Simulator",
    "Rope and Cable Simulation System",
    "Rope Simulator",
  ),
  row(
    "S917",
    "Advanced Spring and Suspension Dynamics",
    "Spring and Suspension Simulation System",
    "Spring Physics",
  ),
  row(
    "S918",
    "Destruction Impact and Damage Analyzer",
    "Impact and Damage Analysis System",
    "Damage Analyzer",
  ),
  row(
    "S919",
    "Advanced Particle Fluid Coupling System",
    "Particle-Fluid Interaction System",
    "Fluid Particles",
  ),
  row(
    "S920",
    "Dynamic Surface Tension Simulator",
    "Surface Tension Simulation System",
    "Surface Tension",
  ),
  row(
    "S921",
    "Advanced Physics Simulation Timeline",
    "Physics Simulation Timeline System",
    "Physics Timeline",
  ),
  row(
    "S922",
    "Multi-Resolution Physics Solver",
    "Multi-Resolution Physics Solving System",
    "Physics Quality",
  ),
  row(
    "S923",
    "Physics Simulation Stability Inspector",
    "Physics Stability Validation System",
    "Stability Checker",
  ),
  row(
    "S924",
    "Advanced Physics Cache Optimizer",
    "Physics Cache Optimization System",
    "Cache Optimizer",
  ),
  row(
    "S925",
    "Physics Simulation Quality Inspector",
    "Physics Simulation Validation System",
    "Physics Checker",
  ),
];
