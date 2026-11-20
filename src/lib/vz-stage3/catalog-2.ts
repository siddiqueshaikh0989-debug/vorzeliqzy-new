/**
 * Batch 3, Stage 2 — S526–S550 (rig families, constraints, diagnostics).
 *
 * Original names are verbatim from the batch-3 specification. Rows whose name
 * claims a mesh, shape keys or a rendered widget are `partial` with the exact
 * limitation; joint-level rig operations that really run are `done`.
 */
import type { Stage3Feature } from "./catalog";

export const STAGE3B_FEATURES: Stage3Feature[] = [
  { id: "S526", original: "Anatomical Clavicle & Shoulder Rig Mesh", professional: "Shoulder and Clavicle Rigging System", easy: "Shoulder Rig", status: "done" },
  { id: "S527", original: "Micro-Finger Pose Interface Controller", professional: "Precision Finger Pose Controller", easy: "Finger Pose Tool", status: "done" },
  { id: "S528", original: "Anatomical Toe Rig & Weight Balancer", professional: "Toe Rigging and Weight Balancing System", easy: "Toe Rig Tool", status: "partial", note: "Adds real toe bones, limits and recomputed joint weights; there is no toe mesh whose vertex weights could be balanced." },
  { id: "S529", original: "Facial Bone Mesh Sculpting Rig", professional: "Facial Bone Deformation Rig", easy: "Face Bone Editor", status: "partial", note: "Builds jaw, brow, cheek and eye bones and drives face controls; no facial mesh is sculpted." },
  { id: "S530", original: "Jaw Mastication Rig & Constraint Tool", professional: "Jaw Movement Rig and Constraint System", easy: "Jaw Rig", status: "done" },
  { id: "S531", original: "Sub-Surface Eyebrow Deformation Tool", professional: "Eyebrow Mesh Deformation System", easy: "Eyebrow Deformer", status: "partial", note: "Raises the brow face controls and brow bone; there is no sub-surface eyebrow mesh." },
  { id: "S532", original: "Viseme Shape Key Vector Editor", professional: "Facial Viseme Shape-Key Editor", easy: "Mouth Shape Editor", status: "done", note: "Stores the viseme mouth drawing as vector shape keys on the layer and writes the active one to the mouth controls and cue list; the shapes are proportional heuristics, not a phoneme model." },
  { id: "S533", original: "Custom Rig Controller Shape Generator", professional: "Custom Rig Control Shape Generator", easy: "Controller Shape Maker", status: "partial", note: "Stores a control-shape assignment per bone in the rig; the viewport does not draw custom widget shapes." },
  { id: "S534", original: "Complex Spatial Rig Constraint Suite", professional: "Advanced Spatial Rig Constraint System", easy: "Rig Constraints", status: "done" },
  { id: "S535", original: "Target Aiming & Tracking Constraint Engine", professional: "Target Aim and Tracking System", easy: "Aim & Track", status: "done" },
  { id: "S536", original: "Orientation Alignment Constraint Tool", professional: "Rig Orientation Alignment System", easy: "Orientation Align", status: "done" },
  { id: "S537", original: "Positional Point Constraint Engine", professional: "Position Constraint System", easy: "Position Lock", status: "done" },
  { id: "S538", original: "Multi-Axis Scale Constraint Controller", professional: "Multi-Axis Scale Constraint System", easy: "Scale Controller", status: "done", note: "Rigs have no scale channels, so the constraint drives bone length against its target." },
  { id: "S539", original: "Dynamic Space Re-Parenting Engine", professional: "Dynamic Rig Re-Parenting System", easy: "Re-Parent Tool", status: "done" },
  { id: "S540", original: "Zero-Latency Rig Mirroring Suite", professional: "Real-Time Rig Mirroring System", easy: "Rig Mirror", status: "done" },
  { id: "S541", original: "Symmetrical Rig Sync Core", professional: "Symmetrical Rig Synchronization System", easy: "Rig Sync", status: "done" },
  { id: "S542", original: "Modular Biped Rig Template Vault", professional: "Modular Biped Rig Template Library", easy: "Human Rig Templates", status: "done" },
  { id: "S543", original: "Creature & Mythological Rig Generator", professional: "Procedural Creature Rig Generator", easy: "Creature Rig Maker", status: "done", note: "Blueprint families (quadruped, mecha, vehicle) with real bones; no creature mesh is generated." },
  { id: "S544", original: "Hard-Surface Mechanical Rig Builder", professional: "Mechanical Object Rigging System", easy: "Mechanical Rig Builder", status: "done" },
  { id: "S545", original: "Vehicle Kinematic Rig System", professional: "Vehicle Motion Rigging System", easy: "Vehicle Rig", status: "done" },
  { id: "S546", original: "Interactive Prop Rigging System", professional: "Interactive Prop Control Rig", easy: "Prop Rigging", status: "done" },
  { id: "S547", original: "Automated Rig Integrity Inspector", professional: "Automated Rig Validation System", easy: "Rig Health Check", status: "done" },
  { id: "S548", original: "Real-Time Rig Error Detector", professional: "Real-Time Rig Error Detection System", easy: "Rig Error Finder", status: "done" },
  { id: "S549", original: "Vertex Influence Matrix Editor", professional: "Vertex Weight Influence Matrix Editor", easy: "Vertex Weight Editor", status: "partial", note: "Edits the per-joint influence matrix and renormalises columns; the project has no vertex-level weight table." },
  { id: "S550", original: "Rig Performance Telemetry Profiler", professional: "Rig Performance Monitoring and Profiler", easy: "Rig Performance Report", status: "partial", note: "Measures CPU FK/IK evaluation cost; draw calls, GPU time and memory are not measured." },
];

export const STAGE3B_BY_ID = new Map(STAGE3B_FEATURES.map((feature) => [feature.id, feature]));
