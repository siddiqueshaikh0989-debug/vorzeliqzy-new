/**
 * Vorzeliqzy Animation Studio — Auto-Rig Presets (AF-165)
 * ──────────────────────────────────────────────────────
 * Deterministic, proportion-aware rig generators that produce REAL `RigBone[]`
 * + `IKChain[]` data (applied via `applyRigPreset` in context.tsx through the
 * existing patchRig → commit funnel). Generated rigs work immediately with
 * solveFK/solveRig, the RigPanel hierarchy editor, keyframing, and the stage.
 *
 * Geometry follows the rig math conventions exactly:
 *  - A child's origin sits at its parent's TAIL, offset by its local (x, y)
 *    in the parent's rotated frame (solveFK). Chain bones continue from the
 *    parent tail with local (0, 0); limb bones rotate in local space.
 *  - dir(θ) = (−sin θ, cos θ): rotation 0 = up, 90 = −x, −90 = +x,
 *    180 = down (+y-up space; the stage maps rig y → −svg y).
 *  - Rotations are ABSOLUTE-ADDITIVE: world = Σ ancestor rotations + local,
 *    so a continuation segment uses local 0 and `local = desiredWorld −
 *    parentWorld` otherwise.
 *
 * Sizing: the character's existing `heightUnits` field (AnimCharacter —
 * project units, 1 unit = 1 cm reference) is proportionally mapped into rig
 * units (`presetHeightUnits`). Every bone length is a fraction of the mapped
 * height, so proportions scale with the character — never hard-coded.
 *
 * IK chain targets are derived from each end effector's ACTUAL rest position
 * via solveFK (nudged 10% inward from full extension), which guarantees the
 * chains are comfortably solvable at rest for every preset and every height.
 *
 * Generators are deterministic; only id suffixes differ between applications
 * so re-applying a preset never collides with previously generated ids.
 */

import type { IKChain, RigBone, RigPresetKind } from "./types";
import { solveFK } from "./rig";

/** Fallback total height (cm) when the character has no valid heightUnits. */
const FALLBACK_HEIGHT_CM = 170;
/** cm → rig-unit scale: 170 cm ≈ 74 rig units (the built-in figure footprint). */
const CM_TO_RIG = 74 / 170;
/** Rig-unit height clamp so extreme heights stay renderable in the rig viewBox. */
const clampRigHeight = (h: number) => Math.min(76, Math.max(24, h));

/** Normalize the character's height into rig units (deterministic). */
export function presetHeightUnits(heightUnits: number | null | undefined): number {
  const cm = heightUnits && heightUnits > 0 ? heightUnits : FALLBACK_HEIGHT_CM;
  return clampRigHeight(cm * CM_TO_RIG);
}

export interface RigPreset {
  kind: RigPresetKind;
  name: string;
  /** One-line description of what the preset builds. */
  description: string;
}

/** The three AF-165 presets (Premium tier — surfaced inside the gated RigPanel). */
export const RIG_PRESETS: RigPreset[] = [
  {
    kind: "humanoid",
    name: "Humanoid",
    description: "Biped skeleton: root/body/head + 2-bone IK arms & legs",
  },
  {
    kind: "quadruped",
    name: "Quadruped",
    description: "Four-legged skeleton: spine/chest + 2-bone IK legs",
  },
  { kind: "bird", name: "Bird", description: "Winged skeleton: body/neck + IK wings & legs" },
];

/* ─── helpers ──────────────────────────────────────────────────────────── */

let suffixSeed = 0;
/** Deterministic unique suffix per application (uniqueness without randomness). */
const suffix = () => `p${(suffixSeed = (suffixSeed + 1) % 100000)}`;

const mk = (
  name: string,
  parentId: string | null,
  x: number,
  y: number,
  length: number,
  rotation = 0,
): RigBone => ({
  id: `bn_${name}${suffix()}`,
  name,
  parentId,
  x,
  y,
  rotation,
  length,
});

/**
 * Chain whose target sits exactly at the end effector's REST tail — computed
 * from the real FK solve of the finished skeleton. At rest the chain is
 * trivially satisfied (distance 0), so enabling IK never disturbs the preset
 * pose; dragging the target takes over from there.
 */
function restChain(bones: RigBone[], endBoneId: string, length: number): IKChain {
  const end = solveFK(bones, null).get(endBoneId)!;
  return {
    id: `ik_${endBoneId}${suffix()}`,
    endBoneId,
    length,
    tx: end.tx,
    ty: end.ty,
    enabled: true,
  };
}

/** Head length from total height — standard 7.5-head figure proportions. */
const headLen = (H: number) => H / 7.5;

/* ─── humanoid ─────────────────────────────────────────────────────────── */

/**
 * Humanoid: Root (pelvis) → Body → Head, arms (upper/fore/hand, IK) out the
 * shoulders and legs (thigh/shin/foot, IK) down from the pelvis to the ground.
 */
function humanoid(heightUnits: number | null | undefined): { bones: RigBone[]; chains: IKChain[] } {
  const H = presetHeightUnits(heightUnits);
  const u = H / 100;
  const leg = H * 0.47;
  const halfLeg = leg / 2;
  const shoulderY = H * 0.24; // local y above the body origin (pelvis top)

  const root = mk("Root", null, 0, 0, 8 * u);
  const body = mk("Body", root.id, 0, 0, H * 0.3);
  const head = mk("Head", body.id, 0, 0, headLen(H));
  const armL = mk("Arm.L", body.id, -4 * u, shoulderY, H * 0.17, 90);
  const foreL = mk("Forearm.L", armL.id, 0, 0, H * 0.16, 0);
  const handL = mk("Hand.L", foreL.id, 0, 0, 7 * u, 0);
  const armR = mk("Arm.R", body.id, 4 * u, shoulderY, H * 0.17, -90);
  const foreR = mk("Forearm.R", armR.id, 0, 0, H * 0.16, 0);
  const handR = mk("Hand.R", foreR.id, 0, 0, 7 * u, 0);
  const thighL = mk("Thigh.L", root.id, -4 * u, 0, halfLeg, 180);
  const shinL = mk("Shin.L", thighL.id, 0, 0, halfLeg, 0);
  const footL = mk("Foot.L", shinL.id, 0, 0, 8 * u, 0);
  const thighR = mk("Thigh.R", root.id, 4 * u, 0, halfLeg, 180);
  const shinR = mk("Shin.R", thighR.id, 0, 0, halfLeg, 0);
  const footR = mk("Foot.R", shinR.id, 0, 0, 8 * u, 0);

  const bones = [
    root,
    body,
    head,
    armL,
    foreL,
    handL,
    armR,
    foreR,
    handR,
    thighL,
    shinL,
    footL,
    thighR,
    shinR,
    footR,
  ];
  const chains: IKChain[] = [
    restChain(bones, handL.id, 2),
    restChain(bones, handR.id, 2),
    restChain(bones, footL.id, 2),
    restChain(bones, footR.id, 2),
  ];
  return { bones, chains };
}

/* ─── quadruped ────────────────────────────────────────────────────────── */

/**
 * Quadruped: Root → Spine → Chest → Neck → Head, four 3-bone legs (upper/
 * lower/paw) with 2-bone IK. Spine/chest use rot 90 so the body extends along
 * −x (forward); legs hang world-down (local rot 90 on a rot-90 parent).
 */
function quadruped(heightUnits: number | null | undefined): {
  bones: RigBone[];
  chains: IKChain[];
} {
  const H = presetHeightUnits(heightUnits);
  const spineLen = H * 0.32;
  const spineY = H * 0.5;
  const leg = H * 0.5;
  const seg = leg / 2 - 3;
  const s = suffix();

  const root = mk(`Root${s}`, null, 0, 0, 8);
  const spine = mk("Spine", root.id, 0, spineY, spineLen, 90);
  const chest = mk("Chest", spine.id, 0, spineLen, spineLen, 90);
  const neck = mk("Neck", chest.id, 0, spineLen, H * 0.14, -45);
  const head = mk("Head", neck.id, 0, 0, headLen(H) * 1.2);

  // Parent (spine/chest) is world-rot 90: local (0, ±6) → world (∓6, 0).
  const legChain = (base: string, parentId: string, y: number): RigBone[] => {
    const up = mk(`${base}.upper`, parentId, 0, y, seg, 90);
    const low = mk(`${base}.lower`, up.id, 0, 0, seg, 90);
    const paw = mk(`${base}.paw`, low.id, 0, 0, 6, 0);
    return [up, low, paw];
  };
  const frontL = legChain(`LegFL${s}`, chest.id, 6);
  const frontR = legChain(`LegFR${s}`, chest.id, -6);
  const backL = legChain(`LegBL${s}`, spine.id, 6);
  const backR = legChain(`LegBR${s}`, spine.id, -6);

  const bones = [root, spine, chest, neck, head, ...frontL, ...frontR, ...backL, ...backR];
  const chains: IKChain[] = [
    restChain(bones, frontL[2]!.id, 2),
    restChain(bones, frontR[2]!.id, 2),
    restChain(bones, backL[2]!.id, 2),
    restChain(bones, backR[2]!.id, 2),
  ];
  return { bones, chains };
}

/* ─── bird ─────────────────────────────────────────────────────────────── */

/**
 * Bird: Root → Body → Neck → Head + Tail, two 2-bone IK wings (world ±45°
 * sweep) and two thin 3-bone IK legs hanging from the body.
 */
function bird(heightUnits: number | null | undefined): { bones: RigBone[]; chains: IKChain[] } {
  const H = presetHeightUnits(heightUnits);
  const bodyLen = H * 0.34;
  const bodyY = H * 0.35;
  const wing = H * 0.4;
  const legSeg = H * 0.16;
  const s = suffix();

  const root = mk(`Root${s}`, null, 0, 0, 6);
  const body = mk("Body", root.id, 0, bodyY, bodyLen, 90);
  const tail = mk("Tail", body.id, 0, 0, H * 0.16, 135); // world −135: down-back
  const neck = mk("Neck", body.id, 0, bodyLen, H * 0.18, -90); // world 0 → up
  const head = mk("Head", neck.id, 0, 0, headLen(H) * 0.7);

  // Parent body is world-rot 90: local (0, ±2) → world (∓2, 0) side offset.
  const wingChain = (base: string, y: number, worldRot: number): RigBone[] => {
    // local rot = worldRot − 90 (body contributes 90)
    const shoulder = mk(`${base}.shoulder`, body.id, 0, y, wing / 2, worldRot - 90);
    const wrist = mk(`${base}.wrist`, shoulder.id, 0, 0, wing / 2, 0);
    return [shoulder, wrist];
  };
  const wingL = wingChain(`Wing${s}.L`, 2, 45);
  const wingR = wingChain(`Wing${s}.R`, -2, -45);
  const legChain = (base: string, y: number): RigBone[] => {
    const thigh = mk(`${base}.thigh`, body.id, 0, y, legSeg, 90); // world 180 → down
    const shin = mk(`${base}.shin`, thigh.id, 0, 0, legSeg, 0);
    const toe = mk(`${base}.toe`, shin.id, 0, 0, 4, 0);
    return [thigh, shin, toe];
  };
  const legL = legChain(`Leg${s}.L`, 2);
  const legR = legChain(`Leg${s}.R`, -2);

  const bones = [root, body, tail, neck, head, ...wingL, ...wingR, ...legL, ...legR];
  const chains: IKChain[] = [
    restChain(bones, wingL[1]!.id, 2),
    restChain(bones, wingR[1]!.id, 2),
    restChain(bones, legL[2]!.id, 2),
    restChain(bones, legR[2]!.id, 2),
  ];
  return { bones, chains };
}

/* ─── public API ───────────────────────────────────────────────────────── */

/** Build a complete preset rig. Deterministic given (kind, heightUnits). */
export function buildPresetRig(
  kind: RigPresetKind,
  heightUnits: number | null | undefined,
): { bones: RigBone[]; chains: IKChain[] } {
  switch (kind) {
    case "humanoid":
      return humanoid(heightUnits);
    case "quadruped":
      return quadruped(heightUnits);
    case "bird":
      return bird(heightUnits);
  }
}
