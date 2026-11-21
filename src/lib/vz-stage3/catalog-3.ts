/**
 * Batch 3, Stage 3 — S551–S575 (rig workflow, libraries and retargeting).
 */
import type { Stage3Feature } from "./catalog";

export const STAGE3C_FEATURES: Stage3Feature[] = [
  { id: "S551", original: "Rig Version History & Diff Engine", professional: "Rig Version History and Comparison System", easy: "Rig Version History", status: "done" },
  { id: "S552", original: "Pose Control Configuration Preset Library", professional: "Pose Control Preset Library", easy: "Pose Presets", status: "done" },
  { id: "S553", original: "Granular Rig Freeze & Lock Controller", professional: "Per-Component Rig Lock System", easy: "Rig Lock Controls", status: "done" },
  { id: "S554", original: "Universal Rig Import/Export Converter", professional: "Universal Rig Format Import and Export", easy: "Rig Import & Export", status: "done", note: "Uses the project's own rig payload format; it is not an FBX/BVH converter." },
  { id: "S555", original: "Universal Character Rigging Workspace", professional: "Integrated Character Rigging Workspace", easy: "Rigging Workspace", status: "done" },
  { id: "S556", original: "Sub-Atomic Joint Binding Synthesizer", professional: "Automated Joint Binding System", easy: "Joint Binder", status: "done", note: "Binds the mesh with a multi-influence distance falloff." },
  { id: "S557", original: "Non-Linear Curve IK Solver", professional: "Curve-Based Inverse Kinematics Solver", easy: "Curve IK", status: "done", note: "Conforms the chain to a sampled cubic Bézier; it is a static curve solve, not a dynamics solver." },
  { id: "S558", original: "Volumetric Skin Tension Estimator", professional: "Skin Deformation Tension Analyzer", easy: "Skin Tension Tool", status: "done", note: "Reports measured skin tension from the posed skinned mesh." },
  { id: "S559", original: "Multi-Limb Synchronization Rig Mesh", professional: "Multi-Limb Motion Synchronization System", easy: "Limb Sync", status: "done" },
  { id: "S560", original: "Real-Time Weight Paint Brush Array", professional: "Multi-Brush Weight Painting System", easy: "Weight Paint Brushes", status: "done", note: "Multi-brush weight painting across several bone columns." },
  { id: "S561", original: "Bone Weight Symmetry Enforcer", professional: "Symmetrical Bone Weight Correction System", easy: "Weight Symmetry", status: "done" },
  { id: "S562", original: "Dynamic Rig Constraint Matrix", professional: "Dynamic Rig Constraint Manager", easy: "Constraint Matrix", status: "done" },
  { id: "S563", original: "Universal MoCap Bone Mapping Interface", professional: "Motion Capture Bone Mapping System", easy: "MoCap Bone Mapper", status: "done", note: "Auto-maps imported capture joints (BVH/JSON/CSV) onto the rig and reports unmapped channels; FBX is not parsed." },
  { id: "S564", original: "Retargeting Velocity Matcher", professional: "Animation Retargeting Velocity Matcher", easy: "Motion Speed Matcher", status: "done" },
  { id: "S565", original: "Rig Pose Interpolation Engine", professional: "Rig Pose Interpolation System", easy: "Pose Interpolator", status: "done" },
  { id: "S566", original: "Custom Rig Widget UI Designer", professional: "Custom Rig Controller Interface Designer", easy: "Rig UI Designer", status: "partial", note: "Stores widget shape/colour per bone in the rig; the viewport does not render custom widgets." },
  { id: "S567", original: "Spatial Parent Constraint System", professional: "Spatial Parent Constraint Manager", easy: "Parent Constraint", status: "done" },
  { id: "S568", original: "Orientation Lock Constraint Engine", professional: "Orientation Lock Constraint System", easy: "Orientation Lock", status: "done" },
  { id: "S569", original: "Point Position Constraint Tool", professional: "Point Position Constraint System", easy: "Point Constraint", status: "done" },
  { id: "S570", original: "Scale Factor Constraint Editor", professional: "Scale Constraint Editor", easy: "Scale Constraint", status: "done", note: "Rigs have no scale channels, so the constraint drives bone length." },
  { id: "S571", original: "Re-Parenting Space Switcher Core", professional: "Rig Re-Parenting Space Switch System", easy: "Space Re-Parent", status: "done" },
  { id: "S572", original: "Symmetrical Bone Mirroring Engine", professional: "Symmetrical Bone Mirroring System", easy: "Bone Mirror", status: "done" },
  { id: "S573", original: "Modular Rig Asset Library", professional: "Modular Rig Asset Library System", easy: "Rig Asset Library", status: "done" },
  { id: "S574", original: "Biped Humanoid Rig Blueprint", professional: "Humanoid Biped Rig Template", easy: "Human Rig Template", status: "done" },
  { id: "S575", original: "Quadruped Beast Rig Blueprint", professional: "Quadruped Creature Rig Template", easy: "Four-Legged Rig Template", status: "done" },
];

export const STAGE3C_BY_ID = new Map(STAGE3C_FEATURES.map((feature) => [feature.id, feature]));
