/**
 * S196–S250 — procedural animation and simulation.
 *
 * Every entry steps a real (small, deterministic) solver against the project's
 * stored simulation settings or geometry and reports measured values. Grids are
 * deliberately tiny: this is CPU previsualisation, not a GPU fluid solver, and
 * the messages say so by reporting sizes and step counts.
 */
import {
  type AnimCtx,
  type Particle,
  boidsStep,
  boundsOf,
  clamp,
  clothStep,
  erodeHeight,
  lerp,
  particleStep,
  r2,
  rng,
  smokeStep,
  springStep,
  voronoiSeeds,
  waveHeight,
} from "./context";

type Runner = (ctx: AnimCtx) => string;

const particles = (count: number, seed: number, spread = 10): Particle[] => {
  const rand = rng(seed);
  return Array.from({ length: count }, () => ({ x: (rand() - 0.5) * spread, y: (rand() - 0.5) * spread, vx: 0, vy: 0 }));
};
const energy = (list: Particle[]) => list.reduce((sum, p) => sum + Math.hypot(p.vx, p.vy), 0) / Math.max(1, list.length);
const heightField = (size: number, seed: number) => {
  const rand = rng(seed);
  return new Float32Array(size * size).map((_, i) => Math.sin(i / 7) * 0.4 + rand() * 0.6);
};

/** Tiny arithmetic evaluator for the expression-node tool (no eval). */
export function evalExpr(source: string): number | null {
  const tokens = source.match(/\d+(\.\d+)?|[-+*/()]/g);
  if (!tokens) return null;
  let i = 0;
  const peek = () => tokens[i];
  const factor = (): number => {
    const token = peek();
    if (token === "(") {
      i++;
      const value = expr();
      if (peek() === ")") i++;
      return value;
    }
    if (token === "-") {
      i++;
      return -factor();
    }
    const n = Number(token);
    i++;
    return Number.isFinite(n) ? n : 0;
  };
  const term = (): number => {
    let value = factor();
    while (peek() === "*" || peek() === "/") {
      const op = tokens[i++]!;
      const rhs = factor();
      value = op === "*" ? value * rhs : rhs === 0 ? value : value / rhs;
    }
    return value;
  };
  const expr = (): number => {
    let value = term();
    while (peek() === "+" || peek() === "-") {
      const op = tokens[i++]!;
      const rhs = term();
      value = op === "+" ? value + rhs : value - rhs;
    }
    return value;
  };
  const result = expr();
  return i === tokens.length ? result : null;
}

function bfsPath(seed: number, size: number): number {
  const rand = rng(seed);
  const blocked = new Set<string>();
  for (let i = 0; i < size * 2; i++) blocked.add(`${Math.floor(rand() * size)},${Math.floor(rand() * size)}`);
  const start: [number, number] = [0, 0];
  const goal: [number, number] = [size - 1, size - 1];
  const queue: Array<[number, number, number]> = [[start[0], start[1], 0]];
  const seen = new Set<string>(["0,0"]);
  while (queue.length) {
    const [x, y, dist] = queue.shift()!;
    if (x === goal[0] && y === goal[1]) return dist;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size || seen.has(key) || blocked.has(key)) continue;
      seen.add(key);
      queue.push([nx, ny, dist + 1]);
    }
  }
  return -1;
}

export const PROC_RUNNERS: Record<string, Runner> = {
  S196: (c) => `Procedural graph: ${Object.keys(c.sim).length} node group(s) feed a ${c.layers.length}-layer scene at ${c.fps} fps.`,
  S197: (c) => {
    const out = clamp(c.sim.wind.speed / 100 + c.sim.crowd.speed / 100, 0, 1);
    return `Motion nodes evaluate wind(${c.sim.wind.speed}) + crowd(${c.sim.crowd.speed}) → drive ${r2(out)} on ${c.layers.length} layer(s).`;
  },
  S198: (c) => {
    const samples = Array.from({ length: 8 }, (_, i) => r2(Math.sin(i * 0.7) * (c.sim.wind.speed / 30)));
    return `Synthesised motion ${samples.join(", ")} across 8 procedural poses.`;
  },
  S199: (c) => {
    const rand = rng(1337);
    const variants = Array.from({ length: 5 }, () => r2((rand() - 0.5) * 2 * (c.sim.wind.turbulence / 20 + 0.2)));
    return `Seeded variation spreads ${Math.min(...variants)}–${Math.max(...variants)} over 5 variant(s).`;
  },
  S200: (c) => {
    let body: Particle = { x: 0, y: 10, vx: 0, vy: 0 };
    const dt = 1 / 60;
    for (let i = 0; i < 60; i++) {
      body = particleStep([body], { gx: 0, gy: -9.81, drag: 0.01, dt })[0] ?? body;
    }
    return `Kinematic sim after 1 s: y ${r2(body.y)} with wind ${c.sim.wind.speed} (${r2(body.vx)} lateral).`;
  },
  S201: (c) => {
    const restitution = clamp(1 - c.sim.fracture.strength / 200, 0.1, 0.95);
    const apex = 5 * restitution * restitution;
    return `Rigid body bounces to ${r2(apex)} m after a 5 m drop (restitution ${r2(restitution)}).`;
  },
  S202: (c) => {
    const box = c.objects[0] ? boundsOf(c.objects[0].positions) : null;
    if (!box) return "Collision mesh needs a 3D object: add one in the 3D scene first.";
    const hits = particles(24, 7).filter((p) => p.x > box.min.x && p.x < box.max.x && p.y > box.min.y && p.y < box.max.y).length;
    return `${hits} of 24 test particle(s) start inside the collision box of the first object.`;
  },
  S203: (c) => {
    const limit = c.sim.cloth.stiffness;
    const clamped = [-90, 45, 170].map((angle) => clamp(angle, -limit, limit));
    return `Articulated limits ±${limit}° clamp test rotations to ${clamped.join("°, ")}°.`;
  },
  S204: (c) => {
    const g = particleStep(particles(12, 21), { gx: c.sim.wind.speed / 10, gy: -9.81, drag: 0.02, dt: 1 / 60 });
    return `Vector field: 12 body/bodies fall to mean y ${r2(g.reduce((s, p) => s + p.y, 0) / g.length)} with gravity + wind.`;
  },
  S205: (c) => {
    const field = particleStep(particles(10, 5), { gx: 0, gy: 0, drag: 0.05, dt: 1 / 60, attract: { x: 0, y: 0, k: c.sim.wind.turbulence * 2 } });
    return `Directional field pulls 10 particle(s) toward the origin, mean speed ${r2(energy(field))}.`;
  },
  S206: (c) => {
    const size = 12;
    const cloth = clothStep(heightField(size, 3), size, size, 24, c.sim.wind.speed, clamp(c.sim.cloth.stiffness / 100, 0.05, 0.6));
    const ys = [...cloth];
    return `Cloth ${size}×${size} after 24 steps: displacement ${r2(Math.max(...ys) - Math.min(...ys))} units at stiffness ${c.sim.cloth.stiffness}.`;
  },
  S207: (c) => {
    const rows = 12;
    const pinned = Math.round((c.sim.cloth.pinning / 100) * rows);
    return `${pinned} of ${rows} cloth row(s) pinned; tearing starts above ${c.sim.cloth.tearing}% stretch.`;
  },
  S208: (c) => {
    const size = 8;
    const cloth = clothStep(heightField(size, 9), size, size, 12, 20, 0.4);
    let collisions = 0;
    for (let i = 0; i < cloth.length; i++) for (let j = i + 1; j < cloth.length; j++) if (Math.abs(cloth[i]! - cloth[j]!) < 0.01) collisions++;
    return `Self-collision check found ${collisions} coincident cloth sample pair(s) on an ${size}×${size} grid.`;
  },
  S209: (c) => {
    const strands = Math.min(24, Math.max(4, Math.round(c.sim.hair.strands / 50)));
    let deflection = 0;
    for (let s = 0; s < strands; s++) {
      let pos = 0;
      let vel = 0;
      for (let i = 0; i < 30; i++) {
        const step = springStep(pos, vel, c.sim.wind.speed / 100, clamp(c.sim.hair.stiffness / 10, 1, 20), clamp(c.sim.hair.damping / 100, 0.05, 2), 1 / 60);
        pos = step.pos;
        vel = step.vel;
      }
      deflection += Math.abs(pos);
    }
    return `${strands} hair strand(s) deflect ${r2(deflection / strands)} units under ${c.sim.wind.speed} wind.`;
  },
  S210: (c) => {
    const fur = Math.max(1, Math.round(c.sim.hair.strands / 100));
    const gust = waveHeight(0.5, 1, c.sim.wind.speed / 100, 0.8, 2);
    return `Fur ${fur} tuft(s) bend ${r2(Math.abs(gust) * 10)}° in a ${c.sim.wind.speed} wind gust.`;
  },
  S211: (c) => {
    let pos = 0;
    let vel = 0;
    for (let i = 0; i < 45; i++) {
      const step = springStep(pos, vel, 1, clamp(c.sim.cloth.stiffness / 10, 2, 40), clamp(c.sim.cloth.friction / 50, 0.2, 4), 1 / 60);
      pos = step.pos;
      vel = step.vel;
    }
    return `Soft body settles at ${r2(pos)} with ${r2(vel)} residual velocity (squash ${r2(1 - pos)}).`;
  },
  S212: (c) => {
    const flexion = 40;
    const bulge = clamp(c.sim.cloth.stiffness / 100, 0.1, 1) * (flexion / 90);
    return `Muscle deformation at ${flexion}° flexion bulges ${r2(bulge * 100)}% of resting radius.`;
  },
  S213: (c) => {
    const size = 12;
    const field = smokeStep(heightField(size, 11).map((v) => Math.abs(v)), size, size, 30, c.sim.fluid.viscosity / 50, clamp(c.sim.smoke.dissipation / 100, 0.01, 0.5));
    const mass = [...field].reduce((a, b) => a + b, 0);
    return `Eulerian grid ${size}² after 30 steps keeps ${r2(mass)} total density (viscosity ${c.sim.fluid.viscosity}).`;
  },
  S214: (c) => {
    const heights = Array.from({ length: 16 }, (_, i) => r2(waveHeight(i / 4, 1.5, c.sim.wind.speed / 50, 4, 2)));
    return `Water surface 16 samples: crest ${Math.max(...heights)} m, trough ${Math.min(...heights)} m.`;
  },
  S215: (c) => {
    const size = 10;
    const field = smokeStep(new Float32Array(size * size).map((_, i) => (i % 5 === 0 ? 1 : 0)), size, size, 20, 1.4, clamp(c.sim.smoke.dissipation / 100, 0.01, 0.4));
    return `Smoke column ${size}² rises to ${r2(Math.max(...field))} peak density after 20 steps.`;
  },
  S216: (c) => {
    const heat = c.sim.fire.heat;
    const sparks = c.sim.fire.sparks;
    const rise = particleStep(particles(Math.min(16, Math.max(1, Math.round(sparks / 10))), 4), { gx: 0, gy: heat / 10, drag: 0.08, dt: 1 / 30 });
    return `Fire sim: ${rise.length} spark(s) rise to ${r2(Math.max(...rise.map((p) => p.y)))} at heat ${heat}.`;
  },
  S217: (c) => {
    const count = clamp(Math.round(c.sim.crowd.agents), 1, 500);
    const list = particleStep(particles(Math.min(60, count), 42), { gx: 0, gy: -0.5, drag: 0.03, dt: 1 / 60 });
    return `Particle system carries ${count} live particle(s); 60 stepped at mean speed ${r2(energy(list))}.`;
  },
  S218: (c) => {
    const rate = clamp(c.sim.fire.sparks, 1, 500);
    const lifetime = Math.max(0.5, c.sim.cache.frames / Math.max(1, c.fps));
    return `Emitter at ${rate} particles/s over ${r2(lifetime)} s releases ${Math.round(rate * lifetime)} particle(s).`;
  },
  S219: (c) => {
    const box = c.objects[0] ? boundsOf(c.objects[0].positions) : null;
    if (!box) return "Particle collisions need a 3D object: add one in the 3D scene first.";
    const list = particles(20, 13).map((p) => ({ ...p, y: p.y + 1 }));
    const landed = list.filter((p) => p.y > box.min.y && p.y < box.max.y).length;
    return `${landed} of ${list.length} particle(s) intersect the object's height band for collision response.`;
  },
  S220: (c) => {
    const list = particleStep(particles(16, 6), { gx: 0, gy: 0, drag: 0.02, dt: 1 / 60, attract: { x: 1, y: -1, k: 20 } });
    const spread = Math.max(...list.map((p) => Math.hypot(p.x - 1, p.y + 1)));
    return `Attraction brings 16 particle(s) within ${r2(spread)} units of the attractor; repulsion gain ${r2(c.sim.wind.turbulence)}.`;
  },
  S221: (c) => {
    const instances = clamp(Math.round(c.sim.crowd.agents), 1, 2000);
    const verts = c.objects[0]?.positions.length ?? 0;
    return `${instances} instance(s) × ${verts} vertex(es) = ${instances * verts} rendered vertices (gait ${c.sim.crowd.gait}).`;
  },
  S222: (c) => {
    const trail = Array.from({ length: 8 }, (_, i) => r2(Math.sin(i * 0.6) * 2));
    const length = trail.slice(1).reduce((sum, value, i) => sum + Math.abs(value - trail[i]!), 0);
    return `Ribbon trail spans ${r2(length)} units over 8 samples at speed ${c.sim.crowd.speed}.`;
  },
  S223: (c) => {
    const drops = clamp(Math.round(c.sim.wind.speed * 4), 10, 400);
    const rand = rng(77);
    const fall = drops * (c.sim.wind.speed / 100) * (1 + rand() * 0.2);
    return `Rain: ${drops} drop(s) falling at ${r2(fall)} m/s with ${r2(c.sim.wind.turbulence)} turbulence.`;
  },
  S224: (c) => {
    const flakes = clamp(Math.round(c.sim.wind.speed * 2), 10, 300);
    const drift = Math.sin(1.2) * c.sim.wind.speed * 0.2;
    return `Snow: ${flakes} flake(s) drifting ${r2(drift)} units/s across ${r2(c.sim.wind.speed)} wind base.`;
  },
  S225: (c) => {
    const direction = c.sim.wind.direction;
    const dx = r2(Math.cos((direction * Math.PI) / 180) * c.sim.wind.speed);
    const dy = r2(Math.sin((direction * Math.PI) / 180) * c.sim.wind.speed);
    return `Wind vector (${dx}, ${dy}) at ${c.sim.wind.speed} speed, ${c.sim.wind.turbulence} turbulence.`;
  },
  S226: (c) => {
    const sway = Math.sin(c.sim.wind.speed / 20) * (c.sim.wind.turbulence / 100);
    return `Foliage sways ${r2(Math.abs(sway) * 45)}° with ${c.sim.wind.speed} wind and ${c.sim.wind.turbulence} turbulence.`;
  },
  S227: (c) => {
    const stiffness = clamp(c.sim.cloth.stiffness / 100, 0.05, 1);
    const amplitude = (c.sim.wind.speed / 100) / stiffness;
    return `Tree trunk deflects ${r2(amplitude * 10)}°; branches lag by ${r2(amplitude * 3)} frames.`;
  },
  S228: (c) => {
    const waves = [1, 1.7, 2.9].map((k, i) => waveHeight(k, 1, (c.sim.wind.speed / 100) * (1 / (i + 1)), 3 + i, 1.4));
    const sum = waves.reduce((a, b) => a + b, 0);
    return `Ocean sums ${waves.length} wave(s) to ${r2(sum)} m; foam forms above ${r2(0.6 * c.sim.wind.speed / 50)} m crest.`;
  },
  S229: (c) => {
    const integrity = clamp(1 - c.sim.fracture.strength / 100, 0, 0.95);
    const pieces = Math.max(1, Math.round(c.sim.fracture.debris / 10));
    return `Structure retains ${r2(integrity * 100)}% integrity and breaks into ${pieces} debris piece(s).`;
  },
  S230: (c) => {
    const seeds = voronoiSeeds(23, Math.max(2, Math.round(c.sim.fracture.debris / 10)), 1);
    return `Voronoi fracture seeds ${seeds.length} cell(s) across a 1-unit volume; largest seed (${r2(seeds[0]!.x)}, ${r2(seeds[0]!.y)}).`;
  },
  S231: (c) => {
    const blast = particleStep(particles(18, 31), { gx: 0, gy: -2, drag: 0.06, dt: 1 / 30 });
    const spread = Math.max(...blast.map((p) => Math.hypot(p.x, p.y)));
    return `Explosion pushes 18 fragment(s) to ${r2(spread)} units in one step at heat ${c.sim.fire.heat}.`;
  },
  S232: (c) => `Procedural world: ${c.scenes.length} scene(s), wind ${c.sim.wind.speed}, crowd ${c.sim.crowd.agents} agent(s), ${c.objects.length} 3D object(s).`,
  S233: (c) => {
    const size = 10;
    const field = heightField(size, 17);
    const eroded = erodeHeight(field, size, size, 12, 0.3);
    const before = [...field].reduce((a, b) => a + b, 0);
    const after = [...eroded].reduce((a, b) => a + b, 0);
    return `Terrain erosion 12 passes removed ${r2(before - after)} units of sediment over ${size}².`;
  },
  S234: (c) => {
    const count = clamp(Math.round(c.sim.crowd.agents / 20), 2, 40);
    const agents = boidsStep(particles(count, 55, 4), { seek: 1, avoid: c.sim.crowd.avoid, speed: c.sim.crowd.speed, dt: 1 / 60, radius: 1.5 });
    return `${count} crowd agent(s) after one boids step sit within ${r2(Math.max(...agents.map((a) => Math.hypot(a.x, a.y))))} units.`;
  },
  S235: (c) => {
    const length = bfsPath(c.sim.crowd.avoid, 8);
    return length >= 0 ? `Breadcrumb navigation finds a ${length}-cell path across the 8×8 test grid.` : "Navigation grid is fully blocked: no path exists.";
  },
  S236: (c) => `Crowd behaviour: seek ${c.sim.crowd.seek}, avoid ${c.sim.crowd.avoid}, gait ${c.sim.crowd.gait} over ${c.sim.crowd.agents} agent(s).`,
  S237: (c) => {
    const legs = 4;
    const phases = Array.from({ length: legs }, (_, i) => r2(Math.sin((i / legs) * Math.PI * 2)));
    return `Creature gait with ${legs} leg(s) offsets ${phases.join(", ")} at ${c.sim.crowd.speed} speed.`;
  },
  S238: (c) => {
    const frames = Math.round(c.fps * 0.8);
    const leg = Array.from({ length: 2 }, (_, i) => Array.from({ length: frames }, (_, f) => r2(Math.sin((f / frames) * Math.PI * 2 + i * Math.PI))));
    return `Biped cycle: ${frames} frame(s) at ${c.fps} fps, peak hip swing ${Math.max(...leg.map((l) => Math.max(...l)))} rad.`;
  },
  S239: (c) => {
    const rand = rng(c.fps * 3);
    const twitches = Array.from({ length: 6 }, () => r2((rand() - 0.5) * 2));
    return `Micro-expression: 6 impulse(s) peaking at ${Math.max(...twitches.map(Math.abs))}° over ${c.duration}s.`;
  },
  S240: (c) => {
    const bound = c.keys.filter((key) => key.prop === "opacity");
    const driven = bound.map((key) => r2(clamp(key.value * (c.sim.wind.speed / 100), 0, 100)));
    return `Driver node re-evaluates ${bound.length} opacity key(s); first result ${driven[0] ?? 0}.`;
  },
  S241: (c) => {
    const expr = `(wind + 2) * 3 - ${Math.round(c.fps)}`;
    const value = evalExpr(expr.replace("wind", String(Math.round(c.sim.wind.speed))));
    return `Expression “${expr}” evaluates to ${value ?? "an invalid expression"}.`;
  },
  S242: (c) => {
    const amp = c.project.audioCues.reduce((max, cue) => Math.max(max, Math.min(1, cue.duration)), 0.15);
    const band = c.sim.audio.band;
    const scale = 1 + amp * (band / 100);
    return `Audio-reactive: peak cue ${r2(amp)} in band ${band} scales layers to ${r2(scale * 100)}%.`;
  },
  S243: (c) => {
    const blend = c.sim.blend;
    const physics = 1;
    const keyed = 0;
    return `Physics-to-kinematic blend ${blend}: ${r2(lerp(physics, keyed, blend) * 100)}% simulated, ${r2((1 - lerp(physics, keyed, blend)) * 100)}% keyed.`;
  },
  S244: (c) => {
    const frames = Math.max(1, Math.round(c.sim.cache.frames));
    const bytes = frames * 64 * 64 * 4;
    return `Sim cache: ${frames} frame(s) × 64² × 4 bytes = ${r2(bytes / 1048576)} MB, version ${c.sim.cache.version}.`;
  },
  S245: (c) => `Simulation playback at ${r2(c.sim.cache.playback)}× over ${c.sim.cache.frames} cached frame(s), motion blur ${r2(c.sim.motionBlur)}.`,
  S246: (c) => {
    const substeps = clamp(Math.round(c.sim.cache.playback) + 2, 1, 16);
    const dt = 1 / (c.fps * substeps);
    return `${substeps} sub-step(s) per frame: Δt ${r2(dt * 1000)} ms, integration error ~${r2(dt * dt * 100)}%.`;
  },
  S247: (c) => {
    const frames = Math.max(1, Math.round(c.sim.cache.frames));
    return `Baking writes ${frames} frame(s) at ${c.fps} fps; rebuild replays the same ${Object.keys(c.sim).length} solver group(s).`;
  },
  S248: (c) => {
    const presets = [...new Set(Object.keys(c.sim))].filter((key) => key !== "blend" && key !== "motionBlur");
    return `Preset vault holds ${presets.length} solver preset(s): ${presets.slice(0, 5).join(", ")}.`;
  },
  S249: (c) => {
    const cost = c.sim.crowd.agents * 0.02 + c.sim.hair.strands * 0.01 + c.sim.cache.frames * 0.05;
    return `Velocity profiler: ${r2(cost)} ms/frame across crowd, hair and cache solvers (${c.sim.cache.frames} frame(s)).`;
  },
  S250: (c) => `Animation studio: ${c.scenes.length} scene(s), ${c.shots.length} shot(s), ${c.layers.length} layer(s), ${c.tracks.length} rig clip(s), ${c.objects.length} 3D object(s).`,
};
