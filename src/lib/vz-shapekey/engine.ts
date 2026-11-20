/**
 * Group E — 2D vector shape keys, deformation and the vector frame renderer.
 *
 * The studio already stores editable vector paths on stage layers
 * (`StageLayer.paths`) and draws them as SVG. What did not exist is the model
 * that sits between those drawings and the canvas:
 *
 *  - **shape keys**: an alternate drawing of the same path plus a weight, so two
 *    drawings produce a real, inspectable inbetween instead of a third copy;
 *  - **deformers**: a non-destructive stack (bend, twist, stretch, taper, flare,
 *    inflate and control lattices) evaluated at draw time;
 *  - **vector frames**: per-frame drawings for the frame-by-frame engine;
 *  - **a rasteriser**: the same evaluated geometry drawn into an RGBA buffer and
 *    encoded as a PNG, so a run can show exactly what the canvas draws.
 *
 * Everything here is pure and deterministic: no canvas, no GPU, no DOM. All
 * coordinates are stage-% (0–100 on both axes), matching `VecShape`.
 */
import type {
  PathPoint,
  StageLayer,
  VecDeformer,
  VecLattice,
  VecShape,
  VecShapeKey,
} from "../animation-studio/types";
import type { Img } from "../vz-batch3/imaging";
import { pngDataUrl } from "../vz-shade/png";

export interface Pt {
  x: number;
  y: number;
}

export interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const clamp01 = (n: number) => clamp(n, 0, 1);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Cubic Bézier point, matching the control-point convention of `pathD`. */
function cubicAt(a: number, c1: number, c2: number, b: number, t: number): number {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * c1 + 3 * u * t * t * c2 + t * t * t * b;
}

function handleOut(a: PathPoint, b: PathPoint): Pt {
  return a.h1 ? { x: a.h1.x, y: a.h1.y } : { x: a.x + (b.x - a.x) / 3, y: a.y + (b.y - a.y) / 3 };
}

function handleIn(a: PathPoint, b: PathPoint): Pt {
  return b.h2 ? { x: b.h2.x, y: b.h2.y } : { x: b.x - (b.x - a.x) / 3, y: b.y - (b.y - a.y) / 3 };
}

/**
 * Polyline approximation of a shape's path in stage-%.
 * Rect/ellipse primitives are expanded to their four/extreme anchors so the
 * renderer and the deformer see the same geometry the SVG outline has.
 */
export function flattenShape(shape: VecShape, steps = 10): Pt[] {
  if (shape.kind === "rect" && shape.points.length >= 2) {
    const a = shape.points[0]!;
    const b = shape.points[1]!;
    return [
      { x: a.x, y: a.y },
      { x: b.x, y: a.y },
      { x: b.x, y: b.y },
      { x: a.x, y: b.y },
    ];
  }
  if (shape.kind === "ellipse" && shape.points.length >= 2) {
    const c = shape.points[0]!;
    const r = shape.points[1]!;
    const rx = Math.abs(c.x - r.x);
    const ry = Math.abs(c.y - r.y);
    const out: Pt[] = [];
    const N = Math.max(16, steps * 4);
    for (let i = 0; i < N; i += 1) {
      const angle = (i / N) * Math.PI * 2;
      out.push({ x: c.x + Math.cos(angle) * rx, y: c.y + Math.sin(angle) * ry });
    }
    return out;
  }
  const points = shape.points;
  if (points.length < 2) return points.map((p) => ({ x: p.x, y: p.y }));
  const segments = shape.closed && points.length > 2 ? points.length : points.length - 1;
  const out: Pt[] = [];
  for (let i = 0; i < segments; i += 1) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    const c1 = handleOut(a, b);
    const c2 = handleIn(a, b);
    out.push({ x: a.x, y: a.y });
    for (let s = 1; s < steps; s += 1) {
      const t = s / steps;
      out.push({ x: cubicAt(a.x, c1.x, c2.x, b.x, t), y: cubicAt(a.y, c1.y, c2.y, b.y, t) });
    }
  }
  /* A closed outline already ends at the first anchor through its samples;
     an open one needs its final endpoint. */
  if (!(shape.closed && points.length > 2)) {
    const last = points[points.length - 1]!;
    out.push({ x: last.x, y: last.y });
  }
  return out;
}

export function boundsOf(points: Pt[]): Bounds {
  if (!points.length) return { x0: 0, y0: 0, x1: 100, y1: 100 };
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of points) {
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  return { x0, y0, x1, y1 };
}

/**
 * Resample a polyline to `count` points spaced evenly by arc length. Open paths
 * keep both endpoints; closed paths wrap. This is what makes two drawings with
 * unrelated anchor counts correspondent, so an inbetween is not just a lerp of
 * whichever anchors happen to line up.
 */
export function resamplePolyline(points: Pt[], count: number, closed: boolean): Pt[] {
  const n = Math.max(2, Math.round(count));
  const path = closed && points.length > 2 ? [...points, points[0]!] : points;
  if (path.length < 2) return Array.from({ length: n }, () => ({ ...(path[0] ?? { x: 0, y: 0 }) }));
  const lengths: number[] = [0];
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    total += Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.y - path[i - 1]!.y);
    lengths.push(total);
  }
  const out: Pt[] = [];
  const span = closed ? n : n - 1;
  for (let i = 0; i < n; i += 1) {
    const target = total > 0 ? (i / Math.max(1, span)) * total : 0;
    let seg = 1;
    while (seg < lengths.length - 1 && lengths[seg]! < target) seg += 1;
    const l0 = lengths[seg - 1]!;
    const l1 = lengths[seg]!;
    const t = l1 > l0 ? (target - l0) / (l1 - l0) : 0;
    const a = path[seg - 1]!;
    const b = path[seg]!;
    out.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
  }
  return out;
}

/** Blend two drawings at `t` into a new shape that keeps `style` of the target. */
export function blendShapes(a: VecShape, b: VecShape, t: number, id?: string): VecShape {
  const count = Math.max(a.points.length, b.points.length, 2);
  const pa = resamplePolyline(flattenShape(a, 4), count, a.closed);
  const pb = resamplePolyline(flattenShape(b, 4), count, b.closed);
  const points: PathPoint[] = pa.map((p, index) => {
    const q = pb[index] ?? p;
    return {
      id: `${id ?? "sk"}_p${index}`,
      x: lerp(p.x, q.x, clamp01(t)),
      y: lerp(p.y, q.y, clamp01(t)),
    };
  });
  return {
    ...b,
    id: id ?? `sk_inbetween_${Date.now().toString(36)}`,
    kind: "freeform",
    points,
  };
}

/** Target anchors of one shape key, resampled to the base path's anchor count. */
export function keyPointsFor(shape: VecShape, key: VecShapeKey): PathPoint[] {
  const count = Math.max(2, shape.points.length);
  const sampled = resamplePolyline(
    flattenShape({ ...shape, points: key.points } as VecShape, 3),
    count,
    shape.closed,
  );
  return sampled.map((point, index) => {
    const id = shape.points[index]?.id ?? `sk_p${index}`;
    const base = shape.points[index];
    const pressure = base?.pressure;
    return {
      id,
      x: point.x,
      y: point.y,
      ...(pressure === undefined ? {} : { pressure }),
    };
  });
}

/**
 * Evaluate a path with its shape keys: every key pulls the base anchors toward
 * its own drawing by its weight. Weights above 1 are clamped, so the result is
 * always a real drawing between the base and the keyed shape.
 */
export function applyShapeKeys(shape: VecShape, keys: VecShapeKey[] | undefined): VecShape {
  const active = (keys ?? []).filter((key) => key.weight > 0 && key.points.length > 1);
  if (!active.length) return shape;
  let points: PathPoint[] = shape.points.map((p) => ({ ...p }));
  for (const key of active) {
    const target = keyPointsFor(shape, key);
    const w = clamp01(key.weight);
    points = points.map((point, index) => {
      const t = target[index] ?? point;
      return { ...point, x: lerp(point.x, t.x, w), y: lerp(point.y, t.y, w) };
    });
  }
  return { ...shape, points };
}

/** Deterministic control offsets for a lattice, so a deformer needs no setup. */
export function latticeOffsets(cols: number, rows: number, amount: number): Array<Pt> {
  const c = Math.max(1, Math.round(cols));
  const r = Math.max(1, Math.round(rows));
  const out: Array<Pt> = [];
  for (let row = 0; row <= r; row += 1) {
    for (let col = 0; col <= c; col += 1) {
      const u = col / c;
      const v = row / r;
      out.push({
        x: Math.sin(Math.PI * u) * Math.cos(Math.PI * v) * (amount / 10),
        y: Math.sin(Math.PI * v) * Math.cos(Math.PI * u) * (amount / 10),
      });
    }
  }
  return out;
}

function latticePoint(
  p: Pt,
  lattice: VecLattice,
  bounds: Bounds,
  amount: number,
  smooth: boolean,
): Pt {
  const cols = Math.max(1, Math.round(lattice.cols));
  const rows = Math.max(1, Math.round(lattice.rows));
  const width = bounds.x1 - bounds.x0 || 1;
  const height = bounds.y1 - bounds.y0 || 1;
  const u = clamp01((p.x - bounds.x0) / width) * cols;
  const v = clamp01((p.y - bounds.y0) / height) * rows;
  const col = Math.min(cols - 1, Math.floor(u));
  const row = Math.min(rows - 1, Math.floor(v));
  let fu = u - col;
  let fv = v - row;
  if (smooth) {
    fu = fu * fu * (3 - 2 * fu);
    fv = fv * fv * (3 - 2 * fv);
  }
  const at = (c: number, r: number): Pt => lattice.offsets[r * (cols + 1) + c] ?? { x: 0, y: 0 };
  const x0 = lerp(at(col, row).x, at(col + 1, row).x, fu);
  const x1 = lerp(at(col, row + 1).x, at(col + 1, row + 1).x, fu);
  const y0 = lerp(at(col, row).y, at(col + 1, row).y, fu);
  const y1 = lerp(at(col, row + 1).y, at(col + 1, row + 1).y, fu);
  const k = amount / 100;
  return { x: p.x + lerp(x0, x1, fv) * k, y: p.y + lerp(y0, y1, fv) * k };
}

/** Apply one deformer to a point, using the drawing's own bounds as the frame. */
export function deformPoint(p: Pt, deformer: VecDeformer, bounds: Bounds): Pt {
  const amount = Number.isFinite(deformer.amount) ? deformer.amount : 0;
  const width = bounds.x1 - bounds.x0 || 1;
  const height = bounds.y1 - bounds.y0 || 1;
  const cx = (bounds.x0 + bounds.x1) / 2;
  const cy = (bounds.y0 + bounds.y1) / 2;
  const nx = (p.x - cx) / (width / 2);
  const ny = (p.y - cy) / (height / 2);
  switch (deformer.kind) {
    case "bend":
      return { x: p.x + Math.sin(ny * Math.PI) * (amount / 10), y: p.y };
    case "twist": {
      const angle = ((ny + 1) * 0.5 * amount * Math.PI) / 180;
      return {
        x: cx + (p.x - cx) * Math.cos(angle) - (p.y - cy) * Math.sin(angle),
        y: cy + (p.x - cx) * Math.sin(angle) + (p.y - cy) * Math.cos(angle),
      };
    }
    case "stretch":
      return { x: p.x, y: cy + ny * (1 + amount / 100) * (height / 2) };
    case "taper":
      return { x: cx + nx * (1 + ((ny + 1) * 0.5 * amount) / 200) * (width / 2), y: p.y };
    case "flare":
      return { x: cx + nx * (1 + (Math.abs(ny) * amount) / 200) * (width / 2), y: p.y };
    case "warp":
      return {
        x: p.x + Math.sin((ny + 1) * Math.PI) * (amount / 20),
        y: p.y + Math.sin((nx + 1) * Math.PI * 2) * (amount / 12),
      };
    case "inflate": {
      const radius = Math.hypot(nx, ny) || 1;
      const push = (amount / 100) * radius;
      return { x: cx + nx * (1 + push) * (width / 2), y: cy + ny * (1 + push) * (height / 2) };
    }
    case "grid":
    case "lattice":
    case "cage":
    case "ffd": {
      const lattice =
        deformer.lattice ??
        ({ cols: 3, rows: 3, offsets: latticeOffsets(3, 3, amount) } satisfies VecLattice);
      return latticePoint(p, lattice, bounds, amount, deformer.kind === "ffd");
    }
    default:
      return p;
  }
}

/**
 * Evaluate a deformer stack over arbitrary points.
 *
 * Bounds are computed from the incoming geometry once, so every deformer in the
 * stack works in the same frame instead of re-normalising after each step.
 */
export function deformPoints(points: Pt[], deformers: VecDeformer[] | undefined): Pt[] {
  const stack = deformers ?? [];
  if (!stack.length) return points.map((p) => ({ ...p }));
  const bounds = boundsOf(points);
  return points.map((point) =>
    stack.reduce((p, deformer) => deformPoint(p, deformer, bounds), point),
  );
}

/** Deform a shape's anchors (handles are offset with their anchor). */
export function deformShape(shape: VecShape, deformers: VecDeformer[] | undefined): VecShape {
  const stack = deformers ?? [];
  if (!stack.length) return shape;
  const bounds = boundsOf(flattenShape(shape, 4));
  const move = (p: Pt): Pt => stack.reduce((q, deformer) => deformPoint(q, deformer, bounds), p);
  return {
    ...shape,
    points: shape.points.map((point) => {
      const moved = move({ x: point.x, y: point.y });
      const out = point.h1 ? move(point.h1) : null;
      const into = point.h2 ? move(point.h2) : null;
      return {
        ...point,
        x: moved.x,
        y: moved.y,
        ...(out ? { h1: out } : {}),
        ...(into ? { h2: into } : {}),
      };
    }),
  };
}

/** Vector drawings stored on a specific frame (frame-by-frame vector engine). */
export function frameShapes(layer: StageLayer, frame: number): VecShape[] | null {
  const hit = (layer.vecFrames ?? []).find((entry) => entry.frame === frame);
  return hit
    ? hit.shapes.map((shape) => ({ ...shape, points: shape.points.map((p) => ({ ...p })) }))
    : null;
}

/**
 * The geometry the canvas draws for a layer at a frame:
 * stored vector frame → base paths → shape keys → deformer stack.
 * The stored `paths` are never modified.
 */
export function layerShapesAt(layer: StageLayer, frame = 0): VecShape[] {
  const stored = frameShapes(layer, Math.round(frame));
  const base = stored ?? layer.paths;
  const keyed = base.map((shape) => applyShapeKeys(shape, layer.shapeKeys));
  return keyed.map((shape) => deformShape(shape, layer.deformers));
}

/* ── rasteriser ─────────────────────────────────────────────────────── */

export interface RenderSpec {
  width?: number;
  height?: number;
  /** Background as a CSS-ish colour; `null`/undefined leaves the frame transparent. */
  background?: string | null;
  /** Fill alpha for filled shapes (the stage canvas paints fills at 25%). */
  fillAlpha?: number;
}

export interface FrameRender {
  img: Img;
  url: string;
  /** Pixels with any ink on them — the measurement every row reports. */
  coverage: number;
  bounds: Bounds;
}

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(c: number): number {
  const v = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
  return clamp01(v) * 255;
}

function oklchToRgb(l: number, c: number, hDeg: number): [number, number, number] {
  const h = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l3 = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m3 = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s3 = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const r = 4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const g = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const bl = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3;
  return [linearToSrgb(r), linearToSrgb(g), linearToSrgb(bl)];
}

/** Parse the colour strings the studio stores (hex, rgb(), oklch/oklab). */
export function parseColor(
  value: string | undefined,
  fallback = "#d8a03a",
): [number, number, number] {
  const text = (value ?? "").trim();
  if (!text) return parseColor(fallback, "#ffffff");
  const hex = /^#([0-9a-f]{3,8})$/i.exec(text);
  if (hex) {
    const digits = hex[1]!;
    if (digits.length === 3 || digits.length === 4) {
      return [
        parseInt(digits[0]! + digits[0]!, 16),
        parseInt(digits[1]! + digits[1]!, 16),
        parseInt(digits[2]! + digits[2]!, 16),
      ];
    }
    return [
      parseInt(digits.slice(0, 2), 16),
      parseInt(digits.slice(2, 4), 16),
      parseInt(digits.slice(4, 6), 16),
    ];
  }
  const rgb = /^rgba?\(([^)]+)\)$/i.exec(text);
  if (rgb) {
    const parts = rgb[1]!
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    if (parts.length >= 3 && parts.slice(0, 3).every((n) => Number.isFinite(n))) {
      return [clamp(parts[0]!, 0, 255), clamp(parts[1]!, 0, 255), clamp(parts[2]!, 0, 255)];
    }
  }
  const ok = /^oklch\(([^)]+)\)$/i.exec(text);
  if (ok) {
    const parts = ok[1]!.split(/[\s,/]+/).filter(Boolean);
    const l = Number(parts[0]?.replace("%", ""));
    const c = Number(parts[1]);
    const h = Number(parts[2]);
    if (Number.isFinite(l) && Number.isFinite(c) && Number.isFinite(h)) {
      const light = parts[0]?.endsWith("%") ? l / 100 : l;
      return oklchToRgb(clamp01(light), Math.max(0, c), h);
    }
  }
  const lab = /^oklab\(([^)]+)\)$/i.exec(text);
  if (lab) {
    const parts = lab[1]!.split(/[\s,/]+/).filter(Boolean);
    const l = Number(parts[0]);
    const a = Number(parts[1]);
    const b = Number(parts[2]);
    if ([l, a, b].every((n) => Number.isFinite(n))) {
      return oklchToRgb(clamp01(l!), Math.hypot(a!, b!), (Math.atan2(b!, a!) * 180) / Math.PI);
    }
  }
  if (text === "transparent" || text === "none") return [0, 0, 0];
  return parseColor(fallback, "#ffffff");
}

function stampPixel(
  img: Img,
  x: number,
  y: number,
  color: [number, number, number],
  alpha: number,
): void {
  if (x < 0 || y < 0 || x >= img.w || y >= img.h || alpha <= 0) return;
  const at = (y * img.w + x) * 4;
  const sa = clamp01(alpha);
  const da = img.data[at + 3]!;
  const outA = sa + da * (1 - sa);
  if (outA <= 0) return;
  for (let channel = 0; channel < 3; channel += 1) {
    const src = srgbToLinear(color[channel]!);
    const dst = img.data[at + channel]!;
    img.data[at + channel] = (src * sa + dst * da * (1 - sa)) / outA;
  }
  img.data[at + 3] = outA;
}

/** Anti-aliased stroke along a polyline, width in stage-%. */
function strokePolyline(
  img: Img,
  points: Pt[],
  widthPct: number,
  color: [number, number, number],
  closed: boolean,
): void {
  const scaleX = img.w / 100;
  const scaleY = img.h / 100;
  const radius = Math.max(0.6, (widthPct / 2) * ((scaleX + scaleY) / 2));
  const path = closed && points.length > 2 ? [...points, points[0]!] : points;
  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const ax = a.x * scaleX;
    const ay = a.y * scaleY;
    const bx = b.x * scaleX;
    const by = b.y * scaleY;
    const minX = Math.floor(Math.min(ax, bx) - radius - 1);
    const maxX = Math.ceil(Math.max(ax, bx) + radius + 1);
    const minY = Math.floor(Math.min(ay, by) - radius - 1);
    const maxY = Math.ceil(Math.max(ay, by) + radius + 1);
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSq = dx * dx + dy * dy;
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const px = x + 0.5;
        const py = y + 0.5;
        const t = lengthSq > 0 ? clamp01(((px - ax) * dx + (py - ay) * dy) / lengthSq) : 0;
        const dist = Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
        const coverage = clamp01(radius + 0.5 - dist);
        if (coverage > 0) stampPixel(img, x, y, color, coverage);
      }
    }
  }
}

/** Even-odd fill at four sub-scanlines per row, so edges stay smooth. */
function fillPolygon(img: Img, points: Pt[], color: [number, number, number], alpha: number): void {
  if (points.length < 3) return;
  const scaleX = img.w / 100;
  const scaleY = img.h / 100;
  const edges: Array<{ x0: number; y0: number; x1: number; y1: number }> = [];
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    edges.push({ x0: a.x * scaleX, y0: a.y * scaleY, x1: b.x * scaleX, y1: b.y * scaleY });
  }
  const minY = Math.max(0, Math.floor(Math.min(...edges.map((e) => Math.min(e.y0, e.y1)))));
  const maxY = Math.min(img.h - 1, Math.ceil(Math.max(...edges.map((e) => Math.max(e.y0, e.y1)))));
  const SUB = 4;
  for (let y = minY; y <= maxY; y += 1) {
    for (let sub = 0; sub < SUB; sub += 1) {
      const sy = y + (sub + 0.5) / SUB;
      const crossings: number[] = [];
      for (const edge of edges) {
        const yLo = Math.min(edge.y0, edge.y1);
        const yHi = Math.max(edge.y0, edge.y1);
        if (sy < yLo || sy >= yHi) continue;
        const t = (sy - edge.y0) / (edge.y1 - edge.y0 || 1);
        crossings.push(edge.x0 + (edge.x1 - edge.x0) * t);
      }
      if (crossings.length < 2) continue;
      crossings.sort((a, b) => a - b);
      const weight = alpha / SUB;
      for (let i = 0; i + 1 < crossings.length; i += 2) {
        const from = Math.max(0, Math.round(crossings[i]!));
        const to = Math.min(img.w - 1, Math.round(crossings[i + 1]!));
        for (let x = from; x <= to; x += 1) stampPixel(img, x, y, color, weight);
      }
    }
  }
}

/** Draw evaluated vector geometry into an RGBA frame. Deterministic, CPU only. */
export function renderShapes(shapes: VecShape[], spec: RenderSpec = {}): FrameRender {
  const width = Math.max(16, Math.round(spec.width ?? 640));
  const height = Math.max(16, Math.round(spec.height ?? 360));
  const img: Img = { w: width, h: height, data: new Float32Array(width * height * 4) };
  if (spec.background) {
    const bg = parseColor(spec.background, "#101418");
    for (let i = 0; i < width * height; i += 1) {
      img.data[i * 4] = srgbToLinear(bg[0]);
      img.data[i * 4 + 1] = srgbToLinear(bg[1]);
      img.data[i * 4 + 2] = srgbToLinear(bg[2]);
      img.data[i * 4 + 3] = 1;
    }
  }
  const fillAlpha = spec.fillAlpha ?? 0.35;
  const geometry: Pt[] = [];
  for (const shape of shapes) {
    const polyline = flattenShape(shape, 10);
    geometry.push(...polyline);
    const color = parseColor(shape.color);
    if (shape.filled) fillPolygon(img, polyline, color, fillAlpha);
    const widthPct = Math.max(0.2, shape.strokeWidth / 10);
    strokePolyline(img, polyline, widthPct, color, shape.closed);
  }
  let coverage = 0;
  for (let i = 0; i < width * height; i += 1) if (img.data[i * 4 + 3]! > 0.02) coverage += 1;
  return { img, url: pngDataUrl(img), coverage, bounds: boundsOf(geometry) };
}

/** Render the layer's evaluated drawing at a frame to a PNG data URL. */
export function renderLayerFrame(layer: StageLayer, frame = 0, spec: RenderSpec = {}): FrameRender {
  return renderShapes(layerShapesAt(layer, frame), spec);
}

/** Mean anchor displacement (stage-%) between two drawings of the same layer. */
export function meanShift(a: VecShape[], b: VecShape[]): number {
  const pa = a.flatMap((shape) => shape.points);
  const pb = b.flatMap((shape) => shape.points);
  const count = Math.min(pa.length, pb.length);
  if (!count) return 0;
  let sum = 0;
  for (let i = 0; i < count; i += 1) sum += Math.hypot(pa[i]!.x - pb[i]!.x, pa[i]!.y - pb[i]!.y);
  return sum / count;
}

export const SHAPE_FRAME_SIZE = { width: 640, height: 360 } as const;
