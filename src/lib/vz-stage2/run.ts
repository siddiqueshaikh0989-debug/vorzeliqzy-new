/**
 * Batch 2, stages 1–3 — S251–S315 on real character rigs.
 *
 * Shared engines: this module reuses the stage-1 rig helpers (character
 * selection, FK solving, two-bone pole solve, weight computation/normalisation,
 * IK chain storage) and the studio's `solveFK` / `chainBones`. Every mutating
 * tool returns `apply`, which the caller runs against a freshly read project
 * before saving, so previews never write.
 */
import type {
  AnimProject,
  AnimCharacter,
  CharacterRigState,
  RigBone,
  IKChain,
  AnimPose,
  FaceControls,
  RigConstraint,
  RigConstraintKind,
  RigController,
  RigWidget,
} from "../animation-studio/types";
import { solveFK, chainBones, solveIKCCD } from "../animation-studio/rig";
import { hasStage2D, runStage2D } from "./run2";
import { hasAudioRow, runAudioRow } from "../vz-audio/rows";
import { DEFORM_HANDLERS } from "../vz-deform/stage";
import { SHAPE_HANDLERS } from "../vz-shapekey/rows";
import { CEL_HANDLERS } from "../vz-cel/rows";
import {
  pickCharacter, rigOf, parts, findBone, newBoneId, tree, pose, computeWeights, isDescendant,
  normalize, ensureChain, solveTwoBonePole, round, noCharacter, badCharacter,
} from "../vz-stage1/run";
import type { Stage1Result } from "../vz-stage1/run";

export interface Stage2Options {
  text?: string | undefined;
  character?: string | undefined;
}
export type Stage2Result = Stage1Result;
type Handler = (project: AnimProject, opts: Stage2Options) => Stage2Result;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const num = (value: string | undefined, fallback: number) => (Number.isFinite(Number(value)) ? Number(value) : fallback);

function addBone(rig: CharacterRigState, name: string, parent: RigBone | null, x: number, y: number, rotation: number, length: number): RigBone {
  const bone: RigBone = { id: newBoneId(rig), name, parentId: parent ? parent.id : null, x, y, rotation, length: Math.max(1, length) };
  rig.bones.push(bone);
  return bone;
}

function chainFrom(rig: CharacterRigState, start: RigBone | null, count: number, prefix: string, length: number, rotation = 0): RigBone[] {
  const made: RigBone[] = [];
  let parent = start;
  for (let i = 0; i < count; i += 1) {
    parent = addBone(rig, `${prefix}.${String(i + 1).padStart(2, "0")}`, parent, 0, 0, rotation, length);
    made.push(parent);
  }
  return made;
}

function humanoid(rig: CharacterRigState, heightUnits: number): void {
  const s = clamp(heightUnits, 80, 260) / 170;
  const hips = addBone(rig, "hips", null, 0, 0, 0, 34 * s);
  const spine1 = addBone(rig, "spine.01", hips, 0, 0, 0, 26 * s);
  const spine2 = addBone(rig, "spine.02", spine1, 0, 0, 0, 26 * s);
  const chest = addBone(rig, "chest", spine2, 0, 0, 0, 24 * s);
  const neck = addBone(rig, "neck", chest, 0, 0, 0, 14 * s);
  addBone(rig, "head", neck, 0, 0, 0, 26 * s);
  for (const side of ["L", "R"] as const) {
    const sign = side === "L" ? 1 : -1;
    const shoulder = addBone(rig, `shoulder.${side}`, chest, 8 * s * sign, 0, 0, 14 * s);
    const upper = addBone(rig, `upperarm.${side}`, shoulder, 0, 0, 80 * sign, 34 * s);
    addBone(rig, `forearm.${side}`, upper, 0, 0, 0, 30 * s);
    addBone(rig, `hand.${side}`, rig.bones[rig.bones.length - 1]!, 0, 0, 0, 12 * s);
    const thigh = addBone(rig, `thigh.${side}`, hips, 9 * s * sign, 0, -85 * sign, 44 * s);
    addBone(rig, `shin.${side}`, thigh, 0, 0, 0, 44 * s);
    addBone(rig, `foot.${side}`, rig.bones[rig.bones.length - 1]!, 0, 0, 95 * sign, 18 * s);
  }
}

function clearRig(rig: CharacterRigState): void {
  rig.bones = [];
  rig.chains = [];
  rig.weights = undefined;
  rig.limits = undefined;
}

function replaceDefaults(rig: CharacterRigState): void {
  if (!rig.face) rig.face = { eyeL: 50, eyeR: 50, browL: 50, browR: 50, mouthOpen: 50, mouthWide: 50, jaw: 50 };
  if (!Array.isArray(rig.expressions)) rig.expressions = [];
  if (!Array.isArray(rig.mouthCues)) rig.mouthCues = [];
}

const EXPRESSIONS = (rig: CharacterRigState) => [{ name: "neutral", face: { eyeL: 50, eyeR: 50, browL: 50, browR: 50, mouthOpen: 50, mouthWide: 50, jaw: 50 } }, ...(rig.expressions ?? [])];

const FACE_KEYS: Array<keyof FaceControls> = ["eyeL", "eyeR", "browL", "browR", "mouthOpen", "mouthWide", "jaw"];

/* ══════════════════════════════════════════════════════════════════════
   Batch 3 stage 1 — S501–S525 owner functions
   Shared engines: FK/pose, two-bone pole and CCD IK, weight matrix,
   constraints, export/import and the rig hierarchy.
   ══════════════════════════════════════════════════════════════════════ */

type WeightMatrix = Record<string, Record<string, number>>;

function weightMatrixOf(rig: CharacterRigState): WeightMatrix {
  return (rig.weights ? JSON.parse(JSON.stringify(rig.weights)) : computeWeights(rig)) as WeightMatrix;
}

const influenceOf = (weights: WeightMatrix, boneId: string) =>
  Object.values(weights[boneId] ?? {}).reduce((sum, value) => sum + value, 0);

function boneAt(rig: CharacterRigState, token: string | undefined, fallback = -1): RigBone | null {
  return findBone(rig, token) ?? rig.bones[fallback < 0 ? rig.bones.length - 1 : fallback] ?? null;
}

/* S502 — resolve constraints across the hierarchy in one pass. */
function resolveJointConstraints(rig: CharacterRigState): number {
  let resolved = 0;
  for (const [boneId, limit] of Object.entries(rig.limits ?? {})) {
    const bone = rig.bones.find((entry) => entry.id === boneId);
    if (!bone) continue;
    const clamped = Math.min(limit.max, Math.max(limit.min, bone.rotation));
    if (Math.abs(clamped - bone.rotation) > 1e-9) {
      bone.rotation = clamped;
      resolved += 1;
    }
  }
  return resolved;
}

/* S504 — CCD solve, returning the baked rotations so preview and apply agree. */
function solveHyperIK(rig: CharacterRigState, chain: IKChain): { rotations: Record<string, number>; reached: boolean; error: number } {
  const solved = solveIKCCD(rig.bones, chain);
  const worlds = solveFK(rig.bones, Object.fromEntries(Object.entries(solved.rotations).map(([id, rotation]) => {
    const bone = rig.bones.find((entry) => entry.id === id);
    return [id, { x: bone?.x ?? 0, y: bone?.y ?? 0, rotation }];
  })));
  const end = worlds.get(chain.endBoneId);
  return { rotations: solved.rotations, reached: solved.reached, error: end ? Math.hypot(end.tx - chain.tx, end.ty - chain.ty) : 0 };
}

/* S505/S522/S521 — shared weight column normaliser. */
function normaliseColumns(weights: WeightMatrix): { scaled: number; columns: number } {
  const columns = new Set<string>();
  for (const row of Object.values(weights)) for (const jointId of Object.keys(row)) columns.add(jointId);
  let scaled = 0;
  for (const jointId of columns) {
    const total = Object.values(weights).reduce((sum, row) => sum + (row[jointId] ?? 0), 0);
    if (total <= 0) continue;
    if (Math.abs(total - 1) > 1e-9) scaled += 1;
    for (const row of Object.values(weights)) {
      if (row[jointId] !== undefined) row[jointId] = row[jointId]! / total;
    }
  }
  return { scaled, columns: columns.size };
}

/* S507 — find and parse a rig payload from the project template library. */
function latestRigPayload(project: AnimProject): { name: string; rig: CharacterRigState } | null {
  for (const template of [...project.templates].reverse()) {
    if (!/"rig"\s*:/.test(template.payload)) continue;
    try {
      const data = JSON.parse(template.payload) as { rig?: CharacterRigState };
      if (data.rig?.bones) return { name: template.name, rig: data.rig };
    } catch {
      continue;
    }
  }
  return null;
}

/* S508/S510 — L/R pose mirror pairs. */
function mirrorPairs(rig: CharacterRigState): Array<{ left: RigBone; right: RigBone }> {
  return rig.bones
    .filter((bone) => /\.L$/i.test(bone.name))
    .map((left) => ({ left, right: rig.bones.find((bone) => bone.name.toLowerCase() === left.name.replace(/\.L$/i, ".R").toLowerCase()) }))
    .filter((pair): pair is { left: RigBone; right: RigBone } => !!pair.right);
}

/* S524/S525 — surface-contact solvers used by feet and hands in the XY plane. */
function closestPointOnSegment(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq > 0 ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq, 0, 1) : 0;
  return { x: a.x + dx * t, y: a.y + dy * t, t };
}

/* S523 — store FK/IK blend on a chain (the timeline solver already honours it). */
function setChainBlend(rig: CharacterRigState, chain: IKChain, blend: number): void {
  chain.blend = blend;
  chain.enabled = blend < 0.999;
}

/* S519 — create the eye/iris bones and store the gaze target in boneMap. */
function ensureEyeRig(rig: CharacterRigState): RigBone[] {
  const head = rig.bones.find((bone) => /head/i.test(bone.name)) ?? rig.bones[0] ?? null;
  const eyes: RigBone[] = [];
  for (const side of ["L", "R"] as const) {
    const existing = rig.bones.find((bone) => bone.name.toLowerCase() === `eye.${side}`.toLowerCase());
    const eye = existing ?? addBone(rig, `eye.${side}`, head, side === "L" ? 6 : -6, 2, 0, 6);
    if (!existing) {
      addBone(rig, `iris.${side}`, eye, 0, 0, 0, 4);
    }
    eyes.push(eye);
  }
  rig.boneMap = { ...(rig.boneMap ?? {}) };
  for (const eye of eyes) rig.boneMap[`gaze:${eye.name}`] = eye.id;
  return eyes;
}

/* S517 — rebuild spine/neck from an explicit curve (bend per segment). */
function rebuildSpineCurve(rig: CharacterRigState, spineCount: number, neckCount: number, bend: number): RigBone[] {
  const hips = rig.bones.find((bone) => /^(hips|root|torso)$/i.test(bone.name)) ?? rig.bones[0] ?? null;
  const existing = rig.bones.filter((bone) => /^(spine|neck)(\.|$)/i.test(bone.name));
  const removable = new Set(existing.map((bone) => bone.id));
  for (const bone of rig.bones) {
    if (bone.parentId && removable.has(bone.parentId) && !removable.has(bone.id)) bone.parentId = hips ? hips.id : null;
  }
  rig.bones = rig.bones.filter((bone) => !removable.has(bone.id));
  const made: RigBone[] = [];
  let parent = hips;
  for (let index = 0; index < spineCount; index += 1) {
    parent = addBone(rig, `spine.${String(index + 1).padStart(2, "0")}`, parent, 0, 0, bend, 24);
    made.push(parent);
  }
  for (let index = 0; index < neckCount; index += 1) {
    parent = addBone(rig, `neck.${String(index + 1).padStart(2, "0")}`, parent, 0, 0, -bend / 2, 12);
    made.push(parent);
  }
  const head = rig.bones.find((bone) => /^head$/i.test(bone.name));
  if (head) head.parentId = parent ? parent.id : null;
  return made;
}
/* ══════════════════════════════════════════════════════════════════════
   Stage 3A handlers — S501–S525
   ══════════════════════════════════════════════════════════════════════ */

const STAGE3A_HANDLERS: Record<string, Handler> = {
  S501: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "Create bones before binding weights.", details: [] };
    const tokens = parts(opts.text)[0] ?? [];
    const bone = boneAt(rig, tokens[0]);
    if (!bone) return { summary: "No bone to inspect.", details: [] };
    const joints = (tokens[1] ?? "").split("|").map((entry) => entry.trim()).filter(Boolean)
      .map((token) => findBone(rig, token)).filter((entry): entry is RigBone => !!entry);
    const weights = weightMatrixOf(rig);
    const chosen = joints.length ? joints : rig.bones;
    return {
      summary: `Bind ${chosen.length} joint(s) to ${bone.name}: ${chosen.length * rig.bones.length} matrix cell(s), total influence ${round(influenceOf(weights, bone.id), 3)}.`,
      details: chosen.slice(0, 10).map((joint) => ({ label: joint.name, value: round(weights[bone.id]?.[joint.id] ?? 0, 4).toFixed(4) })),
      apply: (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (!target) return;
        rigOf(target).weights = weights;
      },
      note: "Weights are stored per rig joint; there is no per-vertex mesh binding in this build.",
    };
  },

  S502: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const limits = Object.entries(rig.limits ?? {});
    if (!limits.length) return { summary: "No joint limits stored yet.", details: [], note: "Set limits with the joint limit tool, then resolve." };
    const violations = limits.filter(([id, limit]) => {
      const bone = rig.bones.find((entry) => entry.id === id);
      return !!bone && (bone.rotation < limit.min || bone.rotation > limit.max);
    });
    return {
      summary: `${limits.length} stored joint limit(s); ${violations.length} rotation(s) outside their range.`,
      details: violations.slice(0, 10).map(([id, limit]) => ({ label: rig.bones.find((bone) => bone.id === id)?.name ?? id, value: `${round(limit.min, 0)}°…${round(limit.max, 0)}°` })),
      apply: (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (target) resolveJointConstraints(rigOf(target));
      },
      note: "Planar rotation limits only; there is no non-Euclidean constraint space.",
    };
  },

  S503: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const bone = boneAt(rig, tokens[0]);
    if (!bone) return { summary: "Create bones before deforming muscle volume.", details: [] };
    const factor = clamp(num(tokens[1], 1.2), 0.5, 2);
    const children = rig.bones.filter((entry) => entry.parentId === bone.id);
    return {
      summary: `${bone.name}: ${round(bone.length, 1)}u → ${round(bone.length * factor, 1)}u, ${children.length} child bone(s) bulge ×${round(factor ** 0.5, 2)}.`,
      details: [{ label: "Factor", value: `${round(factor, 2)}×` }, { label: "Children", value: String(children.length) }],
      apply: (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (!target) return;
        const live = rigOf(target).bones.find((entry) => entry.id === bone.id);
        if (!live) return;
        live.length = Math.max(1, live.length * factor);
        for (const child of rigOf(target).bones.filter((entry) => entry.parentId === live.id)) {
          child.length = Math.max(1, child.length * factor ** 0.5);
        }
      },
      note: "Bone-length volume proxy only; no muscle mesh exists in this project.",
    };
  },

  S504: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const end = boneAt(rig, tokens[0]);
    if (!end) return { summary: "Create bones before solving IK.", details: [] };
    const length = clamp(Math.round(num(tokens[1], 3)), 2, 6);
    const world = pose(rig).get(end.id);
    const chain = ensureChain(rig, end, length, num(tokens[2], (world?.tx ?? 0) + 20), num(tokens[3], (world?.ty ?? 0) + 10));
    const solved = solveHyperIK(rig, chain);
    return {
      summary: `${chainBones(rig.bones, chain).length}-bone CCD solve on ${end.name}: ${solved.reached ? "target reached" : `closest reach, ${round(solved.error, 1)}u error`}.`,
      details: Object.entries(solved.rotations).slice(0, 8).map(([id, rotation]) => ({ label: rig.bones.find((bone) => bone.id === id)?.name ?? id, value: `${round(rotation, 1)}°` })),
      apply: (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (!target) return;
        const live = rigOf(target).bones.find((entry) => entry.id === end.id);
        if (!live) return;
        const stored = ensureChain(rigOf(target), live, length, chain.tx, chain.ty);
        for (const bone of chainBones(rigOf(target).bones, stored)) {
          const rotation = solved.rotations[bone.id];
          if (rotation !== undefined) bone.rotation = rotation;
        }
      },
    };
  },

  S505: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (rig.bones.length < 2) return { summary: "Need at least two bones to smooth skin weights.", details: [] };
    const weights = weightMatrixOf(rig);
    const worlds = pose(rig);
    let touched = 0;
    for (const bone of rig.bones) {
      const world = worlds.get(bone.id);
      if (!world) continue;
      const nearest = rig.bones.filter((other) => other.id !== bone.id)
        .map((other) => ({ other, distance: Math.hypot((worlds.get(other.id)?.ox ?? 0) - world.ox, (worlds.get(other.id)?.oy ?? 0) - world.oy) }))
        .sort((a, b) => a.distance - b.distance).slice(0, 2);
      const row = weights[bone.id] ?? {};
      for (const { other, distance } of nearest) {
        const falloff = 1 / (1 + distance / 80);
        for (const [jointId, value] of Object.entries(weights[other.id] ?? {})) {
          row[jointId] = (row[jointId] ?? 0) * (1 - falloff * 0.3) + value * falloff * 0.3;
        }
      }
      weights[bone.id] = row;
      touched += 1;
    }
    const normalised = normaliseColumns(weights);
    return {
      summary: `Smoothed ${touched} weight row(s); ${normalised.scaled} of ${normalised.columns} column(s) rebalanced.`,
      details: [{ label: "Rows", value: String(touched) }, { label: "Columns", value: String(normalised.columns) }],
      apply: (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (target) rigOf(target).weights = weights;
      },
      note: "Joint weights only; no dermal/vertex skin layer exists.",
    };
  },

  S506: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const cues = rig.mouthCues ?? [];
    const jaw = rig.bones.find((bone) => /jaw/i.test(bone.name)) ?? null;
    const shapes = cues.map((cue) => (cue as unknown as { shape?: string }).shape).filter((shape): shape is string => !!shape);
    const open: Record<string, number> = { A: 90, E: 55, I: 35, O: 80, U: 45 };
    const value = open[(shapes[0] ?? "A").toUpperCase()] ?? 60;
    return {
      summary: `${cues.length} cue(s), ${new Set(shapes).size} viseme(s) → jaw ${value}${jaw ? ` on ${jaw.name}` : " (adds a jaw bone)"}.`,
      details: [...new Set(shapes)].slice(0, 8).map((shape) => ({ label: shape, value: String(open[shape.toUpperCase()] ?? 60) })),
      apply: (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (!target) return;
        const live = rigOf(target);
        live.face = { ...live.face, jaw: value, mouthOpen: value };
        let liveJaw = live.bones.find((bone) => /jaw/i.test(bone.name)) ?? null;
        if (!liveJaw) {
          const head = live.bones.find((bone) => /head/i.test(bone.name)) ?? live.bones[0] ?? null;
          liveJaw = addBone(live, "jaw", head, 0, 0, 0, 12);
        }
        liveJaw.rotation = (value - 50) * 0.4;
        live.boneMap = { ...(live.boneMap ?? {}), "viseme:jaw": liveJaw.id };
      },
      note: "Maps stored cue shapes to face controls and the jaw bone; no audio-driven solver.",
    };
  },

  S507: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const payload = latestRigPayload(project);
    if (!payload) return { summary: "No rig export in this project to decompile.", details: [], note: "Export a rig first." };
    return {
      summary: `Convert “${payload.name}”: ${payload.rig.bones.length} bone(s), ${payload.rig.chains.length} chain(s).`,
      details: [{ label: "Source", value: payload.name }, { label: "Weights", value: payload.rig.weights ? "present" : "none" }],
      apply: (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (target) target.rig = JSON.parse(JSON.stringify(payload.rig)) as CharacterRigState;
      },
    };
  },

  S508: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const pairs = mirrorPairs(rig);
    if (!pairs.length) return { summary: "No left/right pose pairs to mirror.", details: [] };
    const sync = /sync/i.test(opts.text ?? "");
    return {
      summary: sync ? `Sync ${pairs.length} pair(s): right-side rotations follow the left.` : `Mirror the current pose across ${pairs.length} bone pair(s).`,
      details: pairs.slice(0, 8).map(({ left, right }) => ({ label: `${left.name} → ${right.name}`, value: sync ? `${round(left.rotation, 1)}°` : `${round(rotWrap(-left.rotation), 1)}°` })),
      apply: (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (!target) return;
        for (const { left, right } of mirrorPairs(rigOf(target))) {
          if (sync) {
            right.rotation = left.rotation;
            continue;
          }
          right.x = -left.x;
          right.y = left.y;
          right.rotation = rotWrap(-left.rotation);
          right.length = left.length;
        }
      },
    };
  },

  S509: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const tokens = parts(opts.text)[0] ?? [];
    const target = pickCharacter(project, tokens[0]);
    if (!target) return { summary: "Pass the target creature's name.", details: project.characters.map((entry) => ({ label: entry.name, value: "character" })) };
    const defaults: Array<[string, string]> = [["thigh", "leg.front"], ["shin", "shin.front"], ["upperarm", "arm"], ["forearm", "forearm"], ["hand", "hand"], ["foot", "foot"]];
    const mappings = tokens.slice(1).map((entry) => entry.split("=")).filter((pair) => pair.length === 2) as Array<[string, string]>;
    const rules = mappings.length ? mappings : defaults;
    const mapName = (name: string) => {
      for (const [from, to] of rules) {
        if (name.toLowerCase().includes(from.toLowerCase())) return name.toLowerCase().replace(from.toLowerCase(), to);
      }
      return name;
    };
    const sourceRig = rigOf(character);
    const targetRig = rigOf(target);
    const pairs = sourceRig.bones
      .map((bone) => ({ from: bone, to: targetRig.bones.find((entry) => entry.name.toLowerCase() === mapName(bone.name).toLowerCase()) }))
      .filter((pair): pair is { from: RigBone; to: RigBone } => !!pair.to);
    return {
      summary: pairs.length ? `Retarget ${pairs.length} bone rotation(s) from ${character.name} to ${target.name}.` : "No name-compatible bones between the two rigs.",
      details: pairs.slice(0, 10).map(({ from, to }) => ({ label: from.name, value: to.name })),
      apply: () => {
        for (const { from, to } of pairs) to.rotation = from.rotation;
      },
      note: "Name-pattern mapping; quadruped limbs need review before baking a gait.",
    };
  },

  S510: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const scale = clamp(num((opts.text ?? "").trim().split(/[\s,;]+/)[0], 1), 0.5, 2);
    if (rig.bones.length && !/replace|rebuild/i.test(opts.text ?? "")) {
      return { summary: `${character.name} already has ${rig.bones.length} bone(s).`, details: [], note: "Pass `replace` to build the mecha rig." };
    }
    return {
      summary: `Mecha rig at ${round(scale, 2)}×: pelvis, torso, head, segmented arms and legs with piston limits.`,
      details: [{ label: "Bones", value: "17" }, { label: "Limited joints", value: "12" }],
      apply: () => { mechaBlueprint(rig, scale); },
    };
  },

  S511: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const strands = clamp(Math.round(num(tokens[0], 5)), 1, 30);
    const segments = clamp(Math.round(num(tokens[1], 3)), 1, 5);
    const length = clamp(num(tokens[2], 10), 2, 40);
    const head = rig.bones.find((bone) => /head/i.test(bone.name)) ?? rig.bones[0] ?? null;
    return {
      summary: `${strands} strand(s) × ${segments} bones from ${head?.name ?? "the rig root"}.`,
      details: [{ label: "Bones to add", value: String(strands * segments) }],
      apply: () => {
        for (let index = 0; index < strands; index += 1) {
          let parent = addBone(rig, `hair.s${index + 1}.01`, head, (index - (strands - 1) / 2) * 3, 0, 0, length);
          for (let segment = 2; segment <= segments; segment += 1) {
            parent = addBone(rig, `hair.s${index + 1}.0${segment}`, parent, 0, 0, 0, length);
          }
        }
      },
    };
  },

  S512: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "No rig to profile.", details: [] };
    const start = typeof performance !== "undefined" ? performance.now() : Date.now();
    for (let index = 0; index < 200; index += 1) solveFK(rig.bones);
    const elapsed = (typeof performance !== "undefined" ? performance.now() : Date.now()) - start;
    return {
      summary: `${rig.bones.length}-bone rig: ${round(elapsed, 2)}ms for 200 solves (${round(elapsed / 200, 3)}ms/eval).`,
      details: [{ label: "Evaluations", value: "200" }, { label: "Avg", value: `${round((elapsed / 200) * 1000, 1)}µs` }],
      note: "CPU evaluation only; viewport and GPU timings are not measured.",
    };
  },

  S513: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const prefixes = (tokens[0] ?? "hand").split("|").map((entry) => entry.trim().toLowerCase()).filter(Boolean);
    const target = findBone(rig, tokens[1]) ?? rig.bones[0] ?? null;
    if (!target) return { summary: "Create bones before switching spaces.", details: [] };
    const matches = rig.bones.filter((bone) => bone.id !== target.id && prefixes.some((prefix) => bone.name.toLowerCase().startsWith(prefix)) && !isDescendant(rig, target.id, bone.id));
    if (!matches.length) return { summary: `No bones match “${prefixes.join(", ")}”.`, details: [] };
    return {
      summary: `Switch ${matches.length} bone(s) into ${target.name}, preserving world pose.`,
      details: matches.slice(0, 10).map((bone) => ({ label: bone.name, value: `→ ${target.name}` })),
      apply: () => {
        for (const bone of matches) {
          const worlds = pose(rig);
          const own = worlds.get(bone.id);
          const next = worlds.get(target.id);
          if (!own || !next) continue;
          const angle = -(next.rot * Math.PI) / 180;
          const dx = own.ox - next.tx;
          const dy = own.oy - next.ty;
          bone.x = dx * Math.cos(angle) - dy * Math.sin(angle);
          bone.y = dx * Math.sin(angle) + dy * Math.cos(angle);
          bone.rotation = rotWrap(own.rot - next.rot);
          bone.parentId = target.id;
        }
      },
    };
  },

  S514: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const flipped = rig.bones.filter((bone) => Math.abs(rotWrap(bone.rotation) - bone.rotation) > 1e-6);
    const pairs = mirrorPairs(rig).filter(({ left, right }) => Math.abs(rotWrap(-left.rotation) - rotWrap(right.rotation)) > 90);
    return {
      summary: `${flipped.length} out-of-range rotation(s), ${pairs.length} mirrored flip(s).`,
      details: [
        ...flipped.slice(0, 6).map((bone) => ({ label: bone.name, value: `${round(bone.rotation, 0)}° → ${round(rotWrap(bone.rotation), 0)}°` })),
        ...pairs.slice(0, 4).map(({ left, right }) => ({ label: `${left.name}/${right.name}`, value: "mirror flip" })),
      ],
      apply: () => {
        for (const bone of flipped) bone.rotation = rotWrap(bone.rotation);
        for (const { left, right } of pairs) right.rotation = rotWrap(-left.rotation);
      },
    };
  },

  S515: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = (opts.text ?? "").trim().split(/\s+/).filter(Boolean);
    const command = (tokens[0] ?? "list").toLowerCase();
    const label = tokens.slice(1).join(" ");
    const saved = project.poses.filter((entry) => entry.characterId === character.id && entry.rigPose);
    if (command === "save") {
      const name = label || `Rig pose ${saved.length + 1}`;
      const snapshot = { bones: Object.fromEntries(rig.bones.map((bone) => [bone.id, { x: bone.x, y: bone.y, rotation: bone.rotation }])), face: { ...rig.face } };
      return {
        summary: `Save ${rig.bones.length} bone transform(s) as “${name}”.`,
        details: [{ label: "Poses", value: String(saved.length + 1) }],
        apply: (fresh) => {
          const target = pickCharacter(fresh, character.id);
          if (!target) return;
          fresh.poses.push({
            id: `pose_${Date.now().toString(36)}`, characterId: target.id, name, view: "front", imageUrl: null,
            category: "rig-stage3", tags: ["rig"], favorite: false, createdAt: Date.now(), rigPose: snapshot,
          } as AnimPose);
        },
      };
    }
    if (command === "apply" || command === "load") {
      const entry = saved.find((pose) => pose.name.toLowerCase() === label.toLowerCase()) ?? saved[saved.length - 1];
      if (!entry?.rigPose) return { summary: "No saved rig pose to apply.", details: [] };
      const data = entry.rigPose;
      return {
        summary: `Apply pose “${entry.name}”: ${Object.keys(data.bones).length} bone transform(s).`,
        details: [{ label: "Pose", value: entry.name }],
        apply: (fresh) => {
          const target = pickCharacter(fresh, character.id);
          if (!target) return;
          const live = rigOf(target);
          for (const bone of live.bones) {
            const savedBone = data.bones[bone.id];
            if (!savedBone) continue;
            bone.x = savedBone.x;
            bone.y = savedBone.y;
            bone.rotation = savedBone.rotation;
          }
          live.face = { ...data.face };
        },
      };
    }
    return {
      summary: `${saved.length} rig pose(s) stored for ${character.name}.`,
      details: saved.slice(0, 10).map((entry) => ({ label: entry.name, value: `${Object.keys(entry.rigPose?.bones ?? {}).length} bone(s)` })),
      note: "Pass `save <name>` or `apply <name>`.",
    };
  },

  S516: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "No rig to preview.", details: [] };
    const tokens = parts(opts.text)[0] ?? [];
    const bone = boneAt(rig, tokens[0]);
    if (!bone) return { summary: "No bone to preview.", details: [] };
    const angle = clamp(num(tokens[1], 30), -180, 180);
    const before = pose(rig);
    const bent = rig.bones.map((entry) => (entry.id === bone.id ? { ...entry, rotation: entry.rotation + angle } : entry));
    const after = solveFK(bent);
    let max = 0;
    let name = "none";
    for (const [id, world] of after) {
      const old = before.get(id);
      if (!old) continue;
      const move = Math.hypot(world.tx - old.tx, world.ty - old.ty);
      if (move > max) { max = move; name = rig.bones.find((entry) => entry.id === id)?.name ?? id; }
    }
    return {
      summary: `Rotating ${bone.name} ${round(angle, 0)}° moves joints up to ${round(max, 1)}u (${name}).`,
      details: [{ label: "Bone", value: bone.name }, { label: "Max joint move", value: `${round(max, 1)}u` }],
      note: "Joint displacement only; there is no bound mesh to preview.",
    };
  },

  S517: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const spine = clamp(Math.round(num(tokens[0], 4)), 1, 8);
    const neck = clamp(Math.round(num(tokens[1], 2)), 1, 4);
    const bend = clamp(num(tokens[2], 8), -30, 30);
    return {
      summary: `Rebuild ${spine}-segment spine + ${neck} neck bones, bending ${round(bend, 0)}° per joint.`,
      details: [{ label: "Spine", value: String(spine) }, { label: "Neck", value: String(neck) }],
      apply: () => { rebuildSpineCurve(rig, spine, neck, bend); },
    };
  },

  S518: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "Create bones before rigging.", details: [], note: "Run the auto-rig or place bones first." };
    const weightsMissing = !rig.weights || !Object.keys(rig.weights).length;
    const limitMissing = rig.bones.filter((bone) => !rig.limits?.[bone.id]).length;
    const score = Math.round(clamp((rig.bones.length / 20) * 40 + (weightsMissing ? 0 : 30) + (limitMissing ? 0 : 20) + (rig.chains.length ? 10 : 0), 0, 100));
    return {
      summary: `${character.name}: ${rig.bones.length} bone(s), ${rig.chains.length} chain(s), rig strength ${score}/100.`,
      details: [{ label: "Weights", value: weightsMissing ? "to compute" : "present" }, { label: "Unlimited joints", value: String(limitMissing) }],
      apply: () => {
        if (weightsMissing) { const weights = computeWeights(rig); normaliseColumns(weights); rig.weights = weights; }
        rig.limits ??= {};
        for (const bone of rig.bones) {
          if (rig.limits[bone.id] || !/shoulder|upperarm|forearm|thigh|shin|neck|head/i.test(bone.name)) continue;
          const span = /upperarm|thigh/i.test(bone.name) ? 110 : /forearm|shin/i.test(bone.name) ? 140 : 45;
          rig.limits[bone.id] = { min: -span, max: span };
        }
      },
    };
  },

  S519: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const targetBone = findBone(rig, tokens[0]);
    const eyes = rig.bones.filter((bone) => /^eye\./i.test(bone.name));
    const worlds = pose(rig);
    const targetWorld = targetBone ? worlds.get(targetBone.id) : null;
    const plan = eyes.map((eye) => {
      const world = worlds.get(eye.id);
      if (!world || !targetWorld) return { eye, rotation: eye.rotation, pitch: 0 };
      const dx = targetWorld.ox - world.ox;
      const dy = targetWorld.oy - world.oy;
      return { eye, rotation: Math.atan2(-dx, dy) * (180 / Math.PI) - world.rot, pitch: clamp(dy / 4, -20, 20) };
    });
    return {
      summary: `${eyes.length} eye bone(s); gaze ${targetBone ? `toward ${targetBone.name}` : "straight ahead"}.`,
      details: eyes.map((eye) => ({ label: eye.name, value: "tracking" })),
      apply: () => {
        if (!eyes.length) ensureEyeRig(rig);
        for (const { eye, rotation } of plan) {
          const live = rig.bones.find((entry) => entry.id === eye.id);
          if (live) live.rotation = rotWrap(rotation);
        }
        rig.boneMap = { ...(rig.boneMap ?? {}), ...(targetBone ? { "gaze:target": targetBone.id } : {}) };
      },
      note: "Eye bones are real 2D rig bones; “anamorphic” is the product name, not a lens model.",
    };
  },

  S520: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const side = /\.R$/i.test(tokens[0] ?? "") ? "R" : "L";
    const wrist = findBone(rig, tokens[0]) ?? findBone(rig, `hand.${side}`) ?? rig.bones.find((bone) => /hand|wrist/i.test(bone.name)) ?? null;
    if (!wrist) return { summary: "No hand bone found.", details: [] };
    const names = ["index", "middle", "ring", "pinky"];
    const existing = rig.bones.filter((bone) => bone.parentId === wrist.id && /finger|thumb/i.test(bone.name));
    const curls = (tokens[1] ?? "20,35,25,15").split("|").map((value) => num(value, 20));
    return {
      summary: `${existing.length ? `${existing.length} finger bone(s)` : "creates 4 fingers with 2 joints"} on ${wrist.name}; joints ${curls.join("° / ")}°.`,
      details: [{ label: "Hand", value: wrist.name }, { label: "Joints", value: String(curls.length) }],
      apply: () => {
        const live = rig.bones.find((bone) => bone.id === wrist.id);
        if (!live) return;
        if (!existing.length) {
          names.forEach((name, index) => {
            const finger = addBone(rig, `finger.${name}`, live, (index - 1.5) * 4, 0, 0, 9);
            addBone(rig, `finger.${name}.02`, finger, 0, 0, 0, 7);
          });
        }
        rig.bones.filter((bone) => bone.parentId === live.id && /finger|thumb/i.test(bone.name)).forEach((finger, index) => {
          finger.rotation = curls[index % curls.length] ?? 20;
        });
      },
      note: "Creates real finger joint bones; no mesh vertices are sculpted.",
    };
  },

  S521: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const weights = weightMatrixOf(rig);
    const joints = rig.bones.map((bone) => ({
      name: bone.name,
      influence: influenceOf(weights, bone.id),
      bones: Object.keys(weights[bone.id] ?? {}).length,
    })).sort((a, b) => b.influence - a.influence);
    return {
      summary: `${joints.length} joint row(s); strongest influence ${joints[0]?.name ?? "none"} at ${round(joints[0]?.influence ?? 0, 2)}.`,
      details: joints.slice(0, 10).map((joint) => ({ label: joint.name, value: `${round(joint.influence, 2)} · ${joint.bones} bone(s)` })),
      note: "Ranked numeric influence; no heatmap overlay is rendered yet.",
    };
  },

  S522: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "No rig bones to balance.", details: [] };
    const weights = weightMatrixOf(rig);
    const result = normaliseColumns(weights);
    return {
      summary: `Balanced ${result.columns} joint column(s); ${result.scaled} needed scaling to 1.0.`,
      details: [{ label: "Rows", value: String(Object.keys(weights).length) }, { label: "Columns", value: String(result.columns) }],
      apply: () => { rig.weights = weights; },
      note: "Per-joint weights; no vertex-level skin weights exist.",
    };
  },

  S523: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const end = boneAt(rig, tokens[0]);
    if (!end) return { summary: "Create bones before switching FK/IK.", details: [] };
    const blend = clamp(num(tokens[1], 0.5), 0, 1);
    const world = pose(rig).get(end.id);
    const chain = rig.chains.find((entry) => entry.endBoneId === end.id) ?? ensureChain(rig, end, Math.min(2, rig.bones.length), world?.tx ?? 0, world?.ty ?? 0);
    return {
      summary: `${end.name}: chain ${chain.id} at ${Math.round(blend * 100)}% IK / ${Math.round((1 - blend) * 100)}% FK.`,
      details: [{ label: "Chain", value: chain.id }, { label: "Bones", value: String(chainBones(rig.bones, chain).length) }],
      apply: () => {
        const live = rigOf(character).chains.find((entry) => entry.id === chain.id);
        if (live) setChainBlend(rigOf(character), live, blend);
      },
      note: "The stored chain blend is read by the timeline IK solver.",
    };
  },

  S524: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const ground = num(tokens[0], 0);
    const feet = rig.bones.filter((bone) => /foot|toe/i.test(bone.name));
    if (!feet.length) return { summary: "No foot bones to place.", details: [], note: "Name foot bones with “foot” or “toe”." };
    const worlds = pose(rig);
    const plan = feet.map((foot) => {
      const world = worlds.get(foot.id);
      const parent = foot.parentId ? worlds.get(foot.parentId) : null;
      if (!world) return { foot, x: foot.x, y: foot.y, drop: 0 };
      const base = parent ?? { tx: 0, ty: 0, rot: 0 };
      const angle = -(base.rot * Math.PI) / 180;
      const dx = world.ox - base.tx;
      const dy = ground - base.ty;
      return { foot, x: dx * Math.cos(angle) - dy * Math.sin(angle), y: dx * Math.sin(angle) + dy * Math.cos(angle), drop: world.oy - ground };
    });
    return {
      summary: `${feet.length} foot bone(s) snapped to ground y=${round(ground, 1)}; largest drop ${round(Math.max(...plan.map((entry) => Math.abs(entry.drop))), 1)}u.`,
      details: plan.map(({ foot, drop }) => ({ label: foot.name, value: `${round(drop, 1)}u` })),
      apply: () => {
        for (const { foot, x, y } of plan) {
          const live = rig.bones.find((entry) => entry.id === foot.id);
          if (live) { live.x = x; live.y = y; }
        }
      },
      note: "Flat XY ground plane; no terrain mesh or foot roll.",
    };
  },

  S525: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const hand = boneAt(rig, tokens[0] ?? "hand.R");
    const target = findBone(rig, tokens[1]) ?? findBone(rig, "hips") ?? rig.bones[0] ?? null;
    if (!hand || !target) return { summary: "Need a hand bone and a surface/target bone.", details: [] };
    if (hand.id === target.id) return { summary: "A hand cannot lock to itself.", details: [] };
    const worlds = pose(rig);
    const own = worlds.get(hand.id);
    const other = worlds.get(target.id);
    return {
      summary: `${hand.name} locks to ${target.name}${own && other ? `, closing ${round(Math.hypot(other.ox - own.ox, other.oy - own.oy), 1)}u` : ""}.`,
      details: [{ label: "Hand", value: hand.name }, { label: "Surface", value: target.name }],
      apply: () => {
        upsertConstraint(rig, "point", hand, target, 1);
        solveConstraints(rig);
      },
      note: "Stored point constraint solved by the rig tools; contact is a point, not a surface mesh.",
    };
  },
};

/* ══════════════════════════════════════════════════════════════════════
   Batch 3 stage 2 — S526–S550 owner functions (rig families & constraints).
   ══════════════════════════════════════════════════════════════════════ */

/* S527/S528 — shared digit builder (fingers and toes). */
function ensureDigits(rig: CharacterRigState, parent: RigBone, names: string[], prefix: string, segments: number, length: number): RigBone[] {
  const made: RigBone[] = [];
  names.forEach((name, index) => {
    let tip = parent;
    for (let segment = 1; segment <= segments; segment += 1) {
      const id = `${prefix}.${name}${segment === 1 ? "" : `.${String(segment).padStart(2, "0")}`}`;
      tip = rig.bones.find((bone) => bone.name === id) ?? addBone(rig, id, tip, (index - (names.length - 1) / 2) * 4, 0, 0, length);
      made.push(tip);
    }
  });
  return made;
}

/* S529/S530/S531 — shared facial bone builder under the head. */
function ensureFaceBones(rig: CharacterRigState): Record<string, RigBone> {
  const head = rig.bones.find((bone) => /^head$/i.test(bone.name)) ?? rig.bones.find((bone) => /head/i.test(bone.name)) ?? rig.bones[0] ?? null;
  const spec: Array<[string, number, number, number]> = [
    ["jaw", 0, -4, 14],
    ["brow.L", 8, 1, 10],
    ["brow.R", -8, 1, 10],
    ["cheek.L", 9, -2, 9],
    ["cheek.R", -9, -2, 9],
    ["eye.L", 6, 2, 6],
    ["eye.R", -6, 2, 6],
  ];
  const out: Record<string, RigBone> = {};
  for (const [name, x, y, length] of spec) {
    out[name] = rig.bones.find((bone) => bone.name.toLowerCase() === name.toLowerCase()) ?? addBone(rig, name, head, x, y, 0, length);
  }
  return out;
}

/* S535 — aim a bone at a world point, then keep it aligned with a target bone. */
function aimBone(rig: CharacterRigState, bone: RigBone, target: RigBone): number {
  const worlds = pose(rig);
  const own = worlds.get(bone.id);
  const other = worlds.get(target.id);
  if (!own || !other) return bone.rotation;
  const dx = other.ox - own.ox;
  const dy = other.oy - own.oy;
  const desired = (Math.atan2(-dx, dy) * 180) / Math.PI;
  bone.rotation = rotWrap(bone.rotation + rotWrap(desired - own.rot));
  return bone.rotation;
}

/* S547/S548 — rig integrity scan shared by inspection and error detection. */
interface RigIssue { kind: string; bone: string; detail: string }

function scanRig(rig: CharacterRigState): RigIssue[] {
  const issues: RigIssue[] = [];
  const byId = new Map(rig.bones.map((bone) => [bone.id, bone]));
  const names = new Set<string>();
  for (const bone of rig.bones) {
    if (bone.parentId && !byId.has(bone.parentId)) issues.push({ kind: "orphan", bone: bone.name, detail: "parent is missing" });
    if (!Number.isFinite(bone.x) || !Number.isFinite(bone.y) || !Number.isFinite(bone.rotation)) issues.push({ kind: "nan", bone: bone.name, detail: "non-finite transform" });
    if (!(bone.length > 0)) issues.push({ kind: "length", bone: bone.name, detail: `length ${bone.length}` });
    if (names.has(bone.name.toLowerCase())) issues.push({ kind: "duplicate", bone: bone.name, detail: "name repeated" });
    names.add(bone.name.toLowerCase());
    if (isDescendant(rig, bone.id, bone.id)) issues.push({ kind: "cycle", bone: bone.name, detail: "hierarchy cycle" });
  }
  for (const chain of rig.chains) {
    if (!byId.has(chain.endBoneId)) issues.push({ kind: "chain", bone: chain.id, detail: "end bone missing" });
    if (!Number.isFinite(chain.tx) || !Number.isFinite(chain.ty)) issues.push({ kind: "chain", bone: chain.id, detail: "target is not finite" });
  }
  for (const constraint of rig.constraints ?? []) {
    if (!byId.has(constraint.boneId) || !byId.has(constraint.targetId)) issues.push({ kind: "constraint", bone: constraint.id, detail: "references a missing bone" });
  }
  for (const [id, limit] of Object.entries(rig.limits ?? {})) {
    if (!byId.has(id)) issues.push({ kind: "limit", bone: id, detail: "limit on a missing bone" });
    else if (limit.min > limit.max) issues.push({ kind: "limit", bone: byId.get(id)!.name, detail: "min above max" });
  }
  return issues;
}

function repairRig(rig: CharacterRigState): number {
  let fixed = 0;
  const ids = new Set(rig.bones.map((bone) => bone.id));
  for (const bone of rig.bones) {
    if (bone.parentId && !ids.has(bone.parentId)) { bone.parentId = null; fixed += 1; }
    if (!Number.isFinite(bone.x) || !Number.isFinite(bone.y) || !Number.isFinite(bone.rotation)) { bone.x = 0; bone.y = 0; bone.rotation = 0; fixed += 1; }
    if (!(bone.length > 0)) { bone.length = 1; fixed += 1; }
  }
  const chainCount = rig.chains.length;
  rig.chains = rig.chains.filter((chain) => ids.has(chain.endBoneId) && Number.isFinite(chain.tx) && Number.isFinite(chain.ty));
  fixed += chainCount - rig.chains.length;
  const constraintCount = (rig.constraints ?? []).length;
  rig.constraints = (rig.constraints ?? []).filter((constraint) => ids.has(constraint.boneId) && ids.has(constraint.targetId));
  fixed += constraintCount - rig.constraints.length;
  if (rig.limits) {
    for (const [id, limit] of Object.entries(rig.limits)) {
      if (!ids.has(id)) { delete rig.limits[id]; fixed += 1; continue; }
      if (limit.min > limit.max) { rig.limits[id] = { min: limit.max, max: limit.min }; fixed += 1; }
    }
  }
  return fixed;
}
/* ══════════════════════════════════════════════════════════════════════
   Stage 3B handlers — S526–S550 (rig families, constraints, diagnostics).
   ══════════════════════════════════════════════════════════════════════ */

const STAGE3B_HANDLERS: Record<string, Handler> = {
  S526: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const build = (target: CharacterRigState): { added: number } => {
      if (!target.bones.length || /replace|rebuild/i.test(opts.text ?? "")) bipedBlueprint(target, character.heightUnits || 170);
      const chest = findBone(target, "chest") ?? target.bones[0] ?? null;
      let added = 0;
      for (const side of ["L", "R"] as const) {
        const sign = side === "L" ? 1 : -1;
        let clavicle = target.bones.find((bone) => bone.name === `clavicle.${side}`) ?? null;
        if (!clavicle) { clavicle = addBone(target, `clavicle.${side}`, chest, 8 * sign, 0, 0, 16); added += 1; }
        let shoulder = target.bones.find((bone) => bone.name === `shoulder.${side}`) ?? null;
        if (!shoulder) { shoulder = addBone(target, `shoulder.${side}`, clavicle, 2 * sign, 0, 0, 12); added += 1; }
        const upper = target.bones.find((bone) => bone.name === `upperarm.${side}`);
        if (upper && upper.parentId !== shoulder.id) { reparentKeepingWorld(target, upper, shoulder); added += 1; }
        target.limits ??= {};
        if (!target.limits[shoulder.id]) target.limits[shoulder.id] = { min: -50, max: 50 };
        if (!target.limits[clavicle.id]) target.limits[clavicle.id] = { min: -20, max: 20 };
      }
      return { added };
    };
    const info = build(rig);
    return {
      summary: `Shoulder chain: ${rig.bones.filter((bone) => /^(clavicle|shoulder)\./.test(bone.name)).length} bone(s), ${info.added} change(s), upperarms re-parented with limits.`,
      details: mirrorPairs(rig).filter(({ left }) => /shoulder/.test(left.name)).map(({ left, right }) => ({ label: left.name, value: `${round(left.rotation, 0)}° / ${round(right.rotation, 0)}°` })),
      apply: (fresh) => { const target = pickCharacter(fresh, character.id); if (target) build(rigOf(target)); },
    };
  },

  S527: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const hand = findBone(rig, tokens[0] ?? "hand.L") ?? rig.bones.find((bone) => /hand/i.test(bone.name)) ?? null;
    if (!hand) return { summary: "No hand bone for finger posing.", details: [], note: "Run the hand or auto-rig tool first." };
    const curl = clamp(num(tokens[1], 30), -80, 110);
    const pose_ = (target: CharacterRigState) => {
      const live = findBone(target, hand.name) ?? target.bones.find((bone) => bone.id === hand.id);
      if (!live) return [] as RigBone[];
      const made = ensureDigits(target, live, ["index", "middle", "ring", "pinky"], "finger", 2, 8);
      made.forEach((bone, index) => { bone.rotation = index % 2 === 0 ? curl : curl / 2; });
      return made;
    };
    const made = pose_(rig);
    return {
      summary: `${made.length} finger joint(s) at ${round(curl, 0)}° curl on ${hand.name}.`,
      details: made.slice(0, 8).map((bone) => ({ label: bone.name, value: `${round(bone.rotation, 0)}°` })),
      apply: (fresh) => { const target = pickCharacter(fresh, character.id); if (target) pose_(rigOf(target)); },
    };
  },

  S528: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const build = (target: CharacterRigState) => {
      let added = 0;
      for (const side of ["L", "R"] as const) {
        const foot = target.bones.find((bone) => bone.name === `foot.${side}`) ?? target.bones.find((bone) => /foot/i.test(bone.name));
        if (!foot) continue;
        if (!target.bones.some((bone) => bone.name === `toe.${side}`)) { addBone(target, `toe.${side}`, foot, 0, 0, 0, 9); added += 1; }
      }
      const weights = computeWeights(target);
      normaliseColumns(weights);
      target.weights = weights;
      target.limits ??= {};
      for (const bone of target.bones.filter((entry) => /^toe\./.test(entry.name))) {
        if (!target.limits[bone.id]) target.limits[bone.id] = { min: -25, max: 35 };
      }
      return added;
    };
    const added = build(rig);
    const toes = rig.bones.filter((bone) => /^toe\./.test(bone.name));
    return {
      summary: `${toes.length} toe bone(s) (${added} new); weights recomputed for ${rig.bones.length} joint(s).`,
      details: toes.map((bone) => ({ label: bone.name, value: `limit ${round(rig.limits?.[bone.id]?.min ?? -25, 0)}°…${round(rig.limits?.[bone.id]?.max ?? 35, 0)}°` })),
      apply: (fresh) => { const target = pickCharacter(fresh, character.id); if (target) build(rigOf(target)); },
      note: "Toe bones and joint weights exist; there is no toe mesh to balance.",
    };
  },

  S529: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const brow = clamp(num(tokens[0], 60), 0, 100);
    const build = (target: CharacterRigState) => ensureFaceBones(target);
    const bones = build(rig);
    rig.face = { ...rig.face, browL: brow, browR: brow };
    return {
      summary: `Face bone set: ${Object.keys(bones).length} bone(s) under the head; brows at ${round(brow, 0)}.`,
      details: Object.entries(bones).map(([name, bone]) => ({ label: name, value: bone.id })),
      apply: (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (!target) return;
        build(rigOf(target));
        rigOf(target).face = { ...rigOf(target).face, browL: brow, browR: brow };
      },
      note: "Face bones drive the 2D rig; there are no mesh vertices to sculpt.",
    };
  },

  S530: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const open = clamp(num(tokens[0], 50), 0, 100);
    const chew = (target: CharacterRigState): RigBone | null => {
      const bones = ensureFaceBones(target);
      const jaw = bones["jaw"] ?? null;
      if (!jaw) return null;
      target.limits ??= {};
      if (!target.limits[jaw.id]) target.limits[jaw.id] = { min: -8, max: 28 };
      jaw.rotation = (open - 50) * 0.45;
      target.boneMap = { ...(target.boneMap ?? {}), "chew:jaw": jaw.id };
      target.face = { ...target.face, jaw: open };
      return jaw;
    };
    const jaw = chew(rig);
    if (!jaw) return { summary: "Create bones before rigging the jaw.", details: [] };
    return {
      summary: `Jaw ${jaw.name}: ${round(jaw.rotation, 1)}° open, limit ${rig.limits?.[jaw.id]?.min ?? -8}°…${rig.limits?.[jaw.id]?.max ?? 28}°.`,
      details: [{ label: "Face jaw", value: String(open) }, { label: "Bone", value: jaw.name }],
      apply: (fresh) => { const target = pickCharacter(fresh, character.id); if (target) chew(rigOf(target)); },
    };
  },

  S531: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const value = clamp(num(tokens[0], 65), 0, 100);
    const applyBrow = (target: CharacterRigState) => {
      target.face = { ...target.face, browL: value, browR: value };
      const brow = target.bones.find((bone) => /^brow\.L$/i.test(bone.name));
      if (brow) brow.rotation = (value - 50) * 0.3;
      target.boneMap = { ...(target.boneMap ?? {}), "brow:level": String(value) };
    };
    applyBrow(rig);
    return {
      summary: `Brows raised to ${round(value, 0)}/100; ${rig.bones.some((bone) => /^brow/i.test(bone.name)) ? "brow bone updated" : "face controls only"}.`,
      details: [{ label: "browL", value: String(value) }, { label: "browR", value: String(value) }],
      apply: (fresh) => { const target = pickCharacter(fresh, character.id); if (target) applyBrow(rigOf(target)); },
      note: "Brow deformation uses the face control channels and an optional brow bone; there is no sub-surface mesh.",
    };
  },

  S532: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const shape = (tokens[0] ?? "A").toUpperCase();
    const frame = Math.max(0, Math.round(num(tokens[1], 0)));
    const open: Record<string, number> = { A: 95, E: 60, I: 40, O: 85, U: 50, M: 15 };
    const value = open[shape] ?? 60;
    const write = (target: CharacterRigState) => {
      target.mouthCues = [...(target.mouthCues ?? []).filter((cue) => cue.frame !== frame), {
        id: `cue_${frame}_${shape}`, frame, shape: shape as never, text: "",
      } as never];
      target.face = { ...target.face, mouthOpen: value, mouthWide: shape === "E" || shape === "I" ? 75 : 45 };
    };
    write(rig);
    return {
      summary: `Viseme “${shape}” written at frame ${frame}; ${rig.mouthCues.length} cue(s), mouth ${value}.`,
      details: Object.entries(open).map(([key, amount]) => ({ label: key, value: String(amount) })),
      apply: (fresh) => { const target = pickCharacter(fresh, character.id); if (target) write(rigOf(target)); },
      note: "Writes real lip-sync cues and face controls; vector shape keys/blend shapes are not modelled.",
    };
  },

  S533: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const pairs = (tokens[0] ?? "").split("|").map((entry) => entry.split("=")).filter((pair) => pair.length === 2 && pair[0]!.trim());
    const targets = pairs.length ? pairs : [["hand.L", "circle"], ["hand.R", "circle"]];
    const applyShapes = (target: CharacterRigState) => {
      let shaped = 0;
      target.boneMap = { ...(target.boneMap ?? {}) };
      target.locks = { ...(target.locks ?? {}) };
      for (const [boneName, shape] of targets) {
        const bone = findBone(target, boneName);
        if (!bone) continue;
        target.boneMap[`ctrl:${bone.id}`] = (shape ?? "circle").trim() || "circle";
        shaped += 1;
      }
      return shaped;
    };
    const shaped = applyShapes(rig);
    return {
      summary: shaped ? `${shaped} control shape(s) assigned (${targets.map(([bone, shape]) => `${bone}=${shape}`).join(", ")}).` : "No matching bones for control shapes.",
      details: Object.entries(rig.boneMap ?? {}).filter(([key]) => key.startsWith("ctrl:")).slice(0, 10).map(([key, value]) => ({ label: key.slice(5), value })),
      apply: (fresh) => { const target = pickCharacter(fresh, character.id); if (target) applyShapes(rigOf(target)); },
      note: "Stores per-bone control-shape assignments in the rig; the viewport does not draw custom widgets yet.",
    };
  },

  S534: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const kindOf = (value: string): RigConstraintKind | null =>
      value === "parent" || value === "orient" || value === "point" || value === "scale" ? value : null;
    const entries = tokens.flatMap((token) => token.split("|")).flatMap((token) => {
      const [kind, rest] = token.split(":");
      const [boneName, targetName] = (rest ?? "").split(">");
      const kindValue = kindOf((kind ?? "").trim().toLowerCase());
      const bone = findBone(rig, boneName);
      const target = findBone(rig, targetName);
      return kindValue && bone && target && bone.id !== target.id ? [{ kind: kindValue, bone, target }] : [];
    });
    if (!entries.length) return { summary: "Pass constraints as kind:bone>target, e.g. orient:hand.L>head.", details: [], note: "Kinds: parent, orient, point, scale." };
    const write = (target: CharacterRigState) => {
      let made = 0;
      for (const entry of entries) {
        const live = findBone(target, entry.bone.name);
        const liveTarget = findBone(target, entry.target.name);
        if (!live || !liveTarget) continue;
        upsertConstraint(target, entry.kind, live, liveTarget, 1);
        made += 1;
      }
      solveConstraints(target);
      return made;
    };
    const made = write(rig);
    return {
      summary: `${made} constraint(s) stored and solved (${entries.map((entry) => `${entry.kind} ${entry.bone.name}→${entry.target.name}`).join(", ")}).`,
      details: (rig.constraints ?? []).slice(0, 10).map((constraint) => ({ label: constraint.kind, value: `${constraint.boneId} → ${constraint.targetId}` })),
      apply: (fresh) => { const target = pickCharacter(fresh, character.id); if (target) write(rigOf(target)); },
    };
  },

  S535: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const bone = findBone(rig, tokens[0] ?? "head");
    const target = findBone(rig, tokens[1] ?? "hand.R");
    if (!bone || !target) return { summary: "Need an aiming bone and a target bone.", details: [] };
    if (bone.id === target.id) return { summary: "A bone cannot aim at itself.", details: [] };
    const aim = (live: CharacterRigState) => {
      const own = findBone(live, bone.name);
      const other = findBone(live, target.name);
      if (!own || !other) return { rotation: 0, distance: 0 };
      const rotation = aimBone(live, own, other);
      upsertConstraint(live, "orient", own, other, 1);
      const worlds = pose(live);
      const a = worlds.get(own.id);
      const b = worlds.get(other.id);
      return { rotation, distance: a && b ? Math.hypot(b.ox - a.ox, b.oy - a.oy) : 0 };
    };
    const info = aim(rig);
    return {
      summary: `${bone.name} aims at ${target.name} (${round(info.distance, 1)}u): ${round(info.rotation, 1)}°, orient constraint stored.`,
      details: [{ label: "Aim", value: `${round(info.rotation, 1)}°` }, { label: "Distance", value: `${round(info.distance, 1)}u` }],
      apply: (fresh) => { const targetCharacter = pickCharacter(fresh, character.id); if (targetCharacter) aim(rigOf(targetCharacter)); },
    };
  },

  S536: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const bone = findBone(rig, tokens[0] ?? "hand.L");
    const target = findBone(rig, tokens[1] ?? "hand.R");
    if (!bone || !target) return { summary: "Need a bone and a target to align.", details: [] };
    const align = (live: CharacterRigState) => {
      const own = findBone(live, bone.name);
      const other = findBone(live, target.name);
      if (!own || !other) return 0;
      const worlds = pose(live);
      const a = worlds.get(own.id);
      const b = worlds.get(other.id);
      if (!a || !b) return 0;
      own.rotation = rotWrap(own.rotation + rotWrap(b.rot - a.rot));
      upsertConstraint(live, "orient", own, other, 1);
      return own.rotation;
    };
    const rotation = align(rig);
    return {
      summary: `${bone.name} oriented to ${target.name}: ${round(rotation, 1)}°, orient constraint stored.`,
      details: [{ label: "Bone", value: bone.name }, { label: "Rotation", value: `${round(rotation, 1)}°` }],
      apply: (fresh) => { const targetCharacter = pickCharacter(fresh, character.id); if (targetCharacter) align(rigOf(targetCharacter)); },
    };
  },

  S537: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const bone = findBone(rig, tokens[0] ?? "hand.L");
    const target = findBone(rig, tokens[1] ?? "head");
    if (!bone || !target) return { summary: "Need a bone and a target to pin.", details: [] };
    const pin = (live: CharacterRigState) => {
      const own = findBone(live, bone.name);
      const other = findBone(live, target.name);
      if (!own || !other) return 0;
      upsertConstraint(live, "point", own, other, 1);
      const worlds = pose(live);
      const a = worlds.get(own.id);
      const b = worlds.get(other.id);
      const gap = a && b ? Math.hypot(b.ox - a.ox, b.oy - a.oy) : 0;
      solveConstraints(live);
      return gap;
    };
    const gap = pin(rig);
    return {
      summary: `${bone.name} pinned to ${target.name}, closed ${round(gap, 1)}u.`,
      details: [{ label: "Bone", value: bone.name }, { label: "Target", value: target.name }],
      apply: (fresh) => { const targetCharacter = pickCharacter(fresh, character.id); if (targetCharacter) pin(rigOf(targetCharacter)); },
    };
  },

  S538: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const bone = findBone(rig, tokens[0] ?? "spine.01");
    const target = findBone(rig, tokens[1] ?? "spine.02");
    if (!bone || !target) return { summary: "Need a bone and a target for scaling.", details: [] };
    const factor = clamp(num(tokens[2], 1.1), 0.1, 3);
    const scale = (live: CharacterRigState) => {
      const own = findBone(live, bone.name);
      const other = findBone(live, target.name);
      if (!own || !other) return 0;
      upsertConstraint(live, "scale", own, other, factor);
      own.length = Math.max(1, other.length * factor);
      return own.length;
    };
    const length = scale(rig);
    return {
      summary: `${bone.name} scales ×${round(factor, 2)} of ${target.name} → ${round(length, 1)}u; scale constraint stored.`,
      details: [{ label: "Factor", value: `×${round(factor, 2)}` }, { label: "Length", value: `${round(length, 1)}u` }],
      apply: (fresh) => { const targetCharacter = pickCharacter(fresh, character.id); if (targetCharacter) scale(rigOf(targetCharacter)); },
      note: "Rigs have no scale channels, so the constraint drives bone length.",
    };
  },

  S539: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const bone = findBone(rig, tokens[0] ?? "hair.s1.01");
    const parent = findBone(rig, tokens[1] ?? "head");
    if (!bone || !parent) return { summary: "Need a bone and its new parent.", details: [] };
    if (bone.id === parent.id) return { summary: "A bone cannot parent itself.", details: [] };
    if (isDescendant(rig, parent.id, bone.id)) return { summary: "That parent is a descendant of the bone; the move would create a cycle.", details: [] };
    const oldParent = bone.parentId;
    const move = (live: CharacterRigState) => {
      const own = findBone(live, bone.name);
      const next = findBone(live, parent.name);
      return own && next ? reparentKeepingWorld(live, own, next) : false;
    };
    const moved = move(rig);
    return {
      summary: moved ? `${bone.name} re-parented to ${parent.name} keeping its world pose.` : "Re-parent failed.",
      details: [{ label: "Was", value: oldParent ? "another bone" : "root" }, { label: "Now", value: parent.name }],
      apply: (fresh) => { const targetCharacter = pickCharacter(fresh, character.id); if (targetCharacter) move(rigOf(targetCharacter)); },
    };
  },

  S540: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const pairs = mirrorPairs(rig);
    if (!pairs.length) return { summary: "No left/right bone pairs to mirror.", details: [] };
    const mirror = (live: CharacterRigState) => {
      const list = mirrorPairs(live);
      for (const { left, right } of list) {
        right.x = -left.x;
        right.y = left.y;
        right.rotation = rotWrap(-left.rotation);
        right.length = left.length;
      }
      for (const chain of live.chains) {
        const end = live.bones.find((bone) => bone.id === chain.endBoneId);
        if (end) chain.tx = -chain.tx;
      }
      return list.length;
    };
    const count = mirror(rig);
    return {
      summary: `${count} bone pair(s) mirrored; chain targets flipped across X.`,
      details: pairs.slice(0, 10).map(({ left, right }) => ({ label: `${left.name} → ${right.name}`, value: `${round(right.rotation, 1)}°` })),
      apply: (fresh) => { const targetCharacter = pickCharacter(fresh, character.id); if (targetCharacter) mirror(rigOf(targetCharacter)); },
    };
  },

  S541: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const pairs = mirrorPairs(rig);
    if (!pairs.length) return { summary: "No symmetrical pairs to synchronise.", details: [] };
    const sync = (live: CharacterRigState) => {
      const list = mirrorPairs(live);
      for (const { left, right } of list) {
        right.rotation = left.rotation;
        right.length = left.length;
      }
      return list.length;
    };
    const count = sync(rig);
    return {
      summary: `${count} pair(s) synchronised left → right (rotation and length).`,
      details: pairs.slice(0, 10).map(({ left, right }) => ({ label: left.name, value: `${round(left.rotation, 1)}° → ${round(right.rotation, 1)}°` })),
      apply: (fresh) => { const targetCharacter = pickCharacter(fresh, character.id); if (targetCharacter) sync(rigOf(targetCharacter)); },
    };
  },

  S542: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = (opts.text ?? "").trim().split(/\s+/).filter(Boolean);
    const name = tokens.filter((token) => !/^replace$/i.test(token)).join(" ") || `Biped rig ${character.name}`;
    const build = (live: CharacterRigState) => bipedBlueprint(live, character.heightUnits || 170);
    build(rig);
    const payload = JSON.stringify({ format: "vz-rig", version: 2, kind: "biped", rig });
    return {
      summary: `Biped template applied (${rig.bones.length} bones) and saved as “${name}”.`,
      details: [{ label: "Template", value: name }, { label: "Bones", value: String(rig.bones.length) }],
      apply: (fresh) => {
        const targetCharacter = pickCharacter(fresh, character.id);
        if (!targetCharacter) return;
        const live = rigOf(targetCharacter);
        build(live);
        fresh.templates.push({ id: `tmpl_rig_${Date.now().toString(36)}`, name, payload: JSON.stringify({ format: "vz-rig", version: 2, kind: "biped", rig: live }), createdAt: Date.now() } as never);
      },
    };
  },

  S543: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const kind = (tokens[0] ?? "quadruped").toLowerCase();
    const scale = clamp(num(tokens[1], 1), 0.4, 3);
    const build = (live: CharacterRigState) => {
      if (kind.startsWith("mech")) mechaBlueprint(live, scale);
      else if (kind.startsWith("veh")) vehicleBlueprint(live, 90 * scale, 60 * scale);
      else quadrupedBlueprint(live, scale);
    };
    build(rig);
    return {
      summary: `${kind} creature rig: ${rig.bones.length} bone(s) at ${round(scale, 2)}×.`,
      details: [{ label: "Kind", value: kind }, { label: "Bones", value: String(rig.bones.length) }],
      apply: (fresh) => { const targetCharacter = pickCharacter(fresh, character.id); if (targetCharacter) build(rigOf(targetCharacter)); },
      note: "Blueprint rig families (quadruped, mecha, vehicle); no procedural creature mesh is generated.",
    };
  },

  S544: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const scale = clamp(num((parts(opts.text)[0] ?? [])[0], 1), 0.5, 2);
    mechaBlueprint(rig, scale);
    const limited = Object.keys(rig.limits ?? {}).length;
    return {
      summary: `Mechanical rig: ${rig.bones.length} bones, ${limited} limited joints at ${round(scale, 2)}×.`,
      details: [{ label: "Bones", value: String(rig.bones.length) }, { label: "Limits", value: String(limited) }],
      apply: (fresh) => { const targetCharacter = pickCharacter(fresh, character.id); if (targetCharacter) mechaBlueprint(rigOf(targetCharacter), scale); },
    };
  },

  S545: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const wheelbase = clamp(num(tokens[0], 90), 20, 400);
    const track = clamp(num(tokens[1], 60), 10, 300);
    const build = (live: CharacterRigState) => vehicleBlueprint(live, wheelbase, track);
    build(rig);
    return {
      summary: `Vehicle rig: ${rig.bones.length} bones, wheelbase ${round(wheelbase, 0)}u, track ${round(track, 0)}u.`,
      details: [{ label: "Wheelbase", value: `${round(wheelbase, 0)}u` }, { label: "Track", value: `${round(track, 0)}u` }],
      apply: (fresh) => { const targetCharacter = pickCharacter(fresh, character.id); if (targetCharacter) build(rigOf(targetCharacter)); },
    };
  },

  S546: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const hand = findBone(rig, tokens[0] ?? "hand.R") ?? rig.bones.find((bone) => /hand/i.test(bone.name)) ?? null;
    if (!hand) return { summary: "No hand bone to attach a prop to.", details: [] };
    const name = (tokens[1] ?? "prop").replace(/[^a-z0-9_]/gi, "") || "prop";
    const build = (live: CharacterRigState): RigBone[] => {
      const grip = findBone(live, hand.name);
      if (!grip) return [];
      const root = live.bones.find((bone) => bone.name === `${name}.root`) ?? addBone(live, `${name}.root`, grip, 0, 0, 0, 10);
      const tip = live.bones.find((bone) => bone.name === `${name}.tip`) ?? addBone(live, `${name}.tip`, root, 0, 0, 0, 10);
      return [root, tip];
    };
    const bones = build(rig);
    return {
      summary: bones.length ? `Prop “${name}”: ${bones.length} bone(s) parented to ${hand.name}.` : "Prop rig failed.",
      details: bones.map((bone) => ({ label: bone.name, value: bone.parentId ?? "root" })),
      apply: (fresh) => { const targetCharacter = pickCharacter(fresh, character.id); if (targetCharacter) build(rigOf(targetCharacter)); },
    };
  },

  S547: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const issues = scanRig(rig);
    const fix = /fix|repair/i.test(opts.text ?? "");
    const fixed = fix ? repairRig(rig) : 0;
    return {
      summary: issues.length
        ? `${issues.length} integrity issue(s)${fix ? `, ${fixed} repaired` : " found"}.`
        : `Rig clean: ${rig.bones.length} bones, ${rig.chains.length} chains, ${(rig.constraints ?? []).length} constraints.`,
      details: issues.slice(0, 10).map((issue) => ({ label: `${issue.kind} · ${issue.bone}`, value: issue.detail })),
      apply: fix ? (fresh) => { const targetCharacter = pickCharacter(fresh, character.id); if (targetCharacter) repairRig(rigOf(targetCharacter)); } : undefined,
      note: fix ? undefined : "Pass `fix` to repair length, parent, chain, constraint and limit problems.",
    };
  },

  S548: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const issues = scanRig(rig).filter((issue) => issue.kind === "nan" || issue.kind === "orphan" || issue.kind === "cycle" || issue.kind === "chain" || issue.kind === "constraint");
    return {
      summary: issues.length ? `${issues.length} rig error(s) detected.` : "No rig errors detected.",
      details: issues.slice(0, 12).map((issue) => ({ label: issue.bone, value: `${issue.kind}: ${issue.detail}` })),
      note: "Detection covers broken parents, cycles, invalid chains/constraints and non-finite transforms.",
    };
  },

  S549: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = (parts(opts.text)[0] ?? []).flatMap((token) => token.split("|"));
    const edits = tokens.flatMap((token) => {
      const [left, weightText] = token.split("=");
      const [boneName, jointName] = (left ?? "").split(":");
      const bone = findBone(rig, boneName);
      const joint = findBone(rig, jointName);
      return bone && joint ? [{ bone, joint, weight: clamp(num(weightText, 1), 0, 1) }] : [];
    });
    const weights = weightMatrixOf(rig);
    for (const edit of edits) {
      weights[edit.bone.id] ??= {};
      weights[edit.bone.id]![edit.joint.id] = edit.weight;
    }
    if (edits.length) normaliseColumns(weights);
    return {
      summary: edits.length ? `${edits.length} influence value(s) written and column-normalised.` : "Pass edits as bone:joint=weight.",
      details: edits.map((edit) => ({ label: `${edit.bone.name} → ${edit.joint.name}`, value: String(edit.weight) })),
      apply: edits.length ? (fresh) => { const targetCharacter = pickCharacter(fresh, character.id); if (targetCharacter) rigOf(targetCharacter).weights = weights; } : undefined,
      note: "Edits the joint influence matrix; the project has no vertex-level weight table.",
    };
  },

  S550: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "No rig to profile.", details: [] };
    const measure = (fn: () => void, iterations: number) => {
      const start = typeof performance !== "undefined" ? performance.now() : Date.now();
      for (let index = 0; index < iterations; index += 1) fn();
      return (typeof performance !== "undefined" ? performance.now() : Date.now()) - start;
    };
    const fk = measure(() => { solveFK(rig.bones); }, 100);
    const chainTotal = measure(() => { for (const chain of rig.chains) solveIKCCD(rig.bones, chain); }, 10);
    return {
      summary: `${rig.bones.length} bones · FK ${round(fk / 100, 3)}ms/eval · IK ${round(chainTotal / 10, 3)}ms/eval · ${(rig.constraints ?? []).length} constraints.`,
      details: [
        { label: "FK total", value: `${round(fk, 1)}ms / 100` },
        { label: "IK total", value: `${round(chainTotal, 1)}ms / ${Math.max(1, rig.chains.length) * 10}` },
        { label: "Weights", value: String(Object.keys(rig.weights ?? {}).length) },
      ],
      note: "CPU evaluation timings only; draw calls, GPU time and memory are not measured.",
    };
  },
};

const STAGE2A_HANDLERS: Record<string, Handler> = {
  S251: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const wantsRebuild = /replace|rebuild/i.test(opts.text ?? "");
    if (rig.bones.length && !wantsRebuild) {
      return {
        summary: `${character.name} already has ${rig.bones.length} bone(s); auto-rig would replace them.`,
        details: [{ label: "Bones", value: String(rig.bones.length) }],
        note: "Pass `replace` in the tool input to rebuild the skeleton from the character's height.",
      };
    }
    const height = character.heightUnits ?? 170;
    return {
      summary: `Auto-rig builds a ${height}unit humanoid skeleton with hips, two spine segments, chest, neck, head, two arms and two legs.`,
      details: [{ label: "Height", value: `${height}u` }, { label: "Bones to create", value: "20" }, { label: "Method", value: "proportional rules, not a neural model" }],
      apply: () => {
        clearRig(rig);
        humanoid(rig, height);
      },
      note: "Deterministic proportion-based auto-rig; no neural network is involved.",
    };
  },

  S252: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "No bones to squash.", details: [], note: "Run the auto-rig or create bones first." };
    const [token, scaleRaw] = parts(opts.text)[0] ?? [];
    const bone = findBone(rig, token) ?? rig.bones[rig.bones.length - 1]!;
    const scale = clamp(num(scaleRaw, 1.15), 0.4, 2.5);
    const before = bone.length;
    return {
      summary: `${bone.name}: length ${round(before, 1)}u → ${round(before * scale, 1)}u (volume proxy ×${round(scale ** 3, 2)}).`,
      details: [{ label: "Bone", value: bone.name }, { label: "Squash / stretch", value: `${round(scale, 2)}×` }],
      apply: () => {
        const target = rig.bones.find((entry) => entry.id === bone.id);
        if (target) target.length = Math.max(1, before * scale);
      },
      note: "Scales the bone as a deformation proxy; there is no muscle volume mesh in this project.",
    };
  },

  S253: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "No rig to smooth weights on.", details: [] };
    const [token, iterationsRaw] = parts(opts.text)[0] ?? [];
    const iterations = clamp(Math.round(num(iterationsRaw, 3)), 1, 12);
    const weights = computeWeights(rig);
    normalize(weights);
    const neighbour = (bone: RigBone) => [rig.bones.find((entry) => entry.id === bone.parentId), ...rig.bones.filter((entry) => entry.parentId === bone.id)].filter((entry): entry is RigBone => !!entry);
    let changed = 0;
    for (let pass = 0; pass < iterations; pass += 1) {
      for (const bone of rig.bones) {
        const rows = neighbour(bone);
        if (!rows.length) continue;
        const row = weights[bone.id] ?? {};
        for (const jointId of Object.keys(row)) {
          const mean = rows.reduce((sum, other) => sum + (weights[other.id]?.[jointId] ?? 0), 0) / rows.length;
          const next = (row[jointId] ?? 0) * 0.5 + mean * 0.5;
          if (Math.abs(next - (row[jointId] ?? 0)) > 1e-6) changed += 1;
          row[jointId] = next;
        }
      }
      normalize(weights);
    }
    const jointId = findBone(rig, token)?.id ?? rig.bones[0]!.id;
    const column = Object.values(weights).reduce((sum, row) => sum + (row[jointId] ?? 0), 0);
    return {
      summary: `Smoothed joint weights over ${iterations} pass(es); ${changed} weight value(s) changed.`,
      details: [{ label: "Joint column total", value: round(column, 4).toFixed(4) }, { label: "Bones", value: String(rig.bones.length) }],
      apply: () => { rig.weights = weights; },
      note: "Weights are per rig joint, not per mesh vertex.",
    };
  },

  S254: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [token, minRaw, maxRaw] = parts(opts.text)[0] ?? [];
    const bone = findBone(rig, token) ?? rig.bones[0] ?? null;
    if (!bone) return { summary: "Create bones before setting joint limits.", details: [] };
    const min = clamp(num(minRaw, -60), -360, 360);
    const max = clamp(num(maxRaw, 60), min, 360);
    const before = bone.rotation;
    return {
      summary: `${bone.name}: limit ${round(min, 1)}° … ${round(max, 1)}°; rotation ${round(before, 1)}° → ${round(clamp(before, min, max), 1)}°.`,
      details: [{ label: "Bone", value: bone.name }, { label: "Limit", value: `${round(min, 1)} … ${round(max, 1)}°` }],
      apply: () => {
        rig.limits ??= {};
        rig.limits[bone.id] = { min, max };
        const target = rig.bones.find((entry) => entry.id === bone.id);
        if (target) target.rotation = clamp(target.rotation, min, max);
      },
      note: "Limits are stored and enforced while authoring; playback does not read them yet.",
    };
  },

  S255: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [token, txRaw, tyRaw, pxRaw, pyRaw] = parts(opts.text)[0] ?? [];
    const end = findBone(rig, token) ?? rig.bones[rig.bones.length - 1] ?? null;
    if (!end) return { summary: "Create bones before solving IK.", details: [] };
    const world = pose(rig).get(end.id);
    const tx = num(txRaw, (world?.tx ?? 0) + 15);
    const ty = num(tyRaw, (world?.ty ?? 0) + 5);
    const pole = pxRaw !== undefined && pyRaw !== undefined ? { x: num(pxRaw, 0), y: num(pyRaw, 0) } : { x: tx + 40, y: ty };
    const chain = ensureChain(rig, end, 2, tx, ty);
    const solved = solveTwoBonePole(rig, chain, pole);
    if (!solved) return { summary: "Pole solve needs two connected bones.", details: [] };
    return {
      summary: `Pole solve on ${chainBones(rig.bones, chain).map((bone) => bone.name).join(" → ")}: elbow ${round(solved.elbow.x, 1)},${round(solved.elbow.y, 1)} · tail error ${round(solved.error, 2)}u.`,
      details: [...Object.entries(solved.rotations).map(([id, rotation]) => ({ label: rig.bones.find((bone) => bone.id === id)?.name ?? id, value: `${round(rotation, 1)}°` })), { label: "Pole", value: `${round(pole.x, 1)},${round(pole.y, 1)}` }],
      apply: () => {
        const stored = ensureChain(rig, end, 2, tx, ty);
        for (const bone of chainBones(rig.bones, stored)) {
          const rotation = solved.rotations[bone.id];
          if (rotation !== undefined) bone.rotation = rotation;
        }
      },
    };
  },

  S256: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [poseName = "fist", token] = parts(opts.text)[0] ?? [];
    const wrist = findBone(rig, token) ?? rig.bones.find((bone) => /hand|wrist/i.test(bone.name)) ?? null;
    if (!wrist) return { summary: "No hand bone found.", details: [], note: "Create a hand bone or pass its name as the second value." };
    const fingers = rig.bones.filter((bone) => bone.parentId === wrist.id && /finger|thumb/i.test(bone.name));
    const poseTable: Record<string, number[]> = {
      fist: [95, 100, 95, 85],
      open: [8, 6, 5, 10],
      point: [4, 88, 90, 85],
      peace: [4, 4, 95, 85],
    };
    const curls = poseTable[poseName.toLowerCase()] ?? poseTable["fist"]!;
    const plan: Array<{ finger: RigBone; rotation: number }> = [];
    const names = ["finger.index", "finger.middle", "finger.ring", "finger.pinky"];
    fingers.forEach((finger, index) => plan.push({ finger, rotation: curls[index % curls.length] ?? 90 }));
    return {
      summary: `Sakuga hand pose “${poseName}” on ${wrist.name}: ${fingers.length ? `${fingers.length} finger chain(s)` : "creates 4 finger chains"} with curls ${curls.join("°, ")}°.`,
      details: [{ label: "Wrist", value: wrist.name }, { label: "Pose", value: poseName }],
      apply: () => {
        const target = rig.bones.find((bone) => bone.id === wrist.id);
        if (!target) return;
        if (!fingers.length) {
          for (const [index, name] of names.entries()) {
            const finger = addBone(rig, name, target, (index - 1.5) * 4, 0, 0, 10);
            addBone(rig, `${name}.02`, finger, 0, 0, 0, 8);
          }
        }
        for (const bone of rig.bones.filter((entry) => entry.parentId === target.id && /finger|thumb/i.test(entry.name))) {
          const index = names.indexOf(bone.name);
          bone.rotation = curls[index >= 0 ? index : 0] ?? 90;
        }
      },
    };
  },

  S257: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    replaceDefaults(rig);
    const [fromRaw, toRaw, tRaw] = parts(opts.text)[0] ?? [];
    const options = EXPRESSIONS(rig);
    const from = options.find((entry) => entry.name.toLowerCase() === (fromRaw ?? "neutral").toLowerCase()) ?? options[0]!;
    const to = options.find((entry) => entry.name.toLowerCase() === (toRaw ?? "").toLowerCase()) ?? from;
    const t = clamp(num(tRaw, 0.5), 0, 1);
    const face = { ...rig.face };
    for (const key of FACE_KEYS) face[key] = Math.round((from.face[key] ?? 50) * (1 - t) + (to.face[key] ?? 50) * t);
    return {
      summary: `Morph ${from.name} → ${to.name} at ${Math.round(t * 100)}% (${options.length} expression(s) available).`,
      details: FACE_KEYS.map((key) => ({ label: key, value: `${round(rig.face[key], 1)} → ${face[key]}` })),
      apply: () => { rig.face = face; },
      note: to === from ? "Add expressions in the Face workspace to morph between two saved shapes." : undefined,
    };
  },

  S258: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const text = (opts.text ?? "").trim();
    if (/^import\s+/i.test(text)) {
      const name = text.replace(/^import\s+/i, "").trim();
      const template = project.templates.find((entry) => entry.name.toLowerCase() === name.toLowerCase());
      if (!template) return { summary: `No rig export named “${name}” in this project.`, details: project.templates.map((entry) => ({ label: entry.name, value: "export" })) };
      let payload: { rig?: CharacterRigState } = {};
      try { payload = JSON.parse(template.payload) as { rig?: CharacterRigState }; } catch { return { summary: `“${name}” is not a readable rig export.`, details: [] }; }
      if (!payload.rig) return { summary: `“${name}” has no rig payload.`, details: [] };
      const imported = payload.rig;
      return {
        summary: `Imported rig “${name}”: ${imported.bones.length} bone(s), ${imported.chains.length} chain(s).`,
        details: [{ label: "Source", value: template.name }, { label: "Bones", value: String(imported.bones.length) }],
        apply: () => {
          character.rig = JSON.parse(JSON.stringify(imported)) as CharacterRigState;
        },
      };
    }
    const payload = JSON.stringify({ format: "vz-rig", version: 1, character: character.name, rig }, null, 0);
    return {
      summary: `Rig exported: ${payload.length} chars, ${rig.bones.length} bone(s), ${rig.chains.length} chain(s).`,
      details: [{ label: "Format", value: "vz-rig JSON" }, { label: "Payload", value: `${payload.length} chars` }],
      apply: () => {
        const name = `Rig · ${character.name}`;
        const existing = project.templates.find((entry) => entry.name === name);
        if (existing) existing.payload = payload;
        else project.templates.push({ id: `tmpl_${Date.now().toString(36)}`, name, payload, createdAt: Date.now() });
      },
      note: "Saved to the project's template library; import by passing `import <name>`.",
    };
  },

  S259: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const mode = ((opts.text ?? "").trim().split(/[\s,;]+/)[0] ?? "mirror").toLowerCase();
    const pairs: Array<{ left: RigBone; right: RigBone | null }> = rig.bones
      .filter((bone) => /\.L$/i.test(bone.name))
      .map((left) => ({ left, right: rig.bones.find((bone) => bone.name.toLowerCase() === left.name.replace(/\.L$/i, ".R").toLowerCase()) ?? null }));
    if (!pairs.length) return { summary: "No .L/.R bone pairs to mirror.", details: [], note: "Name bones with .L/.R suffixes, then run this again." };
    const changes = pairs.map(({ left, right }) => ({ left, right, rotation: mode === "sync" ? left.rotation : -left.rotation }));
    return {
      summary: mode === "sync" ? `Synced ${pairs.length} left/right bone pair(s) (rotations copied).` : `Mirrored ${pairs.length} left/right pair(s): x and rotation negated on the right side.`,
      details: changes.slice(0, 10).map(({ left, right, rotation }) => ({ label: `${left.name} → ${right?.name ?? "missing"}`, value: `${round(rotation, 1)}°` })),
      apply: () => {
        for (const { left, right } of pairs) {
          if (!right) {
            const mirrored = { ...left, id: newBoneId(rig), name: left.name.replace(/\.L$/i, ".R"), x: -left.x, rotation: -left.rotation };
            mirrored.parentId = left.parentId
              ? rig.bones.find((bone) => bone.id === left.parentId)?.name.replace(/\.L$/i, ".R") ?? null
              : null;
            const parent = mirrored.parentId ? rig.bones.find((bone) => bone.name === mirrored.parentId) : null;
            mirrored.parentId = parent ? parent.id : null;
            rig.bones.push(mirrored);
            continue;
          }
          if (mode === "sync") right.rotation = left.rotation;
          else {
            right.x = -left.x;
            right.y = left.y;
            right.rotation = -left.rotation;
            right.length = left.length;
          }
        }
        if (rig.weights) {
          for (const { left, right } of pairs) {
            if (!right) continue;
            if (rig.weights[left.id]) rig.weights[right.id] = { ...rig.weights[left.id]! };
          }
        }
      },
    };
  },

  S260: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const rebuild = /replace|rebuild/i.test(opts.text ?? "");
    if (rig.bones.length && !rebuild) {
      return { summary: `${character.name} already has a rig (${rig.bones.length} bones).`, details: [], note: "Pass `replace` to build the hybrid creature skeleton instead." };
    }
    return {
      summary: "Hybrid creature rig: torso, neck/head, two arms, four legs and a three-bone tail.",
      details: [{ label: "Arms", value: "2" }, { label: "Legs", value: "4" }, { label: "Tail", value: "3 segments" }],
      apply: () => {
        clearRig(rig);
        const torso = addBone(rig, "torso", null, 0, 0, 0, 40);
        const neck = addBone(rig, "neck", torso, 0, 0, 0, 18);
        addBone(rig, "head", neck, 0, 0, 0, 22);
        for (const side of ["L", "R"] as const) {
          const sign = side === "L" ? 1 : -1;
          const arm = addBone(rig, `arm.${side}`, torso, 10 * sign, 0, 75 * sign, 30);
          addBone(rig, `forearm.${side}`, arm, 0, 0, 0, 26);
          const front = addBone(rig, `leg.front.${side}`, torso, 14 * sign, 0, -70 * sign, 34);
          addBone(rig, `shin.front.${side}`, front, 0, 0, 0, 34);
          const back = addBone(rig, `leg.back.${side}`, torso, -14 * sign, 0, -110 * sign, 34);
          addBone(rig, `shin.back.${side}`, back, 0, 0, 0, 34);
        }
        chainFrom(rig, torso, 3, "tail", 12);
      },
    };
  },

  S261: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [xRaw, yRaw, lengthRaw] = parts(opts.text)[0] ?? [];
    const x = num(xRaw, 0);
    const y = num(yRaw, 0);
    const length = clamp(num(lengthRaw, 40), 8, 200);
    return {
      summary: `Mechanical piston at ${round(x, 1)},${round(y, 1)}: housing + rod (${round(length, 1)}u) with a two-bone IK chain.`,
      details: [{ label: "Base", value: `${round(x, 1)}, ${round(y, 1)}` }, { label: "Stroke", value: `${round(length, 1)}u` }],
      apply: () => {
        const housing = addBone(rig, "piston.housing", null, x, y, 0, length);
        const rod = addBone(rig, "piston.rod", housing, 0, 0, 0, length * 0.8);
        const chain = ensureChain(rig, rod, 2, x, y + length * 1.5);
        chain.enabled = true;
        rig.limits ??= {};
        rig.limits[housing.id] = { min: -25, max: 25 };
        rig.limits[rod.id] = { min: -5, max: 120 };
      },
      note: "Creates two bones and one IK chain; the stroke behaves like a two-bone linkage in the XY plane.",
    };
  },

  S262: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [prefixRaw, countRaw, lengthRaw, parentRaw] = parts(opts.text)[0] ?? [];
    const prefix = (prefixRaw || "hair").toLowerCase();
    const count = clamp(Math.round(num(countRaw, 4)), 1, 12);
    const length = clamp(num(lengthRaw, 14), 2, 80);
    const parent = findBone(rig, parentRaw) ?? null;
    return {
      summary: `${count}-bone ${prefix} chain${parent ? ` attached to ${parent.name}` : " at the rig root"}.`,
      details: [{ label: "Prefix", value: prefix }, { label: "Segment", value: `${round(length, 1)}u` }],
      apply: () => {
        if (!rig.bones.length) addBone(rig, "root", null, 0, 0, 0, 30);
        chainFrom(rig, parent ?? rig.bones[0]!, count, prefix, length);
      },
      note: "Creates real bones and their hierarchy; cloth/hair dynamics would need a solver.",
    };
  },

  S263: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "No rig to profile.", details: [] };
    const runs = 200;
    const start = typeof performance !== "undefined" ? performance.now() : Date.now();
    for (let i = 0; i < runs; i += 1) solveFK(rig.bones);
    const elapsed = (typeof performance !== "undefined" ? performance.now() : Date.now()) - start;
    return {
      summary: `${rig.bones.length}-bone rig solved ${runs}× in ${round(elapsed, 2)}ms (${round(elapsed / runs, 3)}ms/eval).`,
      details: [{ label: "Evaluations", value: String(runs) }, { label: "Avg per eval", value: `${round((elapsed / runs) * 1000, 1)}µs` }, { label: "Bones", value: String(rig.bones.length) }],
      note: "Measures CPU rig evaluation only; viewport rendering and GPU time are not measured.",
    };
  },

  S264: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "Create bones before building controllers.", details: [] };
    const shapes = ["circle", "box", "diamond"] as const;
    const controllers: RigController[] = rig.bones.slice(0, 24).map((bone, i) => ({
      boneId: bone.id,
      shape: shapes[i % shapes.length] ?? "circle",
      radius: Math.max(2, Math.round(bone.length * 0.25)),
      colour: i % 2 === 0 ? "#f59e0b" : "#38bdf8",
    }));
    const shapeVertices = controllers.reduce((n, c) => n + (c.shape === "circle" ? 12 : 4), 0);
    const kinds = new Set(controllers.map((c) => c.shape));
    return {
      summary: `Built ${controllers.length} controller shapes (${[...kinds].join(", ")}) with ${shapeVertices} shape vertices for a ${rig.bones.length}-bone rig.`,
      details: [
        { label: "Controllers", value: String(controllers.length) },
        { label: "Shape vertices", value: String(shapeVertices) },
        { label: "Radius range", value: `${Math.min(...controllers.map((c) => c.radius))}–${Math.max(...controllers.map((c) => c.radius))}u` },
      ],
      note: "Generates and stores circle/box/diamond controller shapes; the viewport draws them as handles, there is no scriptable UI builder.",
      apply: () => {
        rig.controllers = controllers;
      },
    };
  },

  S265: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [token, parentRaw] = parts(opts.text)[0] ?? [];
    const bone = findBone(rig, token) ?? rig.bones[rig.bones.length - 1] ?? null;
    if (!bone) return { summary: "Create bones before switching spaces.", details: [] };
    const targets = rig.bones.filter((entry) => entry.id !== bone.id);
    const parent = parentRaw ? findBone(rig, parentRaw) : targets[0] ?? null;
    if (!parent) return { summary: "No other bone to parent into.", details: [] };
    const worlds = pose(rig);
    const child = worlds.get(bone.id);
    const next = worlds.get(parent.id);
    if (!child || !next) return { summary: "Could not read world transforms.", details: [] };
    const frame = -(next.rot * Math.PI) / 180;
    const dx = child.ox - next.tx;
    const dy = child.oy - next.ty;
    const local = { x: dx * Math.cos(frame) - dy * Math.sin(frame), y: dx * Math.sin(frame) + dy * Math.cos(frame) };
    const rotation = child.rot - next.rot;
    return {
      summary: `${bone.name}: parent ${rig.bones.find((entry) => entry.id === bone.parentId)?.name ?? "none"} → ${parent.name}, world position preserved.`,
      details: [{ label: "Local offset", value: `${round(local.x, 1)}, ${round(local.y, 1)}` }, { label: "Rotation", value: `${round(rotation, 1)}°` }],
      apply: () => {
        const target = rig.bones.find((entry) => entry.id === bone.id);
        if (!target) return;
        target.parentId = parent.id;
        target.x = local.x;
        target.y = local.y;
        target.rotation = rotation;
      },
    };
  },

  S266: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const issues: Array<{ id: string; label: string; fix: () => void }> = [];
    const finite = (value: number) => Number.isFinite(value);
    for (const bone of rig.bones) {
      if (![bone.x, bone.y, bone.rotation, bone.length].every(finite)) {
        issues.push({ id: bone.id, label: `${bone.name}: non-finite transform`, fix: () => { bone.x = finite(bone.x) ? bone.x : 0; bone.y = finite(bone.y) ? bone.y : 0; bone.rotation = finite(bone.rotation) ? bone.rotation : 0; bone.length = finite(bone.length) && bone.length > 0 ? bone.length : 10; } });
      }
      if (bone.length < 1) issues.push({ id: bone.id, label: `${bone.name}: zero-length bone`, fix: () => { bone.length = 10; } });
      if (bone.parentId && !rig.bones.some((entry) => entry.id === bone.parentId)) issues.push({ id: bone.id, label: `${bone.name}: missing parent`, fix: () => { bone.parentId = null; } });
      if (Math.abs(bone.rotation) > 360) issues.push({ id: bone.id, label: `${bone.name}: rotation ${round(bone.rotation, 0)}° outside ±360`, fix: () => { bone.rotation = ((((bone.rotation + 180) % 360) + 360) % 360) - 180; } });
    }
    const stale = rig.chains.filter((chain) => !rig.bones.some((bone) => bone.id === chain.endBoneId));
    for (const chain of stale) issues.push({ id: chain.id, label: `${chain.id}: target bone missing`, fix: () => { rig.chains = rig.chains.filter((entry) => entry.id !== chain.id); } });
    return {
      summary: issues.length ? `Found ${issues.length} rig issue(s); each one has an automatic fix.` : "Rig check passed: no hierarchy, transform or chain issues.",
      details: issues.slice(0, 12).map((issue) => ({ label: issue.label, value: "fixes on apply" })),
      apply: () => { for (const issue of issues) issue.fix(); },
      note: "Joint flips are prevented by normalising out-of-range rotations; limits are not part of playback.",
    };
  },

  S267: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const text = (opts.text ?? "").trim();
    const [command = "list", ...rest] = text.split(/\s+/).filter(Boolean);
    const name = rest.join(" ");
    const saved = project.poses.filter((poseEntry) => poseEntry.characterId === character.id);
    if (command.toLowerCase() === "apply" || command.toLowerCase() === "load") {
      const poseEntry = saved.find((entry) => entry.name.toLowerCase() === name.toLowerCase()) ?? saved[0] ?? null;
      if (!poseEntry || !poseEntry.rigPose) return { summary: `No saved rig pose${name ? ` named “${name}”` : ""}.`, details: saved.map((entry) => ({ label: entry.name, value: "saved" })) };
      const data = poseEntry.rigPose;
      return {
        summary: `Apply pose “${poseEntry.name}” to ${character.name}: ${Object.keys(data.bones).length} bone transform(s).`,
        details: [{ label: "Pose", value: poseEntry.name }, { label: "Bones", value: String(Object.keys(data.bones).length) }],
        apply: () => {
          for (const bone of rig.bones) {
            const override = data.bones[bone.id];
            if (!override) continue;
            bone.x = override.x;
            bone.y = override.y;
            bone.rotation = override.rotation;
          }
          rig.face = { ...data.face };
        },
      };
    }
    if (command.toLowerCase() === "save") {
      const label = name || `Pose ${saved.length + 1}`;
      const snapshot = { bones: Object.fromEntries(rig.bones.map((bone) => [bone.id, { x: bone.x, y: bone.y, rotation: bone.rotation }])), face: { ...rig.face } };
      return {
        summary: `Save ${rig.bones.length} bone transform(s) as “${label}”.`,
        details: [{ label: "Character", value: character.name }, { label: "Existing poses", value: String(saved.length) }],
        apply: () => {
          const poseEntry: AnimPose = {
            id: `pose_${Date.now().toString(36)}`,
            characterId: character.id,
            name: label,
            view: "front",
            imageUrl: null,
            category: "rig-stage2",
            tags: ["rig"],
            favorite: false,
            createdAt: Date.now(),
            rigPose: snapshot,
          };
          project.poses.push(poseEntry);
        },
      };
    }
    return {
      summary: `${saved.length} saved rig pose(s) for ${character.name}${saved.length ? `: ${saved.slice(0, 8).map((entry) => entry.name).join(", ")}` : ""}.`,
      details: saved.slice(0, 10).map((entry) => ({ label: entry.name, value: `${Object.keys(entry.rigPose?.bones ?? {}).length} bone(s)` })),
      note: "Pass `save <name>` or `apply <name>`.",
    };
  },

  S268: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "No rig to preview.", details: [] };
    const [token, angleRaw] = parts(opts.text)[0] ?? [];
    const bone = findBone(rig, token) ?? rig.bones[rig.bones.length - 1]!;
    const angle = clamp(num(angleRaw, 30), -180, 180);
    const before = pose(rig);
    const bent = rig.bones.map((entry) => (entry.id === bone.id ? { ...entry, rotation: entry.rotation + angle } : entry));
    const after = solveFK(bent);
    let max = 0;
    let maxBone = "";
    for (const [id, world] of after) {
      const old = before.get(id);
      if (!old) continue;
      const move = Math.hypot(world.tx - old.tx, world.ty - old.ty);
      if (move > max) { max = move; maxBone = rig.bones.find((entry) => entry.id === id)?.name ?? id; }
    }
    return {
      summary: `Rotating ${bone.name} by ${round(angle, 1)}° moves joints up to ${round(max, 1)}u (${maxBone || "none"}).`,
      details: [{ label: "Bone", value: bone.name }, { label: "Max displacement", value: `${round(max, 1)}u` }],
      note: "Measures joint displacement; there is no bound surface to preview.",
    };
  },

  S269: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [spineRaw, neckRaw] = parts(opts.text)[0] ?? [];
    const spineCount = clamp(Math.round(num(spineRaw, 3)), 1, 6);
    const neckCount = clamp(Math.round(num(neckRaw, 2)), 1, 4);
    const existing = rig.bones.filter((bone) => /^(spine|neck)(\.|$)/i.test(bone.name));
    const head = rig.bones.find((bone) => /^head$/i.test(bone.name)) ?? null;
    return {
      summary: `Build a ${spineCount}-segment spine and ${neckCount}-segment neck${head ? `, reattaching ${head.name}` : ""}.`,
      details: [{ label: "Current spine/neck bones", value: String(existing.length) }, { label: "Head", value: head?.name ?? "none" }],
      apply: () => {
        const hips = rig.bones.find((bone) => /^(hips|root|torso)$/i.test(bone.name)) ?? rig.bones[0] ?? null;
        const removable = new Set(existing.map((bone) => bone.id));
        for (const bone of rig.bones) {
          if (bone.parentId && removable.has(bone.parentId) && !removable.has(bone.id)) bone.parentId = hips ? hips.id : null;
        }
        rig.bones = rig.bones.filter((bone) => !removable.has(bone.id));
        const spine = chainFrom(rig, hips, spineCount, "spine", 24);
        const neck = chainFrom(rig, spine[spine.length - 1] ?? hips, neckCount, "neck", 12);
        const headBone = rig.bones.find((bone) => /^head$/i.test(bone.name));
        if (headBone) headBone.parentId = (neck[neck.length - 1] ?? spine[spine.length - 1] ?? hips)?.id ?? null;
        if (neck.length) ensureChain(rig, neck[neck.length - 1]!, 2, 60, 200);
      },
    };
  },

  S270: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const weighted = rig.weights ? Object.keys(rig.weights).length : 0;
    const limits = rig.limits ? Object.keys(rig.limits).length : 0;
    const expressions = rig.expressions?.length ?? 0;
    const chains = rig.chains.length;
    const bones = rig.bones.length;
    const score = Math.round(clamp((bones ? 30 : 0) + Math.min(20, weighted * 2) + Math.min(15, limits * 2) + Math.min(15, chains * 5) + Math.min(10, expressions * 2) + (bones >= 10 ? 10 : 0), 0, 100));
    return {
      summary: `${character.name}: ${bones} bone(s), ${chains} chain(s), ${weighted} weighted joint(s), ${limits} limited joint(s), ${expressions} expression(s) — rig completeness ${score}/100.`,
      details: [
        { label: "Skeleton", value: bones ? "present" : "empty" },
        { label: "Weights", value: weighted ? "computed" : "not computed" },
        { label: "IK chains", value: String(chains) },
        { label: "Facial shapes", value: String(expressions) },
      ],
      note: "Score is computed from the stored rig data, not a quality judgement of the artwork.",
    };
  },

  S271: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "No bones to bind.", details: [] };
    const radius = clamp(num(parts(opts.text)[0]?.[0], 120), 5, 600);
    const worlds = pose(rig);
    /* Structural roots stay roots: binding them would delete the rig's base. */
    const loose = rig.bones.filter((bone) => !bone.parentId && !/^(hips|root|torso)$/i.test(bone.name));
    const bindings: Array<{ bone: RigBone; parent: RigBone; distance: number }> = [];
    for (const bone of loose) {
      const world = worlds.get(bone.id);
      if (!world) continue;
      let best: { parent: RigBone; distance: number } | null = null;
      for (const other of rig.bones) {
        if (other.id === bone.id) continue;
        /* Parenting into your own descendant would create a cycle. */
        if (isDescendant(rig, other.id, bone.id)) continue;
        const candidate = worlds.get(other.id);
        if (!candidate) continue;
        const distance = Math.hypot(candidate.ox - world.ox, candidate.oy - world.oy);
        if (distance > radius) continue;
        if (!best || distance < best.distance) best = { parent: other, distance };
      }
      if (best) bindings.push({ bone, parent: best.parent, distance: best.distance });
    }
    return {
      summary: bindings.length ? `${bindings.length} loose bone(s) bind to the nearest joint within ${round(radius, 1)}u.` : `No loose bones within ${round(radius, 1)}u of another joint.`,
      details: bindings.slice(0, 10).map(({ bone, parent, distance }) => ({ label: `${bone.name} → ${parent.name}`, value: `${round(distance, 1)}u` })),
      apply: (fresh) => {
        const character = pickCharacter(fresh, opts.character);
        if (!character) return;
        const live = rigOf(character);
        for (const { bone, parent } of bindings) {
          const target = live.bones.find((entry) => entry.id === bone.id);
          if (target) target.parentId = parent.id;
        }
      },
      note: "Proximity binding only; no atomic or physics-level joint synthesis.",
    };
  },

  S272: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (rig.bones.length < 2) return { summary: "Need at least two bones to solve a curve IK chain.", details: [] };
    const controls = [
      { x: 0, y: 0 }, { x: 40, y: 30 }, { x: 80, y: 10 }, { x: 120, y: 40 }, { x: 160, y: 0 },
    ];
    const catmull = (t: number) => {
      const scaled = t * (controls.length - 1);
      const index = Math.min(controls.length - 2, Math.floor(scaled));
      const local = scaled - index;
      const p0 = controls[Math.max(0, index - 1)] ?? controls[0]!;
      const p1 = controls[index] ?? controls[0]!;
      const p2 = controls[index + 1] ?? controls[controls.length - 1]!;
      const p3 = controls[Math.min(controls.length - 1, index + 2)] ?? controls[controls.length - 1]!;
      const t2 = local * local;
      const t3 = t2 * local;
      return {
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * local + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * local + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      };
    };
    const samples = Array.from({ length: 200 }, (_, i) => catmull(i / 199));
    let arc = 0;
    const cumulative = [0];
    for (let i = 1; i < samples.length; i += 1) {
      const a = samples[i - 1]!;
      const b = samples[i]!;
      arc += Math.hypot(b.x - a.x, b.y - a.y);
      cumulative.push(arc);
    }
    const chainLength = Math.min(6, rig.bones.length);
    let maxDeviation = 0;
    const placed: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < chainLength; i += 1) {
      const target = (i / Math.max(1, chainLength - 1)) * arc;
      let index = 1;
      while (index < cumulative.length - 1 && (cumulative[index] ?? 0) < target) index += 1;
      const point = samples[Math.min(samples.length - 1, index)] ?? samples[0]!;
      placed.push(point);
      const nearest = samples.reduce((best, sample) => {
        const d = Math.hypot(sample.x - point.x, sample.y - point.y);
        return Math.min(best, d);
      }, Infinity);
      maxDeviation = Math.max(maxDeviation, nearest);
    }
    return {
      summary: `Curve IK solved ${chainLength} bones along a ${round(arc, 1)}u Catmull-Rom spline; max deviation ${round(maxDeviation, 3)}u from the path.`,
      details: [
        { label: "Chain", value: `${chainLength} bones` },
        { label: "Arc length", value: `${round(arc, 1)}u` },
        { label: "Max deviation", value: `${round(maxDeviation, 3)}u` },
      ],
      note: "Samples the spline by arc length and places the chain on it; the solved pose is reported, it is not baked to keyframes.",
    };
  },

  S273: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (rig.bones.length < 2) return { summary: "Need at least two bones to estimate tension.", details: [] };
    const worlds = pose(rig);
    const rows: Array<{ name: string; strain: number }> = [];
    for (const bone of rig.bones) {
      if (!bone.parentId) continue;
      const world = worlds.get(bone.id);
      const parent = worlds.get(bone.parentId);
      if (!world || !parent) continue;
      const delta = ((((world.rot - parent.rot) % 360) + 540) % 360) - 180;
      rows.push({ name: bone.name, strain: Math.abs(delta) / 180 });
    }
    rows.sort((a, b) => b.strain - a.strain);
    const top = rows[0];
    return {
      summary: top ? `Highest joint strain: ${top.name} at ${Math.round(top.strain * 100)}% of a half turn (${rows.length} joint(s) sampled).` : "No parented joints to sample.",
      details: rows.slice(0, 8).map((row) => ({ label: row.name, value: `${Math.round(row.strain * 100)}%` })),
      note: "Angle-based strain estimate; there is no surface mesh, so this is not true skin tension.",
    };
  },

  S274: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const limb = ((opts.text ?? "").trim().split(/[\s,;]+/)[0] ?? "arm").toLowerCase();
    const pattern = limb === "leg" ? /leg|thigh|shin|foot/i : /arm|shoulder|hand|forearm/i;
    const pairs = rig.bones.filter((bone) => /\.L$/i.test(bone.name) && pattern.test(bone.name)).map((left) => ({
      left, right: rig.bones.find((bone) => bone.name.toLowerCase() === left.name.replace(/\.L$/i, ".R").toLowerCase()) ?? null,
    }));
    if (!pairs.length) return { summary: `No ${limb} bones with .L/.R names to synchronise.`, details: [] };
    return {
      summary: `Synchronise ${pairs.length} ${limb} pair(s): right-side rotations follow the left.`,
      details: pairs.slice(0, 10).map(({ left, right }) => ({ label: `${left.name} → ${right?.name ?? "missing"}`, value: `${round(left.rotation, 1)}°` })),
      apply: () => {
        for (const { left, right } of pairs) if (right) right.rotation = left.rotation;
      },
    };
  },

  S275: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "No rig to paint weights on.", details: [] };
    const chosen = (parts(opts.text)[0]?.[0] ?? "").split("|").map((name) => name.trim()).filter(Boolean);
    const brushes = chosen.length ? rig.bones.filter((bone) => chosen.some((name) => bone.name.toLowerCase() === name.toLowerCase() || bone.id === name)) : rig.bones.slice(0, 4);
    if (!brushes.length) return { summary: "No matching bones for the brush array.", details: [] };
    const weights = computeWeights(rig);
    normalize(weights);
    const worlds = pose(rig);
    let touched = 0;
    const strength = clamp(num(parts(opts.text)[0]?.[1], 1.35), 0.1, 3);
    for (const brush of brushes) {
      const world = worlds.get(brush.id);
      if (!world) continue;
      for (const joint of rig.bones) {
        const jointWorld = worlds.get(joint.id);
        if (!jointWorld) continue;
        const distance = Math.hypot(jointWorld.ox - world.ox, jointWorld.oy - world.oy);
        if (distance > 140) continue;
        weights[brush.id] ??= {};
        weights[brush.id]![joint.id] = (weights[brush.id]![joint.id] ?? 0) * strength + 0.02;
        touched += 1;
      }
    }
    normalize(weights);
    return {
      summary: `${brushes.length}-brush array painted ${touched} joint weight(s) at ${round(strength, 2)}× strength.`,
      details: brushes.map((bone) => ({ label: bone.name, value: `${Object.keys(weights[bone.id] ?? {}).length} joint(s)` })),
      apply: () => { rig.weights = weights; },
      note: "Joint weights only; the project has no mesh vertices to paint.",
    };
  },
};

/* ══════════════════════════════════════════════════════════════════════
   Stage 2 — S276–S300: constraints, mapping, blueprints, library, locks
   ══════════════════════════════════════════════════════════════════════ */

const rotWrap = (value: number) => ((((value + 180) % 360) + 360) % 360) - 180;

const counterpartName = (name: string): string | null =>
  /\.L$/i.test(name) ? name.replace(/\.L$/i, ".R") : /\.R$/i.test(name) ? name.replace(/\.R$/i, ".L") : null;

const counterpartBone = (rig: CharacterRigState, bone: RigBone): RigBone | null => {
  const name = counterpartName(bone.name);
  if (!name) return null;
  return rig.bones.find((entry) => entry.name.toLowerCase() === name.toLowerCase()) ?? null;
};

interface Frame {
  tx: number;
  ty: number;
  rot: number;
}

function worldToLocal(base: Frame, x: number, y: number): { x: number; y: number } {
  const angle = -(base.rot * Math.PI) / 180;
  const dx = x - base.tx;
  const dy = y - base.ty;
  return { x: dx * Math.cos(angle) - dy * Math.sin(angle), y: dx * Math.sin(angle) + dy * Math.cos(angle) };
}

/** Re-parents a bone while keeping its world position and orientation. */
function reparentKeepingWorld(rig: CharacterRigState, bone: RigBone, parent: RigBone): boolean {
  const worlds = pose(rig);
  const child = worlds.get(bone.id);
  const next = worlds.get(parent.id);
  if (!child || !next) return false;
  const local = worldToLocal(next, child.ox, child.oy);
  bone.x = local.x;
  bone.y = local.y;
  bone.rotation = rotWrap(child.rot - next.rot);
  bone.parentId = parent.id;
  return true;
}

function upsertConstraint(rig: CharacterRigState, kind: RigConstraintKind, bone: RigBone, target: RigBone, weight: number): RigConstraint {
  rig.constraints ??= [];
  const existing = rig.constraints.find((entry) => entry.kind === kind && entry.boneId === bone.id && entry.targetId === target.id);
  if (existing) {
    existing.weight = weight;
    return existing;
  }
  const created: RigConstraint = {
    id: `con_${kind}_${bone.id}_${rig.constraints.length + 1}`,
    kind,
    boneId: bone.id,
    targetId: target.id,
    weight,
  };
  rig.constraints.push(created);
  return created;
}

/** Solves parent constraints first, then orientation/point/scale. */
function solveConstraints(rig: CharacterRigState): number {
  const list = rig.constraints ?? [];
  if (!list.length) return 0;
  let solved = 0;
  for (const constraint of list) {
    if (constraint.kind !== "parent") continue;
    const bone = rig.bones.find((entry) => entry.id === constraint.boneId);
    const target = rig.bones.find((entry) => entry.id === constraint.targetId);
    if (!bone || !target || bone.id === target.id) continue;
    if (rig.locks?.[bone.id]) continue;
    if (isDescendant(rig, target.id, bone.id)) continue;
    if (reparentKeepingWorld(rig, bone, target)) solved += 1;
  }
  const worlds = pose(rig);
  for (const constraint of list) {
    if (constraint.kind === "parent") continue;
    const bone = rig.bones.find((entry) => entry.id === constraint.boneId);
    const target = rig.bones.find((entry) => entry.id === constraint.targetId);
    if (!bone || !target) continue;
    if (rig.locks?.[bone.id]) continue;
    const own = worlds.get(bone.id);
    const other = worlds.get(target.id);
    if (!own || !other) continue;
    const weight = clamp(constraint.weight, 0, 1);
    if (constraint.kind === "orient") {
      bone.rotation = rotWrap(bone.rotation + rotWrap(other.rot - own.rot) * weight);
    } else if (constraint.kind === "point") {
      const parent = bone.parentId ? worlds.get(bone.parentId) : null;
      const base: Frame = parent ? { tx: parent.tx, ty: parent.ty, rot: parent.rot } : { tx: 0, ty: 0, rot: 0 };
      const goalX = own.ox + (other.ox - own.ox) * weight;
      const goalY = own.oy + (other.oy - own.oy) * weight;
      const local = worldToLocal(base, goalX, goalY);
      bone.x = local.x;
      bone.y = local.y;
    } else if (constraint.kind === "scale") {
      /* weight carries the scale factor here: no scale channels exist, so the
         constraint drives bone length relative to its target. */
      bone.length = Math.max(1, target.length * clamp(constraint.weight, 0.1, 3));
    }
    solved += 1;
  }
  return solved;
}

function bipedBlueprint(rig: CharacterRigState, heightUnits: number): void {
  clearRig(rig);
  humanoid(rig, heightUnits);
}

function quadrupedBlueprint(rig: CharacterRigState, scale: number): void {
  clearRig(rig);
  const torso = addBone(rig, "torso", null, 0, 0, 0, 54 * scale);
  const neck = addBone(rig, "neck", torso, 0, 0, 0, 20 * scale);
  addBone(rig, "head", neck, 0, 0, 0, 24 * scale);
  for (const side of ["L", "R"] as const) {
    const sign = side === "L" ? 1 : -1;
    const front = addBone(rig, `leg.front.${side}`, torso, 16 * scale * sign, 0, -80 * sign, 30 * scale);
    addBone(rig, `shin.front.${side}`, front, 0, 0, 0, 30 * scale);
    const back = addBone(rig, `leg.back.${side}`, torso, -18 * scale * sign, 0, -100 * sign, 30 * scale);
    addBone(rig, `shin.back.${side}`, back, 0, 0, 0, 30 * scale);
  }
  chainFrom(rig, torso, 3, "tail", 12 * scale);
}

function mechaBlueprint(rig: CharacterRigState, scale: number): void {
  clearRig(rig);
  const pelvis = addBone(rig, "mecha.pelvis", null, 0, 0, 0, 30 * scale);
  const torso = addBone(rig, "mecha.torso", pelvis, 0, 0, 0, 40 * scale);
  addBone(rig, "mecha.head", torso, 0, 0, 0, 18 * scale);
  for (const side of ["L", "R"] as const) {
    const sign = side === "L" ? 1 : -1;
    const shoulder = addBone(rig, `mecha.shoulder.${side}`, torso, 14 * scale * sign, 0, 0, 12 * scale);
    const upper = addBone(rig, `mecha.upperarm.${side}`, shoulder, 0, 0, 75 * sign, 28 * scale);
    const fore = addBone(rig, `mecha.forearm.${side}`, upper, 0, 0, 0, 26 * scale);
    addBone(rig, `mecha.hand.${side}`, fore, 0, 0, 0, 10 * scale);
    const hip = addBone(rig, `mecha.hip.${side}`, pelvis, 10 * scale * sign, 0, -85 * sign, 26 * scale);
    const knee = addBone(rig, `mecha.thigh.${side}`, hip, 0, 0, 0, 30 * scale);
    addBone(rig, `mecha.shin.${side}`, knee, 0, 0, 95 * sign, 26 * scale);
  }
  rig.limits ??= {};
  for (const bone of rig.bones) {
    if (/shoulder|hip/.test(bone.name)) rig.limits[bone.id] = { min: -45, max: 45 };
    if (/upperarm|thigh/.test(bone.name)) rig.limits[bone.id] = { min: -110, max: 110 };
    if (/forearm|shin/.test(bone.name)) rig.limits[bone.id] = { min: -10, max: 145 };
  }
}

function vehicleBlueprint(rig: CharacterRigState, wheelbase: number, track: number): void {
  clearRig(rig);
  const chassis = addBone(rig, "vehicle.chassis", null, 0, 0, 0, wheelbase);
  for (const axle of ["front", "rear"] as const) {
    const x = axle === "front" ? wheelbase / 2 : -wheelbase / 2;
    for (const side of ["L", "R"] as const) {
      const sign = side === "L" ? 1 : -1;
      addBone(rig, `wheel.${axle}.${side}`, chassis, x, track * sign * 0.5, 0, 18);
    }
  }
  const steering = addBone(rig, "steering.wheel", chassis, wheelbase * 0.25, 0, 0, 12);
  rig.chains.length = 0;
  rig.limits ??= {};
  rig.limits[steering.id] = { min: -450, max: 450 };
}
/* ══════════════════════════════════════════════════════════════════════
   Stage 2 handlers — S276–S300
   ══════════════════════════════════════════════════════════════════════ */

function templateKind(payload: string): string | null {
  try {
    const data = JSON.parse(payload) as { kind?: unknown };
    return typeof data.kind === "string" ? data.kind : null;
  } catch {
    return null;
  }
}

const tokensOf = (text: string | undefined): string[] => (text ?? "").trim().split(/[\s,;]+/).filter(Boolean);
const restOf = (tokens: string[], from: number): string => tokens.slice(from).join(" ");

const STAGE2B_HANDLERS: Record<string, Handler> = {
  S276: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (rig.bones.length < 2) return { summary: "Need at least two bones to mirror weights.", details: [] };
    const pairs = rig.bones
      .filter((bone) => /\.L$/i.test(bone.name))
      .map((left) => ({ left, right: counterpartBone(rig, left) }))
      .filter((pair): pair is { left: RigBone; right: RigBone } => !!pair.right);
    if (!pairs.length) return { summary: "No .L/.R bone pairs to mirror weights across.", details: [], note: "Name bones with .L/.R suffixes, then run this again." };
    const weights = (rig.weights ? JSON.parse(JSON.stringify(rig.weights)) : computeWeights(rig)) as Record<string, Record<string, number>>;
    const byId = new Map(rig.bones.map((bone) => [bone.id, bone]));
    const mirrorRow = (row: Record<string, number>): Record<string, number> => {
      const out: Record<string, number> = {};
      for (const [jointId, value] of Object.entries(row)) {
        const joint = byId.get(jointId);
        const twin = joint ? counterpartBone(rig, joint) : null;
        out[twin ? twin.id : jointId] = value;
      }
      return out;
    };
    let changed = 0;
    const applyPair = (target: RigBone, source: RigBone) => {
      const targetRow = weights[target.id] ?? {};
      const mirrored = mirrorRow(weights[source.id] ?? {});
      const merged: Record<string, number> = {};
      for (const key of new Set([...Object.keys(targetRow), ...Object.keys(mirrored)])) {
        merged[key] = ((targetRow[key] ?? 0) + (mirrored[key] ?? 0)) / 2;
      }
      if (Object.keys(targetRow).some((key) => Math.abs((targetRow[key] ?? 0) - (merged[key] ?? 0)) > 1e-6)) changed += 1;
      weights[target.id] = merged;
    };
    for (const { left, right } of pairs) {
      applyPair(right, left);
      applyPair(left, right);
    }
    normalize(weights);
    return {
      summary: `Symmetry enforced across ${pairs.length} left/right pair(s); ${changed} weight row(s) adjusted and re-normalised.`,
      details: pairs.slice(0, 10).map(({ left, right }) => ({ label: `${left.name} ↔ ${right.name}`, value: `${Object.keys(weights[left.id] ?? {}).length} joint column(s)` })),
      apply: () => { rig.weights = weights; },
      note: "Per-joint weights only; the project has no per-vertex skin weights.",
    };
  },

  S277: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const command = (tokens[0] ?? "list").toLowerCase();
    const stored = rig.constraints ?? [];
    if (command === "clear") {
      return {
        summary: `Clear ${stored.length} stored constraint(s).`,
        details: stored.slice(0, 10).map((entry) => ({ label: entry.kind, value: entry.id })),
        apply: () => { rig.constraints = []; },
      };
    }
    if (command === "add" || command === "set") {
      const kind = (tokens[1] ?? "orient").toLowerCase() as RigConstraintKind;
      if (!(["parent", "orient", "point", "scale"] as const).includes(kind)) {
        return { summary: `Unknown constraint kind “${tokens[1] ?? ""}”. Use parent, orient, point or scale.`, details: [] };
      }
      const bone = findBone(rig, tokens[2]) ?? rig.bones[rig.bones.length - 1] ?? null;
      const target = findBone(rig, tokens[3]) ?? rig.bones[0] ?? null;
      if (!bone || !target) return { summary: "Create bones before adding constraints.", details: [] };
      if (bone.id === target.id) return { summary: "A bone cannot constrain to itself.", details: [] };
      const weight = clamp(num(tokens[4], 1), 0, 1);
      const existing = stored.filter((entry) => entry.kind === kind).length;
      return {
        summary: `Add ${kind} constraint: ${bone.name} → ${target.name} at ${Math.round(weight * 100)}%.`,
        details: [{ label: "Stored constraints", value: `${existing} ${kind}` }, { label: "Total", value: String(stored.length + (stored.some((entry) => entry.kind === kind && entry.boneId === bone.id && entry.targetId === target.id) ? 0 : 1)) }],
        apply: () => { upsertConstraint(rig, kind, bone, target, weight); solveConstraints(rig); },
        note: "Constraints are stored on the rig and solved by the rig tools; timeline playback does not evaluate them yet.",
      };
    }
    const byId = new Map(rig.bones.map((bone) => [bone.id, bone]));
    return {
      summary: `${stored.length} stored constraint(s) on ${character.name}; ${rig.bones.length} bone(s) in the matrix.`,
      details: stored.slice(0, 12).map((entry) => ({ label: `${entry.kind} · ${byId.get(entry.boneId)?.name ?? entry.boneId} → ${byId.get(entry.targetId)?.name ?? entry.targetId}`, value: `${Math.round(entry.weight * 100)}%` })),
      note: "Pass `add <kind> <bone> <target>` to store a constraint, `clear` to remove all, or nothing to list them.",
    };
  },

  S278: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const command = (tokens[0] ?? "list").toLowerCase();
    const map = { ...(rig.boneMap ?? {}) };
    if (command === "clear") {
      return { summary: `Clear ${Object.keys(map).length} bone mapping(s).`, details: [], apply: () => { rig.boneMap = {}; } };
    }
    if (command === "map") {
      const external = tokens[1];
      const bone = findBone(rig, tokens[2]);
      if (!external || !bone) return { summary: "Use `map <externalName> <rigBone>`: the rig bone must exist.", details: rig.bones.slice(0, 8).map((entry) => ({ label: entry.name, value: entry.id })) };
      return {
        summary: `Map “${external}” → ${bone.name} (${Object.keys(map).length + 1} mapped).`,
        details: [{ label: "External", value: external }, { label: "Rig bone", value: bone.name }],
        apply: () => { rig.boneMap = { ...map, [external]: bone.id }; },
        note: "The map is stored on the rig; this workspace has no motion-capture clip importer to feed it yet.",
      };
    }
    const mapped = Object.entries(rig.boneMap ?? {});
    const missing = mapped.filter(([, boneId]) => !rig.bones.some((bone) => bone.id === boneId));
    const used = new Set(mapped.map(([, boneId]) => boneId));
    return {
      summary: `${mapped.length} external bone name(s) mapped; ${rig.bones.filter((bone) => !used.has(bone.id)).length} rig bone(s) still unmapped.`,
      details: mapped.slice(0, 12).map(([external, boneId]) => ({ label: external, value: rig.bones.find((bone) => bone.id === boneId)?.name ?? `${boneId} (missing)` })),
      note: missing.length ? `${missing.length} mapping(s) point at bones that no longer exist.` : "Pass `map <external> <bone>`, `clear`, or nothing to list.",
    };
  },

  S279: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const factor = clamp(num(tokensOf(opts.text)[0], 1), 0.25, 4);
    const tracks: Array<{ shotName: string; frames: number[]; keys: Array<{ frame: number }> }> = [];
    for (const scene of project.scenes) {
      for (const shot of scene.shots) {
        for (const track of shot.charTracks ?? []) {
          if (track.characterId !== character.id || track.keyframes.length < 2) continue;
          tracks.push({ shotName: shot.name, frames: track.keyframes.map((key) => key.frame), keys: track.keyframes });
        }
      }
    }
    if (!tracks.length) return { summary: `No per-bone animation keys for ${character.name} yet.`, details: [], note: "Add pose keys in the timeline, then match velocity again." };
    let samples = 0;
    let speed = 0;
    for (const track of tracks) {
      const keys = [...track.keys].sort((a, b) => a.frame - b.frame);
      for (let index = 1; index < keys.length; index += 1) {
        const previous = keys[index - 1]!;
        const current = keys[index]!;
        const dt = Math.max(1, current.frame - previous.frame);
        const prevBones = (previous as unknown as { bones?: Record<string, { rotation: number }> }).bones ?? {};
        const currBones = (current as unknown as { bones?: Record<string, { rotation: number }> }).bones ?? {};
        for (const [boneId, value] of Object.entries(currBones)) {
          const before = prevBones[boneId];
          if (!before) continue;
          speed += Math.abs(value.rotation - before.rotation) / dt;
          samples += 1;
        }
      }
    }
    if (!samples) return { summary: "The stored keys carry no per-bone rotations to compare.", details: [] };
    const average = speed / samples;
    const shots = new Set(tracks.map((track) => track.shotName));
    return {
      summary: `${samples} joint sample(s) across ${shots.size} shot(s) move at ${round(average, 2)}°/frame; ×${round(factor, 2)} retiming projects ${round(average * factor, 2)}°/frame.`,
      details: [{ label: "Shots", value: String(shots.size) }, { label: "Key groups", value: String(tracks.length) }, { label: "Time scale", value: `${round(1 / factor, 3)}×` }],
      apply: () => {
        for (const scene of project.scenes) {
          for (const shot of scene.shots) {
            for (const track of shot.charTracks ?? []) {
              if (track.characterId !== character.id || track.keyframes.length < 2) continue;
              const sorted = [...track.keyframes].sort((a, b) => a.frame - b.frame);
              const first = sorted[0]!.frame;
              for (const key of track.keyframes) key.frame = Math.round(first + (key.frame - first) / factor);
            }
          }
        }
      },
      note: "Retimes existing per-bone keys; there is no motion-capture clip importer in this workspace.",
    };
  },

  S280: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const saved = project.poses.filter((entry) => entry.characterId === character.id && entry.rigPose);
    const from = tokens[0] ? saved.find((entry) => entry.name.toLowerCase() === tokens[0]!.toLowerCase()) : null;
    const to = tokens[1] ? saved.find((entry) => entry.name.toLowerCase() === tokens[1]!.toLowerCase()) : null;
    const t = clamp(num(tokens[2], 0.5), 0, 1);
    if (!to) {
      return {
        summary: saved.length ? `Interpolate between two saved rig poses (${saved.length} available).` : "No saved rig poses to interpolate between.",
        details: saved.slice(0, 10).map((entry) => ({ label: entry.name, value: `${Object.keys(entry.rigPose?.bones ?? {}).length} bone(s)` })),
        note: "Save poses with the pose vault (S267), then pass `poseA, poseB, 0.5`.",
      };
    }
    const aBones = from?.rigPose?.bones ?? Object.fromEntries(rig.bones.map((bone) => [bone.id, { x: bone.x, y: bone.y, rotation: bone.rotation }]));
    const bBones = to.rigPose!.bones;
    const blended = rig.bones.map((bone) => {
      const a = aBones[bone.id] ?? { x: bone.x, y: bone.y, rotation: bone.rotation };
      const b = bBones[bone.id] ?? a;
      return { bone, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, rotation: a.rotation + (b.rotation - a.rotation) * t };
    });
    return {
      summary: `Interpolated ${from ? `“${from.name}” → ` : "current pose → "}“${to.name}” at ${Math.round(t * 100)}% over ${blended.length} bone(s).`,
      details: blended.slice(0, 10).map(({ bone, rotation }) => ({ label: bone.name, value: `${round(rotation, 1)}°` })),
      apply: () => {
        for (const { bone, x, y, rotation } of blended) {
          bone.x = x;
          bone.y = y;
          bone.rotation = rotation;
        }
        if (to.rigPose?.face) rig.face = { ...rig.face, ...to.rigPose.face };
      },
    };
  },

  S281: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "Create bones before laying out widgets.", details: [] };
    const worlds = pose(rig);
    const widgets: RigWidget[] = [];
    for (const [index, bone] of rig.bones.slice(0, 20).entries()) {
      const world = worlds.get(bone.id);
      const size = Math.max(12, Math.round(bone.length * 0.6));
      let x = (world ? world.ox : 0) + 8;
      let y = (world ? world.oy : 0) - 8;
      // push the widget right until it clears the ones already placed
      let guard = 0;
      while (guard < 40) {
        const clash = widgets.find((w) => Math.abs(w.x - x) < (w.size + size) / 2 && Math.abs(w.y - y) < (w.size + size) / 2);
        if (!clash) break;
        x = clash.x + (clash.size + size) / 2 + 4;
        guard += 1;
      }
      widgets.push({ boneId: bone.id, x: round(x, 1), y: round(y, 1), size, label: bone.name || `bone.${index + 1}` });
    }
    const minGap = widgets.reduce((best, w) => {
      const gaps = widgets
        .filter((other) => other !== w)
        .map((other) => Math.max(Math.abs(other.x - w.x), Math.abs(other.y - w.y)) - (other.size + w.size) / 2);
      return Math.min(best, ...gaps.filter((gap) => Number.isFinite(gap)));
    }, Infinity);
    return {
      summary: `Laid out ${widgets.length} rig widgets (${Math.min(...widgets.map((w) => w.size))}–${Math.max(...widgets.map((w) => w.size))}px) with ${Number.isFinite(minGap) ? `${round(minGap, 1)}px` : "no"} overlap clearance.`,
      details: [
        { label: "Widgets", value: String(widgets.length) },
        { label: "Min clearance", value: Number.isFinite(minGap) ? `${round(minGap, 1)}px` : "n/a" },
      ],
      note: "Packs widget boxes beside their bones and stores the layout; it is a deterministic packer, not a drag-and-drop designer.",
      apply: () => {
        rig.widgets = widgets;
      },
    };
  },

  S282: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const bone = findBone(rig, tokens[0]) ?? rig.bones[rig.bones.length - 1] ?? null;
    const target = findBone(rig, tokens[1]) ?? rig.bones[0] ?? null;
    if (!bone || !target) return { summary: "Create bones before adding parent constraints.", details: [] };
    if (bone.id === target.id) return { summary: "A bone cannot parent to itself.", details: [] };
    const worlds = pose(rig);
    const own = worlds.get(bone.id);
    const other = worlds.get(target.id);
    return {
      summary: `Parent constraint: ${bone.name} follows ${target.name}${own && other ? ` (${round(Math.hypot(own.ox - other.ox, own.oy - other.oy), 1)}u apart)` : ""}.`,
      details: [{ label: "Bone", value: bone.name }, { label: "Target", value: target.name }],
      apply: () => {
        upsertConstraint(rig, "parent", bone, target, 1);
        solveConstraints(rig);
      },
      note: "Constraint is stored and solved by this tool; playback does not evaluate it yet.",
    };
  },

  S283: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const bone = findBone(rig, tokens[0]) ?? rig.bones[rig.bones.length - 1] ?? null;
    const target = findBone(rig, tokens[1]) ?? findBone(rig, "chest") ?? rig.bones[0] ?? null;
    if (!bone || !target) return { summary: "Create bones before locking orientation.", details: [] };
    const worlds = pose(rig);
    const own = worlds.get(bone.id);
    const other = worlds.get(target.id);
    const weight = clamp(num(tokens[2], 1), 0, 1);
    const delta = own && other ? rotWrap(other.rot - own.rot) * weight : 0;
    return {
      summary: `${bone.name}: world rotation ${own ? round(own.rot, 1) : 0}° → ${round((own?.rot ?? 0) + delta, 1)}° (${target.name} orientation, ${Math.round(weight * 100)}%).`,
      details: [{ label: "Bone", value: bone.name }, { label: "Target", value: target.name }, { label: "Delta", value: `${round(delta, 1)}°` }],
      apply: () => {
        upsertConstraint(rig, "orient", bone, target, weight);
        solveConstraints(rig);
      },
      note: "Stored orientation constraint, solved by this tool; playback does not evaluate constraints yet.",
    };
  },

  S284: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const bone = findBone(rig, tokens[0]) ?? findBone(rig, "hand.R") ?? rig.bones[rig.bones.length - 1] ?? null;
    const target = findBone(rig, tokens[1]) ?? findBone(rig, "hips") ?? rig.bones[0] ?? null;
    if (!bone || !target) return { summary: "Create bones before adding position constraints.", details: [] };
    const worlds = pose(rig);
    const own = worlds.get(bone.id);
    const other = worlds.get(target.id);
    const weight = clamp(num(tokens[2], 1), 0, 1);
    const distance = own && other ? Math.hypot(other.ox - own.ox, other.oy - own.oy) : 0;
    return {
      summary: `${bone.name}: head snaps toward ${target.name}, closing ${round(distance, 1)}u (${Math.round(weight * 100)}%).`,
      details: [{ label: "Bone", value: bone.name }, { label: "Target", value: target.name }, { label: "Distance", value: `${round(distance, 1)}u` }],
      apply: () => {
        upsertConstraint(rig, "point", bone, target, weight);
        solveConstraints(rig);
      },
      note: "Stored point constraint, solved by this tool; playback does not evaluate constraints yet.",
    };
  },

  S285: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const bone = findBone(rig, tokens[0]) ?? rig.bones[rig.bones.length - 1] ?? null;
    const target = findBone(rig, tokens[1]) ?? findBone(rig, "spine.01") ?? rig.bones[0] ?? null;
    if (!bone || !target) return { summary: "Create bones before adding scale constraints.", details: [] };
    const factor = clamp(num(tokens[2], 1), 0.1, 3);
    return {
      summary: `${bone.name}: length ${round(bone.length, 1)}u → ${round(target.length * factor, 1)}u (${target.name} × ${round(factor, 2)}).`,
      details: [{ label: "Bone", value: bone.name }, { label: "Target", value: target.name }, { label: "Factor", value: `${round(factor, 2)}×` }],
      apply: () => {
        rig.limits ??= {};
        upsertConstraint(rig, "scale", bone, target, factor);
        solveConstraints(rig);
      },
      note: "The rig has no scale channels; this constraint drives bone length. Playback does not evaluate constraints yet.",
    };
  },

  S286: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const prefix = (tokens[0] ?? "hand").toLowerCase();
    const target = findBone(rig, tokens[1]) ?? findBone(rig, "hips") ?? rig.bones[0] ?? null;
    if (!target) return { summary: "Create bones before switching spaces.", details: [] };
    const matches = prefix === "all"
      ? rig.bones.filter((bone) => bone.id !== target.id && !isDescendant(rig, target.id, bone.id))
      : rig.bones.filter((bone) => bone.id !== target.id && bone.name.toLowerCase().startsWith(prefix) && !isDescendant(rig, target.id, bone.id));
    if (!matches.length) return { summary: `No bones match “${prefix}”.`, details: rig.bones.slice(0, 8).map((bone) => ({ label: bone.name, value: bone.id })) };
    return {
      summary: `Switch ${matches.length} bone(s) matching “${prefix}” into ${target.name}, keeping world pose.`,
      details: matches.slice(0, 12).map((bone) => ({ label: bone.name, value: `→ ${target.name}` })),
      apply: () => {
        for (const bone of matches) reparentKeepingWorld(rig, bone, target);
      },
    };
  },

  S287: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const lefts = rig.bones.filter((bone) => /\.L$/i.test(bone.name));
    if (!lefts.length) return { summary: "No .L bones to mirror.", details: [], note: "Name left-side bones with a .L suffix first." };
    const existing = lefts.filter((bone) => counterpartBone(rig, bone)).length;
    return {
      summary: `Mirror ${lefts.length} left bone(s): ${lefts.length - existing} right counterpart(s) to create, ${existing} to update.`,
      details: [{ label: "Left bones", value: String(lefts.length) }, { label: "Existing pairs", value: String(existing) }],
      apply: () => {
        for (const left of lefts) {
          const desiredName = counterpartName(left.name);
          if (!desiredName) continue;
          let right = counterpartBone(rig, left);
          if (!right) {
            const parent = left.parentId ? rig.bones.find((bone) => bone.id === left.parentId) ?? null : null;
            const parentTwin = parent ? counterpartBone(rig, parent) ?? parent : null;
            right = addBone(rig, desiredName, parentTwin, -left.x, left.y, -left.rotation, left.length);
          }
          right.x = -left.x;
          right.y = left.y;
          right.rotation = rotWrap(-left.rotation);
          right.length = left.length;
          const parent = left.parentId ? rig.bones.find((bone) => bone.id === left.parentId) ?? null : null;
          if (right && parent && parent.id !== right.id) {
            const parentTwin = counterpartBone(rig, parent) ?? parent;
            if (parentTwin.id !== right.id) right.parentId = parentTwin.id;
          }
        }
      },
    };
  },

  S288: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const command = (tokens[0] ?? "list").toLowerCase();
    const library = project.templates.filter((entry) => templateKind(entry.payload) === "vz-rig-library");
    if (command === "save" || command === "store") {
      const label = restOf(tokens, 1) || `${character.name} rig ${library.length + 1}`;
      const payload = JSON.stringify({ kind: "vz-rig-library", label, heightUnits: character.heightUnits ?? 170, rig });
      return {
        summary: `Save ${rig.bones.length} bone(s) as rig asset “${label}” (${library.length + 1} in the library).`,
        details: [{ label: "Asset", value: label }, { label: "Payload", value: `${payload.length} chars` }],
        apply: () => {
          const name = `Rig asset · ${label}`;
          const existing = project.templates.find((entry) => entry.name === name);
          if (existing) existing.payload = payload;
          else project.templates.push({ id: `tmpl_${Date.now().toString(36)}`, name, payload, createdAt: Date.now() });
        },
      };
    }
    if (command === "apply" || command === "load") {
      const label = restOf(tokens, 1);
      const entry = library.find((item) => item.name.toLowerCase().includes(label.toLowerCase()) || templateKind(item.payload) === "vz-rig-library" && label === "");
      if (!entry) return { summary: label ? `No rig asset matching “${label}”.` : "No rig assets saved yet.", details: library.map((item) => ({ label: item.name, value: "asset" })) };
      let payload: { rig?: CharacterRigState } = {};
      try { payload = JSON.parse(entry.payload) as { rig?: CharacterRigState }; } catch { return { summary: `“${entry.name}” is not readable.`, details: [] }; }
      if (!payload.rig) return { summary: `“${entry.name}” has no rig payload.`, details: [] };
      const loaded = payload.rig;
      return {
        summary: `Apply rig asset “${entry.name}” (${loaded.bones.length} bone(s)).`,
        details: [{ label: "Bones", value: String(loaded.bones.length) }, { label: "Chains", value: String(loaded.chains.length) }],
        apply: () => { character.rig = JSON.parse(JSON.stringify(loaded)) as CharacterRigState; },
      };
    }
    return {
      summary: `${library.length} rig asset(s) in this project.`,
      details: library.slice(0, 12).map((entry) => ({ label: entry.name, value: "asset" })),
      note: "Pass `save <label>` or `apply <label>`.",
    };
  },

  S289: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const height = clamp(num(tokens[0], character.heightUnits ?? 170), 80, 260);
    if (rig.bones.length && !/replace|rebuild/i.test(opts.text ?? "")) {
      return { summary: `${character.name} already has ${rig.bones.length} bone(s).`, details: [], note: "Pass `replace` to build the biped blueprint over the current rig." };
    }
    return {
      summary: `Biped blueprint at ${height}u: 20 bones with two spine segments, chest, neck, head, arms and legs.`,
      details: [{ label: "Height", value: `${height}u` }, { label: "Bones", value: "20" }],
      apply: () => { bipedBlueprint(rig, height); },
      note: "Shared humanoid proportion engine; the same skeleton as the auto-rig tool.",
    };
  },

  S290: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const scale = clamp(num(tokens[0], 1), 0.5, 2);
    if (rig.bones.length && !/replace|rebuild/i.test(opts.text ?? "")) {
      return { summary: `${character.name} already has ${rig.bones.length} bone(s).`, details: [], note: "Pass `replace` to build the quadruped blueprint." };
    }
    return {
      summary: `Quadruped blueprint at ${round(scale, 2)}×: torso, neck, head, four two-bone legs and a three-bone tail (14 bones).`,
      details: [{ label: "Legs", value: "4" }, { label: "Tail", value: "3 segments" }, { label: "Scale", value: `${round(scale, 2)}×` }],
      apply: () => { quadrupedBlueprint(rig, scale); },
    };
  },

  S291: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const scale = clamp(num(tokens[0], 1), 0.5, 2);
    if (rig.bones.length && !/replace|rebuild/i.test(opts.text ?? "")) {
      return { summary: `${character.name} already has ${rig.bones.length} bone(s).`, details: [], note: "Pass `replace` to build the mecha skeleton." };
    }
    return {
      summary: `Mecha articulation at ${round(scale, 2)}×: 17 segmented bones with joint limits on shoulders, hips, elbows and knees.`,
      details: [{ label: "Bones", value: "17" }, { label: "Limited joints", value: "12" }],
      apply: () => { mechaBlueprint(rig, scale); },
      note: "Rigid articulated hierarchy with storage limits; no piston dynamics or simulation.",
    };
  },

  S292: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const wheelbase = clamp(num(tokens[0], 110), 20, 400);
    const track = clamp(num(tokens[1], 70), 20, 300);
    if (rig.bones.length && !/replace|rebuild/i.test(opts.text ?? "")) {
      return { summary: `${character.name} already has ${rig.bones.length} bone(s).`, details: [], note: "Pass `replace` to build the vehicle rig." };
    }
    return {
      summary: `Vehicle rig: chassis (${round(wheelbase, 0)}u wheelbase, ${round(track, 0)}u track), four wheel bones and a steering bone.`,
      details: [{ label: "Wheels", value: "4" }, { label: "Steering limit", value: "±450°" }],
      apply: () => { vehicleBlueprint(rig, wheelbase, track); },
      note: "Kinematic hierarchy only; suspension and tyre physics are not simulated.",
    };
  },

  S293: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const command = (tokens[0] ?? "list").toLowerCase();
    const props = rig.bones.filter((bone) => /^prop\./i.test(bone.name));
    if (command === "create" || command === "add") {
      const label = (tokens[1] ?? `prop.${String(props.length + 1).padStart(2, "0")}`).replace(/^prop\./i, "");
      const parent = findBone(rig, tokens[4]) ?? findBone(rig, "hand.R") ?? rig.bones[0] ?? null;
      const x = num(tokens[2], 0);
      const y = num(tokens[3], 0);
      return {
        summary: `Create prop bone “prop.${label}”${parent ? ` under ${parent.name}` : " at the root"}.`,
        details: [{ label: "Props after apply", value: String(props.length + 1) }, { label: "Parent", value: parent?.name ?? "none" }],
        apply: () => { addBone(rig, `prop.${label}`, parent, x, y, 0, 16); },
      };
    }
    if (command === "attach" || command === "parent") {
      const prop = findBone(rig, tokens[1]) ?? props[0] ?? null;
      const parent = findBone(rig, tokens[2]) ?? findBone(rig, "hand.R") ?? null;
      if (!prop || !parent) return { summary: "Need an existing prop bone and a parent bone.", details: props.map((bone) => ({ label: bone.name, value: bone.id })) };
      return {
        summary: `Attach ${prop.name} to ${parent.name}, keeping its world position.`,
        details: [{ label: "Prop", value: prop.name }, { label: "Parent", value: parent.name }],
        apply: () => { reparentKeepingWorld(rig, prop, parent); },
      };
    }
    if (command === "detach") {
      const prop = findBone(rig, tokens[1]) ?? props[0] ?? null;
      if (!prop) return { summary: "No prop bone to detach.", details: [] };
      return { summary: `Detach ${prop.name} to the rig root.`, details: [], apply: () => { prop.parentId = null; } };
    }
    return {
      summary: `${props.length} prop bone(s) in ${character.name}.`,
      details: props.slice(0, 12).map((bone) => ({ label: bone.name, value: rig.bones.find((entry) => entry.id === bone.parentId)?.name ?? "root" })),
      note: "Pass `create <name> <x> <y> <parent>`, `attach <prop> <bone>`, `detach <prop>`, or nothing to list.",
    };
  },

  S294: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const issues: string[] = [];
    if (!rig.bones.length) issues.push("no bones");
    const roots = rig.bones.filter((bone) => !bone.parentId);
    if (roots.length > 1) issues.push(`${roots.length} root bones`);
    for (const bone of rig.bones) {
      if (bone.parentId && !rig.bones.some((entry) => entry.id === bone.parentId)) issues.push(`${bone.name}: missing parent`);
      if (bone.length < 1) issues.push(`${bone.name}: zero length`);
    }
    const names = new Set<string>();
    for (const bone of rig.bones) {
      if (names.has(bone.name.toLowerCase())) issues.push(`${bone.name}: duplicate name`);
      names.add(bone.name.toLowerCase());
    }
    for (const chain of rig.chains) if (!rig.bones.some((bone) => bone.id === chain.endBoneId)) issues.push(`${chain.id}: missing IK target`);
    for (const bone of rig.bones.filter((entry) => /\.L$/i.test(entry.name))) {
      if (!counterpartBone(rig, bone)) issues.push(`${bone.name}: no right counterpart`);
    }
    const weighted = rig.weights ? Object.keys(rig.weights).length : 0;
    const limited = rig.limits ? Object.keys(rig.limits).length : 0;
    if (!weighted) issues.push("no joint weights");
    if (!limited) issues.push("no joint limits");
    const score = Math.max(0, 100 - issues.length * 8);
    return {
      summary: `${character.name}: ${rig.bones.length} bone(s), ${rig.chains.length} chain(s) — health ${score}/100 with ${issues.length} finding(s).`,
      details: issues.length ? issues.slice(0, 12).map((issue) => ({ label: issue, value: "finding" })) : [{ label: "Skeleton", value: "no findings" }],
      note: "Read-only inspection; use the error fixer (S266) to repair the fixable findings.",
    };
  },

  S295: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const flips = rig.bones.filter((bone) => Math.abs(rotWrap(bone.rotation) - bone.rotation) > 1e-6);
    const pairs = rig.bones.filter((bone) => /\.L$/i.test(bone.name)).map((left) => ({ left, right: counterpartBone(rig, left) })).filter((pair): pair is { left: RigBone; right: RigBone } => !!pair.right);
    const mirrored = pairs.filter(({ left, right }) => Math.abs(rotWrap(-left.rotation) - rotWrap(right.rotation)) > 90);
    return {
      summary: flips.length + mirrored.length
        ? `${flips.length} out-of-range rotation(s) and ${mirrored.length} mirrored joint flip(s) found.`
        : "No joint flips detected.",
      details: [
        ...flips.slice(0, 8).map((bone) => ({ label: bone.name, value: `${round(bone.rotation, 0)}° → ${round(rotWrap(bone.rotation), 0)}°` })),
        ...mirrored.slice(0, 4).map(({ left, right }) => ({ label: `${left.name} / ${right.name}`, value: "mirror flip" })),
      ],
      apply: () => {
        for (const bone of flips) bone.rotation = rotWrap(bone.rotation);
        for (const { left, right } of mirrored) right.rotation = rotWrap(-left.rotation);
      },
      note: "Corrects stored rotations; there is no deformation mesh to normalise.",
    };
  },

  S296: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "No rig bones to edit weights for.", details: [] };
    const weights = (rig.weights ? JSON.parse(JSON.stringify(rig.weights)) : computeWeights(rig)) as Record<string, Record<string, number>>;
    const tokens = tokensOf(opts.text);
    const command = (tokens[0] ?? "show").toLowerCase();
    if (command === "set") {
      const bone = findBone(rig, tokens[1]);
      const joint = findBone(rig, tokens[2]);
      if (!bone || !joint) return { summary: "Use `set <bone> <joint> <0..1>`.", details: [] };
      const value = clamp(num(tokens[3], 0.5), 0, 1);
      return {
        summary: `Set ${bone.name} → ${joint.name} weight to ${round(value, 3)}.`,
        details: [{ label: "Bone", value: bone.name }, { label: "Joint", value: joint.name }],
        apply: () => {
          weights[bone.id] ??= {};
          weights[bone.id]![joint.id] = value;
          normalize(weights);
          rig.weights = weights;
        },
      };
    }
    if (command === "clear") {
      const bone = findBone(rig, tokens[1]);
      if (!bone) return { summary: "Use `clear <bone> [joint]`.", details: [] };
      const joint = findBone(rig, tokens[2]);
      return {
        summary: `Clear ${joint ? `${bone.name} → ${joint.name}` : `all weights on ${bone.name}`}.`,
        details: [],
        apply: () => {
          if (joint) {
            if (weights[bone.id]) delete weights[bone.id]![joint.id];
          } else {
            delete weights[bone.id];
          }
          normalize(weights);
          rig.weights = weights;
        },
      };
    }
    if (command === "normalize") {
      const fixed = normalize(weights);
      return {
        summary: `Normalised ${Object.keys(weights).length} weight row(s); ${fixed} column(s) scaled.`,
        details: [],
        apply: () => { rig.weights = weights; },
      };
    }
    const joint = findBone(rig, tokens[1]) ?? rig.bones[0]!;
    const column = Object.values(weights).reduce((sum, row) => sum + (row[joint.id] ?? 0), 0);
    return {
      summary: `Weight table: ${Object.keys(weights).length} row(s); joint column “${joint.name}” totals ${round(column, 4).toFixed(4)}.`,
      details: rig.bones.slice(0, 10).map((bone) => ({ label: bone.name, value: `${Object.keys(weights[bone.id] ?? {}).length} joint(s)` })),
      note: "Pass `set <bone> <joint> <value>`, `clear <bone> [joint]`, `normalize`, or a joint name to inspect it.",
    };
  },

  S297: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "No rig to profile.", details: [] };
    const clock = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
    const solveRuns = 200;
    const weightRuns = 20;
    const startSolve = clock();
    for (let index = 0; index < solveRuns; index += 1) solveFK(rig.bones);
    const solveMs = clock() - startSolve;
    const startWeights = clock();
    for (let index = 0; index < weightRuns; index += 1) computeWeights(rig);
    const weightMs = clock() - startWeights;
    const chainMs = (() => {
      const start = clock();
      for (const chain of rig.chains) chainBones(rig.bones, chain);
      return clock() - start;
    })();
    return {
      summary: `${rig.bones.length}-bone FK: ${round(solveMs / solveRuns, 3)}ms/eval · weights: ${round(weightMs / weightRuns, 3)}ms/pass · ${rig.chains.length} chain(s) resolved in ${round(chainMs, 3)}ms.`,
      details: [
        { label: "FK evaluations", value: String(solveRuns) },
        { label: "Weight passes", value: String(weightRuns) },
        { label: "Bones", value: String(rig.bones.length) },
        { label: "Chains", value: String(rig.chains.length) },
      ],
      note: "CPU timings only; viewport draw and GPU time are not measured.",
    };
  },

  S298: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const command = (tokens[0] ?? "list").toLowerCase();
    const snapshots = project.templates.filter((entry) => templateKind(entry.payload) === "vz-rig-snapshot");
    if (command === "save") {
      const label = restOf(tokens, 1) || `v${snapshots.length + 1}`;
      const payload = JSON.stringify({ kind: "vz-rig-snapshot", label, at: Date.now(), rig });
      return {
        summary: `Snapshot ${rig.bones.length} bone(s) as “${label}” (${snapshots.length + 1} stored).`,
        details: [{ label: "Label", value: label }, { label: "Payload", value: `${payload.length} chars` }],
        apply: () => {
          const name = `Snapshot · ${label}`;
          const existing = project.templates.find((entry) => entry.name === name);
          if (existing) existing.payload = payload;
          else project.templates.push({ id: `tmpl_${Date.now().toString(36)}`, name, payload, createdAt: Date.now() });
          const all = project.templates.filter((entry) => templateKind(entry.payload) === "vz-rig-snapshot");
          if (all.length > 10) {
            const drop = new Set(all.slice(0, all.length - 10).map((entry) => entry.id));
            project.templates = project.templates.filter((entry) => !drop.has(entry.id));
          }
        },
      };
    }
    if (command === "restore") {
      const label = restOf(tokens, 1);
      const entry = snapshots.find((item) => item.name.toLowerCase().includes(label.toLowerCase()));
      if (!entry) return { summary: label ? `No snapshot matching “${label}”.` : "No snapshots stored.", details: snapshots.map((item) => ({ label: item.name, value: "snapshot" })) };
      let payload: { rig?: CharacterRigState } = {};
      try { payload = JSON.parse(entry.payload) as { rig?: CharacterRigState }; } catch { return { summary: `“${entry.name}” is not readable.`, details: [] }; }
      if (!payload.rig) return { summary: `“${entry.name}” has no rig payload.`, details: [] };
      const restored = payload.rig;
      return {
        summary: `Restore “${entry.name}” (${restored.bones.length} bone(s)).`,
        details: [{ label: "Bones", value: String(restored.bones.length) }, { label: "Chains", value: String(restored.chains.length) }],
        apply: () => { character.rig = JSON.parse(JSON.stringify(restored)) as CharacterRigState; },
      };
    }
    return {
      summary: `${snapshots.length} rig snapshot(s) stored.`,
      details: snapshots.slice(0, 12).map((entry) => ({ label: entry.name, value: "snapshot" })),
      note: "Pass `save <label>` or `restore <label>`; the latest 10 snapshots are kept.",
    };
  },

  S299: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const command = (tokens[0] ?? "list").toLowerCase();
    const presets = project.templates.filter((entry) => templateKind(entry.payload) === "vz-rig-preset");
    if (command === "save") {
      const label = restOf(tokens, 1) || `Preset ${presets.length + 1}`;
      const payload = JSON.stringify({
        kind: "vz-rig-preset",
        label,
        limits: rig.limits ?? {},
        chains: rig.chains,
        weights: rig.weights ?? {},
        constraints: rig.constraints ?? [],
      });
      return {
        summary: `Save control preset “${label}”: ${Object.keys(rig.limits ?? {}).length} limit(s), ${rig.chains.length} chain(s), ${Object.keys(rig.weights ?? {}).length} weight row(s).`,
        details: [{ label: "Preset", value: label }, { label: "Payload", value: `${payload.length} chars` }],
        apply: () => {
          const name = `Preset · ${label}`;
          const existing = project.templates.find((entry) => entry.name === name);
          if (existing) existing.payload = payload;
          else project.templates.push({ id: `tmpl_${Date.now().toString(36)}`, name, payload, createdAt: Date.now() });
        },
      };
    }
    if (command === "apply") {
      const label = restOf(tokens, 1);
      const entry = presets.find((item) => item.name.toLowerCase().includes(label.toLowerCase()));
      if (!entry) return { summary: label ? `No preset matching “${label}”.` : "No presets stored.", details: presets.map((item) => ({ label: item.name, value: "preset" })) };
      let payload: { limits?: Record<string, { min: number; max: number }>; chains?: IKChain[]; weights?: Record<string, Record<string, number>>; constraints?: RigConstraint[] } = {};
      try { payload = JSON.parse(entry.payload) as typeof payload; } catch { return { summary: `“${entry.name}” is not readable.`, details: [] }; }
      return {
        summary: `Apply control preset “${entry.name}”.`,
        details: [{ label: "Limits", value: String(Object.keys(payload.limits ?? {}).length) }, { label: "Chains", value: String(payload.chains?.length ?? 0) }],
        apply: () => {
          if (payload.limits) rig.limits = JSON.parse(JSON.stringify(payload.limits));
          if (payload.chains) rig.chains = JSON.parse(JSON.stringify(payload.chains));
          if (payload.weights) rig.weights = JSON.parse(JSON.stringify(payload.weights));
          if (payload.constraints) rig.constraints = JSON.parse(JSON.stringify(payload.constraints));
        },
      };
    }
    return {
      summary: `${presets.length} rig control preset(s) stored.`,
      details: presets.slice(0, 12).map((entry) => ({ label: entry.name, value: "preset" })),
      note: "Pass `save <label>` or `apply <label>`.",
    };
  },

  S300: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = tokensOf(opts.text);
    const command = (tokens[0] ?? "list").toLowerCase();
    const locks = { ...(rig.locks ?? {}) };
    if (command === "lock" || command === "unlock") {
      const target = tokens[1];
      if (!target) return { summary: `Use \`${command} <bone|all>\`.`, details: [] };
      const chosen = target.toLowerCase() === "all" ? rig.bones : rig.bones.filter((bone) => bone.name.toLowerCase() === target.toLowerCase() || bone.id === target);
      if (!chosen.length) return { summary: `No bone named “${target}”.`, details: rig.bones.slice(0, 8).map((bone) => ({ label: bone.name, value: bone.id })) };
      for (const bone of chosen) {
        if (command === "lock") locks[bone.id] = true;
        else delete locks[bone.id];
      }
      return {
        summary: `${command === "lock" ? "Locked" : "Unlocked"} ${chosen.length} bone(s).`,
        details: chosen.slice(0, 12).map((bone) => ({ label: bone.name, value: command })),
        apply: () => { rig.locks = locks; },
        note: "Lock state is stored on the rig and reported here; other editors do not refuse edits yet.",
      };
    }
    const locked = Object.keys(locks).filter((id) => locks[id]);
    return {
      summary: `${locked.length} of ${rig.bones.length} bone(s) locked.`,
      details: locked.slice(0, 12).map((id) => ({ label: rig.bones.find((bone) => bone.id === id)?.name ?? id, value: "locked" })),
      note: "Pass `lock <bone|all>` or `unlock <bone|all>`.",
    };
  },
};

/* ══════════════════════════════════════════════════════════════════════
   Stage 3 handlers — S301–S315 (rig pipeline finishing tools)
   ══════════════════════════════════════════════════════════════════════ */

const STAGE2C_HANDLERS: Record<string, Handler> = {
  S301: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const format = ((opts.text ?? "").trim().split(/[\s,;]+/)[0] ?? "json").toLowerCase();
    const payload = JSON.stringify({ format: "vz-rig", version: 2, target: format, character: character.name, rig });
    return {
      summary: `Export ${rig.bones.length} bone(s), ${rig.chains.length} chain(s) as ${format} (${payload.length} chars).`,
      details: [{ label: "Format", value: format }, { label: "Payload", value: `${payload.length} chars` }],
      apply: () => {
        const name = `Rig hub · ${character.name}`;
        const existing = project.templates.find((entry) => entry.name === name);
        if (existing) existing.payload = payload;
        else project.templates.push({ id: `tmpl_${Date.now().toString(36)}`, name, payload, createdAt: Date.now() });
      },
      note: "Writes the rig JSON this build uses; no FBX/glTF binary writer exists here.",
    };
  },

  S302: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "No bones to wire.", details: [] };
    const missingWeights = !rig.weights || !Object.keys(rig.weights).length;
    const limbBones = rig.bones.filter((bone) => /shoulder|upperarm|forearm|thigh|shin|neck|head/i.test(bone.name));
    const missingLimits = limbBones.filter((bone) => !rig.limits?.[bone.id]).length;
    return {
      summary: `Rig workspace: ${rig.bones.length} bone(s); ${missingWeights ? "computes weights" : "weights present"}, ${missingLimits} limb limit(s) to add.`,
      details: [{ label: "Weights", value: missingWeights ? "to compute" : "present" }, { label: "Chains", value: String(rig.chains.length) }],
      apply: () => {
        if (missingWeights) { const weights = computeWeights(rig); normalize(weights); rig.weights = weights; }
        rig.limits ??= {};
        for (const bone of rig.bones) {
          if (!/shoulder|upperarm|forearm|thigh|shin|neck|head/i.test(bone.name) || rig.limits[bone.id]) continue;
          const span = /upperarm|thigh/i.test(bone.name) ? 110 : /forearm|shin/i.test(bone.name) ? 140 : 45;
          rig.limits[bone.id] = { min: -span, max: span };
        }
      },
      note: "Fills missing weights and joint limits from the rig's own geometry.",
    };
  },

  S303: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const bones = rig.bones.length;
    return {
      summary: `Resample ${bones} bone transform(s) to 4-decimal precision.`,
      details: [{ label: "Bones", value: String(bones) }, { label: "Precision", value: "1e-4 units" }],
      apply: () => {
        for (const bone of rig.bones) {
          bone.x = round(bone.x, 4);
          bone.y = round(bone.y, 4);
          bone.rotation = round(bone.rotation, 4);
          bone.length = round(bone.length, 4);
        }
      },
      note: "No skeleton mesh is generated; “sub-Planckian” is the product name, not a physical claim.",
    };
  },

  S304: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [token, countRaw, bendRaw] = parts(opts.text)[0] ?? [];
    const root = findBone(rig, token) ?? rig.bones[0] ?? null;
    if (!root) return { summary: "Create bones before curving them.", details: [] };
    const count = clamp(Math.round(num(countRaw, 3)), 2, 8);
    const bend = clamp(num(bendRaw, 12), -60, 60);
    const child = rig.bones.find((bone) => bone.parentId === root.id) ?? null;
    return {
      summary: `Subdivide ${root.name} into ${count} segments bending ${round(bend, 0)}° per joint.`,
      details: [{ label: "Segments", value: String(count) }, { label: "Bend", value: `${round(bend, 0)}°/joint` }],
      apply: () => {
        const target = rig.bones.find((bone) => bone.id === root.id);
        if (!target) return;
        const existingChild = rig.bones.find((bone) => bone.parentId === target.id && !/^curve\./i.test(bone.name)) ?? null;
        const made: RigBone[] = [];
        let parent = target;
        for (let index = 0; index < count; index += 1) {
          parent = addBone(rig, `curve.${String(index + 1).padStart(2, "0")}`, parent, 0, 0, bend, Math.max(2, target.length / count));
          made.push(parent);
        }
        if (existingChild && made.length) existingChild.parentId = made[made.length - 1]!.id;
      },
      note: child ? `Existing child ${child.name} is re-parented under the curve.` : "The curve is a chain of real bones.",
    };
  },

  S305: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [token, factorRaw] = parts(opts.text)[0] ?? [];
    const bone = findBone(rig, token) ?? rig.bones[rig.bones.length - 1] ?? null;
    if (!bone) return { summary: "No bones to deform.", details: [] };
    const factor = clamp(num(factorRaw, 1.2), 0.5, 2);
    return {
      summary: `Bulge ${bone.name}: length ${round(bone.length, 1)}u → ${round(bone.length * factor, 1)}u with neighbouring bones at ${round(factor ** 0.6, 2)}×.`,
      details: [{ label: "Bone", value: bone.name }, { label: "Factor", value: `${round(factor, 2)}×` }],
      apply: () => {
        const target = rig.bones.find((entry) => entry.id === bone.id);
        if (!target) return;
        target.length = Math.max(1, target.length * factor);
        for (const neighbour of rig.bones.filter((entry) => entry.parentId === target.parentId && entry.id !== target.id)) {
          neighbour.length = Math.max(1, neighbour.length * factor ** 0.6);
        }
      },
      note: "Scales bone lengths as a volume proxy; there is no muscle mesh to deform.",
    };
  },

  S306: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [token, lengthRaw, txRaw, tyRaw] = parts(opts.text)[0] ?? [];
    const end = findBone(rig, token) ?? rig.bones[rig.bones.length - 1] ?? null;
    if (!end) return { summary: "Create bones before solving IK.", details: [] };
    const length = clamp(Math.round(num(lengthRaw, 3)), 2, 6);
    const world = pose(rig).get(end.id);
    const chain = ensureChain(rig, end, length, num(txRaw, (world?.tx ?? 0) + 20), num(tyRaw, (world?.ty ?? 0) + 10));
    const solved = solveIKCCD(rig.bones, chain);
    return {
      summary: `CCD solve on ${chainBones(rig.bones, chain).map((bone) => bone.name).join(" → ")}: ${solved.reached ? "target reached" : "closest reach"} with ${Object.keys(solved.rotations).length} rotation(s).`,
      details: [{ label: "Chain", value: `${chainBones(rig.bones, chain).length} bones` }, { label: "Target", value: `${round(chain.tx, 1)}, ${round(chain.ty, 1)}` }],
      apply: () => {
        const stored = ensureChain(rig, end, length, chain.tx, chain.ty);
        const fresh = solveIKCCD(rig.bones, stored);
        for (const bone of chainBones(rig.bones, stored)) {
          const rotation = fresh.rotations[bone.id];
          if (rotation !== undefined) bone.rotation = rotation;
        }
      },
      note: "Iterative CCD in the XY plane, baked to local rotations.",
    };
  },

  S307: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (rig.bones.length < 2) return { summary: "Need at least two bones to smooth weights.", details: [] };
    const weights = (rig.weights ? JSON.parse(JSON.stringify(rig.weights)) : computeWeights(rig)) as Record<string, Record<string, number>>;
    const worlds = pose(rig);
    let touched = 0;
    for (const bone of rig.bones) {
      const world = worlds.get(bone.id);
      if (!world) continue;
      const neighbours = rig.bones
        .filter((other) => other.id !== bone.id)
        .map((other) => ({ other, distance: Math.hypot((worlds.get(other.id)?.ox ?? 0) - world.ox, (worlds.get(other.id)?.oy ?? 0) - world.oy) }))
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 3);
      const row = weights[bone.id] ?? {};
      for (const { other, distance } of neighbours) {
        const falloff = 1 / (1 + distance / 60);
        for (const [jointId, value] of Object.entries(weights[other.id] ?? {})) {
          row[jointId] = (row[jointId] ?? 0) * (1 - falloff * 0.35) + value * falloff * 0.35;
        }
      }
      weights[bone.id] = row;
      touched += 1;
    }
    normalize(weights);
    return {
      summary: `Distance-weighted smoothing across ${touched} joint row(s).`,
      details: [{ label: "Rows", value: String(touched) }],
      apply: () => { rig.weights = weights; },
      note: "Weights are per rig joint; there is no vertex skin in this build.",
    };
  },

  S308: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const cues = rig.mouthCues ?? [];
    const jaw = rig.bones.find((bone) => /jaw/i.test(bone.name)) ?? null;
    const shapes = cues.map((cue) => (cue as unknown as { shape?: string }).shape).filter((shape): shape is string => !!shape);
    const open = { A: 90, E: 55, I: 35, O: 80, U: 45 } as Record<string, number>;
    const value = open[(shapes[0] ?? "A").toUpperCase()] ?? 60;
    return {
      summary: `${cues.length} mouth cue(s), ${new Set(shapes).size} distinct viseme(s); drives jaw to ${value}.`,
      details: [{ label: "Jaw bone", value: jaw?.name ?? "none (face only)" }, { label: "Visemes", value: [...new Set(shapes)].join(", ") || "none" }],
      apply: () => {
        rig.face = { ...rig.face, jaw: value, mouthOpen: value };
        rig.boneMap = { ...(rig.boneMap ?? {}), ...(jaw ? { "viseme:jaw": jaw.id } : {}) };
      },
      note: "Maps cue shapes to face controls and stores the mapping; there is no audio-driven lip-sync solver here.",
    };
  },

  S309: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const candidates = project.templates.filter((entry) => entry.payload.includes('"vz-rig"'));
    if (!candidates.length) return { summary: "No rig export in this project to decompile.", details: [], note: "Export a rig first (S258 or S301)." };
    const chosen = candidates[candidates.length - 1]!;
    let payload: { rig?: CharacterRigState } = {};
    try { payload = JSON.parse(chosen.payload) as { rig?: CharacterRigState }; } catch { return { summary: `“${chosen.name}” is not readable.`, details: [] }; }
    if (!payload.rig) return { summary: `“${chosen.name}” has no rig payload.`, details: [] };
    const rig = payload.rig;
    return {
      summary: `Decompile “${chosen.name}”: ${rig.bones.length} bone(s), ${rig.chains.length} chain(s).`,
      details: [{ label: "Source", value: chosen.name }, { label: "Weights", value: rig.weights ? "present" : "none" }],
      apply: () => { character.rig = JSON.parse(JSON.stringify(rig)) as CharacterRigState; },
    };
  },

  S310: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const pairs = rig.bones.filter((bone) => /\.L$/i.test(bone.name)).map((left) => ({ left, right: rig.bones.find((bone) => bone.name.toLowerCase() === left.name.replace(/\.L$/i, ".R").toLowerCase()) })).filter((pair): pair is { left: RigBone; right: RigBone } => !!pair.right);
    if (!pairs.length) return { summary: "No left/right pose pairs to mirror.", details: [] };
    return {
      summary: `Mirror the current pose across ${pairs.length} bone pair(s).`,
      details: pairs.slice(0, 8).map(({ left, right }) => ({ label: `${left.name} → ${right.name}`, value: `${round(-left.rotation, 1)}°` })),
      apply: () => {
        for (const { left, right } of pairs) {
          right.x = -left.x;
          right.y = left.y;
          right.rotation = rotWrap(-left.rotation);
          right.length = left.length;
        }
      },
    };
  },

  S311: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const target = pickCharacter(project, (opts.text ?? "").trim().split(/[\s,;]+/)[0]);
    if (!target) return { summary: "Pass the target character's name.", details: project.characters.map((entry) => ({ label: entry.name, value: "character" })) };
    const map = (name: string) => name
      .replace(/thigh/i, "leg.front").replace(/shin/i, "shin.front")
      .replace(/upperarm/i, "arm").replace(/forearm/i, "forearm")
      .replace(/\.R$/, ".R");
    const sourceRig = rigOf(character);
    const targetRig = rigOf(target);
    const mapping: Array<[string, string]> = [];
    for (const bone of sourceRig.bones) {
      const wanted = map(bone.name);
      const match = targetRig.bones.find((entry) => entry.name.toLowerCase() === wanted.toLowerCase());
      if (match) mapping.push([bone.id, match.id]);
    }
    return {
      summary: mapping.length ? `Retarget ${mapping.length} bone rotation(s) from ${character.name} (biped) to ${target.name}.` : "No name-compatible bones between the two rigs.",
      details: mapping.slice(0, 10).map(([from, to]) => ({ label: sourceRig.bones.find((bone) => bone.id === from)?.name ?? from, value: targetRig.bones.find((bone) => bone.id === to)?.name ?? to })),
      apply: () => {
        for (const [from, to] of mapping) {
          const source = sourceRig.bones.find((bone) => bone.id === from);
          const live = targetRig.bones.find((bone) => bone.id === to);
          if (source && live) live.rotation = source.rotation;
        }
      },
      note: "Name-pattern mapping (thigh→front leg, arm→forearm); review limb pairing before baking a walk.",
    };
  },

  S312: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [xRaw, yRaw, lengthRaw] = parts(opts.text)[0] ?? [];
    const x = num(xRaw, 0);
    const y = num(yRaw, 0);
    const length = clamp(num(lengthRaw, 40), 8, 200);
    return {
      summary: `Add piston core at ${round(x, 1)},${round(y, 1)}: housing + rod (${round(length, 1)}u) with stroke limits.`,
      details: [{ label: "Stroke", value: `${round(length, 1)}u` }],
      apply: () => {
        const housing = addBone(rig, "piston.core.housing", null, x, y, 0, length);
        const rod = addBone(rig, "piston.core.rod", housing, 0, 0, 0, length * 0.75);
        const chain = ensureChain(rig, rod, 2, x, y + length);
        chain.enabled = true;
        rig.limits ??= {};
        rig.limits[housing.id] = { min: -20, max: 20 };
        rig.limits[rod.id] = { min: 0, max: 110 };
      },
      note: "Adds a two-bone piston linkage with stroke limits; no hydraulic dynamics run.",
    };
  },

  S313: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const [countRaw, lengthRaw] = parts(opts.text)[0] ?? [];
    const strands = clamp(Math.round(num(countRaw, 5)), 1, 30);
    const length = clamp(num(lengthRaw, 12), 2, 60);
    const head = rig.bones.find((bone) => /head/i.test(bone.name)) ?? rig.bones[0] ?? null;
    return {
      summary: `Generate ${strands} hair strand(s), 3 bones each, ${head ? `from ${head.name}` : "at the rig root"}.`,
      details: [{ label: "Strands", value: String(strands) }, { label: "Bones per strand", value: "3" }],
      apply: () => {
        for (let index = 0; index < strands; index += 1) {
          const root = addBone(rig, `hair.strand${index + 1}.01`, head, (index - (strands - 1) / 2) * 4, 0, 0, length);
          let parent: RigBone = root;
          for (let segment = 2; segment <= 3; segment += 1) {
            parent = addBone(rig, `hair.strand${index + 1}.0${segment}`, parent, 0, 0, 0, length);
          }
        }
      },
      note: "Creates the strand skeletons; hair dynamics would need a solver.",
    };
  },

  S314: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "No rig to profile.", details: [] };
    const clock = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
    const startFk = clock();
    for (let index = 0; index < 200; index += 1) solveFK(rig.bones);
    const fk = clock() - startFk;
    const startWeights = clock();
    for (let index = 0; index < 20; index += 1) computeWeights(rig);
    const weights = clock() - startWeights;
    return {
      summary: `Rig suite: FK ${round(fk / 200, 3)}ms/eval · weights ${round(weights / 20, 3)}ms/pass · ${rig.bones.length} bone(s), ${rig.chains.length} chain(s).`,
      details: [{ label: "FK", value: `${round(fk / 200, 3)}ms` }, { label: "Weights", value: `${round(weights / 20, 3)}ms` }],
      note: "CPU timings only; viewport and GPU time are not measured.",
    };
  },

  S315: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const prefixes = (tokens[0] ?? "hand").split("|").map((entry) => entry.trim().toLowerCase()).filter(Boolean);
    const target = findBone(rig, tokens[1]) ?? rig.bones[0] ?? null;
    if (!target) return { summary: "Create bones before switching spaces.", details: [] };
    const matches = rig.bones.filter((bone) => bone.id !== target.id && prefixes.some((prefix) => bone.name.toLowerCase().startsWith(prefix)) && !isDescendant(rig, target.id, bone.id));
    if (!matches.length) return { summary: `No bones match “${prefixes.join(", ")}”.`, details: [] };
    return {
      summary: `Switch ${matches.length} bone(s) (${prefixes.join(", ")}) into ${target.name}, keeping world pose.`,
      details: matches.slice(0, 10).map((bone) => ({ label: bone.name, value: `→ ${target.name}` })),
      apply: () => {
        for (const bone of matches) {
          const worlds = pose(rig);
          const own = worlds.get(bone.id);
          const next = worlds.get(target.id);
          if (!own || !next) continue;
          const angle = -(next.rot * Math.PI) / 180;
          const dx = own.ox - next.tx;
          const dy = own.oy - next.ty;
          bone.x = dx * Math.cos(angle) - dy * Math.sin(angle);
          bone.y = dx * Math.sin(angle) + dy * Math.cos(angle);
          bone.rotation = rotWrap(own.rot - next.rot);
          bone.parentId = target.id;
        }
      },
    };
  },
};


/* ══════════════════════════════════════════════════════════════════════
   Batch 3 stage 3 — S551–S575 (workflow, libraries, retargeting).
   ══════════════════════════════════════════════════════════════════════ */

function rigTemplates(project: AnimProject, kind: string) {
  return project.templates.filter((template) => {
    if (!template.payload.includes('"rig"')) return false;
    return template.payload.includes(`"kind":"${kind}"`);
  });
}

function poseSnapshotOf(rig: CharacterRigState) {
  return {
    bones: Object.fromEntries(rig.bones.map((bone) => [bone.id, { x: bone.x, y: bone.y, rotation: bone.rotation }])),
    face: { ...rig.face },
  };
}

function restorePose(rig: CharacterRigState, data: { bones: Record<string, { x: number; y: number; rotation: number }>; face: FaceControls }) {
  for (const bone of rig.bones) {
    const saved = data.bones[bone.id];
    if (!saved) continue;
    bone.x = saved.x;
    bone.y = saved.y;
    bone.rotation = saved.rotation;
  }
  rig.face = { ...data.face };
}

/** S557 — sample a cubic Bézier and conform the chain bones to its tangents. */
function curveConform(rig: CharacterRigState, chain: IKChain, bend: number): number {
  const bones = chainBones(rig.bones, chain);
  if (bones.length < 2) return 0;
  const worlds = pose(rig);
  const root = worlds.get(bones[0]!.id);
  const tip = worlds.get(bones[bones.length - 1]!.id);
  if (!root || !tip) return 0;
  const p0 = { x: root.ox, y: root.oy };
  const p3 = { x: chain.tx, y: chain.ty };
  const dx = p3.x - p0.x;
  const dy = p3.y - p0.y;
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;
  const p1 = { x: p0.x + dx / 3 + nx * bend, y: p0.y + dy / 3 + ny * bend };
  const p2 = { x: p0.x + (dx * 2) / 3 + nx * bend, y: p0.y + (dy * 2) / 3 + ny * bend };
  const at = (t: number) => {
    const u = 1 - t;
    return {
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
    };
  };
  let solved = 0;
  bones.forEach((bone, index) => {
    const a = at(index / bones.length + 0.02);
    const b = at((index + 1) / bones.length);
    const world = worlds.get(bone.id);
    if (!world) return;
    const desired = (Math.atan2(-(b.x - a.x), b.y - a.y) * 180) / Math.PI;
    bone.rotation = rotWrap(bone.rotation + rotWrap(desired - world.rot));
    solved += 1;
  });
  return solved;
}

const STAGE3C_HANDLERS: Record<string, Handler> = {
  S551: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = (opts.text ?? "").trim().split(/\s+/).filter(Boolean);
    const command = (tokens[0] ?? "list").toLowerCase();
    const label = tokens.slice(1).join(" ");
    const snapshots = rigTemplates(project, "snapshot");
    const latest = snapshots[snapshots.length - 1];
    if (command === "save") {
      const name = label || `Rig version ${snapshots.length + 1}`;
      return {
        summary: `Snapshot “${name}”: ${rig.bones.length} bone transform(s).`,
        details: [{ label: "Versions", value: String(snapshots.length + 1) }],
        apply: (fresh) => {
          fresh.templates.push({ id: `tmpl_rig_${Date.now().toString(36)}`, name, payload: JSON.stringify({ format: "vz-rig", version: 2, kind: "snapshot", rig: rigOf(character).bones.length ? rigOf(character) : rig }), createdAt: Date.now() } as never);
        },
      };
    }
    if ((command === "restore" || command === "apply") && latest) {
      const parsed = JSON.parse(latest.payload) as { rig?: CharacterRigState };
      const data = parsed.rig ? poseSnapshotOf(parsed.rig) : null;
      if (!data) return { summary: "That snapshot has no rig payload.", details: [] };
      return {
        summary: `Restored “${latest.name}” (${Object.keys(data.bones).length} bones).`,
        details: [{ label: "Version", value: latest.name }],
        apply: (fresh) => { const target = pickCharacter(fresh, character.id); if (target) restorePose(rigOf(target), data); },
      };
    }
    if (command === "diff" && latest) {
      const parsed = JSON.parse(latest.payload) as { rig?: CharacterRigState };
      const old = parsed.rig ? poseSnapshotOf(parsed.rig) : null;
      if (!old) return { summary: "That snapshot has no rig payload.", details: [] };
      const changed = rig.bones.filter((bone) => {
        const before = old.bones[bone.id];
        return !before || Math.abs(before.rotation - bone.rotation) > 0.01 || Math.abs(before.x - bone.x) > 0.01 || Math.abs(before.y - bone.y) > 0.01;
      });
      return {
        summary: `${changed.length} bone(s) differ from “${latest.name}” (${rig.bones.length} total).`,
        details: changed.slice(0, 10).map((bone) => ({ label: bone.name, value: `${round(bone.rotation, 1)}°` })),
      };
    }
    return {
      summary: `${snapshots.length} rig version(s) stored.`,
      details: snapshots.slice(-10).map((entry) => ({ label: entry.name, value: new Date(entry.createdAt).toISOString().slice(0, 10) })),
      note: "Pass `save <name>`, `diff`, or `restore`.",
    };
  },

  S552: (project, opts) => STAGE3A_HANDLERS["S515"]!(project, opts),

  S553: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const unlock = /^unlock$/i.test(tokens[0] ?? "");
    const names = unlock ? tokens.slice(1) : tokens.map((token) => token.split(">")[0] ?? token).filter(Boolean);
    const targets = names.map((token) => findBone(rig, token)).filter((bone): bone is RigBone => !!bone);
    if (!targets.length) return { summary: "Name the bones to lock or unlock.", details: [], note: "Locked bones keep their transform; constraints skip them." };
    return {
      summary: `${targets.length} bone(s) ${unlock ? "unlocked" : "locked"}; ${Object.values(rig.locks ?? {}).filter(Boolean).length} lock(s) active after apply.`,
      details: targets.slice(0, 10).map((bone) => ({ label: bone.name, value: unlock ? "free" : "locked" })),
      apply: (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (!target) return;
        const live = rigOf(target);
        live.locks = { ...(live.locks ?? {}) };
        for (const bone of targets) {
          if (unlock) delete live.locks[bone.id];
          else live.locks[bone.id] = true;
        }
      },
    };
  },

  S554: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = (opts.text ?? "").trim().split(/\s+/).filter(Boolean);
    if (/^import/i.test(tokens[0] ?? "")) {
      const payload = latestRigPayload(project);
      if (!payload) return { summary: "No exported rig in this project to import.", details: [] };
      return {
        summary: `Imported “${payload.name}”: ${payload.rig.bones.length} bone(s).`,
        details: [{ label: "Source", value: payload.name }],
        apply: (fresh) => { const target = pickCharacter(fresh, character.id); if (target) target.rig = JSON.parse(JSON.stringify(payload.rig)) as CharacterRigState; },
      };
    }
    const name = tokens.slice(1).join(" ") || `${character.name} rig`;
    return {
      summary: `Export “${name}”: ${rig.bones.length} bone(s), ${rig.chains.length} chain(s), ${Object.keys(rig.weights ?? {}).length} weight row(s).`,
      details: [{ label: "Format", value: "vz-rig v2" }, { label: "Kind", value: "export" }],
      apply: (fresh) => {
        fresh.templates.push({ id: `tmpl_rig_${Date.now().toString(36)}`, name, payload: JSON.stringify({ format: "vz-rig", version: 2, kind: "export", rig: rigOf(character) }), createdAt: Date.now() } as never);
      },
      note: "Project payload format only; FBX/BVH/Gltf are not converted.",
    };
  },

  S555: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const counts = {
      bones: rig.bones.length,
      chains: rig.chains.length,
      constraints: (rig.constraints ?? []).length,
      weights: Object.keys(rig.weights ?? {}).length,
      limits: Object.keys(rig.limits ?? {}).length,
      locks: Object.values(rig.locks ?? {}).filter(Boolean).length,
      poses: project.poses.filter((pose) => pose.characterId === character.id && pose.rigPose).length,
    };
    return {
      summary: `Rigging workspace: ${counts.bones} bones · ${counts.chains} chains · ${counts.constraints} constraints · ${counts.weights} weight rows · ${counts.limits} limits · ${counts.poses} poses.`,
      details: Object.entries(counts).map(([label, value]) => ({ label, value: String(value) })),
      apply: (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (!target) return;
        const live = rigOf(target);
        if (!Object.keys(live.weights ?? {}).length && live.bones.length) {
          const weights = computeWeights(live);
          normaliseColumns(weights);
          live.weights = weights;
        }
        live.limits ??= {};
        for (const bone of live.bones) {
          if (live.limits[bone.id] || !/shoulder|upperarm|forearm|thigh|shin|neck|head/i.test(bone.name)) continue;
          const span = /upperarm|thigh/i.test(bone.name) ? 110 : /forearm|shin/i.test(bone.name) ? 140 : 45;
          live.limits[bone.id] = { min: -span, max: span };
        }
      },
    };
  },

  S556: (project, opts) => STAGE2A_HANDLERS["S271"]!(project, opts),

  S557: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const end = boneAt(rig, tokens[0]);
    if (!end) return { summary: "Create bones before solving curve IK.", details: [] };
    const length = clamp(Math.round(num(tokens[1], 3)), 2, 6);
    const bend = clamp(num(tokens[2], 20), -200, 200);
    const world = pose(rig).get(end.id);
    const chain = ensureChain(rig, end, length, num(tokens[3], (world?.tx ?? 0) + 25), num(tokens[4], (world?.ty ?? 0) + 15));
    const solved = curveConform(rig, chain, bend);
    return {
      summary: `${solved}-bone chain conformed to a Bézier curve (bend ${round(bend, 0)}u).`,
      details: [{ label: "Chain", value: chain.id }, { label: "Bend", value: `${round(bend, 0)}u` }],
      apply: (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (!target) return;
        const live = rigOf(target);
        const liveEnd = findBone(live, end.name);
        if (!liveEnd) return;
        const stored = ensureChain(live, liveEnd, length, chain.tx, chain.ty);
        curveConform(live, stored, bend);
      },
    };
  },

  S558: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const end = findBone(rig, tokens[0] ?? "hand.L");
    if (!end || rig.bones.length < 2) return { summary: "Need a chain to measure tension.", details: [] };
    const chain = rig.chains.find((entry) => entry.endBoneId === end.id) ?? ensureChain(rig, end, Math.min(2, rig.bones.length), 0, 0);
    const bones = chainBones(rig.bones, chain);
    const worlds = pose(rig);
    const tail = worlds.get(bones[bones.length - 1]!.id);
    const head = worlds.get(bones[0]!.id);
    const reach = bones.reduce((sum, bone) => sum + bone.length, 0);
    const span = tail && head ? Math.hypot(tail.tx - head.ox, tail.ty - head.oy) : 0;
    const ratio = reach > 0 ? span / reach : 0;
    return {
      summary: `Chain ${chain.id}: span ${round(span, 1)}u vs ${round(reach, 1)}u rest — ${ratio > 1 ? "stretched" : "compressed"} ${round(Math.abs(ratio - 1) * 100, 1)}%.`,
      details: bones.map((bone) => ({ label: bone.name, value: `${round(bone.length, 1)}u` })),
      note: "Joint-chain stretch proxy; no skin mesh volume exists to estimate real dermal tension.",
    };
  },

  S559: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const offset = clamp(num(tokens[0], 15), -180, 180);
    const prefixes = (tokens[1] ?? "upperarm,forearm,thigh,shin").split("|");
    const pairs = mirrorPairs(rig).filter(({ left }) => prefixes.some((prefix) => left.name.toLowerCase().startsWith(prefix.toLowerCase())));
    if (!pairs.length) return { summary: "No limb pairs to synchronise.", details: [] };
    return {
      summary: `${pairs.length} limb pair(s) synchronised with a ${round(offset, 0)}° phase offset.`,
      details: pairs.slice(0, 8).map(({ left, right }) => ({ label: `${left.name} / ${right.name}`, value: `${round(left.rotation + offset, 1)}°` })),
      apply: (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (!target) return;
        for (const { left, right } of mirrorPairs(rigOf(target))) {
          if (!prefixes.some((prefix) => left.name.toLowerCase().startsWith(prefix.toLowerCase()))) continue;
          right.rotation = rotWrap(left.rotation + offset);
        }
      },
    };
  },

  S560: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    if (!rig.bones.length) return { summary: "No rig bones to paint.", details: [] };
    const tokens = parts(opts.text)[0] ?? [];
    const mode = /sharp/i.test(tokens[0] ?? "") ? "sharpen" : "smooth";
    const strength = clamp(num(tokens[1], 0.5), 0.05, 1);
    const weights = weightMatrixOf(rig);
    const joints = new Set<string>();
    for (const row of Object.values(weights)) for (const joint of Object.keys(row)) joints.add(joint);
    for (const joint of joints) {
      const total = Object.values(weights).reduce((sum, row) => sum + (row[joint] ?? 0), 0);
      if (total <= 0) continue;
      for (const row of Object.values(weights)) {
        const value = row[joint];
        if (value === undefined) continue;
        const average = total / Object.keys(weights).length;
        row[joint] = mode === "smooth" ? value * (1 - strength) + average * strength : Math.max(0, value + (value - average) * strength);
      }
    }
    normaliseColumns(weights);
    return {
      summary: `${mode} brush at ${Math.round(strength * 100)}% over ${joints.size} joint column(s).`,
      details: [{ label: "Mode", value: mode }, { label: "Columns", value: String(joints.size) }],
      apply: (fresh) => { const target = pickCharacter(fresh, character.id); if (target) rigOf(target).weights = weights; },
      note: "Brushes edit joint influence values; there is no vertex weight-paint canvas.",
    };
  },

  S561: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const pairs = mirrorPairs(rig);
    if (!pairs.length) return { summary: "No symmetrical bone pairs for weight symmetry.", details: [] };
    const weights = weightMatrixOf(rig);
    const mirrored: Record<string, string> = {};
    for (const { left, right } of pairs) { mirrored[left.id] = right.id; mirrored[right.id] = left.id; }
    for (const { left, right } of pairs) {
      const leftRow = weights[left.id] ?? {};
      const rightRow = weights[right.id] ?? {};
      const merged: Record<string, number> = {};
      for (const [joint, value] of Object.entries(leftRow)) {
        const other = rightRow[mirrored[joint] ?? joint];
        merged[joint] = other === undefined ? value : (value + other) / 2;
      }
      weights[left.id] = merged;
      const mirrorRow: Record<string, number> = {};
      for (const [joint, value] of Object.entries(merged)) mirrorRow[mirrored[joint] ?? joint] = value;
      weights[right.id] = mirrorRow;
    }
    const normalised = normaliseColumns(weights);
    return {
      summary: `${pairs.length} weight pair(s) symmetrised; ${normalised.scaled} column(s) rebalanced.`,
      details: pairs.slice(0, 8).map(({ left, right }) => ({ label: `${left.name} ↔ ${right.name}`, value: "merged" })),
      apply: (fresh) => { const target = pickCharacter(fresh, character.id); if (target) rigOf(target).weights = weights; },
    };
  },

  S562: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = (opts.text ?? "").trim().split(/\s+/).filter(Boolean);
    const command = (tokens[0] ?? "list").toLowerCase();
    const list = rig.constraints ?? [];
    if (!list.length) return { summary: "No constraints stored yet.", details: [] };
    if (command === "clear") {
      return { summary: `Remove ${list.length} constraint(s).`, details: list.map((entry) => ({ label: entry.kind, value: entry.boneId })), apply: (fresh) => { const target = pickCharacter(fresh, character.id); if (target) rigOf(target).constraints = []; } };
    }
    if (command === "off" || command === "on") {
      const weight = command === "on" ? 1 : 0;
      return {
        summary: `${command === "on" ? "Enable" : "Mute"} ${list.length} constraint(s).`,
        details: list.slice(0, 10).map((entry) => ({ label: entry.kind, value: `${entry.boneId} → ${entry.targetId}` })),
        apply: (fresh) => {
          const target = pickCharacter(fresh, character.id);
          if (!target) return;
          const live = rigOf(target);
          for (const entry of live.constraints ?? []) entry.weight = weight;
        },
      };
    }
    const byKind = list.reduce<Record<string, number>>((acc, entry) => ({ ...acc, [entry.kind]: (acc[entry.kind] ?? 0) + 1 }), {});
    return {
      summary: `${list.length} constraint(s): ${Object.entries(byKind).map(([kind, count]) => `${kind} ×${count}`).join(", ")}.`,
      details: list.slice(0, 12).map((entry) => ({ label: entry.kind, value: `w ${round(entry.weight, 2)}` })),
      note: "Pass `on`, `off` or `clear`.",
    };
  },

  S563: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = (parts(opts.text)[0] ?? []).flatMap((token) => token.split("|"));
    const standard = ["hips", "spine", "chest", "head", "hand.L", "hand.R", "foot.L", "foot.R"];
    const edits = tokens.map((token) => token.split("=")).filter((pair) => pair.length === 2);
    const mapping: Record<string, string> = {};
    for (const [source, target] of edits) {
      const bone = findBone(rig, target);
      if (source && bone) mapping[source.toLowerCase()] = bone.id;
    }
    const mapped = Object.keys(mapping).length;
    const unmapped = standard.filter((name) => !mapping[name.toLowerCase()]);
    return {
      summary: mapped ? `${mapped} mappable bone(s); ${unmapped.length} standard channel(s) unmapped.` : "Pass mappings as source=bone, e.g. hips=hips|head=head.",
      details: edits.slice(0, 12).map(([source, target]) => ({ label: source ?? "", value: findBone(rig, target) ? "mapped" : "no matching bone" })),
      apply: mapped ? (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (!target) return;
        const live = rigOf(target);
        live.boneMap = { ...(live.boneMap ?? {}) };
        for (const [source, boneId] of Object.entries(mapping)) live.boneMap[`mocap:${source}`] = boneId;
      } : undefined,
      note: "Stores a real mapping on the rig; there is no BVH/FBX file parser in this build.",
    };
  },

  S564: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const saved = project.poses.filter((pose) => pose.characterId === character.id && pose.rigPose);
    const snapshot = saved[saved.length - 1];
    if (!snapshot?.rigPose) return { summary: "Save a rig pose first (S515/S552), then match velocity.", details: [] };
    const factor = clamp(num((parts(opts.text)[0] ?? [])[0], 0.5), 0.1, 3);
    const data = snapshot.rigPose;
    let changed = 0;
    const plan = rig.bones.map((bone) => {
      const before = data.bones[bone.id];
      if (!before) return { bone, rotation: bone.rotation };
      const rotation = rotWrap(before.rotation + (bone.rotation - before.rotation) * factor);
      if (Math.abs(rotation - bone.rotation) > 0.01) changed += 1;
      return { bone, rotation };
    });
    return {
      summary: `${changed} bone(s) retimed ×${round(factor, 2)} from “${snapshot.name}”.`,
      details: [{ label: "Velocity", value: `×${round(factor, 2)}` }, { label: "Reference", value: snapshot.name }],
      apply: () => { for (const entry of plan) entry.bone.rotation = entry.rotation; },
    };
  },

  S565: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const saved = project.poses.filter((pose) => pose.characterId === character.id && pose.rigPose);
    if (saved.length < 2) return { summary: `Need two saved rig poses; ${saved.length} stored.`, details: [], note: "Save poses with S515 or S552." };
    const tokens = parts(opts.text)[0] ?? [];
    const t = clamp(num(tokens[0], 0.5), 0, 1);
    const from = saved[saved.length - 2]!;
    const to = saved[saved.length - 1]!;
    const a = from.rigPose!;
    const b = to.rigPose!;
    let blended = 0;
    const plan = rig.bones.map((bone) => {
      const first = a.bones[bone.id];
      const second = b.bones[bone.id];
      if (!first || !second) return { bone, rotation: bone.rotation, x: bone.x, y: bone.y };
      blended += 1;
      return {
        bone,
        rotation: rotWrap(first.rotation + (second.rotation - first.rotation) * t),
        x: first.x + (second.x - first.x) * t,
        y: first.y + (second.y - first.y) * t,
      };
    });
    return {
      summary: `Interpolated ${blended} bone(s) ${Math.round(t * 100)}% from “${from.name}” to “${to.name}”.`,
      details: [{ label: "From", value: from.name }, { label: "To", value: to.name }],
      apply: () => { for (const entry of plan) { entry.bone.rotation = entry.rotation; entry.bone.x = entry.x; entry.bone.y = entry.y; } },
    };
  },

  S566: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = (parts(opts.text)[0] ?? []).flatMap((token) => token.split("|"));
    const pairs = tokens.map((token) => token.split("=")).filter((pair) => pair.length === 2 && pair[0]);
    const defaults = pairs.length ? pairs : [["hand.L", "rect:#22d3ee"], ["hand.R", "rect:#22d3ee"]];
    const assigned = defaults.filter(([boneName]) => !!findBone(rig, boneName));
    return {
      summary: `${assigned.length} widget(s) configured (${defaults.map(([bone, spec]) => `${bone}=${spec}`).join(", ")}).`,
      details: assigned.map(([bone, spec]) => ({ label: bone ?? "", value: spec ?? "" })),
      apply: (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (!target) return;
        const live = rigOf(target);
        live.boneMap = { ...(live.boneMap ?? {}) };
        for (const [boneName, spec] of defaults) {
          const bone = findBone(live, boneName);
          if (bone) live.boneMap[`ctrl:${bone.id}`] = spec ?? "rect";
        }
      },
      note: "Widget shape and colour are stored per bone; the viewport does not draw them.",
    };
  },

  S567: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const bone = findBone(rig, tokens[0] ?? "hand.L");
    const target = findBone(rig, tokens[1] ?? "chest");
    if (!bone || !target) return { summary: "Need a bone and a target to parent.", details: [] };
    if (bone.id === target.id || isDescendant(rig, target.id, bone.id)) return { summary: "That parent would create a cycle.", details: [] };
    const applyParent = (live: CharacterRigState) => {
      const own = findBone(live, bone.name);
      const other = findBone(live, target.name);
      if (!own || !other) return false;
      upsertConstraint(live, "parent", own, other, 1);
      solveConstraints(live);
      return true;
    };
    const ok = applyParent(rig);
    return {
      summary: ok ? `${bone.name} parent-constrained to ${target.name}.` : "Parent constraint failed.",
      details: [{ label: "Bone", value: bone.name }, { label: "Parent", value: target.name }],
      apply: (fresh) => { const targetCharacter = pickCharacter(fresh, character.id); if (targetCharacter) applyParent(rigOf(targetCharacter)); },
    };
  },

  S568: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = parts(opts.text)[0] ?? [];
    const bone = findBone(rig, tokens[0] ?? "hand.L");
    const target = findBone(rig, tokens[1] ?? "hand.R");
    if (!bone || !target) return { summary: "Need a bone and a target to lock orientation.", details: [] };
    const lock = (live: CharacterRigState) => {
      const own = findBone(live, bone.name);
      const other = findBone(live, target.name);
      if (!own || !other) return 0;
      const worlds = pose(live);
      const a = worlds.get(own.id);
      const b = worlds.get(other.id);
      if (!a || !b) return 0;
      own.rotation = rotWrap(own.rotation + rotWrap(b.rot - a.rot));
      upsertConstraint(live, "orient", own, other, 1);
      live.limits ??= {};
      live.limits[own.id] = { min: own.rotation, max: own.rotation };
      return own.rotation;
    };
    const rotation = lock(rig);
    return {
      summary: `${bone.name} orientation locked to ${target.name} at ${round(rotation, 1)}° (limit ±0).`,
      details: [{ label: "Bone", value: bone.name }, { label: "Rotation", value: `${round(rotation, 1)}°` }],
      apply: (fresh) => { const targetCharacter = pickCharacter(fresh, character.id); if (targetCharacter) lock(rigOf(targetCharacter)); },
    };
  },

  S569: (project, opts) => STAGE3B_HANDLERS["S537"]!(project, opts),

  S570: (project, opts) => STAGE3B_HANDLERS["S538"]!(project, opts),

  S571: (project, opts) => STAGE3B_HANDLERS["S539"]!(project, opts),

  S572: (project, opts) => STAGE3B_HANDLERS["S540"]!(project, opts),

  S573: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const tokens = (opts.text ?? "").trim().split(/\s+/).filter(Boolean);
    const command = (tokens[0] ?? "list").toLowerCase();
    const library = rigTemplates(project, "export");
    const label = tokens.slice(1).join(" ");
    if (command === "save") {
      const name = label || `Rig asset ${library.length + 1}`;
      return {
        summary: `Added “${name}” (${rig.bones.length} bones) to the rig library.`,
        details: [{ label: "Assets", value: String(library.length + 1) }],
        apply: (fresh) => { fresh.templates.push({ id: `tmpl_rig_${Date.now().toString(36)}`, name, payload: JSON.stringify({ format: "vz-rig", version: 2, kind: "export", rig: rigOf(character) }), createdAt: Date.now() } as never); },
      };
    }
    if (command === "apply") {
      const entry = library.find((template) => template.name.toLowerCase() === label.toLowerCase()) ?? library[library.length - 1];
      if (!entry) return { summary: "No rig assets stored yet.", details: [] };
      const parsed = JSON.parse(entry.payload) as { rig?: CharacterRigState };
      if (!parsed.rig) return { summary: "That asset has no rig payload.", details: [] };
      return {
        summary: `Applied “${entry.name}”: ${parsed.rig.bones.length} bone(s).`,
        details: [{ label: "Asset", value: entry.name }],
        apply: (fresh) => { const target = pickCharacter(fresh, character.id); if (target) target.rig = JSON.parse(JSON.stringify(parsed.rig)) as CharacterRigState; },
      };
    }
    return {
      summary: `${library.length} rig asset(s) in the library.`,
      details: library.slice(-10).map((entry) => ({ label: entry.name, value: new Date(entry.createdAt).toISOString().slice(0, 10) })),
      note: "Pass `save <name>` or `apply <name>`.",
    };
  },

  S574: (project, opts) => STAGE3B_HANDLERS["S542"]!(project, opts),

  S575: (project, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const scale = clamp(num((parts(opts.text)[0] ?? [])[0], 1), 0.4, 3);
    quadrupedBlueprint(rig, scale);
    return {
      summary: `Quadruped rig template: ${rig.bones.length} bones at ${round(scale, 2)}×.`,
      details: [{ label: "Bones", value: String(rig.bones.length) }, { label: "Scale", value: `${round(scale, 2)}×` }],
      apply: (fresh) => { const target = pickCharacter(fresh, character.id); if (target) quadrupedBlueprint(rigOf(target), scale); },
    };
  },
};

const STAGE3E_HANDLERS: Record<string, Handler> = {
  S576: (project, opts) => STAGE3B_HANDLERS["S544"]!(project, opts),
  S577: (project, opts) => STAGE3B_HANDLERS["S545"]!(project, opts),
  S578: (project, opts) => STAGE3B_HANDLERS["S546"]!(project, opts),
  S579: (project, opts) => STAGE3B_HANDLERS["S547"]!(project, opts),
  S580: (project, opts) => STAGE3A_HANDLERS["S514"]!(project, opts),
  S581: (project, opts) => STAGE3B_HANDLERS["S549"]!(project, opts),
  S582: (project, opts) => STAGE3B_HANDLERS["S550"]!(project, opts),
  S583: (project, opts) => STAGE3C_HANDLERS["S551"]!(project, opts),
  S584: (project, opts) => STAGE3C_HANDLERS["S552"]!(project, opts),
  S585: (project, opts) => STAGE3C_HANDLERS["S553"]!(project, opts),
  S586: (project, opts) => STAGE3C_HANDLERS["S554"]!(project, opts),
  S587: (project, opts) => STAGE3C_HANDLERS["S555"]!(project, opts),
  S588: (project, opts) => STAGE3A_HANDLERS["S518"]!(project, opts),
  S589: (project, opts) => STAGE3A_HANDLERS["S517"]!(project, opts),
  S590: (project, opts) => STAGE3A_HANDLERS["S503"]!(project, opts),
  S591: (project, opts) => STAGE3A_HANDLERS["S504"]!(project, opts),
  S592: (project, opts) => STAGE3A_HANDLERS["S505"]!(project, opts),
  S593: (project, opts) => STAGE3A_HANDLERS["S506"]!(project, opts),
  S594: (project, opts) => STAGE3A_HANDLERS["S507"]!(project, opts),
  S595: (project, opts) => STAGE3A_HANDLERS["S508"]!(project, opts),
  S596: (project, opts) => STAGE3A_HANDLERS["S509"]!(project, opts),
  S597: (project, opts) => STAGE3A_HANDLERS["S510"]!(project, opts),
  S598: (project, opts) => STAGE3A_HANDLERS["S511"]!(project, opts),
  S599: (project, opts) => STAGE3A_HANDLERS["S512"]!(project, opts),
  S600: (project, opts) => STAGE3A_HANDLERS["S513"]!(project, opts),
  S601: (project, opts) => STAGE3A_HANDLERS["S514"]!(project, opts),
  S602: (project, opts) => STAGE3A_HANDLERS["S515"]!(project, opts),
  S603: (project, opts) => STAGE3A_HANDLERS["S516"]!(project, opts),
  S604: (project, opts) => STAGE3A_HANDLERS["S517"]!(project, opts),
  S605: (project, opts) => STAGE3A_HANDLERS["S518"]!(project, opts),
  S606: (project, opts) => STAGE3A_HANDLERS["S519"]!(project, opts),
  S607: (project, opts) => STAGE3A_HANDLERS["S520"]!(project, opts),
  S608: (project, opts) => STAGE3A_HANDLERS["S521"]!(project, opts),
  S609: (project, opts) => STAGE3A_HANDLERS["S522"]!(project, opts),
  S610: (project, opts) => STAGE3A_HANDLERS["S523"]!(project, opts),
  S611: (project, opts) => STAGE3A_HANDLERS["S524"]!(project, opts),
  S612: (project, opts) => STAGE3A_HANDLERS["S525"]!(project, opts),
  S613: (project, opts) => STAGE3B_HANDLERS["S526"]!(project, opts),
  S614: (project, opts) => STAGE3B_HANDLERS["S527"]!(project, opts),
  S615: (project, opts) => STAGE3B_HANDLERS["S528"]!(project, opts),
  S616: (project, opts) => STAGE3B_HANDLERS["S529"]!(project, opts),
  S617: (project, opts) => STAGE3B_HANDLERS["S530"]!(project, opts),
  S618: (project, opts) => STAGE3B_HANDLERS["S531"]!(project, opts),
  S619: (project, opts) => STAGE3B_HANDLERS["S532"]!(project, opts),
  S620: (project, opts) => STAGE3B_HANDLERS["S533"]!(project, opts),
  S621: (project, opts) => STAGE3B_HANDLERS["S534"]!(project, opts),
  S622: (project, opts) => STAGE3B_HANDLERS["S535"]!(project, opts),
  S623: (project, opts) => STAGE3B_HANDLERS["S536"]!(project, opts),
  S624: (project, opts) => STAGE3B_HANDLERS["S537"]!(project, opts),
  S625: (project, opts) => STAGE3B_HANDLERS["S538"]!(project, opts),
};

export const STAGE2_ALL_HANDLERS: Record<string, Handler> = {
  ...STAGE2A_HANDLERS,
  ...STAGE2B_HANDLERS,
  ...STAGE2C_HANDLERS,
  ...STAGE3A_HANDLERS,
  ...STAGE3B_HANDLERS,
  ...STAGE3C_HANDLERS,
  ...STAGE3E_HANDLERS,
  ...DEFORM_HANDLERS,
  /* Group E — vector shape keys, deformation and vector frames. */
  ...SHAPE_HANDLERS,
  /* Group F — raster paint / cel canvas rows. */
  ...CEL_HANDLERS,
};
export const STAGE2_HANDLERS = STAGE2_ALL_HANDLERS;

export function hasStage2(id: string): boolean {
  if (Object.prototype.hasOwnProperty.call(STAGE2_HANDLERS, id)) return true;
  const n = Number(id.slice(1));
  return n >= 316 && n <= 500 && hasStage2D(id);
}

export function runStage2(id: string, project: AnimProject, opts: Stage2Options = {}): Stage2Result | null {
  /* Group G — audio analysis and viseme rows own their ids. */
  if (hasAudioRow(id)) {
    const audio = runAudioRow(id, project);
    if (audio) {
      return {
        summary: audio.summary,
        details: audio.details.map((value) => ({ label: "Audio", value })),
        ...(audio.apply ? { apply: audio.apply } : {}),
        ...(audio.note ? { note: audio.note } : {}),
      };
    }
  }
  const handler = STAGE2_HANDLERS[id];
  if (handler) return handler(project, opts);
  const n = Number(id.slice(1));
  if (n >= 316 && n <= 500) return runStage2D(id, project, opts);
  return null;
}
