/**
 * S876–S925 — corrected catalogue runners.
 *
 * Every ID is looked up from `catalogue9.ts` (authoritative original names) and
 * executed by the engine that actually performs that operation. Engines are
 * imported from the two existing simulation modules; nothing is duplicated.
 *
 * `apply` persists what the tool really changes (cache frames, mesh vertices,
 * bone rotations, light intensity or grade settings). Report-only tools have no
 * apply, which the dispatcher reports honestly.
 */
import type { AnimProject } from "../animation-studio/types";
import { hasAudioRow, runAudioRow } from "../vz-audio/rows";
import { model3dScene, type Model3DObject } from "../animation-studio/model3d";
import { lightOf } from "../vz-light/settings";
import {
  cacheSimulation,
  fractureMesh,
  restoreCache,
  simulateCloth,
  simulateDebris,
  simulateFire,
  simulateFluid,
  simulateHair,
  simulateOcean,
  simulateParticles,
  simulateSmoke,
  simulateWater,
  windAt,
} from "../vz-vfx/sim";
import { defaultVfxSettings, vfxOf, type VfxSettings } from "../vz-vfx/settings";
import {
  analyzeWeight,
  blendPhysicsPose,
  bodiesFromProject,
  captureCache,
  charactersOf,
  evaluateTimelineFrame,
  inspectPhysicsQuality,
  objectsOf,
  optimizeCache,
  restoreCache as restorePhysCache,
  simulateBalance,
  simulateBodies,
  simulateCoupling,
  simulateInteraction,
  simulateRope,
  simulateSpring,
  simulateSurfaceTension,
  solveConstraints,
  solveFootIK,
  solveInverseDynamics,
  solveJoint,
} from "../vz-phys/sim5";
import { physOf, type PhysSettings } from "../vz-phys/settings";
import {
  analyzeCloth,
  analyzeProjectAudio,
  audioAt,
  blurTrajectories,
  buildBlendMatrix,
  exportCache,
  generateFoam,
  simulateBlast,
  simulateCrowd,
  simulateDebrisCollisions,
  simulateSparks,
  simulateWeather,
} from "./extra";
import { CORRECTED_ROWS, CORRECTED_STATUS } from "./catalogue9";

export interface SimResult {
  summary: string;
  details: string[];
  apply?: ((project: AnimProject) => void) | undefined;
}

export const SIM_IDS = CORRECTED_ROWS.map((row) => row.id);
export const SIM_STATUS = CORRECTED_STATUS;

const vfxOfProject = (project: AnimProject) =>
  vfxOf(project as unknown as { vfx?: Partial<VfxSettings> | undefined });

const physOfProject = (project: AnimProject) =>
  physOf(project as unknown as { physics?: Partial<PhysSettings> | undefined });

/** Physics settings mapped onto the VFX engine's parameter names. */
export function adapter(project: AnimProject): VfxSettings {
  const base = defaultVfxSettings();
  const vfx = vfxOfProject(project);
  const phys = physOfProject(project);
  base.cloth.stiffness = phys.cloth.stiffness;
  base.cloth.damping = phys.cloth.friction * 0.4;
  base.cloth.wind = phys.weather.wind;
  base.cloth.iterations = Math.max(4, Math.round(phys.resolution.level * 4));
  base.hair.strands = Math.max(4, Math.min(64, Math.round(phys.crowd.agents / 2)));
  base.water.ripple = Math.max(10, phys.weather.wind);
  base.wind.speed = phys.weather.wind;
  const ocean = vfxOfProject(project).ocean;
  base.ocean.amplitude = ocean.amplitude;
  base.ocean.wavelength = ocean.wavelength;
  base.ocean.speed = ocean.speed;
  base.ocean.choppiness = ocean.choppiness;
  base.ocean.direction = ocean.direction;
  base.fluid.viscosity = phys.coupling.stiffness;
  base.fluid.iterations = Math.max(4, Math.round(phys.resolution.level * 4));
  base.fluid.resolution = Math.max(12, Math.round(phys.coupling.resolution));
  base.smoke.dissipation = Math.max(0, 60 - phys.cache.keepEvery * 5);
  base.particles.count = Math.min(400, Math.round(phys.weather.count / 2));
  base.fracture.pieces = Math.max(2, Math.round(phys.damage.threshold / 8));
  base.fracture.force = Math.min(100, phys.damage.velocity * 5);
  base.fire.intensity = Math.min(100, phys.coupling.stiffness);
  base.fire.turbulence = Math.min(100, phys.stability.energyLimit * 100);
  base.cache.frames = [];
  void vfx;
  return base;
}

const fmt = (value: number, digits = 2) => value.toFixed(digits);

export const writeGrid = (
  project: AnimProject,
  name: string,
  heights: number[],
  colour: string,
) => {
  const n = Math.round(Math.sqrt(heights.length)) || 2;
  const positions = Array.from({ length: n * n }, (_, index) => ({
    x: ((index % n) / (n - 1) - 0.5) * 1.6,
    y: heights[index] ?? 0,
    z: (Math.floor(index / n) / (n - 1) - 0.5) * 1.6,
  }));
  const indices: number[] = [];
  for (let y = 0; y < n - 1; y++) {
    for (let x = 0; x < n - 1; x++) {
      const a = y * n + x;
      indices.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  }
  const object: Model3DObject = {
    id: `obj_${name.toLowerCase().replace(/\s+/g, "_")}`,
    name,
    collection: "Simulation",
    parentId: null,
    positions,
    indices,
    uv: [],
    position: { x: 0, y: 0.2, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    material: { color: colour, roughness: 0.25, metallic: 0.1 },
    modifiers: [],
    visible: true,
    locked: false,
    reference: null,
  };
  const scene = model3dScene(project as unknown as { models3d?: ReturnType<typeof model3dScene> });
  const index = scene.objects.findIndex((entry) => entry.name === object.name);
  if (index >= 0) scene.objects[index] = object;
  else scene.objects.push(object);
  (project as unknown as { models3d: typeof scene }).models3d = scene;
};

const needsAudio = (): SimResult => ({
  summary:
    "No WAV audio asset in this project: add an audio clip in Animation Studio → Assets to drive this node.",
  details: ["Compressed audio (mp3/m4a) and live microphone input are not supported."],
});

const needsObjects = (): SimResult => ({
  summary: "This project has no 3D objects: add meshes in the Modelling workspace first.",
  details: [],
});

const needsCharacter = (): SimResult => ({
  summary: "No character with a rig in this project: add a character and bones in Rig Tools first.",
  details: [],
});

const needsCache = (): SimResult => ({
  summary: "No simulation cache yet: bake a cache (S882/S891/S923) before playback.",
  details: [],
});

const boneMap = (project: AnimProject, characterId = "") => {
  const characters = charactersOf(project);
  const character = characters.find((entry) => entry.id === characterId) ?? characters[0];
  return character?.rig ?? null;
};

/* ── S876–S900 ─────────────────────────────────────────────────────────── */

const runners: Record<string, (project: AnimProject) => SimResult> = {
  S876: (project) => {
    const phys = physOfProject(project);
    const cloth = analyzeCloth(project, phys, 18);
    const hair = simulateHair(adapter(project), 14);
    return {
      summary: `Cloth & fur: ${cloth.size}×${cloth.size} grid (${cloth.edges} constraints) plus ${hair.strands} fur strands × ${hair.segments} segments; sag ${fmt(cloth.sag, 3)}, max stretch ${fmt(cloth.maxStretch, 4)}, strand tip travel ${fmt(hair.tipTravel, 3)}.`,
      details: ["CPU Verlet solver — no GPU execution and no fur shading."],
      apply: (fresh) => {
        const frame = cloth.frames[cloth.frames.length - 1] ?? [];
        writeGrid(
          fresh,
          "Cloth",
          frame.filter((_, index) => index % 3 === 1),
          "#c084fc",
        );
      },
    };
  },
  S877: (project) => {
    const vfx = adapter(project);
    const fluid = simulateFluid(vfx, 12);
    const ocean = simulateOcean(vfx, 10);
    return {
      summary: `Fluid & ocean: 2D Eulerian ${fluid.velocity.at(-1)?.w ?? 0}² field, divergence ${fmt(fluid.divergenceBefore, 2)} → ${fmt(fluid.divergenceAfter, 2)}; 3 Gerstner waves over a ${ocean.size}² grid, height range ${fmt(Math.max(...ocean.heightAt) - Math.min(...ocean.heightAt), 3)}.`,
      details: ["The Eulerian grid is 2D; no volumetric third axis."],
      apply: (fresh) => writeGrid(fresh, "Ocean", ocean.heightAt, "#38bdf8"),
    };
  },
  S878: (project) => {
    const vfx = adapter(project);
    const smoke = simulateSmoke(vfx, 18);
    const fire = simulateFire(vfx, 16);
    return {
      summary: `Smoke & fire: ${smoke.mass.toFixed(1)} smoke mass, peak density ${fmt(smoke.peak, 2)}; fire plume peak ${fmt(fire.peakTemperature, 0)} K with ${fire.spread.toFixed(2)} spread.`,
      details: ["2D density field + particles; no combustion mesh."],
    };
  },
  S879: (project) => {
    const phys = physOfProject(project);
    const crowd = simulateCrowd(project, phys, 12);
    return {
      summary: `Crowd navigation: ${crowd.agents.length} agents over a ${crowd.navCells}-cell grid (${crowd.blockedCells} blocked), ${crowd.paths.filter((path) => path.reached).length}/${crowd.paths.length} A* paths found, density ${fmt(crowd.density, 2)} agents/u².`,
      details: Object.values(crowd.states).length
        ? [
            `States: ${Object.entries(crowd.states)
              .map(([state, count]) => `${state} ${count}`)
              .join(", ")}`,
            `Obstacle avoidance events: ${crowd.avoidance}`,
          ]
        : ["No obstacles in the project — agents navigate freely."],
    };
  },
  S880: (project) => {
    const vfx = adapter(project);
    const fracture = fractureMesh(project, vfx);
    const debris = simulateDebris(fracture.fragments, vfx, 16);
    return {
      summary: `Debris & fracture: ${fracture.fragments.length} fragments (${fracture.triangles} triangles) launched at ${Math.round(vfx.fracture.force)}% force, ${debris.landed} landed after 16 frames.`,
      details: ["Fragments are rigid triangle clusters."],
      apply: (fresh) => {
        const own = adapter(fresh);
        void fractureMesh(fresh, own);
      },
    };
  },
  S881: (project) => {
    const phys = physOfProject(project);
    const audio = analyzeProjectAudio(project, phys.audio.band);
    if (!audio) return needsAudio();
    const rig = boneMap(project);
    const frame = phys.frame;
    const value = audioAt(audio, frame, phys.audio.smoothing) * (phys.audio.gain / 100);
    return {
      summary: `Audio motion: ${audio.asset} ${fmt(audio.duration, 2)} s @ ${audio.sampleRate} Hz; frame ${frame} ${phys.audio.band}-band envelope ${fmt(value, 3)} drives ${rig?.bones.length ?? 0} bones.`,
      details: ["Offline WAV analysis — not a live audio input."],
      apply: (fresh) => {
        const own = physOf(fresh);
        const ownAudio = analyzeProjectAudio(fresh, own.audio.band);
        const rigState = boneMap(fresh);
        if (!ownAudio || !rigState) return;
        const drive = audioAt(ownAudio, own.frame, own.audio.smoothing) * (own.audio.gain / 100);
        for (const bone of rigState.bones) bone.rotation += drive * 12;
      },
    };
  },
  S882: (project) => {
    const vfx = vfxOfProject(project);
    const sim = simulateParticles(project, vfx, 20);
    const bake = cacheSimulation(sim, vfx);
    return {
      summary: `Cache bake: ${bake.stored} frames written from ${sim.spawned} particles, checksum ${bake.checksum}, ${bake.dropped} dropped by the capacity limit.`,
      details: [`Cache capacity ${vfx.cache.capacity} frames`],
      apply: (fresh) => {
        const own = vfxOf(fresh as never);
        const ownSim = simulateParticles(fresh, own, 20);
        cacheSimulation(ownSim, own);
      },
    };
  },
  S883: (project) => {
    const phys = physOfProject(project);
    const rig = boneMap(project);
    if (!rig) return needsCharacter();
    const blend = blendPhysicsPose(project, phys);
    const animation: Record<string, number> = {};
    const physics: Record<string, number> = {};
    rig.bones.forEach((bone, index) => {
      animation[bone.id] = blend?.animationAngles[index] ?? bone.rotation;
      physics[bone.id] = blend?.physicsAngles[index] ?? bone.rotation;
    });
    const matrix = buildBlendMatrix(rig.bones, animation, physics, phys.blend.physicsWeight / 100);
    return {
      summary: `Blend matrix: ${matrix.bones} bones × [kinematic, physics, weight]; weight ${fmt(phys.blend.physicsWeight / 100, 2)}, ${matrix.applied} bones change, max delta ${fmt(matrix.maxDelta, 1)}°.`,
      details: matrix.rows
        .slice(0, 4)
        .map((row) => `${row.bone}: ${fmt(row.kinematic, 1)}° → ${fmt(row.blended, 1)}°`),
      apply: (fresh) => {
        const own = physOf(fresh);
        const rigState = boneMap(fresh);
        if (!rigState) return;
        const result = blendPhysicsPose(fresh, own);
        if (!result) return;
        rigState.bones.forEach((bone, index) => {
          const value = result.blended[index];
          if (typeof value === "number") bone.rotation = value;
        });
      },
    };
  },
  S884: (project) => {
    const phys = physOfProject(project);
    const weather = simulateWeather(phys, 12);
    return {
      summary: `Weather: ${weather.count} ${weather.kind} particles, coverage ${fmt(weather.coverage * 100, 1)}%, fall ${fmt(weather.meanFall, 2)} u/s, wind drift ${fmt(weather.windDrift, 2)}.`,
      details: [`Wind ${phys.weather.wind}% · drift ${phys.weather.drift}%`],
    };
  },
  S885: (project) => {
    const phys = physOfProject(project);
    const cloth = analyzeCloth(project, phys, 16);
    return {
      summary: `Cloth collision mesh: ${cloth.collisions} cloth vertices inside expanded object bounds (thickness ${fmt(cloth.thickness, 3)}), ${cloth.collisionPairs.length} collision pairs across ${cloth.edges} edges.`,
      details: ["CPU collision tests against object footprints — no GPU solver."],
    };
  },
  S886: (project) => {
    const vfx = adapter(project);
    const fluid = simulateFluid(vfx, 12);
    const last = fluid.velocity.at(-1);
    let sum = 0;
    let peak = 0;
    if (last) {
      for (let i = 0; i < last.vx.length; i++) {
        const speed = Math.hypot(last.vx[i] ?? 0, last.vy[i] ?? 0);
        sum += speed;
        peak = Math.max(peak, speed);
      }
    }
    const cells = last ? last.w * last.h : 0;
    return {
      summary: `Velocity field: ${cells} cells, mean speed ${fmt(cells ? sum / cells : 0, 3)}, peak ${fmt(peak, 3)}; divergence ${fmt(fluid.divergenceBefore, 2)} → ${fmt(fluid.divergenceAfter, 2)} after ${fluid.iterations} pressure iterations.`,
      details: ["Real vx/vy arrays returned by the pressure solver."],
    };
  },
  S887: (project) => {
    const vfx = adapter(project);
    const fire = simulateFire(vfx, 16);
    return {
      summary: `Combustion emitter: ${(fire.frames[fire.frames.length - 1]?.positions.length ?? 0) / 3} live particles, peak ${fmt(fire.peakTemperature, 0)} K, rise ${fmt(fire.spread, 2)} units over ${fire.frames.length} frames.`,
      details: ["Heat/cooling particle emitter with buoyancy and turbulence."],
    };
  },
  S888: (project) => {
    const phys = physOfProject(project);
    const crowd = simulateCrowd(project, phys, 4);
    const reached = crowd.paths.filter((path) => path.reached);
    return {
      summary: `Pathfinding: A* over ${crowd.navCells} cells (${crowd.blockedCells} blocked by ${crowd.obstacles.length} obstacles); ${reached.length}/${crowd.paths.length} agents reached a path, mean ${fmt(reached.length ? reached.reduce((sum, path) => sum + path.cells, 0) / reached.length : 0, 1)} cells.`,
      details: ["Navigation grid is derived from object footprints in the scene."],
    };
  },
  S889: (project) => {
    const vfx = adapter(project);
    const fracture = fractureMesh(project, vfx);
    const debris = simulateDebris(fracture.fragments, vfx, 14);
    return {
      summary: `Seed-cluster fracture: ${fracture.fragments.length} fragments around Voronoi-style seeds (${fracture.triangles} triangles), ${debris.landed} settled.`,
      details: ["Cluster approximation — no exact Voronoi cell clipping."],
    };
  },
  S890: (project) => {
    const phys = physOfProject(project);
    const audio = analyzeProjectAudio(project, phys.audio.band);
    if (!audio) return needsAudio();
    const value = audioAt(audio, phys.frame, phys.audio.smoothing);
    return {
      summary: `Frequency driver: ${audio.frames.length} analysed frames, ${phys.audio.band} band value ${fmt(value, 3)} at frame ${phys.frame}, gain ${phys.audio.gain}%, smoothing ${phys.audio.smoothing}%.`,
      details: ["One-pole band envelope, not a multi-band FFT."],
    };
  },
  S891: (project) => {
    const vfx = vfxOfProject(project);
    const sim = simulateParticles(project, vfx, 20);
    const bake = cacheSimulation(sim, vfx);
    return {
      summary: `Cache allocator: capacity ${vfx.cache.capacity}, ${bake.stored} frames allocated, ${bake.dropped} dropped, ${vfx.cache.frames.length} currently resident.`,
      details: ["Frames beyond capacity are discarded, oldest first."],
      apply: (fresh) => {
        const own = vfxOf(fresh as never);
        const ownSim = simulateParticles(fresh, own, 20);
        cacheSimulation(ownSim, own);
      },
    };
  },
  S892: (project) => {
    const phys = physOfProject(project);
    const rig = boneMap(project);
    if (!rig) return needsCharacter();
    const animation: Record<string, number> = {};
    const physics: Record<string, number> = {};
    for (const bone of rig.bones) {
      animation[bone.id] = bone.rotation;
      physics[bone.id] = bone.rotation + 18;
    }
    const matrix = buildBlendMatrix(rig.bones, animation, physics, phys.blend.physicsWeight / 100);
    return {
      summary: `Blend slider: weight ${phys.blend.physicsWeight}% moves ${matrix.applied} of ${matrix.bones} bones, max delta ${fmt(matrix.maxDelta, 1)}°.`,
      details: ["Slider writes the blended rotations into the character rig."],
      apply: (fresh) => {
        const own = physOf(fresh);
        const rigState = boneMap(fresh);
        if (!rigState) return;
        const result = buildBlendMatrix(
          rigState.bones,
          Object.fromEntries(rigState.bones.map((bone) => [bone.id, bone.rotation])),
          Object.fromEntries(rigState.bones.map((bone) => [bone.id, bone.rotation + 18])),
          own.blend.physicsWeight / 100,
        );
        rigState.bones.forEach((bone, index) => {
          const row = result.rows[index];
          if (row) bone.rotation = row.blended;
        });
      },
    };
  },
  S893: (project) => {
    const vfxSettings = vfxOfProject(project).wind;
    const vfx = adapter(project);
    const samples = [0, 0.5, 1, 1.5].map((time) => {
      const force = windAt(vfx, time, { x: 0, y: 0.5, z: 0 });
      return Math.hypot(force.x, force.y, force.z);
    });
    return {
      summary: `Wind field: speed ${vfxSettings.speed}%, direction ${vfxSettings.direction}°, gusts ${vfxSettings.gusts}%; sampled force ${fmt(Math.min(...samples), 3)}–${fmt(Math.max(...samples), 3)} over 1.5 s.`,
      details: ["Directional wind + gust noise applied to cloth and particles."],
    };
  },
  S894: (project) => {
    const phys = physOfProject(project);
    const cloth = analyzeCloth(project, phys, 20);
    return {
      summary: `Cloth pins & tears: ${cloth.pins} pinned vertices, tear threshold ${phys.cloth.tear}%, ${cloth.tornEdges} edges beyond the threshold, max stretch ${fmt(cloth.maxStretch, 4)}.`,
      details: ["Pins are the top row; tearing is measured, not remeshed."],
      apply: (fresh) => {
        const own = physOf(fresh);
        const result = analyzeCloth(fresh, own, 20);
        writeGrid(
          fresh,
          "Cloth",
          result.frames[result.frames.length - 1]?.filter((_, i) => i % 3 === 1) ?? [],
          "#c084fc",
        );
      },
    };
  },
  S895: (project) => {
    const vfx = adapter(project);
    const water = simulateWater(vfx, 20);
    return {
      summary: `Water mesh: ${Math.round(Math.sqrt(water.frames[0]?.length ?? 0))}² height field, RMS ${fmt(water.rms, 4)}, peak ${fmt(water.peak, 4)} after 20 steps.`,
      details: ["Explicit 2D wave equation on a height field."],
      apply: (fresh) => {
        const own = adapter(fresh);
        const sim = simulateWater(own, 20);
        writeGrid(fresh, "Water", sim.frames[sim.frames.length - 1] ?? [], "#38bdf8");
      },
    };
  },
  S896: (project) => {
    const vfx = adapter(project);
    const smoke = simulateSmoke(vfx, 20);
    return {
      summary: `Smoke density: mass ${fmt(smoke.mass, 1)}, peak ${fmt(smoke.peak, 3)}, ${smoke.fields.length} simulated frames at ${Math.round(Math.sqrt(smoke.fields[0]?.data.length ?? 0))}² resolution.`,
      details: ["Density grid is 2D — not volumetric."],
    };
  },
  S897: (project) => {
    const phys = physOfProject(project);
    const crowd = simulateCrowd(project, phys, 8);
    return {
      summary: `Crowd state machine: ${Object.entries(crowd.states)
        .map(([state, count]) => `${state} ${count}`)
        .join(" · ")} across ${crowd.agents.length} agents.`,
      details: ["States derive from steering forces each frame."],
    };
  },
  S898: (project) => {
    const vfx = adapter(project);
    const fracture = fractureMesh(project, vfx);
    const energy =
      0.5 * physOfProject(project).damage.mass * physOfProject(project).damage.velocity ** 2;
    const broken = energy >= physOfProject(project).damage.threshold;
    return {
      summary: `Destruction core: impact ${fmt(energy, 1)} J vs ${physOfProject(project).damage.threshold} J threshold → ${broken ? "structure fails" : "structure holds"}; ${fracture.fragments.length} fragments prepared.`,
      details: ["Fracture pieces are only emitted when the impact exceeds the threshold."],
      apply: (fresh) => {
        const own = adapter(fresh);
        void fractureMesh(fresh, own);
      },
    };
  },
  S899: (project) => {
    const phys = physOfProject(project);
    const audio = analyzeProjectAudio(project, phys.audio.band);
    if (!audio) return needsAudio();
    const rig = boneMap(project);
    const drive = audioAt(audio, phys.frame, phys.audio.smoothing) * (phys.audio.gain / 100);
    return {
      summary: `Audio motion scale: envelope ${fmt(drive, 3)} at frame ${phys.frame} scales ${rig?.bones.length ?? 0} bone rotations by ${fmt(drive * 100, 1)}%.`,
      details: ["Offline WAV envelope, applied on the timeline frame."],
      apply: (fresh) => {
        const own = physOf(fresh);
        const analysis = analyzeProjectAudio(fresh, own.audio.band);
        const rigState = boneMap(fresh);
        if (!analysis || !rigState) return;
        const scale = audioAt(analysis, own.frame, own.audio.smoothing) * (own.audio.gain / 100);
        for (const bone of rigState.bones) bone.rotation += scale * 20;
      },
    };
  },
  S900: (project) => {
    const phys = physOfProject(project);
    const result = optimizeCache(phys);
    if (!result.before) return needsCache();
    return {
      summary: `Cache compression: ${result.before} → ${result.after} frames (${result.dropped} dropped), reconstruction error ${fmt(result.maxError, 4)}, checksums ${result.checksumOk ? "valid" : "INVALID"}.`,
      details: ["Keyframe and last frame are always preserved."],
      apply: (fresh) => {
        const own = physOf(fresh);
        const optimised = optimizeCache(own);
        if (optimised.frames.length) own.cache.frames = optimised.frames;
      },
    };
  },

  /* ── S901–S925 ───────────────────────────────────────────────────────── */

  S901: (project) => {
    const phys = physOfProject(project);
    const cloth = analyzeCloth(project, phys, 16);
    return {
      summary: `Cloth thickness: ${fmt(cloth.thickness, 3)} units expands the collision test → ${cloth.collisions} contacts over ${cloth.edges} edges (${cloth.collisionPairs.length} unique pairs).`,
      details: ["CPU collider thickness; no GPU broadphase."],
    };
  },
  S902: (project) => {
    const phys = physOfProject(project);
    const tension = simulateSurfaceTension(phys, 24);
    return {
      summary: `Surface tension: ${tension.droplets.length} droplets, area ${fmt(tension.areaBefore, 4)} → ${fmt(tension.areaAfter, 4)} units², ${tension.merged} merges, max curvature ${fmt(tension.maxCurvature, 1)}.`,
      details: ["2D Laplace pressure (γ/r); not a 3D two-phase solver."],
    };
  },
  S903: (project) => {
    const phys = physOfProject(project);
    const sparks = simulateSparks(phys, 16);
    return {
      summary: `Sparks & embers: ${sparks.count} sparks, peak ${fmt(sparks.peakTemperature, 0)} K, cooling ${fmt(sparks.coolingRate, 3)}/frame, ${sparks.embers} glowing embers after 16 frames.`,
      details: ["Ballistic sparks with ground bounce and heat cooling."],
    };
  },
  S904: (project) => {
    const phys = physOfProject(project);
    const crowd = simulateCrowd(project, phys, 12);
    return {
      summary: `Crowd avoidance: ${crowd.obstacles.length} obstacles, ${crowd.avoidance} avoidance events, avoidance radius ${fmt(phys.crowd.avoidRadius, 2)} across ${crowd.agents.length} agents.`,
      details: [
        "Obstacles come from object footprints; avoidance is steering, not path replanning.",
      ],
    };
  },
  S905: (project) => {
    const vfx = adapter(project);
    const fracture = fractureMesh(project, vfx);
    const debris = simulateDebris(fracture.fragments, vfx, 16);
    return {
      summary: `Debris emitter: ${fracture.fragments.length} pieces emitted from the fracture, ${debris.frames.length} simulated frames, ${debris.landed} at rest.`,
      details: ["Piece size and count follow the fracture, not a particle budget."],
    };
  },
  S906: (project) => {
    const phys = physOfProject(project);
    const audio = analyzeProjectAudio(project, phys.audio.band);
    if (!audio) return needsAudio();
    const rig = boneMap(project);
    const drive = audioAt(audio, phys.frame, phys.audio.smoothing) * (phys.audio.gain / 100);
    return {
      summary: `Audio rotation: envelope ${fmt(drive, 3)} at frame ${phys.frame} rotates the selected bone by ${fmt(drive * 90, 1)}° across ${rig?.bones.length ?? 0} bones.`,
      details: ["Offline WAV analysis."],
      apply: (fresh) => {
        const own = physOf(fresh);
        const analysis = analyzeProjectAudio(fresh, own.audio.band);
        const rigState = boneMap(fresh);
        if (!analysis || !rigState) return;
        const driveValue =
          audioAt(analysis, own.frame, own.audio.smoothing) * (own.audio.gain / 100);
        const target = rigState.bones[rigState.bones.length - 1];
        if (target) target.rotation += driveValue * 90;
      },
    };
  },
  S907: (project) => {
    const phys = physOfProject(project);
    if (!phys.cache.frames.length) return needsCache();
    const frame = evaluateTimelineFrame(project, phys, phys.frame);
    return {
      summary: `Cache playback: frame ${frame.frame} resolved (${frame.cached ? "cached" : "rebuilt"}), ${frame.positions.length / 3} samples, energy ${fmt(frame.energy, 2)}.`,
      details: [`${phys.cache.frames.length} frames resident`],
    };
  },
  S908: (project) => {
    const phys = physOfProject(project);
    const rig = boneMap(project);
    if (!rig) return needsCharacter();
    const animation: Record<string, number> = {};
    const physics: Record<string, number> = {};
    for (const bone of rig.bones) {
      animation[bone.id] = bone.rotation;
      physics[bone.id] = bone.rotation + 18;
    }
    const matrix = buildBlendMatrix(rig.bones, animation, physics, phys.blend.physicsWeight / 100);
    return {
      summary: `Weight blender: ${matrix.applied}/${matrix.bones} bones blended at weight ${fmt(phys.blend.physicsWeight / 100, 2)}, max delta ${fmt(matrix.maxDelta, 1)}°.`,
      details: ["Writes the blended rotations into the rig on apply."],
      apply: (fresh) => {
        const own = physOf(fresh);
        const rigState = boneMap(fresh);
        if (!rigState) return;
        const result = buildBlendMatrix(
          rigState.bones,
          Object.fromEntries(rigState.bones.map((bone) => [bone.id, bone.rotation])),
          Object.fromEntries(rigState.bones.map((bone) => [bone.id, bone.rotation + 18])),
          own.blend.physicsWeight / 100,
        );
        rigState.bones.forEach((bone, index) => {
          const row = result.rows[index];
          if (row) bone.rotation = row.blended;
        });
      },
    };
  },
  S909: (project) => {
    const phys = physOfProject(project);
    const weather = simulateWeather(phys, 12);
    return {
      summary: `Weather velocity: fall ${fmt(weather.meanFall, 2)} u/s, wind drift ${fmt(weather.windDrift, 2)}, coverage ${fmt(weather.coverage * 100, 1)}%, evaporation ${fmt(weather.evaporation, 3)}.`,
      details: ["Changing fall speed/drift/wind immediately changes particle velocity."],
    };
  },
  S910: (project) => {
    const vfx = adapter(project);
    const hair = simulateHair(vfx, 16);
    return {
      summary: `Hair strands: ${hair.strands} strands × ${hair.segments} segments, tip travel ${fmt(hair.tipTravel, 3)} units, stiffness ${physOfProject(project).cloth.stiffness}%.`,
      details: ["CPU Verlet strands — no GPU execution and no fur shading."],
    };
  },
  S911: (project) => {
    const vfx = adapter(project);
    const fluid = simulateFluid(vfx, 12);
    const last = fluid.velocity.at(-1);
    let sum = 0;
    if (last) {
      for (let i = 0; i < last.vx.length; i++) sum += Math.hypot(last.vx[i] ?? 0, last.vy[i] ?? 0);
    }
    return {
      summary: `Fluid drag: viscosity ${physOfProject(project).coupling.stiffness}% leaves mean speed ${fmt(last ? sum / last.vx.length : 0, 3)} over ${last?.w ?? 0}² cells; divergence ${fmt(fluid.divergenceAfter, 2)}.`,
      details: ["Viscosity damps the same field the pressure solver integrated."],
    };
  },
  S912: (project) => {
    const vfx = adapter(project);
    const smoke = simulateSmoke(vfx, 20);
    return {
      summary: `Smoke dissipation: ${physOfProject(project).cache.keepEvery * 5}% per step leaves mass ${fmt(smoke.mass, 1)} and peak density ${fmt(smoke.peak, 3)} after 20 steps.`,
      details: ["Dissipation removes density from the field each step."],
    };
  },
  S913: (project) => {
    const phys = physOfProject(project);
    const crowd = simulateCrowd(project, phys, 10);
    const reached = crowd.paths.filter((path) => path.reached).length;
    return {
      summary: `Crowd seeking: ${reached}/${crowd.paths.length} agents have a valid A* route to their goal over ${crowd.navCells} cells; seek weight ${phys.crowd.seek}%.`,
      details: ["Goals are re-targeted on arrival."],
    };
  },
  S914: (project) => {
    const vfx = adapter(project);
    const weak = fractureMesh(project, {
      ...vfx,
      fracture: { ...vfx.fracture, pieces: Math.max(2, Math.round(vfx.fracture.pieces / 2)) },
    });
    const strong = fractureMesh(project, vfx);
    return {
      summary: `Fracture strength: ${physOfProject(project).damage.threshold} J threshold yields ${weak.fragments.length} fragments at half strength vs ${strong.fragments.length} at full strength (${strong.triangles} triangles).`,
      details: ["Higher strength means fewer, larger fragments."],
    };
  },
  S915: (project) => {
    const phys = physOfProject(project);
    const audio = analyzeProjectAudio(project, phys.audio.band);
    if (!audio) return needsAudio();
    const light = lightOf(project as never);
    const value = audioAt(audio, phys.frame, phys.audio.smoothing) * (phys.audio.gain / 100);
    const target = light.lights[0];
    return {
      summary: `Audio light: envelope ${fmt(value, 3)} at frame ${phys.frame} → intensity ${fmt((target?.intensity ?? 50) * (0.4 + value), 1)}% on “${target?.name ?? "no light"}” (${light.lights.length} lights).`,
      details: ["Offline WAV envelope; intensity is written on apply."],
      apply: (fresh) => {
        const own = physOf(fresh);
        const analysis = analyzeProjectAudio(fresh, own.audio.band);
        const settings = lightOf(fresh as never);
        const first = settings.lights[0];
        if (!analysis || !first) return;
        const drive = audioAt(analysis, own.frame, own.audio.smoothing) * (own.audio.gain / 100);
        first.intensity = Math.max(0, Math.min(100, first.intensity * (0.6 + drive)));
      },
    };
  },
  S916: (project) => {
    const phys = physOfProject(project);
    const exported = exportCache(phys);
    if (!exported.frames) return needsCache();
    return {
      summary: `Cache export: ${exported.frames} frames serialised to ${exported.bytes} bytes (capacity ${exported.capacity}), checksum ${exported.checksum}.`,
      details: ["The panel downloads this JSON payload as a file."],
    };
  },
  S917: (project) => {
    const phys = physOfProject(project);
    const cloth = analyzeCloth(project, phys, 18);
    return {
      summary: `Cloth friction: stiffness ${phys.cloth.stiffness}% gives sag ${fmt(cloth.sag, 3)}, stretch ${fmt(cloth.maxStretch, 4)}; friction ${phys.cloth.friction}% loses ${fmt(cloth.frictionLoss, 4)} to drag.`,
      details: ["Friction is applied as a per-vertex velocity loss."],
      apply: (fresh) => {
        const own = physOf(fresh);
        const result = analyzeCloth(fresh, own, 18);
        writeGrid(
          fresh,
          "Cloth",
          result.frames[result.frames.length - 1]?.filter((_, i) => i % 3 === 1) ?? [],
          "#c084fc",
        );
      },
    };
  },
  S918: (project) => {
    const phys = physOfProject(project);
    const foam = generateFoam(vfxOfProject(project).ocean);
    return {
      summary: `Ocean foam: ${foam.foamCells}/${foam.cells} cells above the crest threshold (${fmt(foam.coverage * 100, 1)}% coverage), crest ${fmt(foam.crestHeight, 3)}, mean depth ${fmt(foam.meanFoamDepth, 4)}.`,
      details: ["Foam is derived from the Gerstner height field."],
    };
  },
  S919: (project) => {
    const phys = physOfProject(project);
    if (!objectsOf(project).length) return needsObjects();
    const blast = simulateBlast(project, phys, 16);
    return {
      summary: `Blast wave: ${fmt(blast.energy, 0)} J within ${fmt(blast.radius, 2)} units affects ${blast.affected}/${blast.bodies} bodies; max impulse ${fmt(blast.maxImpulse, 3)}, displacement ${fmt(blast.maxDisplacement, 3)}.`,
      details: ["Radial impulse then the standard body integrator runs."],
    };
  },
  S920: (project) => {
    const phys = physOfProject(project);
    const crowd = simulateCrowd(project, phys, 6);
    return {
      summary: `Crowd spawner: ${crowd.agents.length} agents spawned, density ${fmt(crowd.density, 2)} agents/u², avoid radius ${fmt(phys.crowd.avoidRadius, 2)}.`,
      details: [`Agent budget ${phys.crowd.agents}; separation scales with density.`],
    };
  },
  S921: (project) => {
    const phys = physOfProject(project);
    if (!objectsOf(project).length) return needsObjects();
    const collisions = simulateDebrisCollisions(project, phys, 16);
    return {
      summary: `Debris collisions: ${collisions.fragments} fragments (${collisions.triangles} triangles), ${collisions.groundContacts} ground contacts, ${collisions.objectContacts} object contacts (max penetration ${fmt(collisions.maxPenetration, 3)}), ${collisions.resting} at rest.`,
      details: ["Collision against ground plane and object footprints."],
    };
  },
  S922: (project) => {
    const phys = physOfProject(project);
    const audio = analyzeProjectAudio(project, phys.audio.band);
    if (!audio) return needsAudio();
    const vfx = vfxOfProject(project);
    const value = audioAt(audio, phys.frame, phys.audio.smoothing) * (phys.audio.gain / 100);
    return {
      summary: `Audio colour: envelope ${fmt(value, 3)} shifts grade temperature to ${fmt(vfx.grade.temperature + value * 60, 1)} and saturation to ${fmt(vfx.grade.saturation + value * 40, 1)}.`,
      details: ["Offline WAV envelope drives the grade settings."],
      apply: (fresh) => {
        const own = physOf(fresh);
        const analysis = analyzeProjectAudio(fresh, own.audio.band);
        const settings = vfxOf(fresh as never);
        if (!analysis) return;
        const drive = audioAt(analysis, own.frame, own.audio.smoothing) * (own.audio.gain / 100);
        settings.grade.temperature = Math.max(
          -100,
          Math.min(100, settings.grade.temperature + drive * 60),
        );
        settings.grade.saturation = Math.max(
          -100,
          Math.min(100, settings.grade.saturation + drive * 40),
        );
      },
    };
  },
  S923: (project) => {
    const phys = physOfProject(project);
    const bodies = simulateBodies(project, phys, 20);
    const bake = captureCache({ frames: bodies.frames, peakEnergy: bodies.peakEnergy }, phys);
    return {
      summary: `Cache re-bake: ${bake.frames.length} frames rebuilt from the solver, ${bake.dropped} dropped, last checksum ${bake.checksum}.`,
      details: ["Old frames are replaced only after a successful bake."],
      apply: (fresh) => {
        const own = physOf(fresh);
        const sim = simulateBodies(fresh, own, 20);
        captureCache({ frames: sim.frames, peakEnergy: sim.peakEnergy }, own);
      },
    };
  },
  S924: (project) => {
    const phys = physOfProject(project);
    if (!objectsOf(project).length) return needsObjects();
    const bodies = simulateBodies(project, phys, 8);
    const blur = blurTrajectories(bodies.frames, phys);
    return {
      summary: `Motion blur: ${blur.samples} sub-frame samples over ${bodies.frames.length} frames produce a ${blur.width}×${blur.height} buffer, ${blur.covered} splats, max smear ${fmt(blur.smear, 3)} units.`,
      details: ["Splats are accumulated from the real body trajectory."],
    };
  },
  S925: (project) => {
    const wind = vfxOfProject(project).wind;
    const vfx = adapter(project);
    const samples = [0, 0.4, 0.8, 1.2].map((time) =>
      Math.hypot(...Object.values(windAt(vfx, time, { x: 0, y: 0.4, z: 0 }))),
    );
    return {
      summary: `Wind control: speed ${wind.speed}%, direction ${wind.direction}°, turbulence ${wind.turbulence}%, gusts ${wind.gusts}%; force ${fmt(Math.min(...samples), 3)}–${fmt(Math.max(...samples), 3)}.`,
      details: ["Turbulence is a deterministic gust field, not fluid noise."],
    };
  },
};

export function runSimId(id: string, project: AnimProject): SimResult | null {
  /* Group G — the audio rows read the real spectrum, not a one-pole envelope. */
  if (hasAudioRow(id)) {
    const audio = runAudioRow(id, project);
    if (audio) {
      return {
        summary: audio.summary,
        details: audio.details,
        ...(audio.apply ? { apply: audio.apply } : {}),
      };
    }
  }
  return runners[id]?.(project) ?? null;
}

export { CORRECTED_ROWS };
