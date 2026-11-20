/**
 * S388, S398, S408, S418, S428 — multi-pass channel/layer export.
 *
 * The CPU viewport renders one beauty frame. This module keeps the other
 * buffers that frame already needs and writes each selected one out as a real
 * PNG file:
 *
 *  - layers: `geometry` (raster only, no ink or render-state pass), `ink` (the
 *    line pass on white) and `composite` (the finished frame).
 *  - AOVs: `depth` (normalised z-buffer), `normal` (reconstructed from the
 *    depth buffer), `alpha` (geometry matte) and `luma`.
 *  - passes: `color`/`beauty` (composite), `depth`, `normal`, `ink`.
 *
 * The channel names are the ones a row stores in `render.aovs`, `render.passes`
 * and `render.layers`; names this build cannot produce are reported as skipped
 * instead of being silently dropped. There is no deep or EXR export, and no
 * GPU path, so the note stays explicit about PNG-only, 8-bit output.
 */
import type { AnimProject, AnimRenderState } from "../animation-studio/types";
import { defaultRenderState } from "../animation-studio/types";
import type { Img } from "../vz-batch3/imaging";
import { buildShadeScene, cameraFrame, rasterize } from "./render";
import { encodePng, toBase64 } from "./png";
import { renderViewport } from "./viewport";

export type ChannelGroup = "layer" | "aov" | "pass";

export interface ChannelBuffer {
  name: string;
  group: ChannelGroup;
  img: Img;
  mode: "rgba" | "gray";
}

export const LAYER_CHANNELS = ["geometry", "ink", "composite"] as const;
export const AOV_CHANNELS = ["depth", "normal", "alpha", "luma"] as const;
export const PASS_CHANNELS = ["color", "beauty", "depth", "normal", "ink"] as const;

/** Stored names that mean a buffer this build writes. */
const ALIASES: Record<string, string> = {
  color: "composite",
  beauty: "composite",
  main: "geometry",
};

const buffer = (w: number, h: number): Img => ({ w, h, data: new Float32Array(w * h * 4) });

const gray = (w: number, h: number, value: (index: number) => number): Img => {
  const out = buffer(w, h);
  for (let index = 0; index < w * h; index++) {
    const level = Math.max(0, Math.min(1, value(index)));
    out.data[index * 4] = level;
    out.data[index * 4 + 1] = level;
    out.data[index * 4 + 2] = level;
    out.data[index * 4 + 3] = 1;
  }
  return out;
};

/** Renders the buffers once. Returns null when the preview hit no geometry. */
export function renderChannels(project: AnimProject): Record<string, ChannelBuffer> | null {
  const view = renderViewport(project);
  if (view.hits <= 0) return null;
  const w = view.width;
  const h = view.height;

  const scene = buildShadeScene(project);
  const geometry = rasterize(scene, w, h, cameraFrame(scene, w, h)).img;

  const finite: number[] = [];
  for (let i = 0; i < view.depth.length; i++) {
    const d = view.depth[i]!;
    if (Number.isFinite(d)) finite.push(d);
  }
  const near = finite.length ? Math.min(...finite) : 0;
  const far = finite.length ? Math.max(...finite) : 1;
  const span = Math.max(1e-6, far - near);
  const depthAt = (index: number) => {
    const d = view.depth[index];
    return Number.isFinite(d) ? (d as number) : Number.POSITIVE_INFINITY;
  };
  const normalised = (index: number) => {
    const d = depthAt(index);
    return Number.isFinite(d) ? 1 - (d - near) / span : 0;
  };

  const depth = gray(w, h, normalised);
  const alpha = gray(w, h, (index) => (Number.isFinite(depthAt(index)) ? 1 : 0));
  const luma = gray(w, h, (index) => {
    const i = index * 4;
    return (
      0.2126 * (view.img.data[i] ?? 0) +
      0.7152 * (view.img.data[i + 1] ?? 0) +
      0.0722 * (view.img.data[i + 2] ?? 0)
    );
  });

  /* Normals from the depth buffer: the same finite differences the environment
   * pass uses, encoded into 0..1. Background pixels get a flat forward normal. */
  const normal = buffer(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const index = y * w + x;
      const i = index * 4;
      if (!Number.isFinite(depthAt(index))) {
        normal.data[i] = 0.5;
        normal.data[i + 1] = 0.5;
        normal.data[i + 2] = 1;
        normal.data[i + 3] = 1;
        continue;
      }
      const left = depthAt(Math.max(0, x - 1));
      const right = depthAt(Math.min(w - 1, x + 1));
      const up = depthAt(Math.max(0, y - 1) * w + x);
      const down = depthAt(Math.min(h - 1, y + 1) * w + x);
      const gx = Number.isFinite(left) && Number.isFinite(right) ? left - right : 0;
      const gy = Number.isFinite(up) && Number.isFinite(down) ? up - down : 0;
      const length = Math.hypot(gx, 0.06, gy) || 1;
      normal.data[i] = (gx / length) * 0.5 + 0.5;
      normal.data[i + 1] = (gy / length) * 0.5 + 0.5;
      normal.data[i + 2] = (0.06 / length) * 0.5 + 0.5;
      normal.data[i + 3] = 1;
    }
  }

  return {
    geometry: { name: "geometry", group: "layer", img: geometry, mode: "rgba" },
    ink: { name: "ink", group: "layer", img: view.ink, mode: "rgba" },
    composite: { name: "composite", group: "layer", img: view.img, mode: "rgba" },
    depth: { name: "depth", group: "aov", img: depth, mode: "gray" },
    normal: { name: "normal", group: "aov", img: normal, mode: "rgba" },
    alpha: { name: "alpha", group: "aov", img: alpha, mode: "gray" },
    luma: { name: "luma", group: "aov", img: luma, mode: "gray" },
  };
}

export interface ExportFile {
  name: string;
  mime: string;
  /** `data:image/png;base64,…` — download-ready in the browser. */
  body: string;
  bytes: number;
  channel: string;
  group: ChannelGroup;
  width: number;
  height: number;
}

export interface ChannelExport {
  files: ExportFile[];
  /** Buffers actually written, in render order. */
  exported: string[];
  /** Requested names this build does not render. */
  skipped: string[];
  bytes: number;
  width: number;
  height: number;
}

const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "project";

const resolve = (names: string[]): string[] => {
  const out: string[] = [];
  for (const raw of names) {
    const key = raw.trim().toLowerCase();
    const name = ALIASES[key] ?? key;
    if (!out.includes(name)) out.push(name);
  }
  return out;
};

/**
 * Writes every channel selected by the stored render state. Returns null when
 * the preview has no geometry, so a row can refuse instead of exporting an
 * empty frame.
 */
export function exportChannels(project: AnimProject): ChannelExport | null {
  const state: AnimRenderState = project.render ?? defaultRenderState();
  const rendered = renderChannels(project);
  if (!rendered) return null;

  const groups: Array<[ChannelGroup, string[]]> = [
    ["layer", state.layers],
    ["aov", state.aovs],
    ["pass", state.passes],
  ];
  const supported = new Set([
    ...LAYER_CHANNELS,
    ...AOV_CHANNELS,
    ...PASS_CHANNELS.map((name) => ALIASES[name] ?? name),
  ]);
  const files: ExportFile[] = [];
  const exported: string[] = [];
  const skipped: string[] = [];
  const seen = new Set<string>();

  for (const [group, names] of groups) {
    for (const name of resolve(names)) {
      if (!supported.has(name) || !rendered[name]) {
        if (!skipped.includes(name)) skipped.push(name);
        continue;
      }
      if (seen.has(name)) continue;
      seen.add(name);
      const bufferValue = rendered[name]!;
      const bytes = encodePng(bufferValue.img, bufferValue.mode);
      files.push({
        name: `${slug(project.meta.name)}-${group}-${name}.png`,
        mime: "image/png",
        body: `data:image/png;base64,${toBase64(bytes)}`,
        bytes: bytes.length,
        channel: name,
        group,
        width: bufferValue.img.w,
        height: bufferValue.img.h,
      });
      exported.push(name);
    }
  }

  const first = files[0]!;
  return {
    files,
    exported,
    skipped,
    bytes: files.reduce((n, file) => n + file.bytes, 0),
    width: first.width,
    height: first.height,
  };
}
