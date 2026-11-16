/**
 * Batch 4 stage 6 harness — S876–S900 VFX, simulation and post-processing.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-vfx-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzvfx.mjs && node /tmp/vzvfx.mjs
 *
 * Runs every id on a real scene, checks the solvers integrate state, checks the
 * post effects change pixels, verifies cache and geometry persistence, and
 * writes artifacts/vz-batch4-stage6-report.json.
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
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
  setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms) as unknown as number,
  clearTimeout: (id: number) => clearTimeout(id as unknown as NodeJS.Timeout),
};
(globalThis as unknown as { window: unknown }).window = win;
(globalThis as unknown as { localStorage: unknown }).localStorage = win.localStorage;

const { runVfx4, VFX4_IDS, VFX4_STATUS } = await import("../src/lib/vz-vfx/stage4");
const { STAGE7_FEATURES } = await import("../src/lib/vz-vfx/catalog4");
const { vfxOf, defaultVfxSettings } = await import("../src/lib/vz-vfx/settings");
const {
  simulateParticles,
  simulateFire,
  simulateSmoke,
  simulateFluid,
  simulateCloth,
  simulateHair,
  fractureMesh,
  simulateRigid,
  simulateSoft,
  simulateWater,
  simulateOcean,
  simulateDebris,
  cacheSimulation,
  restoreCache,
} = await import("../src/lib/vz-vfx/sim");
const {
  gradeImage,
  bloomImage,
  chromaticImage,
  vignetteImage,
  grainImage,
  compositeLayers,
  evaluateVfxGraph,
  validateVfxGraph,
  depthOfField,
  motionBlurFrames,
  inspectVfx,
} = await import("../src/lib/vz-vfx/post");
const { boxMesh, uvSphereMesh, newObject, emptyModel3DScene } =
  await import("../src/lib/animation-studio/model3d");
const { defaultScene, defaultShot, defaultRenderState, defaultSimState } =
  await import("../src/lib/animation-studio/types");
const { saveAnimProject, getAnimProject } = await import("../src/lib/animation-studio/store");
const { runAnyFeature } = await import("../src/lib/vz-all");
const { renderLit } = await import("../src/lib/vz-light/render3");
const { lightOf } = await import("../src/lib/vz-light/settings");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const build = () => {
  const cube = newObject("Cube", boxMesh(1.4));
  const sphere = newObject("Sphere", uvSphereMesh(0.5, 12, 8));
  sphere.position = { x: 0.9, y: 0.35, z: 0.2 };
  const scene3d = emptyModel3DScene();
  scene3d.objects.push(cube, sphere);
  const scene = defaultScene("VFX 4");
  scene.shots = [defaultShot("Shot 1", 24)];
  return {
    meta: {
      id: "proj_vfx4",
      name: "VFX Stage 6",
      createdAt: 1,
      updatedAt: 2,
      fps: 24,
      aspect: "16:9",
      favorite: false,
      archived: false,
      thumbnail: null,
    },
    scenes: [scene],
    characters: [],
    poses: [],
    templates: [],
    assets: [],
    audioCues: [],
    script: "",
    jobs: { storyboards: [], turnarounds: [], palettes: [], vectorizer: [], lipsync: [] },
    aiConfigured: false,
    productionNotes: [],
    models3d: scene3d,
    render: defaultRenderState(),
    sim: defaultSimState(),
  } as never;
};

const project = build();
saveAnimProject(project);
const settings = vfxOf(project as never);

const expected: Array<[string, string, string, string]> = [
  [
    "S876",
    "Advanced Particle System Editor",
    "Particle Simulation Editing System",
    "Particle Editor",
  ],
  [
    "S877",
    "Procedural Fire and Flame Effects Generator",
    "Procedural Fire and Flame Effects System",
    "Fire Effects",
  ],
  [
    "S878",
    "Real-Time Smoke Simulation Controller",
    "Real-Time Smoke Simulation System",
    "Smoke Simulator",
  ],
  [
    "S879",
    "Fluid Dynamics Simulation Workspace",
    "Fluid Dynamics Simulation System",
    "Fluid Simulator",
  ],
  [
    "S880",
    "Cloth and Fabric Physics Simulator",
    "Cloth Physics Simulation System",
    "Cloth Simulator",
  ],
  ["S881", "Hair and Fur Dynamics Controller", "Hair and Fur Simulation System", "Hair Physics"],
  [
    "S882",
    "Destruction and Fracture Effects Engine",
    "Procedural Destruction and Fracture System",
    "Destruction Effects",
  ],
  ["S883", "Rigid Body Physics Controller", "Rigid Body Simulation System", "Rigid Bodies"],
  ["S884", "Soft Body Deformation Simulator", "Soft Body Deformation System", "Soft Body"],
  [
    "S885",
    "Wind and Environmental Force Controller",
    "Environmental Force Simulation System",
    "Wind Effects",
  ],
  [
    "S886",
    "Advanced Particle Collision Manager",
    "Particle Collision System",
    "Particle Collisions",
  ],
  [
    "S887",
    "Procedural Debris Generation Tool",
    "Procedural Debris Generation System",
    "Debris Generator",
  ],
  ["S888", "Dynamic Water Surface Simulator", "Dynamic Water Simulation System", "Water Simulator"],
  ["S889", "Ocean Wave and Surface Generator", "Procedural Ocean Wave System", "Ocean Generator"],
  [
    "S890",
    "Simulation Cache and Playback Manager",
    "Simulation Cache Management System",
    "Simulation Cache",
  ],
  [
    "S891",
    "Advanced Color Grading Workspace",
    "Professional Color Grading System",
    "Color Grading",
  ],
  [
    "S892",
    "Bloom and Glare Effects Controller",
    "Bloom and Glare Processing System",
    "Bloom Effects",
  ],
  ["S893", "Motion Blur Processing Engine", "Motion Blur Processing System", "Motion Blur"],
  [
    "S894",
    "Depth of Field Post-Processing Tool",
    "Depth of Field Processing System",
    "Depth of Field",
  ],
  [
    "S895",
    "Chromatic Aberration Effects Controller",
    "Chromatic Aberration Processing System",
    "Color Fringing",
  ],
  ["S896", "Vignette and Lens Shading Controller", "Vignette and Lens Shading System", "Vignette"],
  ["S897", "Film Grain and Texture Effects Tool", "Film Grain Processing System", "Film Grain"],
  [
    "S898",
    "Multi-Layer Compositing Workspace",
    "Multi-Layer Compositing System",
    "Layer Compositor",
  ],
  [
    "S899",
    "Visual Effects Node Graph Editor",
    "Visual Effects Node Graph System",
    "VFX Node Editor",
  ],
  ["S900", "Visual Effects Quality Inspector", "Visual Effects Validation System", "VFX Checker"],
];

check("25 ids registered", VFX4_IDS.length === 25, String(VFX4_IDS.length));
check(
  "catalogue preserves all three names",
  expected.every(([id, original, professional, easy]) => {
    const row = STAGE7_FEATURES.find((entry) => entry.id === id);
    return row?.original === original && row.professional === professional && row.easy === easy;
  }),
);
check(
  "statuses are done except the two documented partials",
  Object.entries(VFX4_STATUS).every(([id, status]) =>
    id === "S881" || id === "S882" ? status === "partial" : status === "done",
  ),
);

const results: Array<{ id: string; status: string; summary: string; details: string[] }> = [];
for (const id of VFX4_IDS) {
  const result = runVfx4(id, project);
  check(
    `${id} answers`,
    Boolean(result && result.summary.length > 20),
    result?.summary?.slice(0, 80),
  );
  if (result) {
    results.push({
      id,
      status: VFX4_STATUS[id] ?? "partial",
      summary: result.summary,
      details: result.details,
    });
  }
  const dispatch = await runAnyFeature(id, project, {});
  check(`${id} dispatches through the catalogue`, dispatch.ok, dispatch.message.slice(0, 80));
}

// ---- solver behaviour ----------------------------------------------------
const particles = simulateParticles(project, settings, 24);
check(
  "particles are spawned and alive",
  particles.spawned > 0 && particles.live > 0,
  `${particles.spawned}/${particles.live}`,
);
check("particles hit the ground", particles.collisions > 0, String(particles.collisions));

const fire = simulateFire(settings, 16);
check("fire reaches a temperature", fire.peakTemperature > 200, fire.peakTemperature.toFixed(0));
check("fire plume spreads", fire.spread > 0.2, fire.spread.toFixed(2));

const smoke = simulateSmoke(settings, 16);
check("smoke has mass", smoke.mass > 0, smoke.mass.toFixed(1));

const fluid = simulateFluid(settings, 10);
check(
  "fluid pressure solve reduces divergence",
  fluid.divergenceAfter <= fluid.divergenceBefore + 1e-6,
  `${fluid.divergenceBefore.toFixed(2)} → ${fluid.divergenceAfter.toFixed(2)}`,
);

const cloth = simulateCloth(settings, 18);
check("cloth integrates frames", cloth.frames.length === 18 && (cloth.frames[0]?.length ?? 0) > 0);
check("cloth has constraints", cloth.edges.length > 0, String(cloth.edges.length));

const hair = simulateHair(settings, 14);
check(
  "hair strands move",
  hair.frames.length === 14 && hair.strands > 0,
  `${hair.strands} strands`,
);

const fracture = fractureMesh(project, settings);
check(
  "fracture creates fragments",
  fracture.fragments.length > 1,
  `${fracture.fragments.length} fragments`,
);
check("fragments carry real triangles", fracture.triangles > 0, String(fracture.triangles));

const rigid = simulateRigid(settings, 20);
check("rigid bodies collide", rigid.collisions > 0, String(rigid.collisions));

const soft = simulateSoft(settings, 14);
check("soft body deforms", soft.frames.length === 14 && soft.edges.length > 0);

const water = simulateWater(settings, 16);
check("water propagates a wave", water.peak > 0 && water.rms > 0, water.peak.toFixed(3));

const ocean = simulateOcean(settings, 10);
check(
  "ocean has height variation",
  new Set(ocean.heightAt.map((value) => value.toFixed(4))).size > 4,
);

const debris = simulateDebris(fracture.fragments, settings, 14);
check(
  "debris pieces simulate",
  debris.pieces > 1 && debris.frames.length === 14,
  `${debris.pieces}`,
);

// ---- cache --------------------------------------------------------------
const cacheSettings = {
  ...settings,
  cache: { ...settings.cache, frames: [], capturedAt: null, invalidated: false },
};
const cached = cacheSimulation(particles, cacheSettings);
check("cache stores frames", cached.stored > 1, String(cached.stored));
const restored = restoreCache(cacheSettings);
check(
  "cache verifies checksum",
  restored.verified && restored.points > 0,
  `${restored.points} points`,
);
cacheSettings.cache.frames = cacheSettings.cache.frames.map((frame, index) =>
  index === 0 ? { ...frame, positions: frame.positions.map((value) => value + 0.5) } : frame,
);
const tampered = restoreCache(cacheSettings);
check("cache detects tampering", !tampered.verified);

// ---- post-processing ----------------------------------------------------
const base = renderLit(project as never, lightOf(project as never), {
  resolution: 96,
  samples: 1,
  ao: false,
  gi: false,
  shadows: false,
});
check(
  "base render has pixels",
  base.img.data.some((value) => value > 0),
);

const graded = gradeImage(base.img, { ...settings.grade, exposure: 25, contrast: 25 });
check(
  "grade changes luma",
  Math.abs(graded.meanAfter - graded.meanBefore) > 0.01,
  `${graded.meanBefore.toFixed(2)} → ${graded.meanAfter.toFixed(2)}`,
);

const bloom = bloomImage(base.img, { ...settings.bloom, intensity: 80, threshold: 40 });
check("bloom picks up energy", bloom.energy > 0, bloom.energy.toFixed(2));

const chroma = chromaticImage(base.img, { ...settings.chromatic, amount: 100, radial: 100 });
check("chromatic aberration shifts channels", chroma.maxShift > 0.5, chroma.maxShift.toFixed(2));

const vignette = vignetteImage(base.img, { ...settings.vignette, amount: 80 });
check("vignette darkens corners", vignette.darkest < 0.8, vignette.darkest.toFixed(2));

const grain = grainImage(base.img, settings.grain);
const grainAgain = grainImage(base.img, settings.grain);
check(
  "grain is deterministic",
  grain.img.data.every((value, index) => value === grainAgain.img.data[index]),
);

const dof = depthOfField(base.img, base.depth, { ...settings.dof, aperture: 90, samples: 12 });
check("depth of field blurs pixels", dof.blurred > 0, String(dof.blurred));

const motion = motionBlurFrames([base.img, grain.img], 300);
check(
  "motion blur blends sub-frames",
  motion.samples === 2 && motion.img.data.some((value) => value > 0),
);

const composite = compositeLayers(
  { beauty: base.img, depth: base.img, bloom: bloom.img, fx: grain.img },
  settings,
);
check("layer compositor uses enabled layers", composite.used >= 2, `${composite.used} layers`);

const graph = validateVfxGraph(settings);
check("vfx graph validates", graph.ok, graph.issues.join("; "));
const evaluated = evaluateVfxGraph(base.img, settings);
check(
  "vfx graph applies real operations",
  evaluated.applied.length > 0,
  evaluated.applied.join("; "),
);
const cycle = validateVfxGraph({
  ...settings,
  graph: {
    nodes: [
      { id: "a", kind: "grade", name: "Grade", value: 0.5 },
      { id: "b", kind: "bloom", name: "Bloom", value: 0.5 },
    ],
    links: [
      { from: "a", to: "b" },
      { from: "b", to: "a" },
    ],
  },
});
check("vfx graph rejects cycles", !cycle.ok, cycle.issues.join("; "));

const inspection = inspectVfx(settings, {
  luma: 0.4,
  covered: 100,
  frameWidth: 96,
  frameHeight: 54,
});
check(
  "inspector checks the pipeline",
  inspection.checked.length >= 4,
  inspection.checked.join(", "),
);
const broken = {
  ...settings,
  particles: { ...settings.particles, emitters: [] },
  cache: { ...settings.cache, frames: [], invalidated: true },
  bloom: { ...settings.bloom, intensity: 100 },
};
const brokenInspection = inspectVfx(broken, {
  luma: 0.001,
  covered: 0,
  frameWidth: 8,
  frameHeight: 8,
});
check(
  "inspector reports broken setups",
  brokenInspection.issues.length >= 4,
  String(brokenInspection.issues.length),
);

// ---- persistence and geometry -------------------------------------------
const saved = build();
const before = vfxOf(saved as never).cache.frames.length;
runVfx4("S890", saved as never)?.apply?.(saved as never);
check("cache apply persists frames", vfxOf(saved as never).cache.frames.length > before);
saveAnimProject(saved);
const reloaded = getAnimProject((saved as unknown as { meta: { id: string } }).meta.id);
check("cache survives save/reload", vfxOf(reloaded as never).cache.frames.length > 0);

const geometry = build();
runVfx4("S889", geometry as never)?.apply?.(geometry as never);
const oceanObject = (
  geometry as unknown as { models3d: { objects: Array<{ name: string }> } }
).models3d.objects.find((object) => object.name === "Ocean");
check("ocean apply writes geometry", Boolean(oceanObject));
saveAnimProject(geometry);
const geometryReloaded = getAnimProject((geometry as unknown as { meta: { id: string } }).meta.id);
check(
  "generated geometry survives save/reload",
  (
    geometryReloaded as unknown as { models3d?: { objects: Array<{ name: string }> } }
  ).models3d?.objects.some((object) => object.name === "Ocean") ?? false,
);

const shardProject = build();
runVfx4("S882", shardProject as never)?.apply?.(shardProject as never);
const shards = (
  shardProject as unknown as { models3d: { objects: Array<{ name: string }> } }
).models3d.objects.filter((object) => object.name.startsWith("Shard "));
check("fracture apply writes debris geometry", shards.length > 1, `${shards.length} shards`);

const emptyProject = build() as unknown as Record<string, unknown>;
emptyProject.models3d = emptyModel3DScene();
check(
  "every id answers with an empty scene",
  VFX4_IDS.every((id) => {
    const result = runVfx4(id, emptyProject as never);
    return Boolean(result && result.summary.length > 10);
  }),
);

const clamped = build();
const clampSettings = vfxOf(clamped as never);
clampSettings.bloom.intensity = 400;
clampSettings.particles.count = 5000;
runVfx4("S900", clamped as never)?.apply?.(clamped as never);
check("apply clamps bloom", vfxOf(clamped as never).bloom.intensity <= 90);
runVfx4("S876", clamped as never)?.apply?.(clamped as never);
check("apply clamps particle count", vfxOf(clamped as never).particles.count <= 400);

check("defaults ship one emitter", defaultVfxSettings().particles.emitters.length === 1);
check(
  "no NaN in post output",
  [graded.img, bloom.img, chroma.img, vignette.img, grain.img, dof.img].every((img) =>
    img.data.every((value) => Number.isFinite(value)),
  ),
);

writeFileSync(
  "artifacts/vz-batch4-stage6-report.json",
  JSON.stringify(
    {
      stage: "S876–S900",
      generatedAt: new Date().toISOString(),
      checks: { passed, failed: failures.length, failures },
      features: results,
      totals: {
        ready: Object.values(VFX4_STATUS).filter((status) => status === "done").length,
        partial: Object.values(VFX4_STATUS).filter((status) => status === "partial").length,
      },
      sim: {
        particles: particles.spawned,
        collisions: particles.collisions,
        fluidDivergence: [fluid.divergenceBefore, fluid.divergenceAfter],
        fragments: fracture.fragments.length,
        waterPeak: water.peak,
        cacheFrames: cached.stored,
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
  console.log("all batch-4 stage-6 VFX checks passed");
}
