/**
 * Batch 2, stages 1–3 — S251–S315 on real character rigs.
 *
 * Shared engines: this module reuses the stage-1 rig helpers (character
 * selection, FK solving, two-bone pole solve, weight computation/normalisation,
 * IK chain storage) and the studio's `solveFK` / `chainBones`. Every mutating
 * tool returns `apply`, which the caller runs against a freshly read project
 * before saving, so previews never write.
 */
import type { AnimProject, AnimCharacter, CharacterRigState, RigBone, IKChain, AnimPose, FaceControls, RigConstraint, RigConstraintKind } from "../animation-studio/types";
import { solveFK, chainBones, solveIKCCD } from "../animation-studio/rig";
import { hasStage2D, runStage2D } from "./run2";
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

  S264: () => ({
    summary: "Custom controller shapes and rig widget layouts are not stored by this build.",
    details: [{ label: "Available rig data", value: "bones, chains, weights, limits" }, { label: "Missing", value: "controller shape + widget model" }],
    note: "Planned: needs a persisted controller-shape model before a builder can be honest.",
  }),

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
      apply: () => {
        for (const { bone, parent } of bindings) {
          const target = rig.bones.find((entry) => entry.id === bone.id);
          if (target) target.parentId = parent.id;
        }
      },
      note: "Proximity binding only; no atomic or physics-level joint synthesis.",
    };
  },

  S272: () => ({
    summary: "Curve-path IK is not available: chains store a point target, not a spline.",
    details: [{ label: "Available", value: "point-target IK (2-bone and CCD)" }, { label: "Missing", value: "curve path on IK chains" }],
    note: "Planned: needs a path field on IK chains and a curve solver.",
  }),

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
    if (isDescendant(rig, target.id, bone.id)) continue;
    if (reparentKeepingWorld(rig, bone, target)) solved += 1;
  }
  const worlds = pose(rig);
  for (const constraint of list) {
    if (constraint.kind === "parent") continue;
    const bone = rig.bones.find((entry) => entry.id === constraint.boneId);
    const target = rig.bones.find((entry) => entry.id === constraint.targetId);
    if (!bone || !target) continue;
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

  S281: () => ({
    summary: "Custom controller shapes and widget layouts are not stored by this build.",
    details: [{ label: "Available rig data", value: "bones, chains, weights, limits, constraints" }, { label: "Missing", value: "controller shape + widget layout model" }],
    note: "Planned: needs a persisted controller-shape and widget model before a UI designer can be honest.",
  }),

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


export const STAGE2_ALL_HANDLERS: Record<string, Handler> = { ...STAGE2A_HANDLERS, ...STAGE2B_HANDLERS, ...STAGE2C_HANDLERS };
export const STAGE2_HANDLERS = STAGE2_ALL_HANDLERS;

export function hasStage2(id: string): boolean {
  if (Object.prototype.hasOwnProperty.call(STAGE2_HANDLERS, id)) return true;
  const n = Number(id.slice(1));
  return n >= 316 && n <= 500 && hasStage2D(id);
}

export function runStage2(id: string, project: AnimProject, opts: Stage2Options = {}): Stage2Result | null {
  const handler = STAGE2_HANDLERS[id];
  if (handler) return handler(project, opts);
  const n = Number(id.slice(1));
  if (n >= 316 && n <= 500) return runStage2D(id, project, opts);
  return null;
}
