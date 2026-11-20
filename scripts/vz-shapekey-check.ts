/**
 * Group E acceptance — S320, S365, S379, S532, S619 and the 19 vector
 * deformation/inbetween rows of S626–S750.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-shapekey-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzshapekey.mjs && node /tmp/vzshapekey.mjs
 *
 * The assertions are deliberately data-level: each row must answer through the
 * real dispatcher, write stored project data, land on the same state when
 * applied twice, leave the base drawing intact, and return a decodable PNG of
 * the geometry the canvas draws.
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

const { runAnyFeature } = await import("../src/lib/vz-all");
const { defaultRigState, defaultScene } = await import("../src/lib/animation-studio/types");
const { saveAnimProject } = await import("../src/lib/animation-studio/store");
const { STAGE2B_FEATURES } = await import("../src/lib/vz-stage2/catalog-2");
const { STAGE3B_FEATURES } = await import("../src/lib/vz-stage3/catalog-2");
const { STAGE3D_FEATURES } = await import("../src/lib/vz-stage3/catalog-4");
const { STAGE3E_FEATURES } = await import("../src/lib/vz-stage3/catalog-5");
const { SHAPE_ROW_IDS, hasShapeRow, runShapeRow } = await import("../src/lib/vz-shapekey/rows");
const {
  applyShapeKeys,
  boundsOf,
  flattenShape,
  blendShapes,
  deformPoint,
  layerShapesAt,
  meanShift,
  parseColor,
  resamplePolyline,
} = await import("../src/lib/vz-shapekey/engine");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const GROUP_E = [
  "S320",
  "S365",
  "S379",
  "S532",
  "S619",
  "S638",
  "S639",
  "S652",
  "S653",
  "S668",
  "S669",
  "S682",
  "S683",
  "S696",
  "S697",
  "S702",
  "S710",
  "S711",
  "S716",
  "S724",
  "S725",
  "S730",
  "S738",
  "S739",
];

let seq = 0;
const mouthShape = (id: string, closed = true) => ({
  id,
  kind: "freeform",
  closed,
  color: "oklch(0.82 0.16 72)",
  strokeWidth: 3,
  filled: false,
  points: [
    { id: `${id}_p1`, x: 40, y: 45 },
    { id: `${id}_p2`, x: 50, y: 40 },
    { id: `${id}_p3`, x: 60, y: 45 },
    { id: `${id}_p4`, x: 50, y: 52 },
  ],
});

function fixture(withPaths = true) {
  seq += 1;
  const scene = defaultScene("Group E");
  const shot = scene.shots[0]!;
  const layers = [
    {
      id: `layer_vec_${seq}`,
      kind: "prop",
      name: `Vector prop ${seq}`,
      refId: null,
      x: 50,
      y: 50,
      rotation: 0,
      scale: 1,
      opacity: 100,
      blendMode: "normal",
      color: "oklch(0.82 0.16 72)",
      text: "",
      keyframes: [],
      paths: withPaths ? [mouthShape(`vec_${seq}_a`), mouthShape(`vec_${seq}_b`, false)] : [],
      visible: true,
      locked: false,
    },
  ];
  shot.layers = layers as never;
  const project = {
    meta: {
      id: `proj_shape_${seq}`,
      name: `Shape fixture ${seq}`,
      createdAt: 1,
      updatedAt: 2,
      fps: 24,
      aspect: "16:9",
      favorite: false,
      archived: false,
      thumbnail: null,
    },
    scenes: [scene],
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
  } as unknown as Parameters<typeof runAnyFeature>[1];
  saveAnimProject(project as never);
  return project;
}

type Project = ReturnType<typeof fixture>;
const layerOf = (project: Project) => project.scenes[0]!.shots[0]!.layers[0]!;

/** Everything a group E row may write, as a comparable string. */
const stateOf = (project: Project) =>
  JSON.stringify({
    paths: layerOf(project).paths,
    shapeKeys: layerOf(project).shapeKeys ?? null,
    deformers: layerOf(project).deformers ?? null,
    vecFrames: layerOf(project).vecFrames ?? null,
    face: project.characters[0]?.rig?.face ?? null,
    cues: project.characters[0]?.rig?.mouthCues ?? null,
  });

const pngOk = (body: string): boolean => {
  if (!body.startsWith("data:image/png;base64,")) return false;
  const bytes = Buffer.from(body.slice("data:image/png;base64,".length), "base64");
  if (bytes.length < 200) return false;
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!signature.every((byte, index) => bytes[index] === byte)) return false;
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  return width === 640 && height === 360;
};

/* ── 1. catalogue status ────────────────────────────────────────────── */

const catalogue = new Map<string, string>();
for (const row of STAGE2B_FEATURES) catalogue.set(row.id, row.status);
for (const row of [...STAGE3B_FEATURES, ...STAGE3D_FEATURES, ...STAGE3E_FEATURES])
  catalogue.set(row.id, row.status);
for (const id of GROUP_E) {
  check(`${id} is catalogued done`, catalogue.get(id) === "done", `status ${catalogue.get(id)}`);
  check(`${id} has a shape-row handler`, hasShapeRow(id));
}
check(
  "24 group E ids",
  GROUP_E.length === 24 && SHAPE_ROW_IDS.length === 24,
  `${SHAPE_ROW_IDS.length} handlers`,
);

/* ── 2. engine maths ────────────────────────────────────────────────── */

const pristine = fixture();
const base = layerOf(pristine);
const open = resamplePolyline(
  [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
  ],
  9,
  false,
);
check(
  "resample keeps the endpoint",
  Math.abs(open[8]!.x - 10) < 1e-6 && Math.abs(open[8]!.y - 10) < 1e-6,
);
check("resample spaces evenly", Math.abs(open[2]!.x - 5) < 0.01, `${open[2]!.x}`);

const a = mouthShape("blend_a");
const b = mouthShape("blend_b", false);
const mid = blendShapes(a as never, b as never, 0.5, "blend_mid");
check(
  "inbetween has matched anchors",
  mid.points.length === Math.max(a.points.length, b.points.length),
);
const atZero = blendShapes(a as never, b as never, 0, "blend_zero");
const near = (p: number, q: number, eps = 0.01) => Math.abs(p - q) < eps;
const aResampled = resamplePolyline(
  flattenShape(a as never, 4),
  Math.max(a.points.length, b.points.length),
  true,
);
check(
  "t=0 lands on the first drawing",
  atZero.points.every(
    (point, index) => near(point.x, aResampled[index]!.x) && near(point.y, aResampled[index]!.y),
  ),
  JSON.stringify(boundsOf(atZero.points)),
);

const keyed = applyShapeKeys(a as never, [
  { id: "k", name: "up", weight: 1, points: a.points.map((p) => ({ ...p, y: p.y - 5 })) },
]);
const baseResampled = resamplePolyline(flattenShape(a as never, 3), a.points.length, true);
check(
  "shape key at weight 1 reaches the target",
  near(boundsOf(keyed.points).y0, boundsOf(baseResampled).y0 - 5) &&
    near(boundsOf(keyed.points).x0, boundsOf(baseResampled).x0),
  `${boundsOf(keyed.points).y0} vs ${boundsOf(baseResampled).y0 - 5}`,
);
const halfKeyed = applyShapeKeys(a as never, [
  { id: "k", name: "up", weight: 0.5, points: a.points.map((p) => ({ ...p, y: p.y - 5 })) },
]);
check(
  "shape key at weight 0.5 moves half as far",
  boundsOf(halfKeyed.points).y0 < boundsOf(a.points).y0 - 1 &&
    boundsOf(halfKeyed.points).y0 > boundsOf(keyed.points).y0 + 1,
  `${boundsOf(halfKeyed.points).y0} between ${boundsOf(keyed.points).y0} and ${boundsOf(a.points).y0}`,
);

const bounds = { x0: 0, y0: 0, x1: 100, y1: 100 };
const bent = deformPoint({ x: 50, y: 100 }, { id: "d", kind: "bend", amount: 20 }, bounds);
check("bend pins the ends", Math.abs(bent.x - 50) < 1e-6, `${bent.x}`);
const bentMid = deformPoint({ x: 50, y: 75 }, { id: "d", kind: "bend", amount: 20 }, bounds);
check("bend peaks at mid height", Math.abs(bentMid.x - 52) < 1e-6, `${bentMid.x}`);
const stretched = deformPoint({ x: 50, y: 75 }, { id: "d", kind: "stretch", amount: 50 }, bounds);
check("stretch scales away from the centre", Math.abs(stretched.y - 87.5) < 1e-6, `${stretched.y}`);
const twisted = deformPoint({ x: 75, y: 50 }, { id: "d", kind: "twist", amount: 90 }, bounds);
check("twist keeps the radius", Math.abs(Math.hypot(twisted.x - 50, twisted.y - 50) - 25) < 1e-6);

const lattice = deformPoint(
  { x: 50, y: 50 },
  {
    id: "d",
    kind: "lattice",
    amount: 100,
    lattice: { cols: 2, rows: 2, offsets: Array.from({ length: 9 }, () => ({ x: 4, y: -4 })) },
  },
  bounds,
);
check(
  "lattice applies its control offset",
  Math.abs(lattice.x - 54) < 1e-6 && Math.abs(lattice.y - 46) < 1e-6,
  `${lattice.x}/${lattice.y}`,
);

const sameDeform = JSON.stringify(
  deformPoint({ x: 42, y: 61 }, { id: "d", kind: "warp", amount: 30 }, bounds),
);
check(
  "deformation is deterministic",
  sameDeform ===
    JSON.stringify(deformPoint({ x: 42, y: 61 }, { id: "d", kind: "warp", amount: 30 }, bounds)),
);

const oklch = parseColor("oklch(0.82 0.16 72)").map(Math.round);
check(
  "parses oklch",
  oklch.every((n) => n >= 0 && n <= 255) && oklch[0] !== oklch[2],
  oklch.join(","),
);
check(
  "parses hex",
  JSON.stringify(parseColor("#336699").map(Math.round)) === JSON.stringify([51, 102, 153]),
);

/* base drawing is untouched by evaluation */
const evaluated = layerShapesAt(base as never, 0);
check("evaluation returns geometry", evaluated.length === 2);
check(
  "evaluation does not mutate the drawing",
  JSON.stringify(base.paths) === JSON.stringify(pristine.scenes[0]!.shots[0]!.layers[0]!.paths),
);

/* an empty layer refuses instead of fabricating geometry */
const emptyProject = fixture(false);
const emptyBefore = String(stateOf(emptyProject));
const refused = runShapeRow("S638", emptyProject as never, {});
check(
  "deformer refuses an empty layer",
  (refused?.summary ?? "").includes("no vector drawing"),
  refused?.summary,
);
check("refusal writes nothing", String(stateOf(emptyProject)) === emptyBefore);

/* ── 3. every row through the real dispatcher ───────────────────────── */

for (const id of GROUP_E) {
  const project = fixture();
  const run = await runAnyFeature(id, project);
  check(`${id} answers`, run.ok && run.message.length > 0, run.message);
  const files = run.files ?? (run.file ? [run.file] : []);
  check(
    `${id} returns a PNG`,
    files.length > 0 && files.every((file) => pngOk(file.body)),
    `${files.length} file(s)`,
  );

  /* the run itself already writes the preview; applying must reach the same state */
  const appliedProject = fixture();
  const pristineState = stateOf(appliedProject);
  const pristinePaths = JSON.stringify(layerOf(appliedProject).paths.map((shape) => shape.points));
  const applied = await runAnyFeature(id, appliedProject);
  applied.apply?.(appliedProject as never);
  check(`${id} apply changes project data`, stateOf(appliedProject) !== pristineState);

  const once = stateOf(appliedProject);
  applied.apply?.(appliedProject as never);
  check(`${id} apply is stable`, stateOf(appliedProject) === once);

  /* deformers, shape keys and vector frames must never rewrite the drawing */
  if (id !== "S716") {
    const drawing = JSON.stringify(layerOf(appliedProject).paths.map((shape) => shape.points));
    check(`${id} leaves the drawing intact`, drawing === pristinePaths);
  }
}

/* ── 4. behaviour spot checks ───────────────────────────────────────── */

const deformCheck = fixture();
const deformRun = await runAnyFeature("S653", deformCheck);
deformRun.apply?.(deformCheck as never);
const stack = layerOf(deformCheck).deformers ?? [];
check("S653 stacks five deformers", stack.length === 5, stack.map((d) => d.kind).join(","));
check(
  "S653 stack is the one it owns",
  JSON.stringify(stack.map((d) => d.id)) ===
    JSON.stringify(["vd_bend", "vd_twist", "vd_stretch", "vd_taper", "vd_flare"]),
);
const shifted = meanShift(base.paths as never, layerShapesAt(layerOf(deformCheck) as never, 0));
check("S653 visibly moves the geometry", shifted > 1, `${shifted.toFixed(2)}%`);

const cageCheck = fixture();
const cageRun = await runAnyFeature("S668", cageCheck);
cageRun.apply?.(cageCheck as never);
const cage = (layerOf(cageCheck).deformers ?? [])[0];
check(
  "S668 sculpts a lattice control point",
  !!cage?.lattice && cage.lattice.offsets.some((offset) => offset.x !== 0 && offset.y !== 0),
);

const inbetweenCheck = fixture();
const inbetweenRun = await runAnyFeature("S365", inbetweenCheck);
inbetweenRun.apply?.(inbetweenCheck as never);
const keys = layerOf(inbetweenCheck).shapeKeys ?? [];
check(
  "S365 stores one inbetween key",
  keys.length === 1 && keys[0]!.weight === 1,
  `${keys.length}`,
);
const inbetweenShift = meanShift([base.paths[0]!] as never, [
  layerShapesAt(layerOf(inbetweenCheck) as never, 0)[0]!,
]);
check(
  "S365 draws the inbetween, not the raw path",
  inbetweenShift > 0.2,
  `${inbetweenShift.toFixed(2)}%`,
);

const frameCheck = fixture();
const frameRun = await runAnyFeature("S379", frameCheck);
frameRun.apply?.(frameCheck as never);
check(
  "S379 stores a vector frame",
  (layerOf(frameCheck).vecFrames ?? []).some((frame) => frame.frame === 0),
);
const engineRun = await runAnyFeature("S320", frameCheck);
check(
  "S320 renders several frames",
  (engineRun.files ?? []).length >= 3,
  `${(engineRun.files ?? []).length}`,
);

const lineCheck = fixture();
const lineRun = await runAnyFeature("S702", lineCheck);
lineRun.apply?.(lineCheck as never);
const lineFrames = layerOf(lineCheck).vecFrames ?? [];
check("S702 writes an inbetween series", lineFrames.length >= 5, `${lineFrames.length}`);
check(
  "S702 frames are ordered",
  lineFrames.every((frame, index) => index === 0 || frame.frame > lineFrames[index - 1]!.frame),
);

const brushCheck = fixture();
const brushRun = await runAnyFeature("S716", brushCheck);
brushRun.apply?.(brushCheck as never);
const brush = layerOf(brushCheck).paths.find((shape) => shape.id === "vec_brush_stroke");
check(
  "S716 writes a pressure stroke",
  !!brush && brush.points.length >= 6,
  `${brush?.points.length ?? 0}`,
);
check(
  "S716 pressure tapers",
  !!brush && brush.points[0]!.pressure! > brush.points[brush.points.length - 1]!.pressure!,
);

const visemeCheck = fixture();
const visemeRun = await runAnyFeature("S532", visemeCheck);
visemeRun.apply?.(visemeCheck as never);
check(
  "S532 stores every viseme key",
  (layerOf(visemeCheck).shapeKeys ?? []).length === 7,
  `${(layerOf(visemeCheck).shapeKeys ?? []).length}`,
);
check(
  "S532 writes the mouth control",
  typeof visemeCheck.characters[0]?.rig?.face?.mouthOpen === "number",
);
check("S532 writes a mouth cue", (visemeCheck.characters[0]?.rig?.mouthCues ?? []).length > 0);
const visemeOnly = fixture();
const visemeOnlyRun = await runAnyFeature("S619", visemeOnly);
visemeOnlyRun.apply?.(visemeOnly as never);
check("S619 leaves the rig alone", (visemeOnly.characters[0]?.rig?.mouthCues ?? []).length === 0);
check("S619 still keys the mouth", (layerOf(visemeOnly).shapeKeys ?? []).length === 7);

/* ── report ─────────────────────────────────────────────────────────── */

console.log(`group E checks: passed ${passed}, failed ${failures.length}`);
for (const failure of failures) console.log(`  ✗ ${failure}`);
if (failures.length) process.exitCode = 1;
