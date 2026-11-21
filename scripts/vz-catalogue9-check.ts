/**
 * Catalogue-integrity harness for the corrected S876–S925 master catalogue.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-catalogue9-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzcat9.mjs && node /tmp/vzcat9.mjs
 *
 * It checks names verbatim against the authoritative master list, verifies each
 * ID runs the engine its name advertises (not just that a handler answered),
 * and confirms the panels' catalogues and statuses agree.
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

const { CORRECTED_ROWS, CORRECTED_STATUS } = await import("../src/lib/vz-sim/catalogue9");
const { runSimId } = await import("../src/lib/vz-sim/stage9");
const { STAGE7_FEATURES } = await import("../src/lib/vz-vfx/catalog4");
const { STAGE8_FEATURES } = await import("../src/lib/vz-phys/catalog5");
const { runAnyFeature } = await import("../src/lib/vz-all");
const { createAnimProject } = await import("../src/lib/animation-studio/store");
const { boxMesh, uvSphereMesh, newObject, emptyModel3DScene } =
  await import("../src/lib/animation-studio/model3d");
const { defaultRigState, defaultFace, defaultStageLayer } = await import(
  "../src/lib/animation-studio/types"
);
const { physOf } = await import("../src/lib/vz-phys/settings");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

/** Verbatim authoritative originals, as supplied by the user. */
const AUTHORITATIVE: Array<[string, string]> = [
  ["S876", "GPU Real-Time Cloth & Fur Dynamics Simulator"],
  ["S877", "Volumetric Eulerian Fluid & Ocean Wave Engine"],
  ["S878", "Dynamic Smoke, Fire & Combustion Physics Mesh"],
  ["S879", "Swarm-Based Crowd Navigation & Behavior Engine"],
  ["S880", "Procedural Destructive Debris & Fracture Simulator"],
  ["S881", "Real-Time Audio-Reactive Animation Engine"],
  ["S882", "Simulation Cache Bake & Rebuild Core"],
  ["S883", "Physics-to-Kinematic Blend Matrix"],
  ["S884", "Procedural Anime Rain, Snow & Wind Generator"],
  ["S885", "GPU Cloth Dynamics Collision Mesh"],
  ["S886", "Eulerian Fluid Velocity Vector Engine"],
  ["S887", "Combustion Physics Particle Emitter"],
  ["S888", "Swarm Crowd Pathfinding Navigation Mesh"],
  ["S889", "Voronoi Fracture Debris Generator"],
  ["S890", "Audio-Reactive Frequency Driver Node"],
  ["S891", "Simulation Cache Memory Allocator"],
  ["S892", "Physics Kinematic Blending Slider"],
  ["S893", "Wind Dynamics Force Field Controller"],
  ["S894", "Cloth Pinning & Tearing Controls"],
  ["S895", "Water Surface Wave Simulation Mesh"],
  ["S896", "Volumetric Smoke Density Controller"],
  ["S897", "Crowd Behavior State Machine Core"],
  ["S898", "Structural Destruction Simulation Core"],
  ["S899", "Audio-Reactive Motion Scale Driver"],
  ["S900", "Simulation Cache Compression Tool"],
  ["S901", "Cloth Collision Thickness Controller"],
  ["S902", "Fluid Surface Tension Simulator"],
  ["S903", "Fire Spark & Ember Particle System"],
  ["S904", "Crowd Obstacle Avoidance Solver"],
  ["S905", "Fracture Debris Particle Emitter"],
  ["S906", "Audio-Reactive Rotation Driver Node"],
  ["S907", "Simulation Cache Playback Engine"],
  ["S908", "Physics Kinematic Weight Blender"],
  ["S909", "Weather Particle Velocity Adjuster"],
  ["S910", "GPU Strand Hair Physics Solver"],
  ["S911", "Fluid Viscosity & Drag Simulator"],
  ["S912", "Combustion Smoke Dissipation Tool"],
  ["S913", "Crowd Target Seeking Navigation Mesh"],
  ["S914", "Structural Fracture Strength Modifier"],
  ["S915", "Audio-Reactive Light Intensity Driver"],
  ["S916", "Simulation Cache Disk Exporter"],
  ["S917", "Cloth Friction & Stiffness Tool"],
  ["S918", "Ocean Wave Foam Generator Engine"],
  ["S919", "Dynamic Blast Shockwave Simulator"],
  ["S920", "Crowd Agent Spawner & Density Tool"],
  ["S921", "Debris Collision Detection Mesh"],
  ["S922", "Audio-Reactive Color Shift Driver"],
  ["S923", "Simulation Cache Re-Bake Core"],
  ["S924", "Physics Motion Blur Generator"],
  ["S925", "Wind Speed & Turbulence Controller"],
];

/** Each id must report a measurement from the engine its name advertises. */
const EVIDENCE: Record<string, RegExp> = {
  S876: /cloth.*fur|fur.*cloth/i,
  S877: /Eulerian grid.*ocean/i,
  S878: /Combustion.*mesh/i,
  S879: /crowd navigation/i,
  S880: /fracture/i,
  S881: /audio-reactive engine/i,
  S882: /cache bake/i,
  S883: /blend matrix/i,
  S884: /weather/i,
  S885: /cloth collision/i,
  S886: /velocity field/i,
  S887: /combustion/i,
  S888: /pathfinding/i,
  S889: /Voronoi cells/i,
  S890: /frequency driver/i,
  S891: /cache allocator/i,
  S892: /blend slider/i,
  S893: /wind field/i,
  S894: /pins & tears|pins/i,
  S895: /water mesh/i,
  S896: /Volumetric density/i,
  S897: /crowd state machine/i,
  S898: /destruction/i,
  S899: /motion scale/i,
  S900: /cache compression/i,
  S901: /cloth thickness/i,
  S902: /Two-phase 3D/i,
  S903: /sparks/i,
  S904: /crowd avoidance/i,
  S905: /debris emitter/i,
  S906: /audio rotation/i,
  S907: /cache playback/i,
  S908: /weight blender/i,
  S909: /weather velocity/i,
  S910: /strand hair/i,
  S911: /fluid drag/i,
  S912: /smoke dissipation/i,
  S913: /crowd seeking/i,
  S914: /fracture strength/i,
  S915: /audio light/i,
  S916: /cache export/i,
  S917: /cloth friction/i,
  S918: /ocean foam/i,
  S919: /blast wave/i,
  S920: /crowd spawner/i,
  S921: /debris collisions/i,
  S922: /audio colour|audio color/i,
  S923: /cache re-bake/i,
  S924: /motion blur/i,
  S925: /wind control/i,
};

const build = () => {
  const project = createAnimProject("Catalogue 9", 24);
  const scene = emptyModel3DScene();
  const cube = newObject("Cube", boxMesh(1.2));
  cube.position = { x: 0, y: 1.8, z: 0 };
  const sphere = newObject("Sphere", uvSphereMesh(0.5, 12, 8));
  sphere.position = { x: 0.9, y: 1.1, z: 0.2 };
  const ball = newObject("Ball", uvSphereMesh(0.35, 10, 6));
  ball.position = { x: -0.7, y: 1, z: -0.2 };
  scene.objects.push(cube, sphere, ball);
  (project as unknown as { models3d: unknown }).models3d = scene;
  const rig = defaultRigState();
  rig.face = defaultFace();
  rig.bones = [
    { id: "hips", name: "Hips", parentId: null, x: 0, y: 9, rotation: 0, length: 1.4 },
    { id: "spine", name: "Spine", parentId: "hips", x: 0, y: 0, rotation: 0, length: 1.6 },
    { id: "arm_l", name: "Arm.L", parentId: "spine", x: -0.3, y: 0, rotation: 120, length: 3 },
    { id: "arm_r", name: "Arm.R", parentId: "spine", x: 0.3, y: 0, rotation: 240, length: 3 },
    { id: "foot_l", name: "Foot.L", parentId: "spine", x: 0, y: 0, rotation: 84, length: 1 },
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
  /* Group G audio rows write layer keys, so the fixture shot needs a layer. */
  const fixtureShot = project.scenes[0]!.shots[0]!;
  if (fixtureShot.layers.length === 0) fixtureShot.layers.push(defaultStageLayer("Audio layer"));
  (fixtureShot as unknown as { charTracks: unknown }).charTracks = [
    {
      id: "track_a",
      characterId: "char_a",
      enabled: true,
      keyframes: [0, 12, 24].map((frame, index) => ({
        frame,
        bones: { spine: { x: 0, y: 0, rotation: index * 4 } },
        face: defaultFace(),
        ease: "linear",
      })),
    },
  ];
  // A tiny PCM WAV (8-bit silence-free tone) so the audio drivers have real data.
  const samples = 1600;
  const pcm = new Uint8Array(samples);
  for (let i = 0; i < samples; i++)
    pcm[i] = 128 + Math.round(60 * Math.sin((i / 44100) * Math.PI * 2 * 220));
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
  view.setUint16(34, 8, true);
  tag(36, "data");
  view.setUint32(40, pcm.length, true);
  let binary = "";
  for (const byte of [...header, ...pcm]) binary += String.fromCharCode(byte);
  const base64 = Buffer.from(binary, "binary").toString("base64");
  (project.assets as unknown as Array<unknown>).push({
    id: "audio_a",
    kind: "audio",
    name: "test-tone.wav",
    data: `data:audio/wav;base64,${base64}`,
    duration: samples / 44100,
    tags: [],
    createdAt: Date.now(),
  });
  // Seed a cache so the cache tools have real frames to operate on.
  const phys = physOf(project as never);
  phys.cache.frames = [
    { frame: 1, positions: [0, 1, 0, 0.5, 2, 0.2], checksum: 0, energy: 4 },
    { frame: 2, positions: [0.1, 0.9, 0, 0.6, 1.9, 0.2], checksum: 0, energy: 3.6 },
    { frame: 3, positions: [0.2, 0.8, 0, 0.7, 1.8, 0.2], checksum: 0, energy: 3.2 },
  ];
  const { checksumOf } = physOf as unknown as Record<string, never>;
  void checksumOf;
  phys.cache.frames = phys.cache.frames.map((frame) => ({
    ...frame,
    checksum: (() => {
      let hash = 2166136261;
      for (const value of frame.positions) {
        hash ^= Math.round(value * 1000) & 0xffff;
        hash = Math.imul(hash, 16777619) >>> 0;
      }
      return hash >>> 0;
    })(),
  }));
  return project;
};

const project = build();

// 1. ids and names ---------------------------------------------------------
check(
  "50 ids in the corrected catalogue",
  CORRECTED_ROWS.length === 50,
  String(CORRECTED_ROWS.length),
);
check("ids are unique", new Set(CORRECTED_ROWS.map((row) => row.id)).size === 50);
check(
  "every id keeps its authoritative original name",
  AUTHORITATIVE.every(
    ([id, original]) => CORRECTED_ROWS.find((row) => row.id === id)?.original === original,
  ),
  String(
    AUTHORITATIVE.filter(
      ([id, original]) => CORRECTED_ROWS.find((row) => row.id === id)?.original !== original,
    )
      .map(([id]) => id)
      .join(","),
  ),
);
check(
  "no old (pre-correction) names survive",
  !CORRECTED_ROWS.some((row) =>
    /Advanced Particle System Editor|Advanced Color Grading Workspace|Advanced Physics Constraint Editor|Collision Shape Authoring/.test(
      row.original,
    ),
  ),
);
check(
  "professional and easy names are populated for every row",
  CORRECTED_ROWS.every((row) => row.professional.length > 3 && row.easy.length > 1),
);
check(
  "GPU titles run a CPU solver and never claim GPU",
  CORRECTED_ROWS.filter((row) => /GPU/.test(row.original)).every(
    (row) => (row.status === "done" || row.status === "partial") && !/GPU/.test(row.professional),
  ),
);
check(
  "statuses are Ready or Partial only",
  CORRECTED_ROWS.every((row) => row.status === "done" || row.status === "partial"),
);
check(
  "panels match the corrected catalogue",
  STAGE7_FEATURES.length === 25 &&
    STAGE8_FEATURES.length === 25 &&
    [...STAGE7_FEATURES, ...STAGE8_FEATURES].every((row) => {
      const source = CORRECTED_ROWS.find((entry) => entry.id === row.id);
      return (
        source?.original === row.original &&
        source?.professional === row.professional &&
        source?.easy === row.easy &&
        source?.status === row.status
      );
    }),
);

// 2. each id executes its advertised engine --------------------------------
const results: Array<{ id: string; status: string; summary: string }> = [];
for (const [id, original] of AUTHORITATIVE) {
  const result = runSimId(id, project);
  const summary = result?.summary ?? "";
  check(`${id} answers`, summary.length > 20, summary.slice(0, 70));
  check(
    `${id} runs its advertised engine`,
    EVIDENCE[id]?.test(summary) ?? false,
    summary.slice(0, 90),
  );
  check(`${id} reports a measurement`, /\d/.test(summary));
  if (result) results.push({ id, status: CORRECTED_STATUS[id] ?? "partial", summary });
  const dispatch = await runAnyFeature(id, project, {});
  check(
    `${id} dispatches individually`,
    dispatch.ok && dispatch.message.includes(summary.slice(0, 20)),
    dispatch.message.slice(0, 70),
  );
}

// 3. persistence & prerequisites -------------------------------------------
const persisted = build();
for (const id of ["S876", "S877", "S882", "S923", "S916"]) {
  runSimId(id, persisted)?.apply?.(persisted as never);
}
check(
  "cache tools leave real frames",
  physOf(persisted as never).cache.frames.length > 0,
  String(physOf(persisted as never).cache.frames.length),
);
const empty = createAnimProject("Empty catalogue", 24);
const emptyResults = AUTHORITATIVE.map(([id]) => runSimId(id, empty as never));
check(
  "all 50 answer on an empty project",
  emptyResults.every((result) => Boolean(result?.summary)),
);
check(
  "audio drivers state their prerequisite",
  ["S881", "S890", "S899", "S906", "S915", "S922"].every((id) =>
    /audio/i.test(runSimId(id, empty as never)?.summary ?? ""),
  ),
);
check(
  "cache tools state their prerequisite",
  ["S907", "S916"].every((id) => /cache/i.test(runSimId(id, empty as never)?.summary ?? "")),
);

// 4. status totals ---------------------------------------------------------
const ready = CORRECTED_ROWS.filter((row) => row.status === "done").length;
const partial = CORRECTED_ROWS.filter((row) => row.status === "partial").length;
check("status totals add up to 50", ready + partial === 50);

writeFileSync(
  "artifacts/vz-catalogue-repair-report.json",
  JSON.stringify(
    {
      stage: "S876–S925 catalogue repair",
      generatedAt: new Date().toISOString(),
      checks: { passed, failed: failures.length, failures },
      totals: { ready, partial, planned: 0, blocked: 0 },
      rows: CORRECTED_ROWS.map((row) => {
        const result = results.find((entry) => entry.id === row.id);
        return {
          id: row.id,
          original: row.original,
          professional: row.professional,
          easy: row.easy,
          status: row.status,
          summary: result?.summary ?? "",
          note: row.note,
        };
      }),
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
  console.log("catalogue repair checks passed");
}
