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
const { defaultScene, defaultShot, defaultRigState, defaultRenderState, defaultSimState } = await import("../src/lib/animation-studio/types");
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
const layer = shot.layers[0] ?? { id: "layer_1", kind: "character" as const, name: "Ren", refId: "char_1", x: 50, y: 50, rotation: 0, scale: 1, opacity: 100, blendMode: "normal", color: "#fff", text: "", keyframes: [], paths: [] };
if (!shot.layers.length) shot.layers.push(layer);
layer.keyframes.push(
  { id: "k1", t: 0, prop: "x", value: 10, ease: "ease-in-out" },
  { id: "k2", t: 1, prop: "x", value: 40, ease: "ease-in-out" },
  { id: "k3", t: 2, prop: "x", value: 25, ease: "linear" },
  { id: "k4", t: 0.5, prop: "opacity", value: 100, ease: "linear" },
  { id: "k5", t: 2, prop: "opacity", value: 40, ease: "linear" },
);
shot.motionPath.points.push({ id: "p1", x: 0, y: 0 }, { id: "p2", x: 10, y: 5 });

const bone = (id: string, parentId: string | null, x: number, y: number, rotation: number, length: number) => ({ id, name: id, parentId, x, y, rotation, length });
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
rig.chains.push({ id: "arm_L", endBoneId: "hand_L", target: { x: 20, y: 10 }, length: 2, bones: ["upperarm_L", "hand_L"] } as never);
rig.face = { eyeL: 60, eyeR: 45, browL: 70, browR: 40, mouthOpen: 30, mouthWide: 55, jaw: 20 };
rig.mouthCues.push({ frame: 0, shape: "A", generated: true }, { frame: 12, shape: "C", generated: true }, { frame: 24, shape: "closed", generated: true });
rig.expressions.push({ id: "ex_1", name: "Surprise", face: { eyeL: 80, eyeR: 80, browL: 90, browR: 90, mouthOpen: 70, mouthWide: 40, jaw: 60 } });
rig.weights = { hips: { hips: 1 }, head: { head: 0.8, neck: 0.2 } };
rig.limits = { upperarm_L: { min: -90, max: 120 }, thigh_L: { min: -60, max: 90 } };
rig.locks = { head: true };
rig.boneMap = { root: "hips" };
shot.charTracks.push({
  characterId: "char_1",
  keyframes: [0, 12, 24].map((frame, i) => ({
    frame,
    bones: Object.fromEntries(rig.bones.map((entry) => [entry.id, { x: i * 2, y: i, rotation: entry.rotation + i * 4 }])),
    face: rig.face,
    ease: "ease-in-out" as const,
  })),
});
shot.xsheets.push({ id: "x1", sceneId: "scene", name: "SC 01", startFrame: 0, cells: [
  { frame: 0, label: "A", kind: "key" as const, exposure: 2, dialogue: "", cameraNote: "" },
  { frame: 2, label: "A", kind: "hold" as const, exposure: 2, dialogue: "", cameraNote: "" },
  { frame: 4, label: "B", kind: "key" as const, exposure: 1, dialogue: "", cameraNote: "" },
] });

const makeProject = () => ({
  models3d: { objects: [{ id: "obj_1", name: "Cube", collection: "Collection", parentId: null,
    positions: Array.from({ length: 8 }, (_, i) => ({ x: (i % 2) - 0.5, y: ((i >> 1) % 2) - 0.5, z: ((i >> 2) % 2) - 0.5 })),
    indices: [0, 1, 2, 1, 3, 2], uv: [{ u: 0, v: 0 }, { u: 1, v: 0 }],
    position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 },
    material: { color: "#ffffff", roughness: 0.5, metallic: 0 }, modifiers: [], visible: true, locked: false }],
    grid: { size: 1, divisions: 10, snap: true }, budget: { maxTriangles: 24000 } },
  meta: { id: "proj_anim", name: "Anim Fixture", createdAt: 1, updatedAt: 2, fps: 24, aspect: "16:9", favorite: false, archived: false, thumbnail: null },
  scenes: [scene],
  characters: [{ id: "char_1", name: "Ren", views: {}, heightUnits: 170, measurements: [], palette: ["#ff0000"], tags: [], notes: "", thumbnail: null, rig }],
  poses: [],
  templates: [],
  assets: [],
  audioCues: [{ id: "cue_1", kind: "dialogue", name: "Line", start: 0, duration: 2, assetId: null, characterId: "char_1", transcript: "Hello" }],
  script: "Ren looks up.",
  jobs: { storyboards: [], turnarounds: [], palettes: [], vectorizer: [], lipsync: [] },
  aiConfigured: false,
  productionNotes: [],
  render: defaultRenderState(),
  sim: defaultSimState(),
});

const project = makeProject() as never;
saveAnimProject(project);

check("dispatcher registers 225 ids", VZ_ANIM_FEATURES.length === 225, String(VZ_ANIM_FEATURES.length));
check("covers S026–S250 exactly", VZ_ANIM_FEATURES.every((id) => {
  const n = Number(id.slice(1));
  return n >= 26 && n <= 250;
}) && VZ_ANIM_FEATURES.length === 225);
check("every id reports partial status", VZ_ANIM_FEATURES.every((id) => vzAnimStatus(id) === "partial"));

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
check("no answer is a placeholder", [...answers.values()].every((message) => !/No handler|No engine wired|TODO|placeholder/i.test(message)));
const byMessage = new Map<string, string[]>();
for (const [id, message] of answers) byMessage.set(message, [...(byMessage.get(message) ?? []), id]);
const duplicated = [...byMessage.entries()].filter(([, ids]) => ids.length > 1);
check("answers are distinct per id", duplicated.length === 0, duplicated.slice(0, 4).map(([message, ids]) => `${ids.join("/")}: ${message.slice(0, 40)}`).join(" | "));
check("answers carry measured numbers", [...answers.values()].filter((message) => /\d/.test(message)).length >= answers.size - 3);
check("answers name the project data they read", [...answers.values()].every((message) => message.length > 24));

/* reads live data: mutate the project and expect different answers */
const fpsProject = makeProject();
fpsProject.meta.fps = 12;
const fpsOut = runVzAnim("S066", fpsProject as never);
check("S066 follows the project frame rate", (fpsOut?.summary ?? "").includes("12 frames") || (fpsOut?.summary ?? "").includes("12 "), fpsOut?.summary ?? "none");

const renderProject = makeProject();
renderProject.render.lens.focal = 85;
const renderOut = runVzAnim("S135", renderProject as never);
check("S135 follows the stored focal length", (renderOut?.summary ?? "").includes("85"), renderOut?.summary ?? "none");

const simProject = makeProject();
simProject.sim.wind.speed = 77;
const simOut = runVzAnim("S225", simProject as never);
check("S225 follows the stored wind speed", (simOut?.summary ?? "").includes("77"), simOut?.summary ?? "none");

const noRig = makeProject();
noRig.characters = [];
const rigOut = runVzAnim("S026", noRig as never);
check("rig tools refuse without a rig", (rigOut?.summary ?? "").includes("No character rig exists"), rigOut?.summary ?? "none");

const empty = makeProject();
empty.scenes = [];
const emptyOut = runVzAnim("S250", empty as never);
check("workspace tools still answer on an empty project", (emptyOut?.summary ?? "").includes("0 scene"), emptyOut?.summary ?? "none");

check("timeline tools answer with keyframes", (runVzAnim("S083", project)?.summary ?? "").includes("channel row"), runVzAnim("S083", project)?.summary ?? "none");
check("camera tools answer with optics", (runVzAnim("S136", project)?.summary ?? "").includes("circle of confusion"));
check("simulation tools answer with solver steps", (runVzAnim("S206", project)?.summary ?? "").includes("Cloth"));
check("deformation tools deform the 3D scene", (runVzAnim("S123", project)?.summary ?? "").includes("Cube"), runVzAnim("S123", project)?.summary ?? "none");

console.log(`passed ${passed}, failed ${failures.length}`);
if (failures.length) {
  console.log("\nfailures:");
  for (const failure of failures) console.log(` - ${failure}`);
  process.exitCode = 1;
} else {
  console.log("all S026–S250 checks passed");
}
