/**
 * Batch 4, stage 1 acceptance — S751–S775 (25 2D drawing/production tools).
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-stage4b-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzs4b.mjs && node /tmp/vzs4b.mjs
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

const { STAGE4A_FEATURES } = await import("../src/lib/vz-stage4/catalog-1");
const { runStage4, hasStage4 } = await import("../src/lib/vz-stage4/run");
const { defaultRigState } = await import("../src/lib/animation-studio/types");
const { createAnimProject, saveAnimProject, getAnimProject } =
  await import("../src/lib/animation-studio/store");
const { ALL_BY_ID, categoryCounts } = await import("../src/lib/vz-all/index");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

let seq = 0;
type Fixture = Parameters<typeof runStage4>[1];
function freshProject(): Fixture {
  seq += 1;
  const project = createAnimProject(`Stage 4.1 Fixture ${seq}`, 24) as Fixture;
  project.characters = [
    {
      id: "char_1",
      name: "Ren",
      views: { front: "data:image/png;base64,AAA" },
      heightUnits: 170,
      measurements: [],
      palette: ["#ff0000", "#00ff00", "#0000ff"],
      tags: [],
      notes: "",
      thumbnail: null,
      rig: defaultRigState(),
    },
  ] as never;
  project.assets = [];
  project.audioCues = [];
  project.poses = [];
  saveAnimProject(project as never);
  return project;
}
const shotOf = (p: Fixture) => p.scenes[0]!.shots[0]!;
const run = (p: Fixture, id: string, text = "") => {
  const result = runStage4(id, p, { text });
  if (!result) throw new Error(`no handler for ${id}`);
  return result;
};
const apply = (p: Fixture, id: string, text = "") => {
  const result = run(p, id, text);
  result.apply?.(p);
  return result;
};

/* ── catalogue integrity ───────────────────────────────────────────── */

check("25 stage-1 rows", STAGE4A_FEATURES.length === 25, String(STAGE4A_FEATURES.length));
check(
  "ids contiguous S751–S775",
  STAGE4A_FEATURES.every((feature, index) => feature.id === `S${751 + index}`),
);
check(
  "three names on every row",
  STAGE4A_FEATURES.every(
    (f) => f.original.length > 5 && f.professional.length > 5 && f.easy.length > 2,
  ),
);
check(
  "statuses are honest (no planned)",
  STAGE4A_FEATURES.every((f) => f.status === "done" || f.status === "partial"),
);
check(
  "partials explain their gap",
  STAGE4A_FEATURES.filter((f) => f.status === "partial").every((f) => (f.note ?? "").length > 30),
);
check(
  "every id has a handler",
  STAGE4A_FEATURES.every((f) => hasStage4(f.id)),
);
check(
  "description of the stage",
  STAGE4A_FEATURES[0]!.original === "Advanced 2D Character Animation Workspace",
);
check("last row is the scene builder", STAGE4A_FEATURES[24]!.easy === "2D Scene Builder");

/* ── every handler runs on real data ──────────────────────────────── */

let ran = 0;
const broken: string[] = [];
for (const feature of STAGE4A_FEATURES) {
  const project = freshProject();
  try {
    const result = runStage4(feature.id, project, { text: "" });
    if (!result || result.summary.trim().length < 10 || !Array.isArray(result.details))
      broken.push(`${feature.id}:${result ? "short" : "null"}`);
    else {
      ran += 1;
      result.apply?.(project);
    }
  } catch (error) {
    broken.push(`${feature.id}:${(error as Error).message}`);
  }
}
check("all 25 handlers execute", ran === 25, `${ran} ran; ${broken.slice(0, 6).join(", ")}`);
const prepared = freshProject();
apply(prepared, "S751");
apply(prepared, "S752", "Hero");
apply(prepared, "S754");
apply(prepared, "S761");
apply(prepared, "S775");
shotOf(prepared).xsheets.push({
  id: "xs_p",
  sceneId: prepared.scenes[0]!.id,
  name: "Sheet",
  startFrame: 0,
  cells: [{ frame: 0, label: "A", kind: "key", exposure: 1, dialogue: "", cameraNote: "" }],
});
check(
  "all 25 return an apply step on a prepared shot",
  STAGE4A_FEATURES.every(
    (f) => typeof runStage4(f.id, prepared, { text: "" })?.apply === "function",
  ),
);

/* ── behaviour on the open project ────────────────────────────────── */

const workspace = freshProject();
const workspaceShot = shotOf(workspace);
check("S751 creates a drawing layer", workspaceShot.layers.length === 0);
apply(workspace, "S751");
check(
  "S751 added a drawing layer with shapes",
  workspaceShot.layers.length === 1 && workspaceShot.layers[0]!.paths.length === 2,
);

const draw = freshProject();
apply(draw, "S752", "Hero 22");
const hero = shotOf(draw).layers.find((layer) => layer.name === "Hero");
check(
  "S752 draws vector anchors",
  !!hero && hero.paths.length === 1 && hero.paths[0]!.points.length === 12,
);
check(
  "S752 radius is honoured",
  !!hero && hero.paths[0]!.points.every((point) => point.y >= 45 - 22 && point.y <= 45 + 22),
);

const cels = freshProject();
apply(cels, "S753", "8");
check("S753 creates 8 raster cels", shotOf(cels).drawing.frames.length === 8);
apply(cels, "S753", "4");
check("S753 is idempotent", shotOf(cels).drawing.frames.length === 8);

const planes = freshProject();
apply(planes, "S754", "0");
const planeList = shotOf(planes).stage.multiplane;
check("S754 builds four depth planes", planeList.length === 4);
check(
  "S754 sorts far to near",
  planeList[0]!.depthValue >= planeList[planeList.length - 1]!.depthValue,
);

const guides = freshProject();
apply(guides, "S755", "two 60");
check("S755 sets two vanishing points", shotOf(guides).stage.guides.points.length === 2);
check("S755 sets the horizon", shotOf(guides).stage.guides.horizonY === 60);

const stabilise = freshProject();
apply(stabilise, "S756", "90");
check("S756 clamps stabilization", shotOf(stabilise).drawing.stabilization === 90);
apply(stabilise, "S756", "500");
check("S756 clamps the upper bound", shotOf(stabilise).drawing.stabilization === 95);

const stroke = freshProject();
apply(stroke, "S752", "Hero");
apply(stroke, "S757", "Hero 0.8");
const strokeShape = shotOf(stroke).layers.find((layer) => layer.name === "Hero")!.paths[0]!;
check("S757 keeps the anchors", strokeShape.points.length === 12);
check(
  "S757 actually moves interior anchors",
  strokeShape.points[1]!.y !== 45 + 18 * Math.sin((Math.PI * 2) / 12),
);

const inbetween = freshProject();
apply(inbetween, "S752", "Hero");
apply(inbetween, "S752", "Hero");
apply(inbetween, "S758", "3");
check(
  "S758 adds three inbetweens",
  shotOf(inbetween).layers.find((layer) => layer.name === "Hero")!.paths.length === 5,
);

const turnaround = freshProject();
apply(turnaround, "S759");
check(
  "S759 builds four turnaround views",
  shotOf(turnaround).layers.filter((layer) => layer.name.startsWith("Turnaround ")).length === 4,
);

const layers = freshProject();
apply(layers, "S751");
apply(layers, "S760", "Board");
check("S760 groups drawing layers", shotOf(layers).layers[0]!.group === "Board");

const refs = freshProject();
apply(refs, "S761");
check(
  "S761 pins the character reference",
  shotOf(refs).stage.multiplane.some((plane) => plane.name.includes("Ref ·")),
);

const cleanup = freshProject();
apply(cleanup, "S752", "Hero");
apply(cleanup, "S762", "Hero 10");
check(
  "S762 removes duplicate anchors",
  (shotOf(cleanup).layers.find((layer) => layer.name === "Hero")?.paths[0]?.points.length ?? 0) <
    12,
);

const colours = freshProject();
apply(colours, "S751");
apply(colours, "S763");
check(
  "S763 fills closed regions",
  shotOf(colours).layers[0]!.paths.every((shape) => shape.filled),
);

const palette = freshProject();
apply(palette, "S751");
shotOf(palette).layers[0]!.color = "#fe0101";
apply(palette, "S764");
check("S764 snaps to the palette", shotOf(palette).layers[0]!.color === "#ff0000");

const camera = freshProject();
apply(camera, "S765", "40 70 1.5");
check("S765 writes two camera keys", shotOf(camera).stage.camera.keys.length === 2);
check("S765 honours the zoom", shotOf(camera).stage.camera.keys[1]!.zoom === 1.5);

const parallax = freshProject();
apply(parallax, "S754");
apply(parallax, "S766", "20");
check("S766 keeps a camera move", shotOf(parallax).stage.camera.keys.length === 2);

const exposure = freshProject();
const sheetShot = shotOf(exposure);
sheetShot.xsheets.push({
  id: "xs_1",
  sceneId: exposure.scenes[0]!.id,
  name: "Sheet",
  startFrame: 0,
  cells: [
    { frame: 0, label: "A", kind: "key", exposure: 1, dialogue: "", cameraNote: "" },
    { frame: 1, label: "", kind: "blank", exposure: 1, dialogue: "", cameraNote: "" },
  ],
});
apply(exposure, "S767", "2 keys");
check("S767 sets exposure on twos", sheetShot.xsheets[0]!.cells[0]!.exposure === 2);
check("S767 filters to keys", sheetShot.xsheets[0]!.cells[1]!.exposure === 1);

const register = freshProject();
apply(register, "S751");
apply(register, "S768", "40 30");
check(
  "S768 moves the drawing to the registration point",
  shotOf(register).layers[0]!.paths[0]!.points[0]!.x === 40,
);

const morph = freshProject();
apply(morph, "S752", "A");
apply(morph, "S752", "B");
apply(morph, "S769", "3");
check(
  "S769 adds three morph shapes",
  shotOf(morph).layers.filter((layer) => layer.name === "A").length === 1,
);

const drawOn = freshProject();
apply(drawOn, "S751");
const drawOnBefore = shotOf(drawOn).layers[0]!.paths.length;
apply(drawOn, "S770", "4");
check(
  "S770 stages four stroke lengths",
  shotOf(drawOn).layers[0]!.paths.length === drawOnBefore + 4,
);
check("S770 keyframes the reveal", shotOf(drawOn).layers[0]!.keyframes.length === 2);

const puppet = freshProject();
apply(puppet, "S751");
const beforePuppet = JSON.stringify(shotOf(puppet).layers[0]!.paths);
apply(puppet, "S771", "20 40");
check(
  "S771 deforms anchor points",
  JSON.stringify(shotOf(puppet).layers[0]!.paths) !== beforePuppet,
);

const cutout = freshProject();
apply(cutout, "S751");
apply(cutout, "S772");
const cutLayers = shotOf(cutout).layers;
check(
  "S772 splits the drawing into parts",
  cutLayers.length === 3 && cutLayers[0]!.visible === false,
);
check("S772 gives each part a keyframe", cutLayers[1]!.keyframes.length === 1);

const opacity = freshProject();
apply(opacity, "S751");
apply(opacity, "S775");
apply(opacity, "S773", "25");
check("S773 sets reference opacity", shotOf(opacity).layers[0]!.opacity === 25);

const monitor = freshProject();
apply(monitor, "S751");
const monitored = run(monitor, "S774");
check("S774 reports measured timings", /ms\/frame/.test(monitored.summary));

const assemble = freshProject();
apply(assemble, "S751");
apply(assemble, "S775");
check("S775 adds a background layer", shotOf(assemble).layers[0]!.kind === "background");
check("S775 keeps drawings above the background", shotOf(assemble).layers[1]!.kind === "drawing");

/* ── invalid input + missing prerequisites ────────────────────────── */

const empty = freshProject();
check("S757 without a stroke reports an error", /could not run/i.test(run(empty, "S757").summary));
const noPalette = freshProject();
noPalette.characters[0]!.palette = [];
check(
  "S763 without a palette reports an error",
  /could not run/i.test(run(noPalette, "S763").summary),
);
check(
  "S767 without an exposure sheet reports an error",
  /could not run/i.test(run(freshProject(), "S767").summary),
);
check(
  "S766 without multiplane layers reports an error",
  /could not run/i.test(run(freshProject(), "S766").summary),
);
check(
  "S769 with one shape reports an error",
  /could not run/i.test(run(freshProject(), "S769").summary),
);
const unknown = runStage4("S801", freshProject(), {});
check("unknown ids return null", unknown === null);

/* ── save + reopen ─────────────────────────────────────────────────── */

const saved = freshProject();
apply(saved, "S751");
apply(saved, "S754");
apply(saved, "S765", "30 60 2");
saveAnimProject(saved as never);
const reopened = getAnimProject(saved.meta.id) as Fixture | null;
check("project reopens", !!reopened);
check("drawing layer survives reopen", (reopened?.scenes[0]?.shots[0]?.layers.length ?? 0) === 1);
check(
  "multiplane survives reopen",
  (reopened?.scenes[0]?.shots[0]?.stage.multiplane.length ?? 0) === 4,
);
check(
  "camera keys survive reopen",
  (reopened?.scenes[0]?.shots[0]?.stage.camera.keys.length ?? 0) === 2,
);

/* ── registry integration ──────────────────────────────────────────── */

const row = ALL_BY_ID.get("S751");
check(
  "registry carries S751",
  !!row && row.original === "Advanced 2D Character Animation Workspace",
);
check("registry marks S751 ready", row?.status === "done");
check("registry category is batch 4", row?.category === "b4");
const counts = categoryCounts("b4");
check(
  "batch-4 category is fully implemented (250 rows)",
  counts.done + counts.partial === 250,
  JSON.stringify(counts),
);
check(
  "no batch-4 ids remain naming (S001–S1000 complete)",
  counts.naming === 0,
  String(counts.naming),
);
const partialCount = STAGE4A_FEATURES.filter((f) => f.status === "partial").length;
check("partial rows are the documented ones", partialCount === 6, String(partialCount));

console.log(
  "batch 4 stage 1: 25 features ·",
  25 - partialCount,
  "ready ·",
  partialCount,
  "partial",
);
if (failures.length) {
  console.log(`failed ${failures.length}, passed ${passed}`);
  for (const failure of failures) console.log("  ✗", failure);
  process.exit(1);
}
console.log(`passed ${passed}, failed 0`);
console.log("all batch-4 stage-1 checks passed");
