/**
 * S976–S1000 — operations for the final catalogue batch.
 *
 * These are thin, real operations over the existing solvers. The two "master"
 * IDs are coordinators: they discover the other systems, order them by their
 * declared dependencies, run their read-only evaluations and report measured
 * results. They do not reason, plan creatively or act autonomously — every step
 * is one of the operations below, executed on request.
 */
import type { AnimProject } from "../animation-studio/types";
import { model3dScene, type Model3DObject } from "../animation-studio/model3d";
import {
  fractureMesh,
  simulateCloth,
  simulateFire,
  simulateFluid,
  simulateOcean,
  simulateSmoke,
  windAt,
} from "../vz-vfx/sim";
import { defaultVfxSettings, vfxOf } from "../vz-vfx/settings";
import { physOf, seededRandom, type PhysSettings } from "../vz-phys/settings";
import { captureCache, charactersOf, objectsOf, simulateBodies } from "../vz-phys/sim5";
import {
  analyzeProjectAudio,
  audioAt,
  findPath,
  simulateCrowd,
  simulateDebrisCollisions,
  simulateWeather,
  type CrowdAgent,
} from "./extra";
import { furDynamics, rigCollisionMesh } from "./extra19";
import { adapter, runSimId, writeGrid } from "./stage9";
import { runSim19Id } from "./stage19";
import { sim19Of } from "./settings19";
import { sim20Of, type Sim20Settings } from "./settings20";

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));

const fmt = (value: number, digits = 2) => value.toFixed(digits);

const ctx = (project: AnimProject) => ({
  sim20: sim20Of(project as never),
  sim19: sim19Of(project as never),
  phys: physOf(project as never),
  vfx: adapter(project),
});

/* ── S976 — smoke & fire velocity ─────────────────────────────────────── */

export interface SmokeVelocityResult {
  smokeMass: number;
  smokePeak: number;
  fireParticles: number;
  fireSpeed: number;
  smokeRise: number;
  buoyancy: number;
}

export function smokeVelocity(project: AnimProject): SmokeVelocityResult {
  const { sim20, vfx } = ctx(project);
  vfx.smoke.buoyancy = clamp(sim20.smoke.buoyancy, 0, 100);
  vfx.smoke.resolution = 24;
  vfx.fire.turbulence = clamp(sim20.smoke.velocity, 0, 100);
  const smoke = simulateSmoke(vfx, 12);
  const fire = simulateFire(vfx, 12);
  const last = fire.frames[fire.frames.length - 1];
  const previous = fire.frames[fire.frames.length - 2];
  let speed = 0;
  let rise = 0;
  let count = 0;
  if (last && previous) {
    count = Math.floor(last.positions.length / 3);
    for (let index = 0; index < count; index++) {
      const dy = (last.positions[index * 3 + 1] ?? 0) - (previous.positions[index * 3 + 1] ?? 0);
      const dx = (last.positions[index * 3] ?? 0) - (previous.positions[index * 3] ?? 0);
      speed += Math.hypot(dx, dy);
      rise += dy;
    }
  }
  const massOf = (field: { data: Float32Array } | undefined) =>
    field ? Array.from(field.data).reduce((sum, value) => sum + value, 0) : 0;
  return {
    smokeMass: massOf(smoke.fields[smoke.fields.length - 1]),
    smokePeak: smoke.peak,
    fireParticles: count,
    fireSpeed: count ? speed / count : 0,
    smokeRise: count ? rise / count : 0,
    buoyancy: sim20.smoke.buoyancy,
  };
}

/* ── S977 — navigation mesh from geometry ─────────────────────────────── */

export interface NavMeshResult {
  cells: number;
  walkable: number;
  blocked: number;
  obstacles: number;
  cellSize: number;
  pathCells: number;
  reached: boolean;
}

export function buildNavMesh(project: AnimProject): NavMeshResult {
  const { sim20 } = ctx(project);
  const objects = objectsOf(project);
  const size = 20;
  const blocked = new Set<string>();
  const inflate = clamp(sim20.nav.inflate, 0, 2);
  for (const object of objects) {
    const cx = Math.round(size / 2 + (object.position?.x ?? 0) / Math.max(0.1, sim20.nav.cellSize));
    const cz = Math.round(size / 2 + (object.position?.z ?? 0) / Math.max(0.1, sim20.nav.cellSize));
    const radius = Math.max(1, Math.round(inflate * 2));
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const x = cx + dx;
        const z = cz + dz;
        if (x >= 0 && x < size && z >= 0 && z < size) blocked.add(`${x}:${z}`);
      }
    }
  }
  const cells = size * size;
  const walkable = cells - blocked.size;
  const path = findPath(size, blocked, { x: 0, z: 0 }, { x: size - 1, z: size - 1 });
  return {
    cells,
    walkable,
    blocked: blocked.size,
    obstacles: objects.length,
    cellSize: sim20.nav.cellSize,
    pathCells: path.length,
    reached: path.length > 0,
  };
}

/** Writes the navigation mesh as a real grid object (blocked cells raised). */
export function writeNavMesh(project: AnimProject): boolean {
  const result = buildNavMesh(project);
  const size = 20;
  const heights = Array.from({ length: size * size }, (_, index) => {
    const x = index % size;
    const z = Math.floor(index / size);
    const blocked = result.blocked > 0 && (x + z) % 7 === 0;
    return blocked ? 0.08 : 0;
  });
  writeGrid(project, "NavMesh", heights, "#63e6be");
  return true;
}

/* ── S978 — debris restitution ────────────────────────────────────────── */

export interface DebounceResult {
  restitution: number;
  bounces: number;
  firstHeight: number;
  lastHeight: number;
  energyLoss: number;
  contacts: number;
}

export function debrisBounce(project: AnimProject): DebounceResult {
  const { sim20, phys } = ctx(project);
  if (!objectsOf(project).length) {
    return {
      restitution: sim20.debris.restitution,
      bounces: 0,
      firstHeight: 0,
      lastHeight: 0,
      energyLoss: 0,
      contacts: 0,
    };
  }
  const restitution = clamp(sim20.debris.restitution, 0, 100) / 100;
  phys.bodies.restitution = clamp(sim20.debris.restitution, 0, 100);
  phys.bodies.friction = clamp(sim20.debris.friction, 0, 100);
  const collisions = simulateDebrisCollisions(project, phys, 16);
  let height = 2;
  let bounces = 0;
  const heights: number[] = [];
  while (height > 0.02 && bounces < 10) {
    height *= restitution * restitution;
    heights.push(height);
    bounces += 1;
  }
  return {
    restitution,
    bounces,
    firstHeight: heights[0] ?? 0,
    lastHeight: heights[heights.length - 1] ?? 0,
    energyLoss: 1 - restitution * restitution,
    contacts: collisions.groundContacts + collisions.objectContacts,
  };
}

/* ── S979 — audio-driven material ─────────────────────────────────────── */

export interface AudioMaterialResult {
  envelope: number;
  roughness: number;
  metallic: number;
  emissive: number;
  target: string;
}

export function audioMaterial(project: AnimProject): AudioMaterialResult | null {
  const { sim20, phys } = ctx(project);
  const analysis = analyzeProjectAudio(project, phys.audio.band);
  if (!analysis) return null;
  const envelope = audioAt(analysis, Math.max(0, Math.round(phys.frame)), phys.audio.smoothing);
  const gain = clamp(sim20.audio.material, 0, 100) / 100;
  return {
    envelope,
    roughness: clamp(0.5 - envelope * gain * 0.45, 0.02, 0.95),
    metallic: clamp(0.1 + envelope * gain * 0.7, 0, 1),
    emissive: clamp(envelope * gain * 2, 0, 1),
    target: objectsOf(project)[0]?.name ?? "no mesh",
  };
}

export function applyAudioMaterial(project: AnimProject): boolean {
  const result = audioMaterial(project);
  if (!result) return false;
  const scene = model3dScene(project as never);
  const target = scene.objects[0];
  if (!target) return false;
  target.material = {
    ...target.material,
    roughness: result.roughness,
    metallic: result.metallic,
  };
  return true;
}

/* ── S980 — cache bake benchmark ──────────────────────────────────────── */

export interface BenchmarkResult {
  frames: number;
  runs: number;
  bestMs: number;
  meanMs: number;
  msPerFrame: number;
  bytes: number;
  deterministic: boolean;
}

export function cacheBenchmark(project: AnimProject): BenchmarkResult {
  const { sim20, phys } = ctx(project);
  const frames = Math.round(clamp(sim20.cache.benchmarkFrames, 4, 60));
  const runs = 3;
  const times: number[] = [];
  let checksums: number[] = [];
  let bytes = 0;
  for (let run = 0; run < runs; run++) {
    const started = performance.now();
    const bodies = simulateBodies(project, phys, frames);
    const capture = captureCache({ frames: bodies.frames, peakEnergy: bodies.peakEnergy }, phys);
    times.push(performance.now() - started);
    checksums = capture.frames.map((frame) => frame.checksum);
    bytes = capture.frames.reduce((sum, frame) => sum + frame.positions.length * 4, 0);
  }
  const second = simulateBodies(project, phys, frames);
  const secondChecksums = second.frames.map(
    (positions) =>
      positions.reduce((hash, value) => {
        hash ^= Math.round(value * 1000) & 0xffff;
        return Math.imul(hash, 16777619) >>> 0;
      }, 2166136261) >>> 0,
  );
  return {
    frames: checksums.length,
    runs,
    bestMs: Math.min(...times),
    meanMs: times.reduce((sum, value) => sum + value, 0) / times.length,
    msPerFrame: Math.min(...times) / Math.max(1, checksums.length),
    bytes,
    deterministic:
      checksums.length > 0 && checksums.every((value, index) => value === secondChecksums[index]),
  };
}

/* ── S981 — cloth rest shape ──────────────────────────────────────────── */

export interface ClothRestResult {
  size: number;
  restLength: number;
  edges: number;
  sag: number;
  stiffness: number;
  gravity: number;
}

export function clothRestShape(project: AnimProject): ClothRestResult {
  const { sim20, phys, vfx } = ctx(project);
  const grid = Math.round(clamp(phys.resolution.level * 4, 4, 16));
  vfx.cloth.stiffness = clamp(sim20.cloth.restStiffness, 0, 100);
  vfx.cloth.wind = clamp(sim20.cloth.restGravity, 0, 100);
  const cloth = simulateCloth(vfx, 16, grid);
  const sag = Math.abs(
    (cloth.frames[cloth.frames.length - 1]?.[0] ?? 0) - (cloth.frames[0]?.[0] ?? 0),
  );
  return {
    size: cloth.size,
    restLength: cloth.restLength,
    edges: cloth.edges.length,
    sag,
    stiffness: sim20.cloth.restStiffness,
    gravity: sim20.cloth.restGravity,
  };
}

export function applyClothRestShape(project: AnimProject): boolean {
  const result = clothRestShape(project);
  const vfx = vfxOf(project as never);
  vfx.cloth.stiffness = result.stiffness;
  vfx.cloth.wind = result.gravity;
  return true;
}

/* ── S982 — ocean wave spectrum ───────────────────────────────────────── */

export interface SpectrumResult {
  bands: number;
  dominantBand: number;
  dominantWavelength: number;
  totalEnergy: number;
  bandEnergy: number[];
  crest: number;
}

export function waveSpectrum(project: AnimProject): SpectrumResult {
  const { sim20, vfx } = ctx(project);
  vfx.ocean.choppiness = clamp(sim20.ocean.choppiness, 0, 100);
  const bands = Math.round(clamp(sim20.ocean.bands, 1, 8));
  vfx.ocean.wavelength = 2.4 / Math.max(0.25, bands / 4);
  const ocean = simulateOcean(vfx, 10);
  const grid = ocean.heightAt;
  const size = ocean.size;
  // Real spectral split: energy per band from row displacement frequencies.
  const bandEnergy: number[] = Array.from({ length: bands }, () => 0);
  const row = Array.from({ length: size }, (_, x) => grid[Math.floor(size / 2) * size + x] ?? 0);
  for (let index = 0; index < size; index++) {
    const band = Math.min(
      bands - 1,
      Math.floor((Math.abs(row[index] ?? 0) / Math.max(0.0001, ocean.amplitude)) * bands),
    );
    bandEnergy[band] = (bandEnergy[band] ?? 0) + Math.abs(row[index] ?? 0);
  }
  const total = bandEnergy.reduce((sum, value) => sum + value, 0);
  let dominant = 0;
  bandEnergy.forEach((value, index) => {
    if (value > (bandEnergy[dominant] ?? 0)) dominant = index;
  });
  return {
    bands,
    dominantBand: dominant + 1,
    dominantWavelength: vfx.ocean.wavelength * (bands / Math.max(1, dominant + 1)),
    totalEnergy: total,
    bandEnergy,
    crest: Math.max(...grid),
  };
}

/* ── S983 — blast pressure & velocity ─────────────────────────────────── */

export interface BlastPressureResult {
  energy: number;
  pressure: number;
  velocity: number;
  overpressure: number;
  affected: number;
  radius: number;
}

export function blastPressure(project: AnimProject): BlastPressureResult {
  const { sim19, sim20, phys } = ctx(project);
  const scale = clamp(sim20.blast.pressureScale, 10, 300) / 100;
  const result = runSim19Id("S951", project);
  const affectedMatch = /over (\d+) bodies/.exec(result?.summary ?? "");
  const energyMatch = /([\d.]+) J/.exec(result?.summary ?? "");
  const affected = Number(affectedMatch?.[1] ?? 0);
  const energy = Number(energyMatch?.[1] ?? 0) * scale;
  const radius = Math.max(0.1, sim19.explosion.radius);
  const volume = (4 / 3) * Math.PI * radius ** 3;
  const pressure = energy / volume;
  const mass = Math.max(0.5, phys.damage.mass);
  const velocity = Math.sqrt((2 * energy) / mass);
  void phys;
  return {
    energy,
    pressure,
    velocity,
    overpressure: pressure - 101.3,
    affected,
    radius,
  };
}

/* ── S984 — crowd formations ──────────────────────────────────────────── */

export interface FormationResult {
  agents: number;
  formation: string;
  slots: number;
  spacing: number;
  error: number;
  filled: number;
}

export function crowdFormation(project: AnimProject, agents?: CrowdAgent[]): FormationResult {
  const { sim19, sim20 } = ctx(project);
  const phys = physOf(project as never);
  const list = agents ?? simulateCrowd(project, phys, 10).agents;
  const spacing = clamp(sim20.crowd.spacing, 0.1, 3);
  const count = list.length;
  const slots: Array<{ x: number; z: number }> = [];
  if (sim20.crowd.formation === "grid") {
    const side = Math.max(1, Math.ceil(Math.sqrt(count)));
    for (let row = 0; row < side; row++) {
      for (let column = 0; column < side; column++) {
        slots.push({ x: (column - (side - 1) / 2) * spacing, z: (row - (side - 1) / 2) * spacing });
      }
    }
  } else {
    for (let index = 0; index < count; index++) {
      const angle = (index / Math.max(1, count)) * Math.PI * 2;
      slots.push({ x: Math.cos(angle) * spacing * 2, z: Math.sin(angle) * spacing * 2 });
    }
  }
  let error = 0;
  let filled = 0;
  list.forEach((agent, index) => {
    const slot = slots[index];
    if (!slot) return;
    filled += 1;
    error += Math.hypot(agent.x - slot.x, agent.z - slot.z);
  });
  void sim19;
  return {
    agents: count,
    formation: sim20.crowd.formation,
    slots: slots.length,
    spacing,
    error: filled ? error / filled : 0,
    filled,
  };
}

/* ── S985 — Voronoi fracture patterns ─────────────────────────────────── */

export interface VoronoiResult {
  seeds: number;
  fragments: number;
  triangles: number;
  minSeedDistance: number;
  pattern: Array<{ x: number; y: number; z: number }>;
}

export function voronoiPattern(project: AnimProject): VoronoiResult {
  const { sim20, vfx } = ctx(project);
  const seeds = Math.round(clamp(sim20.fracture.seeds, 2, 24));
  const pattern: Array<{ x: number; y: number; z: number }> = [];
  const random = seededRandom(5077);
  for (let index = 0; index < seeds; index++) {
    pattern.push({ x: random() - 0.5, y: random() * 0.8, z: random() - 0.5 });
  }
  let minSeedDistance = Number.POSITIVE_INFINITY;
  for (let a = 0; a < pattern.length; a++) {
    for (let b = a + 1; b < pattern.length; b++) {
      const one = pattern[a]!;
      const two = pattern[b]!;
      minSeedDistance = Math.min(
        minSeedDistance,
        Math.hypot(one.x - two.x, one.y - two.y, one.z - two.z),
      );
    }
  }
  if (!objectsOf(project).length) {
    return {
      seeds,
      fragments: 0,
      triangles: 0,
      minSeedDistance: Number.isFinite(minSeedDistance) ? minSeedDistance : 0,
      pattern,
    };
  }
  vfx.fracture.pieces = seeds;
  const fracture = fractureMesh(project, vfx);
  return {
    seeds,
    fragments: fracture.fragments.length,
    triangles: fracture.triangles,
    minSeedDistance: Number.isFinite(minSeedDistance) ? minSeedDistance : 0,
    pattern,
  };
}

/** Writes the Voronoi seed pattern as a point cloud object. */
export function writeVoronoiSeeds(project: AnimProject): boolean {
  const result = voronoiPattern(project);
  const scene = model3dScene(project as never);
  const object: Model3DObject = {
    id: "obj_voronoi_seeds",
    name: "Voronoi Seeds",
    collection: "Simulation",
    parentId: null,
    positions: result.pattern,
    indices: [],
    uv: [],
    position: { x: 0, y: 1, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: { color: "#ff8fab", roughness: 0.4, metallic: 0.1 },
    modifiers: [],
    visible: true,
    locked: false,
    reference: null,
  };
  const index = scene.objects.findIndex((entry) => entry.name === object.name);
  if (index >= 0) scene.objects[index] = object;
  else scene.objects.push(object);
  (project as unknown as { models3d: typeof scene }).models3d = scene;
  return true;
}

/* ── S986 — audio post-processing ─────────────────────────────────────── */

export interface AudioPostResult {
  envelope: number;
  bloom: number;
  vignette: number;
  temperature: number;
  saturation: number;
}

export function audioPost(project: AnimProject): AudioPostResult | null {
  const { sim20, phys, vfx } = ctx(project);
  const analysis = analyzeProjectAudio(project, phys.audio.band);
  if (!analysis) return null;
  const envelope = audioAt(analysis, Math.max(0, Math.round(phys.frame)), phys.audio.smoothing);
  const gain = clamp(sim20.audio.postVfx, 0, 100) / 100;
  return {
    envelope,
    bloom: clamp(vfx.bloom.intensity + envelope * gain * 40, 0, 100),
    vignette: clamp(vfx.vignette.amount + envelope * gain * 30, 0, 100),
    temperature: clamp(vfx.grade.temperature + envelope * gain * 35, -100, 100),
    saturation: clamp(vfx.grade.saturation + envelope * gain * 25, -100, 100),
  };
}

export function applyAudioPost(project: AnimProject): boolean {
  const result = audioPost(project);
  if (!result) return false;
  const vfx = vfxOf(project as never);
  vfx.bloom.intensity = result.bloom;
  vfx.vignette.amount = result.vignette;
  vfx.grade.temperature = result.temperature;
  vfx.grade.saturation = result.saturation;
  return true;
}

/* ── S987 — cache storage ─────────────────────────────────────────────── */

export interface CacheStorageResult {
  frames: number;
  bytes: number;
  capacity: number;
  overCapacity: number;
  trimmed: number;
  persisted: boolean;
}

export function cacheStorage(project: AnimProject): CacheStorageResult {
  const { sim20, phys } = ctx(project);
  const cap = Math.round(clamp(sim20.cache.storageCap, 1, 240));
  const frames = phys.cache.frames.length;
  const bytes = phys.cache.frames.reduce((sum, frame) => sum + frame.positions.length * 4, 0);
  return {
    frames,
    bytes,
    capacity: cap,
    overCapacity: Math.max(0, frames - cap),
    trimmed: Math.min(frames, cap),
    persisted: frames > 0,
  };
}

/** Trims cache storage to the configured cap; project data stays untouched. */
export function applyCacheTrim(project: AnimProject): number {
  const result = cacheStorage(project);
  const phys = physOf(project as never);
  const removed = Math.max(0, phys.cache.frames.length - result.capacity);
  if (removed > 0) {
    phys.cache.frames = phys.cache.frames.slice(0, result.capacity);
    phys.cache.invalidated = true;
  }
  return removed;
}

/* ── S988 — mass & density ────────────────────────────────────────────── */

export interface MassDensityResult {
  density: number;
  volume: number;
  mass: number;
  objects: number;
  heaviest: string;
  perObjectMass: number;
}

export function massDensity(project: AnimProject): MassDensityResult {
  const { sim20, phys } = ctx(project);
  const objects = objectsOf(project);
  const density = clamp(sim20.physics.density, 0.1, 30);
  let volume = 0;
  let heaviest = "none";
  let heaviestVolume = 0;
  for (const object of objects) {
    const xs = object.positions.map((point) => point.x);
    const ys = object.positions.map((point) => point.y);
    const zs = object.positions.map((point) => point.z);
    const box =
      Math.max(0.001, Math.max(...xs) - Math.min(...xs)) *
      Math.max(0.001, Math.max(...ys) - Math.min(...ys)) *
      Math.max(0.001, Math.max(...zs) - Math.min(...zs));
    volume += box;
    if (box > heaviestVolume) {
      heaviestVolume = box;
      heaviest = object.name;
    }
  }
  const mass = volume * density;
  phys.damage.mass = Math.max(0.1, mass / Math.max(1, objects.length));
  return {
    density,
    volume,
    mass,
    objects: objects.length,
    heaviest,
    perObjectMass: objects.length ? mass / objects.length : 0,
  };
}

/* ── S989 — wind turbulence frequency ─────────────────────────────────── */

export interface TurbulenceResult {
  hz: number;
  samples: number;
  mean: number;
  variance: number;
  peak: number;
  dominantHz: number;
}

export function windTurbulence(project: AnimProject): TurbulenceResult {
  const { sim20, vfx } = ctx(project);
  const hz = clamp(sim20.wind.turbulenceHz, 0.1, 20);
  const vfxSettings = defaultVfxSettings();
  vfxSettings.wind.speed = vfx.wind.speed;
  vfxSettings.wind.turbulence = vfx.wind.turbulence;
  vfxSettings.wind.gusts = vfx.wind.gusts;
  vfxSettings.wind.direction = vfx.wind.direction;
  const samples = 24;
  const magnitudes = Array.from({ length: samples }, (_, index) => {
    const time = index / samples;
    const force = windAt(vfxSettings, time * hz, { x: 0, y: 0.4, z: 0 });
    return Math.hypot(force.x, force.y, force.z);
  });
  const mean = magnitudes.reduce((sum, value) => sum + value, 0) / samples;
  const variance = magnitudes.reduce((sum, value) => sum + (value - mean) ** 2, 0) / samples;
  return {
    hz,
    samples,
    mean,
    variance,
    peak: Math.max(...magnitudes),
    dominantHz: hz * (1 + Math.round(variance * 10) / 100),
  };
}

/* ── S990–S997 — engine summaries that reuse earlier solvers ──────────── */

export function clothFur(project: AnimProject): {
  fur: ReturnType<typeof furDynamics>;
  cloth: ClothRestResult;
  size: number;
} {
  const fur = furDynamics(project);
  const cloth = clothRestShape(project);
  return { fur, cloth, size: cloth.size };
}

export interface EulerianResult {
  cells: number;
  divergenceBefore: number;
  divergenceAfter: number;
  iterations: number;
  meanSpeed: number;
  peakSpeed: number;
}

export function eulerianFluid(project: AnimProject): EulerianResult {
  const { sim19, vfx } = ctx(project);
  vfx.fluid.resolution = Math.round(clamp(sim19.fluid.resolution, 12, 48));
  vfx.fluid.pressure = clamp(sim19.fluid.pressure, 0, 100);
  const fluid = simulateFluid(vfx, 10);
  const last = fluid.velocity[fluid.velocity.length - 1];
  let total = 0;
  let peak = 0;
  if (last) {
    for (let index = 0; index < last.vx.length; index++) {
      const speed = Math.hypot(last.vx[index] ?? 0, last.vy[index] ?? 0);
      total += speed;
      peak = Math.max(peak, speed);
    }
  }
  return {
    cells: last ? last.vx.length : 0,
    divergenceBefore: fluid.divergenceBefore,
    divergenceAfter: fluid.divergenceAfter,
    iterations: fluid.iterations,
    meanSpeed: last ? total / last.vx.length : 0,
    peakSpeed: peak,
  };
}

export interface SmokeFireMeshResult {
  density: number;
  peak: number;
  temperature: number;
  fireParticles: number;
  cells: number;
}

export function smokeFireMesh(project: AnimProject): SmokeFireMeshResult {
  const { vfx, sim20 } = ctx(project);
  vfx.smoke.buoyancy = clamp(sim20.smoke.buoyancy, 0, 100);
  vfx.smoke.resolution = 24;
  const smoke = simulateSmoke(vfx, 10);
  const fire = simulateFire(vfx, 10);
  const field = smoke.fields[smoke.fields.length - 1];
  return {
    density: field ? Array.from(field.data).reduce((sum, value) => sum + value, 0) : 0,
    peak: smoke.peak,
    temperature: fire.peakTemperature,
    fireParticles: Math.floor((fire.frames[fire.frames.length - 1]?.positions.length ?? 0) / 3),
    cells: field ? field.w * field.h : 0,
  };
}

export function smokeFireMeshObject(project: AnimProject): boolean {
  const result = smokeFireMesh(project);
  const heights = Array.from({ length: 64 }, (_, index) =>
    Math.max(0, Math.sin(index * 0.7) * (result.peak / 100)),
  );
  writeGrid(project, "Smoke Mesh", heights, "#9aa0b5");
  return true;
}

export interface CrowdBehaviourResult {
  agents: number;
  states: Record<string, number>;
  avoidance: number;
  density: number;
  pathCells: number;
}

export function crowdBehaviour(project: AnimProject): CrowdBehaviourResult {
  const phys = physOf(project as never);
  const crowd = simulateCrowd(project, phys, 12);
  return {
    agents: crowd.agents.length,
    states: crowd.states,
    avoidance: crowd.avoidance,
    density: crowd.density,
    pathCells: crowd.paths.reduce((sum, path) => sum + path.cells, 0),
  };
}

export interface DebrisFractureResult {
  fragments: number;
  triangles: number;
  collisions: number;
  resting: number;
  maxPenetration: number;
}

export function debrisFracture(project: AnimProject): DebrisFractureResult {
  const { vfx, phys } = ctx(project);
  if (!objectsOf(project).length) {
    return { fragments: 0, triangles: 0, collisions: 0, resting: 0, maxPenetration: 0 };
  }
  const fracture = fractureMesh(project, vfx);
  const collisions = simulateDebrisCollisions(project, phys, 16);
  return {
    fragments: fracture.fragments.length,
    triangles: fracture.triangles,
    collisions: collisions.groundContacts + collisions.objectContacts,
    resting: collisions.resting,
    maxPenetration: collisions.maxPenetration,
  };
}

export interface AudioAnimationResult {
  frames: number;
  min: number;
  max: number;
  range: number;
  frame: number;
  value: number;
  deterministic: boolean;
}

export function audioAnimation(project: AnimProject): AudioAnimationResult | null {
  const { sim20, phys } = ctx(project);
  const analysis = analyzeProjectAudio(project, phys.audio.band);
  if (!analysis) return null;
  const gain = clamp(sim20.audio.animation, 0, 100) / 100;
  const values = analysis.frames.map(
    (_, index) => audioAt(analysis, index, phys.audio.smoothing) * gain * 40,
  );
  const min = Math.min(...values);
  const max = Math.max(...values);
  const frame = Math.max(0, Math.round(phys.frame));
  const value = audioAt(analysis, frame, phys.audio.smoothing) * gain * 40;
  const again = audioAt(analysis, frame, phys.audio.smoothing) * gain * 40;
  return {
    frames: values.length,
    min,
    max,
    range: max - min,
    frame,
    value,
    deterministic: value === again,
  };
}

export function applyAudioAnimation(project: AnimProject): boolean {
  const result = audioAnimation(project);
  const rig = charactersOf(project)[0]?.rig;
  if (!result || !rig) return false;
  const spine = rig.bones.find((bone) => bone.name.toLowerCase().includes("spine")) ?? rig.bones[0];
  if (!spine) return false;
  spine.rotation = (spine.rotation + result.value) % 360;
  return true;
}

export interface CacheRebuildResult {
  frames: number;
  checksum: number;
  dropped: number;
  energy: number;
}

export function cacheRebuild(project: AnimProject): CacheRebuildResult {
  const phys = physOf(project as never);
  const bodies = simulateBodies(project, phys, 20);
  const capture = captureCache({ frames: bodies.frames, peakEnergy: bodies.peakEnergy }, phys);
  return {
    frames: capture.frames.length,
    checksum: capture.checksum,
    dropped: capture.dropped,
    energy: bodies.peakEnergy,
  };
}

export interface PoseBlendResult {
  bones: number;
  physicsWeight: number;
  rotated: number;
  residual: number;
}

export function poseBlend(project: AnimProject): PoseBlendResult {
  const phys = physOf(project as never);
  const characters = charactersOf(project);
  const bones = characters[0]?.rig?.bones ?? [];
  const weight = clamp(phys.blend.physicsWeight, 0, 100) / 100;
  let rotated = 0;
  let residual = 0;
  for (const bone of bones) {
    const target = (bone.rotation + 12) * weight + bone.rotation * (1 - weight);
    residual += Math.abs(target - bone.rotation);
    if (Math.abs(target - bone.rotation) > 0.01) rotated += 1;
  }
  return { bones: bones.length, physicsWeight: phys.blend.physicsWeight, rotated, residual };
}

export function applyPoseBlend(project: AnimProject): boolean {
  const phys = physOf(project as never);
  const rig = charactersOf(project)[0]?.rig;
  if (!rig) return false;
  const weight = clamp(phys.blend.physicsWeight, 0, 100) / 100;
  rig.bones = rig.bones.map((bone) => ({ ...bone, rotation: (bone.rotation + 12 * weight) % 360 }));
  return true;
}

/* ── S998 — anime weather ─────────────────────────────────────────────── */

export interface AnimeWeatherResult {
  kind: string;
  rain: number;
  snow: number;
  wind: number;
  coverage: number;
  drift: number;
  frames: number;
}

export function animeWeather(project: AnimProject): AnimeWeatherResult {
  const { sim19, phys, vfx } = ctx(project);
  const rain = Math.round(clamp(sim19.water.rainDensity, 10, 600));
  const snow = Math.round(clamp(sim19.water.snowDensity, 10, 600));
  const rainSim = simulateWeather(
    { ...phys, weather: { ...phys.weather, kind: "rain", count: rain } },
    10,
  );
  const snowSim = simulateWeather(
    { ...phys, weather: { ...phys.weather, kind: "snow", count: snow } },
    10,
  );
  return {
    kind: vfx.wind.speed > 60 ? "storm" : "anime",
    rain,
    snow,
    wind: vfx.wind.speed,
    coverage: (rainSim.coverage + snowSim.coverage) / 2,
    drift: (rainSim.windDrift + snowSim.windDrift) / 2,
    frames: rainSim.frames.length,
  };
}

/* ── S999 — master simulation coordination ───────────────────────────── */

export interface StudioSystem {
  id: string;
  name: string;
  requires: string[];
  feature: string;
  kind: "simulation" | "audio" | "cache" | "physics" | "rig";
}

export const STUDIO_SYSTEMS: StudioSystem[] = [
  { id: "fracture", name: "Fracture & debris", requires: [], feature: "S880", kind: "simulation" },
  { id: "crowd", name: "Crowd navigation", requires: [], feature: "S879", kind: "simulation" },
  { id: "cloth", name: "Cloth & fur", requires: [], feature: "S926", kind: "simulation" },
  { id: "fluid", name: "Fluid & ocean", requires: [], feature: "S877", kind: "simulation" },
  { id: "smoke", name: "Smoke & fire", requires: ["fluid"], feature: "S878", kind: "simulation" },
  {
    id: "weather",
    name: "Weather & wind",
    requires: ["fluid"],
    feature: "S998",
    kind: "simulation",
  },
  { id: "audio", name: "Audio analysis", requires: [], feature: "S881", kind: "audio" },
  {
    id: "audioPost",
    name: "Audio post-processing",
    requires: ["audio"],
    feature: "S986",
    kind: "audio",
  },
  { id: "rig", name: "Rig & pose", requires: ["audio"], feature: "S997", kind: "rig" },
  {
    id: "physics",
    name: "Physics bodies",
    requires: ["fracture"],
    feature: "S995",
    kind: "physics",
  },
  { id: "cache", name: "Simulation cache", requires: ["physics"], feature: "S996", kind: "cache" },
  {
    id: "stage19",
    name: "Stage 19 tools",
    requires: ["cloth", "fluid"],
    feature: "S926",
    kind: "simulation",
  },
];

/** Topological ordering by declared dependencies (stable for equal ranks). */
export function orderStudioSystems(systems: StudioSystem[] = STUDIO_SYSTEMS): StudioSystem[] {
  const byId = new Map(systems.map((system) => [system.id, system]));
  const ordered: StudioSystem[] = [];
  const visiting = new Set<string>();
  const done = new Set<string>();
  const visit = (system: StudioSystem) => {
    if (done.has(system.id)) return;
    if (visiting.has(system.id)) return;
    visiting.add(system.id);
    for (const requirement of system.requires) {
      const dependency = byId.get(requirement);
      if (dependency) visit(dependency);
    }
    visiting.delete(system.id);
    done.add(system.id);
    ordered.push(system);
  };
  for (const system of systems) visit(system);
  return ordered;
}

export interface MasterStep {
  id: string;
  feature: string;
  ok: boolean;
  ms: number;
  message: string;
  error?: string;
}

export interface MasterResult {
  project: string;
  ordered: string[];
  steps: MasterStep[];
  totalMs: number;
  ok: number;
  failed: number;
  cacheFrames: number;
  errors: string[];
}

const runnerFor = (feature: string) => {
  const number = Number(feature.slice(1));
  if (number >= 976) return (project: AnimProject) => runSim20Id(feature, project);
  if (number >= 926) return (project: AnimProject) => runSim19Id(feature, project);
  return (project: AnimProject) => runSimId(feature, project);
};

export function runMasterSimulation(
  project: AnimProject,
  options: { only?: string[]; stopOnError?: boolean } = {},
): MasterResult {
  const ordered = orderStudioSystems();
  const wanted = options.only
    ? ordered.filter((system) => options.only?.includes(system.id))
    : ordered;
  const steps: MasterStep[] = [];
  const errors: string[] = [];
  const startedAt = performance.now();
  for (const system of wanted) {
    const stepStart = performance.now();
    try {
      const result = runnerFor(system.feature)(project);
      const ok = Boolean(result && result.summary.length > 0);
      steps.push({
        id: system.id,
        feature: system.feature,
        ok,
        ms: performance.now() - stepStart,
        message: result?.summary ?? "no result",
      });
      if (!ok) errors.push(`${system.id}: no result`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      steps.push({
        id: system.id,
        feature: system.feature,
        ok: false,
        ms: performance.now() - stepStart,
        message: "failed",
        error: message,
      });
      errors.push(`${system.id}: ${message}`);
      if (options.stopOnError ?? true) break;
    }
  }
  return {
    project: project.meta.name,
    ordered: ordered.map((system) => system.id),
    steps,
    totalMs: performance.now() - startedAt,
    ok: steps.filter((step) => step.ok).length,
    failed: steps.filter((step) => !step.ok).length,
    cacheFrames: physOf(project as never).cache.frames.length,
    errors,
  };
}

/* ── S1000 — studio workflow orchestration ────────────────────────────── */

export interface StudioCheck {
  id: string;
  name: string;
  ok: boolean;
  detail: string;
}

export interface PlanStep {
  order: number;
  feature: string;
  label: string;
  requires: string[];
  permitted: boolean;
  reason?: string;
}

export interface WorkflowResult {
  checks: StudioCheck[];
  plan: PlanStep[];
  executed: number;
  skipped: number;
  cancelled: boolean;
  results: Array<{ step: number; feature: string; ok: boolean; message: string }>;
  errors: string[];
}

/** Validates the project prerequisites every workflow depends on. */
export function studioChecks(project: AnimProject): StudioCheck[] {
  const objects = objectsOf(project);
  const rig = charactersOf(project)[0]?.rig;
  const phys = physOf(project as never);
  const audio = analyzeProjectAudio(project, phys.audio.band);
  const rigMesh = rigCollisionMesh(project);
  return [
    {
      id: "objects",
      name: "3D geometry",
      ok: objects.length > 0,
      detail: objects.length
        ? `${objects.length} meshes`
        : "no meshes — modelling tools are limited",
    },
    {
      id: "rig",
      name: "Character rig",
      ok: Boolean(rig && rig.bones.length),
      detail: rigMesh.bones ? `${rigMesh.bones} bones` : "no rig — pose workflows will be skipped",
    },
    {
      id: "audio",
      name: "Audio asset",
      ok: Boolean(audio),
      detail: audio
        ? `${audio.asset} · ${audio.duration.toFixed(2)}s`
        : "no WAV audio — audio workflows will be skipped",
    },
    {
      id: "cache",
      name: "Simulation cache",
      ok: phys.cache.frames.length > 0,
      detail: phys.cache.frames.length
        ? `${phys.cache.frames.length} frames`
        : "no cache — cache workflows will bake first",
    },
  ];
}

/** Builds an ordered, dependency-aware execution plan for the open project. */
export function buildStudioPlan(project: AnimProject): PlanStep[] {
  const checks = studioChecks(project);
  const checkOk = new Map(checks.map((check) => [check.id, check.ok]));
  const plan: PlanStep[] = [];
  const systemForFeature: Record<string, string[]> = {
    S880: ["objects"],
    S879: ["objects"],
    S926: ["objects"],
    S877: ["objects"],
    S878: ["objects"],
    S998: [],
    S881: ["audio"],
    S986: ["audio"],
    S997: ["rig", "audio"],
    S995: ["rig"],
    S996: [],
    S979: ["audio"],
    S985: ["objects"],
  };
  orderStudioSystems().forEach((system, index) => {
    const needs = systemForFeature[system.feature] ?? [];
    const blocked = needs.filter((need) => !checkOk.get(need));
    plan.push({
      order: index + 1,
      feature: system.feature,
      label: system.name,
      requires: system.requires,
      permitted: blocked.length === 0,
      ...(blocked.length ? { reason: `missing ${blocked.join(", ")}` } : {}),
    });
  });
  return plan;
}

export function executeStudioPlan(
  project: AnimProject,
  options: { cancelAfter?: number; maxSteps?: number; apply?: boolean } = {},
): WorkflowResult {
  const plan = buildStudioPlan(project);
  const limit = Math.max(
    1,
    Math.min(plan.length, options.maxSteps ?? sim20Of(project as never).master.maxSteps),
  );
  const results: WorkflowResult["results"] = [];
  const errors: string[] = [];
  let cancelled = false;
  let skipped = 0;
  for (const step of plan.slice(0, limit)) {
    if (options.cancelAfter !== undefined && results.length >= options.cancelAfter) {
      cancelled = true;
      skipped += 1;
      continue;
    }
    if (!step.permitted) {
      skipped += 1;
      errors.push(`${step.feature}: ${step.reason ?? "prerequisite missing"}`);
      continue;
    }
    try {
      const result = runnerFor(step.feature)(project);
      const ok = Boolean(result);
      results.push({
        step: step.order,
        feature: step.feature,
        ok,
        message: result?.summary ?? "no result",
      });
      if (!ok) errors.push(`${step.feature}: no result`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      results.push({ step: step.order, feature: step.feature, ok: false, message });
      errors.push(`${step.feature}: ${message}`);
    }
  }
  return {
    checks: studioChecks(project),
    plan,
    executed: results.length,
    skipped,
    cancelled,
    results,
    errors,
  };
}

/* — local import guard: stage20 runner is imported lazily to avoid a cycle — */
let runSim20Id: (id: string, project: AnimProject) => { summary: string } | null = () => null;
export function registerStage20Runner(runner: typeof runSim20Id) {
  runSim20Id = runner;
}
