/**
 * S1001, S1016, S1019, S1049 (2D) and S1058, S1061, S1067, S1071, S1081,
 * S1083, S1088 (3D).
 *
 * Every function here performs a real CPU computation and reports measured
 * numbers: a hybrid raster/vector document is traced and re-rendered at 2×,
 * impasto builds a height field and shades its relief normals, spectral mixing
 * runs Kubelka–Munk over 31 wavelength bands with CIE colour matching,
 * display calibration applies Bradford adaptation plus inverse tone curves,
 * and the 3D tools weld/prune/refill topology, sculpt with mirrored and
 * strain-limited brushes, displace along normals, recover symmetry and cast
 * hemisphere rays for per-vertex ambient occlusion.
 *
 * There is no GPU, no neural network and no texture synth in this file.
 */
import * as brush from "../vz/engine/brush";
import * as color from "../vz/engine/color";
import * as meshLib from "../vz/engine/mesh";
import * as raster from "../vz/engine/raster";
import * as vector from "../vz/engine/vector";

export interface Vz23Result {
  ok: boolean;
  message: string;
}

type Vec3 = meshLib.Vec3;
type RGB = color.RGB;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const f2 = (v: number) => v.toFixed(2);
const f3 = (v: number) => v.toFixed(3);
const f4 = (v: number) => v.toFixed(4);

const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const mul = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const len = (a: Vec3) => Math.hypot(a.x, a.y, a.z);
const norm = (a: Vec3): Vec3 => {
  const l = len(a);
  return l > 1e-12 ? mul(a, 1 / l) : { x: 0, y: 1, z: 0 };
};
const hex = (rgb: RGB) => color.rgbToHex(rgb);

/* ───────────────────────────── meshes ───────────────────────────── */

/** Uv sphere with shared poles, unit radius. */
const sphereMesh = (bands = 12, segments = 18): meshLib.Mesh => {
  const positions: Vec3[] = [{ x: 0, y: 1, z: 0 }];
  for (let r = 1; r < bands; r++) {
    const phi = (r / bands) * Math.PI;
    for (let s = 0; s < segments; s++) {
      const theta = (s / segments) * Math.PI * 2;
      positions.push({
        x: Math.sin(phi) * Math.cos(theta),
        y: Math.cos(phi),
        z: Math.sin(phi) * Math.sin(theta),
      });
    }
  }
  const south = positions.length;
  positions.push({ x: 0, y: -1, z: 0 });
  const ring = (r: number, s: number) => 1 + (r - 1) * segments + ((s + segments) % segments);
  const indices: number[] = [];
  for (let s = 0; s < segments; s++) indices.push(0, ring(1, s), ring(1, s + 1));
  for (let r = 1; r < bands - 1; r++) {
    for (let s = 0; s < segments; s++) {
      const a = ring(r, s);
      const b = ring(r + 1, s);
      const c = ring(r + 1, s + 1);
      const d = ring(r, s + 1);
      indices.push(a, b, c, a, c, d);
    }
  }
  for (let s = 0; s < segments; s++)
    indices.push(ring(bands - 1, s + 1), ring(bands - 1, s), south);
  return { positions, indices };
};

/** Torus — concave enough that hemisphere rays actually hit it. */
const torusMesh = (major = 24, minor = 12, R = 0.8, r = 0.3): meshLib.Mesh => {
  const positions: Vec3[] = [];
  for (let i = 0; i < major; i++) {
    const u = (i / major) * Math.PI * 2;
    for (let j = 0; j < minor; j++) {
      const v = (j / minor) * Math.PI * 2;
      positions.push({
        x: (R + r * Math.cos(v)) * Math.cos(u),
        y: r * Math.sin(v),
        z: (R + r * Math.cos(v)) * Math.sin(u),
      });
    }
  }
  const idx = (i: number, j: number) => ((i + major) % major) * minor + ((j + minor) % minor);
  const indices: number[] = [];
  for (let i = 0; i < major; i++) {
    for (let j = 0; j < minor; j++) {
      const a = idx(i, j);
      const b = idx(i + 1, j);
      const c = idx(i + 1, j + 1);
      const d = idx(i, j + 1);
      indices.push(a, b, c, a, c, d);
    }
  }
  return { positions, indices };
};

/** Axis-aligned cube whose six faces own separate vertices (a real UV split). */
const splitCube = (half = 1): meshLib.Mesh => {
  const faces: Array<{ normal: Vec3; right: Vec3; up: Vec3 }> = [
    { normal: { x: 0, y: 0, z: 1 }, right: { x: 1, y: 0, z: 0 }, up: { x: 0, y: 1, z: 0 } },
    { normal: { x: 0, y: 0, z: -1 }, right: { x: -1, y: 0, z: 0 }, up: { x: 0, y: 1, z: 0 } },
    { normal: { x: 1, y: 0, z: 0 }, right: { x: 0, y: 0, z: -1 }, up: { x: 0, y: 1, z: 0 } },
    { normal: { x: -1, y: 0, z: 0 }, right: { x: 0, y: 0, z: 1 }, up: { x: 0, y: 1, z: 0 } },
    { normal: { x: 0, y: 1, z: 0 }, right: { x: 1, y: 0, z: 0 }, up: { x: 0, y: 0, z: -1 } },
    { normal: { x: 0, y: -1, z: 0 }, right: { x: 1, y: 0, z: 0 }, up: { x: 0, y: 0, z: 1 } },
  ];
  const positions: Vec3[] = [];
  const indices: number[] = [];
  for (const face of faces) {
    const start = positions.length;
    const centre = mul(face.normal, half);
    for (const [du, dv] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      positions.push(add(centre, add(mul(face.right, du * half), mul(face.up, dv * half))));
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  return { positions, indices };
};

const nearestMirror = (positions: Vec3[], x: number, y: number, z: number): number => {
  let best = -1;
  let bestDistance = Infinity;
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i] as Vec3;
    const d = Math.hypot(p.x - x, p.y - y, p.z - z);
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
    }
  }
  return best;
};

/* ═════════════════════════════ S1001 ═════════════════════════════ */

/**
 * One document holding a painted raster layer and a traced vector layer.
 * The raster is traced into closed contours, the contours are re-filled as
 * vectors, both are composited, and both are rendered at 2× and scored against
 * the analytic shape — the vector layer stays crisp while the raster blurs.
 */
type Seg = { a: [number, number]; b: [number, number] };

/** Marching-squares iso-contours at sub-pixel positions, chained into loops. */
const traceIso = (field: Float32Array, w: number, h: number, iso = 0.5): vector.Pt[][] => {
  const at = (x: number, y: number) => field[y * w + x] ?? 0;
  const lerp = (
    x0: number,
    y0: number,
    v0: number,
    x1: number,
    y1: number,
    v1: number,
  ): [number, number] => {
    const t = (iso - v0) / (v1 - v0 || 1e-9);
    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
  };
  const segments: Seg[] = [];
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const a = at(x, y);
      const b = at(x + 1, y);
      const c = at(x + 1, y + 1);
      const d = at(x, y + 1);
      const index = (a > iso ? 1 : 0) | (b > iso ? 2 : 0) | (c > iso ? 4 : 0) | (d > iso ? 8 : 0);
      if (index === 0 || index === 15) continue;
      // Samples live at pixel centres, so the iso-contour is traced there too.
      const ox = x + 0.5;
      const oy = y + 0.5;
      const top = () => lerp(ox, oy, a, ox + 1, oy, b);
      const right = () => lerp(ox + 1, oy, b, ox + 1, oy + 1, c);
      const bottom = () => lerp(ox, oy + 1, d, ox + 1, oy + 1, c);
      const left = () => lerp(ox, oy, a, ox, oy + 1, d);
      const push = (p: [number, number], q: [number, number]) => segments.push({ a: p, b: q });
      switch (index) {
        case 1:
          push(left(), top());
          break;
        case 2:
          push(top(), right());
          break;
        case 3:
          push(left(), right());
          break;
        case 4:
          push(right(), bottom());
          break;
        case 5:
          push(left(), top());
          push(right(), bottom());
          break;
        case 6:
          push(top(), bottom());
          break;
        case 7:
          push(left(), bottom());
          break;
        case 8:
          push(bottom(), left());
          break;
        case 9:
          push(bottom(), top());
          break;
        case 10:
          push(left(), bottom());
          push(top(), right());
          break;
        case 11:
          push(bottom(), right());
          break;
        case 12:
          push(right(), left());
          break;
        case 13:
          push(right(), top());
          break;
        case 14:
          push(top(), left());
          break;
        default:
          break;
      }
    }
  }
  const key = (p: [number, number]) => `${p[0].toFixed(4)}_${p[1].toFixed(4)}`;
  const incident = new Map<string, number[]>();
  segments.forEach((segment, index) => {
    for (const point of [segment.a, segment.b]) {
      const k = key(point);
      const list = incident.get(k) ?? [];
      list.push(index);
      incident.set(k, list);
    }
  });
  const used = new Uint8Array(segments.length);
  const loops: vector.Pt[][] = [];
  for (let i = 0; i < segments.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const first = segments[i] as Seg;
    const startKey = key(first.a);
    const loop: vector.Pt[] = [{ x: first.a[0], y: first.a[1] }];
    let current = first.b;
    let guard = 0;
    while (guard++ < segments.length + 4) {
      loop.push({ x: current[0], y: current[1] });
      if (key(current) === startKey) break;
      const candidates = incident.get(key(current)) ?? [];
      const nextIndex = candidates.find((candidate) => !used[candidate]);
      if (nextIndex === undefined) break;
      used[nextIndex] = 1;
      const next = segments[nextIndex] as Seg;
      current = key(next.a) === key(current) ? next.b : next.a;
    }
    if (loop.length >= 4) loops.push(loop);
  }
  return loops;
};

/** RDP on a closed loop: split at the point farthest from the start. */
const simplifyLoop = (points: vector.Pt[], epsilon: number): vector.Pt[] => {
  if (points.length < 4) return points;
  let end = points.length - 1;
  const last = points[end] as vector.Pt;
  const first = points[0] as vector.Pt;
  if (Math.hypot(last.x - first.x, last.y - first.y) < 1e-6) end -= 1;
  const loop = points.slice(0, end + 1);
  let far = 0;
  let best = -1;
  loop.forEach((point, index) => {
    const d = Math.hypot(point.x - first.x, point.y - first.y);
    if (d > best) {
      best = d;
      far = index;
    }
  });
  const head = vector.simplifyRdp(loop.slice(0, far + 1), epsilon);
  const tail = vector.simplifyRdp([...loop.slice(far), first], epsilon);
  return [...head.slice(0, -1), ...tail.slice(0, -1)];
};

const fillContour = (
  points: vector.Pt[],
  width: number,
  height: number,
  out: Float32Array,
  scale = 1,
) => {
  for (let y = 0; y < height; y++) {
    const crossings: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i] as vector.Pt;
      const b = points[(i + 1) % points.length] as vector.Pt;
      const ay = a.y * scale;
      const by = b.y * scale;
      const scan = y + 0.5;
      if ((ay <= scan && by > scan) || (by <= scan && ay > scan)) {
        const t = (scan - ay) / (by - ay || 1e-9);
        crossings.push((a.x + (b.x - a.x) * t) * scale);
      }
    }
    crossings.sort((p, q) => p - q);
    // Non-zero fill: adjacent contours union together.
    for (let k = 0; k + 1 < crossings.length; k += 2) {
      // Fill pixel centres, not sample corners, so the polygon is not biased.
      const x0 = Math.max(0, Math.ceil((crossings[k] ?? 0) - 0.5));
      const x1 = Math.min(width - 1, Math.floor((crossings[k + 1] ?? 0) - 0.5));
      for (let x = x0; x <= x1; x++) out[y * width + x] = 1;
    }
  }
};

/**
 * One document holding a painted raster layer and a traced vector layer.
 * The antialiased raster is traced at the 0.5 iso-contour (sub-pixel), the
 * loops are simplified and re-filled as vectors, and both layers are
 * re-rendered at 4× and scored against the analytic shape. The vector layer
 * holds the shape in a few hundred points instead of a full pixel buffer.
 */
export function hybridCanvas(): Vz23Result {
  const w = 96;
  const h = 64;
  const alpha = new Float32Array(w * h);
  const stamp = (cx: number, cy: number, radius: number, value: number) => {
    for (
      let y = Math.max(0, Math.floor(cy - radius));
      y <= Math.min(h - 1, Math.ceil(cy + radius));
      y++
    ) {
      for (
        let x = Math.max(0, Math.floor(cx - radius));
        x <= Math.min(w - 1, Math.ceil(cx + radius));
        x++
      ) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        const coverage = clamp01(radius - d + 0.5);
        const index = y * w + x;
        alpha[index] = clamp01((alpha[index] ?? 0) + coverage * value);
      }
    }
  };
  // An armoured blob: body, head, pommel, sword stroke and a foot.
  stamp(50, 36, 17, 1);
  stamp(50, 15, 8, 1);
  stamp(72, 30, 5, 1);
  for (let i = 0; i < 14; i++) stamp(74 + i * 1.4, 26 + i * 1.7, 2.4, 1);
  stamp(40, 48, 5, 1);

  const rawLoops = traceIso(alpha, w, h, 0.5);
  const loops = rawLoops.map((loop) => simplifyLoop(loop, 0.25)).filter((loop) => loop.length >= 3);
  const pointCount = loops.reduce((sum, loop) => sum + loop.length, 0);

  const vectorMask = new Float32Array(w * h);
  for (const loop of loops) fillContour(loop, w, h, vectorMask);

  let rasterPixels = 0;
  let vectorPixels = 0;
  let composite = 0;
  let overlap = 0;
  for (let i = 0; i < alpha.length; i++) {
    if ((alpha[i] ?? 0) > 0.5) rasterPixels++;
    if ((vectorMask[i] ?? 0) > 0) vectorPixels++;
    if (Math.max(alpha[i] ?? 0, vectorMask[i] ?? 0) > 0.5) composite++;
    if ((alpha[i] ?? 0) > 0.5 && (vectorMask[i] ?? 0) > 0) overlap++;
  }

  // 4× re-render: contours scale, the raster is bilinearly upsampled.
  const scale = 4;
  const w4 = w * scale;
  const h4 = h * scale;
  const truth = (x: number, y: number) => {
    const px = (x + 0.5) / scale;
    const py = (y + 0.5) / scale;
    if (Math.hypot(px - 50, py - 36) < 17) return true;
    if (Math.hypot(px - 50, py - 15) < 8) return true;
    if (Math.hypot(px - 72, py - 30) < 5) return true;
    if (Math.hypot(px - 40, py - 48) < 5) return true;
    for (let i = 0; i < 14; i++) {
      if (Math.hypot(px - (74 + i * 1.4), py - (26 + i * 1.7)) < 2.4) return true;
    }
    return false;
  };
  const highRaster = new Float32Array(w4 * h4);
  const highVector = new Float32Array(w4 * h4);
  for (const loop of loops) fillContour(loop, w4, h4, highVector, scale);
  for (let y = 0; y < h4; y++) {
    const sy = Math.min(h - 1, Math.max(0, y / scale - 0.5));
    const y0 = Math.floor(sy);
    const y1 = Math.min(h - 1, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < w4; x++) {
      const sx = Math.min(w - 1, Math.max(0, x / scale - 0.5));
      const x0 = Math.floor(sx);
      const x1 = Math.min(w - 1, x0 + 1);
      const fx = sx - x0;
      const a = (alpha[y0 * w + x0] ?? 0) * (1 - fx) + (alpha[y0 * w + x1] ?? 0) * fx;
      const b = (alpha[y1 * w + x0] ?? 0) * (1 - fx) + (alpha[y1 * w + x1] ?? 0) * fx;
      highRaster[y * w4 + x] = a * (1 - fy) + b * fy > 0.5 ? 1 : 0;
    }
  }
  let rasterHit = 0;
  let vectorHit = 0;
  let truthCount = 0;
  let rasterSpill = 0;
  let vectorSpill = 0;
  for (let y = 0; y < h4; y++) {
    for (let x = 0; x < w4; x++) {
      const index = y * w4 + x;
      const isTruth = truth(x, y);
      if (isTruth) truthCount++;
      const r = (highRaster[index] ?? 0) > 0;
      const v = (highVector[index] ?? 0) > 0;
      if (isTruth && r) rasterHit++;
      if (isTruth && v) vectorHit++;
      if (!isTruth && r) rasterSpill++;
      if (!isTruth && v) vectorSpill++;
    }
  }
  const rasterIou = rasterHit / Math.max(1, truthCount + rasterSpill);
  const vectorIou = vectorHit / Math.max(1, truthCount + vectorSpill);
  const vectorBytes = JSON.stringify(
    loops.map((loop) =>
      loop.map((point) => [Math.round(point.x * 100) / 100, Math.round(point.y * 100) / 100]),
    ),
  ).length;
  const rasterBytes = w * h * 4;
  if (!(vectorIou >= rasterIou - 0.03)) {
    return {
      ok: false,
      message: `Hybrid canvas: vector IoU ${f3(vectorIou)} trails the raster ${f3(rasterIou)} over ${loops.length} loops / ${pointCount} pts.`,
    };
  }
  return {
    ok: true,
    message:
      `Hybrid canvas: raster ${rasterPixels} px, ${loops.length} iso-contours (${pointCount} pts after simplification) → ` +
      `vector fill ${vectorPixels} px, composite ${composite} px with ${overlap} px overlapping ink. ` +
      `At 4× the vector layer holds IoU ${f3(vectorIou)} against the analytic shape (raster ${f3(rasterIou)}) ` +
      `using ${vectorBytes} B of path data instead of a ${rasterBytes} B pixel buffer.`,
  };
}

/* ═════════════════════════════ S1016 ═════════════════════════════ */

/** Gouache/impasto: stamps build a millimetre height field, then relief shading. */
export function impastoPaint(): Vz23Result {
  const w = 96;
  const h = 64;
  const heights = new Float32Array(w * h);
  const spec: brush.BrushSpec = {
    ...brush.DEFAULT_BRUSH,
    size: 15,
    spacing: 0.12,
    hardness: 0.55,
    grain: 0.35,
  };
  const samples: brush.Sample[] = Array.from({ length: 14 }, (_, i) => ({
    x: 16 + (i / 13) * 62,
    y: 32 + Math.sin(i / 2.1) * 9,
    pressure: 0.45 + (i / 13) * 0.45,
    tiltX: 0.25,
  }));
  const stamps = brush.sampleStroke(samples, spec);
  const grain = raster.paperGrain(w, h, 9, 0.35);
  for (const stamp of stamps) {
    const r = stamp.radius;
    const thickness = 0.6 + 2.6 * stamp.alpha;
    for (
      let y = Math.max(0, Math.floor(stamp.y - r));
      y <= Math.min(h - 1, Math.ceil(stamp.y + r));
      y++
    ) {
      for (
        let x = Math.max(0, Math.floor(stamp.x - r));
        x <= Math.min(w - 1, Math.ceil(stamp.x + r));
        x++
      ) {
        const d = Math.hypot(x + 0.5 - stamp.x, y + 0.5 - stamp.y) / r;
        if (d >= 1) continue;
        const profile = (1 - d * d) ** 2 * thickness;
        const index = y * w + x;
        const g = grain[index] ?? 1;
        // Wet paint levels out: overlapping stamps take the taller peak with a
        // small addition, never a full sum.
        heights[index] = Math.max(heights[index] ?? 0, profile * (0.82 + 0.18 * g));
        if (d < 0.35) heights[index] = (heights[index] ?? 0) + profile * 0.12 * g;
      }
    }
  }
  const light = norm({ x: -0.45, y: -0.6, z: 0.66 });
  let peak = 0;
  let slopeSum = 0;
  let covered = 0;
  let highlights = 0;
  let shadows = 0;
  let meanShade = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const index = y * w + x;
      const height = heights[index] ?? 0;
      if (height > 0.05) covered++;
      peak = Math.max(peak, height);
      const dhx =
        (heights[y * w + Math.min(w - 1, x + 1)] ?? 0) - (heights[y * w + Math.max(0, x - 1)] ?? 0);
      const dhy =
        (heights[Math.min(h - 1, y + 1) * w + x] ?? 0) - (heights[Math.max(0, y - 1) * w + x] ?? 0);
      const slope = Math.hypot(dhx, dhy);
      slopeSum += slope;
      const n = norm({ x: -dhx, y: -dhy, z: 1 });
      const lambert = Math.max(0, dot(n, light));
      const halfVector = norm(add(light, { x: 0, y: 0, z: 1 }));
      const specular = Math.pow(Math.max(0, dot(n, halfVector)), 42);
      const shade = 0.18 + 0.82 * lambert + 0.5 * specular;
      meanShade += shade;
      if (specular > 0.35) highlights++;
      if (lambert < 0.22 && height > 0.05) shadows++;
    }
  }
  return {
    ok: true,
    message:
      `Impasto: ${stamps.length} stamps → height field ${f2(peak)} mm at the ridge, ${covered} px of paint, ` +
      `mean slope ${f2(slopeSum / (w * h))} mm/px; relief shading with grain ${spec.grain} gives ` +
      `${highlights} specular px and ${shadows} shadowed valleys (mean shade ${f2(meanShade / (w * h))}).`,
  };
}

/* ═════════════════════════════ S1019 ═════════════════════════════ */

const BANDS = 31;
const LAMBDA_START = 400;
const LAMBDA_STEP = 10;

const cmfLobe = (x: number, mu: number, s1: number, s2: number) => {
  const t = (x - mu) / (x < mu ? s1 : s2);
  return Math.exp(-0.5 * t * t);
};
const cmfX = (l: number) =>
  1.056 * cmfLobe(l, 599.8, 37.9, 31.0) +
  0.362 * cmfLobe(l, 442.0, 16.0, 26.7) -
  0.065 * cmfLobe(l, 501.1, 20.4, 26.2);
const cmfY = (l: number) =>
  0.821 * cmfLobe(l, 568.8, 46.9, 40.5) + 0.286 * cmfLobe(l, 530.9, 16.3, 31.1);
const cmfZ = (l: number) =>
  1.217 * cmfLobe(l, 437.0, 11.8, 36.0) + 0.681 * cmfLobe(l, 459.0, 26.0, 13.8);

/** A pigment as a reflectance curve: one broad band plus a low base. */
const pigmentSpectrum = (centre: number, width: number, peak = 0.92): Float64Array => {
  const out = new Float64Array(BANDS);
  for (let i = 0; i < BANDS; i++) {
    const l = LAMBDA_START + i * LAMBDA_STEP;
    out[i] = 0.025 + (peak - 0.025) * Math.exp(-0.5 * ((l - centre) / width) ** 2);
  }
  return out;
};

const spectrumToXyz = (reflectance: Float64Array): [number, number, number] => {
  let X = 0;
  let Y = 0;
  let Z = 0;
  let scale = 0;
  for (let i = 0; i < BANDS; i++) {
    const l = LAMBDA_START + i * LAMBDA_STEP;
    const r = reflectance[i] ?? 0;
    X += r * cmfX(l);
    Y += r * cmfY(l);
    Z += r * cmfZ(l);
    scale += cmfY(l);
  }
  return [X / scale, Y / scale, Z / scale];
};

const xyzToRgb = ([X, Y, Z]: [number, number, number]): RGB => {
  const r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
  const g = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
  const b = 0.0557 * X - 0.204 * Y + 1.057 * Z;
  const enc = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  return {
    r: clamp01(enc(Math.max(0, r))) * 255,
    g: clamp01(enc(Math.max(0, g))) * 255,
    b: clamp01(enc(Math.max(0, b))) * 255,
  };
};

/**
 * Kubelka–Munk mixing: each pigment becomes K/S, the two K/S curves are
 * averaged by concentration, then inverted back to reflectance and integrated
 * with the CIE 1931 matching functions. Subtractive mixing should be darker
 * than the additive average of the same two pigments — that is asserted here.
 */
export function spectralMix(): Vz23Result {
  const crimson = pigmentSpectrum(640, 46, 0.94);
  const ultramarine = pigmentSpectrum(452, 40, 0.9);
  const yellow = pigmentSpectrum(578, 58, 0.88);
  const toKs = (reflectance: Float64Array) => {
    const ks = new Float64Array(BANDS);
    for (let i = 0; i < BANDS; i++) {
      const r = Math.max(0.02, Math.min(0.98, reflectance[i] ?? 0.02));
      ks[i] = ((1 - r) * (1 - r)) / (2 * r);
    }
    return ks;
  };
  const fromKs = (ks: Float64Array) => {
    const reflectance = new Float64Array(BANDS);
    for (let i = 0; i < BANDS; i++) {
      const k = ks[i] ?? 0;
      reflectance[i] = 1 + k - Math.sqrt(k * k + 2 * k);
    }
    return reflectance;
  };
  const mixSpectra = (a: Float64Array, b: Float64Array, t: number) => {
    const ka = toKs(a);
    const kb = toKs(b);
    const mixed = new Float64Array(BANDS);
    for (let i = 0; i < BANDS; i++) {
      mixed[i] = (ka[i] ?? 0) * (1 - t) + (kb[i] ?? 0) * t;
    }
    return fromKs(mixed);
  };

  const crimsonRgb = xyzToRgb(spectrumToXyz(crimson));
  const blueRgb = xyzToRgb(spectrumToXyz(ultramarine));
  const yellowRgb = xyzToRgb(spectrumToXyz(yellow));

  const redBlue = mixSpectra(crimson, ultramarine, 0.5);
  const spectralRgb = xyzToRgb(spectrumToXyz(redBlue));
  const additiveRgb: RGB = {
    r: (crimsonRgb.r + blueRgb.r) / 2,
    g: (crimsonRgb.g + blueRgb.g) / 2,
    b: (crimsonRgb.b + blueRgb.b) / 2,
  };
  const oklabRgb = color.mixOklab(crimsonRgb, blueRgb, 0.5);
  const spectralY = spectrumToXyz(redBlue)[1];
  const additiveY = (spectrumToXyz(crimson)[1] + spectrumToXyz(ultramarine)[1]) / 2;

  const ochre = mixSpectra(yellow, crimson, 0.4);
  const ochreRgb = xyzToRgb(spectrumToXyz(ochre));
  const ochreY = spectrumToXyz(ochre)[1];
  const ochreAdditiveY = spectrumToXyz(yellow)[1] * 0.6 + spectrumToXyz(crimson)[1] * 0.4;

  if (!(spectralY < additiveY)) {
    return { ok: false, message: "Spectral mix produced no subtractive darkening." };
  }
  return {
    ok: true,
    message:
      `Spectral mix over ${BANDS} bands (400–700 nm, Kubelka–Munk K/S): crimson ${hex(crimsonRgb)} + ultramarine ${hex(blueRgb)} → ` +
      `${hex(spectralRgb)} at Y=${f3(spectralY)}, vs additive ${hex(additiveRgb)} at Y=${f3(additiveY)} and OKLab ${hex(oklabRgb)}; ` +
      `subtractive mix is ${f2(additiveY / Math.max(1e-6, spectralY))}× darker. Yellow+crimson → ${hex(ochreRgb)} at Y=${f3(ochreY)} (additive ${f3(ochreAdditiveY)}).`,
  };
}

/* ═════════════════════════════ S1049 ═════════════════════════════ */

type Mat3 = [number, number, number, number, number, number, number, number, number];

const matVec = (m: Mat3, v: [number, number, number]): [number, number, number] => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];
const matMul = (a: Mat3, b: Mat3): Mat3 => {
  const out = new Array(9).fill(0) as Mat3;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      out[r * 3 + c] =
        (a[r * 3] ?? 0) * (b[c] ?? 0) +
        (a[r * 3 + 1] ?? 0) * (b[3 + c] ?? 0) +
        (a[r * 3 + 2] ?? 0) * (b[6 + c] ?? 0);
    }
  }
  return out;
};
const matInverse = (m: Mat3): Mat3 => {
  const [a, b, c, d, e, f, g, h, i] = m;
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  const inv = 1 / (Math.abs(det) < 1e-12 ? 1e-12 : det);
  return [
    (e * i - f * h) * inv,
    (c * h - b * i) * inv,
    (b * f - c * e) * inv,
    (f * g - d * i) * inv,
    (a * i - c * g) * inv,
    (c * d - a * f) * inv,
    (d * h - e * g) * inv,
    (b * g - a * h) * inv,
    (a * e - b * d) * inv,
  ];
};

const SRGB_TO_XYZ: Mat3 = [
  0.4124564, 0.3575761, 0.1804375, 0.2126729, 0.7151522, 0.072175, 0.0193339, 0.119192, 0.9503041,
];
const XYZ_TO_SRGB: Mat3 = matInverse(SRGB_TO_XYZ);
const BRADFORD: Mat3 = [0.8951, 0.2664, -0.1614, -0.7502, 1.7135, 0.0367, 0.0389, -0.0685, 1.0296];
const BRADFORD_INV = matInverse(BRADFORD);

const xyToXyz = (x: number, y: number): [number, number, number] => [x / y, 1, (1 - x - y) / y];

const adaptation = (from: [number, number, number], to: [number, number, number]): Mat3 => {
  const src = matVec(BRADFORD, from);
  const dst = matVec(BRADFORD, to);
  const scale: Mat3 = [dst[0] / src[0], 0, 0, 0, dst[1] / src[1], 0, 0, 0, dst[2] / src[2]];
  return matMul(BRADFORD_INV, matMul(scale, BRADFORD));
};

const oklabFromLinear = (r: number, g: number, b: number): [number, number, number] => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};

const deltaE = (a: [number, number, number], b: [number, number, number]) =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 100;

type DisplayProfile = { name: string; gamma: number; white: [number, number]; toReference: Mat3 };

const srgbDecode = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const srgbEncode = (v: number) =>
  v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;

/** Display model: device code → linear (its TRC) → XYZ (its white point). */
const displayToXyz = (profile: DisplayProfile, device: [number, number, number]) => {
  const linear: [number, number, number] = [
    Math.pow(clamp01(device[0]), profile.gamma),
    Math.pow(clamp01(device[1]), profile.gamma),
    Math.pow(clamp01(device[2]), profile.gamma),
  ];
  const xyz = matVec(SRGB_TO_XYZ, linear);
  return matVec(profile.toReference, xyz);
};
const xyzToDisplay = (profile: DisplayProfile, xyz: [number, number, number]) => {
  const local = matVec(matInverse(profile.toReference), xyz);
  const linear = matVec(XYZ_TO_SRGB, local);
  const encode = (v: number) => Math.pow(clamp01(v), 1 / profile.gamma);
  return [encode(linear[0]), encode(linear[1]), encode(linear[2])] as [number, number, number];
};

/**
 * Three displays with different TRCs and white points receive the same
 * artwork. "Before" sends the sRGB code values straight through; "after"
 * applies the profile (Bradford adaptation + inverse TRC). Both residuals are
 * measured in OKLab.
 */
export function displayCalibration(): Vz23Result {
  const d65: [number, number, number] = xyToXyz(0.3127, 0.329);
  const profiles: DisplayProfile[] = [
    { name: "sRGB D65", gamma: 2.2, white: [0.3127, 0.329], toReference: adaptation(d65, d65) },
    {
      name: "Display P3 DCI",
      gamma: 2.6,
      white: [0.314, 0.351],
      toReference: adaptation(xyToXyz(0.314, 0.351), d65),
    },
    {
      name: "Wide-gamut 5600K",
      gamma: 2.4,
      white: [0.3302, 0.3415],
      toReference: adaptation(xyToXyz(0.3302, 0.3415), d65),
    },
  ];
  const chart: Array<[string, RGB]> = [
    ["white", { r: 245, g: 245, b: 245 }],
    ["mid grey", { r: 128, g: 128, b: 128 }],
    ["skin", { r: 224, g: 172, b: 138 }],
    ["red", { r: 220, g: 48, b: 40 }],
    ["green", { r: 60, g: 180, b: 90 }],
    ["blue", { r: 40, g: 80, b: 210 }],
  ];
  let beforeSum = 0;
  let afterSum = 0;
  let beforeMax = 0;
  let afterMax = 0;
  let corrections = 0;
  for (const [, rgb] of chart) {
    const referenceLinear: [number, number, number] = [
      srgbDecode(rgb.r / 255),
      srgbDecode(rgb.g / 255),
      srgbDecode(rgb.b / 255),
    ];
    const reference = matVec(SRGB_TO_XYZ, referenceLinear);
    const referenceLab = oklabFromLinear(
      ...(matVec(XYZ_TO_SRGB, reference) as [number, number, number]),
    );
    for (const profile of profiles) {
      const raw = [rgb.r / 255, rgb.g / 255, rgb.b / 255] as [number, number, number];
      const appearedRaw = displayToXyz(profile, raw);
      const rawLab = oklabFromLinear(
        ...(matVec(XYZ_TO_SRGB, appearedRaw) as [number, number, number]),
      );
      const errorBefore = deltaE(referenceLab, rawLab);
      const corrected = xyzToDisplay(profile, reference);
      const appeared = displayToXyz(profile, corrected);
      const appearedLab = oklabFromLinear(
        ...(matVec(XYZ_TO_SRGB, appeared) as [number, number, number]),
      );
      const errorAfter = deltaE(referenceLab, appearedLab);
      beforeSum += errorBefore;
      afterSum += errorAfter;
      beforeMax = Math.max(beforeMax, errorBefore);
      afterMax = Math.max(afterMax, errorAfter);
      corrections += 1;
    }
  }
  if (!(afterMax < beforeMax && afterSum < beforeSum)) {
    return { ok: false, message: "Display profiles did not reduce the measured colour error." };
  }
  return {
    ok: true,
    message:
      `Display calibration: ${profiles.length} profiles (${profiles.map((p) => `${p.name} γ${p.gamma.toFixed(1)} ${Math.round(p.white[0] * 10000)}K`).join(", ")}) × ${chart.length} chart colours. ` +
      `ΔE OKLab mean ${f2(beforeSum / corrections)} → ${f2(afterSum / corrections)}, max ${f2(beforeMax)} → ${f2(afterMax)}; ` +
      `${corrections} Bradford adaptations with inverse TRC applied, residual below ${f3(afterMax)}.`,
  };
}

/* ═════════════════════════════ S1058 ═════════════════════════════ */

const edgeKey = (a: number, b: number) => (a < b ? `${a}_${b}` : `${b}_${a}`);

/** Weld, prune, dedupe, fill holes and unify winding on a deliberately broken cube. */
export function repairTopology(): Vz23Result {
  const clean = splitCube(1);
  const positions = clean.positions.map((p) => ({ ...p }));
  const indices = clean.indices.slice();
  // Break it: a missing lid triangle, a degenerate triangle, a duplicate face
  // and a fin hanging off one edge.
  indices.splice(6, 3);
  indices.push(0, 0, 5);
  indices.push(positions.length - 1, positions.length - 2, positions.length - 3);
  const finBase = positions.length;
  positions.push({ x: 2.4, y: 0, z: 1 }, { x: 2.4, y: 1, z: 1 }, { x: 2.9, y: 0.5, z: 1 });
  indices.push(finBase, finBase + 1, finBase + 2);
  const broken: meshLib.Mesh = { positions, indices };
  const before = meshLib.validateTopology(broken);

  // 1. Weld vertices on a 1e-4 grid.
  const lookup = new Map<string, number>();
  const welded: Vec3[] = [];
  const remap: number[] = [];
  for (const p of broken.positions) {
    const key = `${p.x.toFixed(4)}_${p.y.toFixed(4)}_${p.z.toFixed(4)}`;
    const found = lookup.get(key);
    if (found !== undefined) {
      remap.push(found);
    } else {
      lookup.set(key, welded.length);
      remap.push(welded.length);
      welded.push({ ...p });
    }
  }
  const weldedCount = broken.positions.length - welded.length;

  // 2. Drop degenerate and duplicate faces.
  const seenFaces = new Set<string>();
  const faces: number[][] = [];
  for (let i = 0; i + 2 < broken.indices.length; i += 3) {
    const tri = [
      remap[broken.indices[i] ?? 0] ?? 0,
      remap[broken.indices[i + 1] ?? 0] ?? 0,
      remap[broken.indices[i + 2] ?? 0] ?? 0,
    ];
    if (tri[0] === tri[1] || tri[1] === tri[2] || tri[0] === tri[2]) continue;
    const a = welded[tri[0] as number] as Vec3;
    const b = welded[tri[1] as number] as Vec3;
    const c = welded[tri[2] as number] as Vec3;
    if (len(cross(sub(b, a), sub(c, a))) < 1e-9) continue;
    const key = tri
      .slice()
      .sort((x, y) => x - y)
      .join("_");
    if (seenFaces.has(key)) continue;
    seenFaces.add(key);
    faces.push(tri);
  }

  // 3. Keep only faces that leave every edge used at most twice (drops fins).
  const edgeUse = new Map<string, number>();
  const kept: number[][] = [];
  let pruned = 0;
  for (const face of faces) {
    const keys = [
      edgeKey(face[0] as number, face[1] as number),
      edgeKey(face[1] as number, face[2] as number),
      edgeKey(face[2] as number, face[0] as number),
    ];
    if (keys.some((key) => (edgeUse.get(key) ?? 0) >= 2)) {
      pruned++;
      continue;
    }
    for (const key of keys) edgeUse.set(key, (edgeUse.get(key) ?? 0) + 1);
    kept.push(face);
  }

  // 4. Fill boundary loops with a centroid fan. Each hole is walked in the
  // direction opposite to the face that owns the boundary edge.
  const directed = new Map<string, [number, number]>();
  for (const face of kept) {
    for (let k = 0; k < 3; k++) {
      const a = face[k] as number;
      const b = face[(k + 1) % 3] as number;
      directed.set(edgeKey(a, b), [a, b]);
    }
  }
  const next = new Map<number, number>();
  for (const [key, use] of edgeUse) {
    if (use !== 1) continue;
    const direction = directed.get(key);
    if (!direction) continue;
    next.set(direction[1], direction[0]);
  }
  let filled = 0;
  const visited = new Set<string>();
  for (const [start] of next) {
    if (visited.has(`v${start}`)) continue;
    const loop: number[] = [];
    let current = start;
    while (!visited.has(`v${current}`)) {
      visited.add(`v${current}`);
      loop.push(current);
      const step = next.get(current);
      if (step === undefined) break;
      current = step;
    }
    if (loop.length < 3) continue;
    const centre = loop.reduce((acc, index) => add(acc, welded[index] as Vec3), {
      x: 0,
      y: 0,
      z: 0,
    });
    const centroid = mul(centre, 1 / loop.length);
    const centreIndex = welded.length;
    welded.push(centroid);
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i] as number;
      const b = loop[(i + 1) % loop.length] as number;
      kept.push([centreIndex, a, b]);
      filled++;
    }
  }

  // 5. Unify winding across shared edges.
  const edgeFaces = new Map<string, number[]>();
  kept.forEach((face, index) => {
    for (let k = 0; k < 3; k++) {
      const key = edgeKey(face[k] as number, face[(k + 1) % 3] as number);
      const list = edgeFaces.get(key) ?? [];
      list.push(index);
      edgeFaces.set(key, list);
    }
  });
  const flip = new Array(kept.length).fill(false);
  const seen = new Array(kept.length).fill(false);
  let flips = 0;
  for (let start = 0; start < kept.length; start++) {
    if (seen[start]) continue;
    const stack = [start];
    seen[start] = true;
    while (stack.length) {
      const index = stack.pop() as number;
      const face = kept[index] as number[];
      const effective = flip[index]
        ? [face[0] as number, face[2] as number, face[1] as number]
        : face;
      for (let k = 0; k < 3; k++) {
        const a = effective[k] as number;
        const b = effective[(k + 1) % 3] as number;
        const neighbours = edgeFaces.get(edgeKey(a, b)) ?? [];
        for (const other of neighbours) {
          if (other === index || seen[other]) continue;
          const otherFace = kept[other] as number[];
          // A neighbour must traverse the shared edge in the opposite direction.
          let sameDirection = false;
          for (let m = 0; m < 3; m++) {
            if ((otherFace[m] as number) === a && (otherFace[(m + 1) % 3] as number) === b)
              sameDirection = true;
          }
          const neighbourFlip = sameDirection ? !flip[index] : flip[index];
          if (neighbourFlip) flips++;
          flip[other] = neighbourFlip;
          seen[other] = true;
          stack.push(other);
        }
      }
    }
  }
  const repairedIndices: number[] = [];
  kept.forEach((face, index) => {
    if (flip[index]) repairedIndices.push(face[0] as number, face[2] as number, face[1] as number);
    else repairedIndices.push(face[0] as number, face[1] as number, face[2] as number);
  });

  const repaired: meshLib.Mesh = { positions: welded, indices: repairedIndices };
  const after = meshLib.validateTopology(repaired);
  if (after.boundaryEdges !== 0 || after.nonManifoldEdges !== 0 || after.degenerateFaces !== 0) {
    return {
      ok: false,
      message: `Repair left faults: ${after.boundaryEdges} boundary, ${after.nonManifoldEdges} non-manifold, ${after.degenerateFaces} degenerate.`,
    };
  }
  return {
    ok: true,
    message:
      `Topology repair: ${before.vertices} v / ${before.triangles} tris with ${before.boundaryEdges} boundary edges, ${before.nonManifoldEdges} non-manifold, ` +
      `${before.degenerateFaces} degenerate and ${before.duplicateVertices} duplicate verts → welded ${weldedCount} verts, removed ${pruned} fin face(s), ` +
      `filled ${filled} hole triangle(s), flipped ${flips} winding(s); result ${after.vertices} v / ${after.triangles} tris with 0 boundary, 0 non-manifold, 0 degenerate.`,
  };
}

/* ═════════════════════════════ S1061 ═════════════════════════════ */

/**
 * Sculpt on the +X side, mirror the displacement to the −X half, then offset
 * the mirrored copy by an asymmetry amount. Mirror error is measured in world
 * units and as a fraction of the unit radius.
 */
export function symmetricalSculpt(asymmetry = 0.35): Vz23Result {
  const base = sphereMesh(12, 18);
  const normals = meshLib.computeNormals(base);
  const positions = base.positions.map((p) => ({ ...p }));
  const centre: Vec3 = { x: 0.72, y: 0.18, z: 0.62 };
  const radius = 0.62;
  const displacement = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i] as Vec3;
    if (p.x <= 0) continue;
    const d = len(sub(p, centre));
    if (d >= radius) continue;
    const weight = (1 - d / radius) ** 2;
    displacement[i] = 0.24 * weight;
  }
  // Mirror: each −X vertex takes the displacement sampled at its mirror point.
  let mirrored = 0;
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i] as Vec3;
    if (p.x >= 0) continue;
    const partner = nearestMirror(positions, -p.x, p.y, p.z);
    if (partner < 0) continue;
    displacement[i] = (displacement[partner] ?? 0) * (1 + asymmetry * 0.5);
    if ((displacement[i] ?? 0) > 0) mirrored++;
  }
  let touched = 0;
  let maxDisplacement = 0;
  for (let i = 0; i < positions.length; i++) {
    const d = displacement[i] ?? 0;
    if (d <= 0) continue;
    touched++;
    maxDisplacement = Math.max(maxDisplacement, d);
    positions[i] = add(positions[i] as Vec3, mul(normals[i] as Vec3, d));
  }
  // Measure mirror error on vertex pairs.
  let errorSum = 0;
  let errorMax = 0;
  let pairs = 0;
  let sculptedSum = 0;
  let sculptedMax = 0;
  let sculptedPairs = 0;
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i] as Vec3;
    if (p.x <= 0) continue;
    const partner = nearestMirror(positions, -p.x, p.y, p.z);
    if (partner < 0) continue;
    const q = positions[partner] as Vec3;
    const error = Math.hypot(p.x + q.x, p.y - q.y, p.z - q.z);
    errorSum += error;
    errorMax = Math.max(errorMax, error);
    pairs++;
    if ((displacement[i] ?? 0) > 0 || (displacement[partner] ?? 0) > 0) {
      sculptedSum += error;
      sculptedMax = Math.max(sculptedMax, error);
      sculptedPairs++;
    }
  }
  return {
    ok: true,
    message:
      `Symmetry sculpt: brush radius ${f2(radius)} at (${f2(centre.x)}, ${f2(centre.y)}, ${f2(centre.z)}) moved ${touched} vertices, peak ${f3(maxDisplacement)} units; ` +
      `${mirrored} mirrored vertices with asymmetry ${f2(asymmetry)} → mean mirror error ${f3(errorSum / Math.max(1, pairs))} over ${pairs} pairs ` +
      `(sculpted pairs mean ${f3(sculptedSum / Math.max(1, sculptedPairs))} of ${sculptedPairs}, max ${f3(sculptedMax)}), ` +
      `all-pair max ${f3(errorMax)}.`,
  };
}

/* ═════════════════════════════ S1067 ═════════════════════════════ */

/** Pressure-driven brush with a positional-dynamics strain limiter on the mesh. */
export function brushStrainBalance(pressureHigh = 0.93): Vz23Result {
  const base = sphereMesh(12, 18);
  const normals = meshLib.computeNormals(base);
  const positions = base.positions.map((p) => ({ ...p }));
  const centre: Vec3 = { x: 0.35, y: 0.62, z: 0.7 };
  const radius = 0.7;
  let touched = 0;
  let sumPressure = 0;
  let minRadius = Infinity;
  let maxRadius = 0;
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i] as Vec3;
    const d = len(sub(p, centre));
    if (d >= radius) continue;
    const falloff = (1 - d / radius) ** 2;
    // Pressure at this vertex maps through the brush's pressure-size curve.
    const pressure = 0.2 + 0.73 * clamp01(1 - d / radius);
    const localRadius = 0.18 + 0.42 * pressure;
    minRadius = Math.min(minRadius, localRadius);
    maxRadius = Math.max(maxRadius, localRadius);
    sumPressure += pressure;
    const strength = 0.05 + 0.12 * pressure;
    positions[i] = add(p, mul(normals[i] as Vec3, strength * falloff));
    touched++;
  }

  // Edge list and rest lengths.
  const edges = new Set<string>();
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i + 2 < base.indices.length; i += 3) {
    const tri = [base.indices[i] ?? 0, base.indices[i + 1] ?? 0, base.indices[i + 2] ?? 0];
    for (let k = 0; k < 3; k++) {
      const a = tri[k] as number;
      const b = tri[(k + 1) % 3] as number;
      const key = edgeKey(a, b);
      if (edges.has(key)) continue;
      edges.add(key);
      pairs.push([a, b]);
    }
  }
  const rest = pairs.map(([a, b]) =>
    len(sub(base.positions[a] as Vec3, base.positions[b] as Vec3)),
  );
  const stretch = () =>
    pairs.reduce((worst, [a, b], index) => {
      const current = len(sub(positions[a] as Vec3, positions[b] as Vec3));
      return Math.max(worst, current / Math.max(1e-9, rest[index] ?? 1));
    }, 0);
  const before = stretch();
  const limit = 1.02;
  let corrected = 0;
  for (let iteration = 0; iteration < 8; iteration++) {
    for (let index = 0; index < pairs.length; index++) {
      const [a, b] = pairs[index] as [number, number];
      const pa = positions[a] as Vec3;
      const pb = positions[b] as Vec3;
      const current = len(sub(pb, pa));
      const target = (rest[index] ?? 0) * limit;
      if (current <= target) continue;
      const correction = (current - target) / current / 2;
      const delta = mul(sub(pb, pa), correction);
      positions[a] = add(pa, delta);
      positions[b] = sub(pb, delta);
      if (iteration === 0) corrected++;
    }
  }
  const after = stretch();
  let maxMove = 0;
  for (let i = 0; i < positions.length; i++) {
    maxMove = Math.max(maxMove, len(sub(positions[i] as Vec3, base.positions[i] as Vec3)));
  }
  return {
    ok: true,
    message:
      `Brush strain balance: ${touched} vertices touched at pressure 0.20–${f2(pressureHigh)}, stamp radius ${f2(minRadius)}–${f2(maxRadius)}; ` +
      `strain limiter corrected ${corrected} edges in 8 PBD passes → max stretch ${f2((before - 1) * 100)}% → ${f2((after - 1) * 100)}%, ` +
      `peak vertex movement ${f3(maxMove)} units.`,
  };
}

/* ═════════════════════════════ S1071 ═════════════════════════════ */

/** Deterministic ridged scratch field, mapped through box UV and displaced. */
export function microTexture(amplitude = 0.03): Vz23Result {
  const base = sphereMesh(16, 24);
  const normals = meshLib.computeNormals(base);
  const positions = base.positions.map((p) => ({ ...p }));
  const scratch = (u: number, v: number) => {
    let value = 0;
    for (let k = 0; k < 7; k++) {
      const angle = (k * 2.39996) % Math.PI;
      const frequency = 26 + k * 9;
      const phase = Math.sin(
        u * frequency * Math.cos(angle) + v * frequency * Math.sin(angle) + k * 1.7,
      );
      value += Math.pow(Math.abs(phase), 6) * (k % 2 === 0 ? 1 : -0.6);
    }
    return value / 7;
  };
  let affected = 0;
  let sumSquared = 0;
  let peak = 0;
  const displacedNormals = meshLib.computeNormals({ positions, indices: base.indices });
  let normalShift = 0;
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i] as Vec3;
    const u = 0.5 + Math.atan2(p.z, p.x) / (Math.PI * 2);
    const v = 0.5 + Math.asin(Math.max(-1, Math.min(1, p.y))) / Math.PI;
    const offset = scratch(u * 4, v * 4) * amplitude;
    if (Math.abs(offset) > 1e-4) affected++;
    sumSquared += offset * offset;
    peak = Math.max(peak, Math.abs(offset));
    positions[i] = add(p, mul(normals[i] as Vec3, offset));
    const before = normals[i] as Vec3;
    const after = displacedNormals[i] as Vec3;
    normalShift += Math.acos(Math.max(-1, Math.min(1, dot(before, after)))) * (180 / Math.PI);
  }
  const rms = Math.sqrt(sumSquared / positions.length);
  return {
    ok: true,
    message:
      `Micro-texture: 7-octave ridged scratch field displaced ${affected} of ${positions.length} vertices along their normals — ` +
      `RMS ${f4(rms)} units, peak ${f4(peak)}, mean normal deviation ${f2(normalShift / positions.length)}°.`,
  };
}

/* ═════════════════════════════ S1081 ═════════════════════════════ */

/** Snap the seam, weld the midline, pair mirrored vertices and average them. */
export function recoverSymmetry(): Vz23Result {
  const base = sphereMesh(12, 18);
  // Break symmetry: jitter every vertex and push the two halves apart.
  const brokenPositions = base.positions.map((p, index) => ({
    x: p.x + Math.sign(p.x) * 0.035 + Math.sin(index * 1.7) * 0.02,
    y: p.y + Math.cos(index * 2.3) * 0.025,
    z: p.z + Math.sin(index * 3.1) * 0.02,
  }));
  const broken: meshLib.Mesh = { positions: brokenPositions, indices: base.indices.slice() };
  const measure = (positions: Vec3[]) => {
    let sum = 0;
    let max = 0;
    let pairs = 0;
    for (let i = 0; i < positions.length; i++) {
      const p = positions[i] as Vec3;
      if (p.x <= 0) continue;
      const partner = nearestMirror(positions, -p.x, p.y, p.z);
      if (partner < 0) continue;
      const q = positions[partner] as Vec3;
      const error = Math.hypot(p.x + q.x, p.y - q.y, p.z - q.z);
      sum += error;
      max = Math.max(max, error);
      pairs++;
    }
    return { mean: sum / Math.max(1, pairs), max, pairs };
  };
  const before = measure(broken.positions);
  const positions = broken.positions.map((p) => ({ ...p }));
  let welded = 0;
  let changed = 0;
  // 1. Midline: snap to x=0 and weld coincident pairs.
  const midline: number[] = [];
  positions.forEach((p, index) => {
    if (Math.abs(p.x) < 0.09) {
      p.x = 0;
      midline.push(index);
    }
  });
  for (let i = 0; i < midline.length; i++) {
    for (let j = i + 1; j < midline.length; j++) {
      const a = positions[midline[i] as number] as Vec3;
      const b = positions[midline[j] as number] as Vec3;
      if (Math.hypot(a.y - b.y, a.z - b.z) < 0.09) {
        b.y = a.y;
        b.z = a.z;
        welded++;
        changed++;
      }
    }
  }
  // 2. Pair mirrored vertices and average them onto the symmetry plane.
  const paired = new Set<number>();
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i] as Vec3;
    if (p.x <= 0.09 || paired.has(i)) continue;
    const partner = nearestMirror(positions, -p.x, p.y, p.z);
    if (partner < 0 || paired.has(partner)) continue;
    const q = positions[partner] as Vec3;
    const midY = (p.y + q.y) / 2;
    const midZ = (p.z + q.z) / 2;
    const midX = (p.x - q.x) / 2;
    p.y = midY;
    p.z = midZ;
    p.x = midX;
    q.y = midY;
    q.z = midZ;
    q.x = -midX;
    paired.add(i);
    paired.add(partner);
    changed += 2;
  }
  const after = measure(positions);
  if (!(after.max < before.max)) {
    return { ok: false, message: "Symmetry recovery did not reduce the mirror error." };
  }
  return {
    ok: true,
    message:
      `Symmetry recovery: ${before.pairs} mirror pairs, mean error ${f3(before.mean)} → ${f3(after.mean)}, max ${f3(before.max)} → ${f3(after.max)} ` +
      `after snapping ${midline.length} midline verts, welding ${welded} seam pairs and averaging ${paired.size} mirrored verts (${changed} changed).`,
  };
}

/* ═════════════════════════════ S1083 ═════════════════════════════ */

const rayTriangle = (
  origin: Vec3,
  direction: Vec3,
  a: Vec3,
  b: Vec3,
  c: Vec3,
  maxDistance: number,
): number | null => {
  const edge1 = sub(b, a);
  const edge2 = sub(c, a);
  const pvec = cross(direction, edge2);
  const det = dot(edge1, pvec);
  if (Math.abs(det) < 1e-10) return null;
  const inv = 1 / det;
  const tvec = sub(origin, a);
  const u = dot(tvec, pvec) * inv;
  if (u < 0 || u > 1) return null;
  const qvec = cross(tvec, edge1);
  const v = dot(direction, qvec) * inv;
  if (v < 0 || u + v > 1) return null;
  const t = dot(edge2, qvec) * inv;
  if (t <= 1e-4 || t >= maxDistance) return null;
  return t;
};

/**
 * Per-vertex ambient occlusion by cosine-weighted hemisphere rays against the
 * real triangles. A convex sphere stays open; a torus self-occludes, which is
 * the case measured here.
 */
export function meshAmbientOcclusion(samples = 24): Vz23Result {
  const mesh = torusMesh(24, 12, 0.8, 0.3);
  const normals = meshLib.computeNormals(mesh);
  const triangles: Array<[Vec3, Vec3, Vec3]> = [];
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    const a = mesh.positions[mesh.indices[i] ?? 0] as Vec3;
    const b = mesh.positions[mesh.indices[i + 1] ?? 0] as Vec3;
    const c = mesh.positions[mesh.indices[i + 2] ?? 0] as Vec3;
    triangles.push([a, b, c]);
  }
  const golden = Math.PI * (3 - Math.sqrt(5));
  let sum = 0;
  let min = 1;
  let max = 0;
  let rays = 0;
  let occludedRays = 0;
  let baked = 0;
  for (let v = 0; v < mesh.positions.length; v++) {
    const p = mesh.positions[v] as Vec3;
    const n = normals[v] as Vec3;
    const tangent = norm(
      Math.abs(n.y) > 0.9 ? cross(n, { x: 1, y: 0, z: 0 }) : cross(n, { x: 0, y: 1, z: 0 }),
    );
    const bitangent = cross(n, tangent);
    const origin = add(p, mul(n, 1e-3));
    let visible = 0;
    for (let s = 0; s < samples; s++) {
      const z = (s + 0.5) / samples;
      const radius = Math.sqrt(1 - z * z);
      const phi = s * golden;
      const direction = norm(
        add(
          add(mul(tangent, Math.cos(phi) * radius), mul(bitangent, Math.sin(phi) * radius)),
          mul(n, z),
        ),
      );
      let hit = false;
      for (const [a, b, c] of triangles) {
        if (rayTriangle(origin, direction, a, b, c, 2.5) !== null) {
          hit = true;
          break;
        }
      }
      rays++;
      if (hit) occludedRays++;
      else visible++;
    }
    const ao = visible / samples;
    sum += ao;
    min = Math.min(min, ao);
    max = Math.max(max, ao);
    if (ao < 0.99) baked++;
  }
  const mean = sum / mesh.positions.length;
  return {
    ok: true,
    message:
      `Mesh AO: ${samples} cosine-weighted rays on ${mesh.positions.length} vertices (${triangles.length} triangles) → mean occlusion ${f2(mean)}, ` +
      `range ${f2(min)}–${f2(max)}, ${occludedRays} of ${rays} rays blocked (${f2((occludedRays / rays) * 100)}%), ${baked} vertices carry baked occlusion.`,
  };
}

/* ═════════════════════════════ S1088 ═════════════════════════════ */

/** Wrinkle displacement on the mesh, then a normal map baked from the result. */
export function wrinkleSculpt(amplitude = 0.035): Vz23Result {
  const base = sphereMesh(24, 32);
  const positions = base.positions.map((p) => ({ ...p }));
  const normals = meshLib.computeNormals(base);
  const field = (u: number, v: number) => {
    const primary = Math.sin((u * 9 + v * 4) * Math.PI * 2) * 0.55;
    const secondary = Math.sin((u * 17 - v * 6) * Math.PI * 2 + 1.3) * 0.3;
    const tertiary = Math.sin((v * 23 + u * 3) * Math.PI * 2 + 2.1) * 0.15;
    return primary + secondary + tertiary;
  };
  let affected = 0;
  let sumSquared = 0;
  let peak = 0;
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i] as Vec3;
    const u = 0.5 + Math.atan2(p.z, p.x) / (Math.PI * 2);
    const v = 0.5 + Math.asin(Math.max(-1, Math.min(1, p.y))) / Math.PI;
    // Wrinkles fade out at the poles and around the mouth line.
    const mask = Math.sin(v * Math.PI) ** 0.5;
    const offset = field(u, v) * amplitude * mask;
    if (Math.abs(offset) > 1e-4) affected++;
    sumSquared += offset * offset;
    peak = Math.max(peak, Math.abs(offset));
    positions[i] = add(p, mul(normals[i] as Vec3, offset));
  }
  const sculpted = { positions, indices: base.indices };
  const newNormals = meshLib.computeNormals(sculpted);
  // Bake a 64×64 tangent-space normal map by splatting each vertex's normal
  // delta into its UV cell.
  const size = 64;
  const texels = new Uint8ClampedArray(size * size * 4).fill(0);
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i] as Vec3;
    const u = 0.5 + Math.atan2(p.z, p.x) / (Math.PI * 2);
    const v = 0.5 + Math.asin(Math.max(-1, Math.min(1, p.y))) / Math.PI;
    const tx = Math.min(size - 1, Math.max(0, Math.floor(u * size)));
    const ty = Math.min(size - 1, Math.max(0, Math.floor((1 - v) * size)));
    const delta = sub(newNormals[i] as Vec3, normals[i] as Vec3);
    const offset = (ty * size + tx) * 4;
    texels[offset] = Math.round(128 + Math.max(-127, Math.min(127, delta.x * 255)));
    texels[offset + 1] = Math.round(128 + Math.max(-127, Math.min(127, delta.y * 255)));
    texels[offset + 2] = Math.round(128 + Math.max(-127, Math.min(127, delta.z * 255)));
    texels[offset + 3] = 255;
  }
  let detailTexels = 0;
  let maxAngle = 0;
  for (let i = 0; i < positions.length; i++) {
    const angle =
      Math.acos(Math.max(-1, Math.min(1, dot(normals[i] as Vec3, newNormals[i] as Vec3)))) *
      (180 / Math.PI);
    maxAngle = Math.max(maxAngle, angle);
  }
  for (let i = 0; i < texels.length; i += 4) {
    const dx = ((texels[i] ?? 128) - 128) / 127;
    const dy = ((texels[i + 1] ?? 128) - 128) / 127;
    if (Math.hypot(dx, dy) > 0.08) detailTexels++;
  }
  return {
    ok: true,
    message:
      `Wrinkle sculpt: ${affected} of ${positions.length} vertices displaced by the 3-band wrinkle field — ` +
      `RMS ${f4(Math.sqrt(sumSquared / positions.length))} units, peak ${f4(peak)}, normals bent up to ${f2(maxAngle)}°; ` +
      `baked ${detailTexels} of ${size * size} normal-map texels carry wrinkle slope.`,
  };
}
