/**
 * S801–S825 — shading effects built on the CPU renderer.
 *
 * All operators take real pixels or triangles produced by `render.ts` and
 * return measured buffers; none of them invent an image. Where a tool needs
 * data this build cannot have (an HDR map asset), the runner refuses instead of
 * pretending to load one.
 */
import type { Img } from "../vz-batch3/imaging";
import { blurImage, blend as blendImages, glow, tonemap } from "../vz-batch3/imaging";
import {
  cameraFrame,
  meanLuma,
  rasterize,
  raytrace,
  type ShadeScene,
  sunDirection,
} from "./render";

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

export function celQuantize(
  img: Img,
  palette: string[],
  bands: number,
): { out: Img; used: number } {
  const colors = palette.length
    ? palette.map((hex) => {
        const clean = hex.replace(/^#/, "");
        return [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2) || "80", 16) / 255) as [
          number,
          number,
          number,
        ];
      })
    : ([
        [0.1, 0.1, 0.14],
        [0.45, 0.45, 0.55],
        [0.8, 0.8, 0.9],
      ] as Array<[number, number, number]>);
  const out: Img = { w: img.w, h: img.h, data: new Float32Array(img.data) };
  const used = new Set<number>();
  for (let i = 0; i < out.data.length; i += 4) {
    const luma =
      0.2126 * (out.data[i] ?? 0) +
      0.7152 * (out.data[i + 1] ?? 0) +
      0.0722 * (out.data[i + 2] ?? 0);
    const band = Math.min(colors.length - 1, Math.floor(luma * bands) % colors.length);
    used.add(band);
    const color = colors[band]!;
    out.data[i] = color[0];
    out.data[i + 1] = color[1];
    out.data[i + 2] = color[2];
  }
  return { out, used: used.size };
}

export function downsample(img: Img, factor: number): Img {
  const w = Math.max(1, Math.floor(img.w / factor));
  const h = Math.max(1, Math.floor(img.h / factor));
  const out: Img = { w, h, data: new Float32Array(w * h * 4) };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const acc = [0, 0, 0, 0];
      for (let sy = 0; sy < factor; sy++) {
        for (let sx = 0; sx < factor; sx++) {
          const i = ((y * factor + sy) * img.w + (x * factor + sx)) * 4;
          for (let c = 0; c < 4; c++) acc[c] = (acc[c] ?? 0) + (img.data[i + c] ?? 0);
        }
      }
      const oi = (y * w + x) * 4;
      for (let c = 0; c < 4; c++) out.data[oi + c] = (acc[c] ?? 0) / (factor * factor);
    }
  }
  return out;
}

export function depthEdges(
  depth: Float32Array,
  w: number,
  h: number,
  tolerance: number,
): Uint8Array {
  const mask = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const index = y * w + x;
      const centre = depth[index] ?? Infinity;
      if (!Number.isFinite(centre)) continue;
      const neighbours = [
        depth[index - 1]!,
        depth[index + 1]!,
        depth[index - w]!,
        depth[index + w]!,
      ];
      if (
        neighbours.some((value) => !Number.isFinite(value) || Math.abs(value - centre) > tolerance)
      )
        mask[index] = 1;
    }
  }
  return mask;
}

export function thickenMask(mask: Uint8Array, w: number, h: number, thickness: number): Uint8Array {
  let current = new Uint8Array(mask);
  for (let step = 0; step < Math.max(0, Math.round(thickness)); step++) {
    const next = new Uint8Array(current);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const index = y * w + x;
        if (current[index]) continue;
        if (current[index - 1] || current[index + 1] || current[index - w] || current[index + w])
          next[index] = 1;
      }
    }
    current = next;
  }
  return current;
}

export function inkOverlay(
  img: Img,
  mask: Uint8Array,
  color: [number, number, number],
  density: number,
): { out: Img; inked: number } {
  const out: Img = { w: img.w, h: img.h, data: new Float32Array(img.data) };
  let inked = 0;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    inked += 1;
    const o = i * 4;
    const mix = clamp01(density);
    out.data[o] = (out.data[o] ?? 0) * (1 - mix) + color[0] * mix;
    out.data[o + 1] = (out.data[o + 1] ?? 0) * (1 - mix) + color[1] * mix;
    out.data[o + 2] = (out.data[o + 2] ?? 0) * (1 - mix) + color[2] * mix;
  }
  return { out, inked };
}

export function exposure(img: Img, stops: number): { out: Img; black: number; white: number } {
  const out = tonemap(img, Math.pow(2, stops));
  let black = 0;
  let white = 0;
  for (let i = 0; i < out.data.length; i += 4) {
    const luma =
      0.2126 * (out.data[i] ?? 0) +
      0.7152 * (out.data[i + 1] ?? 0) +
      0.0722 * (out.data[i + 2] ?? 0);
    if (luma < 0.02) black += 1;
    if (luma > 0.98) white += 1;
  }
  return { out, black, white };
}

export function vignette(img: Img, strength: number): { out: Img; corner: number; centre: number } {
  const out: Img = { w: img.w, h: img.h, data: new Float32Array(img.data) };
  const cx = img.w / 2;
  const cy = img.h / 2;
  const maxDistance = Math.hypot(cx, cy);
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const radius = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / maxDistance;
      const falloff = 1 - strength * radius * radius;
      const i = (y * img.w + x) * 4;
      out.data[i] = (out.data[i] ?? 0) * falloff;
      out.data[i + 1] = (out.data[i + 1] ?? 0) * falloff;
      out.data[i + 2] = (out.data[i + 2] ?? 0) * falloff;
    }
  }
  const lumaAt = (x: number, y: number) => {
    const i = (y * out.w + x) * 4;
    return (
      0.2126 * (out.data[i] ?? 0) +
      0.7152 * (out.data[i + 1] ?? 0) +
      0.0722 * (out.data[i + 2] ?? 0)
    );
  };
  return { out, corner: lumaAt(0, 0), centre: lumaAt(Math.floor(cx), Math.floor(cy)) };
}

/** Deterministic flare: rings and streaks placed along the sun-to-centre axis. */
export function lensFlare(
  img: Img,
  rotationDeg: number,
  intensity: number,
): { out: Img; energy: number } {
  const out: Img = { w: img.w, h: img.h, data: new Float32Array(img.data) };
  const angle = rotationDeg * (Math.PI / 180);
  const sx = Math.round(img.w * (0.5 + Math.cos(angle) * 0.34));
  const sy = Math.round(img.h * (0.42 - Math.sin(angle) * 0.2));
  const rings = [0.18, 0.32, 0.55, 0.78];
  let energy = 0;
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const dx = (x - sx) / img.w;
      const dy = (y - sy) / img.h;
      const r = Math.hypot(dx, dy);
      let add = Math.max(0, 1 - r * 6) * intensity;
      for (const ring of rings) {
        const distance = Math.abs(r - ring);
        if (distance < 0.012) add += intensity * 0.35 * (1 - distance / 0.012);
      }
      if (add <= 0) continue;
      energy += add;
      const i = (y * img.w + x) * 4;
      out.data[i] = Math.min(1, (out.data[i] ?? 0) + add * 0.9);
      out.data[i + 1] = Math.min(1, (out.data[i + 1] ?? 0) + add * 0.75);
      out.data[i + 2] = Math.min(1, (out.data[i + 2] ?? 0) + add * 0.5);
    }
  }
  return { out, energy };
}

const hash = (x: number, y: number, seed: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
};

const valueNoise = (x: number, y: number, seed: number) => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const a = hash(xi, yi, seed);
  const b = hash(xi + 1, yi, seed);
  const c = hash(xi, yi + 1, seed);
  const d = hash(xi + 1, yi + 1, seed);
  const u = smooth(xf);
  const v = smooth(yf);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
};

export const fbm = (x: number, y: number, seed: number, octaves = 4) => {
  let sum = 0;
  let amplitude = 1;
  let frequency = 1;
  let total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise(x * frequency, y * frequency, seed + i * 13) * amplitude;
    total += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return sum / total;
};

export function cloudDensity(
  w: number,
  h: number,
  density: number,
  seed: number,
): { field: Float32Array; coverage: number; max: number } {
  const field = new Float32Array(w * h);
  let covered = 0;
  let max = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const value = fbm((x / w) * 6, (y / h) * 4, seed);
      const threshold = 0.62 - clamp01(density) * 0.4;
      const shaped = clamp01((value - threshold) / 0.3);
      field[y * w + x] = shaped;
      if (shaped > 0.4) covered += 1;
      max = Math.max(max, shaped);
    }
  }
  return { field, coverage: covered / (w * h), max };
}

export function fireField(
  w: number,
  h: number,
  heat: number,
  sparks: number,
  seed: number,
): { field: Float32Array; hot: number } {
  const field = new Float32Array(w * h);
  let hot = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const height = 1 - y / h;
      const turbulence = fbm((x / w) * 8, (y / h) * 5 + heat * 0.1, seed);
      const value = clamp01(height * (0.35 + heat / 150) * (0.6 + turbulence));
      field[y * w + x] = value;
      if (value > 0.55) hot += 1;
    }
  }
  for (let s = 0; s < Math.min(400, sparks); s++) {
    const sx = Math.floor(hash(s, 3, seed) * w);
    const sy = Math.floor((1 - hash(s, 7, seed)) * h * 0.6);
    field[sy * w + sx] = Math.min(1.5, (field[sy * w + sx] ?? 0) + 0.6);
  }
  return { field, hot };
}

export function applyField(
  img: Img,
  field: Float32Array,
  palette: Array<[number, number, number]>,
): Img {
  const out: Img = { w: img.w, h: img.h, data: new Float32Array(img.data) };
  for (let i = 0; i < field.length; i++) {
    const value = clamp01(field[i] ?? 0);
    if (value <= 0.02) continue;
    const slot = Math.min(palette.length - 1, Math.floor(value * palette.length));
    const color = palette[slot]!;
    const o = i * 4;
    out.data[o] = (out.data[o] ?? 0) * (1 - value) + color[0] * value;
    out.data[o + 1] = (out.data[o + 1] ?? 0) * (1 - value) + color[1] * value;
    out.data[o + 2] = (out.data[o + 2] ?? 0) * (1 - value) + color[2] * value;
  }
  return out;
}

/** Renders the two object groups separately and composites them. */
export function layeredBlend(
  scene: ShadeScene,
  mode: string,
  opacity: number,
): { out: Img; layers: number } {
  const names = [...new Set(scene.tris.map((tri) => tri.object))];
  if (names.length < 2) return { out: rasterize(scene).img, layers: names.length };
  const first: ShadeScene = { ...scene, tris: scene.tris.filter((tri) => tri.object === names[0]) };
  const second: ShadeScene = {
    ...scene,
    tris: scene.tris.filter((tri) => tri.object !== names[0]),
  };
  const a = rasterize(first).img;
  const b = rasterize(second).img;
  const supported = [
    "normal",
    "add",
    "multiply",
    "screen",
    "overlay",
    "difference",
    "lighten",
    "darken",
  ];
  const chosen = (supported.includes(mode) ? mode : "normal") as Parameters<typeof blendImages>[2];
  return { out: blendImages(a, b, chosen, opacity), layers: names.length };
}

export function cropImg(img: Img, region: { x: number; y: number; w: number; h: number }): Img {
  const w = Math.max(1, Math.min(img.w, Math.round(region.w)));
  const h = Math.max(1, Math.min(img.h, Math.round(region.h)));
  const x0 = Math.max(0, Math.min(img.w - w, Math.round(region.x)));
  const y0 = Math.max(0, Math.min(img.h - h, Math.round(region.y)));
  const out: Img = { w, h, data: new Float32Array(w * h * 4) };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const src = ((y0 + y) * img.w + x0 + x) * 4;
      const dst = (y * w + x) * 4;
      for (let c = 0; c < 4; c++) out.data[dst + c] = img.data[src + c] ?? 0;
    }
  }
  return out;
}

export function aovChannels(scene: ShadeScene) {
  const { img, depth } = rasterize(scene, 64, 48);
  let normalSum = 0;
  for (const tri of scene.tris) normalSum += Math.abs(tri.normal.y);
  const depthValues = [...depth].filter((value) => Number.isFinite(value));
  return {
    img,
    ldepth: depthValues.length ? Math.min(...depthValues) : 0,
    hdepth: depthValues.length ? Math.max(...depthValues) : 0,
    normalMean: scene.tris.length ? normalSum / scene.tris.length : 0,
    albedo: meanLuma(img),
  };
}

export function lightField(
  scene: ShadeScene,
  aperture: number,
): { views: Img[]; parallax: number } {
  const views: Img[] = [];
  const grid = [-1, 1];
  for (const ax of grid) {
    for (const ay of grid) {
      const camera = cameraFrame(scene, 32, 24, { x: ax * aperture, y: ay * aperture });
      views.push(rasterize(scene, 32, 24, camera).img);
    }
  }
  let parallax = 0;
  for (let v = 1; v < views.length; v++) {
    const a = views[0]!;
    const b = views[v]!;
    let sum = 0;
    for (let i = 0; i < a.data.length; i += 4) {
      sum +=
        Math.abs((a.data[i] ?? 0) - (b.data[i] ?? 0)) +
        Math.abs((a.data[i + 1] ?? 0) - (b.data[i + 1] ?? 0));
    }
    parallax += sum / (a.w * a.h);
  }
  return { views, parallax: parallax / Math.max(1, views.length - 1) };
}

export function profileShading(scene: ShadeScene): {
  rasterMs: number;
  traceMs: number;
  pixels: number;
  rays: number;
} {
  const t0 = performance.now();
  const raster = rasterize(scene, 64, 48);
  const rasterMs = performance.now() - t0;
  const t1 = performance.now();
  const trace = raytrace(scene, 32, 24, 0);
  const traceMs = performance.now() - t1;
  void raster;
  return { rasterMs, traceMs, pixels: 64 * 48, rays: trace.rays };
}

export function atmosphereTint(
  img: Img,
  density: number,
  haze: number,
): { out: Img; attenuation: number } {
  const hazeColor = [0.62, 0.72, 0.86] as [number, number, number];
  const out = blurImage(img, 1);
  let attenuation = 0;
  for (let i = 0; i < out.data.length; i += 4) {
    const mix = 1 - Math.exp(-(density * 0.03 + haze * 0.004));
    attenuation += mix;
    out.data[i] = (out.data[i] ?? 0) * (1 - mix) + hazeColor[0] * mix;
    out.data[i + 1] = (out.data[i + 1] ?? 0) * (1 - mix) + hazeColor[1] * mix;
    out.data[i + 2] = (out.data[i + 2] ?? 0) * (1 - mix) + hazeColor[2] * mix;
  }
  return { out, attenuation: attenuation / Math.max(1, out.data.length / 4) };
}

export function glowPass(img: Img, threshold: number, intensity: number): Img {
  return glow(img, threshold, 3, intensity);
}

export const sunEnergy = (scene: ShadeScene) => {
  const sun = sunDirection(scene.render.hdr.rotation);
  return Math.max(0, sun.y) * scene.render.hdr.intensity;
};
