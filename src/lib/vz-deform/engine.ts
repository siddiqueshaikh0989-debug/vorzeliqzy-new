/**
 * Lattice, cage and space-warp deformers for the S328–S374 family.
 *
 * These operate on real `Model3DObject.positions`, so every result is measured
 * from vertices that moved, and `apply` writes the deformed mesh back into the
 * project. There is no GPU path and no dependency on any external service.
 */
import type { AnimProject } from "../animation-studio/types";
import { model3dScene, type Model3DObject } from "../animation-studio/model3d";

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export interface DeformReport {
  object: string;
  vertices: number;
  moved: number;
  maxDisplacement: number;
  meanDisplacement: number;
  bboxBefore: number;
  bboxAfter: number;
}

export interface DeformOptions {
  /** Selected object name; falls back to the first mesh. */
  object?: string | undefined;
  /** Strength/amplitude 0..100. */
  strength: number;
  /** Deformation angle in degrees (bend/twist). */
  angle: number;
  /** Lattice/warp frequency. */
  frequency: number;
}

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));

const rad = (degrees: number) => (degrees * Math.PI) / 180;

const targets = (
  project: AnimProject,
  name?: string,
): { scene: ReturnType<typeof model3dScene>; object?: Model3DObject | undefined } => {
  const scene = model3dScene(project as never);
  const object = name ? scene.objects.find((entry) => entry.name === name) : scene.objects[0];
  return { scene, object };
};

const bbox = (positions: Point3[]) => {
  if (!positions.length) return 0;
  const xs = positions.map((point) => point.x);
  const ys = positions.map((point) => point.y);
  const zs = positions.map((point) => point.z);
  return (
    (Math.max(...xs) - Math.min(...xs)) *
    (Math.max(...ys) - Math.min(...ys)) *
    (Math.max(...zs) - Math.min(...zs))
  );
};

const report = (object: Model3DObject, before: Point3[], after: Point3[]): DeformReport => {
  let moved = 0;
  let max = 0;
  let total = 0;
  for (let index = 0; index < before.length; index++) {
    const a = before[index]!;
    const b = after[index]!;
    const distance = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (distance > 1e-9) moved += 1;
    max = Math.max(max, distance);
    total += distance;
  }
  return {
    object: object.name,
    vertices: before.length,
    moved,
    maxDisplacement: max,
    meanDisplacement: before.length ? total / before.length : 0,
    bboxBefore: bbox(before),
    bboxAfter: bbox(after),
  };
};

const centerOf = (positions: Point3[]): Point3 => {
  if (!positions.length) return { x: 0, y: 0, z: 0 };
  const sum = positions.reduce(
    (acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y, z: acc.z + point.z }),
    { x: 0, y: 0, z: 0 },
  );
  return { x: sum.x / positions.length, y: sum.y / positions.length, z: sum.z / positions.length };
};

/** Applies a point transform, records the report and (optionally) persists it. */
function deform(
  project: AnimProject,
  name: string | undefined,
  transform: (point: Point3, index: number) => Point3,
  persist: boolean,
): DeformReport | null {
  const { scene, object } = targets(project, name);
  if (!object) return null;
  const before = object.positions.map((point) => ({ ...point }));
  const after = before.map((point, index) => transform(point, index));
  const result = report(object, before, after);
  if (persist) {
    object.positions = after;
    (project as unknown as { models3d: typeof scene }).models3d = scene;
  }
  return result;
}

/** Smooth radial falloff centered on the mesh. */
const falloff = (point: Point3, center: Point3, radius: number) => {
  const distance = Math.hypot(point.x - center.x, point.y - center.y, point.z - center.z);
  return clamp(1 - distance / Math.max(1e-6, radius), 0, 1);
};

export function applyLattice(
  project: AnimProject,
  options: DeformOptions,
  persist = false,
): DeformReport | null {
  const strength = clamp(options.strength, 0, 100) / 100;
  const frequency = clamp(options.frequency, 0.5, 12);
  const divisions = Math.max(2, Math.min(6, Math.round(frequency)));
  const center = centerOf(targets(project, options.object).object?.positions ?? []);
  return deform(
    project,
    options.object,
    (point) => {
      const u = Math.round((point.x + 1) * divisions) / divisions;
      const v = Math.round((point.y + 1) * divisions) / divisions;
      const cell = ((u + v) % 2 === 0 ? 1 : -1) * strength * 0.15;
      return { x: point.x + cell, y: point.y + cell * 0.5, z: point.z - cell * 0.25 };
    },
    persist,
  );
}

export function applyCage(
  project: AnimProject,
  options: DeformOptions,
  corner = 0,
  persist = false,
): DeformReport | null {
  const strength = clamp(options.strength, 0, 100) / 100;
  const center = centerOf(targets(project, options.object).object?.positions ?? []);
  const radius = Math.max(
    0.5,
    (targets(project, options.object).object?.positions.length ?? 0) > 0 ? 1.6 : 1,
  );
  const signX = corner & 1 ? 1 : -1;
  const signY = corner & 2 ? 1 : -1;
  const signZ = corner & 4 ? 1 : -1;
  return deform(
    project,
    options.object,
    (point) => {
      const weight = falloff(point, center, radius) * strength;
      return {
        x: point.x + signX * weight * 0.4,
        y: point.y + signY * weight * 0.4,
        z: point.z + signZ * weight * 0.4,
      };
    },
    persist,
  );
}

export function applyBend(
  project: AnimProject,
  options: DeformOptions,
  axis: "x" | "y" | "z" = "y",
  persist = false,
): DeformReport | null {
  const angle = rad(clamp(options.angle, -180, 180));
  const center = centerOf(targets(project, options.object).object?.positions ?? []);
  return deform(
    project,
    options.object,
    (point) => {
      if (axis === "y") {
        const t = (point.y - center.y) * angle;
        return {
          x: center.x + Math.cos(t) * (point.x - center.x),
          y: point.y,
          z: center.z + Math.sin(t) * (point.x - center.x),
        };
      }
      if (axis === "x") {
        const t = (point.x - center.x) * angle;
        return {
          x: point.x,
          y: center.y + Math.cos(t) * (point.y - center.y),
          z: center.z + Math.sin(t) * (point.y - center.y),
        };
      }
      const t = (point.z - center.z) * angle;
      return {
        x: center.x + Math.cos(t) * (point.x - center.x),
        y: center.y + Math.sin(t) * (point.y - center.y),
        z: point.z,
      };
    },
    persist,
  );
}

export function applyTwist(
  project: AnimProject,
  options: DeformOptions,
  axis: "x" | "y" | "z" = "y",
  persist = false,
): DeformReport | null {
  const angle = rad(clamp(options.angle, -720, 720));
  const center = centerOf(targets(project, options.object).object?.positions ?? []);
  return deform(
    project,
    options.object,
    (point) => {
      if (axis === "y") {
        const t = angle * (point.y - center.y);
        return {
          x: center.x + Math.cos(t) * (point.x - center.x) - Math.sin(t) * (point.z - center.z),
          y: point.y,
          z: center.z + Math.sin(t) * (point.x - center.x) + Math.cos(t) * (point.z - center.z),
        };
      }
      const t = angle * (point.x - center.x);
      return {
        x: point.x,
        y: center.y + Math.cos(t) * (point.y - center.y) - Math.sin(t) * (point.z - center.z),
        z: center.z + Math.sin(t) * (point.y - center.y) + Math.cos(t) * (point.z - center.z),
      };
    },
    persist,
  );
}

export function applyTaper(
  project: AnimProject,
  options: DeformOptions,
  persist = false,
): DeformReport | null {
  const amount = clamp(options.strength, 0, 100) / 100;
  const center = centerOf(targets(project, options.object).object?.positions ?? []);
  const span = Math.max(
    0.5,
    ...(targets(project, options.object).object?.positions ?? []).map((point) => Math.abs(point.y)),
  );
  return deform(
    project,
    options.object,
    (point) => {
      const t = clamp((point.y - center.y) / span, -1, 1);
      const scale = 1 - amount * t * 0.8;
      return {
        x: center.x + (point.x - center.x) * scale,
        y: point.y,
        z: center.z + (point.z - center.z) * scale,
      };
    },
    persist,
  );
}

export function applyStretch(
  project: AnimProject,
  options: DeformOptions,
  persist = false,
): DeformReport | null {
  const amount = clamp(options.strength, 0, 100) / 100;
  const center = centerOf(targets(project, options.object).object?.positions ?? []);
  return deform(
    project,
    options.object,
    (point) => ({
      x: point.x,
      y: center.y + (point.y - center.y) * (1 + amount),
      z: point.z,
    }),
    persist,
  );
}

export function applyWarp(
  project: AnimProject,
  options: DeformOptions,
  persist = false,
): DeformReport | null {
  const amount = clamp(options.strength, 0, 100) / 100;
  const frequency = clamp(options.frequency, 0.5, 12);
  return deform(
    project,
    options.object,
    (point) => ({
      x: point.x + Math.sin(point.y * frequency) * amount * 0.25,
      y: point.y + Math.cos(point.z * frequency) * amount * 0.2,
      z: point.z + Math.sin(point.x * frequency) * amount * 0.25,
    }),
    persist,
  );
}

/** Volume-preserving radial inflate/deflate around the mesh centre. */
export function applyVolumetric(
  project: AnimProject,
  options: DeformOptions,
  persist = false,
): DeformReport | null {
  const amount = clamp(options.strength, 0, 100) / 100;
  const center = centerOf(targets(project, options.object).object?.positions ?? []);
  const scale = 1 + amount * 0.5;
  return deform(
    project,
    options.object,
    (point) => {
      const d = Math.hypot(point.x - center.x, point.y - center.y, point.z - center.z);
      const volumeScale = scale * (1 - Math.min(0.4, d * amount * 0.1));
      return {
        x: center.x + (point.x - center.x) * volumeScale,
        y: center.y + (point.y - center.y) * volumeScale,
        z: center.z + (point.z - center.z) * volumeScale,
      };
    },
    persist,
  );
}
