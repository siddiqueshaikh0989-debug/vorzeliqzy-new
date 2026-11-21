/**
 * Batch 3, stage 2 acceptance — S526–S550 on real character rigs.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-stage3b-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzs3b.mjs && node /tmp/vzs3b.mjs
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

const { STAGE3B_FEATURES } = await import("../src/lib/vz-stage3/catalog-2");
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
      id: `proj_s3b_${seq}`,
      name: `Stage 3B Fixture ${seq}`,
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

  const vectorShot = project.scenes[0]!.shots[0] as unknown as { layers?: unknown[] };
  vectorShot.layers = [
    {
      id: "layer_viseme",
      kind: "prop",
      name: "Viseme layer",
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
      paths: [
        {
          id: "vec_viseme_mouth",
          kind: "freeform",
          closed: true,
          color: "oklch(0.82 0.16 72)",
          strokeWidth: 3,
          filled: false,
          points: [
            { id: "vp_1", x: 40, y: 45 },
            { id: "vp_2", x: 50, y: 40 },
            { id: "vp_3", x: 60, y: 45 },
            { id: "vp_4", x: 50, y: 52 },
          ],
        },
      ],
      visible: true,
      locked: false,
    },
  ];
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
const runB2 = (project: Fixture, id: string, text = "", character?: string) => {
  const result = runStage2(id, project, { text, ...(character ? { character } : {}) });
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

check("25 stage-2 features", STAGE3B_FEATURES.length === 25, String(STAGE3B_FEATURES.length));
check(
  "ids S526–S550",
  STAGE3B_FEATURES.every((feature, index) => feature.id === `S${526 + index}`),
);
check(
  "three names on every feature",
  STAGE3B_FEATURES.every(
    (feature) =>
      feature.original.length > 5 && feature.professional.length > 5 && feature.easy.length > 2,
  ),
);
const originals = [
  "Anatomical Clavicle & Shoulder Rig Mesh",
  "Micro-Finger Pose Interface Controller",
  "Anatomical Toe Rig & Weight Balancer",
  "Facial Bone Mesh Sculpting Rig",
  "Jaw Mastication Rig & Constraint Tool",
  "Sub-Surface Eyebrow Deformation Tool",
  "Viseme Shape Key Vector Editor",
  "Custom Rig Controller Shape Generator",
  "Complex Spatial Rig Constraint Suite",
  "Target Aiming & Tracking Constraint Engine",
  "Orientation Alignment Constraint Tool",
  "Positional Point Constraint Engine",
  "Multi-Axis Scale Constraint Controller",
  "Dynamic Space Re-Parenting Engine",
  "Zero-Latency Rig Mirroring Suite",
  "Symmetrical Rig Sync Core",
  "Modular Biped Rig Template Vault",
  "Creature & Mythological Rig Generator",
  "Hard-Surface Mechanical Rig Builder",
  "Vehicle Kinematic Rig System",
  "Interactive Prop Rigging System",
  "Automated Rig Integrity Inspector",
  "Real-Time Rig Error Detector",
  "Vertex Influence Matrix Editor",
  "Rig Performance Telemetry Profiler",
];
check(
  "original names preserved verbatim",
  STAGE3B_FEATURES.every((feature, index) => feature.original === originals[index]),
);
const split = {
  done: STAGE3B_FEATURES.filter((feature) => feature.status === "done").length,
  partial: STAGE3B_FEATURES.filter((feature) => feature.status === "partial").length,
  planned: STAGE3B_FEATURES.filter((feature) => feature.status === "planned").length,
};
check(
  "status split 24 ready / 1 partial / 0 planned",
  split.done === 24 && split.partial === 1 && split.planned === 0,
  JSON.stringify(split),
);
check(
  "every id has a handler",
  STAGE3B_FEATURES.every((feature) => hasStage3(feature.id)),
);
check(
  "partial rows explain the gap",
  STAGE3B_FEATURES.filter((feature) => feature.status === "partial").every(
    (feature) => (feature.note ?? "").length > 40,
  ),
);

/* ── rig families ──────────────────────────────────────────────────── */

const p526 = humanoid(freshProject());
run(p526, "S526");
check(
  "S526 builds clavicle + shoulder chains",
  ["clavicle.L", "shoulder.L", "clavicle.R", "shoulder.R"].every((name) => !!bone(p526, name)),
);
check(
  "S526 re-parents the upperarm",
  bone(p526, "upperarm.L")!.parentId === bone(p526, "shoulder.L")!.id,
);
check("S526 stores shoulder limits", Object.keys(rigOf(p526).limits ?? {}).length >= 4);

const p527 = humanoid(freshProject());
const s527 = run(p527, "S527", "hand.L,25");
check(
  "S527 builds finger joints",
  rigOf(p527).bones.filter((entry) => /^finger\./.test(entry.name)).length === 8,
  s527.summary,
);
check(
  "S527 applies the curl",
  rigOf(p527)
    .bones.filter((entry) => /^finger\./.test(entry.name))
    .every((entry) => entry.rotation === 25 || entry.rotation === 12.5),
);

const p528 = humanoid(freshProject());
const s528 = run(p528, "S528");
check("S528 adds toe bones", !!bone(p528, "toe.L") && !!bone(p528, "toe.R"), s528.summary);
check(
  "S528 recomputes vertex weights",
  !!bodyOf(p528).skin && bodyOf(p528).skin!.influences.some((row) => row.length > 0),
);

const p529 = humanoid(freshProject());
const s529 = run(p529, "S529", "70");
check(
  "S529 builds facial bones",
  ["jaw", "brow.L", "cheek.R", "eye.L"].every((name) => !!bone(p529, name)),
  s529.summary,
);
check("S529 sets brow controls", rigOf(p529).face.browL === 70);

const p530 = humanoid(freshProject());
const s530 = run(p530, "S530", "80");
check(
  "S530 rigs the jaw with a limit",
  !!bone(p530, "jaw") && !!rigOf(p530).limits?.[bone(p530, "jaw")!.id],
  s530.summary,
);
check(
  "S530 drives the face jaw control",
  rigOf(p530).face.jaw === 80 && !!rigOf(p530).boneMap?.["chew:jaw"],
);

const p531 = humanoid(freshProject());
run(p531, "S531", "90");
check("S531 raises brow controls", rigOf(p531).face.browL === 90 && rigOf(p531).face.browR === 90);

const p532 = humanoid(freshProject());
run(p532, "S532", "O,12");
check(
  "S532 writes a mouth cue",
  rigOf(p532).mouthCues.some((cue) => cue.frame === 12 && cue.shape === "O"),
);
check("S532 sets mouth controls", rigOf(p532).face.mouthOpen === 68);

const p533 = humanoid(freshProject());
const s533 = run(p533, "S533", "hand.L=circle|hand.R=square");
check(
  "S533 stores control shapes",
  Object.keys(rigOf(p533).boneMap ?? {}).filter((key) => key.startsWith("ctrl:")).length === 2,
  s533.summary,
);

/* ── constraints ───────────────────────────────────────────────────── */

const p534 = humanoid(freshProject());
const s534 = run(p534, "S534", "orient:hand.L>head|point:hand.R>head");
check("S534 stores both constraints", (rigOf(p534).constraints ?? []).length === 2, s534.summary);
check(
  "S534 solves them immediately",
  Math.abs(
    solveFK(rigOf(p534).bones).get(bone(p534, "hand.L")!.id)!.rot -
      solveFK(rigOf(p534).bones).get(bone(p534, "head")!.id)!.rot,
  ) < 0.01,
);

const p535 = humanoid(freshProject());
const s535 = run(p535, "S535", "head,hand.R");
check(
  "S535 aims and stores orient constraint",
  /aims at/.test(s535.summary) &&
    (rigOf(p535).constraints ?? []).some((entry) => entry.kind === "orient"),
  s535.summary,
);

const p536 = humanoid(freshProject());
run(p536, "S536", "hand.L,hand.R");
const w536 = solveFK(rigOf(p536).bones);
check(
  "S536 aligns orientation",
  Math.abs(w536.get(bone(p536, "hand.L")!.id)!.rot - w536.get(bone(p536, "hand.R")!.id)!.rot) <
    0.01,
);

const p537 = humanoid(freshProject());
run(p537, "S537", "hand.L,head");
const w537 = solveFK(rigOf(p537).bones);
check(
  "S537 pins the bone to its target",
  Math.hypot(
    w537.get(bone(p537, "hand.L")!.id)!.ox - w537.get(bone(p537, "head")!.id)!.ox,
    w537.get(bone(p537, "hand.L")!.id)!.oy - w537.get(bone(p537, "head")!.id)!.oy,
  ) < 0.01,
);

const p538 = humanoid(freshProject());
const s538 = run(p538, "S538", "spine.01,spine.02,1.5");
check(
  "S538 drives length from the target",
  Math.abs(bone(p538, "spine.01")!.length - bone(p538, "spine.02")!.length * 1.5) < 0.01,
  s538.summary,
);
check(
  "S538 stores the scale constraint",
  (rigOf(p538).constraints ?? []).some((entry) => entry.kind === "scale" && entry.weight === 1.5),
);

const p539 = humanoid(freshProject());
run(p539, "S511", "1,2,8"); // hair bones to re-parent
const hairName = rigOf(p539).bones.find((entry) => /^hair\.s1\.02$/.test(entry.name))?.name;
const s539 = hairName ? run(p539, "S539", `${hairName},chest`) : null;
check(
  "S539 re-parents while keeping world pose",
  !!hairName && bone(p539, hairName)!.parentId === bone(p539, "chest")!.id,
  s539?.summary,
);

const p540 = humanoid(freshProject());
bone(p540, "upperarm.L")!.rotation = 35;
run(p540, "S540");
check("S540 mirrors rotations", Math.abs(bone(p540, "upperarm.R")!.rotation + 35) < 0.01);

const p541 = humanoid(freshProject());
bone(p541, "forearm.L")!.rotation = 42;
run(p541, "S541");
check("S541 syncs left to right", Math.abs(bone(p541, "forearm.R")!.rotation - 42) < 0.01);

const p542 = freshProject();
const s542 = run(p542, "S542", "Hero biped");
check("S542 builds the biped template", rigOf(p542).bones.length === 20, s542.summary);
check(
  "S542 saves a rig template",
  p542.templates.length === 1 && /"rig"/.test(p542.templates[0]!.payload),
);

const p543 = freshProject();
const s543 = run(p543, "S543", "quadruped,1.2");
check("S543 builds a creature rig", rigOf(p543).bones.length >= 10, s543.summary);
const p543mech = freshProject();
run(p543mech, "S543", "mecha");
check("S543 switches family", rigOf(p543mech).bones.length === 17);

const p544 = freshProject();
const s544 = run(p544, "S544", "1.1");
check(
  "S544 builds the mechanical rig",
  rigOf(p544).bones.length === 17 && Object.keys(rigOf(p544).limits ?? {}).length === 12,
  s544.summary,
);

const p545 = freshProject();
const s545 = run(p545, "S545", "120,70");
check("S545 builds the vehicle rig", rigOf(p545).bones.length >= 6, s545.summary);

const p546 = humanoid(freshProject());
const s546 = run(p546, "S546", "hand.R,sword");
check(
  "S546 builds prop bones under the hand",
  rigOf(p546).bones.filter((entry) => /^sword\./.test(entry.name)).length === 2,
  s546.summary,
);
check(
  "S546 parents the prop to the hand",
  bone(p546, "sword.root")!.parentId === bone(p546, "hand.R")!.id,
);

/* ── diagnostics and weights ───────────────────────────────────────── */

const p547 = humanoid(freshProject());
rigOf(p547).bones[0]!.parentId = "bone_missing";
rigOf(p547).chains.push({
  id: "broken",
  endBoneId: "nope",
  length: 2,
  tx: 0,
  ty: 0,
  enabled: true,
  blend: 1,
});
const s547 = run(p547, "S547", "fix");
check(
  "S547 detects and repairs issues",
  /repaired/.test(s547.summary) && !rigOf(p547).chains.some((entry) => entry.id === "broken"),
  s547.summary,
);
check("S547 re-roots the orphan", rigOf(p547).bones[0]!.parentId === null);

const p548 = humanoid(freshProject());
rigOf(p548).bones[2]!.parentId = "gone";
const s548 = run(p548, "S548");
check(
  "S548 reports the broken parent",
  /detected/.test(s548.summary) && s548.details.length > 0,
  s548.summary,
);
check("S548 does not mutate", rigOf(p548).bones[2]!.parentId === "gone");

const p549 = humanoid(freshProject());
const s549 = run(p549, "S549", `0,${bone(p549, "hips")!.id},0.6`);
const p549skin = bodyOf(p549).skin!;
const written = p549skin.influences[0] ?? [];
const rowTotal = written.reduce((sum, entry) => sum + entry.weight, 0);
check(
  "S549 writes influence values",
  (written.find((entry) => entry.boneId === bone(p549, "hips")!.id)?.weight ?? 0) > 0.5,
  JSON.stringify(written),
);
check("S549 renormalises rows", Math.abs(rowTotal - 1) < 1e-4, String(rowTotal));

const p550 = humanoid(freshProject());
runB2(p550, "S504", "hand.L,3");
const s550 = run(p550, "S550");
check(
  "S550 measures per-stage CPU cost",
  /CPU per evaluation/.test(s550.summary) && /frame budget/.test(s550.summary),
  s550.summary,
);
check("S550 stays honest about GPU time", /GPU/.test(s550.note ?? ""), s550.note ?? "");
check("S550 is read-only", !s550.apply);

/* ── persistence and dispatcher ────────────────────────────────────── */

saveAnimProject(p537 as never);
const reopened = getAnimProject(p537.meta.id)!;
check(
  "constraints survive reopening",
  (reopened.characters[0]!.rig.constraints ?? []).length === 1,
);
saveAnimProject(p542 as never);
const reopened542 = getAnimProject(p542.meta.id)!;
check("rig templates survive reopening", reopened542.templates.length === 1);

const { runAnyFeature } = await import("../src/lib/vz-all/index");
const dispatch = await runAnyFeature("S526", p526, {});
check(
  "dispatcher runs a stage-2 batch-3 tool",
  dispatch.ok && dispatch.source === "project",
  dispatch.message,
);
const finalDispatch = await runAnyFeature("S999", p526, {});
check(
  "final catalogue ids dispatch as engines",
  finalDispatch.ok && finalDispatch.source === "engine",
  finalDispatch.message,
);

const empty = freshProject();
empty.characters = [];
const refused = runStage3("S526", empty, {})!;
check("no characters refused honestly", /no characters/i.test(refused.summary), refused.summary);
const unknown = runStage3("S543", p543, { character: "Nobody" })!;
check(
  "unknown character refused honestly",
  /No character named/i.test(unknown.summary),
  unknown.summary,
);

console.log(
  `\nbatch 3 stage 2: ${STAGE3B_FEATURES.length} features · ${split.done} ready · ${split.partial} partial · ${split.planned} planned`,
);
console.log(`passed ${passed}, failed ${failures.length}`);
if (failures.length) {
  console.log("\nfailures:");
  for (const failure of failures) console.log(` - ${failure}`);
  process.exitCode = 1;
} else {
  console.log("all batch-3 stage-2 checks passed");
}
