/**
 * S826–S850 — the shading viewport: one render path that applies the stage's
 * controls (FOV, resolution lock, HDR rotation/balance, fog, smoke, cel bands,
 * ink smoothing/texture, lens distortion, shutter) to real pixels.
 */
import type { AnimProject } from "../animation-studio/types";
import { defaultRenderState } from "../animation-studio/types";
import type { Img } from "../vz-batch3/imaging";
import { makeImage } from "../vz-batch3/imaging";
import {
  buildShadeScene,
  cameraFrame,
  meanLuma,
  rasterize,
  raytrace,
  sunDirection,
  type ShadeScene,
} from "./render";
import { cloudDensity, depthEdges, downsample, fbm, thickenMask } from "./effects";
import { applyRenderSettings } from "./post";
import { shadeOf, type ShadeSettings } from "./settings";

export interface ViewportResult {
  img: Img;
  depth: Float32Array;
  ink: Img;
  width: number;
  height: number;
  ms: number;
  hits: number;
  tris: number;
  rays: number;
  /** Render-state settings that visibly changed the frame (empty at defaults). */
  post: string[];
  /** Pixels the render-state post pass changed. */
  postChanged: number;
}

const hexRgb = (value: string): [number, number, number] => {
  const clean = value.replace(/^#/, "");
  if (/^[0-9a-f]{6}$/i.test(clean))
    return [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16) / 255) as [
      number,
      number,
      number,
    ];
  if (/^[0-9a-f]{3}$/i.test(clean))
    return [0, 1, 2].map((i) => parseInt(clean[i]! + clean[i]!, 16) / 255) as [
      number,
      number,
      number,
    ];
  return [0.8, 0.8, 0.8];
};

const fovToFocal = (fovDeg: number) =>
  12 / Math.tan((Math.max(5, Math.min(120, fovDeg)) * Math.PI) / 360);

const rotateObjects = (scene: ShadeScene, degrees: number): ShadeScene => {
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rotatePoint = (p: { x: number; y: number; z: number }) => ({
    x: p.x * cos - p.z * sin,
    y: p.y,
    z: p.x * sin + p.z * cos,
  });
  return {
    ...scene,
    tris: scene.tris.map((tri) => {
      const a = rotatePoint(tri.a);
      const b = rotatePoint(tri.b);
      const c = rotatePoint(tri.c);
      const normal = rotatePoint(tri.normal);
      return { ...tri, a, b, c, normal };
    }),
  };
};

const average = (images: Img[]): Img => {
  const first = images[0]!;
  const out: Img = { w: first.w, h: first.h, data: new Float32Array(first.data.length) };
  for (const image of images) {
    for (let i = 0; i < out.data.length; i++)
      out.data[i] = (out.data[i] ?? 0) + (image.data[i] ?? 0) / images.length;
  }
  return out;
};

const smoothMask = (mask: Uint8Array, w: number, h: number, radius: number): Uint8Array => {
  if (radius <= 0) return mask;
  let current = new Uint8Array(mask);
  for (let pass = 0; pass < radius; pass++) {
    const next = new Uint8Array(current);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const index = y * w + x;
        const neighbours =
          current[index - 1]! + current[index + 1]! + current[index - w]! + current[index + w]!;
        next[index] = current[index] ? 1 : neighbours >= 2 ? 1 : 0;
      }
    }
    current = next;
  }
  return current;
};

/** Filters the ray-traced or raster colour through the cel ramp. */
const applyCel = (img: Img, bands: number, highlight: [number, number, number]): Img => {
  const out: Img = { w: img.w, h: img.h, data: new Float32Array(img.data) };
  const steps = Math.max(2, Math.min(8, Math.round(bands)));
  for (let i = 0; i < out.data.length; i += 4) {
    const luma =
      0.2126 * (out.data[i] ?? 0) +
      0.7152 * (out.data[i + 1] ?? 0) +
      0.0722 * (out.data[i + 2] ?? 0);
    const band = Math.floor(luma * steps) / steps;
    const boost = band >= (steps - 1) / steps;
    for (let c = 0; c < 3; c++) {
      const base = (out.data[i + c] ?? 0) * (band / Math.max(1e-3, luma));
      out.data[i + c] = boost ? base * 0.4 + highlight[c]! * 0.6 : base;
    }
  }
  return out;
};

/** Environment lighting: gradients the HDR sky over surface normals rebuilt from
 *  the depth buffer, so rotating the environment visibly re-lights the scene. */
const applyEnvironment = (
  img: Img,
  depth: Float32Array,
  rotation: number,
  balance: number,
): Img => {
  if (balance <= 0) return img;
  const out: Img = { w: img.w, h: img.h, data: new Float32Array(img.data) };
  const k = balance / 100;
  const rot = (rotation * Math.PI) / 180;
  const sky: [number, number, number] = [0.52, 0.66, 0.9];
  const sunCol: [number, number, number] = [1.0, 0.86, 0.62];
  const d = (x: number, y: number) => {
    const value = depth[y * img.w + x];
    return value !== undefined && Number.isFinite(value) ? value : NaN;
  };
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const here = d(x, y);
      if (!Number.isFinite(here)) continue;
      const left = d(Math.max(0, x - 1), y);
      const right = d(Math.min(img.w - 1, x + 1), y);
      const up = d(x, Math.max(0, y - 1));
      const down = d(x, Math.min(img.h - 1, y + 1));
      const gx = Number.isFinite(left) && Number.isFinite(right) ? left - right : 0;
      const gy = Number.isFinite(up) && Number.isFinite(down) ? up - down : 0;
      const len = Math.hypot(gx, 0.06, gy) || 1;
      const nx = gx / len;
      const ny = Math.abs(0.06 / len);
      const nz = gy / len;
      const azimuth = Math.atan2(nx, nz) + rot;
      const glow = Math.pow(Math.max(0, Math.cos(azimuth)), 6);
      const skyUp = (0.5 + 0.5 * ny) * (0.65 + 0.35 * Math.cos(azimuth));
      const i = (y * img.w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const light = 1 + k * 0.55 * (sunCol[c]! * glow + sky[c]! * skyUp * 0.6);
        out.data[i + c] = (img.data[i + c] ?? 0) * light;
      }
    }
  }
  return out;
};

const applyDistortion = (img: Img, k: number, dispersion: number): Img => {
  if (Math.abs(k) < 1e-6 && Math.abs(dispersion) < 1e-6) return img;
  const out: Img = { w: img.w, h: img.h, data: new Float32Array(img.data.length) };
  const cx = img.w / 2;
  const cy = img.h / 2;
  const sample = (x: number, y: number, channel: number) => {
    const sx = Math.max(0, Math.min(img.w - 1, Math.round(x)));
    const sy = Math.max(0, Math.min(img.h - 1, Math.round(y)));
    return img.data[(sy * img.w + sx) * 4 + channel] ?? 0;
  };
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const nx = (x - cx) / cx;
      const ny = (y - cy) / cy;
      const r2 = nx * nx + ny * ny;
      const scale = 1 + k * r2;
      const spread = dispersion / Math.max(1, cx);
      const o = (y * img.w + x) * 4;
      out.data[o] = sample(
        cx + nx * scale * cx * (1 + spread),
        cy + ny * scale * cy * (1 + spread),
        0,
      );
      out.data[o + 1] = sample(cx + nx * scale * cx, cy + ny * scale * cy, 1);
      out.data[o + 2] = sample(
        cx + nx * scale * cx * (1 - spread),
        cy + ny * scale * cy * (1 - spread),
        2,
      );
      out.data[o + 3] = 1;
    }
  }
  return out;
};

const applyVolumetrics = (
  img: Img,
  depth: Float32Array,
  fogDensity: number,
  smokeDensity: number,
): Img => {
  if (fogDensity <= 0 && smokeDensity <= 0) return img;
  const out: Img = { w: img.w, h: img.h, data: new Float32Array(img.data) };
  const fogColor = [0.66, 0.74, 0.86] as [number, number, number];
  const smokeColor = [0.22, 0.2, 0.22] as [number, number, number];
  const finite = [...depth].filter((value) => Number.isFinite(value));
  const maxDepth = finite.length ? Math.max(...finite) : 1;
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const index = y * img.w + x;
      const raw = depth[index];
      const d = Number.isFinite(raw ?? Infinity) ? (raw as number) : maxDepth;
      const o = index * 4;
      if (fogDensity > 0) {
        const t = 1 - Math.exp(-fogDensity * 0.02 * (Number.isFinite(d) ? d : maxDepth));
        for (let c = 0; c < 3; c++)
          out.data[o + c] = (out.data[o + c] ?? 0) * (1 - t) + fogColor[c]! * t;
      }
      if (smokeDensity > 0) {
        const density = Math.min(
          0.85,
          fbm(x * 0.11, y * 0.09 + d * 0.4, 7) * (0.35 + smokeDensity / 60),
        );
        for (let c = 0; c < 3; c++)
          out.data[o + c] = (out.data[o + c] ?? 0) * (1 - density) + smokeColor[c]! * density;
      }
    }
  }
  return out;
};

const applyInk = (
  img: Img,
  depth: Float32Array,
  settings: ShadeSettings,
  scene: ShadeScene,
): { img: Img; ink: Img; mask: Uint8Array } => {
  const w = img.w;
  const h = img.h;
  const base = depthEdges(depth, w, h, Math.max(0.04, scene.radius * 0.05));
  // Anti-aliasing and density are deltas from the render-state defaults (50/50),
  // so an untouched project draws exactly the ink it drew before.
  const aa = Math.max(0, Math.round((scene.render.ink.aa - 50) / 25));
  // Density thickens the line mask: extra ink where more density is requested.
  const densitySteps = Math.max(0, Math.round((scene.render.ink.density - 50) / 10));
  const outline = scene.render.ink.outline ? 1 : 0;
  const smoothed = smoothMask(base, w, h, settings.inkSmooth + aa);
  const thicker = thickenMask(
    smoothed,
    w,
    h,
    Math.max(0, scene.render.ink.thickness - 1) + densitySteps,
  );
  const inkRgb = hexRgb(scene.render.ink.color);
  const inkImg = makeImage(w, h, () => [1, 1, 1, 1]);
  const out: Img = { w, h, data: new Float32Array(img.data) };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const index = y * w + x;
      const value = thicker[index] ? 1 : 0;
      const texture = settings.inkTexture > 0 ? fbm(x * 0.45, y * 0.14, 3) : 0;
      const coverage =
        settings.inkTexture > 0 ? (texture < settings.inkTexture / 100 ? 0.55 : 1) : 1;
      const inkLevel = 1 - value * coverage;
      inkImg.data[index * 4] = inkLevel;
      inkImg.data[index * 4 + 1] = inkLevel * (0.4 + inkRgb[1] * 0.6);
      inkImg.data[index * 4 + 2] = inkLevel * (0.4 + inkRgb[2] * 0.6);
      inkImg.data[index * 4 + 3] = 1;
      if (!value) continue;
      const o = index * 4;
      const mix = Math.min(1, scene.render.ink.opacity / 100) * coverage * outline;
      for (let c = 0; c < 3; c++)
        out.data[o + c] = (out.data[o + c] ?? 0) * (1 - mix) + inkRgb[c]! * mix;
    }
  }
  return { img: out, ink: inkImg, mask: thicker };
};

export function renderViewport(
  project: AnimProject,
  settingsOverride?: ShadeSettings,
): ViewportResult {
  const settings =
    settingsOverride ??
    shadeOf(project as unknown as { shade?: Partial<ShadeSettings> | undefined });
  const started = performance.now();
  // The post pass reads the stored render state, not the camera overrides below.
  const storedState = project.render ?? defaultRenderState();
  const renderCopy = project.render
    ? {
        ...project.render,
        hdr: { ...project.render.hdr },
        lens: { ...project.render.lens },
        ink: { ...project.render.ink },
        cel: { ...project.render.cel },
      }
    : project.render;
  const scene = buildShadeScene({ ...project, render: renderCopy } as AnimProject);
  scene.render.lens.focal = fovToFocal(settings.fov);
  // A stored HDR rotation wins over the shading-workspace rotation; 0 is neutral.
  const hdrRotation =
    storedState.hdr.rotation !== 0 ? storedState.hdr.rotation : settings.hdrRotation;
  scene.render.hdr.rotation = hdrRotation;
  const aspect = 9 / 16;
  const width = Math.max(48, Math.min(320, Math.round(settings.resolution)));
  const height = Math.max(32, Math.round(width * aspect));
  const frame = 1 / Math.max(1, project.meta?.fps ?? 24);
  const shutterFraction = Math.max(0, Math.min(1, settings.shutter / 360));
  const samples =
    shutterFraction > 0 && settings.spin !== 0
      ? Math.max(1, Math.min(6, Math.round(settings.shutter / 60)))
      : 1;
  const images: Img[] = [];
  let depth: Float32Array = new Float32Array(width * height).fill(Infinity);
  let hits = 0;
  let rays = 0;
  for (let s = 0; s < samples; s++) {
    const t = samples === 1 ? 0 : (s / (samples - 1)) * shutterFraction * frame;
    const animated = settings.spin !== 0 ? rotateObjects(scene, settings.spin * t) : scene;
    if (settings.bounces > 0) {
      const trace = raytrace(animated, width, height, settings.bounces);
      images.push(trace.img);
      hits += trace.hits;
      rays += trace.rays;
    } else {
      const raster = rasterize(animated, width, height, cameraFrame(animated, width, height));
      images.push(raster.img);
      if (s === 0) depth = raster.depth;
      hits += raster.hit;
    }
  }
  let img = images.length > 1 ? average(images) : images[0]!;
  img = applyEnvironment(img, depth, hdrRotation, settings.hdrBalance);
  if (settings.skinStrength > 0 && scene.objects.length) {
    const tint = hexRgb(settings.skinColor);
    const tintLuma = Math.max(0.15, 0.2126 * tint[0] + 0.7152 * tint[1] + 0.0722 * tint[2]);
    const tintN: [number, number, number] = [
      tint[0] / tintLuma,
      tint[1] / tintLuma,
      tint[2] / tintLuma,
    ];
    const strength =
      Math.min(1, settings.skinStrength / 100) * Math.min(1, settings.scatterRadius / 60);
    const gain = 1 + 0.55 * strength;
    const skin = { w: img.w, h: img.h, data: new Float32Array(img.data) };
    for (let i = 0; i < skin.data.length; i += 4) {
      const luma =
        0.2126 * (skin.data[i] ?? 0) +
        0.7152 * (skin.data[i + 1] ?? 0) +
        0.0722 * (skin.data[i + 2] ?? 0);
      if (luma <= 0.02) continue;
      for (let c = 0; c < 3; c++) {
        const base = skin.data[i + c] ?? 0;
        skin.data[i + c] = (base * (1 - strength) + base * tintN[c]! * strength) * gain;
      }
    }
    img = skin;
  }
  img = applyVolumetrics(img, depth, settings.fogDensity, settings.smokeDensity);
  if (settings.celBands >= 2) img = applyCel(img, settings.celBands, hexRgb(settings.celHighlight));
  const ink = applyInk(img, depth, settings, scene);
  img = applyDistortion(ink.img, settings.distortion / 100, settings.dispersion);
  const post = applyRenderSettings(img, depth, storedState);
  img = post.img;
  return {
    img,
    depth,
    ink: ink.ink,
    width: img.w,
    height: img.h,
    ms: performance.now() - started,
    hits,
    tris: scene.tris.length,
    rays,
    post: post.terms,
    postChanged: post.changed,
  };
}

/** Sub-aperture offsets used by the wavefront renderer and light-field tools. */
export function wavefrontRender(project: AnimProject): {
  primary: Img;
  shaded: Img;
  passes: Array<{ name: string; ms: number }>;
} {
  const renderCopy = project.render
    ? {
        ...project.render,
        hdr: { ...project.render.hdr },
        lens: { ...project.render.lens },
        ink: { ...project.render.ink },
        cel: { ...project.render.cel },
      }
    : project.render;
  const scene = buildShadeScene({ ...project, render: renderCopy } as AnimProject);
  const width = 64;
  const height = 48;
  const settings = shadeOf(project as unknown as { shade?: Partial<ShadeSettings> | undefined });
  const t0 = performance.now();
  const primary = rasterize(scene, width, height, cameraFrame(scene, width, height)).img;
  const t1 = performance.now();
  const light = settings.hdrBalance / 100;
  const shaded: Img = { w: width, h: height, data: new Float32Array(primary.data) };
  for (let i = 0; i < shaded.data.length; i += 4) {
    for (let c = 0; c < 3; c++) shaded.data[i + c] = (shaded.data[i + c] ?? 0) * (0.6 + light);
  }
  const t2 = performance.now();
  return {
    primary,
    shaded,
    passes: [
      { name: "geometry", ms: t1 - t0 },
      { name: "shading", ms: t2 - t1 },
    ],
  };
}

export { downsample, cloudDensity, meanLuma };
