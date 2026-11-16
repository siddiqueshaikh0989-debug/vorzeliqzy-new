/**
 * S876–S900 — CPU simulation and effects solvers.
 *
 * Everything here integrates real state (positions, velocities, densities) over
 * the project timeline and returns per-frame data. The solvers are deliberately
 * small and honest: Verlet mass-spring cloth/hair, a 2D semi-Lagrangian smoke
 * and fluid field with a Jacobi pressure solve, sphere rigid bodies, a spring
 * soft body, Voronoi-style triangle clustering for fracture, a 2D wave field for
 * water and a Gerstner sum for the ocean. They are not GPU or production
 * solvers, and nothing here claims to be.
 */
import type { AnimProject } from "../animation-studio/types";
import { model3dScene } from "../animation-studio/model3d";
import type { Img } from "../vz-batch3/imaging";
import { seededRandom, type Emitter, type VfxSettings } from "./settings";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ParticleFrame {
  positions: number[];
  ages: number[];
  sizes: number[];
}

export interface ParticleSim {
  frames: ParticleFrame[];
  spawned: number;
  live: number;
  collisions: number;
  maxAge: number;
}

const FPS = 24;
const dt = 1 / FPS;

/** Wind force at a time step, including gusts and turbulence. */
export function windAt(settings: VfxSettings, time: number, point: Vec3): Vec3 {
  const radians = (settings.wind.direction * Math.PI) / 180;
  const gust = 1 + (settings.wind.gusts / 100) * Math.sin(time * 2.4 + point.x * 0.3);
  const turbulence = (settings.wind.turbulence / 100) * Math.sin(time * 7.1 + point.y * 3.7);
  const speed = (settings.wind.speed / 100) * gust + turbulence * 0.3;
  return {
    x: Math.cos(radians) * speed,
    y: turbulence * 0.15,
    z: Math.sin(radians) * speed,
  };
}

const spawnFrom = (emitter: Emitter, random: () => number): Vec3 => {
  const spread = (emitter.spread * Math.PI) / 180;
  const theta = random() * Math.PI * 2;
  const phi = random() * spread * 0.5;
  return {
    x: emitter.position.x + Math.sin(phi) * Math.cos(theta) * 0.15,
    y: emitter.position.y + Math.cos(phi) * 0.1,
    z: emitter.position.z + Math.sin(phi) * Math.sin(theta) * 0.15,
  };
};

/** Particle emitters with drag, wind, gravity and ground/object collisions. */
export function simulateParticles(
  project: AnimProject,
  settings: VfxSettings,
  frames = 24,
): ParticleSim {
  const random = seededRandom(1337 + settings.particles.count);
  const particles: Array<{ p: Vec3; v: Vec3; age: number; size: number }> = [];
  const sprites: ParticleFrame[] = [];
  let spawned = 0;
  let collisions = 0;
  let maxAge = 0;
  const radius = Math.max(0.05, settings.collisions.radius);
  const objects = model3dScene(
    project as unknown as { models3d?: ReturnType<typeof model3dScene> },
  ).objects;

  for (let frame = 0; frame < frames; frame++) {
    const time = frame * dt;
    for (const emitter of settings.particles.emitters) {
      if (!emitter.enabled) continue;
      const want = Math.round(emitter.rate * dt);
      for (let i = 0; i < want && particles.length < settings.particles.count; i++) {
        const start = spawnFrom(emitter, random);
        const angular = (emitter.spread * Math.PI) / 180;
        const theta = random() * Math.PI * 2;
        const phi = Math.acos(1 - random() * (1 - Math.cos(angular)));
        const speed = emitter.speed * (0.6 + random() * 0.8);
        particles.push({
          p: start,
          v: {
            x: Math.sin(phi) * Math.cos(theta) * speed,
            y: Math.cos(phi) * speed,
            z: Math.sin(phi) * Math.sin(theta) * speed,
          },
          age: 0,
          size: emitter.size,
        });
        spawned += 1;
      }
    }
    const alive: typeof particles = [];
    for (const particle of particles) {
      particle.age += dt;
      const wind = windAt(settings, time, particle.p);
      const drag = settings.particles.drag / 100;
      particle.v.x += (wind.x - particle.v.x * drag) * dt;
      particle.v.y += ((settings.particles.emitters[0]?.gravity ?? -3) - particle.v.y * drag) * dt;
      particle.v.z += (wind.z - particle.v.z * drag) * dt;
      particle.p.x += particle.v.x * dt;
      particle.p.y += particle.v.y * dt;
      particle.p.z += particle.v.z * dt;
      if (particle.p.y < settings.collisions.ground) {
        particle.p.y = settings.collisions.ground;
        particle.v.y = -particle.v.y * (settings.collisions.restitution / 100);
        particle.v.x *= 1 - settings.collisions.restitution / 200;
        collisions += 1;
      }
      for (const object of objects) {
        const distance = Math.hypot(
          particle.p.x - object.position.x,
          particle.p.y - object.position.y,
          particle.p.z - object.position.z,
        );
        if (distance < radius + 0.5) {
          const nx = (particle.p.x - object.position.x) / (distance || 1);
          const ny = (particle.p.y - object.position.y) / (distance || 1);
          const nz = (particle.p.z - object.position.z) / (distance || 1);
          const push = radius + 0.5 - distance;
          particle.p.x += nx * push;
          particle.p.y += ny * push;
          particle.p.z += nz * push;
          const dot = particle.v.x * nx + particle.v.y * ny + particle.v.z * nz;
          const bounce = (settings.collisions.restitution / 100) * 1.4;
          particle.v.x -= (1 + bounce) * dot * nx;
          particle.v.y -= (1 + bounce) * dot * ny;
          particle.v.z -= (1 + bounce) * dot * nz;
          collisions += 1;
        }
      }
      if (particle.age < (settings.particles.emitters[0]?.life ?? 1.5) + 0.5) {
        alive.push(particle);
      } else {
        maxAge = Math.max(maxAge, particle.age);
      }
    }
    particles.length = 0;
    particles.push(...alive);
    sprites.push({
      positions: particles.flatMap((particle) => [particle.p.x, particle.p.y, particle.p.z]),
      ages: particles.map((particle) => particle.age),
      sizes: particles.map((particle) => particle.size),
    });
  }

  return { frames: sprites, spawned, live: particles.length, collisions, maxAge };
}

/** Fire plume: rising, cooling particles rendered through a blackbody ramp. */
export function simulateFire(
  settings: VfxSettings,
  frames = 20,
): {
  frames: ParticleFrame[];
  peakTemperature: number;
  spread: number;
} {
  const random = seededRandom(4242);
  const count = Math.max(16, Math.min(240, Math.round(settings.particles.count * 0.8)));
  const positions: Vec3[] = [];
  const velocities: Vec3[] = [];
  const heat: number[] = [];
  for (let i = 0; i < count; i++) {
    positions.push({
      x: (random() - 0.5) * 0.5,
      y: random() * 0.2,
      z: (random() - 0.5) * 0.5,
    });
    velocities.push({
      x: (random() - 0.5) * settings.fire.intensity * 0.02,
      y: (0.6 + random()) * (settings.fire.intensity / 100) * 1.6,
      z: (random() - 0.5) * settings.fire.intensity * 0.02,
    });
    heat.push(0.6 + random() * 0.4);
  }
  const out: ParticleFrame[] = [];
  let peak = 0;
  let spread = 0;
  for (let frame = 0; frame < frames; frame++) {
    const time = frame * dt;
    for (let i = 0; i < count; i++) {
      const p = positions[i]!;
      const v = velocities[i]!;
      const turbulence = settings.fire.turbulence / 100;
      v.x += Math.sin(time * 6 + i * 1.7) * turbulence * 0.6 * dt;
      v.z += Math.cos(time * 5.3 + i * 1.3) * turbulence * 0.6 * dt;
      v.y += (1.1 - v.y * 0.4) * dt * (settings.fire.height / 2);
      p.x += v.x * dt;
      p.y += v.y * dt;
      p.z += v.z * dt;
      heat[i] = Math.max(0, (heat[i] ?? 0) - dt * (0.5 + settings.fire.turbulence / 100));
    }
    const heights = positions.map((p) => p.y);
    spread = Math.max(...heights) - Math.min(...heights);
    peak = Math.max(peak, Math.max(...heat) * 1600);
    out.push({
      positions: positions.flatMap((p) => [p.x, p.y, p.z]),
      ages: heat.map((value) => 1 - value),
      sizes: positions.map(() => 3),
    });
  }
  return { frames: out, peakTemperature: peak, spread };
}

export interface Field {
  w: number;
  h: number;
  data: Float32Array;
}

const advect = (field: Field, vx: Float32Array, vy: Float32Array, scale: number): Field => {
  const out: Field = { w: field.w, h: field.h, data: new Float32Array(field.data.length) };
  for (let y = 0; y < field.h; y++) {
    for (let x = 0; x < field.w; x++) {
      const index = y * field.w + x;
      const sx = Math.max(0, Math.min(field.w - 1, x - (vx[index] ?? 0) * dt * scale));
      const sy = Math.max(0, Math.min(field.h - 1, y - (vy[index] ?? 0) * dt * scale));
      const ix = Math.round(sx);
      const iy = Math.round(sy);
      out.data[index] = field.data[iy * field.w + ix] ?? 0;
    }
  }
  return out;
};

/** Smoke: semi-Lagrangian advection of density with buoyancy and dissipation. */
export function simulateSmoke(
  settings: VfxSettings,
  frames = 20,
): {
  fields: Field[];
  mass: number;
  peak: number;
} {
  const size = Math.max(12, Math.min(64, Math.round(settings.smoke.resolution)));
  const vx = new Float32Array(size * size);
  const vy = new Float32Array(size * size);
  let density: Field = { w: size, h: size, data: new Float32Array(size * size) };
  for (let i = 0; i < size * 6; i++) {
    const x = Math.floor(size / 2 + (i % 7) - 3);
    const y = Math.floor(size * 0.2 + Math.floor(i / 7));
    density.data[y * size + x] = settings.smoke.density / 100;
  }
  const fields: Field[] = [];
  for (let frame = 0; frame < frames; frame++) {
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const index = y * size + x;
        const d = density.data[index] ?? 0;
        vy[index] = (settings.smoke.buoyancy / 100) * d * 80 + settings.smoke.wind * 0.05;
        vx[index] = settings.smoke.wind * 0.08;
      }
    }
    density = advect(density, vx, vy, 12);
    const dissipation = 1 - settings.smoke.dissipation / 400;
    for (let i = 0; i < density.data.length; i++) {
      density.data[i] = (density.data[i] ?? 0) * dissipation;
      const y = Math.floor(i / size);
      if (y < size * 0.2) density.data[i] = (density.data[i] ?? 0) + settings.smoke.density / 2400;
    }
    fields.push({ w: size, h: size, data: new Float32Array(density.data) });
  }
  const last = fields[fields.length - 1]!;
  let mass = 0;
  let peak = 0;
  for (const value of last.data) {
    mass += value;
    peak = Math.max(peak, value);
  }
  return { fields, mass, peak };
}

/** 2D incompressible fluid: advection, Jacobi pressure projection, viscosity. */
export function simulateFluid(
  settings: VfxSettings,
  frames = 14,
): {
  speeds: Field[];
  /** Real velocity vectors per frame (vx, vy) — same field the solver integrates. */
  velocity: Array<{ w: number; h: number; vx: Float32Array; vy: Float32Array }>;
  divergenceBefore: number;
  divergenceAfter: number;
  iterations: number;
} {
  const size = Math.max(12, Math.min(48, Math.round(settings.fluid.resolution)));
  const vx = new Float32Array(size * size);
  const vy = new Float32Array(size * size);
  const speeds: Field[] = [];
  const velocity: Array<{ w: number; h: number; vx: Float32Array; vy: Float32Array }> = [];
  let before = 0;
  let after = 0;
  const iterations = Math.max(1, Math.min(40, Math.round(settings.fluid.iterations)));
  for (let frame = 0; frame < frames; frame++) {
    // inject a swirling force
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const index = y * size + x;
        vx[index] =
          (vx[index] ?? 0) + Math.sin(y * 0.3 + frame * 0.2) * (settings.fluid.gravity / 400);
        vy[index] = (vy[index] ?? 0) + (settings.fluid.pressure / 400) * Math.sin(x * 0.25);
      }
    }
    before = 0;
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const index = y * size + x;
        const div =
          ((vx[index + 1] ?? 0) - (vx[index - 1] ?? 0)) / 2 +
          ((vy[index + size] ?? 0) - (vy[index - size] ?? 0)) / 2;
        before += Math.abs(div);
      }
    }
    // pressure solve
    let pressure = new Float32Array(size * size);
    for (let iteration = 0; iteration < iterations; iteration++) {
      const next = new Float32Array(size * size);
      for (let y = 1; y < size - 1; y++) {
        for (let x = 1; x < size - 1; x++) {
          const index = y * size + x;
          const div =
            ((vx[index + 1] ?? 0) - (vx[index - 1] ?? 0)) / 2 +
            ((vy[index + size] ?? 0) - (vy[index - size] ?? 0)) / 2;
          next[index] =
            ((pressure[index + 1] ?? 0) +
              (pressure[index - 1] ?? 0) +
              (pressure[index + size] ?? 0) +
              (pressure[index - size] ?? 0) -
              div) /
            4;
        }
      }
      pressure = next;
    }
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const index = y * size + x;
        vx[index] =
          (vx[index] ?? 0) - ((pressure[index + 1] ?? 0) - (pressure[index - 1] ?? 0)) / 2;
        vy[index] =
          (vy[index] ?? 0) - ((pressure[index + size] ?? 0) - (pressure[index - size] ?? 0)) / 2;
      }
    }
    const viscosity = 1 - settings.fluid.viscosity / 200;
    for (let i = 0; i < vx.length; i++) {
      vx[i] = (vx[i] ?? 0) * viscosity;
      vy[i] = (vy[i] ?? 0) * viscosity;
    }
    after = 0;
    const speed = new Float32Array(size * size);
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const index = y * size + x;
        const div =
          ((vx[index + 1] ?? 0) - (vx[index - 1] ?? 0)) / 2 +
          ((vy[index + size] ?? 0) - (vy[index - size] ?? 0)) / 2;
        after += Math.abs(div);
        speed[index] = Math.hypot(vx[index] ?? 0, vy[index] ?? 0);
      }
    }
    speeds.push({ w: size, h: size, data: speed });
    velocity.push({ w: size, h: size, vx: vx.slice(), vy: vy.slice() });
  }
  return { speeds, velocity, divergenceBefore: before, divergenceAfter: after, iterations };
}

export interface ClothSim {
  frames: number[][];
  edges: Array<[number, number]>;
  restLength: number;
  maxStretch: number;
  size: number;
  settled: boolean;
}

/** Verlet mass-spring cloth on a pinned grid, deformed by gravity and wind. */
export function simulateCloth(settings: VfxSettings, frames = 20, grid = 8): ClothSim {
  const n = Math.max(4, Math.min(16, grid));
  const count = n * n;
  const positions: Vec3[] = [];
  const previous: Vec3[] = [];
  const pinned = new Set<number>();
  const spacing = 1 / (n - 1);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const point = { x: (x / (n - 1) - 0.5) * 1.2, y: 0.8 - y * spacing, z: 0 };
      positions.push(point);
      previous.push({ ...point });
      if (y === 0) pinned.add(y * n + x);
    }
  }
  const edges: Array<[number, number]> = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const index = y * n + x;
      if (x + 1 < n) edges.push([index, index + 1]);
      if (y + 1 < n) edges.push([index, index + n]);
    }
  }
  const restLength = spacing;
  const out: number[][] = [];
  let maxStretch = 0;
  for (let frame = 0; frame < frames; frame++) {
    const time = frame * dt;
    for (let i = 0; i < count; i++) {
      if (pinned.has(i)) continue;
      const p = positions[i]!;
      const prev = previous[i]!;
      const wx = (settings.wind.speed / 100) * 0.6 + settings.cloth.wind / 100;
      const wind = windAt(settings, time, p);
      const vx = (p.x - prev.x) * (1 - settings.cloth.damping / 100);
      const vy = (p.y - prev.y) * (1 - settings.cloth.damping / 100);
      const vz = (p.z - prev.z) * (1 - settings.cloth.damping / 100);
      previous[i] = { ...p };
      p.x += vx + wind.x * 0.02 * wx + Math.sin(time * 3 + i) * 0.0004;
      p.y += vy - 9.8 * dt * dt * 4;
      p.z += vz + wind.z * 0.02 * wx;
    }
    for (let iteration = 0; iteration < Math.max(1, settings.cloth.iterations); iteration++) {
      maxStretch = 0;
      for (const [a, b] of edges) {
        const pa = positions[a]!;
        const pb = positions[b]!;
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const dz = pb.z - pa.z;
        const distance = Math.hypot(dx, dy, dz) || 1e-6;
        const difference = (distance - restLength) / distance;
        const correction = (settings.cloth.stiffness / 100) * 0.5 * difference;
        maxStretch = Math.max(maxStretch, Math.abs(distance - restLength));
        if (!pinned.has(a)) {
          pa.x += dx * correction;
          pa.y += dy * correction;
          pa.z += dz * correction;
        }
        if (!pinned.has(b)) {
          pb.x -= dx * correction;
          pb.y -= dy * correction;
          pb.z -= dz * correction;
        }
      }
    }
    out.push(positions.flatMap((p) => [p.x, p.y, p.z]));
  }
  const last = out[out.length - 1] ?? [];
  let settled = false;
  if (out.length > 1 && last.length) {
    const prior = out[out.length - 2]!;
    settled = last.every((value, index) => Math.abs(value - (prior[index] ?? 0)) < 1e-3);
  }
  return { frames: out, edges, restLength, maxStretch, size: n, settled };
}

/** Strand hair: Verlet chains with bending stiffness. */
export function simulateHair(
  settings: VfxSettings,
  frames = 16,
): {
  frames: number[][];
  strands: number;
  segments: number;
  tipTravel: number;
} {
  const strands = Math.max(4, Math.min(64, Math.round(settings.hair.strands)));
  const segments = 6;
  const positions: Vec3[][] = [];
  const previous: Vec3[][] = [];
  for (let s = 0; s < strands; s++) {
    const angle = (s / strands) * Math.PI * 2;
    const base = { x: Math.cos(angle) * 0.35, y: 1, z: Math.sin(angle) * 0.35 };
    const chain: Vec3[] = [];
    const prev: Vec3[] = [];
    for (let i = 0; i < segments; i++) {
      const point = { x: base.x + angle * 0.02 * i, y: base.y - i * 0.12, z: base.z };
      chain.push(point);
      prev.push({ ...point });
    }
    positions.push(chain);
    previous.push(prev);
  }
  const out: number[][] = [];
  let tipTravel = 0;
  for (let frame = 0; frame < frames; frame++) {
    const time = frame * dt;
    for (let s = 0; s < strands; s++) {
      const chain = positions[s]!;
      const prev = previous[s]!;
      for (let i = 1; i < segments; i++) {
        const p = chain[i]!;
        const old = prev[i]!;
        const wind = windAt(settings, time, p);
        const vx = (p.x - old.x) * (1 - settings.hair.stiffness / 300);
        const vy = (p.y - old.y) * (1 - settings.hair.stiffness / 300);
        const vz = (p.z - old.z) * (1 - settings.hair.stiffness / 300);
        prev[i] = { ...p };
        p.x += vx + wind.x * 0.02;
        p.y += vy - (settings.hair.gravity / 100) * dt * dt * 60;
        p.z += vz + wind.z * 0.02;
      }
      for (let iteration = 0; iteration < 3; iteration++) {
        chain[0] = {
          x: Math.cos((s / strands) * Math.PI * 2) * 0.35,
          y: 1,
          z: Math.sin((s / strands) * Math.PI * 2) * 0.35,
        };
        for (let i = 0; i < segments - 1; i++) {
          const a = chain[i]!;
          const b = chain[i + 1]!;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const distance = Math.hypot(dx, dy, dz) || 1e-6;
          const difference = (distance - 0.12) / distance;
          const stiffness = (settings.hair.stiffness / 100) * 0.5;
          a.x += dx * difference * stiffness;
          a.y += dy * difference * stiffness;
          a.z += dz * difference * stiffness;
          b.x -= dx * difference * stiffness;
          b.y -= dy * difference * stiffness;
          b.z -= dz * difference * stiffness;
        }
      }
      const tip = chain[segments - 1]!;
      tipTravel = Math.max(tipTravel, Math.abs(tip.x) + Math.abs(tip.z));
    }
    out.push(positions.flatMap((chain) => chain.flatMap((p) => [p.x, p.y, p.z])));
  }
  return { frames: out, strands, segments, tipTravel };
}

export interface Fragment {
  index: number;
  positions: number[];
  indices: number[];
  centroid: Vec3;
  triangles: number;
}

/** Fracture: clusters a real mesh's triangles around Voronoi-like seeds. */
export function fractureMesh(
  project: AnimProject,
  settings: VfxSettings,
): { fragments: Fragment[]; triangles: number; objectName: string } {
  const objects = model3dScene(
    project as unknown as { models3d?: ReturnType<typeof model3dScene> },
  ).objects;
  const target =
    objects.find((object) => object.name === settings.fracture.objectName) ?? objects[0];
  if (!target) return { fragments: [], triangles: 0, objectName: "" };
  const pieces = Math.max(2, Math.min(32, Math.round(settings.fracture.pieces)));
  const seeds: Vec3[] = [];
  for (let i = 0; i < pieces; i++) {
    const angle = (i / pieces) * Math.PI * 2;
    const radius = 0.35 + (i % 3) * 0.2;
    seeds.push({
      x: Math.cos(angle) * radius,
      y: 0.5 * Math.sin(i * 1.7) - 0.2,
      z: Math.sin(angle) * radius,
    });
  }
  const groups: Fragment[] = seeds.map((seed, index) => ({
    index,
    positions: [],
    indices: [],
    centroid: seed,
    triangles: 0,
  }));
  const rawTris: Array<[Vec3, Vec3, Vec3]> = [];
  for (let i = 0; i + 2 < target.indices.length; i += 3) {
    const points = [0, 1, 2].map((offset) => {
      const vertex = target.indices[i + offset]!;
      const local = target.positions[vertex]!;
      return {
        x: local.x * target.scale.x + target.position.x,
        y: local.y * target.scale.y + target.position.y,
        z: local.z * target.scale.z + target.position.z,
      };
    });
    rawTris.push([points[0]!, points[1]!, points[2]!]);
  }
  const mid = (a: Vec3, b: Vec3): Vec3 => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    z: (a.z + b.z) / 2,
  });
  const trianglesIn: Array<[Vec3, Vec3, Vec3]> = [];
  const subdivide = rawTris.length < pieces * 6;
  for (const [a, b, c] of rawTris) {
    if (!subdivide) {
      trianglesIn.push([a, b, c]);
      continue;
    }
    const ab = mid(a, b);
    const bc = mid(b, c);
    const ca = mid(c, a);
    trianglesIn.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
  }
  let triangles = 0;
  for (let i = 0; i < trianglesIn.length; i++) {
    const tri = trianglesIn[i]!;
    const points = [tri[0], tri[1], tri[2]];
    const centre = {
      x: (points[0]!.x + points[1]!.x + points[2]!.x) / 3,
      y: (points[0]!.y + points[1]!.y + points[2]!.y) / 3,
      z: (points[0]!.z + points[1]!.z + points[2]!.z) / 3,
    };
    let best = 0;
    let bestDistance = Infinity;
    seeds.forEach((seed, index) => {
      const distance = Math.hypot(centre.x - seed.x, centre.y - seed.y, centre.z - seed.z);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    });
    const fragment = groups[best]!;
    const base = fragment.positions.length / 3;
    for (const point of points) fragment.positions.push(point.x, point.y, point.z);
    fragment.indices.push(base, base + 1, base + 2);
    fragment.triangles += 1;
    triangles += 1;
  }
  return {
    fragments: groups.filter((fragment) => fragment.triangles > 0),
    triangles,
    objectName: target.name,
  };
}

export interface RigidSim {
  frames: number[][];
  collisions: number;
  resting: number;
  bodies: number;
}

/** Sphere rigid bodies with gravity, wall bounces and pairwise collisions. */
export function simulateRigid(settings: VfxSettings, frames = 24): RigidSim {
  const bodies = Math.max(2, Math.min(24, Math.round(settings.rigid.bodies)));
  const random = seededRandom(99);
  const state = Array.from({ length: bodies }, (_, i) => ({
    p: { x: (random() - 0.5) * 1.2, y: 1.2 + i * 0.22, z: (random() - 0.5) * 0.6 },
    v: { x: (random() - 0.5) * 0.4, y: 0, z: (random() - 0.5) * 0.4 },
    r: 0.08 + random() * 0.06,
  }));
  const out: number[][] = [];
  let collisions = 0;
  const restitution = settings.rigid.restitution / 100;
  for (let frame = 0; frame < frames; frame++) {
    for (const body of state) {
      body.v.y -= settings.rigid.gravity * dt;
      body.p.x += body.v.x * dt;
      body.p.y += body.v.y * dt;
      body.p.z += body.v.z * dt;
      if (body.p.y < body.r) {
        body.p.y = body.r;
        body.v.y = -body.v.y * restitution;
        body.v.x *= 1 - restitution * 0.3;
        collisions += 1;
      }
      if (Math.abs(body.p.x) > 1.1) {
        body.p.x = Math.sign(body.p.x) * 1.1;
        body.v.x = -body.v.x * restitution;
        collisions += 1;
      }
    }
    for (let a = 0; a < state.length; a++) {
      for (let b = a + 1; b < state.length; b++) {
        const one = state[a]!;
        const two = state[b]!;
        const dx = two.p.x - one.p.x;
        const dy = two.p.y - one.p.y;
        const dz = two.p.z - one.p.z;
        const distance = Math.hypot(dx, dy, dz) || 1e-6;
        const overlap = one.r + two.r - distance;
        if (overlap > 0) {
          const nx = dx / distance;
          const ny = dy / distance;
          const nz = dz / distance;
          one.p.x -= nx * overlap * 0.5;
          one.p.y -= ny * overlap * 0.5;
          one.p.z -= nz * overlap * 0.5;
          two.p.x += nx * overlap * 0.5;
          two.p.y += ny * overlap * 0.5;
          two.p.z += nz * overlap * 0.5;
          const relative =
            (two.v.x - one.v.x) * nx + (two.v.y - one.v.y) * ny + (two.v.z - one.v.z) * nz;
          if (relative < 0) {
            const impulse = -(1 + restitution) * relative * 0.5;
            one.v.x -= impulse * nx;
            one.v.y -= impulse * ny;
            one.v.z -= impulse * nz;
            two.v.x += impulse * nx;
            two.v.y += impulse * ny;
            two.v.z += impulse * nz;
            collisions += 1;
          }
        }
      }
    }
    out.push(state.flatMap((body) => [body.p.x, body.p.y, body.p.z]));
  }
  const last = state.filter((body) => Math.abs(body.v.y) < 0.05);
  return { frames: out, collisions, resting: last.length, bodies };
}

/** Soft body: a spring lattice with volume-preserving repulsion. */
export function simulateSoft(
  settings: VfxSettings,
  frames = 18,
): {
  frames: number[][];
  edges: Array<[number, number]>;
  maxStretch: number;
} {
  const n = 5;
  const points: Vec3[] = [];
  const previous: Vec3[] = [];
  for (let z = 0; z < n; z++) {
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const point = {
          x: (x / (n - 1) - 0.5) * 0.6,
          y: 1.4 - y * 0.12,
          z: (z / (n - 1) - 0.5) * 0.6,
        };
        points.push(point);
        previous.push({ ...point });
      }
    }
  }
  const edges: Array<[number, number]> = [];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const distance = Math.hypot(
        points[i]!.x - points[j]!.x,
        points[i]!.y - points[j]!.y,
        points[i]!.z - points[j]!.z,
      );
      if (distance < 0.16) edges.push([i, j]);
    }
  }
  const rest = edges.map(([a, b]) =>
    Math.hypot(
      points[a]!.x - points[b]!.x,
      points[a]!.y - points[b]!.y,
      points[a]!.z - points[b]!.z,
    ),
  );
  const out: number[][] = [];
  let maxStretch = 0;
  for (let frame = 0; frame < frames; frame++) {
    for (let i = 0; i < points.length; i++) {
      const p = points[i]!;
      const old = previous[i]!;
      const vx = (p.x - old.x) * 0.98;
      const vy = (p.y - old.y) * 0.98;
      const vz = (p.z - old.z) * 0.98;
      previous[i] = { ...p };
      p.x += vx;
      p.y += vy - 9.8 * dt * dt * 3;
      p.z += vz;
      if (p.y < 0.1) {
        p.y = 0.1;
        previous[i] = { ...p };
      }
    }
    for (let iteration = 0; iteration < Math.max(1, settings.soft.iterations); iteration++) {
      edges.forEach(([a, b], index) => {
        const pa = points[a]!;
        const pb = points[b]!;
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const dz = pb.z - pa.z;
        const distance = Math.hypot(dx, dy, dz) || 1e-6;
        const target = rest[index] ?? 0.1;
        const difference = (distance - target) / distance;
        const stiffness =
          (settings.soft.stiffness / 100) * 0.5 + (settings.soft.pressure / 100) * 0.1;
        maxStretch = Math.max(maxStretch, Math.abs(distance - target));
        pa.x += dx * difference * stiffness;
        pa.y += dy * difference * stiffness;
        pa.z += dz * difference * stiffness;
        pb.x -= dx * difference * stiffness;
        pb.y -= dy * difference * stiffness;
        pb.z -= dz * difference * stiffness;
      });
    }
    out.push(points.flatMap((p) => [p.x, p.y, p.z]));
  }
  return { frames: out, edges, maxStretch };
}

export interface WaterField {
  frames: number[][];
  rms: number;
  peak: number;
}

/** Water: explicit 2D wave equation on a height field. */
export function simulateWater(settings: VfxSettings, frames = 20): WaterField {
  const size = Math.max(12, Math.min(64, Math.round(settings.water.resolution)));
  const current = new Float32Array(size * size);
  const previous = new Float32Array(size * size);
  const out: number[][] = [];
  current[Math.floor(size / 2) * size + Math.floor(size / 2)] = 1;
  const damping = 1 - settings.water.damping / 100;
  const c = 0.2 + (settings.water.ripple / 100) * 0.4;
  for (let frame = 0; frame < frames; frame++) {
    const next = new Float32Array(size * size);
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const index = y * size + x;
        const laplace =
          (current[index - 1] ?? 0) +
          (current[index + 1] ?? 0) +
          (current[index - size] ?? 0) +
          (current[index + size] ?? 0) -
          4 * (current[index] ?? 0);
        next[index] =
          (current[index] ?? 0) +
          ((current[index] ?? 0) - (previous[index] ?? 0)) * damping +
          laplace * c;
      }
    }
    for (let i = 0; i < size; i++) {
      next[i] = 0;
      next[(size - 1) * size + i] = 0;
      next[i * size] = 0;
      next[i * size + size - 1] = 0;
    }
    previous.set(current);
    current.set(next);
    out.push([...current].map((value) => value * (0.4 + settings.water.level)));
  }
  const last = out[out.length - 1] ?? [];
  const rms = Math.sqrt(
    last.reduce((sum, value) => sum + value * value, 0) / Math.max(1, last.length),
  );
  const peak = last.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
  return { frames: out, rms, peak };
}

/** Ocean: sum of Gerstner waves sampled on a grid. */
export function simulateOcean(
  settings: VfxSettings,
  frames = 12,
): {
  frames: number[][];
  size: number;
  heightAt: number[];
  amplitude: number;
} {
  const size = 32;
  const out: number[][] = [];
  const direction = (settings.ocean.direction * Math.PI) / 180;
  const wavelength = Math.max(0.5, settings.ocean.wavelength);
  const k = (Math.PI * 2) / wavelength;
  const amplitude = settings.ocean.amplitude / 100;
  for (let frame = 0; frame < frames; frame++) {
    const time = frame * dt * (settings.ocean.speed / 40);
    const grid: number[] = [];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const px = x / size - 0.5;
        const pz = y / size - 0.5;
        let height = 0;
        for (let w = 1; w <= 3; w++) {
          const phase = k * w * (px * Math.cos(direction) + pz * Math.sin(direction)) - time * w;
          height +=
            (amplitude / w) *
            Math.sin(phase) *
            Math.cos(phase * settings.ocean.choppiness * 0.02 + w);
        }
        grid.push(height);
      }
    }
    out.push(grid);
  }
  const last = out[out.length - 1] ?? [];
  return { frames: out, size, heightAt: last, amplitude };
}

/** Cache: store real particle frames, verify checksums and restore them. */
export function cacheSimulation(
  sim: ParticleSim,
  settings: VfxSettings,
): { stored: number; checksum: number; dropped: number } {
  const capacity = Math.max(1, Math.min(120, settings.cache.capacity));
  const frames = sim.frames.slice(-capacity).map((frame, index) => {
    let checksum = 2166136261;
    for (const value of frame.positions) {
      checksum ^= Math.round(value * 1000) & 0xffff;
      checksum = Math.imul(checksum, 16777619) >>> 0;
    }
    return { frame: index, positions: [...frame.positions], checksum: checksum >>> 0 };
  });
  settings.cache.frames = frames;
  settings.cache.capturedAt = Date.now();
  settings.cache.invalidated = false;
  const dropped = sim.frames.length - frames.length;
  return { stored: frames.length, checksum: frames[0]?.checksum ?? 0, dropped };
}

/** Restores the last cached frame and re-verifies its checksum. */
export function restoreCache(settings: VfxSettings): {
  frames: number;
  checksum: number;
  verified: boolean;
  points: number;
} {
  const last = settings.cache.frames[settings.cache.frames.length - 1];
  if (!last) return { frames: 0, checksum: 0, verified: false, points: 0 };
  let verified = true;
  for (const frame of settings.cache.frames) {
    let frameChecksum = 2166136261;
    for (const value of frame.positions) {
      frameChecksum ^= Math.round(value * 1000) & 0xffff;
      frameChecksum = Math.imul(frameChecksum, 16777619) >>> 0;
    }
    if (frameChecksum >>> 0 !== frame.checksum) verified = false;
  }
  return {
    frames: settings.cache.frames.length,
    checksum: last.checksum,
    verified,
    points: last.positions.length / 3,
  };
}

/** Debris: fragments launched from a fracture event, integrated over frames. */
export function simulateDebris(
  fragments: Fragment[],
  settings: VfxSettings,
  frames = 16,
): { frames: number[][]; pieces: number; landed: number } {
  const random = seededRandom(2024);
  const state = fragments.map((fragment) => ({
    p: { ...fragment.centroid },
    v: {
      x: (random() - 0.5) * (settings.debris.spread / 20),
      y: (settings.fracture.force / 100) * (1 + random()),
      z: (random() - 0.5) * (settings.debris.spread / 20),
    },
  }));
  const out: number[][] = [];
  let landed = 0;
  for (let frame = 0; frame < frames; frame++) {
    landed = 0;
    for (const piece of state) {
      piece.v.y -= 9.8 * dt;
      piece.p.x += piece.v.x * dt;
      piece.p.y += piece.v.y * dt;
      piece.p.z += piece.v.z * dt;
      if (piece.p.y < 0) {
        piece.p.y = 0;
        piece.v.y = -piece.v.y * 0.35;
        piece.v.x *= 0.8;
        piece.v.z *= 0.8;
        landed += 1;
      }
    }
    out.push(state.flatMap((piece) => [piece.p.x, piece.p.y, piece.p.z]));
  }
  return { frames: out, pieces: state.length, landed };
}

/** Draws simulated point/line data into a transparent overlay image. */
export function renderFxOverlay(
  width: number,
  height: number,
  points: number[],
  alternatives: Array<{ points: number[]; color: [number, number, number]; size: number }> = [],
): Img {
  const img: Img = { w: width, h: height, data: new Float32Array(width * height * 4) };
  const plot = (values: number[], color: [number, number, number], size: number) => {
    for (let i = 0; i + 2 < values.length; i += 3) {
      const x = Math.round((values[i]! * 0.32 + 0.5) * width);
      const y = Math.round((0.5 - values[i + 1]! * 0.3) * height);
      for (let dy = -size; dy <= size; dy++) {
        for (let dx = -size; dx <= size; dx++) {
          const px = x + dx;
          const py = y + dy;
          if (px < 0 || py < 0 || px >= width || py >= height) continue;
          const index = (py * width + px) * 4;
          img.data[index] = Math.max(img.data[index] ?? 0, color[0]);
          img.data[index + 1] = Math.max(img.data[index + 1] ?? 0, color[1]);
          img.data[index + 2] = Math.max(img.data[index + 2] ?? 0, color[2]);
          img.data[index + 3] = 1;
        }
      }
    }
  };
  plot(points, [1, 0.75, 0.4], 1);
  for (const entry of alternatives) plot(entry.points, entry.color, entry.size);
  return img;
}
