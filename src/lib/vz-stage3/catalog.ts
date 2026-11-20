/**
 * Batch 3, Stage 1 — S501–S525 (deep rigging & kinematic geometry).
 *
 * Original names are verbatim from the batch-3 specification; professional and
 * easy names are its columns too. Rows whose name claims a technology this
 * build does not have (a bound mesh, a neural/atomic solver) are `partial` with
 * the exact limitation, never counted as a rendered effect.
 */
export interface Stage3Feature {
  id: string;
  original: string;
  professional: string;
  easy: string;
  status: "done" | "partial" | "planned";
  note?: string;
}

export const STAGE3_FEATURES: Stage3Feature[] = [
  { id: "S501", original: "Sub-Planckian Bone Weight Binding Matrix", professional: "Advanced Bone Weight Binding System", easy: "Bone Weight Manager", status: "partial", note: "Builds the full bone→joint influence matrix from rig geometry; the name is figurative and weights are per joint, not per mesh vertex." },
  { id: "S502", original: "Non-Euclidean Joint Constraint Resolver", professional: "Advanced Joint Constraint Solver", easy: "Joint Limit Solver", status: "done" },
  { id: "S503", original: "Volumetric Muscle Mass Deformer", professional: "Muscle Volume Deformation System", easy: "Muscle Deformer", status: "partial", note: "Scales bone lengths around a bulge point as a volume proxy; there is no muscle mesh to deform." },
  { id: "S504", original: "Multi-Segment Hyper-Rig IK Solver", professional: "Multi-Segment Inverse Kinematics Solver", easy: "Advanced IK Solver", status: "done" },
  { id: "S505", original: "Real-Time Dermal Layer Weight Smoother", professional: "Skin Weight Smoothing System", easy: "Skin Weight Smoother", status: "partial", note: "Smooths per-joint weight rows by distance; the project has no dermal mesh or vertex skin." },
  { id: "S506", original: "Autonomous Facial Viseme-to-Bone Mapper", professional: "Automated Facial Viseme Mapping System", easy: "Face-to-Bone Mapper", status: "done", note: "Real FFT over the project's PCM WAV produces the viseme cues; maps each shape to face controls and the jaw bone. No speech model or live input." },
  { id: "S507", original: "Universal Skeleton Rig Decompiler", professional: "Universal Skeleton Rig Converter", easy: "Rig Converter", status: "done" },
  { id: "S508", original: "Zero-Latency Pose Mirroring & Synchronization", professional: "Real-Time Pose Mirroring and Sync System", easy: "Pose Mirror & Sync", status: "done" },
  { id: "S509", original: "Biped-to-Quadruped Retargeting Engine", professional: "Biped-to-Quadruped Animation Retargeter", easy: "Two-Leg to Four-Leg Retargeting", status: "partial", note: "Name-pattern bone mapping between biped and quadruped rigs; review limb pairing before baking a gait." },
  { id: "S510", original: "Mechanical Piston & Mecha Rig System", professional: "Mechanical Articulation and Piston Rig System", easy: "Mecha Rig Builder", status: "done" },
  { id: "S511", original: "Procedural Hair & Strand Skeleton Generator", professional: "Procedural Hair Strand Rig Generator", easy: "Hair Rig Generator", status: "done" },
  { id: "S512", original: "Viewport Real-Time Rig Performance Profiler", professional: "Real-Time Rig Performance Analyzer", easy: "Rig Performance Monitor", status: "partial", note: "Measures CPU rig evaluation only; viewport draw and GPU time are not measured." },
  { id: "S513", original: "Dynamic Space Switching Control Core", professional: "Dynamic Rig Space Switching System", easy: "Space Switcher", status: "done" },
  { id: "S514", original: "Automated Joint Flip & Flip-Lock Neutralizer", professional: "Automated Joint Orientation Correction System", easy: "Joint Flip Fixer", status: "done" },
  { id: "S515", original: "Infinite-Scale Skeleton Pose Vault", professional: "Scalable Skeleton Pose Library", easy: "Pose Library", status: "done" },
  { id: "S516", original: "Sub-Surface Mesh Deformation Previewer", professional: "Surface Deformation Preview System", easy: "Deformation Preview", status: "partial", note: "Previews joint displacement for a rotation; there is no bound surface mesh to deform." },
  { id: "S517", original: "Multi-Curvilinear Neck & Spine Controller", professional: "Advanced Neck and Spine Rig Controller", easy: "Neck & Spine Controller", status: "done" },
  { id: "S518", original: "Universal Character Rigging Engine", professional: "Universal Character Rigging System", easy: "Character Rig Builder", status: "done" },
  { id: "S519", original: "Anamorphic Eye Iris Spatial Controller", professional: "Advanced Eye and Iris Control System", easy: "Eye Controller", status: "done" },
  { id: "S520", original: "Sub-Pixel Hand Finger Joint Sculptor", professional: "Precision Finger Joint Editing System", easy: "Finger Joint Editor", status: "partial", note: "Creates and edits real finger joint bones; there are no mesh vertices for sub-pixel sculpting." },
  { id: "S521", original: "Real-Time Bone Heatmap Influence Viewer", professional: "Bone Weight Influence Heatmap Viewer", easy: "Bone Weight Heatmap", status: "partial", note: "Reports measured influence per joint as ranked values; no rendered heatmap overlay exists yet." },
  { id: "S522", original: "Vertex Weight Normalizer & Balancer", professional: "Vertex Weight Normalization System", easy: "Weight Balancer", status: "partial", note: "Normalises every joint weight column to 1; weights are per rig joint, not per vertex." },
  { id: "S523", original: "Forward-to-Inverse Kinematics Dynamic Switcher", professional: "Dynamic FK/IK Switching System", easy: "FK/IK Switcher", status: "done" },
  { id: "S524", original: "Ground-Aware Foot Surface Snapping Solver", professional: "Ground-Aware Foot Placement Solver", easy: "Foot Placement Tool", status: "done" },
  { id: "S525", original: "Spatial Hand Surface Lock Rig Controller", professional: "Hand Surface Contact Constraint System", easy: "Hand Surface Lock", status: "done" },
];

export const STAGE3_BY_ID = new Map(STAGE3_FEATURES.map((feature) => [feature.id, feature]));

export { STAGE3B_FEATURES, STAGE3B_BY_ID } from "./catalog-2";
export { STAGE3C_FEATURES, STAGE3C_BY_ID } from "./catalog-3";
export { STAGE3D_FEATURES, STAGE3D_BY_ID } from "./catalog-4";
export { STAGE3E_FEATURES, STAGE3E_BY_ID } from "./catalog-5";

import { STAGE3B_FEATURES as STAGE3B } from "./catalog-2";
import { STAGE3C_FEATURES as STAGE3C } from "./catalog-3";
import { STAGE3D_FEATURES as STAGE3D } from "./catalog-4";
import { STAGE3E_FEATURES as STAGE3E } from "./catalog-5";

/** All batch-3 stages implemented (S501–S750). */
export const STAGE3_ALL_FEATURES: Stage3Feature[] = [...STAGE3_FEATURES, ...STAGE3B, ...STAGE3C, ...STAGE3D, ...STAGE3E];

export const STAGE3_ALL_BY_ID = new Map(STAGE3_ALL_FEATURES.map((feature) => [feature.id, feature]));
