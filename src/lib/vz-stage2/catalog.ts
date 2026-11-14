/**
 * Batch 2, Stage 1: S251–S275 (neural hands-on rigging & kinematics).
 *
 * Original names come verbatim from the batch-2 specification. Features whose
 * name claims a technology this build does not have (neural models, sub-pixel
 * sampling, non-Euclidean geometry, a skinned mesh) are marked `partial` or
 * `planned` with the exact limitation in `note`.
 */
export interface Stage2Feature {
  id: string;
  original: string;
  professional: string;
  easy: string;
  status: "done" | "partial" | "planned";
  note?: string;
}

export const STAGE2_FEATURES: Stage2Feature[] = [
  { id: "S251", original: "Deep Neural Auto-Rigging & Skeleton Generator", professional: "AI-Assisted Automatic Rigging and Skeleton Generator", easy: "AI Auto-Rig", status: "partial", note: "Builds a proportional humanoid skeleton from the character's height with deterministic rules; there is no neural model behind it." },
  { id: "S252", original: "Real-Time Muscle Mass & Squish Deformer", professional: "Real-Time Muscle Volume and Squash Deformer", easy: "Muscle Deformation", status: "partial", note: "Scales bone length as a squash/stretch proxy and reports a volume ratio; no mesh or muscle volume is simulated." },
  { id: "S253", original: "Sub-Pixel Vertex Weight Smoothing Brush", professional: "Precision Vertex Weight Smoothing Brush", easy: "Smooth Bone Weights", status: "partial", note: "Smooths per-joint bone weights; the project has no vertex-level skin weights yet." },
  { id: "S254", original: "Non-Euclidean Joint Constraint & Rotation Limits Mesh", professional: "Advanced Joint Constraint and Rotation Limit System", easy: "Joint Limits", status: "partial", note: "Stores min/max rotation per joint and clamps authoring; the playback solver does not read limits yet, and geometry is planar." },
  { id: "S255", original: "Dynamic Inverse Kinematics (IK) Pole Target Solver", professional: "Dynamic IK Pole Target Solver", easy: "IK Pole Control", status: "done" },
  { id: "S256", original: "Automated Sakuga Hand & Finger Pose Generator", professional: "Automated Anime Hand and Finger Pose Generator", easy: "Anime Hand Poses", status: "done" },
  { id: "S257", original: "Real-Time Facial Blendshape Vector Morphing Suite", professional: "Real-Time Facial Blendshape Morphing System", easy: "Animate Face Shapes", status: "done" },
  { id: "S258", original: "Trans-Format Universal Rig Decompiler & Exporter", professional: "Universal Rig Conversion and Export System", easy: "Convert and Export Rigs", status: "done" },
  { id: "S259", original: "Symmetrical Rig Mirroring & Synchronizer", professional: "Symmetrical Rig Mirroring and Synchronization System", easy: "Mirror and Sync Rigs", status: "done" },
  { id: "S260", original: "Bipedal & Quadrupedal Hybrid Creature Rig Core", professional: "Hybrid Biped and Quadruped Creature Rig System", easy: "Hybrid Creature Rig", status: "done" },
  { id: "S261", original: "Mechanical & Mecha Articulated Piston Rig System", professional: "Mechanical and Mecha Piston Articulation Rig", easy: "Mecha Rig", status: "done" },
  { id: "S262", original: "Spatial Cloth & Hair Rig Bone Generator", professional: "Cloth and Hair Bone Rig Generator", easy: "Cloth and Hair Rig", status: "done" },
  { id: "S263", original: "Real-Time Viewport Rig Performance Profiler", professional: "Real-Time Rig Viewport Performance Profiler", easy: "Rig Performance", status: "partial", note: "Measures real CPU cost of solving the rig; it does not measure viewport rendering or GPU time." },
  { id: "S264", original: "Custom Controller Shape & UI Builder Engine", professional: "Custom Rig Controller Shape and Interface Builder", easy: "Custom Rig Controls", status: "planned", note: "The rig model stores bones, chains, weights and limits only — controller shapes and widget layouts need a new persisted model." },
  { id: "S265", original: "Dynamic Space-Switching & Parent Constraint Core", professional: "Dynamic Rig Space Switching and Parent Constraints", easy: "Switch Rig Space", status: "done" },
  { id: "S266", original: "Automated Rig Error & Joint Flip Neutralizer", professional: "Automated Rig Error and Joint Flip Correction", easy: "Fix Rig Errors", status: "done" },
  { id: "S267", original: "Infinite-Scale Character Rig Pose Vault", professional: "Scalable Character Rig Pose Library", easy: "Rig Pose Library", status: "done" },
  { id: "S268", original: "Real-Time Sub-Surface Rig Deformation Previewer", professional: "Real-Time Surface and Skin Deformation Preview", easy: "Preview Skin Deformation", status: "partial", note: "Previews joint displacement for a rotation; there is no bound surface to deform." },
  { id: "S269", original: "Multi-Segment Spine & Neck Rig Controller", professional: "Multi-Segment Spine and Neck Rig Controller", easy: "Spine and Neck Controls", status: "done" },
  { id: "S270", original: "Universal Character Rigging Master Suite", professional: "Unified Character Rigging System", easy: "Character Rigging Suite", status: "done" },
  { id: "S271", original: "Sub-Atomic Joint Binding Synthesizer", professional: "Precision Joint Binding Generator", easy: "Generate Joint Bindings", status: "partial", note: "Binds unparented bones to the nearest joint inside a radius; the name is figurative and no atomic simulation runs." },
  { id: "S272", original: "Non-Linear Curve IK Solver", professional: "Curve-Based Inverse Kinematics Solver", easy: "Curve IK", status: "planned", note: "The rig has point-target IK chains only; solving along a spline needs a curve-path solver and a path field on chains." },
  { id: "S273", original: "Volumetric Skin Tension Estimator", professional: "Skin Deformation and Tension Estimator", easy: "Skin Tension Preview", status: "partial", note: "Estimates strain from joint angles; without a mesh there is no surface tension to measure." },
  { id: "S274", original: "Multi-Limb Synchronization Rig Mesh", professional: "Multi-Limb Rig Synchronization System", easy: "Sync Character Limbs", status: "done" },
  { id: "S275", original: "Real-Time Weight Paint Brush Array", professional: "Multi-Brush Real-Time Weight Painting System", easy: "Weight Paint Brushes", status: "partial", note: "Paints several joint-weight columns at once; there are no mesh vertices to paint." },
];

export const STAGE2_BY_ID = new Map(STAGE2_FEATURES.map((feature) => [feature.id, feature]));
