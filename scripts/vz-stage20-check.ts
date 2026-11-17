/**
 * S976–S1000 — Stage 20 harness.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-stage20-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzsim20.mjs && node /tmp/vzsim20.mjs
 */
import { writeFileSync } from "node:fs";

const memory = new Map<string, string>();
const win = {
  localStorage: {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => void memory.set(k, v),
    removeItem: (k: string) => void memory.delete(k),
  },
};
(globalThis as unknown as { window: unknown }).window = win;
(globalThis as unknown as { localStorage: unknown }).localStorage = win.localStorage;
if (typeof globalThis.performance === "undefined") {
  (globalThis as unknown as { performance: { now: () => number } }).performance = {
    now: () => Date.now(),
  };
}

const { SIM20_ROWS, SIM20_STATUS } = await import("../src/lib/vz-sim/catalogue20");
const { runSim20Id } = await import("../src/lib/vz-sim/stage20");
const { sim20Of } = await import("../src/lib/vz-sim/settings20");
const {
  buildStudioPlan,
  executeStudioPlan,
  orderStudioSystems,
  runMasterSimulation,
  studioChecks,
} = await import("../src/lib/vz-sim/extra20");
const { physOf } = await import("../src/lib/vz-phys/settings");
const { runAnyFeature } = await import("../src/lib/vz-all");
const { createAnimProject, saveAnimProject, getAnimProject } =
  await import("../src/lib/animation-studio/store");
const { boxMesh, uvSphereMesh, newObject, emptyModel3DScene } =
  await import("../src/lib/animation-studio/model3d");
const { defaultRigState, defaultFace } = await import("../src/lib/animation-studio/types");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const AUTHORITATIVE: Array<[string, string]> = [
  ["S976", "Fire Smoke Velocity Vector Tool"],
  ["S977", "Crowd Agent Navigation Mesh Builder"],
  ["S978", "Debris Particle Bounce Factor Tool"],
  ["S979", "Audio-Reactive Material Shader Driver"],
  ["S980", "Simulation Cache Bake Benchmark"],
  ["S981", "Cloth Rest Shape Configuration"],
  ["S982", "Ocean Wave Spectrum Generator"],
  ["S983", "Blast Wave Pressure Velocity Tool"],
  ["S984", "Crowd Agent Formation Controller"],
  ["S985", "Fracture Pattern Voronoi Builder"],
  ["S986", "Audio-Reactive Post-VFX Driver"],
  ["S987", "Simulation Cache Disk Manager"],
  ["S988", "Physics Mass & Density Adjuster"],
  ["S989", "Wind Turbulence Frequency Slider"],
  ["S990", "GPU Real-Time Cloth & Fur Simulator"],
  ["S991", "Volumetric Eulerian Fluid Engine"],
  ["S992", "Dynamic Smoke & Fire Physics Mesh"],
  ["S993", "Swarm Crowd Behavior Engine"],
  ["S994", "Procedural Debris & Fracture Simulator"],
  ["S995", "Real-Time Audio-Reactive Animation Engine"],
  ["S996", "Simulation Cache Bake & Rebuild Core"],
  ["S997", "Physics-to-Kinematic Blend Matrix"],
  ["S998", "Procedural Anime Rain & Wind Generator"],
  ["S999", "Master Simulation Studio Engine"],
  ["S1000", "Autonomous Singularity VZ Animation Studio Master Engine"],
];

const EVIDENCE: Record<string, RegExp> = {
  S976: /smoke & fire velocity/i,
  S977: /navigation mesh/i,
  S978: /debris bounce/i,
  S979: /audio materials/i,
  S980: /cache benchmark/i,
  S981: /cloth rest shape/i,
  S982: /wave spectrum/i,
  S983: /blast pressure/i,
  S984: /crowd formation/i,
  S985: /fracture patterns/i,
  S986: /audio post-vfx/i,
  S987: /cache storage/i,
  S988: /mass & density/i,
  S989: /wind turbulence/i,
  S990: /cloth & fur/i,
  S991: /fluid engine/i,
  S992: /smoke & fire mesh/i,
  S993: /crowd behaviour/i,
  S994: /fracture simulator/i,
  S995: /audio animation/i,
  S996: /cache rebuild/i,
  S997: /pose blending/i,
  S998: /anime weather/i,
  S999: /simulation hub/i,
  S1000: /studio control center/i,
};

const audioData = (): string => {
  const samples = 2205;
  const pcm = new Uint8Array(samples);
  for (let i = 0; i < samples; i++)
    pcm[i] = 128 + Math.round(65 * Math.sin((i / 44100) * Math.PI * 2 * 220));
  const header = new Uint8Array(44);
  const view = new DataView(header.buffer);
  const tag = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) header[offset + i] = text.charCodeAt(i);
  };
  tag(0, "RIFF");
  view.setUint32(4, 36 + pcm.length, true);
  tag(8, "WAVE");
  tag(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 44100, true);
  view.setUint32(28, 44100, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 16, true);
  tag(36, "data");
  view.setUint32(40, pcm.length, true);
  const bytes = new Uint8Array(header.length + pcm.length);
  bytes.set(header, 0);
  bytes.set(pcm, header.length);
  return Buffer.from(bytes).toString("base64");
};

const cacheFrames = () =>
  [0, 1, 2, 3, 4, 5].map((index) => {
    const positions = [0, 2 - index * 0.1, 0, 0.5, 1.8 - index * 0.1, 0.2];
    let hash = 2166136261;
    for (const value of positions) {
      hash ^= Math.round(value * 1000) & 0xffff;
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return { frame: index + 1, positions, checksum: hash >>> 0, energy: 4 - index * 0.4 };
  });

const build = (empty = false) => {
  const project = createAnimProject(empty ? "Stage 20 empty" : "Stage 20 fixture", 24);
  if (!empty) {
    const scene = emptyModel3DScene();
    const cube = newObject("Cube", boxMesh(1.2));
    cube.position = { x: 0, y: 1.6, z: 0 };
    const ball = newObject("Ball", uvSphereMesh(0.45, 12, 8));
    ball.position = { x: 0.9, y: 1, z: 0.3 };
    scene.objects.push(cube, ball);
    (project as unknown as { models3d: unknown }).models3d = scene;

    const rig = defaultRigState();
    rig.face = defaultFace();
    rig.bones = [
      { id: "hips", name: "Hips", parentId: null, x: 0, y: 9, rotation: 0, length: 1.4 },
      { id: "spine", name: "Spine", parentId: "hips", x: 0, y: 0, rotation: 0, length: 1.6 },
      { id: "arm_l", name: "Arm.L", parentId: "spine", x: -0.3, y: 0, rotation: 120, length: 3 },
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
    (project.assets as unknown as Array<unknown>).push({
      id: "audio_a",
      kind: "audio",
      name: "tone.wav",
      data: `data:audio/wav;base64,${audioData()}`,
      duration: 0.05,
      tags: [],
      createdAt: Date.now(),
    });
  }
  const phys = physOf(project as never);
  phys.cache.frames = cacheFrames();
  phys.cache.capturedAt = Date.now();
  phys.frame = 2;
  sim20Of(project as never);
  return project;
};

const project = build();
const empty = build(true);

// 1. catalogue -------------------------------------------------------------
check("25 rows", SIM20_ROWS.length === 25, String(SIM20_ROWS.length));
check("unique ids", new Set(SIM20_ROWS.map((row) => row.id)).size === 25);
check(
  "originals are verbatim",
  AUTHORITATIVE.every(
    ([id, original]) => SIM20_ROWS.find((row) => row.id === id)?.original === original,
  ),
  AUTHORITATIVE.filter(
    ([id, original]) => SIM20_ROWS.find((row) => row.id === id)?.original !== original,
  )
    .map(([id]) => id)
    .join(","),
);
check(
  "professional and easy names populated",
  SIM20_ROWS.every((row) => row.professional.length > 4 && row.easy.length > 1),
);
check(
  "GPU/volumetric/singularity rows are honest",
  SIM20_ROWS.filter((row) => /GPU|Volumetric|Singularity/.test(row.original)).every(
    (row) => row.status === "partial",
  ),
);
check(
  "no planned rows",
  SIM20_ROWS.every((row) => row.status !== "planned"),
);
check(
  "status map matches rows",
  SIM20_ROWS.every((row) => SIM20_STATUS[row.id] === row.status),
);

// 2. rich fixture ----------------------------------------------------------
const results: Array<{ id: string; status: string; summary: string }> = [];
for (const [id, original] of AUTHORITATIVE) {
  const result = runSim20Id(id, project);
  const summary = result?.summary ?? "";
  check(`${id} answers`, summary.length > 20, summary.slice(0, 60));
  check(
    `${id} runs its advertised operation`,
    EVIDENCE[id]?.test(summary) ?? false,
    summary.slice(0, 80),
  );
  check(`${id} reports a measurement`, /\d/.test(summary), original);
  if (result) results.push({ id, status: SIM20_STATUS[id] ?? "partial", summary });
  const dispatch = await runAnyFeature(id, project, {});
  check(`${id} dispatches individually`, dispatch.ok, dispatch.message.slice(0, 70));
}

// 3. exact operation details ----------------------------------------------
const nav = runSim20Id("S977", project)!;
check("nav mesh uses object footprints", /blocked by 2 objects/.test(nav.summary), nav.summary);
check(
  "benchmark is repeatable",
  /checksums stable/.test(runSim20Id("S980", project)?.summary ?? ""),
);
const benchSummary = runSim20Id("S980", project)?.summary ?? "";
const benchBest = Number(/best ([\d.]+) ms/.exec(benchSummary)?.[1] ?? 0);
check("benchmark timings are positive", benchBest > 0, benchSummary);
check(
  "wave spectrum reports bands",
  /dominant band [1-8]/.test(runSim20Id("S982", project)?.summary ?? ""),
);
check(
  "formation reports error",
  /placement error/.test(runSim20Id("S984", project)?.summary ?? ""),
);
check("pose blend reports residual", /residual/.test(runSim20Id("S997", project)?.summary ?? ""));

// 4. determinism -----------------------------------------------------------
check(
  "audio animation is deterministic",
  runSim20Id("S995", project)?.summary === runSim20Id("S995", project)?.summary,
);
check(
  "voronoi pattern is deterministic",
  runSim20Id("S985", project)?.summary === runSim20Id("S985", project)?.summary,
);

// 5. empty project prerequisites ------------------------------------------
const emptyResults = AUTHORITATIVE.map(([id]) => runSim20Id(id, empty as never));
check(
  "all 25 answer on an empty project",
  emptyResults.every((result) => Boolean(result?.summary)),
);
check(
  "audio tools ask for a WAV asset",
  ["S979", "S986", "S995"].every((id) =>
    /audio asset/i.test(runSim20Id(id, empty as never)?.summary ?? ""),
  ),
);
check(
  "geometry tools ask for objects",
  ["S978", "S985", "S988", "S994"].every((id) =>
    /object/i.test(runSim20Id(id, empty as never)?.summary ?? ""),
  ),
);
check(
  "pose blending asks for a rig",
  /character|rig/i.test(runSim20Id("S997", empty as never)?.summary ?? ""),
);

// 6. invalid inputs --------------------------------------------------------
const broken = build();
const sim = sim20Of(broken as never);
sim.cache.benchmarkFrames = Number.NaN;
sim.ocean.bands = -4;
sim.crowd.spacing = Number.POSITIVE_INFINITY;
sim.wind.turbulenceHz = -2;
sim.fracture.seeds = 999;
sim.physics.density = -8;
sim.smoke.buoyancy = Number.NaN;
check("invalid values do not throw", Boolean(runSim20Id("S980", broken)?.summary));
check(
  "invalid bands are clamped",
  /dominant band [1-8]/.test(runSim20Id("S982", broken)?.summary ?? ""),
);
check(
  "invalid spacing is clamped",
  /placement error/.test(runSim20Id("S984", broken)?.summary ?? ""),
);
check("invalid density is clamped", /kg\/u³/.test(runSim20Id("S988", broken)?.summary ?? ""));

// 7. apply, persistence & cache integrity ---------------------------------
const applied = build();
runSim20Id("S977", applied)?.apply?.(applied as never);
runSim20Id("S985", applied)?.apply?.(applied as never);
runSim20Id("S979", applied)?.apply?.(applied as never);
runSim20Id("S992", applied)?.apply?.(applied as never);
const scene = (applied as unknown as { models3d: { objects: Array<{ name: string }> } }).models3d;
check(
  "navigation mesh written",
  scene.objects.some((object) => object.name === "NavMesh"),
);
check(
  "voronoi seeds written",
  scene.objects.some((object) => object.name === "Voronoi Seeds"),
);
check(
  "smoke mesh written",
  scene.objects.some((object) => object.name === "Smoke Mesh"),
);
saveAnimProject(applied);
const reloaded = getAnimProject(applied.meta.id)!;
check(
  "written meshes survive reload",
  (reloaded as unknown as { models3d: { objects: Array<{ name: string }> } }).models3d.objects.some(
    (object) => object.name === "NavMesh",
  ),
);
check(
  "Stage 20 settings survive reload",
  sim20Of(reloaded as never).fracture.seeds === sim20Of(applied as never).fracture.seeds,
);

const trimProject = build();
sim20Of(trimProject as never).cache.storageCap = 3;
const removed = physOf(trimProject as never).cache.frames.length;
runSim20Id("S987", trimProject)?.apply?.(trimProject as never);
const afterTrim = physOf(trimProject as never).cache.frames.length;
check("storage trim respects the cap", afterTrim === 3, `${removed} → ${afterTrim}`);
check(
  "storage trim keeps project data",
  trimProject.scenes.length > 0 && trimProject.characters.length > 0,
);
const trimLoad = await runSim19("S964", trimProject);
check(
  "cache checksums stay valid after trim",
  /3\/3 frames validate/.test(trimLoad?.summary ?? ""),
  trimLoad?.summary,
);

const rebuild = build();
runSim20Id("S996", rebuild)?.apply?.(rebuild as never);
check("cache rebuild writes frames", physOf(rebuild as never).cache.frames.length > 0);
const rebuildLoad = await runSim19("S964", rebuild);
check(
  "rebuilt cache validates",
  /([1-9][0-9]*)\/\1 frames validate/.test(rebuildLoad?.summary ?? ""),
  rebuildLoad?.summary,
);

async function runSim19(id: string, target: AnimProject) {
  const { runSim19Id } = await import("../src/lib/vz-sim/stage19");
  return runSim19Id(id, target);
}
type AnimProject = ReturnType<typeof createAnimProject>;

// 8. master engine ordering ------------------------------------------------
const order = orderStudioSystems().map((system) => system.id);
check("fluid precedes smoke", order.indexOf("fluid") < order.indexOf("smoke"));
check("fluid precedes weather", order.indexOf("fluid") < order.indexOf("weather"));
check("fracture precedes physics", order.indexOf("fracture") < order.indexOf("physics"));
check("physics precedes cache", order.indexOf("physics") < order.indexOf("cache"));
check("audio precedes audio post", order.indexOf("audio") < order.indexOf("audioPost"));
check("audio precedes rig", order.indexOf("audio") < order.indexOf("rig"));

const master = runMasterSimulation(project);
check(
  "master runs every ordered system",
  master.ok === master.steps.length && master.steps.length === order.length,
  `${master.ok}/${master.steps.length}`,
);
check("master reports timings", master.steps.every((step) => step.ms >= 0) && master.totalMs >= 0);
check(
  "master reports no errors on the fixture",
  master.errors.length === 0,
  master.errors.join("; "),
);
check(
  "master reads the cache",
  master.cacheFrames === physOf(project as never).cache.frames.length,
);

const partially = runMasterSimulation(project, { only: ["smoke"] });
check(
  "dependency filtering still runs prerequisites in order",
  partially.ordered.indexOf("fluid") < partially.ordered.indexOf("smoke"),
);

// 9. workflow validation, cancellation and failure handling ---------------
const checks = studioChecks(project);
check(
  "prerequisites report ready",
  checks.every((check) => check.ok),
  checks.map((c) => `${c.id}:${c.ok}`).join(","),
);
const emptyChecks = studioChecks(empty);
check(
  "empty project reports missing prerequisites",
  emptyChecks.some((check) => !check.ok),
);
const plan = buildStudioPlan(project);
check(
  "plan is ordered",
  plan.every((step, index) => step.order === index + 1),
);
check(
  "plan is fully permitted on the fixture",
  plan.every((step) => step.permitted),
);
const emptyPlan = buildStudioPlan(empty);
check(
  "empty plan marks geometry steps blocked",
  emptyPlan.some((step) => !step.permitted),
);

const workflow = executeStudioPlan(project);
check(
  "workflow executes permitted steps",
  workflow.executed === plan.length && workflow.skipped === 0,
  `${workflow.executed}/${plan.length}`,
);
check("workflow reports no failures", workflow.errors.length === 0, workflow.errors.join("; "));

const cancelled = executeStudioPlan(project, { cancelAfter: 3 });
check(
  "workflow supports cancellation",
  cancelled.cancelled && cancelled.executed === 3,
  `${cancelled.executed}`,
);
const limited = executeStudioPlan(project, { maxSteps: 4 });
check(
  "workflow honours the step limit",
  limited.executed <= 4 && limited.plan.length === plan.length,
);

const failing = build();
(failing as unknown as { models3d?: unknown }).models3d = undefined;
const failingPlan = buildStudioPlan(failing);
check(
  "blocked workflow records reasons",
  failingPlan.some((step) => !step.permitted && Boolean(step.reason)),
);
const failingRun = executeStudioPlan(failing);
check(
  "blocked workflow skips instead of crashing",
  failingRun.skipped > 0 && failingRun.errors.length > 0,
);

// 10. orchestration never writes project data on its own ------------------
sim20Of(project as never).fracture.seeds = 5;
const snapshot = (target: AnimProject) =>
  JSON.stringify({
    scenes: target.scenes,
    characters: target.characters,
    assets: target.assets,
    models3d: (target as unknown as { models3d?: unknown }).models3d,
    cacheFrames: physOf(target as never).cache.frames,
    seedSetting: sim20Of(target as never).fracture.seeds,
    updatedAt: target.meta.updatedAt,
  });
const before = snapshot(project);
runSim20Id("S999", project);
runSim20Id("S1000", project);
runMasterSimulation(project);
executeStudioPlan(project, { maxSteps: 3 });
check("orchestrators do not overwrite project data", snapshot(project) === before);

// 11. totals ---------------------------------------------------------------
const ready = SIM20_ROWS.filter((row) => row.status === "done").length;
const partial = SIM20_ROWS.filter((row) => row.status === "partial").length;
check("status totals add up to 25", ready + partial === 25, `${ready}+${partial}`);

writeFileSync(
  "artifacts/vz-stage20-report.json",
  JSON.stringify(
    {
      stage: "S976–S1000",
      generatedAt: new Date().toISOString(),
      checks: { passed, failed: failures.length, failures },
      totals: { ready, partial, planned: 0, serviceDependent: 0, blocked: 0 },
      systems: SIM20_ROWS.map((row) => ({
        id: row.id,
        original: row.original,
        professional: row.professional,
        easy: row.easy,
        status: row.status,
        summary: results.find((entry) => entry.id === row.id)?.summary ?? "",
        note: row.note,
      })),
      master: {
        ordered: master.ordered,
        steps: master.steps.map((step) => ({
          id: step.id,
          feature: step.feature,
          ok: step.ok,
          ms: step.ms,
        })),
        totalMs: master.totalMs,
      },
      workflow: { plan: plan.length, executed: workflow.executed, skipped: workflow.skipped },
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
  console.log("Stage 20 checks passed");
}
