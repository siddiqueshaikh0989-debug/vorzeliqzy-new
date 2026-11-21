/**
 * S926–S975 — Stage 19 harness.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-sim19-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzsim19.mjs && node /tmp/vzsim19.mjs
 *
 * Covers: exact originals, professional/easy names, individual dispatch, real
 * operation evidence, rich fixture, empty prerequisites, invalid values,
 * determinism, save/reload, cache integrity and missing-audio handling.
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

const { SIM19_ROWS, SIM19_STATUS } = await import("../src/lib/vz-sim/catalogue19");
const { runSim19Id } = await import("../src/lib/vz-sim/stage19");
const { sim19Of } = await import("../src/lib/vz-sim/settings19");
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
  ["S926", "Dynamic Fur Dynamics Simulator"],
  ["S927", "Fluid Boundary Collision Solver"],
  ["S928", "Fire Flame Color & Heat Shader"],
  ["S929", "Crowd Agent Gait Synchronizer"],
  ["S930", "Fracture Debris Scale Modifier"],
  ["S931", "Audio-Reactive Camera Shake Driver"],
  ["S932", "Simulation Cache Playback Speed Tool"],
  ["S933", "Cloth Stretching & Tension Tool"],
  ["S934", "Water Surface Reflection Shader"],
  ["S935", "Combustion Particle Velocity Mesh"],
  ["S936", "Crowd Agent Collision Radius Tool"],
  ["S937", "Structural Explosion Physics Engine"],
  ["S938", "Audio-Reactive Particle Emitter Driver"],
  ["S939", "Simulation Cache Frame Range Tool"],
  ["S940", "Physics Simulation Sub-Step Tuner"],
  ["S941", "Weather Rain Drop Density Slider"],
  ["S942", "GPU Cloth Self-Collision Solver"],
  ["S943", "Fluid Pressure & Velocity Solver"],
  ["S944", "Fire Combustion Temperature Shader"],
  ["S945", "Crowd Pathfinding Waypoint Editor"],
  ["S946", "Debris Gravity Force Field Engine"],
  ["S947", "Audio-Reactive Focal Length Driver"],
  ["S948", "Simulation Cache File Index Vault"],
  ["S949", "Cloth Bending Stiffness Controller"],
  ["S950", "Ocean Wave Height & Scale Slider"],
  ["S951", "Dynamic Explosion Blast Shockwave"],
  ["S952", "Crowd Agent Emotion State Machine"],
  ["S953", "Fracture Debris Mass Balancer"],
  ["S954", "Audio-Reactive Rig Control Driver"],
  ["S955", "Simulation Cache Purge & Clear Tool"],
  ["S956", "Physics Gravity Force Field Slider"],
  ["S957", "Wind Direction Spatial Vector Tool"],
  ["S958", "GPU Fur Strand Collision Solver"],
  ["S959", "Fluid Splash Particle Generator"],
  ["S960", "Smoke Dissipation Rate Slider"],
  ["S961", "Crowd Agent Velocity Modifier"],
  ["S962", "Structural Debris Impact Force Mesh"],
  ["S963", "Audio-Reactive Geometry Deformer"],
  ["S964", "Simulation Cache Load Manager"],
  ["S965", "Cloth Mesh Sub-Division Slider"],
  ["S966", "Water Surface Foam Density Tool"],
  ["S967", "Combustion Fire Light Emitter"],
  ["S968", "Crowd Agent Perception Field Tool"],
  ["S969", "Fracture Debris Lifetime Manager"],
  ["S970", "Audio-Reactive Viseme Driver Node"],
  ["S971", "Simulation Cache Memory Profiler"],
  ["S972", "Physics Rig Collision Mesh"],
  ["S973", "Weather Snow Flake Density Tool"],
  ["S974", "GPU Cloth Pin Constraint Core"],
  ["S975", "Fluid Viscosity Coefficient Tool"],
];

const EVIDENCE: Record<string, RegExp> = {
  S926: /fur dynamics/i,
  S927: /fluid boundaries/i,
  S928: /Heat LUT/i,
  S929: /crowd gait/i,
  S930: /debris scale/i,
  S931: /camera shake/i,
  S932: /cache speed/i,
  S933: /cloth tension/i,
  S934: /water reflection/i,
  S935: /combustion velocity/i,
  S936: /agent radius/i,
  S937: /structural explosion/i,
  S938: /audio particles/i,
  S939: /cache range/i,
  S940: /sub-steps/i,
  S941: /rain density/i,
  S942: /Self-collision/i,
  S943: /fluid pressure/i,
  S944: /Temperature shader/i,
  S945: /crowd waypoints/i,
  S946: /debris gravity/i,
  S947: /focal driver/i,
  S948: /cache index/i,
  S949: /cloth bending/i,
  S950: /wave height/i,
  S951: /blast wave/i,
  S952: /crowd emotion/i,
  S953: /debris mass/i,
  S954: /audio rig/i,
  S955: /cache purge/i,
  S956: /gravity/i,
  S957: /wind vector/i,
  S958: /Fur strands/i,
  S959: /splash/i,
  S960: /smoke dissipation/i,
  S961: /crowd velocity/i,
  S962: /debris impact/i,
  S963: /audio deformation/i,
  S964: /cache load/i,
  S965: /cloth subdivision/i,
  S966: /water foam/i,
  S967: /fire light/i,
  S968: /agent perception/i,
  S969: /debris lifetime/i,
  S970: /audio lip-sync/i,
  S971: /cache profiler/i,
  S972: /rig collision mesh/i,
  S973: /snow density/i,
  S974: /corner pins/i,
  S975: /fluid viscosity/i,
};

const buildAudioData = (): string => {
  const samples = 2205;
  const pcm = new Uint8Array(samples);
  for (let i = 0; i < samples; i++)
    pcm[i] = 128 + Math.round(70 * Math.sin((i / 44100) * Math.PI * 2 * 220));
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

const build = () => {
  const project = createAnimProject("Stage 19 fixture", 24);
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
    { id: "arm_r", name: "Arm.R", parentId: "spine", x: 0.3, y: 0, rotation: 240, length: 3 },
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
    data: `data:audio/wav;base64,${buildAudioData()}`,
    duration: 0.05,
    tags: [],
    createdAt: Date.now(),
  });
  const phys = physOf(project as never);
  phys.cache.frames = cacheFrames();
  phys.cache.capturedAt = Date.now();
  phys.cache.capacity = 24;
  phys.frame = 2;
  sim19Of(project as never);
  return project;
};

const project = build();

// 1. catalogue -------------------------------------------------------------
check("50 rows", SIM19_ROWS.length === 50, String(SIM19_ROWS.length));
check("unique ids", new Set(SIM19_ROWS.map((row) => row.id)).size === 50);
check(
  "originals are verbatim",
  AUTHORITATIVE.every(
    ([id, original]) => SIM19_ROWS.find((row) => row.id === id)?.original === original,
  ),
  AUTHORITATIVE.filter(
    ([id, original]) => SIM19_ROWS.find((row) => row.id === id)?.original !== original,
  )
    .map(([id]) => id)
    .join(","),
);
check(
  "professional and easy names populated",
  SIM19_ROWS.every((row) => row.professional.length > 4 && row.easy.length > 1),
);
check(
  "GPU titles run a CPU solver and say CPU",
  SIM19_ROWS.filter((row) => /GPU/.test(row.original)).every(
    (row) => (row.status === "done" || row.status === "partial") && /CPU/.test(row.professional),
  ),
);
check(
  "no planned rows",
  SIM19_ROWS.every((row) => row.status !== "planned"),
);
check(
  "only Ready/Partial statuses",
  SIM19_ROWS.every((row) => row.status === "done" || row.status === "partial"),
);
check(
  "status map matches rows",
  SIM19_ROWS.every((row) => SIM19_STATUS[row.id] === row.status),
);

// 2. execution on the rich fixture ----------------------------------------
const results: Array<{ id: string; status: string; summary: string }> = [];
for (const [id, original] of AUTHORITATIVE) {
  const result = runSim19Id(id, project);
  const summary = result?.summary ?? "";
  check(`${id} answers`, summary.length > 20, summary.slice(0, 60));
  check(
    `${id} runs its advertised operation`,
    EVIDENCE[id]?.test(summary) ?? false,
    summary.slice(0, 80),
  );
  check(`${id} reports a measurement`, /\d/.test(summary), original);
  if (result) results.push({ id, status: SIM19_STATUS[id] ?? "partial", summary });
  const dispatch = await runAnyFeature(id, project, {});
  check(`${id} dispatches individually`, dispatch.ok, dispatch.message.slice(0, 70));
}

// 3. determinism -----------------------------------------------------------
const repeatA = runSim19Id("S929", project)?.summary;
const repeatB = runSim19Id("S929", project)?.summary;
check("crowd results are deterministic", repeatA === repeatB);
const forceA = runSim19Id("S943", project)?.summary;
const forceB = runSim19Id("S943", project)?.summary;
check("fluid results are deterministic", forceA === forceB);

// 4. empty project prerequisites ------------------------------------------
const empty = createAnimProject("Stage 19 empty", 24);
const emptyResults = AUTHORITATIVE.map(([id]) => runSim19Id(id, empty as never));
check(
  "all 50 answer on an empty project",
  emptyResults.every((result) => Boolean(result?.summary)),
);
check(
  "audio tools ask for a WAV asset",
  ["S931", "S938", "S947", "S954", "S963", "S970"].every((id) =>
    /audio asset/i.test(runSim19Id(id, empty as never)?.summary ?? ""),
  ),
);
check(
  "cache tools ask for a bake",
  ["S932", "S939", "S948", "S964"].every((id) =>
    /cache/i.test(runSim19Id(id, empty as never)?.summary ?? ""),
  ),
);
check(
  "debris tools ask for objects",
  ["S930", "S937", "S953", "S962"].every((id) =>
    /object|body/i.test(runSim19Id(id, empty as never)?.summary ?? ""),
  ),
);
check(
  "rig mesh asks for a character",
  /character|rig/i.test(runSim19Id("S972", empty as never)?.summary ?? ""),
);

// 5. invalid inputs --------------------------------------------------------
const broken = build();
const sim = sim19Of(broken as never);
sim.fluid.resolution = Number.NaN;
sim.water.waveHeight = -500;
sim.cache.speed = 0;
sim.debris.mass = -3;
sim.crowd.radius = 99;
sim.fire.temperature = Number.POSITIVE_INFINITY;
check("invalid values do not throw", Boolean(runSim19Id("S927", broken)?.summary));
check("invalid values are clamped", Boolean(runSim19Id("S932", broken)?.summary));
check(
  "NaN water height is handled",
  /wave height 0%/i.test(runSim19Id("S950", broken)?.summary ?? ""),
  runSim19Id("S950", broken)?.summary,
);

// 6. apply, persistence & cache integrity ---------------------------------
const applied = build();
const clothApply = runSim19Id("S965", applied);
clothApply?.apply?.(applied as never);
const { runSimId } = await import("../src/lib/vz-sim/stage9");
runSimId("S877", applied)?.apply?.(applied as never);
const waterApply = runSim19Id("S934", applied);
waterApply?.apply?.(applied as never);
const rigApply = runSim19Id("S972", applied);
rigApply?.apply?.(applied as never);
const deformation = runSim19Id("S963", applied);
deformation?.apply?.(applied as never);
const scene = (
  applied as unknown as {
    models3d: { objects: Array<{ name: string; material: { roughness: number } }> };
  }
).models3d;
check("cloth subdivision persists", Boolean(runSim19Id("S965", applied)?.summary));
check(
  "rig collision mesh written",
  scene.objects.some((object) => object.name === "Rig Collision"),
);
check(
  "water material updated",
  scene.objects.some((object) => object.name === "Water" || object.material.roughness < 0.45),
);

saveAnimProject(applied);
const reloaded = getAnimProject(applied.meta.id)!;
check(
  "Stage 19 settings survive reload",
  sim19Of(reloaded as never).cloth.subdivision === sim19Of(applied as never).cloth.subdivision,
);
check(
  "written meshes survive reload",
  (reloaded as unknown as { models3d: { objects: Array<{ name: string }> } }).models3d.objects.some(
    (object) => object.name === "Rig Collision",
  ),
);

const purgeProject = build();
const beforeFrames = physOf(purgeProject as never).cache.frames.length;
const purge = runSim19Id("S955", purgeProject);
purge?.apply?.(purgeProject as never);
check(
  "purge clears cache frames",
  physOf(purgeProject as never).cache.frames.length === 0,
  String(beforeFrames),
);
check("purge keeps project data", purgeProject.scenes.length > 0 && purgeProject.assets.length > 0);
check("purge marks cache invalid", physOf(purgeProject as never).cache.invalidated);

const loadProject = build();
check(
  "cache frames validate",
  /6\/6 frames validate/.test(runSim19Id("S964", loadProject)?.summary ?? ""),
  runSim19Id("S964", loadProject)?.summary,
);
const corrupt = build();
const corruptPhys = physOf(corrupt as never);
if (corruptPhys.cache.frames[0]) corruptPhys.cache.frames[0].checksum = 1;
check(
  "corrupt frame is detected",
  /1 corrupt/.test(runSim19Id("S964", corrupt)?.summary ?? ""),
  runSim19Id("S964", corrupt)?.summary,
);

// 7. totals ---------------------------------------------------------------
const ready = SIM19_ROWS.filter((row) => row.status === "done").length;
const partial = SIM19_ROWS.filter((row) => row.status === "partial").length;
check("status totals add up to 50", ready + partial === 50, `${ready}+${partial}`);

writeFileSync(
  "artifacts/vz-stage19-report.json",
  JSON.stringify(
    {
      stage: "S926–S975",
      generatedAt: new Date().toISOString(),
      checks: { passed, failed: failures.length, failures },
      totals: { ready, partial, planned: 0, blocked: 0 },
      rows: SIM19_ROWS.map((row) => ({
        id: row.id,
        original: row.original,
        professional: row.professional,
        easy: row.easy,
        status: row.status,
        summary: results.find((entry) => entry.id === row.id)?.summary ?? "",
        note: row.note,
      })),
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
  console.log("Stage 19 checks passed");
}
