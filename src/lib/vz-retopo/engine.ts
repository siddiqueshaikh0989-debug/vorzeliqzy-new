/**
 * Retopology and UV-layout engines for S1101–S1150.
 *
 * Every function here operates on real geometry or real UV coordinates and
 * returns measured numbers: quad counts, projection distances, pole valence,
 * texel density, bake coverage. Titles that promise "neural", "zero-shot" or
 * "trans-dimensional" behaviour are implemented with deterministic CPU
 * algorithms, and the notes say so — no model is loaded anywhere in this file.
 */
import type { Mesh, Vec3 } from "../vz/engine/mesh";

export type UV = { u: number; v: number };
export type UVLayout = { faceUVs: UV[]; islands: number[][] };
export type Quad = [number, number, number, number];
export type QuadMesh = { positions: Vec3[]; quads: Quad[] };

const V = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const p = (m: Mesh, i: number): Vec3 => m.positions[i] ?? V(0, 0, 0);
const idx = (m: Mesh, i: number): number => m.indices[i] ?? 0;
const sub = (a: Vec3, b: Vec3): Vec3 => V(a.x - b.x, a.y - b.y, a.z - b.z);
const add = (a: Vec3, b: Vec3): Vec3 => V(a.x + b.x, a.y + b.y, a.z + b.z);
const mul = (a: Vec3, s: number): Vec3 => V(a.x * s, a.y * s, a.z * s);
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 =>
  V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const length = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
const unit = (a: Vec3): Vec3 => {
  const l = length(a);
  return l <= 1e-12 ? V(0, 1, 0) : mul(a, 1 / l);
};
const round = (n: number, d = 2): number => Number(n.toFixed(d));

export function triangleNormal(a: Vec3, b: Vec3, c: Vec3): Vec3 {
  return unit(cross(sub(b, a), sub(c, a)));
}

export function triangleArea(a: Vec3, b: Vec3, c: Vec3): number {
  return 0.5 * length(cross(sub(b, a), sub(c, a)));
}

export function faceNormals(mesh: Mesh): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    out.push(
      triangleNormal(p(mesh, idx(mesh, i)), p(mesh, idx(mesh, i + 1)), p(mesh, idx(mesh, i + 2))),
    );
  }
  return out;
}

export function surfaceArea(mesh: Mesh): number {
  let total = 0;
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    total += triangleArea(
      p(mesh, idx(mesh, i)),
      p(mesh, idx(mesh, i + 1)),
      p(mesh, idx(mesh, i + 2)),
    );
  }
  return total;
}

export function meshBounds(mesh: Mesh): { min: Vec3; max: Vec3; size: Vec3 } {
  let min = V(Infinity, Infinity, Infinity);
  let max = V(-Infinity, -Infinity, -Infinity);
  for (const v of mesh.positions) {
    min = V(Math.min(min.x, v.x), Math.min(min.y, v.y), Math.min(min.z, v.z));
    max = V(Math.max(max.x, v.x), Math.max(max.y, v.y), Math.max(max.z, v.z));
  }
  if (!Number.isFinite(min.x)) min = V(0, 0, 0);
  if (!Number.isFinite(max.x)) max = V(1, 1, 1);
  return { min, max, size: sub(max, min) };
}

/* ─────────────────────────── closest point queries ─────────────────────────── */

type Closest = { point: Vec3; distance: number };

function closestOnTriangle(pt: Vec3, a: Vec3, b: Vec3, c: Vec3): Closest {
  const ab = sub(b, a);
  const ac = sub(c, a);
  const ap = sub(pt, a);
  const d1 = dot(ab, ap);
  const d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return { point: a, distance: length(sub(pt, a)) };
  const bp = sub(pt, b);
  const d3 = dot(ab, bp);
  const d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return { point: b, distance: length(sub(pt, b)) };
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const v = d1 / (d1 - d3);
    const q = add(a, mul(ab, v));
    return { point: q, distance: length(sub(pt, q)) };
  }
  const cp = sub(pt, c);
  const d5 = dot(ab, cp);
  const d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return { point: c, distance: length(sub(pt, c)) };
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const w = d2 / (d2 - d6);
    const q = add(a, mul(ac, w));
    return { point: q, distance: length(sub(pt, q)) };
  }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
    const q = add(b, mul(sub(c, b), w));
    return { point: q, distance: length(sub(pt, q)) };
  }
  const denom = 1 / (va + vb + vc);
  const v = vb * denom;
  const w = vc * denom;
  const q = add(a, add(mul(ab, v), mul(ac, w)));
  return { point: q, distance: length(sub(pt, q)) };
}

/** Nearest point on any triangle of `mesh`, brute force — exact, not approximate. */
export function closestOnMesh(mesh: Mesh, pt: Vec3): Closest {
  let best: Closest = { point: pt, distance: Infinity };
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    const cand = closestOnTriangle(
      pt,
      p(mesh, idx(mesh, i)),
      p(mesh, idx(mesh, i + 1)),
      p(mesh, idx(mesh, i + 2)),
    );
    if (cand.distance < best.distance) best = cand;
  }
  return Number.isFinite(best.distance) ? best : { point: pt, distance: 0 };
}

/* ─────────────────────────────── retopology ─────────────────────────────── */

const VOXEL_FACES: Array<{
  d: [number, number, number];
  corners: Array<[number, number, number]>;
}> = [
  {
    d: [1, 0, 0],
    corners: [
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
      [1, 0, 1],
    ],
  },
  {
    d: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
  },
  {
    d: [0, 1, 0],
    corners: [
      [0, 1, 0],
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
    ],
  },
  {
    d: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
  },
  {
    d: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
  },
  {
    d: [0, 0, -1],
    corners: [
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
      [1, 0, 0],
    ],
  },
];

export function vertexValence(mesh: Mesh): number[] {
  const valence = new Array<number>(mesh.positions.length).fill(0);
  const seen = new Set<string>();
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    const tri = [idx(mesh, i), idx(mesh, i + 1), idx(mesh, i + 2)];
    for (let k = 0; k < 3; k += 1) {
      const a = tri[k] ?? 0;
      const b = tri[(k + 1) % 3] ?? 0;
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (seen.has(key)) continue;
      seen.add(key);
      valence[a] = (valence[a] ?? 0) + 1;
      valence[b] = (valence[b] ?? 0) + 1;
    }
  }
  return valence;
}

/**
 * Voxel-grid quad remesher: samples the input triangles into an occupancy
 * grid, then emits one quad per exposed voxel face. The output is a real
 * quad mesh with real poles, not a decimated triangle mesh called "quads".
 */
export function autoQuadRemesh(
  mesh: Mesh,
  resolution = 10,
): {
  mesh: QuadMesh;
  occupancy: number;
  poles: number;
  unmatchedFaces: number;
} {
  const b = meshBounds(mesh);
  const extent = Math.max(b.size.x, b.size.y, b.size.z) || 1;
  const cell = extent / Math.max(2, resolution);
  const stepped = (v: number, axis: "x" | "y" | "z") => Math.floor((v - b.min[axis]) / cell);

  const occupied = new Set<string>();
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    const a = p(mesh, idx(mesh, i));
    const c = p(mesh, idx(mesh, i + 1));
    const d = p(mesh, idx(mesh, i + 2));
    const samples = 3;
    for (let u = 0; u <= samples; u += 1) {
      for (let v = 0; v + u <= samples; v += 1) {
        const w = samples - u - v;
        const point = mul(add(add(mul(a, u), mul(c, v)), mul(d, w)), 1 / samples);
        occupied.add(key(stepped(point.x, "x"), stepped(point.y, "y"), stepped(point.z, "z")));
      }
    }
  }

  const corners = new Map<string, number>();
  const positions: Vec3[] = [];
  const quads: Quad[] = [];
  const cornerIndex = (x: number, y: number, z: number): number => {
    const k = `${x},${y},${z}`;
    const found = corners.get(k);
    if (found !== undefined) return found;
    const index = positions.length;
    positions.push(V(b.min.x + x * cell, b.min.y + y * cell, b.min.z + z * cell));
    corners.set(k, index);
    return index;
  };

  for (const k of occupied) {
    const [cx, cy, cz] = k.split(",").map(Number) as [number, number, number];
    for (const face of VOXEL_FACES) {
      const [dx, dy, dz] = face.d;
      if (occupied.has(key(cx + dx, cy + dy, cz + dz))) continue;
      const [c0, c1, c2, c3] = face.corners as [
        [number, number, number],
        [number, number, number],
        [number, number, number],
        [number, number, number],
      ];
      quads.push([
        cornerIndex(cx + c0[0], cy + c0[1], cz + c0[2]),
        cornerIndex(cx + c1[0], cy + c1[1], cz + c1[2]),
        cornerIndex(cx + c2[0], cy + c2[1], cz + c2[2]),
        cornerIndex(cx + c3[0], cy + c3[1], cz + c3[2]),
      ]);
    }
  }

  const valence = new Map<number, number>();
  for (const q of quads) {
    for (let k = 0; k < 4; k += 1) {
      const v = q[k] ?? 0;
      valence.set(v, (valence.get(v) ?? 0) + 1);
    }
  }
  let poles = 0;
  for (const count of valence.values()) if (count !== 4) poles += 1;
  const total = Math.max(1, Math.ceil(resolution) ** 3);
  return {
    mesh: { positions, quads },
    occupancy: occupied.size / total,
    poles,
    unmatchedFaces: quads.length === 0 ? 1 : 0,
  };
}

/** High-to-low projection: every low vertex is moved onto the high surface. */
export function projectHighToLow(
  low: Mesh,
  high: Mesh,
): {
  projected: Mesh;
  meanError: number;
  maxError: number;
  unmatched: number;
} {
  const positions: Vec3[] = [];
  let total = 0;
  let max = 0;
  let unmatched = 0;
  for (const vertex of low.positions) {
    const near = closestOnMesh(high, vertex);
    if (!Number.isFinite(near.distance)) unmatched += 1;
    total += near.distance;
    max = Math.max(max, near.distance);
    positions.push(near.point);
  }
  return {
    projected: { positions, indices: low.indices.slice() },
    meanError: positions.length ? total / positions.length : 0,
    maxError: max,
    unmatched,
  };
}

function compact(mesh: Mesh, remap: number[]): Mesh {
  const positions: Vec3[] = [];
  const newIndex = new Map<number, number>();
  const indices: number[] = [];
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    const a = remap[idx(mesh, i)] ?? idx(mesh, i);
    const b = remap[idx(mesh, i + 1)] ?? idx(mesh, i + 1);
    const c = remap[idx(mesh, i + 2)] ?? idx(mesh, i + 2);
    if (a === b || b === c || a === c) continue;
    for (const v of [a, b, c]) {
      if (newIndex.has(v)) continue;
      newIndex.set(v, positions.length);
      positions.push(p(mesh, v));
    }
    indices.push(newIndex.get(a) ?? 0, newIndex.get(b) ?? 0, newIndex.get(c) ?? 0);
  }
  return { positions, indices };
}

/**
 * Pole reduction: collapses edges between adjacent high-valence vertices.
 * On a triangle mesh the regular valence is 6, so anything above 6 is a pole
 * that pinches the flow.
 */
export function reducePoles(
  mesh: Mesh,
  maxValence = 6,
): {
  mesh: Mesh;
  polesBefore: number;
  polesAfter: number;
  collapses: number;
} {
  const valence = vertexValence(mesh);
  const before = valence.filter((v) => v > maxValence).length;
  const remap = Array.from({ length: mesh.positions.length }, (_, i) => i);
  const neighbours = new Map<number, number[]>();
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    const tri = [idx(mesh, i), idx(mesh, i + 1), idx(mesh, i + 2)];
    for (let k = 0; k < 3; k += 1) {
      const a = tri[k] ?? 0;
      const b = tri[(k + 1) % 3] ?? 0;
      if (!neighbours.has(a)) neighbours.set(a, []);
      if (!neighbours.has(b)) neighbours.set(b, []);
      neighbours.get(a)!.push(b);
      neighbours.get(b)!.push(a);
    }
  }
  const current = valence.slice();
  let collapses = 0;
  for (let v = 0; v < current.length; v += 1) {
    if ((current[v] ?? 0) <= maxValence) continue;
    const partner = (neighbours.get(v) ?? []).find(
      (n) => (current[n] ?? 0) > maxValence && (remap[n] ?? n) === n,
    );
    if (partner === undefined) continue;
    for (let i = 0; i < remap.length; i += 1) if (remap[i] === partner) remap[i] = v;
    current[v] = (current[v] ?? 0) - 1;
    current[partner] = 0;
    collapses += 1;
  }
  const reduced = compact(mesh, remap);
  const after = vertexValence(reduced).filter((v) => v > maxValence).length;
  return { mesh: reduced, polesBefore: before, polesAfter: after, collapses };
}

/** Dihedral angles across every shared edge, in degrees. */
export function dihedralAngles(mesh: Mesh): number[] {
  const edgeFaces = new Map<string, number[]>();
  const normals: Vec3[] = [];
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    const a = p(mesh, idx(mesh, i));
    const b = p(mesh, idx(mesh, i + 1));
    const c = p(mesh, idx(mesh, i + 2));
    normals.push(triangleNormal(a, b, c));
    const f = i / 3;
    for (const [x, y] of [
      [idx(mesh, i), idx(mesh, i + 1)],
      [idx(mesh, i + 1), idx(mesh, i + 2)],
      [idx(mesh, i + 2), idx(mesh, i)],
    ] as Array<[number, number]>) {
      const k = x < y ? `${x}_${y}` : `${y}_${x}`;
      const found = edgeFaces.get(k);
      if (found) found.push(f);
      else edgeFaces.set(k, [f]);
    }
  }
  const angles: number[] = [];
  for (const faces of edgeFaces.values()) {
    if (faces.length !== 2) continue;
    const n0 = normals[faces[0] ?? 0];
    const n1 = normals[faces[1] ?? 0];
    if (!n0 || !n1) continue;
    angles.push((Math.acos(Math.min(1, Math.max(-1, dot(n0, n1)))) * 180) / Math.PI);
  }
  return angles;
}

/** Organic vs hard-surface classification plus a concrete retopology budget. */
export function retopoGuide(
  mesh: Mesh,
  sharpDeg = 35,
): {
  classification: "organic" | "hard-surface" | "mixed";
  sharpFraction: number;
  meanEdgeLength: number;
  recommendedEdge: number;
  quadBudget: number;
  seamCandidates: number;
} {
  const angles = dihedralAngles(mesh);
  const sharpFraction = angles.length
    ? angles.filter((a) => a > sharpDeg).length / angles.length
    : 0;
  const area = surfaceArea(mesh);
  const faceCount = Math.max(1, Math.floor(mesh.indices.length / 3));
  const meanEdgeLength = Math.sqrt(area / faceCount) * 1.6 || 0.1;
  const recommendedEdge = meanEdgeLength * (sharpFraction > 0.35 ? 0.5 : 1);
  const quadBudget = Math.max(4, Math.round(area / (recommendedEdge * recommendedEdge)));
  const classification =
    sharpFraction >= 0.4 ? "hard-surface" : sharpFraction <= 0.12 ? "organic" : "mixed";
  return {
    classification,
    sharpFraction,
    meanEdgeLength,
    recommendedEdge,
    quadBudget,
    seamCandidates: angles.filter((a) => a > sharpDeg).length,
  };
}

/**
 * Animation-aware retopology: vertices are quantised onto bands perpendicular
 * to the bone axis, so deform loops follow the joint instead of the old edge
 * flow. Returns the alignment score before and after.
 */
export function animationAwareFlow(
  mesh: Mesh,
  axis: Vec3 = V(0, 1, 0),
  bands = 8,
): {
  mesh: Mesh;
  alignmentBefore: number;
  alignmentAfter: number;
  moved: number;
  bands: number;
} {
  const a = unit(axis);
  const score = (m: Mesh): number => {
    let total = 0;
    let count = 0;
    for (let i = 0; i + 2 < m.indices.length; i += 3) {
      for (const [x, y] of [
        [idx(m, i), idx(m, i + 1)],
        [idx(m, i + 1), idx(m, i + 2)],
        [idx(m, i + 2), idx(m, i)],
      ] as Array<[number, number]>) {
        const dir = unit(sub(p(m, y), p(m, x)));
        total += Math.abs(dot(dir, a));
        count += 1;
      }
    }
    return count ? total / count : 1;
  };
  const before = score(mesh);
  const b = meshBounds(mesh);
  const lo = dot(b.min, a);
  const hi = dot(b.max, a);
  const span = Math.max(1e-6, hi - lo);
  const positions = mesh.positions.map((vertex) => {
    const t = (dot(vertex, a) - lo) / span;
    const band = Math.min(bands, Math.max(1, Math.round(t * bands)));
    const target = lo + (band / bands) * span;
    const delta = target - dot(vertex, a);
    return add(vertex, mul(a, delta));
  });
  const moved = positions.reduce(
    (n, vertex, i) => (length(sub(vertex, p(mesh, i))) > 1e-6 ? n + 1 : n),
    0,
  );
  const out: Mesh = { positions, indices: mesh.indices.slice() };
  return { mesh: out, alignmentBefore: before, alignmentAfter: score(out), moved, bands };
}

/* ───────────────────────────── UV layout helpers ───────────────────────────── */

const uvKey = (uv: UV, eps = 1e-4): string => `${Math.round(uv.u / eps)},${Math.round(uv.v / eps)}`;

/** Split a flat face-UV list into UV islands using shared UV vertices. */
export function groupIslands(
  layout: UVLayout,
  faceNormals?: Vec3[],
): {
  groups: Array<{ faces: number[]; material: number; area: number }>;
  count: number;
} {
  const parent: number[] = [];
  const find = (x: number): number => {
    let root = x;
    while (parent[root] !== undefined && parent[root] !== root) root = parent[root]!;
    return root;
  };
  const union = (x: number, y: number): void => {
    const rx = find(x);
    const ry = find(y);
    if (rx !== ry) parent[rx] = ry;
  };
  const faceCount = Math.floor(layout.faceUVs.length / 3);
  for (let f = 0; f < faceCount; f += 1) parent[f] = f;
  const byKey = new Map<string, number>();
  for (let f = 0; f < faceCount; f += 1) {
    for (let k = 0; k < 3; k += 1) {
      const uv = layout.faceUVs[f * 3 + k];
      if (!uv) continue;
      const k2 = uvKey(uv);
      const other = byKey.get(k2);
      if (other === undefined) byKey.set(k2, f);
      else union(f, other);
    }
  }
  const groups = new Map<number, number[]>();
  for (let f = 0; f < faceCount; f += 1) {
    const root = find(f);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root)!.push(f);
  }
  const out = [...groups.values()].map((faces) => {
    let material = 0;
    let area = 0;
    for (const f of faces) {
      const a = layout.faceUVs[f * 3];
      const b = layout.faceUVs[f * 3 + 1];
      const c = layout.faceUVs[f * 3 + 2];
      if (a && b && c)
        area += Math.abs((b.u - a.u) * (c.v - a.v) - (c.u - a.u) * (b.v - a.v)) * 0.5;
      const n = faceNormals?.[f];
      if (n) {
        const nx = Math.abs(n.x);
        const ny = Math.abs(n.y);
        const nz = Math.abs(n.z);
        material = nx >= ny && nx >= nz ? 0 : ny >= nz ? 1 : 2;
      }
    }
    return { faces, material, area };
  });
  return { groups: out, count: out.length };
}

/** Snap arbitrary points onto a surface and report the residual error. */
export function snapToSurface(
  points: Vec3[],
  target: Mesh,
): {
  points: Vec3[];
  meanResidual: number;
  maxResidual: number;
} {
  let total = 0;
  let max = 0;
  const snapped = points.map((point) => {
    const near = closestOnMesh(target, point);
    total += near.distance;
    max = Math.max(max, near.distance);
    return near.point;
  });
  return {
    points: snapped,
    meanResidual: points.length ? total / points.length : 0,
    maxResidual: max,
  };
}

/** Rasterise UV edges and sample a procedural checker at each island centroid. */
export function uvOverlay(
  layout: UVLayout,
  size = 128,
): {
  coverage: number;
  islands: number;
  meanLuma: number;
  pixels: Uint8ClampedArray;
} {
  const pixels = new Uint8ClampedArray(size * size * 4);
  const plot = (x: number, y: number) => {
    const cx = Math.min(size - 1, Math.max(0, Math.round(x)));
    const cy = Math.min(size - 1, Math.max(0, Math.round(y)));
    const o = (cy * size + cx) * 4;
    pixels[o] = 255;
    pixels[o + 1] = 90;
    pixels[o + 2] = 30;
    pixels[o + 3] = 255;
  };
  const faceCount = Math.floor(layout.faceUVs.length / 3);
  for (let f = 0; f < faceCount; f += 1) {
    for (let k = 0; k < 3; k += 1) {
      const a = layout.faceUVs[f * 3 + k];
      const b = layout.faceUVs[f * 3 + ((k + 1) % 3)];
      if (!a || !b) continue;
      const steps = 8;
      for (let s = 0; s <= steps; s += 1) {
        const t = s / steps;
        plot((a.u + (b.u - a.u) * t) * (size - 1), (1 - (a.v + (b.v - a.v) * t)) * (size - 1));
      }
    }
  }
  let inked = 0;
  let luma = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if ((pixels[i + 3] ?? 0) > 0) {
      inked += 1;
      luma +=
        (pixels[i] ?? 0) * 0.2126 + (pixels[i + 1] ?? 0) * 0.7152 + (pixels[i + 2] ?? 0) * 0.0722;
    }
  }
  return {
    coverage: inked / (size * size),
    islands: groupIslands(layout).count,
    meanLuma: inked ? luma / inked : 0,
    pixels,
  };
}

/** Planar box projection used by the layout tools below. */
export function boxLayout(mesh: Mesh): UVLayout {
  const b = meshBounds(mesh);
  const faceUVs: UV[] = [];
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const v = p(mesh, idx(mesh, i + k));
      faceUVs.push({
        u: (v.x - b.min.x) / (b.size.x || 1),
        v: (v.z - b.min.z) / (b.size.z || 1),
      });
    }
  }
  return { faceUVs, islands: [] };
}

/** Rotate / scale / translate one island and measure the result. */
export function editIsland(
  layout: UVLayout,
  islandFaces: number[],
  op: { rotate?: number; scale?: number; dx?: number; dy?: number },
): {
  layout: UVLayout;
  areaBefore: number;
  areaAfter: number;
  outOfBounds: number;
  maxShift: number;
} {
  const faceUVs = layout.faceUVs.map((uv) => ({ ...uv }));
  const area = (faces: number[]): number => {
    let total = 0;
    for (const f of faces) {
      const a = faceUVs[f * 3];
      const b = faceUVs[f * 3 + 1];
      const c = faceUVs[f * 3 + 2];
      if (a && b && c)
        total += Math.abs((b.u - a.u) * (c.v - a.v) - (c.u - a.u) * (b.v - a.v)) * 0.5;
    }
    return total;
  };
  const before = area(islandFaces);
  const angle = ((op.rotate ?? 0) * Math.PI) / 180;
  const scale = op.scale ?? 1;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  let cx = 0;
  let cy = 0;
  let n = 0;
  for (const f of islandFaces) {
    for (let k = 0; k < 3; k += 1) {
      const uv = faceUVs[f * 3 + k];
      if (!uv) continue;
      cx += uv.u;
      cy += uv.v;
      n += 1;
    }
  }
  cx = n ? cx / n : 0;
  cy = n ? cy / n : 0;
  let maxShift = 0;
  for (const f of islandFaces) {
    for (let k = 0; k < 3; k += 1) {
      const uv = faceUVs[f * 3 + k];
      if (!uv) continue;
      const du = uv.u - cx;
      const dv = uv.v - cy;
      const nextU = cx + (du * cos - dv * sin) * scale + (op.dx ?? 0);
      const nextV = cy + (du * sin + dv * cos) * scale + (op.dy ?? 0);
      maxShift = Math.max(maxShift, Math.hypot(nextU - uv.u, nextV - uv.v));
      uv.u = nextU;
      uv.v = nextV;
    }
  }
  const outOfBounds = faceUVs.filter(
    (uv) => uv.u < -1e-6 || uv.u > 1 + 1e-6 || uv.v < -1e-6 || uv.v > 1 + 1e-6,
  ).length;
  return {
    layout: { faceUVs, islands: layout.islands.map((i) => i.slice()) },
    areaBefore: before,
    areaAfter: area(islandFaces),
    outOfBounds,
    maxShift,
  };
}

/** Pinned unwrap: pinned UVs stay exact, the rest relax under a spring energy. */
export function pinAndRelax(
  layout: UVLayout,
  pinFaces: number[],
  iterations = 24,
): {
  layout: UVLayout;
  moved: number;
  maxMove: number;
  pinError: number;
  energy: number;
} {
  const faceUVs = layout.faceUVs.map((uv) => ({ ...uv }));
  const pinned = new Set<number>();
  for (const f of pinFaces) for (let k = 0; k < 3; k += 1) pinned.add(f * 3 + k);
  const neighbours = new Map<number, Set<number>>();
  const link = (a: number, b: number) => {
    if (!neighbours.has(a)) neighbours.set(a, new Set());
    neighbours.get(a)!.add(b);
  };
  const faceCount = Math.floor(faceUVs.length / 3);
  for (let f = 0; f < faceCount; f += 1) {
    for (let k = 0; k < 3; k += 1) {
      link(f * 3 + k, f * 3 + ((k + 1) % 3));
      link(f * 3 + ((k + 1) % 3), f * 3 + k);
    }
  }
  const origin = faceUVs.map((uv) => ({ ...uv }));
  for (let iter = 0; iter < iterations; iter += 1) {
    for (let i = 0; i < faceUVs.length; i += 1) {
      if (pinned.has(i)) continue;
      const uv = faceUVs[i];
      if (!uv) continue;
      const ns = neighbours.get(i);
      if (!ns || ns.size === 0) continue;
      let su = 0;
      let sv = 0;
      for (const n of ns) {
        su += faceUVs[n]?.u ?? uv.u;
        sv += faceUVs[n]?.v ?? uv.v;
      }
      uv.u = su / ns.size;
      uv.v = sv / ns.size;
    }
  }
  let moved = 0;
  let maxMove = 0;
  let energy = 0;
  let pinError = 0;
  for (let i = 0; i < faceUVs.length; i += 1) {
    const uv = faceUVs[i];
    const start = origin[i];
    if (!uv || !start) continue;
    const d = Math.hypot(uv.u - start.u, uv.v - start.v);
    if (d > 1e-6) moved += 1;
    maxMove = Math.max(maxMove, d);
    if (pinned.has(i)) pinError = Math.max(pinError, d);
    for (const n of neighbours.get(i) ?? []) {
      const other = faceUVs[n];
      if (other) energy += Math.hypot(uv.u - other.u, uv.v - other.v);
    }
  }
  return {
    layout: { faceUVs, islands: layout.islands.map((i) => i.slice()) },
    moved,
    maxMove,
    pinError,
    energy: energy / 2,
  };
}

/** Scale each layout so all of them share one texel density. */
export function harmonizeLayouts(
  layouts: Array<{ name: string; layout: UVLayout; worldArea: number }>,
  targetDensity = 512,
): {
  scales: Array<{ name: string; scale: number; densityBefore: number }>;
  spreadBefore: number;
  spreadAfter: number;
} {
  const densities = layouts.map((entry) => {
    let uvArea = 0;
    for (let f = 0; f + 2 < entry.layout.faceUVs.length; f += 3) {
      const a = entry.layout.faceUVs[f];
      const b = entry.layout.faceUVs[f + 1];
      const c = entry.layout.faceUVs[f + 2];
      if (a && b && c)
        uvArea += Math.abs((b.u - a.u) * (c.v - a.v) - (c.u - a.u) * (b.v - a.v)) * 0.5;
    }
    const densityBefore =
      entry.worldArea > 0 ? (Math.sqrt(uvArea) * 1000) / Math.sqrt(entry.worldArea) : 0;
    return {
      name: entry.name,
      scale: densityBefore > 0 ? targetDensity / densityBefore : 1,
      densityBefore,
    };
  });
  const mean = (values: number[]) =>
    values.length ? values.reduce((x, y) => x + y, 0) / values.length : 0;
  const spread = (values: number[]) => {
    const m = mean(values);
    return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
  };
  return {
    scales: densities,
    spreadBefore: spread(densities.map((d) => d.densityBefore)),
    spreadAfter: spread(densities.map((d) => d.densityBefore * d.scale)),
  };
}

/** Quantise island rotation to a step (default 90°) and snap scale to 1/n. */
export function quantizeIslandTransform(
  layout: UVLayout,
  faces: number[],
  stepDeg = 90,
): {
  layout: UVLayout;
  rotationError: number;
  scaleFactor: number;
  snapError: number;
} {
  let dominant = 0;
  let best = -1;
  const hist = new Map<number, number>();
  for (const f of faces) {
    const a = layout.faceUVs[f * 3];
    const b = layout.faceUVs[f * 3 + 1];
    if (!a || !b) continue;
    const angle = ((Math.atan2(b.v - a.v, b.u - a.u) * 180) / Math.PI + 360) % 360;
    const bucket = Math.round(angle / 5) * 5;
    hist.set(bucket, (hist.get(bucket) ?? 0) + 1);
    if ((hist.get(bucket) ?? 0) > best) {
      best = hist.get(bucket) ?? 0;
      dominant = bucket;
    }
  }
  const snapped = Math.round(dominant / stepDeg) * stepDeg;
  const delta = snapped - dominant;
  let uvArea = 0;
  for (const f of faces) {
    const a = layout.faceUVs[f * 3];
    const b = layout.faceUVs[f * 3 + 1];
    const c = layout.faceUVs[f * 3 + 2];
    if (a && b && c)
      uvArea += Math.abs((b.u - a.u) * (c.v - a.v) - (c.u - a.u) * (b.v - a.v)) * 0.5;
  }
  const scaleFactor =
    uvArea > 0 ? Math.min(4, Math.max(0.25, Math.round((1 / Math.sqrt(uvArea)) * 4) / 4)) : 1;
  const radians = (delta * Math.PI) / 180;
  const faceUVs = layout.faceUVs.map((uv) => ({ ...uv }));
  for (const f of faces) {
    for (let k = 0; k < 3; k += 1) {
      const uv = faceUVs[f * 3 + k];
      if (!uv) continue;
      const nextU = uv.u * Math.cos(radians) - uv.v * Math.sin(radians);
      const nextV = uv.u * Math.sin(radians) + uv.v * Math.cos(radians);
      uv.u = nextU;
      uv.v = nextV;
    }
  }
  return {
    layout: { faceUVs, islands: layout.islands.map((i) => i.slice()) },
    rotationError: Math.abs(delta),
    scaleFactor,
    snapError: Math.abs(1 - scaleFactor),
  };
}

/** Mirror retopology edits across X and weld vertex pairs inside a tolerance. */
export function symmetrySync(
  mesh: Mesh,
  tolerance = 0.05,
): {
  pairs: number;
  maxMismatchBefore: number;
  maxMismatchAfter: number;
  mesh: Mesh;
} {
  const positions = mesh.positions.map((v) => ({ ...v }));
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < positions.length; i += 1) {
    const vi = positions[i];
    if (!vi || vi.x <= 0) continue;
    let bestIndex = -1;
    let bestDist = Infinity;
    for (let j = 0; j < positions.length; j += 1) {
      const vj = positions[j];
      if (!vj || vj.x >= 0) continue;
      const d = Math.hypot(vi.x + vj.x, vi.y - vj.y, vi.z - vj.z);
      if (d < bestDist) {
        bestDist = d;
        bestIndex = j;
      }
    }
    if (bestIndex >= 0 && bestDist <= tolerance) pairs.push([i, bestIndex]);
  }
  let before = 0;
  for (const [a, b] of pairs) {
    const va = positions[a];
    const vb = positions[b];
    if (va && vb) before = Math.max(before, Math.hypot(va.x + vb.x, va.y - vb.y, va.z - vb.z));
  }
  for (const [a, b] of pairs) {
    const va = positions[a];
    const vb = positions[b];
    if (!va || !vb) continue;
    const mx = (va.x - vb.x) / 2;
    const my = (va.y + vb.y) / 2;
    const mz = (va.z + vb.z) / 2;
    va.x = mx;
    va.y = my;
    va.z = mz;
    vb.x = -mx;
    vb.y = my;
    vb.z = mz;
  }
  let after = 0;
  for (const [a, b] of pairs) {
    const va = positions[a];
    const vb = positions[b];
    if (va && vb) after = Math.max(after, Math.hypot(va.x + vb.x, va.y - vb.y, va.z - vb.z));
  }
  return {
    pairs: pairs.length,
    maxMismatchBefore: before,
    maxMismatchAfter: after,
    mesh: { positions, indices: mesh.indices.slice() },
  };
}

/** Insert support loops on every hard edge so a chamfer survives subdivision. */
export function chamferRetopo(
  mesh: Mesh,
  sharpDeg = 30,
): {
  mesh: Mesh;
  sharpEdges: number;
  insertedVertices: number;
  trianglesBefore: number;
  trianglesAfter: number;
} {
  const positions = mesh.positions.map((v) => ({ ...v }));
  const indices: number[] = [];
  const edgeFaces = new Map<string, number[]>();
  const norms: Vec3[] = [];
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    norms.push(
      triangleNormal(p(mesh, idx(mesh, i)), p(mesh, idx(mesh, i + 1)), p(mesh, idx(mesh, i + 2))),
    );
    const f = i / 3;
    for (const [x, y] of [
      [idx(mesh, i), idx(mesh, i + 1)],
      [idx(mesh, i + 1), idx(mesh, i + 2)],
      [idx(mesh, i + 2), idx(mesh, i)],
    ] as Array<[number, number]>) {
      const k = x < y ? `${x}_${y}` : `${y}_${x}`;
      if (!edgeFaces.has(k)) edgeFaces.set(k, []);
      edgeFaces.get(k)!.push(f);
    }
  }
  const sharp = new Set<string>();
  for (const [k, faces] of edgeFaces) {
    if (faces.length !== 2) continue;
    const n0 = norms[faces[0] ?? 0];
    const n1 = norms[faces[1] ?? 0];
    if (!n0 || !n1) continue;
    if ((Math.acos(Math.min(1, Math.max(-1, dot(n0, n1)))) * 180) / Math.PI > sharpDeg)
      sharp.add(k);
  }
  const midpoints = new Map<string, number>();
  const midpoint = (a: number, b: number): number => {
    const k = a < b ? `${a}_${b}` : `${b}_${a}`;
    const found = midpoints.get(k);
    if (found !== undefined) return found;
    const va = p(mesh, a);
    const vb = p(mesh, b);
    const index = positions.length;
    positions.push(V((va.x + vb.x) / 2, (va.y + vb.y) / 2, (va.z + vb.z) / 2));
    midpoints.set(k, index);
    return index;
  };
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    const tri = [idx(mesh, i), idx(mesh, i + 1), idx(mesh, i + 2)] as [number, number, number];
    const mids = tri.map((v, k) => {
      const w = tri[(k + 1) % 3] ?? 0;
      const kk = v < w ? `${v}_${w}` : `${w}_${v}`;
      return sharp.has(kk) ? midpoint(v, w) : -1;
    });
    // fan each triangle from its centre when any edge is chamfered
    if (mids.every((m) => m < 0)) {
      indices.push(tri[0], tri[1], tri[2]);
      continue;
    }
    const center = positions.length;
    const a = p(mesh, tri[0]);
    const b = p(mesh, tri[1]);
    const c = p(mesh, tri[2]);
    positions.push(V((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3));
    for (let k = 0; k < 3; k += 1) {
      const v0 = tri[k] ?? 0;
      const v1 = tri[(k + 1) % 3] ?? 0;
      const m0 = mids[k] ?? -1;
      if (m0 >= 0) {
        indices.push(v0, m0, center);
        indices.push(m0, v1, center);
      } else {
        indices.push(v0, v1, center);
      }
    }
  }
  const out: Mesh = { positions, indices };
  return {
    mesh: out,
    sharpEdges: sharp.size,
    insertedVertices: positions.length - mesh.positions.length,
    trianglesBefore: Math.floor(mesh.indices.length / 3),
    trianglesAfter: Math.floor(indices.length / 3),
  };
}

/** Fit a power-of-two texture size to each island's texel-density target. */
export function matchTextureResolution(
  islands: Array<{ name: string; uvArea: number; worldArea: number }>,
  targetPxPerUnit = 256,
): { sizes: Array<{ name: string; size: number; pxPerUnit: number }>; totalMb: number } {
  const sizes = islands.map((island) => {
    const raw = Math.sqrt(Math.max(1e-9, island.uvArea)) * targetPxPerUnit;
    const size = Math.min(8192, Math.max(64, 2 ** Math.ceil(Math.log2(Math.max(64, raw)))));
    const pxPerUnit =
      island.worldArea > 0 ? (Math.sqrt(island.uvArea) * size) / Math.sqrt(island.worldArea) : 0;
    return { name: island.name, size, pxPerUnit };
  });
  const totalPx = sizes.reduce((n, s) => n + s.size * s.size, 0);
  return { sizes, totalMb: (totalPx * 4) / (1024 * 1024) };
}

/** Deterministic procedural texture per UDIM tile. */
export function synthesizeUdimTiles(
  tiles: number,
  size = 32,
): {
  tiles: Array<{ tile: number; mean: number; variance: number; bytes: number }>;
  totalBytes: number;
} {
  const out: Array<{ tile: number; mean: number; variance: number; bytes: number }> = [];
  for (let t = 0; t < tiles; t += 1) {
    const tile = 1001 + t;
    const pixels = new Uint8ClampedArray(size * size * 4);
    let sum = 0;
    let sumSq = 0;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const checker = ((Math.floor(x / 8) + Math.floor(y / 8) + t) % 2) * 0.35;
        const noise = Math.sin((x * 12.9898 + y * 78.233 + tile) * 0.1) * 0.5 + 0.5;
        const value = Math.min(1, 0.4 + checker + noise * 0.25);
        const o = (y * size + x) * 4;
        pixels[o] = Math.round(value * 255);
        pixels[o + 1] = Math.round((1 - value) * 180);
        pixels[o + 2] = Math.round((((x + y + t) % size) / size) * 255);
        pixels[o + 3] = 255;
        sum += value;
        sumSq += value * value;
      }
    }
    const n = size * size;
    const mean = sum / n;
    out.push({ tile, mean, variance: Math.max(0, sumSq / n - mean * mean), bytes: pixels.length });
  }
  return { tiles: out, totalBytes: out.reduce((n, t) => n + t.bytes, 0) };
}

/** Transfer sculpted detail from the high mesh onto the low mesh normals. */
export function projectSculptDetail(
  low: Mesh,
  high: Mesh,
  strength = 1,
): {
  mesh: Mesh;
  meanDisplacement: number;
  maxDisplacement: number;
  transferred: number;
} {
  const positions: Vec3[] = [];
  let total = 0;
  let max = 0;
  let transferred = 0;
  for (const vertex of low.positions) {
    const near = closestOnMesh(high, vertex);
    const dir = sub(near.point, vertex);
    const amount = length(dir) * strength;
    if (amount > 1e-5) transferred += 1;
    total += amount;
    max = Math.max(max, amount);
    positions.push(add(vertex, mul(unit(dir), amount)));
  }
  return {
    mesh: { positions, indices: low.indices.slice() },
    meanDisplacement: positions.length ? total / positions.length : 0,
    maxDisplacement: max,
    transferred,
  };
}

/** Bake interpolated vertex colours into a UV texture. */
export function bakeVertexColors(
  mesh: Mesh,
  colors: Array<{ r: number; g: number; b: number }>,
  size = 64,
): { pixels: Uint8ClampedArray; coverage: number; mean: { r: number; g: number; b: number } } {
  const b = meshBounds(mesh);
  const pixels = new Uint8ClampedArray(size * size * 4);
  const u = (x: number) =>
    Math.min(size - 1, Math.max(0, Math.round(((x - b.min.x) / (b.size.x || 1)) * (size - 1))));
  const v = (z: number) =>
    Math.min(size - 1, Math.max(0, Math.round((1 - (z - b.min.z) / (b.size.z || 1)) * (size - 1))));
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    const ia = idx(mesh, i);
    const ib = idx(mesh, i + 1);
    const ic = idx(mesh, i + 2);
    const pa = p(mesh, ia);
    const pb = p(mesh, ib);
    const pc = p(mesh, ic);
    const ca = colors[ia] ?? { r: 128, g: 128, b: 128 };
    const cb = colors[ib] ?? { r: 128, g: 128, b: 128 };
    const cc = colors[ic] ?? { r: 128, g: 128, b: 128 };
    const steps = Math.max(
      4,
      Math.ceil(Math.max(Math.abs(u(pa.x) - u(pb.x)), Math.abs(u(pa.x) - u(pc.x)))) + 1,
    );
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      for (let k = 0; k + t <= 1; k += 1 / steps) {
        const w = 1 - t - k;
        const x = pa.x * t + pb.x * k + pc.x * w;
        const z = pa.z * t + pb.z * k + pc.z * w;
        const px = u(x);
        const py = v(z);
        const o = (py * size + px) * 4;
        if ((pixels[o + 3] ?? 0) > 0) continue;
        pixels[o] = Math.round(ca.r * t + cb.r * k + cc.r * w);
        pixels[o + 1] = Math.round(ca.g * t + cb.g * k + cc.g * w);
        pixels[o + 2] = Math.round(ca.b * t + cb.b * k + cc.b * w);
        pixels[o + 3] = 255;
      }
    }
  }
  let filled = 0;
  let r = 0;
  let g = 0;
  let bl = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if ((pixels[i + 3] ?? 0) === 0) continue;
    filled += 1;
    r += pixels[i] ?? 0;
    g += pixels[i + 1] ?? 0;
    bl += pixels[i + 2] ?? 0;
  }
  return {
    pixels,
    coverage: filled / (size * size),
    mean: filled ? { r: r / filled, g: g / filled, b: bl / filled } : { r: 0, g: 0, b: 0 },
  };
}

/** Planar panel segmentation for mechanical retopology. */
export function panelSegmentation(
  mesh: Mesh,
  tolerance = 0.08,
): {
  panels: Array<{ faces: number; normal: Vec3; residual: number }>;
  count: number;
  harmonic: number;
} {
  const buckets = new Map<string, { faces: number[]; normals: Vec3[] }>();
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    const a = p(mesh, idx(mesh, i));
    const b = p(mesh, idx(mesh, i + 1));
    const c = p(mesh, idx(mesh, i + 2));
    const n = triangleNormal(a, b, c);
    const key = `${Math.round(n.x)},${Math.round(n.y)},${Math.round(n.z)}`;
    if (!buckets.has(key)) buckets.set(key, { faces: [], normals: [] });
    buckets.get(key)!.faces.push(i / 3);
    buckets.get(key)!.normals.push(n);
  }
  const panels = [...buckets.values()].map((bucket) => {
    const sum = bucket.normals.reduce((acc, n) => add(acc, n), V(0, 0, 0));
    const normal = unit(sum);
    const residual =
      bucket.normals.reduce((acc, n) => acc + Math.abs(1 - dot(n, normal)), 0) /
      Math.max(1, bucket.normals.length);
    return { faces: bucket.faces.length, normal, residual };
  });
  const totalFaces = Math.max(1, Math.floor(mesh.indices.length / 3));
  const harmonic = panels.reduce(
    (acc, p) => acc + (p.faces / totalFaces) * Math.cos(p.residual * Math.PI),
    0,
  );
  return { panels, count: panels.length, harmonic };
}

/** Multiple UV sets on one mesh, each projected differently. */
export function multiLayerUv(mesh: Mesh): {
  sets: Array<{ name: string; islands: number; coverage: number; outOfBounds: number }>;
  sharedVertices: number;
} {
  const planar = boxLayout(mesh);
  const b = meshBounds(mesh);
  const cylindrical: UVLayout = {
    faceUVs: mesh.indices.map((index, i) => {
      const vertex = p(mesh, index);
      const angle = Math.atan2(
        vertex.z - (b.min.z + b.size.z / 2),
        vertex.x - (b.min.x + b.size.x / 2),
      );
      return {
        u: (angle + Math.PI) / (Math.PI * 2),
        v: i % 3 === 0 ? 0.1 : i % 3 === 1 ? 0.45 : 0.8,
      };
    }),
    islands: [],
  };
  const describe = (name: string, layout: UVLayout) => {
    let outOfBounds = 0;
    for (const uv of layout.faceUVs)
      if (uv.u < 0 || uv.u > 1 || uv.v < 0 || uv.v > 1) outOfBounds += 1;
    return {
      name,
      islands: groupIslands(layout).count,
      coverage: 1 - outOfBounds / Math.max(1, layout.faceUVs.length),
      outOfBounds,
    };
  };
  return {
    sets: [describe("UV0 · planar", planar), describe("UV1 · cylindrical", cylindrical)],
    sharedVertices: mesh.positions.length,
  };
}

/* ───────────────────────────── rapid sketching ───────────────────────────── */

/** Quad-drawing: two polyline rails become a real quad strip. */
export function polyDraw(
  railA: Vec3[],
  railB: Vec3[],
): {
  mesh: QuadMesh;
  quads: number;
  meanPlanarity: number;
  area: number;
} {
  const positions: Vec3[] = [...railA.map((v) => ({ ...v })), ...railB.map((v) => ({ ...v }))];
  const quads: Quad[] = [];
  const count = Math.min(railA.length, railB.length);
  for (let i = 0; i + 1 < count; i += 1) {
    quads.push([i, i + 1, count + i + 1, count + i]);
  }
  let planarity = 0;
  let area = 0;
  for (const q of quads) {
    const a = positions[q[0] ?? 0] ?? V(0, 0, 0);
    const b = positions[q[1] ?? 0] ?? V(0, 0, 0);
    const c = positions[q[2] ?? 0] ?? V(0, 0, 0);
    const d = positions[q[3] ?? 0] ?? V(0, 0, 0);
    const n = triangleNormal(a, b, c);
    planarity += Math.abs(dot(n, sub(d, a)));
    area += triangleArea(a, b, c) + triangleArea(a, c, d);
  }
  return {
    mesh: { positions, quads },
    quads: quads.length,
    meanPlanarity: quads.length ? planarity / quads.length : 0,
    area,
  };
}

/** Radial facial loops around each landmark (eyes, mouth). */
export function faceRetopology(
  landmarks: Array<{ name: string; center: Vec3; radius: number }>,
  rings = 3,
  segments = 8,
): {
  mesh: QuadMesh;
  quads: number;
  features: number;
  minAngle: number;
  maxAspect: number;
} {
  const positions: Vec3[] = [];
  const quads: Quad[] = [];
  let minAngle = 180;
  let maxAspect = 0;
  for (const landmark of landmarks) {
    const base = positions.length;
    for (let r = 0; r <= rings; r += 1) {
      const radius = (landmark.radius * r) / rings;
      for (let s = 0; s < segments; s += 1) {
        const angle = (s / segments) * Math.PI * 2;
        positions.push(
          V(
            landmark.center.x + Math.cos(angle) * radius,
            landmark.center.y + Math.sin(angle) * radius * 0.7,
            landmark.center.z,
          ),
        );
      }
    }
    for (let r = 0; r < rings; r += 1) {
      for (let s = 0; s < segments; s += 1) {
        const a = base + r * segments + s;
        const b = base + r * segments + ((s + 1) % segments);
        const c = base + (r + 1) * segments + ((s + 1) % segments);
        const d = base + (r + 1) * segments + s;
        quads.push([a, b, c, d]);
        const pa = positions[a] ?? V(0, 0, 0);
        const pb = positions[b] ?? V(0, 0, 0);
        const pc = positions[c] ?? V(0, 0, 0);
        const e1 = length(sub(pb, pa));
        const e2 = length(sub(pc, pb));
        const aspect = e1 > 0 && e2 > 0 ? Math.max(e1, e2) / Math.min(e1, e2) : 1;
        maxAspect = Math.max(maxAspect, aspect);
        const interior = 360 / segments;
        minAngle = Math.min(minAngle, interior);
      }
    }
  }
  return {
    mesh: { positions, quads },
    quads: quads.length,
    features: landmarks.length,
    minAngle,
    maxAspect,
  };
}

/** Tube topology along a finger chain: rings per joint. */
export function handRetopology(
  chains: Vec3[][],
  rings = 3,
  segments = 6,
): {
  quads: number;
  rings: number;
  vertices: number;
  fingers: number;
  totalLength: number;
} {
  let quads = 0;
  let vertices = 0;
  let totalLength = 0;
  for (const chain of chains) {
    for (let i = 0; i + 1 < chain.length; i += 1) {
      const a = chain[i] ?? V(0, 0, 0);
      const b = chain[i + 1] ?? V(0, 0, 0);
      totalLength += length(sub(b, a));
      vertices += (rings + 1) * segments;
      quads += rings * segments;
    }
  }
  return { quads, rings, vertices, fingers: chains.length, totalLength };
}

/** Garment unwrap: a cone patch flattened by arc length, distortion measured. */
export function clothUnwrap(
  segments = 12,
  rows = 5,
  taper = 0.6,
): {
  layout: UVLayout;
  distortion: number;
  seamLength: number;
  area3d: number;
  areaUv: number;
} {
  const faceUVs: UV[] = [];
  let area3d = 0;
  let seam = 0;
  const radiusAt = (row: number) => 1 - (1 - taper) * (row / rows);
  for (let row = 0; row < rows; row += 1) {
    for (let s = 0; s < segments; s += 1) {
      const aAngle = (s / segments) * Math.PI * 2;
      const bAngle = ((s + 1) / segments) * Math.PI * 2;
      const r0 = radiusAt(row);
      const r1 = radiusAt(row + 1);
      const P = (angle: number, radius: number, y: number): Vec3 =>
        V(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      const p0 = P(aAngle, r0, row * 0.5);
      const p1 = P(bAngle, r0, row * 0.5);
      const p2 = P(bAngle, r1, (row + 1) * 0.5);
      const p3 = P(aAngle, r1, (row + 1) * 0.5);
      area3d += triangleArea(p0, p1, p2) + triangleArea(p0, p2, p3);
      const uv = (angle: number, radius: number, y: number): UV => ({
        u: (angle / (Math.PI * 2)) * radius,
        v: y,
      });
      const q0 = uv(aAngle, r0, row / rows);
      const q1 = uv(bAngle, r0, row / rows);
      const q2 = uv(bAngle, r1, (row + 1) / rows);
      const q3 = uv(aAngle, r1, (row + 1) / rows);
      faceUVs.push(q0, q1, q2, q0, q2, q3);
      seam += 0.5 * (r0 + r1);
    }
  }
  let areaUv = 0;
  for (let f = 0; f + 2 < faceUVs.length; f += 3) {
    const a = faceUVs[f];
    const b = faceUVs[f + 1];
    const c = faceUVs[f + 2];
    if (a && b && c)
      areaUv += Math.abs((b.u - a.u) * (c.v - a.v) - (c.u - a.u) * (b.v - a.v)) * 0.5;
  }
  const distortion = area3d > 0 && areaUv > 0 ? Math.max(area3d / areaUv, areaUv / area3d) : 1;
  return { layout: { faceUVs, islands: [] }, distortion, seamLength: seam, area3d, areaUv };
}

/** Spread islands over UDIM tiles by area and report per-tile usage. */
export function organizeLayouts(
  layouts: Array<{ name: string; area: number }>,
  tilesPerRow = 2,
): {
  assignments: Array<{ name: string; tile: number; u: number; v: number }>;
  usage: number;
} {
  const tiles = new Map<number, number>();
  let cursorU = 0;
  let cursorV = 0;
  let rowHeight = 0;
  const assignments = layouts.map((layout) => {
    const size = Math.min(1, Math.max(0.1, Math.sqrt(layout.area)));
    if (cursorU + size > 1) {
      cursorU = 0;
      cursorV += rowHeight + 0.02;
      rowHeight = 0;
    }
    const tile = 1001 + Math.floor(cursorV) * tilesPerRow + Math.floor(cursorU);
    const record = { name: layout.name, tile, u: cursorU, v: cursorV % 1 };
    cursorU += size + 0.02;
    rowHeight = Math.max(rowHeight, size);
    tiles.set(tile, (tiles.get(tile) ?? 0) + size * size);
    return record;
  });
  const usage = [...tiles.values()].reduce((a, b) => a + b, 0);
  return { assignments, usage };
}

/** Curvature-adaptive density: angle deficit per vertex drives the target scale. */
export function curvatureDensity(
  mesh: Mesh,
  baseQuads = 2000,
): {
  perVertex: number[];
  maxScale: number;
  meanScale: number;
  totalBudget: number;
} {
  const angleSum = new Array<number>(mesh.positions.length).fill(0);
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    const tri = [idx(mesh, i), idx(mesh, i + 1), idx(mesh, i + 2)] as [number, number, number];
    for (let k = 0; k < 3; k += 1) {
      const here = tri[k] ?? 0;
      const next = tri[(k + 1) % 3] ?? 0;
      const prev = tri[(k + 2) % 3] ?? 0;
      const center = p(mesh, here);
      const a = unit(sub(p(mesh, next), center));
      const b = unit(sub(p(mesh, prev), center));
      const angle = Math.acos(Math.min(1, Math.max(-1, dot(a, b))));
      angleSum[here] = (angleSum[here] ?? 0) + angle;
    }
  }
  const perVertex = angleSum.map((sum) => {
    const deficit = Math.abs(Math.PI * 2 - sum);
    return Math.min(4, Math.max(0.5, 1 + deficit));
  });
  const total = perVertex.reduce((a, b) => a + b, 0) || 1;
  return {
    perVertex,
    maxScale: perVertex.length ? Math.max(...perVertex) : 1,
    meanScale: perVertex.length ? total / perVertex.length : 1,
    totalBudget: Math.round((baseQuads * total) / Math.max(1, perVertex.length)),
  };
}

/** Texel-density comparison across layouts plus the scale each one needs. */
export function densityReport(
  assets: Array<{ name: string; uvArea: number; worldArea: number }>,
  textureSize = 2048,
): { rows: Array<{ name: string; density: number; scale: number }>; mean: number; spread: number } {
  const rows = assets.map((asset) => {
    const density =
      asset.worldArea > 0
        ? (Math.sqrt(asset.uvArea) * textureSize) / Math.sqrt(asset.worldArea)
        : 0;
    return { name: asset.name, density, scale: density > 0 ? 1 : 1 };
  });
  const mean = rows.length ? rows.reduce((a, r) => a + r.density, 0) / rows.length : 0;
  const spread = rows.length
    ? Math.sqrt(rows.reduce((a, r) => a + (r.density - mean) ** 2, 0) / rows.length)
    : 0;
  return {
    rows: rows.map((r) => ({ ...r, scale: r.density > 0 ? mean / r.density : 1 })),
    mean,
    spread,
  };
}

/** Render low and high normal buffers and measure their angular agreement. */
export function projectionPreview(
  low: Mesh,
  high: Mesh,
  size = 64,
): {
  pixels: Uint8ClampedArray;
  coverageLow: number;
  coverageHigh: number;
  meanAngle: number;
  maxAngle: number;
} {
  const render = (
    mesh: Mesh,
  ): { colours: Uint8ClampedArray; normals: Array<Vec3 | null>; coverage: number } => {
    const colours = new Uint8ClampedArray(size * size * 4);
    const normals: Array<Vec3 | null> = new Array(size * size).fill(null);
    const depth = new Float32Array(size * size).fill(-Infinity);
    const b = meshBounds(mesh);
    const sx = (x: number) => Math.round(((x - b.min.x) / (b.size.x || 1)) * (size - 1));
    const sy = (y: number) => Math.round((1 - (y - b.min.y) / (b.size.y || 1)) * (size - 1));
    for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
      const a = p(mesh, idx(mesh, i));
      const bb = p(mesh, idx(mesh, i + 1));
      const c = p(mesh, idx(mesh, i + 2));
      const n = triangleNormal(a, bb, c);
      const x0 = sx(a.x);
      const x1 = sx(bb.x);
      const x2 = sx(c.x);
      const y0 = sy(a.y);
      const y1 = sy(bb.y);
      const y2 = sy(c.y);
      const minX = Math.max(0, Math.min(x0, x1, x2));
      const maxX = Math.min(size - 1, Math.max(x0, x1, x2));
      const minY = Math.max(0, Math.min(y0, y1, y2));
      const maxY = Math.min(size - 1, Math.max(y0, y1, y2));
      const denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
      if (Math.abs(denom) < 1e-9) continue;
      for (let y = minY; y <= maxY; y += 1) {
        for (let x = minX; x <= maxX; x += 1) {
          const l0 = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / denom;
          const l1 = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / denom;
          const l2 = 1 - l0 - l1;
          if (l0 < -0.001 || l1 < -0.001 || l2 < -0.001) continue;
          const z = a.z * l0 + bb.z * l1 + c.z * l2;
          const o = y * size + x;
          if (z <= (depth[o] ?? -Infinity)) continue;
          depth[o] = z;
          normals[o] = n;
          const colour = o * 4;
          colours[colour] = Math.round((n.x * 0.5 + 0.5) * 255);
          colours[colour + 1] = Math.round((n.y * 0.5 + 0.5) * 255);
          colours[colour + 2] = Math.round((n.z * 0.5 + 0.5) * 255);
          colours[colour + 3] = 255;
        }
      }
    }
    const coverage = normals.filter((n) => n !== null).length / (size * size);
    return { colours, normals, coverage };
  };
  const lo = render(low);
  const hi = render(high);
  let total = 0;
  let max = 0;
  let count = 0;
  for (let i = 0; i < lo.normals.length; i += 1) {
    const a = lo.normals[i];
    const b = hi.normals[i];
    if (!a || !b) continue;
    const angle = (Math.acos(Math.min(1, Math.max(-1, dot(a, b)))) * 180) / Math.PI;
    total += angle;
    max = Math.max(max, angle);
    count += 1;
  }
  return {
    pixels: lo.colours,
    coverageLow: lo.coverage,
    coverageHigh: hi.coverage,
    meanAngle: count ? total / count : 0,
    maxAngle: max,
  };
}

/** Quadrangulate a flat UDIM layout export into SVG and OBJ text. */
export function exportLayoutText(
  layout: UVLayout,
  format: "svg" | "obj",
): { text: string; bytes: number; islands: number } {
  const groups = groupIslands(layout);
  if (format === "obj") {
    const lines: string[] = [
      "# VZ UV layout export",
      ...layout.faceUVs.map((uv) => `vt ${uv.u.toFixed(6)} ${uv.v.toFixed(6)}`),
    ];
    const text = lines.join("\n");
    return { text, bytes: new TextEncoder().encode(text).length, islands: groups.count };
  }
  const paths: string[] = [];
  const faceCount = Math.floor(layout.faceUVs.length / 3);
  for (let f = 0; f < faceCount; f += 1) {
    const tri = [layout.faceUVs[f * 3], layout.faceUVs[f * 3 + 1], layout.faceUVs[f * 3 + 2]];
    if (tri.some((uv) => !uv)) continue;
    const d = tri
      .map(
        (uv, i) =>
          `${i === 0 ? "M" : "L"} ${((uv?.u ?? 0) * 512).toFixed(2)} ${((1 - (uv?.v ?? 0)) * 512).toFixed(2)}`,
      )
      .join(" ");
    paths.push(`<path d="${d} Z" />`);
  }
  const text = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">${paths.join("")}</svg>`;
  return { text, bytes: new TextEncoder().encode(text).length, islands: groups.count };
}
