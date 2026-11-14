/**
 * Batch 2, Stage 1 — S251–S275 on real character rigs.
 *
 * Shared engines: this module reuses the stage-1 rig helpers (character
 * selection, FK solving, two-bone pole solve, weight computation/normalisation,
 * IK chain storage) and the studio's `solveFK` / `chainBones`. Every mutating
 * tool returns `apply`, which the caller runs against a freshly read project
 * before saving, so previews never write.
 */
import type { AnimProject, AnimCharacter, CharacterRigState, RigBone, IKChain, AnimPose, FaceControls } from "../animation-studio/types";
import { solveFK, chainBones } from "../animation-studio/rig";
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

export const STAGE2_HANDLERS: Record<string, Handler> = {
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

export function hasStage2(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(STAGE2_HANDLERS, id);
}

export function runStage2(id: string, project: AnimProject, opts: Stage2Options = {}): Stage2Result | null {
  const handler = STAGE2_HANDLERS[id];
  if (!handler) return null;
  return handler(project, opts);
}
