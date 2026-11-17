/**
 * S926–S975 — persisted parameters for the Stage 19 simulation tools.
 *
 * These live inside the existing `physics` block of an AnimProject so no new
 * data model is introduced. Every value is a real input to an engine in
 * `extra19.ts`; none of them is a decorative stored setting.
 */
export interface Sim19Settings {
  fur: { strands: number; segments: number; stiffness: number; collisions: number };
  fluid: {
    boundary: number;
    pressure: number;
    velocity: number;
    splash: number;
    viscosityCoefficient: number;
    resolution: number;
  };
  fire: {
    temperature: number;
    colorShift: number;
    light: number;
    velocity: number;
    dissipation: number;
  };
  cloth: {
    bending: number;
    subdivision: number;
    selfCollision: number;
    pinStrength: number;
    tension: number;
  };
  crowd: {
    gaitSync: number;
    radius: number;
    waypoints: number;
    velocity: number;
    perception: number;
    emotion: number;
    density: number;
  };
  debris: { scale: number; mass: number; gravity: number; lifetime: number; impact: number };
  audio: {
    shake: number;
    focal: number;
    particles: number;
    rig: number;
    deformation: number;
    viseme: number;
  };
  cache: { speed: number; rangeStart: number; rangeEnd: number; index: boolean; profiler: boolean };
  physics: { substeps: number; gravity: number; windX: number; windY: number; windZ: number };
  water: {
    reflection: number;
    foamDensity: number;
    waveHeight: number;
    waveScale: number;
    rainDensity: number;
    snowDensity: number;
  };
  explosion: { strength: number; radius: number };
}

export function defaultSim19Settings(): Sim19Settings {
  return {
    fur: { strands: 24, segments: 8, stiffness: 55, collisions: 70 },
    fluid: {
      boundary: 70,
      pressure: 50,
      velocity: 45,
      splash: 60,
      viscosityCoefficient: 30,
      resolution: 24,
    },
    fire: { temperature: 900, colorShift: 0, light: 60, velocity: 50, dissipation: 40 },
    cloth: { bending: 55, subdivision: 8, selfCollision: 55, pinStrength: 80, tension: 50 },
    crowd: {
      gaitSync: 60,
      radius: 0.42,
      waypoints: 3,
      velocity: 55,
      perception: 1.4,
      emotion: 50,
      density: 28,
    },
    debris: { scale: 100, mass: 1, gravity: 9.8, lifetime: 90, impact: 50 },
    audio: { shake: 50, focal: 50, particles: 50, rig: 45, deformation: 40, viseme: 60 },
    cache: { speed: 100, rangeStart: 1, rangeEnd: 24, index: true, profiler: true },
    physics: { substeps: 4, gravity: 9.8, windX: 1, windY: 0, windZ: 0.25 },
    water: {
      reflection: 60,
      foamDensity: 50,
      waveHeight: 50,
      waveScale: 100,
      rainDensity: 240,
      snowDensity: 200,
    },
    explosion: { strength: 60, radius: 2.5 },
  };
}

const clampNumber = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

/** Deep, backward-compatible merge of stored Stage 19 settings over defaults. */
export function mergeSim19Settings(stored: Partial<Sim19Settings> | undefined): Sim19Settings {
  const base = defaultSim19Settings();
  if (!stored || typeof stored !== "object") return base;
  const merge = <K extends keyof Sim19Settings>(key: K): Sim19Settings[K] => {
    const own = stored[key] as Partial<Sim19Settings[K]> | undefined;
    const fallback = base[key];
    if (!own || typeof own !== "object") return fallback;
    const out = { ...fallback } as Record<string, unknown>;
    for (const [field, value] of Object.entries(own)) {
      if (typeof value === "boolean") out[field] = value;
      else out[field] = clampNumber(value, fallback[field as keyof typeof fallback] as number);
    }
    return out as Sim19Settings[K];
  };
  return {
    fur: merge("fur"),
    fluid: merge("fluid"),
    fire: merge("fire"),
    cloth: merge("cloth"),
    crowd: merge("crowd"),
    debris: merge("debris"),
    audio: merge("audio"),
    cache: merge("cache"),
    physics: merge("physics"),
    water: merge("water"),
    explosion: merge("explosion"),
  };
}

/** Reads (and lazily repairs) the Stage 19 block on a project's physics data. */
export function sim19Of(project: {
  physics?: { sim?: Partial<Sim19Settings> | undefined } | undefined;
}): Sim19Settings {
  const physics = project.physics;
  if (!physics) return defaultSim19Settings();
  const merged = mergeSim19Settings(physics.sim);
  physics.sim = merged;
  return merged;
}
