/**
 * S901–S925 — advanced physics settings.
 *
 * Stored in `AnimProject.physics` (next to `vfx`). Every solver in `sim5.ts`
 * reads these values and the cache lives here, so reopening a project keeps
 * both the parameters and the cached frames.
 *
 * Everything is CPU. No GPU, SPH, MPM or production solver is claimed.
 */
export interface PhysConstraint {
  id: string;
  name: string;
  kind: "distance" | "hinge" | "ball" | "spring" | "limit";
  bodyA: number;
  bodyB: number;
  /** Rest length / angle, depending on kind. */
  rest: number;
  /** 0..100 — how hard the solver pulls toward `rest`. */
  stiffness: number;
  enabled: boolean;
}

export interface CollisionShape {
  id: string;
  name: string;
  kind: "box" | "sphere" | "capsule" | "mesh";
  objectName: string;
  radius: number;
  halfExtents: { x: number; y: number; z: number };
  enabled: boolean;
}

export interface PhysCacheFrame {
  frame: number;
  /** Flat xyz triples. */
  positions: number[];
  checksum: number;
  /** Simulation energy at the frame (kinetic + potential). */
  energy: number;
}

import { defaultSim19Settings, type Sim19Settings } from "../vz-sim/settings19";
import { defaultSim20Settings, type Sim20Settings } from "../vz-sim/settings20";

export interface PhysSettings {
  version: number;
  frame: number;
  constraints: PhysConstraint[];
  shapes: CollisionShape[];
  bodies: {
    count: number;
    gravity: number;
    restitution: number;
    friction: number;
    timestep: number;
  };
  joints: { stiffness: number; damping: number; limit: number; drive: number };
  inverseDynamics: { mass: number; gravity: number; tolerance: number };
  muscle: { bulge: number; stiffness: number; radius: number; characterId: string };
  skeletal: { influence: number; falloff: number; boneId: string };
  ground: { tolerance: number; footBone: string; hipBone: string; height: number };
  balance: { disturbance: number; strength: number; frames: number };
  trajectory: { iterations: number; smoothing: number; tolerance: number };
  locomotion: { speed: number; stride: number; height: number; frames: number };
  footIK: { chainId: string; offset: number; tolerance: number };
  weight: { hipBone: string; torsoMass: number; armMass: number };
  interaction: { strength: number; radius: number; pairs: number };
  blend: { physicsWeight: number; stiffness: number };
  cloth: {
    stiffness: number;
    friction: number;
    tear: number;
    thickness: number;
    pins: number;
  };
  crowd: {
    agents: number;
    speed: number;
    avoidRadius: number;
    seek: number;
    stateMix: number;
    gridSize: number;
    obstacleCount: number;
  };
  weather: { kind: "rain" | "snow"; count: number; fallSpeed: number; drift: number; wind: number };
  audio: { assetId: string; band: "low" | "mid" | "high"; gain: number; smoothing: number };
  rope: { segments: number; length: number; stiffness: number; gravity: number; anchor: number };
  spring: { stiffness: number; damping: number; mass: number; travel: number; load: number };
  damage: { threshold: number; mass: number; velocity: number };
  coupling: { particles: number; stiffness: number; drag: number; resolution: number };
  surfaceTension: { tension: number; viscosity: number; resolution: number; droplets: number };
  timeline: { start: number; end: number };
  resolution: { level: number; substeps: number };
  stability: { energyLimit: number; tolerance: number; maxError: number };
  cache: {
    frames: PhysCacheFrame[];
    capturedAt: number | null;
    invalidated: boolean;
    capacity: number;
    keepEvery: number;
  };
  /** Stage 19 (S926–S975) parameters; merged in place by `sim19Of`. */
  sim: Sim19Settings;
  /** Stage 20 (S976–S1000) parameters; merged in place by `sim20Of`. */
  sim20: Sim20Settings;
}

const uid = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 8)}`;

export function newConstraint(bodyA: number, bodyB: number): PhysConstraint {
  return {
    id: uid("constraint"),
    name: `Constraint ${bodyA}–${bodyB}`,
    kind: "distance",
    bodyA,
    bodyB,
    rest: 0.32,
    stiffness: 90,
    enabled: true,
  };
}

export function newShape(objectName = ""): CollisionShape {
  return {
    id: uid("shape"),
    name: objectName ? `${objectName} shape` : "Collision shape",
    kind: "box",
    objectName,
    radius: 0.4,
    halfExtents: { x: 0.4, y: 0.4, z: 0.4 },
    enabled: true,
  };
}

export function defaultPhysSettings(): PhysSettings {
  return {
    version: 1,
    frame: 1,
    constraints: [newConstraint(0, 1), newConstraint(1, 2)],
    shapes: [],
    bodies: { count: 5, gravity: 9.8, restitution: 40, friction: 30, timestep: 1 / 60 },
    joints: { stiffness: 70, damping: 15, limit: 60, drive: 0 },
    inverseDynamics: { mass: 60, gravity: 9.8, tolerance: 0.02 },
    muscle: { bulge: 45, stiffness: 60, radius: 6, characterId: "" },
    skeletal: { influence: 70, falloff: 2, boneId: "" },
    ground: { tolerance: 0.05, footBone: "", hipBone: "", height: 0 },
    balance: { disturbance: 35, strength: 70, frames: 48 },
    trajectory: { iterations: 24, smoothing: 40, tolerance: 0.01 },
    locomotion: { speed: 40, stride: 30, height: 12, frames: 24 },
    footIK: { chainId: "", offset: 0, tolerance: 0.4 },
    weight: { hipBone: "", torsoMass: 40, armMass: 8 },
    interaction: { strength: 60, radius: 0.5, pairs: 3 },
    blend: { physicsWeight: 50, stiffness: 60 },
    cloth: { stiffness: 70, friction: 35, tear: 60, thickness: 0.02, pins: 1 },
    crowd: {
      agents: 28,
      speed: 55,
      avoidRadius: 0.45,
      seek: 60,
      stateMix: 50,
      gridSize: 20,
      obstacleCount: 3,
    },
    weather: { kind: "rain", count: 240, fallSpeed: 55, drift: 25, wind: 40 },
    audio: { assetId: "", band: "low", gain: 60, smoothing: 35 },
    rope: { segments: 12, length: 1.6, stiffness: 85, gravity: 9.8, anchor: 1 },
    spring: { stiffness: 120, damping: 8, mass: 6, travel: 0.4, load: 1 },
    damage: { threshold: 55, mass: 4, velocity: 6 },
    coupling: { particles: 160, stiffness: 45, drag: 20, resolution: 24 },
    surfaceTension: { tension: 40, viscosity: 10, resolution: 24, droplets: 3 },
    timeline: { start: 1, end: 24 },
    resolution: { level: 2, substeps: 4 },
    stability: { energyLimit: 2, tolerance: 0.05, maxError: 0.4 },
    cache: {
      frames: [],
      capturedAt: null,
      invalidated: false,
      capacity: 60,
      keepEvery: 2,
    },
    sim: defaultSim19Settings(),
    sim20: defaultSim20Settings(),
  };
}

export function physOf(project: { physics?: Partial<PhysSettings> | undefined }): PhysSettings {
  const base = defaultPhysSettings();
  const stored = project.physics;
  if (!stored) {
    project.physics = base;
    return base;
  }
  const merged: PhysSettings = {
    ...base,
    ...stored,
    constraints:
      Array.isArray(stored.constraints) && stored.constraints.length
        ? stored.constraints
        : base.constraints,
    shapes: Array.isArray(stored.shapes) ? stored.shapes : [],
    bodies: { ...base.bodies, ...(stored.bodies ?? {}) },
    joints: { ...base.joints, ...(stored.joints ?? {}) },
    inverseDynamics: { ...base.inverseDynamics, ...(stored.inverseDynamics ?? {}) },
    muscle: { ...base.muscle, ...(stored.muscle ?? {}) },
    skeletal: { ...base.skeletal, ...(stored.skeletal ?? {}) },
    ground: { ...base.ground, ...(stored.ground ?? {}) },
    balance: { ...base.balance, ...(stored.balance ?? {}) },
    trajectory: { ...base.trajectory, ...(stored.trajectory ?? {}) },
    locomotion: { ...base.locomotion, ...(stored.locomotion ?? {}) },
    footIK: { ...base.footIK, ...(stored.footIK ?? {}) },
    weight: { ...base.weight, ...(stored.weight ?? {}) },
    interaction: { ...base.interaction, ...(stored.interaction ?? {}) },
    blend: { ...base.blend, ...(stored.blend ?? {}) },
    cloth: { ...base.cloth, ...(stored.cloth ?? {}) },
    crowd: { ...base.crowd, ...(stored.crowd ?? {}) },
    weather: { ...base.weather, ...(stored.weather ?? {}) },
    audio: { ...base.audio, ...(stored.audio ?? {}) },
    rope: { ...base.rope, ...(stored.rope ?? {}) },
    spring: { ...base.spring, ...(stored.spring ?? {}) },
    damage: { ...base.damage, ...(stored.damage ?? {}) },
    coupling: { ...base.coupling, ...(stored.coupling ?? {}) },
    surfaceTension: { ...base.surfaceTension, ...(stored.surfaceTension ?? {}) },
    timeline: { ...base.timeline, ...(stored.timeline ?? {}) },
    resolution: { ...base.resolution, ...(stored.resolution ?? {}) },
    stability: { ...base.stability, ...(stored.stability ?? {}) },
    cache: { ...base.cache, ...(stored.cache ?? {}) },
    sim: { ...base.sim, ...(stored.sim ?? {}) },
    sim20: { ...base.sim20, ...(stored.sim20 ?? {}) },
  } as PhysSettings;
  project.physics = merged;
  return merged;
}

/** FNV-1a over the rounded positions — cache verification uses this. */
export function checksumOf(values: number[]): number {
  let hash = 2166136261;
  for (const value of values) {
    hash ^= Math.round(value * 1000) & 0xffff;
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

/** Deterministic RNG so repeated solves match the cached frames. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}
