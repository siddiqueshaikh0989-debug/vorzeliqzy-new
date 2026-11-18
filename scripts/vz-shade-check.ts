/**
 * Batch 4 stage 3 harness — S801–S825 shading and render core.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-shade-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzshade.mjs && node /tmp/vzshade.mjs
 *
 * Renderers are checked on real geometry (a cube and a sphere), the answers are
 * checked to follow render-setting mutations, missing geometry and missing HDR
 * assets must refuse honestly, and the stage report is written to
 * artifacts/vz-batch4-stage3-report.json.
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

const { SHADE_CONTROLS, VZ_SHADE_FEATURES, runVzShade, vzShadeStatus } =
  await import("../src/lib/vz-shade/run");
const { buildShadeScene, raytrace, meanLuma, distinctColors } =
  await import("../src/lib/vz-shade/render");
const { boxMesh, uvSphereMesh, newObject, emptyModel3DScene } =
  await import("../src/lib/animation-studio/model3d");
const { defaultScene, defaultShot, defaultRenderState, defaultSimState } =
  await import("../src/lib/animation-studio/types");
const { ALL_FEATURES, ALL_BY_ID } = await import("../src/lib/vz-all");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const cube = newObject("Cube", boxMesh(1.4));
const sphere = newObject("Sphere", uvSphereMesh(0.5, 12, 8));
sphere.position = { x: 0.8, y: 0.4, z: 0.2 };
sphere.material = { color: "#e07070", roughness: 0.3, metallic: 0.1 };

const makeScene3d = () => {
  const scene = emptyModel3DScene();
  scene.objects.push(cube, sphere);
  return scene;
};

const makeProject = () => {
  const render = defaultRenderState();
  render.cel.palette = ["#221b2e", "#7a4f8f", "#f2c9d8", "#fff6ea"];
  render.ink.color = "#101018";
  render.ink.thickness = 2;
  render.aovs = ["depth", "normal", "albedo"];
  render.shaders = ["base", "rim", "toon"];
  render.blend = "screen";
  const scene = defaultScene("Shade");
  scene.shots = [defaultShot("Shot 1", 2)];
  return {
    meta: {
      id: "proj_shade",
      name: "Shade Fixture",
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
    models3d: makeScene3d(),
    render,
    sim: defaultSimState(),
  };
};

const project = makeProject();
const { saveAnimProject } = await import("../src/lib/animation-studio/store");
saveAnimProject(project as never);

check(
  "shading dispatcher registers 25 ids",
  VZ_SHADE_FEATURES.length === 25,
  String(VZ_SHADE_FEATURES.length),
);
check(
  "covers S801–S825 exactly",
  VZ_SHADE_FEATURES.every((id) => {
    const n = Number(id.slice(1));
    return n >= 801 && n <= 825;
  }),
);
check(
  "every id reports done status",
  VZ_SHADE_FEATURES.every((id) => vzShadeStatus(id) === "done"),
  VZ_SHADE_FEATURES.filter((id) => vzShadeStatus(id) !== "done").join(","),
);

const answers = new Map<string, string>();
for (const id of VZ_SHADE_FEATURES) {
  const out = runVzShade(id, project as never);
  if (out) answers.set(id, out.summary);
}
check("every id answers", answers.size === 25, `${answers.size}/25`);
check(
  "no placeholder text",
  [...answers.values()].every((message) => !/No handler|No engine wired|TODO/i.test(message)),
);

/* apply controls: each id must store its validated parameter in the project */
const stockProject = () => ({
  ...makeProject(),
  render: defaultRenderState(),
  sim: defaultSimState(),
});
const stateOf = (target: ReturnType<typeof stockProject>) =>
  JSON.stringify({ render: target.render, sim: target.sim });
const applyProblems: string[] = [];
for (const id of VZ_SHADE_FEATURES) {
  const control = SHADE_CONTROLS[id];
  if (typeof control !== "function") {
    applyProblems.push(`${id}: no apply control`);
    continue;
  }
  const target = stockProject();
  const before = stateOf(target);
  control(target as never);
  const after = stateOf(target);
  if (before === after) applyProblems.push(`${id}: apply changed nothing`);
  if (!target.render) applyProblems.push(`${id}: no render state written`);
  const repeated = stockProject();
  control(repeated as never);
  control(repeated as never);
  if (stateOf(repeated) !== after) applyProblems.push(`${id}: apply is not stable when repeated`);
  if (!/Apply sets .+ → .+/.test(answers.get(id) ?? ""))
    applyProblems.push(`${id}: summary does not state the applied value`);
}
check(
  "apply stores a validated control for every id",
  applyProblems.length === 0,
  applyProblems.slice(0, 8).join(" · "),
);
check(
  "apply keeps the render state valid",
  (() => {
    const target = stockProject();
    for (const id of VZ_SHADE_FEATURES) SHADE_CONTROLS[id]?.(target as never);
    const render = target.render!;
    return (
      render.width > 0 &&
      render.height > 0 &&
      render.cel.palette.length >= 2 &&
      render.aovs.length >= 1 &&
      render.passes.includes("gi") &&
      render.passes.includes("hdr") &&
      render.ink.thickness >= 1 &&
      render.ink.thickness <= 8 &&
      /^#[0-9a-f]{6}$/i.test(render.ink.color) &&
      /^#[0-9a-f]{6}$/i.test(render.hdr.tint) &&
      new Set(render.aovs).size === render.aovs.length &&
      new Set(render.shaders).size === render.shaders.length &&
      (render.region === null || render.region.w <= render.width)
    );
  })(),
);
check(
  "answers are distinct",
  new Set(answers.values()).size === answers.size,
  `${answers.size - new Set(answers.values()).size} duplicate(s)`,
);
check(
  "answers carry measurements",
  [...answers.values()].filter((message) => /\d/.test(message)).length >= 23,
);

/* the renderer must actually render geometry */
const scene = buildShadeScene(project as never);
check(
  "scene triangulates both objects",
  scene.tris.length >= 20 && new Set(scene.tris.map((tri) => tri.object)).size === 2,
  `${scene.tris.length} tri(s)`,
);
const trace = raytrace(scene, 32, 24, 0);
check("ray tracer hits the geometry", trace.hits > 30, `${trace.hits} hit(s)`);
const rasterStats = (await import("../src/lib/vz-shade/render")).rasterize(scene, 32, 24);
check("raster image covers pixels", rasterStats.hit > 50, `${rasterStats.hit} shaded pixel(s)`);
check(
  "raster separates the two materials",
  distinctColors(rasterStats.img) >= 2,
  `${distinctColors(rasterStats.img)} colour(s)`,
);
check(
  "image has sane luma",
  meanLuma(trace.img) > 0.02 && meanLuma(trace.img) < 0.99,
  meanLuma(trace.img).toFixed(3),
);

/* answers must follow the stored settings */
const brighter = makeProject();
brighter.render.hdr.exposure = 3;
const exposureA = runVzShade("S804", project as never)?.summary ?? "";
const exposureB = runVzShade("S804", brighter as never)?.summary ?? "";
check("S804 follows the exposure setting", exposureA !== exposureB, `${exposureA} | ${exposureB}`);

const otherPalette = makeProject();
otherPalette.render.cel.palette = ["#000000", "#ffffff"];
const paletteA = runVzShade("S802", project as never)?.summary ?? "";
const paletteB = runVzShade("S802", otherPalette as never)?.summary ?? "";
check("S802 follows the cel palette", paletteA !== paletteB, `${paletteA} | ${paletteB}`);

const inkShift = makeProject();
inkShift.render.ink.color = "#ff2200";
const inkA = runVzShade("S822", project as never)?.summary ?? "";
const inkB = runVzShade("S822", inkShift as never)?.summary ?? "";
check("S822 follows the ink colour", inkA !== inkB, `${inkA} | ${inkB}`);

const thickInk = makeProject();
thickInk.render.ink.thickness = 4;
const thicknessA = runVzShade("S823", project as never)?.summary ?? "";
const thicknessB = runVzShade("S823", thickInk as never)?.summary ?? "";
check("S823 follows contour thickness", thicknessA !== thicknessB, `${thicknessA} | ${thicknessB}`);

const moreClouds = makeProject();
moreClouds.render.fog.clouds = 90;
const cloudsA = runVzShade("S805", project as never)?.summary ?? "";
const cloudsB = runVzShade("S805", moreClouds as never)?.summary ?? "";
check("S805 follows cloud density", cloudsA !== cloudsB, `${cloudsA} | ${cloudsB}`);

/* honest refusals */
const emptyScene = makeProject();
emptyScene.models3d = emptyModel3DScene();
const noGeometry = runVzShade("S801", emptyScene as never)?.summary ?? "";
check("S801 refuses without geometry", noGeometry.includes("No 3D geometry"), noGeometry);
const noHdr = runVzShade("S824", project as never)?.summary ?? "";
check("S824 refuses without an HDR asset", noHdr.includes("needs an .hdr"), noHdr);
const withHdr = makeProject();
withHdr.assets.push({
  id: "hdr_1",
  kind: "background",
  name: "studio.hdr",
  data: "data:application/octet-stream;base64," + "A".repeat(2048),
  tags: [],
  createdAt: 1,
} as never);
const hdrLoaded = runVzShade("S824", withHdr as never)?.summary ?? "";
check(
  "S824 loads a real HDR asset record",
  hdrLoaded.includes("studio.hdr") && hdrLoaded.includes("KB"),
  hdrLoaded,
);

/* catalogue wiring */
const catalogueRows = [...answers.keys()].map((id) => ALL_BY_ID.get(id));
check(
  "S801–S825 are catalogued as done",
  catalogueRows.every((row) => row?.status === "done"),
  catalogueRows
    .filter((row) => row?.status !== "done")
    .map((row) => row?.id)
    .join(","),
);
check(
  "catalogue still has three names for each id",
  catalogueRows.every(
    (row) => !!row && row.original.length > 3 && row.professional.length > 3 && row.easy.length > 1,
  ),
);
check(
  "naming rows are only S926–S1000",
  ALL_FEATURES.filter((feature) => feature.status === "naming").every(
    (feature) => feature.number >= 926,
  ),
);

const report = {
  stage: "batch4-stage3",
  range: "S801–S825",
  generatedAt: new Date().toISOString(),
  features: VZ_SHADE_FEATURES.map((id) => ({
    id,
    name: ALL_BY_ID.get(id)?.original ?? id,
    easy: ALL_BY_ID.get(id)?.easy ?? "",
    status: ALL_BY_ID.get(id)?.status ?? "done",
    summary: answers.get(id) ?? "",
  })),
  checks: { passed, failed: failures.length, failures },
  notes: [
    "CPU triangle rasteriser and Möller–Trumbore ray tracer; tiles are 32–128 px, not production resolution.",
    "No GPU path, no external renderer and no fake HDR decode: an .hdr asset record must exist for the loader.",
    "Apply stores each tool's validated parameter in the project render (or simulation) state, so the shading workspace commits the control instead of only reporting it.",
  ],
};
writeFileSync("artifacts/vz-batch4-stage3-report.json", JSON.stringify(report, null, 2));

console.log(`passed ${passed}, failed ${failures.length}`);
if (failures.length) {
  console.log("\nfailures:");
  for (const failure of failures) console.log(` - ${failure}`);
  process.exitCode = 1;
} else {
  console.log("all batch-4 stage-3 shading checks passed");
}
