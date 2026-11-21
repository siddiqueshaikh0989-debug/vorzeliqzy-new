/**
 * Batch 3, stage 3 acceptance — S551–S575.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-stage3c-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzs3c.mjs && node /tmp/vzs3c.mjs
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

const { STAGE3C_FEATURES } = await import("../src/lib/vz-stage3/catalog-3");
const { runStage3, hasStage3 } = await import("../src/lib/vz-stage3/run");
const { runStage2 } = await import("../src/lib/vz-stage2/run");
const { solveFK } = await import("../src/lib/animation-studio/rig");
const { defaultRigState, defaultScene } = await import("../src/lib/animation-studio/types");
const { saveAnimProject, getAnimProject } = await import("../src/lib/animation-studio/store");
const { newObject, uvSphereMesh } = await import("../src/lib/animation-studio/model3d");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

let seq = 0;
function freshProject() {
  seq += 1;
  const project = {
    meta: {
      id: `proj_s3c_${seq}`,
      name: `Stage 3C Fixture ${seq}`,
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
  (project as unknown as { models3d?: unknown }).models3d = {
    objects: [newObject("Body", uvSphereMesh(60, 16, 12))],
    grid: { size: 10, snap: 1, space: "world" },
    budget: 20000,
  };

  saveAnimProject(project as never);
  return project;
}
type Fixture = ReturnType<typeof freshProject>;
const rigOf = (project: Fixture) => project.characters[0]!.rig;
const bodyOf = (project: Fixture) => (project as unknown as {
  models3d: { objects: Array<{ positions: unknown[]; skin?: { influences: Array<Array<{ boneId: string; weight: number }>> } }> };
}).models3d.objects[0]!;
const run = (project: Fixture, id: string, text = "", character?: string) => {
  const result = runStage3(id, project, { text, ...(character ? { character } : {}) });
  if (!result) throw new Error(`no handler for ${id}`);
  if (result.apply) result.apply(project);
  return result;
};
const runB2 = (project: Fixture, id: string, text = "") => {
  const result = runStage2(id, project, { text });
  if (result?.apply) result.apply(project);
  return result;
};
const humanoid = (project: Fixture) => {
  runB2(project, "S251");
  return project;
};
const bone = (project: Fixture, name: string) =>
  rigOf(project).bones.find((entry) => entry.name === name);

/* ── catalogue ─────────────────────────────────────────────────────── */

check("25 stage-3 features", STAGE3C_FEATURES.length === 25, String(STAGE3C_FEATURES.length));
check(
  "ids S551–S575",
  STAGE3C_FEATURES.every((feature, index) => feature.id === `S${551 + index}`),
);
const originals = [
  "Rig Version History & Diff Engine",
  "Pose Control Configuration Preset Library",
  "Granular Rig Freeze & Lock Controller",
  "Universal Rig Import/Export Converter",
  "Universal Character Rigging Workspace",
  "Sub-Atomic Joint Binding Synthesizer",
  "Non-Linear Curve IK Solver",
  "Volumetric Skin Tension Estimator",
  "Multi-Limb Synchronization Rig Mesh",
  "Real-Time Weight Paint Brush Array",
  "Bone Weight Symmetry Enforcer",
  "Dynamic Rig Constraint Matrix",
  "Universal MoCap Bone Mapping Interface",
  "Retargeting Velocity Matcher",
  "Rig Pose Interpolation Engine",
  "Custom Rig Widget UI Designer",
  "Spatial Parent Constraint System",
  "Orientation Lock Constraint Engine",
  "Point Position Constraint Tool",
  "Scale Factor Constraint Editor",
  "Re-Parenting Space Switcher Core",
  "Symmetrical Bone Mirroring Engine",
  "Modular Rig Asset Library",
  "Biped Humanoid Rig Blueprint",
  "Quadruped Beast Rig Blueprint",
];
check(
  "original names preserved verbatim",
  STAGE3C_FEATURES.every((feature, index) => feature.original === originals[index]),
);
check(
  "three names on every feature",
  STAGE3C_FEATURES.every(
    (feature) =>
      feature.original.length > 5 && feature.professional.length > 5 && feature.easy.length > 2,
  ),
);
const split = {
  done: STAGE3C_FEATURES.filter((feature) => feature.status === "done").length,
  partial: STAGE3C_FEATURES.filter((feature) => feature.status === "partial").length,
  planned: STAGE3C_FEATURES.filter((feature) => feature.status === "planned").length,
};
check(
  "status split 25 ready / 0 partial / 0 planned",
  split.done === 25 && split.partial === 0 && split.planned === 0,
  JSON.stringify(split),
);
check(
  "every id has a handler",
  STAGE3C_FEATURES.every((feature) => hasStage3(feature.id)),
);
check(
  "partial rows explain the gap",
  STAGE3C_FEATURES.filter((feature) => feature.status === "partial").every(
    (feature) => (feature.note ?? "").length > 40,
  ),
);

/* ── versions, presets, locks, import/export ───────────────────────── */

const p551 = humanoid(freshProject());
run(p551, "S551", "save Take 1");
bone(p551, "hand.L")!.rotation = 40;
const s551 = run(p551, "S551", "diff");
check("S551 snapshots and diffs", /1 bone\(s\) differ/.test(s551.summary), s551.summary);
const s551r = run(p551, "S551", "restore");
check("S551 restores a version", Math.abs(bone(p551, "hand.L")!.rotation) < 0.01, s551r.summary);

const p552 = humanoid(freshProject());
run(p552, "S552", "save Teleport");
bone(p552, "spine.01")!.rotation = -22;
run(p552, "S552", "apply Teleport");
check(
  "S552 shares the pose preset library",
  p552.poses.length === 1 && Math.abs(bone(p552, "spine.01")!.rotation) < 0.01,
  String(p552.poses.length),
);

const p553 = humanoid(freshProject());
run(p553, "S553", "hand.L");
check("S553 stores the lock", rigOf(p553).locks?.[bone(p553, "hand.L")!.id] === true);
const lockedBone = bone(p553, "hand.L")!;
const p553b = humanoid(freshProject());
const lockBone = bone(p553b, "hand.R")!;
run(p553b, "S553", "hand.R");
runStage2("S537", p553b, { text: "hand.R,head" })?.apply?.(p553b);
const lockedWorld = solveFK(rigOf(p553b).bones);
const handWorld553 = lockedWorld.get(lockBone.id)!;
const headWorld553 = lockedWorld.get(bone(p553b, "head")!.id)!;
check(
  "S553 locks are enforced by the solver",
  Math.hypot(headWorld553.ox - handWorld553.ox, headWorld553.oy - handWorld553.oy) > 10,
  `${Math.hypot(headWorld553.ox - handWorld553.ox, headWorld553.oy - handWorld553.oy).toFixed(1)}u`,
);

const p554 = humanoid(freshProject());
run(p554, "S554", "export Hero");
check(
  "S554 exports a rig payload",
  p554.templates.length === 1 && /"rig"/.test(p554.templates[0]!.payload),
);
run(p554, "S510", "replace");
runB2(p554, "S251");
const s554 = run(p554, "S554", "import");
check(
  "S554 imports the payload back",
  /Imported/.test(s554.summary) && rigOf(p554).bones.length === 20,
  s554.summary,
);

const p555 = humanoid(freshProject());
const s555 = run(p555, "S555");
check(
  "S555 reports the workspace and fills weights",
  /workspace/.test(s555.summary) && !!rigOf(p555).weights,
  s555.summary,
);

const p556 = humanoid(freshProject());
rigOf(p556).bones.push({
  id: "bone_loose",
  name: "loose.helper",
  parentId: null,
  x: 34,
  y: 12,
  rotation: 0,
  length: 8,
});
const s556 = run(p556, "S556");
check(
  "S556 binds the mesh to the rig",
  !!bodyOf(p556).skin && /joint binding system/i.test(s556.summary),
  s556.summary,
);

/* ── curve IK, tension, limbs, weights ─────────────────────────────── */

const p557 = humanoid(freshProject());
const s557 = run(p557, "S557", "hand.L,3,40,60,110");
check(
  "S557 conforms a chain to a curve",
  /Bézier/.test(s557.summary) && rigOf(p557).chains.length === 1,
  s557.summary,
);
check(
  "S557 changes bone rotations",
  rigOf(p557).bones.some(
    (entry) => /upperarm|forearm/.test(entry.name) && Math.abs(entry.rotation) > 0.1,
  ),
);

const p558 = humanoid(freshProject());
run(p558, "S557", "hand.L,3,30");
const s558 = run(p558, "S558", "hand.L");
check(
  "S558 measures chain tension",
  /stretch|compressed|compressed/.test(s558.summary) || /%/.test(s558.summary),
  s558.summary,
);

const p559 = humanoid(freshProject());
bone(p559, "thigh.L")!.rotation = 20;
run(p559, "S559", "15,thigh");
check(
  "S559 phase-syncs the opposite limb",
  Math.abs(bone(p559, "thigh.R")!.rotation - 35) < 0.01,
  String(bone(p559, "thigh.R")!.rotation),
);

const p560 = humanoid(freshProject());
run(p560, "S560", "smooth,0.6");
const p560skin = bodyOf(p560).skin;
const p560sum = (p560skin?.influences ?? []).reduce(
  (sum, row) => sum + row.reduce((a, b) => a + b.weight, 0),
  0,
);
check("S560 brushes the vertex weight matrix", p560sum > 0, String(p560sum));

const p561 = humanoid(freshProject());
const w561 = rigOf(p561).weights ?? {};
const left = bone(p561, "upperarm.L")!;
const right = bone(p561, "upperarm.R")!;
rigOf(p561).weights = {
  ...w561,
  [left.id]: { [bone(p561, "hips")!.id]: 1 },
  [right.id]: { [bone(p561, "hips")!.id]: 0 },
};
run(p561, "S561");
const merged = rigOf(p561).weights?.[left.id]?.[bone(p561, "hips")!.id] ?? 0;
check("S561 symmetrises the weight rows", Math.abs(merged - 0.5) < 0.2, String(merged));

const p562 = humanoid(freshProject());
run(p562, "S534", "orient:hand.L>head");
const s562 = run(p562, "S562");
check(
  "S562 lists the constraint matrix",
  /constraint\(s\): orient/.test(s562.summary),
  s562.summary,
);
run(p562, "S562", "off");
check(
  "S562 mutes constraints",
  (rigOf(p562).constraints ?? []).every((entry) => entry.weight === 0),
);

/* ── retargeting, poses, widgets ───────────────────────────────────── */

const p563 = humanoid(freshProject());
const s563 = run(p563, "S563", "hips=hips|head=head|hand.L=hand.R");
check(
  "S563 stores a mocap mapping",
  Object.keys(rigOf(p563).boneMap ?? {}).filter((key) => key.startsWith("mocap:")).length === 3,
  s563.summary,
);
check("S563 reports unmapped channels", /unmapped/.test(s563.summary));

const p564 = humanoid(freshProject());
run(p564, "S552", "save Reference");
bone(p564, "spine.01")!.rotation = 20;
const s564 = run(p564, "S564", "0.5");
check(
  "S564 retimes the pose delta",
  Math.abs(bone(p564, "spine.01")!.rotation - 10) < 0.01,
  s564.summary,
);

const p565 = humanoid(freshProject());
bone(p565, "spine.01")!.rotation = 0;
run(p565, "S552", "save A");
bone(p565, "spine.01")!.rotation = 40;
run(p565, "S552", "save B");
const s565 = run(p565, "S565", "0.5");
check(
  "S565 interpolates between poses",
  Math.abs(bone(p565, "spine.01")!.rotation - 20) < 0.01,
  s565.summary,
);

const p566 = humanoid(freshProject());
const s566 = run(p566, "S566", "hand.L=circle:#f0f");
check(
  "S566 stores widget specs",
  Object.keys(rigOf(p566).boneMap ?? {}).some((key) => key.startsWith("ctrl:")),
  s566.summary,
);

const p567 = humanoid(freshProject());
run(p567, "S567", "hand.L,chest");
check(
  "S567 parent constraint stored",
  (rigOf(p567).constraints ?? []).some((entry) => entry.kind === "parent"),
);
check("S567 re-parents the bone", bone(p567, "hand.L")!.parentId === bone(p567, "chest")!.id);

const p568 = humanoid(freshProject());
const s568 = run(p568, "S568", "hand.L,hand.R");
const w568 = solveFK(rigOf(p568).bones);
check(
  "S568 locks orientation to the target",
  Math.abs(w568.get(bone(p568, "hand.L")!.id)!.rot - w568.get(bone(p568, "hand.R")!.id)!.rot) <
    0.01,
  s568.summary,
);
check(
  "S568 pins the joint limit",
  Math.abs(
    (rigOf(p568).limits?.[bone(p568, "hand.L")!.id]?.max ?? 99) -
      (rigOf(p568).limits?.[bone(p568, "hand.L")!.id]?.min ?? 0),
  ) < 0.01,
);

const p569 = humanoid(freshProject());
run(p569, "S569", "hand.L,head");
const w569 = solveFK(rigOf(p569).bones);
check(
  "S569 point constraint closes the gap",
  Math.hypot(
    w569.get(bone(p569, "hand.L")!.id)!.ox - w569.get(bone(p569, "head")!.id)!.ox,
    w569.get(bone(p569, "hand.L")!.id)!.oy - w569.get(bone(p569, "head")!.id)!.oy,
  ) < 0.01,
);

const p570 = humanoid(freshProject());
run(p570, "S570", "spine.01,spine.02,1.25");
check(
  "S570 scales the bone length",
  Math.abs(bone(p570, "spine.01")!.length - bone(p570, "spine.02")!.length * 1.25) < 0.01,
);

const p571 = humanoid(freshProject());
run(p571, "S571", "forearm.L,chest");
check(
  "S571 switches the bone's space",
  bone(p571, "forearm.L")!.parentId === bone(p571, "chest")!.id,
);

const p572 = humanoid(freshProject());
bone(p572, "upperarm.L")!.rotation = 30;
run(p572, "S572");
check("S572 mirrors the rig", Math.abs(bone(p572, "upperarm.R")!.rotation + 30) < 0.01);

const p573 = humanoid(freshProject());
run(p573, "S573", "save Hero asset");
check("S573 saves a rig asset", p573.templates.length === 1);
runB2(p573, "S251");
const s573 = run(p573, "S573", "apply Hero asset");
check(
  "S573 applies a rig asset",
  /Applied/.test(s573.summary) && rigOf(p573).bones.length === 20,
  s573.summary,
);

const p574 = freshProject();
const s574 = run(p574, "S574");
check("S574 builds the biped template", rigOf(p574).bones.length === 20, s574.summary);

const p575 = freshProject();
const s575 = run(p575, "S575", "1.3");
check("S575 builds the quadruped template", rigOf(p575).bones.length >= 10, s575.summary);

/* ── persistence and dispatcher ────────────────────────────────────── */

saveAnimProject(p573 as never);
const reopened = getAnimProject(p573.meta.id)!;
check("rig assets survive reopening", reopened.templates.length === 1);
saveAnimProject(p553 as never);
const reopened553 = getAnimProject(p553.meta.id)!;
check(
  "locks survive reopening",
  Object.values(reopened553.characters[0]!.rig.locks ?? {}).includes(true),
);

const { runAnyFeature } = await import("../src/lib/vz-all/index");
const dispatch = await runAnyFeature("S563", p563, {});
check(
  "dispatcher runs a stage-3 batch-3 tool",
  dispatch.ok && dispatch.source === "project",
  dispatch.message,
);
const finalDispatch = await runAnyFeature("S999", p575, {});
check(
  "final catalogue ids dispatch as engines",
  finalDispatch.ok && finalDispatch.source === "engine",
  finalDispatch.message,
);

const empty = freshProject();
empty.characters = [];
const refused = runStage3("S551", empty, {})!;
check("no characters refused honestly", /no characters/i.test(refused.summary), refused.summary);

console.log(
  `\nbatch 3 stage 3: ${STAGE3C_FEATURES.length} features · ${split.done} ready · ${split.partial} partial · ${split.planned} planned`,
);
console.log(`passed ${passed}, failed ${failures.length}`);
if (failures.length) {
  console.log("\nfailures:");
  for (const failure of failures) console.log(` - ${failure}`);
  process.exitCode = 1;
} else {
  console.log("all batch-3 stage-3 checks passed");
}
