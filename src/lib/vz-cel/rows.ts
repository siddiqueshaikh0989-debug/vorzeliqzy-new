/**
 * Group F rows — the 14 catalogue entries that need a raster paint / cel
 * canvas engine.
 *
 * Every handler edits data the studio already stores on a shot: its raster
 * cels (`shot.drawing.frames`), the per-frame mask channels and puppet pins,
 * the layer's frame drawings (`vecFrames`) — never a fabricated placeholder.
 * A mutating row reports what the pixels actually did (touched pixels, ink
 * coverage, warped area) and returns the cel it produced as a PNG.
 *
 * Honest scope: the rasteriser and the warps run on the CPU when the tool runs.
 * There is no GPU paint path, no real-time playback loop, the tracer walks
 * pixel boundaries (not curve fitting) and nothing here is a semantic or "AI"
 * image understanding model.
 */
import type {
  AnimCharacter,
  AnimProject,
  AnimShot,
  CelPin,
  DrawingDoc,
  StageLayer,
  VecShape,
} from "../animation-studio/types";
import { defaultStageLayer } from "../animation-studio/types";
import { blendShapes, layerShapesAt } from "../vz-shapekey/engine";
import {
  alignCels,
  bakeLayerFrame,
  blankImage,
  blankMask,
  blendCels,
  celInk,
  celSize,
  combineMasks,
  decodeCel,
  decodePng,
  encodeCel,
  ensureDrawingDoc,
  evaluateCel,
  fillRegion,
  findCel,
  findRegions,
  maskCoverage,
  maskFromBase64,
  maskToBase64,
  masksForFrame,
  paintMaskRegion,
  paintStroke,
  pixelPins,
  readCel,
  setMasks,
  setPins,
  silhouetteMask,
  traceInk,
  warpByPins,
  writeCel,
} from "./engine";
import type { Pt, Size } from "./engine";

export interface CelRowOptions {
  text?: string | undefined;
  character?: string | undefined;
}

export interface CelRowResult {
  summary: string;
  details: Array<{ label: string; value: string }>;
  apply?: ((project: AnimProject) => void) | undefined;
  note?: string | undefined;
  files?: Array<{ name: string; mime: string; body: string }> | undefined;
}

type Handler = (project: AnimProject, opts: CelRowOptions) => CelRowResult;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round = (n: number, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;
const tokens = (text?: string) =>
  (text ?? "")
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
const num = (value: string | undefined, fallback: number) =>
  Number.isFinite(Number(value)) ? Number(value) : fallback;

/* ── project navigation ─────────────────────────────────────────────── */

function shotsOf(project: AnimProject): AnimShot[] {
  return (project.scenes ?? []).flatMap((scene) => scene.shots ?? []);
}

function requireShot(project: AnimProject): AnimShot {
  const shot = shotsOf(project)[0];
  if (!shot)
    throw new Error("This project has no shot to paint on: create a scene and shot first.");
  return shot;
}

/** The layer whose drawing the rows paint, bake or trace. */
function drawingLayer(shot: AnimShot): StageLayer | null {
  const withPaths = (shot.layers ?? []).filter((layer) => (layer.paths ?? []).length > 0);
  return (
    withPaths.find((layer) => layer.kind === "drawing") ??
    withPaths[0] ??
    (shot.layers ?? []).find((layer) => (layer.vecFrames ?? []).length > 0) ??
    null
  );
}

function ensureDrawingLayer(shot: AnimShot): StageLayer {
  const found = drawingLayer(shot);
  if (found) return found;
  const created = defaultStageLayer("drawing", "Cel drawing");
  shot.layers.push(created);
  return created;
}

function pickCharacter(project: AnimProject, wanted?: string | undefined): AnimCharacter | null {
  const list = project.characters ?? [];
  if (!list.length) return null;
  if (!wanted) return list[0]!;
  const key = wanted.trim().toLowerCase();
  return (
    list.find(
      (character) => character.id.toLowerCase() === key || character.name.toLowerCase() === key,
    ) ?? null
  );
}

/** Previews on a clone; `apply` performs the same mutation on the real project. */
function op(
  project: AnimProject,
  run: (p: AnimProject) => Omit<CelRowResult, "apply">,
): CelRowResult {
  const info = run(JSON.parse(JSON.stringify(project)) as AnimProject);
  const result: CelRowResult = {
    summary: info.summary,
    details: info.details,
    apply: (fresh) => {
      run(fresh);
    },
  };
  if (info.note) result.note = info.note;
  if (info.files?.length) result.files = info.files;
  return result;
}

const png = (
  name: string,
  dataUrl: string,
): Array<{ name: string; mime: string; body: string }> => [
  { name, mime: "image/png", body: dataUrl },
];

/* ── geometry helpers ───────────────────────────────────────────────── */

/** A brush path in pixels: the layer's first drawing, else a deterministic S. */
function strokePath(layer: StageLayer | null, size: Size, frame: number): Pt[] {
  const shapes = layer ? layerShapesAt(layer, frame) : [];
  const shape = shapes.find((entry) => entry.points.length >= 2);
  if (shape) {
    return shape.points.map((point) => ({
      x: (point.x / 100) * size.w,
      y: (point.y / 100) * size.h,
    }));
  }
  const points: Pt[] = [];
  for (let i = 0; i <= 24; i += 1) {
    const u = i / 24;
    points.push({
      x: (0.15 + u * 0.7) * size.w,
      y: (0.5 + Math.sin(u * Math.PI * 2) * 0.18) * size.h,
    });
  }
  return points;
}

function lerpPoints(a: Pt, b: Pt, count = 18): Array<Pt & { pressure: number }> {
  const points: Array<Pt & { pressure: number }> = [];
  for (let i = 0; i <= count; i += 1) {
    const u = i / count;
    points.push({
      x: a.x + (b.x - a.x) * u,
      y: a.y + (b.y - a.y) * u,
      pressure: 0.35 + Math.sin(u * Math.PI) * 0.65,
    });
  }
  return points;
}

function resampleRing(ring: Pt[], count: number): Pt[] {
  if (ring.length === 0) return [];
  if (ring.length === 1) return Array.from({ length: count }, () => ({ ...ring[0]! }));
  const lengths: number[] = [];
  let total = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    lengths.push(length);
    total += length;
  }
  if (total <= 0) return Array.from({ length: count }, () => ({ ...ring[0]! }));
  const out: Pt[] = [];
  let segment = 0;
  let walked = 0;
  for (let i = 0; i < count; i += 1) {
    const target = (i / count) * total;
    while (segment < ring.length - 1 && walked + lengths[segment]! < target) {
      walked += lengths[segment]!;
      segment += 1;
    }
    const a = ring[segment]!;
    const b = ring[(segment + 1) % ring.length]!;
    const length = lengths[segment] || 1;
    const u = clamp((target - walked) / length, 0, 1);
    out.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  }
  return out;
}

function upsertVecFrame(layer: StageLayer, frame: number, shapes: VecShape[]): void {
  const list = (layer.vecFrames ?? []).filter((entry) => entry.frame !== frame);
  layer.vecFrames = [...list, { frame, shapes }].sort((a, b) => a.frame - b.frame);
}

/** Store a painted stroke as the frame's vector drawing (stage-% anchors). */
function storeVectorStroke(
  layer: StageLayer,
  frame: number,
  path: Pt[],
  size: Size,
  widthPct: number,
  color: string,
  id = `vf_stroke_${frame}`,
): VecShape {
  const shape: VecShape = {
    id,
    kind: "freeform",
    points: path.map((point, index) => ({
      id: `${id}_p${index}`,
      x: round((point.x / size.w) * 100, 2),
      y: round((point.y / size.h) * 100, 2),
      pressure: 1,
    })),
    closed: false,
    color,
    strokeWidth: round(widthPct, 2),
    filled: false,
  };
  upsertVecFrame(layer, frame, [shape]);
  return shape;
}

function frameReports(doc: DrawingDoc): Array<{ frame: number; ink: number }> {
  return [...doc.frames]
    .sort((a, b) => a.frame - b.frame)
    .map((cel) => {
      const img = decodeCel(cel);
      return { frame: cel.frame, ink: img ? celInk(img).coverage : 0 };
    });
}

/* ── S335 · vector brush frame-by-frame canvas ─────────────────────── */

const s335: Handler = (project, opts) =>
  op(project, (p) => {
    const shot = requireShot(p);
    const doc = ensureDrawingDoc(shot);
    const t = tokens(opts.text);
    const frame = Math.max(0, Math.round(num(t[0], 0)));
    const brushSize = clamp(num(t[1], 9), 1, 160);
    const size = celSize(doc);
    const layer = drawingLayer(shot);
    const { img } = readCel(doc, frame, size);
    const before = celInk(img);
    const paths = strokePath(layer, size, frame);
    const color = layer?.color ?? "#e8c063";
    const touched = paintStroke(img, {
      points: paths.map((point) => ({ ...point, pressure: 1 })),
      size: brushSize,
      color,
      opacity: 1,
      hardness: 0.8,
    });
    writeCel(doc, frame, img);
    const after = celInk(img);
    const stroke = layer
      ? storeVectorStroke(layer, frame, paths, size, (brushSize / size.w) * 100, color)
      : null;
    return {
      summary: `Vector brush on frame ${frame}: ${touched} px touched with a ${round(brushSize)} px round brush, cel ink ${before.coverage} → ${after.coverage} px${stroke ? `, ${stroke.points.length} anchors stored as the frame drawing` : ""}.`,
      details: [
        { label: "Frame", value: String(frame) },
        { label: "Pixels touched", value: String(touched) },
        { label: "Cel ink", value: `${after.coverage} px` },
        { label: "Stroke length", value: `${round(paths.length ? pathLength(paths) : 0, 1)} px` },
      ],
      files: png(`cel-f${frame}-vector-brush.png`, encodeCel(img)),
      note: "The stroke is written into the shot's raster cel and kept as that frame's vector drawing; both live in the project, so they survive reload.",
    };
  });

function pathLength(path: Pt[]): number {
  let length = 0;
  for (let i = 1; i < path.length; i += 1) {
    length += Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.y - path[i - 1]!.y);
  }
  return length;
}

/* ── S351 · frame-by-frame raster engine ───────────────────────────── */

const s351: Handler = (project, opts) =>
  op(project, (p) => {
    const shot = requireShot(p);
    const layer = drawingLayer(shot);
    if (!layer) throw new Error(`“${shot.name}” has no vector drawing to rasterise into cels.`);
    const doc = ensureDrawingDoc(shot);
    const count = Math.round(clamp(num(tokens(opts.text)[0], 8), 1, 48));
    const size = celSize(doc);
    const inks: number[] = [];
    for (let frame = 0; frame < count; frame += 1) {
      const baked = bakeLayerFrame(layer, frame, size);
      writeCel(doc, frame, baked.img);
      inks.push(baked.coverage);
    }
    const total = inks.reduce((sum, ink) => sum + ink, 0);
    const mid = Math.floor((count - 1) / 2);
    const cel = findCel(doc, mid);
    return {
      summary: `Frame-by-frame raster engine: ${count} cel(s) rendered from “${layer.name}” at ${size.w}×${size.h}, ${total} px of ink across the run (frame ${mid}: ${inks[mid] ?? 0} px).`,
      details: [
        { label: "Cels", value: String(count) },
        { label: "Total ink", value: `${total} px` },
        { label: "Cel size", value: `${size.w}×${size.h}` },
        { label: "Next empty frame", value: String(doc.frames.length) },
      ],
      files: cel ? png(`cel-f${mid}.png`, cel.dataUrl) : [],
      note: "Each cel is the CPU raster of what the stage draws for that frame; there is no real-time playback loop and no GPU paint path.",
    };
  });

/* ── S644 · vector brush frame-by-frame canvas ─────────────────────── */

const s644: Handler = (project, opts) =>
  op(project, (p) => {
    const shot = requireShot(p);
    const layer = ensureDrawingLayer(shot);
    const doc = ensureDrawingDoc(shot);
    const t = tokens(opts.text);
    const frame = Math.max(0, Math.round(num(t[0], 0)));
    const width = clamp(num(t[1], 6), 0.5, 40);
    const size = celSize(doc);
    const paths = strokePath(layer, size, frame);
    const stroke = storeVectorStroke(layer, frame, paths, size, width, layer.color);
    const render = bakeLayerFrame(layer, frame, size);
    const cel = writeCel(doc, frame, render.img);
    return {
      summary: `Vector brush canvas: a ${stroke.points.length}-anchor stroke is stored on frame ${frame}; the frame renders ${render.coverage} px of ink at ${round(width)}% stroke width.`,
      details: [
        { label: "Frame", value: String(frame) },
        { label: "Anchors", value: String(stroke.points.length) },
        { label: "Rendered ink", value: `${render.coverage} px` },
        { label: "Frame drawings", value: String((layer.vecFrames ?? []).length) },
      ],
      files: png(`cel-f${frame}-brush-frame.png`, cel.dataUrl),
      note: "The stroke is a vector drawing on that frame (not a bitmap); the cel is the CPU raster of it, so the frame can be redrawn at any size.",
    };
  });

/* ── S630 · real-time vector frame-by-frame engine ─────────────────── */

const s630: Handler = (project, opts) =>
  op(project, (p) => {
    const shot = requireShot(p);
    const layer = ensureDrawingLayer(shot);
    const doc = ensureDrawingDoc(shot);
    const frame = Math.max(0, Math.round(num(tokens(opts.text)[0], 0)));
    const size = celSize(doc);
    const shapes = layerShapesAt(layer, frame).map((shape) => ({
      ...shape,
      points: shape.points.map((point) => ({ ...point })),
    }));
    if (!shapes.length)
      throw new Error(`Frame ${frame} has no drawing to store as a vector frame.`);
    upsertVecFrame(layer, frame, shapes);
    const frames = [...(layer.vecFrames ?? [])].sort((a, b) => a.frame - b.frame);
    const inks = frames.map((entry) => bakeLayerFrame(layer, entry.frame, size).coverage);
    const total = inks.reduce((sum, ink) => sum + ink, 0);
    const mid = frames[Math.floor((frames.length - 1) / 2)]?.frame ?? frame;
    const cel = findCel(doc, mid) ?? writeCel(doc, mid, bakeLayerFrame(layer, mid, size).img);
    return {
      summary: `Vector frames: frame ${frame} stored with ${shapes.length} drawing(s); ${frames.length} frame(s) render ${total} px of ink (frame ${mid}: ${bakeLayerFrame(layer, mid, size).coverage} px).`,
      details: [
        { label: "Stored frames", value: String(frames.length) },
        { label: "Drawings", value: String(shapes.length) },
        { label: "Rendered ink", value: `${total} px` },
        { label: "Frame", value: String(mid) },
      ],
      files: png(`vector-frame-${mid}.png`, cel.dataUrl),
      note: "Frames are stored as vector drawings and rasterised on demand on the CPU; the stage still steps whole frames — there is no real-time vector playback loop.",
    };
  });

/* ── S660 · frame-by-frame raster engine (paint) ───────────────────── */

const s660: Handler = (project, opts) =>
  op(project, (p) => {
    const shot = requireShot(p);
    const doc = ensureDrawingDoc(shot);
    const t = tokens(opts.text);
    const frame = Math.max(0, Math.round(num(t[0], 0)));
    const size = celSize(doc);
    const { img } = readCel(doc, frame, size);
    const before = celInk(img);
    const a = {
      x: (clamp(num(t[1], 20), 0, 100) / 100) * size.w,
      y: (clamp(num(t[2], 25), 0, 100) / 100) * size.h,
    };
    const b = {
      x: (clamp(num(t[3], 80), 0, 100) / 100) * size.w,
      y: (clamp(num(t[4], 75), 0, 100) / 100) * size.h,
    };
    const erase = t.includes("erase");
    const brushSize = clamp(num(t[5], 14), 1, 220);
    const opacity = clamp(num(t[6], 1), 0.05, 1);
    const touched = paintStroke(img, {
      points: lerpPoints(a, b),
      size: brushSize,
      color: "#e8c063",
      opacity,
      hardness: 0.7,
      erase,
    });
    writeCel(doc, frame, img);
    const after = celInk(img);
    return {
      summary: `Raster paint on frame ${frame}: ${touched} px ${erase ? "erased" : "painted"} between ${round((a.x / size.w) * 100)}%,${round((a.y / size.h) * 100)}% and ${round((b.x / size.w) * 100)}%,${round((b.y / size.h) * 100)}%; cel ink ${before.coverage} → ${after.coverage} px.`,
      details: [
        { label: "Frame", value: String(frame) },
        { label: "Pixels", value: String(touched) },
        { label: "Brush", value: `${round(brushSize)} px · ${Math.round(opacity * 100)}%` },
        { label: "Mode", value: erase ? "erase" : "paint" },
      ],
      files: png(`cel-f${frame}-paint.png`, encodeCel(img)),
      note: "Each run paints one more stroke into the cel; the stroke is real pixels in the project, and this engine keeps no separate undo stack.",
    };
  });

/* ── S663 · animation layer masking tool ───────────────────────────── */

const s663: Handler = (project, opts) =>
  op(project, (p) => {
    const shot = requireShot(p);
    const doc = ensureDrawingDoc(shot);
    const t = tokens(opts.text);
    const frame = Math.max(0, Math.round(num(t[0], 0)));
    const cel = findCel(doc, frame);
    if (!cel) throw new Error(`Frame ${frame} has no cel to mask: paint or bake one first.`);
    const source = decodeCel(cel);
    if (!source) throw new Error(`The cel on frame ${frame} is not a readable PNG.`);
    const size = { w: source.w, h: source.h };
    const shape = t.includes("ellipse") ? "ellipse" : "rect";
    const a = { x: clamp(num(t[1], 25), 0, 100), y: clamp(num(t[2], 20), 0, 100) };
    const b = { x: clamp(num(t[3], 75), 0, 100), y: clamp(num(t[4], 80), 0, 100) };
    const feather = clamp(num(t[5], 0), 0, 40);
    const inverted = t.includes("invert");
    const mask = blankMask(size.w, size.h);
    const painted = paintMaskRegion(mask, size, shape, a, b, 1);
    setMasks(doc, frame, [
      {
        frame,
        w: size.w,
        h: size.h,
        alpha: maskToBase64(mask),
        inverted,
        feather,
      },
    ]);
    const evaluated = evaluateCel(doc, frame);
    const masked = evaluated ? decodePng(evaluated.dataUrl) : null;
    const before = celInk(source).coverage;
    const after = masked ? celInk(masked).coverage : before;
    return {
      summary: `Mask channel on frame ${frame}: a ${shape} covering ${painted} px${feather ? ` feathered ${round(feather)} px` : ""}${inverted ? " (inverted)" : ""} cuts the cel's ink ${before} → ${after} px.`,
      details: [
        { label: "Mask pixels", value: String(painted) },
        { label: "Feather", value: `${round(feather)} px` },
        { label: "Ink before", value: `${before} px` },
        { label: "Ink after", value: `${after} px` },
      ],
      files: evaluated ? png(`cel-f${frame}-masked.png`, evaluated.dataUrl) : [],
      note: "The mask is a stored 8-bit channel evaluated where the cel is drawn, so the cel's pixels are not cut destructively.",
    };
  });

/* ── S705 · animation layer mask blender ───────────────────────────── */

const s705: Handler = (project, opts) =>
  op(project, (p) => {
    const shot = requireShot(p);
    const doc = ensureDrawingDoc(shot);
    const t = tokens(opts.text);
    const frame = Math.max(0, Math.round(num(t[0], 0)));
    const cel = findCel(doc, frame);
    if (!cel) throw new Error(`Frame ${frame} has no cel whose layers could be masked.`);
    const source = decodeCel(cel);
    if (!source) throw new Error(`The cel on frame ${frame} is not a readable PNG.`);
    const size = { w: source.w, h: source.h };
    const mode = t.includes("add") ? "add" : t.includes("subtract") ? "subtract" : "intersect";
    const stored = masksForFrame(doc, frame)[0];
    const existing = stored ? maskFromBase64(stored.alpha, size.w, size.h) : null;
    let base = existing;
    if (!base) {
      const ink = celInk(source);
      base = blankMask(size.w, size.h);
      if (ink.bounds) {
        const bounds = ink.bounds;
        paintMaskRegion(
          base,
          size,
          "rect",
          { x: (bounds.minX / size.w) * 100, y: (bounds.minY / size.h) * 100 },
          { x: ((bounds.maxX + 1) / size.w) * 100, y: ((bounds.maxY + 1) / size.h) * 100 },
          1,
        );
      }
    }
    const other = silhouetteMask(source);
    /* Combine the hard channels and keep the feather as a stored field, so the
       blur is evaluated once at draw time and re-applying lands on the same
       channel instead of blurring an already-blurred mask. */
    const combined = combineMasks(base, other, mode);
    const feather = clamp(num(t[1], 2), 0, 40);
    setMasks(doc, frame, [
      {
        frame,
        w: size.w,
        h: size.h,
        alpha: maskToBase64(combined),
        inverted: stored?.inverted === true,
        feather,
      },
    ]);
    const evaluated = evaluateCel(doc, frame);
    const masked = evaluated ? decodePng(evaluated.dataUrl) : null;
    const before = celInk(source).coverage;
    const after = masked ? celInk(masked).coverage : before;
    const coverage = maskCoverage(combined);
    const baseLabel = stored ? "stored" : "ink-derived";
    return {
      summary: `Mask blend (${mode}): ${stored ? "the stored" : "an ink-derived"} channel combined with the cel silhouette, ${round(coverage)} px of mask coverage${feather ? `, feathered ${round(feather)} px` : ""}; ink ${before} → ${after} px.`,
      details: [
        { label: "Mode", value: mode },
        { label: "Base channel", value: baseLabel },
        { label: "Mask coverage", value: `${round(coverage)} px` },
        { label: "Ink before", value: `${before} px` },
        { label: "Ink after", value: `${after} px` },
      ],
      files: evaluated ? png(`cel-f${frame}-mask-blend.png`, evaluated.dataUrl) : [],
      note: "Blends two real 8-bit channels per cel and stores the result; the feather is evaluated when the cel is drawn. Where the shot had no stored mask, the base channel is derived from the ink bounds — nothing is invented beyond that.",
    };
  });

/* ── S674 · vector stroke inbetweening (raster → vector bridge) ────── */

const s674: Handler = (project, opts) =>
  op(project, (p) => {
    const shot = requireShot(p);
    const layer = ensureDrawingLayer(shot);
    const doc = ensureDrawingDoc(shot);
    const t = tokens(opts.text);
    const blend = clamp(num(t[0], 0.5), 0, 1);
    const target = Math.max(0, Math.round(num(t[1], 2)));
    const cels = [...doc.frames].sort((a, b) => a.frame - b.frame);
    if (cels.length < 2)
      throw new Error("Need two cels with ink to trace and inbetween; paint a second frame first.");
    const a = decodeCel(cels[0]!);
    const b = decodeCel(cels[1]!);
    if (!a || !b) throw new Error("One of the first two cels is not a readable PNG.");
    const ringsA = traceInk(a);
    const ringsB = traceInk(b);
    if (!ringsA.length || !ringsB.length)
      throw new Error("One of the cels has no ink to trace into strokes.");
    const size = { w: a.w, h: a.h };
    const pairs = Math.min(ringsA.length, ringsB.length);
    const anchors = 32;
    const shapes: VecShape[] = [];
    for (let i = 0; i < pairs; i += 1) {
      const first = resampleRing(ringsA[i]!, anchors);
      const second = resampleRing(ringsB[i]!, anchors);
      const points = first.map((point, index) => {
        const other = second[index] ?? point;
        return {
          id: `trace_${i}_p${index}`,
          x: round(((point.x + (other.x - point.x) * blend) / size.w) * 100, 2),
          y: round(((point.y + (other.y - point.y) * blend) / size.h) * 100, 2),
          pressure: 1,
        };
      });
      shapes.push({
        id: `trace_${i}_${target}`,
        kind: "freeform",
        points,
        closed: true,
        color: layer.color,
        strokeWidth: 1.5,
        filled: false,
      });
    }
    upsertVecFrame(layer, target, shapes);
    const baked = bakeLayerFrame(layer, target, size);
    writeCel(doc, target, baked.img);
    return {
      summary: `Traced ${ringsA.length} + ${ringsB.length} ink contour(s) into vectors and inbetweened ${pairs} pair(s) at ${Math.round(blend * 100)}% onto frame ${target} (${anchors} anchors each, ${baked.coverage} px rendered).`,
      details: [
        { label: "Contours traced", value: `${ringsA.length} → ${ringsB.length}` },
        { label: "Inbetween shapes", value: String(pairs) },
        { label: "Anchors each", value: String(anchors) },
        { label: "Rendered ink", value: `${baked.coverage} px` },
      ],
      files: png(`stroke-inbetween-f${target}.png`, encodeCel(baked.img)),
      note: "The contours are the cels' pixel boundaries simplified with RDP — a real raster→vector trace, not curve fitting or a semantic vectoriser.",
    };
  });

/* ── S688 · vector drawing frame engine (duplicate a frame) ────────── */

const s688: Handler = (project, opts) =>
  op(project, (p) => {
    const shot = requireShot(p);
    const layer = ensureDrawingLayer(shot);
    const doc = ensureDrawingDoc(shot);
    const t = tokens(opts.text);
    const from = Math.max(0, Math.round(num(t[0], 0)));
    const to = Math.max(0, Math.round(num(t[1], 1)));
    const size = celSize(doc);
    const shapes = layerShapesAt(layer, from).map((shape) => ({
      ...shape,
      points: shape.points.map((point) => ({ ...point })),
    }));
    if (!shapes.length) throw new Error(`Frame ${from} has no drawing to copy onto frame ${to}.`);
    upsertVecFrame(layer, to, shapes);
    const render = bakeLayerFrame(layer, to, size);
    const cel = writeCel(doc, to, render.img);
    const anchors = shapes.reduce((sum, shape) => sum + shape.points.length, 0);
    return {
      summary: `Vector frame ${to} drawn from frame ${from}: ${shapes.length} drawing(s), ${anchors} anchors, ${render.coverage} px of ink rendered.`,
      details: [
        { label: "From", value: `frame ${from}` },
        { label: "To", value: `frame ${to}` },
        { label: "Drawings", value: String(shapes.length) },
        { label: "Anchors", value: String(anchors) },
      ],
      files: png(`vector-frame-${to}.png`, cel.dataUrl),
      note: "Copies the evaluated drawing (shape keys and deformers applied) onto the target frame; the source frame is unchanged.",
    };
  });

/* ── S744 · vector drawing frame core (bake one frame) ────────────── */

const s744: Handler = (project, opts) =>
  op(project, (p) => {
    const shot = requireShot(p);
    const layer = ensureDrawingLayer(shot);
    const doc = ensureDrawingDoc(shot);
    const frame = Math.max(0, Math.round(num(tokens(opts.text)[0], 0)));
    const size = celSize(doc);
    const shapes = layerShapesAt(layer, frame);
    if (!shapes.length)
      throw new Error(`Frame ${frame} has no vector drawing to render into a cel.`);
    if (!(layer.vecFrames ?? []).length) upsertVecFrame(layer, frame, shapes);
    const render = bakeLayerFrame(layer, frame, size);
    const cel = writeCel(doc, frame, render.img);
    const frames = [...(layer.vecFrames ?? [])].sort((a, b) => a.frame - b.frame);
    return {
      summary: `Vector frame core: frame ${frame} rendered to a ${size.w}×${size.h} cel — ${render.coverage} px of ink; the frame store holds ${frames.length} frame(s).`,
      details: [
        { label: "Frame", value: String(frame) },
        { label: "Drawings", value: String(shapes.length) },
        { label: "Rendered ink", value: `${render.coverage} px` },
        { label: "Stored frames", value: String(frames.length) },
      ],
      files: png(`vector-core-f${frame}.png`, cel.dataUrl),
      note: "Writes the frame's pixels as a cel so the timeline shows exactly what the vector frame draws; the vector frame itself stays editable.",
    };
  });

/* ── S753 · raster frame animation workspace ──────────────────────── */

const s753: Handler = (project, opts) =>
  op(project, (p) => {
    const shot = requireShot(p);
    const doc = ensureDrawingDoc(shot);
    const size = celSize(doc);
    const count = Math.round(clamp(num(tokens(opts.text)[0], 8), 1, 48));
    let created = 0;
    for (let frame = 0; frame < count; frame += 1) {
      if (findCel(doc, frame)) continue;
      writeCel(doc, frame, blankImage(size.w, size.h));
      created += 1;
    }
    const layer = drawingLayer(shot);
    let baked = 0;
    if (layer) {
      const render = bakeLayerFrame(layer, 0, size);
      writeCel(doc, 0, render.img);
      baked = render.coverage;
    }
    const inks = frameReports(doc);
    const total = inks.reduce((sum, entry) => sum + entry.ink, 0);
    const cels = [...doc.frames].sort((a, b) => a.frame - b.frame);
    return {
      summary: `Raster frame workspace: ${doc.frames.length} cel(s) across frames ${cels[0]?.frame ?? 0}–${cels[cels.length - 1]?.frame ?? 0} (${created} new), ${total} px of ink${baked ? `, frame 0 baked from “${layer!.name}” (${baked} px)` : ""}.`,
      details: [
        { label: "Cels", value: String(doc.frames.length) },
        { label: "New cels", value: String(created) },
        { label: "Total ink", value: `${total} px` },
        { label: "Cel size", value: `${size.w}×${size.h}` },
      ],
      files: cels[0] ? png(`cel-f${cels[0].frame}-workspace.png`, cels[0].dataUrl) : [],
      note: layer
        ? "Cels are blank until painted; frame 0 is the CPU raster of the shot's first drawing."
        : "The shot has no drawing layer yet, so the workspace created empty cels only — nothing was fabricated.",
    };
  });

/* ── S758 · smart frame inbetween generator ───────────────────────── */

const s758: Handler = (project, opts) =>
  op(project, (p) => {
    const shot = requireShot(p);
    const doc = ensureDrawingDoc(shot);
    const t = tokens(opts.text);
    const blendRaw = num(t[0], 0.5);
    const blend = blendRaw > 1 ? 0.5 : clamp(blendRaw, 0, 1);
    const steps = Math.round(clamp(blendRaw >= 1 ? blendRaw : 3, 1, 12));
    const target = Math.max(0, Math.round(num(t[1], 2)));
    const cels = [...doc.frames].sort((a, b) => a.frame - b.frame);
    const decoded = cels.slice(0, 2).map((cel) => decodeCel(cel));
    const [a, b] = decoded;
    if (a && b && celInk(a).coverage > 0 && celInk(b).coverage > 0) {
      const offset = alignCels(a, b);
      const made = blendCels(a, b, blend, offset);
      writeCel(doc, target, made);
      const ink = celInk(made).coverage;
      return {
        summary: `Raster inbetween on frame ${target}: cels ${cels[0]!.frame} and ${cels[1]!.frame} aligned by ${round(offset.x, 1)},${round(offset.y, 1)} px and cross-dissolved at ${Math.round(blend * 100)}% → ${ink} px of ink.`,
        details: [
          { label: "Blend", value: `${Math.round(blend * 100)}%` },
          { label: "Alignment", value: `${round(offset.x, 1)}, ${round(offset.y, 1)} px` },
          { label: "Ink", value: `${ink} px` },
          { label: "Frame", value: String(target) },
        ],
        files: png(`inbetween-f${target}.png`, encodeCel(made)),
        note: "Pixel inbetweens are an aligned cross-dissolve of the two cels — there is no optical-flow or shape-aware raster interpolation.",
      };
    }
    /* No two painted cels: fall back to the vector drawings on any layer that
       holds two of them (the background plate usually holds one). */
    const layer =
      (shot.layers ?? []).find(
        (entry) => (entry.paths ?? []).filter((shape) => shape.points.length >= 2).length >= 2,
      ) ?? null;
    const shapes = (layer?.paths ?? []).filter((shape) => shape.points.length >= 2);
    if (!layer || shapes.length < 2) {
      throw new Error("Need two painted cels or two vector drawings to build an inbetween.");
    }
    const first = shapes[shapes.length - 2]!;
    const second = shapes[shapes.length - 1]!;
    const made: VecShape[] = [];
    for (let step = 1; step <= steps; step += 1) {
      made.push(
        blendShapes(
          first,
          second,
          step / (steps + 1),
          `inbetween_${Date.now().toString(36)}_${step}`,
        ),
      );
    }
    layer.paths = [...layer.paths, ...made];
    return {
      summary: `Generated ${made.length} inbetween drawing(s) between “${first.kind}” and “${second.kind}” on ${layer.name} (vector fallback: the shot has no two painted cels).`,
      details: [
        { label: "Steps", value: String(made.length) },
        {
          label: "Source shapes",
          value: `${first.points.length} → ${second.points.length} anchors`,
        },
        { label: "Shapes on layer", value: String(layer.paths.length) },
      ],
      note: "The shot has fewer than two painted cels, so the vector blend engine produced the inbetweens; paint two cels to get pixel inbetweens.",
    };
  });

/* ── S763 · automatic color region detection ──────────────────────── */

const s763: Handler = (project, opts) =>
  op(project, (p) => {
    const shot = requireShot(p);
    const doc = ensureDrawingDoc(shot);
    const t = tokens(opts.text);
    const frame = Math.max(0, Math.round(num(t[0], 0)));
    const tolerance = clamp(num(t[1], 0.1), 0.01, 0.6);
    const cels = [...doc.frames].sort((a, b) => a.frame - b.frame);
    const cel = findCel(doc, frame) ?? cels.find((entry) => decodeCel(entry));
    const source = cel ? decodeCel(cel) : null;
    if (cel && source && celInk(source).coverage > 0) {
      const regions = findRegions(source, tolerance, 16);
      if (!regions.length)
        throw new Error("No colour region was detected on this cel at that tolerance.");
      const palette = (pickCharacter(p, opts.character)?.palette ?? []).filter(
        (colour) => typeof colour === "string" && colour.length > 0,
      );
      const quantised = (colour: [number, number, number]): string => {
        const levels = colour.map((channel) => Math.round(channel / 32) * 32);
        return `rgb(${levels[0]}, ${levels[1]}, ${levels[2]})`;
      };
      let filled = 0;
      regions.forEach((region, index) => {
        const colour =
          palette.length > 0 ? palette[index % palette.length]! : quantised(region.color);
        fillRegion(source, region, colour, tolerance);
        filled += region.area;
      });
      writeCel(doc, cel.frame, source);
      const largest = regions[0]!;
      return {
        summary: `Detected ${regions.length} colour region(s) on frame ${cel.frame} and filled ${filled} px: largest is ${largest.area} px at ${largest.seed.x},${largest.seed.y} (${palette.length ? `${palette.length}-colour character palette` : "quantised region colours"}).`,
        details: [
          { label: "Regions", value: String(regions.length) },
          { label: "Filled", value: `${filled} px` },
          { label: "Largest", value: `${largest.area} px` },
          { label: "Palette", value: palette.length ? `${palette.length} colour(s)` : "quantised" },
        ],
        files: png(`regions-f${cel.frame}.png`, encodeCel(source)),
        note: "Regions are 4-connected groups of similar pixels on the cel. It is a real region scan, not a semantic (skin/hair) classifier.",
      };
    }
    /* No painted cel: colour the closed vector regions on the layer. */
    const palette = (pickCharacter(p, opts.character)?.palette ?? []).filter(Boolean);
    if (!palette.length)
      throw new Error("This character has no palette: add colours, or paint a cel to scan.");
    const layers = (shot.layers ?? []).filter((layer) => (layer.paths ?? []).length > 0);
    if (!layers.length) throw new Error("No vector drawing and no painted cel to colour.");
    let index = 0;
    let newlyFilled = 0;
    for (const layer of layers) {
      for (const shape of layer.paths) {
        if (!shape.closed) continue;
        if (!shape.filled) {
          shape.filled = true;
          newlyFilled += 1;
        }
        shape.color = palette[index % palette.length]!;
        index += 1;
      }
    }
    return {
      summary: `Detected ${index} closed vector region(s) and filled ${newlyFilled}; ${palette.length} palette colour(s) applied (vector fallback: the shot has no painted cel).`,
      details: [
        { label: "Regions", value: String(index) },
        { label: "Newly filled", value: String(newlyFilled) },
        { label: "Palette", value: String(palette.length) },
      ],
      note: "The shot has no painted cel, so regions came from the closed vector shapes; paint a cel to scan raster regions.",
    };
  });

/* ── S771 · 2D character deformation puppet ───────────────────────── */

const s771: Handler = (project, opts) =>
  op(project, (p) => {
    const shot = requireShot(p);
    const doc = ensureDrawingDoc(shot);
    const t = tokens(opts.text);
    const cels = [...doc.frames].sort((a, b) => a.frame - b.frame);
    const frame = cels[0]?.frame ?? 0;
    const cel = findCel(doc, frame);
    const source = cel ? decodeCel(cel) : null;
    if (cel && source && celInk(source).coverage > 0) {
      const size = { w: source.w, h: source.h };
      const dx = clamp(num(t[0], 15), -90, 90);
      const dy = clamp(num(t[1], 0), -90, 90);
      const radius = clamp(num(t[2], 40), 5, 200);
      const pins: CelPin[] = [
        { id: `pin_${frame}_0`, frame, x: 50, y: 50, tx: dx, ty: dy, radius },
      ];
      setPins(doc, frame, pins);
      const warp = warpByPins(source, pixelPins(pins, size));
      const evaluated = evaluateCel(doc, frame);
      const beforeInk = celInk(source);
      const afterInk = celInk(warp.img);
      return {
        summary: `Puppet pin on frame ${frame}: pulled the cel ${round(dx)}%,${round(dy)}% with a ${round(radius)}% radius — ${warp.moved} px warped (max ${round(warp.maxShift, 1)} px), ink ${beforeInk.coverage} → ${afterInk.coverage} px.`,
        details: [
          { label: "Pins", value: String(pins.length) },
          { label: "Pixels warped", value: String(warp.moved) },
          { label: "Max shift", value: `${round(warp.maxShift, 1)} px` },
          { label: "Ink", value: `${afterInk.coverage} px` },
        ],
        files: evaluated ? png(`cel-f${frame}-puppet.png`, evaluated.dataUrl) : [],
        note: "Pins are stored on the cel and the bilinear warp is evaluated where it is drawn, so the stored pixels are never moved destructively.",
      };
    }
    /* No painted cel: rotate the vector anchors around their pivot (legacy path). */
    const layer = drawingLayer(shot);
    const shapes = layer?.paths ?? [];
    if (!layer || shapes.length === 0) {
      throw new Error("Need a painted cel or a vector drawing to puppet.");
    }
    const angle = (clamp(num(t[0], 15), -180, 180) * Math.PI) / 180;
    const falloffRadius = clamp(num(t[1], 25), 1, 100);
    const anchor = shapes[0]!.points[0];
    if (!anchor) throw new Error("The puppet pivot cannot be read from an empty shape.");
    const pivot = { x: anchor.x, y: anchor.y };
    let moved = 0;
    for (const shape of shapes) {
      for (const point of shape.points) {
        const distance = Math.hypot(point.x - pivot.x, point.y - pivot.y);
        const falloff = clamp(1 - distance / falloffRadius, 0, 1);
        const px = point.x - pivot.x;
        const py = point.y - pivot.y;
        const cos = Math.cos(angle * falloff);
        const sin = Math.sin(angle * falloff);
        point.x = round(pivot.x + px * cos - py * sin, 2);
        point.y = round(pivot.y + px * sin + py * cos, 2);
        moved += 1;
      }
    }
    return {
      summary: `2D puppet (vector fallback: the shot has no painted cel): rotated ${moved} anchor(s) up to ${round((angle * 180) / Math.PI)}° with a ${round(falloffRadius)}% falloff radius.`,
      details: [
        { label: "Anchors moved", value: String(moved) },
        { label: "Pivot", value: `${round(pivot.x)}%, ${round(pivot.y)}%` },
        { label: "Falloff", value: `${round(falloffRadius)}%` },
      ],
      note: "The shot has no painted cel, so the vector anchors were rotated; paint a cel to use raster puppet pins.",
    };
  });

/* ── registry ──────────────────────────────────────────────────────── */

export const CEL_ROW_IDS = [
  "S335",
  "S351",
  "S630",
  "S644",
  "S660",
  "S663",
  "S674",
  "S688",
  "S705",
  "S744",
  "S753",
  "S758",
  "S763",
  "S771",
] as const;

const RAW: Record<string, Handler> = {
  S335: s335,
  S351: s351,
  S630: s630,
  S644: s644,
  S660: s660,
  S663: s663,
  S674: s674,
  S688: s688,
  S705: s705,
  S744: s744,
  S753: s753,
  S758: s758,
  S763: s763,
  S771: s771,
};

/**
 * Guarded handlers: the stage-2 dispatcher spreads this table directly, so a
 * row that needs data the project lacks must answer with a refusal instead of
 * throwing through it.
 */
export const CEL_HANDLERS: Record<string, Handler> = Object.fromEntries(
  Object.entries(RAW).map(([id, handler]) => [
    id,
    (project: AnimProject, opts: CelRowOptions): CelRowResult => {
      try {
        return handler(project, opts);
      } catch (error) {
        return {
          summary: `${id} could not run: ${error instanceof Error ? error.message : String(error)}`,
          details: [],
          note: "Nothing was written: the row needs a shot with a drawing or a painted cel to work on.",
        };
      }
    },
  ]),
);

export function hasCelRow(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(CEL_HANDLERS, id);
}

export function runCelRow(
  id: string,
  project: AnimProject,
  opts: CelRowOptions = {},
): CelRowResult | null {
  const handler = CEL_HANDLERS[id];
  if (!handler) return null;
  return handler(project, opts);
}
