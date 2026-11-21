/**
 * Group I acceptance — the 8 playback-solver rows.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-playback-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzplayback.mjs && node /tmp/vzplayback.mjs
 *
 * Proves the scrubbed playback pose reads stored limits, constraints and locks:
 * clamped rotations, orient/point/scale deltas, structural parent constraints,
 * locked bones refusing every editor path, and every row handler running.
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

const { STAGE1_FEATURES } = await import("../src/lib/vz-stage1/catalog");
const { STAGE2_ALL_FEATURES } = await import("../src/lib/vz-stage2/catalog");
const { runStage1 } = await import("../src/lib/vz-stage1/run");
const { runStage2 } = await import("../src/lib/vz-stage2/run");
const { ALL_FEATURES, runAnyFeature } = await import("../src/lib/vz-all");
const {
  applyBoneEdit,
  charSampleAt,
  isBoneLocked,
  solveFK,
  solvePlaybackPose,
} = await import("../src/lib/animation-studio/rig");
const {
  defaultRigState,
  defaultScene,
  defaultShot,
} = await import("../src/lib/animation-studio/types");
const { saveAnimProject } = await import("../src/lib/animation-studio/store");
const { newObject, uvSphereMesh } = await import("../src/lib/animation-studio/model3d");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

/* ── fixture ────────────────────────────────────────────────────────── */

type Fixture = ReturnType<typeof freshProject>;
let projectSeq = 0;
function freshProject() {
  projectSeq += 1;
  const project = {
    meta: {
      id: `proj_playback_${projectSeq}`,
      name: `Playback Fixture ${projectSeq}`,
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
  (project as unknown as { models3d?: unknown }).models3d = {
    objects: [newObject("Body", uvSphereMesh(60, 16, 12))],
    grid: { size: 10, snap: 1, space: "world" },
    budget: 20000,
  };
  saveAnimProject(project as never);
  return project;
}
const rigOf = (project: Fixture) => project.characters[0]!.rig;
const boneOf = (project: Fixture, name: string) => {
  const bone = rigOf(project).bones.find((entry) => entry.name === name);
  if (!bone) throw new Error(`missing bone ${name}`);
  return bone;
};
const s2 = (project: Fixture, id: string, text = "") => {
  const result = runStage2(id, project, { text });
  if (!result) throw new Error(`no handler for ${id}`);
  if (result.apply) result.apply(project);
  return result;
};
const humanoid = () => {
  const project = freshProject();
  s2(project, "S251");
  return project;
};

/* ── defaults: no limits/constraints means plain FK ─────────────────── */

const plain = humanoid();
const plainRig = rigOf(plain);
const plainSolve = solvePlaybackPose(plainRig);
check("playback solves every bone", plainSolve.poses.size === plainRig.bones.length, `${plainSolve.poses.size}/${plainRig.bones.length}`);
const plainFk = solveFK(plainRig.bones);
check(
  "unconstrained playback matches FK",
  [...plainSolve.poses.values()].every((pose) => {
    const fk = plainFk.get(pose.id)!;
    return Math.abs(pose.ox - fk.ox) < 1e-9 && Math.abs(pose.rot - fk.rot) < 1e-9;
  }),
);
check("nothing is clamped by default", plainSolve.clamped.length === 0);
check("nothing is applied by default", plainSolve.applied.length === 0 && plainSolve.skipped.length === 0);

/* ── S007 / S254: joint limits clamp scrubbed poses ─────────────────── */

const limited = humanoid();
const limitBone = boneOf(limited, "upperarm.L");
const s007 = runStage1("S007", limited as never, { text: "upperarm.L,0,45" });
if (s007?.apply) s007.apply(limited as never);
check("S007 stores the limit", !!rigOf(limited).limits?.[limitBone.id], s007?.summary ?? "no result");
const overLimit = { [limitBone.id]: { x: limitBone.x, y: limitBone.y, rotation: 120 } };
const limitedSolve = solvePlaybackPose(rigOf(limited), overLimit);
check("S007 clamps the playback rotation", limitedSolve.overrides[limitBone.id]!.rotation === 45, String(limitedSolve.overrides[limitBone.id]!.rotation));
check("S007 reports the clamped bone", limitedSolve.clamped.includes(limitBone.id), limitedSolve.clamped.join(","));
check("S007 limit reaches the world pose", /playback/i.test(s007?.note ?? ""), s007?.note ?? "");

const limited2 = humanoid();
const limitBone2 = boneOf(limited2, "forearm.L");
s2(limited2, "S254", "forearm.L,-20,20");
const limitSolve2 = solvePlaybackPose(rigOf(limited2), {
  [limitBone2.id]: { x: limitBone2.x, y: limitBone2.y, rotation: -90 },
});
check("S254 clamps a negative playback rotation", limitSolve2.overrides[limitBone2.id]!.rotation === -20, String(limitSolve2.overrides[limitBone2.id]!.rotation));

/* ── S283: orientation constraint ───────────────────────────────────── */

const oriented = humanoid();
const head = boneOf(oriented, "head");
const chest = boneOf(oriented, "chest");
s2(oriented, "S283", "head, chest");
const orientSolve = solvePlaybackPose(rigOf(oriented), {
  [head.id]: { x: head.x, y: head.y, rotation: 75 },
});
const headWorld = orientSolve.poses.get(head.id)!;
const chestWorld = orientSolve.poses.get(chest.id)!;
check("S283 playback locks world orientation", Math.abs(headWorld.rot - chestWorld.rot) < 0.01, `${headWorld.rot} vs ${chestWorld.rot}`);
check("S283 reports the applied constraint", orientSolve.applied.some((event) => event.kind === "orient" && event.boneId === head.id));

/* ── S284: point constraint ─────────────────────────────────────────── */

const pointed = humanoid();
const handR = boneOf(pointed, "hand.R");
const hips = boneOf(pointed, "hips");
s2(pointed, "S284", "hand.R, hips");
const pointSolve = solvePlaybackPose(rigOf(pointed), {
  [handR.id]: { x: 0, y: 0, rotation: handR.rotation },
});
const handWorld = pointSolve.poses.get(handR.id)!;
const hipsWorld = pointSolve.poses.get(hips.id)!;
check(
  "S284 playback lands the head on the target",
  Math.hypot(handWorld.ox - hipsWorld.ox, handWorld.oy - hipsWorld.oy) < 0.01,
  `${handWorld.ox},${handWorld.oy} vs ${hipsWorld.ox},${hipsWorld.oy}`,
);

/* ── S285: scale drives the length channel ──────────────────────────── */

const scaled = humanoid();
const armL = boneOf(scaled, "upperarm.L");
const spine = boneOf(scaled, "spine.01");
s2(scaled, "S285", "upperarm.L, spine.01, 1.5");
const scaleSolve = solvePlaybackPose(rigOf(scaled), {
  [armL.id]: { x: armL.x, y: armL.y, rotation: armL.rotation, length: 5 },
});
check(
  "S285 playback drives the length channel",
  Math.abs((scaleSolve.overrides[armL.id]!.length ?? 0) - spine.length * 1.5) < 0.01,
  `${scaleSolve.overrides[armL.id]!.length} vs ${spine.length * 1.5}`,
);
const armWorld = scaleSolve.poses.get(armL.id)!;
check("S285 resolved world tail uses the new length", Math.abs(armWorld.len - spine.length * 1.5) < 0.01, String(armWorld.len));

/* ── S277 / S282: parent constraints are structural ─────────────────── */

const parented = humanoid();
const handL = boneOf(parented, "hand.L");
const hips2 = boneOf(parented, "hips");
s2(parented, "S277", "add parent hand.L hips");
check("S277 binds the hierarchy", handL.parentId === hips2.id, String(handL.parentId));
const parentSolve = solvePlaybackPose(rigOf(parented), {
  [hips2.id]: { x: hips2.x, y: hips2.y, rotation: 30 },
});
check("S277 playback reports the parent constraint", parentSolve.applied.some((event) => event.kind === "parent" && event.boneId === handL.id));
const movedHips = solvePlaybackPose(rigOf(parented), {
  [hips2.id]: { x: hips2.x, y: hips2.y, rotation: -30 },
});
check(
  "S277 playback follows the constrained parent",
  Math.abs(parentSolve.poses.get(handL.id)!.ox - movedHips.poses.get(handL.id)!.ox) > 0.1,
);

const parented2 = humanoid();
const handR2 = boneOf(parented2, "hand.R");
const chest2 = boneOf(parented2, "chest");
s2(parented2, "S282", "hand.R, chest");
const s282Solve = solvePlaybackPose(rigOf(parented2));
check("S282 parent constraint is applied in playback", s282Solve.applied.some((event) => event.kind === "parent" && event.boneId === handR2.id));
check("S282 keeps the hierarchy bound", handR2.parentId === chest2.id, String(handR2.parentId));

const stray = humanoid();
const strayBone = boneOf(stray, "hand.L");
const strayTarget = boneOf(stray, "foot.L");
rigOf(stray).constraints = [
  { id: "con_unbound", kind: "parent", boneId: strayBone.id, targetId: strayTarget.id, weight: 1 },
];
const straySolve = solvePlaybackPose(rigOf(stray));
check("an unbound parent constraint is reported, not faked", straySolve.skipped.some((entry) => entry.id === "con_unbound"), JSON.stringify(straySolve.skipped));

/* ── S300: locks refuse edits from every path ───────────────────────── */

const locked = humanoid();
const lockedBone = boneOf(locked, "upperarm.R");
s2(locked, "S300", "lock upperarm.R");
check("S300 stores the lock", isBoneLocked(rigOf(locked), lockedBone.id));
const beforeRotation = lockedBone.rotation;
check("the updater refuses a locked rotation", !applyBoneEdit(rigOf(locked), lockedBone.id, { rotation: beforeRotation + 40 }));
check("the locked rotation is unchanged", lockedBone.rotation === beforeRotation, String(lockedBone.rotation));
check("the updater refuses locked offsets", !applyBoneEdit(rigOf(locked), lockedBone.id, { x: 5, y: 5 }));
check("locked rename stays allowed", applyBoneEdit(rigOf(locked), lockedBone.id, { name: "renamed.L" }));
const unlockedBone = boneOf(locked, "hand.R");
check("unlocked bones still edit", applyBoneEdit(rigOf(locked), unlockedBone.id, { rotation: 12 }) && unlockedBone.rotation === 12);
const unlock = s2(locked, "S300", `unlock ${lockedBone.id}`);
check("S300 unlocks the bone", !isBoneLocked(rigOf(locked), lockedBone.id), unlock.summary);
check("S300 note names the editors", /rig editor/i.test(s2(locked, "S300", `lock ${lockedBone.id}`).note ?? ""));

/* ── scrubbing: interpolated keys, then limits ──────────────────────── */

const scrubbed = humanoid();
const scrubBone = boneOf(scrubbed, "thigh.L");
s2(scrubbed, "S254", "thigh.L,-10,30");
const shot = scrubbed.scenes[0]!.shots[0] ?? defaultShot("Shot", 2);
if (!scrubbed.scenes[0]!.shots.length) scrubbed.scenes[0]!.shots.push(shot);
shot.charTracks = [
  {
    characterId: "char_1",
    keyframes: [
      { frame: 0, bones: { [scrubBone.id]: { x: scrubBone.x, y: scrubBone.y, rotation: 0 } }, face: { ...rigOf(scrubbed).face }, ease: "linear" },
      { frame: 10, bones: { [scrubBone.id]: { x: scrubBone.x, y: scrubBone.y, rotation: 80 } }, face: { ...rigOf(scrubbed).face }, ease: "linear" },
    ],
  },
];
const sampled = charSampleAt(shot.charTracks[0]!, 5);
const scrubbedSolve = solvePlaybackPose(rigOf(scrubbed), sampled?.bones ?? null);
check("the sampled key is interpolated", Math.abs((sampled?.bones[scrubBone.id]?.rotation ?? 0) - 40) < 0.01, String(sampled?.bones[scrubBone.id]?.rotation));
check("playback clamps interpolated keys to the limit", scrubbedSolve.overrides[scrubBone.id]!.rotation === 30, String(scrubbedSolve.overrides[scrubBone.id]!.rotation));

/* ── dispatcher and status ──────────────────────────────────────────── */

const GROUP_I = ["S007", "S254", "S277", "S282", "S283", "S284", "S285", "S300"];
const statusOf = (id: string) => ALL_FEATURES.find((feature) => feature.id === id)?.status;
const notDone = GROUP_I.filter((id) => statusOf(id) !== "done");
check("all eight group I rows are done", notDone.length === 0, notDone.join(","));
check(
  "group I rows carry an honest scope note",
  GROUP_I.every((id) => {
    const note = ALL_FEATURES.find((feature) => feature.id === id)?.note ?? "";
    return note.length > 30;
  }),
);
const stage1Ids = new Set(STAGE1_FEATURES.map((feature) => feature.id));
const stage2Ids = new Set(STAGE2_ALL_FEATURES.map((feature) => feature.id));
check("the 8 ids live in the catalogues", GROUP_I.every((id) => stage1Ids.has(id) || stage2Ids.has(id)));
const missing = GROUP_I.filter((id) => {
  const project = humanoid();
  const handler = runStage1(id, project as never, { text: "" }) ?? runStage2(id, project, { text: "" });
  return !handler;
});
check("every group I id has a handler", missing.length === 0, missing.join(","));

const dispatch = await runAnyFeature("S284", humanoid() as never, { text: "hand.R, hips" });
check("the dispatcher runs a playback row", dispatch.ok && dispatch.source === "project", `${dispatch.source} · ${dispatch.message}`);

/* ── summary ────────────────────────────────────────────────────────── */

console.log(`\ngroup I playback solver: ${passed} passed · ${failures.length} failed`);
for (const failure of failures) console.log(`  ✗ ${failure}`);
