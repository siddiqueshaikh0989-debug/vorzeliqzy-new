/**
 * Scene audio planning for the local render queue.
 *
 * Turns the project's real audio cues into the window that a scene render has
 * to play: trimmed to the scene, honouring mute/solo, fade and volume, and
 * skipping cues whose asset is missing. No cue data is invented — a cue with
 * no decodable asset simply does not contribute.
 */
import type { AnimAudioCue, AnimProject } from "../animation-studio/types";

export interface PlannedSceneCue {
  cueId: string;
  name: string;
  /** Seconds from the start of the scene. */
  at: number;
  /** Seconds of the source to play. */
  playFor: number;
  /** Seconds into the source audio to start from. */
  offset: number;
  /** 0–1.5 volume multiplier. */
  gain: number;
  fadeIn: number;
  fadeOut: number;
  /** Data URL of the audio asset. */
  data: string;
}

/** Start of a scene on the project timeline, in seconds. */
export function sceneStartTime(project: AnimProject, sceneId: string): number {
  let start = 0;
  for (const scene of project.scenes ?? []) {
    if (scene.id === sceneId) return start;
    start += (scene.shots ?? []).reduce((sum, shot) => sum + Math.max(0, shot.duration ?? 0), 0);
  }
  return start;
}

/**
 * Cues that overlap the scene window, clipped to it. Solo beats mute, muted
 * cues never play, and cues without an audio asset are left out.
 */
export function planSceneAudio(project: AnimProject, sceneStart: number, sceneDuration: number): PlannedSceneCue[] {
  const cues = project.audioCues ?? [];
  const anySolo = cues.some((cue) => cue.solo);
  const assets = new Map(
    (project.assets ?? []).filter((asset) => asset.kind === "audio" && asset.data).map((asset) => [asset.id, asset]),
  );
  const sceneEnd = sceneStart + sceneDuration;
  const plan: PlannedSceneCue[] = [];

  for (const cue of cues as AnimAudioCue[]) {
    if (cue.muted) continue;
    if (anySolo && !cue.solo) continue;
    if (!cue.assetId) continue;
    const asset = assets.get(cue.assetId);
    if (!asset?.data) continue;
    const cueEnd = cue.start + Math.max(0, cue.duration);
    const from = Math.max(cue.start, sceneStart);
    const to = Math.min(cueEnd, sceneEnd);
    if (to - from < 0.02) continue;
    const trimStart = Math.max(0, cue.trimStart ?? 0);
    const trimEnd = typeof cue.trimEnd === "number" && Number.isFinite(cue.trimEnd) ? Math.max(trimStart, cue.trimEnd) : null;
    const offset = trimStart + (from - cue.start);
    const available = trimEnd === null ? Number.POSITIVE_INFINITY : Math.max(0, trimEnd - offset);
    const playFor = Math.min(to - from, available);
    if (playFor < 0.02) continue;
    plan.push({
      cueId: cue.id,
      name: cue.name,
      at: from - sceneStart,
      playFor,
      offset,
      gain: Math.min(1.5, Math.max(0, cue.volume ?? 1)),
      fadeIn: Math.max(0, cue.fadeIn ?? 0),
      fadeOut: Math.max(0, cue.fadeOut ?? 0),
      data: asset.data,
    });
  }

  return plan;
}

/** Total seconds of audible cue material in a plan. */
export function plannedAudioSeconds(plan: PlannedSceneCue[]): number {
  return plan.reduce((sum, cue) => sum + cue.playFor, 0);
}
