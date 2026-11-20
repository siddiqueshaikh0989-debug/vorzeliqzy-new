/**
 * Vorzeliqzy Animation Studio → Video Studio bridge
 * ─────────────────────────────────────────────────
 * Real handoff into the EXISTING video project-store. Creates a genuine
 * video project (saved in the same storage the /edit route reads) with
 * text/action beats as real editable clips, scene markers, and animation
 * keyframes preserved on text layers. No fake export — the created project
 * is immediately openable at /edit with the standard Video Studio tools.
 */

import type { Clip, Track, Marker, ClipKeyframe } from "@/components/editor/editor-types";
import { createProject, getAllProjects, getProject, saveProject } from "@/lib/project-store";
import type { AnimAudioCue, AnimProject, AnimShot } from "./types";
import { evaluateCel } from "../vz-cel/engine";

function defaultTransform() {
  return {
    x: 0,
    y: 0,
    scale: 100,
    rotation: 0,
    anchorX: 50,
    anchorY: 50,
    opacity: 100,
    flipH: false,
    flipV: false,
  };
}

function defaultAdjustments() {
  return {
    brightness: 0,
    exposure: 0,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    whites: 0,
    blacks: 0,
    saturation: 0,
    vibrance: 0,
    temperature: 0,
    tint: 0,
    fade: 0,
    sharpen: 0,
    clarity: 0,
    vignette: 0,
    grain: 0,
  };
}

function defaultAudio() {
  return {
    fadeIn: 0,
    fadeOut: 0,
    pitch: 0,
    eqBass: 0,
    eqLowMid: 0,
    eqMid: 0,
    eqHighMid: 0,
    eqTreble: 0,
    normalize: false,
    limiter: false,
  };
}

function defaultText() {
  return {
    fontFamily: "Space Grotesk",
    fontSize: 42,
    fontWeight: "700",
    color: "#ffffff",
    stroke: 0,
    strokeColor: "#000000",
    shadow: 0,
    alignment: "center",
    lineHeight: 1.2,
    letterSpacing: 0,
    opacity: 100,
    animation: "none",
  };
}

function baseClip(
  id: string,
  kind: Clip["kind"],
  label: string,
  startSec: number,
  durationSec: number,
): Clip {
  return {
    id,
    kind,
    label,
    width: "100%",
    startSec,
    durationSec,
    effects: [],
    effectParams: {},
    keyframes: 0,
    keyframeData: [],
    locked: false,
    muted: false,
    volume: 100,
    speed: 1,
    transform: defaultTransform(),
    adjustments: defaultAdjustments(),
    audio: defaultAudio(),
    text: defaultText(),
    blendMode: "normal",
    appliedFilter: null,
    filterIntensity: 80,
    chromaKey: { enabled: false, color: "#00ff00", tolerance: 30, feather: 10 },
    transitionIn: null,
    mask: null,
  };
}

/**
 * Export the animation project into Video Studio.
 * Returns the created video project id (real, persisted, openable at /edit).
 */
export interface VideoExportOptions {
  /** Delivery range over the authoritative ordering (default: whole project). */
  range?: DeliveryRange;
  /** Deliver real audio cues that have a playable source (default: true). */
  includeAudio?: boolean;
  /** Deliver real cel/asset stills as image clips (default: true). Shots
   *  without resolvable imagery are counted honestly, never faked. */
  includeStills?: boolean;
}

export function exportToVideoStudio(
  project: AnimProject,
  options: VideoExportOptions = {},
): string {
  const range: DeliveryRange = options.range ?? { type: "project" };
  const fps = project.meta.fps;
  const plan = planDelivery(project, range, options.includeAudio ?? true, fps);
  if (!plan) {
    throw new Error("Nothing to deliver for the selected range — check the range selection.");
  }
  const ratio = project.meta.aspect;
  const textClips: Clip[] = [];
  const audioClips = buildAudioClips(plan.audioCues, project);
  /* Media bridge: real visual content — cel/asset image data-URLs become
     genuine image clips on a dedicated track (rendered by the editor's
     existing image-clip pipeline). No fabricated frames. */
  const stills =
    options.includeStills === false
      ? { clips: [] as Clip[], skippedNoMedia: 0 }
      : buildStillClips(plan, project);
  const markers: Marker[] = [];

  let prevSceneId: string | null = null;
  for (const unit of plan.units) {
    const scene = project.scenes.find((s) => s.id === unit.sceneId);
    const shot = scene?.shots.find((sh) => sh.id === unit.shotId);
    if (!scene || !shot) continue; // unreachable for a valid plan
    if (scene.id !== prevSceneId) {
      markers.push({
        id: `m_scene_${scene.id}`,
        time: unit.startSec,
        label: scene.name,
        color: "bg-gold/70",
      });
      prevSceneId = scene.id;
    }
    const t = unit.startSec;

    // Shot action → real editable text clip
    if (shot.action.trim()) {
      const clip = baseClip(`c_${shot.id}_txt`, "text", `${shot.name} — action`, t, shot.duration);
      clip.text = { ...defaultText(), animation: "fade" };
      clip.transform = { ...defaultTransform(), y: -20 };
      textClips.push(clip);
    }

    // Stage layers with text content → text clips with preserved keyframes
    for (const layer of shot.layers) {
      if (layer.kind === "text" && layer.text.trim()) {
        const clip = baseClip(`c_${layer.id}_txt`, "text", layer.name, t, shot.duration);
        clip.text = { ...defaultText(), color: layer.color };
        clip.keyframes = layer.keyframes.length;
        clip.keyframeData = layer.keyframes.map<ClipKeyframe>((k) => ({
          id: k.id,
          time: shot.duration > 0 ? k.t / shot.duration : 0,
          property: k.prop,
          value: k.value,
          ease: k.ease === "linear" ? "linear" : k.ease === "ease-in-out" ? "smooth" : k.ease,
        }));
        clip.transform = {
          ...defaultTransform(),
          x: (layer.x - 50) * 2,
          y: (layer.y - 50) * 2,
          rotation: layer.rotation,
          scale: layer.scale * 100,
          opacity: layer.opacity,
        };
        textClips.push(clip);
      }
    }
  }

  const tracks: Track[] = [
    {
      id: "track_anim_video",
      kind: "overlay",
      label: "Animation",
      color: "bg-[oklch(0.38_0.05_220)]",
      locked: false,
      visible: true,
      group: "video",
      clips: [],
    },
    {
      id: "track_anim_stills",
      kind: "sticker",
      label: "Animatic stills",
      color: "bg-[oklch(0.35_0.06_160)]",
      locked: false,
      visible: true,
      group: "video",
      clips: stills.clips,
    },
    {
      id: "track_anim_text",
      kind: "text",
      label: "Animation Text",
      color: "bg-[oklch(0.32_0.04_290)]",
      locked: false,
      visible: true,
      group: "text",
      clips: textClips,
    },
    {
      id: "track_anim_audio",
      kind: "audio",
      label: "Audio",
      color: "bg-[oklch(0.72_0.15_160)]",
      locked: false,
      visible: true,
      group: "audio",
      clips: audioClips,
    },
  ];

  const data = createProject(
    `${project.meta.name} — from Animation Studio`,
    tracks,
    markers,
    ratio,
  );

  // Persist provenance alongside the project so exports are traceable.
  const withMeta = data as typeof data & {
    animationSource?: {
      animProjectId: string;
      animProjectName: string;
      fps: number;
      exportedAt: number;
      scenes: number;
      shots: number;
      layers: number;
      audioClips?: number;
      audioSkippedNoAsset?: number;
      stillClips?: number;
      stillSkippedNoMedia?: number;
    };
  };
  withMeta.animationSource = {
    animProjectId: project.meta.id,
    animProjectName: project.meta.name,
    fps,
    exportedAt: Date.now(),
    scenes: plan.units.filter((u, i, arr) => i === 0 || arr[i - 1]!.sceneId !== u.sceneId).length,
    shots: plan.units.length,
    layers: project.scenes.reduce(
      (a, s) => a + s.shots.reduce((x, sh) => x + sh.layers.length, 0),
      0,
    ),
    audioClips: audioClips.length,
    audioSkippedNoAsset: plan.audioSkippedNoAsset,
    stillClips: stills.clips.length,
    stillSkippedNoMedia: stills.skippedNoMedia,
  };
  saveProject(withMeta);

  return data.meta.id;
}

/**
 * List real Video Studio projects exported from a given animation project.
 */
export function listVideoExports(
  animProjectId: string,
): Array<{ id: string; name: string; updatedAt: number }> {
  return getAllProjects()
    .map((m) => {
      const data = getProject(m.id);
      const src = data
        ? (data as typeof data & { animationSource?: { animProjectId?: string } }).animationSource
        : null;
      return src?.animProjectId === animProjectId
        ? { id: m.id, name: m.name, updatedAt: m.updatedAt }
        : null;
    })
    .filter((x): x is { id: string; name: string; updatedAt: number } => x !== null);
}

/* ═══════════════════════════════════════════════════
   Delivery planning (pure, testable) — Export + Delivery batch
   ═══════════════════════════════════════════════════ */

/** What part of the authoritative project ordering is being delivered. */
export type DeliveryRange =
  | { type: "project" }
  | { type: "scene"; sceneId: string }
  | { type: "shot"; sceneId: string; shotId: string };

/** One ordered handoff unit: a real shot from the EXISTING ordering. */
export interface DeliveryUnit {
  sceneId: string;
  sceneName: string;
  shotId: string;
  shotName: string;
  /** Seconds from delivery start (cumulative over the selected shots). */
  startSec: number;
  durationSec: number;
}

export interface DeliveryPlan {
  units: DeliveryUnit[];
  /** Frames at the project's authoritative FPS. */
  frameCount: number;
  startFrame: number;
  endFrame: number;
  durationSec: number;
  audioCues: AnimAudioCue[];
  audioDelivered: number;
  audioSkippedNoAsset: number;
}

function safeFps(fps: number): number {
  return fps > 0 && Number.isFinite(fps) ? fps : 24;
}

/** Clamped shot duration: zero/non-finite durations render as one frame so
 *  ordering and window math share the SAME unit everywhere (no 0.0001s vs
 *  1-frame drift between units, windows, and cue mapping). */
function clampedDuration(d: number, fps: number): number {
  return d > 0 && Number.isFinite(d) ? d : 1 / fps;
}

/** Delivery window in project time (authoritative ordering). Null = invalid range. */
function deliveryWindow(
  project: AnimProject,
  range: DeliveryRange,
  fps: number,
): { start: number; end: number } | null {
  if (range.type === "project") return { start: 0, end: Number.POSITIVE_INFINITY };
  if (range.type === "scene") {
    let t = 0;
    for (const s of project.scenes) {
      const d = s.shots.reduce((a, x) => a + clampedDuration(x.duration, fps), 0);
      if (s.id === range.sceneId) return { start: t, end: t + d };
      t += d;
    }
    return null;
  }
  let t = 0;
  for (const s of project.scenes) {
    for (const sh of s.shots) {
      const d = clampedDuration(sh.duration, fps);
      if (s.id === range.sceneId && sh.id === range.shotId) return { start: t, end: t + d };
      t += d;
    }
  }
  return null;
}

/** Validate a frame window (1-based inclusive frame numbers). Null = invalid. */
export function validateFrameRange(
  startFrame: number,
  endFrame: number,
  totalFrames: number,
): { start: number; end: number } | null {
  if (!Number.isFinite(startFrame) || !Number.isFinite(endFrame)) return null;
  const s = Math.floor(startFrame);
  const e = Math.floor(endFrame);
  if (s < 1 || e < 1) return null;
  if (s > e) return null;
  if (e > totalFrames) return null;
  return { start: s, end: e };
}

/**
 * Build a delivery plan from the EXISTING project → scenes → shots ordering.
 * No reordering and no copies of project data — units reference real ids and
 * durations. Zero-duration shots clamp to one frame so time never collapses.
 * Audio cues are mapped onto delivery time using their real fields; cues
 * without a real source are counted as skipped — never synthesized.
 */
export function planDelivery(
  project: AnimProject,
  range: DeliveryRange,
  includeAudio: boolean,
  fps: number,
): DeliveryPlan | null {
  const fpsSafe = safeFps(fps);
  let shots: Array<{ sceneId: string; sceneName: string; shot: AnimShot }> = [];
  if (range.type === "project") {
    for (const s of project.scenes) {
      for (const sh of s.shots) shots.push({ sceneId: s.id, sceneName: s.name, shot: sh });
    }
  } else if (range.type === "scene") {
    const s = project.scenes.find((x) => x.id === range.sceneId);
    if (!s) return null;
    for (const sh of s.shots) shots.push({ sceneId: s.id, sceneName: s.name, shot: sh });
  } else {
    const s = project.scenes.find((x) => x.id === range.sceneId);
    if (!s) return null;
    const sh = s.shots.find((x) => x.id === range.shotId);
    if (!sh) return null;
    shots = [{ sceneId: s.id, sceneName: s.name, shot: sh }];
  }
  if (shots.length === 0) return null;

  const units: DeliveryUnit[] = [];
  let t = 0;
  for (const x of shots) {
    const dur = clampedDuration(x.shot.duration, fpsSafe);
    units.push({
      sceneId: x.sceneId,
      sceneName: x.sceneName,
      shotId: x.shot.id,
      shotName: x.shot.name,
      startSec: t,
      durationSec: dur,
    });
    t += dur;
  }
  const durationSec = t;
  const frameCount = Math.max(1, Math.round(durationSec * fpsSafe));

  // Audio: honor the window, mute/solo; cues without a real source are skipped.
  const win = deliveryWindow(project, range, fpsSafe);
  const anySolo = project.audioCues.some((c) => c.solo);
  const audioCues: AnimAudioCue[] = [];
  let audioDelivered = 0;
  let audioSkippedNoAsset = 0;
  if (includeAudio && win) {
    for (const c of project.audioCues) {
      if (c.muted || (anySolo && !c.solo)) continue;
      if (!(c.start < win.end && c.start + Math.max(0.0001, c.duration) > win.start)) continue;
      const asset = project.assets.find((a) => a.id === c.assetId);
      const hasSource = asset !== undefined && asset.data !== null && asset.data !== "";
      if (!hasSource) {
        audioSkippedNoAsset++;
        continue;
      }
      audioDelivered++;
      const clipStart = Math.max(0, c.start - win.start);
      const clipDur = Math.max(1 / fpsSafe, Math.min(c.duration, win.end - win.start - clipStart));
      audioCues.push({ ...c, start: clipStart, duration: clipDur });
    }
  }

  return {
    units,
    frameCount,
    startFrame: 1,
    endFrame: frameCount,
    durationSec,
    audioCues,
    audioDelivered,
    audioSkippedNoAsset,
  };
}

/* ═══════════════════════════════════════════════════
   Media bridge — asset-reference audit (AF-188)
   Pure + testable. Read-only over the existing project
   model; never mutates anything.
   ═══════════════════════════════════════════════════ */

/** Where an asset is referenced from, for the offline-resolution report. */
export interface AssetUsage {
  sceneName: string | null;
  shotName: string | null;
  usage: string;
}

/** One asset's bridge-relevant state: online, offline, or never populated. */
export interface AssetAuditRow {
  assetId: string;
  name: string;
  kind: string;
  /** Has any data payload at all. */
  hasData: boolean;
  /** Data looks resolvable (data: or absolute URL). */
  online: boolean;
  /** Real references to this asset across scenes/shots (capped sample). */
  usages: AssetUsage[];
  /** References that point at a non-existent asset id. */
  danglingRefIds: string[];
}

const IMAGE_MIME_RE = /^data:image\//;
const IMAGE_URL_RE = /^(https?:)?\/\//;

function assetLooksOnline(a: { data: string | null }): boolean {
  if (a.data == null) return false;
  if (a.data.length === 0) return false;
  return IMAGE_MIME_RE.test(a.data) || IMAGE_URL_RE.test(a.data) || a.data.startsWith("data:");
}

/**
 * AF-188 media audit: classify every project asset's data resolvability and
 * collect the real places it is referenced (stage layers, audio cues,
 * VFX/emitter sprites, motion-path attachments are ids, not assets).
 * Dangling references (usage → missing asset id) are reported honestly.
 */
export function auditProjectAssets(project: AnimProject): AssetAuditRow[] {
  const byId = new Map(project.assets.map((a) => [a.id, a]));
  const rows = new Map<string, AssetAuditRow>(
    project.assets.map((a) => [
      a.id,
      {
        assetId: a.id,
        name: a.name,
        kind: a.kind,
        hasData: a.data != null && a.data.length > 0,
        online: assetLooksOnline(a),
        usages: [],
        danglingRefIds: [],
      },
    ]),
  );
  const noteUsage = (
    assetId: string | null | undefined,
    usage: string,
    sceneName: string | null,
    shotName: string | null,
  ) => {
    if (!assetId) return;
    if (!byId.has(assetId)) {
      // Dangling: referenced somewhere but the asset row is gone.
      const key = `dangling:${assetId}`;
      let row = rows.get(key);
      if (!row) {
        row = {
          assetId,
          name: "(missing asset)",
          kind: "unknown",
          hasData: false,
          online: false,
          usages: [],
          danglingRefIds: [assetId],
        };
        rows.set(key, row);
      }
      if (row.usages.length < 6) row.usages.push({ sceneName, shotName, usage });
      return;
    }
    const row = rows.get(assetId)!;
    if (row.usages.length < 6) row.usages.push({ sceneName, shotName, usage });
  };

  for (const scene of project.scenes) {
    for (const shot of scene.shots) {
      const sn: string | null = scene.name;
      const hn: string | null = shot.name;
      for (const layer of shot.layers) {
        if (layer.refId) noteUsage(layer.refId, `layer "${layer.name}"`, sn, hn);
      }
      for (const cue of project.audioCues) {
        // Audio cues are project-scoped; note each once per shot pass only
        // when the cue is associated with this shot.
        if (cue.shotId && cue.shotId !== shot.id) continue;
        noteUsage(cue.assetId, `${cue.kind} cue "${cue.name}"`, sn, cue.shotId ? hn : null);
      }
      for (const v of shot.stage.vfx) {
        if (v.imageId) noteUsage(v.imageId, `VFX "${v.name}" sprite`, sn, hn);
      }
      for (const e of shot.stage.emitters) {
        if (e.imageId) noteUsage(e.imageId, `emitter "${e.name}" sprite`, sn, hn);
      }
    }
  }
  return [...rows.values()];
}

/* ═══════════════════════════════════════════════════
   Media bridge — visual-layer stills for delivery
   (AF-001/AF-003 completion: real media crosses the bridge)
   ═══════════════════════════════════════════════════ */

/** Which real image a delivered shot's still clip carries. */
export interface StillSource {
  /** data:/absolute URL that actually exists in the project. */
  src: string;
  label: string;
}

/**
 * Resolve the most representative REAL image for a shot: the newest drawing
 * cel's data-URL, else the background/character asset data of its first
 * content layer. Returns null when the shot has no resolvable imagery —
 * callers must show the honest gap, never a placeholder.
 */
export function shotStillSource(
  project: AnimProject,
  sceneId: string,
  shotId: string,
): StillSource | null {
  const scene = project.scenes.find((s) => s.id === sceneId);
  const shot = scene?.shots.find((sh) => sh.id === shotId);
  if (!scene || !shot) return null;
  const newest = [...shot.drawing.frames]
    .filter((f) => typeof f.dataUrl === "string" && f.dataUrl.startsWith("data:image/"))
    .sort((a, b) => b.frame - a.frame)[0];
  /* The handoff still is the evaluated cel (mask channels + puppet pins), the
     same pixels the stage shows and the render/export records. */
  const cel = newest ? (evaluateCel(shot.drawing, newest.frame) ?? newest) : null;
  if (cel) return { src: cel.dataUrl, label: `${shot.name} cel f${cel.frame}` };
  for (const layer of shot.layers) {
    const asset = layer.refId ? project.assets.find((a) => a.id === layer.refId) : undefined;
    const data = asset?.data;
    if (typeof data === "string" && data.startsWith("data:image/")) {
      return { src: data, label: `${shot.name} — ${asset?.name ?? layer.name}` };
    }
  }
  return null;
}

/**
 * Create REAL still clips (image data-URLs already stored in the animation
 * project) for the delivered shots, so Video Studio's existing image-clip
 * renderer shows the animatic visually. Shots with no resolvable image are
 * skipped — the missing count is surfaced by the caller, never faked.
 */
export function buildStillClips(
  plan: DeliveryPlan,
  project: AnimProject,
): { clips: Clip[]; skippedNoMedia: number } {
  const clips: Clip[] = [];
  let skippedNoMedia = 0;
  for (const unit of plan.units) {
    const still = shotStillSource(project, unit.sceneId, unit.shotId);
    if (!still) {
      skippedNoMedia++;
      continue;
    }
    const clip = baseClip(
      `c_still_${unit.shotId}`,
      "sticker",
      still.label,
      unit.startSec,
      unit.durationSec,
    );
    clip.srcUrl = still.src;
    const semi = still.src.indexOf(";");
    if (still.src.startsWith("data:") && semi > 5) clip.mimeType = still.src.slice(5, semi);
    clip.fileSize = still.src.length;
    clip.keyframes = 0;
    clips.push(clip);
  }
  return { clips, skippedNoMedia };
}

/**
 * Create REAL audio clips (persisted inside the delivered video project) from
 * a plan's cues. Uses the existing Clip model's genuine media fields
 * (srcUrl = the project's real data-URL audio) — no fake URLs, no synthesis.
 */
export function buildAudioClips(cues: AnimAudioCue[], project: AnimProject): Clip[] {
  return cues.map((c, i) => {
    const asset = project.assets.find((a) => a.id === c.assetId);
    const data = asset?.data;
    const clip = baseClip(`c_deliv_audio_${c.id}_${i}`, "audio", c.name, c.start, c.duration);
    if (data) {
      // Real media fields from the project's genuine audio asset.
      clip.srcUrl = data;
      if (data.startsWith("data:")) {
        const semi = data.indexOf(";");
        if (semi > 5) clip.mimeType = data.slice(5, semi);
      }
      const size = data.length;
      if (Number.isFinite(size)) clip.fileSize = size;
    }
    clip.volume = Math.round(Math.min(1.5, Math.max(0, c.volume ?? 1)) * 100);
    clip.muted = c.muted === true;
    if ((c.fadeIn ?? 0) > 0) clip.audio.fadeIn = c.fadeIn!;
    if ((c.fadeOut ?? 0) > 0) clip.audio.fadeOut = c.fadeOut!;
    /* Media bridge: cue trim disclosure. Video Studio has no per-clip source
       trim yet — a trimmed cue lands as its FULL source with a label note so
       the editor author can re-trim; the animation's trimStart is never
       silently dropped or misapplied. */
    if ((c.trimStart ?? 0) > 0.001) {
      clip.label = `${c.name} (source trimmed at ${c.trimStart!.toFixed(2)}s)`;
    }
    return clip;
  });
}
