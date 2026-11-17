/**
 * S976–S1000 — parameters for the final catalogue batch.
 *
 * Stored under `physics.sim20`, merged in place by `physOf`, so projects keep
 * their data and older saves load unchanged.
 */
export interface Sim20Settings {
  smoke: { buoyancy: number; velocity: number };
  nav: { cellSize: number; inflate: number };
  debris: { restitution: number; friction: number };
  audio: { material: number; postVfx: number; animation: number };
  cache: { benchmarkFrames: number; storageCap: number };
  cloth: { restStiffness: number; restGravity: number };
  ocean: { bands: number; choppiness: number };
  blast: { pressureScale: number };
  crowd: { formation: "ring" | "grid"; spacing: number };
  fracture: { seeds: number };
  physics: { density: number };
  wind: { turbulenceHz: number };
  master: { maxSteps: number; stopOnError: boolean };
}

export function defaultSim20Settings(): Sim20Settings {
  return {
    smoke: { buoyancy: 45, velocity: 55 },
    nav: { cellSize: 1, inflate: 0.25 },
    debris: { restitution: 45, friction: 30 },
    audio: { material: 55, postVfx: 50, animation: 60 },
    cache: { benchmarkFrames: 24, storageCap: 60 },
    cloth: { restStiffness: 60, restGravity: 30 },
    ocean: { bands: 4, choppiness: 45 },
    blast: { pressureScale: 100 },
    crowd: { formation: "ring", spacing: 0.6 },
    fracture: { seeds: 8 },
    physics: { density: 1.2 },
    wind: { turbulenceHz: 2 },
    master: { maxSteps: 12, stopOnError: true },
  };
}

const numberOr = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

export function mergeSim20Settings(stored: Partial<Sim20Settings> | undefined): Sim20Settings {
  const base = defaultSim20Settings();
  if (!stored || typeof stored !== "object") return base;
  const merge = <K extends keyof Sim20Settings>(key: K): Sim20Settings[K] => {
    const own = stored[key] as Partial<Sim20Settings[K]> | undefined;
    const fallback = base[key];
    if (!own || typeof own !== "object") return fallback;
    const out = { ...fallback } as Record<string, unknown>;
    for (const [field, value] of Object.entries(own)) {
      if (field === "formation") {
        out[field] = value === "grid" ? "grid" : "ring";
        continue;
      }
      out[field] = numberOr(value, fallback[field as keyof typeof fallback] as number);
    }
    return out as Sim20Settings[K];
  };
  return {
    smoke: merge("smoke"),
    nav: merge("nav"),
    debris: merge("debris"),
    audio: merge("audio"),
    cache: merge("cache"),
    cloth: merge("cloth"),
    ocean: merge("ocean"),
    blast: merge("blast"),
    crowd: merge("crowd"),
    fracture: merge("fracture"),
    physics: merge("physics"),
    wind: merge("wind"),
    master: merge("master"),
  };
}

export function sim20Of(project: {
  physics?: { sim20?: Partial<Sim20Settings> | undefined } | undefined;
}): Sim20Settings {
  const physics = project.physics;
  if (!physics) return defaultSim20Settings();
  const merged = mergeSim20Settings(physics.sim20);
  physics.sim20 = merged;
  return merged;
}
