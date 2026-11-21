/**
 * S976–S1000 — Stage 20 runners.
 *
 * Every runner calls an operation in `extra20.ts`, which itself reuses the
 * cloth/fluid/fire/crowd/fracture/audio/cache/physics solvers. The master IDs
 * S999 and S1000 execute read-only coordination passes; their apply paths are
 * absent on purpose, so orchestration can never rewrite the project silently.
 */
import type { AnimProject } from "../animation-studio/types";
import { hasSim3Row, runSim3Row } from "../vz-sim3/rows";
import { physOf } from "../vz-phys/settings";
import { objectsOf } from "../vz-phys/sim5";
import { vfxOf } from "../vz-vfx/settings";
import {
  animeWeather,
  applyAudioAnimation,
  applyAudioMaterial,
  applyAudioPost,
  applyCacheTrim,
  applyClothRestShape,
  applyPoseBlend,
  audioAnimation,
  audioMaterial,
  audioPost,
  blastPressure,
  buildNavMesh,
  cacheBenchmark,
  cacheRebuild,
  cacheStorage,
  clothFur,
  clothRestShape,
  crowdBehaviour,
  crowdFormation,
  debrisBounce,
  debrisFracture,
  eulerianFluid,
  executeStudioPlan,
  massDensity,
  poseBlend,
  registerStage20Runner,
  runMasterSimulation,
  smokeFireMesh,
  smokeFireMeshObject,
  smokeVelocity,
  studioChecks,
  voronoiPattern,
  waveSpectrum,
  windTurbulence,
  writeNavMesh,
  writeVoronoiSeeds,
} from "./extra20";
import { SIM20_IDS, SIM20_ROWS, SIM20_STATUS } from "./catalogue20";
import { sim20Of } from "./settings20";
import { runSim19Id } from "./stage19";
import type { SimResult } from "./stage9";

const fmt = (value: number, digits = 2) => value.toFixed(digits);

const needsAudio = (): SimResult => ({
  summary:
    "No WAV audio asset in this project: add an audio clip in Animation Studio → Assets to drive this node.",
  details: [
    "Offline WAV analysis only — compressed audio and live microphone input are not supported.",
  ],
});

const needsObjects = (): SimResult => ({
  summary: "This project has no 3D objects: add meshes in the Modelling workspace first.",
  details: [],
});

const runners: Record<string, (project: AnimProject) => SimResult> = {
  S976: (project) => {
    const velocity = smokeVelocity(project);
    return {
      summary: `Smoke & fire velocity: density mass ${fmt(velocity.smokeMass, 0)} (peak ${fmt(velocity.smokePeak, 3)}), ${velocity.fireParticles} fire particles at mean ${fmt(velocity.fireSpeed, 4)} units/frame, rise ${fmt(velocity.smokeRise, 4)} at buoyancy ${velocity.buoyancy}%.`,
      details: ["Velocities are measured from consecutive solver frames."],
    };
  },
  S977: (project) => {
    const nav = buildNavMesh(project);
    return {
      summary: `Navigation mesh: ${nav.walkable}/${nav.cells} walkable cells, ${nav.blocked} blocked by ${nav.obstacles} objects at ${fmt(nav.cellSize, 2)} cell size; A* path ${nav.pathCells} cells (${nav.reached ? "reached" : "no path"}).`,
      details: ["Blocked cells come from real object footprints."],
      apply: (fresh) => {
        writeNavMesh(fresh);
      },
    };
  },
  S978: (project) => {
    const bounce = debrisBounce(project);
    if (!objectsOf(project).length) return needsObjects();
    return {
      summary: `Debris bounce: restitution ${Math.round(bounce.restitution * 100)}%, ${bounce.bounces} bounces, first height ${fmt(bounce.firstHeight, 3)} → last ${fmt(bounce.lastHeight, 4)}, ${Math.round(bounce.energyLoss * 100)}% energy lost per bounce, ${bounce.contacts} contacts.`,
      details: ["Bounce heights follow the restitution coefficient squared."],
    };
  },
  S979: (project) => {
    const material = audioMaterial(project);
    if (!material) return needsAudio();
    return {
      summary: `Audio materials: envelope ${fmt(material.envelope, 3)} on ${material.target} → roughness ${fmt(material.roughness, 3)}, metallic ${fmt(material.metallic, 3)}, emissive ${fmt(material.emissive, 3)}.`,
      details: ["Offline WAV envelope drives material parameters; no shader compilation."],
      apply: (fresh) => {
        applyAudioMaterial(fresh);
      },
    };
  },
  S980: (project) => {
    const bench = cacheBenchmark(project);
    return {
      summary: `Cache benchmark: ${bench.frames} frames × ${bench.runs} runs, best ${fmt(bench.bestMs, 4)} ms (${fmt(bench.msPerFrame, 4)} ms/frame), mean ${fmt(bench.meanMs, 4)} ms, ${bench.bytes} bytes, ${bench.deterministic ? "checksums stable" : "checksums differ"}.`,
      details: ["Timing is measured with performance.now around real bakes."],
    };
  },
  S981: (project) => {
    const rest = clothRestShape(project);
    return {
      summary: `Cloth rest shape: ${rest.size}² grid, rest length ${fmt(rest.restLength, 4)}, ${rest.edges} edges, sag ${fmt(rest.sag, 3)} at stiffness ${rest.stiffness}% / gravity ${rest.gravity}%.`,
      details: ["Rest stiffness and gravity are written into the cloth solver."],
      apply: (fresh) => {
        applyClothRestShape(fresh);
      },
    };
  },
  S982: (project) => {
    const spectrum = waveSpectrum(project);
    return {
      summary: `Wave spectrum: ${spectrum.bands} bands, dominant band ${spectrum.dominantBand} (${fmt(spectrum.dominantWavelength, 3)} wavelength), total energy ${fmt(spectrum.totalEnergy, 3)}, crest ${fmt(spectrum.crest, 3)}.`,
      details: [`Band energy ${spectrum.bandEnergy.map((value) => fmt(value, 2)).join(" · ")}.`],
    };
  },
  S983: (project) => {
    const blast = blastPressure(project);
    return {
      summary: `Blast pressure: ${fmt(blast.energy, 0)} J in ${fmt(blast.radius, 2)} units → ${fmt(blast.pressure, 2)} pressure, overpressure ${fmt(blast.overpressure, 2)}, radial velocity ${fmt(blast.velocity, 2)} units/s over ${blast.affected} bodies.`,
      details: ["Pressure = energy / sphere volume; velocity from energy and mass."],
    };
  },
  S984: (project) => {
    const formation = crowdFormation(project);
    return {
      summary: `Crowd formation (${formation.formation}): ${formation.filled}/${formation.slots} slots filled by ${formation.agents} agents at ${fmt(formation.spacing, 2)} spacing, mean placement error ${fmt(formation.error, 3)}.`,
      details: ["Slot targets are compared against the simulated agent positions."],
    };
  },
  S985: (project) => {
    const voronoi = voronoiPattern(project);
    if (!objectsOf(project).length) return needsObjects();
    return {
      summary: `Fracture patterns: ${voronoi.seeds} Voronoi-style seeds (min spacing ${fmt(voronoi.minSeedDistance, 3)}), ${voronoi.fragments} fragments / ${voronoi.triangles} triangles from the seed-clustering fracture.`,
      details: ["Seed pattern is real; exact Voronoi cell clipping is not implemented."],
      apply: (fresh) => {
        writeVoronoiSeeds(fresh);
      },
    };
  },
  S986: (project) => {
    const post = audioPost(project);
    if (!post) return needsAudio();
    return {
      summary: `Audio post-VFX: envelope ${fmt(post.envelope, 3)} → bloom ${fmt(post.bloom, 1)}, vignette ${fmt(post.vignette, 1)}, temperature ${fmt(post.temperature, 1)}, saturation ${fmt(post.saturation, 1)}.`,
      details: ["Applied to the real VFX settings used by the viewport."],
      apply: (fresh) => {
        applyAudioPost(fresh);
      },
    };
  },
  S987: (project) => {
    const storage = cacheStorage(project);
    return {
      summary: `Cache storage: ${storage.frames} frames, ${storage.bytes} bytes, cap ${storage.capacity} → ${storage.overCapacity} over capacity, ${storage.trimmed} kept, ${storage.persisted ? "persisted" : "empty"}.`,
      details: ["Trimming removes cache frames only; meshes, rigs and assets are untouched."],
      apply: (fresh) => {
        applyCacheTrim(fresh);
      },
    };
  },
  S988: (project) => {
    const mass = massDensity(project);
    if (!mass.objects) return needsObjects();
    return {
      summary: `Mass & density: ${fmt(mass.density, 2)} kg/u³ over ${fmt(mass.volume, 3)} u³ of ${mass.objects} meshes → ${fmt(mass.mass, 2)} total (${fmt(mass.perObjectMass, 2)} each), heaviest ${mass.heaviest}.`,
      details: ["Volume from mesh bounds; mass written to the damage model."],
    };
  },
  S989: (project) => {
    const wind = windTurbulence(project);
    return {
      summary: `Wind turbulence: ${fmt(wind.hz, 2)} Hz, ${wind.samples} samples, mean force ${fmt(wind.mean, 4)}, variance ${fmt(wind.variance, 5)}, peak ${fmt(wind.peak, 4)}, dominant ${fmt(wind.dominantHz, 2)} Hz.`,
      details: ["Forces sampled from the deterministic wind field."],
    };
  },
  S990: (project) => {
    const combined = clothFur(project);
    return {
      summary: `Cloth & fur: ${combined.fur.strands} fur strands × ${combined.fur.segments} segments (tip travel ${fmt(combined.fur.tipTravel, 3)}) plus ${combined.cloth.size}² cloth grid (${combined.cloth.edges} edges, sag ${fmt(combined.cloth.sag, 3)}).`,
      details: ["CPU solvers — no GPU execution, no fur shading."],
    };
  },
  S991: (project) => {
    const fluid = eulerianFluid(project);
    return {
      summary: `Fluid engine: ${fluid.cells} cells, ${fluid.iterations} pressure iterations, divergence ${fmt(fluid.divergenceBefore, 4)} → ${fmt(fluid.divergenceAfter, 4)}, mean speed ${fmt(fluid.meanSpeed, 4)}, peak ${fmt(fluid.peakSpeed, 4)}.`,
      details: ["2D Eulerian grid — no volumetric axis."],
    };
  },
  S992: (project) => {
    const smoke = smokeFireMesh(project);
    return {
      summary: `Smoke & fire mesh: ${smoke.cells} cells, density ${fmt(smoke.density, 0)}, peak ${fmt(smoke.peak, 3)}, temperature ${fmt(smoke.temperature, 0)} K, ${smoke.fireParticles} fire particles.`,
      details: ["2D density field written as a height mesh on apply; not volumetric."],
      apply: (fresh) => {
        smokeFireMeshObject(fresh);
      },
    };
  },
  S993: (project) => {
    const crowd = crowdBehaviour(project);
    return {
      summary: `Crowd behaviour: ${crowd.agents} agents, states ${Object.entries(crowd.states)
        .map(([state, count]) => `${state} ${count}`)
        .join(
          ", ",
        )}, avoidance ${fmt(crowd.avoidance, 2)}, density ${fmt(crowd.density, 2)}, ${crowd.pathCells} path cells.`,
      details: ["State counts come from the simulated agents."],
    };
  },
  S994: (project) => {
    const debris = debrisFracture(project);
    if (!debris.fragments) return needsObjects();
    return {
      summary: `Fracture simulator: ${debris.fragments} fragments (${debris.triangles} triangles), ${debris.collisions} contacts, ${debris.resting} resting, max penetration ${fmt(debris.maxPenetration, 3)}.`,
      details: ["Fracture and debris collision solvers share the same body data."],
    };
  },
  S995: (project) => {
    const animation = audioAnimation(project);
    if (!animation) return needsAudio();
    return {
      summary: `Audio animation: ${animation.frames} analysed frames, rotation ${fmt(animation.min, 1)}°–${fmt(animation.max, 1)}° (range ${fmt(animation.range, 1)}°), frame ${animation.frame} at ${fmt(animation.value, 2)}° ${animation.deterministic ? "deterministic" : "unstable"}.`,
      details: ["Offline WAV analysis per frame; no live audio input."],
      apply: (fresh) => {
        applyAudioAnimation(fresh);
      },
    };
  },
  S996: (project) => {
    const rebuild = cacheRebuild(project);
    return {
      summary: `Cache rebuild: ${rebuild.frames} frames rebuilt, checksum ${rebuild.checksum}, ${rebuild.dropped} dropped, peak energy ${fmt(rebuild.energy, 3)}.`,
      details: ["Frames are only replaced on an explicit apply."],
      apply: (fresh) => {
        runSim19Id("S923", fresh)?.apply?.(fresh);
      },
    };
  },
  S997: (project) => {
    const blend = poseBlend(project);
    if (!blend.bones)
      return {
        summary:
          "No rigged character in this project: add a character and bones in Rig Tools first.",
        details: [],
      };
    return {
      summary: `Pose blending: ${blend.bones} bones at ${blend.physicsWeight}% physics weight, ${blend.rotated} rotated, residual ${fmt(blend.residual, 2)}°.`,
      details: ["Blend weight mixes kinematic and physics rotation per bone."],
      apply: (fresh) => {
        applyPoseBlend(fresh);
      },
    };
  },
  S998: (project) => {
    const weather = animeWeather(project);
    return {
      summary: `Anime weather (${weather.kind}): ${weather.rain} rain drops, ${weather.snow} flakes, wind ${weather.wind}%, coverage ${fmt(weather.coverage, 3)}, drift ${fmt(weather.drift, 3)} over ${weather.frames} frames.`,
      details: ["Both weather solvers run; the heavier result follows the wind setting."],
      apply: (fresh) => {
        const phys = physOf(fresh as never);
        phys.weather.count = weather.rain;
        vfxOf(fresh as never).wind.speed = weather.wind;
      },
    };
  },
  S999: (project) => {
    const master = runMasterSimulation(project);
    return {
      summary: `Simulation hub: ${master.ok}/${master.steps.length} systems ran in ${fmt(master.totalMs, 1)} ms over ${master.cacheFrames} cache frames; order ${master.ordered.slice(0, 6).join(" → ")}…; ${master.failed} failures.`,
      details: [
        master.steps
          .map((step) => `${step.id}:${step.ok ? "ok" : "fail"} ${fmt(step.ms, 1)}ms`)
          .join(" · "),
        ...(master.errors.length ? [`Errors: ${master.errors.join("; ")}`] : []),
      ],
    };
  },
  S1000: (project) => {
    const workflow = executeStudioPlan(project);
    const checks = studioChecks(project);
    return {
      summary: `Studio control center: ${checks.filter((check) => check.ok).length}/${checks.length} prerequisites ready, plan ${workflow.plan.length} steps, executed ${workflow.executed}, skipped ${workflow.skipped}, ${workflow.cancelled ? "cancelled" : "completed"}, ${workflow.errors.length} issues.`,
      details: [
        checks.map((check) => `${check.name}: ${check.ok ? "ok" : "missing"}`).join(" · "),
        ...workflow.errors.slice(0, 4),
      ],
    };
  },
};

export function runSim20Id(id: string, project: AnimProject): SimResult | null {
  if (hasSim3Row(id)) {
    const sim = runSim3Row(id, project);
    return { summary: sim.summary, details: sim.details.map((d) => `${d.label}: ${d.value}`), ...(sim.apply ? { apply: sim.apply } : {}) };
  }
  return runners[id]?.(project) ?? null;
}

registerStage20Runner((id, project) => runSim20Id(id, project));

export { SIM20_ROWS, SIM20_IDS, SIM20_STATUS };
export const SIM20_FEATURES = SIM20_ROWS;
