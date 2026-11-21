/**
 * Group J acceptance — the 18 motion-capture and interchange rows.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-mocap-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzmocap.mjs && node /tmp/vzmocap.mjs
 *
 * Exercises the parsers on real BVH/JSON/CSV documents, the cleanup and
 * mapping maths, the retarget solve and the row handlers end to end.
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

const { runStage2 } = await import("../src/lib/vz-stage2/run");
const { runStage3 } = await import("../src/lib/vz-stage3/run");
const { STAGE2_ALL_FEATURES } = await import("../src/lib/vz-stage2/catalog");
const { STAGE3_ALL_FEATURES } = await import("../src/lib/vz-stage3/catalog");
const { defaultRigState, defaultScene, defaultShot, defaultFace, defaultStageLayer } =
  await import("../src/lib/animation-studio/types");
const { saveAnimProject } = await import("../src/lib/animation-studio/store");
const { solveFK } = await import("../src/lib/animation-studio/rig");
const {
  analyzeName,
  autoMapClip,
  bakeClipToTrack,
  cleanClip,
  clipFromPayload,
  clipHeight,
  clipStats,
  clipToPayload,
  jointWorldAngles,
  parseBvh,
  parseClip,
  parseCsvClip,
  parseJsonClip,
  retargetClipFrame,
  sampleBvh,
  transferPose,
  wrapDeg,
} = await import("../src/lib/vz-mocap/engine");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

/* ── fixtures ───────────────────────────────────────────────────────── */

const BVH = `HIERARCHY
ROOT Hips
{
  OFFSET 0 100 0
  CHANNELS 6 Xposition Yposition Zposition Zrotation Xrotation Yrotation
  JOINT Spine
  {
    OFFSET 0 20 0
    CHANNELS 1 Zrotation
    JOINT Head
    {
      OFFSET 0 30 0
      CHANNELS 1 Zrotation
    }
  }
  JOINT Arm.L
  {
    OFFSET 20 20 0
    CHANNELS 1 Zrotation
  }
  JOINT Arm.R
  {
    OFFSET -20 20 0
    CHANNELS 1 Zrotation
  }
  JOINT Leg.L
  {
    OFFSET 10 -10 0
    CHANNELS 1 Zrotation
  }
  JOINT Leg.R
  {
    OFFSET -10 -10 0
    CHANNELS 1 Zrotation
  }
}
MOTION
Frames: 3
Frame Time: 0.0416667
0 100 0 0 0 0 0 0 0 0 0 0
0 101 0 0 0 0 5 8 30 -30 12 -12
10 102 0 0 0 0 10 15 60 -60 20 -20`;

const JSON_CLIP = JSON.stringify({
  name: "JSON walk",
  frameTime: 1 / 24,
  joints: [
    { name: "Hips", channels: ["Zrotation"] },
    { name: "Spine", parent: "Hips", channels: ["Zrotation"] },
    { name: "Arm.L", parent: "Spine", channels: ["Zrotation"] },
  ],
  frames: [
    { t: 0, values: [0, 0, 0] },
    { t: 0.0417, values: [4, 6, 20] },
  ],
});

const CSV_CLIP = `time,joint,channel,value,parent
0,Hips,Zrotation,0,
0,Arm.L,Zrotation,10,Hips
0.0417,Hips,Zrotation,2,
0.0417,Arm.L,Zrotation,70,Hips
0.0833,Hips,Zrotation,4,
0.0833,Arm.L,Zrotation,,Hips
0.125,Hips,Zrotation,6,
0.125,Arm.L,Zrotation,30,Hips`;

let projectSeq = 0;
function freshProject() {
  projectSeq += 1;
  const project = {
    meta: {
      id: `proj_mocap_${projectSeq}`,
      name: `Mocap Fixture ${projectSeq}`,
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
  saveAnimProject(project as never);
  return project;
}
type Fixture = ReturnType<typeof freshProject>;

const characterOf = (project: Fixture, name = "Ren") => project.characters.find((entry) => entry.name === name)!;
const rigOf = (project: Fixture, name = "Ren") => characterOf(project, name).rig;
const boneOf = (project: Fixture, name: string, character = "Ren") =>
  rigOf(project, character).bones.find((bone) => bone.name === name)!;
const shotOf = (project: Fixture) => {
  if (!project.scenes[0]!.shots.length) project.scenes[0]!.shots.push(defaultShot("Shot", 2));
  return project.scenes[0]!.shots[0]!;
};
const run = (project: Fixture, id: string, text = "", character?: string) => {
  const opts = { text, ...(character ? { character } : {}) };
  const result = runStage3(id, project, opts) ?? runStage2(id, project, opts);
  if (!result) throw new Error(`no handler for ${id}`);
  if (result.apply) result.apply(project);
  return result;
};
const humanoid = (project: Fixture) => {
  run(project, "S251", "", "Ren");
  return project;
};
const withSecondCharacter = (project: Fixture) => {
  project.characters.push({
    ...characterOf(project),
    id: "char_2",
    name: "Beast",
    rig: defaultRigState(),
  });
  saveAnimProject(project as never);
  return project;
};

/* ── parsers ────────────────────────────────────────────────────────── */

const bvh = parseBvh(BVH);
const stats = clipStats(bvh);
check("BVH parses every joint", stats.joints === 7, String(stats.joints));
check("BVH keeps the hierarchy", bvh.joints.find((joint) => joint.name === "Arm.L")?.parent === "Hips");
check("BVH reads three frames", stats.frames === 3 && Math.abs(stats.seconds - 0.125) < 0.001, JSON.stringify(stats));
check("BVH channel count matches the declaration", stats.channels === 12, String(stats.channels));
check("BVH frame values land on the right channel", bvh.frames[2]!.channels["Arm.L"]?.["Zrotation"] === 60);
check("BVH height comes from the offset skeleton", Math.abs(clipHeight(bvh) - 60) < 0.001, String(clipHeight(bvh)));

const worldAngles = jointWorldAngles(bvh, bvh.frames[2]!);
check("joint angles accumulate down the chain", worldAngles.get("Head") === 25 && worldAngles.get("Arm.L") === 60, JSON.stringify([...worldAngles.entries()]));

let bvhError = "";
try {
  parseBvh(BVH.replace("60 -60", "60"));
} catch (error) {
  bvhError = (error as Error).message;
}
check("BVH rejects a short motion block", /values/.test(bvhError), bvhError);

let bvhHierarchyError = "";
try {
  parseBvh("MOTION\nFrames: 1\nFrame Time: 0.04\n0");
} catch (error) {
  bvhHierarchyError = (error as Error).message;
}
check("BVH refuses text without a hierarchy", /HIERARCHY/.test(bvhHierarchyError), bvhHierarchyError);

const json = parseJsonClip(JSON_CLIP);
check("JSON clip parses joints and frames", json.joints.length === 3 && json.frames.length === 2, JSON.stringify(clipStats(json)));
check("JSON values map through the channel layout", json.frames[1]!.channels["Arm.L"]?.["Zrotation"] === 20);

const csv = parseCsvClip(CSV_CLIP);
check("CSV clip groups rows into frames", csv.frames.length === 4 && csv.joints.length === 2, JSON.stringify(clipStats(csv)));
check("CSV keeps a missing value as a gap", csv.frames[2]!.channels["Arm.L"]?.["Zrotation"] !== undefined && !Number.isFinite(csv.frames[2]!.channels["Arm.L"]!["Zrotation"]!), String(csv.frames[2]!.channels["Arm.L"]?.["Zrotation"]));

const sniffed = parseClip(`These are notes\n${BVH}`);
check("clip detection finds BVH text inside a prompt", sniffed.frames.length === 3 && sniffed.format === "bvh");

const sample = parseBvh(sampleBvh(12));
check("generated sample BVH is valid", sample.frames.length === 12 && sample.joints.length === 7, String(sample.frames.length));

check("clip serialisation round-trips", clipFromPayload(clipToPayload(bvh))?.frames.length === 3);

/* ── cleanup ────────────────────────────────────────────────────────── */

const cleaned = cleanClip(csv, { smooth: 1, threshold: 20 });
check("cleanup fills the gap", cleaned.filled >= 1, String(cleaned.filled));
check("cleanup removes the spike", cleaned.spikes >= 1 && cleaned.maxCorrection > 0, `${cleaned.spikes} · ${cleaned.maxCorrection}`);
check("cleanup smooths rotation channels", cleaned.smoothed > 0, String(cleaned.smoothed));
check("cleanup leaves no NaN behind", cleaned.clip.frames.every((frame) => Object.values(frame.channels).every((row) => Object.values(row).every((value) => Number.isFinite(value)))));

/* ── mapping and retargeting ────────────────────────────────────────── */

const mappedRig = humanoid(freshProject());
const mapped = autoMapClip(bvh, rigOf(mappedRig));
const mappedNames = mapped.entries.map((entry) => `${entry.joint}→${entry.boneName}`);
check("auto-map matches capture joints to rig bones", mapped.entries.length >= 6, mappedNames.join(", "));
check("auto-map keeps the left arm on the left", mapped.mapping["Arm.L"] === boneOf(mappedRig, "upperarm.L").id, mappedNames.join(", "));
check("auto-map reports unmatched channels", mapped.unmapped.length === 0, mapped.unmapped.join(", "));
check("auto-map names roles", analyzeName("mixamorig:LeftUpLeg").role === "thigh" && analyzeName("mixamorig:LeftUpLeg").side === "L");

const restArm = boneOf(mappedRig, "upperarm.L").rotation;
const solved = retargetClipFrame(bvh, 2, rigOf(mappedRig), mapped.mapping);
const solvedArm = solved.rotations[boneOf(mappedRig, "upperarm.L").id]!;
// The capture spine carries 10° too, so the arm bone's local delta is 60 − 10.
check("retarget solve applies the capture angle", Math.abs(wrapDeg(solvedArm - restArm) - 50) < 0.6, `${solvedArm} vs ${restArm}`);
check("retarget solve reports the moved bones", solved.moved >= 3, String(solved.moved));
const solvedRoot = retargetClipFrame(bvh, 2, rigOf(mappedRig), mapped.mapping, { rootMotion: true });
check("retarget solve tracks root translation", Math.abs(solvedRoot.rootTranslation.x) > 0, JSON.stringify(solvedRoot.rootTranslation));

const baked = bakeClipToTrack(bvh, rigOf(mappedRig), mapped.mapping, { fps: 24, rootMotion: true });
check("bake writes one key per capture frame", baked.keyframes.length === 3, String(baked.keyframes.length));
check("bake keys land on frame numbers", baked.keyframes.map((key) => key.frame).join(",") === "0,1,2", baked.keyframes.map((key) => key.frame).join(","));
check("bake changes the arm across frames", baked.keyframes[2]!.bones[boneOf(mappedRig, "upperarm.L").id]!.rotation !== baked.keyframes[0]!.bones[boneOf(mappedRig, "upperarm.L").id]!.rotation);

const quad = withSecondCharacter(freshProject());
run(quad, "S251", "", "Ren");
run(quad, "S290", "replace", "Beast");
const quadMap = autoMapClip(bvh, rigOf(quad, "Beast"), { bipedToQuadruped: true });
const quadBones = quadMap.entries.map((entry) => `${entry.joint}→${entry.boneName}`);
check("biped arms map onto the front legs", quadMap.mapping["Arm.L"] === boneOf(quad, "leg.front.L", "Beast").id, quadBones.join(", "));
check("biped legs map onto the back legs", quadMap.mapping["Leg.L"] === boneOf(quad, "leg.back.L", "Beast").id, quadBones.join(", "));

const restQuad = solveFK(rigOf(quad, "Beast").bones);
const posedQuad = transferPose(rigOf(quad, "Ren"), {
  bones: Object.fromEntries(rigOf(quad, "Ren").bones.map((bone) => [bone.id, { x: bone.x, y: bone.y, rotation: bone.name === "upperarm.L" ? bone.rotation + 40 : bone.rotation }])),
  face: defaultFace(),
}, rigOf(quad, "Beast"));
const frontBefore = restQuad.get(boneOf(quad, "leg.front.L", "Beast").id)!.rot;
const frontAfter = posedQuad.rotations[boneOf(quad, "leg.front.L", "Beast").id]!;
check("pose transfer carries a limb delta across rigs", Math.abs(wrapDeg(frontAfter - frontBefore) - 40) < 1.5, `${frontBefore} → ${frontAfter}`);

/* ── rows ───────────────────────────────────────────────────────────── */

const p = humanoid(freshProject());
const imported = run(p, "S693", BVH);
check("S693 imports a BVH clip", /Imported/.test(imported.summary) && p.templates.length === 1, imported.summary);
check("S693 stores a parseable clip", !!clipFromPayload(p.templates[0]!.payload));
check("S749 imports JSON", /Imported/.test(run(p, "S749", JSON_CLIP).summary));
check("S749 stores a second clip", p.templates.length === 2, String(p.templates.length));

const legacyImport = humanoid(freshProject());
const legacyText = run(legacyImport, "S693", "x,0,10,20,15,30");
const legacyKeys = shotOf(legacyImport).layers[0]!.keyframes.filter((key) => key.prop === "x").length;
check("S693 still accepts typed samples", /Imported 5 motion sample/.test(legacyText.summary) && legacyKeys >= 4, `${legacyKeys} · ${legacyText.summary}`);

const mapProject = humanoid(freshProject());
run(mapProject, "S693", BVH);
const autoMap = run(mapProject, "S278", "auto");
const mapKeys = Object.keys(rigOf(mapProject).boneMap ?? {}).filter((key) => key.startsWith("mocap:"));
check("S278 auto-maps the imported clip", mapKeys.length >= 6 && /mapped/.test(autoMap.summary), `${mapKeys.length} · ${autoMap.summary}`);
const manual = runStage2("S278", mapProject, { text: "map bvh:Hips hips" })!;
manual.apply?.(mapProject);
check("S278 keeps the explicit map command", rigOf(mapProject).boneMap?.["bvh:Hips"] === boneOf(mapProject, "hips").id, manual.summary);
const badMap = runStage2("S278", mapProject, { text: "map Ghost missing" })!;
check("S278 refuses an unknown bone", /must exist/.test(badMap.summary), badMap.summary);
check("S278 stores the explicit key", rigOf(mapProject).boneMap?.["bvh:Hips"] === boneOf(mapProject, "hips").id, JSON.stringify(rigOf(mapProject).boneMap));

const p563 = humanoid(freshProject());
const s563 = run(p563, "S563", "hips=hips|head=head|hand.L=hand.R");
const s563Keys = Object.keys(rigOf(p563).boneMap ?? {}).filter((key) => key.startsWith("mocap:"));
check("S563 stores the explicit mapping", s563Keys.length === 3, `${s563Keys.length} · ${s563.summary}`);
check("S563 reports unmapped channels", /unmapped/.test(s563.summary), s563.summary);

const p707 = humanoid(freshProject());
run(p707, "S693", BVH);
const s707 = run(p707, "S707");
check("S707 matches the clip joints", /Matched \d+ capture joint/.test(s707.summary), s707.summary);
check("S707 stores the map", Object.keys(rigOf(p707).boneMap ?? {}).filter((key) => key.startsWith("mocap:")).length >= 6);

const p311 = withSecondCharacter(freshProject());
run(p311, "S251", "", "Ren");
run(p311, "S290", "replace", "Beast");
p311.poses.push({
  id: "pose_311",
  characterId: "char_1",
  name: "Arm raise",
  view: "front",
  imageUrl: null,
  category: "custom",
  tags: [],
  favorite: false,
  createdAt: 4,
  rigPose: {
    bones: Object.fromEntries(rigOf(p311, "Ren").bones.map((bone) => [bone.id, { x: bone.x, y: bone.y, rotation: bone.name === "upperarm.L" ? bone.rotation + 45 : bone.rotation }])),
    face: defaultFace(),
  },
});
saveAnimProject(p311 as never);
const quadFrontBefore = boneOf(p311, "leg.front.L", "Beast").rotation;
const s311 = run(p311, "S311", "Beast", "Ren");
check("S311 retargets between the two rigs", /Retarget \d+ bone rotation/.test(s311.summary), s311.summary);
check("S311 aligns the quadruped front leg", Math.abs(wrapDeg(boneOf(p311, "leg.front.L", "Beast").rotation - quadFrontBefore) - 45) < 2, `${quadFrontBefore} → ${boneOf(p311, "leg.front.L", "Beast").rotation}`);

const p509 = withSecondCharacter(freshProject());
run(p509, "S251", "", "Ren");
run(p509, "S290", "replace", "Beast");
const s509 = run(p509, "S509", "Beast", "Ren");
check("S509 retargets between rigs", /Retarget \d+ bone rotation/.test(s509.summary), s509.summary);
const s596 = run(p509, "S596", "Beast", "Ren");
check("S596 retargets between rigs", /Retarget \d+ bone rotation/.test(s596.summary), s596.summary);

const p665 = humanoid(freshProject());
run(p665, "S693", BVH);
const s665 = run(p665, "S665");
const track = shotOf(p665).charTracks.find((entry) => entry.characterId === "char_1");
check("S665 bakes the retargeted clip", /baked 3 frame/.test(s665.summary), s665.summary);
check("S665 writes real character keys", !!track && track.keyframes.length === 3, String(track?.keyframes.length ?? 0));
check("S665 keys carry solved bone rotations", !!track && track.keyframes[2]!.bones[boneOf(p665, "upperarm.L").id]!.rotation !== track.keyframes[0]!.bones[boneOf(p665, "upperarm.L").id]!.rotation);

const p635 = withSecondCharacter(freshProject());
run(p635, "S251", "", "Ren");
run(p635, "S290", "replace", "Beast");
const s635 = run(p635, "S635", BVH, "Beast");
check("S635 cleans and retargets in one run", /Cleaned and retargeted/.test(s635.summary) && /3 frame\(s\) baked/.test(s635.summary), s635.summary);
check("S635 saves the cleaned clip", p635.templates.some((template) => template.name.includes("cleaned")));
check("S635 writes the baked track", !!shotOf(p635).charTracks.find((entry) => entry.characterId === "char_2"));

const poseProject = withSecondCharacter(freshProject());
run(poseProject, "S251", "", "Ren");
run(poseProject, "S290", "replace", "Beast");
poseProject.poses.push({
  id: "pose_arms",
  characterId: "char_1",
  name: "Arms up",
  view: "front",
  imageUrl: null,
  category: "custom",
  tags: [],
  favorite: false,
  createdAt: 3,
  rigPose: {
    bones: Object.fromEntries(rigOf(poseProject, "Ren").bones.map((bone) => [bone.id, { x: bone.x, y: bone.y, rotation: bone.name === "upperarm.L" ? bone.rotation + 55 : bone.rotation }])),
    face: defaultFace(),
  },
});
saveAnimProject(poseProject as never);
const beastFrontBefore = boneOf(poseProject, "leg.front.L", "Beast").rotation;
const s636 = run(poseProject, "S636", "", "Beast");
check("S636 transfers a pose onto the other rig", /Transferred/.test(s636.summary), s636.summary);
check("S636 solves the target bone", Math.abs(wrapDeg(boneOf(poseProject, "leg.front.L", "Beast").rotation - beastFrontBefore) - 55) < 2, `${beastFrontBefore} → ${boneOf(poseProject, "leg.front.L", "Beast").rotation}`);
const s650 = run(poseProject, "S650", "", "Beast");
check("S650 transfers the saved pose", /Transferred/.test(s650.summary), s650.summary);
const s680 = run(poseProject, "S680", "", "Beast");
check("S680 aligns the saved pose", /Transferred/.test(s680.summary), s680.summary);
const s736 = run(poseProject, "S736", "", "Beast");
check("S736 aligns the saved pose", /Transferred/.test(s736.summary), s736.summary);

const cleanProject = humanoid(freshProject());
run(cleanProject, "S693", BVH);
const s649 = run(cleanProject, "S649", CSV_CLIP);
check("S649 cleans a pasted clip", /Cleaned/.test(s649.summary) && /spike/.test(s649.summary), s649.summary);
check("S649 saves the cleaned clip", cleanProject.templates.some((template) => template.name.includes("cleaned")));
const s679 = run(cleanProject, "S679");
check("S679 cleans the stored clip", /Cleaned/.test(s679.summary), s679.summary);
const s721 = run(cleanProject, "S721");
check("S721 smooths the stored clip", /Cleaned/.test(s721.summary), s721.summary);
const s735 = run(cleanProject, "S735");
check("S735 cleans the stored clip", /Cleaned/.test(s735.summary), s735.summary);

const legacyClean = humanoid(freshProject());
run(legacyClean, "S693", "x,0,10,20,15,30");
const s649legacy = run(legacyClean, "S649", "4");
check("S649 still cleans layer motion keys", /Smoothed 5 motion sample/.test(s649legacy.summary), s649legacy.summary);

const empty = freshProject();
empty.characters = [];
const refused = run(empty, "S693");
check("S693 refuses without a clip", /No capture clip/.test(refused.summary), refused.summary);
const refusedRetarget = run(empty, "S665");
check("S665 refuses without a character", /no characters/i.test(refusedRetarget.summary), refusedRetarget.summary);

/* ── status and dispatcher ──────────────────────────────────────────── */

const GROUP_J = ["S278", "S311", "S509", "S563", "S596", "S635", "S636", "S649", "S650", "S665", "S679", "S680", "S693", "S707", "S721", "S735", "S736", "S749"];
const allFeatures = [...STAGE2_ALL_FEATURES, ...STAGE3_ALL_FEATURES];
const missingStatus = GROUP_J.filter((id) => allFeatures.find((feature) => feature.id === id)?.status !== "done");
check("all 18 group J rows are done", missingStatus.length === 0, missingStatus.join(","));
const missingHandler = GROUP_J.filter((id) => !runStage3(id, humanoid(freshProject()), { text: "" }) && !runStage2(id, freshProject(), { text: "" }));
check("every group J id has a handler", missingHandler.length === 0, missingHandler.join(","));

const { runAnyFeature } = await import("../src/lib/vz-all");
const dispatch = await runAnyFeature("S693", humanoid(freshProject()), {});
check("the dispatcher runs a group J row", dispatch.ok && dispatch.source === "project", `${dispatch.source} · ${dispatch.message}`);

/* ── summary ────────────────────────────────────────────────────────── */

console.log(`\ngroup J motion capture: ${passed} passed · ${failures.length} failed`);
for (const failure of failures) console.log(`  ✗ ${failure}`);
if (failures.length) process.exitCode = 1;
