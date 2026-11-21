/**
 * Batch 2, stages 1–2 acceptance — S251–S300 on real character rigs.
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

const { STAGE2_ALL_FEATURES: STAGE2_FEATURES } = await import("../src/lib/vz-stage2/catalog");
const { CATALOGUE_A } = await import("../src/lib/vz-all/catalog-a");
const { runStage2, hasStage2 } = await import("../src/lib/vz-stage2/run");
const { RENDER_IDS } = await import("../src/lib/vz-render/stage");
const { SIM2_IDS } = await import("../src/lib/vz-sim2/stage");
const { solveFK, chainBones } = await import("../src/lib/animation-studio/rig");
const { defaultRigState, defaultScene, defaultShot } = await import("../src/lib/animation-studio/types");
const { saveAnimProject, getAnimProject } = await import("../src/lib/animation-studio/store");
const { newObject, uvSphereMesh } = await import("../src/lib/animation-studio/model3d");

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
  models3d: { objects: Array<{ positions: Array<{ x: number; y: number; z: number }>; skin?: { influences: Array<Array<{ boneId: string; weight: number }>> } }> };
}).models3d.objects[0]!;
const run = (project: Fixture, id: string, text = "") => {
  const result = runStage2(id, project, { text });
  if (!result) throw new Error(`no handler for ${id}`);
  if (result.apply) result.apply(project);
  return result;
};

/* ── catalogue ─────────────────────────────────────────────────────── */

check("250 batch-2 features", STAGE2_FEATURES.length === 250, String(STAGE2_FEATURES.length));
check("ids S251–S500", STAGE2_FEATURES.every((feature, index) => feature.id === `S${251 + index}`));
check("every ready/partial id has a handler", STAGE2_FEATURES.every((feature) => feature.status === "planned" || hasStage2(feature.id) || (RENDER_IDS as readonly string[]).includes(feature.id) || (SIM2_IDS as readonly string[]).includes(feature.id)), STAGE2_FEATURES.filter((feature) => feature.status !== "planned" && !hasStage2(feature.id) && !(RENDER_IDS as readonly string[]).includes(feature.id) && !(SIM2_IDS as readonly string[]).includes(feature.id)).map((feature) => feature.id).join(","));
check("planned rows explain or refuse", STAGE2_FEATURES.filter((feature) => feature.status === "planned").every((feature) => (feature.note ?? "").length > 30), String(STAGE2_FEATURES.filter((feature) => feature.status === "planned").length));
check("three names on every feature", STAGE2_FEATURES.every((feature) => feature.original.length > 5 && feature.professional.length > 5 && feature.easy.length > 2));
const originals = STAGE2_FEATURES.map((feature) => CATALOGUE_A.find((row) => row.id === feature.id)?.original ?? "");
check("original names preserved verbatim", STAGE2_FEATURES.every((feature, index) => feature.original === originals[index]), STAGE2_FEATURES.filter((feature, index) => feature.original !== originals[index]).map((feature) => feature.id).join(","));
const counts = {
  done: STAGE2_FEATURES.filter((feature) => feature.status === "done").length,
  partial: STAGE2_FEATURES.filter((feature) => feature.status === "partial").length,
  planned: STAGE2_FEATURES.filter((feature) => feature.status === "planned").length,
};
check("status split 241 ready / 9 partial / 0 planned", counts.done === 241 && counts.partial === 9 && counts.planned === 0, JSON.stringify(counts));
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
const beforeBody = JSON.stringify(bodyOf(p1).positions);
const s252 = run(p1, "S252", "upperarm.L,amount=60,radius=50");
check("S252 bulges real mesh vertices", beforeBody !== JSON.stringify(bodyOf(p1).positions) && /vertices bulged/.test(s252.summary), s252.summary);

const s253 = run(p1, "S253", "iterations=2");
const skin253 = bodyOf(p1).skin;
check("S253 keeps the vertex rows normalised", !!skin253 && skin253.influences.every((row) => row.length === 0 || Math.abs(row.reduce((sum, entry) => sum + entry.weight, 0) - 1) < 1e-4), s253.summary);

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
check("S263 measures real CPU stage time", /CPU per evaluation/.test(s263.summary) && !s263.apply, s263.summary);
const s264 = run(p9, "S264");
check("S264 builds and stores controller shapes", /controller shapes/i.test(s264.summary) && (/circle/.test(s264.summary)), s264.summary);
check("S264 stores controllers on the rig", (rigOf(p9).controllers ?? []).length > 0, String((rigOf(p9).controllers ?? []).length));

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
check("S268 measures skin displacement", /moved \d+\/\d+ vertices/.test(s268.summary), s268.summary);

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
check("S271 binds the mesh to the rig", /joint bindings/i.test(s271.summary) && !!bodyOf(p14).skin, s271.summary);
check("S271 leaves the skeleton untouched", second.parentId === null && looseBone.parentId === null);

const s272 = run(p14, "S272");
check("S272 solves the chain along the spline", /Curve IK solved .*max deviation/i.test(s272.summary), s272.summary);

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
const s275 = run(p16, "S275", "upperarm.L");
const skin275 = bodyOf(p16).skin;
check("S275 paints mesh weight rows", !!skin275 && skin275.influences.some((row) => row.length > 0), s275.summary);
check("S275 leaves rows normalised", !!skin275 && skin275.influences.every((row) => row.length === 0 || Math.abs(row.reduce((sum, entry) => sum + entry.weight, 0) - 1) < 1e-4));

/* ── stage 2b: S276–S300 ───────────────────────────────────────────── */

const p17 = freshProject();
run(p17, "S251");
/* S276 runs on the rig's joint-weight map; seed it directly because S253 now
   writes vertex skin weights on the mesh instead. */
rigOf(p17).weights = {};
const s276Left = rigOf(p17).bones.find((bone) => bone.name === "upperarm.L")!;
const s276Right = rigOf(p17).bones.find((bone) => bone.name === "upperarm.R")!;
rigOf(p17).weights![s276Left.id] = { [s276Left.id]: 1 };
rigOf(p17).weights![s276Right.id] = { [rigOf(p17).bones.find((bone) => bone.name === "hips")!.id]: 1 };
const s276 = run(p17, "S276");
check("S276 mirrors weight rows", /Symmetry enforced/.test(s276.summary), s276.summary);
const s276Columns = new Map<string, number>();
for (const row of Object.values(rigOf(p17).weights ?? {})) for (const [joint, value] of Object.entries(row)) s276Columns.set(joint, (s276Columns.get(joint) ?? 0) + value);
check("S276 keeps columns normalised", [...s276Columns.values()].every((sum) => Math.abs(sum - 1) < 1e-6), [...s276Columns.values()].slice(0, 3).map((sum) => sum.toFixed(3)).join(","));

const p18 = freshProject();
run(p18, "S251");
const s277Hand = rigOf(p18).bones.find((bone) => bone.name === "hand.L")!;
const s277Hips = rigOf(p18).bones.find((bone) => bone.name === "hips")!;
const s277 = run(p18, "S277", "add parent hand.L hips");
check("S277 stores a parent constraint", !!rigOf(p18).constraints?.some((entry) => entry.kind === "parent"), s277.summary);
check("S277 solves the constraint", s277Hand.parentId === s277Hips.id, String(s277Hand.parentId));
const s277list = run(p18, "S277");
check("S277 lists the constraint matrix", /stored constraint/.test(s277list.summary), s277list.summary);

const s278 = run(p18, "S278", "map bvh:Hips hips");
check("S278 stores a bone map", rigOf(p18).boneMap?.["bvh:Hips"] === s277Hips.id, s278.summary);
const s278bad = runStage2("S278", p18, { text: "map Ghost missing" })!;
check("S278 refuses unknown bones", /must exist/.test(s278bad.summary), s278bad.summary);

const p19 = freshProject();
run(p19, "S251");
if (!p19.scenes[0]!.shots.length) p19.scenes[0]!.shots.push(defaultShot("Shot", 2));
const shot19 = p19.scenes[0]!.shots[0]!;
const s279Bone = rigOf(p19).bones[0]!;
shot19.charTracks = [{
  characterId: "char_1",
  keyframes: [0, 10, 20].map((frame) => ({
    frame,
    bones: { [s279Bone.id]: { x: 0, y: 0, rotation: frame * 2 } },
    face: { ...rigOf(p19).face },
    ease: "linear" as const,
  })),
}];
const s279 = run(p19, "S279", "2");
check("S279 measures key velocity", /°\/frame/.test(s279.summary), s279.summary);
check("S279 retimes the keys", shot19.charTracks[0]!.keyframes.map((key) => key.frame).join(",") === "0,5,10", shot19.charTracks[0]!.keyframes.map((key) => key.frame).join(","));

const s280Bone = rigOf(p19).bones.find((bone) => bone.name === "spine.01")!;
s280Bone.rotation = 0;
run(p19, "S267", "save A");
s280Bone.rotation = 40;
run(p19, "S267", "save B");
const s280 = run(p19, "S280", "A,B,0.25");
check("S280 interpolates between poses", Math.abs(s280Bone.rotation - 10) < 0.01, `${s280Bone.rotation} · ${s280.summary}`);
const s281 = runStage2("S281", p19, {})!;
s281.apply?.(p19);
check("S281 lays out and stores rig widgets", /rig widgets/i.test(s281.summary) && (rigOf(p19).widgets ?? []).length > 0, s281.summary);

const p20 = freshProject();
run(p20, "S251");
const s282Hand = rigOf(p20).bones.find((bone) => bone.name === "hand.R")!;
const s282Chest = rigOf(p20).bones.find((bone) => bone.name === "chest")!;
const s282Before = solveFK(rigOf(p20).bones).get(s282Hand.id)!;
const s282 = run(p20, "S282", "hand.R, chest");
const s282After = solveFK(rigOf(p20).bones).get(s282Hand.id)!;
check("S282 parent constraint reparents", s282Hand.parentId === s282Chest.id, s282.summary);
check("S282 keeps the world pose", Math.hypot(s282After.ox - s282Before.ox, s282After.oy - s282Before.oy) < 0.05, `${s282Before.ox},${s282Before.oy} → ${s282After.ox},${s282After.oy}`);

const p21 = freshProject();
run(p21, "S251");
const s283Head = rigOf(p21).bones.find((bone) => bone.name === "head")!;
s283Head.rotation = 25;
const s283 = run(p21, "S283", "head, chest");
const s283Worlds = solveFK(rigOf(p21).bones);
const s283Chest = rigOf(p21).bones.find((bone) => bone.name === "chest")!;
check("S283 locks world orientation", Math.abs(s283Worlds.get(s283Head.id)!.rot - s283Worlds.get(s283Chest.id)!.rot) < 0.01, s283.summary);

const s284 = run(p21, "S284", "hand.R, hips");
const s284Worlds = solveFK(rigOf(p21).bones);
const s284Hand = rigOf(p21).bones.find((bone) => bone.name === "hand.R")!;
const s284Hips = rigOf(p21).bones.find((bone) => bone.name === "hips")!;
check("S284 point constraint lands on target", Math.hypot(s284Worlds.get(s284Hand.id)!.ox - s284Worlds.get(s284Hips.id)!.ox, s284Worlds.get(s284Hand.id)!.oy - s284Worlds.get(s284Hips.id)!.oy) < 0.01, s284.summary);

const s285 = run(p21, "S285", "upperarm.L, spine.01, 1.5");
const s285Arm = rigOf(p21).bones.find((bone) => bone.name === "upperarm.L")!;
const s285Spine = rigOf(p21).bones.find((bone) => bone.name === "spine.01")!;
check("S285 scale constraint drives length", Math.abs(s285Arm.length - s285Spine.length * 1.5) < 0.01, `${s285Arm.length} · ${s285.summary}`);

const s286 = run(p21, "S286", "hand, hips");
check("S286 reparents a bone group", rigOf(p21).bones.filter((bone) => /^hand\./.test(bone.name)).every((bone) => bone.parentId === s284Hips.id), s286.summary);

const p22 = freshProject();
run(p22, "S251");
const s287ArmL = rigOf(p22).bones.find((bone) => bone.name === "upperarm.L")!;
rigOf(p22).bones = rigOf(p22).bones.filter((bone) => !/^(upperarm|forearm|hand)\.R$/.test(bone.name));
const s287 = run(p22, "S287");
const s287ArmR = rigOf(p22).bones.find((bone) => bone.name === "upperarm.R");
check("S287 rebuilds missing right bones", !!s287ArmR, s287.summary);
check("S287 mirrors the rest transform", !!s287ArmR && Math.abs(s287ArmR.x + s287ArmL.x) < 0.01 && Math.abs(s287ArmR.rotation + s287ArmL.rotation) < 0.01, `${s287ArmR?.x}/${s287ArmR?.rotation}`);

const p23 = freshProject();
run(p23, "S251");
const s288 = run(p23, "S288", "save Hero");
check("S288 saves a rig asset", /rig asset/i.test(s288.summary) && p23.templates.length === 1, s288.summary);
const s288ArmBefore = rigOf(p23).bones.find((bone) => bone.name === "upperarm.L")!;
const s288Length = s288ArmBefore.length;
s288ArmBefore.length = 1;
const s288apply = run(p23, "S288", "apply Hero");
check("S288 restores the saved rig", Math.abs(rigOf(p23).bones.find((bone) => bone.name === "upperarm.L")!.length - s288Length) < 0.01, s288apply.summary);

const p24 = freshProject();
const s289 = run(p24, "S289");
check("S289 builds the biped blueprint", rigOf(p24).bones.length === 20, `${rigOf(p24).bones.length} · ${s289.summary}`);

const p25 = freshProject();
const s290 = run(p25, "S290");
check("S290 builds the quadruped blueprint", rigOf(p25).bones.length === 14, `${rigOf(p25).bones.length} · ${s290.summary}`);
check("S290 has four legs", ["leg.front.L", "leg.front.R", "leg.back.L", "leg.back.R"].every((name) => rigOf(p25).bones.some((bone) => bone.name === name)));

const p26 = freshProject();
const s291 = run(p26, "S291");
check("S291 builds the mecha skeleton", rigOf(p26).bones.length === 17, `${rigOf(p26).bones.length} · ${s291.summary}`);
check("S291 stores joint limits", Object.keys(rigOf(p26).limits ?? {}).length === 12, String(Object.keys(rigOf(p26).limits ?? {}).length));

const p27 = freshProject();
const s292 = run(p27, "S292", "120,80");
check("S292 builds a vehicle rig", rigOf(p27).bones.length === 6, `${rigOf(p27).bones.length} · ${s292.summary}`);
check("S292 has four wheels", rigOf(p27).bones.filter((bone) => /^wheel\./.test(bone.name)).length === 4);

const p28 = freshProject();
run(p28, "S251");
const s293 = run(p28, "S293", "create sword 0 0 hand.R");
const s293Prop = rigOf(p28).bones.find((bone) => bone.name === "prop.sword");
check("S293 creates a prop bone", !!s293Prop, s293.summary);
check("S293 parents the prop to the hand", s293Prop?.parentId === rigOf(p28).bones.find((bone) => bone.name === "hand.R")!.id);

const s294 = run(p28, "S294");
check("S294 scores rig health", /health \d+\/100/.test(s294.summary), s294.summary);
check("S294 is read-only", !s294.apply);

const s295Bone = rigOf(p28).bones[0]!;
s295Bone.rotation = 540;
const s295 = run(p28, "S295");
check("S295 neutralises out-of-range rotations", Math.abs(s295Bone.rotation) <= 180, `${s295Bone.rotation} · ${s295.summary}`);

const s296 = run(p28, "S296", "set upperarm.L hips 0.5");
const s296Row = rigOf(p28).weights?.[rigOf(p28).bones.find((bone) => bone.name === "upperarm.L")!.id] ?? {};
check("S296 writes a weight value", (s296Row[rigOf(p28).bones.find((bone) => bone.name === "hips")!.id] ?? 0) > 0, s296.summary);
const s296Totals = new Map<string, number>();
for (const row of Object.values(rigOf(p28).weights ?? {})) for (const [joint, value] of Object.entries(row)) s296Totals.set(joint, (s296Totals.get(joint) ?? 0) + value);
check("S296 keeps columns normalised", [...s296Totals.values()].every((sum) => Math.abs(sum - 1) < 1e-6));

const s297 = run(p28, "S297");
check("S297 reports real per-eval timings", /ms\/eval/.test(s297.summary), s297.summary);

const s298Bone = rigOf(p28).bones.find((bone) => bone.name === "neck")!;
s298Bone.rotation = 12;
const s298 = run(p28, "S298", "save v1");
s298Bone.rotation = -60;
const s298restore = run(p28, "S298", "restore v1");
check("S298 snapshots and restores the rig", Math.abs((rigOf(p28).bones.find((bone) => bone.name === "neck")?.rotation ?? 0) - 12) < 0.01, `${rigOf(p28).bones.find((bone) => bone.name === "neck")?.rotation} · ${s298.summary} · ${s298restore.summary}`);

const p29 = freshProject();
run(p29, "S251");
run(p29, "S254", "neck,-30,30");
const s299 = run(p29, "S299", "save Base");
rigOf(p29).limits = {};
const s299apply = run(p29, "S299", "apply Base");
check("S299 saves a control preset", /control preset/i.test(s299.summary), s299.summary);
check("S299 restores limits", Object.keys(rigOf(p29).limits ?? {}).length === 1, `${Object.keys(rigOf(p29).limits ?? {}).length} · ${s299apply.summary}`);

const p30 = freshProject();
run(p30, "S251");
const s300Hand = rigOf(p30).bones.find((bone) => bone.name === "hand.R")!;
const s300 = run(p30, "S300", "lock hand.R");
check("S300 locks a bone", rigOf(p30).locks?.[s300Hand.id] === true, s300.summary);
const s300unlock = run(p30, "S300", "unlock all");
check("S300 unlocks bones", Object.keys(rigOf(p30).locks ?? {}).length === 0, s300unlock.summary);

/* ── stages 3–10: S301–S500 ─────────────────────────────────────────── */

const p31 = freshProject();
run(p31, "S251");
const s301 = run(p31, "S301", "vz-rig");
check("S301 exports a rig payload", p31.templates.length === 1 && p31.templates[0]!.payload.includes('"version"'), s301.summary);
const s302 = run(p31, "S302");
check("S302 fills weights and limits", !!rigOf(p31).weights && Object.keys(rigOf(p31).limits ?? {}).length > 0, s302.summary);
const bones302 = rigOf(p31).bones.length;
const s304 = run(p31, "S304", "spine.01,3,15");
check("S304 subdivides a curved chain", rigOf(p31).bones.length === bones302 + 3, `${bones302} → ${rigOf(p31).bones.length} · ${s304.summary}`);
const s306 = run(p31, "S306", "hand.L,3,120,150");
check("S306 solves a CCD chain", rigOf(p31).chains.some((chain) => chain.length === 3), s306.summary);
const s307 = run(p31, "S307");
check("S307 smooths joint weights", /smoothing/i.test(s307.summary), s307.summary);
const s310 = run(p31, "S310");
check("S310 mirrors the current pose", /Mirror the current pose/.test(s310.summary), s310.summary);
const before313 = rigOf(p31).bones.length;
const s313 = run(p31, "S313", "4,10");
check("S313 creates hair strands", rigOf(p31).bones.length === before313 + 12, `${before313} → ${rigOf(p31).bones.length} · ${s313.summary}`);
const s315 = run(p31, "S315", "hair,chest");
check("S315 switches bone space", rigOf(p31).bones.some((bone) => /^hair\./.test(bone.name) && bone.parentId === rigOf(p31).bones.find((entry) => entry.name === "chest")!.id), s315.summary);
const s309 = run(p31, "S309");
check("S309 decompiles the saved rig", /bone\(s\)/.test(s309.summary), s309.summary);

/* graph/timeline fixture: one shot, one layer with three keys */
function graphFixture() {
  const project = freshProject();
  if (!project.scenes[0]!.shots.length) project.scenes[0]!.shots.push(defaultShot("Shot", 2));
  const shot = project.scenes[0]!.shots[0]!;
  shot.layers = [{
    id: "layer_1", kind: "character", name: "Ren", refId: "char_1",
    x: 50, y: 50, rotation: 0, scale: 1, opacity: 100, blendMode: "normal", color: "#ffffff", text: "",
    keyframes: [
      { id: "k1", t: 0, prop: "rotation", value: 0, ease: "linear" },
      { id: "k2", t: 1, prop: "rotation", value: 30, ease: "ease-in-out" },
      { id: "k3", t: 2, prop: "opacity", value: 100, ease: "linear" },
    ],
    paths: [], visible: true, locked: false,
  } as unknown as Parameters<typeof runStage2>[1]["scenes"][0]["shots"][0]["layers"][0]];
  return project;
}

const p32 = graphFixture();
const s316 = run(p32, "S316");
const keyCount = (project: Fixture) => project.scenes[0]!.shots[0]!.layers[0]!.keyframes.length;
check("S316 inserts an in-between key", keyCount(p32) === 4, `${keyCount(p32)} · ${s316.summary}`);
const s322 = run(p32, "S322", "2");
check("S322 time-scales keyframes", p32.scenes[0]!.shots[0]!.layers[0]!.keyframes.every((key) => key.t <= 1.5), s322.summary);
run(p32, "S345", "0.5");
check("S345 snaps keys to a grid", p32.scenes[0]!.shots[0]!.layers[0]!.keyframes.every((key) => Math.abs(key.t * 2 - Math.round(key.t * 2)) < 1e-6), "grid");
const s350 = run(p32, "S350");
check("S350 syncs an exposure sheet", p32.scenes[0]!.shots[0]!.xsheets?.[0]?.cells.length === keyCount(p32), s350.summary);
const s366 = run(p32, "S366", "3");
check("S366 enables onion skinning", p32.scenes[0]!.shots[0]!.onionSkin === true, s366.summary);
const s368 = run(p32, "S368", "multiply");
check("S368 changes layer blending", p32.scenes[0]!.shots[0]!.layers[0]!.blendMode === "multiply", s368.summary);
const s367 = run(p32, "S367", "2");
check("S367 applies a time-warp curve", p32.scenes[0]!.shots[0]!.layers[0]!.keyframes.every((key) => key.t <= 2), s367.summary);
const s375 = run(p32, "S375", "2");
check("S375 quantises keys to frames", p32.scenes[0]!.shots[0]!.layers[0]!.keyframes.every((key) => Math.abs(key.t * 24 - Math.round(key.t * 24)) < 0.01), s375.summary);

const p33 = freshProject();
run(p33, "S251");
const s342 = run(p33, "S342", "walk");
check("S342 generates a cycle track", (p33.scenes[0]!.shots[0]?.charTracks ?? []).some((track) => track.keyframes.length > 12), s342.summary);
const s325 = run(p33, "S325", "0.6");
check("S325 cleans pose keys", /Smooth \d+ pose key/.test(s325.summary), s325.summary);

/* render/simulation stored settings */
const p34 = freshProject();
// The render rows shade the 3D scene, so this fixture needs geometry to measure.
const model3dModule = await import("../src/lib/animation-studio/model3d");
const p34scene = model3dModule.emptyModel3DScene();
p34scene.objects.push(model3dModule.newObject("Cube", model3dModule.boxMesh(1.2)));
(p34 as unknown as { models3d: unknown }).models3d = p34scene;
const s388 = run(p34, "S388");
check("S388 adds an AOV output", (p34.render?.aovs ?? []).includes("depth"), s388.summary);
const s400 = run(p34, "S400");
check("S400 stores a focus distance", p34.render?.dof.focus === 60, s400.summary);
const s419 = run(p34, "S419");
check("S419 reports render telemetry", /Render telemetry/.test(s419.summary), s419.summary);
const s429 = run(p34, "S429", "30");
check("S429 locks the frame rate", p34.meta.fps === 30 && p34.render?.fps === 30, s429.summary);
const s439 = run(p34, "S439", "0,0,640,360");
check("S439 stores a render region", p34.render?.region?.w === 640, s439.summary);
const s452 = run(p34, "S452");
check("S452 bakes cache frames", /Baked \d+ frames/.test(s452.summary), s452.summary);
const s500 = run(p34, "S500");
check("S500 audits the workspace", /Workspace audit/.test(s500.summary), s500.summary);
const s381 = runStage2("S381", p34, {});
check("S381 has no ray-tracer handler", s381 === null, "planned row has no handler");
const plannedRefused = await (async () => {
  const { runAnyFeature } = await import("../src/lib/vz-all/index");
  return runAnyFeature("S381", p34, {});
})();
check("render row runs its real trace on a scene", /float64 primary rays/i.test(plannedRefused.message), plannedRefused.message);
const plannedSim = await (async () => {
  const { runAnyFeature } = await import("../src/lib/vz-all/index");
  return runAnyFeature("S446", p34, {});
})();
check("sim row runs a real solver", plannedSim.ok && /Cloth .*max stretch/i.test(plannedSim.message) && plannedSim.source === "engine", plannedSim.message);

saveAnimProject(p34 as never);
const reopened34 = getAnimProject(p34.meta.id)!;
check("render settings survive reopening", reopened34.render?.region?.w === 640 && reopened34.render?.aovs.includes("depth"));
check("simulation settings survive reopening", reopened34.vfx?.smoke?.resolution === 10);

/* ── persistence ───────────────────────────────────────────────────── */

saveAnimProject(p12 as never);
const reopened12 = getAnimProject(p12.meta.id)!;
check("bones survive reopening", reopened12.characters[0]!.rig.bones.length === rigOf(p12).bones.length);
check("saved poses survive reopening", reopened12.poses.length === 1 && !!reopened12.poses[0]!.rigPose);
check("skin weights survive reopening", !!reopened12.models3d?.objects[0]?.skin && (reopened12.models3d?.objects[0]?.skin?.influences.length ?? 0) > 0);
check("limits survive reopening", Object.keys(reopened12.characters[0]!.rig.limits ?? {}).length > 0);
saveAnimProject(p4 as never);
const reopened4 = getAnimProject(p4.meta.id)!;
check("rig exports survive reopening", reopened4.templates.length === 1 && reopened4.templates[0]!.payload.includes('"bones"'));
saveAnimProject(p18 as never);
const reopened18 = getAnimProject(p18.meta.id)!;
check("constraints survive reopening", (reopened18.characters[0]!.rig.constraints ?? []).length > 0);
check("bone maps survive reopening", Object.keys(reopened18.characters[0]!.rig.boneMap ?? {}).length > 0);
saveAnimProject(p30 as never);
const reopened30 = getAnimProject(p30.meta.id)!;
check("locks survive reopening", Object.keys(reopened30.characters[0]!.rig.locks ?? {}).length === 0);

/* ── unified dispatcher and honest refusals ───────────────────────── */

const { runAnyFeature } = await import("../src/lib/vz-all/index");
const dispatchDone = await runAnyFeature("S255", p2, { text: "" });
check("dispatcher runs a stage-2 tool", dispatchDone.ok && dispatchDone.source === "project", dispatchDone.message);
const dispatchPlanned = await runAnyFeature("S264", p12, {});
check("dispatcher runs the controller-shape builder", dispatchPlanned.ok && /controller shapes/i.test(dispatchPlanned.message), dispatchPlanned.message);
const dispatchNaming = await runAnyFeature("S501", p12, {});
check("S501 dispatches to the batch-3 rig tools", dispatchNaming.ok && dispatchNaming.source === "project", dispatchNaming.message);
const dispatchBlueprint = await runAnyFeature("S290", freshProject(), {});
check("dispatcher runs a stage-2 blueprint", dispatchBlueprint.ok && /Quadruped blueprint/i.test(dispatchBlueprint.message), dispatchBlueprint.message);
const dispatchPlannedB = await runAnyFeature("S281", p12, {});
check("dispatcher runs the widget designer", dispatchPlannedB.ok && /rig widgets/i.test(dispatchPlannedB.message), dispatchPlannedB.message);

const emptyProject = freshProject();
emptyProject.characters = [];
const refused = runStage2("S251", emptyProject, {})!;
check("no characters refused honestly", /no characters/i.test(refused.summary), refused.summary);
const wrongCharacter = runStage2("S252", p12, { character: "Nobody" })!;
check("unknown character refused honestly", /No character named/i.test(wrongCharacter.summary), wrongCharacter.summary);

console.log(`\nbatch 2 stages 1–10: ${STAGE2_FEATURES.length} features · ${counts.done} ready · ${counts.partial} partial · ${counts.planned} planned`);
console.log(`fixture rig: ${rigOf(p1).bones.length} bones · ${rigOf(p2).chains.length} chains · ${Object.keys(rigOf(p1).weights ?? {}).length} weight rows`);
console.log(`passed ${passed}, failed ${failures.length}`);
if (failures.length) {
  console.log("\nfailures:");
  for (const failure of failures) console.log(` - ${failure}`);
  process.exitCode = 1;
} else {
  console.log("all batch-2 checks passed (S251–S500)");
}
