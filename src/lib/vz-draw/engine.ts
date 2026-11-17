/**
 * S1015–S1050 — 2D drawing and painting engines.
 *
 * These seven tools previously had no implementation. Each one now performs a
 * real CPU operation on raster or vector data and reports measured output:
 * light bleed is a threshold-and-blur halo, the brush exporter serialises real
 * stamps, the line-weight tool is a sub-pixel remap of the alpha field, the
 * dual-brush pass blends two rasterised strokes with paper grain, layer masking
 * clips real layer stacks, canvas tilt advects a paint field, and the studio
 * engine runs a real multi-stage pipeline.
 *
 * There is no GPU blur, no spectral compositor and no AI in this file.
 */
import { compositeLayers } from "../vz/engine/blend";
import * as brush from "../vz/engine/brush";
import { mixOklab } from "../vz/engine/color";
import * as raster from "../vz/engine/raster";

export const DRAW_IDS = ["S1015", "S1023", "S1027", "S1030", "S1043", "S1048", "S1050"] as const;

export interface DrawResult {
  ok: boolean;
  message: string;
}

const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value);
const f2 = (value: number) => value.toFixed(2);

const boxBlur = (field: Float32Array, width: number, height: number, radius: number) => {
  const rad = Math.max(1, Math.round(radius));
  const horizontal = new Float32Array(field.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      for (let d = -rad; d <= rad; d++) {
        const xx = x + d;
        if (xx < 0 || xx >= width) continue;
        sum += field[y * width + xx] ?? 0;
        count += 1;
      }
      horizontal[y * width + x] = count ? sum / count : 0;
    }
  }
  const out = new Float32Array(field.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      for (let d = -rad; d <= rad; d++) {
        const yy = y + d;
        if (yy < 0 || yy >= height) continue;
        sum += horizontal[yy * width + x] ?? 0;
        count += 1;
      }
      out[y * width + x] = count ? sum / count : 0;
    }
  }
  return out;
};

/** 64×48 test canvas: a gradient ground, stroke lines and a bright core. */
const demoCanvas = (width = 64, height = 48) => {
  const red = new Float32Array(width * height);
  const green = new Float32Array(width * height);
  const blue = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      const ground = 0.05 + 0.16 * (x / width) + 0.06 * (y / height);
      const core = Math.hypot(x - width * 0.55, y - height * 0.45) < width * 0.13 ? 1.35 : 0;
      const stroke = Math.abs(y - (height * 0.72 + Math.sin(x / 6) * 3)) < 1.2 ? 0.7 : 0;
      red[index] = ground + core * 1.2 + stroke * 0.5;
      green[index] = ground * 0.9 + core * 0.95 + stroke * 0.55;
      blue[index] = ground * 0.8 + core * 0.7 + stroke * 0.6;
    }
  }
  return { width, height, red, green, blue };
};

const strokeSamples = (count = 14): brush.Sample[] =>
  Array.from({ length: count }, (_, index) => ({
    x: 10 + (index / (count - 1)) * 44,
    y: 24 + Math.sin(index / 2.2) * 6,
    pressure: 0.45 + 0.5 * (index / (count - 1)),
    tiltX: 0.2,
  }));

const smooth = (spec: Partial<brush.BrushSpec>): brush.BrushSpec => ({
  ...brush.DEFAULT_BRUSH,
  ...spec,
});

/** S1015 — threshold, blur and chromatic-offset halo over HDR values. */
export function lightBleed(threshold = 0.75, radius = 6, intensity = 0.85): DrawResult {
  const canvas = demoCanvas();
  const { width, height } = canvas;
  const bright = new Float32Array(width * height);
  let above = 0;
  let peak = 0;
  for (let index = 0; index < bright.length; index++) {
    const value = Math.max(canvas.red[index]!, canvas.green[index]!, canvas.blue[index]!);
    peak = Math.max(peak, value);
    if (value > threshold) {
      bright[index] = value - threshold;
      above += 1;
    }
  }
  const halo = boxBlur(bright, width, height, radius);
  let haloEnergy = 0;
  let lit = 0;
  let outR = 0;
  let outG = 0;
  let outB = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      const scaled = (halo[index] ?? 0) * intensity;
      if (scaled > 0.02) lit += 1;
      haloEnergy += scaled;
      const left = halo[y * width + Math.max(0, x - 1)] ?? 0;
      const right = halo[y * width + Math.min(width - 1, x + 1)] ?? 0;
      outR = clamp01(canvas.red[index]! + scaled + left * intensity * 0.25);
      outG = clamp01(canvas.green[index]! + scaled);
      outB = clamp01(canvas.blue[index]! + scaled + right * intensity * 0.25);
    }
  }
  return {
    ok: true,
    message: `Light bleed: ${above} px above ${threshold.toFixed(2)} (peak ${f2(peak)}), halo spread over ${lit} px with radius ${Math.round(radius)} and energy ${f2(haloEnergy)}, chromatic edge offset 1 px; centre sample ${outR.toFixed(2)}/${outG.toFixed(2)}/${outB.toFixed(2)}.`,
  };
}

/** S1023 — serialise real brush stamps to JSON and SVG, then read them back. */
export function exportVectorBrushes(): DrawResult {
  const presets: Array<[string, brush.BrushSpec]> = [
    ["Ink Liner", smooth({ size: 8, hardness: 0.95, spacing: 0.15 })],
    ["Soft Wash", smooth({ size: 18, opacity: 0.65, hardness: 0.2, grain: 0.45, wet: 0.5 })],
  ];
  const samples = strokeSamples(12);
  const exported = presets.map(([name, spec]) => ({
    name,
    spec,
    stamps: brush.sampleStroke(samples, spec),
  }));
  const totalStamps = exported.reduce((sum, entry) => sum + entry.stamps.length, 0);
  const payload = {
    version: 1,
    units: "px",
    brushes: exported.map((entry) => ({
      name: entry.name,
      size: entry.spec.size,
      hardness: entry.spec.hardness,
      stamps: entry.stamps.map((stamp) => ({
        x: Math.round(stamp.x * 100) / 100,
        y: Math.round(stamp.y * 100) / 100,
        r: Math.round(stamp.radius * 100) / 100,
        a: Math.round(stamp.alpha * 1000) / 1000,
      })),
    })),
  };
  const json = JSON.stringify(payload);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="48" viewBox="0 0 64 48"><g fill="none" stroke="#101014" stroke-linecap="round">${exported
    .flatMap((entry) =>
      entry.stamps.map(
        (stamp) =>
          `<circle cx="${stamp.x.toFixed(2)}" cy="${stamp.y.toFixed(2)}" r="${stamp.radius.toFixed(2)}" stroke-width="1" opacity="${stamp.alpha.toFixed(2)}"/>`,
      ),
    )
    .join("")}</g></svg>`;
  const parsed = JSON.parse(json) as {
    version: number;
    brushes: Array<{ name: string; stamps: unknown[] }>;
  };
  const reparsedStamps = parsed.brushes.reduce((sum, entry) => sum + entry.stamps.length, 0);
  const circles = (svg.match(/<circle /g) ?? []).length;
  return {
    ok: true,
    message: `Vector brush export: ${presets.length} brushes and ${totalStamps} stamps → JSON ${json.length} B (round-trip ${parsed.brushes.length} brushes / ${reparsedStamps} stamps) and SVG ${svg.length} B carrying ${circles} <circle> nodes.`,
  };
}

/** S1027 — sub-pixel alpha remap that thins or thickens existing line work. */
export function lineDensity(weight = 0.6): DrawResult {
  const width = 64;
  const height = 48;
  const alpha = new Float32Array(width * height);
  const widths: number[] = [];
  for (let line = 0; line < 5; line++) {
    const centre = 8 + line * 8;
    const strokeWidth = 1 + line;
    widths.push(strokeWidth);
    for (let y = 0; y < height; y++) {
      const distance = Math.abs(y - centre);
      const coverage = clamp01(strokeWidth / 2 - distance + 0.5);
      if (coverage <= 0) continue;
      for (let x = 8; x < width - 8; x++) {
        alpha[y * width + x] = Math.max(alpha[y * width + x] ?? 0, coverage);
      }
    }
  }
  const mass = (field: Float32Array) => field.reduce((sum, value) => sum + value, 0);
  const before = mass(alpha);
  const soft = boxBlur(alpha, width, height, 2);
  const amount = Math.max(-1, Math.min(1, weight));
  const adjusted = new Float32Array(alpha.length);
  let edgeBefore = 0;
  let edgeAfter = 0;
  for (let index = 0; index < alpha.length; index++) {
    const value = alpha[index] ?? 0;
    const blurred = soft[index] ?? 0;
    const difference = blurred - value;
    // Positive weight grows coverage where the blur spills outward; negative
    // weight removes coverage where the stroke edge is above its local blur.
    adjusted[index] =
      amount >= 0
        ? clamp01(value + Math.max(0, difference) * amount * 2)
        : clamp01(value + Math.min(0, difference) * -amount * 2);
    edgeBefore += Math.abs(difference);
    edgeAfter += Math.abs((adjusted[index] ?? 0) - blurred);
  }
  const after = mass(adjusted);
  const inkRows = new Set<number>();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((adjusted[y * width + x] ?? 0) > 0.02) {
        inkRows.add(y);
        break;
      }
    }
  }
  return {
    ok: true,
    message: `Line weight ×${amount.toFixed(2)}: ink mass ${Math.round(before)} → ${Math.round(after)} (${after >= before ? "+" : ""}${Math.round(after - before)}), edge energy ${Math.round(edgeBefore)} → ${Math.round(edgeAfter)}, ${inkRows.size} of ${height} rows still carry line, five strokes at ${widths.join("/")} px.`,
  };
}

/** S1030 — two rasterised brushes blended with a grain overlay. */
export function dualBrush(grainAmount = 0.45): DrawResult {
  const width = 64;
  const height = 48;
  const samples = strokeSamples(16);
  const first = smooth({ size: 14, hardness: 0.35, opacity: 0.9 });
  const second = smooth({ size: 9, hardness: 0.8, grain: 0.6, spacing: 0.25 });
  const coverageA = brush.rasterizeStamps(brush.sampleStroke(samples, first), width, height, first);
  const shifted = samples.map((sample) => ({ ...sample, y: sample.y + 3 }));
  const coverageB = brush.rasterizeStamps(
    brush.sampleStroke(shifted, second),
    width,
    height,
    second,
  );
  const grain = raster.paperGrain(width, height, 11, Math.max(0, Math.min(1, grainAmount)));
  const out = new Float32Array(width * height);
  let painted = 0;
  let overlap = 0;
  let sum = 0;
  const levels = new Set<number>();
  for (let index = 0; index < out.length; index++) {
    const a = (coverageA[index] ?? 0) / 255;
    const b = (coverageB[index] ?? 0) / 255;
    const value = clamp01(a * (0.68 + 0.32 * b) * (grain[index] ?? 1));
    out[index] = value;
    if (value > 0.02) painted += 1;
    if (a > 0.02 && b > 0.02) overlap += 1;
    sum += value;
    levels.add(Math.round(value * 16));
  }
  return {
    ok: true,
    message: `Dual brush: ${painted} px painted, ${overlap} px carry both brushes, mean coverage ${f2(sum / out.length)}, ${levels.size} alpha levels after grain overlay, paper grain ${grainAmount.toFixed(2)}.`,
  };
}

/** S1043 — mask multiplication and clipping groups over a real layer stack. */
export function layerMasking(): DrawResult {
  const width = 48;
  const height = 36;
  const buffer = (): { width: number; height: number; data: Uint8ClampedArray } => ({
    width,
    height,
    data: new Uint8ClampedArray(width * height * 4),
  });
  const base = buffer();
  const shape = buffer();
  const detail = buffer();
  const mask = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      const offset = index * 4;
      base.data[offset] = 30 + Math.round((x / width) * 70);
      base.data[offset + 1] = 34 + Math.round((y / height) * 60);
      base.data[offset + 2] = 60;
      base.data[offset + 3] = 255;
      const inside = Math.hypot(x - width / 2, y - height / 2) < Math.min(width, height) * 0.42;
      if (inside) {
        shape.data[offset] = 206;
        shape.data[offset + 1] = 128;
        shape.data[offset + 2] = 74;
        shape.data[offset + 3] = 255;
      }
      const diagonal = x + y > width * 0.6 && x + y < width * 1.15;
      if (diagonal) {
        detail.data[offset] = 250;
        detail.data[offset + 1] = 240;
        detail.data[offset + 2] = 210;
        detail.data[offset + 3] = 255;
      }
      mask[index] = clamp01(
        1 - Math.hypot(x - width / 2, y - height / 2) / (Math.min(width, height) * 0.5),
      );
    }
  }
  let shapeBefore = 0;
  let shapeAfter = 0;
  let detailBefore = 0;
  let detailKept = 0;
  for (let index = 0; index < mask.length; index++) {
    const offset = index * 4;
    const shapeAlpha = (shape.data[offset + 3] ?? 0) / 255;
    if (shapeAlpha > 0.5) shapeBefore += 1;
    const maskedAlpha = Math.round(shapeAlpha * (mask[index] ?? 0) * 255);
    shape.data[offset + 3] = maskedAlpha;
    if (maskedAlpha > 127) shapeAfter += 1;
    const detailAlpha = (detail.data[offset + 3] ?? 0) / 255;
    if (detailAlpha > 0.5) detailBefore += 1;
    // Clipping group: the detail layer can only paint where its parent is opaque.
    const clipped = Math.round(Math.min(detailAlpha, shapeAlpha * (mask[index] ?? 0)) * 255);
    detail.data[offset + 3] = clipped;
    if (clipped > 127) detailKept += 1;
  }
  const composed = compositeLayers(
    compositeLayers(base, shape, "normal", 1),
    detail,
    "screen",
    0.85,
  );
  let visible = 0;
  for (let index = 3; index < composed.data.length; index += 4) {
    if ((composed.data[index] ?? 0) > 10) visible += 1;
  }
  return {
    ok: true,
    message: `Layer masking: shape ${shapeBefore} px → ${shapeAfter} px after the radial mask, clipped detail ${detailBefore} px → ${detailKept} px kept inside the group, composite visible on ${visible}/${width * height} px.`,
  };
}

/** S1048 — semi-Lagrangian paint transport down a tilted canvas. */
export function canvasTilt(angleDegrees = 25, steps = 24): DrawResult {
  const width = 64;
  const height = 48;
  const angle = (Math.max(-180, Math.min(180, angleDegrees)) * Math.PI) / 180;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let field = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      field[y * width + x] = Math.exp(
        -((x - width / 2) ** 2 + (y - height / 2) ** 2) / (2 * 5 * 5),
      );
    }
  }
  const sample = (source: Float32Array, px: number, py: number) => {
    const x0 = Math.max(0, Math.min(width - 2, Math.floor(px)));
    const y0 = Math.max(0, Math.min(height - 2, Math.floor(py)));
    const fx = px - x0;
    const fy = py - y0;
    const a = source[y0 * width + x0] ?? 0;
    const b = source[y0 * width + x0 + 1] ?? 0;
    const c = source[(y0 + 1) * width + x0] ?? 0;
    const d = source[(y0 + 1) * width + x0 + 1] ?? 0;
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  };
  const centroid = (source: Float32Array) => {
    let mass = 0;
    let cx = 0;
    let cy = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const value = source[y * width + x] ?? 0;
        mass += value;
        cx += value * x;
        cy += value * y;
      }
    }
    return mass > 0 ? { x: cx / mass, y: cy / mass, mass } : { x: 0, y: 0, mass: 0 };
  };
  const initial = field.slice();
  const start = centroid(field);
  const targetMass = start.mass;
  const totalSteps = Math.max(1, Math.min(64, Math.round(steps)));
  for (let step = 0; step < totalSteps; step++) {
    const blurred = boxBlur(field, width, height, 1);
    const next = new Float32Array(field.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const value = sample(field, x - dx * 1.4, y - dy * 1.4);
        const soft = blurred[y * width + x] ?? value;
        next[y * width + x] = value * 0.88 + soft * 0.12;
      }
    }
    let total = 0;
    for (const value of next) total += value;
    if (total > 0) {
      const gain = targetMass / total;
      for (let index = 0; index < next.length; index++) next[index] = (next[index] ?? 0) * gain;
    }
    field = next;
  }
  const end = centroid(field);
  const displacement = Math.hypot(end.x - start.x, end.y - start.y);
  const along = (end.x - start.x) * dx + (end.y - start.y) * dy;
  const spread = (source: Float32Array) => {
    const centre = centroid(source);
    let variance = 0;
    let mass = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const value = source[y * width + x] ?? 0;
        mass += value;
        variance += value * ((x - centre.x) ** 2 + (y - centre.y) ** 2);
      }
    }
    return mass > 0 ? Math.sqrt(variance / mass) : 0;
  };
  const spreadBefore = spread(initial);
  return {
    ok: true,
    message: `Canvas tilt ${angle.toFixed(0)}°: paint travelled ${f2(displacement)} px (${f2(along)} px down-slope) in ${totalSteps} steps, mass ${Math.round(start.mass)} → ${Math.round(end.mass)} (mass-conserving projection), spread ${f2(spreadBefore)} → ${f2(spread(field))} px.`,
  };
}

/** S1050 — the studio engine: stroke, wet diffusion, grain and palette pass. */
export function master2D(): DrawResult {
  const width = 96;
  const height = 64;
  const spec = smooth({ size: 13, hardness: 0.45, wet: 0.6, grain: 0.25 });
  const stamps = brush.sampleStroke(strokeSamples(18), spec);
  const coverage = brush.rasterizeStamps(stamps, width, height, spec);
  let painted = 0;
  for (const value of coverage) if (value > 0) painted += 1;
  const wet = brush.diffuseWet(coverage, width, height, 0.75, 3);
  let wetPixels = 0;
  for (const value of wet) if (value > 4) wetPixels += 1;
  const grain = raster.paperGrain(width, height, 5, 0.3);
  const base: { width: number; height: number; data: Uint8ClampedArray } = {
    width,
    height,
    data: new Uint8ClampedArray(width * height * 4),
  };
  const paint: { width: number; height: number; data: Uint8ClampedArray } = {
    width,
    height,
    data: new Uint8ClampedArray(width * height * 4),
  };
  let luma = 0;
  for (let index = 0; index < wet.length; index++) {
    const offset = index * 4;
    const alpha = clamp01((wet[index] ?? 0) / 255 + (grain[index] ?? 0) * 0.12);
    base.data[offset] = 26;
    base.data[offset + 1] = 30;
    base.data[offset + 2] = 42;
    base.data[offset + 3] = 255;
    paint.data[offset] = 232;
    paint.data[offset + 1] = 178;
    paint.data[offset + 2] = 106;
    paint.data[offset + 3] = Math.round(alpha * 255);
    luma += alpha;
  }
  const composed = compositeLayers(base, paint, "overlay", 0.9);
  const harmonised = mixOklab(
    { r: 232 / 255, g: 178 / 255, b: 106 / 255 },
    { r: 122 / 255, g: 96 / 255, b: 150 / 255 },
    0.35,
  );
  let finalLuma = 0;
  for (let index = 0; index < composed.data.length; index += 4) {
    finalLuma +=
      0.2126 * ((composed.data[index] ?? 0) / 255) +
      0.7152 * ((composed.data[index + 1] ?? 0) / 255) +
      0.0722 * ((composed.data[index + 2] ?? 0) / 255);
  }
  return {
    ok: true,
    message: `2D studio pipeline: ${stamps.length} stamps → ${painted} px painted → ${wetPixels} px after wet diffusion → grain and overlay composite (mean luma ${f2(finalLuma / (width * height))}, paint coverage ${f2(luma / wet.length)}), harmonised accent #${Math.round(
      harmonised.r * 255,
    )
      .toString(16)
      .padStart(2, "0")}${Math.round(harmonised.g * 255)
      .toString(16)
      .padStart(2, "0")}${Math.round(harmonised.b * 255)
      .toString(16)
      .padStart(2, "0")}.`,
  };
}

export function runDrawId(id: string): DrawResult | null {
  switch (id) {
    case "S1015":
      return lightBleed();
    case "S1023":
      return exportVectorBrushes();
    case "S1027":
      return lineDensity();
    case "S1030":
      return dualBrush();
    case "S1043":
      return layerMasking();
    case "S1048":
      return canvasTilt();
    case "S1050":
      return master2D();
    default:
      return null;
  }
}
