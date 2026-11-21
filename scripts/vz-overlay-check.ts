/**
 * Group K acceptance — the 16 viewport-overlay and performance rows.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-overlay-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzoverlay.mjs && node /tmp/vzoverlay.mjs
 *
 * Exercises the overlay engine on real rig/mesh data (heat colours, widgets,
 * gizmo handles, sub-frame sampling, 3D paths, skeleton mesh, CPU profiler) and
 * the row handlers end to end, including the status split.
 */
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
};
(globalThis as unknown as { window: unknown }).window = win;
(globalThis as unknown as { localStorage: unknown }).localStorage = win.localStorage;

const { runStage2 } = await import("../src/lib/vz-stage2/run");
const { runStage3 } = await import("../src/lib/vz-stage3/run");
const { runStage4 } = await import("../src/lib/vz-stage4/run");
const { ALL_FEATURES, runAnyFeature } = await import("../src/lib/vz-all");
const { defaultRigState, defaultScene, defaultShot, defaultStageLayer } = await import("../src/lib/animation-studio/types");
const { saveAnimProject } = await import("../src/lib/animation-studio/store");
const { bindMesh } = await import("../src/lib/vz-skin/engine");
const { newObject, uvSphereMesh } = await import("../src/lib/animation-studio/model3d");
const {
  applyWeightHeat,
  buildViewportOverlay,
  clearWeightHeat,
  defaultControllerShapes,
  gizmoHandles,
  heatColour,
  heatLegend,
  motionPath3D,
  parseCtrlSpec,
  perfReport,
  shapePoints,
  skeletonMesh,
  snapPoint,
  snapValue,
  subframeKeys,
  subframeSeries,
  weightHeat,
  widgetOverlays,
  writeControllerShapes,
} = await import("../src/lib/vz-overlay/engine");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

/* ── fixture ────────────────────────────────────────────────────────── */

let projectSeq = 0;
function freshProject() {
  projectSeq += 1;
  const project = {
    meta: {
      id: `proj_overlay_${projectSeq}`,
      name: `Overlay Fixture ${projectSeq}`,
      createdAt: 1,
      updatedAt: 2,
      fps: 24,
      aspect: "16:9",
      favorite: false,
      archived: false,
      thumbnail: null,
    },
    scenes: [defaultScene("Stage")],
    characters: [
      {
        id: "char_1",
        name: "Ren",
        views: {},
        heightUnits: 170,
        measurements: [],
        palette: [],
        tags: [],
        notes: "",
        thumbnail: null,
        rig: defaultRigState(),
      },
    ],
    poses: [],
    templates: [],
    assets: [],
    audioCues: [],
    script: "",
    jobs: { storyboards: [], turnarounds: [], palettes: [], vectorizer: [], lipsync: [] },
    aiConfigured: false,
    productionNotes: [],
    renderQueue: [],
  } as unknown as Parameters<typeof runStage2>[1];
  saveAnimProject(project as never);
  return project;
}
type Fixture = ReturnType<typeof freshProject>;

const rigOf = (project: Fixture) => project.characters[0]!.rig;
const boneOf = (project: Fixture, name: string) => rigOf(project).bones.find((bone) => bone.name === name)!;
const shotOf = (project: Fixture) => {
  project.scenes[0]!.shots ||= [];
  if (!project.scenes[0]!.shots.length) project.scenes[0]!.shots.push(defaultShot("Shot", 2));
  return project.scenes[0]!.shots[0]!;
};
const run = (project: Fixture, id: string, text = "", character?: string) => {
  const opts = { text, ...(character ? { character } : {}) };
  const result = runStage3(id, project, opts) ?? runStage2(id, project, opts) ?? runStage4(id, project, opts);
  if (!result) throw new Error(`no handler for ${id}`);
  if (result.apply) result.apply(project);
  return result;
};
const humanoid = (project: Fixture) => {
  run(project, "S251", "", "Ren");
  return project;
};
const withMesh = (project: Fixture) => {
  const rig = rigOf(project);
  const object = newObject("Body", uvSphereMesh(0.9, 12, 8));
  object.position = { x: 0, y: 1.2, z: 0 };
  bindMesh(object, rig, "char_1");
  project.models3d = { objects: [object], grid: { size: 10, snap: 1, space: "world" } };
  return object;
};
const keyedLayer = (project: Fixture) => {
  const shot = shotOf(project);
  const layer = defaultStageLayer("prop", "Prop");
  layer.z = -20;
  layer.keyframes = [
    { id: "k1", t: 0, prop: "x", value: 0, ease: "linear" },
    { id: "k2", t: 0.5, prop: "x", value: 100, ease: "linear" },
    { id: "k3", t: 1, prop: "x", value: 30, ease: "linear" },
  ] as never;
  shot.layers = [layer];
  shot.motionPath = {
    enabled: true,
    points: [
      { id: "mp1", x: 20, y: 60 },
      { id: "mp2", x: 50, y: 45, z: -24 },
      { id: "mp3", x: 78, y: 55 },
    ],
    attachedLayerId: layer.id,
    orient: false,
    keys: [],
  };
  return layer;
};

/* ── heat ramp ──────────────────────────────────────────────────────── */

const cold = heatColour(0);
const hot = heatColour(1);
check("heat ramp starts blue", cold.z > cold.x && cold.z > 0.8, JSON.stringify(cold));
check("heat ramp ends red", hot.x > hot.z && hot.x > 0.8, JSON.stringify(hot));
check("heat ramp clamps out-of-range values", heatColour(9).x === heatColour(1).x && heatColour(-2).x === heatColour(0).x);
const legend = heatLegend(5);
check("legend covers 0–100%", legend.length === 5 && legend[0]!.label === "0%" && legend[4]!.label === "100%");

/* ── weight heatmap ─────────────────────────────────────────────────── */

const bare = newObject("Bare", uvSphereMesh(0.4, 6, 4));
check("no heat without a bind", weightHeat(bare) === null);

const p = humanoid(freshProject());
const body = withMesh(p);
const heat = weightHeat(body)!;
check("heat covers every vertex", heat.vertices === body.positions.length && Array.isArray(heat.colors), `${heat.vertices}`);
check("heat finds weighted vertices", heat.coloured > 0 && heat.unweighted < heat.vertices, `${heat.coloured}/${heat.vertices}`);
check("heat values stay in 0..1", heat.values.every((value) => value >= 0 && value <= 1));
check("heat peak is reported", heat.peak > 0, String(heat.peak));
const boneId = body.skin!.boneIds.find((id) => (weightHeat(body, id)?.peak ?? 0) > 0)!;
check("single-bone heat ramps a real bone", !!boneId && (weightHeat(body, boneId)?.peak ?? 0) > 0, boneId);
check("apply writes per-vertex colours", applyWeightHeat(body, boneId)!.colors.length === body.colors!.length);
check("clear removes the colours", clearWeightHeat(body) && body.colors === undefined);

/* ── controller widgets ─────────────────────────────────────────────── */

const rect = parseCtrlSpec("rect:#22d3ee:0.4");
check("ctrl spec parses shape, colour and radius", rect.shape === "box" && rect.colour === "#22d3ee" && rect.radius === 0.4, JSON.stringify(rect));
check("ctrl spec aliases circle", parseCtrlSpec("ring").shape === "circle" && parseCtrlSpec("diamond").shape === "diamond");
check("shape points are real outlines", shapePoints("circle", 1).length === 16 && shapePoints("diamond", 1).length === 4 && shapePoints("box", 1).length === 4);

const written = writeControllerShapes(rigOf(p), defaultControllerShapes(rigOf(p)));
check("controller writer covers the rig", written === rigOf(p).bones.length, String(written));
check("controllers are stored", (rigOf(p).controllers ?? []).length === written);
check("widgets read only ctrl keys", widgetOverlays(rigOf(p)).length === written);
const hand = boneOf(p, "hand.L");
const handWidget = widgetOverlays(rigOf(p)).find((widget) => widget.boneId === hand.id)!;
check("widget outline sits at the bone", Math.abs(handWidget.points[0]!.x) > 0 || Math.abs(handWidget.points[0]!.y) > 0);

/* ── gizmo ──────────────────────────────────────────────────────────── */

const grid = { size: 10, snap: 0.5, space: "world" };
const translate = gizmoHandles(grid, "translate");
const rotate = gizmoHandles(grid, "rotate");
const scale = gizmoHandles(grid, "scale");
check("translate gizmo has three axes and tips", translate.filter((handle) => handle.kind === "axis").length === 3 && translate.length === 6, String(translate.length));
check("rotate gizmo draws three rings", rotate.length === 3 && rotate.every((handle) => handle.closed && handle.points.length === 24));
check("scale gizmo draws cube tips", scale.length === 6 && scale.some((handle) => handle.kind === "tip"));
check("snap rounds to the step", snapValue(0.37, 0.25) === 0.25 && snapValue(-0.6, 0.5) === -0.5, `${snapValue(0.37, 0.25)}`);
const snapped = snapPoint({ x: 1.24, y: -2.7, z: 0.3 }, 1);
check("snap point rounds every axis", snapped.x === 1 && snapped.y === -3 && snapped.z === 0, JSON.stringify(snapped));
check("zero snap leaves values alone", snapValue(1.234, 0) === 1.234);

/* ── sub-frame sampling ─────────────────────────────────────────────── */

const layer = keyedLayer(p);
const series = subframeSeries(layer, "x", 1000, 2);
check("1000 fps series has 2,000 samples", series.rate === 1000 && series.samples.length === 2000, String(series.samples.length));
check("series spans the channel range", series.min === 0 && series.max > 99.9, `${series.min}–${series.max}`);
check("series finds off-grid motion", series.offGrid > 0 && series.offGridError > 0, `${series.offGrid} · ${series.offGridError}`);
const keys = subframeKeys(layer, 24);
layer.keyframes.push({ id: "k4", t: 1 / 48, prop: "y", value: 5, ease: "linear" } as never);
check("sub-frame keys are detected", subframeKeys(layer, 24).filter((key) => key.offGrid).length === 1, JSON.stringify(subframeKeys(layer, 24)));
check("whole-frame keys stay on-grid", keys.filter((key) => key.offGrid).length === 0, JSON.stringify(keys));

/* ── 3D motion path ─────────────────────────────────────────────────── */

const path = motionPath3D(shotOf(p));
check("path lifts every anchor", path.anchors === 3 && path.points.length === 3);
check("path carries the layer depth", path.depth === -20);
check("anchor z overrides the layer depth", Math.abs(path.points[1]!.z + 0.4) < 1e-9, JSON.stringify(path.points[1]));
check("path has a measured length", path.length > 0 && path.samples.length > 2, `${path.length} · ${path.samples.length}`);

/* ── skeleton mesh ──────────────────────────────────────────────────── */

const skeleton = skeletonMesh(rigOf(p), 4);
check("skeleton mesh covers every bone", skeleton.bones === rigOf(p).bones.length && skeleton.positions.length === rigOf(p).bones.length * 6, `${skeleton.positions.length}`);
check("skeleton mesh has eight triangles per bone", skeleton.indices.length / 3 === rigOf(p).bones.length * 8, String(skeleton.indices.length / 3));
check("skeleton coordinates use the precision", skeleton.positions.every((point) => Number(point.x.toFixed(4)) === point.x && Number(point.y.toFixed(4)) === point.y));

/* ── CPU profiler ───────────────────────────────────────────────────── */

const report = perfReport(rigOf(p), 24);
check("profiler times the stages", report.stages.length === 3 && report.stages.every((stage) => stage.iterations > 0 && stage.totalMs >= 0));
check("profiler shares sum to 100", Math.abs(report.stages.reduce((sum, stage) => sum + stage.share, 0) - 100) < 0.3, JSON.stringify(report.stages.map((stage) => stage.share)));
check("profiler uses the frame budget", Math.abs(report.budgetMs - 1000 / 24) < 0.01, String(report.budgetMs));
check("profiler lists what it did not measure", report.unmeasured.some((entry) => /GPU/.test(entry)) && report.measured.some((entry) => /FK/.test(entry)), report.unmeasured.join(","));

/* ── rows ───────────────────────────────────────────────────────────── */

const skeletonRow = run(p, "S303");
const skeletonObject = p.models3d!.objects.find((object) => object.name === "Skeleton mesh")!;
check("S303 stores a real skeleton mesh", !!skeletonObject && skeletonObject.indices.length > 0, skeletonRow.summary);
check("S303 reports real counts", /vertices/.test(skeletonRow.summary) && /triangles/.test(skeletonRow.summary), skeletonRow.summary);

const suite = run(p, "S314");
check("S314 reports the stage suite", /Rig suite/.test(suite.summary) && /ms/.test(suite.summary), suite.summary);
check("S314 names the unmeasured work", /GPU/.test(suite.note ?? ""), suite.note ?? "");

const profiler = run(p, "S263");
check("S263 reports the profiler", /CPU per evaluation/.test(profiler.summary), profiler.summary);

const heatRow = run(p, "S521");
check("S521 colours the mesh", !!body.colors && body.colors.length === body.positions.length && /vertices weighted/.test(heatRow.summary), heatRow.summary);
check("S521 stores the viewport state", p.viewport?.heatmap?.visible === true && p.viewport.heatmap.objectId === body.id, JSON.stringify(p.viewport?.heatmap));

const weightRow = run(p, "S608");
check("S608 writes the weight heatmap", !!body.colors && /heatmap/.test(weightRow.summary), weightRow.summary);
check("S608 stores the weight view", p.viewport?.heatmap?.boneId === null, JSON.stringify(p.viewport?.heatmap));

const shapeRow = run(p, "S533", "hand.L=box:#f97316");
check("S533 assigns the requested shape", /hand.L=box/.test(shapeRow.summary) && rigOf(p).boneMap![`ctrl:${boneOf(p, "hand.L").id}`]!.startsWith("box:#f97316"), shapeRow.summary);

const widgetRow = run(p, "S566", "hand.R=diamond:#22d3ee");
check("S566 stores the widget layout", /hand.R/.test(widgetRow.summary) && (rigOf(p).widgets ?? []).some((widget) => widget.boneId === boneOf(p, "hand.R").id), widgetRow.summary);
check("S566 turns the widget overlay on", p.viewport?.widgets?.visible === true);

const shapeGen = run(p, "S620");
check("S620 generates a shape per bone", (rigOf(p).controllers ?? []).length === rigOf(p).bones.length, shapeGen.summary);

const subframeRow = run(p, "S626", "Prop x 1000");
check("S626 samples at the requested rate", /1000/.test(subframeRow.summary) && p.viewport?.subframe?.rate === 1000, subframeRow.summary);
check("S626 reports off-grid keys", /off-grid/.test(subframeRow.summary), subframeRow.summary);

const pathRow = run(p, "S634", "30 40 -4");
const lastPoint = shotOf(p).motionPath.points[shotOf(p).motionPath.points.length - 1]!;
check("S634 stores the anchor with depth", lastPoint.z === -4 && /anchor/.test(pathRow.summary), JSON.stringify(lastPoint));
const pathReport = run(p, "S634");
check("S634 reports the lifted path", /3D motion path/.test(pathReport.summary) && p.viewport?.motionPath3d?.visible === true, pathReport.summary);

const gizmoRow = run(p, "S792", "rotate 12 0.5");
check("S792 stores mode and grid", /rotate/.test(gizmoRow.summary) && p.models3d!.grid.size === 12 && p.models3d!.grid.snap === 0.5, gizmoRow.summary);
check("S792 turns the gizmo overlay on", p.viewport?.gizmo?.mode === "rotate" && p.viewport.gizmo.visible === true);

const monitor = run(p, "S774");
check("S774 measures sampling against the budget", /Playback monitor/.test(monitor.summary) && /budget/.test(monitor.summary), monitor.summary);

for (const id of ["S550", "S582", "S599", "S512"]) {
  const row = run(p, id);
  check(`${id} reports CPU stages`, /CPU per evaluation|Rig suite/.test(row.summary), row.summary);
  check(`${id} is honest about GPU`, /GPU/.test(row.note ?? ""), row.note ?? "");
}

/* ── viewport payload ───────────────────────────────────────────────── */

const overlay = buildViewportOverlay(p, rigOf(p));
check("viewport payload carries widget outlines", overlay.lines.length > 0 && overlay.lines.some((line) => line.closed), String(overlay.lines.length));
check("viewport payload carries the gizmo", overlay.lines.some((line) => line.points.length === 24));
check("viewport payload carries the 3D path", overlay.labels.some((label) => /anchors/.test(label.text)), JSON.stringify(overlay.labels));

/* ── refusals ───────────────────────────────────────────────────────── */

const empty = freshProject();
check("S303 refuses without a rig", /Create bones/.test(run(empty, "S303").summary));
check("S314 refuses without a rig", /No rig/.test(run(empty, "S314").summary));
check("S521 refuses without a mesh", /Create a mesh/.test(run(empty, "S521").summary));
check("S608 refuses without a mesh", /Create and bind a mesh/.test(run(empty, "S608").summary));
check("S626 refuses without a layer", /No layer to sample/.test(run(empty, "S626").summary));
check("S792 works on an empty project", /Transform gizmo/.test(run(empty, "S792").summary));

/* ── status and dispatcher ──────────────────────────────────────────── */

const DONE = ["S303", "S314", "S521", "S533", "S566", "S608", "S620", "S626", "S634", "S792"];
const PARTIAL = ["S263", "S512", "S550", "S582", "S599", "S774"];
const GROUP_K = [...DONE, ...PARTIAL];
const statusOf = (id: string) => ALL_FEATURES.find((feature) => feature.id === id)?.status;
const notDone = DONE.filter((id) => statusOf(id) !== "done");
const notPartial = PARTIAL.filter((id) => statusOf(id) !== "partial");
check("ten group K rows are done", notDone.length === 0, notDone.join(","));
check("six GPU-claiming rows stay partial", notPartial.length === 0, notPartial.join(","));
const missingHandler = GROUP_K.filter((id) => !runStage2(id, humanoid(freshProject()), { text: "" }) && !runStage3(id, humanoid(freshProject()), { text: "" }) && !runStage4(id, freshProject(), { text: "" }));
check("every group K id has a handler", missingHandler.length === 0, missingHandler.join(","));

const dispatch = await runAnyFeature("S608", withMesh(humanoid(freshProject())), {});
check("the dispatcher runs a group K row", dispatch.ok && dispatch.source === "project", `${dispatch.source} · ${dispatch.message}`);
const dispatchGizmo = await runAnyFeature("S792", freshProject(), {});
check("the dispatcher runs the gizmo row", dispatchGizmo.ok && /gizmo/i.test(dispatchGizmo.message), dispatchGizmo.message);

/* ── summary ────────────────────────────────────────────────────────── */

console.log(`\ngroup K viewport overlays: ${passed} passed · ${failures.length} failed`);
for (const failure of failures) console.log(`  ✗ ${failure}`);
if (failures.length) process.exitCode = 1;
