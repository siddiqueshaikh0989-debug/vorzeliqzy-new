/**
 * S876–S900 — VFX, simulation and post-processing settings.
 *
 * Stored in `AnimProject.vfx`. Every solver in `sim.ts` reads these values, and
 * the simulation cache lives here too, so reopening the project keeps both the
 * parameters and the cached frames.
 */
export interface Emitter {
  id: string;
  name: string;
  position: { x: number; y: number; z: number };
  /** Particles spawned per second. */
  rate: number;
  /** Lifetime in seconds. */
  life: number;
  speed: number;
  spread: number;
  gravity: number;
  size: number;
  color: string;
  enabled: boolean;
}

export interface CacheFrame {
  frame: number;
  /** Flat xyz triples for the cached sample set. */
  positions: number[];
  checksum: number;
}

export interface VfxLayer {
  id: string;
  name: string;
  source: "beauty" | "depth" | "ink" | "bloom" | "fx";
  blend: "normal" | "add" | "multiply" | "screen";
  opacity: number;
  enabled: boolean;
}

export type VfxNodeKind = "source" | "grade" | "bloom" | "chromatic" | "vignette" | "output";

export interface VfxNode {
  id: string;
  kind: VfxNodeKind;
  name: string;
  value: number;
}

export interface VfxSettings {
  version: number;
  /** Timeline frame the tools evaluate. */
  frame: number;
  particles: { emitters: Emitter[]; count: number; drag: number; size: number };
  fire: { intensity: number; turbulence: number; height: number; color: string; enabled: boolean };
  smoke: {
    density: number;
    buoyancy: number;
    wind: number;
    dissipation: number;
    resolution: number;
  };
  fluid: {
    viscosity: number;
    pressure: number;
    gravity: number;
    resolution: number;
    iterations: number;
  };
  cloth: {
    stiffness: number;
    damping: number;
    wind: number;
    iterations: number;
    objectName: string;
  };
  hair: { strands: number; stiffness: number; gravity: number; objectName: string };
  fracture: { pieces: number; force: number; objectName: string };
  rigid: { bodies: number; gravity: number; restitution: number; objectName: string };
  soft: { stiffness: number; pressure: number; iterations: number };
  wind: { speed: number; direction: number; turbulence: number; gusts: number };
  collisions: { restitution: number; ground: number; radius: number };
  debris: { count: number; spread: number; life: number };
  water: { damping: number; ripple: number; level: number; resolution: number };
  ocean: {
    amplitude: number;
    wavelength: number;
    speed: number;
    choppiness: number;
    direction: number;
  };
  cache: {
    frames: CacheFrame[];
    capturedAt: number | null;
    invalidated: boolean;
    capacity: number;
  };
  grade: {
    exposure: number;
    contrast: number;
    saturation: number;
    temperature: number;
    lift: number;
    gamma: number;
    gain: number;
  };
  bloom: { threshold: number; intensity: number; radius: number; glare: number; enabled: boolean };
  motionBlur: { shutter: number; samples: number; enabled: boolean };
  dof: { focus: number; aperture: number; samples: number; enabled: boolean };
  chromatic: { amount: number; radial: number; enabled: boolean };
  vignette: { amount: number; softness: number; enabled: boolean };
  grain: { amount: number; size: number; colored: boolean; seed: number; enabled: boolean };
  layers: VfxLayer[];
  graph: { nodes: VfxNode[]; links: Array<{ from: string; to: string }> };
}

const uid = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 8)}`;

export function newEmitter(name: string): Emitter {
  return {
    id: uid("emitter"),
    name,
    position: { x: 0, y: 0.4, z: 0 },
    rate: 120,
    life: 1.6,
    speed: 2.2,
    spread: 35,
    gravity: -3,
    size: 3,
    color: "#ffb066",
    enabled: true,
  };
}

export function defaultVfxSettings(): VfxSettings {
  return {
    version: 1,
    frame: 12,
    particles: {
      emitters: [newEmitter("Emitter 1")],
      count: 120,
      drag: 8,
      size: 3,
    },
    fire: { intensity: 60, turbulence: 45, height: 2.2, color: "#ff8a3c", enabled: true },
    smoke: { density: 55, buoyancy: 40, wind: 20, dissipation: 12, resolution: 36 },
    fluid: { viscosity: 15, pressure: 30, gravity: 40, resolution: 32, iterations: 12 },
    cloth: { stiffness: 70, damping: 12, wind: 25, iterations: 8, objectName: "" },
    hair: { strands: 24, stiffness: 60, gravity: 30, objectName: "" },
    fracture: { pieces: 8, force: 40, objectName: "" },
    rigid: { bodies: 6, gravity: 9.8, restitution: 45, objectName: "" },
    soft: { stiffness: 45, pressure: 30, iterations: 6 },
    wind: { speed: 35, direction: 45, turbulence: 25, gusts: 20 },
    collisions: { restitution: 40, ground: 0, radius: 0.25 },
    debris: { count: 18, spread: 45, life: 2 },
    water: { damping: 8, ripple: 55, level: 0.4, resolution: 40 },
    ocean: { amplitude: 35, wavelength: 6, speed: 40, choppiness: 25, direction: 0 },
    cache: { frames: [], capturedAt: null, invalidated: false, capacity: 60 },
    grade: {
      exposure: 0,
      contrast: 10,
      saturation: 0,
      temperature: 0,
      lift: 0,
      gamma: 0,
      gain: 0,
    },
    bloom: { threshold: 62, intensity: 35, radius: 4, glare: 20, enabled: true },
    motionBlur: { shutter: 180, samples: 4, enabled: true },
    dof: { focus: 50, aperture: 25, samples: 8, enabled: true },
    chromatic: { amount: 30, radial: 60, enabled: true },
    vignette: { amount: 35, softness: 45, enabled: true },
    grain: { amount: 18, size: 2, colored: false, seed: 7, enabled: true },
    layers: [
      {
        id: "layer_beauty",
        name: "Beauty",
        source: "beauty",
        blend: "normal",
        opacity: 1,
        enabled: true,
      },
      {
        id: "layer_fx",
        name: "Effects",
        source: "fx",
        blend: "screen",
        opacity: 1,
        enabled: true,
      },
      {
        id: "layer_bloom",
        name: "Bloom",
        source: "bloom",
        blend: "add",
        opacity: 0.7,
        enabled: true,
      },
    ],
    graph: {
      nodes: [
        { id: "vfx_src", kind: "source", name: "Beauty", value: 1 },
        { id: "vfx_grade", kind: "grade", name: "Grade", value: 0.5 },
        { id: "vfx_bloom", kind: "bloom", name: "Bloom", value: 0.35 },
        { id: "vfx_out", kind: "output", name: "Output", value: 1 },
      ],
      links: [
        { from: "vfx_src", to: "vfx_grade" },
        { from: "vfx_grade", to: "vfx_bloom" },
        { from: "vfx_bloom", to: "vfx_out" },
      ],
    },
  };
}

export function vfxOf(project: { vfx?: Partial<VfxSettings> | undefined }): VfxSettings {
  const base = defaultVfxSettings();
  const stored = project.vfx;
  if (!stored) {
    project.vfx = base;
    return base;
  }
  const merged: VfxSettings = {
    ...base,
    ...stored,
    particles: { ...base.particles, ...(stored.particles ?? {}) },
    fire: { ...base.fire, ...(stored.fire ?? {}) },
    smoke: { ...base.smoke, ...(stored.smoke ?? {}) },
    fluid: { ...base.fluid, ...(stored.fluid ?? {}) },
    cloth: { ...base.cloth, ...(stored.cloth ?? {}) },
    hair: { ...base.hair, ...(stored.hair ?? {}) },
    fracture: { ...base.fracture, ...(stored.fracture ?? {}) },
    rigid: { ...base.rigid, ...(stored.rigid ?? {}) },
    soft: { ...base.soft, ...(stored.soft ?? {}) },
    wind: { ...base.wind, ...(stored.wind ?? {}) },
    collisions: { ...base.collisions, ...(stored.collisions ?? {}) },
    debris: { ...base.debris, ...(stored.debris ?? {}) },
    water: { ...base.water, ...(stored.water ?? {}) },
    ocean: { ...base.ocean, ...(stored.ocean ?? {}) },
    cache: { ...base.cache, ...(stored.cache ?? {}) },
    grade: { ...base.grade, ...(stored.grade ?? {}) },
    bloom: { ...base.bloom, ...(stored.bloom ?? {}) },
    motionBlur: { ...base.motionBlur, ...(stored.motionBlur ?? {}) },
    dof: { ...base.dof, ...(stored.dof ?? {}) },
    chromatic: { ...base.chromatic, ...(stored.chromatic ?? {}) },
    vignette: { ...base.vignette, ...(stored.vignette ?? {}) },
    grain: { ...base.grain, ...(stored.grain ?? {}) },
    layers: Array.isArray(stored.layers) && stored.layers.length ? stored.layers : base.layers,
    graph: { ...base.graph, ...(stored.graph ?? {}) },
  } as VfxSettings;
  project.vfx = merged;
  return merged;
}

export function newVfxNode(kind: VfxNodeKind, name: string, value = 0.5): VfxNode {
  return { id: uid("vfx"), kind, name, value };
}

/** Deterministic RNG so cached frames and re-simulation agree. */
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

export function checksumOf(values: number[]): number {
  let hash = 2166136261;
  for (const value of values) {
    const rounded = Math.round(value * 1000);
    hash ^= rounded & 0xffff;
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}
