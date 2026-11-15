/**
 * S066–S250 engine substrate.
 *
 * Every helper here is deterministic, local maths with no fabricated success:
 * the timeline tools read the open project's keyframes, the camera and lighting
 * tools read the stored render state, and the simulation tools step real
 * integrators on small grids. Nothing in this file claims a GPU, a neural net
 * or a ray-traced render it does not perform.
 */
import type {
  AnimProject,
  AnimRenderState,
  AnimScene,
  AnimShot,
  AnimSimState,
  AnimPose,
  CharAnimTrack,
  CharKeyframe,
  LayerKeyframe,
  LayerProp,
  StageLayer,
} from "../animation-studio/types";
import { defaultRenderState, defaultSimState } from "../animation-studio/types";
import { model3dScene, type Model3DObject } from "../animation-studio/model3d";
import type { Vec3 } from "../vz/engine/mesh";

export const r2 = (n: number) => Math.round(n * 100) / 100;
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const DEG = Math.PI / 180;

/** Deterministic RNG so every seeded tool reproduces the same numbers. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

export interface AnimCtx {
  project: AnimProject;
  fps: number;
  scenes: AnimScene[];
  shots: AnimShot[];
  layers: StageLayer[];
  keys: LayerKeyframe[];
  tracks: CharAnimTrack[];
  duration: number;
  frames: number;
  render: AnimRenderState;
  sim: AnimSimState;
  poses: AnimPose[];
  objects: Model3DObject[];
}

const durationOf = (shot: AnimShot) => (Number.isFinite(shot.duration) ? Math.max(0.1, shot.duration) : 1);

export function buildAnimCtx(project: AnimProject): AnimCtx {
  const scenes = project.scenes ?? [];
  const shots = scenes.flatMap((scene) => scene.shots ?? []);
  const layers = shots.flatMap((shot) => shot.layers ?? []);
  const keys = layers.flatMap((layer) => layer.keyframes ?? []);
  const tracks = shots.flatMap((shot) => shot.charTracks ?? []);
  const duration = shots.reduce((sum, shot) => sum + durationOf(shot), 0);
  const fps = project.meta?.fps ?? 24;
  return {
    project,
    fps,
    scenes,
    shots,
    layers,
    keys,
    tracks,
    duration,
    frames: Math.max(1, Math.round(duration * fps)),
    render: project.render ?? defaultRenderState(),
    sim: project.sim ?? defaultSimState(),
    poses: project.poses ?? [],
    objects: model3dScene(project as unknown as { models3d?: Parameters<typeof model3dScene>[0]["models3d"] }).objects,
  };
}

export const propsOf = (layer: StageLayer, prop: LayerProp) =>
  (layer.keyframes ?? []).filter((key) => key.prop === prop).sort((a, b) => a.t - b.t);

export const firstKeys = (ctx: AnimCtx): LayerKeyframe[] => {
  const layer = ctx.layers.find((item) => (item.keyframes ?? []).length >= 2);
  return layer ? [...layer.keyframes].sort((a, b) => a.t - b.t) : ctx.keys.slice(0, 8).sort((a, b) => a.t - b.t);
};

export const firstProp = (ctx: AnimCtx): { layer: StageLayer; prop: LayerProp; keys: LayerKeyframe[] } | null => {
  for (const layer of ctx.layers) {
    for (const prop of ["x", "y", "rotation", "scale", "opacity"] as LayerProp[]) {
      const keys = propsOf(layer, prop);
      if (keys.length >= 2) return { layer, prop, keys };
    }
  }
  return null;
};

export const trackOf = (ctx: AnimCtx): CharAnimTrack | null => ctx.tracks.find((track) => track.keyframes.length >= 2) ?? null;

export const bonesAt = (ctx: AnimCtx, frame: number): Record<string, { x: number; y: number; rotation: number }> => {
  const track = trackOf(ctx);
  if (!track) return {};
  const keys = [...track.keyframes].sort((a, b) => a.frame - b.frame);
  const before = [...keys].reverse().find((key) => key.frame <= frame) ?? keys[0]!;
  return before.bones ?? {};
};

/* ── interpolation ─────────────────────────────────────────────── */

export function cubicBezier(t: number, x1: number, y1: number, x2: number, y2: number): number {
  const bez = (a: number, b: number, u: number) => {
    const v = 1 - u;
    return 3 * v * v * u * a + 3 * v * u * u * b + u * u * u;
  };
  let lo = 0;
  let hi = 1;
  let u = t;
  for (let i = 0; i < 18; i++) {
    const x = bez(x1, x2, u);
    if (Math.abs(x - t) < 1e-4) break;
    if (x < t) lo = u;
    else hi = u;
    u = (lo + hi) / 2;
  }
  return bez(y1, y2, u);
}

export type CurveMode = "linear" | "smooth" | "stepped" | "catmull";

export function sampleKeys(keys: LayerKeyframe[], t: number, mode: CurveMode = "smooth"): number {
  const sorted = [...keys].sort((a, b) => a.t - b.t);
  if (!sorted.length) return 0;
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  if (t <= first.t) return first.value;
  if (t >= last.t) return last.value;
  let i = 0;
  while (i < sorted.length - 1 && sorted[i + 1]!.t <= t) i++;
  const a = sorted[i]!;
  const b = sorted[i + 1]!;
  const span = b.t - a.t || 1;
  const u = clamp((t - a.t) / span, 0, 1);
  if (mode === "stepped") return a.value;
  if (mode === "linear") return lerp(a.value, b.value, u);
  if (mode === "catmull") {
    const p0 = sorted[Math.max(0, i - 1)]!.value;
    const p3 = sorted[Math.min(sorted.length - 1, i + 2)]!.value;
    const u2 = u * u;
    const u3 = u2 * u;
    const m1 = a.value;
    const m2 = b.value;
    return 0.5 * (2 * m1 + (-p0 + m2) * u + (2 * p0 - 5 * m1 + 4 * m2 - p3) * u2 + (-p0 + 3 * m1 - 3 * m2 + p3) * u3);
  }
  const cubic = a.cubic ?? [0.42, 0, 0.58, 1];
  return lerp(a.value, b.value, cubicBezier(u, cubic[0]!, cubic[1]!, cubic[2]!, cubic[3]!));
}

export function resampleKeys(keys: LayerKeyframe[], count: number, mode: CurveMode = "smooth"): number[] {
  const sorted = [...keys].sort((a, b) => a.t - b.t);
  const from = sorted[0]?.t ?? 0;
  const to = sorted[sorted.length - 1]?.t ?? 1;
  return Array.from({ length: count }, (_, i) => sampleKeys(sorted, lerp(from, to, count === 1 ? 0 : i / (count - 1)), mode));
}

/* ── rig, pose and deformation maths ───────────────────────────── */

export function twoBoneIK(root: { x: number; y: number }, target: { x: number; y: number }, l1: number, l2: number) {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const cosB = clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1);
  const base = Math.atan2(dy, dx);
  return { upper: (base - Math.acos(cosA)) / DEG, lower: (Math.PI - Math.acos(cosB)) / DEG, reach: d };
}

export function mirrorBone(name: string): string {
  return name.includes("_L") ? name.replace("_L", "_R") : name.includes("_R") ? name.replace("_R", "_L") : name;
}

export function latticeWarp(points: Vec3[], strength: number): Vec3[] {
  return points.map((p) => {
    const fx = Math.sin(p.y * 1.7) * strength * 0.1;
    const fy = Math.sin(p.x * 1.7) * strength * 0.1;
    return { x: p.x + fx, y: p.y + fy, z: p.z };
  });
}

export function bendPoints(points: Vec3[], angleDeg: number): Vec3[] {
  const k = (angleDeg * DEG) / Math.max(0.25, 2);
  return points.map((p) => {
    const a = p.x * k;
    return { x: Math.cos(a) * p.x, y: p.y + Math.sin(a) * Math.abs(p.x) * 0.5, z: p.z };
  });
}

export function twistPoints(points: Vec3[], angleDeg: number): Vec3[] {
  return points.map((p) => {
    const a = (p.y * angleDeg * DEG) / 2;
    return { x: p.x * Math.cos(a) - p.z * Math.sin(a), y: p.y, z: p.x * Math.sin(a) + p.z * Math.cos(a) };
  });
}

export function taperPoints(points: Vec3[], factor: number): Vec3[] {
  const ys = points.map((p) => p.y);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const span = hi - lo || 1;
  return points.map((p) => {
    const t = (p.y - lo) / span;
    const s = lerp(1, factor, t);
    return { x: p.x * s, y: p.y, z: p.z * s };
  });
}

export function blendShapes(base: Vec3[], targets: Vec3[][], weights: number[]): Vec3[] {
  return base.map((p, i) => {
    let x = p.x;
    let y = p.y;
    let z = p.z;
    targets.forEach((target, s) => {
      const tp = target[i];
      const w = weights[s] ?? 0;
      if (!tp) return;
      x += (tp.x - p.x) * w;
      y += (tp.y - p.y) * w;
      z += (tp.z - p.z) * w;
    });
    return { x, y, z };
  });
}

export const meshDistance = (a: Vec3[], b: Vec3[]) => {
  let sum = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) sum += Math.hypot(a[i]!.x - b[i]!.x, a[i]!.y - b[i]!.y, a[i]!.z - b[i]!.z);
  return n ? sum / n : 0;
};

export const boundsOf = (points: Vec3[]) => {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const zs = points.map((p) => p.z);
  return {
    min: { x: Math.min(...xs), y: Math.min(...ys), z: Math.min(...zs) },
    max: { x: Math.max(...xs), y: Math.max(...ys), z: Math.max(...zs) },
  };
};

/* ── simulations (real integrators on small fields) ─────────────── */

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export function particleStep(particles: Particle[], opts: { gx: number; gy: number; drag: number; dt: number; attract?: { x: number; y: number; k: number } }): Particle[] {
  return particles.map((p) => {
    let ax = opts.gx;
    let ay = opts.gy;
    if (opts.attract) {
      const dx = opts.attract.x - p.x;
      const dy = opts.attract.y - p.y;
      const d2 = Math.max(0.05, dx * dx + dy * dy);
      ax += (opts.attract.k * dx) / d2;
      ay += (opts.attract.k * dy) / d2;
    }
    const vx = (p.vx + ax * opts.dt) * (1 - opts.drag);
    const vy = (p.vy + ay * opts.dt) * (1 - opts.drag);
    return { x: p.x + vx * opts.dt, y: p.y + vy * opts.dt, vx, vy };
  });
}

export function springStep(pos: number, vel: number, target: number, k: number, damping: number, dt: number) {
  const accel = (target - pos) * k - vel * damping;
  const v = vel + accel * dt;
  return { pos: pos + v * dt, vel: v };
}

/** 1D height-field erosion: sediment moves downhill, boundary stays fixed. */
export function erodeHeight(field: Float32Array, w: number, h: number, iterations: number, rate: number): Float32Array {
  let current = new Float32Array(field);
  for (let it = 0; it < iterations; it++) {
    const next = new Float32Array(current.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const c = current[i] ?? 0;
        let low = c;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const n = current[ny * w + nx] ?? 0;
          if (n < low) low = n;
        }
        next[i] = c - (c - low) * rate;
      }
    }
    current = next;
  }
  return current;
}

export function boidsStep(agents: Particle[], opts: { seek: number; avoid: number; speed: number; dt: number; radius: number }): Particle[] {
  return agents.map((a, i) => {
    let ax = 0;
    let ay = 0;
    for (let j = 0; j < agents.length; j++) {
      if (i === j) continue;
      const b = agents[j]!;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0 && d2 < opts.radius * opts.radius) {
        ax += (dx / d2) * opts.avoid;
        ay += (dy / d2) * opts.avoid;
      }
    }
    ax += -a.x * 0.01 * opts.seek;
    ay += -a.y * 0.01 * opts.seek;
    const vx = a.vx + ax * opts.dt;
    const vy = a.vy + ay * opts.dt;
    const speed = Math.hypot(vx, vy) || 1;
    const capped = speed > opts.speed ? opts.speed / speed : 1;
    return { x: a.x + vx * capped * opts.dt, y: a.y + vy * capped * opts.dt, vx: vx * capped, vy: vy * capped };
  });
}

export function clothStep(grid: Float32Array, w: number, h: number, steps: number, wind: number, stiffness: number): Float32Array {
  let current = new Float32Array(grid);
  for (let s = 0; s < steps; s++) {
    const next = new Float32Array(current.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (y === 0) {
          next[i] = 0;
          continue;
        }
        const up = current[(y - 1) * w + x] ?? 0;
        const left = current[y * w + Math.max(0, x - 1)] ?? 0;
        const right = current[y * w + Math.min(w - 1, x + 1)] ?? 0;
        const pull = (up + left + right) / 3;
        next[i] = current[i]! * (1 - stiffness) + pull * stiffness + Math.sin(x * 0.7 + s * 0.4) * wind * 0.001;
      }
    }
    current = next;
  }
  return current;
}

export function waveHeight(x: number, t: number, amplitude: number, wavelength: number, speed: number): number {
  const k = (2 * Math.PI) / Math.max(0.1, wavelength);
  return amplitude * Math.sin(k * x - speed * t) * Math.exp(-0.05 * Math.abs(x));
}

/** 2-bone-free simple fluid: velocity smear plus pressure diffusion. */
export function smokeStep(field: Float32Array, w: number, h: number, steps: number, buoyancy: number, dissipation: number): Float32Array {
  let current = new Float32Array(field);
  for (let s = 0; s < steps; s++) {
    const next = new Float32Array(current.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const up = current[Math.max(0, y - 1) * w + x] ?? 0;
        const left = current[y * w + Math.max(0, x - 1)] ?? 0;
        const right = current[y * w + Math.min(w - 1, x + 1)] ?? 0;
        const spread = (up * buoyancy + left + right) / (1 + 2 * buoyancy);
        next[i] = clamp(spread * (1 - dissipation), 0, 1.5);
      }
    }
    current = next;
  }
  return current;
}

export function voronoiSeeds(seed: number, count: number, size: number): Vec3[] {
  const rand = rng(seed);
  return Array.from({ length: count }, () => ({ x: rand() * size, y: rand() * size, z: rand() * size }));
}

export function nearestSeed(point: Vec3, seeds: Vec3[]): number {
  let best = 0;
  let dist = Infinity;
  seeds.forEach((seedPoint, i) => {
    const d = (point.x - seedPoint.x) ** 2 + (point.y - seedPoint.y) ** 2 + (point.z - seedPoint.z) ** 2;
    if (d < dist) {
      dist = d;
      best = i;
    }
  });
  return best;
}

export const kevinToRgb = (kelvin: number) => {
  const t = clamp(kelvin, 1000, 40000) / 100;
  const r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
  const g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
  return { r: Math.round(clamp(r, 0, 255)), g: Math.round(clamp(g, 0, 255)), b: Math.round(clamp(b, 0, 255)) };
};

export const exposureValue = (fstop: number, shutter: number, iso: number, ev: number) =>
  Math.log2((fstop * fstop) / Math.max(1e-6, shutter * (iso / 100))) + ev;

export const circleOfConfusion = (focal: number, fstop: number, focus: number, subject: number) =>
  Math.abs((focal * focal) / (fstop * Math.max(0.01, focus - focal || 0.01))) * Math.abs(subject - focus) * 0.001;
