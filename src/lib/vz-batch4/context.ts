/**
 * Batch 4 — project context and shared primitives.
 *
 * Everything in the batch-4 workspaces reads the open animation project
 * through this module: scenes, shots (with global start times), audio cues,
 * assets, characters, markers and the render queue. No handler invents
 * footage; when a project has no data for an operation, the handler says so.
 */
import type {
  AnimAsset,
  AnimProject,
  AnimShot,
  ProjectMarker,
  RenderQueueJob,
} from "../animation-studio/types";
import { getAnimProject, saveAnimProject } from "../animation-studio/store";

/** Same event the studio and batch-3 panel listen to. */
export const PROJECT_UPDATED_EVENT = "vz:project-updated";

export interface B4Layer {
  id: string;
  name: string;
  kind: string;
  refId: string | null;
  visible: boolean;
  keys: number;
}

export interface B4Shot {
  sceneId: string;
  sceneName: string;
  sceneIndex: number;
  index: number;
  id: string;
  name: string;
  duration: number;
  /** Seconds from the start of the whole project. */
  start: number;
  characters: string[];
  layers: B4Layer[];
  environment: string;
  hasCamera: boolean;
  transitionIn: string;
  transitionDuration: number;
  speed: number;
  status: string;
  description: string;
}

export interface B4Scene {
  id: string;
  name: string;
  index: number;
  duration: number;
  start: number;
  shots: B4Shot[];
  status: string;
  notes: string;
}

export interface B4Cue {
  id: string;
  kind: string;
  name: string;
  start: number;
  duration: number;
  transcript: string;
  characterId: string | null;
  volume: number;
  assetId: string | null;
}

export interface B4Asset {
  id: string;
  name: string;
  kind: string;
  src: string | null;
  duration: number | null;
  tags: string[];
}

export interface B4Context {
  projectId: string;
  projectName: string;
  fps: number;
  aspect: string;
  updatedAt: number;
  scenes: B4Scene[];
  /** Flat, project-ordered shot list. */
  shots: B4Shot[];
  cues: B4Cue[];
  assets: B4Asset[];
  images: B4Asset[];
  sounds: B4Asset[];
  characters: Array<{ id: string; name: string }>;
  markers: ProjectMarker[];
  renderQueue: RenderQueueJob[];
  cuts: Array<{ id: string; label: string; createdAt: number; totalDuration: number; shotCount: number }>;
  totalDuration: number;
  schemaFields: string[];
}

export interface Vz4Detail {
  label: string;
  value: string;
}

export interface Vz4File {
  name: string;
  mime: string;
  body: string | Blob;
}

export interface Vz4Apply {
  label: string;
  /** Mutates the given project in place; caller persists it. */
  run: (project: AnimProject) => void;
}

export interface Vz4Result {
  summary: string;
  details?: Vz4Detail[] | undefined;
  /** A real downloadable artifact. */
  file?: Vz4File | undefined;
  /** An edit the user can commit with one click. */
  apply?: Vz4Apply | undefined;
  /** Honest caveat shown under the result. */
  note?: string | undefined;
}

export interface Vz4Options {
  /** Pasted text input (timeline import, subtitles, EDL). */
  text?: string;
  /** Uploaded file for the interoperability tools. */
  file?: { name: string; size: number; text?: string; dataUrl?: string };
}

const IMAGE_KINDS = new Set(["background", "prop", "storyboard", "character", "pose", "expression"]);
const isSrc = (value: string | null): value is string =>
  !!value && (value.startsWith("data:") || value.startsWith("/") || value.startsWith("http"));

export function resolveShotImage(project: AnimProject, shot: AnimShot | null): AnimAsset | null {
  if (!shot) return null;
  const images = (project.assets ?? []).filter((a) => IMAGE_KINDS.has(a.kind) && isSrc(a.data));
  const byRef = (ref: string | null | undefined) => {
    if (!ref) return null;
    const key = ref.trim();
    if (!key) return null;
    return images.find((a) => a.id === key) ?? images.find((a) => a.name === key) ?? null;
  };
  const direct = byRef(shot.environment);
  if (direct) return direct;
  for (const layer of shot.layers ?? []) {
    const hit = byRef(layer.refId);
    if (hit) return hit;
  }
  for (const item of shot.stage?.items ?? []) {
    const hit = byRef(item.refId);
    if (hit) return hit;
  }
  return null;
}

export function readProject(id: string): AnimProject | null {
  return getAnimProject(id);
}

export function writeProject(project: AnimProject): void {
  saveAnimProject(project);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PROJECT_UPDATED_EVENT, { detail: { projectId: project.meta.id } }));
  }
}

/** Deep clone so an engine can never mutate live project state by accident. */
export function cloneProject(project: AnimProject): AnimProject {
  return JSON.parse(JSON.stringify(project)) as AnimProject;
}

export function buildContext(project: AnimProject): B4Context {
  const scenes: B4Scene[] = [];
  const shots: B4Shot[] = [];
  let sceneStart = 0;

  (project.scenes ?? []).forEach((scene, sceneIndex) => {
    let shotStart = sceneStart;
    const sceneShots: B4Shot[] = (scene.shots ?? []).map((shot, index) => {
      const entry: B4Shot = {
        sceneId: scene.id,
        sceneName: scene.name,
        sceneIndex,
        index,
        id: shot.id,
        name: shot.name || `Shot ${index + 1}`,
        duration: Math.max(0, shot.duration ?? 0),
        start: shotStart,
        characters: shot.characterIds ?? [],
        layers: (shot.layers ?? []).map((layer) => ({
          id: layer.id,
          name: layer.name,
          kind: layer.kind,
          refId: layer.refId,
          visible: layer.visible,
          keys: layer.keyframes?.length ?? 0,
        })),
        environment: shot.environment ?? "",
        hasCamera: (shot.stage?.camera?.keys?.length ?? 0) > 1,
        transitionIn: shot.stage?.transition?.kind ?? "cut",
        transitionDuration: shot.stage?.transition?.duration ?? 0,
        speed: shot.stage?.timing?.speed ?? 1,
        status: shot.status ?? "draft",
        description: [shot.description, shot.action].filter(Boolean).join(" — "),
      };
      shotStart += entry.duration;
      shots.push(entry);
      return entry;
    });
    const duration = sceneShots.reduce((n, s) => n + s.duration, 0);
    scenes.push({
      id: scene.id,
      name: scene.name,
      index: sceneIndex,
      duration,
      start: sceneStart,
      shots: sceneShots,
      status: scene.status ?? "draft",
      notes: scene.notes ?? "",
    });
    sceneStart += duration;
  });

  const assets: B4Asset[] = (project.assets ?? []).map((a) => ({
    id: a.id,
    name: a.name,
    kind: a.kind,
    src: isSrc(a.data) ? a.data : null,
    duration: a.duration ?? null,
    tags: a.tags ?? [],
  }));

  const cues: B4Cue[] = (project.audioCues ?? []).map((cue) => ({
    id: cue.id,
    kind: cue.kind,
    name: cue.name,
    start: cue.start,
    duration: cue.duration,
    transcript: cue.transcript ?? "",
    characterId: cue.characterId ?? null,
    volume: cue.volume ?? 1,
    assetId: cue.assetId ?? null,
  }));

  return {
    projectId: project.meta.id,
    projectName: project.meta.name,
    fps: project.meta.fps || 24,
    aspect: project.meta.aspect ?? "16:9",
    updatedAt: project.meta.updatedAt,
    scenes,
    shots,
    cues,
    assets,
    images: assets.filter((a) => IMAGE_KINDS.has(a.kind) && a.src),
    sounds: assets.filter((a) => a.kind === "audio"),
    characters: (project.characters ?? []).map((c) => ({ id: c.id, name: c.name })),
    markers: project.markers ?? [],
    renderQueue: project.renderQueue ?? [],
    cuts: (project.cuts ?? []).map((c) => ({
      id: c.id,
      label: c.label,
      createdAt: c.createdAt,
      totalDuration: c.totalDuration,
      shotCount: c.shotCount,
    })),
    totalDuration: scenes.reduce((n, s) => n + s.duration, 0),
    schemaFields: Object.keys(project),
  };
}

/* ── formatting ───────────────────────────────────────────────────────── */

export function timecode(seconds: number, fps = 24): string {
  const safe = Math.max(0, seconds);
  const whole = Math.floor(safe);
  const frames = Math.max(0, Math.min(fps - 1, Math.round((safe - whole) * fps)));
  return [Math.floor(whole / 3600), Math.floor((whole % 3600) / 60), whole % 60, frames]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

export function clock(seconds: number): string {
  const total = Math.max(0, seconds);
  const minutes = Math.floor(total / 60);
  const rest = total - minutes * 60;
  return `${minutes}:${rest.toFixed(2).padStart(5, "0")}`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function slug(value: string): string {
  return (
    value
      .replace(/[^\w\d-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "project"
  );
}

export function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/* ── browser image helpers (canvas) ───────────────────────────────────── */

export function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  if (typeof document === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(() => resolve(null), 8000);
    const done = (value: HTMLImageElement | null) => {
      window.clearTimeout(timer);
      resolve(value);
    };
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
    if (img.complete && img.naturalWidth > 0) done(img);
  });
}

export function canvasToDataUrl(canvas: HTMLCanvasElement, mime = "image/png", quality = 0.9): string {
  return canvas.toDataURL(mime, quality);
}

export function makeCanvas(width: number, height: number): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

/** Mean RGB + luma of an image, sampled on a grid. */
export function imageStats(img: HTMLImageElement): { r: number; g: number; b: number; luma: number; contrast: number } {
  const canvas = makeCanvas(Math.min(64, img.naturalWidth || 64), Math.min(64, img.naturalHeight || 64));
  if (!canvas) return { r: 0, g: 0, b: 0, luma: 0, contrast: 0 };
  const ctx = canvas.getContext("2d");
  if (!ctx) return { r: 0, g: 0, b: 0, luma: 0, contrast: 0 };
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let r = 0;
  let g = 0;
  let b = 0;
  const lumas: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    r += data[i]!;
    g += data[i + 1]!;
    b += data[i + 2]!;
    lumas.push(0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!);
  }
  const n = data.length / 4 || 1;
  const meanLuma = lumas.reduce((sum, v) => sum + v, 0) / (lumas.length || 1);
  const variance = lumas.reduce((sum, v) => sum + (v - meanLuma) ** 2, 0) / (lumas.length || 1);
  return { r: r / n, g: g / n, b: b / n, luma: meanLuma, contrast: Math.sqrt(variance) };
}

/** Coarse 4×4 luma grid — a cheap perceptual fingerprint for match cuts. */
export function imageGrid(img: HTMLImageElement): number[] {
  const canvas = makeCanvas(4, 4);
  if (!canvas) return [];
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  ctx.drawImage(img, 0, 0, 4, 4);
  const { data } = ctx.getImageData(0, 0, 4, 4);
  const out: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    out.push(0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!);
  }
  return out;
}

export function gridDistance(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return Number.POSITIVE_INFINITY;
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i]! - b[i]!) ** 2;
  return Math.sqrt(sum / a.length);
}

/* ── text helpers ─────────────────────────────────────────────────────── */

export function csvEscape(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: Array<Array<string | number>>): string {
  return rows.map((row) => row.map(csvEscape).join(",")).join("\r\n");
}

export function downloadText(text: string, filename: string, mime = "text/plain"): void {
  const blob = new Blob([text], { type: mime });
  downloadAny(blob, filename);
}

export function downloadAny(blob: Blob, filename: string): void {
  if (typeof document === "undefined") return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 20_000);
}
