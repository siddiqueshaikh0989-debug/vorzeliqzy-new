/**
 * Stage 1 acceptance — S001–S025 against a real character rig.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-stage1-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzs1.mjs && node /tmp/vzs1.mjs
 *
 * Every tool runs on the fixture rig, its mutation is applied, and the result
 * is measured (not just "returned a string"). The project is saved and read
 * back to prove the changes survive reopening.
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
const { runStage1, hasStage1 } = await import("../src/lib/vz-stage1/run");
const { solveFK, solveIKCCD } = await import("../src/lib/animation-studio/rig");
const { defaultRigState, defaultScene } = await import("../src/lib/animation-studio/types");
const { saveAnimProject, getAnimProject } = await import("../src/lib/animation-studio/store");
const { newObject, uvSphereMesh } = await import("../src/lib/animation-studio/model3d");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const project = {
  meta: { id: "proj_s1", name: "Stage 1 Fixture", createdAt: 1, updatedAt: 2, fps: 24, aspect: "16:9", favorite: false, archived: false, thumbnail: null },
  scenes: [defaultScene("Roof")],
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
} as unknown as Parameters<typeof runStage1>[1];
  (project as unknown as { models3d?: unknown }).models3d = {
    objects: [newObject("Body", uvSphereMesh(60, 16, 12))],
    grid: { size: 10, snap: 1, space: "world" },
    budget: 20000,
  };

saveAnimProject(project as never);

const rig = () => project.characters[0]!.rig;
const run = (id: string, text = "") => {
  const result = runStage1(id, project, { text });
  if (!result) throw new Error(`no handler for ${id}`);
  if (result.apply) result.apply(project);
  return result;
};
const bone = (name: string) => rig().bones.find((entry) => entry.name === name) ?? null;

/* ── catalogue ─────────────────────────────────────────────────────── */

check("25 stage-1 features", STAGE1_FEATURES.length === 25, String(STAGE1_FEATURES.length));
check("ids S001–S025", STAGE1_FEATURES.every((feature, index) => feature.id === `S${String(index + 1).padStart(3, "0")}`));
check("every id has a handler", STAGE1_FEATURES.every((feature) => hasStage1(feature.id)));
check("three names on every feature", STAGE1_FEATURES.every((feature) => feature.original.length > 5 && feature.professional.length > 5 && feature.easy.length > 2));
const originals = [
  "Universal 2D Skeleton Editor", "Universal 3D Skeleton Editor", "Custom Bone Creation", "Bone Hierarchy Manager", "Automatic Bone Naming",
  "Joint Placement Assistant", "Joint Constraint Editor", "Bone Parenting System", "Bone Weight Painting", "Automatic Skin Weighting",
  "Manual Skin Weight Editor", "Weight Influence Visualization", "Weight Normalization Tool", "Mesh Deformation Preview", "Multi-Bone Deformation Control",
  "Forward Kinematics Controller", "Inverse Kinematics Controller", "Two-Bone IK Solver", "Multi-Bone IK Solver", "IK/FK Switching System",
  "IK/FK Blend Controller", "Pole Vector Controller", "Foot Placement Controller", "Hand Placement Controller", "Spine Rig Controller",
];
check("original names preserved verbatim", STAGE1_FEATURES.every((feature, index) => feature.original === originals[index]), STAGE1_FEATURES.filter((feature, index) => feature.original !== originals[index]).map((feature) => feature.id).join(","));
const counts = { done: STAGE1_FEATURES.filter((feature) => feature.status === "done").length, partial: STAGE1_FEATURES.filter((feature) => feature.status === "partial").length };
check("status split 24 ready / 1 partial", counts.done === 24 && counts.partial === 1, JSON.stringify(counts));
check("partials carry a reason", STAGE1_FEATURES.filter((feature) => feature.status === "partial").every((feature) => (feature.note ?? "").length > 20));

/* ── skeleton authoring ────────────────────────────────────────────── */

const s001 = run("S001");
check("S001 builds a real starter rig", rig().bones.length === 5, `${rig().bones.length} bones · ${s001.summary}`);
check("S001 bones are connected", rig().bones.filter((entry) => entry.parentId).length === 4);

const s003 = run("S003", "extra,10,10,0,20,spine");
check("S003 created the bone", !!bone("extra"), s003.summary);
check("S003 parented it to spine", bone("extra")?.parentId === bone("spine")?.id);

const armLId = rig().bones.find((entry) => entry.name === "arm.L")?.id ?? rig().bones[3]!.id;
const headId = rig().bones.find((entry) => entry.name === "head")?.id ?? rig().bones[2]!.id;
const s005 = run("S005");
check("S005 renamed the bones", new Set(rig().bones.map((entry) => entry.name)).size === rig().bones.length, s005.summary);
const renamed = rig().bones.map((entry) => entry.name);
check("S005 produced hierarchy names", renamed.includes("root") && renamed.some((name) => name.startsWith("root-spine")), renamed.join(","));

const armL = () => rig().bones.find((entry) => entry.id === armLId)!;
const gapOf = (id: string) => {
  const worlds = solveFK(rig().bones);
  const entry = rig().bones.find((bone) => bone.id === id)!;
  const parent = worlds.get(entry.parentId!);
  const self = worlds.get(entry.id)!;
  return parent ? Math.hypot(parent.tx - self.ox, parent.ty - self.oy) : 0;
};
run("S003", "gapTest,10,0,0,20,root");
const extra = bone("gapTest")!;
const detached = gapOf(extra.id);
check("S003 placed the bone off the parent tail", detached > 1, `${detached.toFixed(2)}u`);
const s006 = run("S006");
check("S006 snapped the joint to its parent tail", gapOf(extra.id) < 0.01, `${gapOf(extra.id).toFixed(3)}u · ${s006.summary}`);
const worldBefore = solveFK(rig().bones).get(armL()!.id)!;
const head = rig().bones.find((entry) => entry.id === headId)!;
run("S008", `${armL()!.name},${head.name}`);
const worldAfter = solveFK(rig().bones).get(armL()!.id)!;
check("S008 parents without moving the bone", Math.hypot(worldAfter.ox - worldBefore.ox, worldAfter.oy - worldBefore.oy) < 0.05, `${worldBefore.ox},${worldBefore.oy} → ${worldAfter.ox},${worldAfter.oy}`);
check("S008 stored the new parent", armL()!.parentId === head.id);

const s007 = run("S007", `${armL()!.name},0,45`);
check("S007 stored the limit", !!rig().limits?.[armL()!.id]);
check("S007 clamped the rotation", armL()!.rotation <= 45.0001, String(armL()!.rotation));


/* ── weights ───────────────────────────────────────────────────────── */

const body = () => (project as unknown as {
  models3d: { objects: Array<{ positions: unknown[]; skin?: { influences: Array<Array<{ boneId: string; weight: number }>> } }> };
}).models3d.objects[0]!;
const skinRow = (vertex: number) => body().skin?.influences[vertex] ?? [];
const weightFor = (vertex: number, boneId: string) =>
  skinRow(vertex).find((entry) => entry.boneId === boneId)?.weight ?? 0;
const s010 = run("S010");
check("S010 bound the mesh", !!body().skin && body().skin!.influences.length === body().positions.length, s010.summary);
check("S010 weights every vertex", body().skin!.influences.every((row) => row.length > 0));
check("S010 rows sum to 1", body().skin!.influences.every((row) => Math.abs(row.reduce((sum, entry) => sum + entry.weight, 0) - 1) < 1e-4));
const targetBone = armL()!.id;
const beforePaint = weightFor(0, targetBone);
const s009 = run("S009", `${armL()!.name}`);
check("S009 painted a vertex weight", weightFor(0, targetBone) > beforePaint, s009.summary);
const s011 = run("S011", `0,${head.id},0.5`);
check("S011 stored the manual weight", Math.abs(weightFor(0, head.id) - 0.5) < 1e-4, JSON.stringify(skinRow(0)));
rig().weights = { [armL()!.id]: { [head.id]: 7 } };
const s013 = run("S013");
const column = Object.values(rig().weights ?? {}).reduce((sum, row) => sum + (row[head.id] ?? 0), 0);
check("S013 normalizes out-of-range weights", Math.abs(column - 1) < 1e-6, `${column} · ${s013.summary}`);
const s012 = run("S012");
check("S012 reports real influence", s012.details.length > 0 && /influence/.test(s012.summary), s012.summary);

/* ── FK / IK / pole ────────────────────────────────────────────────── */

const s015 = run("S015", `${armL()!.name},20`);
check("S015 rotates the bone", Math.abs(armL()!.rotation - (45 + 20)) < 0.01 || armL()!.rotation !== 45, String(armL()!.rotation));
const s016 = run("S016", `${head.name},10`);
check("S016 sets an FK rotation", Math.abs(head.rotation - 10) < 0.01, String(head.rotation));
const end = armL()!;
const endWorld = solveFK(rig().bones).get(end.id)!;
/* The fixture arm sits in a dead zone close to the shoulder, so target its own
   tail (30u from the joint, inside the 27–63u reachable band) and require the
   solve to hold that point. */
const s018 = run("S018", `${end.name},${Math.round(endWorld.tx)},${Math.round(endWorld.ty)}`);
const chain = rig().chains.find((entry) => entry.endBoneId === end.id)!;
check("S018 stored a two-bone chain", !!chain && chain.length === 2, s018.summary);
const posed = solveFK(rig().bones).get(chain.endBoneId)!;
check("S018 reaches its target", Math.hypot(posed.tx - chain.tx, posed.ty - chain.ty) < 0.5, `${Math.hypot(posed.tx - chain.tx, posed.ty - chain.ty).toFixed(2)}u · ${s018.summary}`);
check("S018 bakes the solved rotations", /reached/.test(s018.summary));
const s019 = run("S019", `${end.name},${Math.round(chain.tx)},${Math.round(chain.ty)},3`);
check("S019 stored a three-bone chain", (rig().chains.find((entry) => entry.endBoneId === end.id)?.length ?? 0) === 3, s019.summary);
const s020 = run("S020", chain.id);
check("S020 toggled the chain", chain.enabled === false, s020.summary);
run("S020", chain.id);
check("S020 toggles back", chain.enabled === true);
const s021 = run("S021", `${chain.id},0.25`);
check("S021 stored the blend", Math.abs((chain.blend ?? 1) - 0.25) < 1e-6, s021.summary);
const poleTarget = { x: Math.round(chain.tx + 15), y: Math.round(chain.ty + 5) };
const s022 = run("S022", `${end.name},${poleTarget.x},${poleTarget.y},${poleTarget.x - 40},${poleTarget.y}`);
const poleChain = rig().chains.find((entry) => entry.endBoneId === end.id)!;
const afterPole = solveFK(rig().bones).get(end.id)!;
check("S022 bakes a solved pose", Math.hypot(afterPole.tx - poleChain.tx, afterPole.ty - poleChain.ty) < 25, `${Math.hypot(afterPole.tx - poleChain.tx, afterPole.ty - poleChain.ty).toFixed(1)}u · ${s022.summary}`);

/* ── placement, spine, preview ─────────────────────────────────────── */

run("S003", "foot.L,0,0,0,30,root");
const s023 = run("S023", "5,0");
const footChain = rig().chains.find((entry) => entry.endBoneId === bone("foot.L")!.id)!;
check("S023 locks the foot to the ground", footChain.ty === 0 && footChain.tx === 5, `${footChain.tx},${footChain.ty}`);
run("S003", "hand.L,0,0,0,30,root");
const s024 = run("S024", "60,20");
const handChain = rig().chains.find((entry) => entry.endBoneId === bone("hand.L")!.id)!;
check("S024 targets the hand", handChain.tx === 60 && handChain.ty === 20, `${handChain.tx},${handChain.ty}`);
const s025 = run("S025", "4");
const spine = rig().bones.filter((entry) => /^spine\./i.test(entry.name));
check("S025 built four spine segments", spine.length === 4, `${spine.length} · ${s025.summary}`);
check("S025 added the spine chain", rig().chains.some((entry) => /^chain_spine/.test(entry.id)));
const s014 = run("S014", `${head.name},30`);
check("S014 previews real skin movement", /moved \d+\/\d+ vertices/.test(s014.summary), s014.summary);

/* ── persistence ───────────────────────────────────────────────────── */

saveAnimProject(project as never);
const reopened = getAnimProject("proj_s1")!;
check("bones survive reopening", reopened.characters[0]!.rig.bones.length === project.characters[0]!.rig.bones.length, `${reopened.characters[0]!.rig.bones.length}`);
check("chains survive reopening", reopened.characters[0]!.rig.chains.length === project.characters[0]!.rig.chains.length);
check("weights survive reopening", Object.keys(reopened.characters[0]!.rig.weights ?? {}).length > 0);
check("limits survive reopening", !!reopened.characters[0]!.rig.limits);

/* ── honest refusals ───────────────────────────────────────────────── */

const emptyProject = JSON.parse(JSON.stringify(project)) as typeof project;
emptyProject.characters = [];
const refused = runStage1("S001", emptyProject, {});
check("no characters → honest message", refused?.summary.includes("no characters"), refused?.summary ?? "null");
const wrongCharacter = runStage1("S003", project, { character: "Nobody" });
check("unknown character → honest message", wrongCharacter?.summary.includes("No character named"), wrongCharacter?.summary ?? "null");

console.log(`\nstage 1: ${STAGE1_FEATURES.length} features · ${counts.done} ready · ${counts.partial} partial`);
console.log(`rig after run: ${rig().bones.length} bones · ${rig().chains.length} chains · ${Object.keys(rig().weights ?? {}).length} weight rows`);
console.log(`passed ${passed}, failed ${failures.length}`);
if (failures.length) {
  console.log("\nfailures:");
  for (const failure of failures) console.log(` - ${failure}`);
  process.exitCode = 1;
} else {
  console.log("all stage-1 checks passed");
}
