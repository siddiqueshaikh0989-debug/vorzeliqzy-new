/**
 * S382–S444 — the stored render state as a post pass over the CPU viewport.
 *
 * `renderViewport` has always read the shading workspace settings; this pass
 * makes the project's own `AnimRenderState` visible in the same preview:
 * focal length, exposure, HDR tint, cel highlight/shadow/palette, subsurface
 * scatter, fog density/haze/clouds, depth of field, the shader list, lens flare
 * and aberration, and the viewport quality lock.
 *
 * Every term is a delta from `defaultRenderState()` and returns `null` when the
 * stored value equals its default, so a project that never touched these
 * settings still renders exactly the pixels it rendered before.
 *
 * Honest scope: these are CPU post operations on the preview frame. There is no
 * GPU tracer, spectral lens model or physically based HDR pipeline behind them.
 */
import type { AnimRenderState } from "../animation-studio/types";
import { defaultRenderState } from "../animation-studio/types";
import type { Img } from "../vz-batch3/imaging";
import { fbm } from "./effects";

const DEFAULTS = defaultRenderState();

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
  return [1, 1, 1];
};

const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value);
const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const same = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const copyOf = (img: Img): Img => ({ w: img.w, h: img.h, data: new Float32Array(img.data) });

const sample = (img: Img, x: number, y: number, channel: number): number => {
  const sx = Math.max(0, Math.min(img.w - 1, Math.round(x)));
  const sy = Math.max(0, Math.min(img.h - 1, Math.round(y)));
  return img.data[(sy * img.w + sx) * 4 + channel] ?? 0;
};

/** Focal length changes framing: 35 mm is neutral, longer lenses crop in. */
const focalZoom = (img: Img, focal: number): Img | null => {
  if (same(focal, DEFAULTS.lens.focal)) return null;
  const scale = DEFAULTS.lens.focal / Math.max(1, focal);
  const cx = img.w / 2;
  const cy = img.h / 2;
  const out = copyOf(img);
  for (let y = 0; y < img.h; y += 1) {
    for (let x = 0; x < img.w; x += 1) {
      const sx = cx + (x - cx) * scale;
      const sy = cy + (y - cy) * scale;
      const o = (y * img.w + x) * 4;
      for (let c = 0; c < 3; c += 1) out.data[o + c] = sample(img, sx, sy, c);
      out.data[o + 3] = 1;
    }
  }
  return out;
};

/** Exposure in stops, 0 EV neutral. */
const toneStop = (img: Img, stops: number): Img | null => {
  if (same(stops, DEFAULTS.hdr.exposure)) return null;
  const gain = Math.pow(2, stops);
  const out = copyOf(img);
  for (let i = 0; i < out.data.length; i += 4)
    for (let c = 0; c < 3; c += 1) out.data[i + c] = clamp01((out.data[i + c] ?? 0) * gain);
  return out;
};

/** HDR intensity: an ambient lift over the frame, 60 is neutral. */
const intensityShift = (img: Img, intensity: number): Img | null => {
  if (same(intensity, DEFAULTS.hdr.intensity)) return null;
  const weight = (intensity - DEFAULTS.hdr.intensity) / DEFAULTS.hdr.intensity;
  const out = copyOf(img);
  for (let i = 0; i < out.data.length; i += 4)
    for (let c = 0; c < 3; c += 1)
      out.data[i + c] = clamp01((out.data[i + c] ?? 0) * (1 + weight * 0.25));
  return out;
};

/** HDR tint: #ffffff is neutral, other tints scale the channels. */
const tintShift = (img: Img, tint: string): Img | null => {
  const rgb = hexRgb(tint);
  const weight = 1 - Math.min(rgb[0], rgb[1], rgb[2]);
  if (weight <= 1e-6) return null;
  const peak = Math.max(rgb[0], rgb[1], rgb[2]) || 1;
  const out = copyOf(img);
  for (let i = 0; i < out.data.length; i += 4)
    for (let c = 0; c < 3; c += 1)
      out.data[i + c] = clamp01((out.data[i + c] ?? 0) * (1 + weight * 0.6 * (rgb[c]! / peak - 1)));
  return out;
};

/** Cel highlight/shadow levels, 50/50 neutral. */
const celBands = (img: Img, highlight: number, shadow: number): Img | null => {
  const dh = (highlight - DEFAULTS.cel.highlight) / 100;
  const ds = (shadow - DEFAULTS.cel.shadow) / 100;
  if (same(dh, 0) && same(ds, 0)) return null;
  const out = copyOf(img);
  for (let i = 0; i < out.data.length; i += 4) {
    const l = lum(out.data[i] ?? 0, out.data[i + 1] ?? 0, out.data[i + 2] ?? 0);
    const gain =
      1 + dh * 0.8 * Math.max(0, (l - 0.65) / 0.35) + ds * 0.8 * Math.max(0, (0.35 - l) / 0.35);
    for (let c = 0; c < 3; c += 1) out.data[i + c] = clamp01((out.data[i + c] ?? 0) * gain);
  }
  return out;
};

/** Cel palette: remaps each pixel to the nearest stored palette entry by luma. */
const paletteBands = (img: Img, palette: string[]): Img | null => {
  const base = DEFAULTS.cel.palette;
  if (palette.length === base.length && palette.every((value, i) => value === base[i])) return null;
  const entries = palette.slice(0, 8).map((value) => {
    const rgb = hexRgb(value);
    return { rgb, luma: lum(rgb[0], rgb[1], rgb[2]) };
  });
  if (entries.length < 2) return null;
  const out = copyOf(img);
  for (let i = 0; i < out.data.length; i += 4) {
    const l = lum(out.data[i] ?? 0, out.data[i + 1] ?? 0, out.data[i + 2] ?? 0);
    let pick = entries[0]!;
    for (const entry of entries)
      if (Math.abs(entry.luma - l) < Math.abs(pick.luma - l)) pick = entry;
    for (let c = 0; c < 3; c += 1) out.data[i + c] = pick.rgb[c]!;
  }
  return out;
};

/** Subsurface scatter: strength/depth/tint expressed against the defaults. */
const scatterShift = (img: Img, sss: AnimRenderState["sss"]): Img | null => {
  const ds = (sss.strength - DEFAULTS.sss.strength) / 100;
  const dd = (sss.depth - DEFAULTS.sss.depth) / 100;
  const tint = hexRgb(sss.tint);
  const base = hexRgb(DEFAULTS.sss.tint);
  const tintDelta =
    (Math.abs(tint[0] - base[0]) + Math.abs(tint[1] - base[1]) + Math.abs(tint[2] - base[2])) / 3;
  if (same(ds, 0) && same(dd, 0) && tintDelta < 1e-6) return null;
  const peak = Math.max(tint[0], tint[1], tint[2]) || 1;
  const gain = 1 + ds * 0.6 + dd * 0.35;
  const out = copyOf(img);
  for (let i = 0; i < out.data.length; i += 4) {
    const l = lum(out.data[i] ?? 0, out.data[i + 1] ?? 0, out.data[i + 2] ?? 0);
    if (l <= 0.02) continue;
    for (let c = 0; c < 3; c += 1) {
      const value = (out.data[i + c] ?? 0) * gain;
      out.data[i + c] = clamp01(
        value * (1 - tintDelta * 0.6) + ((value * tint[c]!) / peak) * tintDelta * 0.6,
      );
    }
  }
  return out;
};

/** Fog density/haze/clouds over the depth buffer, defaults 20/10/20. */
const volumeShift = (img: Img, depth: Float32Array, fog: AnimRenderState["fog"]): Img | null => {
  const fd = Math.max(0, (fog.density - DEFAULTS.fog.density) / 100);
  const hz = Math.max(0, (fog.haze - DEFAULTS.fog.haze) / 100);
  const cd = Math.max(0, (fog.clouds - DEFAULTS.fog.clouds) / 100);
  if (fd <= 1e-6 && hz <= 1e-6 && cd <= 1e-6) return null;
  const finite = [...depth].filter((value) => Number.isFinite(value));
  const maxDepth = finite.length ? Math.max(...finite) : 1;
  const out = copyOf(img);
  for (let y = 0; y < img.h; y += 1) {
    for (let x = 0; x < img.w; x += 1) {
      const raw = depth[y * img.w + x];
      const d = Number.isFinite(raw ?? Infinity) ? (raw as number) : maxDepth;
      const nd = clamp01(d / Math.max(1e-6, maxDepth));
      const t = fd > 0 ? 1 - Math.exp(-fd * 3 * nd) : 0;
      const haze = hz * 0.7 * nd;
      const cloud =
        cd > 0 && y < img.h * 0.5
          ? clamp01((fbm(x * 0.05, y * 0.045, 17) - 0.45) * 2) * cd * 0.8
          : 0;
      const o = (y * img.w + x) * 4;
      for (let c = 0; c < 3; c += 1) {
        const base = out.data[o + c] ?? 0;
        const fogged = base * (1 - t) + [0.72, 0.78, 0.9][c]! * t;
        const hazed = fogged * (1 - haze) + [0.55, 0.68, 0.92][c]! * haze;
        out.data[o + c] = clamp01(hazed * (1 - cloud) + [0.93, 0.94, 0.98][c]! * cloud);
      }
    }
  }
  return out;
};

/** Depth of field: blur weighted by the pixel's distance from the focus plane. */
const depthBlur = (img: Img, depth: Float32Array, dof: AnimRenderState["dof"]): Img | null => {
  const focusPlane = clamp01(0.5 + (dof.focus - DEFAULTS.dof.focus) / 100);
  const strength = Math.min(
    1,
    Math.max(0, (dof.bokeh - DEFAULTS.dof.bokeh) / 100) * 2 +
      (Math.abs(dof.focus - DEFAULTS.dof.focus) / 100) * 2,
  );
  if (strength <= 1e-6) return null;
  const finite = [...depth].filter((value) => Number.isFinite(value));
  const maxDepth = finite.length ? Math.max(...finite) : 1;
  const out = copyOf(img);
  for (let y = 0; y < img.h; y += 1) {
    for (let x = 0; x < img.w; x += 1) {
      const raw = depth[y * img.w + x];
      const d = Number.isFinite(raw ?? Infinity) ? (raw as number) : maxDepth;
      const weight =
        Math.min(1, Math.abs(clamp01(d / Math.max(1e-6, maxDepth)) - focusPlane) * 2) * strength;
      if (weight <= 0.01) continue;
      const o = (y * img.w + x) * 4;
      for (let c = 0; c < 3; c += 1) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy += 1)
          for (let dx = -1; dx <= 1; dx += 1) sum += sample(img, x + dx, y + dy, c);
        out.data[o + c] = clamp01((img.data[o + c] ?? 0) * (1 - weight) + (sum / 9) * weight);
      }
    }
  }
  return out;
};

/** Extra shader nodes beyond the default program lift shaded edges. */
const shaderRim = (img: Img, shaders: string[]): Img | null => {
  const extra = shaders.filter((name) => !DEFAULTS.shaders.includes(name));
  if (!extra.length) return null;
  const weight = Math.min(0.5, extra.length * 0.15);
  const out = copyOf(img);
  for (let i = 0; i < out.data.length; i += 4) {
    const l = lum(out.data[i] ?? 0, out.data[i + 1] ?? 0, out.data[i + 2] ?? 0);
    const gain = 1 + weight * 0.3 * (1 - l);
    for (let c = 0; c < 3; c += 1) out.data[i + c] = clamp01((out.data[i + c] ?? 0) * gain);
  }
  return out;
};

/** Lens flare halo, 0 neutral. */
const lensFlare = (img: Img, flare: number): Img | null => {
  if (flare <= 0) return null;
  const f = Math.min(1, flare / 100);
  const cx = img.w / 2;
  const cy = img.h / 2;
  const out = copyOf(img);
  const warm = [1, 0.88, 0.7];
  for (let y = 0; y < img.h; y += 1) {
    for (let x = 0; x < img.w; x += 1) {
      const r = Math.hypot((x - cx) / cx, (y - cy) / cy);
      const halo = Math.max(0, 1 - r) ** 2 * f * 0.35;
      if (halo <= 1e-6) continue;
      const o = (y * img.w + x) * 4;
      for (let c = 0; c < 3; c += 1)
        out.data[o + c] = clamp01((out.data[o + c] ?? 0) + warm[c]! * halo);
    }
  }
  return out;
};

/** Chromatic aberration: red and blue sample slightly wider than green. */
const chromatic = (img: Img, aberration: number): Img | null => {
  if (aberration <= 0) return null;
  const spread = Math.min(1, aberration / 100) * 0.06;
  const cx = img.w / 2;
  const cy = img.h / 2;
  const out = copyOf(img);
  for (let y = 0; y < img.h; y += 1) {
    for (let x = 0; x < img.w; x += 1) {
      const o = (y * img.w + x) * 4;
      out.data[o] = sample(img, cx + (x - cx) * (1 + spread), cy + (y - cy) * (1 + spread), 0);
      out.data[o + 1] = img.data[o + 1] ?? 0;
      out.data[o + 2] = sample(img, cx + (x - cx) * (1 - spread), cy + (y - cy) * (1 - spread), 2);
      out.data[o + 3] = 1;
    }
  }
  return out;
};

/** Viewport quality lock: below 80% renders blocky, above softens. */
const qualityStep = (img: Img, quality: number): Img | null => {
  const ratio = quality / DEFAULTS.quality;
  if (same(ratio, 1)) return null;
  const out = copyOf(img);
  if (ratio < 1) {
    const block = Math.max(2, Math.round(1 / Math.max(0.05, ratio)));
    for (let y = 0; y < img.h; y += block) {
      for (let x = 0; x < img.w; x += block) {
        for (let c = 0; c < 3; c += 1) {
          let sum = 0;
          let count = 0;
          for (let dy = 0; dy < block && y + dy < img.h; dy += 1)
            for (let dx = 0; dx < block && x + dx < img.w; dx += 1) {
              sum += img.data[((y + dy) * img.w + x + dx) * 4 + c] ?? 0;
              count += 1;
            }
          const value = count ? sum / count : 0;
          for (let dy = 0; dy < block && y + dy < img.h; dy += 1)
            for (let dx = 0; dx < block && x + dx < img.w; dx += 1)
              out.data[((y + dy) * img.w + x + dx) * 4 + c] = value;
        }
      }
    }
    return out;
  }
  const weight = Math.min(0.5, ratio - 1);
  for (let y = 0; y < img.h; y += 1) {
    for (let x = 0; x < img.w; x += 1) {
      const o = (y * img.w + x) * 4;
      for (let c = 0; c < 3; c += 1) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy += 1)
          for (let dx = -1; dx <= 1; dx += 1) sum += sample(img, x + dx, y + dy, c);
        out.data[o + c] = clamp01((img.data[o + c] ?? 0) * (1 - weight) + (sum / 9) * weight);
      }
    }
  }
  return out;
};

export interface RenderPostResult {
  img: Img;
  /** Pixels whose colour the pass changed from the incoming frame. */
  changed: number;
  /** Names of the settings that had a visible effect this frame. */
  terms: string[];
}

/** Applies the stored render state over a rendered frame. */
export function applyRenderSettings(
  img: Img,
  depth: Float32Array,
  state: AnimRenderState,
): RenderPostResult {
  const terms: string[] = [];
  let out = img;
  const step = (name: string, next: Img | null) => {
    if (!next) return;
    out = next;
    terms.push(name);
  };
  step("focal", focalZoom(out, state.lens.focal));
  step("exposure", toneStop(out, state.hdr.exposure));
  step("intensity", intensityShift(out, state.hdr.intensity));
  step("tint", tintShift(out, state.hdr.tint));
  step("cel", celBands(out, state.cel.highlight, state.cel.shadow));
  step("palette", paletteBands(out, state.cel.palette));
  step("subsurface", scatterShift(out, state.sss));
  step("volumetrics", volumeShift(out, depth, state.fog));
  step("dof", depthBlur(out, depth, state.dof));
  step("shaders", shaderRim(out, state.shaders));
  step("flare", lensFlare(out, state.lens.flare));
  step("aberration", chromatic(out, state.lens.aberration));
  step("quality", qualityStep(out, state.quality));
  let changed = 0;
  for (let i = 0; i < img.data.length; i += 4)
    if (
      Math.abs((img.data[i] ?? 0) - (out.data[i] ?? 0)) > 1e-4 ||
      Math.abs((img.data[i + 1] ?? 0) - (out.data[i + 1] ?? 0)) > 1e-4 ||
      Math.abs((img.data[i + 2] ?? 0) - (out.data[i + 2] ?? 0)) > 1e-4
    )
      changed += 1;
  return { img: out, changed, terms };
}
