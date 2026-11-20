/**
 * S926–S975 — Stage 19 runners.
 *
 * Every runner calls a genuine operation in `extra19.ts` (which in turn reuses
 * the Stage 17/18 solvers) and returns the measured result. `apply` persists the
 * visible effect: written meshes, light intensity, water material, cache state or
 * the physics parameters the control owns.
 */
import type { AnimProject } from "../animation-studio/types";
import { hasAudioRow, runAudioRow } from "../vz-audio/rows";
import { lightOf } from "../vz-light/settings";
import { physOf, type PhysSettings } from "../vz-phys/settings";
import { vfxOf } from "../vz-vfx/settings";
import {
  applyWaterReflection,
  audioDrive,
  cacheIndex,
  cacheLoad,
  cacheProfile,
  cachePurge,
  cacheRange,
  cacheSpeed,
  clothBending,
  clothPins,
  clothSelfCollision,
  clothSubdivision,
  clothTension,
  combustionVelocity,
  crowdEmotion,
  crowdGait,
  crowdPerception,
  crowdRadius,
  crowdVelocity,
  crowdWaypoints,
  debrisGravity,
  debrisImpact,
  debrisLifetime,
  debrisMass,
  debrisScale,
  deformGeometry,
  fireColour,
  fireLight,
  fluidBoundary,
  fluidPressure,
  fluidSplash,
  furCollisions,
  furDynamics,
  gravityField,
  rigCollisionMesh,
  smokeDissipation,
  structuralExplosion,
  substepTuner,
  waterFoam,
  waterReflection,
  waterWaves,
  weatherDensity,
  windVector,
  writeRigMesh,
  writeSplashMesh,
} from "./extra19";
import { SIM19_IDS, SIM19_ROWS, SIM19_STATUS } from "./catalogue19";
import { sim19Of, type Sim19Settings } from "./settings19";
import type { SimResult } from "./stage9";

const fmt = (value: number, digits = 2) => value.toFixed(digits);

const physOfProject = (project: AnimProject) =>
  physOf(project as unknown as { physics?: Partial<PhysSettings> | undefined });

const simOfProject = (project: AnimProject): Sim19Settings =>
  sim19Of(project as unknown as { physics?: { sim?: Partial<Sim19Settings> } });

const audioOf = (project: AnimProject, kind: Parameters<typeof audioDrive>[1]): SimResult => {
  const drive = audioDrive(project, kind);
  if (!drive) {
    return {
      summary:
        "No WAV audio asset in this project: add an audio clip in Animation Studio → Assets to drive this node.",
      details: [
        "Offline WAV analysis only — compressed audio and live microphone input are not supported.",
      ],
    };
  }
  return {
    summary: `Audio ${kind}: ${drive.asset} · ${drive.band} band · frame ${drive.frame} — envelope ${fmt(drive.envelope, 3)} → ${fmt(drive.value, 3)} ${drive.unit}.`,
    details: [drive.detail, "Deterministic offline WAV analysis; not a live audio input."],
  };
};

const runners: Record<string, (project: AnimProject) => SimResult> = {
  S926: (project) => {
    const fur = furDynamics(project);
    const sim = simOfProject(project);
    return {
      summary: `Fur dynamics: ${fur.strands} strands × ${fur.segments} segments over ${fur.frames} frames; tip travel ${fmt(fur.tipTravel, 3)}, stiffness ${fur.stiffness}%.`,
      details: ["CPU Verlet strands — no GPU execution and no fur shading."],
      apply: (fresh) => {
        simOfProject(fresh).fur.strands = sim.fur.strands;
      },
    };
  },
  S927: (project) => {
    const boundary = fluidBoundary(project);
    return {
      summary: `Fluid boundaries: ${boundary.boundaryCells}/${boundary.cells} edge cells, ${boundary.escaped} escaped the ${boundary.resolution}² domain; pressure residual ${fmt(boundary.pressureResidual, 5)}, peak speed ${fmt(boundary.maxSpeed, 4)}.`,
      details: ["CPU 2D Eulerian grid — no volumetric third axis."],
    };
  },
  S928: (project) => {
    const colour = fireColour(project);
    return {
      summary: `Fire colours: ${fmt(colour.targetTemperature, 0)} K maps to ${colour.hex} (r${colour.colour.r} g${colour.colour.g} b${colour.colour.b}); solved peak ${fmt(colour.peakTemperature, 0)} K, spread ${fmt(colour.spread, 3)}.`,
      details: ["The colour mapping is real; it is not compiled into a shader."],
      apply: (fresh) => {
        const target = vfxOf(fresh as never).fire;
        target.color = colour.hex;
      },
    };
  },
  S929: (project) => {
    const gait = crowdGait(project);
    return {
      summary: `Crowd gait: ${gait.agents} agents, phase spread ${fmt(gait.phaseSpreadBefore, 3)} → ${fmt(gait.phaseSpreadAfter, 3)} at ${Math.round(gait.strength * 100)}% sync; ${gait.synchronised} synchronised.`,
      details: ["Phases come from the agents' real velocity directions."],
    };
  },
  S930: (project) => {
    const scale = debrisScale(project);
    if (!scale.fragments)
      return {
        summary: "This project has no 3D objects: add meshes in the Modelling workspace first.",
        details: [],
      };
    return {
      summary: `Debris scale: ×${fmt(scale.scale, 2)} over ${scale.fragments} fragments (${scale.triangles} triangles), mean fragment size ${fmt(scale.meanSize, 1)} vertices.`,
      details: ["Scale changes the fracture piece budget and measured fragment size."],
    };
  },
  S931: (project) => audioOf(project, "shake"),
  S932: (project) => {
    const speed = cacheSpeed(project);
    if (!speed.frames)
      return {
        summary: "No simulation cache yet: bake a cache (S882 / S923) before playback.",
        details: [],
      };
    return {
      summary: `Cache speed: ×${fmt(speed.speed, 2)} samples frame ${fmt(speed.sampledFrame, 2)} of ${speed.frames}; ${speed.positions} positions, checksum ${speed.checksum}${speed.interpolated ? ", interpolated" : ""}.`,
      details: ["Interpolation reads the stored frames; no re-simulation."],
    };
  },
  S933: (project) => {
    const tension = clothTension(project);
    return {
      summary: `Cloth tension: stiffness ${tension.tension}% on a ${tension.size}² grid (${tension.edges} edges); max stretch ${fmt(tension.maxStretch, 4)}, sag ${fmt(tension.sag, 3)}.`,
      details: ["Measured from the stretched edge lengths of the solver."],
    };
  },
  S934: (project) => {
    const reflection = waterReflection(project);
    return {
      summary: `Water reflection: fresnel ${fmt(reflection.fresnel, 3)} → reflectance ${fmt(reflection.reflectance, 3)}, roughness ${fmt(reflection.roughness, 3)}, metallic ${fmt(reflection.metallic, 3)} from crest normal ${fmt(reflection.crestNormal, 3)}.`,
      details: ["Fresnel from the Gerstner height field normal, not screen-space tracing."],
      apply: (fresh) => {
        applyWaterReflection(fresh, reflection);
      },
    };
  },
  S935: (project) => {
    const velocity = combustionVelocity(project);
    return {
      summary: `Combustion velocity: ${velocity.particles} particles, mean speed ${fmt(velocity.meanSpeed, 4)}, peak ${fmt(velocity.maxSpeed, 4)}, mean rise ${fmt(velocity.rise, 4)} per frame at turbulence ${velocity.turbulence}%.`,
      details: ["Velocity field measured from consecutive particle frames; no mesh is emitted."],
    };
  },
  S936: (project) => {
    const radius = crowdRadius(project);
    return {
      summary: `Agent radius ${fmt(radius.radius, 2)}: ${radius.overlaps} overlapping pairs of ${radius.pairs} (${radius.agents} agents), min gap ${fmt(radius.minGap, 3)}.`,
      details: ["Overlap test uses the agents' simulated positions."],
    };
  },
  S937: (project) => {
    const blast = structuralExplosion(project);
    if (!blast.energy && !blast.affected)
      return {
        summary: "This project has no bodies to destroy: add 3D objects first.",
        details: [],
      };
    return {
      summary: `Structural explosion: ${fmt(blast.energy, 0)} J at strength ${blast.strength}% within ${fmt(blast.radius, 2)} units hits ${blast.affected} bodies, max impulse ${fmt(blast.maxImpulse, 3)}, ${blast.destroyed} fragments destroyed.`,
      details: [
        "Radial impulse integrated by the body solver; destruction from the fracture engine.",
      ],
    };
  },
  S938: (project) => audioOf(project, "particles"),
  S939: (project) => {
    const range = cacheRange(project);
    if (!range.total)
      return {
        summary: "No simulation cache yet: bake a cache (S882 / S923) before selecting a range.",
        details: [],
      };
    return {
      summary: `Cache range ${range.start}–${range.end}: ${range.selected}/${range.total} frames selected (frames ${range.firstFrame}–${range.lastFrame}).`,
      details: ["Selection is a view over the stored frames; nothing is deleted."],
    };
  },
  S940: (project) => {
    const substeps = substepTuner(project);
    if (!substeps.frames)
      return {
        summary: "This project has no bodies: add 3D objects before tuning sub-steps.",
        details: [],
      };
    return {
      summary: `Sub-steps ${substeps.substeps}: ${substeps.frames} frames, ${substeps.collisions} collisions, energy drift ${fmt(substeps.energyDrift, 4)} (${substeps.stable ? "stable" : "unstable"} vs ${fmt(substeps.tolerance * 4, 3)}).`,
      details: ["Sub-step count is passed to the integrator, not stored decoratively."],
      apply: (fresh) => {
        physOfProject(fresh).resolution.substeps = substeps.substeps;
      },
    };
  },
  S941: (project) => {
    const rain = weatherDensity(project, "rain");
    return {
      summary: `Rain density: ${rain.count} drops, coverage ${fmt(rain.coverage, 3)}, mean fall ${fmt(rain.meanFall, 3)}, drift ${fmt(rain.drift, 3)}, evaporation ${rain.evaporation}.`,
      details: ["Rain particles integrated with wind drift."],
    };
  },
  S942: (project) => {
    const self = clothSelfCollision(project);
    return {
      summary: `Cloth self-collision: ${self.points} points, ${self.intersecting}/${self.pairs} pairs inside ${fmt(self.thickness, 3)} thickness, ${self.resolved} resolved, min distance ${fmt(self.minDistance, 4)}.`,
      details: ["CPU point-pair test — no GPU execution."],
    };
  },
  S943: (project) => {
    const pressure = fluidPressure(project);
    return {
      summary: `Fluid pressure ${pressure.pressure}% / viscosity ${pressure.viscosity}%: divergence ${fmt(pressure.divergenceBefore, 4)} → ${fmt(pressure.divergenceAfter, 4)} (${Math.round(pressure.projection * 100)}% projected, ${pressure.iterations} iterations).`,
      details: ["Pressure projection measured before and after the solve."],
    };
  },
  S944: (project) => {
    const colour = fireColour(project);
    return {
      summary: `Fire temperature: ${fmt(colour.targetTemperature, 0)} K target, ${fmt(colour.peakTemperature, 0)} K solved peak, colour ${colour.hex}, spread ${fmt(colour.spread, 3)}.`,
      details: ["Temperature is computed and mapped to colour; no shader is compiled."],
    };
  },
  S945: (project) => {
    const waypoints = crowdWaypoints(project);
    return {
      summary: `Crowd waypoints: ${waypoints.waypoints} segments, ${waypoints.pathCells} path cells over a ${waypoints.navCells}-cell grid, ${waypoints.reached ? "reached" : "no path"}, detour ${waypoints.detour}.`,
      details: ["A* is re-run between each configured waypoint."],
    };
  },
  S946: (project) => {
    const gravity = debrisGravity(project);
    return {
      summary: `Debris gravity ${fmt(gravity.gravity, 2)} m/s²: ${gravity.fragments} fragments fall ${fmt(gravity.displacement, 2)} units, landing at frame ${gravity.landingFrame}.`,
      details: ["Integrated with the same time step as the timeline."],
    };
  },
  S947: (project) => audioOf(project, "focal"),
  S948: (project) => {
    const index = cacheIndex(project);
    if (!index.entries)
      return {
        summary: "No simulation cache yet: bake a cache (S882 / S923) to index it.",
        details: [],
      };
    return {
      summary: `Cache index: ${index.entries} entries, ${index.bytes} bytes, combined checksum ${index.checksum}, ${index.valid ? "valid" : "incomplete"}.`,
      details: ["Index lists frame, point count, checksum and byte size."],
    };
  },
  S949: (project) => {
    const bending = clothBending(project);
    return {
      summary: `Cloth bending ${bending.bending}%: ${bending.size}² grid (${bending.edges} edges), sag ${fmt(bending.sag, 3)}, max stretch ${fmt(bending.maxStretch, 4)}, ${bending.settled ? "settled" : "moving"}.`,
      details: ["Bending stiffness feeds the Verlet solver directly."],
    };
  },
  S950: (project) => {
    const waves = waterWaves(project);
    return {
      summary: `Wave height ${waves.height}% / scale ${waves.width}%: ${waves.size}² surface, amplitude ${fmt(waves.amplitude, 3)}, crest ${fmt(waves.crest, 3)}, trough ${fmt(waves.trough, 3)} over ${waves.frames} frames.`,
      details: ["Gerstner sum amplitude and wavelength follow these controls."],
      apply: (fresh) => {
        const sim = simOfProject(fresh);
        const vfx = vfxOf(fresh as never);
        vfx.ocean.amplitude = waves.height;
        vfx.ocean.wavelength = 2.4 / Math.max(0.25, sim.water.waveScale / 100);
      },
    };
  },
  S951: (project) => {
    const blast = structuralExplosion(project);
    return {
      summary: `Blast wave: strength ${blast.strength}%, radius ${fmt(blast.radius, 2)}, ${fmt(blast.energy, 0)} J over ${blast.affected} bodies, max impulse ${fmt(blast.maxImpulse, 3)}, displacement ${fmt(blast.displacement, 3)}.`,
      details: ["Radial impulse then the standard integrator."],
    };
  },
  S952: (project) => {
    const emotion = crowdEmotion(project);
    return {
      summary: `Crowd emotion: ${emotion.calm} calm, ${emotion.alert} alert, ${emotion.panic} panic (${emotion.transitions} transitions) at threshold ${fmt(emotion.threshold, 2)}.`,
      details: ["State derives from local density and real agent speed."],
    };
  },
  S953: (project) => {
    const mass = debrisMass(project);
    if (!mass.fragments)
      return { summary: "This project has no objects to fracture: add meshes first.", details: [] };
    return {
      summary: `Debris mass: ${fmt(mass.totalMass, 2)} total over ${mass.fragments} fragments, mean ${fmt(mass.perFragment, 3)}, balance error ${fmt(mass.balanceError, 3)}, heaviest ${fmt(mass.heaviest, 3)}.`,
      details: ["Mass follows fragment vertex counts and the mass control."],
    };
  },
  S954: (project) => audioOf(project, "rig"),
  S955: (project) => {
    const purge = cachePurge(project);
    return {
      summary: `Cache purge: ${purge.before} frames available, 0 cleared until you confirm; project data protected (${purge.protected ? "saved" : "unsaved"}).`,
      details: [
        "Only explicit apply clears cache frames; meshes, rigs and assets are never touched.",
      ],
      apply: (fresh) => {
        const own = physOfProject(fresh);
        own.cache.frames = [];
        own.cache.capturedAt = null;
        own.cache.invalidated = true;
      },
    };
  },
  S956: (project) => {
    const gravity = gravityField(project);
    return {
      summary: `Gravity ${fmt(gravity.gravity, 2)} m/s² over ${gravity.bodies} bodies: ${fmt(gravity.displacement, 2)} units in ${fmt(gravity.fallTime, 2)} s, field energy ${fmt(gravity.energy, 1)}.`,
      details: ["Written to the body settings and used by the integrator."],
      apply: (fresh) => {
        physOfProject(fresh).bodies.gravity = gravity.gravity;
        simOfProject(fresh).physics.gravity = gravity.gravity;
      },
    };
  },
  S957: (project) => {
    const wind = windVector(project);
    return {
      summary: `Wind vector (${fmt(wind.x, 2)}, ${fmt(wind.y, 2)}, ${fmt(wind.z, 2)}) · magnitude ${fmt(wind.magnitude, 3)} · ${fmt(wind.direction, 1)}° · applied force ${fmt(wind.force, 3)}.`,
      details: ["The vector drives the VFX wind field used by cloth, hair and smoke."],
      apply: (fresh) => {
        const vfx = vfxOf(fresh as never);
        vfx.wind.direction = Math.round(((wind.direction % 360) + 360) % 360);
        vfx.wind.speed = Math.min(100, Math.round(wind.magnitude * 25));
      },
    };
  },
  S958: (project) => {
    const collisions = furCollisions(project);
    return {
      summary: `Fur collisions: ${collisions.collisions} contacts over ${collisions.strands} strands (${collisions.tested} strand/object tests, radius ${fmt(collisions.radius, 2)}), ${collisions.resolved} resolved, max penetration ${fmt(collisions.maxPenetration, 4)}.`,
      details: ["CPU strand collision — no GPU execution."],
    };
  },
  S959: (project) => {
    const splash = fluidSplash(project);
    return {
      summary: `Splash: ${splash.drops} drops from the fluid surface, max height ${fmt(splash.maxHeight, 3)}, spread ${fmt(splash.spread, 3)}, ${splash.landed} landed within ${splash.life} frames.`,
      details: ["Drop velocities derive from the solved velocity field."],
      apply: (fresh) => {
        writeSplashMesh(fresh, splash.drops);
      },
    };
  },
  S960: (project) => {
    const smoke = smokeDissipation(project);
    return {
      summary: `Smoke dissipation: ${Math.round(smoke.rate * 100)}% of ${fmt(smoke.mass, 1)} density mass removed over ${smoke.frames} frames (${fmt(smoke.remaining, 1)} left, peak ${fmt(smoke.peak, 3)}).`,
      details: ["Dissipation is applied by the smoke solver, not faked in the label."],
    };
  },
  S961: (project) => {
    const velocity = crowdVelocity(project);
    return {
      summary: `Crowd velocity ${velocity.setting}%: ${velocity.agents} agents, ${velocity.moving} moving, mean speed ${fmt(velocity.meanSpeed, 4)}, peak ${fmt(velocity.maxSpeed, 4)}.`,
      details: ["Speeds read from the simulated agent velocities."],
    };
  },
  S962: (project) => {
    const impact = debrisImpact(project);
    if (!impact.fragments)
      return {
        summary: "This project has no debris: add 3D objects to fracture first.",
        details: [],
      };
    return {
      summary: `Debris impact: ${impact.contacts} contacts over ${impact.fragments} fragments, total impulse ${fmt(impact.totalImpulse, 2)}, per-fragment ${fmt(impact.maxImpulse, 3)}, ${impact.resting} resting at strength ${impact.strength}%.`,
      details: ["Impulse from the collision solver's contact set."],
    };
  },
  S963: (project) => {
    const drive = audioDrive(project, "deform");
    if (!drive)
      return {
        summary:
          "No WAV audio asset in this project: add an audio clip in Animation Studio → Assets to deform geometry.",
        details: ["Offline WAV analysis only."],
      };
    return {
      summary: `Audio deformation: envelope ${fmt(drive.envelope, 3)} at frame ${drive.frame} displaces vertices by ${fmt(drive.value, 4)} units.`,
      details: ["Apply writes the displaced vertices into the first mesh."],
      apply: (fresh) => {
        deformGeometry(fresh, drive.value);
      },
    };
  },
  S964: (project) => {
    const load = cacheLoad(project);
    if (!load.frames)
      return {
        summary: "No simulation cache to load: bake a cache (S882 / S923) first.",
        details: [],
      };
    return {
      summary: `Cache load: ${load.valid}/${load.frames} frames validate, ${load.corrupt} corrupt; last checksum ${load.checksum}.`,
      details: ["Every frame checksum is recomputed before loading."],
    };
  },
  S965: (project) => {
    const subdivision = clothSubdivision(project);
    return {
      summary: `Cloth subdivision ${subdivision.grid}×${subdivision.grid}: ${subdivision.vertices} vertices, ${subdivision.edges} edges, ${subdivision.triangles} triangles, max stretch ${fmt(subdivision.maxStretch, 4)}.`,
      details: ["Subdivision changes the actual solver grid and written mesh."],
      apply: (fresh) => {
        const sim = simOfProject(fresh);
        sim.cloth.subdivision = subdivision.grid;
      },
    };
  },
  S966: (project) => {
    const foam = waterFoam(project);
    return {
      summary: `Water foam: density ${foam.density}% covers ${Math.round(foam.coverage * 100)}% of ${foam.cells} cells (${foam.foamCells} foam cells), mean depth ${fmt(foam.depth, 4)}, crest ${fmt(foam.crest, 3)}.`,
      details: ["Foam mask derives from the wave height field."],
    };
  },
  S967: (project) => {
    const light = fireLight(project);
    return {
      summary: `Fire light: ${fmt(light.temperature, 0)} K at ${Math.round(light.intensity)}% intensity (gain ${light.gain}), colour ${light.colour}.`,
      details: ["Apply writes the intensity and temperature into the scene light."],
      apply: (fresh) => {
        const lights = lightOf(fresh as never).lights;
        if (lights[0]) {
          lights[0].intensity = light.intensity;
          lights[0].temperature = Math.round(light.temperature);
        }
      },
    };
  },
  S968: (project) => {
    const perception = crowdPerception(project);
    return {
      summary: `Agent perception ${fmt(perception.radius, 2)} units: ${perception.aware}/${perception.agents} aware, ${perception.blind} blind, ${perception.neighbours} neighbour links.`,
      details: ["Awareness counts real agents inside the perception radius."],
    };
  },
  S969: (project) => {
    const lifetime = debrisLifetime(project);
    return {
      summary: `Debris lifetime ${lifetime.lifetime} frames: ${lifetime.active} active, ${lifetime.expired} expired of ${lifetime.fragments}, mean life ${fmt(lifetime.meanLife, 1)} frames.`,
      details: ["Expiry is frame-based against the timeline."],
    };
  },
  S970: (project) => audioOf(project, "viseme"),
  S971: (project) => {
    const profile = cacheProfile(project);
    return {
      summary: `Cache profiler: ${profile.frames} frames, ${profile.points} points, ${profile.bytes} bytes (${fmt(profile.perFrameBytes, 0)} B/frame), ${fmt(profile.usedPercent, 1)}% of ${profile.capacity}-frame capacity.`,
      details: ["Sizes come from the stored position arrays."],
    };
  },
  S972: (project) => {
    const rig = rigCollisionMesh(project);
    if (!rig.bones)
      return {
        summary:
          "No rigged character in this project: add a character and bones in Rig Tools first.",
        details: [],
      };
    return {
      summary: `Rig collision mesh: ${rig.capsules} capsules from ${rig.bones} bones of ${rig.character}, radius ${fmt(rig.radius, 3)}, height ${fmt(rig.height, 3)}.`,
      details: ["Apply writes the capsule proxy mesh into the scene."],
      apply: (fresh) => {
        writeRigMesh(fresh);
      },
    };
  },
  S973: (project) => {
    const snow = weatherDensity(project, "snow");
    return {
      summary: `Snow density: ${snow.count} flakes, coverage ${fmt(snow.coverage, 3)}, mean fall ${fmt(snow.meanFall, 3)}, drift ${fmt(snow.drift, 3)}.`,
      details: ["Snow uses the same weather integrator with a slower fall."],
    };
  },
  S974: (project) => {
    const pins = clothPins(project);
    return {
      summary: `Cloth pins: ${pins.pins} pin row(s) at ${pins.strength}% strength hold ${pins.pinnedVertices}/${pins.size * pins.size} vertices; sag ${fmt(pins.sag, 3)}.`,
      details: ["CPU pin constraints — no GPU execution."],
    };
  },
  S975: (project) => {
    const pressure = fluidPressure(project);
    return {
      summary: `Fluid viscosity ${pressure.viscosity}%: pressure projection ${Math.round(pressure.projection * 100)}%, divergence ${fmt(pressure.divergenceBefore, 4)} → ${fmt(pressure.divergenceAfter, 4)}.`,
      details: ["Viscosity damps the real velocity field."],
      apply: (fresh) => {
        const sim = simOfProject(fresh);
        vfxOf(fresh as never).fluid.viscosity = sim.fluid.viscosityCoefficient;
      },
    };
  },
};

export function runSim19Id(id: string, project: AnimProject): SimResult | null {
  /* Group G — audio analysis rows answer before the legacy envelope nodes. */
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

export { SIM19_ROWS, SIM19_IDS, SIM19_STATUS };
export const SIM19_FEATURES = SIM19_ROWS;
