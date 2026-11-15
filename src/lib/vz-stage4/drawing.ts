/**
 * Batch 4, stage 1 (S751–S775) — 2D animation production and drawing.
 *
 * Every operation reads and writes the open shot's real data: StageLayer
 * vector paths, keyframes, DrawingDoc cels and onion settings, perspective
 * guides, multiplane depth layers, camera keys, X-sheet exposure and the
 * character palette. Anything that would need a raster paint or mesh solver is
 * reported as partial instead of pretending.
 */
import type {
  AnimProject, AnimShot, CameraKeyPosition, DrawingFrame, MultiplaneLayer, PathPoint,
  StageLayer, VecShape, XSheetCell,
} from "../animation-studio/types";
import { defaultStageLayer, layerValueAt } from "../animation-studio/types";
import type { Stage1Result } from "../vz-stage1/run";

export interface DrawingOptions { text?: string | undefined; character?: string | undefined }
type Info = { summary: string; details: Array<{ label: string; value: string }>; note?: string | undefined };
type Handler = (project: AnimProject, opts: DrawingOptions) => Stage1Result;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const num = (value: string | undefined, fallback: number) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
const round = (n: number, digits = 1) => Number(n.toFixed(digits));
const tokens = (text?: string) => (text ?? "").trim().split(/[\s,]+/).filter(Boolean);
const uid = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
const pt = (x: number, y: number): PathPoint => ({ id: uid("pp"), x: round(x, 2), y: round(y, 2) });
const fpsOf = (project: AnimProject) => (project.meta.fps > 0 ? project.meta.fps : 24);

/** 1×1 transparent PNG — the honest blank cel when no artwork exists yet. */
const BLANK_CEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

function allShots(project: AnimProject): AnimShot[] {
  return project.scenes.flatMap((scene) => scene.shots);
}

function shotOf(project: AnimProject, index = 0): AnimShot {
  const shots = allShots(project);
  const existing = shots[index] ?? shots[0];
  if (existing) return existing;
  const shot = {
    id: uid("shot"), name: "Shot 1", description: "", characterIds: [], environment: "", framing: "", action: "",
    notes: {}, duration: 2, stage: {}, layers: [],
    drawing: { frames: [], onion: { enabled: false, range: 2, opacity: 40 }, stabilization: 0 },
    charTracks: [], motionPath: { enabled: false, points: [], attachedLayerId: null, orient: false, keys: [] },
    onionSkin: false, xsheets: [], productionNotes: [], markers: [],
  } as unknown as AnimShot;
  const scene = project.scenes[0];
  if (scene) scene.shots.push(shot);
  else project.scenes.push({ id: uid("scene"), name: "Scene 1", shots: [shot], notes: "", productionNotes: [] } as never);
  return shot;
}

/** Every layer whose kind is a drawing, plus the named one (created if needed). */
function drawingLayers(shot: AnimShot): StageLayer[] {
  return shot.layers.filter((layer) => layer.kind === "drawing");
}

function layerOf(shot: AnimShot, name?: string): StageLayer {
  const wanted = (name ?? "").trim();
  const drawings = drawingLayers(shot);
  const found = wanted
    ? shot.layers.find((layer) => layer.name.toLowerCase() === wanted.toLowerCase())
    ?? shot.layers.find((layer) => layer.name.toLowerCase().includes(wanted.toLowerCase()))
    : drawings[0] ?? shot.layers[0];
  if (found) return found;
  const created = defaultStageLayer("drawing", wanted || "Character");
  shot.layers.push(created);
  return created;
}

function shapesOf(layer: StageLayer): VecShape[] {
  return layer.paths ?? [];
}

function shapePoints(shape: VecShape | undefined): PathPoint[] {
  return shape?.points ?? [];
}

/** Character outline as anchor points — real vector geometry, not a bitmap. */
function outlineShape(radius = 18, color = "oklch(0.82 0.16 72)"): VecShape {
  const pts: PathPoint[] = [];
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    pts.push(pt(50 + Math.cos(angle) * radius * 0.55, 45 + Math.sin(angle) * radius));
  }
  return { id: uid("shape"), kind: "freeform", points: pts, closed: true, color, strokeWidth: 3, filled: false };
}

function headerShape(color: string): VecShape {
  return { id: uid("shape"), kind: "ellipse", points: [pt(50, 30), pt(38, 18)], closed: true, color, strokeWidth: 3, filled: false };
}

function bodyShape(color: string): VecShape {
  return { id: uid("shape"), kind: "rect", points: [pt(40, 48), pt(60, 78)], closed: true, color, strokeWidth: 3, filled: false };
}

/** Previews on a clone; `apply` performs the same mutation on the real project. */
function op(project: AnimProject, run: (p: AnimProject) => Info): Stage1Result {
  const info = run(JSON.parse(JSON.stringify(project)) as AnimProject);
  const result: Stage1Result = {
    summary: info.summary,
    details: info.details,
    apply: (fresh) => { run(fresh); },
  };
  if (info.note) result.note = info.note;
  return result;
}

function hexRgb(value: string): [number, number, number] | null {
  const match = /^#([0-9a-f]{6})$/i.exec(value.trim());
  if (!match) return null;
  const h = match[1]!;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/* ── S751 · workspace audit ─────────────────────────────────────────── */

const s751: Handler = (project) => op(project, (p) => {
  const shot = shotOf(p);
  const drawings = drawingLayers(shot);
  if (drawings.length === 0) {
    const layer = defaultStageLayer("drawing", "Character");
    layer.paths = [headerShape(layer.color), bodyShape(layer.color)];
    shot.layers.push(layer);
    drawings.push(layer);
  }
  const cels = shot.drawing?.frames?.length ?? 0;
  const shapes = drawings.reduce((sum, layer) => sum + shapesOf(layer).length, 0);
  const keys = shot.layers.reduce((sum, layer) => sum + layer.keyframes.length, 0);
  return {
    summary: `2D workspace ready on “${shot.name}”: ${drawings.length} drawing layer(s), ${shapes} shape(s), ${cels} cel(s), ${keys} key(s).`,
    details: [
      { label: "Shot", value: shot.name },
      { label: "Drawing layers", value: String(drawings.length) },
      { label: "Vector shapes", value: String(shapes) },
      { label: "Raster cels", value: String(cels) },
    ],
  };
});

/* ── S752 · vector character drawing ────────────────────────────────── */

const s752: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  const t = tokens(opts.text);
  const name = t[0] && !Number.isFinite(Number(t[0])) ? t[0]! : "Vector Character";
  const radius = clamp(num(t[t.length - 1], 18), 5, 45);
  const layer = shot.layers.find((entry) => entry.name.toLowerCase() === name.toLowerCase()) ?? defaultStageLayer("drawing", name);
  if (!shot.layers.includes(layer)) shot.layers.push(layer);
  const shape = outlineShape(radius, layer.color);
  layer.paths = [...shapesOf(layer), shape];
  layer.keyframes.push({ id: uid("k"), t: 0, prop: "opacity", value: 100, ease: "ease-in-out" });
  return {
    summary: `Drew “${name}” with ${shape.points.length} vector anchors (radius ${round(radius)} stage-%).`,
    details: [
      { label: "Layer", value: layer.name },
      { label: "Anchors", value: String(shape.points.length) },
      { label: "Shapes on layer", value: String(layer.paths.length) },
    ],
  };
});

/* ── S753 · raster cels ─────────────────────────────────────────────── */

const s753: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  if (!shot.drawing) shot.drawing = { frames: [], onion: { enabled: false, range: 2, opacity: 40 }, stabilization: 0 };
  const wanted = Math.round(clamp(num(tokens(opts.text)[0], 12), 1, 240));
  const frames: DrawingFrame[] = [...(shot.drawing.frames ?? [])];
  const have = new Set(frames.map((frame) => frame.frame));
  const source = frames[0]?.dataUrl;
  let added = 0;
  for (let f = 0; f < wanted; f += 1) {
    if (have.has(f)) continue;
    frames.push({ frame: f, dataUrl: source ?? BLANK_CEL, createdAt: Date.now() });
    added += 1;
  }
  frames.sort((a, b) => a.frame - b.frame);
  shot.drawing.frames = frames;
  return {
    summary: `Raster timeline on “${shot.name}”: ${added} cel(s) added, ${frames.length} total over ${round(frames.length / fpsOf(p), 2)}s at ${fpsOf(p)} fps.`,
    details: [
      { label: "Cels", value: String(frames.length) },
      { label: "Added", value: String(added) },
      { label: "Blank cels", value: String(frames.filter((frame) => frame.dataUrl === BLANK_CEL || frame.dataUrl === source).length) },
    ],
  };
});

/* ── S754 · multiplane ─────────────────────────────────────────────── */

const PLANES: Array<{ depth: MultiplaneLayer["depth"]; name: string; z: number; parallax: number }> = [
  { depth: "background", name: "Background", z: 5, parallax: 60 },
  { depth: "midground", name: "Midground", z: 3, parallax: 35 },
  { depth: "characters", name: "Characters", z: 1, parallax: 15 },
  { depth: "foreground", name: "Foreground", z: 0.5, parallax: 8 },
];

const s754: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  if (!shot.stage) (shot.stage as unknown as Record<string, unknown>) = {};
  const stage = shot.stage as AnimShot["stage"];
  if (!Array.isArray(stage.multiplane)) stage.multiplane = [];
  const planes: MultiplaneLayer[] = stage.multiplane;
  for (const def of PLANES) {
    const existing = planes.find((plane) => plane.depth === def.depth);
    if (existing) continue;
    planes.push({ id: uid("plane"), name: def.name, depth: def.depth, depthValue: def.z, parallax: def.parallax, imageUrl: null, visible: true, locked: false });
  }
  const shift = clamp(num(tokens(opts.text)[0], 0), -100, 100);
  for (const plane of planes) plane.parallax = clamp(plane.parallax + shift, 0, 100);
  planes.sort((a, b) => b.depthValue - a.depthValue);
  return {
    summary: `Multiplane composer: ${planes.length} depth plane(s) sorted far→near${shift ? `, parallax shifted ${round(shift)}%` : ""}.`,
    details: planes.map((plane) => ({ label: plane.name, value: `z ${round(plane.depthValue, 2)} · parallax ${round(plane.parallax)}%` })),
  };
});

/* ── S755 · perspective guides ─────────────────────────────────────── */

const s755: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  const t = tokens(opts.text);
  const mode = t[0] === "two" || t[0] === "three" ? t[0] : t[0] === "one" ? "one" : "two";
  const horizon = clamp(num(t[1], 45), 0, 100);
  const guides = (shot.stage ?? ({} as AnimShot["stage"])).guides ?? { enabled: true, horizonY: 45, mode: "two" as const, points: [], showGrid: true, snap: true };
  const points = mode === "one"
    ? [{ id: uid("vp"), x: 50, y: horizon }]
    : mode === "two"
      ? [{ id: uid("vp"), x: 15, y: horizon }, { id: uid("vp"), x: 85, y: horizon }]
      : [{ id: uid("vp"), x: 15, y: horizon }, { id: uid("vp"), x: 85, y: horizon }, { id: uid("vp"), x: 50, y: clamp(horizon - 60, 0, 100) }];
  guides.enabled = true;
  guides.mode = mode;
  guides.horizonY = horizon;
  guides.points = points;
  guides.showGrid = true;
  guides.snap = true;
  (shot.stage as unknown as { guides: typeof guides }).guides = guides;
  return {
    summary: `Perspective guide: ${mode}-point, horizon at ${round(horizon)}%, ${points.length} vanishing point(s), snapping on.`,
    details: points.map((point, index) => ({ label: `VP ${index + 1}`, value: `${round(point.x)}%, ${round(point.y)}%` })),
  };
});

/* ── S756 · brush stabilization ────────────────────────────────────── */

const s756: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  if (!shot.drawing) shot.drawing = { frames: [], onion: { enabled: false, range: 2, opacity: 40 }, stabilization: 0 };
  const value = Math.round(clamp(num(tokens(opts.text)[0], 60), 0, 95));
  shot.drawing.stabilization = value;
  return {
    summary: `Brush stabilization set to ${value}% — the drawing canvas smooths pointer input by this amount.`,
    details: [
      { label: "Stabilization", value: `${value}%` },
      { label: "Smoothing radius", value: `${round(value / 5, 1)} px` },
    ],
  };
});

/* ── S757 · stroke editing ─────────────────────────────────────────── */

const s757: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  const first = tokens(opts.text)[0];
  const named = first && !Number.isFinite(Number(first)) ? first : undefined;
  let layer = layerOf(shot, named);
  let shape = shapesOf(layer).find((entry) => entry.points.length >= 3);
  if (!shape) {
    for (const candidate of drawingLayers(shot)) {
      const found = shapesOf(candidate).find((entry) => entry.points.length >= 3);
      if (found) { layer = candidate; shape = found; break; }
    }
  }
  if (!shape) throw new Error(`No stroke with 3+ anchors exists on “${shot.name}” yet.`);
  const strength = clamp(num(tokens(opts.text)[1], 0.5), 0, 1);
  let moved = 0;
  for (let i = 1; i < shape.points.length - 1; i += 1) {
    const prev = shape.points[i - 1]!;
    const current = shape.points[i]!;
    const next = shape.points[i + 1]!;
    const tx = (prev.x + next.x) / 2;
    const ty = (prev.y + next.y) / 2;
    const dx = (tx - current.x) * strength;
    const dy = (ty - current.y) * strength;
    moved += Math.hypot(dx, dy);
    current.x = round(current.x + dx, 2);
    current.y = round(current.y + dy, 2);
  }
  return {
    summary: `Smoothed ${shape.points.length} anchors on “${layer.name}” — total movement ${round(moved, 2)} stage-%.`,
    details: [
      { label: "Shape", value: shape.kind },
      { label: "Anchors", value: String(shape.points.length) },
      { label: "Strength", value: `${round(strength * 100)}%` },
    ],
  };
});

/* ── S758 · inbetween ──────────────────────────────────────────────── */

const s758: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  const layer = layerOf(shot);
  const shapes = shapesOf(layer).filter((shape) => shape.points.length >= 2);
  if (shapes.length < 2) throw new Error("Need two vector drawings on one layer to build an inbetween.");
  const a = shapes[0]!;
  const b = shapes[1]!;
  const count = Math.max(1, Math.min(a.points.length, b.points.length));
  const steps = Math.round(clamp(num(tokens(opts.text)[0], 3), 1, 12));
  const made: VecShape[] = [];
  for (let step = 1; step <= steps; step += 1) {
    const u = step / (steps + 1);
    const points: PathPoint[] = [];
    for (let i = 0; i < count; i += 1) {
      const pa = a.points[i]!;
      const pb = b.points[i]!;
      points.push(pt(pa.x + (pb.x - pa.x) * u, pa.y + (pb.y - pa.y) * u));
    }
    made.push({ id: uid("shape"), kind: a.kind, points, closed: a.closed, color: a.color, strokeWidth: a.strokeWidth, filled: a.filled });
  }
  layer.paths = [...layer.paths, ...made];
  return {
    summary: `Generated ${made.length} inbetween drawing(s) between “${a.kind}” and “${b.kind}” on ${layer.name}.`,
    details: [
      { label: "Steps", value: String(made.length) },
      { label: "Anchors each", value: String(count) },
      { label: "Shapes on layer", value: String(layer.paths.length) },
    ],
    note: "Anchors are interpolated between the two vector drawings; raster cels are not generated.",
  };
});

/* ── S759 · turnaround ─────────────────────────────────────────────── */

const s759: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  const palette = p.characters[0]?.palette ?? [];
  const base = palette[0] ?? "oklch(0.79 0.13 190)";
  const names = ["Front", "Side", "Back", "Three-quarter"];
  for (const name of names) {
    const label = `Turnaround ${name}`;
    if (shot.layers.some((layer) => layer.name === label)) continue;
    const layer = defaultStageLayer("drawing", label);
    layer.color = base;
    layer.paths = [headerShape(base), bodyShape(base)];
    shot.layers.push(layer);
  }
  const built = shot.layers.filter((layer) => layer.name.startsWith("Turnaround "));
  const width = 100 / Math.max(1, built.length);
  built.forEach((layer, index) => { layer.x = round(width / 2 + width * index, 2); });
  return {
    summary: `Turnaround sheet: ${built.length} view drawing(s) laid out side by side on “${shot.name}”.`,
    details: built.map((layer) => ({ label: layer.name, value: `x ${round(layer.x)}%` })),
  };
});

/* ── S760 · drawing layer manager ──────────────────────────────────── */

const s760: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  const drawings = drawingLayers(shot);
  if (drawings.length === 0) throw new Error("This shot has no drawing layers to manage.");
  const group = tokens(opts.text)[0] ?? "Drawings";
  for (const layer of drawings) layer.group = group;
  const duplicates = new Map<string, number>();
  for (const layer of drawings) duplicates.set(layer.name.toLowerCase(), (duplicates.get(layer.name.toLowerCase()) ?? 0) + 1);
  let renamed = 0;
  const seen = new Set<string>();
  for (const layer of drawings) {
    const key = layer.name.toLowerCase();
    if (seen.has(key)) { layer.name = `${layer.name} ${seen.size + 1}`; renamed += 1; }
    seen.add(layer.name.toLowerCase());
  }
  return {
    summary: `Grouped ${drawings.length} drawing layer(s) under “${group}”${renamed ? `, renamed ${renamed} duplicate(s)` : ""}.`,
    details: drawings.map((layer) => ({ label: layer.name, value: `${layer.paths.length} shape(s) · ${layer.visible ? "visible" : "hidden"}` })),
  };
});

/* ── S761 · reference board ────────────────────────────────────────── */

const s761: Handler = (project) => op(project, (p) => {
  const shot = shotOf(p);
  const stage = shot.stage;
  if (!stage) throw new Error("This shot has no stage to hold references.");
  if (!Array.isArray(stage.multiplane)) stage.multiplane = [];
  const character = p.characters[0];
  const views = Object.entries(character?.views ?? {}).filter(([, url]) => typeof url === "string" && url.length > 0) as Array<[string, string]>;
  const assets = p.assets.filter((asset) => (asset.kind === "background" || asset.kind === "storyboard") && typeof asset.data === "string" && asset.data.length > 0).slice(0, 4);
  let added = 0;
  views.forEach(([view, url], index) => {
    const id = `ref_${view}`;
    if (stage.multiplane.some((plane) => plane.id === id)) return;
    stage.multiplane.push({ id, name: `Ref · ${character?.name ?? "Character"} ${view}`, depth: "background", depthValue: 8 + index, parallax: 0, imageUrl: url, visible: true, locked: true });
    added += 1;
  });
  for (const asset of assets) {
    const id = `ref_asset_${asset.id}`;
    if (stage.multiplane.some((plane) => plane.id === id)) continue;
    stage.multiplane.push({ id, name: `Ref · ${asset.name}`, depth: "background", depthValue: 12, parallax: 0, imageUrl: asset.data, visible: true, locked: true });
    added += 1;
  }
  const refs = stage.multiplane.filter((plane) => plane.name.startsWith("Ref ·"));
  return {
    summary: refs.length
      ? `Reference board: ${refs.length} pinned reference(s), ${added} new this run.`
      : "No reference images exist yet: add character views or image assets, then run this again.",
    details: refs.slice(0, 6).map((plane) => ({ label: plane.name, value: plane.imageUrl ? "image pinned" : "no image" })),
  };
});

/* ── S762 · line art cleanup ───────────────────────────────────────── */

const s762: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  const t = tokens(opts.text);
  const named = t[0] && !Number.isFinite(Number(t[0])) ? t[0] : undefined;
  const layer = layerOf(shot, named);
  const tolerance = clamp(num(t[named ? 1 : 0], 0.6), 0.05, 10);
  let removed = 0;
  let simplified = 0;
  for (const shape of shapesOf(layer)) {
    const kept: PathPoint[] = [];
    for (const point of shape.points) {
      const last = kept[kept.length - 1];
      if (last && Math.hypot(point.x - last.x, point.y - last.y) <= tolerance) { removed += 1; continue; }
      kept.push({ ...point, x: round(point.x, 2), y: round(point.y, 2) });
    }
    if (kept.length !== shape.points.length) { shape.points = kept; simplified += 1; }
  }
  return {
    summary: `Cleanup on “${layer.name}”: removed ${removed} duplicate anchor(s) within ${round(tolerance, 2)}% on ${simplified} shape(s).`,
    details: [
      { label: "Shapes cleaned", value: String(simplified) },
      { label: "Anchors removed", value: String(removed) },
      { label: "Tolerance", value: `${round(tolerance, 2)} stage-%` },
    ],
  };
});

/* ── S763 · color regions ──────────────────────────────────────────── */

const s763: Handler = (project) => op(project, (p) => {
  const shot = shotOf(p);
  const palette = p.characters[0]?.palette ?? [];
  if (palette.length === 0) throw new Error("This character has no palette: extract or add colours first.");
  const layers = drawingLayers(shot);
  if (layers.length === 0) throw new Error("No drawing layers to colour.");
  let filled = 0;
  let index = 0;
  for (const layer of layers) {
    for (const shape of shapesOf(layer)) {
      if (!shape.closed) continue;
      if (!shape.filled) { shape.filled = true; filled += 1; }
      shape.color = palette[index % palette.length]!;
      index += 1;
    }
  }
  return {
    summary: `Detected ${index} closed region(s); filled ${filled} and applied ${palette.length} palette colour(s).`,
    details: [
      { label: "Regions", value: String(index) },
      { label: "Newly filled", value: String(filled) },
      { label: "Palette", value: String(palette.length) },
    ],
    note: "Regions come from closed vector shapes; raster cels are not scanned.",
  };
});

/* ── S764 · palette consistency ────────────────────────────────────── */

const s764: Handler = (project) => op(project, (p) => {
  const shot = shotOf(p);
  const palette = (p.characters[0]?.palette ?? []).map(hexRgb).filter((rgb): rgb is [number, number, number] => rgb !== null);
  if (palette.length === 0) throw new Error("The selected character has no hex palette to match against.");
  let snapped = 0;
  let skipped = 0;
  for (const layer of drawingLayers(shot)) {
    const current = hexRgb(layer.color);
    if (!current) { skipped += 1; continue; }
    let best: [number, number, number] | null = null;
    let bestDistance = Infinity;
    for (const entry of palette) {
      const distance = (entry[0] - current[0]) ** 2 + (entry[1] - current[1]) ** 2 + (entry[2] - current[2]) ** 2;
      if (distance < bestDistance) { bestDistance = distance; best = entry; }
    }
    if (!best) continue;
    const hex = `#${best.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
    if (hex.toLowerCase() !== layer.color.toLowerCase()) { layer.color = hex; snapped += 1; }
    for (const shape of shapesOf(layer)) if (hexRgb(shape.color)) shape.color = hex;
  }
  return {
    summary: `Palette consistency: ${snapped} layer(s) snapped to the nearest of ${palette.length} palette colour(s)${skipped ? `, ${skipped} non-hex layer(s) skipped` : ""}.`,
    details: [{ label: "Palette", value: String(palette.length) }, { label: "Changed", value: String(snapped) }, { label: "Skipped", value: String(skipped) }],
  };
});

/* ── S765 · 2D camera ──────────────────────────────────────────────── */

const s765: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  const stage = shot.stage;
  if (!stage?.camera) throw new Error("This shot has no camera path.");
  const t = tokens(opts.text);
  const fromX = clamp(num(t[0], 40), -50, 150);
  const toX = clamp(num(t[1], 60), -50, 150);
  const zoom = clamp(num(t[2], 1.25), 0.25, 8);
  const duration = shot.duration > 0 ? shot.duration : 2;
  const keys: CameraKeyPosition[] = stage.camera.keys;
  keys.length = 0;
  keys.push({ id: uid("cam"), t: 0, x: fromX, y: 50, zoom: 1, rotation: 0 });
  keys.push({ id: uid("cam"), t: round(duration, 3), x: toX, y: 50, zoom, rotation: 0 });
  stage.camera.easing = "ease-in-out";
  return {
    summary: `Camera pans ${round(fromX)}% → ${round(toX)}% and zooms to ${round(zoom, 2)}× over ${round(duration, 2)}s.`,
    details: [
      { label: "Keys", value: String(keys.length) },
      { label: "Easing", value: stage.camera.easing },
      { label: "Shot", value: shot.name },
    ],
  };
});

/* ── S766 · parallax ───────────────────────────────────────────────── */

const s766: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  const stage = shot.stage;
  if (!stage || !Array.isArray(stage.multiplane) || stage.multiplane.length === 0) throw new Error("Run “Background Composer” first: this shot has no multiplane layers.");
  const pan = clamp(num(tokens(opts.text)[0], 15), -100, 100);
  const cameraX = clamp(50 + pan, -50, 150);
  const report: Array<{ label: string; value: string }> = [];
  for (const plane of stage.multiplane) {
    const offset = round(((cameraX - 50) * plane.parallax) / 100, 2);
    report.push({ label: plane.name, value: `parallax ${round(plane.parallax)}% → ${offset}% shift` });
  }
  if (stage.camera) {
    const keys = stage.camera.keys;
    const duration = shot.duration > 0 ? shot.duration : 2;
    keys.length = 0;
    keys.push({ id: uid("cam"), t: 0, x: 50, y: 50, zoom: 1, rotation: 0 });
    keys.push({ id: uid("cam"), t: round(duration, 3), x: cameraX, y: 50, zoom: 1, rotation: 0 });
  }
  return {
    summary: `Parallax: camera travels ${pan}% across ${stage.multiplane.length} depth plane(s) at their own rates.`,
    details: report,
  };
});

/* ── S767 · frame exposure ─────────────────────────────────────────── */

const s767: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  if (!shot.xsheets || shot.xsheets.length === 0) throw new Error("This shot has no exposure sheet: create one first.");
  const t = tokens(opts.text);
  const exposure = Math.round(clamp(num(t[0], 2), 1, 4));
  const wanted = (t[1] ?? "").toLowerCase();
  let changed = 0;
  let cells = 0;
  for (const sheet of shot.xsheets) {
    for (const cell of sheet.cells as XSheetCell[]) {
      cells += 1;
      if (wanted === "keys" && cell.kind !== "key") continue;
      if (wanted === "blanks" && cell.kind !== "blank") continue;
      if (cell.exposure !== exposure) { cell.exposure = exposure; changed += 1; }
    }
  }
  const onTwos = exposure === 2 ? "on twos" : exposure === 3 ? "on threes" : exposure === 4 ? "on fours" : "on ones";
  return {
    summary: `Exposure set ${onTwos}: ${changed} of ${cells} cell(s) updated across ${shot.xsheets.length} sheet(s).`,
    details: [
      { label: "Exposure", value: `${exposure} frame(s)` },
      { label: "Changed", value: String(changed) },
      { label: "Cells", value: String(cells) },
    ],
  };
});

/* ── S768 · registration ───────────────────────────────────────────── */

const s768: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  const layer = layerOf(shot);
  const shapes = shapesOf(layer);
  if (shapes.length === 0) throw new Error(`“${layer.name}” has no drawing to register.`);
  const t = tokens(opts.text);
  const targetX = clamp(num(t[0], 50), 0, 100);
  const targetY = clamp(num(t[1], 50), 0, 100);
  const anchor = shapes[0]!.points[0];
  if (!anchor) throw new Error("The registration anchor cannot be read from an empty shape.");
  const dx = targetX - anchor.x;
  const dy = targetY - anchor.y;
  for (const shape of shapes) {
    for (const point of shape.points) { point.x = round(point.x + dx, 2); point.y = round(point.y + dy, 2); }
  }
  return {
    summary: `Registered “${layer.name}” to ${round(targetX)}%, ${round(targetY)}% (moved ${round(dx, 2)}, ${round(dy, 2)}).`,
    details: [
      { label: "Shapes moved", value: String(shapes.length) },
      { label: "Delta x", value: `${round(dx, 2)}%` },
      { label: "Delta y", value: `${round(dy, 2)}%` },
    ],
  };
});

/* ── S769 · shape morph ────────────────────────────────────────────── */

const s769: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  const layer = layerOf(shot);
  const shapes = shapesOf(layer).filter((shape) => shape.points.length >= 2);
  if (shapes.length < 2) throw new Error("Need two vector shapes on the layer to morph between.");
  const a = shapes[0]!;
  const b = shapes[1]!;
  const steps = Math.round(clamp(num(tokens(opts.text)[0], 4), 1, 24));
  const count = Math.min(a.points.length, b.points.length);
  const made: VecShape[] = [];
  for (let step = 1; step <= steps; step += 1) {
    const u = step / (steps + 1);
    const points: PathPoint[] = [];
    for (let i = 0; i < count; i += 1) {
      const pa = a.points[i]!;
      const pb = b.points[i]!;
      points.push(pt(pa.x + (pb.x - pa.x) * u, pa.y + (pb.y - pa.y) * u));
    }
    made.push({ id: uid("shape"), kind: a.kind, points, closed: a.closed, color: a.color, strokeWidth: a.strokeWidth, filled: a.filled });
  }
  layer.paths = [...layer.paths, ...made];
  const key = { id: uid("k"), t: 0, prop: "scale" as const, value: 1, ease: "ease-in-out" as const };
  layer.keyframes.push(key);
  return {
    summary: `Morph chain: ${made.length} intermediate shape(s) from “${a.kind}” to “${b.kind}”.`,
    details: [
      { label: "Steps", value: String(steps) },
      { label: "Anchors", value: String(count) },
      { label: "Total shapes", value: String(layer.paths.length) },
    ],
  };
});

/* ── S770 · draw-on ────────────────────────────────────────────────── */

const s770: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  const layer = layerOf(shot);
  const shapes = shapesOf(layer);
  const source = shapes[0];
  if (!source || source.points.length < 2) throw new Error(`“${layer.name}” needs a stroke to animate.`);
  const steps = Math.round(clamp(num(tokens(opts.text)[0], 6), 2, 24));
  const made: VecShape[] = [];
  for (let step = 1; step <= steps; step += 1) {
    const count = Math.max(2, Math.round((source.points.length * step) / steps));
    const points = source.points.slice(0, count).map((point) => pt(point.x, point.y));
    made.push({ id: uid("shape"), kind: source.kind, points, closed: false, color: source.color, strokeWidth: source.strokeWidth, filled: false });
  }
  layer.paths = [...layer.paths, ...made];
  layer.keyframes.length = 0;
  layer.keyframes.push({ id: uid("k"), t: 0, prop: "opacity", value: 0, ease: "linear" });
  const duration = shot.duration > 0 ? shot.duration : 2;
  layer.keyframes.push({ id: uid("k"), t: round(duration, 3), prop: "opacity", value: 100, ease: "linear" });
  return {
    summary: `Draw-on: ${made.length} staged stroke lengths plus a 0→100% opacity reveal over ${round(duration, 2)}s.`,
    details: [
      { label: "Stages", value: String(made.length) },
      { label: "Keys", value: String(layer.keyframes.length) },
      { label: "Anchors", value: String(source.points.length) },
    ],
    note: "The shape list grows stage by stage; the stage renderer draws whole shapes rather than a dash offset.",
  };
});

/* ── S771 · 2D puppet ─────────────────────────────────────────────── */

const s771: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  const layer = layerOf(shot);
  const shapes = shapesOf(layer);
  if (shapes.length === 0) throw new Error(`“${layer.name}” has no vector drawing to puppet.`);
  const t = tokens(opts.text);
  const angle = (clamp(num(t[0], 15), -180, 180) * Math.PI) / 180;
  const radius = clamp(num(t[1], 25), 1, 100);
  const anchor = shapes[0]!.points[0];
  if (!anchor) throw new Error("The puppet pivot cannot be read from an empty shape.");
  const pivot = { x: anchor.x, y: anchor.y };
  let moved = 0;
  for (const shape of shapes) {
    for (const point of shape.points) {
      const distance = Math.hypot(point.x - pivot.x, point.y - pivot.y);
      const falloff = clamp(1 - distance / radius, 0, 1);
      const dx = point.x - pivot.x;
      const dy = point.y - pivot.y;
      const cos = Math.cos(angle * falloff);
      const sin = Math.sin(angle * falloff);
      point.x = round(pivot.x + dx * cos - dy * sin, 2);
      point.y = round(pivot.y + dx * sin + dy * cos, 2);
      moved += 1;
    }
  }
  return {
    summary: `2D puppet: rotated ${moved} anchor(s) up to ${round((angle * 180) / Math.PI)}° with a ${round(radius)}% falloff radius.`,
    details: [
      { label: "Anchors moved", value: String(moved) },
      { label: "Pivot", value: `${round(pivot.x)}%, ${round(pivot.y)}%` },
      { label: "Falloff", value: `${round(radius)}%` },
    ],
    note: "Vector anchors deform; raster cels have no puppet pins.",
  };
});

/* ── S772 · cutout ─────────────────────────────────────────────────── */

const s772: Handler = (project) => op(project, (p) => {
  const shot = shotOf(p);
  const source = drawingLayers(shot).find((layer) => shapesOf(layer).length >= 2) ?? layerOf(shot);
  const shapes = shapesOf(source);
  if (shapes.length === 0) throw new Error(`“${source.name}” has no shapes to cut out.`);
  const made: StageLayer[] = [];
  shapes.forEach((shape, index) => {
    const part = defaultStageLayer("drawing", `${source.name} · part ${index + 1}`);
    part.color = shape.color;
    part.paths = [shape];
    part.x = source.x;
    part.y = source.y;
    part.keyframes.push({ id: uid("k"), t: 0, prop: "rotation", value: 0, ease: "ease-in-out" });
    made.push(part);
  });
  shot.layers.push(...made);
  source.visible = false;
  return {
    summary: `Cutout: split “${source.name}” into ${made.length} animatable part layer(s); the source is hidden.`,
    details: made.slice(0, 8).map((layer) => ({ label: layer.name, value: `${layer.paths.length} shape` })),
  };
});

/* ── S773 · reference opacity ──────────────────────────────────────── */

const s773: Handler = (project, opts) => op(project, (p) => {
  const shot = shotOf(p);
  const value = Math.round(clamp(num(tokens(opts.text)[0], 35), 0, 100));
  const refs = shot.layers.filter((layer) => layer.name.toLowerCase().includes("ref") || layer.kind === "background");
  if (refs.length === 0) throw new Error("No reference or background layer exists on this shot.");
  for (const layer of refs) layer.opacity = value;
  const planes = shot.stage?.multiplane?.filter((plane) => plane.name.startsWith("Ref ·")) ?? [];
  return {
    summary: `Reference opacity set to ${value}% on ${refs.length} layer(s)${planes.length ? `; ${planes.length} pinned plane(s) unchanged` : ""}.`,
    details: refs.slice(0, 8).map((layer) => ({ label: layer.name, value: `${layer.opacity}%` })),
  };
});

/* ── S774 · playback monitor ───────────────────────────────────────── */

const s774: Handler = (project) => op(project, (p) => {
  const shot = shotOf(p);
  if (shot.layers.length === 0) throw new Error("No layers on this shot to sample.");
  const fps = fpsOf(p);
  const frames = Math.max(1, Math.round((shot.duration > 0 ? shot.duration : 2) * fps));
  const started = Date.now();
  let samples = 0;
  for (let frame = 0; frame < frames; frame += 1) {
    const t = frame / fps;
    for (const layer of shot.layers) {
      for (const prop of ["x", "y", "rotation", "scale", "opacity"] as const) { layerValueAt(layer, prop, t); samples += 1; }
    }
  }
  const elapsed = Math.max(0.001, Date.now() - started);
  const perFrame = elapsed / frames;
  return {
    summary: `Playback monitor: ${frames} frames × ${shot.layers.length} layers sampled in ${round(elapsed, 2)}ms (${round(perFrame, 3)}ms/frame).`,
    details: [
      { label: "Samples", value: String(samples) },
      { label: "Per frame", value: `${round(perFrame, 3)} ms` },
      { label: "Budget", value: `${round(1000 / fps, 2)} ms/frame at ${fps} fps` },
    ],
    note: "CPU keyframe sampling only; viewport draw and GPU time are not measured.",
  };
});

/* ── S775 · scene assembly ─────────────────────────────────────────── */

const s775: Handler = (project) => op(project, (p) => {
  const shot = shotOf(p);
  const rank = (layer: StageLayer) => (layer.kind === "background" ? 0 : layer.name.startsWith("Ref") ? 1 : layer.kind === "character" ? 2 : layer.kind === "drawing" ? 3 : layer.kind === "prop" ? 4 : 5);
  shot.layers.sort((a, b) => rank(a) - rank(b));
  const hasBackground = shot.layers.some((layer) => layer.kind === "background");
  if (!hasBackground) {
    const background = defaultStageLayer("background", "Background");
    background.paths = [{ id: uid("shape"), kind: "rect", points: [pt(0, 0), pt(100, 100)], closed: true, color: "oklch(0.35 0.05 250)", strokeWidth: 0, filled: true }];
    shot.layers.unshift(background);
  }
  const scene = p.scenes.find((entry) => entry.shots.includes(shot));
  const duration = (scene?.shots ?? [shot]).reduce((sum, entry) => sum + (entry.duration ?? 0), 0);
  return {
    summary: `Scene assembled: ${shot.layers.length} layer(s) ordered for “${shot.name}”, scene runs ${round(duration, 2)}s over ${scene?.shots.length ?? 1} shot(s).`,
    details: shot.layers.slice(0, 8).map((layer, index) => ({ label: `${index + 1}. ${layer.name}`, value: `${layer.kind}${layer.visible ? "" : " · hidden"}` })),
  };
});

const HANDLERS: Record<string, Handler> = {
  S751: s751,
  S752: s752,
  S753: s753,
  S754: s754,
  S755: s755,
  S756: s756,
  S757: s757,
  S758: s758,
  S759: s759,
  S760: s760,
  S761: s761,
  S762: s762,
  S763: s763,
  S764: s764,
  S765: s765,
  S766: s766,
  S767: s767,
  S768: s768,
  S769: s769,
  S770: s770,
  S771: s771,
  S772: s772,
  S773: s773,
  S774: s774,
  S775: s775,
};

export const DRAWING_IDS = Object.keys(HANDLERS);

export function hasDrawingFeature(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(HANDLERS, id);
}

export function runDrawingFeature(id: string, project: AnimProject, opts: DrawingOptions = {}): Stage1Result | null {
  const handler = HANDLERS[id];
  if (!handler) return null;
  try {
    return handler(project, opts);
  } catch (error) {
    return {
      summary: `${id} could not run: ${error instanceof Error ? error.message : String(error)}`,
      details: [],
    };
  }
}
