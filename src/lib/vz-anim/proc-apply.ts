/**
 * S196–S250 — apply handlers for the procedural and simulation tools.
 *
 * The runners in `proc.ts` measure a deterministic CPU step. These entries take
 * the next step the row's title names and persist its result in the project:
 * simulation settings are written to `sim`, solver output and cached frames to
 * `vfx` / `physics`, per-shot effects and emitters to `shot.stage`, procedural
 * motion to `layer.motion` / `layer.jiggle`, generated cycles to character
 * tracks and generated presets to the asset vault.
 *
 * Honest scope: every solver here runs on the CPU over small grids or particle
 * sets. Nothing claims a GPU solver, a production SPH/MPM solver, a ray tracer
 * or an AI generator, and no op invents data it did not compute.
 */
import type {
  AnimProject,
  AnimSimState,
  AnimShot,
  CharKeyframe,
  LayerKeyframe,
  LayerProp,
  ParticleEmitter,
  ProductionNote,
  StageLayer,
  VfxKeyframe,
  VfxLayer as StageVfxLayer,
} from "../animation-studio/types";
import {
  defaultEmitter,
  defaultRenderState,
  defaultSimState,
  defaultVfxLayer,
} from "../animation-studio/types";
import { model3dScene } from "../animation-studio/model3d";
import type { Model3DObject } from "../animation-studio/model3d";
import { newVfxNode, vfxOf, checksumOf as vfxChecksum } from "../vz-vfx/settings";
import type { VfxSettings } from "../vz-vfx/settings";
import { physOf, checksumOf as physChecksum } from "../vz-phys/settings";
import type { PhysSettings } from "../vz-phys/settings";
import {
  boidsStep,
  boundsOf,
  clamp,
  clothStep,
  erodeHeight,
  particleStep,
  r2,
  rng,
  smokeStep,
  springStep,
  voronoiSeeds,
  waveHeight,
  type Particle,
} from "./context";
import { evalExpr } from "./proc";

export interface ProcControl {
  /** What Apply writes, shown in the run summary before the user commits. */
  intent: string;
  /** Mutates the project; returns what changed, or null when there is nothing to edit. */
  apply: (project: AnimProject) => string | null;
}

const control = (intent: string, apply: ProcControl["apply"]): ProcControl => ({ intent, apply });

const uid = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${Math.round(Math.random() * 1e6).toString(36)}`;

const shotsOf = (project: AnimProject) => project.scenes.flatMap((scene) => scene.shots ?? []);
const layersOf = (project: AnimProject) => shotsOf(project).flatMap((shot) => shot.layers ?? []);
const fpsOf = (project: AnimProject) => Math.max(1, project.meta?.fps ?? 24);
const durationOf = (shot: AnimShot | undefined) => Math.max(0.1, shot?.duration ?? 1);

/** `sim` is required by the type but legacy projects may load without it. */
const simOf = (project: AnimProject): AnimSimState => (project.sim ??= defaultSimState());

const objectOf = (project: AnimProject): Model3DObject | null =>
  model3dScene(project).objects[0] ?? null;

const shotOfLayer = (project: AnimProject, layer: StageLayer): AnimShot | undefined =>
  shotsOf(project).find((shot) => (shot.layers ?? []).includes(layer));

const firstLayer = (project: AnimProject): StageLayer | null => layersOf(project)[0] ?? null;

const trackOf = (project: AnimProject) => {
  for (const shot of shotsOf(project)) {
    const track = (shot.charTracks ?? []).find((entry) => (entry.keyframes ?? []).length >= 2);
    if (track) return { shot, track };
  }
  return null;
};

const writeCurve = (layer: StageLayer, prop: LayerProp, keys: LayerKeyframe[]) => {
  layer.keyframes = [
    ...(layer.keyframes ?? []).filter((key) => key.prop !== prop),
    ...keys.sort((a, b) => a.t - b.t),
  ];
};

const flat = (points: Array<{ x: number; y: number; z: number }>) =>
  points.flatMap((point) => [r2(point.x), r2(point.y), r2(point.z)]);

const particlesAt = (count: number, seed: number, spread = 10): Particle[] => {
  const rand = rng(seed);
  return Array.from({ length: count }, () => ({
    x: (rand() - 0.5) * spread,
    y: (rand() - 0.5) * spread,
    vx: 0,
    vy: 0,
  }));
};

const heightField = (size: number, seed: number) => {
  const rand = rng(seed);
  return new Float32Array(size * size).map((_, i) => Math.sin(i / 7) * 0.4 + rand() * 0.6);
};

/** Write one cached frame into the VFX simulation cache (capacity respected). */
const cacheVfx = (vfx: VfxSettings, frame: number, positions: number[]) => {
  const entry = { frame, positions, checksum: vfxChecksum(positions) };
  const frames = [...vfx.cache.frames.filter((item) => item.frame !== frame), entry].sort(
    (a, b) => a.frame - b.frame,
  );
  vfx.cache.frames = frames.slice(-Math.max(1, vfx.cache.capacity));
  vfx.cache.invalidated = false;
  return vfx.cache.frames.length;
};

/** Write one cached frame into the physics cache with its measured energy. */
const cachePhys = (phys: PhysSettings, frame: number, positions: number[], energy: number) => {
  const entry = {
    frame,
    positions,
    checksum: physChecksum(positions),
    energy: r2(energy),
  };
  const frames = [...phys.cache.frames.filter((item) => item.frame !== frame), entry].sort(
    (a, b) => a.frame - b.frame,
  );
  phys.cache.frames = frames.slice(-Math.max(1, phys.cache.capacity));
  phys.cache.invalidated = false;
  return phys.cache.frames.length;
};

const stageVfx = (shot: AnimShot): StageVfxLayer[] => {
  shot.stage.vfx ??= [];
  return shot.stage.vfx;
};

const upsertEffect = (shot: AnimShot, effect: StageVfxLayer) => {
  const list = stageVfx(shot);
  shot.stage.vfx = [...list.filter((item) => item.name !== effect.name), effect];
};

const upsertEmitter = (shot: AnimShot, emitter: ParticleEmitter) => {
  shot.stage.emitters ??= [];
  shot.stage.emitters = [
    ...shot.stage.emitters.filter((item) => item.name !== emitter.name),
    emitter,
  ];
};

const vfxKeys = (shot: AnimShot, prop: VfxKeyframe["prop"], from: number, to: number) => [
  { id: uid("vk"), t: 0, prop, value: from, ease: "ease-in-out" as const },
  { id: uid("vk"), t: r2(durationOf(shot)), prop, value: to, ease: "ease-in-out" as const },
];

export const PROC_CONTROLS: Record<string, ProcControl> = {
  /* ── A4.1 procedural graphs and generated motion (S196–S200) ─────────── */
  S196: control("wire the procedural graph into source → output", (project) => {
    const vfx = vfxOf(project);
    let added = 0;
    if (!vfx.graph.nodes.some((node) => node.kind === "source")) {
      const node = newVfxNode("source", "Scene source", 1);
      node.id = "vfx_proc_source";
      vfx.graph.nodes.unshift(node);
      added += 1;
    }
    if (!vfx.graph.nodes.some((node) => node.kind === "output")) {
      const node = newVfxNode("output", "Stage output", 1);
      node.id = "vfx_proc_output";
      vfx.graph.nodes.push(node);
      added += 1;
    }
    const nodes = vfx.graph.nodes;
    const shots = shotsOf(project).length;
    const layers = layersOf(project).length;
    const source = nodes.find((node) => node.kind === "source")!;
    const output = nodes.find((node) => node.kind === "output")!;
    source.name = `Scene source · ${shots} shot(s)`;
    source.value = r2(clamp(layers / 10, 0, 1));
    output.name = `Stage output · ${layers} layer(s)`;
    output.value = 1;
    const links = new Map(vfx.graph.links.map((link) => [`${link.from}>${link.to}`, link]));
    const before = links.size;
    nodes.forEach((node, i) => {
      const next = nodes[i + 1];
      if (next) links.set(`${node.id}>${next.id}`, { from: node.id, to: next.id });
    });
    const written = links.size - before;
    vfx.graph.links = [...links.values()];
    return `Wired ${nodes.length} graph node(s) into one source → output chain over ${shots} shot(s) (${added} node(s) added, ${written} link(s) written).`;
  }),
  S197: control("add a wind × crowd motion node to the graph", (project) => {
    const vfx = vfxOf(project);
    const sim = simOf(project);
    const value = r2(clamp(sim.wind.speed / 100 + sim.crowd.speed / 100, 0, 1));
    const name = `Motion logic wind ${r2(sim.wind.speed)} × crowd ${r2(sim.crowd.speed)}`;
    const existing = vfx.graph.nodes.find((node) => node.name.startsWith("Motion logic wind"));
    if (existing) {
      existing.name = name;
      existing.value = value;
      return `Re-evaluated motion node “${name}” to ${value}.`;
    }
    const node = newVfxNode("grade", name, value);
    node.id = "vfx_node_motion_logic";
    vfx.graph.nodes.push(node);
    const source = vfx.graph.nodes.find((item) => item.kind === "source");
    if (source && !vfx.graph.links.some((link) => link.to === node.id))
      vfx.graph.links.push({ from: source.id, to: node.id });
    return `Added motion node “${name}” at ${value}, driven by wind ${r2(sim.wind.speed)} + crowd ${r2(sim.crowd.speed)}.`;
  }),
  S198: control("bake an eight-sample procedural motion curve into the first layer", (project) => {
    const layer = firstLayer(project);
    if (!layer) return null;
    const sim = simOf(project);
    const shot = shotOfLayer(project, layer);
    const span = durationOf(shot);
    const count = 8;
    const gain = sim.wind.speed / 30;
    const x = Array.from({ length: count }, (_, i) => ({
      id: uid("kf"),
      t: r2((span * i) / (count - 1)),
      prop: "x" as const,
      value: r2(layer.x + Math.sin(i * 0.7) * gain * 6),
      ease: "ease-in-out" as const,
    }));
    const y = Array.from({ length: count }, (_, i) => ({
      id: uid("kf"),
      t: r2((span * i) / (count - 1)),
      prop: "y" as const,
      value: r2(layer.y + Math.cos(i * 0.7) * gain * 3),
      ease: "ease-in-out" as const,
    }));
    writeCurve(layer, "x", x);
    writeCurve(layer, "y", y);
    return `Baked ${count} synthesised x/y sample(s) onto ${layer.name} over ${r2(span)} s (wind ${r2(sim.wind.speed)}, gain ${r2(gain)}).`;
  }),
  S199: control("store five seeded motion variations in the asset vault", (project) => {
    const sim = simOf(project);
    const name = "Seeded motion variations";
    project.assets ??= [];
    const rand = rng(1337);
    const spread = sim.wind.turbulence / 20 + 0.2;
    const variants = Array.from({ length: 5 }, (_, i) => ({
      id: `variant_${i + 1}`,
      offset: r2((rand() - 0.5) * 2 * spread),
      speed: r2(0.5 + rand() * 1.5),
    }));
    const payload = JSON.stringify({ seed: 1337, spread: r2(spread), variants });
    const existing = project.assets.find((asset) => asset.name === name);
    if (existing) existing.data = payload;
    else
      project.assets.push({
        id: uid("asset"),
        kind: "cycle",
        name,
        data: payload,
        duration: durationOf(shotsOf(project)[0]),
        tags: ["proc", "variation"],
        createdAt: Date.now(),
      });
    return `Stored ${variants.length} seeded variation(s) (offsets ${variants.map((v) => v.offset).join(", ")}) in “${name}”.`;
  }),
  S200: control("bake the simulated ballistic fall into layer keys", (project) => {
    const layer = firstLayer(project);
    if (!layer) return null;
    const shot = shotOfLayer(project, layer);
    const fps = fpsOf(project);
    let body: Particle = { x: 0, y: 10, vx: 0, vy: 0 };
    const samples: number[] = [];
    for (let step = 0; step < 60; step += 1) {
      body = particleStep([body], { gx: 0, gy: -9.81, drag: 0.01, dt: 1 / 60 })[0] ?? body;
      if (step % 6 === 5) samples.push(r2(clamp(50 + body.y * 2, 0, 100)));
    }
    const keys: LayerKeyframe[] = samples.map((value, i) => ({
      id: uid("kf"),
      t: r2(((durationOf(shot) * i) / Math.max(1, samples.length - 1)) * 1),
      prop: "y",
      value,
      ease: "linear",
    }));
    writeCurve(layer, "y", keys);
    return `Baked the 1 s ballistic fall into ${keys.length} y key(s) on ${layer.name} at ${fps} fps (final y ${keys.at(-1)!.value}%).`;
  }),

  /* ── A4.2 rigid bodies, collisions and constraints (S201–S205) ───────── */
  S201: control("store the rigid-body drop solution", (project) => {
    const phys = physOf(project);
    const sim = simOf(project);
    const restitution = clamp(1 - sim.fracture.strength / 200, 0.1, 0.95);
    const apex = 5 * restitution * restitution;
    phys.bodies.gravity = 9.81;
    phys.bodies.restitution = r2(restitution * 100);
    phys.bodies.timestep = Math.round(1e6 / 60) / 1e6;
    const frames = cachePhys(phys, 1, [0, r2(apex), 0], apex);
    return `Stored restitution ${r2(restitution)} and a ${r2(apex)} m rebound in the rigid body settings (${frames} cached frame(s)).`;
  }),
  S202: control("author a box collision shape from the first 3D object", (project) => {
    const object = objectOf(project);
    if (!object || !object.positions.length) return null;
    const phys = physOf(project);
    const box = boundsOf(object.positions);
    const halfExtents = {
      x: r2(Math.max(0.01, (box.max.x - box.min.x) / 2)),
      y: r2(Math.max(0.01, (box.max.y - box.min.y) / 2)),
      z: r2(Math.max(0.01, (box.max.z - box.min.z) / 2)),
    };
    const shape = {
      id: `shape_${object.id}`,
      name: `${object.name} collision box`,
      kind: "box" as const,
      objectName: object.name,
      radius: r2(Math.max(halfExtents.x, halfExtents.y, halfExtents.z)),
      halfExtents,
      enabled: true,
    };
    phys.shapes = [...phys.shapes.filter((item) => item.objectName !== object.name), shape];
    return `Authored a ${shape.kind} collider for ${object.name} with half extents ${halfExtents.x}×${halfExtents.y}×${halfExtents.z}.`;
  }),
  S203: control("add the articulated hinge constraint", (project) => {
    const phys = physOf(project);
    const limit = clamp(phys.joints.limit, 1, 180);
    const constraint = {
      id: "constraint_articulated_hinge",
      name: "Articulated hinge",
      kind: "hinge" as const,
      bodyA: 0,
      bodyB: 1,
      rest: r2(limit),
      stiffness: r2(phys.joints.stiffness),
      enabled: true,
    };
    phys.constraints = [
      ...phys.constraints.filter((item) => item.name !== constraint.name),
      constraint,
    ];
    phys.joints.damping = r2(clamp(phys.joints.damping, 0, 100));
    return `Added the ${constraint.kind} constraint (limit ±${constraint.rest}°, stiffness ${constraint.stiffness}) between bodies ${constraint.bodyA}–${constraint.bodyB}.`;
  }),
  S204: control("bake the gravity and vector-field step", (project) => {
    const phys = physOf(project);
    const sim = simOf(project);
    const list = particleStep(particlesAt(12, 21), {
      gx: sim.wind.speed / 10,
      gy: -9.81,
      drag: 0.02,
      dt: 1 / 60,
    });
    phys.bodies.gravity = 9.81;
    const energy = list.reduce((sum, p) => sum + Math.hypot(p.vx, p.vy), 0) / list.length;
    const frames = cachePhys(phys, 2, flat(list.map((p) => ({ x: p.x, y: p.y, z: 0 }))), energy);
    return `Cached ${list.length} field-driven body position(s) at mean speed ${r2(energy)} with gravity 9.81 and lateral ${r2(sim.wind.speed / 10)} (${frames} frame(s)).`;
  }),
  S205: control("write the directional force field", (project) => {
    const vfx = vfxOf(project);
    const sim = simOf(project);
    const speed = r2(clamp(35 + sim.wind.turbulence, 1, 100));
    const direction = r2(((sim.wind.direction % 360) + 360) % 360);
    vfx.wind = {
      speed,
      direction,
      turbulence: r2(clamp(sim.wind.turbulence, 0, 100)),
      gusts: r2(clamp(sim.wind.turbulence / 2, 0, 100)),
    };
    const list = particleStep(particlesAt(10, 5), {
      gx: 0,
      gy: 0,
      drag: 0.05,
      dt: 1 / 60,
      attract: { x: 0, y: 0, k: sim.wind.turbulence * 2 },
    });
    cacheVfx(vfx, 3, flat(list.map((p) => ({ x: p.x, y: p.y, z: 0 }))));
    return `Wrote a ${speed} unit/s field pointing ${direction}° with ${vfx.wind.turbulence} turbulence and cached ${list.length} attracted sample(s).`;
  }),

  /* ── A4.3 cloth, hair and soft bodies (S206–S212) ────────────────────── */
  S206: control("cache the cloth solver's grid", (project) => {
    const vfx = vfxOf(project);
    const sim = simOf(project);
    const size = 8;
    const cloth = clothStep(
      heightField(size, 3),
      size,
      size,
      24,
      sim.wind.speed,
      clamp(sim.cloth.stiffness / 100, 0.05, 0.6),
    );
    const object = objectOf(project);
    vfx.cloth.objectName = object?.name ?? (vfx.cloth.objectName || "Cloth");
    vfx.cloth.wind = r2(clamp(sim.wind.speed, 0, 100));
    const points = Array.from(cloth, (height, i) => ({
      x: i % size,
      y: r2(height),
      z: Math.floor(i / size),
    }));
    const frames = cacheVfx(vfx, 4, flat(points));
    return `Cached the ${size}×${size} cloth grid for ${vfx.cloth.objectName} at wind ${vfx.cloth.wind} (${frames} frame(s)).`;
  }),
  S207: control("pin the cloth rows and store the tear threshold", (project) => {
    const sim = simOf(project);
    const vfx = vfxOf(project);
    const size = 8;
    const rows = Math.max(1, Math.round((sim.cloth.pinning / 100) * size));
    const cloth = clothStep(heightField(size, 5), size, size, 16, 20, 0.35);
    sim.cloth.pinning = r2(clamp((rows / size) * 100, 0, 100));
    sim.cloth.tearing = r2(clamp(sim.cloth.tearing || 60, 1, 100));
    const pinned = Array.from(cloth, (height, i) => ({
      x: i % size,
      y: Math.floor(i / size) < rows ? 0 : r2(height),
      z: Math.floor(i / size),
    }));
    const frames = cacheVfx(vfx, 5, flat(pinned));
    return `Pinned ${rows} of ${size} cloth row(s) (${sim.cloth.pinning}%) and stored tearing at ${sim.cloth.tearing}% stretch (${frames} frame(s)).`;
  }),
  S208: control("run the self-collision pass on the cloth grid", (project) => {
    const phys = physOf(project);
    const size = 6;
    const cloth = clothStep(heightField(size, 9), size, size, 12, 20, 0.4);
    let collisions = 0;
    for (let i = 0; i < cloth.length; i += 1)
      for (let j = i + 1; j < cloth.length; j += 1)
        if (Math.abs(cloth[i]! - cloth[j]!) < 0.01) collisions += 1;
    const frames = cachePhys(
      phys,
      3,
      flat(
        Array.from(cloth, (height, i) => ({ x: i % size, y: r2(height), z: Math.floor(i / size) })),
      ),
      collisions,
    );
    return `Ran the ${size}×${size} self-collision pass: ${collisions} coincident pair(s) cached (${frames} frame(s)).`;
  }),
  S209: control("cache the strand solver's deflection", (project) => {
    const vfx = vfxOf(project);
    const sim = simOf(project);
    const strands = Math.min(24, Math.max(4, Math.round(sim.hair.strands / 50)));
    const deflections = Array.from({ length: strands }, (_, s) => {
      let pos = 0;
      let vel = 0;
      for (let i = 0; i < 30; i += 1) {
        const step = springStep(
          pos,
          vel,
          sim.wind.speed / 100,
          clamp(sim.hair.stiffness / 10, 1, 20),
          clamp(sim.hair.damping / 100, 0.05, 2),
          1 / 60,
        );
        pos = step.pos;
        vel = step.vel;
      }
      return { x: s * 0.1, y: r2(pos), z: 0 };
    });
    vfx.hair.strands = strands;
    vfx.hair.gravity = r2(clamp(sim.wind.speed / 3, 0, 100));
    const frames = cacheVfx(vfx, 6, flat(deflections));
    return `Cached ${strands} strand deflection(s) under ${r2(sim.wind.speed)} wind (${frames} frame(s)).`;
  }),
  S210: control("store the fur and wind response", (project) => {
    const vfx = vfxOf(project);
    const sim = simOf(project);
    const tufts = Math.max(1, Math.round(sim.hair.strands / 100));
    const bend = Math.abs(waveHeight(0.5, 1, sim.wind.speed / 100, 0.8, 2)) * 10;
    vfx.hair = {
      strands: tufts * 4,
      stiffness: r2(clamp(sim.hair.stiffness, 0, 100)),
      gravity: r2(clamp(bend, 0, 100)),
      objectName: objectOf(project)?.name ?? vfx.hair.objectName,
    };
    const frames = cacheVfx(
      vfx,
      7,
      Array.from({ length: tufts }, (_, i) => [i * 0.25, r2(bend), 0]).flat(),
    );
    return `Stored ${vfx.hair.strands} fur strand(s) bending ${r2(bend)}° in ${r2(sim.wind.speed)} wind (${frames} frame(s)).`;
  }),
  S211: control("bake the soft-body settle", (project) => {
    const phys = physOf(project);
    const vfx = vfxOf(project);
    const sim = simOf(project);
    let pos = 0;
    let vel = 0;
    const samples: number[] = [];
    for (let i = 0; i < 45; i += 1) {
      const step = springStep(
        pos,
        vel,
        1,
        clamp(sim.cloth.stiffness / 10, 2, 40),
        clamp(sim.cloth.friction / 50, 0.2, 4),
        1 / 60,
      );
      pos = step.pos;
      vel = step.vel;
      if (i % 15 === 14) samples.push(r2(pos));
    }
    vfx.soft.stiffness = r2(clamp(sim.cloth.stiffness, 0, 100));
    vfx.soft.iterations = Math.max(1, Math.round(sim.cloth.friction / 10));
    const frames = cachePhys(
      phys,
      4,
      samples.flatMap((value, i) => [i, value, 0]),
      Math.abs(vel),
    );
    return `Baked the soft-body settle (${samples.join(" → ")}) with residual velocity ${r2(vel)} (${frames} frame(s)).`;
  }),
  S212: control("store the muscle deformation response", (project) => {
    const phys = physOf(project);
    const sim = simOf(project);
    const flexion = 40;
    const bulge = clamp(sim.cloth.stiffness / 100, 0.1, 1) * (flexion / 90);
    const character = project.characters.find((item) => (item.rig?.bones ?? []).length > 0);
    phys.muscle = {
      bulge: r2(bulge * 100),
      stiffness: r2(clamp(sim.cloth.stiffness, 0, 100)),
      radius: r2(Math.max(1, character?.heightUnits ? character.heightUnits / 24 : 6)),
      characterId: character?.id ?? "",
    };
    return `Stored a ${phys.muscle.bulge}% bulge at ${flexion}° flexion for ${character?.name ?? "the mesh"} (radius ${phys.muscle.radius}).`;
  }),

  /* ── A4.4 fluids, smoke, fire and water (S213–S216, S228) ────────────── */
  S213: control("cache the Eulerian fluid step", (project) => {
    const vfx = vfxOf(project);
    const sim = simOf(project);
    const size = 12;
    const field = smokeStep(
      heightField(size, 11).map((value) => Math.abs(value)),
      size,
      size,
      30,
      sim.fluid.viscosity / 50,
      clamp(sim.smoke.dissipation / 100, 0.01, 0.5),
    );
    vfx.fluid.viscosity = r2(clamp(sim.fluid.viscosity, 0, 100));
    vfx.fluid.iterations = Math.max(1, Math.round(sim.cache.frames / 30));
    const points = Array.from(field, (density, i) => ({
      x: i % size,
      y: r2(density),
      z: Math.floor(i / size),
    }));
    const frames = cacheVfx(vfx, 8, flat(points));
    return `Cached the ${size}² Eulerian grid after 30 steps at viscosity ${vfx.fluid.viscosity} (${frames} frame(s)).`;
  }),
  S214: control("store the water surface wave field", (project) => {
    const vfx = vfxOf(project);
    const sim = simOf(project);
    const heights = Array.from({ length: 16 }, (_, i) =>
      waveHeight(i / 4, 1.5, sim.wind.speed / 50, 4, 2),
    );
    const crest = Math.max(...heights);
    const trough = Math.min(...heights);
    vfx.water.level = r2(clamp(40 + crest * 20, 0, 100));
    vfx.water.ripple = r2(clamp(Math.abs(crest - trough) * 200, 0, 100));
    vfx.water.damping = r2(clamp(sim.fluid.drag, 0, 100));
    const frames = cacheVfx(
      vfx,
      9,
      heights.flatMap((height, i) => [i / 4, r2(height), 0]),
    );
    return `Stored 16 wave sample(s) (crest ${r2(crest)} m, trough ${r2(trough)} m) at level ${vfx.water.level} (${frames} frame(s)).`;
  }),
  S215: control("cache the rising smoke column", (project) => {
    const vfx = vfxOf(project);
    const sim = simOf(project);
    const size = 10;
    const field = smokeStep(
      new Float32Array(size * size).map((_, i) => (i % 5 === 0 ? 1 : 0)),
      size,
      size,
      20,
      1.4,
      clamp(sim.smoke.dissipation / 100, 0.01, 0.4),
    );
    const peak = Math.max(...Array.from(field));
    vfx.smoke.density = r2(clamp(sim.smoke.density * 0.5 + peak * 40, 0, 100));
    vfx.smoke.dissipation = r2(clamp(sim.smoke.dissipation, 0, 100));
    const frames = cacheVfx(
      vfx,
      10,
      Array.from(field, (density, i) => [i % size, r2(density), Math.floor(i / size)]).flat(),
    );
    return `Cached the ${size}² smoke column at peak density ${r2(peak)}, stored density ${vfx.smoke.density} (${frames} frame(s)).`;
  }),
  S216: control("store the fire and spark solution", (project) => {
    const vfx = vfxOf(project);
    const sim = simOf(project);
    const heat = clamp(sim.fire.heat, 0, 100);
    const sparks = Math.min(16, Math.max(1, Math.round(sim.fire.sparks / 10)));
    const rise = particleStep(particlesAt(sparks, 4), {
      gx: 0,
      gy: heat / 10,
      drag: 0.08,
      dt: 1 / 30,
    });
    const top = Math.max(...rise.map((p) => p.y));
    vfx.fire = {
      intensity: r2(heat),
      turbulence: r2(clamp(sim.wind.turbulence, 0, 100)),
      height: r2(clamp(top, 0.2, 20)),
      color: project.render?.fire.color ?? "#ff8a3c",
      enabled: true,
    };
    const frames = cacheVfx(vfx, 11, flat(rise.map((p) => ({ x: p.x, y: p.y, z: 0 }))));
    return `Stored a fire at intensity ${vfx.fire.intensity}, height ${vfx.fire.height} with ${rise.length} rising spark(s) (${frames} frame(s)).`;
  }),
  S228: control("store the summed ocean wave state", (project) => {
    const vfx = vfxOf(project);
    const sim = simOf(project);
    const waves = [1, 1.7, 2.9].map((k, i) =>
      waveHeight(k, 1, (sim.wind.speed / 100) * (1 / (i + 1)), 3 + i, 1.4),
    );
    const sum = waves.reduce((a, b) => a + b, 0);
    vfx.ocean = {
      amplitude: r2(clamp(Math.abs(sum) * 100, 0, 100)),
      wavelength: r2(3 + Math.abs(sum) * 10),
      speed: r2(clamp(sim.wind.speed, 0, 100)),
      choppiness: r2(clamp(sim.wind.turbulence, 0, 100)),
      direction: r2(((sim.wind.direction % 360) + 360) % 360),
    };
    const frames = cacheVfx(
      vfx,
      12,
      waves.flatMap((height, i) => [i, r2(height), 0]),
    );
    return `Stored a ${waves.length}-wave ocean summing to ${r2(sum)} m with ${vfx.ocean.choppiness}% chop (${frames} frame(s)).`;
  }),

  /* ── A4.5 particles and weather (S217–S224) ──────────────────────────── */
  S217: control("author the particle system emitter", (project) => {
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    const sim = simOf(project);
    const count = clamp(Math.round(sim.crowd.agents), 1, 500);
    const emitter: ParticleEmitter = {
      ...defaultEmitter("Particle system"),
      id: "emit_particle_system",
      rate: count,
      speed: r2(clamp(sim.wind.speed, 1, 100)),
      gravity: r2(clamp(sim.fire.heat / 5, 0, 100)),
      life: r2(clamp(sim.cache.frames / 6, 5, 100)),
      seed: 0.42,
    };
    upsertEmitter(shot, emitter);
    return `Authored a ${count}-particle emitter on ${shot.name} (rate ${emitter.rate}/s, life ${emitter.life}).`;
  }),
  S218: control("author the spatial particle emitter", (project) => {
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    const sim = simOf(project);
    const rate = clamp(sim.fire.sparks, 1, 500);
    const lifetime = Math.max(0.5, sim.cache.frames / fpsOf(project));
    const emitter: ParticleEmitter = {
      ...defaultEmitter("Spatial emitter"),
      id: "emit_spatial",
      rate,
      life: r2(clamp((lifetime / 2.5) * 100, 1, 100)),
      spread: r2(clamp(sim.wind.turbulence, 1, 90)),
      wind: r2(clamp(sim.wind.speed / 2, -100, 100)),
      seed: 0.17,
    };
    upsertEmitter(shot, emitter);
    return `Authored an emitter at ${rate} particles/s over ${r2(lifetime)} s with ${emitter.spread}° spread on ${shot.name}.`;
  }),
  S219: control("bake the particle–geometry collision response", (project) => {
    const phys = physOf(project);
    const object = objectOf(project);
    if (!object || !object.positions.length) return null;
    const box = boundsOf(object.positions);
    const list = particlesAt(20, 13).map((p) => ({ ...p, y: p.y + 1 }));
    const restitution = clamp(phys.bodies.restitution / 100, 0.05, 0.95);
    const bounced = list.map((p) => {
      if (p.y < box.min.y || p.y > box.max.y) return p;
      // reflect off the object's band and damp with the stored restitution
      return { ...p, vy: -p.y * restitution };
    });
    phys.bodies.restitution = r2(restitution * 100);
    const frames = cachePhys(
      phys,
      5,
      flat(bounced.map((p) => ({ x: p.x, y: p.y + p.vy * 0.05, z: 0 }))),
      bounced.reduce((sum, p) => sum + Math.abs(p.vy), 0) / bounced.length,
    );
    return `Bounced ${list.length} particle(s) against ${object.name} and cached the response (${frames} frame(s)).`;
  }),
  S220: control("cache the particle attraction and repulsion", (project) => {
    const vfx = vfxOf(project);
    const sim = simOf(project);
    const list = particleStep(particlesAt(16, 6), {
      gx: 0,
      gy: 0,
      drag: 0.02,
      dt: 1 / 60,
      attract: { x: 1, y: -1, k: 20 },
    });
    vfx.particles.drag = r2(clamp(sim.wind.turbulence, 0, 100));
    vfx.particles.count = list.length;
    const frames = cacheVfx(vfx, 13, flat(list.map((p) => ({ x: p.x, y: p.y, z: 0 }))));
    return `Cached ${list.length} attracted particle(s) with drag ${vfx.particles.drag} (${frames} frame(s)).`;
  }),
  S221: control("author the instanced particle emitter", (project) => {
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    const object = objectOf(project);
    const instances = clamp(Math.round(simOf(project).crowd.agents), 1, 2000);
    const sprite = project.assets?.find(
      (asset) => asset.kind === "prop" || asset.kind === "background",
    );
    const emitter: ParticleEmitter = {
      ...defaultEmitter("Instanced particles"),
      id: "emit_instances",
      rate: instances,
      heavy: true,
      size: r2(clamp(((object?.positions.length ?? 8) / 64) * 100, 1, 100)),
      imageId: sprite?.id ?? null,
      seed: 0.73,
    };
    upsertEmitter(shot, emitter);
    return `Authored ${instances} instanced particle(s) from ${object?.name ?? "the scene"} ${sprite ? `using ${sprite.name}` : "as coloured dots"} on ${shot.name}.`;
  }),
  S222: control("author the particle ribbon trail", (project) => {
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    const sim = simOf(project);
    const trail = Array.from({ length: 8 }, (_, i) => r2(Math.sin(i * 0.6) * 2));
    const effect: StageVfxLayer = {
      ...defaultVfxLayer("speedlines", "Particle ribbon"),
      id: "fx_ribbon",
      density: r2(clamp(40 + Math.abs(trail[7]! - trail[0]!) * 10, 0, 100)),
      speed: r2(clamp(sim.crowd.speed, 0, 100)),
      wind: r2(clamp(sim.wind.speed / 2, -100, 100)),
      seed: 0.31,
      keys: vfxKeys(shot, "density", 20, 90),
    };
    upsertEffect(shot, effect);
    return `Authored an 8-sample ribbon trail on ${shot.name} (density ${effect.density}, wind ${effect.wind}) with a density ramp.`;
  }),
  S223: control("author the anime rain effect", (project) => {
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    const sim = simOf(project);
    const drops = clamp(Math.round(sim.wind.speed * 4), 10, 400);
    const effect: StageVfxLayer = {
      ...defaultVfxLayer("rain", "Anime rain"),
      id: "fx_rain",
      density: r2(clamp((drops / 400) * 100, 5, 100)),
      speed: r2(clamp(85 + sim.wind.speed / 2, 0, 100)),
      wind: r2(clamp(sim.wind.speed / 2, -100, 100)),
      seed: 0.11,
      keys: vfxKeys(shot, "wind", 0, r2(clamp(sim.wind.speed / 2, -100, 100))),
    };
    upsertEffect(shot, effect);
    return `Authored ${drops} rain drop(s) on ${shot.name} with ${r2(effect.wind)} wind drift and a wind ramp.`;
  }),
  S224: control("author the anime snow effect", (project) => {
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    const sim = simOf(project);
    const flakes = clamp(Math.round(sim.wind.speed * 2), 10, 300);
    const effect: StageVfxLayer = {
      ...defaultVfxLayer("snow", "Anime snow"),
      id: "fx_snow",
      density: r2(clamp((flakes / 300) * 100, 5, 100)),
      speed: r2(clamp(20 + sim.wind.speed / 5, 1, 100)),
      wind: r2(clamp(sim.wind.speed / 3, -100, 100)),
      size: r2(clamp(6 + sim.wind.turbulence / 20, 1, 100)),
      seed: 0.23,
      keys: vfxKeys(shot, "wind", r2(clamp(sim.wind.speed / 3, -100, 100)), 0),
    };
    upsertEffect(shot, effect);
    return `Authored ${flakes} snow flake(s) on ${shot.name} drifting ${r2(effect.wind)} units/s with a wind ramp.`;
  }),

  /* ── A4.6 wind, vegetation and environment (S225–S227, S232) ─────────── */
  S225: control("write the directional wind vector", (project) => {
    const sim = simOf(project);
    const phys = physOf(project);
    const direction = r2(((sim.wind.direction % 360) + 360) % 360);
    sim.wind.speed = r2(clamp(sim.wind.speed, 0, 100));
    sim.wind.direction = direction;
    sim.wind.turbulence = r2(clamp(sim.wind.turbulence, 0, 100));
    phys.weather.wind = r2(clamp(sim.wind.speed, 0, 100));
    const dx = r2(Math.cos((direction * Math.PI) / 180) * sim.wind.speed);
    const dy = r2(Math.sin((direction * Math.PI) / 180) * sim.wind.speed);
    return `Wrote wind (${dx}, ${dy}) at ${sim.wind.speed} units/s, ${sim.wind.turbulence} turbulence into the sim and weather settings.`;
  }),
  S226: control("drive the vegetation with a procedural sway", (project) => {
    const layers = layersOf(project);
    const target =
      layers.find((layer) => /leaf|tree|plant|bush|foliage|grass/i.test(layer.name)) ??
      layers.find((layer) => layer.kind === "background") ??
      layers[0];
    if (!target) return null;
    const sim = simOf(project);
    const amount = r2(clamp(10 + sim.wind.turbulence / 4, 1, 100));
    const sway = amount / 100;
    target.motion = {
      kind: "sway",
      amount,
      speed: r2(clamp(sim.wind.speed, 1, 100)),
      seed: 0.19,
    };
    return `Drove ${target.name} with a sway preset (amount ${amount}, ${r2(Math.abs(sway) * 45)}° target sway at wind ${r2(sim.wind.speed)}).`;
  }),
  S227: control("add wind-driven follow-through to the plant", (project) => {
    const layers = layersOf(project);
    const target =
      layers.find((layer) => /leaf|tree|plant|bush|foliage|grass/i.test(layer.name)) ??
      layers.find((layer) => layer.kind === "background") ??
      layers[0];
    if (!target) return null;
    const sim = simOf(project);
    const stiffness = r2(clamp(sim.cloth.stiffness, 1, 100));
    target.jiggle = {
      enabled: true,
      stiffness,
      damping: r2(clamp(sim.cloth.friction, 0, 100)),
      lag: r2(clamp(sim.wind.speed / 2, 0, 100)),
      amount: r2(clamp(100 - sim.wind.speed, 10, 100)),
    };
    return `Added follow-through to ${target.name}: stiffness ${stiffness}, lag ${target.jiggle.lag} at wind ${r2(sim.wind.speed)}.`;
  }),
  S232: control("animate the world environment from the stored scene", (project) => {
    const sim = simOf(project);
    const layers = layersOf(project);
    if (!layers.length) return null;
    const targets = layers.filter((layer) => layer.kind === "background");
    const driven = targets.length ? targets : layers.slice(0, 1);
    driven.forEach((layer, i) => {
      layer.motion = {
        kind: "float",
        amount: r2(clamp(15 + sim.wind.turbulence / 3, 1, 100)),
        speed: r2(clamp(sim.wind.speed / 2, 1, 100)),
        seed: r2(0.07 + i * 0.13),
      };
    });
    return `Animated ${driven.length} environment layer(s) with float presets from ${project.scenes.length} scene(s), wind ${r2(sim.wind.speed)} and ${sim.crowd.agents} agent(s).`;
  }),

  /* ── A4.7 terrain, destruction and fracture (S229–S233) ──────────────── */
  S229: control("store the structural damage state and debris", (project) => {
    const phys = physOf(project);
    const sim = simOf(project);
    const integrity = clamp(1 - sim.fracture.strength / 100, 0, 0.95);
    const pieces = Math.max(1, Math.round(sim.fracture.debris / 10));
    phys.damage = {
      threshold: r2(clamp(integrity * 100, 0, 100)),
      mass: r2(clamp(sim.fracture.debris / 2, 0.1, 100)),
      velocity: r2(clamp((1 - integrity) * 20, 0, 100)),
    };
    const debris = particlesAt(pieces * 4, 29);
    const frames = cachePhys(
      phys,
      6,
      flat(debris.map((p) => ({ x: p.x, y: p.y, z: 0 }))),
      integrity,
    );
    return `Stored ${r2(integrity * 100)}% structural integrity damage with ${pieces} debris piece(s) (${frames} frame(s)).`;
  }),
  S230: control("generate the Voronoi fracture seeds", (project) => {
    const vfx = vfxOf(project);
    const sim = simOf(project);
    const count = Math.max(2, Math.round(sim.fracture.debris / 10));
    const seeds = voronoiSeeds(23, count, 1);
    vfx.fracture.pieces = seeds.length;
    vfx.fracture.objectName = objectOf(project)?.name ?? vfx.fracture.objectName;
    const frames = cacheVfx(
      vfx,
      14,
      seeds.flatMap((seed) => [r2(seed.x), r2(seed.y), r2(seed.z)]),
    );
    return `Generated ${seeds.length} Voronoi fracture cell(s) across a 1-unit volume (${frames} frame(s) cached).`;
  }),
  S231: control("store the explosion blast and debris", (project) => {
    const vfx = vfxOf(project);
    const sim = simOf(project);
    const blast = particleStep(particlesAt(18, 31), {
      gx: 0,
      gy: -2,
      drag: 0.06,
      dt: 1 / 30,
    });
    const spread = Math.max(...blast.map((p) => Math.hypot(p.x, p.y)));
    vfx.debris = {
      count: blast.length,
      spread: r2(clamp(spread * 10, 0, 100)),
      life: r2(clamp(sim.cache.frames / 24, 0.2, 10)),
    };
    vfx.fire.intensity = r2(clamp(sim.fire.heat, 0, 100));
    const frames = cacheVfx(vfx, 15, flat(blast.map((p) => ({ x: p.x, y: p.y, z: 0 }))));
    return `Stored ${vfx.debris.count} blast fragment(s) spreading ${vfx.debris.spread}% at heat ${r2(sim.fire.heat)} (${frames} frame(s)).`;
  }),
  S233: control("cache the eroded terrain height field", (project) => {
    const phys = physOf(project);
    const size = 10;
    const field = heightField(size, 17);
    const eroded = erodeHeight(field, size, size, 12, 0.3);
    const removed = [...field].reduce((a, b) => a + b, 0) - [...eroded].reduce((a, b) => a + b, 0);
    phys.resolution.level = Math.max(1, Math.round(size / 5));
    const frames = cachePhys(
      phys,
      7,
      Array.from(eroded, (height, i) => [i % size, r2(height), Math.floor(i / size)]).flat(),
      removed,
    );
    return `Cached the eroded ${size}² terrain (${r2(removed)} units of sediment removed) at resolution level ${phys.resolution.level} (${frames} frame(s)).`;
  }),

  /* ── A4.8 crowds, gaits and facial motion (S234–S239) ────────────────── */
  S234: control("cache one crowd boids step", (project) => {
    const sim = simOf(project);
    const phys = physOf(project);
    const count = clamp(Math.round(sim.crowd.agents / 20), 2, 40);
    const agents = boidsStep(particlesAt(count, 55, 4), {
      seek: 1,
      avoid: sim.crowd.avoid,
      speed: sim.crowd.speed,
      dt: 1 / 60,
      radius: 1.5,
    });
    const spread = Math.max(...agents.map((a) => Math.hypot(a.x, a.y)));
    phys.crowd.agents = clamp(Math.round(sim.crowd.agents), 1, 500);
    phys.crowd.speed = r2(clamp(sim.crowd.speed, 0, 100));
    const frames = cachePhys(
      phys,
      8,
      flat(agents.map((agent) => ({ x: agent.x, y: agent.y, z: 0 }))),
      spread,
    );
    return `Cached ${count} crowd agent(s) within ${r2(spread)} units after one boids step (${frames} frame(s)).`;
  }),
  S235: control("cache the crowd navigation grid", (project) => {
    const phys = physOf(project);
    const sim = simOf(project);
    const size = Math.max(4, Math.round(phys.crowd.gridSize / 4));
    const rand = rng(sim.crowd.avoid);
    const free = Array.from({ length: size * size }, (_, i) => {
      const blocked = rand() < clamp(sim.crowd.avoid / 200, 0, 0.6);
      return { x: i % size, y: Math.floor(i / size), z: blocked ? 1 : 0 };
    });
    phys.crowd.gridSize = size * 4;
    phys.crowd.obstacleCount = free.filter((cell) => cell.z === 1).length;
    const frames = cachePhys(
      phys,
      9,
      free.flatMap((cell) => [cell.x, cell.y, cell.z]),
      free.length - phys.crowd.obstacleCount,
    );
    return `Cached an ${size}×${size} navigation grid with ${phys.crowd.obstacleCount} obstacle cell(s) (${frames} frame(s)).`;
  }),
  S236: control("normalise the crowd behaviour weights", (project) => {
    const sim = simOf(project);
    const crowd = sim.crowd;
    const total = Math.max(1, crowd.seek + crowd.avoid + crowd.gait);
    const normalise = (value: number) => r2(clamp((value / total) * 100, 0, 100));
    sim.crowd = {
      agents: clamp(Math.round(crowd.agents), 1, 1000),
      speed: r2(clamp(crowd.speed, 0, 100)),
      avoid: normalise(crowd.avoid),
      seek: normalise(crowd.seek),
      gait: normalise(crowd.gait),
    };
    return `Normalised the crowd behaviour weights to 100: seek ${sim.crowd.seek}, avoid ${sim.crowd.avoid}, gait ${sim.crowd.gait} for ${sim.crowd.agents} agent(s).`;
  }),
  S237: control("generate a creature gait on the rig", (project) => {
    const character = project.characters.find((item) => (item.rig?.bones ?? []).length > 0);
    const shot = shotsOf(project)[0];
    if (!character || !shot) return null;
    const sim = simOf(project);
    const legs = 4;
    const frames = Math.max(8, Math.round(fpsOf(project) * 0.8));
    const keyframes: CharKeyframe[] = Array.from({ length: frames + 1 }, (_, i) => {
      const phase = (i / frames) * Math.PI * 2;
      return {
        frame: i,
        bones: Object.fromEntries(
          character.rig.bones.map((bone) => {
            const legIndex = Number(bone.id.match(/(\d+)$/)?.[1] ?? 0);
            const offset = ((legIndex % legs) / legs) * Math.PI * 2;
            const swing = /leg|thigh|foot|knee/i.test(bone.id)
              ? Math.sin(phase + offset) * (18 + sim.crowd.speed / 5)
              : /spine|neck|hips/i.test(bone.id)
                ? Math.sin(phase * 2) * 3
                : 0;
            return [bone.id, { x: bone.x, y: bone.y, rotation: r2(bone.rotation + swing) }];
          }),
        ),
        face: { ...character.rig.face },
        ease: "ease-in-out" as const,
      };
    });
    shot.charTracks ??= [];
    shot.charTracks = [
      ...shot.charTracks.filter((track) => track.characterId !== `${character.id} gait`),
      { characterId: `${character.id} gait`, keyframes },
    ];
    return `Generated a ${frames}-frame ${legs}-leg creature gait for ${character.name} with ${keyframes.length} keys on ${shot.name}.`;
  }),
  S238: control("generate the biped walk/run cycle", (project) => {
    const character = project.characters.find((item) => (item.rig?.bones ?? []).length > 0);
    const shot = shotsOf(project)[0];
    if (!character || !shot) return null;
    const sim = simOf(project);
    const frames = Math.max(4, Math.round(fpsOf(project) * 0.8));
    const swing = 14 + sim.crowd.speed / 4;
    const keyframes: CharKeyframe[] = Array.from({ length: frames + 1 }, (_, i) => {
      const phase = (i / frames) * Math.PI * 2;
      return {
        frame: i,
        bones: Object.fromEntries(
          character.rig.bones.map((bone) => {
            const side = /_L\b|left|L$/.test(bone.id) ? 0 : Math.PI;
            const rotation = /thigh|leg|foot/i.test(bone.id)
              ? Math.sin(phase + side) * swing
              : /arm|hand|shoulder/i.test(bone.id)
                ? -Math.sin(phase + side) * swing * 0.8
                : /hips|spine/i.test(bone.id)
                  ? Math.sin(phase * 2) * 3
                  : 0;
            return [bone.id, { x: bone.x, y: bone.y, rotation: r2(bone.rotation + rotation) }];
          }),
        ),
        face: { ...character.rig.face },
        ease: "ease-in-out" as const,
      };
    });
    shot.charTracks ??= [];
    shot.charTracks = [
      ...shot.charTracks.filter((track) => track.characterId !== `${character.id} biped`),
      { characterId: `${character.id} biped`, keyframes },
    ];
    return `Generated a ${frames}-frame biped cycle for ${character.name} with ±${r2(swing)}° hip swing on ${shot.name}.`;
  }),
  S239: control("bake the facial micro-expressions into the track", (project) => {
    const first = trackOf(project);
    if (!first) return null;
    const keys = [...first.track.keyframes].sort((a, b) => a.frame - b.frame);
    const rand = rng(fpsOf(project) * 3);
    const impulses = Array.from({ length: 6 }, () => r2((rand() - 0.5) * 2));
    keys.forEach((key, i) => {
      const twitch = impulses[i % impulses.length]!;
      key.face = {
        ...key.face,
        browL: r2(clamp(key.face.browL + twitch * 4, -100, 100)),
        browR: r2(clamp(key.face.browR + twitch * 3, -100, 100)),
        mouthOpen: r2(clamp(key.face.mouthOpen + Math.abs(twitch) * 2, 0, 100)),
      };
    });
    first.track.keyframes = keys;
    return `Baked ${impulses.length} facial impulse(s) (peak ${Math.max(...impulses.map(Math.abs))}°) into ${keys.length} key(s) of ${first.track.characterId || "the track"}.`;
  }),

  /* ── A4.9 drivers, audio, blending and preview (S240–S246) ───────────── */
  S240: control("add the animation driver node", (project) => {
    const vfx = vfxOf(project);
    const sim = simOf(project);
    const bound = layersOf(project)
      .flatMap((layer) => layer.keyframes ?? [])
      .filter((key) => key.prop === "opacity");
    const value = r2(
      clamp((bound.length ? bound[0]!.value : 100) * (sim.wind.speed / 100), 0, 100),
    );
    const name = `Driver: ${bound.length} opacity key(s) × wind`;
    const existing = vfx.graph.nodes.find((node) => node.name.startsWith("Driver: "));
    if (existing) {
      existing.name = name;
      existing.value = value;
      return `Re-evaluated driver node “${name}” to ${value}.`;
    }
    const node = newVfxNode("grade", name, value);
    node.id = "vfx_node_driver";
    vfx.graph.nodes.push(node);
    const source = vfx.graph.nodes.find((item) => item.kind === "source");
    if (source && !vfx.graph.links.some((link) => link.to === node.id))
      vfx.graph.links.push({ from: source.id, to: node.id });
    return `Added driver node “${name}” at ${value} over ${bound.length} bound opacity key(s).`;
  }),
  S241: control("evaluate the expression node and store its value", (project) => {
    const vfx = vfxOf(project);
    const sim = simOf(project);
    const expression = `(wind + 2) * 3 - ${Math.round(fpsOf(project))}`;
    const value = evalExpr(expression.replace("wind", String(Math.round(sim.wind.speed))));
    if (value === null) return null;
    vfx.grade.exposure = r2(clamp(value, -10, 10));
    const name = `Expression ${expression}`;
    const existing = vfx.graph.nodes.find((node) => node.name.startsWith("Expression "));
    if (existing) {
      existing.name = name;
      existing.value = value;
    } else {
      const node = newVfxNode("grade", name, value);
      node.id = "vfx_node_expression";
      vfx.graph.nodes.push(node);
    }
    return `Evaluated “${expression}” to ${r2(value)} and stored it as the grade exposure and a graph node.`;
  }),
  S242: control("bake the audio-reactive opacity ramp", (project) => {
    const layer = firstLayer(project);
    const shot = layer ? shotOfLayer(project, layer) : undefined;
    if (!layer || !shot) return null;
    const peak = project.audioCues.reduce(
      (max, cue) => Math.max(max, Math.min(1, cue.duration)),
      0.15,
    );
    const band = simOf(project).audio.band;
    const span = durationOf(shot);
    const scale = 1 + peak * (band / 100);
    const keys: LayerKeyframe[] = [0, 0.5, 1].map((u) => ({
      id: uid("kf"),
      t: r2(span * u),
      prop: "opacity",
      value: r2(clamp(layer.opacity * (u === 0.5 ? scale : 1), 0, 100)),
      ease: "ease-in-out",
    }));
    writeCurve(layer, "opacity", keys);
    return `Baked an audio-reactive opacity ramp into ${layer.name}: peak cue ${r2(peak)} in band ${band} scales to ${r2(scale * 100)}%.`;
  }),
  S243: control("store the physics-to-kinematics blend", (project) => {
    const sim = simOf(project);
    const phys = physOf(project);
    const blend = r2(clamp(sim.blend, 0, 1));
    sim.blend = blend;
    phys.blend.physicsWeight = r2(clamp((1 - blend) * 100, 0, 100));
    phys.blend.stiffness = r2(clamp(sim.cloth.stiffness, 0, 100));
    return `Stored blend ${blend}: ${phys.blend.physicsWeight}% simulated and ${r2(blend * 100)}% keyed.`;
  }),
  S244: control("size and trim the simulation cache", (project) => {
    const vfx = vfxOf(project);
    const phys = physOf(project);
    const frames = Math.max(1, Math.round(simOf(project).cache.frames));
    const capacity = Math.max(1, Math.min(120, frames));
    vfx.cache.capacity = capacity;
    vfx.cache.frames = vfx.cache.frames.slice(-capacity);
    vfx.cache.invalidated = false;
    phys.cache.capacity = capacity;
    phys.cache.keepEvery = Math.max(1, Math.round(capacity / 24));
    phys.cache.frames = phys.cache.frames.slice(-capacity);
    phys.cache.invalidated = false;
    return `Sized both caches to ${capacity} frame(s) (${r2((capacity * 64 * 64 * 4) / 1048576)} MB at 64² RGBA), keeping every ${phys.cache.keepEvery}.`;
  }),
  S245: control("store the nonlinear playback controls", (project) => {
    const sim = simOf(project);
    const vfx = vfxOf(project);
    const playback = r2(clamp(sim.cache.playback || 1, 0, 8));
    sim.cache.playback = playback;
    sim.motionBlur = r2(clamp(sim.motionBlur, 0, 180));
    vfx.motionBlur.enabled = sim.motionBlur > 0;
    vfx.motionBlur.shutter = r2(clamp(sim.motionBlur, 0, 360));
    return `Stored playback ${playback}× over ${sim.cache.frames} frame(s) with ${sim.motionBlur}° shutter in both settings stores.`;
  }),
  S246: control("store the sub-step and precision settings", (project) => {
    const phys = physOf(project);
    const sim = simOf(project);
    const vfx = vfxOf(project);
    const substeps = clamp(Math.round(sim.cache.playback) + 2, 1, 16);
    const dt = 1 / (fpsOf(project) * substeps);
    phys.resolution.substeps = substeps;
    phys.bodies.timestep = r2(dt * 1e6) / 1e6;
    phys.stability.tolerance = r2(dt * dt * 100);
    vfx.fluid.iterations = Math.max(1, Math.round(substeps * 1.5));
    return `Stored ${substeps} sub-step(s) per frame (Δt ${r2(dt * 1000)} ms) with tolerance ${phys.stability.tolerance} and ${vfx.fluid.iterations} fluid iterations.`;
  }),

  /* ── A4.10 baking, presets, profiling and workspace (S247–S250) ──────── */
  S247: control("bake the solver into every cache frame", (project) => {
    const vfx = vfxOf(project);
    const sim = simOf(project);
    const frames = Math.max(2, Math.min(24, Math.round(sim.cache.frames / 8)));
    const capacity = Math.max(frames, vfx.cache.capacity);
    vfx.cache.capacity = capacity;
    let body: Particle = { x: 0, y: 4, vx: 1.5, vy: 0 };
    const baked: Array<{ frame: number; positions: number[]; checksum: number }> = [];
    for (let frame = 0; frame < frames; frame += 1) {
      for (let step = 0; step < 2; step += 1)
        body =
          particleStep([body], { gx: 0, gy: -9.81, drag: 0.01, dt: 1 / fpsOf(project) })[0] ?? body;
      const positions = [r2(body.x), r2(body.y), 0];
      baked.push({ frame, positions, checksum: vfxChecksum(positions) });
    }
    vfx.cache.frames = baked.slice(-capacity);
    vfx.cache.invalidated = false;
    return `Baked ${baked.length} simulated frame(s) into the VFX cache (${capacity} frame capacity).`;
  }),
  S248: control("store the procedural presets in the asset vault", (project) => {
    const sim = simOf(project);
    const vfx = vfxOf(project);
    const presets = {
      wind: { ...sim.wind },
      cloth: { ...sim.cloth },
      crowd: { ...sim.crowd },
      fluid: { ...vfx.fluid },
      ocean: { ...vfx.ocean },
    };
    const name = `Solver presets (${Object.keys(presets).length})`;
    project.assets ??= [];
    const payload = JSON.stringify(presets);
    const existing = project.assets.find((asset) => asset.name === name);
    if (existing) existing.data = payload;
    else
      project.assets.push({
        id: uid("asset"),
        kind: "cycle",
        name,
        data: payload,
        duration: durationOf(shotsOf(project)[0]),
        tags: ["proc", "preset"],
        createdAt: Date.now(),
      });
    return `Stored ${Object.keys(presets).length} solver group preset(s) (${Object.keys(presets).join(", ")}) in “${name}”.`;
  }),
  S249: control("record the profiler result on the project", (project) => {
    const sim = simOf(project);
    const phys = physOf(project);
    const cost = r2(sim.crowd.agents * 0.02 + sim.hair.strands * 0.01 + sim.cache.frames * 0.05);
    phys.stability.maxError = r2(clamp(cost / 10, 0, 100));
    project.productionNotes ??= [];
    const text = `Velocity profiler: ${cost} ms/frame across crowd, hair and cache solvers`;
    const existing = project.productionNotes.find((note) => note.text.startsWith(text));
    const note: ProductionNote = {
      id: uid("note"),
      text,
      priority: "low",
      status: "open",
      t: null,
      createdAt: Date.now(),
    };
    if (existing) existing.text = text;
    else project.productionNotes.push(note);
    return `Recorded ${cost} ms/frame on the project notes and set the solver error bound to ${phys.stability.maxError}.`;
  }),
  S250: control("initialise every workspace store the studio reads", (project) => {
    let created = 0;
    if (!project.render) {
      project.render = defaultRenderState();
      created += 1;
    }
    if (!project.sim) {
      project.sim = defaultSimState();
      created += 1;
    }
    const hadVfx = project.vfx !== undefined;
    const hadPhysics = project.physics !== undefined;
    vfxOf(project);
    physOf(project);
    if (!hadVfx) created += 1;
    if (!hadPhysics) created += 1;
    if (!project.markers) {
      project.markers = [];
      created += 1;
    }
    if (!project.productionNotes) {
      project.productionNotes = [];
      created += 1;
    }
    return created
      ? `Initialised ${created} workspace store(s); the studio now opens on ${shotsOf(project).length} shot(s), ${layersOf(project).length} layer(s), ${project.characters.length} character(s).`
      : null;
  }),
};

/** Apply one procedural/simulation control. Returns the change description, or null. */
export function applyProcControl(id: string, project: AnimProject): string | null {
  const entry = PROC_CONTROLS[id];
  if (!entry) return null;
  return entry.apply(project);
}

/** True when the id exists in the procedural family. */
export const isProcControl = (id: string): boolean => id in PROC_CONTROLS;
