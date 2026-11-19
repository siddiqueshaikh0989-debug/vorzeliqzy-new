/**
 * S026–S065 — apply handlers for the rig tools.
 *
 * Each entry performs the operation its id names on the open character's stored
 * rig (`CharacterRigState`), and returns a one-line description of what changed,
 * or null when the project has no rig to edit. The runners in `rig.ts` measure;
 * these write. Nothing here fabricates a skeleton result: a rig with no head bone
 * gets no invented head bone.
 *
 * A few operations act on one bone rather than the whole rig (S046 space switch,
 * S063 freeze). Those accept an explicit target through `RigApplyOptions`: the
 * caller passes the bone the user has selected. With no target they fall back to
 * a documented default — see each entry — and never sweep the whole rig.
 *
 * Honest scope: bones are 2D rest-space bones (x, y, rotation, length) with an IK
 * chain list, influence weights, limits, constraints, locks, face channels,
 * expressions and mouth cues. There is no skinned mesh here (that is S002/S009/
 * S010 and stays with the mesh-deformer work), so these handlers never claim
 * vertex deformation.
 */
import type {
  AnimProject,
  CharacterRigState,
  FaceControls,
  MouthCue,
  MouthShape,
  RigBone,
  RigConstraint,
} from "../animation-studio/types";
import { defaultFace } from "../animation-studio/types";
import { captureRigPose } from "../animation-studio/rig";
import { clamp, mirrorBone, r2 } from "./context";

export interface RigTarget {
  character: AnimProject["characters"][number];
  rig: CharacterRigState;
}

/**
 * Which bone a single-bone operation acts on. The caller supplies the user's
 * selection; when it is omitted the operation uses its own documented default
 * (the deepest parented bone for S046, the rig root for S063).
 */
export interface RigApplyOptions {
  /** Bone id; wins over `boneName`. */
  boneId?: string | undefined;
  /** Exact bone name, used when no id is given. */
  boneName?: string | undefined;
}

export interface RigControl {
  /** What Apply writes, shown in the run summary before the user commits. */
  intent: string;
  /** Mutates the rig; returns what changed, or null when there is nothing to edit. */
  apply: (project: AnimProject, options?: RigApplyOptions) => string | null;
}

const rigOf = (project: AnimProject): RigTarget | null => {
  const character = project.characters.find((item) => (item.rig?.bones ?? []).length > 0);
  return character ? { character, rig: character.rig } : null;
};

/** True when the project has a rig the rig tools can operate on. */
export const hasRig = (project: AnimProject): boolean => rigOf(project) !== null;

const named = (bones: RigBone[], pattern: RegExp) =>
  bones.filter((bone) => pattern.test(bone.id) || pattern.test(bone.name));

const uid = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${Math.round(Math.random() * 1e6).toString(36)}`;

const faceKeys: Array<keyof FaceControls> = [
  "eyeL",
  "eyeR",
  "browL",
  "browR",
  "mouthOpen",
  "mouthWide",
  "jaw",
];

/** Viseme → stored face channels (heuristic mapping, not speech recognition). */
const visemeFace = (shape: MouthShape): Partial<FaceControls> => {
  switch (shape) {
    case "A":
      return { mouthOpen: 78, mouthWide: 46, jaw: 70 };
    case "B":
      return { mouthOpen: 40, mouthWide: 38, jaw: 44 };
    case "C":
      return { mouthOpen: 34, mouthWide: 72, jaw: 40 };
    case "D":
      return { mouthOpen: 30, mouthWide: 44, jaw: 52 };
    case "E":
      return { mouthOpen: 56, mouthWide: 60, jaw: 54 };
    case "F":
      return { mouthOpen: 24, mouthWide: 40, jaw: 36 };
    default:
      return { mouthOpen: 12, mouthWide: 40, jaw: 20 };
  }
};

const ensureBone = (
  rig: CharacterRigState,
  id: string,
  name: string,
  parentId: string | null,
  x: number,
  y: number,
  length = 10,
): boolean => {
  if (rig.bones.some((bone) => bone.id === id)) return false;
  rig.bones.push({ id, name, parentId, x, y, rotation: 0, length });
  return true;
};

const rootId = (rig: CharacterRigState) => rig.bones.find((bone) => !bone.parentId)?.id ?? null;

/** Parent-chain depth of a bone; cycles and dangling parents stop the walk. */
const depthOf = (rig: CharacterRigState, bone: RigBone): number => {
  let depth = 0;
  let current: RigBone | undefined = bone;
  const seen = new Set<string>([bone.id]);
  while (current?.parentId) {
    const parent = rig.bones.find((entry) => entry.id === current?.parentId);
    if (!parent || seen.has(parent.id)) break;
    seen.add(parent.id);
    depth += 1;
    current = parent;
  }
  return depth;
};

/** Deepest bone that has a parent — the S046 default target. */
const deepestParented = (rig: CharacterRigState): RigBone | null => {
  let best: RigBone | null = null;
  let bestDepth = -1;
  for (const bone of rig.bones) {
    if (!bone.parentId) continue;
    const depth = depthOf(rig, bone);
    if (depth > bestDepth) {
      best = bone;
      bestDepth = depth;
    }
  }
  return best;
};

/**
 * Resolve the bone an operation should edit: an explicit id or name when the
 * caller supplies one (an unknown target resolves to null so the control
 * refuses rather than editing a different bone), otherwise `fallback`.
 */
const targetBone = (
  rig: CharacterRigState,
  options: RigApplyOptions | undefined,
  fallback: (rig: CharacterRigState) => RigBone | null,
): RigBone | null => {
  if (options?.boneId) return rig.bones.find((bone) => bone.id === options.boneId) ?? null;
  if (options?.boneName) return rig.bones.find((bone) => bone.name === options.boneName) ?? null;
  return fallback(rig);
};

const control = (intent: string, apply: RigControl["apply"]): RigControl => ({ intent, apply });

const withRig =
  (
    fn: (
      target: RigTarget,
      project: AnimProject,
      options: RigApplyOptions | undefined,
    ) => string | null,
  ): RigControl["apply"] =>
  (project, options) => {
    const target = rigOf(project);
    return target ? fn(target, project, options) : null;
  };

export const RIG_CONTROLS: Record<string, RigControl> = {
  /* ── A1.1 skeletal controls (S026–S029) ───────────────────────────── */
  S026: control(
    "align the neck and head chain to 0°",
    withRig(({ rig }) => {
      const bones = named(rig.bones, /neck|head/i);
      if (!bones.length) return null;
      for (const bone of bones) bone.rotation = 0;
      return `Aligned ${bones.length} neck/head bone(s) to 0° (${bones.map((bone) => bone.name).join(", ")}).`;
    }),
  ),
  S027: control(
    "level both shoulders to a neutral drop",
    withRig(({ rig }) => {
      const bones = named(rig.bones, /shoulder|clavicle/i);
      if (!bones.length) return null;
      for (const bone of bones) bone.rotation = 0;
      return `Levelled ${bones.length} shoulder/clavicle bone(s) to 0°.`;
    }),
  ),
  S028: control(
    "curl every finger bone by +15°",
    withRig(({ rig }) => {
      const bones = named(rig.bones, /finger|thumb|index|middle|ring|pinky/i);
      if (!bones.length) return null;
      for (const bone of bones) bone.rotation = r2(clamp(bone.rotation + 15, -95, 95));
      const total = bones.reduce((sum, bone) => sum + Math.abs(bone.rotation), 0);
      return `Curled ${bones.length} finger bone(s) by +15° (total curl ${r2(total)}°).`;
    }),
  ),
  S029: control(
    "plant the foot and toe bones flat",
    withRig(({ rig }) => {
      const bones = named(rig.bones, /toe|foot|heel|ankle/i);
      if (!bones.length) return null;
      for (const bone of bones) bone.rotation = 0;
      return `Planted ${bones.length} foot/toe bone(s) at 0° for a flat balance base.`;
    }),
  ),

  /* ── A1.2 facial controls (S030–S037) ─────────────────────────────── */
  S030: control(
    "zero the facial bones and neutralise the face channels",
    withRig(({ rig }) => {
      const bones = named(rig.bones, /jaw|eye|brow|face|cheek|lip/i);
      for (const bone of bones) bone.rotation = 0;
      rig.face = defaultFace();
      return `Zeroed ${bones.length} facial bone(s) and reset 7 face channel(s) to neutral.`;
    }),
  ),
  S031: control(
    "centre both eye controls",
    withRig(({ rig }) => {
      rig.face.eyeL = 50;
      rig.face.eyeR = 50;
      return "Centred the eye controllers at 50/50 (straight-ahead gaze).";
    }),
  ),
  S032: control(
    "close the jaw to neutral",
    withRig(({ rig }) => {
      rig.face.jaw = 50;
      const bones = named(rig.bones, /jaw|chin/i);
      for (const bone of bones) bone.rotation = 0;
      return `Closed the jaw to 50 and reset ${bones.length} jaw bone(s).`;
    }),
  ),
  S033: control(
    "neutralise the mouth corners and opening",
    withRig(({ rig }) => {
      rig.face.mouthOpen = 50;
      rig.face.mouthWide = 50;
      return "Neutralised mouth opening and width to 50/50.";
    }),
  ),
  S034: control(
    "level both eyebrows",
    withRig(({ rig }) => {
      const level = r2(((rig.face.browL ?? 50) + (rig.face.browR ?? 50)) / 2);
      rig.face.browL = level;
      rig.face.browR = level;
      return `Levelled the eyebrows to ${level}/${level} (asymmetry removed).`;
    }),
  ),
  S035: control(
    "apply the first lip-sync cue to the mouth channels",
    withRig(({ rig }) => {
      const cue = [...(rig.mouthCues ?? [])].sort((a, b) => a.frame - b.frame)[0];
      if (!cue) return null;
      const values = visemeFace(cue.shape);
      for (const [key, value] of Object.entries(values) as Array<[keyof FaceControls, number]>)
        rig.face[key] = value;
      rig.mouthCues = rig.mouthCues.map((entry: MouthCue) => ({ ...entry, generated: true }));
      return `Applied viseme “${cue.shape}” at frame ${cue.frame} to 3 mouth channel(s); ${rig.mouthCues.length} cue(s) marked generated.`;
    }),
  ),
  S036: control(
    "save the current face as a blendshape preset",
    withRig(({ rig }) => {
      if (rig.expressions.length >= 24) return null;
      const name = `Face preset ${rig.expressions.length + 1}`;
      rig.expressions.push({ id: uid("expr"), name, face: { ...rig.face } });
      return `Stored “${name}” with 7 channel value(s); ${rig.expressions.length} preset(s) now saved.`;
    }),
  ),
  S037: control(
    "clamp and store the shape-key vector",
    withRig(({ rig }) => {
      let clamped = 0;
      for (const key of faceKeys) {
        const value = clamp(rig.face[key] ?? 50, 0, 100);
        if (value !== rig.face[key]) clamped += 1;
        rig.face[key] = value;
      }
      if (rig.expressions.length >= 24)
        return `Clamped ${clamped} shape-key channel(s); preset limit reached.`;
      const name = `Shape key ${rig.expressions.length + 1}`;
      rig.expressions.push({ id: uid("shape"), name, face: { ...rig.face } });
      return `Clamped ${clamped} channel(s) and stored “${name}” as a shape-key vector.`;
    }),
  ),

  /* ── A1.3 rig interface and constraints (S038–S048) ───────────────── */
  S038: control(
    "give every bone a box controller",
    withRig(({ rig }) => {
      rig.controllers ??= [];
      const have = new Set(rig.controllers.map((entry) => entry.boneId));
      let added = 0;
      for (const bone of rig.bones) {
        if (have.has(bone.id)) continue;
        rig.controllers.push({ boneId: bone.id, shape: "box", radius: 6, colour: "#7ad0ff" });
        added += 1;
      }
      return `Added ${added} box controller(s); ${rig.controllers.length} control(s) exposed in the rig interface.`;
    }),
  ),
  S039: control(
    "size circle controllers from bone length",
    withRig(({ rig }) => {
      rig.controllers ??= [];
      const byBone = new Map(rig.controllers.map((entry) => [entry.boneId, entry]));
      for (const bone of rig.bones) {
        const radius = r2(clamp(bone.length * 0.3, 2, 24));
        const existing = byBone.get(bone.id);
        if (existing) {
          existing.shape = "circle";
          existing.radius = radius;
        } else {
          rig.controllers.push({ boneId: bone.id, shape: "circle", radius, colour: "#ffd27a" });
        }
      }
      const total = rig.controllers.reduce((sum, entry) => sum + entry.radius, 0);
      return `Resized ${rig.controllers.length} controller shape(s) to bone length (total radius ${r2(total)}).`;
    }),
  ),
  S040: control(
    "de-duplicate constraints and clamp their weights",
    withRig(({ rig }) => {
      const list = rig.constraints ?? [];
      const seen = new Set<string>();
      const kept: RigConstraint[] = [];
      let removed = 0;
      for (const entry of list) {
        const key = `${entry.kind}:${entry.boneId}:${entry.targetId}`;
        if (seen.has(key)) {
          removed += 1;
          continue;
        }
        seen.add(key);
        kept.push({ ...entry, weight: clamp(entry.weight, 0, 1) });
      }
      rig.constraints = kept;
      return `Kept ${kept.length} constraint(s), removed ${removed} duplicate(s), clamped every weight into 0..1.`;
    }),
  ),
  S041: control(
    "add a parent constraint for every parented bone",
    withRig(({ rig }) => {
      const list = rig.constraints ?? [];
      let added = 0;
      for (const bone of rig.bones) {
        if (!bone.parentId) continue;
        if (list.some((entry) => entry.kind === "parent" && entry.boneId === bone.id)) continue;
        list.push({
          id: uid("con"),
          kind: "parent",
          boneId: bone.id,
          targetId: bone.parentId,
          weight: 1,
        });
        added += 1;
      }
      rig.constraints = list;
      return `Added ${added} parent constraint(s); ${list.length} constraint(s) stored on the rig.`;
    }),
  ),
  S042: control(
    "aim the head at the last bone",
    withRig(({ rig }) => {
      const head = named(rig.bones, /head/i)[0] ?? rig.bones[0];
      const target = rig.bones[rig.bones.length - 1];
      if (!head || !target || head.id === target.id) return null;
      const list = rig.constraints ?? [];
      if (
        list.some(
          (entry) =>
            entry.kind === "orient" && entry.boneId === head.id && entry.targetId === target.id,
        )
      )
        return null;
      list.push({
        id: uid("con"),
        kind: "orient",
        boneId: head.id,
        targetId: target.id,
        weight: 1,
      });
      rig.constraints = list;
      return `Added an aim constraint: ${head.name} tracks ${target.name}.`;
    }),
  ),
  S043: control(
    "lock orientation on every limited joint",
    withRig(({ rig }) => {
      const list = rig.constraints ?? [];
      let added = 0;
      for (const id of Object.keys(rig.limits ?? {})) {
        if (!rig.bones.some((bone) => bone.id === id)) continue;
        if (list.some((entry) => entry.kind === "orient" && entry.boneId === id)) continue;
        const parent = rig.bones.find((bone) => bone.id === id)?.parentId;
        if (!parent) continue;
        list.push({ id: uid("con"), kind: "orient", boneId: id, targetId: parent, weight: 1 });
        added += 1;
      }
      rig.constraints = list;
      return added ? `Added ${added} orientation constraint(s) on limited joints.` : null;
    }),
  ),
  S044: control(
    "anchor each IK chain end with a point constraint",
    withRig(({ rig }) => {
      const list = rig.constraints ?? [];
      const root = rootId(rig);
      let added = 0;
      for (const chain of rig.chains) {
        if (!root || !rig.bones.some((bone) => bone.id === chain.endBoneId)) continue;
        if (list.some((entry) => entry.kind === "point" && entry.boneId === chain.endBoneId))
          continue;
        list.push({
          id: uid("con"),
          kind: "point",
          boneId: chain.endBoneId,
          targetId: root,
          weight: 1,
        });
        added += 1;
      }
      rig.constraints = list;
      return added ? `Anchored ${added} chain end(s) with a point constraint to ${root}.` : null;
    }),
  ),
  S045: control(
    "add a scale constraint from the root to the last bone",
    withRig(({ rig }) => {
      const root = rootId(rig);
      const last = rig.bones[rig.bones.length - 1];
      if (!root || !last || root === last.id) return null;
      const list = rig.constraints ?? [];
      if (list.some((entry) => entry.kind === "scale")) return null;
      list.push({ id: uid("con"), kind: "scale", boneId: last.id, targetId: root, weight: 1 });
      rig.constraints = list;
      return `Added a scale constraint: ${last.name} inherits scale from ${root}.`;
    }),
  ),
  // Target bone: `options.boneId`/`boneName`, else the deepest parented bone.
  S046: control(
    "space-switch the target bone up one parent level",
    withRig(({ rig }, _project, options) => {
      const bone = targetBone(rig, options, deepestParented);
      if (!bone?.parentId) return null;
      const parent = rig.bones.find((entry) => entry.id === bone.parentId);
      if (!parent) return null;
      const grand = parent.parentId ?? null;
      bone.parentId = grand;
      const chosen = options?.boneId || options?.boneName ? "" : " (default target: deepest bone)";
      return `Space-switched ${bone.name} from ${parent.name} to ${grand ?? "the rig root"}${chosen}.`;
    }),
  ),
  S047: control(
    "mirror left-side rotations onto the right side",
    withRig(({ rig }) => {
      let mirrored = 0;
      for (const bone of rig.bones) {
        if (!/_L\b|_L$|\.L$/.test(bone.id) && !/_L\b|_L$|\.L$/.test(bone.name)) continue;
        const partner = rig.bones.find(
          (entry) => entry.id === mirrorBone(bone.id) || entry.name === mirrorBone(bone.name),
        );
        if (!partner) continue;
        partner.rotation = r2(-bone.rotation);
        mirrored += 1;
      }
      return mirrored ? `Mirrored ${mirrored} left bone(s) onto their right partners.` : null;
    }),
  ),
  S048: control(
    "average mirrored rotations into a symmetric pose",
    withRig(({ rig }) => {
      let pairs = 0;
      const done = new Set<string>();
      for (const bone of rig.bones) {
        if (done.has(bone.id)) continue;
        const partner = rig.bones.find(
          (entry) => entry.id === mirrorBone(bone.id) || entry.name === mirrorBone(bone.name),
        );
        if (!partner || partner.id === bone.id) continue;
        const level = r2((Math.abs(bone.rotation) + Math.abs(partner.rotation)) / 2);
        const sign = bone.rotation < 0 ? -1 : 1;
        bone.rotation = r2(level * sign);
        partner.rotation = r2(level * -sign);
        done.add(bone.id);
        done.add(partner.id);
        pairs += 1;
      }
      return pairs ? `Symmetrised ${pairs} mirrored pair(s) to equal magnitude.` : null;
    }),
  ),

  /* ── A1.4 generators and templates (S049–S055) ────────────────────── */
  S049: control(
    "save the current rig as a reusable template",
    withRig(({ rig }, project) => {
      const name = `${project.characters.find((item) => item.rig === rig)?.name ?? "Rig"} template ${project.templates.length + 1}`;
      project.templates.push({
        id: uid("tpl"),
        name,
        payload: JSON.stringify({ rig }),
        createdAt: Date.now(),
      });
      return `Saved “${name}” (${rig.bones.length} bone(s)); ${project.templates.length} template(s) in the library.`;
    }),
  ),
  S050: control(
    "add the missing biped core bones",
    withRig(({ rig }) => {
      const added: string[] = [];
      const hips = ensureBone(rig, "hips", "hips", null, 0, 0, 12) ? "hips" : null;
      if (hips) added.push(hips);
      const root = rootId(rig);
      if (ensureBone(rig, "spine", "spine", root, 0, 10, 12)) added.push("spine");
      if (ensureBone(rig, "head", "head", root, 0, 22, 8)) added.push("head");
      return added.length
        ? `Generated biped bones: ${added.join(", ")} (${rig.bones.length} total).`
        : null;
    }),
  ),
  S051: control(
    "add the missing quadruped leg chains",
    withRig(({ rig }) => {
      const root = rootId(rig);
      const added: string[] = [];
      for (const [id, x] of [
        ["frontleg_L", -6],
        ["frontleg_R", 6],
        ["backleg_L", -6],
        ["backleg_R", 6],
      ] as const) {
        if (ensureBone(rig, id, id.replace("_", " "), root, x, id.startsWith("front") ? 6 : -6, 10))
          added.push(id);
      }
      return added.length ? `Generated quad legs: ${added.join(", ")}.` : null;
    }),
  ),
  S052: control(
    "add a third limb pair for a multi-limb creature",
    withRig(({ rig }) => {
      const root = rootId(rig);
      const added: string[] = [];
      if (ensureBone(rig, "arm3_L", "arm 3 L", root, -9, 4, 9)) added.push("arm3_L");
      if (ensureBone(rig, "arm3_R", "arm 3 R", root, 9, 4, 9)) added.push("arm3_R");
      return added.length ? `Added multi-limb bones: ${added.join(", ")}.` : null;
    }),
  ),
  S053: control(
    "add articulated piston bones at the joints",
    withRig(({ rig }) => {
      const joints = rig.bones.filter((bone) => bone.parentId).slice(0, 4);
      const added: string[] = [];
      for (const joint of joints) {
        const id = `piston_${joint.id}`;
        if (ensureBone(rig, id, `piston ${joint.name}`, joint.id, joint.x, joint.y, 4))
          added.push(id);
      }
      return added.length ? `Added ${added.length} mechanical piston bone(s).` : null;
    }),
  ),
  S054: control(
    "add a chassis and two wheel bones",
    withRig(({ rig }) => {
      const added: string[] = [];
      const chassis = ensureBone(rig, "chassis", "chassis", rootId(rig), 0, 0, 18);
      if (chassis) added.push("chassis");
      for (const [id, x] of [
        ["wheel_L", -8],
        ["wheel_R", 8],
      ] as const) {
        if (ensureBone(rig, id, id.replace("_", " "), rootId(rig), x, -6, 6)) added.push(id);
      }
      return added.length ? `Generated vehicle bones: ${added.join(", ")}.` : null;
    }),
  ),
  S055: control(
    "add a prop attachment bone",
    withRig(({ rig }) => {
      const hand = named(rig.bones, /hand|wrist/i)[0] ?? rig.bones[rig.bones.length - 1];
      if (!hand) return null;
      if (!ensureBone(rig, "prop_attach", "prop attach", hand.id, hand.x, hand.y - 2, 4))
        return null;
      return `Added prop_attach under ${hand.name} for accessories.`;
    }),
  ),

  /* ── A1.5 validation, influences, history (S056–S060) ─────────────── */
  S056: control(
    "repair orphan bones and duplicate ids",
    withRig(({ rig }) => {
      const ids = new Set<string>();
      const kept: RigBone[] = [];
      let duplicates = 0;
      for (const bone of rig.bones) {
        if (ids.has(bone.id)) {
          duplicates += 1;
          continue;
        }
        ids.add(bone.id);
        kept.push(bone);
      }
      const root = kept.find((bone) => !bone.parentId)?.id ?? null;
      let orphans = 0;
      for (const bone of kept) {
        if (bone.parentId && !ids.has(bone.parentId)) {
          bone.parentId = root;
          orphans += 1;
        }
      }
      rig.bones = kept;
      return `Repaired ${orphans} orphan(s) and dropped ${duplicates} duplicate id(s); ${kept.length} bone(s) valid.`;
    }),
  ),
  S057: control(
    "normalise every rotation into ±180°",
    withRig(({ rig }) => {
      let fixed = 0;
      for (const bone of rig.bones) {
        const normalised = ((((bone.rotation + 180) % 360) + 360) % 360) - 180;
        if (Math.abs(normalised - bone.rotation) > 1e-6) fixed += 1;
        bone.rotation = r2(normalised);
      }
      return `Normalised ${fixed} out-of-range rotation(s); no bone exceeds ±180° now.`;
    }),
  ),
  S058: control(
    "normalise the influence weights so each joint sums to 1",
    withRig(({ rig }) => {
      const rows = Object.entries(rig.weights ?? {});
      if (!rows.length) {
        rig.weights = Object.fromEntries(rig.bones.map((bone) => [bone.id, { [bone.id]: 1 }]));
        return `Created identity weights for ${rig.bones.length} bone(s).`;
      }
      let normalised = 0;
      for (const [, row] of rows) {
        const total = Object.values(row).reduce((sum, value) => sum + value, 0);
        if (total <= 0) continue;
        for (const key of Object.keys(row)) row[key] = r2((row[key] ?? 0) / total);
        normalised += 1;
      }
      return `Normalised ${normalised} influence row(s) to a total weight of 1.`;
    }),
  ),
  S059: control(
    "disable broken IK chains and clamp their length",
    withRig(({ rig }) => {
      const ids = new Set(rig.bones.map((bone) => bone.id));
      let disabled = 0;
      let clamped = 0;
      for (const chain of rig.chains) {
        if (!ids.has(chain.endBoneId)) {
          if (chain.enabled) disabled += 1;
          chain.enabled = false;
          continue;
        }
        const max = Math.max(1, rig.bones.length);
        const next = clamp(Math.round(chain.length), 1, max);
        if (next !== chain.length) clamped += 1;
        chain.length = next;
      }
      return disabled || clamped
        ? `Disabled ${disabled} broken chain(s) and clamped ${clamped} chain length(s).`
        : `Checked ${rig.chains.length} chain(s): no broken or oversized chain to repair.`;
    }),
  ),
  S060: control(
    "store a rig baseline for future diffs",
    withRig(({ rig }, project) => {
      if (project.templates.length) return null;
      project.templates.push({
        id: uid("base"),
        name: "Rig baseline",
        payload: JSON.stringify({ rig }),
        createdAt: Date.now(),
      });
      return `Stored the first rig baseline (${rig.bones.length} bone(s)) so later edits can be diffed.`;
    }),
  ),

  /* ── A1.6 library, presets, locks, IO, workspace (S061–S065) ──────── */
  S061: control(
    "save the current rig state into the pose library",
    withRig(({ character, rig }, project) => {
      const pose = captureRigPose(rig.bones, rig.face);
      project.poses.push({
        id: uid("pose"),
        characterId: character.id,
        name: `Rig pose ${project.poses.length + 1}`,
        view: "front",
        imageUrl: null,
        category: "rig",
        tags: ["rig"],
        favorite: false,
        createdAt: Date.now(),
        rigPose: pose,
      });
      return `Saved a rig snapshot with ${Object.keys(pose.bones).length} bone override(s) into the pose library.`;
    }),
  ),
  S062: control(
    "give every bone an explicit ±180° limit",
    withRig(({ rig }) => {
      rig.limits ??= {};
      let added = 0;
      for (const bone of rig.bones) {
        if (rig.limits[bone.id]) continue;
        rig.limits[bone.id] = { min: -180, max: 180 };
        added += 1;
      }
      return `Added ${added} joint limit(s); ${Object.keys(rig.limits).length} joint(s) now bounded.`;
    }),
  ),
  // Target bone: `options.boneId`/`boneName`, else the rig root (first bone when
  // the rig has no root). One bone is frozen; the rest of the rig stays editable.
  S063: control(
    "freeze the target bone in the lock manager",
    withRig(({ rig }, _project, options) => {
      const bone = targetBone(
        rig,
        options,
        (state) => state.bones.find((entry) => !entry.parentId) ?? state.bones[0] ?? null,
      );
      if (!bone) return null;
      rig.locks ??= {};
      if (rig.locks[bone.id]) return null;
      rig.locks[bone.id] = true;
      const frozen = Object.values(rig.locks).filter(Boolean).length;
      const chosen = options?.boneId || options?.boneName ? "" : " (default target: rig root)";
      return `Locked ${bone.name}${chosen}; ${frozen} of ${rig.bones.length} bone(s) frozen.`;
    }),
  ),
  S064: control(
    "write the bone name map for export",
    withRig(({ rig }) => {
      rig.boneMap ??= {};
      let added = 0;
      for (const bone of rig.bones) {
        if (rig.boneMap[bone.name] === bone.id) continue;
        rig.boneMap[bone.name] = bone.id;
        added += 1;
      }
      return `Mapped ${added} bone name(s); ${Object.keys(rig.boneMap).length} entry(ies) ready for export.`;
    }),
  ),
  S065: control(
    "enable the rig and expose any missing controllers",
    withRig(({ rig }) => {
      rig.rigEnabled = true;
      rig.widgets ??= [];
      rig.controllers ??= [];
      const holders = new Set(rig.widgets.map((widget) => widget.boneId));
      const shaped = new Set(rig.controllers.map((entry) => entry.boneId));
      let added = 0;
      for (const bone of rig.bones) {
        if (!holders.has(bone.id)) {
          rig.widgets.push({ boneId: bone.id, x: bone.x, y: bone.y, size: 8, label: bone.name });
          added += 1;
        }
        if (!shaped.has(bone.id)) {
          rig.controllers.push({ boneId: bone.id, shape: "circle", radius: 6, colour: "#9fe8ff" });
          added += 1;
        }
      }
      return `Rig enabled; added ${added} widget/controller entry(ies) across ${rig.bones.length} bone(s).`;
    }),
  ),
};

/**
 * Apply one rig control. Returns the change description, or null when it cannot
 * apply. Pass `options` to target a selected bone on single-bone operations
 * (S046, S063); without it those use their documented default.
 */
export function applyRigControl(
  id: string,
  project: AnimProject,
  options?: RigApplyOptions,
): string | null {
  const entry = RIG_CONTROLS[id];
  if (!entry) return null;
  return entry.apply(project, options);
}

/** True when the id exists in the rig family. */
export const isRigControl = (id: string): boolean => id in RIG_CONTROLS;
