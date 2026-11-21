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
  { id: "S501", original: "Sub-Planckian Bone Weight Binding Matrix", professional: "Advanced Bone Weight Binding System", easy: "Bone Weight Manager", status: "done", note: "Builds the full vertex×bone influence matrix from distance weights and reports its density." },
  { id: "S502", original: "Non-Euclidean Joint Constraint Resolver", professional: "Advanced Joint Constraint Solver", easy: "Joint Limit Solver", status: "done" },
  { id: "S503", original: "Volumetric Muscle Mass Deformer", professional: "Muscle Volume Deformation System", easy: "Muscle Deformer", status: "done", note: "Bulges vertices around a muscle bone with a volume-compensating lateral scale." },
  { id: "S504", original: "Multi-Segment Hyper-Rig IK Solver", professional: "Multi-Segment Inverse Kinematics Solver", easy: "Advanced IK Solver", status: "done" },
  { id: "S505", original: "Real-Time Dermal Layer Weight Smoother", professional: "Skin Weight Smoothing System", easy: "Skin Weight Smoother", status: "done", note: "Smooths the weighted skin rows over several Laplacian passes." },
  { id: "S506", original: "Autonomous Facial Viseme-to-Bone Mapper", professional: "Automated Facial Viseme Mapping System", easy: "Face-to-Bone Mapper", status: "done", note: "Real FFT over the project's PCM WAV produces the viseme cues; maps each shape to face controls and the jaw bone. No speech model or live input." },
  { id: "S507", original: "Universal Skeleton Rig Decompiler", professional: "Universal Skeleton Rig Converter", easy: "Rig Converter", status: "done" },
  { id: "S508", original: "Zero-Latency Pose Mirroring & Synchronization", professional: "Real-Time Pose Mirroring and Sync System", easy: "Pose Mirror & Sync", status: "done" },
  { id: "S509", original: "Biped-to-Quadruped Retargeting Engine", professional: "Biped-to-Quadruped Animation Retargeter", easy: "Two-Leg to Four-Leg Retargeting", status: "done", note: "Retargets a biped capture or pose onto the quadruped rig with front/back limb pairing and bakes bone keys; FBX is not parsed." },
  { id: "S510", original: "Mechanical Piston & Mecha Rig System", professional: "Mechanical Articulation and Piston Rig System", easy: "Mecha Rig Builder", status: "done" },
  { id: "S511", original: "Procedural Hair & Strand Skeleton Generator", professional: "Procedural Hair Strand Rig Generator", easy: "Hair Rig Generator", status: "done" },
  { id: "S512", original: "Viewport Real-Time Rig Performance Profiler", professional: "Real-Time Rig Performance Analyzer", easy: "Rig Performance Monitor", status: "partial", note: "CPU rig evaluation timings per stage; viewport draw and GPU time are not measured." },
  { id: "S513", original: "Dynamic Space Switching Control Core", professional: "Dynamic Rig Space Switching System", easy: "Space Switcher", status: "done" },
  { id: "S514", original: "Automated Joint Flip & Flip-Lock Neutralizer", professional: "Automated Joint Orientation Correction System", easy: "Joint Flip Fixer", status: "done" },
  { id: "S515", original: "Infinite-Scale Skeleton Pose Vault", professional: "Scalable Skeleton Pose Library", easy: "Pose Library", status: "done" },
  { id: "S516", original: "Sub-Surface Mesh Deformation Previewer", professional: "Surface Deformation Preview System", easy: "Deformation Preview", status: "done", note: "Poses a bone and reports the resulting surface deformation from the real skin." },
  { id: "S517", original: "Multi-Curvilinear Neck & Spine Controller", professional: "Advanced Neck and Spine Rig Controller", easy: "Neck & Spine Controller", status: "done" },
  { id: "S518", original: "Universal Character Rigging Engine", professional: "Universal Character Rigging System", easy: "Character Rig Builder", status: "done" },
  { id: "S519", original: "Anamorphic Eye Iris Spatial Controller", professional: "Advanced Eye and Iris Control System", easy: "Eye Controller", status: "done" },
  { id: "S520", original: "Sub-Pixel Hand Finger Joint Sculptor", professional: "Precision Finger Joint Editing System", easy: "Finger Joint Editor", status: "done", note: "Adds real finger bones and rebinds nearby mesh vertices to them." },
  { id: "S521", original: "Real-Time Bone Heatmap Influence Viewer", professional: "Bone Weight Influence Heatmap Viewer", easy: "Bone Weight Heatmap", status: "done", note: "Writes per-vertex influence colours for any weighted bone and the 3D viewport draws the heatmap." },
  { id: "S522", original: "Vertex Weight Normalizer & Balancer", professional: "Vertex Weight Normalization System", easy: "Weight Balancer", status: "done", note: "Renormalises every vertex row so its influences sum to 1." },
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
