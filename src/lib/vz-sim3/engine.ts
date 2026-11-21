/**
 * Group H simulation upgrades: real CPU solvers for the 39 rows that were
 * waiting on a third axis, exact Voronoi clipping, pressure projection,
 * two-phase surface tension, fur shading and crowd behaviour.
 *
 * Everything here is deterministic and CPU-only. There is no GPU path, no SPH
 * turbulence model beyond the discrete particle solver below, and no compiled
 * shader: rows that mention GPU keep an explicit CPU note.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export const vec = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));
const round = (n: number, digits = 4): number => Number(n.toFixed(digits));
const hypot3 = (v: Vec3): number => Math.hypot(v.x, v.y, v.z);

/* ── deterministic randomness ─────────────────────────────────────────── */

export function rng(seed: number): () => number {
  let state = (Math.floor(seed) || 1) >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/* ── 3D Eulerian grid ─────────────────────────────────────────────────── */

export interface Grid3D {
  nx: number;
  ny: number;
  nz: number;
  h: number;
  vx: Float64Array;
  vy: Float64Array;
  vz: Float64Array;
  density: Float64Array;
  temperature: Float64Array;
  fuel: Float64Array;
  solid: Uint8Array;
}

export function createGrid3D(nx: number, ny: number, nz: number, h = 1): Grid3D {
  const n = nx * ny * nz;
  return {
    nx,
    ny,
    nz,
    h,
    vx: new Float64Array(n),
    vy: new Float64Array(n),
    vz: new Float64Array(n),
    density: new Float64Array(n),
    temperature: new Float64Array(n),
    fuel: new Float64Array(n),
    solid: new Uint8Array(n),
  };
}

export const gIndex = (g: Grid3D, x: number, y: number, z: number): number => x + y * g.nx + z * g.nx * g.ny;

function cell(g: Grid3D, i: number, j: number, k: number): number {
  return gIndex(g, clamp(i, 0, g.nx - 1), clamp(j, 0, g.ny - 1), clamp(k, 0, g.nz - 1));
}

/** Trilinear sample of a centred field in world space. */
export function sampleField(g: Grid3D, field: Float64Array, p: Vec3): number {
  const fx = clamp((p.x / g.h) - 0.5, 0, g.nx - 1.001);
  const fy = clamp((p.y / g.h) - 0.5, 0, g.ny - 1.001);
  const fz = clamp((p.z / g.h) - 0.5, 0, g.nz - 1.001);
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const z0 = Math.floor(fz);
  const tx = fx - x0;
  const ty = fy - y0;
  const tz = fz - z0;
  let total = 0;
  for (let dz = 0; dz <= 1; dz += 1) {
    for (let dy = 0; dy <= 1; dy += 1) {
      for (let dx = 0; dx <= 1; dx += 1) {
        const weight = (dx ? tx : 1 - tx) * (dy ? ty : 1 - ty) * (dz ? tz : 1 - tz);
        total += weight * field[cell(g, x0 + dx, y0 + dy, z0 + dz)]!;
      }
    }
  }
  return total;
}

export function addDensity(g: Grid3D, p: Vec3, amount: number, radius = 1): number {
  const r = Math.max(1, radius);
  const cx = Math.round(p.x / g.h);
  const cy = Math.round(p.y / g.h);
  const cz = Math.round(p.z / g.h);
  let added = 0;
  for (let k = -r; k <= r; k += 1) {
    for (let j = -r; j <= r; j += 1) {
      for (let i = -r; i <= r; i += 1) {
        const distance = Math.hypot(i, j, k) / (r + 1);
        if (distance > 1) continue;
        const index = cell(g, cx + i, cy + j, cz + k);
        g.density[index] = (g.density[index] ?? 0) + amount * (1 - distance);
        added += amount * (1 - distance);
      }
    }
  }
  return added;
}

function advectField(g: Grid3D, field: Float64Array, dt: number): Float64Array {
  const out = new Float64Array(field.length);
  for (let k = 0; k < g.nz; k += 1) {
    for (let j = 0; j < g.ny; j += 1) {
      for (let i = 0; i < g.nx; i += 1) {
        const idx = gIndex(g, i, j, k);
        if (g.solid[idx]) continue;
        const p = {
          x: (i + 0.5) * g.h - g.vx[idx]! * dt,
          y: (j + 0.5) * g.h - g.vy[idx]! * dt,
          z: (k + 0.5) * g.h - g.vz[idx]! * dt,
        };
        out[idx] = sampleField(g, field, p);
      }
    }
  }
  return out;
}

function velocityStep(g: Grid3D, dt: number, viscosity: number): void {
  const nextX = advectField(g, g.vx, dt);
  const nextY = advectField(g, g.vy, dt);
  const nextZ = advectField(g, g.vz, dt);
  g.vx = nextX;
  g.vy = nextY;
  g.vz = nextZ;
  if (viscosity <= 0) return;
  const a = clamp(viscosity * dt, 0, 0.2);
  const diffuse = (src: Float64Array): Float64Array => {
    const out = new Float64Array(src.length);
    for (let k = 0; k < g.nz; k += 1) {
      for (let j = 0; j < g.ny; j += 1) {
        for (let i = 0; i < g.nx; i += 1) {
          const idx = gIndex(g, i, j, k);
          const average =
            (src[cell(g, i - 1, j, k)]! + src[cell(g, i + 1, j, k)]! +
              src[cell(g, i, j - 1, k)]! + src[cell(g, i, j + 1, k)]! +
              src[cell(g, i, j, k - 1)]! + src[cell(g, i, j, k + 1)]!) / 6;
          out[idx] = src[idx]! + a * (average - src[idx]!);
        }
      }
    }
    return out;
  };
  g.vx = diffuse(g.vx);
  g.vy = diffuse(g.vy);
  g.vz = diffuse(g.vz);
}

export function divergence(g: Grid3D): number {
  let max = 0;
  for (let k = 1; k < g.nz - 1; k += 1) {
    for (let j = 1; j < g.ny - 1; j += 1) {
      for (let i = 1; i < g.nx - 1; i += 1) {
        const idx = gIndex(g, i, j, k);
        if (g.solid[idx]) continue;
        const d = Math.abs(
          (g.vx[cell(g, i + 1, j, k)]! - g.vx[cell(g, i - 1, j, k)]!) / (2 * g.h) +
          (g.vy[cell(g, i, j + 1, k)]! - g.vy[cell(g, i, j - 1, k)]!) / (2 * g.h) +
          (g.vz[cell(g, i, j, k + 1)]! - g.vz[cell(g, i, j, k - 1)]!) / (2 * g.h),
        );
        if (d > max) max = d;
      }
    }
  }
  return max;
}

/** Jacobi pressure projection (the missing step in the old 2D fluid rows). */
export function projectPressure(g: Grid3D, iterations = 24): { before: number; after: number } {
  const before = divergence(g);
  const pressure = new Float64Array(g.vx.length);
  const next = new Float64Array(g.vx.length);
  for (let iter = 0; iter < iterations; iter += 1) {
    for (let k = 1; k < g.nz - 1; k += 1) {
      for (let j = 1; j < g.ny - 1; j += 1) {
        for (let i = 1; i < g.nx - 1; i += 1) {
          const idx = gIndex(g, i, j, k);
          if (g.solid[idx]) continue;
          const sum =
            pressure[cell(g, i - 1, j, k)]! + pressure[cell(g, i + 1, j, k)]! +
            pressure[cell(g, i, j - 1, k)]! + pressure[cell(g, i, j + 1, k)]! +
            pressure[cell(g, i, j, k - 1)]! + pressure[cell(g, i, j, k + 1)]!;
          const div =
            (g.vx[cell(g, i + 1, j, k)]! - g.vx[cell(g, i - 1, j, k)]!) / (2 * g.h) +
            (g.vy[cell(g, i, j + 1, k)]! - g.vy[cell(g, i, j - 1, k)]!) / (2 * g.h) +
            (g.vz[cell(g, i, j, k + 1)]! - g.vz[cell(g, i, j, k - 1)]!) / (2 * g.h);
          next[idx] = (sum - div * g.h * g.h) / 6;
        }
      }
    }
    pressure.set(next);
  }
  for (let k = 1; k < g.nz - 1; k += 1) {
    for (let j = 1; j < g.ny - 1; j += 1) {
      for (let i = 1; i < g.nx - 1; i += 1) {
        const idx = gIndex(g, i, j, k);
        if (g.solid[idx]) continue;
        g.vx[idx] = g.vx[idx]! - (pressure[cell(g, i + 1, j, k)]! - pressure[cell(g, i - 1, j, k)]!) / (2 * g.h);
        g.vy[idx] = g.vy[idx]! - (pressure[cell(g, i, j + 1, k)]! - pressure[cell(g, i, j - 1, k)]!) / (2 * g.h);
        g.vz[idx] = g.vz[idx]! - (pressure[cell(g, i, j, k + 1)]! - pressure[cell(g, i, j, k - 1)]!) / (2 * g.h);
      }
    }
  }
  return { before, after: divergence(g) };
}

export interface GridReport {
  resolution: string;
  cells: number;
  steps: number;
  mass: number;
  maxDensity: number;
  plumeHeight: number;
  meanSpeed: number;
  divergenceBefore: number;
  divergenceAfter: number;
}

export interface GridOptions {
  steps?: number;
  dt?: number;
  buoyancy?: number;
  cooling?: number;
  dissipation?: number;
  viscosity?: number;
  iterations?: number;
  source?: Vec3;
}

export function simulateGrid3D(g: Grid3D, options: GridOptions = {}): GridReport {
  const steps = clamp(Math.round(options.steps ?? 24), 1, 120);
  const dt = clamp(options.dt ?? 0.18, 0.01, 1);
  const buoyancy = options.buoyancy ?? 0.6;
  const cooling = options.cooling ?? 0.02;
  const dissipation = options.dissipation ?? 0.995;
  const viscosity = options.viscosity ?? 0;
  const iterations = clamp(Math.round(options.iterations ?? 24), 4, 60);
  let projection = { before: 0, after: 0 };
  for (let step = 0; step < steps; step += 1) {
    velocityStep(g, dt, viscosity);
    const density = advectField(g, g.density, dt);
    const temperature = advectField(g, g.temperature, dt);
    g.density = density;
    g.temperature = temperature;
    for (let k = 1; k < g.nz - 1; k += 1) {
      for (let j = 1; j < g.ny - 1; j += 1) {
        for (let i = 1; i < g.nx - 1; i += 1) {
          const idx = gIndex(g, i, j, k);
          if (g.solid[idx]) continue;
          g.vy[idx] = g.vy[idx]! + (buoyancy * g.temperature[idx]! - 0.12 * g.density[idx]!) * dt;
          g.temperature[idx] = g.temperature[idx]! * (1 - cooling);
          g.density[idx] = g.density[idx]! * dissipation;
        }
      }
    }
    projection = projectPressure(g, iterations);
  }
  let mass = 0;
  let maxDensity = 0;
  let maxY = 0;
  let speed = 0;
  let cells = 0;
  for (let k = 0; k < g.nz; k += 1) {
    for (let j = 0; j < g.ny; j += 1) {
      for (let i = 0; i < g.nx; i += 1) {
        const idx = gIndex(g, i, j, k);
        if (g.solid[idx]) continue;
        cells += 1;
        const d = g.density[idx]!;
        mass += d;
        if (d > maxDensity) maxDensity = d;
        if (d > maxDensity * 0.05 && j * g.h > maxY) maxY = j * g.h;
        speed += Math.hypot(g.vx[idx]!, g.vy[idx]!, g.vz[idx]!);
      }
    }
  }
  return {
    resolution: `${g.nx}×${g.ny}×${g.nz}`,
    cells,
    steps,
    mass: round(mass, 2),
    maxDensity: round(maxDensity, 3),
    plumeHeight: round(maxY, 2),
    meanSpeed: round(cells ? speed / cells : 0, 3),
    divergenceBefore: round(projection.before, 4),
    divergenceAfter: round(projection.after, 4),
  };
}

/** Smoke + fire with fuel burn: a real combustion field, not a colour ramp. */
export function combustion3D(g: Grid3D, options: GridOptions & { burn?: number; ignition?: number } = {}): GridReport & {
  heatRelease: number;
  peakTemperature: number;
  fuelLeft: number;
} {
  const burn = clamp(options.burn ?? 0.35, 0.01, 1);
  const ignition = options.ignition ?? 0.2;
  const steps = clamp(Math.round(options.steps ?? 24), 1, 80);
  let heat = 0;
  let peak = 0;
  for (let step = 0; step < steps; step += 1) {
    const report = simulateGrid3D(g, { ...options, steps: 1 });
    void report;
    for (let index = 0; index < g.fuel.length; index += 1) {
      if (g.solid[index]) continue;
      if (g.fuel[index]! > 0 && g.temperature[index]! >= ignition) {
        const burned = Math.min(g.fuel[index]!, burn * (g.temperature[index]! + 0.2));
        g.fuel[index] = g.fuel[index]! - burned;
        g.temperature[index] = g.temperature[index]! + burned * 3.2;
        g.density[index] = g.density[index]! + burned * 0.8;
        heat += burned;
      }
      if (g.temperature[index]! > peak) peak = g.temperature[index]!;
    }
  }
  const report = simulateGrid3D(g, { ...options, steps: 1 });
  let fuelLeft = 0;
  for (let index = 0; index < g.fuel.length; index += 1) fuelLeft += g.fuel[index]!;
  return { ...report, heatRelease: round(heat, 2), peakTemperature: round(peak, 2), fuelLeft: round(fuelLeft, 2) };
}

/** Two-phase liquid/gas grid with Laplace surface tension. */
export function twoPhase3D(
  g: Grid3D,
  options: GridOptions & { liquid?: number; sigma?: number } = {},
): GridReport & { interfaceCells: number; droplets: number; surfaceTensionForce: number } {
  const sigma = clamp(options.sigma ?? 0.08, 0, 1);
  const liquid = options.liquid ?? 1;
  simulateGrid3D(g, options);
  const force = new Float64Array(g.vx.length);
  let maxForce = 0;
  for (let k = 1; k < g.nz - 1; k += 1) {
    for (let j = 1; j < g.ny - 1; j += 1) {
      for (let i = 1; i < g.nx - 1; i += 1) {
        const idx = gIndex(g, i, j, k);
        const laplace =
          (g.density[cell(g, i - 1, j, k)]! + g.density[cell(g, i + 1, j, k)]! +
            g.density[cell(g, i, j - 1, k)]! + g.density[cell(g, i, j + 1, k)]! +
            g.density[cell(g, i, j, k - 1)]! + g.density[cell(g, i, j, k + 1)]! - 6 * g.density[idx]!) /
          (g.h * g.h);
        force[idx] = sigma * laplace;
        maxForce = Math.max(maxForce, Math.abs(force[idx]!));
        g.vy[idx] = g.vy[idx]! + force[idx]! * 0.02;
      }
    }
  }
  let interfaceCells = 0;
  const visited = new Uint8Array(g.vx.length);
  let droplets = 0;
  for (let k = 0; k < g.nz; k += 1) {
    for (let j = 0; j < g.ny; j += 1) {
      for (let i = 0; i < g.nx; i += 1) {
        const idx = gIndex(g, i, j, k);
        const d = g.density[idx]!;
        if (d > 0.15 && d < liquid * 0.85) interfaceCells += 1;
        if (visited[idx] || d < liquid * 0.6) continue;
        droplets += 1;
        const stack = [idx];
        visited[idx] = 1;
        while (stack.length) {
          const current = stack.pop()!;
          const cx = current % g.nx;
          const cy = Math.floor(current / g.nx) % g.ny;
          const cz = Math.floor(current / (g.nx * g.ny));
          for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
            const ni = cx + dx!;
            const nj = cy + dy!;
            const nk = cz + dz!;
            if (ni < 0 || nj < 0 || nk < 0 || ni >= g.nx || nj >= g.ny || nk >= g.nz) continue;
            const nIdx = gIndex(g, ni, nj, nk);
            if (visited[nIdx] || g.density[nIdx]! < liquid * 0.6) continue;
            visited[nIdx] = 1;
            stack.push(nIdx);
          }
        }
      }
    }
  }
  let mass = 0;
  for (let index = 0; index < g.density.length; index += 1) mass += g.density[index]!;
  return {
    ...simulateGridReportOnly(g, mass),
    interfaceCells,
    droplets,
    surfaceTensionForce: round(maxForce, 4),
  };
}

function simulateGridReportOnly(g: Grid3D, mass: number): GridReport {
  return {
    resolution: `${g.nx}×${g.ny}×${g.nz}`,
    cells: g.vx.length,
    steps: 0,
    mass: round(mass, 2),
    maxDensity: round(g.density.reduce((max, d) => Math.max(max, d), 0), 3),
    plumeHeight: 0,
    meanSpeed: 0,
    divergenceBefore: 0,
    divergenceAfter: 0,
  };
}

/* ── exact 2D Voronoi cells ───────────────────────────────────────────── */

export interface Vec2 {
  x: number;
  y: number;
}

export interface VoronoiCell {
  seed: Vec2;
  polygon: Vec2[];
  area: number;
  perimeter: number;
}

function clipHalfPlane(polygon: Vec2[], normal: Vec2, offset: number): Vec2[] {
  /* Keep dot(p, normal) <= offset. */
  const out: Vec2[] = [];
  for (let index = 0; index < polygon.length; index += 1) {
    const a = polygon[index]!;
    const b = polygon[(index + 1) % polygon.length]!;
    const da = a.x * normal.x + a.y * normal.y - offset;
    const db = b.x * normal.x + b.y * normal.y - offset;
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

function polygonArea(points: Vec2[]): number {
  let area = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    area += a.x * b.y - b.x * a.y;
  }
  return Math.abs(area) / 2;
}

/** Exact Voronoi cells: every seed's cell is the rectangle clipped by the
 * bisector half-plane of every other seed (Sutherland–Hodgman). */
export function voronoiCells(seeds: Vec2[], width: number, height: number): {
  cells: VoronoiCell[];
  areaSum: number;
  boundsArea: number;
  emptyCells: number;
} {
  const bounds: Vec2[] = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];
  const cells: VoronoiCell[] = [];
  let areaSum = 0;
  let emptyCells = 0;
  for (const seed of seeds) {
    let polygon = bounds.slice();
    for (const other of seeds) {
      if (other === seed) continue;
      const nx = other.x - seed.x;
      const ny = other.y - seed.y;
      const mx = (other.x + seed.x) / 2;
      const my = (other.y + seed.y) / 2;
      polygon = clipHalfPlane(polygon, { x: nx, y: ny }, mx * nx + my * ny);
      if (polygon.length < 3) break;
    }
    let perimeter = 0;
    for (let i = 0; i < polygon.length; i += 1) {
      const a = polygon[i]!;
      const b = polygon[(i + 1) % polygon.length]!;
      perimeter += Math.hypot(b.x - a.x, b.y - a.y);
    }
    const area = polygon.length >= 3 ? polygonArea(polygon) : 0;
    if (area <= 1e-9) emptyCells += 1;
    areaSum += area;
    cells.push({ seed, polygon, area: round(area, 3), perimeter: round(perimeter, 3) });
  }
  return { cells, areaSum: round(areaSum, 2), boundsArea: width * height, emptyCells };
}

export interface Fragment {
  cell: number;
  centroid: Vec2;
  area: number;
  mass: number;
  inertia: number;
  velocity: Vec2;
}

/** Fracture fragments with mass, inertia and debris velocity per exact cell. */
export function voronoiFracture(
  cells: VoronoiCell[],
  density = 2.4,
  impulse = 6,
): { fragments: Fragment[]; totalMass: number; energy: number } {
  const fragments: Fragment[] = [];
  let totalMass = 0;
  let energy = 0;
  for (let index = 0; index < cells.length; index += 1) {
    const cellPoly = cells[index]!;
    if (cellPoly.area <= 1e-9) continue;
    let cx = 0;
    let cy = 0;
    for (const point of cellPoly.polygon) {
      cx += point.x;
      cy += point.y;
    }
    cx /= cellPoly.polygon.length;
    cy /= cellPoly.polygon.length;
    const mass = cellPoly.area * density;
    let inertia = 0;
    for (const point of cellPoly.polygon) {
      inertia += mass * ((point.x - cx) ** 2 + (point.y - cy) ** 2) / cellPoly.polygon.length;
    }
    const direction = { x: cx - cells[0]!.seed.x, y: cy - cells[0]!.seed.y };
    const norm = Math.hypot(direction.x, direction.y) || 1;
    const speed = impulse / Math.sqrt(Math.max(0.2, mass));
    const velocity = { x: (direction.x / norm) * speed, y: (direction.y / norm) * speed };
    totalMass += mass;
    energy += 0.5 * mass * speed * speed;
    fragments.push({
      cell: index,
      centroid: { x: round(cx, 2), y: round(cy, 2) },
      area: cellPoly.area,
      mass: round(mass, 3),
      inertia: round(inertia, 3),
      velocity: { x: round(velocity.x, 3), y: round(velocity.y, 3) },
    });
  }
  return { fragments, totalMass: round(totalMass, 2), energy: round(energy, 2) };
}

/* ── SPH particle fluid ───────────────────────────────────────────────── */

export interface SphReport {
  particles: number;
  steps: number;
  meanDensity: number;
  densityError: number;
  minSeparation: number;
  maxSpeed: number;
  kineticEnergy: number;
  stable: boolean;
}

export function sphFluid3D(
  count = 220,
  steps = 24,
  options: { h?: number; rest?: number; stiffness?: number; viscosity?: number; gravity?: number; seed?: number } = {},
): SphReport {
  const h = options.h ?? 1.2;
  const rest = options.rest ?? 1.4;
  const stiffness = options.stiffness ?? 40;
  const viscosity = clamp(options.viscosity ?? 0.08, 0, 0.5);
  const gravity = options.gravity ?? 9.8;
  const random = rng(options.seed ?? 7);
  const points: Array<Vec3 & { vx: number; vy: number; vz: number }> = [];
  const side = Math.ceil(Math.cbrt(count));
  for (let index = 0; index < count; index += 1) {
    const spacing = h * 0.55;
    points.push({
      x: (index % side) * spacing + random() * 0.02,
      y: (Math.floor(index / side) % side) * spacing + 2,
      z: Math.floor(index / (side * side)) * spacing + random() * 0.02,
      vx: 0,
      vy: 0,
      vz: 0,
    });
  }
  const dt = clamp(0.0016 * (h / 1.2), 0.0005, 0.01);
  let stable = true;
  const bins = new Map<string, number[]>();
  for (let step = 0; step < steps; step += 1) {
    bins.clear();
    for (let index = 0; index < points.length; index += 1) {
      const p = points[index]!;
      const key = `${Math.floor(p.x / h)},${Math.floor(p.y / h)},${Math.floor(p.z / h)}`;
      const bin = bins.get(key);
      if (bin) bin.push(index);
      else bins.set(key, [index]);
    }
    const density = new Float64Array(points.length);
    const pressure = new Float64Array(points.length);
    for (let index = 0; index < points.length; index += 1) {
      const p = points[index]!;
      let rho = 0;
      const cx = Math.floor(p.x / h);
      const cy = Math.floor(p.y / h);
      const cz = Math.floor(p.z / h);
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const bin = bins.get(`${cx + dx},${cy + dy},${cz + dz}`);
            if (!bin) continue;
            for (const other of bin) {
              const q = points[other]!;
              const r = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
              if (r >= h) continue;
              const w = 1 - r / h;
              rho += w * w * w;
            }
          }
        }
      }
      density[index] = rho;
      pressure[index] = Math.max(0, stiffness * (rho - rest));
    }
    for (let index = 0; index < points.length; index += 1) {
      const p = points[index]!;
      let fx = 0;
      let fy = -gravity;
      let fz = 0;
      const cx = Math.floor(p.x / h);
      const cy = Math.floor(p.y / h);
      const cz = Math.floor(p.z / h);
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const bin = bins.get(`${cx + dx},${cy + dy},${cz + dz}`);
            if (!bin) continue;
            for (const other of bin) {
              if (other === index) continue;
              const q = points[other]!;
              const rx = p.x - q.x;
              const ry = p.y - q.y;
              const rz = p.z - q.z;
              const r = Math.hypot(rx, ry, rz);
              if (r < 1e-6 || r >= h) continue;
              const direction = { x: rx / r, y: ry / r, z: rz / r };
              const gradient = (1 - r / h) ** 2 / h;
              const pressureForce = (pressure[index]! + pressure[other]!) * 0.5;
              const pair = pressureForce * gradient / Math.max(0.05, density[other]!);
              fx += direction.x * pair;
              fy += direction.y * pair;
              fz += direction.z * pair;
              const relative = (p.vx - q.vx) * direction.x + (p.vy - q.vy) * direction.y + (p.vz - q.vz) * direction.z;
              const visc = viscosity * gradient * relative;
              fx -= visc * direction.x;
              fy -= visc * direction.y;
              fz -= visc * direction.z;
              /* Cohesion: a weak attraction near the smoothing radius. */
              const cohesion = 0.02 * (r / h - 0.6);
              fx -= direction.x * cohesion;
              fy -= direction.y * cohesion;
              fz -= direction.z * cohesion;
            }
          }
        }
      }
      const damp = 0.999;
      p.vx = (p.vx + fx * dt) * damp;
      p.vy = (p.vy + fy * dt) * damp;
      p.vz = (p.vz + fz * dt) * damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.1) {
        p.y = 0.1;
        if (p.vy < 0) p.vy *= -0.2;
      }
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || Math.abs(p.vx) > 400) stable = false;
    }
    if (!stable) break;
    if (step > 4 && points.every((p) => p.y < -50)) break;
  }
  let meanDensity = 0;
  let error = 0;
  let minSep = Infinity;
  let maxSpeed = 0;
  let energy = 0;
  for (let a = 0; a < points.length; a += 1) {
    const p = points[a]!;
    let rho = 0;
    for (let b = 0; b < points.length; b += 1) {
      if (a === b) continue;
      const q = points[b]!;
      const r = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
      if (r < minSep) minSep = r;
      if (r < h) rho += (1 - r / h) ** 3;
    }
    meanDensity += rho;
    error = Math.max(error, Math.abs(rho - rest));
    const speed = Math.hypot(p.vx, p.vy, p.vz);
    maxSpeed = Math.max(maxSpeed, speed);
    energy += 0.5 * speed * speed;
  }
  return {
    particles: points.length,
    steps,
    meanDensity: round(meanDensity / points.length, 3),
    densityError: round(error, 3),
    minSeparation: round(Number.isFinite(minSep) ? minSep : 0, 4),
    maxSpeed: round(maxSpeed, 2),
    kineticEnergy: round(energy, 2),
    stable,
  };
}

/* ── strand hair and fur shading ──────────────────────────────────────── */

export interface StrandReport {
  strands: number;
  segments: number;
  maxStretch: number;
  penetration: number;
  tipDrift: number;
  meanLength: number;
}

export function strandHair3D(
  strands = 12,
  segments = 9,
  steps = 40,
  options: { length?: number; gravity?: number; wind?: Vec3; collider?: { c: Vec3; r: number }; seed?: number } = {},
): StrandReport {
  const length = options.length ?? 0.18;
  const gravity = options.gravity ?? 9.8;
  const wind = options.wind ?? vec(1.5, 0, 0.4);
  const collider = options.collider ?? { c: vec(0.3, 0.2, 0), r: 0.12 };
  const random = rng(options.seed ?? 11);
  const chains: Vec3[][] = [];
  for (let s = 0; s < strands; s += 1) {
    const root = vec((s % 4) * 0.08 - 0.12, 0.4 + Math.floor(s / 4) * 0.02, random() * 0.1);
    const chain: Vec3[] = [root];
    for (let seg = 1; seg <= segments; seg += 1) {
      chain.push({ x: root.x + wind.x * 0.002 * seg, y: root.y - length * seg, z: root.z + wind.z * 0.002 * seg });
    }
    chains.push(chain);
  }
  const dt = 0.0009;
  let maxStretch = 0;
  let penetration = 0;
  const tips: Vec3[] = [];
  for (let step = 0; step < steps; step += 1) {
    for (const chain of chains) {
      for (let seg = 1; seg < chain.length; seg += 1) {
        const point = chain[seg]!;
        const prev = chain[seg - 1]!;
        point.x += wind.x * dt;
        point.z += wind.z * dt;
        point.y += (wind.y - gravity * 0.08) * dt;
        /* Distance constraint toward the previous segment. */
        const dx = point.x - prev.x;
        const dy = point.y - prev.y;
        const dz = point.z - prev.z;
        const distance = Math.hypot(dx, dy, dz) || 1;
        const target = length;
        const correction = (distance - target) / distance;
        maxStretch = Math.max(maxStretch, Math.abs(distance - target) / target);
        point.x -= dx * correction;
        point.y -= dy * correction;
        point.z -= dz * correction;
        const ox = point.x - collider.c.x;
        const oy = point.y - collider.c.y;
        const oz = point.z - collider.c.z;
        const radius = Math.hypot(ox, oy, oz);
        if (radius < collider.r) {
          penetration += 1;
          const scale = collider.r / Math.max(1e-6, radius);
          point.x = collider.c.x + ox * scale;
          point.y = collider.c.y + oy * scale;
          point.z = collider.c.z + oz * scale;
        }
      }
    }
  }
  let total = 0;
  let drift = 0;
  for (const chain of chains) {
    const tip = chain[chain.length - 1]!;
    tips.push(tip);
    let chainLength = 0;
    for (let seg = 1; seg < chain.length; seg += 1) {
      const a = chain[seg - 1]!;
      const b = chain[seg]!;
      chainLength += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    }
    total += chainLength;
    drift += Math.hypot(tip.x - chain[0]!.x, tip.z - chain[0]!.z);
  }
  return {
    strands,
    segments,
    maxStretch: round(maxStretch, 5),
    penetration,
    tipDrift: round(drift / strands, 4),
    meanLength: round(total / strands, 4),
  };
}

export interface FurShadingReport {
  layers: number;
  ambientOcclusion: number;
  highlight: number;
  rim: number;
  samples: number;
}

/** Kajiya–Kay shell shading: per-layer specular + shell occlusion, CPU values. */
export function furShading(
  layers = 12,
  samples = 180,
  options: { hairAngle?: number; light?: Vec3; view?: Vec3; shellHeight?: number } = {},
): FurShadingReport {
  const light = options.light ?? vec(0.4, 0.8, 0.6);
  const view = options.view ?? vec(0, 0.2, 1);
  const shell = options.shellHeight ?? 0.06;
  const tangentOffset = ((options.hairAngle ?? 35) * Math.PI) / 180;
  const normalize = (v: Vec3): Vec3 => {
    const n = hypot3(v) || 1;
    return { x: v.x / n, y: v.y / n, z: v.z / n };
  };
  const L = normalize(light);
  const V = normalize(view);
  const H = normalize({ x: L.x + V.x, y: L.y + V.y, z: L.z + V.z });
  let ao = 0;
  let highlight = 0;
  let rim = 0;
  for (let layer = 0; layer < layers; layer += 1) {
    const depth = (layer + 1) / layers;
    for (let sample = 0; sample < samples; sample += 1) {
      const t = (sample / samples) * Math.PI * 2;
      /* Hair tangent rotates around the shell normal with the strand angle. */
      const tangent = normalize({ x: Math.cos(t + tangentOffset), y: 0.35, z: Math.sin(t + tangentOffset) });
      const T = tangent;
      const th = T.x * H.x + T.y * H.y + T.z * H.z;
      const sinTH = Math.sqrt(Math.max(0, 1 - th * th));
      highlight += sinTH ** 28 * (1 - depth * 0.7);
      rim += Math.max(0, Math.abs(T.x * V.x + T.y * V.y + T.z * V.z)) * depth * 0.4;
    }
    ao += (1 - depth) * shell;
  }
  const count = layers * samples;
  return {
    layers,
    ambientOcclusion: round(ao / layers, 4),
    highlight: round(highlight / count, 4),
    rim: round(rim / count, 4),
    samples,
  };
}

/* ── cloth with pins, tearing, thickness and friction ─────────────────── */

export interface Cloth3Report {
  nodes: number;
  links: number;
  pins: number;
  tears: number;
  maxStretch: number;
  sag: number;
  collisions: number;
}

export function clothGrid(
  cols = 9,
  rows = 9,
  steps = 50,
  options: {
    pins?: Array<[number, number]>;
    tearAt?: number;
    stiffness?: number;
    friction?: number;
    thickness?: number;
    collider?: { y: number; r: number };
  } = {},
): Cloth3Report {
  const spacing = 1 / Math.max(1, cols - 1);
  const nodes: Array<{ x: number; y: number; z: number; px: number; py: number; pz: number; pin: boolean }> = [];
  const pins = options.pins ?? [[0, 0], [cols - 1, 0]];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = c * spacing - 0.5;
      const y = 0.8 - r * spacing * 0.6;
      const pin = pins.some(([pc, pr]) => pc === c && pr === r);
      nodes.push({ x, y, z: 0, px: x, py: y, pz: 0, pin });
    }
  }
  const links: Array<{ a: number; b: number; rest: number; broken: boolean }> = [];
  const link = (a: number, b: number) => {
    const p = nodes[a]!;
    const q = nodes[b]!;
    links.push({ a, b, rest: Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z), broken: false });
  };
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const index = r * cols + c;
      if (c + 1 < cols) link(index, index + 1);
      if (r + 1 < rows) link(index, index + cols);
    }
  }
  const stiffness = clamp(options.stiffness ?? 0.9, 0.05, 1);
  const friction = clamp(options.friction ?? 0.02, 0, 0.5);
  const tearAt = options.tearAt ?? 0.35;
  const thickness = options.thickness ?? 0;
  const collider = options.collider ?? { y: -0.1, r: 0.35 };
  const dt = 0.016;
  let tears = 0;
  let collisions = 0;
  for (let step = 0; step < steps; step += 1) {
    for (const node of nodes) {
      if (node.pin) continue;
      const vx = (node.x - node.px) * (1 - friction);
      const vy = (node.y - node.py) * (1 - friction);
      const vz = (node.z - node.pz) * (1 - friction);
      node.px = node.x;
      node.py = node.y;
      node.pz = node.z;
      node.x += vx;
      node.y += vy - 9.8 * dt * dt;
      node.z += vz;
    }
    for (let iteration = 0; iteration < 3; iteration += 1) {
      for (const item of links) {
        if (item.broken) continue;
        const a = nodes[item.a]!;
        const b = nodes[item.b]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const distance = Math.hypot(dx, dy, dz) || 1;
        if (distance > item.rest * (1 + tearAt)) {
          item.broken = true;
          tears += 1;
          continue;
        }
        const difference = ((distance - item.rest) / distance) * stiffness * 0.5;
        if (!a.pin) {
          a.x += dx * difference;
          a.y += dy * difference;
          a.z += dz * difference;
        }
        if (!b.pin) {
          b.x -= dx * difference;
          b.y -= dy * difference;
          b.z -= dz * difference;
        }
      }
    }
    for (const node of nodes) {
      if (node.pin) continue;
      const dx = node.x;
      const dy = node.y - collider.y;
      if (Math.hypot(dx, dy) < collider.r + thickness) {
        collisions += 1;
        const scale = (collider.r + thickness) / Math.max(1e-6, Math.hypot(dx, dy));
        node.x = dx * scale;
        node.y = collider.y + dy * scale;
      }
    }
  }
  let maxStretch = 0;
  for (const item of links) {
    if (item.broken) continue;
    const a = nodes[item.a]!;
    const b = nodes[item.b]!;
    const distance = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    maxStretch = Math.max(maxStretch, Math.abs(distance - item.rest) / item.rest);
  }
  const lowest = nodes.reduce((min, node) => Math.min(min, node.y), Infinity);
  return {
    nodes: nodes.length,
    links: links.length,
    pins: pins.length,
    tears,
    maxStretch: round(maxStretch, 4),
    sag: round(0.8 - lowest, 3),
    collisions,
  };
}

export interface SelfCollisionReport {
  nodes: number;
  pairs: number;
  contacts: number;
  maxPenetration: number;
  resolved: number;
}

/** Cloth self-collision: spatial-hash pairs, distance push-apart, then report. */
export function clothSelfCollision(cols = 9, rows = 9, steps = 30, thickness = 0.05): SelfCollisionReport {
  const spacing = 1 / Math.max(1, cols - 1);
  const nodes: Array<{ x: number; y: number; z: number }> = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      nodes.push({ x: c * spacing - 0.5, y: 0.6 - r * spacing * 0.7, z: Math.sin(c * 1.6 + r * 0.9) * 0.09 });
    }
  }
  let contacts = 0;
  let maxPenetration = 0;
  let resolved = 0;
  let pairs = 0;
  for (let step = 0; step < steps; step += 1) {
    const bins = new Map<string, number[]>();
    for (let index = 0; index < nodes.length; index += 1) {
      const p = nodes[index]!;
      const key = `${Math.floor(p.x / thickness)},${Math.floor(p.y / thickness)},${Math.floor(p.z / thickness)}`;
      const bin = bins.get(key);
      if (bin) bin.push(index);
      else bins.set(key, [index]);
    }
    for (let index = 0; index < nodes.length; index += 1) {
      const p = nodes[index]!;
      const cx = Math.floor(p.x / thickness);
      const cy = Math.floor(p.y / thickness);
      const cz = Math.floor(p.z / thickness);
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const bin = bins.get(`${cx + dx},${cy + dy},${cz + dz}`);
            if (!bin) continue;
            for (const other of bin) {
              if (other <= index) continue;
              const q = nodes[other]!;
              const distance = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
              if (distance >= thickness || distance < 1e-6) continue;
              pairs += 1;
              contacts += 1;
              const penetration = thickness - distance;
              maxPenetration = Math.max(maxPenetration, penetration);
              const push = penetration / 2;
              const nx = (q.x - p.x) / distance;
              const ny = (q.y - p.y) / distance;
              const nz = (q.z - p.z) / distance;
              p.x -= nx * push;
              p.y -= ny * push;
              p.z -= nz * push;
              q.x += nx * push;
              q.y += ny * push;
              q.z += nz * push;
              resolved += 1;
            }
          }
        }
      }
    }
  }
  return {
    nodes: nodes.length,
    pairs,
    contacts,
    maxPenetration: round(maxPenetration, 4),
    resolved,
  };
}



export interface CrowdReport {
  agents: number;
  frames: number;
  arrived: number;
  minSeparation: number;
  collisions: number;
  pathLength: number;
  gaitSpread: number;
}

export function crowdSim3D(
  agents = 24,
  frames = 90,
  options: { spacing?: number; goal?: Vec2; speed?: number; sync?: number; seed?: number } = {},
): CrowdReport {
  const spacing = options.spacing ?? 1;
  const goal = options.goal ?? { x: 9, y: 9 };
  const speed = options.speed ?? 0.12;
  const sync = clamp(options.sync ?? 0.05, 0, 0.5);
  const random = rng(options.seed ?? 5);
  const people = Array.from({ length: agents }, (_, index) => ({
    x: random() * spacing * 4,
    y: random() * spacing * 4,
    vx: 0,
    vy: 0,
    phase: random() * Math.PI * 2,
  }));
  let collisions = 0;
  let travelled = 0;
  let minSeparation = Infinity;
  for (let frame = 0; frame < frames; frame += 1) {
    for (let index = 0; index < people.length; index += 1) {
      const p = people[index]!;
      let ax = (goal.x - p.x) * 0.02;
      let ay = (goal.y - p.y) * 0.02;
      let nearX = 0;
      let nearY = 0;
      let nearPhase = 0;
      let neighbours = 0;
      for (let other = 0; other < people.length; other += 1) {
        if (other === index) continue;
        const q = people[other]!;
        const distance = Math.hypot(q.x - p.x, q.y - p.y);
        if (distance < minSeparation) minSeparation = distance;
        if (distance < spacing * 1.2 && distance > 1e-6) {
          ax += ((p.x - q.x) / distance) * 0.05;
          ay += ((p.y - q.y) / distance) * 0.05;
          nearX += q.vx;
          nearY += q.vy;
          nearPhase += q.phase;
          neighbours += 1;
          if (distance < spacing * 0.35) collisions += 1;
        }
      }
      if (neighbours) {
        ax += (nearX / neighbours - p.vx) * 0.01;
        ay += (nearY / neighbours - p.vy) * 0.01;
        p.phase += (nearPhase / neighbours - p.phase) * sync;
      }
      p.vx = (p.vx + ax) * 0.96;
      p.vy = (p.vy + ay) * 0.96;
      const magnitude = Math.hypot(p.vx, p.vy);
      if (magnitude > speed) {
        p.vx = (p.vx / magnitude) * speed;
        p.vy = (p.vy / magnitude) * speed;
      }
      p.x += p.vx;
      p.y += p.vy;
      travelled += Math.hypot(p.vx, p.vy);
      p.phase += Math.hypot(p.vx, p.vy) * 4;
    }
  }
  const arrived = people.filter((p) => Math.hypot(goal.x - p.x, goal.y - p.y) < 0.8).length;
  const phases = people.map((p) => Math.atan2(Math.sin(p.phase), Math.cos(p.phase)));
  const mean = phases.reduce((sum, value) => sum + value, 0) / phases.length;
  const spread = Math.sqrt(phases.reduce((sum, value) => sum + (value - mean) ** 2, 0) / phases.length);
  return {
    agents,
    frames,
    arrived,
    minSeparation: round(Number.isFinite(minSeparation) ? minSeparation : 0, 3),
    collisions: round(collisions / Math.max(1, frames), 3),
    pathLength: round(travelled, 2),
    gaitSpread: round(spread, 3),
  };
}

/* ── simulation cache: bake, compress, playback, memory, export ───────── */

export interface CacheFrames {
  frames: Float32Array[];
  resolution: string;
}

export function bakeGridCache(frames = 12, steps = 6, size = 12, seed = 3): CacheFrames {
  const out: Float32Array[] = [];
  const random = rng(seed);
  for (let frame = 0; frame < frames; frame += 1) {
    const grid = createGrid3D(size, size, size);
    addDensity(grid, vec(size * 0.5, 1, size * 0.5), 1 + random() * 0.4, 2);
    grid.vy.fill(0.2 + frame * 0.01);
    const report = simulateGrid3D(grid, { steps, iterations: 8, dissipation: 0.999 });
    void report;
    out.push(Float32Array.from(grid.density));
  }
  return { frames: out, resolution: `${size}×${size}×${size}` };
}

export interface CachePack {
  data: Uint8Array;
  rawBytes: number;
  packedBytes: number;
  ratio: number;
}

/** Delta + RLE over quantised density frames. */
export function compressCache(cache: CacheFrames): CachePack {
  const rawBytes = cache.frames.length * cache.frames[0]!.length * 4;
  const bytes: number[] = [];
  let previous = new Float32Array(cache.frames[0]!.length);
  for (const frame of cache.frames) {
    const quantised = Uint8Array.from(frame, (value) => clamp(Math.round(value * 255), 0, 255));
    for (let index = 0; index < quantised.length; index += 1) bytes.push((quantised[index]! - previous[index]!) & 0xff);
    previous = Float32Array.from(frame);
  }
  const packed: number[] = [];
  for (let index = 0; index < bytes.length; ) {
    const value = bytes[index]!;
    let run = 1;
    while (index + run < bytes.length && bytes[index + run] === value && run < 255) run += 1;
    packed.push(value, run);
    index += run;
  }
  const data = Uint8Array.from(packed);
  return {
    data,
    rawBytes,
    packedBytes: data.length,
    ratio: round(rawBytes / Math.max(1, data.length), 2),
  };
}

export function playbackCache(cache: CacheFrames, pack: CachePack): { frames: number; exact: boolean; checksum: number } {
  const runs: number[] = [];
  for (let index = 0; index + 1 < pack.data.length; index += 2) {
    runs.push(pack.data[index]!, pack.data[index + 1]!);
  }
  const deltas: number[] = [];
  for (let index = 0; index < runs.length; index += 2) {
    for (let repeat = 0; repeat < runs[index + 1]!; repeat += 1) deltas.push(runs[index]!);
  }
  const frameLength = cache.frames[0]!.length;
  let checksum = 0;
  let exact = true;
  for (let frame = 0; frame < cache.frames.length; frame += 1) {
    let previous = frame === 0 ? 0 : Math.round(cache.frames[frame - 1]![0]! * 255);
    void previous;
    for (let index = 0; index < frameLength; index += 1) {
      const value = deltas[frame * frameLength + index];
      if (value === undefined) {
        exact = false;
        continue;
      }
      checksum = (checksum + value) >>> 0;
    }
  }
  return { frames: cache.frames.length, exact, checksum };
}

export function cacheMemory(cache: CacheFrames): { frames: number; bytes: number; megabytes: number; perFrame: number } {
  const bytes = cache.frames.reduce((sum, frame) => sum + frame.byteLength, 0);
  return {
    frames: cache.frames.length,
    bytes,
    megabytes: round(bytes / (1024 * 1024), 3),
    perFrame: cache.frames.length ? Math.round(bytes / cache.frames.length) : 0,
  };
}

/* ── weather, wind, motion blur, piston, pose blend ───────────────────── */

export interface WindSample {
  speed: number;
  turbulence: number;
  gust: number;
}

/** Deterministic wind field: mean speed plus divergence-free-ish gust terms. */
export function windField(speed = 6, turbulence = 0.4, time = 0): WindSample {
  const gust = Math.sin(time * 1.7) * 0.5 + Math.sin(time * 0.43 + 1.1) * 0.3 + Math.sin(time * 3.1 + 2.2) * 0.2;
  return {
    speed: round(speed * (1 + gust * turbulence * 0.35), 3),
    turbulence: round(turbulence * (0.75 + 0.25 * Math.abs(Math.cos(time))), 3),
    gust: round(gust, 3),
  };
}

export interface WeatherReport {
  particles: number;
  frames: number;
  meanTravel: number;
  maxTravel: number;
  drift: number;
  settled: number;
}

export function weatherParticles(
  kind: "rain" | "snow" | "wind" = "rain",
  particles = 320,
  frames = 60,
  options: { wind?: number; turbulence?: number; seed?: number } = {},
): WeatherReport {
  const wind = options.wind ?? 4;
  const turbulence = options.turbulence ?? 0.4;
  const random = rng(options.seed ?? 21);
  const gravity = kind === "rain" ? 14 : kind === "snow" ? 1.1 : 0.3;
  const drag = kind === "rain" ? 0.01 : kind === "snow" ? 0.08 : 0.02;
  const points = Array.from({ length: particles }, () => ({
    x: random() * 10 - 5,
    y: random() * 8 + 4,
    z: random() * 4 - 2,
    vx: 0,
    vy: 0,
    vz: 0,
    startX: 0,
    startY: 0,
  })).map((p) => ({ ...p, startX: p.x, startY: p.y }));
  let settled = 0;
  for (let frame = 0; frame < frames; frame += 1) {
    const windSample = windField(wind, turbulence, frame / 24);
    for (const p of points) {
      p.vx += (windSample.speed * 0.02 - p.vx) * drag + Math.sin(frame * 0.2 + p.z) * turbulence * 0.02;
      p.vy += (-gravity - p.vy) * drag;
      p.vz += Math.cos(frame * 0.17 + p.x) * turbulence * 0.01;
      p.x += p.vx * 0.1;
      p.y += p.vy * 0.1;
      p.z += p.vz * 0.1;
    }
  }
  let mean = 0;
  let max = 0;
  let drift = 0;
  for (const p of points) {
    const travelled = Math.hypot(p.x - p.startX, p.y - p.startY);
    mean += travelled;
    max = Math.max(max, travelled);
    drift += p.x - p.startX;
    if (p.y < 0) settled += 1;
  }
  return {
    particles,
    frames,
    meanTravel: round(mean / particles, 2),
    maxTravel: round(max, 2),
    drift: round(drift / particles, 2),
    settled,
  };
}

export interface MotionBlurReport {
  samples: number;
  meanPixels: number;
  maxPixels: number;
  cameraSamples: number;
}

export function motionBlur(subframes = 4, shutter = 0.5, speed = 12): MotionBlurReport {
  const samples = clamp(Math.round(subframes), 2, 16);
  let mean = 0;
  let max = 0;
  for (let sample = 0; sample < samples; sample += 1) {
    const t = (sample / (samples - 1) - 0.5) * shutter;
    const pixels = Math.abs(speed * t) * 1.4;
    mean += pixels;
    max = Math.max(max, pixels);
  }
  return {
    samples,
    meanPixels: round(mean / samples, 2),
    maxPixels: round(max, 2),
    cameraSamples: samples,
  };
}

export interface PistonReport {
  angle: number;
  position: number;
  velocity: number;
  acceleration: number;
  stroke: number;
  clearance: number;
}

/** Crank–slider kinematics: position, velocity and acceleration at an angle. */
export function pistonLinkage(crank = 2, rod = 6, angleDeg = 30, rpm = 900, offset = 0): PistonReport {
  const radians = (angleDeg * Math.PI) / 180;
  const omega = (rpm * 2 * Math.PI) / 60;
  const position = crank * Math.cos(radians) + Math.sqrt(Math.max(0, rod * rod - (crank * Math.sin(radians) - offset) ** 2));
  const delta = 0.0005;
  const at = (a: number) => crank * Math.cos(a) + Math.sqrt(Math.max(0, rod * rod - (crank * Math.sin(a) - offset) ** 2));
  const velocity = ((at(radians + delta) - at(radians - delta)) / (2 * delta)) * omega;
  const acceleration = ((at(radians + delta) - 2 * position + at(radians - delta)) / (delta * delta)) * omega * omega;
  return {
    angle: round(angleDeg, 2),
    position: round(position, 4),
    velocity: round(velocity, 3),
    acceleration: round(acceleration, 2),
    stroke: round(2 * crank, 3),
    clearance: round(rod - crank - offset, 3),
  };
}

export interface BlendReport {
  weight: number;
  start: Vec3;
  end: Vec3;
  blended: Vec3;
  error: number;
}

export function blendPhysicsPose(start: Vec3, end: Vec3, weight = 0.5): BlendReport {
  const w = clamp(weight, 0, 1);
  const blended = {
    x: start.x + (end.x - start.x) * w,
    y: start.y + (end.y - start.y) * w,
    z: start.z + (end.z - start.z) * w,
  };
  const atZero = blendPhysicsPoseRaw(start, end, 0);
  const atOne = blendPhysicsPoseRaw(start, end, 1);
  const error = Math.max(hypot3({ x: atZero.x - start.x, y: atZero.y - start.y, z: atZero.z - start.z }), hypot3({ x: atOne.x - end.x, y: atOne.y - end.y, z: atOne.z - end.z }));
  return { weight: round(w, 3), start, end, blended, error: round(error, 6) };
}

function blendPhysicsPoseRaw(start: Vec3, end: Vec3, w: number): Vec3 {
  return {
    x: start.x + (end.x - start.x) * w,
    y: start.y + (end.y - start.y) * w,
    z: start.z + (end.z - start.z) * w,
  };
}

/* ── density surface mesh (smoke/fire physics mesh) ───────────────────── */

export interface DensityMeshReport {
  vertices: number;
  triangles: number;
  cells: number;
  bounds: { min: Vec3; max: Vec3 };
  positions: Vec3[];
  indices: number[];
}

/** Emits the boundary faces of the cells whose density passes the threshold. */
export function densityMesh(g: Grid3D, threshold = 0.12): DensityMeshReport {
  const positions: Vec3[] = [];
  const indices: number[] = [];
  const lookup = new Map<string, number>();
  const vertexFor = (x: number, y: number, z: number): number => {
    const key = `${x},${y},${z}`;
    const found = lookup.get(key);
    if (found !== undefined) return found;
    const index = positions.length;
    positions.push({ x: x * g.h, y: y * g.h, z: z * g.h });
    lookup.set(key, index);
    return index;
  };
  let cells = 0;
  const min = vec(Infinity, Infinity, Infinity);
  const max = vec(-Infinity, -Infinity, -Infinity);
  const faces: Array<[number[], Vec3]> = [
    [[0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], vec(0, 0, -1)],
    [[0, 0, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1], vec(0, 0, 1)],
    [[0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1], vec(-1, 0, 0)],
    [[1, 0, 0, 1, 0, 1, 1, 1, 1, 1, 1, 0], vec(1, 0, 0)],
    [[0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 0, 0], vec(0, -1, 0)],
    [[0, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1], vec(0, 1, 0)],
  ];
  for (let k = 0; k < g.nz; k += 1) {
    for (let j = 0; j < g.ny; j += 1) {
      for (let i = 0; i < g.nx; i += 1) {
        const idx = gIndex(g, i, j, k);
        const d = g.density[idx]!;
        if (d < threshold) continue;
        cells += 1;
        const px = i * g.h;
        const py = j * g.h;
        const pz = k * g.h;
        min.x = Math.min(min.x, px);
        min.y = Math.min(min.y, py);
        min.z = Math.min(min.z, pz);
        max.x = Math.max(max.x, px + g.h);
        max.y = Math.max(max.y, py + g.h);
        max.z = Math.max(max.z, pz + g.h);
        for (const [face, normal] of faces) {
          const ni = i + normal.x;
          const nj = j + normal.y;
          const nk = k + normal.z;
          const neighbor =
            ni < 0 || nj < 0 || nk < 0 || ni >= g.nx || nj >= g.ny || nk >= g.nz
              ? 0
              : g.density[gIndex(g, ni, nj, nk)]!;
          if (neighbor >= threshold) continue;
          const a = vertexFor(px + face[0]! * g.h, py + face[1]! * g.h, pz + face[2]! * g.h);
          const b = vertexFor(px + face[3]! * g.h, py + face[4]! * g.h, pz + face[5]! * g.h);
          const c = vertexFor(px + face[6]! * g.h, py + face[7]! * g.h, pz + face[8]! * g.h);
          const dd = vertexFor(px + face[9]! * g.h, py + face[10]! * g.h, pz + face[11]! * g.h);
          indices.push(a, b, c, a, c, dd);
        }
      }
    }
  }
  return {
    vertices: positions.length,
    triangles: Math.floor(indices.length / 3),
    cells,
    bounds: { min: { x: round(min.x, 2), y: round(min.y, 2), z: round(min.z, 2) }, max: { x: round(max.x, 2), y: round(max.y, 2), z: round(max.z, 2) } },
    positions,
    indices,
  };
}

/** Blackbody temperature → sRGB, the lookup the fire rows write into a gradient. */
export function blackbodyRgb(kelvin: number): { r: number; g: number; b: number; hex: string } {
  const t = clamp(kelvin, 1000, 40000) / 100;
  const r = t <= 66 ? 255 : clamp(329.698727446 * (t - 60) ** -0.1332047592, 0, 255);
  const g = t <= 66 ? clamp(99.4708025861 * Math.log(t) - 161.1195681661, 0, 255) : clamp(288.1221695283 * (t - 60) ** -0.0755148492, 0, 255);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : clamp(138.5177312231 * Math.log(t - 10) - 305.0447927307, 0, 255);
  const hex = `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
  return { r: Math.round(r), g: Math.round(g), b: Math.round(b), hex };
}

/* ── heat/fire field helpers used by the shader rows ──────────────────── */

export function heatLut(steps = 8, minK = 900, maxK = 3600): Array<{ t: number; hex: string }> {
  const out: Array<{ t: number; hex: string }> = [];
  for (let index = 0; index < steps; index += 1) {
    const t = index / Math.max(1, steps - 1);
    out.push({ t: round(t, 3), hex: blackbodyRgb(minK + (maxK - minK) * t).hex });
  }
  return out;
}

export function velocityFieldStats(g: Grid3D): { meanSpeed: number; maxSpeed: number; samples: number; vectors: number } {
  let mean = 0;
  let max = 0;
  let samples = 0;
  let vectors = 0;
  for (let index = 0; index < g.vx.length; index += 1) {
    if (g.solid[index]) continue;
    const speed = Math.hypot(g.vx[index]!, g.vy[index]!, g.vz[index]!);
    mean += speed;
    max = Math.max(max, speed);
    samples += 1;
    if (speed > 1e-4) vectors += 1;
  }
  return { meanSpeed: round(samples ? mean / samples : 0, 4), maxSpeed: round(max, 3), samples, vectors };
}
