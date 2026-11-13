/**
 * Batch 3 — current-project adapter.
 *
 * Reads the active animation project: scenes, shots, stage layers, characters,
 * image assets and audio assets. The panel decodes the selected image asset
 * into `frames` and the selected audio asset into `audio`; the engines only
 * ever see buffers that came from the project (or an explicitly labelled
 * sample when the project has none).
 */
import type { AnimProject } from "../animation-studio/types";
import type { Frame } from "./tracking-frames";
import type { Stereo } from "./audio";

export type Vz3Source = "project" | "sample";

export interface Vz3Scene {
  id: string;
  name: string;
  duration: number;
  shots: number;
  layers: number;
  characters: string[];
  text: string;
}

export interface Vz3MediaAsset {
  id: string;
  name: string;
  kind: string;
  src: string | null;
  duration?: number;
}

export interface Vz3Context {
  source: Vz3Source;
  projectId: string | null;
  projectName: string;
  fps: number;
  scenes: Vz3Scene[];
  characters: number;
  layers: number;
  shots: number;
  images: Vz3MediaAsset[];
  sounds: Vz3MediaAsset[];
  /** Decoded frames from the selected project image (empty until decoded). */
  frames: Frame[];
  /** Decoded audio from the selected project sound. */
  audio: Stereo | null;
  /** Mask shapes authored in the project (empty when none exist). */
  masks: Array<{ id: string; name: string; points: Array<{ x: number; y: number }> }>;
  note?: string;
}

const isDataUrl = (s: string | null): s is string => !!s && (s.startsWith("data:") || s.startsWith("/"));

export function contextFromProject(project: AnimProject): Vz3Context {
  const scenes: Vz3Scene[] = (project.scenes ?? []).map((scene) => {
    const shots = scene.shots ?? [];
    const layers = shots.reduce((n, s) => n + (s.layers?.length ?? 0), 0);
    const characters = new Set<string>();
    for (const shot of shots) for (const id of shot.characterIds ?? []) characters.add(id);
    const text = [scene.notes ?? "", ...shots.map((s) => [s.description, s.action, s.environment].filter(Boolean).join(" "))]
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    return {
      id: scene.id,
      name: scene.name,
      duration: shots.reduce((n, s) => n + (s.duration ?? 0), 0),
      shots: shots.length,
      layers,
      characters: [...characters],
      text,
    };
  });

  const assets = project.assets ?? [];
  const images: Vz3MediaAsset[] = assets
    .filter((a) => ["background", "prop", "storyboard", "character", "pose", "expression"].includes(a.kind) && isDataUrl(a.data))
    .map((a) => ({ id: a.id, name: a.name, kind: a.kind, src: a.data }));
  const sounds: Vz3MediaAsset[] = assets
    .filter((a) => a.kind === "audio" && isDataUrl(a.data))
    .map((a) => ({ id: a.id, name: a.name, kind: a.kind, src: a.data, ...(a.duration !== undefined ? { duration: a.duration } : {}) }));

  const totalLayers = scenes.reduce((n, s) => n + s.layers, 0);

  return {
    source: "project",
    projectId: project.meta.id,
    projectName: project.meta.name,
    fps: project.meta.fps || 24,
    scenes,
    characters: (project.characters ?? []).length,
    layers: totalLayers,
    shots: scenes.reduce((n, s) => n + s.shots, 0),
    images,
    sounds,
    frames: [],
    audio: null,
    masks: [],
    ...(images.length === 0
      ? { note: "This project has no image assets — compositing tools will offer a clearly labelled demo frame." }
      : {}),
  };
}

/** No project loaded. */
export function emptyContext(reason: string): Vz3Context {
  return {
    source: "sample",
    projectId: null,
    projectName: "No project",
    fps: 24,
    scenes: [],
    characters: 0,
    layers: 0,
    shots: 0,
    images: [],
    sounds: [],
    frames: [],
    audio: null,
    masks: [],
    note: reason,
  };
}

/** Deterministic demo frame — only used when a project has no image asset. */
export function demoFrame(w = 96, h = 54): Frame {
  const data = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const horizon = y / h;
      const glow = Math.max(0, 1 - Math.hypot(x / w - 0.6, y / h - 0.35) * 2.2);
      data[i] = 0.08 + glow * 0.9;
      data[i + 1] = 0.06 + glow * 0.55 + horizon * 0.1;
      data[i + 2] = 0.22 + glow * 0.75;
      data[i + 3] = 1;
    }
  }
  return { w, h, data };
}

/** Deterministic demo tone (440 Hz + 220 Hz) used when a project has no audio. */
export function demoTone(sampleRate = 44100, seconds = 1): Stereo {
  const n = Math.round(sampleRate * seconds);
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const env = Math.min(1, t * 8) * Math.max(0, 1 - t / seconds);
    left[i] = Math.sin(2 * Math.PI * 440 * t) * 0.4 * env;
    right[i] = Math.sin(2 * Math.PI * 220 * t) * 0.3 * env;
  }
  return { sampleRate, left, right };
}

export interface Vz3MediaSelection {
  imageId?: string;
  soundId?: string;
}

/** Attach decoded buffers to a context (called by the panel after decode). */
export function withMedia(ctx: Vz3Context, media: { frames?: Frame[]; audio?: Stereo | null }): Vz3Context {
  return {
    ...ctx,
    ...(media.frames ? { frames: media.frames } : {}),
    ...(media.audio !== undefined ? { audio: media.audio } : {}),
  };
}
