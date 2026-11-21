/**
 * Stage 1 of the 250-feature batch: S001–S025 (character rigging and IK).
 *
 * Original names are the source of truth from the batch specification. They are
 * preserved verbatim; the professional and easy names are linked to the same id.
 * Status is derived from what ./run.ts actually does to a character rig.
 */
export interface Stage1Feature {
  id: string;
  original: string;
  professional: string;
  easy: string;
  status: "done" | "partial";
  note?: string;
}

export const STAGE1_FEATURES: Stage1Feature[] = [
  { id: "S001", original: "Universal 2D Skeleton Editor", professional: "Advanced 2D Skeleton Rigging Editor", easy: "2D Skeleton Editor", status: "done" },
  { id: "S002", original: "Universal 3D Skeleton Editor", professional: "Advanced 3D Skeleton Rigging Editor", easy: "3D Skeleton Editor", status: "done", note: "Binds a real 3D mesh to the rig with per-vertex weights and a stored bind pose; bones themselves stay planar (x, y, rotation)." },
  { id: "S003", original: "Custom Bone Creation", professional: "Custom Bone Authoring System", easy: "Create Bones", status: "done" },
  { id: "S004", original: "Bone Hierarchy Manager", professional: "Hierarchical Skeleton Management", easy: "Manage Bone Structure", status: "done" },
  { id: "S005", original: "Automatic Bone Naming", professional: "Automated Bone Naming System", easy: "Auto-Name Bones", status: "done" },
  { id: "S006", original: "Joint Placement Assistant", professional: "Intelligent Joint Placement Assistant", easy: "Place Joints", status: "done" },
  { id: "S007", original: "Joint Constraint Editor", professional: "Joint Constraint Configuration Editor", easy: "Set Joint Limits", status: "partial", note: "Limits are stored per bone and enforced when you clamp; the playback solver does not read them yet." },
  { id: "S008", original: "Bone Parenting System", professional: "Hierarchical Bone Parenting System", easy: "Connect Bones", status: "done" },
  { id: "S009", original: "Bone Weight Painting", professional: "Interactive Bone Weight Painting", easy: "Paint Bone Weights", status: "done", note: "Paints real per-vertex bone weights with a spherical brush and renormalises each row." },
  { id: "S010", original: "Automatic Skin Weighting", professional: "Automated Skin Weight Assignment", easy: "Auto-Weight Skin", status: "done", note: "Deterministic distance-to-bone skin weighting on real mesh vertices; the “Neural” wording is the product name, no model runs." },
  { id: "S011", original: "Manual Skin Weight Editor", professional: "Manual Skin Weight Editing System", easy: "Edit Skin Weights", status: "done", note: "Sets one vertex's bone influence in the stored weight table and renormalises the row." },
  { id: "S012", original: "Weight Influence Visualization", professional: "Bone Weight Influence Visualization", easy: "View Weight Influence", status: "done" },
  { id: "S013", original: "Weight Normalization Tool", professional: "Skin Weight Normalization Utility", easy: "Normalize Weights", status: "done" },
  { id: "S014", original: "Mesh Deformation Preview", professional: "Real-Time Mesh Deformation Preview", easy: "Preview Deformation", status: "done", note: "Evaluates linear blend skinning for a posed bone on the real mesh and reports measured vertex displacement." },
  { id: "S015", original: "Multi-Bone Deformation Control", professional: "Multi-Bone Deformation Controller", easy: "Control Multiple Bones", status: "done" },
  { id: "S016", original: "Forward Kinematics Controller", professional: "Forward Kinematics Control System", easy: "FK Controller", status: "done" },
  { id: "S017", original: "Inverse Kinematics Controller", professional: "Inverse Kinematics Control System", easy: "IK Controller", status: "done" },
  { id: "S018", original: "Two-Bone IK Solver", professional: "Two-Bone Inverse Kinematics Solver", easy: "Two-Bone IK", status: "done" },
  { id: "S019", original: "Multi-Bone IK Solver", professional: "Multi-Joint Inverse Kinematics Solver", easy: "Multi-Bone IK", status: "done" },
  { id: "S020", original: "IK/FK Switching System", professional: "IK/FK Mode Switching System", easy: "Switch IK and FK", status: "done" },
  { id: "S021", original: "IK/FK Blend Controller", professional: "Inverse/Forward Kinematics Blend Controller", easy: "Blend IK and FK", status: "done" },
  { id: "S022", original: "Pole Vector Controller", professional: "IK Pole Vector Controller", easy: "Control Pole Direction", status: "done" },
  { id: "S023", original: "Foot Placement Controller", professional: "Ground-Aware Foot Placement Controller", easy: "Place Feet", status: "done" },
  { id: "S024", original: "Hand Placement Controller", professional: "Hand Target Placement Controller", easy: "Place Hands", status: "done" },
  { id: "S025", original: "Spine Rig Controller", professional: "Multi-Segment Spine Rig Controller", easy: "Control Spine", status: "done" },
];
