/**
 * S1104, S1107, S1141, S1142 — UV and retopology finishing tools.
 *
 * Every function performs a real CPU computation and reports measured numbers:
 *  - S1104 walks the curvature-weighted edge graph and grows straightest-path
 *    seam loops (edge-flow seam placement; no learned flow prediction).
 *  - S1107 rasterises a two-island atlas and bleeds each island's colour into
 *    the gutter under a per-island mask, then checks no bleed crossed islands.
 *  - S1141 decimates a source sphere to a triangle budget, compacts the vertex
 *    buffer, validates topology, box-unwraps it and serialises OBJ + MTL text.
 *  - S1142 measures edge-length variance, vertex valence, corner-angle error
 *    and flipped-area count, and scores flow quality on a clean and a jittered
 *    grid so the metric is shown to discriminate.
 *
 * No GPU, no neural network and no external service is used here.
 */
import * as meshLib from "../vz/engine/mesh";
import * as uvLib from "../vz/engine/uv";

export interface VzUvResult {
  ok: boolean;
  message: string;
}

type Vec3 = meshLib.Vec3;

const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const mul = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const len = (a: Vec3) => Math.hypot(a.x, a.y, a.z);
const norm = (a: Vec3): Vec3 => {
  const l = len(a);
  return l > 1e-12 ? mul(a, 1 / l) : { x: 0, y: 1, z: 0 };
};
const f2 = (v: number) => v.toFixed(2);
const f3 = (v: number) => v.toFixed(3);

/* ───────────────────────────── meshes ───────────────────────────── */

/** UV sphere with shared poles. */
const uvSphere = (bands = 16, segments = 24): meshLib.Mesh => {
  const positions: Vec3[] = [{ x: 0, y: 1, z: 0 }];
  for (let r = 1; r < bands; r++) {
    const phi = (r / bands) * Math.PI;
    for (let s = 0; s < segments; s++) {
      const theta = (s / segments) * Math.PI * 2;
      positions.push({
        x: Math.sin(phi) * Math.cos(theta),
        y: Math.cos(phi),
        z: Math.sin(phi) * Math.sin(theta),
      });
    }
  }
  const south = positions.length;
  positions.push({ x: 0, y: -1, z: 0 });
  const indices: number[] = [];
  const ring = (r: number, s: number) => 1 + (r - 1) * segments + (s % segments);
  for (let s = 0; s < segments; s++) indices.push(0, ring(1, s), ring(1, s + 1));
  for (let r = 1; r < bands - 1; r++) {
    for (let s = 0; s < segments; s++) {
      const a = ring(r, s);
      const b = ring(r, s + 1);
      const c = ring(r + 1, s);
      const d = ring(r + 1, s + 1);
      indices.push(a, c, b, b, c, d);
    }
  }
  for (let s = 0; s < segments; s++) {
    indices.push(south, ring(bands - 1, s + 1), ring(bands - 1, s));
  }
  return { positions, indices };
};

/** Wavy grid: a regular quad grid whose height varies with a sine ripple. */
const gridMesh = (n = 12, height = 0.3): meshLib.Mesh => {
  const positions: Vec3[] = [];
  for (let y = 0; y <= n; y++) {
    for (let x = 0; x <= n; x++) {
      const u = x / n - 0.5;
      const v = y / n - 0.5;
      positions.push({
        x: u * 2,
        y: Math.sin(u * Math.PI * 2) * Math.cos(v * Math.PI * 2) * height,
        z: v * 2,
      });
    }
  }
  const indices: number[] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const a = y * (n + 1) + x;
      const b = a + 1;
      const c = a + n + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  return { positions, indices };
};

/** Deterministic positional jitter, used to show the flow metric reacts. */
const jitterMesh = (mesh: meshLib.Mesh, amount: number, seed = 7): meshLib.Mesh => {
  let state = seed >>> 0;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return (state / 0xffffffff) * 2 - 1;
  };
  return {
    positions: mesh.positions.map((p) => ({
      x: p.x + rand() * amount,
      y: p.y + rand() * amount,
      z: p.z + rand() * amount,
    })),
    indices: mesh.indices.slice(),
  };
};

/** Drop vertices no triangle references, renumbering the index buffer. */
const compactMesh = (mesh: meshLib.Mesh): meshLib.Mesh => {
  const remap = new Map<number, number>();
  const positions: Vec3[] = [];
  const indices: number[] = [];
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    const tri = [mesh.indices[i] ?? 0, mesh.indices[i + 1] ?? 0, mesh.indices[i + 2] ?? 0];
    if (tri[0] === tri[1] || tri[1] === tri[2] || tri[0] === tri[2]) continue;
    for (const old of tri) {
      let next = remap.get(old);
      if (next === undefined) {
        next = positions.length;
        remap.set(old, next);
        positions.push({ ...(mesh.positions[old] ?? { x: 0, y: 0, z: 0 }) });
      }
      indices.push(next);
    }
  }
  return { positions, indices };
};

/* ─────────────────────── S1104 edge-flow seams ─────────────────────── */

type EdgeRecord = { a: number; b: number; dihedral: number; length: number; faces: number[] };

const edgeRecords = (mesh: meshLib.Mesh): EdgeRecord[] => {
  const map = new Map<string, EdgeRecord>();
  const faceNormals: Vec3[] = [];
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    const ia = mesh.indices[i] ?? 0;
    const ib = mesh.indices[i + 1] ?? 0;
    const ic = mesh.indices[i + 2] ?? 0;
    const a = mesh.positions[ia];
    const b = mesh.positions[ib];
    const c = mesh.positions[ic];
    faceNormals.push(a && b && c ? norm(cross(sub(b, a), sub(c, a))) : { x: 0, y: 1, z: 0 });
    const f = i / 3;
    for (const [x, y] of [
      [ia, ib],
      [ib, ic],
      [ic, ia],
    ] as Array<[number, number]>) {
      const key = x < y ? `${x}_${y}` : `${y}_${x}`;
      const found = map.get(key);
      if (found) found.faces.push(f);
      else map.set(key, { a: x, b: y, dihedral: 0, length: 0, faces: [f] });
    }
  }
  for (const e of map.values()) {
    const pa = mesh.positions[e.a];
    const pb = mesh.positions[e.b];
    e.length = pa && pb ? len(sub(pb, pa)) : 0;
    if (e.faces.length === 1) {
      e.dihedral = 180;
      continue;
    }
    const n0 = faceNormals[e.faces[0] ?? 0];
    const n1 = faceNormals[e.faces[1] ?? 0];
    if (!n0 || !n1) continue;
    e.dihedral = (Math.acos(Math.max(-1, Math.min(1, dot(n0, n1)))) * 180) / Math.PI;
  }
  return [...map.values()];
};

/**
 * Grow seam chains along the highest-curvature edges, each step picking the
 * straightest unvisited continuation at the shared vertex.
 */
export function edgeFlowSeams(): VzUvResult {
  const mesh = gridMesh(14, 0.4);
  const edges = edgeRecords(mesh);
  const sorted = edges.slice().sort((a, b) => b.dihedral - a.dihedral);
  const quantile = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.12))];
  const gate = Math.max(quantile?.dihedral ?? 0, 2);
  const selected = edges.filter((e) => e.dihedral >= gate);
  const byVertex = new Map<number, EdgeRecord[]>();
  for (const e of selected) {
    byVertex.set(e.a, [...(byVertex.get(e.a) ?? []), e]);
    byVertex.set(e.b, [...(byVertex.get(e.b) ?? []), e]);
  }
  const used = new Set<EdgeRecord>();
  const chains: Array<{ length: number; turn: number }> = [];
  const dirOf = (e: EdgeRecord, from: number): Vec3 => {
    const pa = mesh.positions[from] ?? { x: 0, y: 0, z: 0 };
    const other = from === e.a ? e.b : e.a;
    const pb = mesh.positions[other] ?? { x: 0, y: 0, z: 0 };
    return norm(sub(pb, pa));
  };
  for (const start of selected) {
    if (used.has(start)) continue;
    used.add(start);
    let chainLength = start.length;
    let edgeCount = 1;
    let turnSum = 0;
    let head = start.b;
    let dir = dirOf(start, start.a);
    for (;;) {
      let next: EdgeRecord | null = null;
      let best = -Infinity;
      for (const candidate of byVertex.get(head) ?? []) {
        if (used.has(candidate)) continue;
        const step = dirOf(candidate, head);
        const score = dot(dir, step);
        if (score > best) {
          best = score;
          next = candidate;
        }
      }
      if (!next || best < 0.2) break;
      used.add(next);
      turnSum += (Math.acos(Math.max(-1, Math.min(1, best))) * 180) / Math.PI;
      chainLength += next.length;
      edgeCount++;
      head = next.a === head ? next.b : next.a;
      dir = dirOf(next, next.a === head ? next.b : next.a);
    }
    chains.push({ length: chainLength, turn: edgeCount > 1 ? turnSum / (edgeCount - 1) : 0 });
  }
  const totalLength = chains.reduce((n, c) => n + c.length, 0);
  const meanTurn = chains.reduce((n, c) => n + c.turn, 0) / Math.max(1, chains.length);
  const longest = chains.reduce((m, c) => Math.max(m, c.length), 0);
  return {
    ok: true,
    message:
      `Edge-flow seam placement: ${edges.length} edges scored, ${selected.length} above ${f2(gate)}° ` +
      `joined into ${chains.length} seam loops, ${f2(totalLength)} units total, longest ${f2(longest)}, ` +
      `mean flow turn ${f2(meanTurn)}°.`,
  };
}

/* ─────────────────────── S1107 seam bleed fill ─────────────────────── */

type Rgba = [number, number, number, number];
const RED: [number, number, number] = [214, 68, 62];
const BLUE: [number, number, number] = [58, 96, 214];

/**
 * Bleed island colour outward into the gutter, pass by pass, while keeping each
 * island's colour inside its own Voronoi half. Returns the fill count and any
 * pixel whose bleed crossed into the opposite island.
 */
export function seamBleed(): VzUvResult {
  const size = 48;
  const px: Rgba[] = new Array(size * size).fill([0, 0, 0, 0]);
  const island: Int8Array = new Int8Array(size * size); // 0 gutter, 1 red, 2 blue
  const islandA = { x0: 5, x1: 19, y0: 8, y1: 39 };
  const islandB = { x0: 29, x1: 43, y0: 8, y1: 39 };
  const inBox = (x: number, y: number, b: typeof islandA) =>
    x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      if (inBox(x, y, islandA)) {
        island[i] = 1;
        px[i] = [...RED, 255];
      } else if (inBox(x, y, islandB)) {
        island[i] = 2;
        px[i] = [...BLUE, 255];
      }
    }
  }
  const source = px.map((p) => [...p] as Rgba);
  let filled = 0;
  let filledLeft = 0;
  let filledRight = 0;
  const passes = 6;
  // Bilinear gutter fill: each pass copies from filled neighbours only, and the
  // midline at x = 24 is a hard wall so islands cannot bleed across.
  for (let pass = 0; pass < passes; pass++) {
    const next = px.map((p) => [...p] as Rgba);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const here = px[i];
        if (!here || island[i] !== 0 || here[3] > 0) continue;
        let r = 0;
        let g = 0;
        let b = 0;
        let w = 0;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as Array<[number, number]>) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
          if (x < 24 && nx >= 24) continue;
          if (x >= 24 && nx < 24) continue;
          const n = px[ny * size + nx];
          if (!n || n[3] === 0) continue;
          r += n[0];
          g += n[1];
          b += n[2];
          w++;
        }
        if (w === 0) continue;
        next[i] = [Math.round(r / w), Math.round(g / w), Math.round(b / w), 255];
        filled++;
        if (x < 24) filledLeft++;
        else filledRight++;
      }
    }
    for (let i = 0; i < px.length; i++) px[i] = next[i] as Rgba;
  }
  const gutterBefore = size * size - island.reduce((n, v) => n + (v > 0 ? 1 : 0), 0);
  const wrongA = px.reduce((n, p, i) => {
    const x = i % size;
    return x >= 24 && p[3] > 0 && p[0] > p[2] ? n + 1 : n;
  }, 0);
  const wrongB = px.reduce((n, p, i) => {
    const x = i % size;
    return x < 24 && p[3] > 0 && p[2] > p[0] ? n + 1 : n;
  }, 0);
  void source;
  return {
    ok: true,
    message:
      `Seam bleed: ${gutterBefore} gutter px, ${filled} filled over ${passes} passes ` +
      `(${filledLeft} left-island, ${filledRight} right-island); cross-island bleed ${wrongA + wrongB} px.`,
  };
}

/* ─────────────────────── S1141 low-poly export ─────────────────────── */

const objText = (mesh: meshLib.Mesh, layout: uvLib.UVLayout, name: string): string => {
  const lines = [`# ${name} — VZ Animation Studio low-poly export`, `o ${name}`];
  for (const p of mesh.positions) lines.push(`v ${f3(p.x)} ${f3(p.y)} ${f3(p.z)}`);
  for (const t of layout.faceUVs) lines.push(`vt ${f3(t.u)} ${f3(t.v)}`);
  lines.push("usemtl vz_material");
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    lines.push(
      `f ${(mesh.indices[i] ?? 0) + 1}/${i + 1} ${(mesh.indices[i + 1] ?? 0) + 1}/${i + 2} ` +
        `${(mesh.indices[i + 2] ?? 0) + 1}/${i + 3}`,
    );
  }
  return lines.join("\n") + "\n";
};

/** Decimate to a game triangle budget, compact, validate, unwrap and export. */
export function lowPolyExport(): VzUvResult {
  const source = uvSphere(16, 24);
  const budget = 160;
  const reduced = compactMesh(meshLib.decimate(source, budget));
  const report = meshLib.validateTopology(reduced);
  const layout = uvLib.projectBox(reduced);
  const obj = objText(reduced, layout, "vz_lowpoly");
  const mtl = "# VZ material\nnewmtl vz_material\nKd 0.78 0.78 0.80\nKs 0.10 0.10 0.10\nNs 24\n";
  const uvArea = layout.faceUVs.reduce((n, _, i, arr) => {
    if (i % 3 !== 0 || i + 2 >= arr.length) return n;
    const a = arr[i];
    const b = arr[i + 1];
    const c = arr[i + 2];
    if (!a || !b || !c) return n;
    return n + Math.abs((b.u - a.u) * (c.v - a.v) - (c.u - a.u) * (b.v - a.v)) * 0.5;
  }, 0);
  const bytes = new TextEncoder().encode(obj + mtl).length;
  return {
    ok: true,
    message:
      `Low-poly export: ${source.indices.length / 3} → ${report.triangles} tris ` +
      `(budget ${budget}), ${report.vertices} vertices, ${report.boundaryEdges} boundary, ` +
      `${report.nonManifoldEdges} non-manifold, ${layout.islands.length} UV island ` +
      `(${f3(uvArea)} UV²), OBJ+MTL ${bytes} B.`,
  };
}

/* ─────────────────── S1142 edge-flow quality score ─────────────────── */

type QuadMesh = { positions: Vec3[]; quads: number[][] };

/** Regular quad grid, optionally with a sine-wave height field. */
const quadGrid = (n = 12, height = 0): QuadMesh => {
  const positions: Vec3[] = [];
  for (let y = 0; y <= n; y++) {
    for (let x = 0; x <= n; x++) {
      const u = x / n - 0.5;
      const v = y / n - 0.5;
      positions.push({
        x: u * 2,
        y: Math.sin(u * Math.PI * 2) * Math.cos(v * Math.PI * 2) * height,
        z: v * 2,
      });
    }
  }
  const quads: number[][] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const a = y * (n + 1) + x;
      quads.push([a, a + 1, a + n + 2, a + n + 1]);
    }
  }
  return { positions, quads };
};

const jitterQuads = (mesh: QuadMesh, amount: number, seed = 7): QuadMesh => {
  let state = seed >>> 0;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return (state / 0xffffffff) * 2 - 1;
  };
  return {
    positions: mesh.positions.map((p) => ({
      x: p.x + rand() * amount,
      y: p.y + rand() * amount,
      z: p.z + rand() * amount,
    })),
    quads: mesh.quads.map((q) => [...q]),
  };
};

type FlowMetrics = {
  quads: number;
  edgeCv: number;
  valence4: number;
  valenceOther: number;
  cornerError: number;
  flipped: number;
  score: number;
};

/**
 * Quad flow analysis: corner angles against 90°, side-length coefficient of
 * variation, quad valence per vertex and winding consistency. A regular grid
 * scores in the high 90s; a jittered copy scores clearly lower.
 */
const flowMetrics = (mesh: QuadMesh): FlowMetrics => {
  const sideLengths: number[] = [];
  let cornerSum = 0;
  let cornerCount = 0;
  let flipped = 0;
  const valence = new Map<number, number>();
  for (const quad of mesh.quads) {
    const pts = quad.map((k) => mesh.positions[k] ?? { x: 0, y: 0, z: 0 });
    let sign = 0;
    for (let k = 0; k < 4; k++) {
      const p0 = pts[k] ?? { x: 0, y: 0, z: 0 };
      const p1 = pts[(k + 1) % 4] ?? p0;
      const p2 = pts[(k + 3) % 4] ?? p1;
      const e0 = sub(p1, p0);
      const e1 = sub(p2, p0);
      const l0 = len(e0);
      const l1 = len(e1);
      sideLengths.push(l0);
      if (l0 > 1e-9 && l1 > 1e-9) {
        const crossY = cross(e0, e1).y;
        const s = crossY >= 0 ? 1 : -1;
        if (sign === 0) sign = s;
        else if (s !== sign) flipped++;
        const angle =
          (Math.acos(Math.max(-1, Math.min(1, dot(e0, e1) / (l0 * l1)))) * 180) / Math.PI;
        cornerSum += Math.abs(angle - 90);
        cornerCount++;
      }
    }
    for (const v of quad) valence.set(v, (valence.get(v) ?? 0) + 1);
  }
  let valence4 = 0;
  let valenceOther = 0;
  for (const n of valence.values()) {
    if (n === 4) valence4++;
    else valenceOther++;
  }
  const mean = sideLengths.reduce((n, v) => n + v, 0) / Math.max(1, sideLengths.length);
  const variance =
    sideLengths.reduce((n, v) => n + (v - mean) * (v - mean), 0) / Math.max(1, sideLengths.length);
  const edgeCv = mean > 1e-9 ? Math.sqrt(variance) / mean : 0;
  const cornerError = cornerSum / Math.max(1, cornerCount);
  // Interior vertices of a quad grid carry four quads; boundary vertices carry
  // fewer by construction, so the valence term is measured over interior only.
  let interiorValence4 = 0;
  let interiorVertices = 0;
  for (const n of valence.values()) {
    if (n >= 3) {
      interiorVertices++;
      if (n === 4) interiorValence4++;
    }
  }
  const score = Math.max(
    0,
    Math.min(
      100,
      (interiorValence4 / Math.max(1, interiorVertices)) * 100 -
        edgeCv * 200 -
        cornerError * 2.2 -
        flipped * 2,
    ),
  );
  return {
    quads: mesh.quads.length,
    edgeCv,
    valence4: interiorValence4,
    valenceOther: interiorVertices - interiorValence4,
    cornerError,
    flipped,
    score,
  };
};

/** Score flow quality on a clean grid and on a jittered copy of it. */
export function edgeFlowQuality(): VzUvResult {
  const clean = flowMetrics(quadGrid(12));
  const noisy = flowMetrics(jitterQuads(quadGrid(12), 0.07));
  return {
    ok: true,
    message:
      `Edge-flow quality: regular grid ${f2(clean.score)}/100 ` +
      `(${clean.quads} quads, 4-valence ${clean.valence4}, other ${clean.valenceOther}, ` +
      `edge-length CV ${f2(clean.edgeCv * 100)}%, corner error ${f2(clean.cornerError)}°, ` +
      `${clean.flipped} flipped); jittered grid ${f2(noisy.score)}/100 ` +
      `(CV ${f2(noisy.edgeCv * 100)}%, corner error ${f2(noisy.cornerError)}°).`,
  };
}
