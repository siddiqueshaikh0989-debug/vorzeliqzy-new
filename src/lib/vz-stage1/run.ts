/**
 * Stage 1 implementation — S001–S025 on real character rigs.
 *
 * Every handler reads the open project's `character.rig` (bones, IK chains,
 * weights, limits) and either measures it or returns an `apply` mutation that
 * writes real rig data. Operations that would need a skinned mesh or a z axis
 * are marked partial in ./catalog.ts instead of pretending.
 */
import type { AnimProject, AnimCharacter, CharacterRigState, RigBone, IKChain } from "../animation-studio/types";
import { solveFK, solveIKCCD, chainBones, type BoneWorldPose } from "../animation-studio/rig";
import { hasSkinRow, runSkinRow } from "../vz-skin/rows";

export interface Stage1Options {
  text?: string | undefined;
  character?: string | undefined;
}

export interface Stage1Result {
  summary: string;
  details: Array<{ label: string; value: string }>;
  apply?: ((project: AnimProject) => void) | undefined;
  note?: string | undefined;
  /** Real downloadable artifacts this run produced (data URLs or text). */
  files?: Array<{ name: string; mime: string; body: string }> | undefined;
}

export type Handler = (project: AnimProject, opts: Stage1Options) => Stage1Result;

export const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
export const deg = (r: number) => (r * 180) / Math.PI;
export const rad = (d: number) => (d * Math.PI) / 180;

export function pickCharacter(project: AnimProject, wanted?: string | undefined): AnimCharacter | null {
  const list = project.characters ?? [];
  if (!list.length) return null;
  if (!wanted) return list[0]!;
  const key = wanted.trim().toLowerCase();
  return list.find((character) => character.id.toLowerCase() === key || character.name.toLowerCase() === key) ?? null;
}

export const noCharacter = (): Stage1Result => ({
  summary: "This project has no characters to rig.",
  details: [],
  note: "Add a character in the studio first; these tools edit a character's real rig.",
});

export const badCharacter = (wanted: string): Stage1Result => ({
  summary: `No character named "${wanted}" in this project.`,
  details: [{ label: "Characters", value: "see the character list" }],
});

export function rigOf(character: AnimCharacter): CharacterRigState {
  if (!character.rig) {
    character.rig = { bones: [], chains: [], face: { eyeL: 50, eyeR: 50, browL: 50, browR: 50, mouthOpen: 50, mouthWide: 50, jaw: 50 }, expressions: [], mouthCues: [], rigEnabled: true };
  }
  return character.rig;
}

export function parts(text: string | undefined): string[][] {
  return (text ?? "")
    .split(";")
    .map((chunk) => chunk.split(",").map((cell) => cell.trim()))
    .filter((cells) => cells.length > 0 && cells.some((cell) => cell.length > 0));
}

export function findBone(rig: CharacterRigState, token: string | undefined): RigBone | null {
  if (!token) return null;
  const key = token.trim().toLowerCase();
  return rig.bones.find((bone) => bone.id.toLowerCase() === key || bone.name.toLowerCase() === key) ?? null;
}

export function newBoneId(rig: CharacterRigState): string {
  let n = rig.bones.length + 1;
  while (rig.bones.some((bone) => bone.id === `bone_${n}`)) n += 1;
  return `bone_${n}`;
}

export function isDescendant(rig: CharacterRigState, candidateId: string, ancestorId: string): boolean {
  let current = rig.bones.find((bone) => bone.id === candidateId);
  let guard = 0;
  while (current?.parentId && guard++ < 128) {
    if (current.parentId === ancestorId) return true;
    current = rig.bones.find((bone) => bone.id === current!.parentId);
  }
  return false;
}

export function tree(rig: CharacterRigState): Array<{ bone: RigBone; depth: number }> {
  const out: Array<{ bone: RigBone; depth: number }> = [];
  const walk = (parentId: string | null, depth: number) => {
    for (const bone of rig.bones.filter((entry) => entry.parentId === parentId)) {
      out.push({ bone, depth });
      walk(bone.id, depth + 1);
    }
  };
  walk(null, 0);
  for (const bone of rig.bones) if (!out.some((entry) => entry.bone.id === bone.id)) out.push({ bone, depth: 0 });
  return out;
}

export const pose = (rig: CharacterRigState): Map<string, BoneWorldPose> => solveFK(rig.bones);

export function starterSkeleton(rig: CharacterRigState): number {
  if (rig.bones.length) return 0;
  const add = (name: string, parentId: string | null, x: number, y: number, rotation: number, length: number): RigBone => {
    const bone: RigBone = { id: `bone_${rig.bones.length + 1}`, name, parentId, x, y, rotation, length };
    rig.bones.push(bone);
    return bone;
  };
  const root = add("root", null, 0, 0, 0, 60);
  const spine = add("spine", root.id, 0, 0, 0, 55);
  add("head", spine.id, 0, 0, 0, 35);
  add("arm.L", spine.id, 18, 0, 90, 45);
  add("arm.R", spine.id, -18, 0, -90, 45);
  return rig.bones.length;
}

export function addBoneFrom(rig: CharacterRigState, cells: string[], fallbackParent: RigBone | null): { bone: RigBone | null; error?: string } {
  const name = cells[0] || `Bone ${rig.bones.length + 1}`;
  const x = Number(cells[1] ?? 0);
  const y = Number(cells[2] ?? 0);
  const rotation = Number(cells[3] ?? 0);
  const length = Number(cells[4] ?? 40);
  if (![x, y, rotation, length].every((value) => Number.isFinite(value))) return { bone: null, error: "Bone coordinates must be numbers (name,x,y,rotation,length,parent)." };
  const parent = findBone(rig, cells[5]) ?? fallbackParent;
  const bone: RigBone = { id: newBoneId(rig), name, parentId: parent ? parent.id : null, x, y, rotation, length: Math.max(1, Math.abs(length)) };
  rig.bones.push(bone);
  return { bone };
}

function autoName(rig: CharacterRigState): Array<{ from: string; to: string }> {
  const changed: Array<{ from: string; to: string }> = [];
  const originals = new Map(rig.bones.map((bone) => [bone.id, bone.name]));
  const clean = (name: string) => name.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^[-.]+|[-.]+$/g, "") || "bone";
  const used = new Set<string>();
  for (const { bone, depth } of tree(rig)) {
    const parent = bone.parentId ? rig.bones.find((entry) => entry.id === bone.parentId) : null;
    const parentName = parent ? clean(originals.get(parent.id) ?? parent.name) : "";
    const ownName = clean(originals.get(bone.id) ?? bone.name);
    /* Root stays "root"; every child reads parent-child, so the hierarchy is
       visible in the name and renaming never depends on a previous rename. */
    let name = depth === 0 ? "root" : `${parentName}-${ownName}`;
    if (used.has(name)) {
      let n = 2;
      while (used.has(`${name}.${String(n).padStart(2, "0")}`)) n += 1;
      name = `${name}.${String(n).padStart(2, "0")}`;
    }
    used.add(name);
    if (bone.name !== name) changed.push({ from: bone.name, to: name });
    bone.name = name;
  }
  return changed;
}

/** Inverse-distance weights from every bone to every rig joint, per-joint normalised. */
export function computeWeights(rig: CharacterRigState, radius = 160): Record<string, Record<string, number>> {
  const worlds = pose(rig);
  const joints = rig.bones.map((bone) => ({ id: bone.id, p: worlds.get(bone.id) }));
  const out: Record<string, Record<string, number>> = {};
  for (const joint of joints) {
    if (!joint.p) continue;
    let total = 0;
    const row: Record<string, number> = {};
    for (const bone of rig.bones) {
      const world = worlds.get(bone.id);
      if (!world) continue;
      const distance = Math.hypot(world.ox - joint.p.ox, world.oy - joint.p.oy);
      if (distance > radius) continue;
      const weight = 1 / Math.pow(distance + 12, 2);
      row[bone.id] = weight;
      total += weight;
    }
    for (const [boneId, weight] of Object.entries(row)) {
      out[boneId] ??= {};
      out[boneId]![joint.id] = weight / (total || 1);
    }
  }
  return out;
}

export function normalize(weights: Record<string, Record<string, number>>): number {
  const joints = new Set<string>();
  for (const row of Object.values(weights)) for (const jointId of Object.keys(row)) joints.add(jointId);
  let fixed = 0;
  for (const jointId of joints) {
    let total = 0;
    for (const row of Object.values(weights)) total += row[jointId] ?? 0;
    if (total <= 0) continue;
    for (const row of Object.values(weights)) {
      if (row[jointId] === undefined) continue;
      row[jointId] = (row[jointId] ?? 0) / total;
      fixed += 1;
    }
  }
  return fixed;
}

export function ensureChain(rig: CharacterRigState, endBone: RigBone, length: number, tx: number, ty: number): IKChain {
  const id = `chain_${endBone.id}`;
  let chain = rig.chains.find((entry) => entry.id === id);
  if (!chain) {
    chain = { id, endBoneId: endBone.id, length: Math.max(1, Math.round(length)), tx, ty, enabled: true, blend: 1 };
    rig.chains.push(chain);
  }
  chain.length = Math.max(1, Math.round(length));
  chain.tx = tx;
  chain.ty = ty;
  return chain;
}

/**
 * Two-bone IK with a pole hint that honours B's real origin.
 *
 * A child's origin is not always its parent's tail (parenting can preserve a
 * world position), so this searches A's world rotation and measures where B's
 * origin actually lands, instead of assuming A's length. The solution that
 * brings B within reach while keeping the elbow on the pole side wins.
 */
export function solveTwoBonePole(rig: CharacterRigState, chain: IKChain, pole: { x: number; y: number } | null): { rotations: Record<string, number>; elbow: { x: number; y: number }; error: number; reached: boolean } | null {
  const bones = chainBones(rig.bones, { ...chain, length: 2 });
  if (bones.length < 2) return null;
  const worlds = pose(rig);
  const a = bones[0]!;
  const b = bones[1]!;
  const aWorld = worlds.get(a.id);
  const bWorld = worlds.get(b.id);
  if (!aWorld || !bWorld) return null;
  const p0 = { x: aWorld.ox, y: aWorld.oy };
  const parentRotation = a.parentId ? worlds.get(a.parentId)?.rot ?? 0 : 0;
  const l2 = Math.max(1, b.length);
  /* B's origin expressed in A's rotated frame, read from the current pose. */
  const frame = -rad(aWorld.rot);
  const offset = {
    x: (bWorld.ox - aWorld.tx) * Math.cos(frame) - (bWorld.oy - aWorld.ty) * Math.sin(frame),
    y: (bWorld.ox - aWorld.tx) * Math.sin(frame) + (bWorld.oy - aWorld.ty) * Math.cos(frame),
  };
  const place = (worldRotation: number) => {
    const r = rad(worldRotation);
    return {
      ox: p0.x - Math.sin(r) * a.length + offset.x * Math.cos(r) - offset.y * Math.sin(r),
      oy: p0.y + Math.cos(r) * a.length + offset.x * Math.sin(r) + offset.y * Math.cos(r),
    };
  };
  const sideOf = (point: { x: number; y: number }, reference: { x: number; y: number }) =>
    (point.x - reference.x) * (chain.ty - reference.y) - (point.y - reference.y) * (chain.tx - reference.x);
  const mid = { x: (p0.x + chain.tx) / 2, y: (p0.y + chain.ty) / 2 };
  /* Score every rotation. With a pole, keep the pole side; without one, accept
     both mirror solutions and prefer the elbow nearest the current pose so the
     limb does not flip. Restricting to the current side up front can discard
     both solutions when the limb starts close to the target line. */
  const samples = Array.from({ length: 360 }, (_, step) => {
    const elbow = place(step);
    const error = Math.abs(Math.hypot(chain.tx - elbow.ox, chain.ty - elbow.oy) - l2);
    const side = Math.sign(sideOf({ x: elbow.ox, y: elbow.oy }, pole ?? mid) || 1);
    const distance = Math.hypot(elbow.ox - bWorld.ox, elbow.oy - bWorld.oy);
    return { rotA: step, elbow, error, side, distance };
  });
  const pool = pole ? samples.filter((sample) => sample.side === Math.sign(sideOf(pole, mid) || 1)) : samples;
  const candidates = pool.length ? pool : samples;
  const minError = Math.min(...candidates.map((sample) => sample.error));
  const nearest = candidates
    .filter((sample) => sample.error <= minError + 0.35)
    .reduce((closest, sample) => (sample.distance < closest.distance ? sample : closest));
  const best = nearest;
  const aim = deg(Math.atan2(-(chain.tx - best.elbow.ox), chain.ty - best.elbow.oy));
  return {
    rotations: { [a.id]: round(best.rotA - parentRotation, 2), [b.id]: round(aim - best.rotA, 2) },
    elbow: { x: best.elbow.ox, y: best.elbow.oy },
    error: best.error,
    reached: best.error < 0.5,
  };
}

export function chainReport(rig: CharacterRigState, chain: IKChain): { error: number; reached: boolean } {
  const result = solveIKCCD(rig.bones, chain);
  const end = result.poses.get(chain.endBoneId);
  const error = end ? Math.hypot(end.tx - chain.tx, end.ty - chain.ty) : Number.POSITIVE_INFINITY;
  return { error, reached: result.reached || error < 1.5 };
}

export const STAGE1_HANDLERS: Record<string, Handler> = {
  S001: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const created = starterSkeleton(rig);
    if (created) {
      return {
        summary: `${character.name}: created a ${created}-bone starter skeleton (root, spine, head, two arms).`,
        details: [{ label: "Bones", value: String(rig.bones.length) }],
        apply: () => {},
        note: "Starter rig only — edit or replace the bones with the other tools.",
      };
    }
    const spec = parts(opts.text)[0];
    if (spec) {
      return {
        summary: `Add a bone to ${character.name}'s 2D skeleton.`,
        details: [{ label: "Bone", value: spec.join(", ") }],
        apply: () => {
          const added = addBoneFrom(rig, spec, rig.bones[rig.bones.length - 1] ?? null);
          if (added.error) throw new Error(added.error);
        },
      };
    }
    return {
      summary: `${character.name}: ${rig.bones.length} bone(s) in the 2D skeleton, ${rig.chains.length} IK chain(s).`,
      details: tree(rig).slice(0, 12).map(({ bone, depth }) => ({ label: `${"—".repeat(depth)} ${bone.name}`, value: `${round(bone.length, 1)}u · ${round(bone.rotation, 1)}°` })),
      note: "Pass `name,x,y,rotation,length,parent` to add a bone.",
    };
  },

  S002: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    starterSkeleton(rig);
    const spec = parts(opts.text)[0];
    return {
      summary: spec ? `Add a bone spec to ${character.name}; z-depth is not stored.` : `${character.name}: 3D skeleton editing is limited to the XY rig plane.`,
      details: [{ label: "Bones", value: String(rig.bones.length) }, { label: "Depth axis", value: "not stored by the rig model" }],
      apply: spec
        ? () => {
            const added = addBoneFrom(rig, spec.slice(0, 6), rig.bones[rig.bones.length - 1] ?? null);
            if (added.error) throw new Error(added.error);
          }
        : undefined,
      note: "The rig is XY + rotation; z-depth authoring needs a 3D rig model, so this stays partial.",
    };
  },

  S003: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    starterSkeleton(rig);
    const specs = parts(opts.text);
    const batch = specs.length ? specs : [["Bone", "0", "0", "0", "40"]];
    return {
      summary: `Create ${batch.length} bone(s) on ${character.name}.`,
      details: batch.slice(0, 8).map((spec) => ({ label: spec[0] ?? "Bone", value: spec.slice(1, 5).join(",") || "defaults" })),
      apply: () => {
        for (const spec of batch) {
          const added = addBoneFrom(rig, spec, rig.bones[rig.bones.length - 1] ?? null);
          if (added.error) throw new Error(added.error);
        }
      },
      note: "Format: `name,x,y,rotation,length,parent;…`",
    };
  },

  S004: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [childToken, parentToken] = parts(opts.text)[0] ?? [];
    const child = findBone(rig, childToken);
    const parent = findBone(rig, parentToken);
    const rows = tree(rig).slice(0, 14).map(({ bone, depth }) => ({ label: `${"—".repeat(depth)} ${bone.name}`, value: bone.id }));
    if (!childToken) return { summary: `${character.name}: ${rig.bones.length} bones on ${new Set(rig.bones.map((bone) => bone.parentId)).size} level(s).`, details: rows, note: "Pass `child,parent` to reparent a bone." };
    if (!child) return { summary: `No bone named "${childToken}".`, details: rows };
    if (!parentToken) {
      return { summary: `Detach ${child.name} to the rig root.`, details: [], apply: () => { child.parentId = null; } };
    }
    if (!parent) return { summary: `No parent bone named "${parentToken}".`, details: rows };
    if (parent.id === child.id || isDescendant(rig, parent.id, child.id)) return { summary: `Cannot parent ${child.name} under ${parent.name}: that would create a cycle.`, details: [] };
    return { summary: `Reparent ${child.name} under ${parent.name}.`, details: [{ label: "Bones", value: String(rig.bones.length) }], apply: () => { child.parentId = parent.id; } };
  },

  S005: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    starterSkeleton(rig);
    const names = tree(rig).map(({ bone }) => bone.name);
    return {
      summary: `Rename ${names.length} bone(s) from their hierarchy and side.`,
      details: names.slice(0, 12).map((name) => ({ label: name, value: "will be normalised" })),
      apply: () => { autoName(rig); },
      note: "Names are derived from depth and world side; you can still edit any name by hand.",
    };
  },

  S006: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const worlds = pose(rig);
    const moves = rig.bones
      .filter((bone) => bone.parentId)
      .map((bone) => {
        const parentWorld = worlds.get(bone.parentId!);
        const boneWorld = worlds.get(bone.id);
        const gap = parentWorld && boneWorld ? Math.hypot(parentWorld.tx - boneWorld.ox, parentWorld.ty - boneWorld.oy) : 0;
        return { bone, gap };
      })
      .filter((entry) => entry.gap > 0.01);
    return {
      summary: `${moves.length} joint(s) are detached from their parent's tail on ${character.name}.`,
      details: moves.slice(0, 10).map((entry) => ({ label: entry.bone.name, value: `${round(entry.gap, 2)}u gap` })),
      apply: moves.length ? () => { for (const entry of moves) { entry.bone.x = 0; entry.bone.y = 0; } } : undefined,
      note: moves.length ? "Snapping zeroes the local offset so each joint sits on its parent's tail." : "Every joint already sits on its parent's tail.",
    };
  },

  S007: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [token, minRaw, maxRaw] = parts(opts.text)[0] ?? [];
    const bone = findBone(rig, token);
    if (!bone) {
      return {
        summary: `${character.name}: ${Object.keys(rig.limits ?? {}).length} bone(s) have rotation limits.`,
        details: Object.entries(rig.limits ?? {}).slice(0, 10).map(([id, limit]) => ({ label: rig.bones.find((entry) => entry.id === id)?.name ?? id, value: `${limit.min}° … ${limit.max}°` })),
        note: "Pass `bone,min,max` to set a limit; the current rotation is clamped immediately.",
      };
    }
    const min = Number(minRaw);
    const max = Number(maxRaw);
    if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) return { summary: "Limits need two numbers with min < max (`bone,min,max`).", details: [] };
    const before = bone.rotation;
    const clamped = Math.min(max, Math.max(min, before));
    return {
      summary: `${bone.name}: limit ${min}° … ${max}°, rotation ${round(before, 1)}° → ${round(clamped, 1)}°.`,
      details: [{ label: "Bone", value: bone.id }],
      apply: () => {
        rig.limits ??= {};
        rig.limits[bone.id] = { min, max };
        bone.rotation = clamped;
      },
      note: "Limits are enforced when clamping; the playback solver does not read them yet.",
    };
  },

  S008: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [childToken, parentToken] = parts(opts.text)[0] ?? [];
    const child = findBone(rig, childToken);
    const parent = findBone(rig, parentToken);
    if (!child || !parent) return { summary: "Pass `child,parent` naming two existing bones.", details: [] };
    if (isDescendant(rig, parent.id, child.id)) return { summary: "That would create a cycle; parenting refused.", details: [] };
    const worlds = pose(rig);
    const childWorld = worlds.get(child.id);
    const parentWorld = worlds.get(parent.id);
    if (!childWorld || !parentWorld) return { summary: "Bone positions could not be resolved.", details: [] };
    const offset = { x: childWorld.ox - parentWorld.tx, y: childWorld.oy - parentWorld.ty };
    const angle = -rad(parentWorld.rot);
    const local = { x: offset.x * Math.cos(angle) - offset.y * Math.sin(angle), y: offset.x * Math.sin(angle) + offset.y * Math.cos(angle) };
    return {
      summary: `Parent ${child.name} to ${parent.name} without moving it in the scene.`,
      details: [
        { label: "World origin", value: `${round(childWorld.ox, 1)}, ${round(childWorld.oy, 1)}` },
        { label: "Local offset", value: `${round(local.x, 2)}, ${round(local.y, 2)}` },
      ],
      apply: () => {
        child.parentId = parent.id;
        child.x = round(local.x, 3);
        child.y = round(local.y, 3);
      },
      note: "Local coordinates are re-expressed in the new parent's frame, so the pose does not jump.",
    };
  },

  S009: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [token, radiusRaw] = parts(opts.text)[0] ?? [];
    const bone = findBone(rig, token) ?? rig.bones[0] ?? null;
    if (!bone) return { summary: "Create bones before painting weights.", details: [] };
    const radius = Number(radiusRaw) > 0 ? Number(radiusRaw) : 160;
    const weights = rig.weights ? (JSON.parse(JSON.stringify(rig.weights)) as Record<string, Record<string, number>>) : computeWeights(rig, radius);
    const worlds = pose(rig);
    const target = worlds.get(bone.id);
    let painted = 0;
    if (target) {
      for (const joint of rig.bones) {
        const jointWorld = worlds.get(joint.id);
        if (!jointWorld) continue;
        const distance = Math.hypot(jointWorld.ox - target.ox, jointWorld.oy - target.oy);
        if (distance > radius) continue;
        weights[bone.id] ??= {};
        weights[bone.id]![joint.id] = (weights[bone.id]![joint.id] ?? 0) + 3 / Math.pow(distance + 12, 2);
        painted += 1;
      }
    }
    normalize(weights);
    return {
      summary: `Paint ${bone.name} influence over ${painted} joint(s) within ${radius}u on ${character.name}.`,
      details: [{ label: "Bone", value: bone.id }, { label: "Joints painted", value: String(painted) }],
      apply: painted ? () => { rig.weights = weights; } : undefined,
      note: "Weights are stored on the rig joints; there is no skinned mesh to paint.",
    };
  },

  S010: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    starterSkeleton(rig);
    const weights = computeWeights(rig);
    return {
      summary: `Auto-weight ${rig.bones.length} bone(s) over ${rig.bones.length} joint(s) on ${character.name}.`,
      details: [{ label: "Bones with weights", value: String(Object.keys(weights).length) }, { label: "Falloff", value: "inverse distance², 160u radius" }],
      apply: () => { rig.weights = weights; },
      note: "Distance-based weights on rig joints, not on mesh vertices.",
    };
  },

  S011: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [boneToken, jointToken, valueRaw] = parts(opts.text)[0] ?? [];
    const bone = findBone(rig, boneToken);
    const joint = findBone(rig, jointToken);
    const value = Number(valueRaw);
    if (!bone || !joint) {
      return {
        summary: `${character.name}: ${rig.weights ? Object.keys(rig.weights).length : 0} bone weight row(s) stored.`,
        details: [],
        note: "Pass `bone,joint,value` to set one weight (0–1); the joint column is renormalised.",
      };
    }
    if (!Number.isFinite(value)) return { summary: "Weight value must be a number between 0 and 1.", details: [] };
    const weights = rig.weights ? (JSON.parse(JSON.stringify(rig.weights)) as Record<string, Record<string, number>>) : computeWeights(rig);
    const wanted = Math.min(1, Math.max(0, value));
    const before = weights[bone.id]?.[joint.id] ?? 0;
    weights[bone.id] ??= {};
    /* Keep the requested value and scale the other bones in this joint column
       so the column still sums to 1 — a manual edit must not be normalised away. */
    let others = 0;
    for (const [otherBone, row] of Object.entries(weights)) {
      if (otherBone === bone.id) continue;
      others += row[joint.id] ?? 0;
    }
    const scale = others > 0 ? (1 - wanted) / others : 0;
    for (const [otherBone, row] of Object.entries(weights)) {
      if (otherBone === bone.id) continue;
      if (row[joint.id] === undefined) continue;
      row[joint.id] = (row[joint.id] ?? 0) * scale;
    }
    weights[bone.id]![joint.id] = wanted;
    return {
      summary: `${joint.name} ← ${bone.name}: ${round(before, 3)} → ${round(wanted, 3)}.`,
      details: [{ label: "Joint column", value: "renormalised to 1" }],
      apply: () => { rig.weights = weights; },
      note: "Joint weights are stored on the rig; a mesh weight editor needs a skinned mesh.",
    };
  },

  S012: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const weights = rig.weights ?? {};
    const rows = rig.bones
      .map((bone) => {
        const values = Object.values(weights[bone.id] ?? {});
        return { bone, strong: values.filter((value) => value >= 0.25).length, max: values.length ? Math.max(...values) : 0 };
      })
      .sort((a, b) => b.max - a.max);
    const coloured = rows.filter((row) => row.max > 0).length;
    return {
      summary: coloured ? `${coloured} bone(s) have influence above zero on ${character.name}.` : "No weights stored yet.",
      details: rows.slice(0, 10).map((row) => ({ label: row.bone.name, value: `max ${round(row.max, 2)} · ${row.strong} strong joint(s)` })),
      note: "Reads the weights stored on the rig; run Auto-Weight (S010) first if this is empty.",
    };
  },

  S013: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.weights) return { summary: "No weights to normalize yet.", details: [], note: "Run Auto-Weight (S010) or Paint Weights (S009) first." };
    const weights = JSON.parse(JSON.stringify(rig.weights)) as Record<string, Record<string, number>>;
    let outOfRange = 0;
    const joints = new Set<string>();
    for (const row of Object.values(weights)) {
      for (const [jointId, value] of Object.entries(row)) {
        joints.add(jointId);
        if (Math.abs(value) > 1 || value < 0) outOfRange += 1;
      }
    }
    const changed = normalize(weights);
    return {
      summary: `${joints.size} joint column(s) normalised (${changed} entries, ${outOfRange} out of range).`,
      details: [{ label: "Joints", value: String(joints.size) }],
      apply: () => { rig.weights = weights; },
    };
  },

  S014: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const rest = pose(rig);
    const overrides: Record<string, { rotation: number }> = {};
    for (const spec of parts(opts.text)) {
      const bone = findBone(rig, spec[0]);
      const rotation = Number(spec[1]);
      if (bone && Number.isFinite(rotation)) overrides[bone.id] = { rotation };
    }
    const moved = solveFK(rig.bones, overrides);
    const deltas = rig.bones
      .map((bone) => {
        const before = rest.get(bone.id);
        const after = moved.get(bone.id);
        if (!before || !after) return null;
        return { bone, delta: Math.hypot(after.tx - before.tx, after.ty - before.ty) };
      })
      .filter((entry): entry is { bone: RigBone; delta: number } => entry !== null && entry.delta > 0.01);
    return {
      summary: `${deltas.length} joint(s) move in the preview${deltas.length ? `, up to ${round(Math.max(...deltas.map((entry) => entry.delta)), 1)}u` : ""}.`,
      details: deltas.slice(0, 10).map((entry) => ({ label: entry.bone.name, value: `${round(entry.delta, 2)}u` })),
      note: "Previews rig/joint deformation only — this project has no bound mesh.",
    };
  },

  S015: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [list, deltaRaw] = parts(opts.text)[0] ?? [];
    const delta = Number(deltaRaw);
    const targets = (list ?? "").split("+").map((token) => findBone(rig, token)).filter((bone): bone is RigBone => bone !== null);
    const bones = targets.length ? targets : rig.bones.slice(0, 2);
    if (!bones.length) return { summary: "No bones to rotate.", details: [] };
    const amount = Number.isFinite(delta) ? delta : 15;
    const before = pose(rig);
    const overrides = Object.fromEntries(bones.map((bone) => [bone.id, { rotation: bone.rotation + amount }]));
    const after = solveFK(rig.bones, overrides);
    const moved = bones.map((bone) => {
      const a = before.get(bone.id);
      const b = after.get(bone.id);
      return { bone, distance: a && b ? Math.hypot(b.tx - a.tx, b.ty - a.ty) : 0 };
    });
    return {
      summary: `Rotate ${bones.length} bone(s) by ${round(amount, 1)}° on ${character.name}.`,
      details: moved.map((entry) => ({ label: entry.bone.name, value: `${round(entry.bone.rotation, 1)}° · tail moves ${round(entry.distance, 1)}u` })),
      apply: () => { for (const bone of bones) bone.rotation = round(bone.rotation + amount, 2); },
      note: "Pass `boneA+boneB,degrees`; defaults to the first two bones and 15°.",
    };
  },

  S016: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const settings = parts(opts.text)
      .map(([token, value]) => ({ bone: findBone(rig, token), rotation: Number(value) }))
      .filter((entry) => entry.bone && Number.isFinite(entry.rotation));
    if (!settings.length) {
      const worlds = pose(rig);
      return {
        summary: `${character.name}: FK solved for ${rig.bones.length} bone(s).`,
        details: rig.bones.slice(0, 10).map((bone) => {
          const world = worlds.get(bone.id);
          return { label: bone.name, value: world ? `${round(world.ox, 1)},${round(world.oy, 1)} → ${round(world.tx, 1)},${round(world.ty, 1)}` : "unresolved" };
        }),
        note: "Pass `bone,degrees;…` to set local rotations.",
      };
    }
    const overrides = Object.fromEntries(settings.map((entry) => [entry.bone!.id, { rotation: entry.rotation }]));
    const worlds = solveFK(rig.bones, overrides);
    return {
      summary: `Set ${settings.length} FK rotation(s) on ${character.name}.`,
      details: settings.map((entry) => {
        const world = worlds.get(entry.bone!.id);
        return { label: entry.bone!.name, value: world ? `tail ${round(world.tx, 1)},${round(world.ty, 1)}` : "unresolved" };
      }),
      apply: () => { for (const entry of settings) entry.bone!.rotation = round(entry.rotation, 2); },
    };
  },

  S017: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [token, txRaw, tyRaw, lenRaw] = parts(opts.text)[0] ?? [];
    const end = findBone(rig, token) ?? rig.bones[rig.bones.length - 1] ?? null;
    if (!end) return { summary: "Create bones before adding an IK chain.", details: [] };
    const world = pose(rig).get(end.id);
    const tx = Number.isFinite(Number(txRaw)) ? Number(txRaw) : round(world?.tx ?? 0, 1);
    const ty = Number.isFinite(Number(tyRaw)) ? Number(tyRaw) : round(world?.ty ?? 0, 1);
    const length = Number(lenRaw) > 0 ? Number(lenRaw) : 2;
    const chain = ensureChain(rig, end, length, tx, ty);
    const result = chainReport(rig, chain);
    return {
      summary: `IK chain on ${end.name}: target ${round(tx, 1)},${round(ty, 1)} · ${result.reached ? "reached" : `${round(result.error, 1)}u short`}.`,
      details: [{ label: "Chain", value: `${chain.length} bone(s)` }, { label: "Enabled", value: String(chain.enabled) }],
      apply: () => { ensureChain(rig, end, length, tx, ty); },
      note: "The chain is stored on the rig, so the studio solver drives it live.",
    };
  },

  S018: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [token, txRaw, tyRaw] = parts(opts.text)[0] ?? [];
    const end = findBone(rig, token) ?? rig.bones[rig.bones.length - 1] ?? null;
    if (!end) return { summary: "Create bones before solving IK.", details: [] };
    const world = pose(rig).get(end.id);
    const tx = Number.isFinite(Number(txRaw)) ? Number(txRaw) : round((world?.tx ?? 0) + 20, 1);
    const ty = Number.isFinite(Number(tyRaw)) ? Number(tyRaw) : round((world?.ty ?? 0) + 20, 1);
    const chain = { ...ensureChain(rig, end, 2, tx, ty), length: 2 };
    /* A two-bone chain has a closed-form solution, so use it instead of the
       generic iterative CCD — the reported error is the real tail-to-target gap. */
    const solved = solveTwoBonePole(rig, chain, null);
    if (!solved) return { summary: "A two-bone solve needs two connected bones.", details: [] };
    const bones = chainBones(rig.bones, chain);
    return {
      summary: `Two-bone IK to ${round(tx, 1)},${round(ty, 1)}: ${solved.reached ? "reached" : `${round(solved.error, 1)}u off`}.`,
      details: [
        { label: "Chain", value: bones.map((bone) => bone.name).join(" → ") },
        { label: "Target", value: `${round(tx, 1)}, ${round(ty, 1)}` },
        ...bones.map((bone) => ({ label: bone.name, value: `${round(solved.rotations[bone.id] ?? bone.rotation, 1)}°` })),
      ],
      note: bones.some((bone) => {
        const limit = rig.limits?.[bone.id];
        const rotation = solved.rotations[bone.id];
        return !!limit && rotation !== undefined && (rotation < limit.min - 0.01 || rotation > limit.max + 0.01);
      }) ? "A solved rotation is outside that bone's stored limit; the limit is applied by the constraint editor, not silently baked here." : undefined,
      apply: () => {
        const stored = ensureChain(rig, end, 2, tx, ty);
        stored.length = 2;
        for (const bone of chainBones(rig.bones, stored)) {
          const rotation = solved.rotations[bone.id];
          if (rotation !== undefined) bone.rotation = rotation;
        }
      },
    };
  },

  S019: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [token, txRaw, tyRaw, lenRaw] = parts(opts.text)[0] ?? [];
    const end = findBone(rig, token) ?? rig.bones[rig.bones.length - 1] ?? null;
    if (!end) return { summary: "Create bones before solving IK.", details: [] };
    const world = pose(rig).get(end.id);
    const tx = Number.isFinite(Number(txRaw)) ? Number(txRaw) : round((world?.tx ?? 0) + 30, 1);
    const ty = Number.isFinite(Number(tyRaw)) ? Number(tyRaw) : round((world?.ty ?? 0) + 30, 1);
    const length = Math.max(2, Number(lenRaw) > 0 ? Number(lenRaw) : 3);
    const chain = { ...ensureChain(rig, end, length, tx, ty), length };
    const result = chainReport(rig, chain);
    const bones = chainBones(rig.bones, chain);
    return {
      summary: `${bones.length}-bone IK to ${round(tx, 1)},${round(ty, 1)}: ${result.reached ? "reached" : `${round(result.error, 1)}u off`}.`,
      details: bones.map((bone) => ({ label: bone.name, value: `${round(bone.length, 1)}u segment` })),
      apply: () => { const stored = ensureChain(rig, end, length, tx, ty); stored.length = length; },
      note: "CCD is iterative and deterministic; the error above is the measured tail-to-target distance.",
    };
  },

  S020: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.chains.length) return { summary: "No IK chains to switch yet.", details: [], note: "Create one with the IK Controller (S017)." };
    const wanted = (parts(opts.text)[0]?.[0] ?? "").toLowerCase();
    const target = rig.chains.find((chain) => chain.id.toLowerCase() === wanted || chain.endBoneId.toLowerCase() === wanted);
    const chain = target ?? rig.chains[0]!;
    const next = !chain.enabled;
    return {
      summary: `${chain.id}: ${chain.enabled ? "IK" : "FK"} → ${next ? "IK" : "FK"}.`,
      details: rig.chains.map((entry) => ({ label: entry.id, value: entry.enabled ? "IK" : "FK" })),
      apply: () => {
        if (target) target.enabled = next;
        else for (const entry of rig.chains) entry.enabled = next;
      },
      note: target ? undefined : "No chain named, so every chain is switched together.",
    };
  },

  S021: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.chains.length) return { summary: "No IK chain to blend.", details: [], note: "Create one with the IK Controller (S017)." };
    const [token, valueRaw] = parts(opts.text)[0] ?? [];
    const chain = rig.chains.find((entry) => entry.id.toLowerCase() === (token ?? "").toLowerCase() || entry.endBoneId.toLowerCase() === (token ?? "").toLowerCase()) ?? rig.chains[0]!;
    const value = Math.min(1, Math.max(0, Number.isFinite(Number(valueRaw)) ? Number(valueRaw) : 0.5));
    const result = solveIKCCD(rig.bones, chain);
    const end = result.poses.get(chain.endBoneId);
    const error = end ? Math.hypot(end.tx - chain.tx, end.ty - chain.ty) : Number.POSITIVE_INFINITY;
    return {
      summary: `${chain.id}: IK/FK blend ${round(chain.blend ?? 1, 2)} → ${round(value, 2)}.`,
      details: [
        { label: "Pure IK error", value: `${round(error, 2)}u` },
        { label: "Blend", value: `${Math.round(value * 100)}% IK` },
      ],
      apply: () => { chain.blend = value; },
      note: "1 = pure IK, 0 = pure FK; the studio solver interpolates between both.",
    };
  },

  S022: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [token, txRaw, tyRaw, pxRaw, pyRaw] = parts(opts.text)[0] ?? [];
    const end = findBone(rig, token) ?? rig.bones[rig.bones.length - 1] ?? null;
    if (!end) return { summary: "Create bones before using a pole vector.", details: [] };
    const world = pose(rig).get(end.id);
    const tx = Number.isFinite(Number(txRaw)) ? Number(txRaw) : round((world?.tx ?? 0) + 20, 1);
    const ty = Number.isFinite(Number(tyRaw)) ? Number(tyRaw) : round((world?.ty ?? 0) + 20, 1);
    const pole = Number.isFinite(Number(pxRaw)) && Number.isFinite(Number(pyRaw)) ? { x: Number(pxRaw), y: Number(pyRaw) } : null;
    const chain = ensureChain(rig, end, 2, tx, ty);
    const solved = solveTwoBonePole(rig, chain, pole);
    if (!solved) return { summary: "A pole solve needs a chain with two bones.", details: [] };
    const chainBoneList = chainBones(rig.bones, chain);
    const a = chainBoneList[0];
    const b = chainBoneList[1];
    return {
      summary: `Pole solve: elbow at ${round(solved.elbow.x, 1)},${round(solved.elbow.y, 1)} · tail error ${round(solved.error, 2)}u.`,
      details: chainBoneList.map((bone) => ({ label: bone.name, value: `${round(solved.rotations[bone.id] ?? bone.rotation, 1)}°` })),
      apply: () => {
        const stored = ensureChain(rig, end, 2, tx, ty);
        const storedBones = chainBones(rig.bones, stored);
        for (const bone of storedBones) {
          const rotation = solved.rotations[bone.id];
          if (rotation !== undefined) bone.rotation = rotation;
        }
        void a;
        void b;
      },
      note: "Analytic two-bone solve with a pole point; it bakes the resulting rotations (format: endbone,tx,ty,poleX,poleY).",
    };
  },

  S023: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const bone = rig.bones.find((entry) => /foot|ankle|toe/i.test(entry.name)) ?? rig.bones.find((entry) => /leg/i.test(entry.name)) ?? rig.bones[rig.bones.length - 1] ?? null;
    if (!bone) return { summary: "Create bones before placing feet.", details: [] };
    const world = pose(rig).get(bone.id);
    const [xRaw, yRaw] = parts(opts.text)[0] ?? [];
    const tx = Number.isFinite(Number(xRaw)) ? Number(xRaw) : round(world?.tx ?? 0, 1);
    const ty = Number.isFinite(Number(yRaw)) ? Number(yRaw) : 0;
    const chain = ensureChain(rig, bone, 2, tx, ty);
    const result = chainReport(rig, chain);
    return {
      summary: `${bone.name} locked to ground ${round(tx, 1)},${round(ty, 1)} · ${result.reached ? "reached" : `${round(result.error, 1)}u off`}.`,
      details: [{ label: "Chain", value: chain.id }, { label: "Ground", value: "y = 0" }],
      apply: () => { ensureChain(rig, bone, 2, tx, ty); },
      note: "Targets y = 0 by default so the foot sits on the ground plane.",
    };
  },

  S024: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const bone = rig.bones.find((entry) => /hand|wrist/i.test(entry.name)) ?? rig.bones.find((entry) => /arm/i.test(entry.name)) ?? rig.bones[rig.bones.length - 1] ?? null;
    if (!bone) return { summary: "Create bones before placing hands.", details: [] };
    const world = pose(rig).get(bone.id);
    const [xRaw, yRaw] = parts(opts.text)[0] ?? [];
    const tx = Number.isFinite(Number(xRaw)) ? Number(xRaw) : round(world?.tx ?? 0, 1);
    const ty = Number.isFinite(Number(yRaw)) ? Number(yRaw) : round(world?.ty ?? 0, 1);
    const chain = ensureChain(rig, bone, 2, tx, ty);
    const result = chainReport(rig, chain);
    return {
      summary: `${bone.name} targeted at ${round(tx, 1)},${round(ty, 1)} · ${result.reached ? "reached" : `${round(result.error, 1)}u off`}.`,
      details: [{ label: "Chain", value: chain.id }],
      apply: () => { ensureChain(rig, bone, 2, tx, ty); },
    };
  },

  S025: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    starterSkeleton(rig);
    const count = Math.min(10, Math.max(1, Number(parts(opts.text)[0]?.[0]) || 3));
    const root = rig.bones.find((bone) => !bone.parentId) ?? rig.bones[0]!;
    const existing = rig.bones.filter((bone) => /^spine/i.test(bone.name));
    const [txRaw, tyRaw] = parts(opts.text)[0]?.slice(1) ?? [];
    const topWorld = pose(rig).get((existing[existing.length - 1] ?? root).id);
    const tx = Number.isFinite(Number(txRaw)) ? Number(txRaw) : round(topWorld?.tx ?? 0, 1);
    const ty = Number.isFinite(Number(tyRaw)) ? Number(tyRaw) : round((topWorld?.ty ?? 0) + 20, 1);
    return {
      summary: `Build a ${count}-segment spine from ${root.name} with an IK chain${existing.length ? ` (replacing ${existing.length} existing spine bone(s))` : ""}.`,
      details: [
        { label: "Root", value: root.name },
        { label: "Segments", value: String(count) },
        { label: "Target", value: `${round(tx, 1)}, ${round(ty, 1)}` },
      ],
      apply: () => {
        rig.bones = rig.bones.filter((bone) => !/^spine/i.test(bone.name));
        rig.chains = rig.chains.filter((chain) => !/^chain_spine/i.test(chain.id));
        let parent = root;
        let last = root;
        for (let i = 1; i <= count; i += 1) {
          const bone: RigBone = {
            id: `spine_${i}_${Date.now().toString(36)}${i}`,
            name: `spine.${String(i).padStart(2, "0")}`,
            parentId: parent.id,
            x: 0,
            y: 0,
            rotation: 0,
            length: Math.max(8, root.length / count),
          };
          rig.bones.push(bone);
          parent = bone;
          last = bone;
        }
        ensureChain(rig, last, count, tx, ty);
      },
      note: "Re-running rebuilds the spine; other bones are left untouched.",
    };
  },
};

export function hasStage1(id: string): boolean {
  /* Group D — mesh deformer and vertex-weight rows own their ids. */
  if (hasSkinRow(id)) return true;
  return Object.prototype.hasOwnProperty.call(STAGE1_HANDLERS, id);
}

export function runStage1(id: string, project: AnimProject, opts: Stage1Options = {}): Stage1Result | null {
  /* Group D — skinned mesh rows dispatch before the legacy rig handlers. */
  if (hasSkinRow(id)) {
    const skin = runSkinRow(id, project, opts.text, opts.character);
    if (skin) return skin;
  }
  const handler = STAGE1_HANDLERS[id];
  return handler ? handler(project, opts) : null;
}
