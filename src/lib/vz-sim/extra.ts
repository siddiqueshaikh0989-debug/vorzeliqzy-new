/**
 * S876–S925 catalogue repair — engines that the corrected master catalogue
 * requires and the previous implementation did not have.
 *
 * Everything here is CPU and deterministic. Where a feature's title promises
 * GPU work (cloth/fur strand solvers) this module only provides the CPU solver
 * and the runner marks the feature Partial.
 *
 * Reuse: cloth, fluid, ocean, fracture, debris and hair come from the S876–S900
 * stage-1 engines in `vz-vfx/sim`; bodies and constraints come from the
 * S901–S925 physics stage in `vz-phys/sim5`. Nothing is re-implemented twice.
 */
import type { AnimProject, RigBone } from "../animation-studio/types";
import type { Img } from "../vz-batch3/imaging";
import { fractureMesh, simulateCloth, simulateDebris, simulateOcean } from "../vz-vfx/sim";
import { defaultVfxSettings } from "../vz-vfx/settings";
import { bodiesFromProject, objectsOf } from "../vz-phys/sim5";
import { seededRandom, type PhysSettings } from "../vz-phys/settings";

/* ── Audio ─────────────────────────────────────────────────────────────── */

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function decodeBase64(input: string): Uint8Array {
  const clean = input.replace(/[^A-Za-z0-9+/]/g, "");
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let buffer = 0;
  let bits = 0;
  let index = 0;
  for (const char of clean) {
    const value = BASE64.indexOf(char);
    if (value < 0) continue;
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[index++] = (buffer >> bits) & 0xff;
    }
  }
  return out.subarray(0, index);
}

export interface AudioAnalysis {
  frames: number[];
  bandFrames: number[];
  sampleRate: number;
  duration: number;
  samples: number;
  asset: string;
  peak: number;
}

/**
 * Real WAV analysis: parses RIFF/PCM, computes per-frame RMS and a one-pole
 * filtered band envelope. Only local PCM WAV assets are supported — compressed
 * formats and live microphone input are not.
 */
export function analyzeProjectAudio(
  project: AnimProject,
  band: "low" | "mid" | "high" = "low",
  fps = 24,
): AudioAnalysis | null {
  const asset = (project.assets ?? []).find(
    (entry) => entry.kind === "audio" && typeof entry.data === "string" && entry.data.length > 64,
  );
  if (!asset || !asset.data) return null;
  const payload = asset.data.includes(",")
    ? asset.data.slice(asset.data.indexOf(",") + 1)
    : asset.data;
  const bytes = decodeBase64(payload);
  if (bytes.length < 44) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const readTag = (offset: number) =>
    String.fromCharCode(
      bytes[offset] ?? 0,
      bytes[offset + 1] ?? 0,
      bytes[offset + 2] ?? 0,
      bytes[offset + 3] ?? 0,
    );
  if (readTag(0) !== "RIFF" || readTag(8) !== "WAVE") return null;
  let offset = 12;
  let sampleRate = 44100;
  let channels = 1;
  let bitsPerSample = 16;
  let dataStart = -1;
  let dataLength = 0;
  while (offset + 8 <= bytes.length) {
    const tag = readTag(offset);
    const size = view.getUint32(offset + 4, true);
    if (tag === "fmt ") {
      channels = view.getUint16(offset + 10, true) || 1;
      sampleRate = view.getUint32(offset + 12, true) || 44100;
      bitsPerSample = view.getUint16(offset + 22, true) || 16;
    } else if (tag === "data") {
      dataStart = offset + 8;
      dataLength = Math.min(size, bytes.length - dataStart);
      break;
    }
    offset += 8 + size + (size % 2);
  }
  if (dataStart < 0 || dataLength <= 0) return null;
  if (bitsPerSample !== 8 && bitsPerSample !== 16) return null;
  const bytesPerSample = bitsPerSample / 8;
  const sampleCount = Math.floor(dataLength / bytesPerSample / channels);
  const sampleAt = (index: number) => {
    const offset = dataStart + index * bytesPerSample * channels;
    return bitsPerSample === 8
      ? ((bytes[offset] ?? 128) - 128) / 128
      : view.getInt16(offset, true) / 32768;
  };
  const perFrame = Math.max(1, Math.round(sampleRate / Math.max(1, fps)));
  const frames: number[] = [];
  const bandFrames: number[] = [];
  let lowState = 0;
  let highState = 0;
  let peak = 0;
  for (let start = 0; start < sampleCount; start += perFrame) {
    const end = Math.min(sampleCount, start + perFrame);
    let sum = 0;
    for (let index = start; index < end; index++) {
      const sample = sampleAt(index);
      lowState += (sample - lowState) * 0.08;
      highState += (sample - highState) * 0.6;
      const bandSample =
        band === "low"
          ? lowState
          : band === "high"
            ? sample - highState
            : sample - lowState - (sample - highState);
      sum += bandSample * bandSample;
      peak = Math.max(peak, Math.abs(sample));
    }
    const rms = Math.sqrt(sum / Math.max(1, end - start));
    frames.push(rms);
    bandFrames.push(Math.max(0, Math.min(1, rms * 2)));
  }
  return {
    frames: bandFrames,
    bandFrames,
    sampleRate,
    duration: sampleCount / Math.max(1, sampleRate),
    samples: sampleCount,
    asset: asset.name,
    peak,
  };
}

/** Audio envelope value at a timeline frame, smoothed across neighbours. */
export function audioAt(analysis: AudioAnalysis, frame: number, smoothing = 35): number {
  const index = Math.max(0, Math.min(analysis.frames.length - 1, Math.round(frame) - 1));
  const window = Math.max(0, Math.round((smoothing / 100) * 6));
  let sum = 0;
  let count = 0;
  for (let offset = -window; offset <= window; offset++) {
    const value = analysis.frames[index + offset];
    if (typeof value === "number") {
      sum += value;
      count += 1;
    }
  }
  return count ? sum / count : 0;
}

/* ── Crowd ─────────────────────────────────────────────────────────────── */

export interface CrowdAgent {
  id: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  state: "idle" | "seek" | "avoid" | "arrived";
  goalX: number;
  goalZ: number;
  pathLength: number;
}

export interface CrowdResult {
  agents: CrowdAgent[];
  frames: number[][];
  obstacles: Array<{ x: number; z: number; r: number }>;
  paths: Array<{ agent: number; cells: number; reached: boolean }>;
  states: Record<string, number>;
  density: number;
  avoidance: number;
  navCells: number;
  blockedCells: number;
}

const gridKey = (x: number, z: number) => `${x}:${z}`;

/** A* on the navigation grid built from the project's object footprints. */
export function findPath(
  size: number,
  blocked: Set<string>,
  start: { x: number; z: number },
  goal: { x: number; z: number },
): Array<{ x: number; z: number }> {
  const clamp = (value: number) => Math.max(0, Math.min(size - 1, Math.round(value)));
  const from = { x: clamp(start.x), z: clamp(start.z) };
  const to = { x: clamp(goal.x), z: clamp(goal.z) };
  const open: Array<{ x: number; z: number; g: number; f: number }> = [
    { ...from, g: 0, f: Math.hypot(to.x - from.x, to.z - from.z) },
  ];
  const cameFrom = new Map<string, string>();
  const cost = new Map<string, number>([[gridKey(from.x, from.z), 0]]);
  const closed = new Set<string>();
  let guard = 0;
  while (open.length && guard++ < 4000) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift()!;
    const key = gridKey(current.x, current.z);
    if (current.x === to.x && current.z === to.z) {
      const path: Array<{ x: number; z: number }> = [];
      let cursor: string | undefined = key;
      while (cursor) {
        const [x, z] = cursor.split(":").map(Number);
        path.unshift({ x: x ?? 0, z: z ?? 0 });
        cursor = cameFrom.get(cursor);
      }
      return path;
    }
    closed.add(key);
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = current.x + dx!;
      const nz = current.z + dz!;
      if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;
      const nkey = gridKey(nx, nz);
      if (blocked.has(nkey) || closed.has(nkey)) continue;
      const tentative = (cost.get(key) ?? 0) + 1;
      if (tentative < (cost.get(nkey) ?? Infinity)) {
        cost.set(nkey, tentative);
        cameFrom.set(nkey, key);
        const existing = open.find((node) => node.x === nx && node.z === nz);
        const f = tentative + Math.hypot(to.x - nx, to.z - nz);
        if (existing) existing.f = f;
        else open.push({ x: nx, z: nz, g: tentative, f });
      }
    }
  }
  return [];
}

export function simulateCrowd(
  project: AnimProject,
  settings: PhysSettings,
  frames = 12,
): CrowdResult {
  const objects = objectsOf(project);
  const size = Math.max(8, Math.min(40, Math.round(settings.crowd.gridSize)));
  const obstacles = objects.slice(0, 4).map((object) => ({
    x: object.position.x,
    z: object.position.z,
    r: Math.max(0.3, Math.abs(object.scale.x) * 0.4),
  }));
  const blocked = new Set<string>();
  for (const obstacle of obstacles) {
    const cx = Math.round((obstacle.x + 2) * (size / 4));
    const cz = Math.round((obstacle.z + 2) * (size / 4));
    for (let x = cx - 1; x <= cx + 1; x++) {
      for (let z = cz - 1; z <= cz + 1; z++) blocked.add(gridKey(x, z));
    }
  }
  const count = Math.max(4, Math.min(120, Math.round(settings.crowd.agents)));
  const random = seededRandom(13);
  const agents: CrowdAgent[] = Array.from({ length: count }, (_, index) => ({
    id: index,
    x: (random() - 0.5) * (size / 4),
    z: (random() - 0.5) * (size / 4),
    vx: 0,
    vz: 0,
    state: "idle" as const,
    goalX: (random() - 0.5) * (size / 4),
    goalZ: (random() - 0.5) * (size / 4),
    pathLength: 0,
  }));
  const speed = (settings.crowd.speed / 100) * 2.4;
  const avoidRadius = Math.max(0.1, settings.crowd.avoidRadius);
  const seekWeight = settings.crowd.seek / 100;
  const paths: Array<{ agent: number; cells: number; reached: boolean }> = [];
  for (let index = 0; index < Math.min(agents.length, 24); index++) {
    const agent = agents[index]!;
    const cells = findPath(
      size,
      blocked,
      { x: ((agent.x + 2) * size) / 4, z: ((agent.z + 2) * size) / 4 },
      { x: ((agent.goalX + 2) * size) / 4, z: ((agent.goalZ + 2) * size) / 4 },
    );
    paths.push({ agent: index, cells: cells.length, reached: cells.length > 0 });
  }
  const out: number[][] = [];
  let avoidance = 0;
  for (let frame = 0; frame < frames; frame++) {
    for (const agent of agents) {
      let ax = 0;
      let az = 0;
      // separation from neighbours
      for (const other of agents) {
        if (other === agent) continue;
        const dx = agent.x - other.x;
        const dz = agent.z - other.z;
        const distance = Math.hypot(dx, dz) || 1e-6;
        if (distance < avoidRadius) {
          ax += (dx / distance) * (avoidRadius - distance) * 3;
          az += (dz / distance) * (avoidRadius - distance) * 3;
        }
      }
      // obstacle avoidance
      for (const obstacle of obstacles) {
        const dx = agent.x - obstacle.x;
        const dz = agent.z - obstacle.z;
        const distance = Math.hypot(dx, dz) || 1e-6;
        if (distance < obstacle.r + avoidRadius) {
          ax += (dx / distance) * 4;
          az += (dz / distance) * 4;
          avoidance += 1;
        }
      }
      // goal seeking
      const gx = agent.goalX - agent.x;
      const gz = agent.goalZ - agent.z;
      const goalDistance = Math.hypot(gx, gz);
      if (goalDistance < 0.08) {
        agent.state = "arrived";
        agent.goalX = (random() - 0.5) * (size / 4);
        agent.goalZ = (random() - 0.5) * (size / 4);
      } else {
        agent.state = Math.hypot(ax, az) > 0.2 ? "avoid" : "seek";
        ax += (gx / goalDistance) * seekWeight * 2;
        az += (gz / goalDistance) * seekWeight * 2;
      }
      const length = Math.hypot(ax, az) || 1e-6;
      agent.vx = (agent.vx + (ax / length) * speed * 0.2) * 0.9;
      agent.vz = (agent.vz + (az / length) * speed * 0.2) * 0.9;
      agent.x += agent.vx * 0.08;
      agent.z += agent.vz * 0.08;
      agent.pathLength += Math.hypot(agent.vx, agent.vz) * 0.08;
    }
    out.push(agents.flatMap((agent) => [agent.x, agent.z]));
  }
  const states: Record<string, number> = {};
  for (const agent of agents) states[agent.state] = (states[agent.state] ?? 0) + 1;
  const area = (size / 4) ** 2;
  return {
    agents,
    frames: out,
    obstacles,
    paths,
    states,
    density: agents.length / Math.max(0.01, area),
    avoidance,
    navCells: size * size,
    blockedCells: blocked.size,
  };
}

/* ── Weather ───────────────────────────────────────────────────────────── */

export interface WeatherResult {
  kind: string;
  count: number;
  frames: number[][];
  coverage: number;
  meanFall: number;
  windDrift: number;
  evaporation: number;
}

export function simulateWeather(settings: PhysSettings, frames = 12): WeatherResult {
  const count = Math.max(10, Math.min(600, Math.round(settings.weather.count)));
  const random = seededRandom(29);
  const kind = settings.weather.kind;
  const particles = Array.from({ length: count }, () => ({
    x: (random() - 0.5) * 4,
    y: random() * 2.4,
    z: (random() - 0.5) * 1.6,
    phase: random() * Math.PI * 2,
  }));
  const fall = (settings.weather.fallSpeed / 100) * (kind === "rain" ? 6 : 1.6);
  const drift = (settings.weather.drift / 100) * 0.6 + (settings.weather.wind / 100) * 0.8;
  const out: number[][] = [];
  for (let frame = 0; frame < frames; frame++) {
    for (const particle of particles) {
      particle.y -= fall * 0.02;
      particle.x += Math.sin(frame * 0.3 + particle.phase) * drift * 0.02;
      if (particle.y < 0) particle.y += 2.4;
    }
    out.push(particles.flatMap((particle) => [particle.x, particle.y, particle.z]));
  }
  const visible = particles.filter((particle) => particle.y < 2).length;
  return {
    kind,
    count,
    frames: out,
    coverage: visible / particles.length,
    meanFall: fall,
    windDrift: drift,
    evaporation: kind === "rain" ? (settings.weather.wind / 100) * 0.05 : 0,
  };
}

/* ── Sparks & embers ───────────────────────────────────────────────────── */

export interface SparkResult {
  count: number;
  frames: number[][];
  peakTemperature: number;
  meanLifetime: number;
  embers: number;
  coolingRate: number;
}

export function simulateSparks(settings: PhysSettings, frames = 16): SparkResult {
  const count = Math.max(8, Math.min(300, Math.round(settings.weather.count / 2)));
  const random = seededRandom(31);
  const sparks = Array.from({ length: count }, () => ({
    x: (random() - 0.5) * 0.5,
    y: 0.4 + random() * 0.3,
    z: (random() - 0.5) * 0.5,
    vx: (random() - 0.5) * 1.6,
    vy: 1.2 + random() * 2.2,
    vz: (random() - 0.5) * 1.6,
    heat: 1,
  }));
  const out: number[][] = [];
  let peak = 0;
  const cooling = 0.04 + (1 - settings.weather.fallSpeed / 100) * 0.03;
  for (let frame = 0; frame < frames; frame++) {
    for (const spark of sparks) {
      spark.vy -= 9.8 * 0.016;
      spark.x += spark.vx * 0.016;
      spark.y += spark.vy * 0.016;
      spark.z += spark.vz * 0.016;
      spark.heat = Math.max(0, spark.heat - cooling);
      if (spark.y < 0.02) {
        spark.y = 0.02;
        spark.vy = Math.abs(spark.vy) * 0.35;
        spark.heat *= 0.8;
      }
      peak = Math.max(peak, spark.heat * 1600);
    }
    out.push(sparks.flatMap((spark) => [spark.x, spark.y, spark.z]));
  }
  return {
    count,
    frames: out,
    peakTemperature: peak,
    meanLifetime: 1 / Math.max(0.001, cooling),
    embers: sparks.filter((spark) => spark.heat > 0.25).length,
    coolingRate: cooling,
  };
}

/* ── Cloth repair: pins, tearing, thickness, friction ───────────────────── */

export interface ClothRepairResult {
  size: number;
  pins: number;
  edges: number;
  tornEdges: number;
  collisions: number;
  maxStretch: number;
  sag: number;
  frictionLoss: number;
  thickness: number;
  collisionPairs: Array<[number, number]>;
  frames: number[][];
}

export function analyzeCloth(
  project: AnimProject,
  settings: PhysSettings,
  frames = 16,
): ClothRepairResult {
  const adapter = defaultVfxSettings();
  adapter.cloth.stiffness = settings.cloth.stiffness;
  adapter.cloth.damping = settings.cloth.friction * 0.4;
  adapter.cloth.wind = settings.weather.wind;
  adapter.cloth.iterations = Math.max(4, Math.round(settings.resolution.level * 4));
  const sim = simulateCloth(adapter, frames, 8);
  const n = sim.size;
  const pins = n;
  const rest = sim.restLength;
  const tearLimit = rest * (1 + settings.cloth.tear / 100);
  const spheres = objectsOf(project).map((object) => ({
    x: object.position.x,
    y: object.position.y,
    z: object.position.z,
    r: Math.max(0.1, Math.abs(object.scale.x) * 0.5),
  }));
  const lastFrame = sim.frames[sim.frames.length - 1] ?? [];
  const point = (index: number) => ({
    x: lastFrame[index * 3] ?? 0,
    y: lastFrame[index * 3 + 1] ?? 0,
    z: lastFrame[index * 3 + 2] ?? 0,
  });
  let tornEdges = 0;
  const collisionPairs: Array<[number, number]> = [];
  let collisions = 0;
  const thickness = Math.max(0, settings.cloth.thickness);
  for (const [a, b] of sim.edges) {
    const pa = point(a);
    const pb = point(b);
    if (Math.hypot(pb.x - pa.x, pb.y - pa.y, pb.z - pa.z) > tearLimit) tornEdges += 1;
    for (let s = 0; s < spheres.length; s++) {
      const sphere = spheres[s]!;
      const distance = Math.hypot(pa.x - sphere.x, pa.y - sphere.y, pa.z - sphere.z);
      if (distance < sphere.r + thickness) {
        collisions += 1;
        collisionPairs.push([a, s]);
        break;
      }
    }
  }
  const top = (lastFrame[1] ?? 0) + (lastFrame[n * 3 + 1] ?? 0);
  const bottom = (lastFrame[(n * n - 1) * 3 + 1] ?? 0) + (lastFrame[(n * n - n) * 3 + 1] ?? 0);
  return {
    size: n,
    pins,
    edges: sim.edges.length,
    tornEdges,
    collisions,
    maxStretch: sim.maxStretch,
    sag: Math.max(0, top / 2 - bottom / 2),
    frictionLoss: (settings.cloth.friction / 100) * (sim.maxStretch / Math.max(0.001, rest)),
    thickness,
    collisionPairs,
    frames: sim.frames,
  };
}

/* ── Ocean foam ────────────────────────────────────────────────────────── */

export interface OceanParams {
  amplitude: number;
  wavelength: number;
  speed: number;
  choppiness: number;
  direction: number;
}

export interface FoamResult {
  cells: number;
  foamCells: number;
  coverage: number;
  crestHeight: number;
  meanFoamDepth: number;
  frames: number;
}

export function generateFoam(ocean: OceanParams): FoamResult {
  const adapter = defaultVfxSettings();
  adapter.ocean.amplitude = ocean.amplitude;
  adapter.ocean.wavelength = ocean.wavelength;
  adapter.ocean.speed = ocean.speed;
  adapter.ocean.choppiness = ocean.choppiness;
  adapter.ocean.direction = ocean.direction;
  const sim = simulateOcean(adapter, 10);
  const height = sim.heightAt;
  const crest = Math.max(...height, 0.0001);
  const threshold = crest * 0.6;
  const foam = height.filter((value) => value > threshold);
  const depth = foam.reduce((sum, value) => sum + (value - threshold), 0);
  return {
    cells: height.length,
    foamCells: foam.length,
    coverage: foam.length / Math.max(1, height.length),
    crestHeight: crest,
    meanFoamDepth: foam.length ? depth / foam.length : 0,
    frames: sim.frames.length,
  };
}

/* ── Blast shockwave ───────────────────────────────────────────────────── */

export interface BlastResult {
  bodies: number;
  affected: number;
  maxImpulse: number;
  maxDisplacement: number;
  radius: number;
  energy: number;
  positions: number[][];
}

export function simulateBlast(
  project: AnimProject,
  settings: PhysSettings,
  frames = 16,
): BlastResult {
  const bodies = bodiesFromProject(project, settings);
  const radius = Math.max(0.2, settings.damage.threshold / 60);
  const energy = 0.5 * settings.damage.mass * settings.damage.velocity ** 2;
  let affected = 0;
  let maxImpulse = 0;
  for (const body of bodies) {
    const distance = Math.hypot(body.p.x, body.p.y - 0.2, body.p.z);
    if (distance <= radius) {
      const impulse = (energy / Math.max(0.2, distance + 0.2)) * 0.02;
      body.v.x += (body.p.x / Math.max(0.1, distance)) * impulse;
      body.v.y += impulse * 0.8;
      body.v.z += (body.p.z / Math.max(0.1, distance)) * impulse;
      maxImpulse = Math.max(maxImpulse, impulse);
      affected += 1;
    }
  }
  const start = bodies.map((body) => ({ ...body.p }));
  const out: number[][] = [];
  for (let frame = 0; frame < frames; frame++) {
    for (const body of bodies) {
      body.v.y -= settings.bodies.gravity * (1 / 60);
      body.p.x += body.v.x * (1 / 60);
      body.p.y += body.v.y * (1 / 60);
      body.p.z += body.v.z * (1 / 60);
      if (body.p.y < body.radius) {
        body.p.y = body.radius;
        body.v.y = Math.abs(body.v.y) * (settings.bodies.restitution / 100);
      }
    }
    out.push(bodies.flatMap((body) => [body.p.x, body.p.y, body.p.z]));
  }
  const maxDisplacement = bodies.reduce((max, body, index) => {
    const origin = start[index] ?? body.p;
    return Math.max(max, Math.hypot(body.p.x - origin.x, body.p.y - origin.y, body.p.z - origin.z));
  }, 0);
  return {
    bodies: bodies.length,
    affected,
    maxImpulse,
    maxDisplacement,
    radius,
    energy,
    positions: out,
  };
}

/* ── Debris collisions ─────────────────────────────────────────────────── */

export interface DebrisCollisionResult {
  fragments: number;
  triangles: number;
  groundContacts: number;
  objectContacts: number;
  resting: number;
  frames: number;
  maxPenetration: number;
}

export function simulateDebrisCollisions(
  project: AnimProject,
  settings: PhysSettings,
  frames = 16,
): DebrisCollisionResult {
  const adapter = defaultVfxSettings();
  adapter.fracture.pieces = Math.max(
    2,
    Math.round(8 * (1 + (100 - settings.damage.threshold) / 200)),
  );
  adapter.debris.spread = 45;
  const fracture = fractureMesh(project, adapter);
  const debris = simulateDebris(
    fracture.fragments,
    { ...adapter, debris: { ...adapter.debris, count: fracture.fragments.length } },
    frames,
  );
  const spheres = objectsOf(project).map((object) => ({
    x: object.position.x,
    y: object.position.y,
    z: object.position.z,
    r: Math.max(0.1, Math.abs(object.scale.x) * 0.4),
  }));
  const last = debris.frames[debris.frames.length - 1] ?? [];
  let ground = 0;
  let objectContacts = 0;
  let maxPenetration = 0;
  for (let index = 0; index < last.length / 3; index++) {
    const x = last[index * 3] ?? 0;
    const y = last[index * 3 + 1] ?? 0;
    const z = last[index * 3 + 2] ?? 0;
    if (y <= 0.06) ground += 1;
    for (const sphere of spheres) {
      const distance = Math.hypot(x - sphere.x, y - sphere.y, z - sphere.z);
      const penetration = sphere.r - distance;
      if (penetration > 0) {
        objectContacts += 1;
        maxPenetration = Math.max(maxPenetration, penetration);
        break;
      }
    }
  }
  return {
    fragments: fracture.fragments.length,
    triangles: fracture.triangles,
    groundContacts: ground,
    objectContacts,
    resting: debris.landed,
    frames: debris.frames.length,
    maxPenetration,
  };
}

/* ── Blend matrix ──────────────────────────────────────────────────────── */

export interface BlendMatrixResult {
  bones: number;
  rows: Array<{
    bone: string;
    kinematic: number;
    physics: number;
    blended: number;
    weight: number;
  }>;
  matrix: number[][];
  maxDelta: number;
  applied: number;
}

export function buildBlendMatrix(
  bones: RigBone[],
  animation: Record<string, number>,
  physics: Record<string, number>,
  weight: number,
): BlendMatrixResult {
  const rows = bones.map((bone) => {
    const kinematic = animation[bone.id] ?? bone.rotation;
    const driven = physics[bone.id] ?? kinematic;
    const blended = kinematic + (driven - kinematic) * weight;
    return {
      bone: bone.name,
      kinematic,
      physics: driven,
      blended,
      weight,
    };
  });
  return {
    bones: bones.length,
    rows,
    matrix: rows.map((row) => [row.kinematic, row.physics, row.weight]),
    maxDelta: rows.reduce((max, row) => Math.max(max, Math.abs(row.blended - row.kinematic)), 0),
    applied: rows.filter((row) => Math.abs(row.blended - row.kinematic) > 1e-9).length,
  };
}

/* ── Cache export / re-bake ────────────────────────────────────────────── */

export interface CacheExportResult {
  frames: number;
  bytes: number;
  payload: string;
  checksum: number;
  capacity: number;
}

export function exportCache(settings: PhysSettings): CacheExportResult {
  const payload = JSON.stringify({
    version: 1,
    capturedAt: settings.cache.capturedAt,
    frames: settings.cache.frames,
  });
  const bytes = new TextEncoder().encode(payload).length;
  const checksum = settings.cache.frames.at(-1)?.checksum ?? 0;
  return {
    frames: settings.cache.frames.length,
    bytes,
    payload,
    checksum,
    capacity: settings.cache.capacity,
  };
}

/* ── Motion blur from body trajectories ────────────────────────────────── */

export interface TrajectoryBlurResult {
  img: Img;
  width: number;
  height: number;
  samples: number;
  covered: number;
  smear: number;
}

export function blurTrajectories(
  frames: number[][],
  settings: PhysSettings,
  width = 160,
  height = 90,
): TrajectoryBlurResult {
  const img: Img = { w: width, h: height, data: new Float32Array(width * height * 4) };
  for (let index = 0; index < width * height; index++) {
    img.data[index * 4 + 3] = 1;
  }
  const samples = Math.max(1, Math.min(4, Math.round(settings.resolution.level)));
  let covered = 0;
  let smear = 0;
  for (let step = 0; step < frames.length; step++) {
    const frame = frames[step] ?? [];
    const next = frames[Math.min(frames.length - 1, step + 1)] ?? frame;
    for (let sub = 0; sub < samples; sub++) {
      const t = sub / samples;
      for (let index = 0; index < frame.length / 3; index++) {
        const x = (frame[index * 3] ?? 0) * (1 - t) + (next[index * 3] ?? 0) * t;
        const y = (frame[index * 3 + 1] ?? 0) * (1 - t) + (next[index * 3 + 1] ?? 0) * t;
        const px = Math.round((x / 4 + 0.5) * (width - 1));
        const py = Math.round((1 - Math.min(1, y / 3)) * (height - 1));
        if (px < 0 || py < 0 || px >= width || py >= height) continue;
        const offset = (py * width + px) * 4;
        const alpha = 0.35 / samples;
        img.data[offset] = Math.min(1, (img.data[offset] ?? 0) + alpha);
        img.data[offset + 1] = Math.min(1, (img.data[offset + 1] ?? 0) + alpha * 0.7);
        img.data[offset + 2] = Math.min(1, (img.data[offset + 2] ?? 0) + alpha * 0.4);
        covered += 1;
        smear = Math.max(
          smear,
          Math.hypot(x - (next[index * 3] ?? x), y - (next[index * 3 + 1] ?? y)),
        );
      }
    }
  }
  return { img, width, height, samples, covered, smear };
}
