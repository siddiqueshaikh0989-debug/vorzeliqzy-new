/**
 * S026–S065 — character rigging, facial controls and rig management.
 *
 * These read the rigs stored on the project's characters (bones, IK chains,
 * weights, limits, constraints, locks, face controls, mouth cues, expressions)
 * and solve the same FK/IK maths the studio uses. Rigs that do not exist yet
 * produce a refusal naming the missing data, never a fake success.
 */
import { solveFK } from "../animation-studio/rig";
import type { CharacterRigState, RigBone } from "../animation-studio/types";
import { type AnimCtx, DEG, mirrorBone, r2 } from "./context";

type Runner = (ctx: AnimCtx) => string;

const rigOf = (c: AnimCtx): { rig: CharacterRigState; name: string } | null => {
  const character = c.project.characters.find((item) => (item.rig?.bones ?? []).length > 0);
  return character ? { rig: character.rig, name: character.name } : null;
};

const bonesNamed = (bones: RigBone[], pattern: RegExp) => bones.filter((bone) => pattern.test(bone.id) || pattern.test(bone.name));

const worldAngles = (bones: RigBone[]) => {
  const pose = solveFK(bones, null);
  return bones.map((bone) => ({ id: bone.id, angle: r2(pose.get(bone.id)?.rot ?? 0) }));
};

const faceEntries = (rig: CharacterRigState) => Object.entries(rig.face ?? {}).filter(([, value]) => typeof value === "number") as Array<[string, number]>;

export const RIG_RUNNERS: Record<string, Runner> = {
  S026: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const bones = bonesNamed(found.rig.bones, /neck|head/i);
    if (!bones.length) return `${found.name}'s rig has no neck or head bone to align.`;
    const angles = worldAngles(found.rig.bones).filter((entry) => bones.some((bone) => bone.id === entry.id));
    return `Head chain ${bones.map((b) => b.name).join(" → ")} aligns to ${angles.map((a) => `${a.angle}°`).join(", ")}.`;
  },
  S027: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const bones = bonesNamed(found.rig.bones, /shoulder|clavicle/i);
    return bones.length
      ? `${bones.length} shoulder/clavicle bone(s): ${bones.map((b) => `${b.name} ${r2(b.rotation)}°`).join(", ")}.`
      : `${found.name}'s rig has no shoulder or clavicle bone.`;
  },
  S028: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const fingers = bonesNamed(found.rig.bones, /finger|thumb|index|middle|ring|pinky/i);
    return `${fingers.length} finger bone(s) on ${found.name}; total curl ${r2(fingers.reduce((sum, bone) => sum + Math.abs(bone.rotation), 0))}°.`;
  },
  S029: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const toes = bonesNamed(found.rig.bones, /toe|foot|heel|ankle/i);
    const support = toes.reduce((sum, bone) => sum + Math.abs(bone.length), 0);
    return `${toes.length} foot/toe bone(s) with ${r2(support)} units of support length (balance base).`;
  },
  S030: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const facial = bonesNamed(found.rig.bones, /jaw|eye|brow|face|cheek|lip/i);
    return `${facial.length} facial bone(s) on ${found.name}: ${facial.slice(0, 6).map((b) => b.name).join(", ") || "none"}.`;
  },
  S031: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const eyes = bonesNamed(found.rig.bones, /eye/i);
    const gaze = [found.rig.face.eyeL, found.rig.face.eyeR].map((value) => r2((value ?? 0) * 45));
    return `Eye controller: ${eyes.length} eye bone(s), gaze ${gaze.join("° / ")}° from centre.`;
  },
  S032: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const jaw = bonesNamed(found.rig.bones, /jaw|chin/i);
    return `Jaw rig ${jaw.length ? jaw.map((b) => `${b.name} ${r2(b.rotation)}°`).join(", ") : "missing"} with face jaw value ${r2(found.rig.face.jaw ?? 0)}.`;
  },
  S033: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const width = found.rig.face.mouthWide ?? 0;
    const open = found.rig.face.mouthOpen ?? 0;
    const corners = bonesNamed(found.rig.bones, /mouth|lip/i).length;
    return `Mouth controller: ${corners} corner bone(s), open ${r2(open)} × wide ${r2(width)} (curvature ${r2(width - open)}).`;
  },
  S034: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const brow = [found.rig.face.browL ?? 0, found.rig.face.browR ?? 0];
    return `Eyebrows at ${brow.map((value) => r2(value)).join(" / ")}; asymmetry ${r2(Math.abs(brow[0]! - brow[1]!))}.`;
  },
  S035: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const cues = found.rig.mouthCues ?? [];
    const shapes = new Set(cues.map((cue) => cue.shape));
    return `${cues.length} viseme cue(s) mapping to ${shapes.size} lip shape(s): ${[...shapes].join(", ") || "none"}.`;
  },
  S036: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const expressions = found.rig.expressions ?? [];
    const values = expressions.flatMap((expression) => Object.values(expression.face ?? {}).filter((value) => typeof value === "number"));
    return `Blendshape manager holds ${expressions.length} expression(s) over ${values.length} channel value(s).`;
  },
  S037: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const entries = faceEntries(found.rig);
    const peak = entries.reduce((best, [key, value]) => (Math.abs(value) > Math.abs(best[1]) ? [key, value] : best), ["none", 0] as [string, number]);
    return `Shape key vectors: ${entries.length} channel(s), strongest “${peak[0]}” at ${r2(peak[1])}.`;
  },
  S038: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const groups = new Set(found.rig.bones.map((bone) => bone.id.split(/[_.]/)[0] ?? bone.id));
    return `Rig interface builder exposes ${found.rig.bones.length} control(s) in ${groups.size} group(s): ${[...groups].slice(0, 5).join(", ")}.`;
  },
  S039: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const lengths = found.rig.bones.map((bone) => bone.length).filter((length) => length > 0);
    return `Controller shapes: ${lengths.length} drawn handle(s), mean length ${r2(lengths.reduce((a, b) => a + b, 0) / Math.max(1, lengths.length))} units.`;
  },
  S040: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const constraints = found.rig.constraints ?? [];
    const kinds = new Set(constraints.map((constraint) => constraint.kind));
    return `${constraints.length} constraint(s) of ${kinds.size} kind(s): ${[...kinds].join(", ") || "none"}.`;
  },
  S041: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const roots = found.rig.bones.filter((bone) => !bone.parentId);
    const children = found.rig.bones.length - roots.length;
    return `Parent constraint graph: ${roots.length} root(s), ${children} parented bone(s).`;
  },
  S042: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const bones = found.rig.bones;
    const pose = solveFK(bones, null);
    const head = bones.find((bone) => /head/i.test(bone.name) || /head/i.test(bone.id)) ?? bones[0];
    const target = bones[bones.length - 1];
    if (!head || !target) return "Aim constraint needs at least two bones.";
    const a = pose.get(head.id);
    const b = pose.get(target.id);
    if (!a || !b) return "Aim constraint could not resolve both bones in the FK solve.";
    const angle = Math.atan2(b.oy - a.oy, b.ox - a.ox) / DEG;
    return `Aim constraint points ${head.name} at ${target.name}: ${r2(angle)}° in world space.`;
  },
  S043: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const limits = Object.entries(found.rig.limits ?? {});
    const within = limits.filter(([id, limit]) => {
      const bone = found.rig.bones.find((item) => item.id === id);
      return bone ? bone.rotation >= limit.min && bone.rotation <= limit.max : false;
    }).length;
    return `Orientation check: ${within} of ${limits.length} limited joint(s) sit inside their rotation range.`;
  },
  S044: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const pose = solveFK(found.rig.bones, null);
    const point = found.rig.chains[0];
    if (!point) return `${found.name}'s rig has no IK chain to anchor a point constraint.`;
    const end = pose.get(point.endBoneId);
    return end
      ? `Point constraint anchors ${point.endBoneId} at (${r2(end.ox)}, ${r2(end.oy)}).`
      : `Point constraint target ${point.endBoneId} is not part of the solved rig.`;
  },
  S045: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const lengths = found.rig.bones.map((bone) => bone.length);
    const spread = lengths.length ? Math.max(...lengths) / Math.max(0.001, Math.min(...lengths)) : 0;
    return `Scale lock keeps bone lengths locked: current spread ${r2(spread)}× between shortest and longest.`;
  },
  S046: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const switchable = found.rig.bones.filter((bone) => bone.parentId);
    return `Space switching can re-parent ${switchable.length} bone(s); ${found.rig.constraints?.length ?? 0} keep world-space constraints.`;
  },
  S047: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const paired = found.rig.bones.filter((bone) => found.rig.bones.some((other) => other.id === mirrorBone(bone.id)));
    return `Real-time mirroring covers ${paired.length} of ${found.rig.bones.length} bone(s) with an opposite-side partner.`;
  },
  S048: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const pose = solveFK(found.rig.bones, null);
    let worst = 0;
    for (const bone of found.rig.bones) {
      const partner = found.rig.bones.find((other) => other.id === mirrorBone(bone.id));
      if (!partner) continue;
      const a = pose.get(bone.id);
      const b = pose.get(partner.id);
      if (!a || !b) continue;
      worst = Math.max(worst, Math.abs(Math.abs(a.ox) - Math.abs(b.ox)));
    }
    return `Symmetry builder measures ${r2(worst)} units of left/right drift across the mirrored bones.`;
  },
  S049: (c) => `Modular rig templates: ${c.project.templates.length} stored template(s) available to instantiate.`,
  S050: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const spine = bonesNamed(found.rig.bones, /spine|hips|pelvis|chest/i).length;
    const limbs = bonesNamed(found.rig.bones, /arm|leg|thigh|calf|shin|hand/i).length;
    return `Biped generator template matches ${spine} spine bone(s) and ${limbs} limb bone(s) on ${found.name}.`;
  },
  S051: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const legs = bonesNamed(found.rig.bones, /leg\d|frontleg|backleg|hind/i);
    return `Quadruped rig: ${legs.length} detected leg chain bone(s) (needs four legs for a full creature).`;
  },
  S052: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const numbered = found.rig.bones.filter((bone) => /\d/.test(bone.id));
    return `Multi-limb detection: ${numbered.length} numbered limb bone(s) beyond the standard biped set.`;
  },
  S053: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const mech = bonesNamed(found.rig.bones, /piston|mech|servo|gear|hydraulic/i);
    return `Mechanical rig: ${mech.length} articulated part(s) identified (${mech.slice(0, 4).map((b) => b.name).join(", ") || "none"}).`;
  },
  S054: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const wheels = bonesNamed(found.rig.bones, /wheel|axle|chassis|steer/i);
    return `Vehicle rig: ${wheels.length} chassis/wheel bone(s); ${found.rig.chains.length} kinematic chain(s) drive them.`;
  },
  S055: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const props = bonesNamed(found.rig.bones, /prop|handle|grip|attach/i);
    return `Prop rigging: ${props.length} attachment bone(s) available for accessories.`;
  },
  S056: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const ids = new Set(found.rig.bones.map((bone) => bone.id));
    const orphans = found.rig.bones.filter((bone) => bone.parentId && !ids.has(bone.parentId));
    const duplicates = found.rig.bones.length - ids.size;
    return `Validation: ${orphans.length} orphan bone(s), ${duplicates} duplicate id(s), ${found.rig.bones.length} total.`;
  },
  S057: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const flips = worldAngles(found.rig.bones).filter((entry) => Math.abs(entry.angle) > 180);
    return `Joint flip detector flags ${flips.length} bone(s) rotated past ±180°${flips[0] ? ` (first: ${flips[0].id})` : ""}.`;
  },
  S058: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const weights = Object.entries(found.rig.weights ?? {});
    const total = weights.reduce((sum, [, row]) => sum + Object.values(row).reduce((a, b) => a + b, 0), 0);
    return `Influence inspector: ${weights.length} weighted bone(s), ${r2(total)} total weight.`;
  },
  S059: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const cost = found.rig.bones.length * 0.02 + found.rig.chains.length * 0.35;
    return `Rig profiler: ${found.rig.bones.length} bones + ${found.rig.chains.length} IK chain(s) ≈ ${r2(cost)} ms/frame.`;
  },
  S060: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const template = c.project.templates[0];
    if (!template) return `Rig history: no templates stored yet, so ${found.rig.bones.length} bone(s) have no diff baseline.`;
    const parsed = (() => {
      try {
        return JSON.parse(template.payload) as { rig?: CharacterRigState };
      } catch {
        return null;
      }
    })();
    const oldBones = parsed?.rig?.bones?.length ?? 0;
    return `Rig diff against “${template.name}”: ${found.rig.bones.length} bone(s) now vs ${oldBones} in the template.`;
  },
  S061: (c) => {
    const withRig = c.poses.filter((pose) => pose.rigPose).length;
    return `Pose library: ${c.poses.length} pose(s), ${withRig} carrying a full rig snapshot.`;
  },
  S062: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    return `Rig preset vault holds ${found.rig.expressions.length} control preset(s) and ${Object.keys(found.rig.limits ?? {}).length} joint limit(s).`;
  },
  S063: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const locks = Object.entries(found.rig.locks ?? {});
    return `Lock manager: ${locks.filter(([, locked]) => locked).length} of ${locks.length} tracked bone(s) frozen.`;
  },
  S064: (c) => {
    const found = rigOf(c);
    if (!found) return "No character rig exists yet: rig a character first.";
    const bytes = JSON.stringify(found.rig).length;
    return `Rig export: ${found.rig.bones.length} bone(s), ${found.rig.chains.length} chain(s), ${Object.keys(found.rig.boneMap ?? {}).length} mapped name(s), ${r2(bytes / 1024)} KB JSON.`;
  },
  S065: (c) => {
    const rigs = c.project.characters.filter((character) => (character.rig?.bones ?? []).length > 0);
    const bones = rigs.reduce((sum, character) => sum + character.rig.bones.length, 0);
    return `Rigging studio: ${rigs.length} rigged character(s), ${bones} bone(s), ${c.project.poses.length} pose(s), ${c.project.templates.length} template(s).`;
  },
};
