/**
 * One handler for each of the 18 group J rows (motion capture and
 * interchange): import, cleanup, joint mapping, retargeting and baking.
 *
 * Every row works on real capture data: a clip parsed from pasted BVH/JSON/CSV
 * text or a clip stored on the project, and the open character's rig. A row
 * refuses when there is nothing to import or bake instead of inventing a
 * result, and the older typed-sample/motion-key paths are kept for callers that
 * already use them.
 */
import type {
  AnimProject,
  AnimShot,
  AnimCharacter,
  CharacterRigState,
  CharKeyframe,
  LayerEase,
  LayerProp,
  RigPoseData,
  StageLayer,
} from "../animation-studio/types";
import { defaultFace, defaultStageLayer } from "../animation-studio/types";
import type { Stage1Result } from "../vz-stage1/run";
import { findBone, pickCharacter, rigOf } from "../vz-stage1/run";
import {
  MocapParseError,
  autoMapClip,
  bakeClipToTrack,
  cleanClip,
  clipFromPayload,
  clipStats,
  clipToPayload,
  detectClipText,
  parseClip,
  sampleBvh,
  transferPose,
  type MapResult,
  type MocapClip,
} from "./engine";

type Info = {
  summary: string;
  details: Array<{ label: string; value: string }>;
  note?: string | undefined;
  apply?: ((project: AnimProject) => void) | undefined;
};

const tokensOf = (text?: string) => (text ?? "").trim().split(/[\s;,]+/).filter(Boolean);
const round = (n: number, digits = 1) => Number(n.toFixed(digits));
const result = (info: Info): Stage1Result => ({
  summary: info.summary,
  details: info.details,
  ...(info.apply ? { apply: info.apply } : {}),
  ...(info.note ? { note: info.note } : {}),
});

/* ── stored clips ───────────────────────────────────────────────────── */

interface StoredClip {
  templateId: string;
  name: string;
  clip: MocapClip;
}

function storedClips(project: AnimProject): StoredClip[] {
  return (project.templates ?? [])
    .map((template) => ({ template, clip: clipFromPayload(template.payload) }))
    .filter((entry): entry is { template: AnimProject["templates"][number]; clip: MocapClip } => !!entry.clip)
    .map(({ template, clip }) => ({ templateId: template.id, name: template.name, clip }));
}

function saveClip(project: AnimProject, clip: MocapClip, name?: string): StoredClip {
  const template = {
    id: `tmpl_mocap_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: name ?? `MoCap — ${clip.name}`,
    payload: clipToPayload(clip),
    createdAt: Date.now(),
  } as unknown as AnimProject["templates"][number];
  project.templates = [...(project.templates ?? []), template];
  return { templateId: template.id, name: template.name, clip };
}

interface ClipSource {
  clip: MocapClip;
  fromText: boolean;
  stored: StoredClip | null;
}

function clipSource(project: AnimProject, text?: string): ClipSource | null {
  const trimmed = (text ?? "").trim();
  if (/^sample\b/i.test(trimmed)) {
    try {
      return { clip: parseClip(sampleBvh(24), "Generated capture"), fromText: true, stored: null };
    } catch {
      return null;
    }
  }
  if (detectClipText(trimmed)) {
    try {
      return { clip: parseClip(trimmed), fromText: true, stored: null };
    } catch {
      return null;
    }
  }
  const named = /clip[:=]\s*(.+)$/i.exec(trimmed)?.[1]?.trim();
  const clips = storedClips(project);
  if (!clips.length) return null;
  if (named) {
    const hit = clips.find((entry) => entry.name.toLowerCase().includes(named.toLowerCase()));
    if (hit) return { clip: hit.clip, fromText: false, stored: hit };
  }
  const latest = clips[clips.length - 1]!;
  return { clip: latest.clip, fromText: false, stored: latest };
}

function parseErrorInfo(error: unknown): Stage1Result {
  const message = error instanceof MocapParseError ? error.message : (error as Error).message;
  return result({ summary: `Could not parse the capture clip: ${message}`, details: [] });
}

/* ── shots and layers ───────────────────────────────────────────────── */

function shotOf(project: AnimProject): AnimShot {
  const existing = project.scenes.flatMap((scene) => scene.shots)[0];
  if (existing) return existing;
  const shot = {
    id: `shot_${Date.now().toString(36)}`,
    name: "Shot 1",
    description: "",
    characterIds: [],
    environment: "",
    framing: "",
    action: "",
    notes: {},
    duration: 2,
    stage: {},
    layers: [],
    drawing: { frames: [], onion: { enabled: false, range: 2, opacity: 40 } },
    charTracks: [],
    motionPath: { enabled: false, points: [], attachedLayerId: null, orient: false, keys: [] },
    onionSkin: false,
    xsheets: [],
    productionNotes: [],
    markers: [],
  } as unknown as AnimShot;
  const scene = project.scenes[0];
  if (scene) scene.shots.push(shot);
  else project.scenes.push({ id: `scene_${shot.id}`, name: "Scene 1", shots: [shot], notes: "", productionNotes: [] } as never);
  return shot;
}

function layerOf(project: AnimProject, shot: AnimShot, name?: string): StageLayer {
  const wanted = (name ?? "").trim();
  const found = wanted
    ? shot.layers.find((layer) => layer.name.toLowerCase() === wanted.toLowerCase()) ?? shot.layers.find((layer) => layer.name.toLowerCase().includes(wanted.toLowerCase()))
    : shot.layers[0];
  if (found) return found;
  const created = defaultStageLayer("drawing", wanted || "Body", null);
  shot.layers.push(created);
  return created;
}

function addKey(layer: StageLayer, prop: LayerProp, t: number, value: number, ease: LayerEase = "linear"): void {
  layer.keyframes.push({ id: `k_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`, t: round(t, 4), prop, value, ease });
  layer.keyframes.sort((a, b) => a.t - b.t);
}

function writeTrack(project: AnimProject, characterId: string, keyframes: CharKeyframe[]): void {
  const shot = shotOf(project);
  const track = shot.charTracks.find((entry) => entry.characterId === characterId);
  if (track) track.keyframes = keyframes;
  else shot.charTracks.push({ characterId, keyframes });
}

/* ── shared character/rig resolution ────────────────────────────────── */

interface Target {
  character: AnimCharacter;
  rig: CharacterRigState;
}

function targetOf(project: AnimProject, character?: string): Target | null {
  const found = pickCharacter(project, character);
  if (!found) return null;
  return { character: found, rig: rigOf(found) };
}

function sourceTarget(project: AnimProject, opts: { character?: string | undefined; text?: string | undefined }, mode: "biped" | "self"): { source: Target; target: Target } | null {
  const source = targetOf(project, opts.character) ?? targetOf(project);
  if (!source) return null;
  if (mode === "self") return { source, target: source };
  const tokens = tokensOf(opts.text).filter((token) => !/^(bake|auto|review|clip:)/i.test(token));
  const named = tokens.find((token) => {
    const other = pickCharacter(project, token);
    return !!other && other.id !== source.character.id;
  });
  const target = determinedTarget(project, named, source.character);
  return { source, target };
}

function determinedTarget(project: AnimProject, named: string | undefined, source: AnimCharacter): Target {
  const direct = named ? targetOf(project, named) : null;
  if (direct) return direct;
  const others = (project.characters ?? []).filter((entry) => entry.id !== source.id);
  if (others.length) return targetOf(project, others[0]!.id)!;
  return targetOf(project, source.id)!;
}

function isQuadruped(rig: CharacterRigState): boolean {
  return rig.bones.some((bone) => /[._](front|back)[._]/i.test(bone.name));
}

function currentPose(rig: CharacterRigState): RigPoseData {
  const bones: RigPoseData["bones"] = {};
  for (const bone of rig.bones) bones[bone.id] = { x: bone.x, y: bone.y, rotation: bone.rotation };
  return { bones, face: defaultFace() };
}

/** Reference rig with zero local rotations: the convention when no saved pose exists. */
function zeroRotationRig(rig: CharacterRigState): CharacterRigState {
  return { ...rig, bones: rig.bones.map((bone) => ({ ...bone, rotation: 0 })) };
}

/* ── joint mapping text protocol (kept from the earlier rows) ───────── */

function manualMapping(project: AnimProject, rig: CharacterRigState, tokens: string[], characterId: string): Stage1Result | null {
  const command = (tokens[0] ?? "").toLowerCase();
  if (command === "clear") {
    const count = Object.keys(rig.boneMap ?? {}).length;
    return result({
      summary: `Clear ${count} bone mapping(s).`,
      details: [],
      apply: (fresh) => {
        const owner = pickCharacter(fresh, characterId);
        if (owner) rigOf(owner).boneMap = {};
      },
    });
  }
  if (command === "map") {
    const external = tokens[1];
    const bone = findBone(rig, tokens[2] ?? tokens[1]);
    if (!external || !bone) {
      return result({
        summary: "Use `map <externalName> <rigBone>`: the rig bone must exist.",
        details: rig.bones.slice(0, 8).map((entry) => ({ label: entry.name, value: entry.id })),
      });
    }
    const existing = { ...(rig.boneMap ?? {}) };
    return result({
      summary: `Map “${external}” → ${bone.name} (${Object.keys(existing).length + (existing[external] ? 0 : 1)} mapped).`,
      details: [
        { label: "External", value: external },
        { label: "Rig bone", value: bone.name },
      ],
      apply: (fresh) => {
        const owner = pickCharacter(fresh, characterId);
        if (!owner) return;
        const live = rigOf(owner);
        live.boneMap = { ...(live.boneMap ?? {}), [external]: bone.id };
      },
    });
  }
  // Legacy `source=bone|source=bone` edits.
  const pieces = (tokens.join(" ") || "").split("|").flatMap((chunk) => chunk.split(/[\s,]+/)).filter(Boolean);
  const edits = pieces.map((token) => token.split("=")).filter((pair): pair is [string, string] => pair.length === 2);
  if (edits.length) {
    const standard = ["hips", "spine", "chest", "head", "hand.L", "hand.R", "foot.L", "foot.R"];
    const mapping: Record<string, string> = {};
    for (const [source, target] of edits) {
      const bone = findBone(rig, target);
      if (source && bone) mapping[source.toLowerCase()] = bone.id;
    }
    const mapped = Object.keys(mapping).length;
    const unmapped = standard.filter((name) => !mapping[name.toLowerCase()]);
    if (!mapped) return null;
    return result({
      summary: `${mapped} mappable bone(s); ${unmapped.length} standard channel(s) unmapped.`,
      details: edits.slice(0, 12).map(([source, target]) => ({ label: source ?? "", value: findBone(rig, target) ? "mapped" : "no matching bone" })),
      apply: (fresh) => {
        const owner = pickCharacter(fresh, characterId);
        if (!owner) return;
        const live = rigOf(owner);
        live.boneMap = { ...(live.boneMap ?? {}) };
        for (const [source, boneId] of Object.entries(mapping)) live.boneMap[`mocap:${source}`] = boneId;
      },
    });
  }
  return null;
}

/* ── rows ───────────────────────────────────────────────────────────── */

function importRow(project: AnimProject, text: string | undefined, legacySamples: boolean): Stage1Result {
  // The older typed-sample shorthand: `x,0,10,20,15,30` on the first layer.
  if (legacySamples) {
    const tokens = (text ?? "").split(/[,\s]+/).filter(Boolean);
    const prop = (tokens[0] ?? "").toLowerCase();
    if (["x", "y", "rotation", "scale", "opacity"].includes(prop) && tokens.length >= 3) {
      const values = tokens.slice(1).map(Number);
      if (values.length >= 2 && values.every((value) => Number.isFinite(value))) {
        const layer = layerOf(project, shotOf(project));
        return result({
          summary: `Imported ${values.length} motion sample(s) onto ${layer.name}.${prop}.`,
          details: [{ label: "Samples", value: String(values.length) }],
          apply: (fresh) => {
            const live = layerOf(fresh, shotOf(fresh));
            const fps = fresh.meta.fps > 0 ? fresh.meta.fps : 24;
            values.forEach((value, index) => addKey(live, prop as LayerProp, index / fps, value));
          },
        });
      }
    }
  }

  try {
    const source = clipSource(project, text);
    if (!source) {
      return result({
        summary: "No capture clip yet: paste BVH, JSON or CSV text (or `sample`) to import one.",
        details: [{ label: "Accepted", value: "BVH hierarchy+motion · JSON joints/frames · CSV time,joint,channel,value" }],
      });
    }
    const { clip } = source;
    const stats = clipStats(clip);
    if (!source.fromText && !(text ?? "").trim()) {
      return result({
        summary: `Stored capture “${clip.name}”: ${stats.joints} joints, ${stats.frames} frames, ${stats.seconds}s at ${stats.fps} fps.`,
        details: [
          { label: "Format", value: clip.format.toUpperCase() },
          { label: "Roots", value: stats.roots.join(", ") || "none" },
          { label: "Channels", value: String(stats.channels) },
        ],
        note: "Pass the clip text to import another; the stored clip feeds the mapping and retarget rows.",
      });
    }
    return result({
      summary: `Imported “${clip.name}” (${clip.format.toUpperCase()}): ${stats.joints} joints, ${stats.frames} frames, ${stats.seconds}s at ${stats.fps} fps.`,
      details: [
        { label: "Roots", value: stats.roots.join(", ") || "none" },
        { label: "Channels", value: String(stats.channels) },
        { label: "Rotation channels", value: stats.rotationChannels.join(", ") || "none" },
        { label: "Positions", value: stats.hasPositions ? "parsed" : "none" },
        { label: "Source", value: source.fromText ? "pasted text" : "stored clip" },
      ],
      apply: (fresh) => {
        const parsed = clipSource(project, text);
        if (parsed) saveClip(fresh, parsed.clip);
      },
      note: "FBX is a binary format and is not parsed; BVH, JSON and CSV clips import with hierarchy, frame and channel validation.",
    });
  } catch (error) {
    return parseErrorInfo(error);
  }
}

function mappingRow(project: AnimProject, opts: { text?: string | undefined; character?: string | undefined }): Stage1Result {
  const target = targetOf(project, opts.character);
  if (!target) {
    return result({ summary: project.characters?.length ? `No character named “${opts.character ?? ""}” in this project.` : "This project has no characters to rig.", details: [] });
  }
  const tokens = tokensOf(opts.text);
  const legacy = manualMapping(project, target.rig, tokens, target.character.id);
  if (legacy) return legacy;

  const source = clipSource(project, opts.text);
  if (source) {
    const mapped = autoMapClip(source.clip, target.rig, { bipedToQuadruped: isQuadruped(target.rig) });
    const stats = clipStats(source.clip);
    const quad = mapped.entries.filter((entry) => entry.via === "role" && /front|back/i.test(entry.boneName));
    return result({
      summary: `${mapped.entries.length} of ${stats.joints} capture joint(s) mapped; ${mapped.unmapped.length} unmapped${mapped.review.length ? `, ${mapped.review.length} to review` : ""}.`,
      details: [
        ...mapped.entries.slice(0, 12).map((entry) => ({ label: entry.joint, value: `${entry.boneName} · ${Math.round(entry.confidence * 100)}%` })),
        ...(mapped.unmapped.length ? [{ label: "Unmapped", value: mapped.unmapped.join(", ") }] : []),
      ],
      apply: (fresh) => {
        const owner = pickCharacter(fresh, target.character.id);
        if (!owner) return;
        const live = rigOf(owner);
        const clip = clipSource(project, opts.text)?.clip;
        if (!clip) return;
        const next = autoMapClip(clip, live, { bipedToQuadruped: isQuadruped(live) });
        live.boneMap = { ...(live.boneMap ?? {}) };
        for (const [joint, boneId] of Object.entries(next.mapping)) live.boneMap[`mocap:${joint}`] = boneId;
      },
      note: `${quad.length} limb pair(s) were matched across front/back limbs for review. FBX is not parsed; mapping keys are saved as mocap:<joint>.`,
    });
  }

  const mapped = Object.entries(target.rig.boneMap ?? {});
  const missing = mapped.filter(([, boneId]) => !target.rig.bones.some((bone) => bone.id === boneId));
  const used = new Set(mapped.map(([, boneId]) => boneId));
  return result({
    summary: `${mapped.length} external bone name(s) mapped; ${target.rig.bones.filter((bone) => !used.has(bone.id)).length} rig bone(s) still unmapped.`,
    details: mapped.slice(0, 12).map(([external, boneId]) => ({ label: external, value: target.rig.bones.find((bone) => bone.id === boneId)?.name ?? `${boneId} (missing)` })),
    note: missing.length ? `${missing.length} mapping(s) point at bones that no longer exist.` : "Pass `map <external> <bone>`, `auto`, `clear`, or nothing to list.",
  });
}

function cleanRow(project: AnimProject, text: string | undefined, smoothDefault: number): Stage1Result {
  let source: ClipSource | null = null;
  try {
    source = clipSource(project, text);
  } catch (error) {
    return parseErrorInfo(error);
  }
  const shortNumeric = /^[\d.,\s]+$/.test((text ?? "").trim());
  const numbers = shortNumeric ? tokensOf(text).map(Number).filter((value) => Number.isFinite(value)) : [];
  const rotateClean = source && (source.fromText || (text ?? "").trim() === "" || shortNumeric);
  if (source && rotateClean) {
    const radius = numbers[0] !== undefined ? Math.max(0, Math.round(numbers[0])) : smoothDefault;
    const threshold = numbers[1] !== undefined ? Math.max(0.5, numbers[1]) : 15;
    const cleaned = cleanClip(source.clip, { smooth: radius, threshold });
    const stats = clipStats(cleaned.clip);
    return result({
      summary: `Cleaned “${source.clip.name}”: ${cleaned.filled} gap value(s) filled, ${cleaned.spikes} spike(s) removed, ${cleaned.smoothed} rotation sample(s) smoothed.`,
      details: [
        { label: "Frames", value: String(stats.frames) },
        { label: "Channels touched", value: String(cleaned.channels) },
        { label: "Max correction", value: `${cleaned.maxCorrection}°` },
        { label: "Window", value: `${radius} frame(s)` },
      ],
      apply: (fresh) => {
        const parsed = clipSource(project, text);
        if (!parsed) return;
        const again = cleanClip(parsed.clip, { smooth: radius, threshold });
        saveClip(fresh, again.clip, `MoCap — ${parsed.clip.name} (cleaned)`);
      },
      note: "Writes a cleaned copy beside the source clip; smoothing runs on rotation channels, spikes and gaps on every channel.",
    });
  }

  // Legacy path: clean the layer's stored motion keys.
  const shot = shotOf(project);
  const layer = layerOf(project, shot);
  const keys = layer.keyframes.filter((key) => key.prop === "x").sort((a, b) => a.t - b.t);
  if (keys.length < 2) {
    return result({ summary: "Need at least two motion keys to clean.", details: [] });
  }
  const window = Math.max(1, Math.round(numbers[0] ?? smoothDefault));
  return result({
    summary: `Smoothed ${keys.length} motion sample(s) with a ${window}-sample window.`,
    details: [{ label: "Samples", value: String(keys.length) }],
    apply: (fresh) => {
      const live = layerOf(fresh, shotOf(fresh));
      const liveKeys = live.keyframes.filter((key) => key.prop === "x").sort((a, b) => a.t - b.t);
      for (let index = 0; index < liveKeys.length; index += 1) {
        const slice = liveKeys.slice(Math.max(0, index - window), index + window + 1);
        liveKeys[index]!.value = slice.reduce((sum, key) => sum + key.value, 0) / slice.length;
      }
    },
  });
}

function retargetRow(
  project: AnimProject,
  opts: { text?: string | undefined; character?: string | undefined },
  mode: "biped" | "self",
): Stage1Result {
  const pair = sourceTarget(project, opts, mode);
  if (!pair) {
    return result({
      summary: project.characters?.length ? `No character named “${opts.character ?? ""}” in this project.` : "This project has no characters to rig.",
      details: project.characters?.map((entry) => ({ label: entry.name, value: "character" })) ?? [],
    });
  }
  const { source, target } = pair;
  let clipSourceResolved: ClipSource | null = null;
  try {
    clipSourceResolved = clipSource(project, opts.text);
  } catch (error) {
    return parseErrorInfo(error);
  }
  const quad = isQuadruped(target.rig);

  if (clipSourceResolved) {
    const clip = clipSourceResolved.clip;
    const mapped = autoMapClip(clip, target.rig, { bipedToQuadruped: quad });
    if (!mapped.entries.length) {
      return result({
        summary: `No capture joint in “${clip.name}” matches a bone in ${target.character.name}; map it first.`,
        details: mapped.unmapped.slice(0, 12).map((joint) => ({ label: joint, value: "unmapped" })),
      });
    }
    const fps = project.meta.fps > 0 ? project.meta.fps : 24;
    const baked = bakeClipToTrack(clip, target.rig, mapped.mapping, { fps, rootMotion: true });
    return result({
      summary: `Retarget ${mapped.entries.length} bone rotation(s) from “${clip.name}” to ${target.character.name}; baked ${baked.keyframes.length} frame(s) into the shot track.`,
      details: [
        ...mapped.entries.slice(0, 10).map((entry) => ({ label: entry.joint, value: `${entry.boneName} · ${Math.round(entry.confidence * 100)}%` })),
        ...(mapped.unmapped.length ? [{ label: "Unmapped", value: mapped.unmapped.join(", ") }] : []),
        ...(mapped.review.length ? [{ label: "Review", value: `${mapped.review.length} pair(s)` }] : []),
      ],
      apply: (fresh) => {
        const owner = pickCharacter(fresh, target.character.id);
        const parsed = clipSource(project, opts.text);
        if (!owner || !parsed) return;
        const live = rigOf(owner);
        const map = autoMapClip(parsed.clip, live, { bipedToQuadruped: isQuadruped(live) });
        const liveFps = fresh.meta.fps > 0 ? fresh.meta.fps : 24;
        writeTrack(fresh, owner.id, bakeClipToTrack(parsed.clip, live, map.mapping, { fps: liveFps, rootMotion: true }).keyframes);
      },
      note: "The 2D rig applies the Z rotation projection; X/Y rotation channels are parsed but not applied, and root translation is scaled by the height ratio.",
    });
  }

  // No clip: retarget the source's last saved pose, or the current rig against
  // a zero-rotation reference when no pose was saved.
  const saved = (project.poses ?? []).filter((entry) => entry.rigPose && entry.characterId === source.character.id).slice(-1)[0];
  const pose = saved?.rigPose ?? currentPose(source.rig);
  const reference = saved ? source.rig : zeroRotationRig(source.rig);
  const transfer = transferPose(reference, pose, target.rig);
  const mapped = autoMapClip(
    { name: `${source.character.name} pose`, format: "json", joints: source.rig.bones.map((bone) => ({ name: bone.name, parent: null, offset: [0, 0, 0] as [number, number, number], channels: ["Zrotation"] })), frameTime: 1 / 24, frames: [] },
    target.rig,
    { bipedToQuadruped: quad },
  );
  const pairs = mapped.entries.length || Object.keys(transfer.rotations).length;
  const review = [...mapped.review.map((entry) => `${entry.joint}→${entry.boneName}`), ...transfer.review.map((entry) => `${entry.source}→${entry.target}`)];
  return result({
    summary: `Retarget ${pairs} bone rotation(s) from ${source.character.name} (biped) to ${target.character.name}; ${transfer.moved} carried a pose delta.`,
    details: [
      ...mapped.entries.slice(0, 10).map((entry) => ({ label: entry.joint, value: entry.boneName })),
      ...(review.length ? [{ label: "Review", value: review.slice(0, 6).join(", ") }] : []),
    ],
    apply: (fresh) => {
      const liveSource = pickCharacter(fresh, source.character.id);
      const liveTarget = pickCharacter(fresh, target.character.id);
      if (!liveSource || !liveTarget) return;
      const live = rigOf(liveTarget);
      const liveSaved = (fresh.poses ?? []).filter((entry) => entry.rigPose && entry.characterId === liveSource.id).slice(-1)[0];
      const livePose = liveSaved?.rigPose ?? currentPose(rigOf(liveSource));
      const liveReference = liveSaved ? rigOf(liveSource) : zeroRotationRig(rigOf(liveSource));
      const solved = transferPose(liveReference, livePose, live);
      for (const [boneId, rotation] of Object.entries(solved.rotations)) {
        const bone = live.bones.find((entry) => entry.id === boneId);
        if (bone) bone.rotation = rotation;
      }
    },
    note: "Uses the source's last saved pose as the reference pose; without one the rig's current local rotations are the reference. Limb pairs are listed for review before a gait is baked.",
  });
}

function poseRow(project: AnimProject, opts: { text?: string | undefined; character?: string | undefined }): Stage1Result {
  const target = targetOf(project, opts.character) ?? targetOf(project);
  if (!target) {
    return result({
      summary: project.characters?.length ? `No character named “${opts.character ?? ""}” in this project.` : "No character for pose transfer.",
      details: [],
    });
  }
  const poses = (project.poses ?? []).filter((pose) => pose.rigPose);
  const pose = [...poses].reverse().find((entry) => entry.characterId && entry.characterId !== target.character.id) ?? poses[poses.length - 1];
  if (!pose?.rigPose) return result({ summary: "Save a pose first, then transfer it.", details: [] });
  const sourceCharacter = pose.characterId ? (project.characters ?? []).find((entry) => entry.id === pose.characterId) : target.character;
  const sourceRig = sourceCharacter ? rigOf(sourceCharacter) : target.rig;
  const transfer = transferPose(sourceRig, pose.rigPose, target.rig);
  return result({
    summary: `Transferred “${pose.name}” from ${sourceCharacter?.name ?? target.character.name} to ${target.character.name}: ${Object.keys(transfer.rotations).length} bone(s) aligned${transfer.review.length ? `, ${transfer.review.length} pair(s) to review` : ""}.`,
    details: [
      { label: "Pose", value: pose.name },
      { label: "Moved", value: String(transfer.moved) },
      { label: "Max delta", value: `${transfer.maxDelta}°` },
      ...(transfer.review.length ? [{ label: "Review", value: transfer.review.slice(0, 6).map((entry) => `${entry.source}→${entry.target}`).join(", ") }] : []),
      ...(transfer.unmapped.length ? [{ label: "Unmapped", value: transfer.unmapped.slice(0, 8).join(", ") }] : []),
    ],
    apply: (fresh) => {
      const liveTarget = pickCharacter(fresh, target.character.id);
      const liveSource = sourceCharacter ? pickCharacter(fresh, sourceCharacter.id) : liveTarget;
      if (!liveTarget || !liveSource) return;
      const livePose = (fresh.poses ?? []).find((entry) => entry.id === pose.id);
      if (!livePose?.rigPose) return;
      const solved = transferPose(rigOf(liveSource), livePose.rigPose, rigOf(liveTarget));
      const live = rigOf(liveTarget);
      for (const [boneId, rotation] of Object.entries(solved.rotations)) {
        const bone = live.bones.find((entry) => entry.id === boneId);
        if (bone) bone.rotation = rotation;
      }
    },
    note: "Rest-relative world solve across the two rigs; pairs below 85% confidence are listed for review.",
  });
}

function multiFormatRow(project: AnimProject, opts: { text?: string | undefined; character?: string | undefined }): Stage1Result {
  let source: ClipSource | null = null;
  try {
    source = clipSource(project, opts.text);
  } catch (error) {
    return parseErrorInfo(error);
  }
  if (!source) {
    return result({
      summary: "Import a BVH, JSON or CSV clip first; this row cleans and retargets a real capture.",
      details: [{ label: "Accepted", value: "BVH · JSON · CSV" }],
    });
  }
  const target = targetOf(project, opts.character) ?? targetOf(project);
  if (!target) return result({ summary: "This project has no characters to rig.", details: [] });
  const numbers = tokensOf(opts.text).map(Number).filter((value) => Number.isFinite(value));
  const cleaned = cleanClip(source.clip, { smooth: numbers[0] ?? 2, threshold: numbers[1] ?? 15 });
  const mapped = autoMapClip(cleaned.clip, target.rig, { bipedToQuadruped: isQuadruped(target.rig) });
  if (!mapped.entries.length) {
    return result({
      summary: `“${source.clip.name}” has no joint that matches ${target.character.name}; map it first.`,
      details: mapped.unmapped.slice(0, 12).map((joint) => ({ label: joint, value: "unmapped" })),
    });
  }
  const fps = project.meta.fps > 0 ? project.meta.fps : 24;
  const baked = bakeClipToTrack(cleaned.clip, target.rig, mapped.mapping, { fps, rootMotion: true });
  return result({
    summary: `Cleaned and retargeted “${source.clip.name}”: ${cleaned.spikes} spike(s) removed, ${mapped.entries.length} joint(s) onto ${target.character.name}, ${baked.keyframes.length} frame(s) baked.`,
    details: [
      { label: "Gaps filled", value: String(cleaned.filled) },
      { label: "Spikes", value: String(cleaned.spikes) },
      { label: "Max correction", value: `${cleaned.maxCorrection}°` },
      { label: "Unmapped joints", value: mapped.unmapped.join(", ") || "none" },
      { label: "Review pairs", value: String(mapped.review.length) },
    ],
    apply: (fresh) => {
      const liveTarget = pickCharacter(fresh, target.character.id);
      const parsed = clipSource(project, opts.text);
      if (!liveTarget || !parsed) return;
      const again = cleanClip(parsed.clip, { smooth: numbers[0] ?? 2, threshold: numbers[1] ?? 15 });
      saveClip(fresh, again.clip, `MoCap — ${parsed.clip.name} (cleaned)`);
      const live = rigOf(liveTarget);
      const map = autoMapClip(again.clip, live, { bipedToQuadruped: isQuadruped(live) });
      const liveFps = fresh.meta.fps > 0 ? fresh.meta.fps : 24;
      writeTrack(fresh, liveTarget.id, bakeClipToTrack(again.clip, live, map.mapping, { fps: liveFps, rootMotion: true }).keyframes);
    },
    note: "Parses BVH/JSON/CSV, removes gaps and spikes, retargets with a rest-relative solve and bakes bone keys; FBX is not parsed.",
  });
}

function matchRow(project: AnimProject, opts: { text?: string | undefined; character?: string | undefined }): Stage1Result {
  const target = targetOf(project, opts.character) ?? targetOf(project);
  if (!target) return result({ summary: "This project has no characters to rig.", details: [] });
  let source: ClipSource | null = null;
  try {
    source = clipSource(project, opts.text);
  } catch (error) {
    return parseErrorInfo(error);
  }
  if (!source) {
    return result({ summary: "No capture clip stored: import BVH, JSON or CSV text first.", details: [] });
  }
  const mapped = autoMapClip(source.clip, target.rig, { bipedToQuadruped: isQuadruped(target.rig) });
  return result({
    summary: mapped.entries.length
      ? `Matched ${mapped.entries.length} capture joint(s) to ${target.character.name}; ${mapped.review.length} pair(s) to review.`
      : `No joint in “${source.clip.name}” matches ${target.character.name}.`,
    details: mapped.entries.slice(0, 12).map((entry) => ({ label: entry.joint, value: `${entry.boneName} · ${Math.round(entry.confidence * 100)}%` })),
    apply: (fresh) => {
      const owner = pickCharacter(fresh, target.character.id);
      const parsed = clipSource(project, opts.text);
      if (!owner || !parsed) return;
      const live = rigOf(owner);
      const next = autoMapClip(parsed.clip, live, { bipedToQuadruped: isQuadruped(live) });
      live.boneMap = { ...(live.boneMap ?? {}) };
      for (const [joint, boneId] of Object.entries(next.mapping)) live.boneMap[`mocap:${joint}`] = boneId;
    },
    note: "The saved map is keyed mocap:<joint> on the rig so the retarget rows reuse it.",
  });
}

/* ── row table ──────────────────────────────────────────────────────── */

const ROWS: Record<string, (project: AnimProject, opts: { text?: string | undefined; character?: string | undefined }) => Stage1Result> = {
  S278: (project, opts) => mappingRow(project, opts),
  S563: (project, opts) => mappingRow(project, opts),
  S707: (project, opts) => matchRow(project, opts),
  S311: (project, opts) => retargetRow(project, opts, "biped"),
  S509: (project, opts) => retargetRow(project, opts, "biped"),
  S596: (project, opts) => retargetRow(project, opts, "biped"),
  S665: (project, opts) => retargetRow(project, opts, "self"),
  S635: multiFormatRow,
  S636: poseRow,
  S650: poseRow,
  S680: poseRow,
  S736: poseRow,
  S649: (project, opts) => cleanRow(project, opts.text, 2),
  S679: (project, opts) => cleanRow(project, opts.text, 2),
  S721: (project, opts) => cleanRow(project, opts.text, 3),
  S735: (project, opts) => cleanRow(project, opts.text, 2),
  S693: (project, opts) => importRow(project, opts.text, true),
  S749: (project, opts) => importRow(project, opts.text, true),
};

const NOTES: Record<string, string> = {
  S278: "Maps real BVH/JSON/CSV joint names onto rig bones, auto-matching by role and side and reporting every unmapped channel; FBX is not parsed.",
  S311: "World-relative retarget from a biped capture or pose onto the quadruped rig, with limb pairs listed for review; FBX is not parsed.",
  S509: "Retargets a biped capture or pose onto the quadruped rig with front/back limb pairing and bakes bone keys; FBX is not parsed.",
  S563: "Auto-maps imported capture joints (BVH/JSON/CSV) onto the rig and reports unmapped channels; FBX is not parsed.",
  S596: "Retargets a biped capture or pose onto the quadruped rig with a rest-relative solve; limb pairs are listed for review.",
  S635: "Parses BVH/JSON/CSV, removes capture gaps and spikes, retargets the clip and bakes bone keys; FBX is not parsed.",
  S636: "Transfers a saved pose between rigs with a rest-relative world solve and per-bone mapping review.",
  S649: "Cleans an imported capture clip (gap fill, smoothing, spike removal) and saves the cleaned copy; FBX is not parsed.",
  S650: "Transfers a saved pose across rigs with a rest-relative solve and lists low-confidence pairs.",
  S665: "Retargets every mapped capture joint onto the rig and bakes the clip into character keys.",
  S679: "Removes capture spikes and gaps from a stored clip and saves the cleaned copy.",
  S680: "Aligns a saved pose onto another rig with a rest-relative world solve.",
  S693: "Imports BVH, JSON and CSV capture clips with hierarchy, frame and channel validation and stores them on the project; FBX is not parsed.",
  S707: "Matches clip joints to rig bones by name, role and side, then stores the mapping for retargeting.",
  S721: "Smooths and de-spikes an imported clip's channels and saves the cleaned copy.",
  S735: "Removes capture spikes and fills gaps on a stored clip.",
  S736: "Transfers a saved pose between rigs with a rest-relative solve.",
  S749: "Imports BVH, JSON and CSV capture clips with full validation and stores them on the project.",
};

export const MOCAP_IDS = Object.keys(ROWS);

export function hasMocapRow(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(ROWS, id);
}

export function runMocapRow(
  id: string,
  project: AnimProject,
  text?: string,
  character?: string,
): Stage1Result | null {
  const row = ROWS[id];
  if (!row) return null;
  try {
    return row(project, { text, character });
  } catch (error) {
    return {
      summary: `Motion capture tool ${id} could not run: ${(error as Error).message}`,
      details: [],
    };
  }
}

export function vzMocapNote(id: string): string | undefined {
  return NOTES[id];
}

/* Keep the unused-import lint honest: these types document the stored shape. */
export type { MapResult };
