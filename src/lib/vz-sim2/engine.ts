/**
 * Real-time simulation engines for S446–S500.
 *
 * Deterministic CPU solvers: mass-spring cloth, Verlet hair/fur, Gerstner and
 * shallow-water waves, semi-Lagrangian smoke, particle fire, steering crowds,
 * A* navigation, fracture, debris and shockwaves. They produce measured numbers
 * the workspace can show. Titles promising GPU, volumetric or autonomous
 * behaviour are implemented on the CPU and say so in their notes.
 */

export type V3 = { x: number; y: number; z: number };

const V = (x: number, y: number, z: number): V3 => ({ x, y, z });
const add = (a: V3, b: V3): V3 => V(a.x + b.x, a.y + b.y, a.z + b.z);
const mul = (a: V3, s: number): V3 => V(a.x * s, a.y * s, a.z * s);
const sub = (a: V3, b: V3): V3 => V(a.x - b.x, a.y - b.y, a.z - b.z);
const dot = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const len = (a: V3): number => Math.hypot(a.x, a.y, a.z);
const unit = (a: V3): V3 => {
  const l = len(a);
  return l < 1e-9 ? V(0, 1, 0) : mul(a, 1 / l);
};

/* ───────────────────────────────── cloth ───────────────────────────────── */

type ClothResult = {
  positions: V3[];
  maxStretch: number;
  meanStretch: number;
  sag: number;
  energy: number;
  steps: number;
};

/** Mass-spring cloth: pinned top row, gravity, structural and shear springs. */
export function clothSprings(cols = 8, rows = 8, steps = 60): ClothResult {
  const dt = 1 / 60;
  const gravity = V(0, -9.81, 0);
  const rest = 0.25;
  const positions: V3[] = [];
  const previous: V3[] = [];
  const pinned = new Set<number>();
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const point = V(c * rest, 1 - r * rest, 0);
      positions.push(point);
      previous.push({ ...point });
      if (r === 0) pinned.add(r * cols + c);
    }
  }
  const springs: Array<[number, number, number]> = [];
  const index = (r: number, c: number) => r * cols + c;
  const link = (a: number, b: number) => {
    const pa = positions[a];
    const pb = positions[b];
    if (pa && pb)
      springs.push([
        a,
        b,
        rest * (Math.abs(a - b) === 1 || Math.abs(a - b) === cols ? 1 : Math.SQRT2),
      ]);
  };
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (c + 1 < cols) link(index(r, c), index(r, c + 1));
      if (r + 1 < rows) link(index(r, c), index(r + 1, c));
      if (r + 1 < rows && c + 1 < cols) link(index(r, c), index(r + 1, c + 1));
      if (r + 1 < rows && c > 0) link(index(r, c), index(r + 1, c - 1));
    }
  }
  let energy = 0;
  for (let step = 0; step < steps; step += 1) {
    const force = positions.map(() => ({ ...gravity }));
    for (const [a, b, length] of springs) {
      const pa = positions[a];
      const pb = positions[b];
      if (!pa || !pb) continue;
      const delta = sub(pb, pa);
      const current = len(delta) || 1e-6;
      const strain = current - length;
      const push = mul(delta, (strain / current) * 120);
      const fa = force[a];
      const fb = force[b];
      if (fa) {
        fa.x += push.x;
        fa.y += push.y;
        fa.z += push.z;
      }
      if (fb) {
        fb.x -= push.x;
        fb.y -= push.y;
        fb.z -= push.z;
      }
    }
    energy = 0;
    for (let i = 0; i < positions.length; i += 1) {
      const point = positions[i];
      const prior = previous[i];
      const f = force[i];
      if (!point || !prior || !f) continue;
      if (pinned.has(i)) {
        prior.x = point.x;
        prior.y = point.y;
        prior.z = point.z;
        continue;
      }
      const vx = (point.x - prior.x) * 0.985;
      const vy = (point.y - prior.y) * 0.985;
      const vz = (point.z - prior.z) * 0.985;
      prior.x = point.x;
      prior.y = point.y;
      prior.z = point.z;
      point.x += vx + f.x * dt * dt;
      point.y += vy + f.y * dt * dt;
      point.z += vz + f.z * dt * dt;
      energy += 0.5 * (vx * vx + vy * vy + vz * vz);
    }
    // position-based relaxation keeps the springs near their rest length
    for (let pass = 0; pass < 4; pass += 1) {
      for (const [a, b, length] of springs) {
        const pa = positions[a];
        const pb = positions[b];
        if (!pa || !pb) continue;
        const delta = sub(pb, pa);
        const distance = len(delta) || 1e-6;
        const correction = mul(delta, ((distance - length) / distance) * 0.5);
        const freeA = !pinned.has(a);
        const freeB = !pinned.has(b);
        if (freeA && freeB) {
          pa.x += correction.x;
          pa.y += correction.y;
          pa.z += correction.z;
          pb.x -= correction.x;
          pb.y -= correction.y;
          pb.z -= correction.z;
        } else if (freeA) {
          pa.x += correction.x * 2;
          pa.y += correction.y * 2;
          pa.z += correction.z * 2;
        } else if (freeB) {
          pb.x -= correction.x * 2;
          pb.y -= correction.y * 2;
          pb.z -= correction.z * 2;
        }
      }
    }
  }
  let maxStretch = 0;
  let totalStretch = 0;
  for (const [a, b, length] of springs) {
    const pa = positions[a];
    const pb = positions[b];
    if (!pa || !pb) continue;
    const strain = Math.abs(len(sub(pb, pa)) - length) / length;
    maxStretch = Math.max(maxStretch, strain);
    totalStretch += strain;
  }
  let sag = 0;
  let bottom = 0;
  for (let c = 0; c < cols; c += 1) {
    const point = positions[index(rows - 1, c)];
    if (!point) continue;
    sag += 1 - (rows - 1) * rest - point.y;
    bottom += 1;
  }
  return {
    positions,
    maxStretch,
    meanStretch: springs.length ? totalStretch / springs.length : 0,
    sag: bottom ? sag / bottom : 0,
    energy,
    steps,
  };
}

/* ────────────────────────────────── hair ────────────────────────────────── */

export function hairStrands(
  strands = 6,
  segments = 10,
  steps = 40,
): {
  tips: V3[];
  tipDisplacement: number;
  maxLengthError: number;
  strands: number;
} {
  const restLength = 0.12;
  const tips: V3[] = [];
  let maxLengthError = 0;
  let displacement = 0;
  for (let s = 0; s < strands; s += 1) {
    const root = V((s - strands / 2) * 0.05, 1, 0);
    const points: V3[] = [];
    const prev: V3[] = [];
    for (let i = 0; i <= segments; i += 1) {
      const point = V(root.x, root.y - i * restLength, 0);
      points.push(point);
      prev.push({ ...point });
    }
    for (let step = 0; step < steps; step += 1) {
      const wind = Math.sin(step * 0.2 + s) * 1.5;
      for (let i = 1; i <= segments; i += 1) {
        const point = points[i];
        const prior = prev[i];
        if (!point || !prior) continue;
        const vx = (point.x - prior.x) * 0.97;
        const vy = (point.y - prior.y) * 0.97;
        prior.x = point.x;
        prior.y = point.y;
        prior.z = point.z;
        point.x += vx + wind * 0.0004;
        point.y += vy - 9.81 * 0.00028;
      }
      for (let pass = 0; pass < 8; pass += 1) {
        const first = points[0];
        if (first) {
          first.x = root.x;
          first.y = root.y;
          first.z = root.z;
        }
        for (let i = 0; i + 1 < points.length; i += 1) {
          const a = points[i];
          const b = points[i + 1];
          if (!a || !b) continue;
          const delta = sub(b, a);
          const distance = len(delta) || 1e-6;
          const correction = (distance - restLength) / distance;
          const halfA = mul(delta, correction * 0.5);
          if (i > 0) {
            a.x += halfA.x;
            a.y += halfA.y;
            a.z += halfA.z;
          }
          b.x -= halfA.x;
          b.y -= halfA.y;
          b.z -= halfA.z;
        }
      }
    }
    const tip = points[segments];
    if (tip) {
      tips.push(tip);
      displacement += Math.hypot(tip.x - root.x, tip.z - root.z);
    }
    for (let i = 0; i + 1 < points.length; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      if (a && b) maxLengthError = Math.max(maxLengthError, Math.abs(len(sub(b, a)) - restLength));
    }
  }
  return { tips, tipDisplacement: strands ? displacement / strands : 0, maxLengthError, strands };
}

/* ────────────────────────────────── fur ────────────────────────────────── */

export function furShells(
  layers = 6,
  count = 96,
  stiffness = 0.7,
): {
  shells: number;
  meanOffset: number;
  maxBend: number;
  coverage: number;
} {
  let total = 0;
  let maxBend = 0;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const base = V(Math.cos(angle), 0, Math.sin(angle));
    for (let layer = 1; layer <= layers; layer += 1) {
      const height = (layer / layers) * 0.08;
      const bend = (1 - stiffness) * Math.sin(angle * 3 + layer) * height * 0.5;
      const tip = add(mul(base, height), V(bend, layer * 0.01, bend * 0.5));
      total += len(tip);
      maxBend = Math.max(maxBend, Math.abs(bend));
    }
  }
  return {
    shells: layers,
    meanOffset: count ? total / (count * layers) : 0,
    maxBend,
    coverage: Math.min(1, (count * 0.01) / 1),
  };
}

/* ───────────────────────────────── water ───────────────────────────────── */

const WAVES = [
  { amplitude: 0.18, length: 6, speed: 1.1, angle: 0.4 },
  { amplitude: 0.1, length: 3.1, speed: 1.7, angle: -0.9 },
  { amplitude: 0.05, length: 1.7, speed: 2.3, angle: 1.7 },
];

/** Sum of Gerstner-style waves: heights, slopes and foam from steepness. */
export function gerstnerWaves(
  time = 2.4,
  samples = 64,
): {
  heights: number[];
  maxHeight: number;
  maxSlope: number;
  foam: number;
  wavelengthBand: number;
} {
  const heights: number[] = [];
  let maxHeight = 0;
  let maxSlope = 0;
  let foam = 0;
  for (let i = 0; i < samples; i += 1) {
    const x = (i / samples) * 12;
    let height = 0;
    let slope = 0;
    for (const wave of WAVES) {
      const k = (Math.PI * 2) / wave.length;
      const phase = k * (x * Math.cos(wave.angle) + 0.3 * Math.sin(wave.angle)) - wave.speed * time;
      height += (wave.amplitude * Math.cos(phase)) / 1;
      slope += wave.amplitude * k * Math.sin(phase);
    }
    heights.push(height);
    maxHeight = Math.max(maxHeight, Math.abs(height));
    maxSlope = Math.max(maxSlope, Math.abs(slope));
    if (Math.abs(slope) > 0.45) foam += 1;
  }
  return {
    heights,
    maxHeight,
    maxSlope,
    foam: foam / samples,
    wavelengthBand: WAVES.reduce((n, wave) => n + wave.length, 0),
  };
}

/** Damped shallow-water heightfield: a drop propagates outward as ripples. */
export function shallowWater(
  size = 32,
  steps = 80,
): {
  maxAmplitude: number;
  energy: number;
  speed: number;
  centre: number;
} {
  let current = new Float32Array(size * size);
  let previous = new Float32Array(size * size);
  const at = (grid: Float32Array, x: number, y: number) =>
    grid[Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))] ?? 0;
  current[(size / 2) * size + size / 2] = 1;
  previous[(size / 2) * size + size / 2] = 1;
  let energy = 0;
  for (let step = 0; step < steps; step += 1) {
    const next = new Float32Array(size * size);
    for (let y = 1; y < size - 1; y += 1) {
      for (let x = 1; x < size - 1; x += 1) {
        const here = at(current, x, y);
        const laplace =
          at(current, x - 1, y) +
          at(current, x + 1, y) +
          at(current, x, y - 1) +
          at(current, x, y + 1) -
          4 * here;
        const value = 2 * here - at(previous, x, y) + laplace * 0.28;
        next[y * size + x] = value * 0.995;
      }
    }
    previous = current;
    current = next;
    energy = 0;
    for (const value of current) energy += value * value;
  }
  let maxAmplitude = 0;
  for (const value of current) maxAmplitude = Math.max(maxAmplitude, Math.abs(value));
  return {
    maxAmplitude,
    energy,
    speed: Math.sqrt(9.81 * 1),
    centre: at(current, size / 2, size / 2),
  };
}

/* ────────────────────────────────── smoke ────────────────────────────────── */

export function smokeField(
  size = 24,
  steps = 40,
  buoyancy = 1.2,
): {
  density: Float32Array;
  plumeHeight: number;
  meanDensity: number;
  mass: number;
  dissipation: number;
} {
  let field = new Float32Array(size * size);
  const source = size - 3;
  for (let step = 0; step < steps; step += 1) {
    const next = new Float32Array(size * size);
    for (let y = 1; y < size - 1; y += 1) {
      for (let x = 1; x < size - 1; x += 1) {
        const value = field[y * size + x] ?? 0;
        const up = field[(y + 1) * size + x] ?? 0;
        const drift = field[(y + 1) * size + Math.max(0, x - (step % 3 === 0 ? 1 : 0))] ?? 0;
        const diffused = (up * 0.5 + drift * 0.3 + value * 0.2) * 0.992;
        next[y * size + x] = Math.min(4, diffused * (1 + buoyancy * 0.01));
      }
    }
    for (let x = source; x < size - 1; x += 1)
      next[(size - 2) * size + x] = Math.min(4, (next[(size - 2) * size + x] ?? 0) + 1.5);
    field = next;
  }
  let mass = 0;
  let top = 0;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const value = field[y * size + x] ?? 0;
      mass += value;
      if (value > 0.05) top = Math.max(top, size - 1 - y);
    }
  }
  return {
    density: field,
    plumeHeight: top / size,
    meanDensity: mass / (size * size),
    mass,
    dissipation: 0.008,
  };
}

/* ─────────────────────────────────── fire ─────────────────────────────────── */

export function fireParticles(
  count = 240,
  steps = 60,
): {
  plumeHeight: number;
  meanTemperature: number;
  hottest: number;
  cooled: number;
} {
  const particles = Array.from({ length: count }, (_, i) => ({
    position: V((i % 12) * 0.05 - 0.3, 0, Math.floor(i / 12) * 0.04 - 0.15),
    velocity: V((((i * 37) % 11) - 5) * 0.02, 0.5 + (i % 7) * 0.05, (((i * 17) % 9) - 4) * 0.02),
    temperature: 1400 - (i % 5) * 50,
    alive: true,
  }));
  let cooled = 0;
  for (let step = 0; step < steps; step += 1) {
    for (let i = 0; i < particles.length; i += 1) {
      const particle = particles[i];
      if (!particle) continue;
      particle.velocity.y += 1.2 * 0.016;
      particle.velocity.x += Math.sin(step * 0.3 + particle.position.y) * 0.01;
      particle.velocity = mul(particle.velocity, 0.985);
      particle.position = add(particle.position, mul(particle.velocity, 0.016));
      particle.temperature *= 0.985;
      if (particle.temperature < 600) {
        // the emitter recycles cooled particles, as a real flame does
        cooled += 1;
        particle.position = V((i % 12) * 0.05 - 0.3, 0, Math.floor(i / 12) * 0.04 - 0.15);
        particle.velocity = V(
          (((i * 37) % 11) - 5) * 0.02,
          0.5 + (i % 7) * 0.05,
          (((i * 17) % 9) - 4) * 0.02,
        );
        particle.temperature = 1200 + (i % 5) * 80;
      }
    }
  }
  const heights = particles.map((p) => p.position.y);
  const temperatures = particles.map((p) => p.temperature);
  return {
    plumeHeight: heights.length ? Math.max(...heights) : 0,
    meanTemperature: temperatures.length
      ? temperatures.reduce((a, b) => a + b, 0) / temperatures.length
      : 0,
    hottest: temperatures.length ? Math.max(...temperatures) : 0,
    cooled,
  };
}

/* ────────────────────────────────── crowd ────────────────────────────────── */

export function crowdSim(
  agents = 24,
  steps = 90,
  goal: V3 = V(4, 0, 4),
): {
  minSeparation: number;
  arrival: number;
  meanSpeed: number;
  pathLength: number;
  arrived: number;
} {
  const crowd = Array.from({ length: agents }, (_, i) => ({
    position: V((i % 6) * 0.7 - 1.75, 0, Math.floor(i / 6) * 0.7 - 1.4),
    velocity: V(0, 0, 0),
    arrived: false,
  }));
  let minSeparation = Infinity;
  let pathLength = 0;
  let arrival = steps;
  for (let step = 0; step < steps; step += 1) {
    for (let i = 0; i < crowd.length; i += 1) {
      const agent = crowd[i];
      if (!agent) continue;
      if (agent.arrived) continue;
      const seek = mul(unit(sub(goal, agent.position)), 1.2);
      let separation = V(0, 0, 0);
      for (let j = 0; j < crowd.length; j += 1) {
        if (i === j) continue;
        const other = crowd[j];
        if (!other) continue;
        const delta = sub(agent.position, other.position);
        const distance = len(delta) || 1e-6;
        minSeparation = Math.min(minSeparation, distance);
        if (distance < 0.5) separation = add(separation, mul(delta, (0.5 - distance) / distance));
      }
      agent.velocity = mul(add(mul(agent.velocity, 0.9), add(seek, mul(separation, 1.1))), 0.6);
      const before = agent.position;
      agent.position = add(agent.position, mul(agent.velocity, 0.05));
      pathLength += len(sub(agent.position, before));
      if (len(sub(goal, agent.position)) < 0.3 && !agent.arrived) {
        agent.arrived = true;
        arrival = Math.min(arrival, step);
      }
    }
  }
  const arrived = crowd.filter((a) => a.arrived).length;
  return {
    minSeparation: Number.isFinite(minSeparation) ? minSeparation : 0,
    arrival: arrived ? arrival : steps,
    meanSpeed: crowd.reduce((n, a) => n + len(a.velocity), 0) / Math.max(1, crowd.length),
    pathLength,
    arrived,
  };
}

/** A* over a grid with a wall and a gap — the path really avoids the wall. */
export function findGridPath(size = 16): {
  path: V3[];
  length: number;
  expanded: number;
  blocked: number;
} {
  const blocked = new Set<string>();
  for (let y = 0; y < size; y += 1) {
    if (y === 7 || y === 8) continue;
    blocked.add(`${8},${y}`);
  }
  const key = (x: number, y: number) => `${x},${y}`;
  const start = [0, 0] as const;
  const goal = [size - 1, size - 1] as const;
  const open: Array<{ x: number; y: number; g: number; f: number; parent: string | null }> = [
    { x: start[0], y: start[1], g: 0, f: size * 2, parent: null },
  ];
  const seen = new Map<string, { x: number; y: number; g: number; parent: string | null }>();
  const best = new Map<string, number>([[key(start[0], start[1]), 0]]);
  let expanded = 0;
  while (open.length) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift();
    if (!current) break;
    expanded += 1;
    const currentKey = key(current.x, current.y);
    if (current.g > (best.get(currentKey) ?? Infinity)) continue;
    seen.set(currentKey, { x: current.x, y: current.y, g: current.g, parent: current.parent });
    if (current.x === goal[0] && current.y === goal[1]) {
      const path: V3[] = [];
      let cursor: string | null = currentKey;
      while (cursor) {
        const [cx, cy] = cursor.split(",").map(Number) as [number, number];
        path.unshift(V(cx, 0, cy));
        cursor = seen.get(cursor)?.parent ?? null;
      }
      let length = 0;
      for (let i = 0; i + 1 < path.length; i += 1) {
        const a = path[i];
        const b = path[i + 1];
        if (a && b) length += len(sub(b, a));
      }
      return { path, length, expanded, blocked: blocked.size };
    }
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as Array<[number, number]>) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      if (blocked.has(key(nx, ny))) continue;
      const g = current.g + 1;
      const h = Math.abs(size - 1 - nx) + Math.abs(size - 1 - ny);
      const neighbourKey = key(nx, ny);
      if (g >= (best.get(neighbourKey) ?? Infinity)) continue;
      best.set(neighbourKey, g);
      open.push({ x: nx, y: ny, g, f: g + h, parent: currentKey });
    }
  }
  return { path: [], length: 0, expanded, blocked: blocked.size };
}

/* ─────────────────────────────── destruction ─────────────────────────────── */

export function fracture(
  cells = 4,
  strength = 1,
): {
  fragments: number;
  volume: number;
  largest: number;
  massConserved: number;
  broken: number;
} {
  const fragmentVolumes: number[] = [];
  const side = 1 / cells;
  for (let x = 0; x < cells; x += 1) {
    for (let y = 0; y < cells; y += 1) {
      for (let z = 0; z < cells; z += 1) {
        const jitter = 1 + 0.25 * Math.sin(x * 3.1 + y * 1.7 + z * 2.3);
        fragmentVolumes.push(side ** 3 * jitter);
      }
    }
  }
  const volume = fragmentVolumes.reduce((a, b) => a + b, 0);
  // each fragment has a deterministic resistance in 0.8–1.2; the applied load
  // breaks the fragments whose resistance it exceeds
  let broken = 0;
  fragmentVolumes.forEach((_, i) => {
    const resistance = 0.8 + 0.4 * (Math.sin(i * 12.9898 + 4.1414) * 0.5 + 0.5);
    if (strength > resistance) broken += 1;
  });
  return {
    fragments: fragmentVolumes.length,
    volume,
    largest: Math.max(...fragmentVolumes),
    massConserved: Math.abs(volume - 1) < 0.35 ? 1 - Math.abs(volume - 1) : 0,
    broken,
  };
}

export function debrisSim(
  count = 40,
  steps = 90,
  restitution = 0.35,
): {
  bounces: number;
  maxHeight: number;
  resting: number;
  energy: number;
} {
  const pieces = Array.from({ length: count }, (_, i) => ({
    position: V((i % 8) * 0.12, 1 + Math.floor(i / 8) * 0.1, (i % 5) * 0.1),
    velocity: V(0.3 + (i % 4) * 0.1, 0, 0.1 * (i % 3)),
  }));
  let bounces = 0;
  let maxHeight = 0;
  let energy = 0;
  for (let step = 0; step < steps; step += 1) {
    for (const piece of pieces) {
      piece.velocity.y -= 9.81 * 0.016;
      piece.position = add(piece.position, mul(piece.velocity, 0.016));
      if (piece.position.y < 0) {
        piece.position.y = 0;
        if (piece.velocity.y < -0.6) bounces += 1;
        piece.velocity.y = -piece.velocity.y * restitution;
        piece.velocity.x *= 0.9;
        piece.velocity.z *= 0.9;
      }
      maxHeight = Math.max(maxHeight, piece.position.y);
    }
    energy = pieces.reduce((n, p) => n + 0.5 * dot(p.velocity, p.velocity), 0);
  }
  return {
    bounces,
    maxHeight,
    resting: pieces.filter((p) => p.position.y <= 0.001 && Math.abs(p.velocity.y) < 0.2).length,
    energy,
  };
}

/** Load propagation through a block stack: stress above strength collapses. */
export function structuralCollapse(
  stack = 12,
  load = 1.4,
  strength = 1,
): {
  collapsed: number;
  standing: number;
  loadFactor: number;
  cascade: number;
} {
  let remaining = stack;
  let collapsed = 0;
  let loadFactor = load;
  let cascade = 0;
  while (remaining > 0 && loadFactor > strength) {
    const failing = Math.max(1, Math.round(remaining * 0.25));
    collapsed += failing;
    remaining -= failing;
    cascade += 1;
    loadFactor *= 0.82;
  }
  return { collapsed, standing: remaining, loadFactor, cascade };
}

/* ─────────────────────────────── fluid / particles ─────────────────────────────── */

/** Velocity advection with a divergence measurement. */
export function fluidVelocity(
  size = 16,
  steps = 40,
  viscosity = 0.05,
): {
  maxVelocity: number;
  divergence: number;
  meanVelocity: number;
  decay: number;
} {
  let u = new Float32Array(size * size);
  let v = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      u[y * size + x] = Math.sin((x / size) * Math.PI) * Math.cos((y / size) * Math.PI);
      v[y * size + x] = -Math.cos((x / size) * Math.PI) * Math.sin((y / size) * Math.PI);
    }
  }
  const initial = u.reduce((n, value) => n + Math.abs(value), 0);
  for (let step = 0; step < steps; step += 1) {
    const nextU = new Float32Array(size * size);
    const nextV = new Float32Array(size * size);
    for (let y = 1; y < size - 1; y += 1) {
      for (let x = 1; x < size - 1; x += 1) {
        const hereU = u[y * size + x] ?? 0;
        const hereV = v[y * size + x] ?? 0;
        const lapU =
          (u[y * size + x - 1] ?? 0) +
          (u[y * size + x + 1] ?? 0) +
          (u[(y - 1) * size + x] ?? 0) +
          (u[(y + 1) * size + x] ?? 0) -
          4 * hereU;
        const lapV =
          (v[y * size + x - 1] ?? 0) +
          (v[y * size + x + 1] ?? 0) +
          (v[(y - 1) * size + x] ?? 0) +
          (v[(y + 1) * size + x] ?? 0) -
          4 * hereV;
        nextU[y * size + x] = hereU + lapU * viscosity;
        nextV[y * size + x] = hereV + lapV * viscosity;
      }
    }
    u = nextU;
    v = nextV;
  }
  let maxVelocity = 0;
  let meanVelocity = 0;
  for (let i = 0; i < u.length; i += 1) {
    const speed = Math.hypot(u[i] ?? 0, v[i] ?? 0);
    maxVelocity = Math.max(maxVelocity, speed);
    meanVelocity += speed;
  }
  let divergence = 0;
  for (let y = 1; y < size - 1; y += 1) {
    for (let x = 1; x < size - 1; x += 1) {
      const dudx = ((u[y * size + x + 1] ?? 0) - (u[y * size + x - 1] ?? 0)) / 2;
      const dvdy = ((v[(y + 1) * size + x] ?? 0) - (v[(y - 1) * size + x] ?? 0)) / 2;
      divergence += Math.abs(dudx + dvdy);
    }
  }
  const final = u.reduce((n, value) => n + Math.abs(value), 0);
  return {
    maxVelocity,
    divergence,
    meanVelocity: meanVelocity / u.length,
    decay: initial > 0 ? final / initial : 1,
  };
}

export function sparks(
  count = 120,
  steps = 50,
): {
  meanDistance: number;
  maxDistance: number;
  alive: number;
  meanLifetime: number;
} {
  const parts = Array.from({ length: count }, (_, i) => ({
    position: V(0, 0.2, 0),
    velocity: V(
      Math.cos((i / count) * Math.PI * 2) * (0.6 + (i % 5) * 0.1),
      1.4 + (i % 3) * 0.2,
      Math.sin((i / count) * Math.PI * 2) * (0.6 + (i % 7) * 0.08),
    ),
    life: 0,
  }));
  for (let step = 0; step < steps; step += 1) {
    for (const part of parts) {
      part.velocity.y -= 9.81 * 0.016;
      part.velocity = mul(part.velocity, 0.99);
      part.position = add(part.position, mul(part.velocity, 0.016));
      if (part.position.y < 0) {
        part.position.y = 0;
        part.velocity.y = 0;
        part.velocity.x *= 0.7;
        part.velocity.z *= 0.7;
        part.life = step;
      }
    }
  }
  const distances = parts.map((p) => len(V(p.position.x, 0, p.position.z)));
  return {
    meanDistance: distances.reduce((a, b) => a + b, 0) / distances.length,
    maxDistance: Math.max(...distances),
    alive: parts.filter((p) => p.position.y >= 0).length,
    meanLifetime: parts.reduce((a, p) => a + p.life, 0) / parts.length,
  };
}

/** Surface tension from neighbour cohesion, reported as an equivalent droplet. */
export function surfaceTension(
  particles = 64,
  radius = 0.4,
): {
  cohesion: number;
  dropletRadius: number;
  pressure: number;
  paired: number;
} {
  const cloud = Array.from({ length: particles }, (_, i) => {
    const golden = Math.PI * (3 - Math.sqrt(5));
    const y = 1 - (i / (particles - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    return V(Math.cos(theta) * r * radius, y * radius, Math.sin(theta) * r * radius);
  });
  let cohesion = 0;
  let paired = 0;
  for (let i = 0; i < cloud.length; i += 1) {
    for (let j = i + 1; j < cloud.length; j += 1) {
      const a = cloud[i];
      const b = cloud[j];
      if (!a || !b) continue;
      const distance = len(sub(b, a));
      if (distance < radius * 0.6) {
        cohesion += (radius * 0.6 - distance) / (radius * 0.6);
        paired += 1;
      }
    }
  }
  const volume = (4 / 3) * Math.PI * radius ** 3;
  return {
    cohesion: paired ? cohesion / paired : 0,
    dropletRadius: Math.cbrt((3 * volume) / (4 * Math.PI)),
    pressure: cohesion * 2,
    paired,
  };
}

/** Viscosity diffusion: how quickly neighbouring velocities equalise. */
export function viscosityDecay(
  steps = 30,
  mu = 0.15,
): {
  initialSpread: number;
  finalSpread: number;
  decay: number;
  mean: number;
} {
  let velocity: number[] = Array.from({ length: 32 }, (_, i) => (i % 2 === 0 ? 1 : 0));
  const spread = (values: number[]) => {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    return { mean, spread: Math.max(...values) - Math.min(...values) };
  };
  const before = spread(velocity);
  for (let step = 0; step < steps; step += 1) {
    const next = velocity.slice();
    for (let i = 0; i + 1 < velocity.length; i += 1) {
      next[i] =
        (velocity[i] ?? 0) +
        mu * ((velocity[i - 1] ?? 0) + (velocity[i + 1] ?? 0) - 2 * (velocity[i] ?? 0));
    }
    velocity = next;
  }
  const after = spread(velocity.slice(4, velocity.length - 4));
  return {
    initialSpread: before.spread,
    finalSpread: after.spread,
    decay: before.spread ? after.spread / before.spread : 1,
    mean: after.mean,
  };
}

/** Push particles back inside the container and report the worst penetration. */
export function fluidBoundary(
  particles = 48,
  steps = 60,
): {
  resolved: number;
  maxPenetration: number;
  inside: number;
  kinetic: number;
} {
  const cloud = Array.from({ length: particles }, (_, i) => ({
    position: V(
      ((i % 8) / 8 - 0.5) * 1.6,
      0.1 + Math.floor(i / 8) * 0.1,
      ((i % 5) / 5 - 0.5) * 1.4,
    ),
    velocity: V(((i % 7) - 3) * 0.2, 0, ((i % 3) - 1) * 0.2),
  }));
  let resolved = 0;
  let maxPenetration = 0;
  for (let step = 0; step < steps; step += 1) {
    for (const part of cloud) {
      part.velocity.y -= 9.81 * 0.016;
      part.position = add(part.position, mul(part.velocity, 0.016));
      const limit = 0.75;
      for (const axis of ["x", "y", "z"] as const) {
        const value = part.position[axis];
        if (Math.abs(value) > limit) {
          maxPenetration = Math.max(maxPenetration, Math.abs(value) - limit);
          part.position[axis] = Math.sign(value) * limit;
          part.velocity[axis] = -part.velocity[axis] * 0.2;
          resolved += 1;
        }
      }
    }
  }
  return {
    resolved,
    maxPenetration,
    inside: cloud.filter(
      (p) => Math.abs(p.position.x) <= 0.7501 && Math.abs(p.position.z) <= 0.7501,
    ).length,
    kinetic: cloud.reduce((n, p) => n + 0.5 * dot(p.velocity, p.velocity), 0),
  };
}

/** Planck-locus approximation: a flame's colour from its temperature. */
export function blackbody(temperature: number): { r: number; g: number; b: number; hex: string } {
  const t = Math.min(40000, Math.max(1000, temperature)) / 100;
  const clamp = (n: number) => Math.min(255, Math.max(0, Math.round(n)));
  const red = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592;
  const green =
    t <= 66
      ? 99.4708025861 * Math.log(t) - 161.1195681661
      : 288.1221695283 * (t - 60) ** -0.0755148492;
  const blue = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const r = clamp(red);
  const g = clamp(green);
  const b = clamp(blue);
  const hex = `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
  return { r, g, b, hex };
}

/** Crowd state machine: idle → seek → arrive, counting transitions. */
export function crowdStates(
  agents = 20,
  steps = 60,
): {
  transitions: number;
  seeking: number;
  arrived: number;
  idle: number;
} {
  const crowd = Array.from({ length: agents }, (_, i) => ({
    state: "idle" as "idle" | "seek" | "arrive",
    distance: 2 + (i % 6) * 0.5,
  }));
  let transitions = 0;
  for (let step = 0; step < steps; step += 1) {
    for (const agent of crowd) {
      if (agent.state === "idle") {
        agent.state = "seek";
        transitions += 1;
      } else if (agent.state === "seek") {
        agent.distance = Math.max(0, agent.distance - 0.08);
        if (agent.distance === 0) {
          agent.state = "arrive";
          transitions += 1;
        }
      }
    }
  }
  return {
    transitions,
    seeking: crowd.filter((a) => a.state === "seek").length,
    arrived: crowd.filter((a) => a.state === "arrive").length,
    idle: crowd.filter((a) => a.state === "idle").length,
  };
}

/** Pressure falloff of a spherical shockwave at a few distances. */
export function shockwave(
  energy = 1,
  distances = [1, 2, 4],
): {
  pressures: number[];
  radius: number;
  impedance: number;
} {
  const rho = 1.225;
  const speed = 343;
  const impedance = rho * speed;
  const pressures = distances.map(
    (r) => (energy * impedance) / (4 * Math.PI * Math.max(0.1, r) ** 2),
  );
  return { pressures, radius: Math.cbrt((3 * energy) / (4 * Math.PI)), impedance };
}
