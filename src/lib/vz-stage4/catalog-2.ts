/**
 * Batch 4, stage 2 — S776–S800 (3D modeling and scene preparation).
 *
 * Original names are verbatim from the batch-4 specification. Rows whose name
 * claims a solver this build does not have (CSG booleans, a viewport gizmo,
 * full vertex/edge/face selection, texture projection mapping) are `partial`
 * with the exact gap.
 */
import type { Stage3Feature } from "../vz-stage3/catalog";

export const STAGE4B_FEATURES: Stage3Feature[] = [
  { id: "S776", original: "Procedural 3D Primitive Modeling Suite", professional: "Procedural 3D Primitive Modeling System", easy: "3D Shape Builder", status: "done" },
  { id: "S777", original: "Editable Polygon Mesh Construction Engine", professional: "Polygon Mesh Modeling System", easy: "Mesh Builder", status: "done" },
  { id: "S778", original: "Multi-Object Scene Assembly Manager", professional: "3D Scene Object Management System", easy: "Scene Organizer", status: "done" },
  { id: "S779", original: "Vertex Edge Face Editing Workspace", professional: "Component-Based Mesh Editing System", easy: "Mesh Editor", status: "partial", note: "Moves real vertices by index range with grid snap; there is no edge/face selection or component-mode viewport yet." },
  { id: "S780", original: "Non-Destructive Modifier Stack Manager", professional: "Non-Destructive Mesh Modifier System", easy: "Modifier Stack", status: "done" },
  { id: "S781", original: "Surface Extrusion and Inset Tool", professional: "Polygon Extrusion and Inset System", easy: "Extrude Tool", status: "partial", note: "Extrudes the real boundary loop and insets triangles toward their centroids; face/region selection on n-gons is not available." },
  { id: "S782", original: "Mesh Subdivision Surface Controller", professional: "Subdivision Surface Modeling System", easy: "Smooth Mesh", status: "done" },
  { id: "S783", original: "Topology Inspection and Cleanup Suite", professional: "Mesh Topology Validation System", easy: "Topology Checker", status: "done" },
  { id: "S784", original: "UV Coordinate Editing Workspace", professional: "UV Mapping and Editing System", easy: "UV Editor", status: "done" },
  { id: "S785", original: "Automatic UV Island Unwrapper", professional: "Automated UV Unwrapping System", easy: "UV Unwrap", status: "done" },
  { id: "S786", original: "Texture Seam Inspection Tool", professional: "UV Texture Seam Analysis System", easy: "Seam Checker", status: "done" },
  { id: "S787", original: "Procedural Surface Detail Generator", professional: "Procedural Mesh Detail System", easy: "Surface Detail", status: "done" },
  { id: "S788", original: "Mesh Symmetry Modeling Controller", professional: "Symmetrical Mesh Editing System", easy: "Symmetry Modeler", status: "done" },
  { id: "S789", original: "Boolean Mesh Operation Manager", professional: "Boolean Mesh Modeling System", easy: "Boolean Tool", status: "partial", note: "Combines the selected meshes into one object and reports their overlap; there is no CSG surface solver for union/difference/intersect." },
  { id: "S790", original: "Mesh Normal Correction Engine", professional: "Mesh Normal Validation and Correction", easy: "Normal Fixer", status: "done" },
  { id: "S791", original: "Object Pivot and Origin Editor", professional: "Object Pivot and Origin Management", easy: "Pivot Editor", status: "done" },
  { id: "S792", original: "3D Transform Gizmo Customizer", professional: "3D Transform Control Customization", easy: "Transform Controls", status: "partial", note: "Stores grid size, snap step and world/local space and applies the snap to transform tools; no on-canvas gizmo widget is drawn." },
  { id: "S793", original: "Hierarchical Scene Collection Manager", professional: "Scene Collection and Hierarchy System", easy: "Scene Collections", status: "done" },
  { id: "S794", original: "Modular Environment Asset Assembler", professional: "Modular Environment Assembly System", easy: "Environment Builder", status: "done" },
  { id: "S795", original: "Procedural Terrain Surface Generator", professional: "Procedural Terrain Generation System", easy: "Terrain Maker", status: "done" },
  { id: "S796", original: "3D Reference Image Projection Tool", professional: "Reference Image Projection System", easy: "3D References", status: "partial", note: "Creates a camera-facing reference plane carrying the image; projecting a texture back onto existing geometry is not implemented." },
  { id: "S797", original: "Mesh Density and Polygon Budget Analyzer", professional: "Mesh Complexity Analysis System", easy: "Polygon Analyzer", status: "done" },
  { id: "S798", original: "3D Asset Naming and Organization Tool", professional: "3D Asset Organization System", easy: "Asset Organizer", status: "done" },
  { id: "S799", original: "Scene Object Dependency Inspector", professional: "Scene Dependency Analysis System", easy: "Dependency Checker", status: "done" },
  { id: "S800", original: "3D Modeling Session Preview Manager", professional: "3D Modeling Preview System", easy: "Modeling Preview", status: "done" },
];

export const STAGE4B_BY_ID = new Map(STAGE4B_FEATURES.map((feature) => [feature.id, feature]));
