/**
 * Batch 4: the project's 3D scene store.
 *
 * Before this file the studio had a 3D mesh engine (`vz/engine/mesh.ts`) and a
 * set of one-shot mesh tools, but nowhere to keep a scene. This module is that
 * missing store: triangle meshes, per-vertex UVs, object transforms, material
 * values, a non-destructive modifier stack and the scene's grid/budget settings,
 * all serialised inside `AnimProject.models`.
 *
 * Geometry primitives are generated here (real vertices and indices); heavy
 * algorithms stay in the existing mesh + UV engines, so there is no second mesh
 * implementation.
 */
import type { Mesh, Vec3 } from "../vz/engine/mesh";
import { catmullClark, decimate, mirrorAcrossAxis } from "../vz/engine/mesh";

export type ModifierKind = "subdivision" | "mirror" | "decimate";

export interface Model3DModifier {
  id: string;
  kind: ModifierKind;
  /** Levels (subdivision), axis index 0/1/2 (mirror), target % 1–100 (decimate). */
  amount: number;
}

export interface Model3DUV {
  u: number;
  v: number;
}

export interface Model3DMaterial {
  color: string;
  roughness: number;
  metallic: number;
  /** Optional extended PBR channels used by the lighting workspace (S851–S875). */
  transmission?: number;
  ior?: number;
  normalStrength?: number;
  displacement?: number;
}

export interface VertexInfluence {
  boneId: string;
  /** Normalised so one vertex's influences sum to 1 (or 0 when unweighted). */
  weight: number;
}

/**
 * Group D: a mesh bound to a character rig.
 *
 * The binding keeps the rest geometry the weights were computed against and the
 * rest transform of every bone, so skinning is a pure function of the current
 * rig pose and never accumulates drift. `positions` stays the bind geometry; the
 * viewport evaluates `skinPositions` when it draws.
 */
export interface SkinBinding {
  characterId: string;
  /** Bone ids the vertices are weighted to, in stable order. */
  boneIds: string[];
  /** One entry per vertex; empty arrays are unweighted vertices. */
  influences: VertexInfluence[][];
  /** Rest positions the weights were computed against. */
  bindPositions: Vec3[];
  /** Rest world pivot and accumulated rotation per bone at bind time. */
  bindWorld: Record<string, { x: number; y: number; rotation: number }>;
  /** Bone lengths at bind time, used for volume-preserving squash/stretch. */
  bindLengths: Record<string, number>;
}

/** Component-mode selection written by the mesh editing rows. */
export interface MeshSelection {
  mode: "vertex" | "edge" | "face";
  indices: number[];
}

export interface Model3DObject {
  id: string;
  name: string;
  collection: string;
  parentId: string | null;
  positions: Vec3[];
  indices: number[];
  /** Per-vertex texture coordinates; empty = unwrapped yet. */
  uv: Model3DUV[];
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
  material: Model3DMaterial;
  modifiers: Model3DModifier[];
  visible: boolean;
  locked: boolean;
  /** Optional reference image (data URL) used by the projection tool. */
  reference: string | null;
  /** Per-vertex colour written by the sculpting paint and heatmap tools. */
  colors?: Vec3[] | undefined;
  /** Per-vertex alpha written by the vertex-colour paint tool. */
  alphas?: number[] | undefined;
  /** Stored sculpt-layer deltas used by the shape-key vault. */
  sculptLayers?: Array<{ id: string; name: string; delta: Vec3[] }> | undefined;
  /** Last exporter result (bytes + counts) for the asset exporter. */
  lastExport?: { format: string; bytes: number; vertices: number; triangles: number } | undefined;
  /** Group D: rig binding, weights and bind pose. Absent until the mesh is bound. */
  skin?: SkinBinding | undefined;
  /** Group D: component selection (vertex indices, edge pairs, triangle indices). */
  selection?: MeshSelection | undefined;
}

export interface Model3DScene {
  objects: Model3DObject[];
  /** Gizmo + snapping preferences used by the transform tools. */
  grid: { size: number; snap: number; space: "world" | "local" };
  /** Triangle budget the polygon analyzer checks against. */
  budget: number;
}

export function emptyModel3DScene(): Model3DScene {
  return { objects: [], grid: { size: 10, snap: 1, space: "world" }, budget: 20000 };
}

export function model3dScene(project: { models3d?: Model3DScene | undefined }): Model3DScene {
  if (!project.models3d) project.models3d = emptyModel3DScene();
  const scene = project.models3d;
  if (!Array.isArray(scene.objects)) scene.objects = [];
  if (!scene.grid) scene.grid = { size: 10, snap: 1, space: "world" };
  if (!Number.isFinite(scene.budget) || scene.budget <= 0) scene.budget = 20000;
  return scene;
}

const uid = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

export function newObject(name: string, mesh: Mesh, collection = "Collection"): Model3DObject {
  return {
    id: uid("obj"),
    name,
    collection,
    parentId: null,
    positions: mesh.positions.map((p) => ({ ...p })),
    indices: mesh.indices.slice(),
    uv: [],
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: { color: "#c8c8d0", roughness: 0.5, metallic: 0 },
    modifiers: [],
    visible: true,
    locked: false,
    reference: null,
  };
}

/* ── primitives (real vertex/triangle data) ─────────────────────────── */

export function planeMesh(size = 2, divisions = 4): Mesh {
  const positions: Vec3[] = [];
  const indices: number[] = [];
  const n = Math.max(1, Math.floor(divisions));
  for (let z = 0; z <= n; z += 1) {
    for (let x = 0; x <= n; x += 1) {
      positions.push({ x: (x / n - 0.5) * size, y: 0, z: (z / n - 0.5) * size });
    }
  }
  for (let z = 0; z < n; z += 1) {
    for (let x = 0; x < n; x += 1) {
      const a = z * (n + 1) + x;
      const b = a + 1;
      const c = a + (n + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  return { positions, indices };
}

export function boxMesh(size = 2): Mesh {
  const h = size / 2;
  const positions: Vec3[] = [
    { x: -h, y: -h, z: -h }, { x: h, y: -h, z: -h }, { x: h, y: h, z: -h }, { x: -h, y: h, z: -h },
    { x: -h, y: -h, z: h }, { x: h, y: -h, z: h }, { x: h, y: h, z: h }, { x: -h, y: h, z: h },
  ];
  const indices = [
    0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7,
    0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6,
    1, 2, 6, 1, 6, 5, 0, 4, 7, 0, 7, 3,
  ];
  return { positions, indices };
}

export function uvSphereMesh(radius = 1, segments = 16, rings = 10): Mesh {
  const positions: Vec3[] = [];
  const indices: number[] = [];
  const seg = Math.max(6, Math.floor(segments));
  const row = Math.max(4, Math.floor(rings));
  for (let r = 0; r <= row; r += 1) {
    const phi = (r / row) * Math.PI;
    for (let s = 0; s < seg; s += 1) {
      const theta = (s / seg) * Math.PI * 2;
      positions.push({
        x: Math.sin(phi) * Math.cos(theta) * radius,
        y: Math.cos(phi) * radius,
        z: Math.sin(phi) * Math.sin(theta) * radius,
      });
    }
  }
  for (let r = 0; r < row; r += 1) {
    for (let s = 0; s < seg; s += 1) {
      const a = r * seg + s;
      const b = r * seg + ((s + 1) % seg);
      const c = (r + 1) * seg + s;
      const d = (r + 1) * seg + ((s + 1) % seg);
      indices.push(a, c, b, b, c, d);
    }
  }
  return { positions, indices };
}

export function cylinderMesh(radius = 1, height = 2, segments = 16): Mesh {
  const positions: Vec3[] = [];
  const indices: number[] = [];
  const seg = Math.max(6, Math.floor(segments));
  const h = height / 2;
  for (let s = 0; s < seg; s += 1) {
    const a = (s / seg) * Math.PI * 2;
    positions.push({ x: Math.cos(a) * radius, y: -h, z: Math.sin(a) * radius });
    positions.push({ x: Math.cos(a) * radius, y: h, z: Math.sin(a) * radius });
  }
  for (let s = 0; s < seg; s += 1) {
    const a = s * 2;
    const b = a + 1;
    const c = ((s + 1) % seg) * 2;
    const d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  // Caps as triangle fans around two centre vertices.
  const bottom = positions.length;
  positions.push({ x: 0, y: -h, z: 0 });
  const top = positions.length;
  positions.push({ x: 0, y: h, z: 0 });
  for (let s = 0; s < seg; s += 1) {
    const a = s * 2;
    const c = ((s + 1) % seg) * 2;
    indices.push(bottom, c, a);
    indices.push(top, a + 1, c + 1);
  }
  return { positions, indices };
}

export function torusMesh(radius = 1, tube = 0.3, segments = 16, rings = 10): Mesh {
  const positions: Vec3[] = [];
  const indices: number[] = [];
  const seg = Math.max(6, Math.floor(segments));
  const row = Math.max(4, Math.floor(rings));
  for (let r = 0; r < row; r += 1) {
    const phi = (r / row) * Math.PI * 2;
    for (let s = 0; s < seg; s += 1) {
      const theta = (s / seg) * Math.PI * 2;
      positions.push({
        x: (radius + tube * Math.cos(phi)) * Math.cos(theta),
        y: tube * Math.sin(phi),
        z: (radius + tube * Math.cos(phi)) * Math.sin(theta),
      });
    }
  }
  for (let r = 0; r < row; r += 1) {
    for (let s = 0; s < seg; s += 1) {
      const a = r * seg + s;
      const b = r * seg + ((s + 1) % seg);
      const c = ((r + 1) % row) * seg + s;
      const d = ((r + 1) % row) * seg + ((s + 1) % seg);
      indices.push(a, c, b, b, c, d);
    }
  }
  return { positions, indices };
}

/** Raw geometry as the shared mesh engine expects it. */
export function objectMesh(object: Model3DObject): Mesh {
  return { positions: object.positions, indices: object.indices };
}

/** Evaluate the non-destructive modifier stack (bottom-up, as stored). */
export function evaluatedMesh(object: Model3DObject): Mesh {
  let mesh: Mesh = { positions: object.positions.map((p) => ({ ...p })), indices: object.indices.slice() };
  for (const modifier of object.modifiers) {
    if (modifier.kind === "subdivision") {
      const levels = Math.min(3, Math.max(1, Math.round(modifier.amount)));
      for (let i = 0; i < levels; i += 1) mesh = catmullClark(mesh);
    } else if (modifier.kind === "mirror") {
      const axis = (["x", "y", "z"] as const)[Math.min(2, Math.max(0, Math.round(modifier.amount)))] ?? "x";
      mesh = mirrorAcrossAxis(mesh, axis);
    } else {
      const target = Math.max(4, Math.round((mesh.indices.length / 3) * (Math.min(100, Math.max(1, modifier.amount)) / 100)));
      mesh = decimate(mesh, target);
    }
  }
  return mesh;
}

/** Bounding-box centre of the geometry (used for pivots and framing). */
export function meshCentre(positions: Vec3[]): Vec3 {
  if (positions.length === 0) return { x: 0, y: 0, z: 0 };
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const p of positions) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
  }
  return { x: (minX + maxX) / 2, y: (minY + maxY) / 2, z: (minZ + maxZ) / 2 };
}
