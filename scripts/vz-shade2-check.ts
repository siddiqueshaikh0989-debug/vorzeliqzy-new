/**
 * Batch 4 stage 4 harness — S826–S850 shading workspace.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-shade2-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzshade2.mjs && node /tmp/vzshade2.mjs
 *
 * Each of the 25 ids is exercised on a real two-object scene, then the
 * stage's controls are verified to change rendered pixels, the graphs are
 * verified to reject invalid input, and settings are proven to survive a
 * save/reload. Writes artifacts/vz-batch4-stage4-report.json.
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

const { runShade2, SHADE2_IDS, SHADE2_STATUS } = await import("../src/lib/vz-shade/stage2");
const { renderViewport, wavefrontRender } = await import("../src/lib/vz-shade/viewport");
const { shadeOf, defaultShadeSettings, newShadeNode } =
  await import("../src/lib/vz-shade/settings");
const { validateGraph, connectNodes, compileGraph, evalGraph, runComposite, addNode } =
  await import("../src/lib/vz-shade/graph");
const { STAGE5_FEATURES } = await import("../src/lib/vz-shade/catalog2");
const { buildShadeScene, raytrace, meanLuma } = await import("../src/lib/vz-shade/render");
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
  const sphere = newObject("Sphere", uvSphereMesh(0.5, 12, 8));
  sphere.position = { x: 0.9, y: 0.35, z: 0.2 };
  sphere.material = { color: "#e07070", roughness: 0.3, metallic: 0.1 };
  const scene3d = emptyModel3DScene();
  scene3d.objects.push(cube, sphere);
  const render = defaultRenderState();
  render.cel.palette = ["#221b2e", "#7a4f8f", "#f2c9d8", "#fff6ea"];
  render.ink.color = "#101018";
  render.ink.thickness = 2;
  render.aovs = ["depth", "normal", "albedo"];
  const scene = defaultScene("Shade 2");
  scene.shots = [defaultShot("Shot 1", 2)];
  const project = {
    meta: {
      id: "proj_shade2",
      name: "Shade Stage 2",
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
    render,
    sim: defaultSimState(),
  };
  return project as never;
};

const project = build();
saveAnimProject(project);

check("catalogue has 25 rows", STAGE5_FEATURES.length === 25, String(STAGE5_FEATURES.length));
check(
  "catalogue preserves ids S826–S850",
  STAGE5_FEATURES.every((row, index) => row.id === `S${826 + index}`),
  STAGE5_FEATURES.map((row) => row.id).join(","),
);
check(
  "every row keeps three names",
  STAGE5_FEATURES.every(
    (row) => row.original.length > 4 && row.professional.length > 4 && row.easy.length > 2,
  ),
);
check("dispatcher covers all 25", SHADE2_IDS.length === 25, String(SHADE2_IDS.length));
check(
  "honest statuses: 23 ready, 2 partial",
  Object.values(SHADE2_STATUS).filter((status) => status === "done").length === 23 &&
    Object.values(SHADE2_STATUS).filter((status) => status === "partial").length === 2,
  JSON.stringify(SHADE2_STATUS),
);

const answers = new Map<string, string>();
for (const id of SHADE2_IDS) {
  const out = runShade2(id, project);
  if (out) answers.set(id, out.summary);
}
check("all 25 ids answer", answers.size === 25, `${answers.size}/25`);
check(
  "no placeholder text",
  [...answers.values()].every((text) => !/No handler|No engine wired|TODO|placeholder/i.test(text)),
);
check(
  "answers are distinct",
  new Set(answers.values()).size === answers.size,
  `${answers.size - new Set(answers.values()).size} duplicate(s)`,
);
check(
  "answers carry measurements",
  [...answers.values()].filter((text) => /\d/.test(text)).length === 25,
);

/* render path */
const scene = buildShadeScene(project);
check(
  "scene has both objects",
  new Set(scene.tris.map((tri) => tri.object)).size === 2,
  `${scene.tris.length} tri(s)`,
);
const trace = raytrace(scene, 32, 24, 0);
check("ray tracer hits geometry", trace.hits > 20, `${trace.hits} hit(s)`);
const view = renderViewport(project);
check(
  "viewport renders at the locked resolution",
  view.width === 160 && view.height === 90,
  `${view.width}×${view.height}`,
);
check(
  "viewport image is lit",
  meanLuma(view.img) > 0.01 && meanLuma(view.img) < 0.99,
  meanLuma(view.img).toFixed(3),
);

const settings = shadeOf(project as never);
const fovNarrow = renderViewport(project, { ...settings, fov: 20, resolution: 96 });
const fovWide = renderViewport(project, { ...settings, fov: 90, resolution: 96 });
check(
  "camera FOV changes framing",
  new Set([meanLuma(fovNarrow.img).toFixed(4), meanLuma(fovWide.img).toFixed(4)]).size === 2 ||
    fovNarrow.hits !== fovWide.hits,
  `${fovNarrow.hits} vs ${fovWide.hits} samples`,
);

const distorted = renderViewport(project, {
  ...settings,
  distortion: 30,
  dispersion: 3,
  resolution: 96,
});
check(
  "lens distortion changes pixels",
  distorted.img.data.some((value, i) => Math.abs(value - (fovWide.img.data[i] ?? 0)) > 0.05),
);

const spun = renderViewport(project, { ...settings, spin: 400, shutter: 0, resolution: 96 });
const blurred = renderViewport(project, { ...settings, spin: 400, shutter: 320, resolution: 96 });
check(
  "shutter angle integrates sub-frame samples",
  spun.img.data.some((value, i) => Math.abs(value - blurred.img.data[i]!) > 0.01),
);

const foggy = renderViewport(project, { ...settings, fogDensity: 60, resolution: 96 });
const smoky = renderViewport(project, { ...settings, smokeDensity: 70, resolution: 96 });
check(
  "fog changes pixels",
  foggy.img.data.some((value, i) => Math.abs(value - fovWide.img.data[i]!) > 0.02),
);
check(
  "smoke changes pixels",
  smoky.img.data.some((value, i) => Math.abs(value - fovWide.img.data[i]!) > 0.01),
);

const inkOff = renderViewport(project, { ...settings, inkTexture: 0, resolution: 96 });
const inkOn = renderViewport(project, { ...settings, inkTexture: 80, resolution: 96 });
const inkMaskPixels = (() => {
  let count = 0;
  for (let i = 0; i < inkOn.ink.data.length; i += 4) count += inkOn.ink.data[i]! > 0 ? 1 : 0;
  return count;
})();
check(
  "ink texture overlays the ink mask",
  inkMaskPixels > 20 &&
    inkOff.img.data.some((value, i) => Math.abs(value - inkOn.img.data[i]!) > 0.01),
  `${inkMaskPixels} ink px`,
);

const twoBands = renderViewport(project, { ...settings, celBands: 2, resolution: 96 });
const sixBands = renderViewport(project, { ...settings, celBands: 6, resolution: 96 });
const levels = (img: { data: Float32Array }) => {
  const seen = new Set<number>();
  for (let i = 0; i < img.data.length; i += 4) {
    const luma =
      0.2126 * (img.data[i] ?? 0) +
      0.7152 * (img.data[i + 1] ?? 0) +
      0.0722 * (img.data[i + 2] ?? 0);
    if (luma > 0.03) seen.add(Math.round(luma * 24));
  }
  return seen.size;
};
check(
  "cel bands change quantisation",
  levels(twoBands.img) !== levels(sixBands.img),
  `${levels(twoBands.img)} vs ${levels(sixBands.img)}`,
);

const wave = wavefrontRender(project as never);
check(
  "wavefront runs two measurable passes",
  wave.passes.length === 2 && wave.passes.every((entry) => entry.ms >= 0) && wave.primary.w > 0,
);

/* graph engine */
const graphProject = build();
const graphSettings = shadeOf(graphProject as never);
const toon = addNode(graphSettings, newShadeNode("toon", "Toon ramp", 0.4));
const output = graphSettings.graph.nodes.find((node) => node.kind === "output")!;
const link = connectNodes(graphSettings, toon.id, output.id);
check("graph accepts a valid connection", link.ok, link.message);
check("graph compiles after connect", compileGraph(graphSettings).ok);
const values = [0.2, 0.8].map((brightness) =>
  evalGraph(graphSettings, { facing: 0.5, brightness, roughness: 0.5 }),
);
check(
  "graph evaluation responds to input",
  Math.abs(values[0]! - values[1]!) > 0.01,
  values.join(" / "),
);
check("graph rejects a self connection", !connectNodes(graphSettings, toon.id, toon.id).ok);
const cycle = validateGraph({
  nodes: [
    { id: "a", kind: "mix", name: "A", value: 0.5 },
    { id: "b", kind: "mix", name: "B", value: 0.5 },
  ],
  links: [
    { from: "a", to: "b" },
    { from: "b", to: "a" },
  ],
});
check(
  "graph detects cycles",
  !cycle.ok && cycle.issues.some((issue) => /cycle/.test(issue.message)),
  cycle.issues.map((issue) => issue.message).join("; "),
);
const noOut = validateGraph({
  nodes: [{ id: "a", kind: "param", name: "A", value: 0.5 }],
  links: [],
});
check(
  "graph requires an output node",
  !noOut.ok && noOut.issues.some((issue) => /output/.test(issue.message)),
);
const brokenLink = validateGraph({
  nodes: [
    { id: "a", kind: "param", name: "A", value: 0.5 },
    { id: "out", kind: "output", name: "Out", value: 1 },
  ],
  links: [{ from: "missing", to: "out" }],
});
check(
  "graph reports dangling links",
  !brokenLink.ok && brokenLink.issues.some((issue) => /missing/.test(issue.message)),
);

/* composite engine with a real mask */
const maskScene = buildShadeScene(project);
const mask = (() => {
  const target = { ...maskScene, tris: maskScene.tris.filter((tri) => tri.object === "Cube") };
  const w = 64;
  const h = 48;
  const ink = renderViewport(project, { ...settings, resolution: 96 });
  void ink;
  return { w, h, target };
})();
const { rasterize } = await import("../src/lib/vz-shade/render");
const masked = rasterize(mask.target, mask.w, mask.h);
const maskArray = new Uint8Array(mask.w * mask.h).map((_, i) =>
  Number.isFinite(masked.depth[i]) ? 1 : 0,
);
const smallView = renderViewport(project, { ...settings, resolution: 64 });
const composite = runComposite(settings, {
  beauty: smallView.img,
  depth: smallView.img,
  normal: smallView.img,
  ink: smallView.ink,
  masks: { Cube: maskArray },
});
check(
  "composite applies enabled nodes",
  composite.applied.length >= 2,
  composite.applied.join(","),
);
check(
  "composite mask multiplies pixels",
  composite.maskedPixels > 0,
  String(composite.maskedPixels),
);

/* persistence */
const persistProject = build();
const persistSettings = shadeOf(persistProject as never);
persistSettings.fov = 61;
persistSettings.celBands = 5;
addNode(persistSettings, newShadeNode("ramp", "Persisted ramp", 0.7));
saveAnimProject(persistProject as never);
const reopened = getAnimProject("proj_shade2") ?? getAnimProject("proj_shade2" as never);
const reopenedSettings = reopened
  ? shadeOf(reopened as unknown as { shade?: ReturnType<typeof defaultShadeSettings> | undefined })
  : null;
check(
  "settings survive save/reopen",
  reopenedSettings?.fov === 61 && reopenedSettings?.celBands === 5,
  JSON.stringify({ fov: reopenedSettings?.fov, bands: reopenedSettings?.celBands }),
);
check(
  "graph survives save/reopen",
  !!reopenedSettings?.graph.nodes.some((node) => node.name === "Persisted ramp"),
);
check(
  "invalid settings are repaired with defaults",
  shadeOf({ shade: { fov: undefined } } as never).graph.nodes.length >= 4,
);

/* dispatcher integration */
const dispatch = await runAnyFeature("S830", project as never, {});
check("dispatcher runs S830", dispatch.ok && /FOV/.test(dispatch.message), dispatch.message);
const dispatchApply = await runAnyFeature("S829", project as never, {});
check(
  "dispatcher exposes an apply for resolution lock",
  dispatchApply.ok && typeof dispatchApply.apply === "function",
);
const noProject = await runAnyFeature("S826", null, {});
check(
  "dispatcher refuses without a project",
  !noProject.ok && /project/i.test(noProject.message),
  noProject.message,
);

const report = {
  stage: "batch4-stage4",
  range: "S826–S850",
  generatedAt: new Date().toISOString(),
  features: STAGE5_FEATURES.map((row) => ({
    id: row.id,
    original: row.original,
    professional: row.professional,
    easy: row.easy,
    status: row.status,
    summary: answers.get(row.id) ?? "",
  })),
  totals: {
    ready: Object.values(SHADE2_STATUS).filter((s) => s === "done").length,
    partial: Object.values(SHADE2_STATUS).filter((s) => s === "partial").length,
  },
  checks: { passed, failed: failures.length, failures },
  notes: [
    "Renderer backend is CPU rasterisation + a CPU ray tracer; no GPU ray-tracing or wavefront compute backend exists in this build.",
    "S831 and S841 are marked partial for that reason and report the CPU sample counts they actually run.",
    "All other ids run real operations over the open project's scene, render state and stored shade settings.",
  ],
};
writeFileSync("artifacts/vz-batch4-stage4-report.json", JSON.stringify(report, null, 2));

console.log(`passed ${passed}, failed ${failures.length}`);
if (failures.length) {
  console.log("\nfailures:");
  for (const failure of failures) console.log(` - ${failure}`);
  process.exitCode = 1;
} else {
  console.log("all batch-4 stage-4 shading workspace checks passed");
}
