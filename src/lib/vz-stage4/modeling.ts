/**
 * Batch 4, stage 2 (S776–S800) — 3D modeling and scene preparation.
 *
 * All geometry lives in the project's `models3d` scene (real triangle meshes,
 * per-vertex UVs, transforms, material values, modifier stacks). Heavy maths is
 * delegated to the existing mesh and UV engines; operations are pure functions
 * on the project so the preview/apply contract is the same as every other
 * stage-4 tool.
 */
import type { AnimProject } from "../animation-studio/types";
import {
  boxMesh, cylinderMesh, emptyModel3DScene, evaluatedMesh, meshCentre, model3dScene,
  newObject, objectMesh, planeMesh, torusMesh, uvSphereMesh,
  type Model3DObject, type Model3DScene,
} from "../animation-studio/model3d";
import {
  bounds, computeNormals, validateTopology, volume, type Mesh, type Vec3,
} from "../vz/engine/mesh";
import { detectSeams, projectBox, projectCylindrical, projectPlanar } from "../vz/engine/uv";
import type { Stage1Result } from "../vz-stage1/run";

export interface ModelingOptions { text?: string | undefined; character?: string | undefined }
type Info = { summary: string; details: Array<{ label: string; value: string }>; note?: string | undefined };
type Handler = (project: AnimProject, opts: ModelingOptions) => Stage1Result;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const num = (value: string | undefined, fallback: number) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
const round = (n: number, digits = 2) => Number(n.toFixed(digits));
const tokens = (text?: string) => (text ?? "").trim().split(/[\s,]+/).filter(Boolean);
const uid = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

function scene(project: AnimProject): Model3DScene {
  const found = model3dScene(project);
  if (!found.objects) found.objects = [];
  return found;
}

function pickObject(sceneValue: Model3DScene, name?: string): Model3DObject {
  const wanted = (name ?? "").trim().toLowerCase();
  if (wanted) {
    const match = sceneValue.objects.find((object) => object.name.toLowerCase() === wanted)
      ?? sceneValue.objects.find((object) => object.name.toLowerCase().includes(wanted));
    if (match) return match;
  }
  const first = sceneValue.objects[0];
  if (!first) throw new Error("This project has no 3D object yet: run “3D Shape Builder” first.");
  return first;
}

function hasObject(sceneValue: Model3DScene, name?: string): Model3DObject {
  const object = pickObject(sceneValue, name);
  if (object.locked) throw new Error(`“${object.name}” is locked.`);
  return object;
}

function op(project: AnimProject, run: (p: AnimProject) => Info): Stage1Result {
  const info = run(JSON.parse(JSON.stringify(project)) as AnimProject);
  const result: Stage1Result = {
    summary: info.summary,
    details: info.details,
    apply: (fresh) => { run(fresh); },
  };
  if (info.note) result.note = info.note;
  return result;
}

const triangles = (mesh: Mesh) => Math.floor(mesh.indices.length / 3);
const snap = (value: number, step: number) => (step > 0 ? Math.round(value / step) * step : value);

/** Deterministic 2D value noise (hash based, no RNG state). */
function noise2(x: number, z: number): number {
  const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

function terrainMesh(size: number, divisions: number, amplitude: number): Mesh {
  const base = planeMesh(size, divisions);
  const positions = base.positions.map((point) => ({
    x: point.x,
    y: (noise2(point.x * 1.7, point.z * 1.7) - 0.5) * amplitude + (noise2(point.x * 4.1, point.z * 4.1) - 0.5) * amplitude * 0.35,
    z: point.z,
  }));
  return { positions, indices: base.indices.slice() };
}

/** Assign one UV per vertex from the engine's per-face-corner layout. */
function perVertexUV(mesh: Mesh, faceUVs: Array<{ u: number; v: number }>): Array<{ u: number; v: number }> {
  const out: Array<{ u: number; v: number }> = mesh.positions.map(() => ({ u: 0, v: 0 }));
  const seen = new Set<number>();
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const vertex = mesh.indices[i + k];
      if (vertex === undefined || seen.has(vertex)) continue;
      const uv = faceUVs[i + k];
      if (!uv) continue;
      out[vertex] = { u: round(uv.u, 4), v: round(uv.v, 4) };
      seen.add(vertex);
    }
  }
  return out;
}

/* ── S776 · primitives ─────────────────────────────────────────────── */

const s776: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const kind = (t[0] ?? "cube").toLowerCase();
  const size = clamp(num(t[1], 2), 0.1, 50);
  const builder: Record<string, () => Mesh> = {
    cube: () => boxMesh(size),
    box: () => boxMesh(size),
    plane: () => planeMesh(size, 4),
    sphere: () => uvSphereMesh(size / 2, 24, 14),
    cylinder: () => cylinderMesh(size / 3, size, 20),
    torus: () => torusMesh(size / 2, size / 8, 24, 14),
  };
  const build = builder[kind];
  if (!build) throw new Error(`Unknown primitive “${kind}”. Use cube, plane, sphere, cylinder or torus.`);
  const mesh = build();
  const object = newObject(`${kind.charAt(0).toUpperCase()}${kind.slice(1)} ${sc.objects.length + 1}`, mesh, "Primitives");
  sc.objects.push(object);
  return {
    summary: `Created a ${kind} (${object.positions.length} verts, ${triangles(mesh)} tris, size ${round(size)}).`,
    details: [
      { label: "Object", value: object.name },
      { label: "Vertices", value: String(object.positions.length) },
      { label: "Triangles", value: String(triangles(mesh)) },
      { label: "Objects in scene", value: String(sc.objects.length) },
    ],
  };
});

/* ── S777 · polygon construction ───────────────────────────────────── */

const s777: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const name = t[0] && !Number.isFinite(Number(t[0])) ? t[0] : `Poly Mesh ${sc.objects.length + 1}`;
  const divisions = Math.round(clamp(num(t[1], 4), 1, 32));
  const size = clamp(num(t[2], 4), 0.1, 50);
  const mesh = planeMesh(size, divisions);
  const object = newObject(name, mesh, "Modeling");
  sc.objects.push(object);
  return {
    summary: `Built “${name}” as an editable quad grid: ${(divisions + 1) ** 2} verts, ${triangles(mesh)} tris.`,
    details: [
      { label: "Divisions", value: `${divisions} × ${divisions}` },
      { label: "Vertices", value: String(object.positions.length) },
      { label: "Triangles", value: String(triangles(mesh)) },
    ],
  };
});

/* ── S778 · scene assembly ─────────────────────────────────────────── */

const s778: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const collection = t[0] ?? "Scene";
  if (sc.objects.length === 0) throw new Error("The scene is empty: no object to organize.");
  for (const object of sc.objects) object.collection = collection;
  const source = sc.objects[0]!;
  const copy = newObject(`${source.name} Copy`, { positions: source.positions, indices: source.indices }, collection);
  copy.position = { x: source.position.x + 2, y: source.position.y, z: source.position.z };
  copy.uv = source.uv.map((uv) => ({ ...uv }));
  sc.objects.push(copy);
  return {
    summary: `Scene assembly: ${sc.objects.length} object(s) in collection “${collection}”, duplicated “${source.name}”.`,
    details: sc.objects.slice(0, 8).map((object) => ({ label: object.name, value: `${triangles(objectMesh(object))} tris` })),
  };
});

/* ── S779 · component editing ──────────────────────────────────────── */

const s779: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const start = Math.max(0, Math.round(num(t[0], 0)));
  const count = Math.max(1, Math.round(num(t[1], 1)));
  const dx = num(t[2], 0);
  const dy = num(t[3], 0.5);
  const dz = num(t[4], 0);
  const object = hasObject(sc, t.length > 5 ? t[5] : undefined);
  const step = sc.grid.snap;
  const end = Math.min(object.positions.length, start + count);
  let moved = 0;
  for (let i = start; i < end; i += 1) {
    const point = object.positions[i];
    if (!point) continue;
    point.x = round(snap(point.x + dx, step), 3);
    point.y = round(snap(point.y + dy, step), 3);
    point.z = round(snap(point.z + dz, step), 3);
    moved += 1;
  }
  if (moved === 0) throw new Error(`Vertex range ${start}–${end} is outside “${object.name}” (${object.positions.length} verts).`);
  return {
    summary: `Moved ${moved} vertex/vertices on “${object.name}” by ${round(dx)}, ${round(dy)}, ${round(dz)} (snap ${step}).`,
    details: [
      { label: "Range", value: `${start}–${end - 1}` },
      { label: "Moved", value: String(moved) },
      { label: "Snap", value: String(step) },
    ],
    note: "Vertex indices only: edge and face selection modes are not available in this workspace.",
  };
});

/* ── S780 · modifier stack ─────────────────────────────────────────── */

const s780: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const kind = (t[0] ?? "subdivision").toLowerCase();
  if (kind !== "subdivision" && kind !== "mirror" && kind !== "decimate") throw new Error(`Unknown modifier “${kind}”. Use subdivision, mirror or decimate.`);
  const object = hasObject(sc, t[2]);
  const before = triangles(objectMesh(object));
  object.modifiers.push({ id: uid("mod"), kind, amount: num(t[1], kind === "decimate" ? 50 : kind === "mirror" ? 0 : 1) });
  const after = triangles(evaluatedMesh(object));
  return {
    summary: `Modifier stack on “${object.name}”: +${kind} → ${object.modifiers.length} modifier(s), ${before} → ${after} evaluated tris.`,
    details: object.modifiers.map((modifier) => ({ label: modifier.kind, value: `amount ${round(modifier.amount, 1)}` })),
  };
});

/* ── S781 · extrude / inset ────────────────────────────────────────── */

const s781: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const mode = (t[0] ?? "extrude").toLowerCase();
  if (mode !== "extrude" && mode !== "inset") throw new Error(`Unknown operation “${mode}”. Use extrude or inset.`);
  const object = hasObject(sc, t[2]);
  const amount = clamp(num(t[1], mode === "extrude" ? 0.25 : 0.8), 0.01, 1);
  const mesh = objectMesh(object);
  if (mesh.indices.length === 0) throw new Error(`“${object.name}” has no faces to ${mode}.`);

  if (mode === "extrude") {
    const edges = new Map<string, { a: number; b: number; count: number }>();
    for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
      const tri = [mesh.indices[i] ?? 0, mesh.indices[i + 1] ?? 0, mesh.indices[i + 2] ?? 0];
      for (let k = 0; k < 3; k += 1) {
        const a = tri[k] ?? 0;
        const b = tri[(k + 1) % 3] ?? 0;
        const key = a < b ? `${a}_${b}` : `${b}_${a}`;
        const found = edges.get(key);
        if (found) found.count += 1;
        else edges.set(key, { a, b, count: 1 });
      }
    }
    const boundary = [...edges.values()].filter((edge) => edge.count === 1);
    if (boundary.length === 0) throw new Error(`“${object.name}” is closed: its boundary loop cannot be extruded.`);
    const normals = computeNormals(mesh);
    const duplicates = new Map<number, number>();
    for (const edge of boundary) {
      for (const index of [edge.a, edge.b]) {
        if (duplicates.has(index)) continue;
        const point = mesh.positions[index];
        if (!point) continue;
        const normal = normals[index] ?? { x: 0, y: 1, z: 0 };
        duplicates.set(index, object.positions.length);
        object.positions.push({
          x: round(point.x + normal.x * amount, 3),
          y: round(point.y + normal.y * amount, 3),
          z: round(point.z + normal.z * amount, 3),
        });
        object.uv.push({ u: 0, v: 0 });
      }
    }
    for (const edge of boundary) {
      const a = edge.a;
      const b = edge.b;
      const a2 = duplicates.get(a);
      const b2 = duplicates.get(b);
      if (a2 === undefined || b2 === undefined) continue;
      object.indices.push(a, b, b2, a, b2, a2);
    }
    return {
      summary: `Extruded the boundary loop of “${object.name}”: ${boundary.length} edge(s), ${duplicates.size} new vert(s), ${triangles(objectMesh(object))} tris.`,
      details: [
        { label: "Boundary edges", value: String(boundary.length) },
        { label: "New vertices", value: String(duplicates.size) },
        { label: "Distance", value: String(round(amount)) },
      ],
      note: "Boundary-loop extrusion; there is no face/region selection for inward extrusion.",
    };
  }

  const source = object.positions.map((point) => ({ ...point }));
  const sourceIndices = object.indices.slice();
  const ring = clamp(amount, 0.05, 0.95);
  let added = 0;
  for (let i = 0; i + 2 < sourceIndices.length; i += 3) {
    const tri = [sourceIndices[i] ?? 0, sourceIndices[i + 1] ?? 0, sourceIndices[i + 2] ?? 0];
    const points = tri.map((index) => source[index]).filter((point): point is Vec3 => !!point);
    if (points.length !== 3) continue;
    const centre = {
      x: (points[0]!.x + points[1]!.x + points[2]!.x) / 3,
      y: (points[0]!.y + points[1]!.y + points[2]!.y) / 3,
      z: (points[0]!.z + points[1]!.z + points[2]!.z) / 3,
    };
    const inner = points.map((point) => {
      const index = object.positions.length;
      object.positions.push({
        x: round(centre.x + (point.x - centre.x) * ring, 3),
        y: round(centre.y + (point.y - centre.y) * ring, 3),
        z: round(centre.z + (point.z - centre.z) * ring, 3),
      });
      object.uv.push({ u: 0, v: 0 });
      return index;
    }) as [number, number, number];
    object.indices.push(inner[0], inner[1], inner[2]);
    for (let k = 0; k < 3; k += 1) {
      const a = tri[k]!;
      const b = tri[(k + 1) % 3]!;
      const ai = inner[k]!;
      const bi = inner[(k + 1) % 3]!;
      object.indices.push(a, b, bi, a, bi, ai);
    }
    added += 1;
  }
  return {
    summary: `Inset ${added} face(s) on “${object.name}” by ${round(ring * 100)}% → ${triangles(objectMesh(object))} tris.`,
    details: [
      { label: "Faces inset", value: String(added) },
      { label: "Vertices", value: String(object.positions.length) },
      { label: "Triangles", value: String(triangles(objectMesh(object))) },
    ],
    note: "Inset runs per triangle; there is no n-gon face selection yet.",
  };
});

/* ── S782 · subdivision ────────────────────────────────────────────── */

const s782: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const levels = Math.round(clamp(num(t[0], 1), 1, 3));
  const object = hasObject(sc, t[1]);
  const before = triangles(objectMesh(object));
  const existing = object.modifiers.find((modifier) => modifier.kind === "subdivision");
  if (existing) existing.amount = levels;
  else object.modifiers.push({ id: uid("mod"), kind: "subdivision", amount: levels });
  const after = triangles(evaluatedMesh(object));
  return {
    summary: `Subdivision level ${levels} on “${object.name}”: ${before} → ${after} tris (${object.modifiers.length} modifier(s)).`,
    details: [
      { label: "Levels", value: String(levels) },
      { label: "Before", value: `${before} tris` },
      { label: "After", value: `${after} tris` },
    ],
  };
});

/* ── S783 · topology ───────────────────────────────────────────────── */

const s783: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const object = hasObject(sc, tokens(opts.text)[0]);
  const before = validateTopology(objectMesh(object));
  const map = new Map<string, number>();
  const positions: Vec3[] = [];
  const remap: number[] = [];
  object.positions.forEach((point, index) => {
    const key = `${point.x.toFixed(4)}_${point.y.toFixed(4)}_${point.z.toFixed(4)}`;
    const found = map.get(key);
    if (found !== undefined) { remap[index] = found; return; }
    map.set(key, positions.length);
    remap[index] = positions.length;
    positions.push({ ...point });
  });
  const indices: number[] = [];
  for (let i = 0; i + 2 < object.indices.length; i += 3) {
    const a = remap[object.indices[i] ?? 0] ?? 0;
    const b = remap[object.indices[i + 1] ?? 0] ?? 0;
    const c = remap[object.indices[i + 2] ?? 0] ?? 0;
    if (a === b || b === c || a === c) continue;
    indices.push(a, b, c);
  }
  object.positions = positions;
  object.indices = indices;
  object.uv = positions.map(() => ({ u: 0, v: 0 }));
  const after = validateTopology(objectMesh(object));
  return {
    summary: `Topology cleanup on “${object.name}”: ${before.duplicateVertices} duplicate vert(s) and ${before.degenerateFaces} degenerate face(s) removed, ${before.nonManifoldEdges} non-manifold edge(s) reported.`,
    details: [
      { label: "Vertices", value: `${before.vertices} → ${after.vertices}` },
      { label: "Triangles", value: `${before.triangles} → ${after.triangles}` },
      { label: "Boundary edges", value: String(after.boundaryEdges) },
      { label: "Non-manifold", value: String(after.nonManifoldEdges) },
    ],
  };
});

/* ── S784 · UV editing ─────────────────────────────────────────────── */

const s784: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const object = hasObject(sc, t[2]);
  if (object.uv.length !== object.positions.length) {
    object.uv = perVertexUV(objectMesh(object), projectBox(objectMesh(object)).faceUVs);
  }
  const du = num(t[0], 0);
  const dv = num(t[1], 0);
  for (const uv of object.uv) {
    uv.u = round(clamp(uv.u + du, 0, 1), 4);
    uv.v = round(clamp(uv.v + dv, 0, 1), 4);
  }
  const covered = object.uv.filter((uv) => uv.u > 0 || uv.v > 0).length;
  return {
    summary: `UVs on “${object.name}” shifted by ${round(du)}, ${round(dv)}: ${object.uv.length} coord(s), ${covered} non-zero.`,
    details: [
      { label: "Vertices", value: String(object.uv.length) },
      { label: "Offset", value: `${round(du)}, ${round(dv)}` },
      { label: "Covered", value: String(covered) },
    ],
  };
});

/* ── S785 · unwrap ─────────────────────────────────────────────────── */

const s785: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const mode = (t[0] ?? "box").toLowerCase();
  const object = hasObject(sc, t[1]);
  const mesh = objectMesh(object);
  if (mesh.indices.length === 0) throw new Error(`“${object.name}” has no faces to unwrap.`);
  const layout = mode === "planar" ? projectPlanar(mesh, "y") : mode === "cylindrical" ? projectCylindrical(mesh) : projectBox(mesh);
  object.uv = perVertexUV(mesh, layout.faceUVs);
  const used = object.uv.filter((uv) => uv.u > 0 || uv.v > 0).length;
  return {
    summary: `Unwrapped “${object.name}” with ${mode} projection: ${object.uv.length} UV(s), ${used} mapped.`,
    details: [
      { label: "Projection", value: mode },
      { label: "Faces", value: String(triangles(mesh)) },
      { label: "UV coords", value: String(object.uv.length) },
    ],
  };
});

/* ── S786 · seam inspection ────────────────────────────────────────── */

const s786: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const angle = clamp(num(t[0], 45), 1, 179);
  const object = hasObject(sc, t[1]);
  const mesh = objectMesh(object);
  const seams = detectSeams(mesh, angle);
  const uv = object.uv.length === mesh.positions.length ? object.uv : perVertexUV(mesh, projectBox(mesh).faceUVs);
  let maxStretch = 0;
  let totalStretch = 0;
  let edges = 0;
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = mesh.indices[i + k] ?? 0;
      const b = mesh.indices[i + ((k + 1) % 3)] ?? 0;
      const pa = mesh.positions[a];
      const pb = mesh.positions[b];
      const ua = uv[a];
      const ub = uv[b];
      if (!pa || !pb || !ua || !ub) continue;
      const world = Math.hypot(pa.x - pb.x, pa.y - pb.y, pa.z - pb.z);
      const tex = Math.hypot(ua.u - ub.u, ua.v - ub.v);
      if (world <= 0) continue;
      const stretch = tex / world;
      maxStretch = Math.max(maxStretch, stretch);
      totalStretch += stretch;
      edges += 1;
    }
  }
  if (edges === 0) throw new Error(`“${object.name}” has no edges to inspect.`);
  return {
    summary: `Seam check on “${object.name}” at ${round(angle)}°: ${seams.seamCount} seam edge(s), mean stretch ${round(totalStretch / edges, 3)}, max ${round(maxStretch, 3)}.`,
    details: [
      { label: "Seams", value: String(seams.seamCount) },
      { label: "Mean UV/world", value: String(round(totalStretch / edges, 3)) },
      { label: "Max stretch", value: String(round(maxStretch, 3)) },
    ],
  };
});

/* ── S787 · procedural detail ──────────────────────────────────────── */

const s787: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const amplitude = clamp(num(t[0], 0.08), 0.001, 1);
  const frequency = clamp(num(t[1], 3), 0.5, 40);
  const object = hasObject(sc, t[2]);
  const mesh = objectMesh(object);
  const normals = computeNormals(mesh);
  let displaced = 0;
  object.positions.forEach((point, index) => {
    const normal = normals[index] ?? { x: 0, y: 1, z: 0 };
    const noise = noise2(point.x * frequency, point.z * frequency) + noise2(point.y * frequency, point.x * frequency) * 0.5;
    const offset = (noise - 0.75) * amplitude;
    point.x = round(point.x + normal.x * offset, 3);
    point.y = round(point.y + normal.y * offset, 3);
    point.z = round(point.z + normal.z * offset, 3);
    displaced += 1;
  });
  return {
    summary: `Procedural detail on “${object.name}”: displaced ${displaced} vert(s) by ±${round(amplitude)} at frequency ${round(frequency)}.`,
    details: [
      { label: "Vertices", value: String(displaced) },
      { label: "Amplitude", value: String(round(amplitude, 3)) },
      { label: "Frequency", value: String(round(frequency, 1)) },
    ],
  };
});

/* ── S788 · symmetry ───────────────────────────────────────────────── */

const s788: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const axis = t[0] === "y" || t[0] === "z" ? t[0] : "x";
  const object = hasObject(sc, t[1]);
  const index = object.modifiers.findIndex((modifier) => modifier.kind === "mirror");
  const amount = axis === "y" ? 1 : axis === "z" ? 2 : 0;
  if (index >= 0) object.modifiers[index]!.amount = amount;
  else object.modifiers.push({ id: uid("mod"), kind: "mirror", amount });
  const evaluated = evaluatedMesh(object);
  return {
    summary: `Symmetry on “${object.name}” across ${axis.toUpperCase()}: ${triangles(objectMesh(object))} → ${triangles(evaluated)} evaluated tris.`,
    details: [
      { label: "Axis", value: axis.toUpperCase() },
      { label: "Base tris", value: String(triangles(objectMesh(object))) },
      { label: "Mirrored tris", value: String(triangles(evaluated)) },
    ],
  };
});

/* ── S789 · boolean ────────────────────────────────────────────────── */

const s789: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  if (sc.objects.length < 2) throw new Error("Boolean needs two objects: run “3D Shape Builder” twice first.");
  const mode = (tokens(opts.text)[0] ?? "union").toLowerCase();
  const [a, b] = [sc.objects[0]!, sc.objects[1]!];
  const offset = a.positions.length;
  const before = bounds(objectMesh(a));
  const other = bounds(objectMesh(b));
  const overlaps = before.max.x + a.position.x >= other.min.x + b.position.x
    && other.max.x + b.position.x >= before.min.x + a.position.x
    && before.max.y + a.position.y >= other.min.y + b.position.y
    && other.max.y + b.position.y >= before.min.y + a.position.y;
  a.positions.push(...b.positions.map((point) => ({ x: point.x + b.position.x, y: point.y + b.position.y, z: point.z + b.position.z })));
  a.indices.push(...b.indices.map((index) => index + offset));
  a.uv = a.positions.map(() => ({ u: 0, v: 0 }));
  return {
    summary: `Boolean ${mode}: “${a.name}” now holds ${triangles(objectMesh(a))} tris from both meshes; bounds ${overlaps ? "overlap" : "do not overlap"}.`,
    details: [
      { label: "Mode requested", value: mode },
      { label: "Merged objects", value: "2" },
      { label: "Triangles", value: String(triangles(objectMesh(a))) },
    ],
    note: "The meshes are combined into one object; no CSG surface is cut, so union/difference/intersect produce the same geometry.",
  };
});

/* ── S790 · normals ────────────────────────────────────────────────── */

const s790: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const object = hasObject(sc, tokens(opts.text)[0]);
  const mesh = objectMesh(object);
  const centre = meshCentre(mesh.positions);
  let flipped = 0;
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    const ia = mesh.indices[i] ?? 0;
    const ib = mesh.indices[i + 1] ?? 0;
    const ic = mesh.indices[i + 2] ?? 0;
    const a = mesh.positions[ia];
    const b = mesh.positions[ib];
    const c = mesh.positions[ic];
    if (!a || !b || !c) continue;
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
    const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const mx = (a.x + b.x + c.x) / 3 - centre.x;
    const my = (a.y + b.y + c.y) / 3 - centre.y;
    const mz = (a.z + b.z + c.z) / 3 - centre.z;
    if (nx * mx + ny * my + nz * mz < 0) {
      mesh.indices[i + 1] = ic;
      mesh.indices[i + 2] = ib;
      flipped += 1;
    }
  }
  object.indices = mesh.indices;
  const normals = computeNormals(objectMesh(object));
  return {
    summary: `Normals corrected on “${object.name}”: ${flipped} face winding(s) flipped, ${normals.length} vertex normal(s) rebuilt, volume ${round(volume(objectMesh(object)), 3)}.`,
    details: [
      { label: "Faces flipped", value: String(flipped) },
      { label: "Volume", value: String(round(volume(objectMesh(object)), 3)) },
      { label: "Triangles", value: String(triangles(objectMesh(object))) },
    ],
  };
});

/* ── S791 · pivot ──────────────────────────────────────────────────── */

const s791: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const object = hasObject(sc, t[3]);
  const target = {
    x: num(t[0], NaN),
    y: num(t[1], NaN),
    z: num(t[2], NaN),
  };
  const from = meshCentre(object.positions);
  const to = {
    x: Number.isFinite(target.x) ? target.x : 0,
    y: Number.isFinite(target.y) ? target.y : 0,
    z: Number.isFinite(target.z) ? target.z : 0,
  };
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  for (const point of object.positions) {
    point.x = round(point.x - dx, 3);
    point.y = round(point.y - dy, 3);
    point.z = round(point.z - dz, 3);
  }
  object.position = { x: round(object.position.x + dx, 3), y: round(object.position.y + dy, 3), z: round(object.position.z + dz, 3) };
  return {
    summary: `Pivot of “${object.name}” moved to ${round(to.x)}, ${round(to.y)}, ${round(to.z)}; geometry offset by ${round(dx)}, ${round(dy)}, ${round(dz)}.`,
    details: [
      { label: "Old pivot", value: `${round(from.x)}, ${round(from.y)}, ${round(from.z)}` },
      { label: "New pivot", value: `${round(to.x)}, ${round(to.y)}, ${round(to.z)}` },
      { label: "Object position", value: `${round(object.position.x)}, ${round(object.position.y)}, ${round(object.position.z)}` },
    ],
  };
});

/* ── S792 · gizmo controls ─────────────────────────────────────────── */

const s792: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const size = clamp(num(t[0], sc.grid.size), 1, 100);
  const step = clamp(num(t[1], sc.grid.snap), 0, 50);
  const space = t[2] === "local" ? "local" : "world";
  sc.grid = { size: round(size), snap: round(step), space };
  return {
    summary: `Transform controls: grid ${round(size)}, snap ${round(step)} units, ${space} space — transform tools now snap to this step.`,
    details: [
      { label: "Grid size", value: String(round(size)) },
      { label: "Snap", value: String(round(step)) },
      { label: "Space", value: space },
    ],
    note: "These are the real settings used by the transform tools; no on-canvas gizmo widget is drawn yet.",
  };
});

/* ── S793 · collections / hierarchy ────────────────────────────────── */

const s793: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  if (sc.objects.length === 0) throw new Error("No objects to collect.");
  const collection = t[0] ?? "Collection";
  const parent = hasObject(sc, t[1]);
  const children = sc.objects.filter((object) => object !== parent);
  parent.collection = collection;
  for (const child of children) {
    child.collection = collection;
    child.parentId = parent.id;
  }
  return {
    summary: `Hierarchy: “${parent.name}” parents ${children.length} object(s) in collection “${collection}”.`,
    details: sc.objects.slice(0, 8).map((object) => ({ label: object.name, value: object.parentId ? "child" : "root" })),
  };
});

/* ── S794 · environment kit ────────────────────────────────────────── */

const s794: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const pieces = Math.round(clamp(num(t[0], 3), 1, 12));
  const width = clamp(num(t[1], 2), 0.5, 20);
  const spacing = clamp(num(t[2], 2.2), 0.2, 20);
  let created = 0;
  for (let i = 0; i < pieces; i += 1) {
    const isWall = i % 2 === 1;
    const mesh = boxMesh(width);
    const object = newObject(isWall ? `Wall ${i}` : `Floor ${i}`, mesh, "Environment");
    object.scale = isWall ? { x: 1, y: round(width * 1.4, 2), z: 0.25 } : { x: 1, y: 0.1, z: 1 };
    object.position = { x: round((i - (pieces - 1) / 2) * spacing, 2), y: isWall ? round(width * 0.7, 2) : 0, z: 0 };
    sc.objects.push(object);
    created += 1;
  }
  return {
    summary: `Environment kit: ${created} modular piece(s) placed ${round(spacing)} apart (${pieces} pieces, width ${round(width)}).`,
    details: sc.objects.filter((object) => object.collection === "Environment").slice(0, 8).map((object) => ({ label: object.name, value: `y ${round(object.position.y)}` })),
  };
});

/* ── S795 · terrain ────────────────────────────────────────────────── */

const s795: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const size = clamp(num(t[0], 20), 1, 200);
  const divisions = Math.round(clamp(num(t[1], 12), 2, 64));
  const amplitude = clamp(num(t[2], 2), 0.01, 50);
  const mesh = terrainMesh(size, divisions, amplitude);
  const object = newObject(`Terrain ${sc.objects.length + 1}`, mesh, "Environment");
  sc.objects.push(object);
  const height = bounds(mesh).size.y;
  return {
    summary: `Terrain “${object.name}”: ${size}×${size} units, ${divisions}×${divisions} grid, ${triangles(mesh)} tris, height range ${round(height, 2)}.`,
    details: [
      { label: "Vertices", value: String(mesh.positions.length) },
      { label: "Triangles", value: String(triangles(mesh)) },
      { label: "Height range", value: String(round(height, 2)) },
    ],
  };
});

/* ── S796 · reference planes ───────────────────────────────────────── */

const s796: Handler = (project) => op(project, (p) => {
  const sc = scene(p);
  const character = p.characters[0];
  const views = Object.entries(character?.views ?? {}).filter(([, url]) => typeof url === "string" && url.length > 0) as Array<[string, string]>;
  const image = views[0]?.[1] ?? p.assets.find((asset) => typeof asset.data === "string" && asset.data.length > 0)?.data ?? null;
  if (!image) throw new Error("No reference image: add a character view or an image asset first.");
  const mesh = planeMesh(4, 1);
  const object = newObject(`Reference ${sc.objects.length + 1}`, mesh, "References");
  object.reference = image;
  object.position = { x: 0, y: 1, z: -6 };
  object.scale = { x: 1.5, y: 1.5, z: 1 };
  object.locked = true;
  sc.objects.push(object);
  const label = views[0]?.[0] ?? "asset";
  return {
    summary: `Reference plane “${object.name}” created at z −6 with the ${label} image (${object.positions.length} verts).`,
    details: [
      { label: "Image", value: label },
      { label: "Plane", value: "4 × 4 units" },
      { label: "Locked", value: "yes" },
    ],
    note: "The image is placed on a camera-facing plane; it is not projected back onto existing geometry.",
  };
});

/* ── S797 · polygon budget ─────────────────────────────────────────── */

const s797: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  if (sc.objects.length === 0) throw new Error("No 3D objects to analyze.");
  const budget = Math.round(clamp(num(t[0], sc.budget), 100, 5_000_000));
  const rows = sc.objects.map((object) => ({
    name: object.name,
    base: triangles(objectMesh(object)),
    evaluated: triangles(evaluatedMesh(object)),
  })).sort((a, b) => b.evaluated - a.evaluated);
  const total = rows.reduce((sum, row) => sum + row.evaluated, 0);
  sc.budget = budget;
  return {
    summary: `Polygon budget: ${total} evaluated tris of ${budget} (${round((total / budget) * 100, 1)}%), heaviest “${rows[0]?.name}” at ${rows[0]?.evaluated}.`,
    details: rows.slice(0, 6).map((row) => ({ label: row.name, value: `${row.evaluated} tris${row.evaluated !== row.base ? ` (base ${row.base})` : ""}` })),
  };
});

/* ── S798 · asset naming ───────────────────────────────────────────── */

const s798: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  if (sc.objects.length === 0) throw new Error("No 3D objects to organise.");
  const prefix = tokens(opts.text)[0] ?? "SM";
  const seen = new Map<string, number>();
  let renamed = 0;
  sc.objects.forEach((object, index) => {
    const base = `${prefix}_${object.collection}_${String(index + 1).padStart(2, "0")}`.replace(/\s+/g, "_").toLowerCase();
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    const next = count > 1 ? `${base}_${count}` : base;
    if (object.name !== next) { object.name = next; renamed += 1; }
  });
  return {
    summary: `Renamed ${renamed} of ${sc.objects.length} object(s) with the “${prefix}” convention.`,
    details: sc.objects.slice(0, 8).map((object) => ({ label: object.name, value: object.collection })),
  };
});

/* ── S799 · dependency inspector ───────────────────────────────────── */

const s799: Handler = (project) => op(project, (p) => {
  const sc = scene(p);
  if (sc.objects.length === 0) throw new Error("No objects to inspect.");
  const ids = new Set(sc.objects.map((object) => object.id));
  const missingParents = sc.objects.filter((object) => object.parentId && !ids.has(object.parentId)).length;
  const parents = sc.objects.filter((object) => object.parentId).length;
  const modifiers = sc.objects.reduce((sum, object) => sum + object.modifiers.length, 0);
  const refs = sc.objects.filter((object) => object.reference).length;
  const collections = new Set(sc.objects.map((object) => object.collection));
  return {
    summary: `Dependencies: ${parents} parented object(s), ${missingParents} missing parent, ${modifiers} modifier(s), ${refs} reference(s), ${collections.size} collection(s).`,
    details: [
      { label: "Objects", value: String(sc.objects.length) },
      { label: "Collections", value: [...collections].slice(0, 6).join(", ") },
      { label: "Missing parents", value: String(missingParents) },
    ],
  };
});

/* ── S800 · modeling preview ───────────────────────────────────────── */

const s800: Handler = (project, opts) => op(project, (p) => {
  const sc = scene(p);
  const t = tokens(opts.text);
  const budget = Math.round(clamp(num(t[0], sc.budget), 100, 5_000_000));
  sc.budget = budget;
  const total = sc.objects.reduce((sum, object) => sum + triangles(evaluatedMesh(object)), 0);
  const hidden = sc.objects.filter((object) => !object.visible).length;
  const locked = sc.objects.filter((object) => object.locked).length;
  return {
    summary: sc.objects.length
      ? `Modeling preview: ${sc.objects.length} object(s), ${total} tris (budget ${budget}), ${hidden} hidden, ${locked} locked.`
      : "Modeling preview is empty: create a primitive to start the scene.",
    details: [
      { label: "Objects", value: String(sc.objects.length) },
      { label: "Evaluated tris", value: String(total) },
      { label: "Grid", value: `${round(sc.grid.size)} / snap ${round(sc.grid.snap)}` },
    ],
  };
});

const HANDLERS: Record<string, Handler> = {
  S776: s776, S777: s777, S778: s778, S779: s779, S780: s780,
  S781: s781, S782: s782, S783: s783, S784: s784, S785: s785,
  S786: s786, S787: s787, S788: s788, S789: s789, S790: s790,
  S791: s791, S792: s792, S793: s793, S794: s794, S795: s795,
  S796: s796, S797: s797, S798: s798, S799: s799, S800: s800,
};

export const MODELING_IDS = Object.keys(HANDLERS);

export function hasModelingFeature(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(HANDLERS, id);
}

export function runModelingFeature(id: string, project: AnimProject, opts: ModelingOptions = {}): Stage1Result | null {
  const handler = HANDLERS[id];
  if (!handler) return null;
  try {
    return handler(project, opts);
  } catch (error) {
    return {
      summary: `${id} could not run: ${error instanceof Error ? error.message : String(error)}`,
      details: [],
    };
  }
}

/** Shared by the harness and the scene tools: a scene with the default kit. */
export function seedScene(project: AnimProject): Model3DScene {
  if (!project.models3d) project.models3d = emptyModel3DScene();
  return scene(project);
}
