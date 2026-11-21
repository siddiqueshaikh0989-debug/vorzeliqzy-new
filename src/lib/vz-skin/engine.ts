/**
 * Group D — the mesh deformer and vertex-weight subsystem.
 *
 * Before this module the studio stored 2D rig bones and 3D meshes but nothing
 * joined them: weights were per rig joint and no mesh vertex moved when a bone
 * was posed. This engine is that missing layer:
 *
 *  - a bind pose + per-vertex bone weights stored on the mesh (`SkinBinding`),
 *  - linear blend skinning evaluated from the live rig pose (rotation deltas and
 *    volume-preserving bone-length squash around each bind pivot),
 *  - weight operations (paint, smooth, normalise, mirror, prune, limit, balance,
 *    flip correction) on the real vertex table,
 *  - mesh editing (component selection, region inset, BSP boolean, planar
 *    reference projection) and a procedural skeleton mesh built from real bones.
 *
 * Everything is pure CPU maths on the project. Skinning never rewrites the bind
 * geometry: `object.positions` stays the rest mesh and the viewport draws the
 * evaluated positions, so posing the rig twice cannot accumulate drift.
 */
import type {
  AnimProject,
  CharacterRigState,
  FaceControls,
  RigBone,
} from "../animation-studio/types";
import {
  model3dScene,
  newObject,
  type Model3DObject,
  type Model3DScene,
  type SkinBinding,
  type VertexInfluence,
} from "../animation-studio/model3d";
import type { Vec3 } from "../vz/engine/mesh";

export const SKIN_EPSILON = 1e-6;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round = (n: number, digits = 3) => Number(n.toFixed(digits));
const rad = (deg: number) => (deg * Math.PI) / 180;

export interface BoneWorld {
  x: number;
  y: number;
  rotation: number;
}

/** Accumulated rest transform of every bone (local x/y rotated by its parents). */
export function boneWorldRest(rig: CharacterRigState): Map<string, BoneWorld> {
  const byId = new Map(rig.bones.map((bone) => [bone.id, bone]));
  const out = new Map<string, BoneWorld>();
  const resolve = (id: string, depth = 0): BoneWorld => {
    const cached = out.get(id);
    if (cached) return cached;
    const bone = byId.get(id);
    const parent =
      bone?.parentId && byId.has(bone.parentId) && depth < 64
        ? resolve(bone.parentId, depth + 1)
        : { x: 0, y: 0, rotation: 0 };
    const a = rad(bone?.rotation ?? 0) + rad(parent.rotation);
    const world: BoneWorld = {
      x: parent.x + Math.cos(rad(parent.rotation)) * (bone?.x ?? 0) - Math.sin(rad(parent.rotation)) * (bone?.y ?? 0),
      y: parent.y + Math.sin(rad(parent.rotation)) * (bone?.x ?? 0) + Math.cos(rad(parent.rotation)) * (bone?.y ?? 0),
      rotation: (a * 180) / Math.PI,
    };
    out.set(id, world);
    return world;
  };
  for (const bone of rig.bones) resolve(bone.id);
  return out;
}

export interface SkinTarget {
  scene: Model3DScene;
  object: Model3DObject;
}

/** The project's mesh, by name when given, else the first unlocked object. */
export function pickObject(project: AnimProject, name?: string): Model3DObject | null {
  const scene = model3dScene(project as never);
  const wanted = (name ?? "").trim().toLowerCase();
  const object = wanted
    ? (scene.objects.find((entry) => entry.name.toLowerCase() === wanted) ??
      scene.objects.find((entry) => entry.name.toLowerCase().includes(wanted)))
    : scene.objects.find((entry) => !entry.locked);
  return object ?? null;
}

export function rigOfCharacter(
  project: AnimProject,
  characterId?: string,
): { characterId: string; name: string; rig: CharacterRigState } | null {
  const characters = project.characters ?? [];
  const wanted = characterId
    ? characters.find((entry) => entry.id === characterId || entry.name === characterId)
    : characters.find((entry) => (entry.rig?.bones.length ?? 0) > 0) ?? characters[0];
  if (!wanted?.rig || wanted.rig.bones.length === 0) return null;
  return { characterId: wanted.id, name: wanted.name, rig: wanted.rig };
}

/* ── geometry helpers ─────────────────────────────────────────────────── */

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

const length = (v: Vec3) => Math.hypot(v.x, v.y, v.z);

/** Distance from a point to a bone segment in 3D (bones are planar at z = 0). */
export function distanceToBone(point: Vec3, bone: RigBone, head: BoneWorld): number {
  const a = rad(head.rotation);
  const tail = {
    x: head.x + Math.cos(a) * bone.length,
    y: head.y + Math.sin(a) * bone.length,
    z: 0,
  };
  const abx = tail.x - head.x;
  const aby = tail.y - head.y;
  const abz = 0;
  const apx = point.x - head.x;
  const apy = point.y - head.y;
  const apz = point.z;
  const denom = abx * abx + aby * aby + abz * abz;
  const t = denom > SKIN_EPSILON ? clamp((apx * abx + apy * aby + apz * abz) / denom, 0, 1) : 0;
  return Math.hypot(apx - abx * t, apy - aby * t, apz - abz * t);
}

/** Bone whose rest segment is closest to the mesh centre (sensible brush default). */
export function nearestBone(object: Model3DObject, rig: CharacterRigState): RigBone | null {
  if (rig.bones.length === 0) return null;
  const centre = object.positions.reduce(
    (acc, point) => ({ x: acc.x + point.x / object.positions.length, y: acc.y + point.y / object.positions.length, z: acc.z + point.z / object.positions.length }),
    { x: 0, y: 0, z: 0 },
  );
  const world = boneWorldRest(rig);
  let best: RigBone | null = null;
  let bestDistance = Infinity;
  for (const bone of rig.bones) {
    const head = world.get(bone.id);
    if (!head) continue;
    const distance = distanceToBone(centre, bone, head);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = bone;
    }
  }
  return best;
}

export function meshDiagonal(positions: Vec3[]): number {
  if (positions.length === 0) return 1;
  const xs = positions.map((p) => p.x);
  const ys = positions.map((p) => p.y);
  const zs = positions.map((p) => p.z);
  return Math.hypot(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
    Math.max(...zs) - Math.min(...zs),
  );
}

function uniqueBoneIds(rig: CharacterRigState): string[] {
  return rig.bones.map((bone) => bone.id).filter((id, index, all) => all.indexOf(id) === index);
}

/* ── binding ──────────────────────────────────────────────────────────── */

export interface BindOptions {
  /** Influences per vertex kept after pruning (1–8). */
  maxInfluences?: number | undefined;
  /** Vertices farther than this are bound to their nearest bone anyway. */
  radius?: number | undefined;
  /** Falloff sharpness; 2 is inverse-square. */
  falloff?: number | undefined;
}

export interface BindReport {
  object: string;
  characterId: string;
  vertices: number;
  weighted: number;
  bones: number;
  influences: number;
  meanInfluences: number;
  maxInfluences: number;
  radius: number;
}

/**
 * Distance-based automatic weighting against every bone's rest segment.
 *
 * This is a real vertex table, not a joint proxy: every entry names a bone and a
 * normalised weight, and only the strongest `maxInfluences` survive.
 */
export function autoWeights(
  object: Model3DObject,
  rig: CharacterRigState,
  options: BindOptions = {},
): { influences: VertexInfluence[][]; bones: string[] } {
  const maxInfluences = clamp(Math.round(options.maxInfluences ?? 4), 1, 8);
  const radius = Math.max(0.05, options.radius ?? meshDiagonal(object.positions) * 0.35);
  const falloff = clamp(options.falloff ?? 2, 0.5, 6);
  const world = boneWorldRest(rig);
  const bones = rig.bones.filter((bone) => world.has(bone.id));
  const influences: VertexInfluence[][] = [];

  for (const point of object.positions) {
    const scored = bones
      .map((bone) => {
        const distance = distanceToBone(point, bone, world.get(bone.id)!);
        const inside = distance <= radius;
        const weight = 1 / (distance ** falloff + 1e-4);
        return { boneId: bone.id, weight, distance, inside };
      })
      .sort((a, b) => b.weight - a.weight || a.boneId.localeCompare(b.boneId));
    const inside = scored.filter((entry) => entry.inside).slice(0, maxInfluences);
    const keep = inside.length > 0 ? inside : scored.slice(0, 1);
    const total = keep.reduce((sum, entry) => sum + entry.weight, 0);
    influences.push(
      total > SKIN_EPSILON
        ? keep.map((entry) => ({ boneId: entry.boneId, weight: round(entry.weight / total, 6) }))
        : [],
    );
  }
  return { influences, bones: uniqueBoneIds(rig) };
}

export function bindMesh(
  object: Model3DObject,
  rig: CharacterRigState,
  characterId: string,
  options: BindOptions = {},
): BindReport {
  const { influences, bones } = autoWeights(object, rig, options);
  const world = boneWorldRest(rig);
  const bindWorld: SkinBinding["bindWorld"] = {};
  const bindLengths: SkinBinding["bindLengths"] = {};
  for (const bone of rig.bones) {
    const head = world.get(bone.id);
    if (!head) continue;
    bindWorld[bone.id] = { x: round(head.x, 6), y: round(head.y, 6), rotation: round(head.rotation, 6) };
    bindLengths[bone.id] = round(Math.max(0, bone.length), 6);
  }
  object.skin = {
    characterId,
    boneIds: bones,
    influences,
    bindPositions: object.positions.map((point) => ({ ...point })),
    bindWorld,
    bindLengths,
  };
  const counts = influences.map((entry) => entry.length);
  const weighted = counts.filter((count) => count > 0).length;
  return {
    object: object.name,
    characterId,
    vertices: object.positions.length,
    weighted,
    bones: bones.length,
    influences: counts.reduce((sum, count) => sum + count, 0),
    meanInfluences: counts.length ? counts.reduce((sum, count) => sum + count, 0) / counts.length : 0,
    maxInfluences: counts.length ? Math.max(...counts) : 0,
    radius: Math.max(0.05, options.radius ?? meshDiagonal(object.positions) * 0.35),
  };
}

/** Binds the mesh the first time; an existing binding for the same rig is kept. */
export function ensureBound(
  object: Model3DObject,
  rig: CharacterRigState,
  characterId: string,
  options: BindOptions = {},
): BindReport {
  if (
    object.skin &&
    object.skin.characterId === characterId &&
    object.skin.bindPositions.length === object.positions.length
  ) {
    const counts = object.skin.influences.map((entry) => entry.length);
    return {
      object: object.name,
      characterId,
      vertices: object.skin.bindPositions.length,
      weighted: counts.filter((count) => count > 0).length,
      bones: object.skin.boneIds.length,
      influences: counts.reduce((sum, count) => sum + count, 0),
      meanInfluences: counts.length ? counts.reduce((sum, count) => sum + count, 0) / counts.length : 0,
      maxInfluences: counts.length ? Math.max(...counts) : 0,
      radius: 0,
    };
  }
  return bindMesh(object, rig, characterId, options);
}

/* ── skinning ─────────────────────────────────────────────────────────── */

export interface SkinReport {
  object: string;
  vertices: number;
  weighted: number;
  moved: number;
  maxDisplacement: number;
  meanDisplacement: number;
  maxStretch: number;
  maxCompression: number;
}

/** Linear blend skinning of the bind geometry against the live rig pose. */
export function skinPositions(object: Model3DObject, rig: CharacterRigState): Vec3[] {
  const skin = object.skin;
  if (!skin) return object.positions.map((point) => ({ ...point }));
  const world = boneWorldRest(rig);
  const byId = new Map(rig.bones.map((bone) => [bone.id, bone]));
  const out: Vec3[] = [];
  for (let index = 0; index < skin.bindPositions.length; index += 1) {
    const bindPoint = skin.bindPositions[index]!;
    const influences = skin.influences[index] ?? [];
    let px = 0;
    let py = 0;
    let pz = 0;
    let total = 0;
    for (const influence of influences) {
      const bone = byId.get(influence.boneId);
      const bind = skin.bindWorld[influence.boneId];
      const current = world.get(influence.boneId);
      if (!bone || !bind || !current) continue;
      const delta = rad(current.rotation - bind.rotation);
      let lx = bindPoint.x - bind.x;
      let ly = bindPoint.y - bind.y;
      let lz = bindPoint.z;
      const bindLength = skin.bindLengths[influence.boneId] ?? 0;
      const ratio = bindLength > SKIN_EPSILON ? bone.length / bindLength : 1;
      if (Math.abs(ratio - 1) > SKIN_EPSILON) {
        const axis = rad(bind.rotation);
        const along = lx * Math.cos(axis) + ly * Math.sin(axis);
        const across = -lx * Math.sin(axis) + ly * Math.cos(axis);
        const axial = along * ratio;
        const lateral = across / Math.sqrt(Math.max(SKIN_EPSILON, ratio));
        lx = axial * Math.cos(axis) - lateral * Math.sin(axis);
        ly = axial * Math.sin(axis) + lateral * Math.cos(axis);
        lz *= 1 / Math.sqrt(Math.max(SKIN_EPSILON, ratio));
      }
      const rx = lx * Math.cos(delta) - ly * Math.sin(delta);
      const ry = lx * Math.sin(delta) + ly * Math.cos(delta);
      px += influence.weight * (current.x + rx);
      py += influence.weight * (current.y + ry);
      pz += influence.weight * lz;
      total += influence.weight;
    }
    out.push(
      total > SKIN_EPSILON
        ? { x: px / total, y: py / total, z: pz / total }
        : { ...bindPoint },
    );
  }
  return out;
}

/** Measured deformation report: displacement and edge strain of the posed mesh. */
export function skinReport(object: Model3DObject, rig: CharacterRigState): SkinReport {
  const skin = object.skin;
  const posed = skinPositions(object, rig);
  const bind = skin?.bindPositions ?? object.positions;
  let moved = 0;
  let max = 0;
  let total = 0;
  for (let index = 0; index < bind.length; index += 1) {
    const distance = length(sub(posed[index]!, bind[index]!));
    if (distance > 1e-9) moved += 1;
    max = Math.max(max, distance);
    total += distance;
  }
  let maxStretch = 0;
  let maxCompression = 0;
  for (let i = 0; i + 2 < object.indices.length; i += 3) {
    const tri = [object.indices[i]!, object.indices[i + 1]!, object.indices[i + 2]!];
    for (let k = 0; k < 3; k += 1) {
      const a = tri[k]!;
      const b = tri[(k + 1) % 3]!;
      const before = length(sub(bind[a]!, bind[b]!));
      const after = length(sub(posed[a]!, posed[b]!));
      if (before < 1e-9) continue;
      const strain = after / before - 1;
      if (strain > 0) maxStretch = Math.max(maxStretch, strain);
      else maxCompression = Math.max(maxCompression, -strain);
    }
  }
  return {
    object: object.name,
    vertices: bind.length,
    weighted: object.skin ? object.skin.influences.filter((entry) => entry.length > 0).length : 0,
    moved,
    maxDisplacement: max,
    meanDisplacement: bind.length ? total / bind.length : 0,
    maxStretch,
    maxCompression,
  };
}

/* ── weight operations ────────────────────────────────────────────────── */

export interface PaintBrush {
  boneId?: string | undefined;
  x: number;
  y: number;
  z: number;
  radius: number;
  strength: number;
}

const nearestVertex = (positions: Vec3[], point: { x: number; y: number; z: number }) => {
  let best = 0;
  let bestDistance = Infinity;
  for (let index = 0; index < positions.length; index += 1) {
    const candidate = positions[index]!;
    const distance = Math.hypot(candidate.x - point.x, candidate.y - point.y, candidate.z - point.z);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  }
  return best;
};

/** Vertex index at a rig-space point, or the nearest vertex when off-surface. */
export function vertexNear(object: Model3DObject, point: { x: number; y: number; z: number }): number {
  return nearestVertex(object.positions, point);
}

function normaliseVertex(entry: VertexInfluence[]): VertexInfluence[] {
  const total = entry.reduce((sum, influence) => sum + influence.weight, 0);
  if (total <= SKIN_EPSILON) return [];
  return entry
    .map((influence) => ({ boneId: influence.boneId, weight: round(influence.weight / total, 6) }))
    .filter((influence) => influence.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.boneId.localeCompare(b.boneId));
}

/** Adds (or subtracts) weight inside a spherical brush, then renormalises. */
export function paintWeight(
  object: Model3DObject,
  brush: PaintBrush,
  mode: "add" | "subtract" = "add",
  boneId?: string,
): { painted: number; bone: string } {
  if (!object.skin) return { painted: 0, bone: "" };
  const target = boneId ?? brush.boneId ?? object.skin.boneIds[object.skin.boneIds.length - 1] ?? "";
  if (!target) return { painted: 0, bone: "" };
  let painted = 0;
  for (let index = 0; index < object.skin.bindPositions.length; index += 1) {
    const point = object.skin.bindPositions[index]!;
    const distance = Math.hypot(point.x - brush.x, point.y - brush.y, point.z - brush.z);
    if (distance > brush.radius) continue;
    const falloff = 1 - distance / Math.max(brush.radius, SKIN_EPSILON);
    const amount = clamp(brush.strength, 0, 1) * falloff;
    const entry = object.skin.influences[index] ?? [];
    const found = entry.find((influence) => influence.boneId === target);
    if (mode === "add") {
      if (found) found.weight = Math.min(1, found.weight + amount);
      else entry.push({ boneId: target, weight: Math.min(1, amount) });
    } else if (found) {
      found.weight = Math.max(0, found.weight - amount);
    }
    object.skin.influences[index] = normaliseVertex(entry);
    painted += 1;
  }
  return { painted, bone: target };
}

/**
 * Sets one vertex's influence to an absolute weight and rescales the remaining
 * influences into the leftover share. Absolute writes make a second apply land
 * on the same row instead of compounding.
 */
export function setInfluence(
  object: Model3DObject,
  vertex: number,
  boneId: string,
  weight: number,
): VertexInfluence[] {
  if (!object.skin) return [];
  const clamped = clamp(weight, 0, 1);
  const entry = object.skin.influences[vertex] ?? [];
  const others = entry.filter((influence) => influence.boneId !== boneId);
  const sum = others.reduce((total, influence) => total + influence.weight, 0);
  const scaled =
    sum > SKIN_EPSILON
      ? others.map((influence) => ({
          boneId: influence.boneId,
          weight: round((influence.weight / sum) * (1 - clamped), 6),
        }))
      : [];
  object.skin.influences[vertex] =
    clamped > SKIN_EPSILON
      ? normaliseVertex([...scaled, { boneId, weight: clamped }])
      : normaliseVertex(scaled);
  return object.skin.influences[vertex]!;
}

/** Laplacian weight smoothing over the mesh's real edge graph. */
export function smoothWeights(
  object: Model3DObject,
  iterations = 2,
  factor = 0.5,
): number {
  if (!object.skin) return 0;
  const neighbours: number[][] = object.positions.map(() => []);
  for (let i = 0; i + 2 < object.indices.length; i += 3) {
    const tri = [object.indices[i]!, object.indices[i + 1]!, object.indices[i + 2]!];
    for (let k = 0; k < 3; k += 1) {
      const a = tri[k]!;
      const b = tri[(k + 1) % 3]!;
      if (!neighbours[a]!.includes(b)) neighbours[a]!.push(b);
      if (!neighbours[b]!.includes(a)) neighbours[b]!.push(a);
    }
  }
  const passes = clamp(Math.round(iterations), 1, 12);
  const blend = clamp(factor, 0, 1);
  let changed = 0;
  for (let pass = 0; pass < passes; pass += 1) {
    const next: VertexInfluence[][] = object.skin.influences.map((entry) =>
      entry.map((influence) => ({ ...influence })),
    );
    for (let index = 0; index < next.length; index += 1) {
      const around = neighbours[index]!;
      if (around.length === 0) continue;
      const accum = new Map<string, number>();
      for (const neighbour of around) {
        for (const influence of object.skin.influences[neighbour] ?? []) {
          accum.set(influence.boneId, (accum.get(influence.boneId) ?? 0) + influence.weight);
        }
      }
      const own = new Map(object.skin.influences[index]!.map((influence) => [influence.boneId, influence.weight]));
      for (const [boneId, sum] of accum) {
        const average = sum / around.length;
        const current = own.get(boneId) ?? 0;
        own.set(boneId, current * (1 - blend) + average * blend);
      }
      next[index] = normaliseVertex([...own].map(([boneId, weight]) => ({ boneId, weight })));
    }
    object.skin.influences = next;
    changed += 1;
  }
  return changed;
}

/** Forces every weighted vertex to sum to exactly 1. */
export function normalizeWeights(object: Model3DObject): number {
  if (!object.skin) return 0;
  let changed = 0;
  object.skin.influences = object.skin.influences.map((entry) => {
    const normalised = normaliseVertex(entry);
    if (normalised.length !== entry.length || normalised.some((item, i) => item.weight !== entry[i]?.weight)) changed += 1;
    return normalised;
  });
  return changed;
}

/** Keeps the strongest N influences per vertex and renormalises. */
export function limitInfluences(object: Model3DObject, max = 4): number {
  if (!object.skin) return 0;
  const limit = clamp(Math.round(max), 1, 8);
  let changed = 0;
  object.skin.influences = object.skin.influences.map((entry) => {
    if (entry.length <= limit) return entry;
    changed += 1;
    const kept = [...entry].sort((a, b) => b.weight - a.weight).slice(0, limit);
    return normaliseVertex(kept);
  });
  return changed;
}

/** Drops influences below a threshold (then renormalises). */
export function pruneWeights(object: Model3DObject, threshold = 0.02): number {
  if (!object.skin) return 0;
  let changed = 0;
  object.skin.influences = object.skin.influences.map((entry) => {
    const kept = entry.filter((influence) => influence.weight >= threshold);
    if (kept.length === entry.length) return entry;
    changed += 1;
    return normaliseVertex(kept);
  });
  return changed;
}

const mirrorName = (name: string) => {
  if (/(^|[._-])l($|[._-])/i.test(name) || /left/i.test(name)) {
    return name.replace(/(^|[._-])l($|[._-])/i, (m, a: string, b: string) => `${a}R${b}`).replace(/left/gi, "right");
  }
  if (/(^|[._-])r($|[._-])/i.test(name) || /right/i.test(name)) {
    return name.replace(/(^|[._-])r($|[._-])/i, (m, a: string, b: string) => `${a}L${b}`).replace(/right/gi, "left");
  }
  return name;
};

/** Mirrors weights across X: each vertex takes the influence table of its mirror. */
export function mirrorWeights(object: Model3DObject, rig: CharacterRigState): number {
  if (!object.skin) return 0;
  const bones = new Map(rig.bones.map((bone) => [bone.id, bone]));
  const bounds = object.positions.reduce(
    (acc, point) => ({ min: Math.min(acc.min, point.x), max: Math.max(acc.max, point.x) }),
    { min: Infinity, max: -Infinity },
  );
  const axis = Number.isFinite(bounds.min) ? (bounds.min + bounds.max) / 2 : 0;
  const mirrors = object.positions.map((point) => nearestVertex(object.positions, { x: 2 * axis - point.x, y: point.y, z: point.z }));
  let changed = 0;
  object.skin.influences = object.skin.influences.map((entry, index) => {
    const other = object.skin!.influences[mirrors[index]!] ?? entry;
    const next = normaliseVertex(
      other.map((influence) => {
        const bone = bones.get(influence.boneId);
        const wanted = mirrorName(bone?.name ?? influence.boneId);
        const match = rig.bones.find((candidate) => candidate.name === wanted || candidate.id === wanted);
        return { boneId: match?.id ?? influence.boneId, weight: influence.weight };
      }),
    );
    if (JSON.stringify(next) !== JSON.stringify(entry)) changed += 1;
    return next;
  });
  return changed;
}

/** Rescales each bone's column so its largest weight is 1, then renormalises. */
export function balanceColumns(object: Model3DObject, rig: CharacterRigState): number {
  if (!object.skin) return 0;
  const columns = new Map<string, number>();
  for (const entry of object.skin.influences) {
    for (const influence of entry) columns.set(influence.boneId, Math.max(columns.get(influence.boneId) ?? 0, influence.weight));
  }
  const active = [...columns.values()].filter((value) => value > SKIN_EPSILON);
  if (active.length === 0) return 0;
  const target = active.reduce((sum, value) => sum + value, 0) / active.length;
  let changed = 0;
  object.skin.influences = object.skin.influences.map((entry) => {
    const next = normaliseVertex(
      entry.map((influence) => {
        const max = columns.get(influence.boneId) ?? 0;
        return { boneId: influence.boneId, weight: max > SKIN_EPSILON ? influence.weight * (target / max) : influence.weight };
      }),
    );
    if (JSON.stringify(next) !== JSON.stringify(entry)) changed += 1;
    return next;
  });
  void rig;
  return changed;
}

/**
 * Joint flip correction: under the current pose, a vertex whose dominant bone
 * pushes it to the opposite side of its second influence is moved onto the
 * neighbouring bone column, which removes the characteristic folded triangles.
 */
export function correctFlips(object: Model3DObject, rig: CharacterRigState): number {
  if (!object.skin) return 0;
  const world = boneWorldRest(rig);
  const posed = skinPositions(object, rig);
  const bind = object.skin.bindPositions;
  let fixed = 0;
  object.skin.influences = object.skin.influences.map((entry, index) => {
    if (entry.length < 2) return entry;
    const [first, second] = entry;
    if (!first || !second) return entry;
    const a = world.get(first.boneId);
    const b = world.get(second.boneId);
    if (!a || !b) return entry;
    const axisX = b.x - a.x;
    const axisY = b.y - a.y;
    const axisLength = Math.hypot(axisX, axisY) || 1;
    const side = (point: Vec3) => ((point.x - a.x) * axisX + (point.y - a.y) * axisY) / axisLength;
    const before = side(bind[index]!);
    const after = side(posed[index]!);
    if (Math.abs(before) > 1e-6 && Math.sign(before) !== Math.sign(after)) {
      const next = normaliseVertex([second, { ...first, weight: second.weight * 0.25 }]);
      fixed += 1;
      return next;
    }
    return entry;
  });
  return fixed;
}

export interface HeatmapReport {
  object: string;
  vertices: number;
  unweighted: number;
  maxInfluences: number;
  meanWeight: number;
  colored: number;
}

/** Writes per-vertex influence colours (red = 4+ bones, blue = 1, grey = 0). */
export function weightHeatmap(object: Model3DObject): HeatmapReport {
  if (!object.skin) {
    return { object: object.name, vertices: object.positions.length, unweighted: object.positions.length, maxInfluences: 0, meanWeight: 0, colored: 0 };
  }
  let unweighted = 0;
  let maxInfluences = 0;
  let total = 0;
  const colors: Vec3[] = object.skin.influences.map((entry) => {
    const count = entry.length;
    if (count === 0) {
      unweighted += 1;
      return { x: 0.55, y: 0.55, z: 0.6 };
    }
    maxInfluences = Math.max(maxInfluences, count);
    total += entry.reduce((sum, influence) => sum + influence.weight, 0);
    const t = clamp((count - 1) / 3, 0, 1);
    return { x: 0.2 + 0.75 * t, y: 0.45 - 0.2 * t, z: 0.95 - 0.8 * t };
  });
  object.colors = colors;
  return {
    object: object.name,
    vertices: colors.length,
    unweighted,
    maxInfluences,
    meanWeight: colors.length - unweighted > 0 ? total / (colors.length - unweighted) : 0,
    colored: colors.length,
  };
}

/* ── deformation rows ─────────────────────────────────────────────────── */

/** Volume-preserving muscle bulge around a bone segment on the bind geometry. */
export function muscleDeform(
  object: Model3DObject,
  rig: CharacterRigState,
  boneId: string | undefined,
  amount: number,
  radius: number,
): { object: string; bone: string; affected: number; maxDisplacement: number; volumeBefore: number; volumeAfter: number } {
  const world = boneWorldRest(rig);
  const bone = boneId
    ? rig.bones.find((entry) => entry.id === boneId || entry.name === boneId)
    : nearestBone(object, rig);
  if (!bone) throw new Error("This rig has no bone to bulge.");
  const head = world.get(bone.id);
  if (!head) throw new Error(`Bone “${bone.name}” has no rest transform.`);
  const a = rad(head.rotation);
  const dir = { x: Math.cos(a), y: Math.sin(a) };
  const before = object.positions.map((point) => ({ ...point }));
  const squeeze = clamp(amount / 100, -0.9, 0.9);
  let affected = 0;
  let maxDisplacement = 0;
  object.positions = before.map((point) => {
    const distance = distanceToBone(point, bone, head);
    if (distance > radius) return point;
    const falloff = 1 - distance / Math.max(radius, SKIN_EPSILON);
    const along = (point.x - head.x) * dir.x + (point.y - head.y) * dir.y;
    const across = -(point.x - head.x) * dir.y + (point.y - head.y) * dir.x;
    // Squash along the bone and bulge across it so the local volume is preserved.
    const axial = along * (1 - squeeze * 0.5 * falloff);
    const lateral = across * (1 + squeeze * falloff);
    const next = {
      x: head.x + axial * dir.x - lateral * dir.y,
      y: head.y + axial * dir.y + lateral * dir.x,
      z: point.z * (1 + squeeze * falloff * 0.5),
    };
    const moved = length(sub(next, point));
    if (moved > 1e-9) affected += 1;
    maxDisplacement = Math.max(maxDisplacement, moved);
    return next;
  });
  if (object.skin) {
    if (object.skin.bindPositions.length === object.positions.length) object.skin.bindPositions = object.positions.map((p) => ({ ...p }));
    else bindMesh(object, rig, object.skin.characterId);
  }
  return {
    object: object.name,
    bone: bone.name,
    affected,
    maxDisplacement,
    volumeBefore: meshVolume(before, object.indices),
    volumeAfter: meshVolume(object.positions, object.indices),
  };
}

/** Jaw/brow/cheek displacement driven by the stored face controls. */
export function faceDeform(
  object: Model3DObject,
  rig: CharacterRigState,
  face: FaceControls,
  radius?: number,
): { object: string; affected: number; maxDisplacement: number; channels: string[]; bones: string[] } {
  const world = boneWorldRest(rig);
  const headBone =
    rig.bones.find((bone) => /head|face|skull/i.test(bone.name)) ??
    rig.bones.find((bone) => /jaw|chin/i.test(bone.name)) ??
    rig.bones[rig.bones.length - 1];
  if (!headBone || !world.get(headBone.id)) throw new Error("This rig has no head bone to drive facial deformation.");
  const head = world.get(headBone.id)!;
  const reach = radius ?? Math.max(0.2, (headBone.length || 1) * 1.4);
  const jaw = (face.jaw - 50) / 50;
  const browL = (face.browL - 50) / 50;
  const browR = (face.browR - 50) / 50;
  const open = (face.mouthOpen - 50) / 50;
  const channels: string[] = [];
  if (Math.abs(jaw) > 0 || Math.abs(open) > 0) channels.push("jaw");
  if (Math.abs(browL) > 0 || Math.abs(browR) > 0) channels.push("brow");
  const bones = rig.bones.filter((bone) => /brow|eye|jaw|chin|cheek/i.test(bone.name)).map((bone) => bone.name);
  const before = object.positions.map((point) => ({ ...point }));
  let affected = 0;
  let maxDisplacement = 0;
  object.positions = before.map((point) => {
    const distance = Math.hypot(point.x - head.x, point.y - head.y, point.z);
    if (distance > reach) return point;
    const falloff = 1 - distance / Math.max(reach, SKIN_EPSILON);
    const side = point.x >= head.x ? browR : browL;
    const dy = (jaw * 0.22 + open * 0.12) * falloff * Math.max(0.3, headBone.length || 1);
    const dx = side * 0.06 * falloff * Math.max(0.3, headBone.length || 1);
    const next = { x: point.x + dx, y: point.y + dy, z: point.z };
    const moved = length(sub(next, point));
    if (moved > 1e-9) affected += 1;
    maxDisplacement = Math.max(maxDisplacement, moved);
    return next;
  });
  if (object.skin && object.skin.bindPositions.length === object.positions.length) {
    object.skin.bindPositions = object.positions.map((point) => ({ ...point }));
  }
  return { object: object.name, affected, maxDisplacement, channels, bones };
}

export function meshVolumeSigned(positions: Vec3[], indices: number[]): number {
  let volume = 0;
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const a = positions[indices[i]!];
    const b = positions[indices[i + 1]!];
    const c = positions[indices[i + 2]!];
    if (!a || !b || !c) continue;
    volume += (a.x * (b.y * c.z - b.z * c.y) - a.y * (b.x * c.z - b.z * c.x) + a.z * (b.x * c.y - b.y * c.x)) / 6;
  }
  return volume;
}

export function meshVolume(positions: Vec3[], indices: number[]): number {
  let volume = 0;
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const a = positions[indices[i]!];
    const b = positions[indices[i + 1]!];
    const c = positions[indices[i + 2]!];
    if (!a || !b || !c) continue;
    volume += (a.x * (b.y * c.z - b.z * c.y) - a.y * (b.x * c.z - b.z * c.x) + a.z * (b.x * c.y - b.y * c.x)) / 6;
  }
  return Math.abs(volume);
}

/* ── rig editing used by the finger/toe/face rows ─────────────────────── */

export interface BoneSpec {
  name: string;
  parentId?: string | null;
  x: number;
  y: number;
  rotation?: number;
  length?: number;
}

/** Adds real bones to the rig (skipping names that already exist). */
export function addBones(rig: CharacterRigState, specs: BoneSpec[]): RigBone[] {
  const added: RigBone[] = [];
  for (const spec of specs) {
    if (rig.bones.some((bone) => bone.name === spec.name)) continue;
    const existing = new Set(rig.bones.map((bone) => bone.id));
    let index = rig.bones.length + 1;
    let id = `bone_${spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
    while (existing.has(id)) id = `bone_${spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${index++}`;
    const parentId = spec.parentId ?? rig.bones[rig.bones.length - 1]?.id ?? null;
    const bone: RigBone = {
      id,
      name: spec.name,
      parentId,
      x: round(spec.x, 3),
      y: round(spec.y, 3),
      rotation: round(spec.rotation ?? 0, 3),
      length: round(spec.length ?? 0.4, 3),
    };
    rig.bones.push(bone);
    added.push(bone);
  }
  return added;
}

/** Two phalanx bones per finger plus a thumb, parented to the hand/arm. */
export function addFingerBones(rig: CharacterRigState, side: "L" | "R" = "L"): RigBone[] {
  const hand =
    rig.bones.find((bone) => new RegExp(`hand[._-]?${side}`, "i").test(bone.name)) ??
    rig.bones.find((bone) => new RegExp(`arm[._-]?${side}`, "i").test(bone.name)) ??
    rig.bones[rig.bones.length - 1];
  const world = boneWorldRest(rig);
  const head = hand ? world.get(hand.id) : undefined;
  const baseX = head?.x ?? 0;
  const baseY = head?.y ?? 0;
  const specs: BoneSpec[] = [];
  for (let finger = 0; finger < 4; finger += 1) {
    const name = `finger${finger + 1}.${side}`;
    specs.push({ name, parentId: hand?.id ?? null, x: baseX + finger * 0.12, y: baseY, length: 0.18 });
    specs.push({ name: `${name}.tip`, x: 0, y: 0.18, length: 0.14 });
  }
  const created = addBones(rig, specs);
  // Second phalanges parent to their own finger bone (ids are assigned above).
  for (const bone of created) {
    if (bone.name.endsWith(".tip")) {
      const parent = rig.bones.find((candidate) => candidate.name === bone.name.replace(/\.tip$/, ""));
      if (parent) bone.parentId = parent.id;
    }
  }
  return created;
}

export function addToeBones(rig: CharacterRigState, side: "L" | "R" = "L"): RigBone[] {
  const foot =
    rig.bones.find((bone) => new RegExp(`foot[._-]?${side}`, "i").test(bone.name)) ??
    rig.bones.find((bone) => new RegExp(`leg[._-]?${side}`, "i").test(bone.name)) ??
    rig.bones[rig.bones.length - 1];
  const world = boneWorldRest(rig);
  const head = foot ? world.get(foot.id) : undefined;
  const baseX = head?.x ?? 0;
  const baseY = head?.y ?? 0;
  const specs: BoneSpec[] = [
    { name: `toe.${side}`, parentId: foot?.id ?? null, x: baseX, y: baseY + 0.05, length: 0.2 },
  ];
  const base = addBones(rig, specs)[0];
  if (base) {
    addBones(
      rig,
      Array.from({ length: 3 }, (_, index) => ({
        name: `toe${index + 1}.${side}`,
        parentId: base.id,
        x: 0,
        y: 0.2 + index * 0.04,
        length: 0.14,
      })),
    );
  }
  return rig.bones.filter((bone) => bone.name === `toe.${side}` || bone.name.startsWith(`toe`) && bone.name.endsWith(`.${side}`));
}

/** Jaw, brow, cheek and eye bones for the facial rows. */
export function addFaceBones(rig: CharacterRigState): RigBone[] {
  const head = rig.bones.find((bone) => /head|skull/i.test(bone.name)) ?? rig.bones[rig.bones.length - 1];
  const world = boneWorldRest(rig);
  const origin = head ? world.get(head.id) : undefined;
  const bx = origin?.x ?? 0;
  const by = origin?.y ?? 0;
  return addBones(rig, [
    { name: "jaw", parentId: head?.id ?? null, x: bx, y: by - 0.12, length: 0.22 },
    { name: "brow.L", parentId: head?.id ?? null, x: bx - 0.1, y: by + 0.14, length: 0.12 },
    { name: "brow.R", parentId: head?.id ?? null, x: bx + 0.1, y: by + 0.14, length: 0.12 },
    { name: "cheek.L", parentId: head?.id ?? null, x: bx - 0.09, y: by - 0.02, length: 0.1 },
    { name: "cheek.R", parentId: head?.id ?? null, x: bx + 0.09, y: by - 0.02, length: 0.1 },
    { name: "eye.L", parentId: head?.id ?? null, x: bx - 0.05, y: by + 0.08, length: 0.06 },
    { name: "eye.R", parentId: head?.id ?? null, x: bx + 0.05, y: by + 0.08, length: 0.06 },
  ]);
}

/* ── mesh editing ─────────────────────────────────────────────────────── */

export interface SelectionReport {
  object: string;
  mode: "vertex" | "edge" | "face";
  selected: number;
  vertices: number;
  edges: number;
  faces: number;
}

export function selectComponents(
  object: Model3DObject,
  mode: "vertex" | "edge" | "face",
  indices?: number[],
): SelectionReport {
  const faces = Math.floor(object.indices.length / 3);
  const edges = new Set<string>();
  for (let i = 0; i + 2 < object.indices.length; i += 3) {
    const tri = [object.indices[i]!, object.indices[i + 1]!, object.indices[i + 2]!];
    for (let k = 0; k < 3; k += 1) {
      const a = tri[k]!;
      const b = tri[(k + 1) % 3]!;
      edges.add(a < b ? `${a}_${b}` : `${b}_${a}`);
    }
  }
  const available = mode === "vertex" ? object.positions.length : mode === "edge" ? edges.size : faces;
  if (indices?.length) {
    const invalid = indices.find((index) => !Number.isInteger(index) || index < 0 || index >= available);
    if (invalid !== undefined) {
      throw new Error(`Component ${invalid} is outside “${object.name}” (${available} ${mode} component(s)).`);
    }
  }
  const chosen = indices?.length ? indices.slice() : Array.from({ length: available }, (_, index) => index);
  object.selection = { mode, indices: chosen };
  return { object: object.name, mode, selected: chosen.length, vertices: object.positions.length, edges: edges.size, faces };
}

/** Moves the stored component selection (or the vertices a face/edge covers). */
export function transformSelection(
  object: Model3DObject,
  delta: { x: number; y: number; z: number },
): number {
  const selection = object.selection;
  if (!selection) return 0;
  const vertices = new Set<number>();
  if (selection.mode === "vertex") {
    for (const index of selection.indices) vertices.add(index);
  } else if (selection.mode === "face") {
    for (const face of selection.indices) {
      for (let k = 0; k < 3; k += 1) {
        const index = object.indices[face * 3 + k];
        if (index !== undefined) vertices.add(index);
      }
    }
  } else {
    for (let i = 0; i + 2 < object.indices.length; i += 3) {
      const tri = [object.indices[i]!, object.indices[i + 1]!, object.indices[i + 2]!];
      for (let k = 0; k < 3; k += 1) {
        const a = tri[k]!;
        const b = tri[(k + 1) % 3]!;
        if (selection.indices.includes(edgeIndex(object, a, b))) {
          vertices.add(a);
          vertices.add(b);
        }
      }
    }
  }
  for (const index of vertices) {
    const point = object.positions[index];
    if (!point) continue;
    point.x = round(point.x + delta.x, 4);
    point.y = round(point.y + delta.y, 4);
    point.z = round(point.z + delta.z, 4);
  }
  return vertices.size;
}

const edgeIndex = (object: Model3DObject, a: number, b: number): number => {
  const seen: string[] = [];
  for (let i = 0; i + 2 < object.indices.length; i += 3) {
    const tri = [object.indices[i]!, object.indices[i + 1]!, object.indices[i + 2]!];
    for (let k = 0; k < 3; k += 1) {
      const x = tri[k]!;
      const y = tri[(k + 1) % 3]!;
      const key = x < y ? `${x}_${y}` : `${y}_${x}`;
      if (!seen.includes(key)) seen.push(key);
    }
  }
  return seen.indexOf(a < b ? `${a}_${b}` : `${b}_${a}`);
};

export interface InsetReport {
  object: string;
  faces: number;
  addedVertices: number;
  addedFaces: number;
  trianglesBefore: number;
  trianglesAfter: number;
}

/**
 * Inset selected triangles: each face gains an inner triangle pulled toward its
 * centroid and a ring of three quads (six triangles) joining it to the original
 * edge loop. Pure topology on the stored mesh.
 */
export function insetFaces(object: Model3DObject, amount = 0.3, faces?: number[]): InsetReport {
  const faceCount = Math.floor(object.indices.length / 3);
  const chosen = (faces?.length ? faces : object.selection?.mode === "face" ? object.selection.indices : [])
    .filter((face) => face >= 0 && face < faceCount)
    .sort((a, b) => a - b);
  const selection = chosen.length > 0 ? chosen.slice(0, 400) : Array.from({ length: Math.min(faceCount, 1) }, (_, index) => index);
  if (selection.length === 0) throw new Error(`“${object.name}” has no faces to inset.`);
  const depth = clamp(amount, 0.01, 1);
  const before = Math.floor(object.indices.length / 3);
  const indices: number[] = [];
  const changedFaces = new Set(selection);
  for (let face = 0; face < faceCount; face += 1) {
    const a = object.indices[face * 3]!;
    const b = object.indices[face * 3 + 1]!;
    const c = object.indices[face * 3 + 2]!;
    if (!changedFaces.has(face)) {
      indices.push(a, b, c);
      continue;
    }
    const pa = object.positions[a]!;
    const pb = object.positions[b]!;
    const pc = object.positions[c]!;
    const centre = { x: (pa.x + pb.x + pc.x) / 3, y: (pa.y + pb.y + pc.y) / 3, z: (pa.z + pb.z + pc.z) / 3 };
    const inner = [pa, pb, pc].map((point) => {
      const vertex = {
        x: round(point.x + (centre.x - point.x) * depth, 4),
        y: round(point.y + (centre.y - point.y) * depth, 4),
        z: round(point.z + (centre.z - point.z) * depth, 4),
      };
      object.positions.push(vertex);
      object.uv.push({ u: 0, v: 0 });
      return object.positions.length - 1;
    });
    const [ia, ib, ic] = inner as [number, number, number];
    indices.push(ia, ib, ic);
    indices.push(a, b, ib, a, ib, ia);
    indices.push(b, c, ic, b, ic, ib);
    indices.push(c, a, ia, c, ia, ic);
  }
  object.indices = indices;
  if (object.skin) {
    if (object.skin.bindPositions.length < object.positions.length) {
      // New vertices inherit the bind position they were created at.
      object.skin.bindPositions = object.positions.map((point) => ({ ...point }));
    }
  }
  return {
    object: object.name,
    faces: selection.length,
    addedVertices: object.positions.length - (object.skin?.influences.length ?? object.positions.length),
    addedFaces: Math.floor(object.indices.length / 3) - before,
    trianglesBefore: before,
    trianglesAfter: Math.floor(object.indices.length / 3),
  };
}

export interface ExtrudeReport {
  object: string;
  boundaryEdges: number;
  addedVertices: number;
  trianglesBefore: number;
  trianglesAfter: number;
}

/** Extrudes the mesh's open boundary loop along its vertex normals. */
export function extrudeBoundary(object: Model3DObject, amount = 0.25): ExtrudeReport {
  const depth = clamp(amount, 0.001, 10);
  const edges = new Map<string, { a: number; b: number; count: number }>();
  for (let i = 0; i + 2 < object.indices.length; i += 3) {
    const tri = [object.indices[i]!, object.indices[i + 1]!, object.indices[i + 2]!];
    for (let k = 0; k < 3; k += 1) {
      const a = tri[k]!;
      const b = tri[(k + 1) % 3]!;
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      const found = edges.get(key);
      if (found) found.count += 1;
      else edges.set(key, { a, b, count: 1 });
    }
  }
  const boundary = [...edges.values()].filter((edge) => edge.count === 1);
  if (boundary.length === 0) throw new Error(`“${object.name}” is a closed surface: it has no boundary loop to extrude.`);
  const normals: Vec3[] = object.positions.map(() => ({ x: 0, y: 0, z: 0 }));
  for (let i = 0; i + 2 < object.indices.length; i += 3) {
    const a = object.positions[object.indices[i]!];
    const b = object.positions[object.indices[i + 1]!];
    const c = object.positions[object.indices[i + 2]!];
    if (!a || !b || !c) continue;
    const n = cross(sub(b, a), sub(c, a));
    for (let k = 0; k < 3; k += 1) {
      const target = normals[object.indices[i + k]!];
      if (!target) continue;
      target.x += n.x;
      target.y += n.y;
      target.z += n.z;
    }
  }
  const duplicates = new Map<number, number>();
  for (const edge of boundary) {
    for (const index of [edge.a, edge.b]) {
      if (duplicates.has(index)) continue;
      const point = object.positions[index];
      if (!point) continue;
      const normal = normalize(normals[index]!);
      duplicates.set(index, object.positions.length);
      object.positions.push({
        x: round(point.x + normal.x * depth, 4),
        y: round(point.y + normal.y * depth, 4),
        z: round(point.z + normal.z * depth, 4),
      });
      object.uv.push({ u: 0, v: 0 });
    }
  }
  const trianglesBefore = Math.floor(object.indices.length / 3);
  for (const edge of boundary) {
    const a = edge.a;
    const b = edge.b;
    const da = duplicates.get(a);
    const db = duplicates.get(b);
    if (da === undefined || db === undefined) continue;
    object.indices.push(a, b, db, a, db, da);
  }
  if (object.skin) object.skin.bindPositions = object.positions.map((point) => ({ ...point }));
  return {
    object: object.name,
    boundaryEdges: boundary.length,
    addedVertices: duplicates.size,
    trianglesBefore,
    trianglesAfter: Math.floor(object.indices.length / 3),
  };
}

/* ── BSP boolean ──────────────────────────────────────────────────────── */

interface BspVertex {
  pos: Vec3;
  normal: Vec3;
}

interface BspPolygon {
  vertices: BspVertex[];
  plane: { normal: Vec3; w: number };
}

const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const normalize = (v: Vec3): Vec3 => {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
};
const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

function planeFrom(vertices: BspVertex[]): { normal: Vec3; w: number } {
  const a = vertices[0]!.pos;
  let b = vertices[1]!.pos;
  let c = vertices[2]!.pos;
  let normal = normalize(cross(sub(b, a), sub(c, a)));
  for (let tries = 3; tries < vertices.length && Math.hypot(normal.x, normal.y, normal.z) < 0.5; tries += 1) {
    b = vertices[tries - 1]!.pos;
    c = vertices[tries]!.pos;
    normal = normalize(cross(sub(b, a), sub(c, a)));
  }
  return { normal, w: dot(normal, a) };
}

function polyFromTriangle(a: Vec3, b: Vec3, c: Vec3): BspPolygon {
  const normal = normalize(cross(sub(b, a), sub(c, a)));
  const vertices: BspVertex[] = [
    { pos: a, normal },
    { pos: b, normal },
    { pos: c, normal },
  ];
  return { vertices, plane: planeFrom(vertices) };
}

const BSP_EPSILON = 1e-5;

function splitPolygon(
  plane: { normal: Vec3; w: number },
  polygon: BspPolygon,
  coplanarFront: BspPolygon[],
  coplanarBack: BspPolygon[],
  front: BspPolygon[],
  back: BspPolygon[],
) {
  const COPLANAR = 0;
  const FRONT = 1;
  const BACK = 2;
  const SPANNING = 3;
  let polygonType = 0;
  const types: number[] = [];
  for (const vertex of polygon.vertices) {
    const t = dot(plane.normal, vertex.pos) - plane.w;
    const type = t < -BSP_EPSILON ? BACK : t > BSP_EPSILON ? FRONT : COPLANAR;
    polygonType |= type;
    types.push(type);
  }
  if (polygonType === COPLANAR) {
    (dot(plane.normal, polygon.plane.normal) > 0 ? coplanarFront : coplanarBack).push(polygon);
    return;
  }
  if (polygonType === FRONT) {
    front.push(polygon);
    return;
  }
  if (polygonType === BACK) {
    back.push(polygon);
    return;
  }
  const f: BspVertex[] = [];
  const b: BspVertex[] = [];
  for (let i = 0; i < polygon.vertices.length; i += 1) {
    const j = (i + 1) % polygon.vertices.length;
    const ti = types[i]!;
    const tj = types[j]!;
    const vi = polygon.vertices[i]!;
    const vj = polygon.vertices[j]!;
    if (ti !== BACK) f.push(vi);
    if (ti !== FRONT) b.push(vi);
    if ((ti | tj) === SPANNING) {
      const t = (plane.w - dot(plane.normal, vi.pos)) / dot(plane.normal, sub(vj.pos, vi.pos));
      const cut = { pos: lerp(vi.pos, vj.pos, t), normal: vi.normal };
      f.push(cut);
      b.push(cut);
    }
  }
  if (f.length >= 3) front.push({ vertices: f, plane: planeFrom(f) });
  if (b.length >= 3) back.push({ vertices: b, plane: planeFrom(b) });
}

class BspNode {
  plane: { normal: Vec3; w: number } | null = null;
  front: BspNode | null = null;
  back: BspNode | null = null;
  polygons: BspPolygon[] = [];

  constructor(polygons?: BspPolygon[]) {
    if (polygons?.length) this.build(polygons);
  }

  invert() {
    for (const polygon of this.polygons) {
      polygon.vertices.reverse();
      polygon.plane = { normal: { x: -polygon.plane.normal.x, y: -polygon.plane.normal.y, z: -polygon.plane.normal.z }, w: -polygon.plane.w };
    }
    this.plane = this.plane ? { normal: { x: -this.plane.normal.x, y: -this.plane.normal.y, z: -this.plane.normal.z }, w: -this.plane.w } : null;
    this.front?.invert();
    this.back?.invert();
    const front = this.front;
    this.front = this.back;
    this.back = front ?? null;
  }

  clipPolygons(polygons: BspPolygon[]): BspPolygon[] {
    if (!this.plane) return polygons.slice();
    let front: BspPolygon[] = [];
    let back: BspPolygon[] = [];
    for (const polygon of polygons) splitPolygon(this.plane, polygon, front, back, front, back);
    if (this.front) front = this.front.clipPolygons(front);
    back = this.back ? this.back.clipPolygons(back) : [];
    return front.concat(back);
  }

  clipTo(node: BspNode) {
    this.polygons = node.clipPolygons(this.polygons);
    this.front?.clipTo(node);
    this.back?.clipTo(node);
  }

  allPolygons(): BspPolygon[] {
    return this.polygons.concat(this.front?.allPolygons() ?? [], this.back?.allPolygons() ?? []);
  }

  build(polygons: BspPolygon[]) {
    if (polygons.length === 0) return;
    if (!this.plane) {
      this.plane = polygons[0]!.plane;
    }
    const front: BspPolygon[] = [];
    const back: BspPolygon[] = [];
    for (const polygon of polygons) splitPolygon(this.plane, polygon, this.polygons, this.polygons, front, back);
    if (front.length) {
      this.front ??= new BspNode();
      this.front.build(front);
    }
    if (back.length) {
      this.back ??= new BspNode();
      this.back.build(back);
    }
  }
}

export interface BooleanReport {
  object: string;
  op: "union" | "subtract" | "intersect";
  triangles: number;
  addedFaces: number;
  bounds: { min: Vec3; max: Vec3 };
}

/** Real triangle BSP CSG (union / difference / intersection). */
export function booleanMesh(
  objectA: Model3DObject,
  objectB: Model3DObject,
  op: "union" | "subtract" | "intersect",
): BooleanReport {
  const toPolygons = (object: Model3DObject): BspPolygon[] => {
    const out: BspPolygon[] = [];
    /* BSP clipping assumes outward-facing triangles; meshes with inward winding
       (several primitives are authored that way) are flipped by signed volume. */
    const signed = meshVolumeSigned(object.positions, object.indices);
    const flip = signed < 0;
    for (let i = 0; i + 2 < object.indices.length; i += 3) {
      const a = object.indices[i]!;
      const b = flip ? object.indices[i + 2]! : object.indices[i + 1]!;
      const c = flip ? object.indices[i + 1]! : object.indices[i + 2]!;
      const pa = object.positions[a];
      const pb = object.positions[b];
      const pc = object.positions[c];
      if (!pa || !pb || !pc) continue;
      const normal = cross(sub(pb, pa), sub(pc, pa));
      /* Skip zero-area triangles (sphere poles are authored that way): their
         degenerate planes would poison the BSP tree. */
      if (Math.hypot(normal.x, normal.y, normal.z) < 1e-9) continue;
      const offset = object.position;
      out.push(
        polyFromTriangle(
          { x: pa.x + offset.x, y: pa.y + offset.y, z: pa.z + offset.z },
          { x: pb.x + offset.x, y: pb.y + offset.y, z: pb.z + offset.z },
          { x: pc.x + offset.x, y: pc.y + offset.y, z: pc.z + offset.z },
        ),
      );
    }
    return out;
  };
  const polysA = toPolygons(objectA);
  const polysB = toPolygons(objectB);
  if (polysA.length === 0 || polysB.length === 0) throw new Error("Boolean needs two meshes with faces.");
  const a = new BspNode(polysA);
  const b = new BspNode(polysB);
  if (op === "union") {
    a.clipTo(b);
    b.clipTo(a);
    b.invert();
    b.clipTo(a);
    b.invert();
    a.build(b.allPolygons());
  } else if (op === "subtract") {
    a.invert();
    a.clipTo(b);
    b.clipTo(a);
    b.invert();
    b.clipTo(a);
    b.invert();
    a.build(b.allPolygons());
    a.invert();
  } else {
    a.invert();
    b.clipTo(a);
    b.invert();
    a.clipTo(b);
    b.clipTo(a);
    a.build(b.allPolygons());
    a.invert();
  }
  const polygons = a.allPolygons();
  const positions: Vec3[] = [];
  const indices: number[] = [];
  for (const polygon of polygons) {
    const start = positions.length;
    for (const vertex of polygon.vertices) positions.push({ ...vertex.pos });
    for (let i = 1; i + 1 < polygon.vertices.length; i += 1) indices.push(start, start + i, start + i + 1);
  }
  const bounds = positions.reduce(
    (acc, point) => ({
      min: { x: Math.min(acc.min.x, point.x), y: Math.min(acc.min.y, point.y), z: Math.min(acc.min.z, point.z) },
      max: { x: Math.max(acc.max.x, point.x), y: Math.max(acc.max.y, point.y), z: Math.max(acc.max.z, point.z) },
    }),
    { min: { x: Infinity, y: Infinity, z: Infinity }, max: { x: -Infinity, y: -Infinity, z: -Infinity } },
  );
  objectA.positions = positions;
  objectA.indices = indices;
  objectA.uv = positions.map(() => ({ u: 0, v: 0 }));
  objectA.skin = undefined;
  return {
    object: objectA.name,
    op,
    triangles: Math.floor(indices.length / 3),
    addedFaces: Math.floor(indices.length / 3) - Math.floor(polysA.length),
    bounds,
  };
}

/* ── reference projection ─────────────────────────────────────────────── */

export interface ProjectionReport {
  object: string;
  vertices: number;
  projected: number;
  behindCamera: number;
  outsideFrame: number;
  image: string;
}

/**
 * Planar per-vertex projection of a reference image: each vertex is ray-cast
 * onto the camera plane and its UV stored. This is a real projection of the
 * stored image onto real vertices; there is no per-pixel texture baker.
 */
export function projectReference(
  object: Model3DObject,
  camera: { x: number; y: number; z: number; yaw?: number; pitch?: number; fov?: number },
  image: string,
): ProjectionReport {
  const yaw = rad(camera.yaw ?? 0);
  const pitch = rad(camera.pitch ?? 0);
  const fov = rad(camera.fov ?? 40);
  const forward = {
    x: Math.sin(yaw) * Math.cos(pitch),
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * Math.cos(pitch),
  };
  const right = { x: Math.cos(yaw), y: 0, z: Math.sin(yaw) };
  const up = cross(right, forward);
  const tan = Math.tan(fov / 2);
  let projected = 0;
  let behindCamera = 0;
  let outsideFrame = 0;
  const uv = object.positions.map((point) => {
    const local = sub(
      { x: point.x + object.position.x, y: point.y + object.position.y, z: point.z + object.position.z },
      { x: camera.x, y: camera.y, z: camera.z },
    );
    const depth = dot(local, forward);
    if (depth <= 0.01) {
      behindCamera += 1;
      return { u: 0, v: 0 };
    }
    const u = dot(local, right) / (depth * tan) / 2 + 0.5;
    const v = 0.5 - dot(local, up) / (depth * tan) / 2;
    if (u < 0 || u > 1 || v < 0 || v > 1) {
      outsideFrame += 1;
      return { u: round(u, 4), v: round(v, 4) };
    }
    projected += 1;
    return { u: round(u, 4), v: round(v, 4) };
  });
  object.uv = uv;
  object.reference = image;
  return { object: object.name, vertices: object.positions.length, projected, behindCamera, outsideFrame, image: "stored" };
}

/* ── procedural skeleton mesh ─────────────────────────────────────────── */

/** Builds a real octahedral mesh around every bone and weights it to that bone. */
export function skeletonMesh(rig: CharacterRigState, characterId: string): Model3DObject {
  const world = boneWorldRest(rig);
  const positions: Vec3[] = [];
  const indices: number[] = [];
  const influences: VertexInfluence[][] = [];
  const boneIds: string[] = [];
  for (const bone of rig.bones) {
    const head = world.get(bone.id);
    if (!head) continue;
    const a = rad(head.rotation);
    const dir = { x: Math.cos(a), y: Math.sin(a) };
    const side = { x: -dir.y, y: dir.x };
    const reach = Math.max(0.08, bone.length || 0.2);
    const base = positions.length;
    const tip = { x: head.x + dir.x * reach, y: head.y + dir.y * reach, z: 0 };
    const mid = { x: head.x + dir.x * reach * 0.25, y: head.y + dir.y * reach * 0.25, z: 0 };
    const width = reach * 0.16;
    positions.push(
      { x: head.x, y: head.y, z: 0 },
      { x: mid.x + side.x * width, y: mid.y + side.y * width, z: 0 },
      { x: mid.x, y: mid.y, z: width },
      { x: mid.x - side.x * width, y: mid.y - side.y * width, z: 0 },
      { x: mid.x, y: mid.y, z: -width },
      { x: tip.x, y: tip.y, z: 0 },
    );
    for (const entry of [
      [0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1],
      [5, 2, 1], [5, 3, 2], [5, 4, 3], [5, 1, 4],
    ]) {
      indices.push(base + entry[0]!, base + entry[1]!, base + entry[2]!);
    }
    for (let i = 0; i < 6; i += 1) influences.push([{ boneId: bone.id, weight: 1 }]);
    boneIds.push(bone.id);
  }
  const object = newObject(`Skeleton (${rig.bones.length} bones)`, { positions, indices });
  /* Deterministic id so regenerating replaces instead of duplicating. */
  object.id = `skin_skeleton_${characterId}`;
  object.skin = {
    characterId,
    boneIds: boneIds.filter((id, index, all) => all.indexOf(id) === index),
    influences,
    bindPositions: positions.map((point) => ({ ...point })),
    bindWorld: {},
    bindLengths: {},
  };
  for (const bone of rig.bones) {
    const head = world.get(bone.id);
    if (!head) continue;
    object.skin.bindWorld[bone.id] = { x: round(head.x, 6), y: round(head.y, 6), rotation: round(head.rotation, 6) };
    object.skin.bindLengths[bone.id] = round(bone.length, 6);
  }
  return object;
}

/* ── project helpers ──────────────────────────────────────────────────── */

export function sceneOf(project: AnimProject): Model3DScene {
  return model3dScene(project as never);
}

export function addObject(project: AnimProject, object: Model3DObject): Model3DObject {
  const scene = sceneOf(project);
  scene.objects.push(object);
  return object;
}
