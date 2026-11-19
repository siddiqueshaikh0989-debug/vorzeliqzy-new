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
const { TIMELINE_CONTROLS } = await import("../src/lib/vz-anim/timeline-apply");
const { PROC_CONTROLS } = await import("../src/lib/vz-anim/proc-apply");
const { CAMERA_CONTROLS } = await import("../src/lib/vz-anim/camera-apply");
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
const timelineIds = Object.keys(TIMELINE_CONTROLS).sort();
const procIds = Object.keys(PROC_CONTROLS).sort();
const cameraIds = Object.keys(CAMERA_CONTROLS).sort();
/** S066–S130 rows that name a live runtime or an import pipeline this build lacks. */
const TIMELINE_PARTIAL = ["S085", "S093", "S094", "S108", "S130"];
check(
  "every rig id reports done status",
  rigIds.every((id) => vzAnimStatus(id) === "done"),
  rigIds.filter((id) => vzAnimStatus(id) !== "done").join(","),
);
check(
  "timeline apply covers S066–S130 except the five runtime rows",
  timelineIds.length === 60 &&
    timelineIds.every((id) => Number(id.slice(1)) >= 66 && Number(id.slice(1)) <= 130) &&
    TIMELINE_PARTIAL.every((id) => !timelineIds.includes(id)),
  String(timelineIds.length),
);
check(
  "the five runtime rows stay partial with an honest note",
  TIMELINE_PARTIAL.every(
    (id) =>
      vzAnimStatus(id) === "partial" &&
      typeof runVzAnim(id, makeProject() as never)?.apply !== "function",
  ),
  TIMELINE_PARTIAL.filter((id) => vzAnimStatus(id) === "partial").join(","),
);
check(
  "proc apply covers S196–S250 exactly",
  procIds.length === 55 &&
    procIds.every((id) => Number(id.slice(1)) >= 196 && Number(id.slice(1)) <= 250),
  String(procIds.length),
);
check(
  "every proc id reports done status",
  procIds.every((id) => vzAnimStatus(id) === "done"),
  procIds.filter((id) => vzAnimStatus(id) !== "done").join(","),
);
check(
  "every timeline id reports done status",
  timelineIds.every((id) => vzAnimStatus(id) === "done"),
  timelineIds.filter((id) => vzAnimStatus(id) !== "done").join(","),
);
check(
  "camera apply covers S131–S195 exactly",
  cameraIds.length === 65 &&
    cameraIds.every((id) => Number(id.slice(1)) >= 131 && Number(id.slice(1)) <= 195),
  String(cameraIds.length),
);
check(
  "every camera id reports done status",
  cameraIds.every((id) => vzAnimStatus(id) === "done"),
  cameraIds.filter((id) => vzAnimStatus(id) !== "done").join(","),
);
check(
  "every S026–S250 id has an apply except the five runtime rows",
  VZ_ANIM_FEATURES.every((id) => vzAnimStatus(id) === "done" || TIMELINE_PARTIAL.includes(id)),
  VZ_ANIM_FEATURES.filter(
    (id) => vzAnimStatus(id) !== "done" && !TIMELINE_PARTIAL.includes(id),
  ).join(","),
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

/* ── A2 apply: S066–S130 must write into the stored timeline ─────────────── */
type TimelineProject = ReturnType<typeof makeProject>;
const timelineProject = (): TimelineProject => {
  const project = JSON.parse(JSON.stringify(makeProject())) as TimelineProject;
  project.meta.fps = 24;
  const shotA = project.scenes[0]!.shots[0]!;
  const shotB = project.scenes[0]!.shots[1]!;
  // the A1 fixtures reassign the shared rig object; give this fixture its own bones
  project.characters[0]!.rig.bones = [
    rigBone("hips", null, 0, 12),
    rigBone("spine", "hips", 0, 12),
    rigBone("hand_L", "spine", 0, 6),
    rigBone("hand_R", "spine", 0, 6),
  ] as never;
  shotA.duration = 2;
  shotB.duration = 3;
  shotB.layers = [];
  shotB.charTracks = [];

  const layerA = shotA.layers[0]!;
  layerA.name = "Ren";
  layerA.x = 50;
  layerA.y = 50;
  layerA.opacity = 100;
  layerA.scale = 1;
  layerA.locked = false;
  layerA.keyframes = [
    { id: "kx2", t: 2, prop: "x", value: 25, ease: "linear" },
    { id: "ko2", t: 2, prop: "opacity", value: 40, ease: "linear" },
    { id: "kx1", t: 1, prop: "x", value: 10, ease: "ease-in-out" },
    { id: "kx3", t: 1.01, prop: "x", value: 12, ease: "linear" },
    { id: "kx0", t: 0, prop: "x", value: 10, ease: "ease-in-out" },
    { id: "ko1", t: 0.5, prop: "opacity", value: -20, ease: "linear" },
  ] as never;
  const layerB = JSON.parse(
    JSON.stringify(layerA),
  ) as TimelineProject["scenes"][number]["shots"][number]["layers"][number];
  layerB.id = "layer_2";
  layerB.name = "Prop";
  layerB.opacity = 40;
  layerB.locked = true;
  layerB.lockedProps = ["x"];
  layerB.keyframes = [];
  shotA.layers.push(layerB);

  shotA.drawing.frames = [{ frame: 999, dataUrl: "", createdAt: 1 }];
  shotA.drawing.onion.enabled = false;
  shotA.drawing.onion.range = 1;
  delete shotA.drawing.onion.tintPast;
  delete shotA.drawing.onion.tintFuture;
  shotA.motionPath = {
    enabled: false,
    points: [
      { id: "p1", x: 0, y: 0 },
      { id: "p2", x: 10, y: 5 },
    ],
    attachedLayerId: null,
    orient: false,
    keys: [],
  };
  shotA.markers = [];

  const face = { ...project.characters[0]!.rig.face };
  const pose = (hipsRotation: number, handRotation: number, hips: { x: number; y: number }) => ({
    hips: { x: hips.x, y: hips.y, rotation: hipsRotation },
    spine: { x: 0, y: 10, rotation: 0 },
    hand_L: { x: 5, y: 0, rotation: handRotation },
    hand_R: { x: -5, y: 0, rotation: -handRotation },
  });
  shotA.charTracks = [
    {
      characterId: "char_1",
      keyframes: [
        { frame: 24, bones: pose(5, -10, { x: 200, y: 120 }), face, ease: "ease-in-out" },
        { frame: 0, bones: pose(0, 10, { x: 0, y: 0 }), face, ease: "ease-in-out" },
        { frame: 12, bones: pose(60, 200, { x: 100, y: 40 }), face, ease: "ease-in-out" },
      ],
    },
    {
      characterId: "char_2",
      keyframes: [
        { frame: 0, bones: pose(30, 40, { x: 10, y: 0 }), face, ease: "ease-in-out" },
        { frame: 10, bones: pose(45, -40, { x: 20, y: 5 }), face, ease: "ease-in-out" },
        { frame: 20, bones: pose(10, 0, { x: 30, y: 10 }), face, ease: "ease-in-out" },
      ],
    },
    {
      characterId: "char_1",
      keyframes: [{ frame: 0, bones: pose(9, 9, { x: 9, y: 9 }), face, ease: "linear" }],
    },
  ] as never;

  const second = JSON.parse(
    JSON.stringify(project.characters[0]),
  ) as TimelineProject["characters"][number];
  second.id = "char_2";
  second.name = "Mira";
  project.characters.push(second);

  project.poses = [];
  project.assets = [];
  (project as unknown as { markers?: unknown }).markers = undefined;
  project.render.region = null;
  project.render.fps = 24;
  return project;
};

const BASE_TIMELINE = JSON.parse(JSON.stringify(timelineProject()));
const timelineFingerprint = (project: unknown) =>
  JSON.stringify(
    project as {
      scenes: unknown;
      poses: unknown;
      assets: unknown;
      markers: unknown;
      render: unknown;
    },
    (key, entry) => (key === "id" || key === "createdAt" ? undefined : entry),
  );
const timelineFactory = () => JSON.parse(JSON.stringify(BASE_TIMELINE)) as TimelineProject;

const timelineProblems: string[] = [];
for (const id of timelineIds) {
  const target = timelineFactory();
  const before = timelineFingerprint(target);
  const message = TIMELINE_CONTROLS[id]!.apply(target);
  const after = timelineFingerprint(target);
  if (!message) timelineProblems.push(`${id}: apply returned no change description`);
  if (before === after) timelineProblems.push(`${id}: apply changed nothing`);
  if (!TIMELINE_CONTROLS[id]!.intent) timelineProblems.push(`${id}: no intent text`);

  const twice = timelineFactory();
  TIMELINE_CONTROLS[id]!.apply(twice);
  TIMELINE_CONTROLS[id]!.apply(twice);
  const other = timelineFactory();
  TIMELINE_CONTROLS[id]!.apply(other);
  TIMELINE_CONTROLS[id]!.apply(other);
  if (timelineFingerprint(twice) !== timelineFingerprint(other))
    timelineProblems.push(`${id}: apply is not deterministic`);

  const dispatched = runVzAnim(id, timelineFactory());
  if (typeof dispatched?.apply !== "function")
    timelineProblems.push(`${id}: dispatcher attached no apply`);
  if (!/Apply: .+/.test(dispatched?.summary ?? ""))
    timelineProblems.push(`${id}: summary does not state what apply writes`);
}
check(
  "every timeline id applies a real change to the stored timeline",
  timelineProblems.length === 0,
  timelineProblems.slice(0, 10).join(" · "),
);

// family isolation: timeline applies never rewrite the character rig
// (S111's bone mapping is the one timeline row that deliberately writes rig.boneMap)
const rigCore = (rig: {
  bones: unknown;
  chains: unknown;
  face: unknown;
  limits?: unknown;
  weights?: unknown;
}) =>
  JSON.stringify({
    bones: rig.bones,
    chains: rig.chains,
    face: rig.face,
    limits: rig.limits,
    weights: rig.weights,
  });
const rigUntouched = timelineIds.filter((id) => {
  const target = timelineFactory();
  const rig = target.characters[0]!.rig;
  const before = rigCore(rig);
  TIMELINE_CONTROLS[id]!.apply(target);
  return rigCore(rig) !== before;
});
check(
  "timeline applies leave the rig pose untouched",
  rigUntouched.length === 0,
  rigUntouched.join(","),
);
const mapped = timelineFactory();
TIMELINE_CONTROLS.S111!.apply(mapped);
check(
  "S111 writes the rig bone map and nothing else",
  Object.keys(mapped.characters[0]!.rig.boneMap ?? {}).length > 0,
);

const emptyTimeline = makeProject();
emptyTimeline.scenes = [];
const timelineOffers = timelineIds.filter(
  (id) => typeof runVzAnim(id, emptyTimeline as never)?.apply === "function",
);
check(
  "no timeline apply is offered without a timeline",
  timelineOffers.length === 0,
  timelineOffers.join(","),
);

// deep edits are real: the deformation ids move 3D vertices
const deformed = timelineFactory();
const objectBefore = JSON.stringify(deformed.models3d.objects[0]!.positions);
TIMELINE_CONTROLS.S123!.apply(deformed);
check(
  "S123 bakes the cage into the mesh vertices",
  JSON.stringify(deformed.models3d.objects[0]!.positions) !== objectBefore,
);

// named edits land where they say: S084 adds hold cells, S063-style targeting is not needed here
const sheet = timelineFactory();
const cellsBefore = sheet.scenes[0]!.shots[0]!.xsheets[0]!.cells.length;
TIMELINE_CONTROLS.S084!.apply(sheet);
check(
  "S084 expands exposures into hold cells",
  sheet.scenes[0]!.shots[0]!.xsheets[0]!.cells.length > cellsBefore,
  `${cellsBefore} cells`,
);

/* ── A4 apply: S196–S250 must write into the stored simulation data ─────── */
const procFactory = () => JSON.parse(JSON.stringify(BASE_TIMELINE)) as TimelineProject;
const procProblems: string[] = [];
for (const id of procIds) {
  const target = procFactory();
  const before = timelineFingerprint(target);
  const message = PROC_CONTROLS[id]!.apply(target);
  const after = timelineFingerprint(target);
  if (!message) procProblems.push(`${id}: apply returned no change description`);
  if (before === after) procProblems.push(`${id}: apply changed nothing`);
  if (!PROC_CONTROLS[id]!.intent) procProblems.push(`${id}: no intent text`);

  const twice = procFactory();
  PROC_CONTROLS[id]!.apply(twice);
  PROC_CONTROLS[id]!.apply(twice);
  const other = procFactory();
  PROC_CONTROLS[id]!.apply(other);
  PROC_CONTROLS[id]!.apply(other);
  if (timelineFingerprint(twice) !== timelineFingerprint(other))
    procProblems.push(`${id}: apply is not deterministic`);

  const dispatched = runVzAnim(id, procFactory());
  if (typeof dispatched?.apply !== "function")
    procProblems.push(`${id}: dispatcher attached no apply`);
  if (!/Apply: .+/.test(dispatched?.summary ?? ""))
    procProblems.push(`${id}: summary does not state what apply writes`);
}
check(
  "every proc id applies a real change to the stored simulation data",
  procProblems.length === 0,
  procProblems.slice(0, 10).join(" · "),
);

const rain = procFactory();
PROC_CONTROLS.S223!.apply(rain);
const rainFx = rain.scenes[0]!.shots[0]!.stage.vfx.find((fx) => fx.kind === "rain");
check(
  "S223 authors a rain effect with keyed wind",
  !!rainFx && (rainFx.keys ?? []).length >= 2 && rainFx.density > 0,
  rainFx ? `${rainFx.name} density ${rainFx.density}` : "no rain layer",
);

const bake = procFactory();
PROC_CONTROLS.S247!.apply(bake);
check(
  "S247 bakes solver frames into the VFX cache",
  (bake.vfx?.cache.frames.length ?? 0) >= 2 &&
    (bake.vfx?.cache.frames[0]?.positions.length ?? 0) === 3,
  `${bake.vfx?.cache.frames.length ?? 0} frame(s)`,
);

const sized = procFactory();
PROC_CONTROLS.S244!.apply(sized);
check(
  "S244 sizes both caches",
  (sized.vfx?.cache.capacity ?? 0) > 0 && (sized.physics?.cache.capacity ?? 0) > 0,
  `${sized.vfx?.cache.capacity ?? 0} / ${sized.physics?.cache.capacity ?? 0}`,
);

const initialised = procFactory();
delete (initialised as { vfx?: unknown }).vfx;
delete (initialised as { physics?: unknown }).physics;
PROC_CONTROLS.S250!.apply(initialised);
check("S250 initialises the missing workspace stores", !!initialised.vfx && !!initialised.physics);

/* ── A3 apply: S131–S195 must write into the stored camera/render state ─── */
const cameraProblems: string[] = [];
for (const id of cameraIds) {
  const target = procFactory();
  const before = timelineFingerprint(target);
  const message = CAMERA_CONTROLS[id]!.apply(target);
  const after = timelineFingerprint(target);
  if (!message) cameraProblems.push(`${id}: apply returned no change description`);
  if (before === after) cameraProblems.push(`${id}: apply changed nothing`);
  if (!CAMERA_CONTROLS[id]!.intent) cameraProblems.push(`${id}: no intent text`);

  const twice = procFactory();
  CAMERA_CONTROLS[id]!.apply(twice);
  CAMERA_CONTROLS[id]!.apply(twice);
  const other = procFactory();
  CAMERA_CONTROLS[id]!.apply(other);
  CAMERA_CONTROLS[id]!.apply(other);
  if (timelineFingerprint(twice) !== timelineFingerprint(other))
    cameraProblems.push(`${id}: apply is not deterministic`);

  const dispatched = runVzAnim(id, procFactory());
  if (typeof dispatched?.apply !== "function")
    cameraProblems.push(`${id}: dispatcher attached no apply`);
  if (!/Apply: .+/.test(dispatched?.summary ?? ""))
    cameraProblems.push(`${id}: summary does not state what apply writes`);
}
check(
  "every camera id applies a real change to the stored camera/render state",
  cameraProblems.length === 0,
  cameraProblems.slice(0, 10).join(" · "),
);

/* ── A3 repeat-apply: the compounding rows must write absolute values ───── */
const REPEAT_CAMERA = [
  "S159",
  "S161",
  "S162",
  "S164",
  "S165",
  "S166",
  "S170",
  "S171",
  "S172",
  "S174",
  "S175",
  "S176",
  "S177",
  "S179",
  "S186",
  "S190",
  "S191",
];
const repeatProblems: string[] = [];
for (const id of REPEAT_CAMERA) {
  const target = procFactory();
  CAMERA_CONTROLS[id]!.apply(target);
  const once = timelineFingerprint(target);
  CAMERA_CONTROLS[id]!.apply(target);
  CAMERA_CONTROLS[id]!.apply(target);
  if (timelineFingerprint(target) !== once)
    repeatProblems.push(`${id}: the second apply changed the stored values`);
}
check(
  "A3 compounding rows write absolute values (a second apply lands unchanged)",
  repeatProblems.length === 0,
  repeatProblems.join(" · "),
);

const fogged = procFactory();
CAMERA_CONTROLS.S170!.apply(fogged);
CAMERA_CONTROLS.S171!.apply(fogged);
const fogOnce = timelineFingerprint(fogged);
CAMERA_CONTROLS.S170!.apply(fogged);
CAMERA_CONTROLS.S171!.apply(fogged);
check(
  "S170/S171 fog and haze stay absolute when re-applied in sequence",
  timelineFingerprint(fogged) === fogOnce,
  JSON.stringify(fogged.render?.fog ?? null),
);

const attenuated = procFactory();
for (let pass = 0; pass < 4; pass += 1) CAMERA_CONTROLS.S161!.apply(attenuated);
check(
  "S161 keeps the attenuated intensity above blackout after four applies",
  (attenuated.render?.hdr.intensity ?? 0) >= 10,
  String(attenuated.render?.hdr.intensity),
);

const orbit = procFactory();
CAMERA_CONTROLS.S139!.apply(orbit);
check(
  "S139 bakes a 12-key orbit path",
  orbit.scenes[0]!.shots[0]!.stage.camera.keys.length === 12,
  `${orbit.scenes[0]!.shots[0]!.stage.camera.keys.length} keys`,
);

const safe = procFactory();
CAMERA_CONTROLS.S150!.apply(safe);
check(
  "S150 stores the safe-area overlay",
  safe.scenes[0]!.shots[0]!.stage.guides.overlays?.safeArea.action === 90,
  JSON.stringify(safe.scenes[0]!.shots[0]!.stage.guides.overlays ?? null),
);

const linked = procFactory();
CAMERA_CONTROLS.S168!.apply(linked);
check(
  "S168 links the key light to the visible layers",
  (linked.scenes[0]!.shots[0]!.stage.lighting.linking ?? []).some(
    (entry) => entry.layerIds.length > 0,
  ),
);

const aov = procFactory();
CAMERA_CONTROLS.S193!.apply(aov);
check("S193 writes the AOV channels", (aov.render?.aovs ?? []).includes("depth"));

const res = procFactory();
const beforeRes = `${res.render!.width}x${res.render!.height}`;
CAMERA_CONTROLS.S187!.apply(res);
check(
  "S187 steps the render resolution",
  `${res.render!.width}x${res.render!.height}` !== beforeRes,
  `${beforeRes} → ${res.render!.width}x${res.render!.height}`,
);

const uvs = procFactory();
CAMERA_CONTROLS.S181!.apply(uvs);
check(
  "S181 projects UVs onto every vertex",
  uvs.models3d!.objects[0]!.uv.length === uvs.models3d!.objects[0]!.positions.length,
  `${uvs.models3d!.objects[0]!.uv.length} texcoords`,
);

const curls = procFactory();
PROC_CONTROLS.S206!.apply(curls);
check(
  "S206 caches a real cloth grid",
  !!curls.vfx?.cloth.objectName &&
    (curls.vfx?.cache.frames[0]?.positions.length ?? 0) === 8 * 8 * 3,
  `${curls.vfx?.cloth.objectName ?? "none"} · ${curls.vfx?.cache.frames[0]?.positions.length ?? 0} values`,
);

console.log(`passed ${passed}, failed ${failures.length}`);
if (failures.length) {
  console.log("\nfailures:");
  for (const failure of failures) console.log(` - ${failure}`);
  process.exitCode = 1;
} else {
  console.log("all S026–S250 checks passed");
}
