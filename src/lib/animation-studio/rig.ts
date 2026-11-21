/**
 * Vorzeliqzy Animation Studio — Character Rig Math (Batch 2)
 * ──────────────────────────────────────────────────────────
 * Pure deterministic math over the rig data model in types.ts:
 *  - solveFK        forward-kinematics world transform solve (per render)
 *  - solveIKCCD     cyclic-coordinate-descent IK for a chain (per render)
 *  - charSampleAt   pose-to-pose interpolation over a shot's CharAnimTrack
 *  - analyzeAudioEnergy  local per-frame audio energy → mouth cues
 *
 * No store, no timeline, no persistence here — everything is driven by the
 * existing project state (shot.charTracks, character.rig) and runs where the
 * stage already interpolates layer keyframes.
 */

import type {
  RigBone,
  IKChain,
  CharAnimTrack,
  CharKeyframe,
  CharacterRigState,
  FaceControls,
  MouthCue,
  MouthShape,
  RigConstraintKind,
  RigPoseData,
} from "./types";
import { defaultFace } from "./types";

/** World-space pose of one bone (rig units, +y up, degrees). */
export interface BoneWorldPose {
  id: string;
  /** World origin of the bone. */
  ox: number;
  oy: number;
  /** World tail (origin + length along direction). */
  tx: number;
  ty: number;
  /** World rotation in degrees. */
  rot: number;
  /** Resolved bone length (a scale constraint can drive it per frame). */
  len: number;
}

/** Per-bone pose overrides (what a pose/keyframe captures). */
export type BoneOverrides = Record<
  string,
  { x: number; y: number; rotation: number; length?: number }
>;

type BonePoseInput = Record<
  string,
  { x?: number; y?: number; rotation?: number; length?: number }
>;

/** Bone fields a rig lock protects. Renames stay allowed. */
export const LOCKED_EDIT_KEYS = ["x", "y", "rotation", "length", "parentId"] as const;

/** True when a bone is locked against transform edits (S300). */
export function isBoneLocked(rig: CharacterRigState, boneId: string): boolean {
  return rig.locks?.[boneId] === true;
}

/**
 * Apply an edit to one bone unless the bone is locked. Returns false when a
 * transform edit was refused. Every rig editor routes through this so a lock
 * holds no matter which panel issued the change.
 */
export function applyBoneEdit(
  rig: CharacterRigState,
  boneId: string,
  updates: Partial<RigBone>,
): boolean {
  const bone = rig.bones.find((entry) => entry.id === boneId);
  if (!bone) return false;
  const touchesTransform = LOCKED_EDIT_KEYS.some((key) => key in updates);
  if (touchesTransform && isBoneLocked(rig, boneId)) return false;
  Object.assign(bone, updates);
  return true;
}

/** Direction of a bone with world rotation `deg` (+y up space). */
function dir(deg: number): { x: number; y: number } {
  const r = (deg * Math.PI) / 180;
  return { x: -Math.sin(r), y: Math.cos(r) };
}

function rotateVec(x: number, y: number, deg: number): { x: number; y: number } {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: x * c - y * s, y: x * s + y * c };
}

/**
 * Forward kinematics: compose local bone transforms up the hierarchy.
 * A child's origin sits at its parent's tail, offset by (x, y) in the
 * parent's rotated frame. Unknown parents (deleted/dangling) behave as roots.
 */
export function solveFK(bones: RigBone[], pose?: BonePoseInput | null): Map<string, BoneWorldPose> {
  const byId = new Map(bones.map((b) => [b.id, b]));
  const childrenOf = new Map<string | null, RigBone[]>();
  for (const b of bones) {
    const key = b.parentId != null && byId.has(b.parentId) ? b.parentId : null;
    const list = childrenOf.get(key) ?? [];
    list.push(b);
    childrenOf.set(key, list);
  }
  const out = new Map<string, BoneWorldPose>();
  const visit = (
    bone: RigBone,
    parent: { ox: number; oy: number; tx: number; ty: number; rot: number } | null,
  ) => {
    if (out.has(bone.id)) return; // cycle guard
    const ov = pose?.[bone.id];
    const lx = ov?.x ?? bone.x;
    const ly = ov?.y ?? bone.y;
    const lrot = ov?.rotation ?? bone.rotation;
    const len = ov?.length ?? bone.length;
    const base = parent ?? { ox: 0, oy: 0, tx: 0, ty: 0, rot: 0 };
    const off = rotateVec(lx, ly, base.rot);
    const ox = base.tx + off.x;
    const oy = base.ty + off.y;
    const rot = base.rot + lrot;
    const d = dir(rot);
    const wp: BoneWorldPose = {
      id: bone.id,
      ox,
      oy,
      rot,
      len,
      tx: ox + d.x * len,
      ty: oy + d.y * len,
    };
    out.set(bone.id, wp);
    for (const child of childrenOf.get(bone.id) ?? []) visit(child, wp);
  };
  for (const root of childrenOf.get(null) ?? []) visit(root, null);
  // Any bones in a cycle never visited — attach at origin so they still render.
  for (const b of bones) {
    if (!out.has(b.id)) {
      const d = dir(b.rotation);
      out.set(b.id, {
        id: b.id,
        ox: b.x,
        oy: b.y,
        rot: b.rotation,
        len: b.length,
        tx: b.x + d.x * b.length,
        ty: b.y + d.y * b.length,
      });
    }
  }
  return out;
}

/** Chain bones ordered root → end effector for an IKChain. */
export function chainBones(bones: RigBone[], chain: IKChain): RigBone[] {
  const byId = new Map(bones.map((b) => [b.id, b]));
  const out: RigBone[] = [];
  let cur = byId.get(chain.endBoneId);
  let guard = 0;
  while (cur && out.length < Math.max(1, chain.length) && guard++ < 64) {
    out.unshift(cur);
    cur = cur.parentId != null ? byId.get(cur.parentId) : undefined;
  }
  return out;
}

/**
 * Cyclic-coordinate-descent IK: iteratively rotate chain bones so the end
 * effector's tail reaches the chain target. Returns LOCAL rotation overrides
 * for the chain's bones (deterministic; the caller keys/bakes them).
 */
export function solveIKCCD(
  bones: RigBone[],
  chain: IKChain,
  basePose?: BonePoseInput | null,
): { rotations: Record<string, number>; poses: Map<string, BoneWorldPose>; reached: boolean } {
  const chainArr = chainBones(bones, chain);
  const rotations: Record<string, number> = {};
  if (chainArr.length === 0) return { rotations, poses: solveFK(bones, basePose), reached: false };

  const pose: BonePoseInput = { ...(basePose ?? {}) };
  for (const b of chainArr) {
    pose[b.id] = {
      x: basePose?.[b.id]?.x ?? b.x,
      y: basePose?.[b.id]?.y ?? b.y,
      rotation: basePose?.[b.id]?.rotation ?? b.rotation,
      ...(basePose?.[b.id]?.length !== undefined ? { length: basePose[b.id]!.length } : {}),
    };
  }

  const endBone = chainArr[chainArr.length - 1]!;
  let poses = solveFK(bones, pose);
  let reached = false;
  const ITER = 60;
  for (let i = 0; i < ITER && !reached; i++) {
    // iterate from the bone closest to the root inward to the end effector
    for (let j = 0; j < chainArr.length && !reached; j++) {
      const bone = chainArr[j]!;
      const wp = poses.get(bone.id);
      if (!wp) continue;
      const end = poses.get(endBone.id);
      if (!end) continue;
      const distEnd = Math.hypot(end.tx - chain.tx, end.ty - chain.ty);
      if (distEnd < 0.4) {
        reached = true;
        break;
      }
      // CCD pivots at the bone's ORIGIN (the joint). Measuring from the tail
      // made the end-effector iteration degenerate (atan2(0,0)) and mis-measure
      // parent joints; origin-based vectors align exactly per iteration.
      // Sign: dir(θ)=(−sinθ, cosθ) rotates OPPOSITE to atan2(x, y) measure
      // (vector m·dir(φ) has atan2-angle −φ), so the local correction is
      // (toEnd − toTarget), not (toTarget − toEnd) — the old sign rotated
      // chains AWAY from their targets.
      const toTarget = Math.atan2(chain.tx - wp.ox, chain.ty - wp.oy); // note: atan2(x, y) for +y-up
      const toEnd = Math.atan2(end.tx - wp.ox, end.ty - wp.oy);
      let delta = ((toEnd - toTarget) * 180) / Math.PI;
      delta = ((((delta + 180) % 360) + 360) % 360) - 180; // wrap to [-180, 180)
      // Damping: a full alignment step overshoots near targets — the end
      // swings past on an arc around the pivot and the chain oscillates. Limit
      // each step to an arc no longer than the remaining end→target distance
      // (distEnd/rEnd, plus a 45° speed cap), so approach is monotone and CCD
      // reliably converges within the iteration budget.
      const rEnd = Math.hypot(end.tx - wp.ox, end.ty - wp.oy);
      const maxArc = rEnd > 0.001 ? ((distEnd / rEnd) * 180) / Math.PI : 45;
      delta = Math.max(-45, Math.min(45, Math.max(-maxArc, Math.min(maxArc, delta))));
      const local = (pose[bone.id]?.rotation ?? bone.rotation) + delta;
      pose[bone.id] = { ...(pose[bone.id] ?? { x: bone.x, y: bone.y }), rotation: local };
      rotations[bone.id] = local;
      poses = solveFK(bones, pose);
    }
  }
  const finalEnd = poses.get(endBone.id);
  reached =
    reached ||
    (finalEnd ? Math.hypot(finalEnd.tx - chain.tx, finalEnd.ty - chain.ty) < 1.5 : false);
  return { rotations, poses, reached };
}

/**
 * Compose FK + every enabled chain's IK result into one world-pose map.
 * AF-167: per-chain IK/FK blend via `chainBlends` (chainId → 0..1, default 1).
 * 1 keeps the legacy pure-IK path bit-for-bit; 0 skips IK entirely (pure FK);
 * in-between blends each chain bone's IK rotation toward the FK pose.
 */
export function solveRig(
  bones: RigBone[],
  chains: IKChain[],
  pose?: BonePoseInput | null,
  chainBlends?: Record<string, number> | null,
): Map<string, BoneWorldPose> {
  if (chains.length === 0) return solveFK(bones, pose);
  const rotations: Record<string, number> = {};
  const merged: BonePoseInput = { ...(pose ?? {}) };
  for (const chain of chains) {
    if (!chain.enabled) continue;
    const blend = Math.min(1, Math.max(0, chainBlends?.[chain.id] ?? chain.blend ?? 1));
    if (blend <= 0) continue; // pure FK for this chain
    const res = solveIKCCD(bones, chain, merged);
    for (const [id, rot] of Object.entries(res.rotations)) {
      rotations[id] = rot;
      const b = bones.find((x) => x.id === id);
      const fk = merged[id]?.rotation ?? b?.rotation ?? 0;
      merged[id] = {
        x: merged[id]?.x ?? b?.x ?? 0,
        y: merged[id]?.y ?? b?.y ?? 0,
        rotation: blend === 1 ? rot : fk + (rot - fk) * blend,
      };
    }
  }
  return solveFK(bones, merged);
}

/** One constraint the playback solver applied, with its stored weight. */
export interface PlaybackConstraintEvent {
  id: string;
  kind: RigConstraintKind;
  boneId: string;
  targetId: string;
  weight: number;
}

/** Full playback result: world poses plus the local channel values used. */
export interface PlaybackSolve {
  poses: Map<string, BoneWorldPose>;
  overrides: BoneOverrides;
  /** Bones whose local rotation hit its stored limit (S007/S254). */
  clamped: string[];
  /** Constraints evaluated this frame. Parent constraints are structural. */
  applied: PlaybackConstraintEvent[];
  /** Constraints that could not be evaluated, with the reason. */
  skipped: Array<{ id: string; reason: string }>;
}

const CONSTRAINT_ORDER: Record<RigConstraintKind, number> = {
  parent: 0,
  orient: 1,
  point: 2,
  scale: 3,
};

function wrapDeg(deg: number): number {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}

function toLocalPoint(
  base: { tx: number; ty: number; rot: number },
  x: number,
  y: number,
): { x: number; y: number } {
  const angle = (-base.rot * Math.PI) / 180;
  const dx = x - base.tx;
  const dy = y - base.ty;
  return { x: dx * Math.cos(angle) - dy * Math.sin(angle), y: dx * Math.sin(angle) + dy * Math.cos(angle) };
}

/**
 * Playback pose solver (group I). Samples a scrubbed pose, then evaluates the
 * rig's stored joint limits and constraints on top of FK/IK:
 *  - limits      clamp every bone's local rotation (S007, S254)
 *  - parent      structural — the parent tool binds the hierarchy (S277, S282)
 *  - orient      world rotation follows the target at the stored weight
 *  - point       bone origin follows the target origin at the stored weight
 *  - scale       drives the bone's length channel from the target's length
 * Two deterministic passes let a constrained parent carry its children.
 * Locks protect edits, not animation, so locked bones still play.
 */
export function solvePlaybackPose(
  rig: CharacterRigState,
  pose?: BonePoseInput | null,
  chainBlends?: Record<string, number> | null,
  iterations = 2,
): PlaybackSolve {
  const overrides: BoneOverrides = {};
  for (const bone of rig.bones) {
    const ov = pose?.[bone.id];
    overrides[bone.id] = {
      x: ov?.x ?? bone.x,
      y: ov?.y ?? bone.y,
      rotation: ov?.rotation ?? bone.rotation,
      ...(ov?.length !== undefined ? { length: ov.length } : {}),
    };
  }

  const clamped = new Set<string>();
  const applyLimits = () => {
    for (const bone of rig.bones) {
      const limit = rig.limits?.[bone.id];
      const row = overrides[bone.id];
      if (!limit || !row) continue;
      const next = Math.min(limit.max, Math.max(limit.min, row.rotation));
      if (next !== row.rotation) {
        row.rotation = next;
        clamped.add(bone.id);
      }
    }
  };

  const byId = new Map(rig.bones.map((bone) => [bone.id, bone]));
  const constraints = [...(rig.constraints ?? [])].sort(
    (a, b) => CONSTRAINT_ORDER[a.kind] - CONSTRAINT_ORDER[b.kind],
  );
  const applied: PlaybackConstraintEvent[] = [];
  const skipped: Array<{ id: string; reason: string }> = [];
  const runtime: PlaybackConstraintEvent[] = [];
  for (const constraint of constraints) {
    const bone = byId.get(constraint.boneId);
    const target = byId.get(constraint.targetId);
    if (!bone || !target) {
      skipped.push({ id: constraint.id, reason: "bone or target no longer exists" });
      continue;
    }
    const event: PlaybackConstraintEvent = {
      id: constraint.id,
      kind: constraint.kind,
      boneId: constraint.boneId,
      targetId: constraint.targetId,
      weight: constraint.weight,
    };
    if (constraint.kind === "parent") {
      // The parent tool binds the hierarchy, so FK already carries this one.
      if (bone.parentId === target.id) applied.push(event);
      else skipped.push({ id: constraint.id, reason: "parent constraint is not bound yet" });
      continue;
    }
    runtime.push(event);
  }

  let poses = new Map<string, BoneWorldPose>();
  applyLimits();
  for (let pass = 0; pass < Math.max(1, iterations); pass += 1) {
    poses = solveRig(rig.bones, rig.chains ?? [], overrides, chainBlends ?? null);
    for (const event of runtime) {
      const bone = byId.get(event.boneId)!;
      const target = byId.get(event.targetId)!;
      const row = overrides[event.boneId];
      const own = poses.get(event.boneId);
      const other = poses.get(event.targetId);
      if (!row || !own || !other) continue;
      if (event.kind === "orient") {
        const weight = Math.min(1, Math.max(0, event.weight));
        row.rotation += wrapDeg(other.rot - own.rot) * weight;
      } else if (event.kind === "point") {
        const weight = Math.min(1, Math.max(0, event.weight));
        const parent = bone.parentId ? poses.get(bone.parentId) : null;
        const base = parent ? { tx: parent.tx, ty: parent.ty, rot: parent.rot } : { tx: 0, ty: 0, rot: 0 };
        const goalX = own.ox + (other.ox - own.ox) * weight;
        const goalY = own.oy + (other.oy - own.oy) * weight;
        const local = toLocalPoint(base, goalX, goalY);
        row.x = local.x;
        row.y = local.y;
      } else if (event.kind === "scale") {
        const targetLen = overrides[event.targetId]?.length ?? target.length;
        row.length = Math.max(1, targetLen * Math.min(3, Math.max(0.1, event.weight)));
      }
    }
    applyLimits();
  }
  poses = solveRig(rig.bones, rig.chains ?? [], overrides, chainBlends ?? null);

  applied.push(...runtime);
  return { poses, overrides, clamped: [...clamped], applied, skipped };
}

/** Cubic ease matching the existing keyframe easing vocabulary. */
export function easeRaw(ease: CharKeyframe["ease"], raw: number): number {
  return ease === "ease-in"
    ? raw * raw
    : ease === "ease-out"
      ? raw * (2 - raw)
      : ease === "ease-in-out"
        ? raw * raw * (3 - 2 * raw)
        : raw;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function lerpFace(a: FaceControls, b: FaceControls, t: number): FaceControls {
  return {
    eyeL: lerp(a.eyeL, b.eyeL, t),
    eyeR: lerp(a.eyeR, b.eyeR, t),
    browL: lerp(a.browL, b.browR === undefined ? a.browL : b.browL, t),
    browR: lerp(a.browR, b.browR, t),
    mouthOpen: lerp(a.mouthOpen, b.mouthOpen, t),
    mouthWide: lerp(a.mouthWide, b.mouthWide, t),
    jaw: lerp(a.jaw, b.jaw, t),
  };
}

/**
 * Sample a character track at (possibly fractional) frame f: interpolates
 * per-bone transforms and facial controls between the surrounding keyframes
 * using each key's ease. Outside key range → nearest key. Empty track → null.
 */
export function charSampleAt(
  track: CharAnimTrack | null | undefined,
  f: number,
): {
  bones: BoneOverrides;
  face: FaceControls;
  chainBlends?: Record<string, number> | undefined;
} | null {
  if (!track || track.keyframes.length === 0) return null;
  const ks = [...track.keyframes].sort((a, b) => a.frame - b.frame);
  const first = ks[0]!;
  const last = ks[ks.length - 1]!;
  if (f <= first.frame)
    return { bones: first.bones, face: first.face, chainBlends: first.chainBlends };
  if (f >= last.frame) return { bones: last.bones, face: last.face, chainBlends: last.chainBlends };
  for (let i = 0; i < ks.length - 1; i++) {
    const a = ks[i]!;
    const b = ks[i + 1]!;
    if (f >= a.frame && f <= b.frame) {
      const raw = (f - a.frame) / (b.frame - a.frame || 1);
      const t = easeRaw(b.ease, raw);
      const boneIds = new Set([...Object.keys(a.bones), ...Object.keys(b.bones)]);
      const bones: BoneOverrides = {};
      for (const id of boneIds) {
        const ba = a.bones[id];
        const bb = b.bones[id];
        bones[id] = {
          x: lerp(ba?.x ?? 0, bb?.x ?? ba?.x ?? 0, t),
          y: lerp(ba?.y ?? 0, bb?.y ?? ba?.y ?? 0, t),
          rotation: lerp(ba?.rotation ?? 0, bb?.rotation ?? ba?.rotation ?? 0, t),
        };
      }
      // AF-167: interpolate keyed IK/FK blends with the same eased t. A chain
      // absent from a key samples as pure IK (1) — legacy keys stay unchanged.
      const blendIds = new Set([
        ...Object.keys(a.chainBlends ?? {}),
        ...Object.keys(b.chainBlends ?? {}),
      ]);
      let chainBlends: Record<string, number> | undefined;
      if (blendIds.size > 0) {
        chainBlends = {};
        for (const id of blendIds) {
          chainBlends[id] = lerp(a.chainBlends?.[id] ?? 1, b.chainBlends?.[id] ?? 1, t);
        }
      }
      return { bones, face: lerpFace(a.face, b.face, t), chainBlends };
    }
  }
  return { bones: last.bones, face: last.face, chainBlends: last.chainBlends };
}

/** Mouth cue active at an integer frame (last cue at or before the frame). */
export function mouthAtFrame(cues: MouthCue[], frame: number): MouthCue | null {
  let best: MouthCue | null = null;
  for (const c of cues) {
    if (c.frame <= frame && (!best || c.frame > best.frame)) best = c;
  }
  return best;
}

/** Capture the current rig state as a serializable pose payload. */
export function captureRigPose(bones: RigBone[], face: FaceControls): RigPoseData {
  const out: RigPoseData = { bones: {}, face };
  for (const b of bones) out.bones[b.id] = { x: b.x, y: b.y, rotation: b.rotation };
  return out;
}

/** Convert a captured pose payload into per-bone overrides (for apply). */
export function poseToOverrides(pose: RigPoseData): BoneOverrides {
  const out: BoneOverrides = {};
  for (const [id, v] of Object.entries(pose.bones)) out[id] = { ...v };
  return out;
}

/** Neutral-face helper for callers that may hold partial face state. */
export function safeFace(face: FaceControls | null | undefined): FaceControls {
  return face ?? defaultFace();
}

/**
 * Local audio → mouth cues (Batch 2 #10/#12 deterministic analysis — NOT AI).
 * Decodes the audio buffer, computes RMS energy per frame bucket at the
 * project fps, then maps energy to visemes: silence → closed, low → D/E,
 * mid → A/C, peaks → A. This analyzes real audio the user provides; it does
 * not perform phoneme recognition (that needs the AI audio backend — the
 * transcript mapper in types.ts covers text-based cue generation).
 */
export async function analyzeAudioEnergy(
  arrayBuffer: ArrayBuffer,
  fps: number,
  startFrame: number,
): Promise<MouthCue[]> {
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) throw new Error("Web Audio API unavailable in this browser");
  const ctx = new Ctx();
  try {
    const buf = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const ch = buf.getChannelData(0);
    const samplesPerFrame = Math.max(1, Math.round(buf.sampleRate / fps));
    const totalFrames = Math.max(1, Math.ceil(ch.length / samplesPerFrame));
    const energies: number[] = [];
    for (let f = 0; f < totalFrames; f++) {
      let sum = 0;
      const s0 = f * samplesPerFrame;
      const s1 = Math.min(ch.length, s0 + samplesPerFrame);
      for (let s = s0; s < s1; s++) sum += ch[s]! * ch[s]!;
      energies.push(Math.sqrt(sum / Math.max(1, s1 - s0)));
    }
    const maxE = Math.max(...energies, 0.0001);
    const threshold = maxE * 0.12; // below = silence/rest
    const cues: MouthCue[] = [];
    let open = false;
    for (let f = 0; f < totalFrames; f++) {
      const e = energies[f]!;
      const loud = e > threshold;
      if (loud && !open) {
        // onset: choose a viseme from the energy level
        const level = e / maxE;
        const shape: MouthShape = level > 0.55 ? "A" : level > 0.32 ? "C" : "D";
        cues.push({ frame: startFrame + f, shape, generated: true });
        open = true;
      } else if (!loud && open) {
        cues.push({ frame: startFrame + f, shape: "closed", generated: true });
        open = false;
      }
    }
    return cues;
  } finally {
    void ctx.close();
  }
}
