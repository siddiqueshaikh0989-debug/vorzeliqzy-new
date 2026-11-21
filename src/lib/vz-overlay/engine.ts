/**
 * Group K — viewport overlays and performance UX.
 *
 * The engine produces real drawable data instead of numbers that never reach a
 * surface: per-vertex weight heat colours, world-space controller/widget
 * outlines, transform-gizmo handles, a 3D motion path, a 1,000 fps sub-frame
 * sampler and an octahedral skeleton mesh. The CPU profiler reports per-stage
 * rig evaluation timings and never claims GPU or draw-call timings.
 *
 * Everything here is deterministic and CPU-only: there is no GPU backend, so
 * every profiler report lists what was measured and what was not.
 */
import type {
  AnimProject,
  AnimShot,
  CharacterRigState,
  LayerProp,
  RigBone,
  StageLayer,
} from "../animation-studio/types";
import type { Model3DObject } from "../animation-studio/model3d";
import { layerValueAt } from "../animation-studio/types";
import { solveFK } from "../animation-studio/rig";
import { boneWorldRest } from "../vz-skin/engine";
import type { Vec3 } from "../vz/engine/mesh";

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const round = (n: number, digits = 2) => Number(n.toFixed(digits));

/* ── heat ramp ──────────────────────────────────────────────────────── */

export interface Rgb {
  x: number;
  y: number;
  z: number;
}

const STOPS: Array<[number, [number, number, number]]> = [
  [0, [0.18, 0.3, 0.98]],
  [0.25, [0.1, 0.85, 0.92]],
  [0.5, [0.35, 0.9, 0.4]],
  [0.75, [0.98, 0.85, 0.22]],
  [1, [0.96, 0.26, 0.2]],
];

/** Blue → cyan → green → yellow → red for a 0..1 influence. */
export function heatColour(t: number): Rgb {
  const value = clamp(t, 0, 1);
  for (let index = 1; index < STOPS.length; index += 1) {
    const [stop, rgb] = STOPS[index]!;
    if (value > stop) continue;
    const [prevStop, prev] = STOPS[index - 1]!;
    const span = stop - prevStop || 1;
    const k = (value - prevStop) / span;
    return {
      x: prev[0] + (rgb[0] - prev[0]) * k,
      y: prev[1] + (rgb[1] - prev[1]) * k,
      z: prev[2] + (rgb[2] - prev[2]) * k,
    };
  }
  const last = STOPS[STOPS.length - 1]![1];
  return { x: last[0], y: last[1], z: last[2] };
}

export function heatCss(t: number): string {
  const { x, y, z } = heatColour(t);
  return `rgb(${Math.round(x * 255)}, ${Math.round(y * 255)}, ${Math.round(z * 255)})`;
}

export function heatLegend(steps = 5): Array<{ t: number; label: string; css: string }> {
  const out: Array<{ t: number; label: string; css: string }> = [];
  for (let index = 0; index < steps; index += 1) {
    const t = steps === 1 ? 0 : index / (steps - 1);
    out.push({ t, label: `${Math.round(t * 100)}%`, css: heatCss(t) });
  }
  return out;
}

/* ── bone-weight heatmap ────────────────────────────────────────────── */

export interface WeightHeat {
  objectId: string;
  objectName: string;
  boneId: string | null;
  boneName: string | null;
  vertices: number;
  coloured: number;
  unweighted: number;
  peak: number;
  mean: number;
  influences: number;
  values: number[];
  colors: Rgb[];
  legend: Array<{ t: number; label: string; css: string }>;
}

const UNWEIGHTED: Rgb = { x: 0.42, y: 0.42, z: 0.48 };

/**
 * Per-vertex influence for one bone (or the dominant bone when `boneId` is
 * omitted), normalised to the mesh peak and ramped to RGB. Writing the colours
 * back to `object.colors` is what the viewport draws.
 */
export function weightHeat(object: Model3DObject, boneId?: string | null): WeightHeat | null {
  const skin = object.skin;
  if (!skin) return null;
  const bone = boneId ? skin.boneIds.includes(boneId) ? boneId : null : null;
  const raw = skin.influences.map((influences) => {
    if (!influences.length) return 0;
    if (bone) return influences.filter((entry) => entry.boneId === bone).reduce((sum, entry) => sum + entry.weight, 0);
    return influences.reduce((max, entry) => Math.max(max, entry.weight), 0);
  });
  const peak = raw.reduce((max, value) => Math.max(max, value), 0);
  const scale = peak > 1e-6 ? peak : 1;
  let unweighted = 0;
  let sum = 0;
  let influences = 0;
  const values = raw.map((value) => {
    if (value <= 1e-6) {
      unweighted += 1;
      return 0;
    }
    sum += value;
    return clamp(value / scale, 0, 1);
  });
  for (const entry of skin.influences) influences += entry.length;
  const colors = values.map((value, index) => (raw[index] ?? 0) > 1e-6 ? heatColour(value) : UNWEIGHTED);
  const coloured = values.length - unweighted;
  return {
    objectId: object.id,
    objectName: object.name,
    boneId: bone,
    boneName: bone ? bone.replace(/^bone_/, "") : null,
    vertices: values.length,
    coloured,
    unweighted,
    peak: round(peak, 4),
    mean: coloured ? round(sum / coloured, 4) : 0,
    influences,
    values,
    colors,
    legend: heatLegend(5),
  };
}

/** Writes the heat colours onto the mesh so the viewport renders them. */
export function applyWeightHeat(object: Model3DObject, boneId?: string | null): WeightHeat | null {
  const heat = weightHeat(object, boneId);
  if (!heat) return null;
  object.colors = heat.colors.map((colour) => ({ ...colour }));
  return heat;
}

/** Clears per-vertex heat colours (the base material colour returns). */
export function clearWeightHeat(object: Model3DObject): boolean {
  if (!object.colors?.length) return false;
  object.colors = undefined;
  return true;
}

/* ── controller widgets ─────────────────────────────────────────────── */

export type WidgetShape = "circle" | "box" | "diamond";

export interface CtrlSpec {
  shape: WidgetShape;
  colour: string;
  radius: number | null;
}

const SHAPE_ALIASES: Record<string, WidgetShape> = {
  circle: "circle",
  ring: "circle",
  round: "circle",
  box: "box",
  rect: "box",
  square: "box",
  diamond: "diamond",
  rhombus: "diamond",
};

/** Parses `circle`, `rect:#22d3ee` and `diamond:0.4:#f59e0b`. */
export function parseCtrlSpec(spec: string | undefined): CtrlSpec {
  const parts = (spec ?? "").trim().split(":");
  const shape = SHAPE_ALIASES[(parts[0] ?? "circle").toLowerCase()] ?? "circle";
  const colour = parts.find((entry) => /^#|^rgb|^hsl/i.test(entry)) ?? "#38bdf8";
  const radius = parts.map((entry) => Number(entry)).find((value) => Number.isFinite(value) && value !== 0) ?? null;
  return { shape, colour, radius };
}

export function shapePoints(shape: WidgetShape, radius: number): Array<{ x: number; y: number }> {
  if (shape === "box") {
    return [
      { x: -radius, y: -radius },
      { x: radius, y: -radius },
      { x: radius, y: radius },
      { x: -radius, y: radius },
    ];
  }
  if (shape === "diamond") {
    return [
      { x: 0, y: -radius },
      { x: radius, y: 0 },
      { x: 0, y: radius },
      { x: -radius, y: 0 },
    ];
  }
  const points: Array<{ x: number; y: number }> = [];
  for (let index = 0; index < 16; index += 1) {
    const angle = (index / 16) * Math.PI * 2;
    points.push({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
  }
  return points;
}

export interface WidgetOverlay {
  boneId: string;
  boneName: string;
  shape: WidgetShape;
  colour: string;
  closed: boolean;
  points: Vec3[];
}

/** World-space outlines for every `ctrl:` widget stored on the rig. */
export function widgetOverlays(rig: CharacterRigState, radiusScale = 0.32): WidgetOverlay[] {
  const worlds = boneWorldRest(rig);
  const out: WidgetOverlay[] = [];
  for (const [key, spec] of Object.entries(rig.boneMap ?? {})) {
    if (!key.startsWith("ctrl:")) continue;
    const bone = rig.bones.find((entry) => entry.id === key.slice(5));
    if (!bone) continue;
    const world = worlds.get(bone.id);
    if (!world) continue;
    const parsed = parseCtrlSpec(spec);
    const radius = parsed.radius ?? Math.max(0.08, bone.length * radiusScale);
    const angle = (world.rotation * Math.PI) / 180;
    const points = shapePoints(parsed.shape, radius).map((point) => ({
      x: world.x + point.x * Math.cos(angle) - point.y * Math.sin(angle),
      y: world.y + point.x * Math.sin(angle) + point.y * Math.cos(angle),
      z: 0,
    }));
    out.push({
      boneId: bone.id,
      boneName: bone.name,
      shape: parsed.shape,
      colour: parsed.colour,
      closed: true,
      points,
    });
  }
  return out;
}

const ROLE_COLOURS: Array<[RegExp, string, WidgetShape]> = [
  [/root|hips|pelvis/i, "#f59e0b", "circle"],
  [/spine|chest|torso/i, "#a78bfa", "diamond"],
  [/head|neck/i, "#38bdf8", "circle"],
  [/hand|wrist/i, "#22d3ee", "box"],
  [/foot|toe|ankle/i, "#4ade80", "diamond"],
  [/shoulder|clavicle/i, "#fb7185", "circle"],
  [/arm|elbow|forearm/i, "#c084fc", "diamond"],
  [/leg|thigh|knee|shin/i, "#facc15", "diamond"],
];

/** Builds a full controller set from the rig's bone roles. */
export function defaultControllerShapes(rig: CharacterRigState): Array<{ boneId: string; shape: WidgetShape; colour: string; radius: number }> {
  return rig.bones.map((bone) => {
    const hit = ROLE_COLOURS.find(([pattern]) => pattern.test(bone.name));
    return {
      boneId: bone.id,
      shape: hit?.[2] ?? "circle",
      colour: hit?.[1] ?? "#94a3b8",
      radius: round(Math.max(0.08, bone.length * 0.26), 3),
    };
  });
}

/** Stores the controller set on the rig (controllers + `ctrl:` bone map). */
export function writeControllerShapes(
  rig: CharacterRigState,
  entries: Array<{ boneId: string; shape: WidgetShape; colour: string; radius: number }>,
): number {
  rig.controllers = entries.map((entry) => ({
    boneId: entry.boneId,
    shape: entry.shape === "box" ? "box" : entry.shape,
    radius: entry.radius,
    colour: entry.colour,
  }));
  rig.boneMap = { ...(rig.boneMap ?? {}) };
  for (const entry of entries) {
    rig.boneMap[`ctrl:${entry.boneId}`] = `${entry.shape}:${entry.colour}:${entry.radius}`;
  }
  return entries.length;
}

/* ── transform gizmo ────────────────────────────────────────────────── */

export type GizmoMode = "translate" | "rotate" | "scale";

export interface GizmoHandle {
  id: string;
  axis: "x" | "y" | "z";
  kind: "axis" | "ring" | "tip";
  colour: string;
  closed: boolean;
  points: Vec3[];
}

const AXIS_COLOURS: Record<"x" | "y" | "z", string> = {
  x: "#f87171",
  y: "#4ade80",
  z: "#60a5fa",
};

export function snapValue(value: number, step: number): number {
  if (!(step > 0)) return value;
  return Math.round(value / step) * step;
}

export function snapPoint(point: Vec3, step: number): Vec3 {
  return { x: snapValue(point.x, step), y: snapValue(point.y, step), z: snapValue(point.z, step) };
}

/** World-space handles for the requested gizmo mode at the grid origin. */
export function gizmoHandles(
  grid: { size: number; snap: number; space: string },
  mode: GizmoMode = "translate",
): GizmoHandle[] {
  const axisLength = Math.max(0.5, grid.size * 0.32);
  const tip = Math.max(0.06, axisLength * 0.12);
  const handles: GizmoHandle[] = [];
  const axes: Array<{ axis: "x" | "y" | "z"; direction: Vec3 }> = [
    { axis: "x", direction: { x: 1, y: 0, z: 0 } },
    { axis: "y", direction: { x: 0, y: 1, z: 0 } },
    { axis: "z", direction: { x: 0, y: 0, z: 1 } },
  ];
  for (const { axis, direction } of axes) {
    const colour = AXIS_COLOURS[axis];
    const end = { x: direction.x * axisLength, y: direction.y * axisLength, z: direction.z * axisLength };
    if (mode === "rotate") {
      const ring: Vec3[] = [];
      for (let index = 0; index < 24; index += 1) {
        const angle = (index / 24) * Math.PI * 2;
        const radius = axisLength * 0.8;
        if (axis === "x") ring.push({ x: 0, y: Math.cos(angle) * radius, z: Math.sin(angle) * radius });
        else if (axis === "y") ring.push({ x: Math.cos(angle) * radius, y: 0, z: Math.sin(angle) * radius });
        else ring.push({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, z: 0 });
      }
      handles.push({ id: `rotate-${axis}`, axis, kind: "ring", colour, closed: true, points: ring });
      continue;
    }
    handles.push({
      id: `${mode}-${axis}`,
      axis,
      kind: "axis",
      colour,
      closed: false,
      points: [{ x: 0, y: 0, z: 0 }, end],
    });
    if (mode === "scale") {
      const cube: Vec3[] = [];
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        cube.push({ x: end.x + sx * tip, y: end.y + sy * tip, z: end.z + sz * tip });
      }
      handles.push({ id: `cube-${axis}`, axis, kind: "tip", colour, closed: false, points: cube });
    } else {
      handles.push({
        id: `tip-${axis}`,
        axis,
        kind: "tip",
        colour,
        closed: true,
        points: [
          { x: end.x + tip, y: end.y, z: end.z },
          { x: end.x, y: end.y + tip, z: end.z },
          { x: end.x, y: end.y, z: end.z + tip },
        ],
      });
    }
  }
  return handles;
}

/* ── sub-frame sampling ─────────────────────────────────────────────── */

export interface SubframeSample {
  frame: number;
  time: number;
  value: number;
}

export interface SubframeSeries {
  prop: LayerProp;
  rate: number;
  samples: SubframeSample[];
  min: number;
  max: number;
  /** Largest difference between a sub-frame sample and the whole-frame value. */
  offGridError: number;
  offGrid: number;
}

const MAX_SAMPLES = 8000;

/** Samples one channel at `rate` Hz across the shot duration. */
export function subframeSeries(
  layer: StageLayer,
  prop: LayerProp,
  rate: number,
  duration = 2,
): SubframeSeries {
  const hz = clamp(Math.round(rate), 24, 1000);
  const count = Math.min(MAX_SAMPLES, Math.max(2, Math.round(duration * hz)));
  const stepTime = duration / (count - 1);
  const samples: SubframeSample[] = [];
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  let offGridError = 0;
  let offGrid = 0;
  for (let index = 0; index < count; index += 1) {
    const time = index * stepTime;
    const value = layerValueAt(layer, prop, time);
    const frame = time * 24;
    const whole = layerValueAt(layer, prop, Math.round(frame) / 24);
    const error = Math.abs(value - whole);
    if (error > 1e-9) offGrid += 1;
    offGridError = Math.max(offGridError, error);
    min = Math.min(min, value);
    max = Math.max(max, value);
    samples.push({ frame: round(frame, 3), time: round(time, 5), value: round(value, 4) });
  }
  return { prop, rate: hz, samples, min: round(min, 3), max: round(max, 3), offGridError: round(offGridError, 4), offGrid };
}

/** Every key whose time does not land on a whole project frame. */
export function subframeKeys(layer: StageLayer, fps: number): Array<{ prop: LayerProp; t: number; frame: number; offGrid: boolean }> {
  return layer.keyframes.map((key) => {
    const frame = key.t * fps;
    return { prop: key.prop, t: round(key.t, 5), frame: round(frame, 3), offGrid: Math.abs(frame - Math.round(frame)) > 1e-3 };
  });
}

/* ── 3D motion path ─────────────────────────────────────────────────── */

export interface Path3D {
  layerId: string | null;
  layerName: string;
  anchors: number;
  points: Vec3[];
  samples: Vec3[];
  length: number;
  depth: number;
}

/** The stage's percentage-space anchors lifted into 3D using the layer depth. */
export function motionPath3D(shot: AnimShot): Path3D {
  const path = shot.motionPath;
  const layer = shot.layers.find((entry) => entry.id === path.attachedLayerId) ?? shot.layers[0] ?? null;
  const depth = layer?.z ?? 0;
  const toWorld = (point: { x: number; y: number; z?: number }): Vec3 => ({
    x: (point.x - 50) / 10,
    y: (50 - point.y) / 10,
    z: ((point.z ?? depth) - depth) / 10,
  });
  const points = path.points.map(toWorld);
  const samples: Vec3[] = [];
  let length = 0;
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1]!;
    const b = points[index]!;
    const segment = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    length += segment;
    const steps = Math.max(1, Math.round(segment * 8));
    for (let step = 0; step < steps; step += 1) {
      const u = step / steps;
      samples.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u });
    }
  }
  if (points.length) samples.push({ ...points[points.length - 1]! });
  return {
    layerId: layer?.id ?? null,
    layerName: layer?.name ?? "no layer",
    anchors: points.length,
    points,
    samples,
    length: round(length, 3),
    depth: round(depth, 3),
  };
}

/* ── CPU rig profiler ───────────────────────────────────────────────── */

export interface PerfStage {
  id: string;
  label: string;
  iterations: number;
  totalMs: number;
  perEvalMs: number;
  share: number;
}

export interface PerfReport {
  bones: number;
  chains: number;
  weights: number;
  stages: PerfStage[];
  totalMs: number;
  budgetMs: number;
  fps: number;
  measured: string[];
  unmeasured: string[];
}

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

/** Times the CPU evaluation stages of a rig; never invents GPU timings. */
export function perfReport(rig: CharacterRigState, fps = 24): PerfReport {
  const measure = (iterations: number, fn: () => void) => {
    const start = now();
    for (let index = 0; index < iterations; index += 1) fn();
    return now() - start;
  };
  const fk = measure(200, () => { solveFK(rig.bones); });
  const constraints = measure(100, () => {
    for (const constraint of rig.constraints ?? []) {
      const bone = rig.bones.find((entry) => entry.id === (constraint as { boneId?: string }).boneId);
      if (bone) solveFK(rig.bones);
    }
  });
  const weights = measure(20, () => {
    for (const row of Object.values(rig.weights ?? {})) for (const value of Object.values(row)) void value;
  });
  const stages: PerfStage[] = [
    { id: "fk", label: "FK solve", iterations: 200, totalMs: round(fk, 3), perEvalMs: round(fk / 200, 4), share: 0 },
    { id: "constraints", label: "Constraints", iterations: 100, totalMs: round(constraints, 3), perEvalMs: round(constraints / 100, 4), share: 0 },
    { id: "weights", label: "Weight pass", iterations: 20, totalMs: round(weights, 3), perEvalMs: round(weights / 20, 4), share: 0 },
  ];
  const totalMs = stages.reduce((sum, stage) => sum + stage.perEvalMs, 0);
  for (const stage of stages) stage.share = totalMs > 0 ? round((stage.perEvalMs / totalMs) * 100, 1) : 0;
  return {
    bones: rig.bones.length,
    chains: rig.chains.length,
    weights: Object.keys(rig.weights ?? {}).length,
    stages,
    totalMs: round(totalMs, 4),
    budgetMs: round(1000 / Math.max(1, fps), 3),
    fps,
    measured: ["FK solve", "Constraint pass", "Weight lookup"],
    unmeasured: ["viewport draw", "GPU time", "draw calls", "memory"],
  };
}

/* ── skeleton mesh ──────────────────────────────────────────────────── */

export interface SkeletonMesh {
  positions: Vec3[];
  indices: number[];
  bones: number;
  precision: number;
}

/** Octahedral bone geometry from the rest transforms, rounded to `precision`. */
export function skeletonMesh(rig: CharacterRigState, precision = 4): SkeletonMesh {
  const worlds = boneWorldRest(rig);
  const digits = clamp(Math.round(precision), 0, 9);
  const q = (value: number) => Number(value.toFixed(digits));
  const positions: Vec3[] = [];
  const indices: number[] = [];
  for (const bone of rig.bones) {
    const world = worlds.get(bone.id);
    if (!world) continue;
    const length = Math.max(0.05, bone.length);
    const radius = Math.max(0.02, length * 0.12);
    const angle = (world.rotation * Math.PI) / 180;
    const dir = { x: Math.cos(angle), y: Math.sin(angle) };
    const perp = { x: -dir.y, y: dir.x };
    const midX = world.x + dir.x * length * 0.32;
    const midY = world.y + dir.y * length * 0.32;
    const base = positions.length;
    positions.push(
      { x: q(world.x), y: q(world.y), z: 0 },
      { x: q(midX + perp.x * radius), y: q(midY + perp.y * radius), z: 0 },
      { x: q(midX + dir.x * radius * 0.5), y: q(midY + dir.y * radius * 0.5), z: 0 },
      { x: q(midX - perp.x * radius), y: q(midY - perp.y * radius), z: 0 },
      { x: q(midX - dir.x * radius * 0.5), y: q(midY - dir.y * radius * 0.5), z: 0 },
      { x: q(world.x + dir.x * length), y: q(world.y + dir.y * length), z: 0 },
    );
    for (let side = 0; side < 4; side += 1) {
      const a = base + 1 + side;
      const b = base + 1 + ((side + 1) % 4);
      indices.push(base, a, b);
      indices.push(base + 5, b, a);
    }
  }
  return { positions, indices, bones: rig.bones.length, precision: digits };
}

/* ── viewport payload ───────────────────────────────────────────────── */

export interface ViewportOverlayLine {
  colour: string;
  closed: boolean;
  points: Vec3[];
}

export interface ViewportOverlay {
  lines: ViewportOverlayLine[];
  labels: Array<{ text: string; colour: string; at: Vec3 }>;
}

/**
 * Everything the 3D viewport panel draws on top of the mesh: stored controller
 * widgets, the transform gizmo and the 3D motion path. Reads the same project
 * state the overlay rows write, so a row's effect is visible immediately.
 */
export function buildViewportOverlay(project: AnimProject | null | undefined, rig?: CharacterRigState | null): ViewportOverlay {
  const lines: ViewportOverlayLine[] = [];
  const labels: Array<{ text: string; colour: string; at: Vec3 }> = [];
  if (!project) return { lines, labels };
  const config = project.viewport;
  if (config?.widgets?.visible !== false && rig) {
    for (const widget of widgetOverlays(rig, config?.widgets?.radius ?? 0.32)) {
      lines.push({ colour: widget.colour, closed: widget.closed, points: widget.points });
    }
  }
  const grid = project.models3d?.grid;
  if (config?.gizmo?.visible && grid) {
    for (const handle of gizmoHandles(grid, config.gizmo.mode)) {
      lines.push({ colour: handle.colour, closed: handle.closed, points: handle.points });
    }
  }
  const shot = project.scenes.flatMap((scene) => scene.shots)[0];
  if (config?.motionPath3d?.visible && shot?.motionPath.points.length) {
    const path = motionPath3D(shot);
    lines.push({ colour: "#f0abfc", closed: false, points: path.samples });
    labels.push({ text: `${path.anchors} anchors · ${path.length}u`, colour: "#f0abfc", at: path.points[0] ?? { x: 0, y: 0, z: 0 } });
  }
  return { lines, labels };
}

/** Picks the mesh the heatmap rows operate on (bound first, else first object). */
export function pickBoundObject(project: AnimProject, name?: string): Model3DObject | null {
  const objects = project.models3d?.objects ?? [];
  if (name) {
    const hit = objects.find((object) => object.name.toLowerCase() === name.toLowerCase());
    if (hit) return hit;
  }
  return objects.find((object) => !!object.skin) ?? objects[0] ?? null;
}

/** Every bone the weight rows can show a heatmap for. */
export function heatBones(object: Model3DObject): Array<{ id: string; name: string }> {
  const rig = object.skin;
  if (!rig) return [];
  return rig.boneIds.map((id) => ({ id, name: id.replace(/^bone_/, "") }));
}

/** Finds a bone on the rig by name or id (case-insensitive). */
export function boneByName(rig: CharacterRigState, name?: string): RigBone | null {
  if (!name) return null;
  const key = name.toLowerCase();
  return (
    rig.bones.find((bone) => bone.name.toLowerCase() === key) ??
    rig.bones.find((bone) => bone.id.toLowerCase() === key) ??
    rig.bones.find((bone) => bone.name.toLowerCase().includes(key)) ??
    null
  );
}
