/**
 * Group F acceptance — S335, S351 (batch 2) and the 12 raster cel rows of
 * S626–S750 and S751–S775.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-cel-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzcel.mjs && node /tmp/vzcel.mjs
 *
 * The assertions are data-level: the engine's PNG decoder/inflater round-trip
 * against zlib, the brush/fill/mask/warp/trace maths, and then every row
 * through the real dispatcher — it must answer, return a decodable PNG, change
 * stored project data, and refuse (without writing) when the shot has nothing
 * to work on.
 */
import { deflateSync } from "node:zlib";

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
const { cloneLayer, cloneShot, defaultRigState, defaultScene } = await import(
  "../src/lib/animation-studio/types"
);
const { getAnimProject, saveAnimProject } = await import("../src/lib/animation-studio/store");
const { STAGE2B_FEATURES } = await import("../src/lib/vz-stage2/catalog-2");
const { STAGE3E_FEATURES } = await import("../src/lib/vz-stage3/catalog-5");
const { STAGE4A_FEATURES } = await import("../src/lib/vz-stage4/catalog-1");
const { CEL_ROW_IDS, runCelRow } = await import("../src/lib/vz-cel/rows");
const engine = await import("../src/lib/vz-cel/engine");
const {
  alignCels,
  bakeLayerFrame,
  blankImage,
  blankMask,
  blendCels,
  celInk,
  clipToMask,
  combineMasks,
  decodePng,
  encodeCel,
  ensureDrawingDoc,
  evaluateCel,
  featherMask,
  fillRegion,
  findRegions,
  fromBase64,
  inflateZlib,
  inkCentroid,
  maskCoverage,
  maskFromBase64,
  maskToBase64,
  paintMaskRegion,
  paintStroke,
  pixelPins,
  silhouetteMask,
  simplifyRing,
  solidCel,
  traceInk,
  warpByPins,
  writeCel,
} = engine;

const round2 = (n: number) => Math.round(n * 100) / 100;

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

/* ── fixture ────────────────────────────────────────────────────────── */

let seq = 0;

function strokeCel(w: number, h: number, y: number) {
  const img = blankImage(w, h);
  paintStroke(img, {
    points: [
      { x: w * 0.2, y: h * y, pressure: 0.6 },
      { x: w * 0.5, y: h * (y - 0.15), pressure: 1 },
      { x: w * 0.8, y: h * y, pressure: 0.6 },
    ],
    size: 9,
    color: "#e8c063",
    opacity: 1,
    hardness: 0.8,
  });
  return img;
}

function fixture(withDrawing = true, withCels = true) {
  seq += 1;
  const scene = defaultScene("Group F");
  const shot = scene.shots[0]!;
  shot.duration = 2;
  shot.layers = [
    {
      id: `layer_cel_${seq}`,
      kind: "drawing",
      name: `Cel layer ${seq}`,
      refId: null,
      x: 50,
      y: 50,
      rotation: 0,
      scale: 1,
      opacity: 100,
      blendMode: "normal",
      color: "#e8c063",
      text: "",
      keyframes: [],
      paths: withDrawing
        ? [
            {
              id: `vec_${seq}`,
              kind: "freeform",
              closed: false,
              color: "#e8c063",
              strokeWidth: 2,
              filled: false,
              points: [
                { id: `vec_${seq}_p1`, x: 25, y: 55 },
                { id: `vec_${seq}_p2`, x: 50, y: 35 },
                { id: `vec_${seq}_p3`, x: 75, y: 55 },
              ],
            },
          ]
        : [],
      visible: true,
      locked: false,
    },
  ] as never;
  const project = {
    meta: {
      id: `proj_cel_${seq}`,
      name: `Cel fixture ${seq}`,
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
        palette: ["#ff0000", "#00ff00", "#0000ff"],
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
  if (withCels) {
    const doc = ensureDrawingDoc(shot as never);
    writeCel(doc, 0, strokeCel(160, 90, 0.55));
    writeCel(doc, 1, strokeCel(160, 90, 0.45));
  }
  saveAnimProject(project as never);
  return project;
}

type Project = ReturnType<typeof fixture>;
const shotOf = (project: Project) => project.scenes[0]!.shots[0]!;
const docOf = (project: Project) => shotOf(project).drawing;

/** Everything a group F row may write, as a comparable string. */
const stateOf = (project: Project) =>
  JSON.stringify({
    layers: shotOf(project).layers.map((layer) => ({
      paths: layer.paths,
      vecFrames: layer.vecFrames ?? null,
    })),
    frames: docOf(project).frames,
    masks: docOf(project).masks ?? null,
    pins: docOf(project).pins ?? null,
  });

const pngOk = (body: string): boolean => {
  if (!body.startsWith("data:image/png;base64,")) return false;
  const bytes = Buffer.from(body.slice("data:image/png;base64,".length), "base64");
  if (bytes.length < 120) return false;
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!signature.every((byte, index) => bytes[index] === byte)) return false;
  return bytes.readUInt32BE(16) > 0 && bytes.readUInt32BE(20) > 0;
};

/* ── 1. catalogue status ────────────────────────────────────────────── */

const statusOf = (id: string): string | undefined => {
  const row =
    STAGE2B_FEATURES.find((feature) => feature.id === id) ??
    STAGE3E_FEATURES.find((feature) => feature.id === id) ??
    STAGE4A_FEATURES.find((feature) => feature.id === id);
  return row?.status;
};

check("S335 is done", statusOf("S335") === "done", String(statusOf("S335")));
check("S351 is done", statusOf("S351") === "done", String(statusOf("S351")));
for (const id of ["S630", "S644", "S660", "S663", "S674", "S688", "S705", "S744"]) {
  check(`${id} is done`, statusOf(id) === "done", String(statusOf(id)));
}
for (const id of ["S753", "S758", "S763", "S771"]) {
  check(`${id} is done`, statusOf(id) === "done", String(statusOf(id)));
}
check("14 group F rows", CEL_ROW_IDS.length === 14, String(CEL_ROW_IDS.length));
check(
  "every done row carries an honest note",
  [
    ...STAGE2B_FEATURES.filter((feature) => ["S335", "S351"].includes(feature.id)),
    ...STAGE3E_FEATURES.filter((feature) => CEL_ROW_IDS.includes(feature.id as never)),
    ...STAGE4A_FEATURES.filter((feature) => ["S753", "S758", "S763", "S771"].includes(feature.id)),
  ].every((feature) => (feature.note ?? "").length > 60),
);

/* ── 2. engine maths ───────────────────────────────────────────────── */

/* zlib inflate against Node's deflateSync (dynamic Huffman blocks) */
const rawSample = new Uint8Array(4096);
for (let i = 0; i < rawSample.length; i += 1) rawSample[i] = (i * 37) & 0xff;
const deflated = new Uint8Array(deflateSync(Buffer.from(rawSample)));
const inflated = inflateZlib(deflated);
check(
  "inflateZlib decodes a real zlib stream",
  inflated.length === rawSample.length && inflated.every((byte, i) => byte === rawSample[i]),
  `${inflated.length} vs ${rawSample.length}`,
);

/* PNG encode → decode round trip */
const roundTrip = solidCel(24, 16, "#336699");
const decodedRound = decodePng(encodeCel(roundTrip));
check(
  "encode/decode round trip keeps the size",
  !!decodedRound && decodedRound.w === 24 && decodedRound.h === 16,
);
check(
  "encode/decode round trip keeps the colour",
  !!decodedRound &&
    Math.round((decodedRound.data[0] ?? 0) * 255) === 51 &&
    Math.round((decodedRound.data[1] ?? 0) * 255) === 102 &&
    Math.round((decodedRound.data[2] ?? 0) * 255) === 153,
);
check("decodePng refuses a non-PNG", decodePng("data:image/png;base64,AAAA") === null);
check(
  "fromBase64 round trips",
  fromBase64(maskToBase64(new Uint8Array([1, 2, 3, 254]))).length === 4,
);

/* brush */
const canvas = blankImage(120, 80);
const emptyInk = celInk(canvas).coverage;
const touched = paintStroke(canvas, {
  points: [
    { x: 20, y: 40 },
    { x: 100, y: 40 },
  ],
  size: 10,
  color: "#ffffff",
  opacity: 1,
  hardness: 0.9,
});
check("brush paints pixels", touched > 0 && celInk(canvas).coverage > emptyInk);
check(
  "brush reports the pixels it touched",
  touched === celInk(canvas).coverage || touched >= celInk(canvas).coverage,
);
const erased = paintStroke(canvas, {
  points: [
    { x: 20, y: 40 },
    { x: 100, y: 40 },
  ],
  size: 20,
  color: "#000000",
  opacity: 1,
  hardness: 0.9,
  erase: true,
});
check("brush erases pixels", erased > 0 && celInk(canvas).coverage < touched);

/* mask channel */
const maskSize = { w: 60, h: 40 };
const mask = blankMask(maskSize.w, maskSize.h);
const maskPainted = paintMaskRegion(
  mask,
  maskSize,
  "ellipse",
  { x: 10, y: 10 },
  { x: 90, y: 90 },
  1,
);
check("mask region paints pixels", maskPainted > 0 && maskCoverage(mask) > 0);
const feathered = featherMask(mask, maskSize.w, maskSize.h, 3);
const partial = [...feathered].filter((value) => value > 0 && value < 255).length;
check("feather produces partial coverage", partial > 0, String(partial));
check(
  "mask base64 round trips at the right size",
  maskFromBase64(maskToBase64(mask), maskSize.w, maskSize.h)?.length === maskSize.w * maskSize.h,
);
check("mask base64 rejects a wrong size", maskFromBase64(maskToBase64(mask), 10, 10) === null);
const combinedAdd = combineMasks(mask, silhouetteMask(solidCel(60, 40, "#ffffff")), "add");
const combinedSub = combineMasks(mask, silhouetteMask(solidCel(60, 40, "#ffffff")), "subtract");
check(
  "mask combine modes differ",
  maskCoverage(combinedAdd) > maskCoverage(combinedSub),
  `${maskCoverage(combinedAdd)} vs ${maskCoverage(combinedSub)}`,
);
const clipped = solidCel(60, 40, "#ffffff");
const cut = clipToMask(clipped, mask);
check("clipToMask cuts the cel", cut > 0 && celInk(clipped).coverage < 60 * 40);
const clippedTwice = solidCel(60, 40, "#ffffff");
clipToMask(clippedTwice, mask, true);
check("inverted clip keeps the outside", celInk(clippedTwice).coverage < 60 * 40);

/* flood fill + regions */
const twoColour = blankImage(48, 32);
for (let y = 0; y < 32; y += 1) {
  for (let x = 0; x < 48; x += 1) {
    const at = (y * 48 + x) * 4;
    const left = x < 24;
    twoColour.data[at] = left ? 1 : 0;
    twoColour.data[at + 1] = left ? 0 : 1;
    twoColour.data[at + 2] = 0;
    twoColour.data[at + 3] = 1;
  }
}
const regions = findRegions(twoColour, 0.1, 8);
check("region scan finds both halves", regions.length === 2, String(regions.length));
check("regions are sorted by area", (regions[0]?.area ?? 0) >= (regions[1]?.area ?? 0));
const filled = fillRegion(twoColour, regions[0]!, "#112233", 0.3);
check("region fill paints its pixels", filled > 0);
check(
  "region fill changes the colour",
  Math.round((twoColour.data[(regions[0]!.seed.y * 48 + regions[0]!.seed.x) * 4] ?? 0) * 255) ===
    17,
  String(
    Math.round((twoColour.data[(regions[0]!.seed.y * 48 + regions[0]!.seed.x) * 4] ?? 0) * 255),
  ),
);
const floodTarget = blankImage(32, 32);
for (let i = 0; i < 32 * 32; i += 1) {
  floodTarget.data[i * 4 + 3] = 1;
  floodTarget.data[i * 4] = 0.5;
}
const floodPixels = engine.floodFill(floodTarget, { x: 4, y: 4 }, "#ff8800", 0.05, 1);
check("flood fill covers the whole plate", floodPixels === 32 * 32, String(floodPixels));

/* puppet pins */
const pinSource = blankImage(64, 48);
for (let y = 20; y < 28; y += 1) {
  for (let x = 20; x < 44; x += 1) {
    const at = (y * 64 + x) * 4;
    pinSource.data[at] = 1;
    pinSource.data[at + 1] = 1;
    pinSource.data[at + 2] = 1;
    pinSource.data[at + 3] = 1;
  }
}
const identity = warpByPins(pinSource, [{ x: 32, y: 24, dx: 0, dy: 0, radius: 30 }]);
check("a zero-offset pin does not move pixels", identity.moved === 0);
const pulled = warpByPins(pinSource, [{ x: 32, y: 24, dx: 10, dy: 0, radius: 30 }]);
check("a pin moves pixels", pulled.moved > 0 && pulled.maxShift > 1, String(pulled.maxShift));
const sourceCentroid = inkCentroid(pinSource)!;
const warpedCentroid = inkCentroid(pulled.img)!;
check(
  "a pin shifts the ink",
  !!warpedCentroid && warpedCentroid.x - sourceCentroid.x > 1,
  `${round2(warpedCentroid.x - sourceCentroid.x)} px`,
);
const storedPins = pixelPins([{ id: "p", frame: 0, x: 50, y: 50, tx: 10, ty: 0, radius: 40 }], {
  w: 100,
  h: 100,
});
check("stored pins convert from stage-%", storedPins[0]!.dx === 10 && storedPins[0]!.radius === 40);

/* trace + simplify */
const disc = blankImage(48, 48);
for (let y = 0; y < 48; y += 1) {
  for (let x = 0; x < 48; x += 1) {
    if ((x - 24) ** 2 + (y - 24) ** 2 > 15 ** 2) continue;
    const at = (y * 48 + x) * 4;
    disc.data[at] = 1;
    disc.data[at + 1] = 1;
    disc.data[at + 2] = 1;
    disc.data[at + 3] = 1;
  }
}
const rings = traceInk(disc);
check("traceInk finds one contour", rings.length === 1, String(rings.length));
check("the contour has enough points", (rings[0]?.length ?? 0) > 8);
const simplified = simplifyRing([...rings[0]!, rings[0]![0]!], 2);
check(
  "simplify removes points",
  simplified.length < (rings[0]?.length ?? 0),
  `${simplified.length}`,
);

/* blend + thumbnail + evaluation */
const a = strokeCel(80, 48, 0.4);
const b = strokeCel(80, 48, 0.6);
const aligned = alignCels(a, b);
const mid = blendCels(a, b, 0.5, aligned);
check("blended cel has ink", celInk(mid).coverage > 0);
check(
  "blended cel is neither source frame",
  encodeCel(mid) !== encodeCel(a) && encodeCel(mid) !== encodeCel(b),
);
check("blend returns a new image", mid !== a && mid !== b && mid.w === a.w && mid.h === a.h);
check("ink centroid is inside the cel", !!inkCentroid(a));
check(
  "baking a vector layer produces ink",
  bakeLayerFrame(shotOf(fixture()).layers[0]!, 0, { w: 80, h: 48 }).coverage > 0,
);

/* ── 3. every row through the real dispatcher ──────────────────────── */

/* Painting rows add a pass on each run (a stroke is composited, not replaced). */
const ADDITIVE = new Set(["S335", "S660", "S763"]);

for (const id of CEL_ROW_IDS) {
  const project = fixture();
  const run = await runAnyFeature(id, project);
  check(`${id} answers`, run.ok && run.message.length > 0, run.message);
  const files = run.files ?? (run.file ? [run.file] : []);
  check(
    `${id} returns a PNG`,
    files.length > 0 && files.every((file) => pngOk(file.body)),
    `${files.length} file(s)`,
  );

  const appliedProject = fixture();
  const pristine = stateOf(appliedProject);
  const applied = await runAnyFeature(id, appliedProject);
  applied.apply?.(appliedProject as never);
  check(`${id} apply changes project data`, stateOf(appliedProject) !== pristine);
  if (!ADDITIVE.has(id)) {
    const once = stateOf(appliedProject);
    applied.apply?.(appliedProject as never);
    check(`${id} apply is stable`, stateOf(appliedProject) === once);
  }
}

/* ── 4. behaviour spot checks ─────────────────────────────────────── */

/* S351 renders every frame */
const raster = fixture();
(await runAnyFeature("S351", raster)).apply?.(raster as never);
check(
  "S351 writes one cel per frame",
  docOf(raster).frames.length === 8,
  String(docOf(raster).frames.length),
);
check(
  "S351 cels carry ink",
  docOf(raster).frames.every((cel) => {
    const img = decodePng(cel.dataUrl);
    return !!img && celInk(img).coverage > 0;
  }),
);

/* S660 paints more ink each run */
const paint = fixture();
const beforePaint = celInk(decodePng(docOf(paint).frames[0]!.dataUrl)!).coverage;
(await runAnyFeature("S660", paint, { text: "0 10 10 70 70 6" })).apply?.(paint as never);
const afterPaint = celInk(decodePng(docOf(paint).frames[0]!.dataUrl)!).coverage;
check("S660 paints into the cel", afterPaint > beforePaint, `${beforePaint} → ${afterPaint}`);

/* S663 stores a mask, not destructive pixels */
const masking = fixture();
const storedBefore = docOf(masking).frames[0]!.dataUrl;
(await runAnyFeature("S663", masking, { text: "0 30 30 70 70 4" })).apply?.(masking as never);
check("S663 stores a mask channel", (docOf(masking).masks ?? []).length === 1);
check("S663 leaves the stored cel untouched", docOf(masking).frames[0]!.dataUrl === storedBefore);
const evaluatedMasked = evaluateCel(docOf(masking), 0)!;
check("S663 changes what is drawn", evaluatedMasked.dataUrl !== storedBefore);

/* S771 stores pins and the evaluated cel differs */
const puppet = fixture();
const puppetBefore = docOf(puppet).frames[0]!.dataUrl;
(await runAnyFeature("S771", puppet, { text: "18 0 45" })).apply?.(puppet as never);
check("S771 stores a pin", (docOf(puppet).pins ?? []).length === 1);
check("S771 does not rewrite the stored cel", docOf(puppet).frames[0]!.dataUrl === puppetBefore);
check("S771 changes the evaluated cel", evaluateCel(docOf(puppet), 0)!.dataUrl !== puppetBefore);

/* evaluateCel is the single source the stage/thumbnails read */
const clean = fixture();
check(
  "evaluateCel returns the stored cel when nothing is pinned",
  evaluateCel(docOf(clean), 0)!.dataUrl === docOf(clean).frames[0]!.dataUrl,
);

/* S758 inbetweens two cels, S674 traces them */
const inbetween = fixture();
(await runAnyFeature("S758", inbetween, { text: "0.5 2" })).apply?.(inbetween as never);
check("S758 writes the inbetween cel", !!docOf(inbetween).frames.find((cel) => cel.frame === 2));
const traced = fixture();
(await runAnyFeature("S674", traced, { text: "0.5 2" })).apply?.(traced as never);
check(
  "S674 stores an inbetween vector frame",
  (shotOf(traced).layers[0]!.vecFrames ?? []).length === 1,
);

/* S763 detects raster regions */
const regionsProject = fixture();
const regionsRun = await runAnyFeature("S763", regionsProject, { text: "0 0.15" });
check("S763 reports detected regions", /region/i.test(regionsRun.message), regionsRun.message);

/* S753 keeps its cels idempotent */
const workspace = fixture();
(await runAnyFeature("S753", workspace, { text: "8" })).apply?.(workspace as never);
const workspaceCels = docOf(workspace).frames.length;
(await runAnyFeature("S753", workspace, { text: "4" })).apply?.(workspace as never);
check(
  "S753 keeps existing cels",
  docOf(workspace).frames.length === workspaceCels,
  `${workspaceCels}`,
);

/* ── 4b. duplication and reload keep every per-frame field ─────────── */

const source = fixture();
const srcShot = shotOf(source) as never as {
  layers: Array<Record<string, unknown>>;
  drawing: Record<string, unknown>;
};
const srcLayer = srcShot.layers[0] as unknown as Record<string, any>;
const srcPaths = srcLayer.paths as Array<Record<string, any>>;
srcLayer.shapeKeys = [
  {
    id: "sk_src",
    name: "Open mouth",
    points: srcPaths[0]!.points.map((p: Record<string, number>) => ({ ...p, y: p.y - 5 })),
    weight: 0.6,
  },
];
srcLayer.deformers = [
  {
    id: "dfm_src",
    kind: "bend",
    amount: 25,
    lattice: {
      cols: 1,
      rows: 1,
      offsets: [
        { x: 0, y: 0 },
        { x: 2, y: 1 },
        { x: -1, y: 3 },
        { x: 0, y: 0 },
      ],
    },
  },
];
srcLayer.vecFrames = [{ frame: 0, shapes: [{ ...srcPaths[0]!, id: "vf_shape" }] }];
const srcDoc = srcShot.drawing as Record<string, any>;
srcDoc.masks = [{ frame: 0, w: 8, h: 8, alpha: maskToBase64(blankMask(8, 8, 1)), feather: 2 }];
srcDoc.pins = [{ id: "pin_src", frame: 0, x: 40, y: 50, tx: 44, ty: 48, radius: 20 }];

const copyLayer = cloneLayer(srcLayer as never, "Copy") as unknown as Record<string, any>;
check("cloned layer keeps its shape keys", copyLayer.shapeKeys?.length === 1);
check("cloned layer keeps its deformers", copyLayer.deformers?.length === 1);
check("cloned layer keeps its vector frames", copyLayer.vecFrames?.length === 1);
check("cloned shape key gets a fresh id", copyLayer.shapeKeys[0].id !== "sk_src");
check(
  "cloned deformer lattice is not shared",
  copyLayer.deformers[0].lattice.offsets[1] !== srcLayer.deformers[0].lattice.offsets[1],
);
check(
  "cloned vector frame gets fresh shape ids",
  copyLayer.vecFrames[0].shapes[0].id !== "vf_shape",
);
copyLayer.vecFrames[0].shapes[0].points[0].x = 99;
check(
  "editing a clone's vector frame leaves the original alone",
  srcLayer.vecFrames[0].shapes[0].points[0].x === 25,
  String(srcLayer.vecFrames[0].shapes[0].points[0].x),
);
copyLayer.shapeKeys[0].points[0].x = 88;
check(
  "editing a clone's shape key leaves the original alone",
  srcLayer.shapeKeys[0].points[0].x === 25,
);

const copyShot = cloneShot(srcShot as never, "Copy") as unknown as Record<string, any>;
check("cloned shot keeps masks", copyShot.drawing.masks?.length === 1);
check("cloned shot keeps pins", copyShot.drawing.pins?.length === 1);
check("cloned shot gives pins fresh ids", copyShot.drawing.pins[0].id !== "pin_src");
check("cloned shot keeps layer shape keys", copyShot.layers[0].shapeKeys?.length === 1);
check(
  "cloned shot deep-copies layer vector frames",
  copyShot.layers[0].vecFrames[0].shapes[0].id !== "vf_shape",
);
copyShot.drawing.masks[0].alpha = "changed";
check("editing a clone's mask leaves the original alone", srcDoc.masks[0].alpha !== "changed");

/* A save → reopen round trip must not drop the group F fields either. */
saveAnimProject(source as never);
const reopened = getAnimProject((source as { meta: { id: string } }).meta.id)!;
const reopenedDoc = reopened.scenes[0]!.shots[0]!.drawing;
check("masks survive a reopen", reopenedDoc.masks?.[0]?.feather === 2);
check("pins survive a reopen", reopenedDoc.pins?.[0]?.id === "pin_src");
check(
  "layer vector frames survive a reopen",
  (reopened.scenes[0]!.shots[0]!.layers[0]!.vecFrames ?? []).length === 1,
);

/* ── 5. refusals ─────────────────────────────────────────────────── */

/* A project with no scene at all: every row must refuse and write nothing. */
for (const id of CEL_ROW_IDS) {
  const empty = JSON.parse(JSON.stringify(fixture(false, false))) as Project;
  empty.scenes = [];
  const before = JSON.stringify(empty);
  const result = runCelRow(id, empty as never, {});
  check(
    `${id} refuses an empty project`,
    !!result && /has no |Need /i.test(result.summary),
    result?.summary,
  );
  check(`${id} refusal writes nothing`, JSON.stringify(empty) === before);
}

/* A shot with no drawing and no cel still refuses to fabricate pixels. */
const bare = fixture(false, false);
const bareResult = runCelRow("S351", bare as never, {});
check(
  "S351 refuses without a drawing",
  /has no vector drawing/i.test(bareResult!.summary),
  bareResult?.summary,
);

/* ── report ───────────────────────────────────────────────────────── */

console.log(`\ngroup F raster paint / cel canvas: ${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const failure of failures) console.log(`  ✗ ${failure}`);
  process.exitCode = 1;
}
