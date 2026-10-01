/**
 * Vorzeliqzy Animation Studio — Pose Retargeting (AF-169)
 * ────────────────────────────────────────────────────────
 * Transfers a saved `RigPoseData` from one character's rig onto another
 * character's rig. Pure mapping over the EXISTING model: poses stay
 * `{ bones: Record<id, {x, y, rotation}>, face }` (no second pose format),
 * rigs stay `RigBone[]`/`IKChain[]` (no second rig system), and all rest
 * frames come from the existing `solveFK` (no duplicate solver).
 *
 * Mapping: bones are matched by NAME between source and target rigs (AF-165
 * presets emit canonical names like "Arm.L", so preset-built rigs retarget
 * cleanly). A posed source bone maps only when its name is unique on BOTH
 * sides; everything else is dropped and reported.
 *
 * Proportions: the retargeted result is expressed in the TARGET rig's own
 * local space, so it is exact for any proportions:
 *  - rotation (rig.ts convention: world = Σ ancestor locals, absolute-
 *    additive): each target bone gets its own rest local rotation plus the
 *    source bone's local bend — `lrot' = lrot_rest(dst) + (ov.rot −
 *    lrot_rest(src))`. Telescoping over the additive world rotation means
 *    the target bone's world orientation lands exactly at rest + the
 *    source's net bend, regardless of hierarchy depth differences.
 *  - offsets: the source override (x, y) lives in the source parent's
 *    rotated frame. It is scaled by the bone length ratio
 *    `s = dst.length / src.length` (proportional sizing) and re-framed by
 *    the rest world-rotation difference between the two parents
 *    `φ = R_rest(dstParent) − R_rest(srcParent)` (rest frames via solveFK).
 *
 * Safety: never mutates the source pose — the caller writes the result as a
 * NEW pose. Unmappable bones are excluded with explicit warnings; a source
 * with zero compatible mappings is rejected instead of producing invalid
 * motion. Mapped overrides are plain local transforms, so the result edits
 * naturally with the existing Rig panel / keyframe tools.
 */

import type { IKChain, RigBone, RigPoseData } from "./types";
import { solveFK } from "./rig";

export interface RetargetResult {
  ok: boolean;
  /** Human-readable rejection reason; null on success. */
  error: string | null;
  /** Target-keyed pose (local overrides for mapped bones + source face). */
  pose: RigPoseData | null;
  /** How many source bones mapped onto the target rig. */
  mapped: number;
  /** Names of posed source bones that could not be mapped (with reasons). */
  dropped: string[];
}

const deg2rad = (d: number) => (d * Math.PI) / 180;

/**
 * Retarget `sourcePose` (captured against `sourceBones`) onto `targetBones`.
 * Deterministic and side-effect free; the source pose object is never modified.
 */
export function retargetRigPose(
  sourceBones: RigBone[],
  targetBones: RigBone[],
  sourcePose: RigPoseData,
): RetargetResult {
  const dropped: string[] = [];
  if (sourceBones.length === 0) {
    return { ok: false, error: "Source rig has no bones.", pose: null, mapped: 0, dropped };
  }
  if (targetBones.length === 0) {
    return {
      ok: false,
      error: "Target character has no rig bones.",
      pose: null,
      mapped: 0,
      dropped,
    };
  }

  // Rest frames from the existing FK solver (also the convention reference).
  const srcRest = solveFK(sourceBones, null);
  const dstRest = solveFK(targetBones, null);
  const srcById = new Map(sourceBones.map((b) => [b.id, b]));
  const dstById = new Map(targetBones.map((b) => [b.id, b]));

  // Name → bones index; a name present more than once on either side is
  // ambiguous and cannot map (two same-named bones on one side = unclear
  // correspondence, so posed bones with that name are dropped, not guessed).
  const nameCount = (bones: RigBone[]) => {
    const m = new Map<string, number>();
    for (const b of bones) m.set(b.name, (m.get(b.name) ?? 0) + 1);
    return m;
  };
  const srcNameCount = nameCount(sourceBones);
  const dstNameCount = nameCount(targetBones);
  const dstByName = new Map(targetBones.map((b) => [b.name, b]));

  /** Local rest rotation of a bone = world rest rot − parent's world rest rot
   * (solveFK composes world rotation additively; roots use 0). */
  const parentWorldRot = (
    byId: Map<string, RigBone>,
    fk: Map<string, { rot: number }>,
    bone: RigBone,
  ): number => {
    const p = bone.parentId != null ? byId.get(bone.parentId) : undefined;
    return p ? (fk.get(p.id)?.rot ?? 0) : 0;
  };

  const out: RigPoseData = { bones: {}, face: sourcePose.face };
  let mapped = 0;

  for (const [srcId, ov] of Object.entries(sourcePose.bones)) {
    const src = srcById.get(srcId);
    if (!src) {
      dropped.push(`${srcId} (bone no longer exists in the source rig)`);
      continue;
    }
    const name = src.name;
    if ((srcNameCount.get(name) ?? 0) > 1 || (dstNameCount.get(name) ?? 0) > 1) {
      dropped.push(`${name} (ambiguous: duplicate bone name)`);
      continue;
    }
    const dst = dstByName.get(name);
    if (!dst) {
      dropped.push(`${name} (no same-named bone on the target rig)`);
      continue;
    }
    if (src.length <= 0) {
      dropped.push(`${name} (source bone has zero length)`);
      continue;
    }

    // ── Rotation: local rest + local bend (exact under additive world rot).
    const srcParentWorld = parentWorldRot(srcById, srcRest, src);
    const dstParentWorld = parentWorldRot(dstById, dstRest, dst);
    const srcLrotRest = (srcRest.get(srcId)?.rot ?? src.rotation) - srcParentWorld;
    const dstLrotRest = (dstRest.get(dst.id)?.rot ?? dst.rotation) - dstParentWorld;
    const lrot = dstLrotRest + (ov.rotation - srcLrotRest);

    // ── Offset: scale to the target's proportions, re-frame into the target
    // parent's rotated frame (offsets are stored in the parent's frame).
    const s = dst.length / src.length;
    const phi = deg2rad(dstParentWorld - srcParentWorld);
    const c = Math.cos(phi);
    const sn = Math.sin(phi);
    const lx = s * (ov.x * c - ov.y * sn);
    const ly = s * (ov.x * sn + ov.y * c);

    out.bones[dst.id] = { x: lx, y: ly, rotation: lrot };
    mapped++;
  }

  if (mapped === 0) {
    const detail =
      dropped.length > 0
        ? ` Unmapped: ${dropped.slice(0, 3).join("; ")}${dropped.length > 3 ? "…" : ""}`
        : "";
    return {
      ok: false,
      error: `No compatible bone mapping between these rigs.${detail}`,
      pose: null,
      mapped: 0,
      dropped,
    };
  }

  return { ok: true, error: null, pose: out, mapped, dropped };
}

/**
 * Chain-compatibility summary for UI hints: how many of the target rig's IK
 * chains end on a bone that exists (always true for valid rigs) and how many
 * chain end bones received a retargeted override. Chains themselves need no
 * rewriting — pose payloads never store IK targets — but this tells the user
 * whether the retargeted pose interacts with the target's IK setup.
 */
export function retargetedChainCoverage(chains: IKChain[], pose: RigPoseData): number {
  let n = 0;
  for (const chn of chains) if (pose.bones[chn.endBoneId]) n++;
  return n;
}
