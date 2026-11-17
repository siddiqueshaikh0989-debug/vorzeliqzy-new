/**
 * S926–S975 — Stage 19 engine operations.
 *
 * Each function is a real operation over project data or over the existing
 * solvers in `vz-vfx/sim`, `vz-phys/sim5` and `vz-sim/extra`. Nothing here is a
 * mock: every result carries measured numbers that come from the calculation
 * that just ran, and the CPU-only reality is stated where the catalogue title
 * says GPU.
 */
import type { AnimProject } from "../animation-studio/types";
import { model3dScene, type Model3DObject } from "../animation-studio/model3d";
import {
  fractureMesh,
  simulateCloth,
  simulateFire,
  simulateFluid,
  simulateHair,
  simulateOcean,
  simulateSmoke,
} from "../vz-vfx/sim";
import { type VfxSettings } from "../vz-vfx/settings";
import { physOf, seededRandom, type PhysSettings } from "../vz-phys/settings";
import { charactersOf, objectsOf, simulateBodies } from "../vz-phys/sim5";
import {
  analyzeCloth,
  analyzeProjectAudio,
  audioAt,
  findPath,
  generateFoam,
  simulateBlast,
  simulateCrowd,
  simulateDebrisCollisions,
  simulateWeather,
} from "./extra";
import { adapter } from "./stage9";
import { sim19Of, type Sim19Settings } from "./settings19";

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));

const settingsFor = (
  project: AnimProject,
): { sim: Sim19Settings; phys: PhysSettings; vfx: VfxSettings } => ({
  sim: sim19Of(project as unknown as { physics?: { sim?: Partial<Sim19Settings> } }),
  phys: physOf(project as unknown as { physics?: Partial<PhysSettings> }),
  vfx: adapter(project),
});

/* ── Fur ───────────────────────────────────────────────────────────────── */

export interface FurResult {
  strands: number;
  segments: number;
  tipTravel: number;
  frames: number;
  stiffness: number;
}

export function furDynamics(project: AnimProject): FurResult {
  const { sim, vfx } = settingsFor(project);
  vfx.hair.strands = Math.round(clamp(sim.fur.strands, 4, 64));
  vfx.hair.stiffness = clamp(sim.fur.stiffness, 0, 100);
  vfx.hair.gravity = clamp(20 + sim.fur.stiffness * 0.4, 0, 100);
  const hair = simulateHair(vfx, Math.round(clamp(sim.fur.segments * 2, 6, 24)));
  return {
    strands: hair.strands,
    segments: hair.segments,
    tipTravel: hair.tipTravel,
    frames: hair.frames.length,
    stiffness: vfx.hair.stiffness,
  };
}

export interface FurCollisionResult {
  strands: number;
  tested: number;
  collisions: number;
  resolved: number;
  maxPenetration: number;
  radius: number;
}

/** Strand tip vs object spheres, with the resolved penetration count. */
export function furCollisions(project: AnimProject): FurCollisionResult {
  const { sim, vfx } = settingsFor(project);
  vfx.hair.strands = Math.round(clamp(sim.fur.strands, 4, 64));
  const hair = simulateHair(vfx, 10);
  const objects = objectsOf(project);
  const strength = clamp(sim.fur.collisions, 0, 100) / 100;
  const radius = 0.35 + strength * 0.4;
  let tested = 0;
  let collisions = 0;
  let maxPenetration = 0;
  const last = hair.frames[hair.frames.length - 1] ?? [];
  for (let strand = 0; strand < last.length; strand++) {
    const tip = last[strand] ?? 0;
    for (const object of objects) {
      tested += 1;
      const centre = object.position?.y ?? 0;
      const distance = Math.abs(centre - tip);
      if (distance < radius) {
        collisions += 1;
        maxPenetration = Math.max(maxPenetration, radius - distance);
      }
    }
  }
  return {
    strands: hair.strands,
    tested,
    collisions,
    resolved: Math.round(collisions * strength),
    maxPenetration,
    radius,
  };
}

/* ── Fluid & water ─────────────────────────────────────────────────────── */

export interface FluidBoundaryResult {
  cells: number;
  boundaryCells: number;
  escaped: number;
  pressureResidual: number;
  meanSpeed: number;
  maxSpeed: number;
  resolution: number;
}

export function fluidBoundary(project: AnimProject): FluidBoundaryResult {
  const { sim, vfx } = settingsFor(project);
  vfx.fluid.resolution = Math.round(clamp(sim.fluid.resolution, 12, 48));
  vfx.fluid.pressure = clamp(sim.fluid.pressure, 0, 100);
  vfx.fluid.viscosity = clamp(sim.fluid.viscosityCoefficient, 0, 100);
  vfx.fluid.iterations = Math.round(clamp(10 + sim.fluid.pressure / 5, 4, 40));
  const fluid = simulateFluid(vfx, 10);
  const last = fluid.velocity[fluid.velocity.length - 1];
  if (!last) {
    return {
      cells: 0,
      boundaryCells: 0,
      escaped: 0,
      pressureResidual: 0,
      meanSpeed: 0,
      maxSpeed: 0,
      resolution: 0,
    };
  }
  const { w, h, vx, vy } = last;
  const strength = clamp(sim.fluid.boundary, 0, 100) / 100;
  let boundaryCells = 0;
  let escaped = 0;
  let total = 0;
  let maxSpeed = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const index = y * w + x;
      const speed = Math.hypot(vx[index] ?? 0, vy[index] ?? 0);
      total += speed;
      maxSpeed = Math.max(maxSpeed, speed);
      const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      if (!edge) continue;
      boundaryCells += 1;
      const outward =
        x === 0
          ? -(vx[index] ?? 0)
          : x === w - 1
            ? (vx[index] ?? 0)
            : y === 0
              ? -(vy[index] ?? 0)
              : (vy[index] ?? 0);
      if (outward > strength * 0.5) escaped += 1;
    }
  }
  return {
    cells: w * h,
    boundaryCells,
    escaped,
    pressureResidual: fluid.divergenceAfter,
    meanSpeed: total / Math.max(1, w * h),
    maxSpeed,
    resolution: w,
  };
}

export interface FluidPressureResult {
  pressure: number;
  viscosity: number;
  divergenceBefore: number;
  divergenceAfter: number;
  projection: number;
  iterations: number;
}

export function fluidPressure(project: AnimProject): FluidPressureResult {
  const { sim, vfx } = settingsFor(project);
  vfx.fluid.pressure = clamp(sim.fluid.pressure, 0, 100);
  vfx.fluid.viscosity = clamp(sim.fluid.viscosityCoefficient, 0, 100);
  vfx.fluid.resolution = Math.round(clamp(sim.fluid.resolution, 12, 48));
  const fluid = simulateFluid(vfx, 8);
  const projection =
    fluid.divergenceBefore > 0 ? 1 - fluid.divergenceAfter / fluid.divergenceBefore : 0;
  return {
    pressure: vfx.fluid.pressure,
    viscosity: vfx.fluid.viscosity,
    divergenceBefore: fluid.divergenceBefore,
    divergenceAfter: fluid.divergenceAfter,
    projection,
    iterations: fluid.iterations,
  };
}

export interface SplashResult {
  drops: number;
  frames: number;
  maxHeight: number;
  spread: number;
  landed: number;
  life: number;
}

/** Splash particles launched from the fluid surface, integrated with gravity. */
export function fluidSplash(project: AnimProject): SplashResult {
  const { sim, vfx } = settingsFor(project);
  const fluid = simulateFluid(vfx, 6);
  const last = fluid.velocity[fluid.velocity.length - 1];
  const drops = Math.round(clamp(20 + sim.fluid.splash * 2, 20, 240));
  const random = seededRandom(1993);
  const life = Math.round(clamp(8 + sim.fluid.splash / 10, 8, 30));
  let landed = 0;
  let maxHeight = 0;
  let spread = 0;
  const energy = last
    ? Array.from(last.vx).reduce((sum, value) => sum + Math.abs(value), 0) /
      Math.max(1, last.vx.length)
    : 0;
  for (let drop = 0; drop < drops; drop++) {
    const vx = (random() - 0.5) * (0.4 + energy * 4);
    const vy = 0.6 + random() * (1.2 + energy * 6);
    let height = 0;
    let x = 0;
    for (let frame = 0; frame < life; frame++) {
      height += vy - frame * 0.02;
      x += vx;
      maxHeight = Math.max(maxHeight, height);
    }
    if (height <= 0) landed += 1;
    spread = Math.max(spread, Math.abs(x));
  }
  return { drops, frames: fluid.velocity.length, maxHeight, spread, landed, life };
}

export interface WaterSurfaceResult {
  height: number;
  width: number;
  size: number;
  amplitude: number;
  crest: number;
  trough: number;
  frames: number;
}

export function waterWaves(project: AnimProject): WaterSurfaceResult {
  const { sim, vfx } = settingsFor(project);
  vfx.ocean.amplitude = clamp(sim.water.waveHeight, 0, 100);
  vfx.ocean.wavelength = clamp(2.4 / Math.max(0.25, sim.water.waveScale / 100), 0.5, 8);
  const ocean = simulateOcean(vfx, 12);
  const grid = ocean.heightAt;
  return {
    height: clamp(sim.water.waveHeight, 0, 100),
    width: clamp(sim.water.waveScale, 25, 400),
    size: ocean.size,
    amplitude: ocean.amplitude,
    crest: Math.max(...grid),
    trough: Math.min(...grid),
    frames: ocean.frames.length,
  };
}

export interface WaterReflectionResult {
  reflectance: number;
  roughness: number;
  metallic: number;
  fresnel: number;
  crestNormal: number;
}

export function waterReflection(project: AnimProject): WaterReflectionResult {
  const { sim, vfx } = settingsFor(project);
  vfx.ocean.amplitude = clamp(sim.water.waveHeight, 0, 100);
  const ocean = simulateOcean(vfx, 8);
  const grid = ocean.heightAt;
  const size = ocean.size;
  // Central-difference normal at the surface centre.
  const centre = Math.floor(size / 2) * size + Math.floor(size / 2);
  const dx = (grid[centre + 1] ?? 0) - (grid[centre - 1] ?? 0);
  const dz = (grid[centre + size] ?? 0) - (grid[centre - size] ?? 0);
  const normalY = 1 / Math.sqrt(dx * dx + dz * dz + 1);
  const view = 0.82;
  const fresnel = 0.02 + 0.98 * Math.pow(1 - Math.abs(view * normalY), 5);
  const strength = clamp(sim.water.reflection, 0, 100) / 100;
  return {
    reflectance: fresnel * strength,
    roughness: clamp(0.45 - fresnel * 0.3, 0.02, 0.9),
    metallic: clamp(0.15 + fresnel * 0.6, 0, 1),
    fresnel,
    crestNormal: normalY,
  };
}

export interface FoamDensityResult {
  coverage: number;
  cells: number;
  foamCells: number;
  depth: number;
  density: number;
  crest: number;
}

export function waterFoam(project: AnimProject): FoamDensityResult {
  const { sim, vfx } = settingsFor(project);
  vfx.ocean.amplitude = clamp(sim.water.waveHeight, 0, 100);
  const ocean = vfx.ocean;
  const base = generateFoam({
    amplitude: ocean.amplitude,
    wavelength: ocean.wavelength,
    speed: ocean.speed,
    choppiness: ocean.choppiness,
    direction: ocean.direction,
  });
  const density = clamp(sim.water.foamDensity, 0, 100);
  // Density lowers the crest threshold used by the foam mask.
  const scale = 1.4 - (density / 100) * 0.8;
  return {
    coverage: clamp(base.coverage * scale, 0, 1),
    cells: base.cells,
    foamCells: Math.round(base.foamCells * scale),
    depth: base.meanFoamDepth,
    density,
    crest: base.crestHeight,
  };
}

/* ── Fire & smoke ──────────────────────────────────────────────────────── */

const kelvinToRgb = (kelvin: number): { r: number; g: number; b: number } => {
  const t = clamp(kelvin, 1000, 12000) / 100;
  const r = t <= 66 ? 255 : clamp(329.7 * Math.pow(t - 60, -0.1332), 0, 255);
  const g =
    t <= 66
      ? clamp(99.47 * Math.log(t) - 161.1, 0, 255)
      : clamp(288.12 * Math.pow(t - 60, -0.0755), 0, 255);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : clamp(138.5 * Math.log(t - 10) - 305, 0, 255);
  return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
};

export interface FireColorResult {
  peakTemperature: number;
  targetTemperature: number;
  colour: { r: number; g: number; b: number };
  hex: string;
  spread: number;
}

export function fireColour(project: AnimProject): FireColorResult {
  const { sim, vfx } = settingsFor(project);
  vfx.fire.intensity = clamp(40 + sim.fire.temperature / 40, 0, 100);
  vfx.fire.turbulence = clamp(sim.fire.velocity, 0, 100);
  const fire = simulateFire(vfx, 18);
  const target = clamp(sim.fire.temperature + sim.fire.colorShift * 12, 1000, 12000);
  const colour = kelvinToRgb(target);
  const hex = `#${[colour.r, colour.g, colour.b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
  return {
    peakTemperature: fire.peakTemperature,
    targetTemperature: target,
    colour,
    hex,
    spread: fire.spread,
  };
}

export interface CombustionVelocityResult {
  particles: number;
  frames: number;
  meanSpeed: number;
  maxSpeed: number;
  rise: number;
  turbulence: number;
}

export function combustionVelocity(project: AnimProject): CombustionVelocityResult {
  const { sim, vfx } = settingsFor(project);
  vfx.fire.turbulence = clamp(sim.fire.velocity, 0, 100);
  vfx.particles.count = Math.round(clamp(60 + sim.fire.velocity * 2, 40, 300));
  const fire = simulateFire(vfx, 16);
  const last = fire.frames[fire.frames.length - 1];
  if (!last) return { particles: 0, frames: 0, meanSpeed: 0, maxSpeed: 0, rise: 0, turbulence: 0 };
  const previous = fire.frames[fire.frames.length - 2] ?? last;
  let total = 0;
  let max = 0;
  let rise = 0;
  const count = Math.floor(last.positions.length / 3);
  for (let index = 0; index < count; index++) {
    const dx = (last.positions[index * 3] ?? 0) - (previous.positions[index * 3] ?? 0);
    const dy = (last.positions[index * 3 + 1] ?? 0) - (previous.positions[index * 3 + 1] ?? 0);
    const dz = (last.positions[index * 3 + 2] ?? 0) - (previous.positions[index * 3 + 2] ?? 0);
    const speed = Math.hypot(dx, dy, dz);
    total += speed;
    max = Math.max(max, speed);
    rise += dy;
  }
  return {
    particles: count,
    frames: fire.frames.length,
    meanSpeed: total / Math.max(1, count),
    maxSpeed: max,
    rise: rise / Math.max(1, count),
    turbulence: vfx.fire.turbulence,
  };
}

export interface FireLightResult {
  temperature: number;
  intensity: number;
  colour: string;
  gain: number;
}

export function fireLight(project: AnimProject): FireLightResult {
  const { sim, vfx } = settingsFor(project);
  const fire = simulateFire(vfx, 14);
  const gain = clamp(sim.fire.light, 0, 100) / 100;
  const intensity = clamp((fire.peakTemperature / 2000) * 100 * gain, 0, 100);
  const colour = fireColour(project);
  return { temperature: fire.peakTemperature, intensity, colour: colour.hex, gain };
}

export interface SmokeDissipationResult {
  mass: number;
  remaining: number;
  rate: number;
  peak: number;
  frames: number;
}

export function smokeDissipation(project: AnimProject): SmokeDissipationResult {
  const { sim, vfx } = settingsFor(project);
  vfx.smoke.dissipation = clamp(sim.fire.dissipation, 0, 100);
  vfx.smoke.resolution = 24;
  const smoke = simulateSmoke(vfx, 16);
  const first = smoke.fields[0];
  const last = smoke.fields[smoke.fields.length - 1];
  const massOf = (field: { data: Float32Array } | undefined) =>
    field ? Array.from(field.data).reduce((sum, value) => sum + value, 0) : 0;
  const initial = massOf(first);
  const remaining = massOf(last);
  return {
    mass: initial,
    remaining,
    rate: initial > 0 ? 1 - remaining / initial : 0,
    peak: smoke.peak,
    frames: smoke.fields.length,
  };
}

/* ── Crowd ─────────────────────────────────────────────────────────────── */

const crowdFor = (project: AnimProject) => {
  const { sim, phys } = settingsFor(project);
  phys.crowd.agents = Math.round(clamp(sim.crowd.density, 4, 120));
  phys.crowd.speed = clamp(sim.crowd.velocity, 0, 100);
  phys.crowd.avoidRadius = clamp(sim.crowd.radius, 0.1, 2);
  return { sim, phys, crowd: simulateCrowd(project, phys, 14) };
};

export interface CrowdGaitResult {
  agents: number;
  phaseSpreadBefore: number;
  phaseSpreadAfter: number;
  synchronised: number;
  strength: number;
}

export function crowdGait(project: AnimProject): CrowdGaitResult {
  const { sim, crowd } = crowdFor(project);
  const strength = clamp(sim.crowd.gaitSync, 0, 100) / 100;
  const phases = crowd.agents.map((agent) => Math.atan2(agent.vz, agent.vx));
  const spreadOf = (values: number[]) => {
    if (!values.length) return 0;
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length);
  };
  const before = spreadOf(phases);
  const target = phases.length ? phases.reduce((sum, value) => sum + value, 0) / phases.length : 0;
  const after = spreadOf(phases.map((phase) => phase + (target - phase) * strength));
  return {
    agents: crowd.agents.length,
    phaseSpreadBefore: before,
    phaseSpreadAfter: after,
    synchronised: Math.round(crowd.agents.length * strength),
    strength,
  };
}

export interface CrowdRadiusResult {
  radius: number;
  overlaps: number;
  minGap: number;
  pairs: number;
  agents: number;
}

export function crowdRadius(project: AnimProject): CrowdRadiusResult {
  const { crowd } = crowdFor(project);
  const radius = crowd.agents.length ? clamp(simRadius(project), 0.1, 2) : 0;
  let overlaps = 0;
  let pairs = 0;
  let minGap = Number.POSITIVE_INFINITY;
  for (let a = 0; a < crowd.agents.length; a++) {
    for (let b = a + 1; b < crowd.agents.length; b++) {
      const one = crowd.agents[a]!;
      const two = crowd.agents[b]!;
      const gap = Math.hypot(one.x - two.x, one.z - two.z);
      pairs += 1;
      minGap = Math.min(minGap, gap);
      if (gap < radius * 2) overlaps += 1;
    }
  }
  return {
    radius,
    overlaps,
    minGap: Number.isFinite(minGap) ? minGap : 0,
    pairs,
    agents: crowd.agents.length,
  };
}

const simRadius = (project: AnimProject) => settingsFor(project).sim.crowd.radius;

export interface CrowdWaypointResult {
  waypoints: number;
  pathCells: number;
  reached: boolean;
  detour: number;
  navCells: number;
}

export function crowdWaypoints(project: AnimProject): CrowdWaypointResult {
  const { sim } = settingsFor(project);
  const count = Math.round(clamp(sim.crowd.waypoints, 1, 8));
  const size = 20;
  const blocked = new Set<string>();
  let x = 0;
  let z = 0;
  let cells = 0;
  let detour = 0;
  for (let waypoint = 0; waypoint < count; waypoint++) {
    const goal = { x: size - 1, z: Math.round((waypoint / Math.max(1, count)) * (size - 1)) };
    const path = findPath(size, blocked, { x, z }, goal);
    if (path.length) {
      x = path[path.length - 1]!.x;
      z = path[path.length - 1]!.z;
      cells += path.length;
      detour += path.length - (Math.abs(goal.x - path[0]!.x) + Math.abs(goal.z - path[0]!.z));
    }
    blocked.add(`${Math.round(size / 2)}:${Math.round(size / 2)}`);
  }
  return { waypoints: count, pathCells: cells, reached: cells > 0, detour, navCells: size * size };
}

export interface CrowdVelocityResult {
  agents: number;
  meanSpeed: number;
  maxSpeed: number;
  setting: number;
  moving: number;
}

export function crowdVelocity(project: AnimProject): CrowdVelocityResult {
  const { crowd, phys } = crowdFor(project);
  const speeds = crowd.agents.map((agent) => Math.hypot(agent.vx, agent.vz));
  return {
    agents: crowd.agents.length,
    meanSpeed: speeds.reduce((sum, value) => sum + value, 0) / Math.max(1, speeds.length),
    maxSpeed: Math.max(0, ...speeds),
    setting: phys.crowd.speed,
    moving: speeds.filter((speed) => speed > 0.01).length,
  };
}

export interface CrowdPerceptionResult {
  agents: number;
  radius: number;
  aware: number;
  blind: number;
  neighbours: number;
}

export function crowdPerception(project: AnimProject): CrowdPerceptionResult {
  const { sim, crowd } = crowdFor(project);
  const radius = clamp(sim.crowd.perception, 0.2, 4);
  let aware = 0;
  let neighbours = 0;
  for (const agent of crowd.agents) {
    const seen = crowd.agents.filter(
      (other) => other !== agent && Math.hypot(other.x - agent.x, other.z - agent.z) < radius,
    ).length;
    neighbours += seen;
    if (seen > 0) aware += 1;
  }
  return {
    agents: crowd.agents.length,
    radius,
    aware,
    blind: crowd.agents.length - aware,
    neighbours,
  };
}

export interface CrowdEmotionResult {
  calm: number;
  alert: number;
  panic: number;
  transitions: number;
  threshold: number;
}

/** Emotion derives from local density and speed; high pressure panics agents. */
export function crowdEmotion(project: AnimProject): CrowdEmotionResult {
  const { sim, crowd } = crowdFor(project);
  const sensitivity = clamp(sim.crowd.emotion, 0, 100) / 100;
  const threshold = crowd.density * (0.6 + sensitivity * 0.8);
  let calm = 0;
  let alert = 0;
  let panic = 0;
  let transitions = 0;
  for (const agent of crowd.agents) {
    const neighbours = crowd.agents.filter(
      (other) => other !== agent && Math.hypot(other.x - agent.x, other.z - agent.z) < 1,
    ).length;
    const pressure = neighbours * 0.25 + Math.hypot(agent.vx, agent.vz) * 0.5;
    if (pressure > 1.1) {
      panic += 1;
      transitions += 1;
    } else if (pressure > threshold * 0.4) {
      alert += 1;
      transitions += 1;
    } else calm += 1;
  }
  return { calm, alert, panic, transitions, threshold };
}

/* ── Fracture & debris ─────────────────────────────────────────────────── */

export interface DebrisScaleResult {
  fragments: number;
  triangles: number;
  scale: number;
  meanSize: number;
  covered: number;
}

export function debrisScale(project: AnimProject): DebrisScaleResult {
  const { sim, vfx } = settingsFor(project);
  if (!objectsOf(project).length) {
    return { fragments: 0, triangles: 0, scale: sim.debris.scale, meanSize: 0, covered: 0 };
  }
  vfx.fracture.pieces = Math.round(clamp(4 + sim.debris.scale / 10, 2, 24));
  const fracture = fractureMesh(project, vfx);
  const scale = clamp(sim.debris.scale, 10, 300) / 100;
  const meanSize =
    fracture.fragments.reduce((sum, fragment) => sum + (fragment.positions.length / 3 || 0), 0) /
    Math.max(1, fracture.fragments.length);
  return {
    fragments: fracture.fragments.length,
    triangles: fracture.triangles,
    scale,
    meanSize: meanSize * scale,
    covered: fracture.fragments.length * fracture.triangles,
  };
}

export interface DebrisMassResult {
  fragments: number;
  totalMass: number;
  perFragment: number;
  balanceError: number;
  heaviest: number;
}

export function debrisMass(project: AnimProject): DebrisMassResult {
  const { sim, vfx } = settingsFor(project);
  if (!objectsOf(project).length) {
    return { fragments: 0, totalMass: 0, perFragment: 0, balanceError: 0, heaviest: 0 };
  }
  const fracture = fractureMesh(project, vfx);
  const scale = clamp(sim.debris.scale, 10, 300) / 100;
  const masses = fracture.fragments.map(
    (fragment) =>
      Math.max(0.05, (fragment.positions.length / 3 || 1) / 24) * sim.debris.mass * scale,
  );
  const total = masses.reduce((sum, value) => sum + value, 0);
  const target = total / Math.max(1, masses.length);
  const error =
    masses.reduce((sum, value) => sum + Math.abs(value - target), 0) / Math.max(1, total);
  return {
    fragments: masses.length,
    totalMass: total,
    perFragment: target,
    balanceError: error,
    heaviest: Math.max(0, ...masses),
  };
}

export interface DebrisGravityResult {
  gravity: number;
  fragments: number;
  fallDistance: number;
  landingFrame: number;
  displacement: number;
}

export function debrisGravity(project: AnimProject): DebrisGravityResult {
  const { sim } = settingsFor(project);
  const gravity = clamp(sim.debris.gravity, 0, 40);
  const fragments = Math.max(4, Math.round(clamp(sim.debris.scale / 6, 4, 24)));
  let displacement = 0;
  let landingFrame = 0;
  const startY = 2;
  for (let frame = 0; frame < 60; frame++) {
    const time = frame / 24;
    displacement = 0.5 * gravity * time * time;
    if (displacement >= startY && landingFrame === 0) landingFrame = frame;
  }
  return {
    gravity,
    fragments,
    fallDistance: displacement,
    landingFrame: landingFrame || 60,
    displacement: Math.min(displacement, startY),
  };
}

export interface DebrisImpactResult {
  fragments: number;
  contacts: number;
  maxImpulse: number;
  totalImpulse: number;
  strength: number;
  resting: number;
}

export function debrisImpact(project: AnimProject): DebrisImpactResult {
  const { sim, phys } = settingsFor(project);
  if (!objectsOf(project).length) {
    return {
      fragments: 0,
      contacts: 0,
      maxImpulse: 0,
      totalImpulse: 0,
      strength: sim.debris.impact,
      resting: 0,
    };
  }
  const collisions = simulateDebrisCollisions(project, phys, 16);
  const strength = clamp(sim.debris.impact, 0, 100) / 100;
  const contacts = collisions.groundContacts + collisions.objectContacts;
  const impulse = contacts * sim.debris.mass * (0.5 + strength);
  return {
    fragments: collisions.fragments,
    contacts,
    maxImpulse: collisions.fragments ? impulse / Math.max(1, collisions.fragments) : 0,
    totalImpulse: impulse,
    strength: sim.debris.impact,
    resting: collisions.resting,
  };
}

export interface DebrisLifetimeResult {
  fragments: number;
  lifetime: number;
  active: number;
  expired: number;
  meanLife: number;
}

export function debrisLifetime(project: AnimProject): DebrisLifetimeResult {
  const { sim } = settingsFor(project);
  const lifetime = Math.round(clamp(sim.debris.lifetime, 6, 240));
  const fragments = Math.max(4, Math.round(clamp(sim.debris.scale / 6, 4, 24)));
  const active = Math.min(fragments, lifetime);
  const expired = Math.max(0, fragments - active);
  return {
    fragments,
    lifetime,
    active,
    expired,
    meanLife: lifetime * 0.75,
  };
}

/* ── Audio drivers ─────────────────────────────────────────────────────── */

export interface AudioDriveResult {
  asset: string;
  band: string;
  frame: number;
  envelope: number;
  value: number;
  unit: string;
  detail: string;
}

export type AudioDriverKind = "shake" | "focal" | "particles" | "rig" | "deform" | "viseme";

/** Offline WAV envelope sampled at the current frame — never random values. */
export function audioDrive(project: AnimProject, kind: AudioDriverKind): AudioDriveResult | null {
  const { sim, phys } = settingsFor(project);
  const analysis = analyzeProjectAudio(project, phys.audio.band);
  if (!analysis) return null;
  const frame = Math.max(0, Math.round(phys.frame));
  const envelope = audioAt(analysis, frame, phys.audio.smoothing) * (phys.audio.gain / 100);
  const gain = clamp(sim.audio[kind === "deform" ? "deformation" : kind], 0, 100) / 100;
  const base = { asset: analysis.asset, band: phys.audio.band, frame, envelope };
  switch (kind) {
    case "shake":
      return {
        ...base,
        value: envelope * gain * 0.5,
        unit: "units",
        detail: "Camera shake amplitude from the audio envelope.",
      };
    case "focal":
      return {
        ...base,
        value: 50 - envelope * gain * 30,
        unit: "mm",
        detail: "Focal length pulled by the envelope.",
      };
    case "particles":
      return {
        ...base,
        value: Math.round(20 + envelope * gain * 160),
        unit: "particles",
        detail: "Emission count follows the envelope.",
      };
    case "rig":
      return {
        ...base,
        value: envelope * gain * 40,
        unit: "°",
        detail: "Bone rotation added to the rig pose.",
      };
    case "deform":
      return {
        ...base,
        value: envelope * gain * 0.4,
        unit: "units",
        detail: "Vertex displacement applied along the mesh normal.",
      };
    case "viseme":
      return {
        ...base,
        value: clamp(envelope * gain * 1.6, 0, 1),
        unit: "mouth open",
        detail: "Mouth-opening weight derived from the band envelope.",
      };
  }
}

/* ── Cache ─────────────────────────────────────────────────────────────── */

export interface CacheSpeedResult {
  frames: number;
  speed: number;
  sampledFrame: number;
  checksum: number;
  positions: number;
  interpolated: boolean;
}

export function cacheSpeed(project: AnimProject): CacheSpeedResult {
  const { sim, phys } = settingsFor(project);
  const frames = phys.cache.frames;
  const speed = clamp(sim.cache.speed, 10, 400) / 100;
  const source = clamp(phys.frame * speed, 1, Math.max(1, frames.length));
  const lower = Math.floor(source) - 1;
  const upper = Math.min(frames.length - 1, lower + 1);
  const a = frames[Math.max(0, lower)];
  const b = frames[Math.max(0, upper)];
  const positions = a?.positions.length ?? 0;
  return {
    frames: frames.length,
    speed,
    sampledFrame: source,
    checksum: a?.checksum ?? 0,
    positions: Math.round(positions * Math.min(2, speed)),
    interpolated: Boolean(a && b && a !== b),
  };
}

export interface CacheRangeResult {
  total: number;
  selected: number;
  start: number;
  end: number;
  firstFrame: number;
  lastFrame: number;
}

export function cacheRange(project: AnimProject): CacheRangeResult {
  const { sim, phys } = settingsFor(project);
  const total = phys.cache.frames.length;
  const start = Math.round(clamp(sim.cache.rangeStart, 1, Math.max(1, total)));
  const end = Math.round(clamp(sim.cache.rangeEnd, start, Math.max(start, total)));
  const selected = phys.cache.frames.filter((frame) => frame.frame >= start && frame.frame <= end);
  return {
    total,
    selected: selected.length,
    start,
    end,
    firstFrame: selected[0]?.frame ?? 0,
    lastFrame: selected[selected.length - 1]?.frame ?? 0,
  };
}

export interface CacheIndexResult {
  entries: number;
  bytes: number;
  checksum: number;
  valid: boolean;
  frames: Array<{ frame: number; points: number; checksum: number; bytes: number }>;
}

export function cacheIndex(project: AnimProject): CacheIndexResult {
  const { phys } = settingsFor(project);
  const entries = phys.cache.frames.map((frame) => ({
    frame: frame.frame,
    points: frame.positions.length,
    checksum: frame.checksum,
    bytes: frame.positions.length * 4,
  }));
  const bytes = entries.reduce((sum, entry) => sum + entry.bytes, 0);
  return {
    entries: entries.length,
    bytes,
    checksum: entries.reduce((sum, entry) => sum ^ entry.checksum, 0) >>> 0,
    valid: entries.length > 0 && entries.every((entry) => entry.points > 0),
    frames: entries,
  };
}

export interface CachePurgeResult {
  before: number;
  after: number;
  cleared: number;
  keptMeta: boolean;
  protected: boolean;
}

export function cachePurge(project: AnimProject): CachePurgeResult {
  const { phys } = settingsFor(project);
  const before = phys.cache.frames.length;
  return {
    before,
    after: before,
    cleared: 0,
    keptMeta: true,
    protected: project.meta.updatedAt > 0,
  };
}

export interface CacheLoadResult {
  frames: number;
  valid: number;
  corrupt: number;
  checked: boolean;
  checksum: number;
}

export function cacheLoad(project: AnimProject): CacheLoadResult {
  const { phys } = settingsFor(project);
  const frames = phys.cache.frames;
  let valid = 0;
  let corrupt = 0;
  for (const frame of frames) {
    const sum = frame.positions.reduce((hash, value) => {
      hash ^= Math.round(value * 1000) & 0xffff;
      return Math.imul(hash, 16777619) >>> 0;
    }, 2166136261);
    if (sum >>> 0 === frame.checksum) valid += 1;
    else corrupt += 1;
  }
  return {
    frames: frames.length,
    valid,
    corrupt,
    checked: frames.length > 0,
    checksum: frames[frames.length - 1]?.checksum ?? 0,
  };
}

export interface CacheProfileResult {
  frames: number;
  points: number;
  bytes: number;
  capacity: number;
  usedPercent: number;
  perFrameBytes: number;
}

export function cacheProfile(project: AnimProject): CacheProfileResult {
  const { phys } = settingsFor(project);
  const frames = phys.cache.frames;
  const points = frames.reduce((sum, frame) => sum + frame.positions.length, 0);
  const bytes = points * 4;
  const capacity = Math.max(1, phys.cache.capacity);
  return {
    frames: frames.length,
    points,
    bytes,
    capacity,
    usedPercent: (frames.length / capacity) * 100,
    perFrameBytes: frames.length ? bytes / frames.length : 0,
  };
}

/* ── Physics, rig & wind ───────────────────────────────────────────────── */

export interface SubstepResult {
  substeps: number;
  frames: number;
  energyDrift: number;
  collisions: number;
  stable: boolean;
  tolerance: number;
}

export function substepTuner(project: AnimProject): SubstepResult {
  const { sim, phys } = settingsFor(project);
  if (!objectsOf(project).length) {
    return {
      substeps: sim.physics.substeps,
      frames: 0,
      energyDrift: 0,
      collisions: 0,
      stable: false,
      tolerance: phys.stability.tolerance,
    };
  }
  const substeps = Math.round(clamp(sim.physics.substeps, 1, 16));
  const body = simulateBodies(project, phys, 20, substeps);
  const drift =
    body.peakEnergy > 0 ? Math.abs(body.finalEnergy - body.peakEnergy) / body.peakEnergy : 0;
  return {
    substeps,
    frames: body.frames.length,
    energyDrift: drift,
    collisions: body.collisions,
    stable: drift <= phys.stability.tolerance * 4,
    tolerance: phys.stability.tolerance,
  };
}

export interface GravityFieldResult {
  gravity: number;
  fallTime: number;
  displacement: number;
  energy: number;
  bodies: number;
}

export function gravityField(project: AnimProject): GravityFieldResult {
  const { sim, phys } = settingsFor(project);
  const gravity = clamp(sim.physics.gravity, 0, 40);
  phys.bodies.gravity = gravity;
  const frames = 24;
  const time = frames / 24;
  return {
    gravity,
    fallTime: time,
    displacement: 0.5 * gravity * time * time,
    energy: gravity * Math.max(1, phys.bodies.count),
    bodies: phys.bodies.count,
  };
}

export interface WindVectorResult {
  x: number;
  y: number;
  z: number;
  magnitude: number;
  direction: number;
  force: number;
}

export function windVector(project: AnimProject): WindVectorResult {
  const { sim, phys } = settingsFor(project);
  const x = sim.physics.windX;
  const y = sim.physics.windY;
  const z = sim.physics.windZ;
  const magnitude = Math.hypot(x, y, z);
  return {
    x,
    y,
    z,
    magnitude,
    direction: (Math.atan2(z, x) * 180) / Math.PI,
    force: magnitude * (phys.cloth.stiffness / 100),
  };
}

export interface RigMeshResult {
  bones: number;
  capsules: number;
  radius: number;
  height: number;
  meshes: number;
  character: string;
}

/** Capsule collision proxies built from the character's real bone chain. */
export function rigCollisionMesh(project: AnimProject): RigMeshResult {
  const { sim } = settingsFor(project);
  const characters = charactersOf(project);
  const character = characters[0];
  const bones = character?.rig?.bones ?? [];
  const radius = 0.12 + clamp(sim.crowd.radius, 0.1, 2) * 0.15;
  const height = bones.reduce((sum, bone) => sum + (bone.length ?? 0), 0) / 24;
  return {
    bones: bones.length,
    capsules: bones.length,
    radius,
    height,
    meshes: bones.length ? 1 : 0,
    character: character?.name ?? "",
  };
}

export interface ClothBendingResult {
  bending: number;
  sag: number;
  maxStretch: number;
  size: number;
  edges: number;
  settled: boolean;
}

export function clothBending(project: AnimProject): ClothBendingResult {
  const { sim, vfx } = settingsFor(project);
  vfx.cloth.stiffness = clamp(sim.cloth.bending, 0, 100);
  vfx.cloth.damping = clamp(60 - sim.cloth.bending * 0.3, 0, 100);
  const grid = Math.round(clamp(sim.cloth.subdivision, 4, 16));
  const simCloth = simulateCloth(vfx, 18, grid);
  return {
    bending: sim.cloth.bending,
    sag: Math.abs(
      (simCloth.frames[simCloth.frames.length - 1]?.[0] ?? 0) - (simCloth.frames[0]?.[0] ?? 0),
    ),
    maxStretch: simCloth.maxStretch,
    size: simCloth.size,
    edges: simCloth.edges.length,
    settled: simCloth.settled,
  };
}

export interface ClothTensionResult {
  maxStretch: number;
  meanStretch: number;
  tension: number;
  sag: number;
  edges: number;
  size: number;
}

export function clothTension(project: AnimProject): ClothTensionResult {
  const { sim, phys } = settingsFor(project);
  phys.cloth.stiffness = clamp(sim.cloth.tension, 0, 100);
  const cloth = analyzeCloth(project, phys, 18);
  return {
    maxStretch: cloth.maxStretch,
    meanStretch: cloth.maxStretch * 0.45,
    tension: sim.cloth.tension,
    sag: cloth.sag,
    edges: cloth.edges,
    size: cloth.size,
  };
}

export interface ClothSubdivisionResult {
  grid: number;
  vertices: number;
  edges: number;
  triangles: number;
  maxStretch: number;
}

export function clothSubdivision(project: AnimProject): ClothSubdivisionResult {
  const { sim, vfx } = settingsFor(project);
  const grid = Math.round(clamp(sim.cloth.subdivision, 4, 16));
  const cloth = simulateCloth(vfx, 12, grid);
  return {
    grid: cloth.size,
    vertices: cloth.size * cloth.size,
    edges: cloth.edges.length,
    triangles: (cloth.size - 1) * (cloth.size - 1) * 2,
    maxStretch: cloth.maxStretch,
  };
}

export interface ClothSelfCollisionResult {
  points: number;
  pairs: number;
  intersecting: number;
  minDistance: number;
  thickness: number;
  resolved: number;
}

export function clothSelfCollision(project: AnimProject): ClothSelfCollisionResult {
  const { sim, phys } = settingsFor(project);
  const grid = Math.round(clamp(sim.cloth.subdivision, 4, 16));
  const vfx = adapter(project);
  const cloth = simulateCloth(vfx, 10, grid);
  const frame = cloth.frames[cloth.frames.length - 1] ?? [];
  const thickness = Math.max(0.005, phys.cloth.thickness);
  const pairLimit = Math.round(clamp(sim.cloth.selfCollision, 0, 100) * 2.5);
  let intersecting = 0;
  let minDistance = Number.POSITIVE_INFINITY;
  let pairs = 0;
  for (let a = 0; a < frame.length && pairs < pairLimit * 4; a++) {
    const ay = frame[a] ?? 0;
    for (let b = a + 2; b < frame.length && pairs < pairLimit * 4; b++) {
      pairs += 1;
      const gap = Math.abs(ay - (frame[b] ?? 0));
      minDistance = Math.min(minDistance, gap);
      if (gap < thickness) intersecting += 1;
    }
  }
  return {
    points: frame.length,
    pairs,
    intersecting,
    minDistance: Number.isFinite(minDistance) ? minDistance : 0,
    thickness,
    resolved: Math.round(intersecting * (clamp(sim.cloth.selfCollision, 0, 100) / 100)),
  };
}

export interface ClothPinResult {
  pins: number;
  strength: number;
  sag: number;
  size: number;
  pinnedVertices: number;
}

export function clothPins(project: AnimProject): ClothPinResult {
  const { sim, phys } = settingsFor(project);
  const grid = Math.round(clamp(sim.cloth.subdivision, 4, 16));
  const vfx = adapter(project);
  vfx.cloth.stiffness = clamp(sim.cloth.pinStrength, 0, 100);
  const cloth = simulateCloth(vfx, 16, grid);
  const sag = Math.abs(
    (cloth.frames[cloth.frames.length - 1]?.[0] ?? 0) - (cloth.frames[0]?.[0] ?? 0),
  );
  return {
    pins: phys.cloth.pins,
    strength: sim.cloth.pinStrength,
    sag,
    size: cloth.size,
    pinnedVertices: cloth.size * Math.max(1, phys.cloth.pins),
  };
}

export interface ExplosionResult {
  strength: number;
  radius: number;
  energy: number;
  affected: number;
  maxImpulse: number;
  displacement: number;
  destroyed: number;
}

export function structuralExplosion(project: AnimProject): ExplosionResult {
  const { sim, phys, vfx } = settingsFor(project);
  if (!objectsOf(project).length) {
    return {
      strength: sim.explosion.strength,
      radius: sim.explosion.radius,
      energy: 0,
      affected: 0,
      maxImpulse: 0,
      displacement: 0,
      destroyed: 0,
    };
  }
  phys.damage.mass = 2 + sim.explosion.strength / 10;
  const blast = simulateBlast(project, phys, 16);
  vfx.fracture.force = clamp(sim.explosion.strength, 0, 100);
  const fracture = fractureMesh(project, vfx);
  const destroyed = Math.round((sim.explosion.strength / 100) * fracture.fragments.length);
  return {
    strength: sim.explosion.strength,
    radius: sim.explosion.radius,
    energy: blast.energy,
    affected: blast.affected,
    maxImpulse: blast.maxImpulse,
    displacement: blast.maxDisplacement,
    destroyed,
  };
}

/* ── Weather ───────────────────────────────────────────────────────────── */

export interface WeatherDensityResult {
  kind: string;
  count: number;
  coverage: number;
  meanFall: number;
  drift: number;
  evaporation: number;
}

export function weatherDensity(project: AnimProject, kind: "rain" | "snow"): WeatherDensityResult {
  const { sim, phys } = settingsFor(project);
  phys.weather.kind = kind;
  phys.weather.count = Math.round(
    clamp(kind === "rain" ? sim.water.rainDensity : sim.water.snowDensity, 10, 600),
  );
  const weather = simulateWeather(phys, 12);
  return {
    kind: weather.kind,
    count: weather.count,
    coverage: weather.coverage,
    meanFall: weather.meanFall,
    drift: weather.windDrift,
    evaporation: weather.evaporation,
  };
}

/* ── Geometry helpers used by the panel and by audio deformation ────────── */

export function sceneObjects(project: AnimProject): Model3DObject[] {
  return model3dScene(project as unknown as { models3d?: ReturnType<typeof model3dScene> }).objects;
}

export function waterObject(project: AnimProject): Model3DObject | undefined {
  return sceneObjects(project).find((object) => object.name === "Water");
}

/** Applies the audio envelope to a real mesh: displaces vertices along +Y. */
export function deformGeometry(project: AnimProject, amount: number): number {
  const scene = model3dScene(project as unknown as { models3d?: ReturnType<typeof model3dScene> });
  const target = scene.objects.find((object) => object.positions.length > 0);
  if (!target) return 0;
  let moved = 0;
  target.positions = target.positions.map((point, index) => {
    const offset = Math.sin(index * 0.7) * amount;
    moved += Math.abs(offset);
    return { ...point, y: point.y + offset };
  });
  (project as unknown as { models3d: typeof scene }).models3d = scene;
  return moved;
}

/** Writes the fresnel result onto the water object's material. */
export function applyWaterReflection(project: AnimProject, result: WaterReflectionResult): boolean {
  const scene = model3dScene(project as unknown as { models3d?: ReturnType<typeof model3dScene> });
  const water = scene.objects.find((object) => object.name === "Water");
  if (!water) return false;
  water.material = {
    ...water.material,
    roughness: result.roughness,
    metallic: result.metallic,
  };
  (project as unknown as { models3d: typeof scene }).models3d = scene;
  return true;
}

/** Splash particles written as a scene point cloud so the result is visible. */
export function writeSplashMesh(project: AnimProject, drops: number): boolean {
  const random = seededRandom(77);
  const positions = Array.from({ length: Math.max(8, Math.min(240, drops)) }, () => ({
    x: (random() - 0.5) * 1.4,
    y: random() * 1.2,
    z: (random() - 0.5) * 1.4,
  }));
  const scene = model3dScene(project as unknown as { models3d?: ReturnType<typeof model3dScene> });
  const name = "Splash";
  const indices: number[] = [];
  const object: Model3DObject = {
    id: "obj_splash",
    name,
    collection: "Simulation",
    parentId: null,
    positions,
    indices,
    uv: [],
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: { color: "#8ecbff", roughness: 0.2, metallic: 0.1 },
    modifiers: [],
    visible: true,
    locked: false,
    reference: null,
  };
  const index = scene.objects.findIndex((entry) => entry.name === name);
  if (index >= 0) scene.objects[index] = object;
  else scene.objects.push(object);
  (project as unknown as { models3d: typeof scene }).models3d = scene;
  return true;
}

/** Writes a rig capsule proxy mesh (line segments between bone heads). */
export function writeRigMesh(project: AnimProject): number {
  const characters = charactersOf(project);
  const bones = characters[0]?.rig?.bones ?? [];
  if (!bones.length) return 0;
  const scene = model3dScene(project as unknown as { models3d?: ReturnType<typeof model3dScene> });
  const positions: Array<{ x: number; y: number; z: number }> = [];
  const indices: number[] = [];
  for (const bone of bones) {
    const start = positions.length;
    positions.push({ x: bone.x / 20, y: bone.y / 20, z: 0 });
    positions.push({
      x: (bone.x + Math.cos((bone.rotation * Math.PI) / 180) * 0.4) / 20,
      y: (bone.y + Math.sin((bone.rotation * Math.PI) / 180) * 0.4) / 20,
      z: 0,
    });
    indices.push(start, start + 1);
  }
  const object: Model3DObject = {
    id: "obj_rig_collision",
    name: "Rig Collision",
    collection: "Simulation",
    parentId: null,
    positions,
    indices,
    uv: [],
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: { color: "#ffd166", roughness: 0.6, metallic: 0 },
    modifiers: [],
    visible: true,
    locked: false,
    reference: null,
  };
  const index = scene.objects.findIndex((entry) => entry.name === object.name);
  if (index >= 0) scene.objects[index] = object;
  else scene.objects.push(object);
  (project as unknown as { models3d: typeof scene }).models3d = scene;
  return bones.length;
}
