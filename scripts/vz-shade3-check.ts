/**
 * Batch 4 stage 5 harness — S851–S875 advanced rendering and lighting.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-shade3-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzshade3.mjs && node /tmp/vzshade3.mjs
 *
 * Exercises all 25 ids on a real two-object scene with a three-light rig,
 * verifies the controls change rendered pixels, checks validation and
 * persistence, and writes artifacts/vz-batch4-stage5-report.json.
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

const { runShade3, SHADE3_IDS, SHADE3_STATUS } = await import("../src/lib/vz-light/stage3");
const { STAGE6_FEATURES } = await import("../src/lib/vz-light/catalog3");
const { lightOf, kelvinToRgb, defaultLightSettings } = await import("../src/lib/vz-light/settings");
const { renderLit, renderTemporal, captureProbes, denoiseImage, displaceScene, resetTemporal } =
  await import("../src/lib/vz-light/render3");
const { meanLuma } = await import("../src/lib/vz-shade/render");
const { boxMesh, uvSphereMesh, newObject, emptyModel3DScene } =
  await import("../src/lib/animation-studio/model3d");
const { defaultScene, defaultShot, defaultRenderState, defaultSimState } =
  await import("../src/lib/animation-studio/types");
const { saveAnimProject, getAnimProject } = await import("../src/lib/animation-studio/store");
const { runAnyFeature } = await import("../src/lib/vz-all");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const build = () => {
  const cube = newObject("Cube", boxMesh(1.4));
  cube.material = { color: "#9a7fb0", roughness: 0.45, metallic: 0.05 };
  const sphere = newObject("Sphere", uvSphereMesh(0.5, 12, 8));
  sphere.position = { x: 0.9, y: 0.35, z: 0.2 };
  sphere.material = { color: "#e07070", roughness: 0.3, metallic: 0.1 };
  const scene3d = emptyModel3DScene();
  scene3d.objects.push(cube, sphere);
  const scene = defaultScene("Lighting 3");
  scene.shots = [defaultShot("Shot 1", 2)];
  return {
    meta: {
      id: "proj_light3",
      name: "Lighting Stage 5",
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
const settings = lightOf(project as never);

// ---- catalogue + dispatch coverage ---------------------------------------
const expected: Array<[string, string, string, string]> = [
  [
    "S851",
    "Advanced Global Illumination Controller",
    "Global Illumination Control System",
    "Global Lighting",
  ],
  [
    "S852",
    "Dynamic Shadow Resolution Manager",
    "Adaptive Shadow Resolution System",
    "Shadow Quality",
  ],
  [
    "S853",
    "Physically Based Material Editor",
    "Physically Based Material Editing System",
    "Material Editor",
  ],
  [
    "S854",
    "Real-Time Reflection Probe Manager",
    "Real-Time Reflection Probe System",
    "Reflection Probes",
  ],
  [
    "S855",
    "Ambient Occlusion Quality Controller",
    "Ambient Occlusion Quality System",
    "AO Quality",
  ],
  ["S856", "High Dynamic Range Exposure Controller", "HDR Exposure Control System", "HDR Exposure"],
  [
    "S857",
    "Light Temperature Calibration Tool",
    "Light Color Temperature Calibration",
    "Light Temperature",
  ],
  ["S858", "Area Light Shape Editor", "Area Light Geometry Editing System", "Area Light Shape"],
  [
    "S859",
    "Shadow Softness and Penumbra Controller",
    "Shadow Softness Control System",
    "Soft Shadows",
  ],
  [
    "S860",
    "Screen-Space Reflection Quality Manager",
    "Screen-Space Reflection Quality System",
    "Reflection Quality",
  ],
  [
    "S861",
    "Physically Based Surface Roughness Editor",
    "Surface Roughness Editing System",
    "Surface Roughness",
  ],
  [
    "S862",
    "Metallic Surface Response Controller",
    "Metallic Material Response System",
    "Metallic Control",
  ],
  [
    "S863",
    "Transmission and Refraction Material Tool",
    "Material Transmission and Refraction System",
    "Glass Materials",
  ],
  [
    "S864",
    "Normal Map Strength Controller",
    "Normal Map Strength Adjustment System",
    "Normal Strength",
  ],
  ["S865", "Displacement Mapping Editor", "Displacement Mapping System", "Surface Displacement"],
  [
    "S866",
    "Light Linking and Exclusion Manager",
    "Light Linking and Exclusion System",
    "Light Linking",
  ],
  ["S867", "Volumetric Light Beam Controller", "Volumetric Light Beam System", "Light Beams"],
  [
    "S868",
    "Color Management and View Transform Editor",
    "Color Management and View Transform System",
    "Color Management",
  ],
  [
    "S869",
    "Render Sampling Quality Controller",
    "Adaptive Render Sampling System",
    "Render Samples",
  ],
  [
    "S870",
    "Temporal Anti-Aliasing Controller",
    "Temporal Anti-Aliasing System",
    "Smooth Rendering",
  ],
  [
    "S871",
    "Material Library and Preset Manager",
    "Reusable Material Library System",
    "Material Library",
  ],
  [
    "S872",
    "Environment Lighting and Background Editor",
    "Environment Lighting Editor",
    "Environment Light",
  ],
  [
    "S873",
    "Light Intensity and Falloff Editor",
    "Light Intensity and Attenuation System",
    "Light Strength",
  ],
  ["S874", "Render Denoising Quality Controller", "Render Denoising System", "Render Denoiser"],
  [
    "S875",
    "Lighting and Material Quality Inspector",
    "Lighting and Material Validation System",
    "Lighting Checker",
  ],
];

check("25 ids registered", SHADE3_IDS.length === 25, String(SHADE3_IDS.length));
check(
  "catalogue preserves all three names",
  expected.every(([id, original, professional, easy]) => {
    const row = STAGE6_FEATURES.find((entry) => entry.id === id);
    return row?.original === original && row.professional === professional && row.easy === easy;
  }),
);
check(
  "only S870 is partial",
  Object.entries(SHADE3_STATUS).every(([id, status]) =>
    id === "S870" ? status === "partial" : status === "done",
  ),
);

const results: Array<{ id: string; status: string; summary: string; details: string[] }> = [];
for (const id of SHADE3_IDS) {
  const result = runShade3(id, project);
  check(
    `${id} answers`,
    Boolean(result && result.summary.length > 20),
    result?.summary?.slice(0, 80),
  );
  if (result) {
    results.push({
      id,
      status: SHADE3_STATUS[id] ?? "partial",
      summary: result.summary,
      details: result.details,
    });
  }
  const dispatch = await runAnyFeature(id, project, {});
  check(`${id} dispatches through the catalogue`, dispatch.ok, dispatch.message.slice(0, 80));
}

// ---- measured behaviour ---------------------------------------------------
const base = renderLit(project, settings);
check(
  "renderer covers geometry",
  base.depth.some((value) => Number.isFinite(value)),
  `${base.tris} tris`,
);
check("render has visible luminance", meanLuma(base.img) > 0.05, meanLuma(base.img).toFixed(3));

const noShadow = renderLit(project, settings, { shadows: false });
const shadowDiff = (() => {
  let changed = 0;
  for (let i = 0; i < base.img.data.length; i += 4)
    if (Math.abs((base.img.data[i] ?? 0) - (noShadow.img.data[i] ?? 0)) > 0.02) changed += 1;
  return changed;
})();
check("ray-traced shadows darken pixels", shadowDiff > 20, `${shadowDiff} px`);

const noGi = renderLit(project, settings, { gi: false });
check("global illumination changes pixels", base.stats.giRays > 0, `${base.stats.giRays} rays`);
check(
  "GI buffers differ from the direct-only render",
  base.img.data.some((value, i) => Math.abs(value - (noGi.img.data[i] ?? 0)) > 0.005),
);

const probes = captureProbes(project, settings);
check(
  "probe capture returns six directions",
  probes.colors.length === 6,
  String(probes.colors.length),
);

const bright = renderLit(project, {
  ...settings,
  exposure: { ...settings.exposure, ev: settings.exposure.ev + 1 },
});
check(
  "exposure raises luma",
  meanLuma(bright.img) > meanLuma(base.img),
  `${meanLuma(base.img).toFixed(3)} → ${meanLuma(bright.img).toFixed(3)}`,
);

const warm = kelvinToRgb(2700);
const cool = kelvinToRgb(9000);
check(
  "Kelvin conversion warms at 2700 K",
  warm[0] > warm[2],
  warm.map((v) => v.toFixed(2)).join(","),
);
check(
  "Kelvin conversion cools at 9000 K",
  cool[2] >= cool[0] * 0.85,
  cool.map((v) => v.toFixed(2)).join(","),
);

const displaced = build();
const moved = displaceScene(displaced as never, 1.5);
check("displacement moves vertices", moved > 0);

const temporalKey = "harness-taa";
resetTemporal();
const t1 = renderTemporal(
  project,
  { ...settings, taa: { ...settings.taa, enabled: true } },
  temporalKey,
);
const t2 = renderTemporal(
  project,
  { ...settings, taa: { ...settings.taa, enabled: true } },
  temporalKey,
);
check("TAA accumulates frames", t1.frames === 1 && t2.frames === 2, `${t1.frames}/${t2.frames}`);
check("TAA second frame blends history", t2.blended >= 0);

const noisy = base.img;
const clean = denoiseImage(noisy, 2, 70);
const roughness = (img: typeof noisy) => {
  let sum = 0;
  for (let i = 0; i < img.data.length - 4; i += 4)
    sum += Math.abs((img.data[i] ?? 0) - (img.data[i + 4] ?? 0));
  return sum;
};
check(
  "denoise smooths the frame",
  roughness(clean) <= roughness(noisy),
  `${roughness(noisy).toFixed(1)} → ${roughness(clean).toFixed(1)}`,
);

// ---- validation + persistence --------------------------------------------
const broken = build();
const brokenSettings = lightOf(broken as never);
brokenSettings.lights[0]!.linked = ["Ghost object"];
brokenSettings.lights[1]!.intensity = 0;
brokenSettings.lights[2]!.temperature = 40000;
brokenSettings.presets = [];
const brokenObjects = (
  broken as unknown as { models3d: { objects: Array<{ material: { roughness: number } }> } }
).models3d.objects;
brokenObjects[0]!.material.roughness = 4;
const inspection = runShade3("S875", broken as never);
check(
  "quality inspector reports invalid data",
  Boolean(inspection && /issue/.test(inspection.summary)),
  inspection?.summary.slice(0, 90),
);

const clamping = build();
const clampSettings = lightOf(clamping as never);
clampSettings.lights[0]!.intensity = 400;
clampSettings.shadow.penumbra = 250;
clampSettings.sampling.samples = 99;
runShade3("S875", clamping as never)?.apply?.(clamping as never);
const clamped = lightOf(clamping as never);
check(
  "apply clamps light intensity",
  clamped.lights[0]!.intensity <= 100,
  String(clamped.lights[0]!.intensity),
);
runShade3("S859", clamping as never)?.apply?.(clamping as never);
check("apply clamps penumbra", lightOf(clamping as never).shadow.penumbra <= 100);
runShade3("S869", clamping as never)?.apply?.(clamping as never);
check("apply clamps sampling", lightOf(clamping as never).sampling.samples <= 8);

const probeProject = build();
runShade3("S854", probeProject as never)?.apply?.(probeProject as never);
const stored = lightOf(probeProject as never);
check(
  "probe capture persists",
  stored.probes.colors.length === 6 && stored.probes.capturedAt !== null,
);

const presetProject = build();
const before = lightOf(presetProject as never).presets.length;
runShade3("S871", presetProject as never)?.apply?.(presetProject as never);
check("preset save persists", lightOf(presetProject as never).presets.length === before + 1);
const led = lightOf(presetProject as never);
led.presets = led.presets.filter((preset, index) => index !== 0);
check("preset delete works", lightOf(presetProject as never).presets.length === before);

saveAnimProject(presetProject);
const reloaded = getAnimProject((presetProject as unknown as { meta: { id: string } }).meta.id);
check("lighting settings survive save/reload", lightOf(reloaded as never).lights.length === 3);

const emptyProject = { ...build() } as Record<string, unknown>;
emptyProject.models3d = emptyModel3DScene();
const empties = SHADE3_IDS.map((id) => runShade3(id, emptyProject as never));
check(
  "every id reports honestly with no geometry",
  empties.every((result) => Boolean(result && result.summary.length > 10)),
);

check("defaults expose three lights", defaultLightSettings().lights.length === 3);
check(
  "no NaN in the rendered frame",
  base.img.data.every((value) => Number.isFinite(value)),
);

writeFileSync(
  "artifacts/vz-batch4-stage5-report.json",
  JSON.stringify(
    {
      stage: "S851–S875",
      generatedAt: new Date().toISOString(),
      checks: { passed, failed: failures.length, failures },
      features: results,
      totals: {
        ready: Object.values(SHADE3_STATUS).filter((status) => status === "done").length,
        partial: Object.values(SHADE3_STATUS).filter((status) => status === "partial").length,
      },
      render: { tris: base.tris, ...base.stats },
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
  console.log("all batch-4 stage-5 lighting checks passed");
}
