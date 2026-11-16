/**
 * Batch 4 stage 7 harness — S901–S925 advanced physics.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-phys-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzphys.mjs && node /tmp/vzphys.mjs
 */
import { writeFileSync } from "node:fs";

const memory = new Map<string, string>();
const win = {
  localStorage: {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => void memory.set(k, v),
    removeItem: (k: string) => void memory.delete(k),
    key: (i: number) => [...memory.keys()][i] ?? null,
    get length() {
      return memory.size;
    },
  },
};
(globalThis as unknown as { window: unknown }).window = win;
(globalThis as unknown as { localStorage: unknown }).localStorage = win.localStorage;

const { SIM876_900, SIM901_925, CORRECTED_STATUS } = await import("../src/lib/vz-sim/catalogue9");
const { runPhys5, PHYS5_IDS, PHYS5_STATUS } = await import("../src/lib/vz-phys/stage5");
const { STAGE8_FEATURES } = await import("../src/lib/vz-phys/catalog5");
const { defaultPhysSettings, physOf, checksumOf, newShape } = await import("../src/lib/vz-phys/settings");
const {
  analyzeDamage,
  analyzeWeight,
  applySkeletalDeformation,
  authorShapes,
  blendPhysicsPose,
  captureCache,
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
} = await import("../src/lib/vz-phys/sim5");
const { boxMesh, uvSphereMesh, newObject, emptyModel3DScene } =
  await import("../src/lib/animation-studio/model3d");
const { createAnimProject, saveAnimProject, getAnimProject } =
  await import("../src/lib/animation-studio/store");
const { defaultRigState, defaultFace } = await import("../src/lib/animation-studio/types");
const { runAnyFeature } = await import("../src/lib/vz-all");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const bones = () => [
  { id: "hips", name: "Hips", parentId: null, x: 0, y: 9, rotation: 0, length: 1.4 },
  { id: "spine", name: "Spine", parentId: "hips", x: 0, y: 0, rotation: 0, length: 1.6 },
  { id: "head", name: "Head", parentId: "spine", x: 0, y: 0, rotation: 0, length: 1.2 },
  { id: "thigh_l", name: "Thigh.L", parentId: "hips", x: -0.4, y: 0, rotation: 172, length: 4 },
  { id: "knee_l", name: "Knee.L", parentId: "thigh_l", x: 0, y: 0, rotation: 6, length: 4 },
  { id: "foot_l", name: "Foot.L", parentId: "knee_l", x: 0, y: 0, rotation: 84, length: 1 },
  { id: "thigh_r", name: "Thigh.R", parentId: "hips", x: 0.4, y: 0, rotation: 188, length: 4 },
  { id: "knee_r", name: "Knee.R", parentId: "thigh_r", x: 0, y: 0, rotation: -6, length: 4 },
  { id: "foot_r", name: "Foot.R", parentId: "knee_r", x: 0, y: 0, rotation: 96, length: 1 },
  { id: "arm_l", name: "Arm.L", parentId: "spine", x: -0.3, y: 0, rotation: 120, length: 3 },
  { id: "arm_r", name: "Arm.R", parentId: "spine", x: 0.3, y: 0, rotation: 240, length: 3 },
];

function build(seed = 1) {
  const project = createAnimProject(`Physics ${seed}`, 24);
  const scene3d = emptyModel3DScene();
  const cube = newObject("Cube", boxMesh(1.2));
  cube.position = { x: 0, y: 2, z: 0 };
  const sphere = newObject("Sphere", uvSphereMesh(0.5, 12, 8));
  sphere.position = { x: 0.8, y: 1.4, z: 0.2 };
  const ball = newObject("Ball", uvSphereMesh(0.35, 10, 6));
  ball.position = { x: -0.7, y: 1.2, z: -0.2 };
  scene3d.objects.push(cube, sphere, ball);
  (project as unknown as { models3d: unknown }).models3d = scene3d;

  const shot = project.scenes[0]!.shots[0]!;
  const rig = defaultRigState();
  rig.bones = bones();
  rig.face = defaultFace();
  rig.chains = [
    { id: "chain_l", endBoneId: "foot_l", length: 3, tx: 0.4, ty: 0, enabled: true },
    { id: "chain_r", endBoneId: "foot_r", length: 3, tx: 0.5, ty: 0, enabled: true },
  ];
  (project.characters as unknown as Array<unknown>).push({
    id: "char_a",
    name: "Ava",
    views: {},
    heightUnits: 170,
    measurements: [],
    palette: [],
    tags: [],
    notes: "",
    thumbnail: null,
    rig,
  });
  (project.characters as unknown as Array<unknown>).push({
    id: "char_b",
    name: "Ben",
    views: {},
    heightUnits: 165,
    measurements: [],
    palette: [],
    tags: [],
    notes: "",
    thumbnail: null,
    rig: { ...rig, bones: bones().map((bone) => ({ ...bone, x: bone.x + 0.35 })) },
  });
  shot.charTracks = [
    {
      id: "track_a",
      characterId: "char_a",
      enabled: true,
      keyframes: [0, 12, 24, 36, 48].map((frame, index) => ({
        frame,
        bones: {
          spine: { x: 0, y: 0, rotation: index * 3 },
          head: { x: 0, y: 0, rotation: index * -2 },
          arm_l: { x: 0, y: 0, rotation: 110 + index * 8 },
          arm_r: { x: 0, y: 0, rotation: 240 - index * 6 },
        },
        face: defaultFace(),
        ease: "linear" as const,
      })),
    },
  ];
  saveAnimProject(project);
  return project;
}

const project = build(1);
const settings = physOf(project as never);
const clone = () => JSON.parse(JSON.stringify(project)) as typeof project;

const expected: Array<[string, string, string, string]> = SIM901_925.map((row) =>
  [row.id, row.original, row.professional, row.easy] as [string, string, string, string],
);

check("25 ids registered", PHYS5_IDS.length === 25, String(PHYS5_IDS.length));
check(
  "catalogue preserves all three names",
  expected.every(([id, original, professional, easy]) => {
    const row = STAGE8_FEATURES.find((entry) => entry.id === id);
    return row?.original === original && row.professional === professional && row.easy === easy;
  }),
);
check(
  "statuses match the corrected catalogue",
  Object.entries(PHYS5_STATUS).every(([id, status]) => status === CORRECTED_STATUS[id]),
);

const results: Array<{ id: string; status: string; summary: string; details: string[] }> = [];
for (const id of PHYS5_IDS) {
  const result = runPhys5(id, project);
  check(
    `${id} answers`,
    Boolean(result && result.summary.length > 20),
    result?.summary?.slice(0, 80),
  );
  if (result)
    results.push({
      id,
      status: PHYS5_STATUS[id] ?? "partial",
      summary: result.summary,
      details: result.details,
    });
  const dispatch = await runAnyFeature(id, project, {});
  check(`${id} dispatches through the catalogue`, dispatch.ok, dispatch.message.slice(0, 80));
}

// ---- constraints & dynamics ---------------------------------------------
const constraints = solveConstraints(project, settings, 24);
check("constraints produce frames", constraints.frames.length === 24 && constraints.bodies >= 3);
check(
  "PBD lowers the constraint residual",
  constraints.residualAfter <= constraints.residualBefore,
  `${constraints.residualBefore.toFixed(3)} → ${constraints.residualAfter.toFixed(3)}`,
);
check(
  "constraint corrections applied",
  constraints.corrections > 0,
  String(constraints.corrections),
);

const shapes = authorShapes(project, settings);
const shaped = clone();
runPhys5("S923", shaped)?.apply?.(shaped as never);
check("cache re-bake persists frames", physOf(shaped as never).cache.frames.length > 0);
check("shapes carry geometry volume", shapes.totalVolume > 0, shapes.totalVolume.toFixed(3));

const bodies = simulateBodies(project, settings, 24);
check("bodies collide", bodies.collisions > 0, String(bodies.collisions));
check("bodies come from project objects", bodies.bodyCount === 3, String(bodies.bodyCount));

const joint = solveJoint(settings, 36);
check(
  "joint stays inside its limits",
  joint.maxAngle <= settings.joints.limit + 1e-6 && joint.minAngle >= -settings.joints.limit - 1e-6,
);
check(
  "joint produces motion",
  joint.maxAngle - joint.minAngle > 5,
  `${joint.minAngle.toFixed(1)}…${joint.maxAngle.toFixed(1)}`,
);

const inverse = solveInverseDynamics(project, settings);
check(
  "inverse dynamics solves a chain",
  inverse.chainLength >= 2 && inverse.totalTorque > 0,
  `${inverse.chainLength} joints`,
);

const weight = analyzeWeight(project, settings);
check(
  "weight split sums to 100%",
  Boolean(weight && Math.abs(weight.leftLoad + weight.rightLoad - 100) < 0.01),
);

const grounded = clone();
const contact = solveGroundContact(grounded, physOf(grounded as never));
check(
  "ground contact reduces penetration",
  Boolean(contact && contact.penetrationAfter <= contact.penetrationBefore + 1e-6),
  contact
    ? `${contact.penetrationBefore.toFixed(3)} → ${contact.penetrationAfter.toFixed(3)}`
    : "none",
);

const balance = simulateBalance(project, settings);
check(
  "balance simulates sway",
  balance.frames > 0 && balance.sway > 0,
  `sway ${balance.sway.toFixed(3)}`,
);

const trajectory = optimizeTrajectory(clone(), settings);
check(
  "trajectory optimiser lowers cost",
  Boolean(trajectory && trajectory.costAfter < trajectory.costBefore),
  trajectory ? `${trajectory.costBefore.toFixed(2)} → ${trajectory.costAfter.toFixed(2)}` : "none",
);
check(
  "trajectory endpoint improves",
  Boolean(trajectory && trajectory.endpointAfter <= trajectory.endpointBefore),
);

const gait = simulateLocomotion(settings, 24);
check(
  "locomotion produces footfalls",
  gait.footfalls > 0 && gait.stride > 0,
  String(gait.footfalls),
);

const foot = solveFootIK(clone(), settings);
check(
  "foot IK reduces the target error",
  Boolean(foot && foot.errorAfter <= foot.errorBefore + 1e-6),
  foot ? `${foot.errorBefore.toFixed(3)} → ${foot.errorAfter.toFixed(3)}` : "none",
);

const biomech = clone();
const skeletal = applySkeletalDeformation(biomech, physOf(biomech as never));
check(
  "skeletal deformation skips vertices",
  Boolean(skeletal && skeletal.verticesMoved > 0),
  String(skeletal?.verticesMoved),
);

const blended = blendPhysicsPose(project, settings);
check(
  "physics blending changes angles",
  Boolean(blended && blended.angularDelta > 0),
  String(blended?.angularDelta),
);

const interaction = simulateInteraction(project, settings);
check("character interaction finds pairs", Boolean(interaction && interaction.pairs >= 1));

// ---- physical simulation -------------------------------------------------
const rope = simulateRope(settings, 24);
check("rope sags under gravity", rope.sag > 0 && rope.frames.length === 24, rope.sag.toFixed(3));
check("rope constraints keep stretch small", rope.maxStretch < 0.15, rope.maxStretch.toFixed(4));

const spring = simulateSpring(settings);
check("spring settles", spring.settleTime > 0, String(spring.settleTime));
check(
  "spring is underdamped",
  spring.dampingRatio > 0 && spring.dampingRatio < 1,
  spring.dampingRatio.toFixed(3),
);

const damage = analyzeDamage(project, settings);
check("damage analysis reads project objects", damage.objects === 3 && damage.maxEnergy > 0);

const coupling = simulateCoupling(settings, 16);
check(
  "particles couple to the fluid field",
  coupling.meanSpeed > 0 && coupling.fieldCells > 0,
  coupling.meanSpeed.toFixed(3),
);

const tension = simulateSurfaceTension(settings, 24);
check(
  "surface tension shrinks total area",
  tension.areaAfter < tension.areaBefore,
  `${tension.areaBefore.toFixed(4)} → ${tension.areaAfter.toFixed(4)}`,
);

// ---- timeline, cache, quality -------------------------------------------
const cachedProject = clone();
const cachedSettings = physOf(cachedProject as never);
const ropeCache = captureCache({ frames: rope.frames, peakEnergy: rope.energy }, cachedSettings);
check("cache stores frames", ropeCache.stored === 24, String(ropeCache.stored));
const restored = restoreCache(cachedSettings);
check("cache verifies checksums", restored.verified && restored.frames === 24);
const timelineFrame = evaluateTimelineFrame(cachedProject, cachedSettings, 5);
check("timeline reads the cache", timelineFrame.cached && timelineFrame.positions.length > 0);

cachedSettings.cache.frames[0]!.positions[0] =
  (cachedSettings.cache.frames[0]!.positions[0] ?? 0) + 1;
check("cache detects tampering", !restoreCache(cachedSettings).verified);
cachedSettings.cache.frames[0]!.positions[0] =
  (cachedSettings.cache.frames[0]!.positions[0] ?? 0) - 1;

const optimised = optimizeCache(cachedSettings);
check(
  "cache optimiser drops frames",
  optimised.after < optimised.before,
  `${optimised.before} → ${optimised.after}`,
);
check("cache optimiser keeps valid checksums", optimised.checksumOk);
check("cache optimiser preserves keyframes", optimised.frames[0]?.frame === 1);

const multires = simulateMultiResolution(project, settings);
check("multi-resolution compares levels", multires.levels.length === 4 && multires.maxError >= 0);

check("checksum is deterministic", checksumOf([1, 2, 3]) === checksumOf([1, 2, 3]));

const stableProject = clone();
const stableSettings = physOf(stableProject as never);
captureCache({ frames: bodies.frames, peakEnergy: bodies.peakEnergy }, stableSettings);
runPhys5("S923", stableProject)?.apply?.(stableProject as never);
const refreshed = physOf(stableProject as never);
refreshed.shapes = objectsOf(stableProject).slice(0, 2).map((object) => newShape(object.name));
const stability = inspectStability(stableProject, refreshed);
check(
  "stability reports finite values",
  stability.nanCount === 0 && stability.finite,
  stability.issues.join("; "),
);
check(
  "stability catches a bad timestep",
  inspectStability(stableProject, { ...refreshed, bodies: { ...refreshed.bodies, timestep: 0.5 } })
    .issues.length > 0,
);

const quality = inspectPhysicsQuality(stableProject, physOf(stableProject as never));
check("quality inspector is ready on a complete setup", quality.ready, quality.issues.join("; "));
const empty = createAnimProject("Empty", 24);
const emptyReport = inspectPhysicsQuality(empty, defaultPhysSettings());
check(
  "quality inspector reports an empty project",
  !emptyReport.ready && emptyReport.issues.length >= 3,
);

// ---- persistence ---------------------------------------------------------
saveAnimProject(stableProject);
const reopened = getAnimProject(stableProject.meta.id);
check("cache survives save/reload", physOf(reopened as never).cache.frames.length > 0);

const persisted = clone();
runPhys5("S876", persisted)?.apply?.(persisted as never);
const clothMesh = objectsOf(persisted).find((object) => object.name === "Cloth");
check("S876 apply writes the cloth mesh", Boolean(clothMesh && clothMesh.positions.length > 0));
saveAnimProject(persisted);
const persistedReload = getAnimProject(persisted.meta.id);
check(
  "cloth mesh survives save/reload",
  objectsOf(persistedReload as never).some((object) => object.name === "Cloth"),
);

// ---- empty-project honesty ----------------------------------------------
const emptyProject = createAnimProject("No assets", 24);
const emptyResults = PHYS5_IDS.map((id) => runPhys5(id, emptyProject as never));
check(
  "every id answers on an empty project",
  emptyResults.every((result) => result && result.summary.length > 15),
);
const characterIds = ["S908"];
check(
  "character features ask for a rig",
  characterIds.every((id) =>
    /character|rig/i.test(runPhys5(id, emptyProject as never)?.summary ?? ""),
  ),
);
check(
  "object features ask for geometry",
  ["S919", "S921", "S924"].every((id) =>
    /3D objects|no 3D object/i.test(runPhys5(id, emptyProject as never)?.summary ?? ""),
  ),
);

check(
  "every runner reports finite numbers",
  results.every((result) => !/NaN|Infinity/.test(result.summary)),
);

writeFileSync(
  "artifacts/vz-batch4-stage7-report.json",
  JSON.stringify(
    {
      stage: "S901–S925",
      generatedAt: new Date().toISOString(),
      checks: { passed, failed: failures.length, failures },
      features: results,
      totals: {
        ready: Object.values(PHYS5_STATUS).filter((status) => status === "done").length,
        partial: Object.values(PHYS5_STATUS).filter((status) => status === "partial").length,
      },
      measurements: {
        constraintResidual: [constraints.residualBefore, constraints.residualAfter],
        collisions: bodies.collisions,
        jointRange: [joint.minAngle, joint.maxAngle],
        inverseTorque: inverse.totalTorque,
        weightLoad: weight ? [weight.leftLoad, weight.rightLoad] : null,
        ropeSag: rope.sag,
        springSettle: spring.settleTime,
        tensionArea: [tension.areaBefore, tension.areaAfter],
        multiresError: multires.maxError,
      },
    },
    null,
    2,
  ),
);

console.log(`passed ${passed}, failed ${failures.length}`);
if (failures.length) {
  console.log("\nfailures:");
  for (const failure of failures) console.log(` - ${failure}`);
} else {
  console.log("all batch-4 stage-7 physics checks passed");
}
