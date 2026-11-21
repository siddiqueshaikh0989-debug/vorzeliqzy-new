/**
 * Group J — motion-capture parsers, cleanup, mapping and retargeting.
 *
 * Real BVH, JSON and CSV clips are parsed into one hierarchy + frame model.
 * Retargeting solves a rest-relative world rotation per mapped joint, so a
 * capture drives a rig whose rest pose differs; baking writes the solved local
 * rotations into the shot's character track. The project rig is 2D, so the
 * Z rotation channel is the one that drives it; X/Y channels are parsed and
 * reported but not applied. FBX is binary and is not parsed here.
 */
import type {
  CharacterRigState,
  CharKeyframe,
  RigBone,
  RigPoseData,
} from "../animation-studio/types";
import { defaultFace } from "../animation-studio/types";
import { solveFK } from "../animation-studio/rig";

export interface MocapJoint {
  name: string;
  parent: string | null;
  offset: [number, number, number];
  channels: string[];
}

export interface MocapFrame {
  t: number;
  channels: Record<string, Record<string, number>>;
}

export interface MocapClip {
  name: string;
  format: "bvh" | "json" | "csv";
  joints: MocapJoint[];
  frameTime: number;
  frames: MocapFrame[];
}

export class MocapParseError extends Error {}

const finite = (value: unknown, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round = (n: number, digits = 2) => Number(n.toFixed(digits));
export const wrapDeg = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

export interface ClipStats {
  joints: number;
  frames: number;
  channels: number;
  seconds: number;
  fps: number;
  roots: string[];
  hasPositions: boolean;
  rotationChannels: string[];
}

export function clipStats(clip: MocapClip): ClipStats {
  const channels = clip.joints.reduce((sum, joint) => sum + joint.channels.length, 0);
  const rotationChannels = new Set<string>();
  for (const joint of clip.joints) for (const channel of joint.channels) if (/rotation/i.test(channel)) rotationChannels.add(channel);
  return {
    joints: clip.joints.length,
    frames: clip.frames.length,
    channels,
    seconds: round(clip.frames.length * clip.frameTime, 3),
    fps: clip.frameTime > 0 ? round(1 / clip.frameTime, 2) : 0,
    roots: clip.joints.filter((joint) => !joint.parent).map((joint) => joint.name),
    hasPositions: clip.joints.some((joint) => joint.channels.some((channel) => /position/i.test(channel))),
    rotationChannels: [...rotationChannels],
  };
}

/* ── BVH ────────────────────────────────────────────────────────────── */

export function parseBvh(text: string): MocapClip {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/#.*$/, "").trim())
    .filter(Boolean);
  const hierarchyAt = lines.findIndex((line) => /^HIERARCHY$/i.test(line));
  if (hierarchyAt < 0) throw new MocapParseError("BVH needs a HIERARCHY block.");
  const motionAt = lines.findIndex((line, index) => index > hierarchyAt && /^MOTION$/i.test(line));
  if (motionAt < 0) throw new MocapParseError("BVH needs a MOTION block after the hierarchy.");

  const joints: MocapJoint[] = [];
  const stack: string[] = [];
  let pending: "joint" | "endsite" | null = null;
  let last: MocapJoint | null = null;

  for (let index = hierarchyAt + 1; index < motionAt; index += 1) {
    const line = lines[index]!;
    const rootMatch = /^ROOT\s+(\S+)/i.exec(line);
    const jointMatch = /^JOINT\s+(\S+)/i.exec(line);
    if (rootMatch || jointMatch) {
      const match = (rootMatch ?? jointMatch)!;
      const name = match[1]!;
      if (joints.some((joint) => joint.name === name)) {
        throw new MocapParseError(`BVH declares joint “${name}” twice; rename one before importing.`);
      }
      const parent = [...stack].reverse().find((entry) => entry !== "::end") ?? null;
      last = { name, parent, offset: [0, 0, 0], channels: [] };
      joints.push(last);
      pending = "joint";
      continue;
    }
    if (/^END\s+SITE/i.test(line)) {
      pending = "endsite";
      continue;
    }
    if (line === "{") {
      stack.push(pending === "endsite" ? "::end" : pending === "joint" && last ? last.name : "::unknown");
      pending = null;
      continue;
    }
    if (line === "}") {
      stack.pop();
      pending = null;
      continue;
    }
    const inEndSite = stack.includes("::end");
    if (/^OFFSET\b/i.test(line) && !inEndSite && last) {
      const values = line.split(/\s+/).slice(1).map(Number);
      last.offset = [finite(values[0]), finite(values[1]), finite(values[2])];
      continue;
    }
    if (/^CHANNELS\b/i.test(line) && !inEndSite && last) {
      const tokens = line.split(/\s+/).slice(1);
      const declared = Number(tokens[0]);
      last.channels = tokens.slice(1, 1 + (Number.isFinite(declared) ? declared : tokens.length));
      continue;
    }
    if (/^(ROOT|JOINT|END|MOTION|Frames|Frame)/i.test(line)) continue;
  }

  if (!joints.length) throw new MocapParseError("The BVH hierarchy declares no joints.");
  const channelCount = joints.reduce((sum, joint) => sum + joint.channels.length, 0);
  if (!channelCount) throw new MocapParseError("The BVH hierarchy declares no animation channels.");

  let frameCount = -1;
  let frameTime = 0;
  for (let index = motionAt + 1; index < lines.length; index += 1) {
    const line = lines[index]!;
    const frames = /^Frames:\s*(\d+)/i.exec(line);
    if (frames) {
      frameCount = Number(frames[1]);
      continue;
    }
    const time = /^Frame\s+Time:\s*([0-9.+-eE]+)/i.exec(line);
    if (time) {
      frameTime = Number(time[1]);
      break;
    }
  }
  if (frameCount < 0) throw new MocapParseError("BVH MOTION has no “Frames:” count.");
  if (!(frameTime > 0)) throw new MocapParseError("BVH MOTION has no positive “Frame Time:” value.");
  if (frameCount === 0) throw new MocapParseError("BVH MOTION declares zero frames.");

  const timeAt = lines.findIndex((line, index) => index > motionAt && /^Frame\s+Time:/i.test(line));
  const values = lines
    .slice(timeAt + 1)
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(Number);
  const expected = frameCount * channelCount;
  if (values.length !== expected) {
    throw new MocapParseError(
      `BVH MOTION has ${values.length} values; ${frameCount} frames × ${channelCount} channels needs ${expected}.`,
    );
  }

  const frames: MocapFrame[] = [];
  let cursor = 0;
  for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
    const channels: Record<string, Record<string, number>> = {};
    for (const joint of joints) {
      const row: Record<string, number> = {};
      for (const channel of joint.channels) {
        row[channel] = values[cursor] ?? 0;
        cursor += 1;
      }
      channels[joint.name] = row;
    }
    frames.push({ t: round(frameIndex * frameTime, 5), channels });
  }
  return { name: "BVH capture", format: "bvh", joints, frameTime, frames };
}

/* ── JSON ───────────────────────────────────────────────────────────── */

type JsonJoint = string | { name?: string; parent?: string | null; offset?: number[]; channels?: string[] };
type JsonFrame =
  | { t?: number; values?: number[]; channels?: Record<string, Record<string, number>> }
  | number[]
  | Record<string, unknown>;

export function parseJsonClip(text: string): MocapClip {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new MocapParseError(`JSON clip is not valid JSON: ${(error as Error).message}`);
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new MocapParseError("A JSON clip must be an object with joints and frames.");
  }
  const source = raw as {
    name?: string;
    frameTime?: number;
    fps?: number;
    channels?: string[];
    joints?: JsonJoint[];
    frames?: JsonFrame[];
  };
  if (!Array.isArray(source.frames) || !source.frames.length) {
    throw new MocapParseError("A JSON clip needs a non-empty frames array.");
  }
  const frameTime = source.frameTime ?? (source.fps ? 1 / source.fps : 1 / 24);
  if (!(frameTime > 0)) throw new MocapParseError("JSON clip frameTime must be positive.");

  let joints: MocapJoint[] = [];
  if (Array.isArray(source.joints) && source.joints.length) {
    joints = source.joints.map((entry, index) => {
      if (typeof entry === "string") {
        return { name: entry, parent: null, offset: [0, 0, 0] as [number, number, number], channels: ["Zrotation"] };
      }
      if (!entry.name) throw new MocapParseError(`JSON joint ${index + 1} has no name.`);
      return {
        name: entry.name,
        parent: entry.parent ?? null,
        offset: [finite(entry.offset?.[0]), finite(entry.offset?.[1]), finite(entry.offset?.[2])] as [number, number, number],
        channels: entry.channels?.length ? entry.channels : ["Zrotation"],
      };
    });
  } else if (Array.isArray(source.channels) && source.channels.length) {
    const grouped = new Map<string, string[]>();
    for (const path of source.channels) {
      const [joint, channel] = path.split(".");
      if (!joint || !channel) throw new MocapParseError(`Channel “${path}” must look like Joint.Channel.`);
      grouped.set(joint, [...(grouped.get(joint) ?? []), channel]);
    }
    joints = [...grouped.entries()].map(([name, channels]) => ({ name, parent: null, offset: [0, 0, 0] as [number, number, number], channels }));
  }
  if (!joints.length) throw new MocapParseError("A JSON clip needs joints or a channels list.");

  const layout = joints.flatMap((joint) => joint.channels.map((channel) => ({ joint: joint.name, channel })));
  const names = new Set(joints.map((joint) => joint.name));
  const frames: MocapFrame[] = source.frames.map((entry, index) => {
    const t = round(index * frameTime, 5);
    const channels: Record<string, Record<string, number>> = {};
    if (Array.isArray(entry)) {
      if (entry.length !== layout.length) {
        throw new MocapParseError(`JSON frame ${index} has ${entry.length} values; expected ${layout.length}.`);
      }
      layout.forEach((slot, slotIndex) => {
        channels[slot.joint] ??= {};
        channels[slot.joint]![slot.channel] = finite(entry[slotIndex]);
      });
      return { t, channels };
    }
    if (!entry || typeof entry !== "object") throw new MocapParseError(`JSON frame ${index} is not an object.`);
    const frame = entry as { t?: number; values?: number[]; channels?: Record<string, Record<string, number>> };
    const time = typeof frame.t === "number" ? frame.t : t;
    if (Array.isArray(frame.values)) {
      if (frame.values.length !== layout.length) {
        throw new MocapParseError(`JSON frame ${index} has ${frame.values.length} values; expected ${layout.length}.`);
      }
      layout.forEach((slot, slotIndex) => {
        channels[slot.joint] ??= {};
        channels[slot.joint]![slot.channel] = finite(frame.values![slotIndex]);
      });
      return { t: round(time, 5), channels };
    }
    if (frame.channels) {
      for (const [joint, values] of Object.entries(frame.channels)) {
        if (!names.has(joint)) throw new MocapParseError(`JSON frame ${index} uses undeclared joint “${joint}”.`);
        channels[joint] = { ...(channels[joint] ?? {}) };
        for (const [channel, value] of Object.entries(values)) channels[joint]![channel] = finite(value);
      }
      return { t: round(time, 5), channels };
    }
    // Bare per-joint object: { "Hips": { "Zrotation": 4 }, ... }.
    for (const [joint, values] of Object.entries(entry as Record<string, unknown>)) {
      if (joint === "t") continue;
      if (!names.has(joint)) throw new MocapParseError(`JSON frame ${index} uses undeclared joint “${joint}”.`);
      if (!values || typeof values !== "object") continue;
      channels[joint] = { ...(channels[joint] ?? {}) };
      for (const [channel, value] of Object.entries(values as Record<string, unknown>)) {
        channels[joint]![channel] = finite(value);
      }
    }
    return { t: round(time, 5), channels };
  });

  return {
    name: source.name?.trim() || "JSON capture",
    format: "json",
    joints,
    frameTime,
    frames,
  };
}

/* ── CSV ────────────────────────────────────────────────────────────── */

const splitCsvLine = (line: string): string[] => {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (const char of line) {
    if (char === '"') {
      quoted = !quoted;
      continue;
    }
    if (char === "," && !quoted) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  cells.push(current.trim());
  return cells;
};

export function parseCsvClip(text: string, name = "CSV capture"): MocapClip {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 2) throw new MocapParseError("A CSV clip needs a header and at least one sample row.");
  const header = splitCsvLine(lines[0]!).map((cell) => cell.toLowerCase());
  const find = (...candidates: string[]) => header.findIndex((cell) => candidates.includes(cell));
  const timeAt = find("time", "t", "frame", "frame_time", "seconds");
  const jointAt = find("joint", "bone", "channel_name");
  const channelAt = find("channel", "property", "path");
  const valueAt = find("value", "sample", "amount");
  const parentAt = find("parent");
  if (timeAt < 0 || jointAt < 0 || channelAt < 0 || valueAt < 0) {
    throw new MocapParseError("CSV header must contain time, joint, channel and value columns.");
  }

  const joints = new Map<string, MocapJoint>();
  const byTime = new Map<string, { t: number; channels: Record<string, Record<string, number>> }>();
  let rows = 0;
  for (let index = 1; index < lines.length; index += 1) {
    const cells = splitCsvLine(lines[index]!);
    if (cells.every((cell) => !cell)) continue;
    const jointName = cells[jointAt] ?? "";
    const channel = cells[channelAt] ?? "";
    if (!jointName || !channel) continue;
    const parent = parentAt >= 0 ? cells[parentAt] || null : null;
    if (!joints.has(jointName)) {
      joints.set(jointName, { name: jointName, parent, offset: [0, 0, 0], channels: [] });
    } else if (parent && !joints.get(jointName)!.parent) {
      joints.get(jointName)!.parent = parent;
    }
    const joint = joints.get(jointName)!;
    if (!joint.channels.includes(channel)) joint.channels.push(channel);
    const tRaw = cells[timeAt] ?? "";
    const timeKey = tRaw === "" ? `${rows}` : tRaw;
    const t = finite(tRaw, rows);
    const frame = byTime.get(timeKey) ?? { t, channels: {} };
    frame.channels[jointName] ??= {};
    const rawValue = (cells[valueAt] ?? "").trim();
    frame.channels[jointName]![channel] = rawValue === "" ? NaN : finite(rawValue, NaN);
    byTime.set(timeKey, frame);
    rows += 1;
  }
  if (!rows) throw new MocapParseError("CSV clip has no sample rows.");
  const list = [...joints.values()];
  const times = [...byTime.keys()];
  const numeric = times.map((key) => finite(key, NaN)).filter((value) => Number.isFinite(value));
  const sorted = [...byTime.values()].sort((a, b) => a.t - b.t);
  const frameTime = numeric.length > 1 ? Math.abs(numeric[1]! - numeric[0]!) || 1 / 24 : 1 / 24;
  if (!(frameTime > 0)) throw new MocapParseError("CSV frame times must increase.");
  return {
    name,
    format: "csv",
    joints: list,
    frameTime,
    frames: sorted.map((frame) => ({ t: round(frame.t, 5), channels: frame.channels })),
  };
}

/* ── detection and import ───────────────────────────────────────────── */

export type ClipFormat = MocapClip["format"];

export function detectClipText(text: string | undefined): { format: ClipFormat; body: string } | null {
  const trimmed = (text ?? "").trim();
  if (!trimmed) return null;
  const bvhAt = trimmed.search(/^HIERARCHY\b/im);
  if (bvhAt >= 0 && /^MOTION\b/im.test(trimmed)) return { format: "bvh", body: trimmed.slice(bvhAt) };
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) return { format: "json", body: trimmed };
  const firstLine = trimmed.split(/\r?\n/, 1)[0]!.toLowerCase();
  if (/,/.test(firstLine) && /(time|joint|channel|value)/.test(firstLine)) {
    return { format: "csv", body: trimmed };
  }
  return null;
}

export function parseClip(text: string, name?: string): MocapClip {
  const detected = detectClipText(text);
  if (!detected) throw new MocapParseError("Not a capture clip: pass BVH text, a JSON joints/frames object or a time,joint,channel,value CSV.");
  const trimmed = detected.body.trim();
  const clip =
    detected.format === "bvh"
      ? parseBvh(trimmed)
      : detected.format === "json"
        ? parseJsonClip(trimmed)
        : parseCsvClip(trimmed, name ?? "CSV capture");
  if (name) clip.name = name;
  return clip;
}

/** A generated capture used by the `sample` command: a real, parseable BVH document. */
export function sampleBvh(frames = 24): string {
  const joints: Array<{ name: string; parent: string | null; offset: [number, number, number]; channels: string[] }> = [
    { name: "Hips", parent: null, offset: [0, 100, 0], channels: ["Xposition", "Yposition", "Zposition", "Zrotation"] },
    { name: "Spine", parent: "Hips", offset: [0, 20, 0], channels: ["Zrotation"] },
    { name: "Head", parent: "Spine", offset: [0, 30, 0], channels: ["Zrotation"] },
    { name: "Arm.L", parent: "Spine", offset: [18, 15, 0], channels: ["Zrotation"] },
    { name: "Arm.R", parent: "Spine", offset: [-18, 15, 0], channels: ["Zrotation"] },
    { name: "Leg.L", parent: "Hips", offset: [10, -10, 0], channels: ["Zrotation"] },
    { name: "Leg.R", parent: "Hips", offset: [-10, -10, 0], channels: ["Zrotation"] },
  ];
  const text: string[] = ["HIERARCHY"];
  const emit = (joint: (typeof joints)[number], depth: number) => {
    const pad = "  ".repeat(depth);
    text.push(`${pad}${joint.parent ? "JOINT" : "ROOT"} ${joint.name}`);
    text.push(`${pad}{`);
    text.push(`${pad}  OFFSET ${joint.offset.join(" ")}`);
    text.push(`${pad}  CHANNELS ${joint.channels.length} ${joint.channels.join(" ")}`);
    for (const child of joints.filter((entry) => entry.parent === joint.name)) emit(child, depth + 1);
    if (!joints.some((entry) => entry.parent === joint.name)) {
      text.push(`${pad}  End Site`);
      text.push(`${pad}  {`);
      text.push(`${pad}    OFFSET 0 20 0`);
      text.push(`${pad}  }`);
    }
    text.push(`${pad}}`);
  };
  emit(joints[0]!, 0);
  text.push("MOTION", `Frames: ${frames}`, "Frame Time: 0.0416667");
  for (let frame = 0; frame < frames; frame += 1) {
    const phase = (frame / frames) * Math.PI * 2;
    const swing = Math.sin(phase) * 24;
    text.push(
      [
        0, 100 + Math.sin(phase * 2) * 3, 0,
        swing * 0.3,
        -swing * 0.2,
        swing * 0.4,
        swing,
        -swing,
        -swing * 0.8,
        swing * 0.8,
      ].join(" "),
    );
  }
  return text.join("\n");
}

/* ── cleanup ────────────────────────────────────────────────────────── */

export interface CleanResult {
  clip: MocapClip;
  filled: number;
  spikes: number;
  smoothed: number;
  maxCorrection: number;
  channels: number;
}

export function cleanClip(clip: MocapClip, opts: { smooth?: number; threshold?: number } = {}): CleanResult {
  const window = Math.max(0, Math.round(opts.smooth ?? 2));
  const threshold = opts.threshold ?? 15;
  const result: MocapClip = JSON.parse(JSON.stringify(clip)) as MocapClip;
  let filled = 0;
  let spikes = 0;
  let smoothed = 0;
  let maxCorrection = 0;
  let channels = 0;

  for (const joint of result.joints) {
    for (const channel of joint.channels) {
      const series = result.frames.map((frame) => frame.channels[joint.name]?.[channel]);
      let touched = false;
      // Gap fill: carry the nearest finite sample into NaN holes.
      let lastFinite: number | null = null;
      for (let index = 0; index < series.length; index += 1) {
        const value = series[index];
        if (value === undefined || !Number.isFinite(value)) {
          const next = series.slice(index).find((entry) => entry !== undefined && Number.isFinite(entry));
          const fill = lastFinite ?? (Number.isFinite(next) ? (next as number) : 0);
          series[index] = fill;
          filled += 1;
          touched = true;
        } else {
          lastFinite = value;
        }
      }
      const isRotation = /rotation/i.test(channel);
      // Spike removal first, then smoothing, so a glitch does not smear.
      for (let index = 1; index < series.length - 1; index += 1) {
        const prev = series[index - 1]!;
        const next = series[index + 1]!;
        const value = series[index]!;
        const expected = (prev + next) / 2;
        const delta = Math.abs(value - expected);
        if (delta > threshold) {
          series[index] = expected;
          spikes += 1;
          touched = true;
          maxCorrection = Math.max(maxCorrection, delta);
        }
      }
      if (isRotation && window > 0) {
        const copy = [...series] as number[];
        for (let index = 0; index < series.length; index += 1) {
          const from = Math.max(0, index - window);
          const to = Math.min(series.length - 1, index + window);
          let sum = 0;
          for (let at = from; at <= to; at += 1) sum += copy[at]!;
          series[index] = sum / (to - from + 1);
          touched = true;
        }
        smoothed += series.length;
      }
      if (touched) channels += 1;
      for (const [index, frame] of result.frames.entries()) {
        frame.channels[joint.name] ??= {};
        frame.channels[joint.name]![channel] = round(series[index] ?? 0, 4);
      }
    }
  }
  return { clip: result, filled, spikes, smoothed, maxCorrection: round(maxCorrection, 2), channels };
}

/* ── joint ↔ bone mapping ───────────────────────────────────────────── */

export interface BoneRole {
  role: string;
  side: "L" | "R" | null;
  norm: string;
}

const ROLE_PATTERNS: Array<[RegExp, string]> = [
  [/toe|ball(?!.*joint)/, "toe"],
  [/foot|ankle/, "foot"],
  [/shin|calf|lowleg|lowerleg/, "shin"],
  [/thigh|upleg|upperleg|(^|[._])leg([._]|$)/, "thigh"],
  [/hand|wrist/, "hand"],
  [/forearm|lowerarm|elbow/, "forearm"],
  [/shoulder|clavicle/, "shoulder"],
  [/upperarm|(^|[._])arm([._]|$)/, "upperarm"],
  [/head/, "head"],
  [/neck/, "neck"],
  [/chest/, "chest"],
  [/spine|abdomen|torso/, "spine"],
  [/hips|pelvis|(^|[._])root([._]|$)/, "hips"],
  [/tail/, "tail"],
];

export function analyzeName(name: string): BoneRole {
  const norm = name
    .replace(/^(mixamorig|bvh|mocap|joint|jnt|bone)[:._-]/i, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1.$2")
    .toLowerCase()
    .replace(/[\s_-]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
  const side: "L" | "R" | null = /(^|[._])(l|left)([._]|$)/.test(norm)
    ? "L"
    : /(^|[._])(r|right)([._]|$)/.test(norm)
      ? "R"
      : null;
  let role = "other";
  for (const [pattern, value] of ROLE_PATTERNS) {
    if (pattern.test(norm)) {
      role = value;
      break;
    }
  }
  return { role, side, norm };
}

const BIPED_TO_QUAD: Record<string, string> = {
  upperarm: "thigh",
  forearm: "shin",
  hand: "foot",
  thigh: "thigh",
  shin: "shin",
  foot: "foot",
};

export interface MapEntry {
  joint: string;
  boneId: string;
  boneName: string;
  confidence: number;
  review: boolean;
  via: "stored" | "name" | "role" | "fuzzy";
}

export interface MapResult {
  entries: MapEntry[];
  unmapped: string[];
  mapping: Record<string, string>;
  review: MapEntry[];
  /** Source joint name → role, used by the retarget report. */
  roles: Record<string, string>;
}

function explicitBoneMap(rig: CharacterRigState): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, boneId] of Object.entries(rig.boneMap ?? {})) {
    const joint = key.replace(/^[a-z]+:/i, "").trim().toLowerCase();
    if (joint) out.set(joint, boneId);
  }
  return out;
}

export function autoMapClip(
  clip: MocapClip,
  rig: CharacterRigState,
  opts: { bipedToQuadruped?: boolean } = {},
): MapResult {
  const stored = explicitBoneMap(rig);
  const bones = rig.bones.map((bone) => ({ bone, role: analyzeName(bone.name) }));
  const used = new Set<string>();
  const entries: MapEntry[] = [];
  const unmapped: string[] = [];
  const roles: Record<string, string> = {};
  const quadruped = opts.bipedToQuadruped || rig.bones.some((bone) => /[._](front|back)[._]/i.test(bone.name));

  for (const joint of clip.joints) {
    const source = analyzeName(joint.name);
    roles[joint.name] = source.role;
    const mappedRole = quadruped
      ? source.role === "hips"
        ? "spine"
        : (BIPED_TO_QUAD[source.role] ?? source.role)
      : source.role;
    const preferFront = quadruped && (source.role === "upperarm" || source.role === "forearm" || source.role === "hand");
    const preferBack = quadruped && (source.role === "thigh" || source.role === "shin" || source.role === "foot");

    const storedId = stored.get(joint.name.toLowerCase());
    const storedBone = storedId ? rig.bones.find((bone) => bone.id === storedId) : null;
    if (storedBone) {
      entries.push({ joint: joint.name, boneId: storedBone.id, boneName: storedBone.name, confidence: 1, review: false, via: "stored" });
      used.add(storedBone.id);
      continue;
    }

    const exact = bones.find(({ bone, role }) => role.norm === source.norm && !used.has(bone.id));
    if (exact) {
      entries.push({ joint: joint.name, boneId: exact.bone.id, boneName: exact.bone.name, confidence: 0.97, review: false, via: "name" });
      used.add(exact.bone.id);
      continue;
    }

    const candidates = bones.filter(({ bone, role }) => role.role === mappedRole && !used.has(bone.id) && (!source.side || !role.side || role.side === source.side));
    if (candidates.length) {
      const scored = candidates
        .map(({ bone, role }) => {
          let score = 0.72;
          if (source.side && role.side === source.side) score += 0.1;
          if (role.norm.endsWith(source.norm) || role.norm.includes(source.norm)) score += 0.08;
          if (preferFront && /[._]front[._]/i.test(bone.name)) score += 0.1;
          if (preferBack && /[._]back[._]/i.test(bone.name)) score += 0.1;
          if (source.side === "L" && /[._]r([._]|$)/i.test(bone.name)) score -= 0.2;
          return { bone, role, score };
        })
        .sort((a, b) => b.score - a.score);
      const best = scored[0]!;
      const confidence = round(best.score, 2);
      entries.push({ joint: joint.name, boneId: best.bone.id, boneName: best.bone.name, confidence, review: confidence < 0.85, via: "role" });
      used.add(best.bone.id);
      continue;
    }

    const fuzzy = bones.find(({ bone, role }) => !used.has(bone.id) && (role.norm.includes(source.norm) || source.norm.includes(role.norm)));
    if (fuzzy) {
      entries.push({ joint: joint.name, boneId: fuzzy.bone.id, boneName: fuzzy.bone.name, confidence: 0.5, review: true, via: "fuzzy" });
      used.add(fuzzy.bone.id);
      continue;
    }
    unmapped.push(joint.name);
  }

  const mapping: Record<string, string> = {};
  for (const entry of entries) mapping[entry.joint] = entry.boneId;
  return { entries, unmapped, mapping, review: entries.filter((entry) => entry.review), roles };
}

/* ── retargeting ────────────────────────────────────────────────────── */

function jointParents(clip: MocapClip): Map<string, string | null> {
  const map = new Map<string, string | null>();
  for (const joint of clip.joints) map.set(joint.name, joint.parent);
  return map;
}

/** World Z rotation per joint for one frame, accumulated through the hierarchy. */
export function jointWorldAngles(clip: MocapClip, frame: MocapFrame): Map<string, number> {
  const parents = jointParents(clip);
  const cache = new Map<string, number>();
  const resolve = (name: string, guard = 0): number => {
    if (cache.has(name)) return cache.get(name)!;
    if (guard > clip.joints.length + 4) return 0;
    const own = frame.channels[name]?.["Zrotation"] ?? frame.channels[name]?.["zrotation"] ?? 0;
    const parent = parents.get(name) ?? null;
    const value = (parent ? resolve(parent, guard + 1) : 0) + own;
    cache.set(name, value);
    return value;
  };
  for (const joint of clip.joints) resolve(joint.name);
  return cache;
}

/** World rest offsets per joint, used to measure the capture's height. */
export function jointWorldOffsets(clip: MocapClip): Map<string, { x: number; y: number }> {
  const byName = new Map(clip.joints.map((joint) => [joint.name, joint]));
  const cache = new Map<string, { x: number; y: number }>();
  const resolve = (name: string, guard = 0): { x: number; y: number } => {
    const hit = cache.get(name);
    if (hit) return hit;
    if (guard > clip.joints.length + 4) return { x: 0, y: 0 };
    const joint = byName.get(name);
    if (!joint) return { x: 0, y: 0 };
    const parent = joint.parent ? resolve(joint.parent, guard + 1) : { x: 0, y: 0 };
    const value = { x: parent.x + joint.offset[0], y: parent.y + joint.offset[1] };
    cache.set(name, value);
    return value;
  };
  for (const joint of clip.joints) resolve(joint.name);
  return cache;
}

export function clipHeight(clip: MocapClip): number {
  const offsets = [...jointWorldOffsets(clip).values()];
  if (!offsets.length) return 0;
  const ys = offsets.map((value) => value.y);
  return Math.max(...ys) - Math.min(...ys);
}

export function rigHeight(rig: CharacterRigState): number {
  if (!rig.bones.length) return 0;
  const worlds = solveFK(rig.bones);
  const ys = [...worlds.values()].flatMap((world) => [world.oy, world.ty]);
  return Math.max(...ys) - Math.min(...ys);
}

function orderedBones(bones: RigBone[]): RigBone[] {
  const byId = new Map(bones.map((bone) => [bone.id, bone]));
  const out: RigBone[] = [];
  const seen = new Set<string>();
  const visit = (bone: RigBone, guard = 0) => {
    if (seen.has(bone.id) || guard > bones.length + 2) return;
    if (bone.parentId && byId.has(bone.parentId)) visit(byId.get(bone.parentId)!, guard + 1);
    seen.add(bone.id);
    out.push(bone);
  };
  for (const bone of bones) visit(bone);
  return out;
}

export interface RetargetResult {
  bones: Record<string, { x: number; y: number; rotation: number }>;
  rotations: Record<string, number>;
  moved: number;
  maxDelta: number;
  rootTranslation: { x: number; y: number };
}

/**
 * Rest-relative solve: a bone's applied world rotation is its rest world
 * rotation plus the capture's world delta. Unmapped bones inherit their
 * parent's delta so the chain stays connected.
 */
function solveDeltas(
  rig: CharacterRigState,
  deltaForBone: Map<string, number>,
): { local: Map<string, number>; world: Map<string, number> } {
  const rest = solveFK(rig.bones);
  const local = new Map<string, number>();
  const world = new Map<string, number>();
  for (const bone of orderedBones(rig.bones)) {
    const restWorld = rest.get(bone.id)?.rot ?? bone.rotation;
    const parentId = bone.parentId && rest.has(bone.parentId) ? bone.parentId : null;
    const parentRest = parentId ? (rest.get(parentId)?.rot ?? 0) : 0;
    const parentApplied = parentId ? (world.get(parentId) ?? parentRest) : 0;
    const inherited = parentId ? parentApplied - parentRest : 0;
    const delta = deltaForBone.get(bone.id) ?? inherited;
    const applied = restWorld + delta;
    world.set(bone.id, applied);
    local.set(bone.id, round(parentId ? applied - parentApplied : applied, 4));
  }
  return { local, world };
}

export function retargetClipFrame(
  clip: MocapClip,
  frameIndex: number,
  rig: CharacterRigState,
  mapping: Record<string, string>,
  opts: { rootMotion?: boolean } = {},
): RetargetResult {
  const frame = clip.frames[clamp(frameIndex, 0, clip.frames.length - 1)];
  if (!frame) return { bones: {}, rotations: {}, moved: 0, maxDelta: 0, rootTranslation: { x: 0, y: 0 } };
  const angles = jointWorldAngles(clip, frame);
  const deltas = new Map<string, number>();
  let maxDelta = 0;
  for (const [joint, boneId] of Object.entries(mapping)) {
    const angle = angles.get(joint);
    if (angle === undefined) continue;
    deltas.set(boneId, angle);
    maxDelta = Math.max(maxDelta, Math.abs(angle));
  }
  const solved = solveDeltas(rig, deltas);

  const bones: Record<string, { x: number; y: number; rotation: number }> = {};
  for (const bone of rig.bones) {
    const rotation = solved.local.get(bone.id) ?? bone.rotation;
    bones[bone.id] = { x: bone.x, y: bone.y, rotation };
  }

  // Root translation: horizontal/vertical capture translation scaled by the
  // height ratio between the capture skeleton and the target rig.
  let rootTranslation = { x: 0, y: 0 };
  const rootJoint = clip.joints.find((joint) => !joint.parent);
  if (opts.rootMotion && rootJoint) {
    const targetBone = rig.bones.find((bone) => bone.id === mapping[rootJoint.name]);
    if (targetBone) {
      const first = clip.frames[0]?.channels[rootJoint.name] ?? {};
      const current = frame.channels[rootJoint.name] ?? {};
      const dx = (current["Xposition"] ?? 0) - (first["Xposition"] ?? 0);
      const dy = (current["Yposition"] ?? 0) - (first["Yposition"] ?? 0);
      const scale = clipHeight(clip) > 0 && rigHeight(rig) > 0 ? clamp(rigHeight(rig) / clipHeight(clip), 0.2, 5) : 1;
      rootTranslation = { x: round(dx * scale, 3), y: round(dy * scale, 3) };
      const entry = bones[targetBone.id];
      if (entry) {
        entry.x = round(targetBone.x + rootTranslation.x, 3);
        entry.y = round(targetBone.y + rootTranslation.y, 3);
      }
    }
  }

  return {
    bones,
    rotations: Object.fromEntries([...solved.local.entries()].map(([id, value]) => [id, round(value, 3)])),
    moved: [...deltas.values()].filter((value) => Math.abs(value) > 0.01).length,
    maxDelta: round(maxDelta, 2),
    rootTranslation,
  };
}

export interface BakeOptions {
  fps?: number;
  stride?: number;
  startFrame?: number;
  rootMotion?: boolean;
}

export function bakeClipToTrack(
  clip: MocapClip,
  rig: CharacterRigState,
  mapping: Record<string, string>,
  opts: BakeOptions = {},
): { keyframes: CharKeyframe[]; moved: number; maxDelta: number } {
  const fps = Math.max(1, Math.round(opts.fps ?? 24));
  const stride = Math.max(1, Math.round(opts.stride ?? 1));
  const startFrame = Math.max(0, Math.round(opts.startFrame ?? 0));
  const keyframes: CharKeyframe[] = [];
  let moved = 0;
  let maxDelta = 0;
  const face = defaultFace();
  for (let index = 0; index < clip.frames.length; index += stride) {
    const frame = clip.frames[index]!;
    const solved = retargetClipFrame(clip, index, rig, mapping, opts.rootMotion ? { rootMotion: true } : {});
    moved = Math.max(moved, solved.moved);
    maxDelta = Math.max(maxDelta, solved.maxDelta);
    keyframes.push({
      frame: startFrame + Math.round(frame.t * fps),
      bones: solved.bones,
      face: { ...face },
      ease: "linear",
    });
  }
  return { keyframes, moved, maxDelta: round(maxDelta, 2) };
}

/* ── cross-rig pose transfer ────────────────────────────────────────── */

export interface PoseTransferResult {
  rotations: Record<string, number>;
  moved: number;
  review: Array<{ source: string; target: string; confidence: number }>;
  unmapped: string[];
  maxDelta: number;
}

export function mapBonesBetween(sourceRig: CharacterRigState, targetRig: CharacterRigState): {
  mapping: Record<string, string>;
  review: Array<{ source: string; target: string; confidence: number }>;
  unmapped: string[];
} {
  const pseudo: MocapClip = {
    name: "pose",
    format: "json",
    joints: sourceRig.bones.map((bone) => ({ name: bone.name, parent: null, offset: [0, 0, 0], channels: [] })),
    frameTime: 1 / 24,
    frames: [],
  };
  const auto = autoMapClip(pseudo, targetRig, { bipedToQuadruped: targetRig.bones.some((bone) => /[._](front|back)[._]/i.test(bone.name)) });
  const mapping: Record<string, string> = {};
  for (const entry of auto.entries) {
    const bone = sourceRig.bones.find((candidate) => candidate.name === entry.joint);
    if (bone) mapping[bone.id] = entry.boneId;
  }
  return {
    mapping,
    review: auto.review.map((entry) => ({ source: entry.joint, target: entry.boneName, confidence: entry.confidence })),
    unmapped: auto.unmapped,
  };
}

export function transferPose(
  sourceRig: CharacterRigState,
  pose: RigPoseData,
  targetRig: CharacterRigState,
  mapping?: Record<string, string>,
): PoseTransferResult {
  const info = mapBonesBetween(sourceRig, targetRig);
  const map = mapping ?? info.mapping;
  const rest = solveFK(sourceRig.bones);
  const posed = solveFK(sourceRig.bones, pose.bones);
  const deltas = new Map<string, number>();
  let maxDelta = 0;
  for (const [sourceId, targetId] of Object.entries(map)) {
    const before = rest.get(sourceId)?.rot;
    const after = posed.get(sourceId)?.rot;
    if (before === undefined || after === undefined) continue;
    const delta = wrapDeg(after - before);
    deltas.set(targetId, delta);
    maxDelta = Math.max(maxDelta, Math.abs(delta));
  }
  const solved = solveDeltas(targetRig, deltas);
  const rotations = Object.fromEntries([...solved.local.entries()].map(([id, value]) => [id, round(value, 3)]));
  return {
    rotations,
    moved: [...deltas.values()].filter((value) => Math.abs(value) > 0.01).length,
    review: info.review,
    unmapped: info.unmapped,
    maxDelta: round(maxDelta, 2),
  };
}

/* ── serialisation ──────────────────────────────────────────────────── */

export function clipToPayload(clip: MocapClip): string {
  return JSON.stringify({ format: "vz-mocap", version: 1, clip });
}

export function clipFromPayload(payload: string): MocapClip | null {
  try {
    const parsed = JSON.parse(payload) as { format?: string; clip?: MocapClip };
    if (parsed.format !== "vz-mocap" || !parsed.clip) return null;
    const clip = parsed.clip;
    if (!Array.isArray(clip.joints) || !Array.isArray(clip.frames)) return null;
    return clip;
  } catch {
    return null;
  }
}

export function clockOf(clip: MocapClip): string {
  const stats = clipStats(clip);
  return `${stats.joints} joints · ${stats.frames} frames · ${stats.seconds}s at ${stats.fps} fps`;
}

export { round };
