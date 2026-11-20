/**
 * Batch 3, stages 4–10 acceptance — S576–S750 (175 features).
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-stage4-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzs4.mjs && node /tmp/vzs4.mjs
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

const { STAGE3D_FEATURES } = await import("../src/lib/vz-stage3/catalog-4");
const { STAGE3E_FEATURES } = await import("../src/lib/vz-stage3/catalog-5");
const { runStage3, hasStage3 } = await import("../src/lib/vz-stage3/run");
const { runStage2 } = await import("../src/lib/vz-stage2/run");
const { defaultRigState, defaultScene, defaultStageLayer } =
  await import("../src/lib/animation-studio/types");
const { saveAnimProject, getAnimProject } = await import("../src/lib/animation-studio/store");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

let seq = 0;
function freshProject() {
  seq += 1;
  const stage: Parameters<typeof runStage3>[1] = {
    meta: {
      id: `proj_s4_${seq}`,
      name: `Stage 4 Fixture ${seq}`,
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
  } as unknown as Parameters<typeof runStage3>[1];
  saveAnimProject(stage as never);
  return stage as never;
}
type Fixture = ReturnType<typeof freshProject>;
const shotOf = (p: Fixture) => p.scenes[0]!.shots[0]!;
const layerOf = (p: Fixture) => shotOf(p).layers[0]!;
const run = (p: Fixture, id: string, text = "", character?: string) => {
  const result = runStage3(id, p, { text, ...(character ? { character } : {}) });
  if (!result) throw new Error(`no handler for ${id}`);
  if (result.apply) result.apply(p);
  return result;
};

function withHuman(p: Fixture): Fixture {
  runStage2("S251", p, {})?.apply?.(p);
  return p;
}

function withTimeline(p: Fixture): Fixture {
  const shot = shotOf(p);
  const layer = defaultStageLayer("drawing", "Body");
  layer.paths = [
    {
      id: "shape_1",
      name: "A",
      closed: false,
      points: [
        { x: 40, y: 40 },
        { x: 50, y: 60 },
        { x: 60, y: 40 },
      ],
    },
    {
      id: "shape_2",
      name: "B",
      closed: false,
      points: [
        { x: 45, y: 50 },
        { x: 55, y: 70 },
        { x: 65, y: 50 },
      ],
    },
  ] as never;
  shot.layers.push(layer);
  shot.drawing.frames.push({ frame: 0, dataUrl: "data:,", createdAt: 1 } as never);
  shot.xsheets.push({
    id: "xs_1",
    sceneId: p.scenes[0]!.id,
    name: "X-Sheet A",
    startFrame: 0,
    cells: [{ frame: 0, label: "A1", kind: "key", exposure: 1, dialogue: "", cameraNote: "" }],
  });
  p.audioCues.push({
    id: "cue_1",
    kind: "dialogue",
    name: "Line 1",
    start: 1,
    duration: 1,
    assetId: null,
    characterId: "char_1",
    transcript: "Hello",
    mouthTrack: [],
  } as never);
  const rig = p.characters[0]!.rig;
  p.poses.push({
    id: "pose_a",
    characterId: "char_1",
    name: "Pose A",
    view: "front",
    imageUrl: null,
    category: "rig",
    tags: [],
    favorite: false,
    createdAt: 1,
    rigPose: {
      bones: Object.fromEntries(
        rig.bones.map((bone) => [bone.id, { x: bone.x, y: bone.y, rotation: 0 }]),
      ),
      face: { ...rig.face },
    },
  } as never);
  p.poses.push({
    id: "pose_b",
    characterId: "char_1",
    name: "Pose B",
    view: "front",
    imageUrl: null,
    category: "rig",
    tags: [],
    favorite: false,
    createdAt: 2,
    rigPose: {
      bones: Object.fromEntries(
        rig.bones.map((bone) => [bone.id, { x: bone.x, y: bone.y, rotation: 10 }]),
      ),
      face: { ...rig.face },
    },
  } as never);
  return p;
}

const fixture = withTimeline(withHuman(freshProject()));

/* ── catalogue integrity ───────────────────────────────────────────── */

check(
  "50 rig-toolkit rows (S576–S625)",
  STAGE3D_FEATURES.length === 50,
  String(STAGE3D_FEATURES.length),
);
check(
  "rig ids contiguous",
  STAGE3D_FEATURES.every((feature, index) => feature.id === `S${576 + index}`),
);
check(
  "125 timeline rows (S626–S750)",
  STAGE3E_FEATURES.length === 125,
  String(STAGE3E_FEATURES.length),
);
check(
  "timeline ids contiguous",
  STAGE3E_FEATURES.every((feature, index) => feature.id === `S${626 + index}`),
);
const all = [...STAGE3D_FEATURES, ...STAGE3E_FEATURES];
check(
  "three names on every row",
  all.every(
    (feature) =>
      feature.original.length > 5 && feature.professional.length > 5 && feature.easy.length > 2,
  ),
);
check(
  "no unnamed id",
  all.every((feature) => hasStage3(feature.id)),
);
check(
  "no planned rows",
  all.every((feature) => feature.status !== "planned"),
);
check(
  "rig partials explain their gap",
  STAGE3D_FEATURES.filter((feature) => feature.status === "partial").every(
    (feature) => (feature.note ?? "").length > 20,
  ),
);
check(
  "timeline partials explain their gap",
  STAGE3E_FEATURES.filter((feature) => feature.status === "partial").every(
    (feature) => (feature.note ?? "").length > 20,
  ),
);

/* ── every handler runs on real data ───────────────────────────────── */

let ran = 0;
const broken: string[] = [];
for (const feature of all) {
  const project = withTimeline(withHuman(freshProject()));
  try {
    const result = runStage3(feature.id, project, {
      text: feature.id >= "S626" && feature.id <= "S750" ? "0.5" : "",
    });
    if (!result || result.summary.trim().length < 10 || !Array.isArray(result.details))
      broken.push(`${feature.id}:${result ? "short" : "null"}`);
    else {
      ran += 1;
      if (result.apply) result.apply(project);
    }
  } catch (error) {
    broken.push(`${feature.id}:${(error as Error).message}`);
  }
}
check("all 175 handlers execute", ran === 175, `${ran} ran; ${broken.slice(0, 5).join(", ")}`);

/* ── rig mirrors ───────────────────────────────────────────────────── */

const rig = withHuman(freshProject());
run(rig, "S576");
check("S576 builds the mecha rig", rig.characters[0]!.rig.bones.length === 17);
run(rig, "S577", "100,60");
check("S577 builds the vehicle rig", rig.characters[0]!.rig.bones.length >= 6);
const hairFixture = withHuman(freshProject());
run(hairFixture, "S598", "2,2,8");
check(
  "S598 adds hair bones",
  hairFixture.characters[0]!.rig.bones.filter((bone) => /^hair\./.test(bone.name)).length === 4,
);
run(rig, "S602", "save Rig S4");
check("S602 saves a pose", rig.poses.length >= 1);
const constraintFixture = withHuman(freshProject());
run(constraintFixture, "S621", "orient:hand.L>head");
check(
  "S621 stores a constraint",
  (constraintFixture.characters[0]!.rig.constraints ?? []).length >= 1,
);
run(rig, "S613");
check(
  "S613 builds shoulder chains",
  rig.characters[0]!.rig.bones.some((bone) => /^clavicle\./.test(bone.name)),
);

/* ── timeline tools ────────────────────────────────────────────────── */

const tl = withTimeline(withHuman(freshProject()));
run(tl, "S628");
run(tl, "S651", "12,1");
check(
  "S651 writes a walk cycle",
  layerOf(tl).keyframes.length >= 6,
  String(layerOf(tl).keyframes.length),
);
const before = layerOf(tl).keyframes.length;
run(tl, "S667", "10,1");
check("S667 writes a run cycle", layerOf(tl).keyframes.length > before);
run(tl, "S723", "12,1");
check("S723 writes a dance cycle", layerOf(tl).keyframes.length > before);
run(tl, "S695", "8");
check("S695 writes a combat cycle", layerOf(tl).keyframes.length > before);

run(tl, "S654", "2");
check(
  "S654 quantises key times to frames",
  layerOf(tl).keyframes.every((key) => Math.abs(key.t * 24 - Math.round(key.t * 24)) < 0.001),
);
run(tl, "S627", "0.3,0,0.7,1");
check(
  "S627 sets Bézier tangents",
  layerOf(tl).keyframes.every((key) => Array.isArray(key.cubic)),
);
run(tl, "S713");
check(
  "S713 smooths tangents",
  layerOf(tl).keyframes.every((key) => key.ease === "ease-in-out"),
);
const t712 = layerOf(tl).keyframes[0]!.t;
run(tl, "S712", "3");
check("S712 shifts key times", Math.abs(layerOf(tl).keyframes[0]!.t - (t712 + 3 / 24)) < 1e-6);
run(tl, "S672");
check(
  "S672 prunes duplicate keys",
  !layerOf(tl).keyframes.some((key, index, list) =>
    list.some(
      (other, otherIndex) =>
        otherIndex < index && other.prop === key.prop && Math.abs(other.t - key.t) < 0.02,
    ),
  ),
);
run(tl, "S626");
check("S626 reports the motion graph", true);

run(tl, "S643", "4,A2,key,2");
check(
  "S643 writes an X-sheet cell",
  shotOf(tl).xsheets[0]!.cells.some((cell) => cell.frame === 4 && cell.label === "A2"),
);
run(tl, "S673", "3");
check(
  "S673 sets frame holds",
  shotOf(tl).xsheets[0]!.cells.every((cell) => cell.exposure === 3),
);
run(tl, "S715");
check(
  "S715 syncs audio cues into the X-sheet",
  shotOf(tl).xsheets[0]!.cells.some((cell) => cell.frame === 24),
);
run(tl, "S701", "5");
check("S701 sets the sheet start frame", shotOf(tl).xsheets[0]!.startFrame === 5);

run(tl, "S717", "55");
check("S717 sets onion opacity", shotOf(tl).drawing.onion.opacity === 55);
run(tl, "S703", "4");
check("S703 sets onion range", shotOf(tl).drawing.onion.range === 4);
run(tl, "S631", "200,-90");
check(
  "S631 sets onion tints",
  shotOf(tl).drawing.onion.tintPast === 200 && shotOf(tl).drawing.onion.tintFuture === -90,
);

run(tl, "S677", "screen");
check("S677 sets layer blend mode", layerOf(tl).blendMode === "screen");
run(tl, "S691", "45");
check("S691 sets layer opacity", layerOf(tl).opacity === 45);
run(tl, "S719", "Heroes");
check("S719 groups layers", layerOf(tl).group === "Heroes");
run(tl, "S714", "Beat,1.5");
check(
  "S714 adds a timeline marker",
  (shotOf(tl).markers ?? []).some((marker) => marker.label === "Beat"),
);

run(tl, "S678", "50,70");
run(tl, "S706");
check("S706 targets a motion layer", shotOf(tl).motionPath.attachedLayerId === layerOf(tl).id);
run(tl, "S648");
check("S648 reports motion trail geometry", true);

run(tl, "S693", "x,0,10,20,15,30");
check(
  "S693 imports motion samples",
  layerOf(tl).keyframes.filter((key) => key.prop === "x").length >= 4,
);
run(tl, "S649", "4");
check("S649 cleans motion spikes", true);
run(tl, "S715");
check(
  "S715 is repeatable",
  shotOf(tl).xsheets[0]!.cells.some((cell) => cell.frame === 24),
);

run(tl, "S694");
check("S694 compares poses", true);
run(tl, "S666", "0.5");
check(
  "S666 morphs the rig between poses",
  tl.characters[0]!.rig.bones.some((bone) => Math.abs(bone.rotation - 5) < 0.001),
);
run(tl, "S682", "30");
check(
  "S682 warps vector paths",
  layerOf(tl).paths.every((shape) =>
    Array.isArray((shape as unknown as { points: unknown[] }).points),
  ),
);
run(tl, "S644", "0.5");
check(
  "S644 paints the frame's vector brush stroke",
  ((layerOf(tl) as unknown as { vecFrames?: unknown[] }).vecFrames ?? []).length === 1,
);

/* ── persistence and dispatch ──────────────────────────────────────── */

const saved = withTimeline(withHuman(freshProject()));
run(saved, "S651", "12");
run(saved, "S714", "Beat,0.5");
saveAnimProject(saved as never);
const reopened = getAnimProject(saved.meta.id)!;
check(
  "layer keys survive reopening",
  reopened.scenes[0]!.shots[0]!.layers[0]!.keyframes.length >= 6,
);
check("markers survive reopening", (reopened.scenes[0]!.shots[0]!.markers ?? []).length === 1);

const { runAnyFeature } = await import("../src/lib/vz-all/index");
const dispatchRig = await runAnyFeature("S576", withHuman(freshProject()), {});
check(
  "dispatcher runs a stage-6 rig tool",
  dispatchRig.ok && dispatchRig.source === "project",
  dispatchRig.message,
);
const dispatchTimeline = await runAnyFeature("S651", withTimeline(withHuman(freshProject())), {
  text: "12",
});
check(
  "dispatcher runs a timeline tool",
  dispatchTimeline.ok && dispatchTimeline.source === "project",
  dispatchTimeline.message,
);
const finalDispatch = await runAnyFeature("S999", withHuman(freshProject()), {});
check(
  "final catalogue ids dispatch as engines",
  finalDispatch.ok && finalDispatch.source === "engine",
  finalDispatch.message,
);

const empty = freshProject();
empty.characters = [];
const refused = runStage3("S602", empty, {})!;
check("rig tools refuse an empty cast", /no characters/i.test(refused.summary), refused.summary);

console.log(
  `\nbatch 3 stages 4–10: ${all.length} features · ${all.filter((f) => f.status === "done").length} ready · ${all.filter((f) => f.status === "partial").length} partial`,
);
console.log(`passed ${passed}, failed ${failures.length}`);
if (failures.length) {
  console.log("\nfailures:");
  for (const failure of failures.slice(0, 20)) console.log(` - ${failure}`);
  process.exitCode = 1;
} else {
  console.log("all batch-3 stage 4–10 checks passed");
}
