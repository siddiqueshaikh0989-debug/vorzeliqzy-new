/**
 * S876–S900 — VFX, simulation and post-processing runners.
 *
 * Each runner executes the real solver or image operation against the open
 * project and reports measured numbers. `apply` persists the supported change
 * (settings, cache, or actual project geometry).
 *
 * Honest limits: every solver is CPU and simplified (Verlet cloth/hair, a 2D
 * fluid field, sphere rigid bodies, triangle-clustered fracture). No GPU, SPH,
 * MPM or production solver is claimed.
 */
import type { AnimProject } from "../animation-studio/types";
import { model3dScene, type Model3DObject } from "../animation-studio/model3d";
import type { Img } from "../vz-batch3/imaging";
import { renderLit } from "../vz-light/render3";
import { lightOf } from "../vz-light/settings";
import {
  bloomImage,
  chromaticImage,
  compositeLayers,
  depthOfField,
  evaluateVfxGraph,
  gradeImage,
  grainImage,
  inspectVfx,
  lumaOf,
  motionBlurFrames,
  validateVfxGraph,
  vignetteImage,
} from "./post";
import {
  cacheSimulation,
  fractureMesh,
  renderFxOverlay,
  restoreCache,
  simulateCloth,
  simulateDebris,
  simulateFire,
  simulateFluid,
  simulateHair,
  simulateOcean,
  simulateParticles,
  simulateRigid,
  simulateSmoke,
  simulateSoft,
  simulateWater,
  windAt,
  type Fragment,
} from "./sim";
import { newEmitter, seededRandom, vfxOf, type Emitter, type VfxSettings } from "./settings";
import { CORRECTED_ROWS, CORRECTED_STATUS } from "../vz-sim/catalogue9";
import { runSimId } from "../vz-sim/stage9";

export interface Vfx4Result {
  summary: string;
  details: string[];
  apply?: ((project: AnimProject) => void) | undefined;
}

const settingsOf = (project: AnimProject) =>
  vfxOf(project as unknown as { vfx?: Partial<VfxSettings> | undefined });

const clone = (project: AnimProject): AnimProject =>
  JSON.parse(JSON.stringify(project)) as AnimProject;

const objects = (project: AnimProject) =>
  model3dScene(project as unknown as { models3d?: ReturnType<typeof model3dScene> }).objects;

const baseRender = (project: AnimProject) =>
  renderLit(project, lightOf(project as unknown as { light?: never }), {
    resolution: 96,
    samples: 1,
    ao: false,
    gi: false,
    shadows: false,
  });

const depthImage = (depth: Float32Array, w: number, h: number): Img => {
  const finite = [...depth].filter((value) => Number.isFinite(value));
  const far = finite.length ? Math.max(...finite) : 1;
  const img: Img = { w, h, data: new Float32Array(w * h * 4) };
  for (let i = 0; i < w * h; i++) {
    const value = Number.isFinite(depth[i]) ? 1 - Math.min(1, (depth[i] ?? far) / far) : 0;
    img.data[i * 4] = value;
    img.data[i * 4 + 1] = value;
    img.data[i * 4 + 2] = value;
    img.data[i * 4 + 3] = 1;
  }
  return img;
};

const mean = (img: Img) => {
  let sum = 0;
  for (let i = 0; i < img.data.length; i += 4)
    sum += lumaOf(img.data[i] ?? 0, img.data[i + 1] ?? 0, img.data[i + 2] ?? 0);
  return sum / Math.max(1, img.data.length / 4);
};

const diff = (a: Img, b: Img): { changed: number; mean: number } => {
  let changed = 0;
  let sum = 0;
  const count = Math.min(a.data.length, b.data.length);
  for (let i = 0; i < count; i += 4) {
    const d =
      Math.abs((a.data[i] ?? 0) - (b.data[i] ?? 0)) +
      Math.abs((a.data[i + 1] ?? 0) - (b.data[i + 1] ?? 0)) +
      Math.abs((a.data[i + 2] ?? 0) - (b.data[i + 2] ?? 0));
    if (d > 0.02) changed += 1;
    sum += d;
  }
  return { changed, mean: sum / Math.max(1, count / 4) };
};

const noVfx = (): Vfx4Result => ({
  summary: "No 3D scene in this project: add objects in the Modelling workspace first.",
  details: [],
});

const boundingSphere = (object: Model3DObject) => {
  const radius = Math.max(
    ...object.positions.map((p) =>
      Math.hypot(p.x * object.scale.x, p.y * object.scale.y, p.z * object.scale.z),
    ),
    0.1,
  );
  return { centre: object.position, radius };
};

/** Builds a grid mesh (plane) with per-vertex heights for water/ocean/cloth. */
const gridMesh = (
  name: string,
  size: number,
  positions: number[],
  colour: string,
): Model3DObject => {
  const n = Math.round(Math.sqrt(size));
  const verts = Array.from({ length: n * n }, (_, index) => ({
    x: ((index % n) / (n - 1) - 0.5) * 1.6,
    y: 0,
    z: (Math.floor(index / n) / (n - 1) - 0.5) * 1.6,
  }));
  const indices: number[] = [];
  for (let y = 0; y < n - 1; y++) {
    for (let x = 0; x < n - 1; x++) {
      const a = y * n + x;
      indices.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  }
  const count = Math.min(verts.length, Math.floor(positions.length / 3));
  for (let i = 0; i < count; i++) {
    const vertex = verts[i]!;
    vertex.y = positions[i * 3 + 1] ?? positions[i * 3] ?? 0;
  }
  return {
    id: `obj_${name.toLowerCase().replace(/\s+/g, "_")}`,
    name,
    collection: "Simulation",
    parentId: null,
    positions: verts,
    indices,
    uv: [],
    position: { x: 0, y: 0.2, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: { color: colour, roughness: 0.2, metallic: 0.1 },
    modifiers: [],
    visible: true,
    locked: false,
    reference: null,
  };
};

const upsertObject = (project: AnimProject, object: Model3DObject) => {
  const scene = model3dScene(project as unknown as { models3d?: ReturnType<typeof model3dScene> });
  const index = scene.objects.findIndex((entry) => entry.name === object.name);
  if (index >= 0) scene.objects[index] = object;
  else scene.objects.push(object);
  (project as unknown as { models3d: typeof scene }).models3d = scene;
};

const debrisObjects = (project: AnimProject, fragments: Fragment[]) => {
  const scene = model3dScene(project as unknown as { models3d?: ReturnType<typeof model3dScene> });
  scene.objects = scene.objects.filter((object) => !object.name.startsWith("Shard "));
  for (const fragment of fragments) {
    const verts: Array<{ x: number; y: number; z: number }> = [];
    for (let i = 0; i + 2 < fragment.positions.length; i += 3) {
      verts.push({
        x: fragment.positions[i]!,
        y: fragment.positions[i + 1]!,
        z: fragment.positions[i + 2]!,
      });
    }
    scene.objects.push({
      id: `shard_${fragment.index}`,
      name: `Shard ${fragment.index + 1}`,
      collection: "Debris",
      parentId: null,
      positions: verts,
      indices: fragment.indices,
      uv: [],
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      material: { color: "#b9a48c", roughness: 0.7, metallic: 0.05 },
      modifiers: [],
      visible: true,
      locked: false,
      reference: null,
    });
  }
  (project as unknown as { models3d: typeof scene }).models3d = scene;
  return scene.objects.filter((object) => object.name.startsWith("Shard ")).length;
};

const RUNNERS: Record<string, (project: AnimProject) => Vfx4Result> = {
  S876: (project) => {
    const settings = settingsOf(project);
    const sim = simulateParticles(project, settings, 24);
    const last = sim.frames[sim.frames.length - 1];
    const heights = last ? last.positions.filter((_, index) => index % 3 === 1) : [];
    const peak = heights.length ? Math.max(...heights) : 0;
    return {
      summary: `Particle system: ${sim.spawned} spawned, ${sim.live} live, peak height ${peak.toFixed(2)} over 24 frames from ${settings.particles.emitters.filter((e) => e.enabled).length} emitter(s).`,
      details: [
        `gravity from emitter, drag ${settings.particles.drag}%`,
        `collisions resolved: ${sim.collisions}`,
        "CPU Euler integration with drag, wind and sphere/ground collisions",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.particles.count = Math.max(8, Math.min(400, Math.round(own.particles.count)));
        own.particles.emitters = own.particles.emitters.map((emitter) => ({
          ...emitter,
          rate: Math.max(0, Math.min(600, emitter.rate)),
          life: Math.max(0.1, Math.min(10, emitter.life)),
        }));
      },
    };
  },
  S877: (project) => {
    const settings = settingsOf(project);
    const fire = simulateFire(settings, 20);
    const overlay = renderFxOverlay(96, 54, fire.frames[fire.frames.length - 1]?.positions ?? []);
    let hot = 0;
    for (let i = 0; i < overlay.data.length; i += 4) if ((overlay.data[i] ?? 0) > 0.2) hot += 1;
    return {
      summary: `Fire plume: ${fire.frames[0]?.positions.length ? fire.frames[0].positions.length / 3 : 0} particles rise ${fire.spread.toFixed(2)} units, peak ${fire.peakTemperature.toFixed(0)} K, covering ${hot} preview pixel(s).`,
      details: [
        `turbulence ${settings.fire.turbulence}%, height ${settings.fire.height}`,
        "Particle plume with buoyancy and a cooling blackbody ramp, not a volume fire solver",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.fire.enabled = true;
        own.fire.intensity = Math.max(0, Math.min(100, own.fire.intensity));
        own.fire.turbulence = Math.max(0, Math.min(100, own.fire.turbulence));
      },
    };
  },
  S878: (project) => {
    const settings = settingsOf(project);
    const smoke = simulateSmoke(settings, 20);
    const last = smoke.fields[smoke.fields.length - 1]!;
    let cells = 0;
    for (const value of last.data) if (value > 0.05) cells += 1;
    return {
      summary: `Smoke: ${last.w}×${last.h} density field, ${cells} active cells, mass ${smoke.mass.toFixed(1)}, peak density ${smoke.peak.toFixed(2)} after 20 steps.`,
      details: [
        `buoyancy ${settings.smoke.buoyancy}%, wind ${settings.smoke.wind}%, dissipation ${settings.smoke.dissipation}%`,
        "Semi-Lagrangian 2D advection: no 3D vorticity confinement",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.smoke.resolution = Math.max(12, Math.min(64, Math.round(own.smoke.resolution)));
        own.smoke.dissipation = Math.max(0, Math.min(60, own.smoke.dissipation));
      },
    };
  },
  S879: (project) => {
    const settings = settingsOf(project);
    const fluid = simulateFluid(settings, 14);
    const reduction = fluid.divergenceBefore
      ? (1 - fluid.divergenceAfter / fluid.divergenceBefore) * 100
      : 0;
    return {
      summary: `Fluid: ${fluid.speeds[0]?.w ?? 0}² velocity field over 14 steps; pressure solve (${fluid.iterations} Jacobi iterations) cuts divergence ${fluid.divergenceBefore.toFixed(2)} → ${fluid.divergenceAfter.toFixed(2)} (${reduction.toFixed(0)}%).`,
      details: [
        `viscosity ${settings.fluid.viscosity}%, gravity ${settings.fluid.gravity}`,
        "2D incompressible grid solver: not a 3D SPH/FLIP simulation",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.fluid.iterations = Math.max(1, Math.min(40, Math.round(own.fluid.iterations)));
        own.fluid.viscosity = Math.max(0, Math.min(100, own.fluid.viscosity));
      },
    };
  },
  S880: (project) => {
    const settings = settingsOf(project);
    const cloth = simulateCloth(settings, 20);
    const last = cloth.frames[cloth.frames.length - 1] ?? [];
    const top = last[1] ?? 0;
    const bottom = last[last.length - 1] ?? 0;
    return {
      summary: `Cloth: ${cloth.size}×${cloth.size} mass-spring grid, ${cloth.edges.length} constraints, max stretch ${cloth.maxStretch.toFixed(4)}, ${cloth.settled ? "settled" : "still moving"} over 20 frames.`,
      details: [
        `stiffness ${settings.cloth.stiffness}%, damping ${settings.cloth.damping}%, wind ${settings.cloth.wind}%`,
        `top row ${top.toFixed(2)}, bottom vertex ${bottom.toFixed(2)}`,
        "Verlet integration with constraint relaxation: no bending or self-collision",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.cloth.stiffness = Math.max(0, Math.min(100, own.cloth.stiffness));
        const sim = simulateCloth(own, 20);
        const frame = sim.frames[sim.frames.length - 1] ?? [];
        const mesh = gridMesh("Cloth", sim.size * sim.size, frame, "#d9c7e8");
        mesh.material.roughness = 0.7;
        upsertObject(target, mesh);
      },
    };
  },
  S881: (project) => {
    const settings = settingsOf(project);
    const hair = simulateHair(settings, 18);
    return {
      summary: `Hair: ${hair.strands} strands × ${hair.segments} segments, tip travel ${hair.tipTravel.toFixed(2)} units under gravity ${settings.hair.gravity}% and stiffness ${settings.hair.stiffness}%.`,
      details: [
        "Verlet strand chains with pinned roots and length constraints",
        "No guide hairs, clumping or collision with the body",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.hair.strands = Math.max(4, Math.min(64, Math.round(own.hair.strands)));
        own.hair.stiffness = Math.max(0, Math.min(100, own.hair.stiffness));
      },
    };
  },
  S882: (project) => {
    const settings = settingsOf(project);
    const fracture = fractureMesh(project, settings);
    if (!fracture.fragments.length) return noVfx();
    return {
      summary: `Fracture: “${fracture.objectName}” split into ${fracture.fragments.length} fragments (${fracture.triangles} triangles clustered around ${settings.fracture.pieces} seeds).`,
      details: [
        `largest fragment ${Math.max(...fracture.fragments.map((fragment) => fragment.triangles))} triangles`,
        "Voronoi-style triangle clustering: pieces are rigid clusters, not stress-propagated cracks",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.fracture.pieces = Math.max(2, Math.min(32, Math.round(own.fracture.pieces)));
        const result = fractureMesh(target, own);
        debrisObjects(target, result.fragments);
      },
    };
  },
  S883: (project) => {
    const settings = settingsOf(project);
    const rigid = simulateRigid(settings, 24);
    return {
      summary: `Rigid bodies: ${rigid.bodies} spheres, ${rigid.collisions} collisions over 24 frames, ${rigid.resting} at rest on the floor.`,
      details: [
        `gravity ${settings.rigid.gravity} m/s², restitution ${settings.rigid.restitution}%`,
        "Sphere bodies only: no boxes, friction or rotational inertia",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.rigid.restitution = Math.max(0, Math.min(100, own.rigid.restitution));
        own.rigid.bodies = Math.max(2, Math.min(12, Math.round(own.rigid.bodies)));
      },
    };
  },
  S884: (project) => {
    const settings = settingsOf(project);
    const soft = simulateSoft(settings, 18);
    const frame = soft.frames[soft.frames.length - 1] ?? [];
    const mesh = gridMesh("Soft Body", soft.frames.length ? 125 : 0, frame, "#8fd6b4");
    return {
      summary: `Soft body: 5³ lattice, ${soft.edges.length} springs, max stretch ${soft.maxStretch.toFixed(4)} after 18 frames${frame.length ? `; ${mesh.positions.length} vertices deformed` : ""}.`,
      details: [
        `stiffness ${settings.soft.stiffness}%, pressure ${settings.soft.pressure}%`,
        "Position-based lattice: no volume mesh or FEM solve",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.soft.iterations = Math.max(1, Math.min(20, Math.round(own.soft.iterations)));
        const sim = simulateSoft(own, 18);
        const last = sim.frames[sim.frames.length - 1] ?? [];
        upsertObject(target, gridMesh("Soft Body", last.length ? 125 : 0, last, "#8fd6b4"));
      },
    };
  },
  S885: (project) => {
    const settings = settingsOf(project);
    const calm: VfxSettings = {
      ...settings,
      wind: { ...settings.wind, speed: 0, gusts: 0, turbulence: 0 },
    };
    const still = simulateCloth(calm, 16);
    const windy = simulateCloth(settings, 16);
    const a = still.frames[still.frames.length - 1] ?? [];
    const b = windy.frames[windy.frames.length - 1] ?? [];
    let displacement = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i += 3) {
      displacement += Math.hypot(
        (a[i] ?? 0) - (b[i] ?? 0),
        (a[i + 1] ?? 0) - (b[i + 1] ?? 0),
        (a[i + 2] ?? 0) - (b[i + 2] ?? 0),
      );
    }
    const probe = windAt(settings, 0.5, { x: 0, y: 1, z: 0 });
    return {
      summary: `Wind at ${settings.wind.speed}% from ${settings.wind.direction}° moves the cloth ${displacement.toFixed(2)} units more than calm air; force vector ${probe.x.toFixed(2)}, ${probe.y.toFixed(2)}, ${probe.z.toFixed(2)}.`,
      details: [
        `turbulence ${settings.wind.turbulence}%, gusts ${settings.wind.gusts}%`,
        "Wind feeds the cloth, hair and particle solvers as a force field",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.wind.speed = Math.max(0, Math.min(100, own.wind.speed));
        own.wind.direction = ((own.wind.direction % 360) + 360) % 360;
      },
    };
  },
  S886: (project) => {
    const settings = settingsOf(project);
    const soft: VfxSettings = {
      ...settings,
      collisions: { ...settings.collisions, restitution: 0 },
    };
    const bouncy: VfxSettings = {
      ...settings,
      collisions: { ...settings.collisions, restitution: 95 },
    };
    const a = simulateParticles(project, soft, 20);
    const b = simulateParticles(project, bouncy, 20);
    const heightOf = (sim: typeof a) => {
      const last = sim.frames[sim.frames.length - 1];
      if (!last) return 0;
      const ys = last.positions.filter((_, index) => index % 3 === 1);
      return ys.length ? Math.max(...ys) : 0;
    };
    return {
      summary: `Particle collisions: ${a.collisions} contacts at 0% restitution vs ${b.collisions} at 95%; particle cloud height ${heightOf(a).toFixed(2)} → ${heightOf(b).toFixed(2)}.`,
      details: [
        `collision radius ${settings.collisions.radius}, ground ${settings.collisions.ground}`,
        "Contacts test ground plane and object bounding spheres",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.collisions.restitution = Math.max(0, Math.min(100, own.collisions.restitution));
        own.collisions.radius = Math.max(0.05, Math.min(2, own.collisions.radius));
      },
    };
  },
  S887: (project) => {
    const settings = settingsOf(project);
    const fracture = fractureMesh(project, settings);
    if (!fracture.fragments.length) return noVfx();
    const debris = simulateDebris(fracture.fragments, settings, 16);
    return {
      summary: `Debris: ${debris.pieces} pieces launched from the fracture at ${settings.fracture.force}% force, ${debris.landed} resting after 16 frames (spread ${settings.debris.spread}%).`,
      details: [
        "Debris uses the fractured fragment centroids as rigid bodies",
        "No fragment-fragment collision or tumbling geometry",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.debris.count = Math.max(2, Math.min(40, Math.round(own.debris.count)));
        const result = fractureMesh(target, own);
        debrisObjects(target, result.fragments);
      },
    };
  },
  S888: (project) => {
    const settings = settingsOf(project);
    const water = simulateWater(settings, 20);
    const last = water.frames[water.frames.length - 1] ?? [];
    const heightRange = last.length ? Math.max(...last) - Math.min(...last) : 0;
    return {
      summary: `Water: ${Math.sqrt(last.length)}² height field, RMS ${water.rms.toFixed(3)}, peak ${water.peak.toFixed(2)}, range ${heightRange.toFixed(2)} after 20 steps.`,
      details: [
        `damping ${settings.water.damping}%, ripple speed ${settings.water.ripple}%`,
        "Explicit 2D wave equation: no pressure-based 3D liquid",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.water.damping = Math.max(0, Math.min(60, own.water.damping));
        own.water.resolution = Math.max(12, Math.min(64, Math.round(own.water.resolution)));
        const sim = simulateWater(own, 20);
        const frame = sim.frames[sim.frames.length - 1] ?? [];
        upsertObject(target, gridMesh("Water", frame.length, frame, "#6fb7d8"));
      },
    };
  },
  S889: (project) => {
    const settings = settingsOf(project);
    const ocean = simulateOcean(settings, 12);
    const heights = ocean.heightAt;
    const range = heights.length ? Math.max(...heights) - Math.min(...heights) : 0;
    return {
      summary: `Ocean: 3 Gerstner waves over a ${ocean.size}² grid, amplitude ${(ocean.amplitude * 100).toFixed(0)}%, height range ${range.toFixed(3)} at wavelength ${settings.ocean.wavelength}.`,
      details: [
        `speed ${settings.ocean.speed}%, choppiness ${settings.ocean.choppiness}%, direction ${settings.ocean.direction}°`,
        "Gerstner sum sampled per grid vertex: no FFT spectrum or foam",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.ocean.amplitude = Math.max(0, Math.min(100, own.ocean.amplitude));
        own.ocean.wavelength = Math.max(0.5, Math.min(40, own.ocean.wavelength));
        const sim = simulateOcean(own, 12);
        upsertObject(target, gridMesh("Ocean", sim.size * sim.size, sim.heightAt, "#4f9bc4"));
      },
    };
  },
  S890: (project) => {
    const settings = settingsOf(project);
    const sim = simulateParticles(project, settings, 24);
    const stored = cacheSimulation(sim, settings);
    const restored = restoreCache(settings);
    const checksumIntact = restored.verified;
    settings.cache.frames = settings.cache.frames.map((frame) =>
      frame.frame === 0
        ? { ...frame, positions: frame.positions.map((value) => value + 0.01) }
        : frame,
    );
    const tampered = restoreCache(settings);
    const rebuilt = cacheSimulation(sim, settings);
    return {
      summary: `Cache: stored ${stored.stored} frame(s) (${settings.cache.capacity} capacity, dropped ${stored.dropped}), verified ${checksumIntact ? "ok" : "failed"}, tamper detected ${tampered.verified ? "no" : "yes"}, rebuilt ${rebuilt.stored} frame(s).`,
      details: [
        `checksum ${stored.checksum}`,
        "Frames are real particle positions with FNV checksums stored in AnimProject.vfx.cache",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        const source = simulateParticles(target, own, 24);
        cacheSimulation(source, own);
      },
    };
  },
  S891: (project) => {
    const settings = settingsOf(project);
    const base = baseRender(project);
    const graded = gradeImage(base.img, settings.grade);
    return {
      summary: `Colour grade: exposure ${settings.grade.exposure}, contrast ${settings.grade.contrast}, saturation ${settings.grade.saturation} move mean luma ${graded.meanBefore.toFixed(3)} → ${graded.meanAfter.toFixed(3)}.`,
      details: [
        `temperature ${settings.grade.temperature}, lift ${settings.grade.lift}, gamma ${settings.grade.gamma}, gain ${settings.grade.gain}`,
        "Lift/gamma/gain applied per channel on the rendered frame",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.grade.exposure = Math.max(-100, Math.min(100, own.grade.exposure));
        own.grade.contrast = Math.max(-100, Math.min(100, own.grade.contrast));
      },
    };
  },
  S892: (project) => {
    const settings = settingsOf(project);
    const base = baseRender(project);
    const bloom = bloomImage(base.img, settings.bloom);
    const d = diff(base.img, bloom.img);
    return {
      summary: `Bloom: threshold ${settings.bloom.threshold}%, intensity ${settings.bloom.intensity}% picks up ${bloom.energy.toFixed(2)} energy and changes ${d.changed} pixel(s).`,
      details: [
        `blur radius ${settings.bloom.radius}, glare ${settings.bloom.glare}%`,
        "Threshold + box blur + additive composite, not a mip-chain bloom",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.bloom.enabled = true;
        own.bloom.intensity = Math.max(0, Math.min(100, own.bloom.intensity));
      },
    };
  },
  S893: (project) => {
    const settings = settingsOf(project);
    const samples = Math.max(2, Math.min(6, Math.round(settings.motionBlur.samples)));
    const frames: Img[] = [];
    for (let i = 0; i < samples; i++) {
      const shifted = clone(project);
      const angle = (i / (samples - 1) - 0.5) * (settings.motionBlur.shutter / 240) * 40;
      for (const object of objects(shifted)) {
        object.rotation = { ...object.rotation, y: object.rotation.y + angle };
      }
      frames.push(baseRender(shifted).img);
    }
    const still = frames[0]!;
    const blurred = motionBlurFrames(frames, settings.motionBlur.shutter);
    const d = diff(still, blurred.img);
    return {
      summary: `Motion blur: ${blurred.samples} sub-frame samples over a ${settings.motionBlur.shutter}° shutter change ${d.changed} pixel(s) (mean Δ ${d.mean.toFixed(3)}).`,
      details: [
        "Sub-frames are real re-renders with the scene rotated across the shutter",
        "Object rotation is the motion source; no velocity-buffer motion blur",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.motionBlur.enabled = true;
        own.motionBlur.samples = Math.max(2, Math.min(6, Math.round(own.motionBlur.samples)));
        own.motionBlur.shutter = Math.max(1, Math.min(360, own.motionBlur.shutter));
      },
    };
  },
  S894: (project) => {
    const settings = settingsOf(project);
    const base = baseRender(project);
    const dof = depthOfField(base.img, base.depth, settings.dof);
    const d = diff(base.img, dof.img);
    return {
      summary: `Depth of field: focus plane ${dof.focusDepth.toFixed(2)} world units, aperture ${settings.dof.aperture}, ${dof.blurred} pixel(s) outside the focal range, ${d.changed} changed.`,
      details: [
        `${settings.dof.samples} blur samples`,
        "Depth-driven blur from the renderer's own z-buffer",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.dof.enabled = true;
        own.dof.aperture = Math.max(0, Math.min(100, own.dof.aperture));
        own.dof.samples = Math.max(2, Math.min(24, Math.round(own.dof.samples)));
      },
    };
  },
  S895: (project) => {
    const settings = settingsOf(project);
    const base = baseRender(project);
    const chroma = chromaticImage(base.img, settings.chromatic);
    const plain = chromaticImage(base.img, { ...settings.chromatic, amount: 0 });
    const d = diff(plain.img, chroma.img);
    return {
      summary: `Chromatic aberration: amount ${settings.chromatic.amount}% / radial ${settings.chromatic.radial}% shifts channels up to ${chroma.maxShift.toFixed(2)} px and changes ${d.changed} pixel(s).`,
      details: ["R/B sampled at different radii around the frame centre"],
      apply: (target) => {
        const own = settingsOf(target);
        own.chromatic.enabled = true;
        own.chromatic.amount = Math.max(0, Math.min(100, own.chromatic.amount));
      },
    };
  },
  S896: (project) => {
    const settings = settingsOf(project);
    const base = baseRender(project);
    const vignette = vignetteImage(base.img, settings.vignette);
    const d = diff(base.img, vignette.img);
    return {
      summary: `Vignette: amount ${settings.vignette.amount}% / softness ${settings.vignette.softness}% darkens corners to ${(vignette.darkest * 100).toFixed(0)}% and changes ${d.changed} pixel(s).`,
      details: ["Radial falloff with smoothstep weighting"],
      apply: (target) => {
        const own = settingsOf(target);
        own.vignette.enabled = true;
        own.vignette.amount = Math.max(0, Math.min(100, own.vignette.amount));
      },
    };
  },
  S897: (project) => {
    const settings = settingsOf(project);
    const base = baseRender(project);
    const grained = grainImage(base.img, settings.grain);
    const again = grainImage(base.img, settings.grain);
    const same = grained.img.data.every((value, index) => value === again.img.data[index]);
    const d = diff(base.img, grained.img);
    return {
      summary: `Film grain: amount ${settings.grain.amount}% at cell ${settings.grain.size} changes ${d.changed} pixel(s) (amplitude ${grained.amplitude.toFixed(3)}), ${same ? "deterministic" : "non-deterministic"} for the same seed.`,
      details: [
        `coloured grain ${settings.grain.colored ? "on" : "off"}`,
        `seed ${settings.grain.seed}`,
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.grain.enabled = true;
        own.grain.amount = Math.max(0, Math.min(100, own.grain.amount));
      },
    };
  },
  S898: (project) => {
    const settings = settingsOf(project);
    const base = baseRender(project);
    const depth = depthImage(base.depth, base.img.w, base.img.h);
    const bloom = bloomImage(base.img, settings.bloom).img;
    const fx = renderFxOverlay(
      base.img.w,
      base.img.h,
      simulateParticles(project, settings, 16).frames.at(-1)?.positions ?? [],
    );
    const composite = compositeLayers({ beauty: base.img, depth, ink: depth, bloom, fx }, settings);
    return {
      summary: `Layer compositor: ${composite.used} of ${settings.layers.length} enabled layer(s) blended (${composite.missing.length ? `missing ${composite.missing.join(", ")}` : "all sources present"}), output mean luma ${mean(composite.img).toFixed(3)}.`,
      details: [
        `layers: ${settings.layers
          .filter((layer) => layer.enabled)
          .map((layer) => `${layer.name}(${layer.blend})`)
          .join(", ")}`,
        "Sources are real passes from this frame (beauty, depth, bloom, particles)",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.layers = own.layers.map((layer) => ({
          ...layer,
          opacity: Math.max(0, Math.min(1, layer.opacity)),
        }));
      },
    };
  },
  S899: (project) => {
    const settings = settingsOf(project);
    const base = baseRender(project);
    const evaluated = evaluateVfxGraph(base.img, settings);
    const brokenCheck = validateVfxGraph({
      ...settings,
      graph: {
        nodes: [
          { id: "src", kind: "source", name: "Beauty", value: 1 },
          { id: "a", kind: "grade", name: "Grade", value: 0.5 },
          { id: "b", kind: "bloom", name: "Bloom", value: 0.5 },
          { id: "out", kind: "output", name: "Output", value: 1 },
        ],
        links: [
          { from: "src", to: "a" },
          { from: "a", to: "b" },
          { from: "b", to: "a" },
          { from: "b", to: "out" },
        ],
      },
    });
    return {
      summary: `VFX graph: ${evaluated.applied.length} node(s) evaluated (${evaluated.applied.join("; ") || "pass-through"}); invalid graph correctly rejected ${brokenCheck.ok ? "no" : "yes"}: ${brokenCheck.issues[0] ?? "none"}.`,
      details: [
        `graph state: ${evaluated.check.ok ? "valid" : evaluated.check.issues.join("; ")}`,
        "Node evaluation applies real image operations to connected data",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        const check = validateVfxGraph(own);
        if (!check.ok) return;
      },
    };
  },
  S900: (project) => {
    const settings = settingsOf(project);
    const base = baseRender(project);
    const covered = [...base.depth].filter((value) => Number.isFinite(value)).length;
    const inspection = inspectVfx(settings, {
      luma: mean(base.img),
      covered,
      frameWidth: base.img.w,
      frameHeight: base.img.h,
    });
    const broken = clone(project);
    const brokenSettings = settingsOf(broken);
    brokenSettings.particles.emitters = [];
    brokenSettings.cache.frames = [];
    brokenSettings.cache.invalidated = true;
    brokenSettings.bloom.intensity = 100;
    const brokenInspection = inspectVfx(brokenSettings, {
      luma: 0.001,
      covered: 0,
      frameWidth: 8,
      frameHeight: 8,
    });
    return {
      summary: `VFX check: ${inspection.issues.length === 0 ? "no issues" : `${inspection.issues.length} issue(s)`} in the current setup; the broken fixture reports ${brokenInspection.issues.length} (${brokenInspection.issues[0] ?? "none"}).`,
      details: inspection.issues.length
        ? inspection.issues.slice(0, 6)
        : [`checked: ${inspection.checked.join(", ")}`],
      apply: (target) => {
        const own = settingsOf(target);
        own.bloom.intensity = Math.max(0, Math.min(90, own.bloom.intensity));
        own.vignette.amount = Math.max(0, Math.min(90, own.vignette.amount));
        own.grain.amount = Math.max(0, Math.min(80, own.grain.amount));
      },
    };
  },
};

// A tiny helper used by the panel to reset emitters deterministically.
export const createEmitter = (name: string): Emitter => newEmitter(name);
export const randomSeed = (seed: number) => seededRandom(seed);

/** Corrected master catalogue: S876–S900 (see vz-sim/catalogue9). */
export const VFX4_IDS = CORRECTED_ROWS.filter((row) => row.id >= "S876" && row.id <= "S900").map(
  (row) => row.id,
);

export const VFX4_STATUS: Record<string, "done" | "partial"> = Object.fromEntries(
  VFX4_IDS.map((id) => [id, CORRECTED_STATUS[id] === "done" ? "done" : "partial"]),
);

export function runVfx4(id: string, project: AnimProject): Vfx4Result | null {
  // The corrected catalogue owns the 876–900 mapping; the old per-id runners
  // stay available as engine-level fallbacks only.
  const mapped = runSimId(id, project);
  if (mapped) return mapped;
  const runner = RUNNERS[id];
  if (!runner) return null;
  try {
    return runner(project);
  } catch (error) {
    return {
      summary: `${id} could not run: ${error instanceof Error ? error.message : String(error)}`,
      details: [],
    };
  }
}

export { baseRender, boundingSphere, gridMesh };
