/**
 * Batch 2, Stage 1 acceptance — S251–S275 on real character rigs.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-stage2-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzs2.mjs && node /tmp/vzs2.mjs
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

const { STAGE2_FEATURES } = await import("../src/lib/vz-stage2/catalog");
const { runStage2, hasStage2 } = await import("../src/lib/vz-stage2/run");
const { solveFK, chainBones } = await import("../src/lib/animation-studio/rig");
const { defaultRigState, defaultScene } = await import("../src/lib/animation-studio/types");
const { saveAnimProject, getAnimProject } = await import("../src/lib/animation-studio/store");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

let projectSeq = 0;
function freshProject() {
  projectSeq += 1;
  const project = {
    meta: { id: `proj_s2_${projectSeq}`, name: `Stage 2 Fixture ${projectSeq}`, createdAt: 1, updatedAt: 2, fps: 24, aspect: "16:9", favorite: false, archived: false, thumbnail: null },
    scenes: [defaultScene("Stage")],
    characters: [{ id: "char_1", name: "Ren", views: {}, heightUnits: 170, measurements: [], palette: [], tags: [], notes: "", thumbnail: null, rig: defaultRigState() }],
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
  saveAnimProject(project as never);
  return project;
}
type Fixture = ReturnType<typeof freshProject>;
const rigOf = (project: Fixture) => project.characters[0]!.rig;
const run = (project: Fixture, id: string, text = "") => {
  const result = runStage2(id, project, { text });
  if (!result) throw new Error(`no handler for ${id}`);
  if (result.apply) result.apply(project);
  return result;
};

/* ── catalogue ─────────────────────────────────────────────────────── */

check("25 stage-2 features", STAGE2_FEATURES.length === 25, String(STAGE2_FEATURES.length));
check("ids S251–S275", STAGE2_FEATURES.every((feature, index) => feature.id === `S${251 + index}`));
check("every id has a handler", STAGE2_FEATURES.every((feature) => hasStage2(feature.id)));
check("three names on every feature", STAGE2_FEATURES.every((feature) => feature.original.length > 5 && feature.professional.length > 5 && feature.easy.length > 2));
const originals = [
  "Deep Neural Auto-Rigging & Skeleton Generator", "Real-Time Muscle Mass & Squish Deformer", "Sub-Pixel Vertex Weight Smoothing Brush",
  "Non-Euclidean Joint Constraint & Rotation Limits Mesh", "Dynamic Inverse Kinematics (IK) Pole Target Solver", "Automated Sakuga Hand & Finger Pose Generator",
  "Real-Time Facial Blendshape Vector Morphing Suite", "Trans-Format Universal Rig Decompiler & Exporter", "Symmetrical Rig Mirroring & Synchronizer",
  "Bipedal & Quadrupedal Hybrid Creature Rig Core", "Mechanical & Mecha Articulated Piston Rig System", "Spatial Cloth & Hair Rig Bone Generator",
  "Real-Time Viewport Rig Performance Profiler", "Custom Controller Shape & UI Builder Engine", "Dynamic Space-Switching & Parent Constraint Core",
  "Automated Rig Error & Joint Flip Neutralizer", "Infinite-Scale Character Rig Pose Vault", "Real-Time Sub-Surface Rig Deformation Previewer",
  "Multi-Segment Spine & Neck Rig Controller", "Universal Character Rigging Master Suite", "Sub-Atomic Joint Binding Synthesizer",
  "Non-Linear Curve IK Solver", "Volumetric Skin Tension Estimator", "Multi-Limb Synchronization Rig Mesh", "Real-Time Weight Paint Brush Array",
];
check("original names preserved verbatim", STAGE2_FEATURES.every((feature, index) => feature.original === originals[index]), STAGE2_FEATURES.filter((feature, index) => feature.original !== originals[index]).map((feature) => feature.id).join(","));
const counts = {
  done: STAGE2_FEATURES.filter((feature) => feature.status === "done").length,
  partial: STAGE2_FEATURES.filter((feature) => feature.status === "partial").length,
  planned: STAGE2_FEATURES.filter((feature) => feature.status === "planned").length,
};
check("status split 14 ready / 9 partial / 2 planned", counts.done === 14 && counts.partial === 9 && counts.planned === 2, JSON.stringify(counts));
check("non-ready rows carry a reason", STAGE2_FEATURES.filter((feature) => feature.status !== "done").every((feature) => (feature.note ?? "").length > 30));

/* ── auto-rig and skeleton authoring ───────────────────────────────── */

const p1 = freshProject();
const s251preview = runStage2("S251", p1, {})!;
check("S251 preview does not mutate the rig", rigOf(p1).bones.length === 0, String(rigOf(p1).bones.length));
check("S251 reports a humanoid plan", /humanoid skeleton/i.test(s251preview.summary), s251preview.summary);
run(p1, "S251");
check("S251 creates 20 proportional bones", rigOf(p1).bones.length === 20, `${rigOf(p1).bones.length} · ${rigOf(p1).bones.map((bone) => bone.name).join(",")}`);
check("S251 has one root", rigOf(p1).bones.filter((bone) => !bone.parentId).length === 1);
check("S251 builds left/right limbs", ["upperarm.L", "upperarm.R", "thigh.L", "thigh.R", "hand.L", "hand.R"].every((name) => rigOf(p1).bones.some((bone) => bone.name === name)));
check("S251 keeps the height scale", Math.abs((rigOf(p1).bones.find((bone) => bone.name === "hips")?.length ?? 0) - 34) < 0.01);
const s251again = run(p1, "S251");
check("S251 refuses to replace silently", /already has/i.test(s251again.summary), s251again.summary);

const upper = rigOf(p1).bones.find((bone) => bone.name === "upperarm.L")!;
const beforeLength = upper.length;
run(p1, "S252", "upperarm.L,1.5");
check("S252 scales bone length", Math.abs(upper.length - beforeLength * 1.5) < 0.01, `${beforeLength} → ${upper.length}`);

const s253 = run(p1, "S253", "upperarm.L,4");
check("S253 produces normalised weights", !!rigOf(p1).weights && Object.values(rigOf(p1).weights!).every((row) => Object.values(row).every((value) => value >= 0 && value <= 1)), s253.summary);
const colTotals = new Map<string, number>();
for (const row of Object.values(rigOf(p1).weights ?? {})) for (const [joint, value] of Object.entries(row)) colTotals.set(joint, (colTotals.get(joint) ?? 0) + value);
check("S253 columns still sum to 1", [...colTotals.values()].every((sum) => Math.abs(sum - 1) < 1e-6), [...colTotals.values()].slice(0, 4).map((sum) => sum.toFixed(3)).join(","));

const s254 = run(p1, "S254", "upperarm.L,-20,20");
check("S254 stores the limit", !!rigOf(p1).limits?.[upper.id]);
check("S254 clamps the rotation", Math.abs(upper.rotation) <= 20.0001, String(upper.rotation));

/* ── IK, hands, face, export, mirroring ────────────────────────────── */

const p2 = freshProject();
run(p2, "S251");
const armWorld = solveFK(rigOf(p2).bones).get(rigOf(p2).bones.find((bone) => bone.name === "forearm.L")!.id)!;
const s255 = run(p2, "S255", `forearm.L,${Math.round(armWorld.tx + 10)},${Math.round(armWorld.ty + 6)},${Math.round(armWorld.tx + 40)},${Math.round(armWorld.ty)}`);
const poleChain = rigOf(p2).chains.find((chain) => chain.endBoneId === rigOf(p2).bones.find((bone) => bone.name === "forearm.L")!.id);
check("S255 stores a two-bone chain", !!poleChain && poleChain.length === 2, s255.summary);
check("S255 reaches the pole target", (() => {
  if (!poleChain) return false;
  const end = solveFK(rigOf(p2).bones).get(poleChain.endBoneId)!;
  return Math.hypot(end.tx - poleChain.tx, end.ty - poleChain.ty) < 1;
})());

const handBonesBefore = rigOf(p2).bones.length;
const s256 = run(p2, "S256", "fist");
check("S256 creates finger chains", rigOf(p2).bones.length === handBonesBefore + 8, `${handBonesBefore} → ${rigOf(p2).bones.length}`);
const fingers = rigOf(p2).bones.filter((bone) => /^finger\./.test(bone.name));
check("S256 applies the fist curls", fingers.filter((bone) => !/\.02$/.test(bone.name)).every((bone) => bone.rotation > 80), fingers.map((bone) => bone.rotation).join(","));

const p3 = freshProject();
rigOf(p3).expressions = [
  { id: "exp_1", name: "Smile", face: { eyeL: 70, eyeR: 70, browL: 60, browR: 60, mouthOpen: 80, mouthWide: 90, jaw: 70 } },
  { id: "exp_2", name: "Shock", face: { eyeL: 90, eyeR: 90, browL: 90, browR: 90, mouthOpen: 90, mouthWide: 40, jaw: 90 } },
];
const s257 = run(p3, "S257", "smile,shock,0.5");
check("S257 morphs between stored expressions", rigOf(p3).face.eyeL === 80 && rigOf(p3).face.jaw === 80, `${rigOf(p3).face.eyeL}/${rigOf(p3).face.jaw} · ${s257.summary}`);

const p4 = freshProject();
run(p4, "S251");
const beforeExport = rigOf(p4).bones.length;
const s258 = run(p4, "S258");
check("S258 stores a rig export", p4.templates.length === 1 && p4.templates[0]!.payload.includes('"bones"'), s258.summary);
run(p4, "S251", "replace");
const afterRebuild = rigOf(p4).bones.length;
const s258b = run(p4, "S258", `import Rig · ${p4.characters[0]!.name}`);
check("S258 imports the stored rig", rigOf(p4).bones.length === beforeExport, `${afterRebuild} → ${rigOf(p4).bones.length} · ${s258b.summary}`);

const p5 = freshProject();
run(p5, "S251");
const armL = rigOf(p5).bones.find((bone) => bone.name === "upperarm.L")!;
const armR = rigOf(p5).bones.find((bone) => bone.name === "upperarm.R")!;
armL.rotation = 40;
run(p5, "S259", "mirror");
check("S259 mirrors rotation to the right side", Math.abs(armR.rotation + 40) < 0.01, String(armR.rotation));
armL.rotation = 15;
run(p5, "S259", "sync");
check("S259 sync copies rotations", Math.abs(armR.rotation - 15) < 0.01, String(armR.rotation));

/* ── creature, mecha, cloth, profiler ──────────────────────────────── */

const p6 = freshProject();
const s260 = run(p6, "S260");
check("S260 builds a hybrid creature skeleton", rigOf(p6).bones.length === 18, `${rigOf(p6).bones.length} · ${s260.summary}`);
check("S260 has four legs", ["leg.front.L", "leg.front.R", "leg.back.L", "leg.back.R"].every((name) => rigOf(p6).bones.some((bone) => bone.name === name)));
check("S260 adds a tail chain", rigOf(p6).bones.filter((bone) => /^tail\./.test(bone.name)).length === 3);

const p7 = freshProject();
const s261 = run(p7, "S261", "10,10,50");
check("S261 builds a piston pair", rigOf(p7).bones.length === 2 && rigOf(p7).bones.some((bone) => bone.name === "piston.rod"), s261.summary);
check("S261 adds the piston IK chain", rigOf(p7).chains.length === 1);
check("S261 stores stroke limits", Object.keys(rigOf(p7).limits ?? {}).length === 2);

const p8 = freshProject();
const s262 = run(p8, "S262", "hair,4,12");
const hair = rigOf(p8).bones.filter((bone) => /^hair\./.test(bone.name));
check("S262 builds a 4-bone hair chain", hair.length === 4, s262.summary);
check("S262 links the chain", hair.slice(1).every((bone, index) => bone.parentId === hair[index]!.id));

const p9 = freshProject();
run(p9, "S251");
const s263 = run(p9, "S263");
check("S263 measures real solve time", /ms\/eval/.test(s263.summary) && !s263.apply, s263.summary);
const s264 = run(p9, "S264");
check("S264 is honest about missing shapes", /not stored/i.test(s264.summary));

/* ── space switching and error fixing ──────────────────────────────── */

const p10 = freshProject();
run(p10, "S251");
const hand = rigOf(p10).bones.find((bone) => bone.name === "hand.L")!;
const worldsBefore = solveFK(rigOf(p10).bones).get(hand.id)!;
run(p10, "S265", "hand.L,hips");
const worldsAfter = solveFK(rigOf(p10).bones).get(hand.id)!;
check("S265 reparents without moving the bone", Math.hypot(worldsAfter.ox - worldsBefore.ox, worldsAfter.oy - worldsBefore.oy) < 0.05, `${worldsBefore.ox},${worldsBefore.oy} → ${worldsAfter.ox},${worldsAfter.oy}`);
check("S265 stores the new parent", hand.parentId === rigOf(p10).bones.find((bone) => bone.name === "hips")!.id);

const p11 = freshProject();
run(p11, "S251");
const broken = rigOf(p11).bones[2]!;
broken.length = 0;
broken.rotation = 720;
rigOf(p11).bones[3]!.parentId = "missing_bone";
rigOf(p11).chains.push({ id: "chain_stale", endBoneId: "gone", length: 2, tx: 0, ty: 0, enabled: true, blend: 1 });
const s266 = run(p11, "S266");
check("S266 finds the corrupt rig", /Found \d+ rig issue/.test(s266.summary), s266.summary);
check("S266 repairs bone length and rotation", broken.length >= 1 && Math.abs(broken.rotation) <= 360, `${broken.length} / ${broken.rotation}`);
check("S266 clears the missing parent", rigOf(p11).bones[3]!.parentId === null);
check("S266 drops the stale chain", !rigOf(p11).chains.some((chain) => chain.id === "chain_stale"));

/* ── pose vault, preview, spine, audit, bindings ──────────────────── */

const p12 = freshProject();
run(p12, "S251");
run(p12, "S253", "chest,2");
run(p12, "S254", "neck,-30,30");
const spineBone = rigOf(p12).bones.find((bone) => bone.name === "spine.01")!;
spineBone.rotation = 18;
const s267save = run(p12, "S267", "save Hero");
check("S267 saves a rig pose", p12.poses.length === 1 && Object.keys(p12.poses[0]!.rigPose?.bones ?? {}).length === rigOf(p12).bones.length, s267save.summary);
spineBone.rotation = -30;
const s267apply = run(p12, "S267", "apply Hero");
check("S267 restores the saved pose", Math.abs(spineBone.rotation - 18) < 0.01, `${spineBone.rotation} · ${s267apply.summary}`);
const s267list = run(p12, "S267");
check("S267 lists saved poses", /1 saved rig pose/.test(s267list.summary), s267list.summary);

const s268 = run(p12, "S268", "spine.01,40");
check("S268 measures joint displacement", /\d+(\.\d+)?u/.test(s268.summary) && !s268.apply, s268.summary);

const p13 = freshProject();
run(p13, "S251");
const s269 = run(p13, "S269", "4,2");
const spineSegments = rigOf(p13).bones.filter((bone) => /^spine\.\d/.test(bone.name));
const neckSegments = rigOf(p13).bones.filter((bone) => /^neck\.\d/.test(bone.name));
check("S269 builds the requested spine", spineSegments.length === 4, `${spineSegments.length} · ${s269.summary}`);
check("S269 builds the requested neck", neckSegments.length === 2, String(neckSegments.length));
check("S269 reattaches the head", rigOf(p13).bones.find((bone) => bone.name === "head")?.parentId === neckSegments[1]!.id);

const s270 = run(p13, "S270");
check("S270 audits the real rig", /completeness \d+\/100/.test(s270.summary) && /\d+ bone\(s\)/.test(s270.summary), s270.summary);

const p14 = freshProject();
run(p14, "S251");
const looseBone = rigOf(p14).bones.find((bone) => bone.name === "hips")!;
const second = rigOf(p14).bones.find((bone) => bone.name === "spine.02")!;
second.parentId = null;
second.x = 5;
second.y = 5;
const s271 = run(p14, "S271", "80");
check("S271 binds a loose joint", second.parentId !== null, s271.summary);
check("S271 leaves connected bones alone", looseBone.parentId === null);

const s272 = run(p14, "S272");
check("S272 is honest about curve IK", /not available/i.test(s272.summary));

const s273 = run(p14, "S273");
check("S273 reports joint strain", /\d+%/.test(s273.summary), s273.summary);

const p15 = freshProject();
run(p15, "S251");
const syncL = rigOf(p15).bones.find((bone) => bone.name === "upperarm.L")!;
const syncR = rigOf(p15).bones.find((bone) => bone.name === "upperarm.R")!;
syncL.rotation = 25;
const s274 = run(p15, "S274", "arm");
check("S274 syncs limb rotations", Math.abs(syncR.rotation - 25) < 0.01, `${syncR.rotation} · ${s274.summary}`);

const p16 = freshProject();
run(p16, "S251");
const s275 = run(p16, "S275", "upperarm.L|upperarm.R,1.4");
const brushRow = rigOf(p16).weights?.[rigOf(p16).bones.find((bone) => bone.name === "upperarm.L")!.id];
check("S275 paints weight rows", !!brushRow && Object.keys(brushRow).length > 0, s275.summary);
const brushTotals = new Map<string, number>();
for (const row of Object.values(rigOf(p16).weights ?? {})) for (const [joint, value] of Object.entries(row)) brushTotals.set(joint, (brushTotals.get(joint) ?? 0) + value);
check("S275 leaves columns normalised", [...brushTotals.values()].every((sum) => Math.abs(sum - 1) < 1e-6));

/* ── persistence ───────────────────────────────────────────────────── */

saveAnimProject(p12 as never);
const reopened12 = getAnimProject(p12.meta.id)!;
check("bones survive reopening", reopened12.characters[0]!.rig.bones.length === rigOf(p12).bones.length);
check("saved poses survive reopening", reopened12.poses.length === 1 && !!reopened12.poses[0]!.rigPose);
check("weights survive reopening", Object.keys(reopened12.characters[0]!.rig.weights ?? {}).length > 0);
check("limits survive reopening", Object.keys(reopened12.characters[0]!.rig.limits ?? {}).length > 0);
saveAnimProject(p4 as never);
const reopened4 = getAnimProject(p4.meta.id)!;
check("rig exports survive reopening", reopened4.templates.length === 1 && reopened4.templates[0]!.payload.includes('"bones"'));

/* ── unified dispatcher and honest refusals ───────────────────────── */

const { runAnyFeature } = await import("../src/lib/vz-all/index");
const dispatchDone = await runAnyFeature("S255", p2, { text: "" });
check("dispatcher runs a stage-2 tool", dispatchDone.ok && dispatchDone.source === "project", dispatchDone.message);
const dispatchPlanned = await runAnyFeature("S264", p12, {});
check("dispatcher refuses a planned tool", !dispatchPlanned.ok && /planned/i.test(dispatchPlanned.message), dispatchPlanned.message);
const dispatchNaming = await runAnyFeature("S276", p12, {});
check("S276 is still naming-only", !dispatchNaming.ok && /naming/i.test(dispatchNaming.message), dispatchNaming.message);

const emptyProject = freshProject();
emptyProject.characters = [];
const refused = runStage2("S251", emptyProject, {})!;
check("no characters refused honestly", /no characters/i.test(refused.summary), refused.summary);
const wrongCharacter = runStage2("S252", p12, { character: "Nobody" })!;
check("unknown character refused honestly", /No character named/i.test(wrongCharacter.summary), wrongCharacter.summary);

console.log(`\nbatch 2 stage 1: ${STAGE2_FEATURES.length} features · ${counts.done} ready · ${counts.partial} partial · ${counts.planned} planned`);
console.log(`fixture rig: ${rigOf(p1).bones.length} bones · ${rigOf(p2).chains.length} chains · ${Object.keys(rigOf(p1).weights ?? {}).length} weight rows`);
console.log(`passed ${passed}, failed ${failures.length}`);
if (failures.length) {
  console.log("\nfailures:");
  for (const failure of failures) console.log(` - ${failure}`);
  process.exitCode = 1;
} else {
  console.log("all batch-2 stage-1 checks passed");
}
