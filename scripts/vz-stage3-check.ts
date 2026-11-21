/**
 * Batch 3, stage 1 acceptance — S501–S525 on real character rigs.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-stage3-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzs3.mjs && node /tmp/vzs3.mjs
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

const { STAGE3_FEATURES } = await import("../src/lib/vz-stage3/catalog");
const { runStage3, hasStage3 } = await import("../src/lib/vz-stage3/run");
const { runStage2 } = await import("../src/lib/vz-stage2/run");
const { solveFK } = await import("../src/lib/animation-studio/rig");
const { defaultRigState, defaultScene, defaultShot } =
  await import("../src/lib/animation-studio/types");
const { saveAnimProject, getAnimProject } = await import("../src/lib/animation-studio/store");
const { newObject, uvSphereMesh } = await import("../src/lib/animation-studio/model3d");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

let seq = 0;
function freshProject(characters = 1) {
  seq += 1;
  const project = {
    meta: {
      id: `proj_s3_${seq}`,
      name: `Stage 3 Fixture ${seq}`,
      createdAt: 1,
      updatedAt: 2,
      fps: 24,
      aspect: "16:9",
      favorite: false,
      archived: false,
      thumbnail: null,
    },
    scenes: [defaultScene("Stage")],
    characters: Array.from({ length: characters }, (_, index) => ({
      id: `char_${index + 1}`,
      name: index === 0 ? "Ren" : "Beast",
      views: {},
      heightUnits: 170,
      measurements: [],
      palette: [],
      tags: [],
      notes: "",
      thumbnail: null,
      rig: defaultRigState(),
    })),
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
const rigOf = (project: Fixture, index = 0) => project.characters[index]!.rig;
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

/* ── catalogue ─────────────────────────────────────────────────────── */

check("25 stage-3 features", STAGE3_FEATURES.length === 25, String(STAGE3_FEATURES.length));
check(
  "ids S501–S525",
  STAGE3_FEATURES.every((feature, index) => feature.id === `S${501 + index}`),
);
check(
  "three names on every feature",
  STAGE3_FEATURES.every(
    (feature) =>
      feature.original.length > 5 && feature.professional.length > 5 && feature.easy.length > 2,
  ),
);
const originals = [
  "Sub-Planckian Bone Weight Binding Matrix",
  "Non-Euclidean Joint Constraint Resolver",
  "Volumetric Muscle Mass Deformer",
  "Multi-Segment Hyper-Rig IK Solver",
  "Real-Time Dermal Layer Weight Smoother",
  "Autonomous Facial Viseme-to-Bone Mapper",
  "Universal Skeleton Rig Decompiler",
  "Zero-Latency Pose Mirroring & Synchronization",
  "Biped-to-Quadruped Retargeting Engine",
  "Mechanical Piston & Mecha Rig System",
  "Procedural Hair & Strand Skeleton Generator",
  "Viewport Real-Time Rig Performance Profiler",
  "Dynamic Space Switching Control Core",
  "Automated Joint Flip & Flip-Lock Neutralizer",
  "Infinite-Scale Skeleton Pose Vault",
  "Sub-Surface Mesh Deformation Previewer",
  "Multi-Curvilinear Neck & Spine Controller",
  "Universal Character Rigging Engine",
  "Anamorphic Eye Iris Spatial Controller",
  "Sub-Pixel Hand Finger Joint Sculptor",
  "Real-Time Bone Heatmap Influence Viewer",
  "Vertex Weight Normalizer & Balancer",
  "Forward-to-Inverse Kinematics Dynamic Switcher",
  "Ground-Aware Foot Surface Snapping Solver",
  "Spatial Hand Surface Lock Rig Controller",
];
check(
  "original names preserved verbatim",
  STAGE3_FEATURES.every((feature, index) => feature.original === originals[index]),
);
const counts = {
  done: STAGE3_FEATURES.filter((feature) => feature.status === "done").length,
  partial: STAGE3_FEATURES.filter((feature) => feature.status === "partial").length,
  planned: STAGE3_FEATURES.filter((feature) => feature.status === "planned").length,
};
check(
  "status split 24 ready / 1 partial / 0 planned",
  counts.done === 24 && counts.partial === 1 && counts.planned === 0,
  JSON.stringify(counts),
);
check(
  "every id has a handler",
  STAGE3_FEATURES.every((feature) => hasStage3(feature.id)),
);
check(
  "partial rows explain the gap",
  STAGE3_FEATURES.filter((feature) => feature.status === "partial").every(
    (feature) => (feature.note ?? "").length > 40,
  ),
);

/* ── rig operations ────────────────────────────────────────────────── */

const p501 = humanoid(freshProject());
const s501 = run(p501, "S501", "upperarm.L,hips|spine.01");
check(
  "S501 builds the weight matrix",
  !!bodyOf(p501).skin && /Binding matrix/.test(s501.summary) && /dense/.test(s501.summary),
  s501.summary,
);
check("S501 reports the matrix cells", s501.details.length >= 3, String(s501.details.length));

const p502 = humanoid(freshProject());
runB2(p502, "S254", "upperarm.L,-20,20");
rigOf(p502).bones.find((bone) => bone.name === "upperarm.L")!.rotation = 190;
const s502 = run(p502, "S502");
check(
  "S502 resolves out-of-range joints",
  Math.abs(rigOf(p502).bones.find((bone) => bone.name === "upperarm.L")!.rotation) <= 20.001,
  s502.summary,
);

const p503 = humanoid(freshProject());
const s503Before = JSON.stringify(bodyOf(p503).positions);
const s503 = run(p503, "S503", "upperarm.L,1.5");
check(
  "S503 bulges real mesh volume",
  s503Before !== JSON.stringify(bodyOf(p503).positions) && /vertices bulged/.test(s503.summary),
  s503.summary,
);

const p504 = humanoid(freshProject());
const s504 = run(p504, "S504", "hand.L,3,60,120");
check(
  "S504 stores a 3-bone IK chain",
  rigOf(p504).chains.some((chain) => chain.length === 3),
  s504.summary,
);
check(
  "S504 bakes rotations",
  rigOf(p504).bones.some(
    (bone) => /upperarm|shoulder/.test(bone.name) && Math.abs(bone.rotation) > 0.01,
  ),
);

const p505 = humanoid(freshProject());
const s505 = run(p505, "S505");
const p505skin = bodyOf(p505).skin;
check(
  "S505 smooths and normalises vertex weights",
  /Smoothed weights/.test(s505.summary) &&
    !!p505skin &&
    p505skin.influences.every((row) => row.length === 0 || Math.abs(row.reduce((sum, entry) => sum + entry.weight, 0) - 1) < 1e-4),
  s505.summary,
);

const p506 = humanoid(freshProject());
rigOf(p506).mouthCues = [
  { id: "cue_1", frame: 0, shape: "O", text: "Oh" } as unknown as Parameters<
    typeof runStage3
  >[1]["characters"][0]["rig"]["mouthCues"][0],
];
const s506 = run(p506, "S506");
/* S506 now derives the viseme track from the analysed WAV spectrum (group G),
   so a project with stored cues but no audio refuses instead of reusing them. */
check(
  "S506 refuses without a WAV instead of mapping stale cues",
  /WAV|audio asset/i.test(s506.summary) && !rigOf(p506).boneMap?.["viseme:jaw"],
  s506.summary,
);

const p507 = humanoid(freshProject());
p507.templates.push({
  id: "tmpl_1",
  name: "Rig export",
  payload: JSON.stringify({
    format: "vz-rig",
    version: 2,
    rig: JSON.parse(JSON.stringify(rigOf(p507))),
  }),
  createdAt: 1,
});
const s507 = run(p507, "S507");
check(
  "S507 decompiles a stored rig",
  rigOf(p507).bones.length === 20 && /bone\(s\)/.test(s507.summary),
  s507.summary,
);

const p508 = humanoid(freshProject());
rigOf(p508).bones.find((bone) => bone.name === "upperarm.L")!.rotation = 40;
const s508 = run(p508, "S508");
check(
  "S508 mirrors the pose",
  Math.abs(rigOf(p508).bones.find((bone) => bone.name === "upperarm.R")!.rotation + 40) < 0.01,
  s508.summary,
);
runB2(p508, "S259", "sync");

const p509 = freshProject(2);
runB2(p509, "S251", "", "Ren");
runB2(p509, "S290", "replace", "Beast");
const s509 = run(p509, "S509", "Beast", "Ren");
check("S509 retargets between rigs", /Retarget \d+ bone rotation/.test(s509.summary), s509.summary);

const p510 = freshProject();
const s510 = run(p510, "S510");
check(
  "S510 builds the mecha rig",
  rigOf(p510).bones.length === 17,
  `${rigOf(p510).bones.length} · ${s510.summary}`,
);
check("S510 stores piston limits", Object.keys(rigOf(p510).limits ?? {}).length === 12);

const p511 = humanoid(freshProject());
const before511 = rigOf(p511).bones.length;
const s511 = run(p511, "S511", "4,3,10");
check(
  "S511 adds hair strand bones",
  rigOf(p511).bones.length === before511 + 12,
  `${before511} → ${rigOf(p511).bones.length} · ${s511.summary}`,
);

const p512 = humanoid(freshProject());
const s512 = run(p512, "S512");
check(
  "S512 reports CPU evaluation cost",
  /CPU per evaluation/.test(s512.summary) && !s512.apply,
  s512.summary,
);

const p513 = humanoid(freshProject());
const s513 = run(p513, "S513", "hand,hips");
check(
  "S513 switches bone space",
  rigOf(p513)
    .bones.filter((bone) => /^hand\./.test(bone.name))
    .every(
      (bone) => bone.parentId === rigOf(p513).bones.find((entry) => entry.name === "hips")!.id,
    ),
  s513.summary,
);

const p514 = humanoid(freshProject());
rigOf(p514).bones[0]!.rotation = 540;
const s514 = run(p514, "S514");
check(
  "S514 neutralises joint flips",
  Math.abs(rigOf(p514).bones[0]!.rotation) <= 180,
  s514.summary,
);

const p515 = humanoid(freshProject());
rigOf(p515).bones.find((bone) => bone.name === "spine.01")!.rotation = 18;
const s515save = run(p515, "S515", "save Hero");
rigOf(p515).bones.find((bone) => bone.name === "spine.01")!.rotation = -30;
const s515apply = run(p515, "S515", "apply Hero");
check(
  "S515 saves and restores a pose",
  Math.abs(rigOf(p515).bones.find((bone) => bone.name === "spine.01")!.rotation - 18) < 0.01,
  `${s515save.summary} · ${s515apply.summary}`,
);
check("S515 stores the pose in the project", p515.poses.length === 1 && !!p515.poses[0]!.rigPose);

const p516 = humanoid(freshProject());
const s516 = run(p516, "S516", "spine.01,40");
check("S516 measures skin displacement", /moved \d+\/\d+ vertices/.test(s516.summary), s516.summary);

const p517 = humanoid(freshProject());
const s517 = run(p517, "S517", "4,2,10");
check(
  "S517 rebuilds spine and neck",
  rigOf(p517).bones.filter((bone) => /^spine\.\d/.test(bone.name)).length === 4 &&
    rigOf(p517).bones.filter((bone) => /^neck\.\d/.test(bone.name)).length === 2,
  s517.summary,
);

const p518 = humanoid(freshProject());
const s518 = run(p518, "S518");
check(
  "S518 fills weights and limits",
  !!rigOf(p518).weights && Object.keys(rigOf(p518).limits ?? {}).length > 0,
  s518.summary,
);

const p519 = humanoid(freshProject());
const s519 = run(p519, "S519", "hand.L");
check(
  "S519 creates eye bones",
  rigOf(p519).bones.filter((bone) => /^eye\./.test(bone.name)).length === 2,
  s519.summary,
);
check(
  "S519 records the gaze target",
  rigOf(p519).boneMap?.["gaze:target"] ===
    rigOf(p519).bones.find((bone) => bone.name === "hand.L")!.id,
);

const p520 = humanoid(freshProject());
const s520 = run(p520, "S520", "hand.L,30|40|20");
check(
  "S520 creates finger joints",
  rigOf(p520).bones.filter((bone) => /^finger\d/.test(bone.name)).length === 8,
  s520.summary,
);
check(
  "S520 binds the mesh to the new finger bones",
  !!bodyOf(p520).skin && bodyOf(p520).skin!.influences.length === bodyOf(p520).positions.length,
  s520.summary,
);

const p521 = humanoid(freshProject());
run(p521, "S518");
/* Group K colours the bound mesh, so bind the fixture body first. */
const { bindMesh } = await import("../src/lib/vz-skin/engine");
bindMesh(
  (p521 as unknown as { models3d: { objects: Array<Parameters<typeof bindMesh>[0]> } }).models3d.objects[0]!,
  rigOf(p521),
  "char_1",
);
const s521 = run(p521, "S521");
check(
  "S521 colours the bound mesh",
  /vertices weighted/.test(s521.summary) && s521.details.length > 0,
  s521.summary,
);

const p522 = humanoid(freshProject());
const s522 = run(p522, "S522");
check("S522 balances vertex weight rows", /Normalised \d+ vertex row/.test(s522.summary), s522.summary);

const p523 = humanoid(freshProject());
const s523 = run(p523, "S523", "hand.L,0.25");
const chain523 = rigOf(p523).chains.find(
  (chain) => chain.endBoneId === rigOf(p523).bones.find((bone) => bone.name === "hand.L")!.id,
);
check(
  "S523 stores an FK/IK blend",
  !!chain523 && Math.abs(chain523.blend - 0.25) < 1e-9,
  s523.summary,
);

const p524 = humanoid(freshProject());
const s524 = run(p524, "S524", "0");
const feetWorld = solveFK(rigOf(p524).bones);
check(
  "S524 snaps feet to the ground",
  rigOf(p524)
    .bones.filter((bone) => /foot/.test(bone.name))
    .every((bone) => Math.abs(feetWorld.get(bone.id)?.oy ?? 99) < 0.6),
  s524.summary,
);

const p525 = humanoid(freshProject());
const s525 = run(p525, "S525", "hand.R,hips");
const hand525 = rigOf(p525).bones.find((bone) => bone.name === "hand.R")!;
check(
  "S525 locks the hand with a constraint",
  !!rigOf(p525).constraints?.some((entry) => entry.kind === "point"),
  s525.summary,
);
const handWorld = solveFK(rigOf(p525).bones);
check(
  "S525 lands the hand on the target",
  Math.hypot(
    (handWorld.get(hand525.id)?.ox ?? 99) -
      (handWorld.get(rigOf(p525).bones.find((bone) => bone.name === "hips")!.id)?.ox ?? 0),
    (handWorld.get(hand525.id)?.oy ?? 99) -
      (handWorld.get(rigOf(p525).bones.find((bone) => bone.name === "hips")!.id)?.oy ?? 0),
  ) < 0.01,
);

/* ── persistence and dispatcher ────────────────────────────────────── */

saveAnimProject(p515 as never);
const reopened = getAnimProject(p515.meta.id)!;
check("saved poses survive reopening", reopened.poses.length === 1 && !!reopened.poses[0]!.rigPose);
saveAnimProject(p525 as never);
const reopened525 = getAnimProject(p525.meta.id)!;
check(
  "constraints survive reopening",
  (reopened525.characters[0]!.rig.constraints ?? []).length > 0,
);

const { runAnyFeature } = await import("../src/lib/vz-all/index");
const dispatch501 = await runAnyFeature("S501", p501, {});
check(
  "dispatcher runs a stage-3 tool",
  dispatch501.ok && dispatch501.source === "project",
  dispatch501.message,
);
const dispatchFinal = await runAnyFeature("S999", p501, {});
check(
  "final catalogue ids dispatch as engines",
  dispatchFinal.ok && dispatchFinal.source === "engine",
  dispatchFinal.message,
);

const empty = freshProject();
empty.characters = [];
const refused = runStage3("S501", empty, {})!;
check("no characters refused honestly", /no characters/i.test(refused.summary), refused.summary);
const wrongCharacter = runStage3("S503", p503, { character: "Nobody" })!;
check(
  "unknown character refused honestly",
  /No character named/i.test(wrongCharacter.summary),
  wrongCharacter.summary,
);

console.log(
  `\nbatch 3 stage 1: ${STAGE3_FEATURES.length} features · ${counts.done} ready · ${counts.partial} partial · ${counts.planned} planned`,
);
console.log(`passed ${passed}, failed ${failures.length}`);
if (failures.length) {
  console.log("\nfailures:");
  for (const failure of failures) console.log(` - ${failure}`);
  process.exitCode = 1;
} else {
  console.log("all batch-3 stage-1 checks passed");
}
