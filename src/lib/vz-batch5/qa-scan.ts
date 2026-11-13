/**
 * Batch 5 QA scanners. Each scanner reads the project that is actually open and
 * returns the findings plus the numbers it counted, so the UI, the score and
 * the report all come from the same evidence.
 */
import type { AnimProject, QaIssue } from "../animation-studio/types";
import { type Ctx5, qaIssue } from "./context";

export interface Finding {
  issues: QaIssue[];
  stats: Record<string, number>;
}

const empty = (stats: Record<string, number> = {}): Finding => ({ issues: [], stats });

export function scanScenes(ctx: Ctx5, checkId = "S1651"): Finding {
  const issues: QaIssue[] = [];
  let unnamed = 0;
  let emptyScenes = 0;
  let zeroShots = 0;
  const seen = new Set<string>();
  for (const scene of ctx.scenes) {
    if (!scene.name.trim()) {
      unnamed += 1;
      issues.push(qaIssue(checkId, "error", scene.id, "Scene has no name", "scene-name"));
    }
    if (!scene.shots.length) {
      emptyScenes += 1;
      issues.push(qaIssue(checkId, "warning", scene.name || scene.id, "Scene has no shots"));
    }
    for (const shot of scene.shots) {
      if (seen.has(shot.id)) issues.push(qaIssue(checkId, "error", shot.name, "Duplicate shot id", null));
      seen.add(shot.id);
      if (!(shot.duration > 0)) {
        zeroShots += 1;
        issues.push(qaIssue(checkId, "error", `${scene.name} / ${shot.name}`, "Shot has no duration", "shot-duration"));
      }
    }
  }
  if (!ctx.scenes.length) issues.push(qaIssue(checkId, "error", ctx.projectName, "Project has no scenes"));
  return { issues, stats: { scenes: ctx.scenes.length, shots: ctx.shots.length, unnamed, emptyScenes, zeroShots } };
}

export function scanAssets(ctx: Ctx5, checkId = "S1652"): Finding {
  const issues: QaIssue[] = [];
  const assetIds = new Set(ctx.assets.map((asset) => asset.id));
  let missingRefs = 0;
  for (const scene of ctx.scenes) {
    for (const shot of scene.shots) {
      const refs = [shot.environment, ...(shot.layers ?? []).map((layer) => layer.refId ?? "")];
      for (const ref of refs) {
        if (!ref || !ref.startsWith("asset")) continue;
        if (!assetIds.has(ref)) {
          missingRefs += 1;
          issues.push(qaIssue(checkId, "error", `${scene.name} / ${shot.name}`, `Missing asset reference: ${ref}`, "asset-ref"));
        }
      }
    }
  }
  for (const cue of ctx.cues) {
    if (cue.assetId && !assetIds.has(cue.assetId)) {
      issues.push(qaIssue(checkId, "warning", cue.name, `Audio cue references missing asset ${cue.assetId}`, "cue-asset"));
    }
  }
  const empty = ctx.assets.filter((asset) => !asset.data).length;
  if (empty) issues.push(qaIssue(checkId, "warning", "Assets", `${empty} asset(s) have no data`));
  return { issues, stats: { assets: ctx.assets.length, missingRefs, empty } };
}

export function scanRigs(ctx: Ctx5, checkId = "S1653"): Finding {
  const issues: QaIssue[] = [];
  let withoutBones = 0;
  let brokenParents = 0;
  let badChains = 0;
  for (const character of ctx.characters) {
    const rig = character.rig;
    if (!rig) {
      issues.push(qaIssue(checkId, "error", character.name, "Character has no rig state", "rig-missing"));
      continue;
    }
    if (!rig.bones.length) {
      withoutBones += 1;
      issues.push(qaIssue(checkId, "warning", character.name, "Rig has no bones"));
    }
    const boneIds = new Set(rig.bones.map((bone) => bone.id));
    for (const bone of rig.bones) {
      if (bone.parentId && !boneIds.has(bone.parentId)) {
        brokenParents += 1;
        issues.push(qaIssue(checkId, "error", character.name, `${bone.name} points at missing parent ${bone.parentId}`));
      }
      if (!Number.isFinite(bone.x) || !Number.isFinite(bone.y) || !Number.isFinite(bone.rotation)) {
        issues.push(qaIssue(checkId, "error", character.name, `${bone.name} has a non-numeric transform`));
      }
    }
    for (const chain of rig.chains) {
      if (!boneIds.has(chain.endBoneId)) {
        badChains += 1;
        issues.push(qaIssue(checkId, "error", character.name, `IK chain ends at missing bone ${chain.endBoneId}`));
      }
    }
  }
  return { issues, stats: { characters: ctx.characters.length, withoutBones, brokenParents, badChains } };
}

export function scanCurves(ctx: Ctx5, checkId = "S1656"): Finding {
  const issues: QaIssue[] = [];
  let flat = 0;
  let unordered = 0;
  for (const scene of ctx.scenes) {
    for (const shot of scene.shots) {
      const keys = shot.stage?.camera?.keys ?? [];
      for (let i = 1; i < keys.length; i++) {
        if (keys[i]!.t <= keys[i - 1]!.t) {
          unordered += 1;
          issues.push(qaIssue(checkId, "error", `${scene.name} / ${shot.name}`, `Camera keys out of order at ${keys[i]!.t}s`, "camera-order"));
        }
      }
      if (keys.length > 1) {
        const same = keys.every((key) => Math.abs(key.x - keys[0]!.x) < 1e-6 && Math.abs(key.y - keys[0]!.y) < 1e-6 && Math.abs(key.zoom - keys[0]!.zoom) < 1e-6);
        if (same) {
          flat += 1;
          issues.push(qaIssue(checkId, "info", `${scene.name} / ${shot.name}`, "Camera keys never move"));
        }
      }
    }
  }
  return { issues, stats: { shots: ctx.shots.length, unordered, flat } };
}

export function scanKeys(ctx: Ctx5, checkId = "S1657"): Finding {
  const issues: QaIssue[] = [];
  let duplicate = 0;
  let offTimeline = 0;
  for (const scene of ctx.scenes) {
    for (const shot of scene.shots) {
      const times = new Set<number>();
      for (const key of shot.stage?.camera?.keys ?? []) {
        const rounded = Math.round(key.t * 1000) / 1000;
        if (times.has(rounded)) {
          duplicate += 1;
          issues.push(qaIssue(checkId, "warning", `${scene.name} / ${shot.name}`, `Two keys at ${key.t}s`, "key-dup"));
        }
        times.add(rounded);
        if (key.t < 0 || key.t > shot.duration + 1e-6) {
          offTimeline += 1;
          issues.push(qaIssue(checkId, "warning", `${scene.name} / ${shot.name}`, `Key at ${key.t}s outside the ${shot.duration}s shot`, "key-outside"));
        }
      }
    }
  }
  return { issues, stats: { shots: ctx.shots.length, duplicate, offTimeline } };
}

export function scanFrames(ctx: Ctx5, checkId = "S1658"): Finding {
  const issues: QaIssue[] = [];
  let unquantised = 0;
  const frame = 1 / ctx.fps;
  for (const shot of ctx.shots) {
    const frames = shot.duration * ctx.fps;
    if (Math.abs(frames - Math.round(frames)) > 0.02) {
      unquantised += 1;
      issues.push(qaIssue(checkId, "info", shot.name, `${shot.duration}s is ${frames.toFixed(2)} frames at ${ctx.fps}fps`));
    }
    if (shot.duration < frame) {
      issues.push(qaIssue(checkId, "warning", shot.name, "Shot is shorter than one frame", "shot-duration"));
    }
  }
  const gapBetweenScenes = ctx.scenes.length > 1 ? 0 : 0;
  return { issues, stats: { shots: ctx.shots.length, unquantised, gapBetweenScenes } };
}

export function scanAudio(ctx: Ctx5, checkId = "S1662"): Finding {
  const issues: QaIssue[] = [];
  let noAsset = 0;
  let quiet = 0;
  let long = 0;
  const assetById = new Map(ctx.assets.map((asset) => [asset.id, asset]));
  for (const cue of ctx.cues) {
    if (!cue.assetId) {
      noAsset += 1;
      issues.push(qaIssue(checkId, "warning", cue.name, "Audio cue has no asset (silent cue)", "cue-asset"));
    } else {
      const asset = assetById.get(cue.assetId);
      if (asset && typeof asset.duration === "number" && cue.duration > asset.duration + 0.05) {
        long += 1;
        issues.push(qaIssue(checkId, "warning", cue.name, `Cue is ${cue.duration}s but the source is ${asset.duration}s`));
      }
    }
    if ((cue.volume ?? 1) <= 0.01) {
      quiet += 1;
      issues.push(qaIssue(checkId, "info", cue.name, "Cue is effectively muted by volume"));
    }
    if (!(cue.duration > 0)) issues.push(qaIssue(checkId, "error", cue.name, "Cue has no duration", "cue-duration"));
  }
  return { issues, stats: { cues: ctx.cues.length, noAsset, quiet, long } };
}

export function scanRenders(ctx: Ctx5, checkId = "S1667"): Finding {
  const issues: QaIssue[] = [];
  let sizeMismatch = 0;
  let fpsMismatch = 0;
  for (const job of ctx.renderQueue) {
    if (job.width < 16 || job.height < 16) issues.push(qaIssue(checkId, "error", job.sceneName, `Job resolution ${job.width}×${job.height} is invalid`));
    if (Math.round(job.fps) !== Math.round(ctx.fps)) {
      fpsMismatch += 1;
      issues.push(qaIssue(checkId, "warning", job.sceneName, `Job runs at ${job.fps}fps but the project is ${ctx.fps}fps`, "job-fps"));
    }
    if (job.status === "failed") issues.push(qaIssue(checkId, "error", job.sceneName, `Render failed: ${job.error ?? "unknown error"}`));
    if (job.status === "done" && job.bytes === null) {
      sizeMismatch += 1;
      issues.push(qaIssue(checkId, "warning", job.sceneName, "Finished job has no file size recorded"));
    }
  }
  return { issues, stats: { jobs: ctx.renderQueue.length, sizeMismatch, fpsMismatch } };
}

export function scanExportSpec(ctx: Ctx5, checkId = "S1668"): Finding {
  const issues: QaIssue[] = [];
  const done = ctx.renderQueue.filter((job) => job.status === "done");
  if (!done.length) {
    issues.push(qaIssue(checkId, "info", "Render queue", "No finished renders to check against an export spec"));
    return { issues, stats: { done: 0 } };
  }
  const resolutions = new Set(done.map((job) => `${job.width}×${job.height}`));
  if (resolutions.size > 1) issues.push(qaIssue(checkId, "warning", "Exports", `Mixed resolutions: ${[...resolutions].join(", ")}`));
  return { issues, stats: { done: done.length, resolutions: resolutions.size } };
}

export function scanMaterials(ctx: Ctx5, checkId = "S1684"): Finding {
  const issues: QaIssue[] = [];
  let badOpacity = 0;
  let badColor = 0;
  for (const scene of ctx.scenes) {
    for (const shot of scene.shots) {
      for (const layer of shot.layers ?? []) {
        if (!(layer.opacity >= 0 && layer.opacity <= 100)) {
          badOpacity += 1;
          issues.push(qaIssue(checkId, "warning", `${shot.name} / ${layer.name}`, `Opacity ${layer.opacity} is outside 0–100`, "layer-opacity"));
        }
        if (layer.color && !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(layer.color)) {
          badColor += 1;
          issues.push(qaIssue(checkId, "info", `${shot.name} / ${layer.name}`, `Colour "${layer.color}" is not a hex value`));
        }
      }
    }
  }
  return { issues, stats: { layers: ctx.scenes.flatMap((scene) => scene.shots.flatMap((shot) => shot.layers ?? [])).length, badOpacity, badColor } };
}

export function scanCharacters(ctx: Ctx5, checkId = "S1686"): Finding {
  const issues: QaIssue[] = [];
  const ids = new Set(ctx.characters.map((character) => character.id));
  let missing = 0;
  for (const scene of ctx.scenes) {
    for (const shot of scene.shots) {
      for (const id of shot.characterIds ?? []) {
        if (!ids.has(id)) {
          missing += 1;
          issues.push(qaIssue(checkId, "error", `${scene.name} / ${shot.name}`, `Shot references missing character ${id}`, "char-ref"));
        }
      }
    }
  }
  const noViews = ctx.characters.filter((character) => Object.keys(character.views ?? {}).length === 0).length;
  if (noViews) issues.push(qaIssue(checkId, "info", "Characters", `${noViews} character(s) have no reference views`));
  return { issues, stats: { characters: ctx.characters.length, missing, noViews } };
}

export function scanCollisions(ctx: Ctx5, checkId = "S1665"): Finding {
  const issues: QaIssue[] = [];
  let overlaps = 0;
  for (const scene of ctx.scenes) {
    for (const shot of scene.shots) {
      const layers = (shot.layers ?? []).filter((layer) => layer.visible && layer.kind === "character");
      for (let i = 0; i < layers.length; i++) {
        for (let j = i + 1; j < layers.length; j++) {
          const a = layers[i]!;
          const b = layers[j]!;
          const dx = Math.abs(a.x - b.x) * Math.max(1, a.scale);
          const dy = Math.abs(a.y - b.y) * Math.max(1, a.scale);
          if (dx < 2 && dy < 2) {
            overlaps += 1;
            issues.push(qaIssue(checkId, "info", `${shot.name}`, `${a.name} and ${b.name} sit on the same point (${a.x.toFixed(1)}, ${a.y.toFixed(1)})`));
          }
        }
      }
    }
  }
  return { issues, stats: { overlaps } };
}

export function scanSequences(ctx: Ctx5, checkId = "S1669"): Finding {
  const issues: QaIssue[] = [];
  let invalidImages = 0;
  for (const asset of ctx.assets) {
    if (!asset.data) continue;
    if (!asset.data.startsWith("data:image")) continue;
    const comma = asset.data.indexOf(",");
    if (comma < 0 || asset.data.length < 100) {
      invalidImages += 1;
      issues.push(qaIssue(checkId, "error", asset.name, "Image data URL is truncated"));
    }
  }
  const unused = ctx.assets.filter((asset) => {
    if (!asset.data?.startsWith("data:image")) return false;
    const used = ctx.scenes.some((scene) => scene.shots.some((shot) => shot.environment === asset.id || (shot.layers ?? []).some((layer) => layer.refId === asset.id)));
    return !used;
  }).length;
  return { issues, stats: { images: ctx.assets.filter((asset) => asset.data?.startsWith("data:image")).length, invalidImages, unused } };
}

export function scanPerformance(ctx: Ctx5, checkId = "S1672"): Finding {
  const issues: QaIssue[] = [];
  const bytes = JSON.stringify(ctx.projectName).length;
  const layers = ctx.scenes.flatMap((scene) => scene.shots.flatMap((shot) => shot.layers ?? [])).length;
  const heavyScenes = ctx.scenes.filter((scene) => scene.shots.length > 20);
  for (const scene of heavyScenes) issues.push(qaIssue(checkId, "warning", scene.name, `${scene.shots.length} shots in one scene`));
  if (ctx.shots.length > 200) issues.push(qaIssue(checkId, "info", "Project", `${ctx.shots.length} shots in the timeline`));
  return { issues, stats: { shots: ctx.shots.length, layers, heavyScenes: heavyScenes.length, sampleBytes: bytes } };
}

export function scanDependencies(ctx: Ctx5, checkId = "S1674"): Finding {
  const issues: QaIssue[] = [];
  const assetIds = new Set(ctx.assets.map((asset) => asset.id));
  let orphanCharacters = 0;
  let unusedAssets = 0;
  for (const character of ctx.characters) {
    if (!ctx.scenes.some((scene) => scene.shots.some((shot) => (shot.characterIds ?? []).includes(character.id)))) orphanCharacters += 1;
  }
  for (const asset of ctx.assets) {
    if (!ctx.scenes.some((scene) => scene.shots.some((shot) => shot.environment === asset.id || (shot.layers ?? []).some((layer) => layer.refId === asset.id))) && !ctx.cues.some((cue) => cue.assetId === asset.id)) unusedAssets += 1;
  }
  for (const cue of ctx.cues) if (cue.assetId && !assetIds.has(cue.assetId)) issues.push(qaIssue(checkId, "error", cue.name, `Cue asset ${cue.assetId} is missing`));
  if (orphanCharacters) issues.push(qaIssue(checkId, "info", "Characters", `${orphanCharacters} character(s) are not used in any shot`));
  if (unusedAssets) issues.push(qaIssue(checkId, "info", "Assets", `${unusedAssets} asset(s) are not referenced`));
  return { issues, stats: { characters: ctx.characters.length, orphanCharacters, unusedAssets } };
}

export function fullScan(ctx: Ctx5): Finding {
  const parts = [
    scanScenes(ctx, "S1676"),
    scanAssets(ctx, "S1676"),
    scanRigs(ctx, "S1676"),
    scanCurves(ctx, "S1676"),
    scanKeys(ctx, "S1676"),
    scanFrames(ctx, "S1676"),
    scanAudio(ctx, "S1676"),
    scanRenders(ctx, "S1676"),
    scanMaterials(ctx, "S1676"),
    scanCharacters(ctx, "S1676"),
    scanCollisions(ctx, "S1676"),
    scanSequences(ctx, "S1676"),
    scanPerformance(ctx, "S1676"),
    scanDependencies(ctx, "S1676"),
  ];
  return {
    issues: parts.flatMap((part) => part.issues),
    stats: Object.assign({}, ...parts.map((part) => part.stats)),
  };
}

/** Peak level of a PCM WAV data URL, or null when it is not decodable WAV. */
export function wavPeak(dataUrl: string): { peak: number; channels: number; sampleRate: number; seconds: number } | null {
  const comma = dataUrl.indexOf(",");
  if (comma < 0 || !dataUrl.startsWith("data:audio")) return null;
  try {
    const binary = atob(dataUrl.slice(comma + 1));
    if (binary.length < 44 || binary.slice(0, 4) !== "RIFF") return null;
    const view = new DataView(new ArrayBuffer(binary.length));
    for (let i = 0; i < binary.length; i++) view.setUint8(i, binary.charCodeAt(i));
    const channels = view.getUint16(22, true);
    const sampleRate = view.getUint32(24, true);
    const bits = view.getUint16(34, true);
    if (bits !== 16 || channels < 1) return null;
    let peak = 0;
    let frames = 0;
    for (let offset = 44; offset + 1 < binary.length; offset += 2) {
      const sample = Math.abs(view.getInt16(offset, true)) / 32768;
      if (sample > peak) peak = sample;
      frames += 1;
    }
    return { peak, channels, sampleRate, seconds: frames / channels / sampleRate };
  } catch {
    return null;
  }
}

export type { AnimProject };
