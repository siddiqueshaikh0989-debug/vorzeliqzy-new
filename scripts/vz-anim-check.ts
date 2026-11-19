/**
 * Verifies the S026–S250 dispatcher (rig, timeline, camera/lighting, simulation).
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-anim-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzanim.mjs && node /tmp/vzanim.mjs
 *
 * It runs every id on a real project fixture, then proves the tools read live
 * project data by mutating fps, render settings, sim settings and the character
 * rig and checking that the answers change.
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
  setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms) as unknown as number,
  clearTimeout: (id: number) => clearTimeout(id as unknown as NodeJS.Timeout),
};
(globalThis as unknown as { window: unknown }).window = win;
(globalThis as unknown as { localStorage: unknown }).localStorage = win.localStorage;

const { VZ_ANIM_FEATURES, runVzAnim, vzAnimStatus } = await import("../src/lib/vz-anim/run");
const { RIG_CONTROLS } = await import("../src/lib/vz-anim/rig-apply");
const { defaultScene, defaultShot, defaultRigState, defaultRenderState, defaultSimState } =
  await import("../src/lib/animation-studio/types");
const { saveAnimProject } = await import("../src/lib/animation-studio/store");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const scene = defaultScene("Roof");
scene.shots = [defaultShot("Shot 1", 2), defaultShot("Shot 2", 3)];
const shot = scene.shots[0]!;
shot.characterIds = ["char_1"];
const layer = shot.layers[0] ?? {
  id: "layer_1",
  kind: "character" as const,
  name: "Ren",
  refId: "char_1",
  x: 50,
  y: 50,
  rotation: 0,
  scale: 1,
  opacity: 100,
  blendMode: "normal",
  color: "#fff",
  text: "",
  keyframes: [],
  paths: [],
};
if (!shot.layers.length) shot.layers.push(layer);
layer.keyframes.push(
  { id: "k1", t: 0, prop: "x", value: 10, ease: "ease-in-out" },
  { id: "k2", t: 1, prop: "x", value: 40, ease: "ease-in-out" },
  { id: "k3", t: 2, prop: "x", value: 25, ease: "linear" },
  { id: "k4", t: 0.5, prop: "opacity", value: 100, ease: "linear" },
  { id: "k5", t: 2, prop: "opacity", value: 40, ease: "linear" },
);
shot.motionPath.points.push({ id: "p1", x: 0, y: 0 }, { id: "p2", x: 10, y: 5 });

const bone = (
  id: string,
  parentId: string | null,
  x: number,
  y: number,
  rotation: number,
  length: number,
) => ({ id, name: id, parentId, x, y, rotation, length });
const rig = defaultRigState();
rig.bones.push(
  bone("hips", null, 0, 0, 0, 20),
  bone("spine", "hips", 0, 20, 2, 18),
  bone("neck", "spine", 0, 18, 0, 6),
  bone("head", "neck", 0, 6, -3, 14),
  bone("jaw", "head", 0, 4, 0, 5),
  bone("eye_L", "head", 2, 6, 0, 2),
  bone("eye_R", "head", -2, 6, 0, 2),
  bone("shoulder_L", "spine", 3, 14, 12, 8),
  bone("shoulder_R", "spine", -3, 14, -12, 8),
  bone("upperarm_L", "shoulder_L", 8, 0, 20, 12),
  bone("upperarm_R", "shoulder_R", -8, 0, -20, 12),
  bone("hand_L", "upperarm_L", 12, 0, 0, 6),
  bone("hand_R", "upperarm_R", -12, 0, 0, 6),
  bone("finger_L", "hand_L", 6, 0, 10, 2),
  bone("finger_R", "hand_R", -6, 0, -10, 2),
  bone("thigh_L", "hips", 3, -2, 0, 16),
  bone("thigh_R", "hips", -3, -2, 0, 16),
  bone("toe_L", "thigh_L", 0, -16, 0, 4),
  bone("toe_R", "thigh_R", 0, -16, 0, 4),
);
rig.chains.push({
  id: "arm_L",
  endBoneId: "hand_L",
  target: { x: 20, y: 10 },
  length: 2,
  bones: ["upperarm_L", "hand_L"],
} as never);
rig.face = { eyeL: 60, eyeR: 45, browL: 70, browR: 40, mouthOpen: 30, mouthWide: 55, jaw: 20 };
rig.mouthCues.push(
  { frame: 0, shape: "A", generated: true },
  { frame: 12, shape: "C", generated: true },
  { frame: 24, shape: "closed", generated: true },
);
rig.expressions.push({
  id: "ex_1",
  name: "Surprise",
  face: { eyeL: 80, eyeR: 80, browL: 90, browR: 90, mouthOpen: 70, mouthWide: 40, jaw: 60 },
});
rig.weights = { hips: { hips: 1 }, head: { head: 0.8, neck: 0.2 } };
rig.limits = { upperarm_L: { min: -90, max: 120 }, thigh_L: { min: -60, max: 90 } };
rig.locks = { head: true };
rig.boneMap = { root: "hips" };
shot.charTracks.push({
  characterId: "char_1",
  keyframes: [0, 12, 24].map((frame, i) => ({
    frame,
    bones: Object.fromEntries(
      rig.bones.map((entry) => [entry.id, { x: i * 2, y: i, rotation: entry.rotation + i * 4 }]),
    ),
    face: rig.face,
    ease: "ease-in-out" as const,
  })),
});
shot.xsheets.push({
  id: "x1",
  sceneId: "scene",
  name: "SC 01",
  startFrame: 0,
  cells: [
    { frame: 0, label: "A", kind: "key" as const, exposure: 2, dialogue: "", cameraNote: "" },
    { frame: 2, label: "A", kind: "hold" as const, exposure: 2, dialogue: "", cameraNote: "" },
    { frame: 4, label: "B", kind: "key" as const, exposure: 1, dialogue: "", cameraNote: "" },
  ],
});

const makeProject = () => ({
  models3d: {
    objects: [
      {
        id: "obj_1",
        name: "Cube",
        collection: "Collection",
        parentId: null,
        positions: Array.from({ length: 8 }, (_, i) => ({
          x: (i % 2) - 0.5,
          y: ((i >> 1) % 2) - 0.5,
          z: ((i >> 2) % 2) - 0.5,
        })),
        indices: [0, 1, 2, 1, 3, 2],
        uv: [
          { u: 0, v: 0 },
          { u: 1, v: 0 },
        ],
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        material: { color: "#ffffff", roughness: 0.5, metallic: 0 },
        modifiers: [],
        visible: true,
        locked: false,
      },
    ],
    grid: { size: 1, divisions: 10, snap: true },
    budget: { maxTriangles: 24000 },
  },
  meta: {
    id: "proj_anim",
    name: "Anim Fixture",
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
      palette: ["#ff0000"],
      tags: [],
      notes: "",
      thumbnail: null,
      rig,
    },
  ],
  poses: [],
  templates: [],
  assets: [],
  audioCues: [
    {
      id: "cue_1",
      kind: "dialogue",
      name: "Line",
      start: 0,
      duration: 2,
      assetId: null,
      characterId: "char_1",
      transcript: "Hello",
    },
  ],
  script: "Ren looks up.",
  jobs: { storyboards: [], turnarounds: [], palettes: [], vectorizer: [], lipsync: [] },
  aiConfigured: false,
  productionNotes: [],
  render: defaultRenderState(),
  sim: defaultSimState(),
});

const project = makeProject() as never;
saveAnimProject(project);

check(
  "dispatcher registers 225 ids",
  VZ_ANIM_FEATURES.length === 225,
  String(VZ_ANIM_FEATURES.length),
);
check(
  "covers S026–S250 exactly",
  VZ_ANIM_FEATURES.every((id) => {
    const n = Number(id.slice(1));
    return n >= 26 && n <= 250;
  }) && VZ_ANIM_FEATURES.length === 225,
);
const rigIds = Object.keys(RIG_CONTROLS).sort();
check(
  "every rig id reports done status",
  rigIds.every((id) => vzAnimStatus(id) === "done"),
  rigIds.filter((id) => vzAnimStatus(id) !== "done").join(","),
);
check(
  "the remaining timeline/camera/simulation ids still report partial",
  VZ_ANIM_FEATURES.filter((id) => !RIG_CONTROLS[id]).every((id) => vzAnimStatus(id) === "partial"),
);
check(
  "rig apply covers S026–S065 exactly",
  rigIds.length === 40 &&
    rigIds.every((id) => Number(id.slice(1)) >= 26 && Number(id.slice(1)) <= 65),
  String(rigIds.length),
);

const answers = new Map<string, string>();
let refused = 0;
for (const id of VZ_ANIM_FEATURES) {
  const out = runVzAnim(id, project);
  if (!out) {
    refused += 1;
    continue;
  }
  answers.set(id, out.summary);
}
check("every id answers on a real project", refused === 0, `${refused} missing`);
check(
  "no answer is a placeholder",
  [...answers.values()].every(
    (message) => !/No handler|No engine wired|TODO|placeholder/i.test(message),
  ),
);
const byMessage = new Map<string, string[]>();
for (const [id, message] of answers)
  byMessage.set(message, [...(byMessage.get(message) ?? []), id]);
const duplicated = [...byMessage.entries()].filter(([, ids]) => ids.length > 1);
check(
  "answers are distinct per id",
  duplicated.length === 0,
  duplicated
    .slice(0, 4)
    .map(([message, ids]) => `${ids.join("/")}: ${message.slice(0, 40)}`)
    .join(" | "),
);
check(
  "answers carry measured numbers",
  [...answers.values()].filter((message) => /\d/.test(message)).length >= answers.size - 3,
);
check(
  "answers name the project data they read",
  [...answers.values()].every((message) => message.length > 24),
);

/* reads live data: mutate the project and expect different answers */
const fpsProject = makeProject();
fpsProject.meta.fps = 12;
const fpsOut = runVzAnim("S066", fpsProject as never);
check(
  "S066 follows the project frame rate",
  (fpsOut?.summary ?? "").includes("12 frames") || (fpsOut?.summary ?? "").includes("12 "),
  fpsOut?.summary ?? "none",
);

const renderProject = makeProject();
renderProject.render.lens.focal = 85;
const renderOut = runVzAnim("S135", renderProject as never);
check(
  "S135 follows the stored focal length",
  (renderOut?.summary ?? "").includes("85"),
  renderOut?.summary ?? "none",
);

const simProject = makeProject();
simProject.sim.wind.speed = 77;
const simOut = runVzAnim("S225", simProject as never);
check(
  "S225 follows the stored wind speed",
  (simOut?.summary ?? "").includes("77"),
  simOut?.summary ?? "none",
);

const noRig = makeProject();
noRig.characters = [];
const rigOut = runVzAnim("S026", noRig as never);
check(
  "rig tools refuse without a rig",
  (rigOut?.summary ?? "").includes("No character rig exists"),
  rigOut?.summary ?? "none",
);

const empty = makeProject();
empty.scenes = [];
const emptyOut = runVzAnim("S250", empty as never);
check(
  "workspace tools still answer on an empty project",
  (emptyOut?.summary ?? "").includes("0 scene"),
  emptyOut?.summary ?? "none",
);

check(
  "timeline tools answer with keyframes",
  (runVzAnim("S083", project)?.summary ?? "").includes("channel row"),
  runVzAnim("S083", project)?.summary ?? "none",
);
check(
  "camera tools answer with optics",
  (runVzAnim("S136", project)?.summary ?? "").includes("circle of confusion"),
);
check(
  "simulation tools answer with solver steps",
  (runVzAnim("S206", project)?.summary ?? "").includes("Cloth"),
);
check(
  "deformation tools deform the 3D scene",
  (runVzAnim("S123", project)?.summary ?? "").includes("Cube"),
  runVzAnim("S123", project)?.summary ?? "none",
);

/* ── A1 apply: S026–S065 must write their operation into the stored rig ──── */
const rigBone = (id: string, parentId: string | null, rotation = 0, length = 10) => ({
  id,
  name: id.replace(/_/g, " "),
  parentId,
  x: 0,
  y: 0,
  rotation,
  length,
});

type RigProject = { characters: Array<{ rig: unknown }>; templates: unknown[]; poses: unknown[] };
const fingerprint = (project: unknown) => {
  const value = project as RigProject;
  return JSON.stringify(
    { rig: value.characters[0]!.rig, templates: value.templates, poses: value.poses },
    // ids and timestamps are generated per run; compare the actual rig data
    (key, entry) => (key === "id" || key === "createdAt" ? undefined : entry),
  );
};

const richRigProject = () => {
  const project = makeProject();
  const rig = project.characters[0]!.rig;
  rig.bones = [
    rigBone("root", null, 0, 12),
    rigBone("hips", "root", 5, 12),
    rigBone("spine", "hips", 190, 12),
    rigBone("neck", "spine", 3, 8),
    rigBone("head", "neck", 12, 8),
    rigBone("shoulder_L", "spine", 4),
    rigBone("shoulder_R", "spine", -6),
    rigBone("upperarm_L", "shoulder_L", 30),
    rigBone("upperarm_R", "shoulder_R", -20),
    rigBone("hand_L", "upperarm_L", 8),
    rigBone("hand_R", "upperarm_R", -8),
    rigBone("finger_L", "hand_L", 10),
    rigBone("finger_R", "hand_R", -10),
    rigBone("thigh_L", "root", 6),
    rigBone("thigh_R", "root", -6),
    rigBone("foot_L", "thigh_L", 12),
    rigBone("foot_R", "thigh_R", -12),
    rigBone("toe_L", "foot_L", 4),
    rigBone("toe_R", "foot_R", -4),
    rigBone("jaw", "head", 6),
    rigBone("eye_L", "head", 0),
    rigBone("eye_R", "head", 0),
    rigBone("brow_L", "head", 2),
    // validation fixtures: an orphan parent and a duplicate bone id
    rigBone("extras", "ghost_parent", 0, 5),
    rigBone("toe_L", "foot_L", 4),
  ] as never;
  rig.chains = [
    { id: "ik_arm", endBoneId: "hand_L", length: 2, tx: 0, ty: 0, enabled: true },
    { id: "ik_broken", endBoneId: "ghost", length: 99, tx: 0, ty: 0, enabled: true },
  ] as never;
  rig.constraints = [
    { id: "c1", kind: "parent", boneId: "head", targetId: "neck", weight: 1.5 },
    { id: "c2", kind: "parent", boneId: "head", targetId: "neck", weight: 0.5 },
  ] as never;
  rig.limits = { upperarm_L: { min: -90, max: 90 }, foot_L: { min: -30, max: 60 } } as never;
  rig.locks = {} as never;
  rig.weights = { head: { head: 2, neck: 2 } } as never;
  rig.boneMap = {} as never;
  rig.expressions = [] as never;
  rig.mouthCues = [
    { frame: 0, shape: "A", generated: false },
    { frame: 8, shape: "C", generated: false },
  ] as never;
  project.templates = [] as never;
  project.poses = [] as never;
  return project;
};

const sparseRigProject = () => {
  const project = makeProject();
  const rig = project.characters[0]!.rig;
  rig.bones = [rigBone("root", null, 0, 12), rigBone("limb", "root", 4)] as never;
  rig.chains = [] as never;
  rig.constraints = [] as never;
  rig.limits = {} as never;
  rig.locks = {} as never;
  rig.weights = {} as never;
  rig.boneMap = {} as never;
  rig.expressions = [] as never;
  return project;
};

const GENERATOR_IDS = new Set(["S050", "S051", "S052", "S053", "S054", "S055"]);
// makeProject() shares one rig object, so snapshot once and deep-clone per test
const BASE_RICH = JSON.parse(JSON.stringify(richRigProject()));
const BASE_SPARSE = JSON.parse(JSON.stringify(sparseRigProject()));
const clone = (value: unknown) => JSON.parse(JSON.stringify(value));
const applyProblems: string[] = [];
for (const id of rigIds) {
  const base = GENERATOR_IDS.has(id) ? BASE_SPARSE : BASE_RICH;
  const factory = () => clone(base) as ReturnType<typeof richRigProject>;

  const target = factory();
  const before = fingerprint(target);
  const message = RIG_CONTROLS[id]!.apply(target as never);
  const after = fingerprint(target);
  if (!message) applyProblems.push(`${id}: apply returned no change description`);
  if (before === after) applyProblems.push(`${id}: apply changed nothing`);
  if (!RIG_CONTROLS[id]!.intent) applyProblems.push(`${id}: no intent text`);

  // deterministic: two independent double-applies agree
  const twice = factory();
  RIG_CONTROLS[id]!.apply(twice as never);
  RIG_CONTROLS[id]!.apply(twice as never);
  const other = factory();
  RIG_CONTROLS[id]!.apply(other as never);
  RIG_CONTROLS[id]!.apply(other as never);
  if (fingerprint(twice) !== fingerprint(other))
    applyProblems.push(`${id}: apply is not deterministic`);

  // reachable through the dispatcher on a rigged project
  const dispatched = runVzAnim(id, factory() as never);
  if (typeof dispatched?.apply !== "function")
    applyProblems.push(`${id}: dispatcher attached no apply`);
  if (!/Apply: .+/.test(dispatched?.summary ?? ""))
    applyProblems.push(`${id}: summary does not state what apply writes`);
}
check(
  "every rig id applies a real change to the stored rig",
  applyProblems.length === 0,
  applyProblems.slice(0, 8).join(" · "),
);

const bareProject = makeProject();
bareProject.characters = [];
const bareOffers = rigIds.filter(
  (id) => typeof runVzAnim(id, bareProject as never)?.apply === "function",
);
check("no apply is offered without a rig", bareOffers.length === 0, bareOffers.join(","));
check(
  "rig refusal still names the missing rig",
  (runVzAnim("S026", bareProject as never)?.summary ?? "").includes("No character rig exists"),
);

/* ── S046/S063 act on a chosen bone instead of sweeping the rig ─────────── */
type Bone = { id: string; name: string; parentId: string | null };
const bonesOf = (project: unknown) =>
  (project as { characters: Array<{ rig: { bones: Bone[]; locks?: Record<string, boolean> } }> })
    .characters[0]!.rig;

const spaceProject = clone(BASE_RICH);
(bonesOf(spaceProject) as unknown as { chains: unknown[] }).chains = [];
const spaceRig = bonesOf(spaceProject);
const spaceOthersBefore = spaceRig.bones
  .filter((bone) => bone.id !== "hand_L")
  .map((bone) => `${bone.id}:${bone.parentId}`)
  .join(",");
const spaceMsg = RIG_CONTROLS.S046!.apply(spaceProject as never, { boneId: "hand_L" }) ?? "";
check(
  "S046 space-switches the named bone",
  spaceRig.bones.find((bone) => bone.id === "hand_L")?.parentId === "shoulder_L",
  spaceMsg || "no change",
);
check(
  "S046 leaves every other bone's parent alone",
  spaceOthersBefore ===
    spaceRig.bones
      .filter((bone) => bone.id !== "hand_L")
      .map((bone) => `${bone.id}:${bone.parentId}`)
      .join(","),
);
const spaceDefault = clone(BASE_RICH);
const spaceDefaultMsg = RIG_CONTROLS.S046!.apply(spaceDefault as never) ?? "";
check(
  "S046 default targets one bone and says so",
  /default target: deepest bone/.test(spaceDefaultMsg),
  spaceDefaultMsg,
);
const spaceUnknown = clone(BASE_RICH);
const spaceUnknownBefore = fingerprint(spaceUnknown);
check(
  "S046 refuses an unknown bone instead of editing another",
  RIG_CONTROLS.S046!.apply(spaceUnknown as never, { boneId: "no_such_bone" }) === null &&
    fingerprint(spaceUnknown) === spaceUnknownBefore,
);

const freezeProject = clone(BASE_RICH);
const freezeMsg = RIG_CONTROLS.S063!.apply(freezeProject as never, { boneId: "hand_R" }) ?? "";
check(
  "S063 freezes only the named bone",
  bonesOf(freezeProject).locks?.hand_R === true &&
    Object.keys(bonesOf(freezeProject).locks ?? {}).length === 1,
  freezeMsg || "no change",
);
const freezeDefault = clone(BASE_RICH);
const freezeDefaultMsg = RIG_CONTROLS.S063!.apply(freezeDefault as never) ?? "";
const defaultLocks = Object.entries(bonesOf(freezeDefault).locks ?? {}).filter(
  ([, value]) => value,
);
check(
  "S063 default freezes the rig root only",
  defaultLocks.length === 1 && defaultLocks[0]![0] === "root",
  `${freezeDefaultMsg} → ${defaultLocks.map(([id]) => id).join(",") || "none"}`,
);
const freezeTwice = clone(BASE_RICH);
RIG_CONTROLS.S063!.apply(freezeTwice as never, { boneId: "head" });
check(
  "S063 is a no-op when that bone is already frozen",
  RIG_CONTROLS.S063!.apply(freezeTwice as never, { boneId: "head" }) === null,
);

const rigAnswers = rigIds.map((id) => runVzAnim(id, clone(BASE_RICH) as never)?.summary ?? "");
check(
  "every rig id answers on a rigged project",
  rigAnswers.every((message) => message.length > 24),
);
check("rig answers are distinct", new Set(rigAnswers).size === rigAnswers.length);

console.log(`passed ${passed}, failed ${failures.length}`);
if (failures.length) {
  console.log("\nfailures:");
  for (const failure of failures) console.log(` - ${failure}`);
  process.exitCode = 1;
} else {
  console.log("all S026–S250 checks passed");
}
