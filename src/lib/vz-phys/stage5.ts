/**
 * S901–S925 — advanced physics runners.
 *
 * Each runner executes the real solver against the open project and reports
 * measured numbers. `apply` persists the supported change (settings, cache,
 * bone rotations, mesh vertices or object geometry).
 */
import type { AnimProject } from "../animation-studio/types";
import {
  analyzeDamage,
  analyzeWeight,
  applyMuscleDeformation,
  applySkeletalDeformation,
  authorShapes,
  blendPhysicsPose,
  bonesOf,
  captureCache,
  charactersOf,
  evaluateTimelineFrame,
  inspectPhysicsQuality,
  inspectStability,
  objectsOf,
  optimizeCache,
  optimizeTrajectory,
  restoreCache,
  simulateBalance,
  simulateBodies,
  simulateCoupling,
  simulateInteraction,
  simulateLocomotion,
  simulateMultiResolution,
  simulateRope,
  simulateSpring,
  simulateSurfaceTension,
  solveConstraints,
  solveFootIK,
  solveGroundContact,
  solveInverseDynamics,
  solveJoint,
} from "./sim5";
import { newConstraint, newShape, physOf, type PhysSettings } from "./settings";

export interface PhysResult {
  summary: string;
  details: string[];
  apply?: ((project: AnimProject) => void) | undefined;
}

export const PHYS5_IDS = Array.from({ length: 25 }, (_, index) => `S${901 + index}`);

/** Documented gaps live here so the catalogue and UI agree on honesty. */
export const PHYS5_STATUS: Record<string, "done" | "partial"> = {
  S901: "done",
  S902: "done",
  S903: "done",
  S904: "partial", // 1-DOF hinge only, no 6-DOF/gear/friction joints
  S905: "partial", // point-mass torque estimate, not articulated-body ID
  S906: "partial", // nearest-bone skinning, no volumetric muscle
  S907: "done",
  S908: "done",
  S909: "partial", // 2D inverted pendulum, not a full-body stepping solver
  S910: "done",
  S911: "partial", // kinematic gait, no contact-driven propulsion
  S912: "done",
  S913: "done",
  S914: "partial", // capsule proxies, no per-limb interaction
  S915: "done",
  S916: "done",
  S917: "done",
  S918: "done",
  S919: "partial", // one-way coupling to a 2D speed field
  S920: "partial", // 2D Laplace/curvature, not a 3D two-phase solve
  S921: "done",
  S922: "done",
  S923: "done",
  S924: "done",
  S925: "done",
};

const settingsOf = (project: AnimProject) =>
  physOf(project as unknown as { physics?: Partial<PhysSettings> | undefined });

const fmt = (value: number, digits = 2) => value.toFixed(digits);

const needsObjects = (): PhysResult => ({
  summary: "This project has no 3D objects: add meshes in the Modelling workspace first.",
  details: [],
});

const needsCharacter = (): PhysResult => ({
  summary: "No character with a rig in this project: add a character and bones in Rig Tools first.",
  details: [],
});

const needsTrack = (): PhysResult => ({
  summary:
    "The active shot has no character animation keys: key the rig before optimising its motion.",
  details: [],
});

/** S901 */
const s901 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  if (objectsOf(project).length === 0) return needsObjects();
  const result = solveConstraints(project, settings, 24);
  const residual =
    result.residualBefore > 0 ? (1 - result.residualAfter / result.residualBefore) * 100 : 0;
  return {
    summary: `Constraints: ${settings.constraints.length} defined (${result.dropped} invalid), ${result.corrections} PBD corrections over 24 frames; residual ${fmt(result.residualBefore, 3)} → ${fmt(result.residualAfter, 3)} (${fmt(residual, 1)}% lower) across ${result.bodies} bodies.`,
    details: [
      `Bodies from project objects: ${result.bodies}`,
      ...result.perConstraint.map(
        (entry) => `${entry.name} (${entry.kind}) error ${fmt(entry.error, 3)}`,
      ),
    ],
    apply: () => {
      settings.constraints = settings.constraints.filter(
        (constraint) => constraint.bodyA !== constraint.bodyB,
      );
    },
  };
};

/** S902 */
const s902 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const report = authorShapes(project, settings);
  if (objectsOf(project).length === 0) return needsObjects();
  return {
    summary: `Collision shapes: ${report.shapes.length} authored from scene geometry, total volume ${fmt(report.totalVolume, 3)} units³, ${report.overlaps} potentially overlapping pair(s), ${report.missing.length} missing object reference(s).`,
    details: [
      ...report.shapes.map(
        (shape) =>
          `${shape.name}: ${shape.kind} on “${shape.object}” volume ${fmt(shape.volume, 3)}`,
      ),
      ...report.missing.map(
        (name) => `missing object “${name}” — shape falls back to the first mesh`,
      ),
    ],
    apply: () => {
      const names = objectsOf(project).map((object) => object.name);
      settings.shapes = names.slice(0, 4).map((name) => {
        const shape = newShape(name);
        const object = objectsOf(project).find((entry) => entry.name === name);
        if (object) {
          shape.halfExtents = object.positions.reduce(
            (acc, point) => ({
              x: Math.max(acc.x, Math.abs(point.x * object.scale.x)),
              y: Math.max(acc.y, Math.abs(point.y * object.scale.y)),
              z: Math.max(acc.z, Math.abs(point.z * object.scale.z)),
            }),
            { x: 0, y: 0, z: 0 },
          );
          shape.radius = Math.max(shape.halfExtents.x, shape.halfExtents.y, shape.halfExtents.z);
        }
        return shape;
      });
    },
  };
};

/** S903 */
const s903 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  if (objectsOf(project).length === 0) return needsObjects();
  const sim = simulateBodies(project, settings, 24);
  return {
    summary: `Multi-body: ${sim.bodyCount} project bodies, ${sim.collisions} collisions over 24 frames, peak energy ${fmt(sim.peakEnergy, 2)}, final ${fmt(sim.finalEnergy, 2)}, ${sim.resting} at rest.`,
    details: [
      `Gravity ${fmt(settings.bodies.gravity, 1)} m/s², restitution ${fmt(settings.bodies.restitution, 0)}%`,
      `Frames stored: ${sim.frames.length}`,
    ],
    apply: () => {
      const captured = captureCache({ frames: sim.frames, peakEnergy: sim.peakEnergy }, settings);
      settings.cache.frames = captured.frames;
      settings.cache.capturedAt = Date.now();
      settings.cache.invalidated = false;
    },
  };
};

/** S904 */
const s904 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const joint = solveJoint(settings, 36);
  return {
    summary: `Hinge joint: ${fmt(joint.minAngle, 1)}°…${fmt(joint.maxAngle, 1)}° (limit ±${settings.joints.limit}°), ${joint.limitHits} limit hit(s), final ${fmt(joint.finalAngle, 1)}°, drive ${fmt(joint.drive, 1)}°${joint.settled ? ", settled" : ", still moving"}.`,
    details: [
      `Stiffness ${settings.joints.stiffness}%, damping ${settings.joints.damping}%`,
      "1-DOF hinge only — 6-DOF/gear joints are not implemented.",
    ],
    apply: () => {
      settings.joints.drive = Math.max(0, Math.min(100, settings.joints.drive));
    },
  };
};

/** S905 */
const s905 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const result = solveInverseDynamics(project, settings);
  if (result.chainLength === 0) return needsCharacter();
  return {
    summary: `Inverse dynamics: ${result.chainLength}-joint chain, total torque ${fmt(result.totalTorque, 2)} N·m, residual ${fmt(result.residual, 3)} units${result.reached ? ", target reached" : ", target not reached"}.`,
    details: result.torques.map(
      (entry) =>
        `${entry.bone}: ${fmt(entry.torque, 2)} N·m (end distance ${fmt(entry.distance, 3)})`,
    ),
  };
};

/** S906 */
const s906 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const probe = applyMuscleDeformation(project, settings);
  if (!probe) return needsCharacter();
  return {
    summary: `Muscle deformation: ${probe.bones} bones, ${probe.verticesMoved} mesh vertices displaced (max ${fmt(probe.maxDisplacement, 4)} units) at ${probe.bulge}% bulge over radius ${probe.radius}.`,
    details: ["Nearest-bone skinning — no volumetric muscle simulation."],
    apply: (fresh) => {
      applyMuscleDeformation(fresh, settingsOf(fresh));
    },
  };
};

/** S907 */
const s907 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const preview = applySkeletalDeformation(
    JSON.parse(JSON.stringify(project)) as AnimProject,
    settings,
  );
  if (!preview) return needsCharacter();
  return {
    summary: `Skeletal deformation: rotated “${preview.boneId}” by ${fmt(preview.angle, 1)}° across ${preview.bones} bones, ${preview.verticesMoved} vertices skinned (max ${fmt(preview.maxDisplacement, 4)} units).`,
    details: [`Influence ${settings.skeletal.influence}%, falloff ${settings.skeletal.falloff}`],
    apply: (fresh) => {
      applySkeletalDeformation(fresh, settingsOf(fresh));
    },
  };
};

/** S908 */
const s908 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const probe = solveGroundContact(JSON.parse(JSON.stringify(project)) as AnimProject, settings);
  if (!probe) return needsCharacter();
  return {
    summary: `Ground contact: foot “${probe.footBone}” at y=${fmt(probe.footHeight, 3)} against ground ${fmt(probe.ground, 2)}; penetration ${fmt(probe.penetrationBefore, 3)} → ${fmt(probe.penetrationAfter, 3)} after lifting the root ${fmt(probe.hipShift, 3)} units (${probe.contacts} foot contacts).`,
    details: [`Tolerance ±${settings.ground.tolerance} units`],
    apply: (fresh) => {
      solveGroundContact(fresh, settingsOf(fresh));
    },
  };
};

/** S909 */
const s909 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const result = simulateBalance(project, settings);
  if (bonesOf(project).length === 0) return needsCharacter();
  return {
    summary: `Balance: CoM at x=${fmt(result.comX, 3)}, support ${fmt(result.supportMin, 3)}…${fmt(result.supportMax, 3)}, sway ${fmt(result.sway, 3)}; ${result.recovered ? `recovered in ${result.frames} frames` : `did not recover within ${result.frames} frames`} (residual ${fmt(result.correction, 3)}).`,
    details: [
      `Disturbance ${settings.balance.disturbance}%, recovery strength ${settings.balance.strength}%`,
      "2D inverted-pendulum model — no stepping or arm response.",
    ],
  };
};

/** S910 */
const s910 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const probe = optimizeTrajectory(JSON.parse(JSON.stringify(project)) as AnimProject, settings);
  if (!probe) return needsTrack();
  return {
    summary: `Trajectory: ${probe.points} keys on ${probe.keyframes} bone channel(s); cost ${fmt(probe.costBefore, 2)} → ${fmt(probe.costAfter, 2)}, endpoint error ${fmt(probe.endpointBefore, 2)}° → ${fmt(probe.endpointAfter, 2)}° over ${probe.iterations} iterations.`,
    details: [
      `Smoothing ${settings.trajectory.smoothing}%, tolerance ${settings.trajectory.tolerance}`,
    ],
    apply: (fresh) => {
      optimizeTrajectory(fresh, settingsOf(fresh));
    },
  };
};

/** S911 */
const s911 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  if (bonesOf(project).length === 0) return needsCharacter();
  const gait = simulateLocomotion(settings, Math.max(8, settings.locomotion.frames));
  return {
    summary: `Locomotion: ${gait.frames.length}-frame gait at cadence ${fmt(gait.cadence, 1)}, stride ${fmt(gait.stride, 2)} units, ${gait.footfalls} footfalls; hip peak ${fmt(Math.max(...gait.frames.map((frame) => Math.abs(frame.hip))), 1)}°, knee peak ${fmt(Math.max(...gait.frames.map((frame) => frame.knee)), 1)}°.`,
    details: ["Kinematic sinusoidal gait — not contact-driven propulsion."],
    apply: (fresh) => {
      const own = settingsOf(fresh);
      const characters = charactersOf(fresh);
      const character =
        characters.find((entry) => entry.id === own.muscle.characterId) ?? characters[0];
      if (!character) return;
      const hips = character.rig.bones.filter((bone) => /hip|thigh|leg/i.test(bone.name));
      const knees = character.rig.bones.filter((bone) => /knee|shin|calf/i.test(bone.name));
      const last = gait.frames[Math.min(gait.frames.length - 1, own.frame - 1)] ?? gait.frames[0];
      if (!last) return;
      for (const bone of hips) bone.rotation += last.hip * 0.2;
      for (const bone of knees) bone.rotation += last.knee * 0.2;
    },
  };
};

/** S912 */
const s912 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const probe = solveFootIK(JSON.parse(JSON.stringify(project)) as AnimProject, settings);
  if (!probe) return needsCharacter();
  return {
    summary: `Foot IK: ${probe.chains} chain(s) solved toward ground + ${fmt(probe.offset, 2)}; error ${fmt(probe.errorBefore, 3)} → ${fmt(probe.errorAfter, 3)} units${probe.reached ? ", target reached" : ", target not reached"}.`,
    details: [`Chain “${probe.bone}”, tolerance ${settings.footIK.tolerance}`],
    apply: (fresh) => {
      solveFootIK(fresh, settingsOf(fresh));
    },
  };
};

/** S913 */
const s913 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const weight = analyzeWeight(project, settings);
  if (!weight) return needsCharacter();
  return {
    summary: `Weight distribution: CoM x=${fmt(weight.comX, 3)}, y=${fmt(weight.comY, 3)}; left ${fmt(weight.leftLoad, 1)}% / right ${fmt(weight.rightLoad, 1)}% (imbalance ${fmt(weight.imbalance, 1)}%), support width ${fmt(weight.supportWidth, 3)} — CoM ${weight.inside ? "inside" : "outside"} the support polygon.`,
    details: [
      `Torso mass ${settings.weight.torsoMass}, arm mass ${settings.weight.armMass}`,
      weight.inside
        ? "Statics stable."
        : "Move the hips over the support polygon to regain balance.",
    ],
    apply: (fresh) => {
      const own = settingsOf(fresh);
      const report = analyzeWeight(fresh, own);
      const characters = charactersOf(fresh);
      const character =
        characters.find((entry) => entry.id === own.muscle.characterId) ?? characters[0];
      if (!report || !character) return;
      const root =
        character.rig.bones.find((bone) => bone.parentId === null) ?? character.rig.bones[0];
      if (root) root.x += report.comX - (report.supportWidth / 2 + Math.min(0, report.comX));
    },
  };
};

/** S914 */
const s914 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const report = simulateInteraction(project, settings);
  if (!report) {
    return {
      summary: "Character interaction needs at least two rigged characters in this project.",
      details: [],
    };
  }
  return {
    summary: `Character interaction: ${report.characters} characters, ${report.pairs} pair(s), ${report.contacts} contact(s), max penetration ${fmt(report.maxPenetration, 3)}, resolved push ${fmt(report.push, 3)} units at ${settings.interaction.strength}% strength.`,
    details: report.distances.map(
      (distance, index) => `pair ${index + 1}: ${fmt(distance, 3)} units apart`,
    ),
  };
};

/** S915 */
const s915 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const blend = blendPhysicsPose(project, settings);
  if (!blend) return needsCharacter();
  return {
    summary: `Physics blending: ${blend.bones} bones at ${blend.weight * 100}% physics weight; total angular delta ${fmt(blend.angularDelta, 1)}°, animation vs physics differ by up to ${fmt(Math.max(...blend.animationAngles.map((value, index) => Math.abs(value - (blend.physicsAngles[index] ?? value)))), 1)}°.`,
    details: [`Stiffness ${settings.blend.stiffness}%`],
    apply: (fresh) => {
      const own = settingsOf(fresh);
      const result = blendPhysicsPose(fresh, own);
      const characters = charactersOf(fresh);
      const character =
        characters.find((entry) => entry.id === own.muscle.characterId) ?? characters[0];
      if (!result || !character) return;
      character.rig.bones.forEach((bone, index) => {
        const value = result.blended[index];
        if (typeof value === "number") bone.rotation = value;
      });
    },
  };
};

/** S916 */
const s916 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const rope = simulateRope(settings, 24);
  return {
    summary: `Rope: ${rope.segments} segments, ${rope.anchors} anchor(s), sag ${fmt(rope.sag, 3)} units, max stretch ${fmt(rope.maxStretch, 4)}, energy ${fmt(rope.energy, 3)}.`,
    details: [`Stiffness ${settings.rope.stiffness}%, gravity ${settings.rope.gravity}`],
    apply: () => {
      const captured = captureCache({ frames: rope.frames, peakEnergy: rope.energy }, settings);
      settings.cache.frames = captured.frames;
      settings.cache.capturedAt = Date.now();
      settings.cache.invalidated = false;
    },
  };
};

/** S917 */
const s917 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const spring = simulateSpring(settings);
  return {
    summary: `Suspension: stiffness ${settings.spring.stiffness} N/m, damping ${settings.spring.damping}, mass ${settings.spring.mass} kg; settle ${spring.settleTime ? `${fmt(spring.settleTime, 2)} s` : "not within 2.5 s"}, overshoot ${fmt(spring.overshoot, 4)} units, damping ratio ${fmt(spring.dampingRatio, 3)}, equilibrium error ${fmt(spring.equilibriumError, 4)}.`,
    details: [
      `Natural frequency ${fmt(spring.frequency, 2)} Hz`,
      `${spring.samples.length} integration samples at 120 Hz (semi-implicit Euler).`,
    ],
  };
};

/** S918 */
const s918 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const damage = analyzeDamage(project, settings);
  if (damage.objects === 0) return needsObjects();
  return {
    summary: `Impact analysis: ${damage.impacts} object impact(s) at ${settings.damage.velocity} m/s, max energy ${fmt(damage.maxEnergy, 2)} J against a ${damage.threshold} J threshold; ${damage.broken} destroyed, ${damage.surviving.length} surviving.`,
    details: damage.surviving.map((name) => `${name}: survives`),
  };
};

/** S919 */
const s919 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const coupling = simulateCoupling(settings, 16);
  return {
    summary: `Particle–fluid coupling: ${coupling.particles} particles over ${coupling.fieldCells} field cells for ${coupling.steps} steps; mean speed ${fmt(coupling.meanSpeed, 3)}, coupling force ${fmt(coupling.couplingForce, 2)}, divergence ${fmt(coupling.divergence, 2)}.`,
    details: [
      "One-way coupling: fluid drives particles, particles do not feed back into the field.",
      `Drag ${settings.coupling.drag}%, stiffness ${settings.coupling.stiffness}%`,
    ],
  };
};

/** S920 */
const s920 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const tension = simulateSurfaceTension(settings, 24);
  return {
    summary: `Surface tension: ${tension.droplets.length} droplet(s) after ${tension.merged} merge(s); area ${fmt(tension.areaBefore, 4)} → ${fmt(tension.areaAfter, 4)} units², max curvature ${fmt(tension.maxCurvature, 1)} 1/u at ${settings.surfaceTension.tension}% tension.`,
    details: [
      "2D Laplace-pressure model (Δp = γ/r) with curvature smoothing — not a 3D two-phase solver.",
    ],
  };
};

/** S921 */
const s921 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const frame = evaluateTimelineFrame(project, settings, settings.frame);
  return {
    summary: `Physics timeline: frame ${frame.frame} (${settings.timeline.start}–${settings.timeline.end}) ${frame.cached ? "from cache" : "rebuilt by simulation"}; ${frame.positions.length / 3} bodies, energy ${fmt(frame.energy, 2)}.`,
    details: [`Cache holds ${settings.cache.frames.length} frame(s)`],
    apply: (fresh) => {
      const own = settingsOf(fresh);
      own.frame = Math.max(own.timeline.start, Math.min(own.timeline.end, own.frame));
    },
  };
};

/** S922 */
const s922 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  if (objectsOf(project).length === 0) return needsObjects();
  const result = simulateMultiResolution(project, settings);
  return {
    summary: `Multi-resolution: ${result.levels.length} levels from ${result.levels[0]?.substeps} to ${result.levels[result.levels.length - 1]?.substeps} substeps; max position error ${fmt(result.maxError, 4)} units, finest/coarsest cost ratio ${fmt(result.speedup, 2)}×.`,
    details: result.levels.map(
      (level) =>
        `${level.substeps} substeps · error ${fmt(level.error, 4)} · ${fmt(level.costMs, 1)} ms · ${level.frames} frames`,
    ),
  };
};

/** S923 */
const s923 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  if (objectsOf(project).length === 0) return needsObjects();
  const report = inspectStability(project, settings);
  return {
    summary: `Stability: ${report.issues.length} issue(s) across ${report.checks.length} checks — energy change ${fmt(report.energyGrowth * 100, 1)}%, constraint error ${fmt(report.maxConstraintError, 3)}, ${report.nanCount} non-finite values; score ${report.score}/100.`,
    details: report.issues.length ? report.issues : ["No stability problems detected."],
  };
};

/** S924 */
const s924 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  if (settings.cache.frames.length === 0) {
    return {
      summary: "No simulation cache to optimise: cache a simulation (S890/S903/S916) first.",
      details: [],
    };
  }
  const result = optimizeCache(settings);
  return {
    summary: `Cache optimiser: ${result.before} → ${result.after} frames (${result.dropped} dropped, keep every ${settings.cache.keepEvery}), reconstruction error ${fmt(result.maxError, 4)} units, checksums ${result.checksumOk ? "valid" : "INVALID"}.`,
    details: [`Keyframe + last frame always kept.`],
    apply: (fresh) => {
      const own = settingsOf(fresh);
      const optimised = optimizeCache(own);
      if (optimised.frames.length) own.cache.frames = optimised.frames;
    },
  };
};

/** S925 */
const s925 = (project: AnimProject): PhysResult => {
  const settings = settingsOf(project);
  const report = inspectPhysicsQuality(project, settings);
  return {
    summary: `Physics check: ${report.issues.length} issue(s) over ${report.checks.length} checks, score ${report.score}/100 — ${report.ready ? "ready to simulate" : "fix the listed issues first"}.`,
    details: report.issues.length ? report.issues : ["No issues found."],
  };
};

const RUNNERS: Record<string, (project: AnimProject) => PhysResult> = {
  S901: s901,
  S902: s902,
  S903: s903,
  S904: s904,
  S905: s905,
  S906: s906,
  S907: s907,
  S908: s908,
  S909: s909,
  S910: s910,
  S911: s911,
  S912: s912,
  S913: s913,
  S914: s914,
  S915: s915,
  S916: s916,
  S917: s917,
  S918: s918,
  S919: s919,
  S920: s920,
  S921: s921,
  S922: s922,
  S923: s923,
  S924: s924,
  S925: s925,
};

export function runPhys5(id: string, project: AnimProject): PhysResult | null {
  return RUNNERS[id]?.(project) ?? null;
}

/** Re-exported so the panel can add constraints without duplicating helpers. */
export { newConstraint, newShape };
export { solveConstraints };
