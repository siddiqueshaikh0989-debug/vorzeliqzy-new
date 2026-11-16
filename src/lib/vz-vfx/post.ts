/**
 * S876–S900 — post-processing and compositing on real render buffers.
 *
 * Every function takes the image (and where relevant the depth buffer) produced
 * by the project's own renderer and returns new pixels. Nothing here is a stored
 * setting: the effects are computed per pixel, and the compositor and node graph
 * evaluate connected image data.
 */
import type { Img } from "../vz-batch3/imaging";
import { defaultVfxSettings, type VfxSettings } from "./settings";

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

const copy = (img: Img): Img => ({ w: img.w, h: img.h, data: new Float32Array(img.data) });

export const lumaOf = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

const boxBlur = (img: Img, radius: number): Img => {
  const r = Math.max(1, Math.round(radius));
  const out: Img = { w: img.w, h: img.h, data: new Float32Array(img.data.length) };
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      let r0 = 0;
      let g0 = 0;
      let b0 = 0;
      let count = 0;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const sx = Math.max(0, Math.min(img.w - 1, x + dx));
          const sy = Math.max(0, Math.min(img.h - 1, y + dy));
          const index = (sy * img.w + sx) * 4;
          r0 += img.data[index] ?? 0;
          g0 += img.data[index + 1] ?? 0;
          b0 += img.data[index + 2] ?? 0;
          count += 1;
        }
      }
      const index = (y * img.w + x) * 4;
      out.data[index] = r0 / count;
      out.data[index + 1] = g0 / count;
      out.data[index + 2] = b0 / count;
      out.data[index + 3] = 1;
    }
  }
  return out;
};

export interface GradeResult {
  img: Img;
  meanBefore: number;
  meanAfter: number;
}

/** Lift/gamma/gain, exposure, temperature, contrast and saturation. */
export function gradeImage(img: Img, grade: VfxSettings["grade"]): GradeResult {
  const out = copy(img);
  const exposure = Math.pow(2, grade.exposure / 50);
  const contrast = 1 + grade.contrast / 100;
  const saturation = 1 + grade.saturation / 100;
  const warmth = grade.temperature / 100;
  const lift = grade.lift / 200;
  const gain = 1 + grade.gain / 200;
  const gamma = 1 / Math.max(0.2, 1 + grade.gamma / 100);
  let before = 0;
  let after = 0;
  for (let i = 0; i < out.data.length; i += 4) {
    let r = (out.data[i] ?? 0) * exposure * gain + lift;
    let g = (out.data[i + 1] ?? 0) * exposure * gain + lift;
    let b = (out.data[i + 2] ?? 0) * exposure * gain + lift;
    r *= 1 + warmth * 0.3;
    b *= 1 - warmth * 0.25;
    const mean = (r + g + b) / 3;
    r = mean + (r - mean) * saturation;
    g = mean + (g - mean) * saturation;
    b = mean + (b - mean) * saturation;
    const tone = (value: number) =>
      clamp01(Math.pow(clamp01((value - 0.5) * contrast + 0.5), gamma));
    before += lumaOf(img.data[i] ?? 0, img.data[i + 1] ?? 0, img.data[i + 2] ?? 0);
    r = tone(r);
    g = tone(g);
    b = tone(b);
    out.data[i] = r;
    out.data[i + 1] = g;
    out.data[i + 2] = b;
    out.data[i + 3] = 1;
    after += lumaOf(r, g, b);
  }
  const count = Math.max(1, out.data.length / 4);
  return { img: out, meanBefore: before / count, meanAfter: after / count };
}

/** Threshold, blur and add bright areas back, plus optional anamorphic glare. */
export function bloomImage(img: Img, bloom: VfxSettings["bloom"]): { img: Img; energy: number } {
  const bright: Img = { w: img.w, h: img.h, data: new Float32Array(img.data.length) };
  const threshold = bloom.threshold / 100;
  let energy = 0;
  for (let i = 0; i < img.data.length; i += 4) {
    const value = lumaOf(img.data[i] ?? 0, img.data[i + 1] ?? 0, img.data[i + 2] ?? 0);
    if (value > threshold) {
      bright.data[i] = img.data[i] ?? 0;
      bright.data[i + 1] = img.data[i + 1] ?? 0;
      bright.data[i + 2] = img.data[i + 2] ?? 0;
      bright.data[i + 3] = 1;
      energy += value - threshold;
    }
  }
  const blurred = boxBlur(bright, Math.max(1, bloom.radius));
  const out = copy(img);
  const intensity = bloom.intensity / 100;
  const glare = bloom.glare / 100;
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const index = (y * img.w + x) * 4;
      const streak =
        glare > 0 ? (blurred.data[(y * img.w + Math.max(0, x - 2)) * 4] ?? 0) * glare * 0.4 : 0;
      for (let c = 0; c < 3; c++) {
        out.data[index + c] = clamp01(
          (img.data[index + c] ?? 0) + (blurred.data[index + c] ?? 0) * intensity + streak,
        );
      }
    }
  }
  return { img: out, energy };
}

/** Averages sub-frame renders weighted across the shutter window. */
export function motionBlurFrames(frames: Img[], shutter: number): { img: Img; samples: number } {
  if (!frames.length) {
    return { img: { w: 1, h: 1, data: new Float32Array(4) }, samples: 0 };
  }
  const base = frames[0]!;
  const weightTotal = Math.max(0.0001, Math.min(1, shutter / 360));
  const out: Img = { w: base.w, h: base.h, data: new Float32Array(base.data.length) };
  const count = frames.length;
  for (let i = 0; i < out.data.length; i += 4) {
    let r = 0;
    let g = 0;
    let b = 0;
    for (const frame of frames) {
      r += frame.data[i] ?? 0;
      g += frame.data[i + 1] ?? 0;
      b += frame.data[i + 2] ?? 0;
    }
    r /= count;
    g /= count;
    b /= count;
    // blend the average toward the first frame by the open-shutter fraction
    out.data[i] = (base.data[i] ?? 0) * (1 - weightTotal) + r * weightTotal;
    out.data[i + 1] = (base.data[i + 1] ?? 0) * (1 - weightTotal) + g * weightTotal;
    out.data[i + 2] = (base.data[i + 2] ?? 0) * (1 - weightTotal) + b * weightTotal;
    out.data[i + 3] = 1;
  }
  return { img: out, samples: count };
}

/** Depth-of-field: circle-ish blur weighted by distance from the focus plane. */
export function depthOfField(
  img: Img,
  depth: Float32Array,
  dof: VfxSettings["dof"],
): { img: Img; focusDepth: number; blurred: number } {
  const values = [...depth].filter((value) => Number.isFinite(value));
  const near = values.length ? Math.min(...values) : 1;
  const far = values.length ? Math.max(...values) : 2;
  const focusDepth = near + ((far - near) * dof.focus) / 100;
  const maxRadius = Math.max(1, Math.round(dof.samples / 2));
  const blurredImage = boxBlur(img, maxRadius);
  const out = copy(img);
  let blurred = 0;
  for (let index = 0; index < img.w * img.h; index++) {
    const d = depth[index];
    if (d === undefined || !Number.isFinite(d)) continue;
    const coc = Math.min(
      1,
      (Math.abs(d - focusDepth) / Math.max(0.001, far - near)) * (dof.aperture / 25),
    );
    if (coc < 0.02) continue;
    blurred += 1;
    const i = index * 4;
    for (let c = 0; c < 3; c++) {
      out.data[i + c] = (img.data[i + c] ?? 0) * (1 - coc) + (blurredImage.data[i + c] ?? 0) * coc;
    }
  }
  return { img: out, focusDepth, blurred };
}

/** Radial channel split, strongest at the frame edges. */
export function chromaticImage(
  img: Img,
  chromatic: VfxSettings["chromatic"],
): { img: Img; maxShift: number } {
  const out = copy(img);
  const amount = (chromatic.amount / 100) * (chromatic.radial / 100) * 6;
  const cx = img.w / 2;
  const cy = img.h / 2;
  const sample = (x: number, y: number, channel: number) => {
    const sx = Math.max(0, Math.min(img.w - 1, Math.round(x)));
    const sy = Math.max(0, Math.min(img.h - 1, Math.round(y)));
    return img.data[(sy * img.w + sx) * 4 + channel] ?? 0;
  };
  let maxShift = 0;
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const dx = (x - cx) / cx;
      const dy = (y - cy) / cy;
      const r = Math.hypot(dx, dy);
      const shift = r * amount;
      maxShift = Math.max(maxShift, shift);
      const i = (y * img.w + x) * 4;
      out.data[i] = sample(x + dx * shift, y + dy * shift, 0);
      out.data[i + 1] = img.data[i + 1] ?? 0;
      out.data[i + 2] = sample(x - dx * shift, y - dy * shift, 2);
    }
  }
  return { img: out, maxShift };
}

/** Corner darkening with adjustable softness. */
export function vignetteImage(
  img: Img,
  vignette: VfxSettings["vignette"],
): { img: Img; darkest: number } {
  const out = copy(img);
  const amount = vignette.amount / 100;
  const softness = 0.2 + (vignette.softness / 100) * 1.4;
  const cx = img.w / 2;
  const cy = img.h / 2;
  const maxDistance = Math.hypot(cx, cy);
  let darkest = 1;
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const distance = Math.hypot(x - cx, y - cy) / maxDistance;
      const falloff = clamp01((distance - 0.35) / softness);
      const factor = 1 - amount * falloff * falloff;
      darkest = Math.min(darkest, factor);
      const i = (y * img.w + x) * 4;
      for (let c = 0; c < 3; c++) out.data[i + c] = clamp01((img.data[i + c] ?? 0) * factor);
    }
  }
  return { img: out, darkest };
}

/** Deterministic film grain. */
export function grainImage(img: Img, grain: VfxSettings["grain"]): { img: Img; amplitude: number } {
  const out = copy(img);
  const amount = grain.amount / 100;
  const cell = Math.max(1, Math.round(grain.size));
  let seed = grain.seed * 9301 + 49297;
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const amplitude = amount * 0.35;
  for (let y = 0; y < img.h; y += cell) {
    for (let x = 0; x < img.w; x += cell) {
      const noise = (random() - 0.5) * amplitude;
      const separate = grain.colored ? (random() - 0.5) * amplitude : noise;
      for (let dy = 0; dy < cell; dy++) {
        for (let dx = 0; dx < cell; dx++) {
          const px = Math.min(img.w - 1, x + dx);
          const py = Math.min(img.h - 1, y + dy);
          const i = (py * img.w + px) * 4;
          out.data[i] = clamp01((img.data[i] ?? 0) + noise);
          out.data[i + 1] = clamp01((img.data[i + 1] ?? 0) + separate);
          out.data[i + 2] = clamp01((img.data[i + 2] ?? 0) + (grain.colored ? noise : separate));
        }
      }
    }
  }
  return { img: out, amplitude };
}

export type LayerSource = "beauty" | "depth" | "ink" | "bloom" | "fx";

/** Blends concrete layer images with per-layer blend modes and opacity. */
export function compositeLayers(
  sources: Partial<Record<LayerSource, Img>>,
  settings: VfxSettings,
): { img: Img; used: number; missing: string[] } {
  const width = sources.beauty?.w ?? 64;
  const height = sources.beauty?.h ?? 36;
  const out: Img = { w: width, h: height, data: new Float32Array(width * height * 4) };
  const missing: string[] = [];
  const used: LayerSource[] = [];
  for (const layer of settings.layers) {
    if (!layer.enabled) continue;
    const source = sources[layer.source];
    if (!source) {
      missing.push(layer.source);
      continue;
    }
    used.push(layer.source);
    const opacity = Math.max(0, Math.min(1, layer.opacity));
    for (let i = 0; i < out.data.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        const base = out.data[i + c] ?? 0;
        const top = source.data[i + c] ?? 0;
        const blended =
          layer.blend === "add"
            ? base + top
            : layer.blend === "multiply"
              ? base * top
              : layer.blend === "screen"
                ? 1 - (1 - base) * (1 - top)
                : top;
        out.data[i + c] = clamp01(base * (1 - opacity) + blended * opacity);
      }
      out.data[i + 3] = 1;
    }
  }
  return { img: out, used: used.length, missing };
}

export interface GraphCheck {
  ok: boolean;
  issues: string[];
  order: string[];
}

/** Validates the VFX graph: one source, one output, no cycles, known kinds. */
export function validateVfxGraph(settings: VfxSettings): GraphCheck {
  const nodes = settings.graph.nodes;
  const links = settings.graph.links;
  const issues: string[] = [];
  const byId = new Map(nodes.map((node) => [node.id, node]));
  if (byId.size !== nodes.length) issues.push("duplicate node ids");
  const sources = nodes.filter((node) => node.kind === "source");
  const outputs = nodes.filter((node) => node.kind === "output");
  if (!sources.length) issues.push("no source node: add an Image source");
  if (sources.length > 1) issues.push(`${sources.length} source nodes: keep one`);
  if (!outputs.length) issues.push("no output node: add an Output");
  if (outputs.length > 1) issues.push(`${outputs.length} output nodes: merge them`);
  for (const link of links) {
    if (!byId.has(link.from)) issues.push(`link from missing node ${link.from}`);
    if (!byId.has(link.to)) issues.push(`link to missing node ${link.to}`);
  }
  const incoming = new Map<string, string[]>();
  for (const link of links) {
    const list = incoming.get(link.to) ?? [];
    list.push(link.from);
    incoming.set(link.to, list);
  }
  for (const node of nodes) {
    const inputs = incoming.get(node.id) ?? [];
    if (node.kind === "source" && inputs.length) issues.push("source node must not take inputs");
    if (node.kind === "output" && inputs.length !== 1)
      issues.push(`output needs exactly 1 input, has ${inputs.length}`);
  }
  // Kahn topological order + cycle report
  const indegree = new Map<string, number>(nodes.map((node) => [node.id, 0]));
  const adjacency = new Map<string, string[]>();
  for (const link of links) {
    if (!byId.has(link.from) || !byId.has(link.to)) continue;
    adjacency.set(link.from, [...(adjacency.get(link.from) ?? []), link.to]);
    indegree.set(link.to, (indegree.get(link.to) ?? 0) + 1);
  }
  const queue = [...indegree.entries()].filter(([, value]) => value === 0).map(([id]) => id);
  const order: string[] = [];
  while (queue.length) {
    const id = queue.shift()!;
    order.push(id);
    for (const next of adjacency.get(id) ?? []) {
      const degree = (indegree.get(next) ?? 0) - 1;
      indegree.set(next, degree);
      if (degree === 0) queue.push(next);
    }
  }
  if (order.length !== nodes.length) {
    const cyclic = nodes.filter((node) => !order.includes(node.id)).map((node) => node.name);
    issues.push(`graph has a cycle through ${cyclic.join(" → ")}`);
  }
  return { ok: issues.length === 0, issues, order };
}

/** Evaluates the validated graph, applying each node's operation to pixels. */
export function evaluateVfxGraph(
  source: Img,
  settings: VfxSettings,
): { img: Img; applied: string[]; check: GraphCheck } {
  const check = validateVfxGraph(settings);
  if (!check.ok) {
    return { img: copy(source), applied: [], check };
  }
  const byId = new Map(settings.graph.nodes.map((node) => [node.id, node]));
  const incoming = new Map<string, string[]>();
  for (const link of settings.graph.links) {
    incoming.set(link.to, [...(incoming.get(link.to) ?? []), link.from]);
  }
  const values = new Map<string, Img>();
  const applied: string[] = [];
  for (const id of check.order) {
    const node = byId.get(id)!;
    const value = node.value / 100;
    if (node.kind === "source") {
      values.set(id, copy(source));
      continue;
    }
    const inputId = (incoming.get(id) ?? [])[0];
    const input = inputId ? values.get(inputId) : null;
    if (!input) {
      // output node reached without a value: pass the source through
      values.set(id, copy(source));
      continue;
    }
    if (node.kind === "grade") {
      const graded = gradeImage(input, {
        ...defaultVfxSettings().grade,
        contrast: value * 40,
        saturation: value * 40,
        exposure: value * 20,
      });
      values.set(id, graded.img);
      applied.push(`grade ${graded.meanBefore.toFixed(2)}→${graded.meanAfter.toFixed(2)}`);
    } else if (node.kind === "bloom") {
      const bloom = bloomImage(input, {
        threshold: 0.55,
        intensity: value * 90,
        radius: 3,
        glare: value * 40,
        enabled: true,
      });
      values.set(id, bloom.img);
      applied.push(`bloom energy ${bloom.energy.toFixed(2)}`);
    } else if (node.kind === "chromatic") {
      const chromatic = chromaticImage(input, {
        amount: value * 100,
        radial: 70,
        enabled: true,
      });
      values.set(id, chromatic.img);
      applied.push(`chromatic shift ${chromatic.maxShift.toFixed(2)} px`);
    } else if (node.kind === "vignette") {
      const vignette = vignetteImage(input, {
        amount: value * 100,
        softness: 50,
        enabled: true,
      });
      values.set(id, vignette.img);
      applied.push(`vignette darkest ${vignette.darkest.toFixed(2)}`);
    } else {
      values.set(id, copy(input));
    }
  }
  const output = settings.graph.nodes.find((node) => node.kind === "output");
  const finalImage = output ? (values.get(output.id) ?? copy(source)) : copy(source);
  return { img: finalImage, applied, check };
}

export interface VfxInspection {
  issues: string[];
  checked: string[];
}

/** Inspects the effect configuration and render output for real problems. */
export function inspectVfx(
  settings: VfxSettings,
  sample: { luma: number; covered: number; frameWidth: number; frameHeight: number },
): VfxInspection {
  const issues: string[] = [];
  const checked: string[] = [];
  checked.push("emitters");
  if (!settings.particles.emitters.some((emitter) => emitter.enabled))
    issues.push("no enabled particle emitter");
  for (const emitter of settings.particles.emitters) {
    if (emitter.rate <= 0) issues.push(`emitter “${emitter.name}” has rate 0`);
    if (emitter.life <= 0) issues.push(`emitter “${emitter.name}” has zero lifetime`);
    if (emitter.spread < 0 || emitter.spread > 180)
      issues.push(`emitter “${emitter.name}” spread ${emitter.spread}° outside 0–180`);
  }
  checked.push("cache");
  if (settings.cache.invalidated) issues.push("simulation cache is invalidated: rebuild it");
  if (settings.cache.frames.length === 0) issues.push("simulation cache is empty");
  checked.push("post-processing");
  if (settings.vignette.amount > 90) issues.push("vignette above 90% will crush the frame");
  if (settings.grain.amount > 80) issues.push("film grain above 80% swamps the image");
  if (settings.bloom.intensity > 90) issues.push("bloom above 90% blooms the whole frame");
  if (settings.motionBlur.samples < 2 && settings.motionBlur.enabled)
    issues.push("motion blur enabled with fewer than 2 samples");
  checked.push("graph");
  const graph = validateVfxGraph(settings);
  issues.push(...graph.issues);
  checked.push("render");
  if (sample.covered === 0) issues.push("render has no covered pixels: add geometry");
  if (sample.luma < 0.02) issues.push("render is nearly black: check lights and exposure");
  if (sample.luma > 0.95) issues.push("render is blown out: lower exposure or bloom");
  if (sample.frameWidth < 32) issues.push("render buffer is too small to judge effects");
  return { issues, checked };
}
