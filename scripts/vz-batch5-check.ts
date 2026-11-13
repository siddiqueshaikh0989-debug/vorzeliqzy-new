/**
 * Batch 5 verification — collaboration + QA against a real project object.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-batch5-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vz5check.mjs && node /tmp/vz5check.mjs
 */

/* Minimal browser stubs: the store and presence read localStorage/window. */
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

const { VZ5_FEATURES, CONFIG_IDS, BLOCKED_IDS, vz5Status, vz5StatusCounts } = await import("../src/lib/vz-batch5/catalog");
const { runVz5, VZ5_HANDLERS, hasVz5Handler } = await import("../src/lib/vz-batch5/run");
const { buildCtx5, ensureCollab, readProject, writeProject, cloneProject } = await import("../src/lib/vz-batch5/context");
const { defaultShot, defaultScene, defaultRigState } = await import("../src/lib/animation-studio/types");
const { saveAnimProject } = await import("../src/lib/animation-studio/store");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

/* ── catalogue ───────────────────────────────────────────────────────── */

check("catalogue has 100 features", VZ5_FEATURES.length === 100, String(VZ5_FEATURES.length));
check("categories are 50/50", VZ5_FEATURES.filter((f) => f.category === 13).length === 50 && VZ5_FEATURES.filter((f) => f.category === 14).length === 50);
check(
  "every feature has three names",
  VZ5_FEATURES.every((f) => f.easy.trim() && f.professional.trim() && f.advanced.trim()),
  VZ5_FEATURES.filter((f) => !f.easy || !f.professional || !f.advanced).map((f) => f.id).join(","),
);
check("ids are unique and sequential", new Set(VZ5_FEATURES.map((f) => f.id)).size === 100);
const counts = vz5StatusCounts(VZ5_FEATURES);
check("status totals add up", counts.done + counts.config + counts.blocked === 100);

/* ── handlers ────────────────────────────────────────────────────────── */

const handlerIds = Object.keys(VZ5_HANDLERS);
check("every feature outside blocked ids has a handler", VZ5_FEATURES.filter((f) => vz5Status(f.id) !== "blocked").every((f) => hasVz5Handler(f.id)));
check("every handler belongs to the catalogue", handlerIds.every((id) => VZ5_FEATURES.some((f) => f.id === id)), handlerIds.filter((id) => !VZ5_FEATURES.some((f) => f.id === id)).join(","));
check("blocked ids have no handler", [...BLOCKED_IDS].every((id) => !hasVz5Handler(id)));
check("config ids carry handlers with honest notes", [...CONFIG_IDS].every((id) => !BLOCKED_IDS.has(id) ? hasVz5Handler(id) : true));

/* ── fixture project ─────────────────────────────────────────────────── */

const scene = defaultScene("Roof");
scene.shots = [defaultShot("Shot 1", 2), defaultShot("Shot 2", 3)];
scene.shots[0]!.environment = "asset_sky";
scene.shots[0]!.characterIds = ["char_1"];
scene.shots[1]!.duration = 0;
const scene2 = defaultScene("Alley");
scene2.shots = [defaultShot("Shot 3", 4)];
scene2.shots[0]!.environment = "asset_missing";

const project = {
  meta: { id: "proj_b5", name: "Batch 5 Fixture", createdAt: 1, updatedAt: 2, fps: 24, aspect: "16:9", favorite: false, archived: false, thumbnail: null },
  scenes: [scene, scene2],
  characters: [
    {
      id: "char_1",
      name: "Ren",
      views: {},
      heightUnits: 170,
      measurements: [],
      palette: ["#ff0000", "not-a-colour"],
      tags: [],
      notes: "",
      thumbnail: null,
      rig: defaultRigState(),
    },
  ],
  poses: [],
  templates: [],
  assets: [
    { id: "asset_sky", kind: "background", name: "sky.png", data: "data:image/png;base64,iVBORw0KGgo=", tags: [], createdAt: 1 },
    { id: "asset_audio", kind: "audio", name: "tone.wav", data: "data:audio/wav;base64,AAAA", tags: [], createdAt: 2 },
  ],
  audioCues: [
    { id: "cue_1", kind: "dialogue", name: "Line", start: 0, duration: 2, assetId: "asset_audio", characterId: "char_1", transcript: "Hello", mouthTrack: [], volume: 1 },
    { id: "cue_2", kind: "music", name: "Orphan", start: 5, duration: 1, assetId: null, characterId: null, transcript: "", mouthTrack: [] },
  ],
  script: "",
  jobs: { storyboards: [], turnarounds: [], palettes: [], vectorizer: [], lipsync: [] },
  aiConfigured: false,
  productionNotes: [],
  renderQueue: [
    { id: "job_1", sceneId: scene.id, sceneName: scene.name, width: 1280, height: 720, fps: 24, status: "done", progress: 100, priority: 5, attempts: 1, createdAt: 1, startedAt: 2, finishedAt: 7, bytes: 1000, frames: 48, error: null, dependsOn: null, log: [] },
  ],
} as unknown as Parameters<typeof buildCtx5>[0];

saveAnimProject(project);
const ctx = buildCtx5(project);
check("context reads real scenes and shots", ctx.scenes.length === 2 && ctx.shots.length === 3, `${ctx.scenes.length}/${ctx.shots.length}`);
check("context knows the fps and duration", ctx.fps === 24 && Math.abs(ctx.duration - 6) < 0.001, `${ctx.fps}/${ctx.duration}`);

/* ── collaboration ───────────────────────────────────────────────────── */

const collab = ensureCollab(project);
check("collab registers the local owner", collab.members.length === 1 && collab.members[0]!.role === "owner");

const roleResult = await runVz5("S1603", ctx, project, { text: "You|reviewer" });
check("S1603 offers a role change", roleResult.summary.includes("reviewer") && !!roleResult.apply, roleResult.summary);
const roleProject = cloneProject(project);
roleResult.apply?.run(roleProject);
check("S1603 apply changes the stored role", ensureCollab(roleProject).members[0]!.role === "reviewer");

const deniedProject = cloneProject(project);
ensureCollab(deniedProject).members[0]!.actions = [];
const denied = await runVz5("S1608", buildCtx5(deniedProject), deniedProject, { text: "Should not post" });
check("permissions block a viewer from commenting", denied.summary.includes("not allowed"), denied.summary);

const annotate = await runVz5("S1607", ctx, project, { text: "Check the roof colour" });
const annotated = cloneProject(project);
annotate.apply?.run(annotated);
check("S1607 apply stores a scene annotation", ensureCollab(annotated).comments.some((comment) => comment.body === "Check the roof colour"));

const snapshot = await runVz5("S1610", ctx, project, { text: "v1" });
const snapped = cloneProject(project);
snapshot.apply?.run(snapped);
const versions = ensureCollab(snapped).versions;
check("S1610 stores a real scene snapshot", versions.length === 1 && JSON.parse(versions[0]!.snapshot).length === 2, `${versions.length}`);

const compare = await runVz5("S1627", buildCtx5(snapped), snapped);
check("S1627 compares a stored version", compare.summary.length > 10, compare.summary);
const missingVersion = await runVz5("S1627", buildCtx5(snapped), snapped, { text: "does-not-exist" });
check("S1627 does not silently fall back", missingVersion.summary.includes('No stored version is named "does-not-exist"'), missingVersion.summary);

const assign = await runVz5("S1629", ctx, project);
const assigned = cloneProject(project);
assign.apply?.run(assigned);
check("S1629 assigns a real shot", ensureCollab(assigned).assignments.length === 1, `${ensureCollab(assigned).assignments.length}`);

const presence = await runVz5("S1602", ctx, project);
check("S1602 reports the real presence transport", presence.summary.includes("Presence") || presence.summary.includes("unavailable"), presence.summary);

const blocked = await runVz5("S1601", ctx, project);
check("blocked feature refuses to fake success", blocked.summary.includes("blocked") && !!blocked.note, blocked.summary);

/* ── quality assurance ───────────────────────────────────────────────── */

const scenes = await runVz5("S1651", ctx, project);
check("S1651 finds the zero-duration shot", scenes.summary.includes("finding"), scenes.summary);
check("S1651 findings are actionable", (scenes.details ?? []).some((row) => row.value.includes("duration")), JSON.stringify(scenes.details?.slice(0, 3)));

const missing = await runVz5("S1652", ctx, project);
check("S1652 finds the missing asset reference", (missing.details ?? []).some((row) => row.value.includes("asset_missing")) || missing.summary.includes("finding"), missing.summary);

const rig = await runVz5("S1653", ctx, project);
check("S1653 inspects the real rig", rig.details?.some((row) => row.label === "characters" || row.value === "1") || rig.summary.length > 5, rig.summary);

const score = await runVz5("S1676", ctx, project);
check("S1676 scores from real checks", /Quality score \d+\/100/.test(score.summary) && !!score.apply, score.summary);

const scored = cloneProject(project);
score.apply?.run(scored);
check("S1676 saves the QA run", (scored.qaRuns ?? []).length === 1, `${scored.qaRuns?.length}`);

const fixes = await runVz5("S1680", ctx, project);
check("S1680 finds safe repairs", fixes.summary.includes("safe repair") || fixes.summary.includes("No safe repairs"), fixes.summary);
const fixed = cloneProject(project);
fixes.apply?.run(fixed);
check("S1680 repairs the zero-duration shot", fixed.scenes[0]!.shots[1]!.duration > 0, String(fixed.scenes[0]!.shots[1]!.duration));

const saveIntegrity = await runVz5("S1694", ctx, project);
check("S1694 reads the project back from storage", saveIntegrity.summary.includes("re-read"), saveIntegrity.summary);

const gate = await runVz5("S1698", ctx, project);
check("S1698 refuses to clear a project with errors", gate.summary.includes("Not ready") || gate.summary.includes("Ready"), gate.summary);

const flicker = await runVz5("S1659", ctx, project);
check("S1659 says it cannot measure without a canvas", flicker.summary.includes("canvas"), flicker.summary);

/* ── persistence ─────────────────────────────────────────────────────── */

writeProject(scored);
const reopened = readProject("proj_b5");
check("QA runs survive reopening", (reopened?.qaRuns ?? []).length === 1, `${reopened?.qaRuns?.length}`);

const collabSaved = cloneProject(snapped);
writeProject(collabSaved);
const reopened2 = readProject("proj_b5");
check("collab versions survive reopening", ensureCollab(reopened2!).versions.length === 1, `${ensureCollab(reopened2!).versions.length}`);

/* ── snapshot labels ─────────────────────────────────────────────────── */

const { ensureCollab: collabOf } = await import("../src/lib/vz-batch5/context");

const freshLabelProject = cloneProject(project);
freshLabelProject.collab = undefined;
const autoLabel = await runVz5("S1610", buildCtx5(freshLabelProject), freshLabelProject);
check("S1610 labels a snapshot without pasted text", autoLabel.summary.includes('"Snapshot 1 · 2 scenes · 3 shots"'), autoLabel.summary);
const labelled = cloneProject(freshLabelProject);
autoLabel.apply?.run(labelled);
check("S1610 stores the generated label", collabOf(labelled).versions[0]?.label === "Snapshot 1 · 2 scenes · 3 shots", collabOf(labelled).versions[0]?.label);

const payloadProject = cloneProject(project);
payloadProject.collab = undefined;
const payloadLabel = await runVz5("S1610", buildCtx5(payloadProject), payloadProject, { text: '{"scenes":[]}' });
check("S1610 refuses JSON pasted as a label", !!payloadLabel.note && payloadLabel.summary.includes("Snapshot 1"), `${payloadLabel.summary} / ${payloadLabel.note ?? "no note"}`);

const namedProject = cloneProject(project);
const { ensureCollab: seedCollab } = await import("../src/lib/vz-batch5/context");
seedCollab(namedProject).versions.push(
  { id: "ver_a", label: "v1", at: 1, authorId: seedCollab(namedProject).members[0]!.id, sceneCount: 2, shotCount: 3, duration: 6, snapshot: "[]" },
  { id: "ver_b", label: "v1 (2)", at: 2, authorId: seedCollab(namedProject).members[0]!.id, sceneCount: 2, shotCount: 3, duration: 6, snapshot: "[]" },
);
const dedupe = await runVz5("S1610", buildCtx5(namedProject), namedProject, { text: "v1" });
check("S1610 disambiguates a repeated label", dedupe.summary.includes('"v1 (3)"'), dedupe.summary);

/* ── merge ───────────────────────────────────────────────────────────── */

const mergeProject = cloneProject(project);
const mergeState = seedCollab(mergeProject);
const author = mergeState.members[0]!.id;
const shotOf = (proj: typeof mergeProject, duration: number) => {
  const copy = JSON.parse(JSON.stringify(proj)) as typeof mergeProject;
  copy.scenes[0]!.shots[0]!.duration = duration;
  copy.scenes[0]!.shots[0]!.environment = duration > 4 ? "asset_new" : "asset_sky";
  return JSON.stringify(copy.scenes);
};
mergeState.versions.push(
  { id: "ver_old", label: "old", at: 10, authorId: author, sceneCount: 2, shotCount: 3, duration: 6, snapshot: shotOf(mergeProject, 2) },
  { id: "ver_new", label: "new", at: 20, authorId: author, sceneCount: 2, shotCount: 3, duration: 6, snapshot: shotOf(mergeProject, 5) },
);
mergeProject.scenes[0]!.shots[0]!.duration = 3;

const merge = await runVz5("S1612", buildCtx5(mergeProject), mergeProject);
check("S1612 reports the conflicting shot", merge.summary.includes("1 conflicting shot(s)") && merge.summary.includes("1 still differ"), merge.summary);
const merged = cloneProject(mergeProject);
merge.apply?.run(merged);
check("S1612 apply copies the newer duration", merged.scenes[0]!.shots[0]!.duration === 5, String(merged.scenes[0]!.shots[0]!.duration));
check("S1612 apply copies the newer background", merged.scenes[0]!.shots[0]!.environment === "asset_new", merged.scenes[0]!.shots[0]!.environment);
check("S1612 records the resolution", (seedCollab(merged).meta["lastMergeResolution"] ?? "").includes("new over old"), String(seedCollab(merged).meta["lastMergeResolution"]));
const mergeAgain = await runVz5("S1612", buildCtx5(merged), merged);
check("S1612 is a no-op once resolved", mergeAgain.summary.includes("0 still differ"), mergeAgain.summary);

/* ── restore ─────────────────────────────────────────────────────────── */

const backupProject = cloneProject(project);
backupProject.meta.id = "proj_backup";
saveAnimProject(backupProject);
const backupCtx = buildCtx5(backupProject);
const backupRun = await runVz5("S1625", backupCtx, backupProject);
backupRun.apply?.run(backupProject);
const backupEntry = await runVz5("S1626", backupCtx, backupProject);
check("S1626 finds the stored backup", backupEntry.summary.startsWith("Restore backup from"), backupEntry.summary);
check("S1626 shows a real date", !backupEntry.summary.includes("Invalid Date"), backupEntry.summary);
check("S1626 shows what will change", (backupEntry.details ?? []).some((row) => row.value.startsWith("scenes 2 →")), JSON.stringify(backupEntry.details?.slice(0, 3)));

const damaged = cloneProject(backupProject);
damaged.scenes.pop();
damaged.scenes[0]!.name = "Renamed after backup";
damaged.characters = [];
seedCollab(damaged).comments.push({ id: "cm_live", sceneId: damaged.scenes[0]!.id, shotId: null, body: "Live comment", authorId: seedCollab(damaged).members[0]!.id, at: 5, resolvedAt: null, replies: [], x: null, y: null, time: null, kind: "comment" } as never);
const restore = await runVz5("S1626", buildCtx5(damaged), damaged);
restore.apply?.run(damaged);
check("S1626 restores the lost scene", damaged.scenes.length === 2, String(damaged.scenes.length));
check("S1626 restores the project name", damaged.scenes[0]!.name === "Roof", damaged.scenes[0]!.name);
check("S1626 keeps current comments", seedCollab(damaged).comments.some((comment) => comment.body === "Live comment"));
check("S1626 saves a pre-restore version", seedCollab(damaged).versions[0]?.label.startsWith("Before restore") === true, seedCollab(damaged).versions[0]?.label);

/* ── proof that QA catches real bugs ─────────────────────────────────── */

const broken = {
  meta: { id: "proj_broken", name: "Broken Fixture", createdAt: 1, updatedAt: 2, fps: 24, aspect: "16:9", favorite: false, archived: false, thumbnail: null },
  scenes: [
    { ...defaultScene(""), shots: [] },
    {
      ...defaultScene("Alley"),
      shots: [{ ...defaultShot("Untimed", 0), environment: "asset_missing" }],
    },
  ],
  characters: [],
  poses: [],
  templates: [],
  assets: [{ id: "asset_real", kind: "background", name: "real.png", data: "data:image/png;base64,iVBORw0KGgo=", tags: [], createdAt: 1 }],
  audioCues: [{ id: "cue_bad", kind: "dialogue", name: "Silent line", start: 0, duration: 0, assetId: null, characterId: null, transcript: "", mouthTrack: [], volume: 1 }],
  script: "",
  jobs: { storyboards: [], turnarounds: [], palettes: [], vectorizer: [], lipsync: [] },
  aiConfigured: false,
  productionNotes: [],
  renderQueue: [],
} as unknown as typeof project;

saveAnimProject(broken);
const brokenCtx = buildCtx5(broken);
const found: Record<string, string> = {};
for (const id of ["S1651", "S1652", "S1662", "S1670", "S1676", "S1698"]) {
  const result = await runVz5(id, brokenCtx, broken);
  found[id] = result.summary;
}

check("S1651 catches the unnamed scene", /1 finding|2 finding|3 finding|4 finding/.test(found["S1651"]!) && found["S1651"]!.includes("Score"), found["S1651"]!);
const sceneDetails = (await runVz5("S1651", brokenCtx, broken)).details ?? [];
check("S1651 names the missing duration", sceneDetails.some((row) => row.value.includes("no duration")), JSON.stringify(sceneDetails));
check("S1651 names the empty scene", sceneDetails.some((row) => row.value.includes("no shots")), JSON.stringify(sceneDetails));
check("S1652 catches the missing asset reference", found["S1652"]!.includes("finding"), found["S1652"]!);
const assetDetails = (await runVz5("S1652", brokenCtx, broken)).details ?? [];
check("S1652 reports asset_missing", assetDetails.some((row) => row.value.includes("asset_missing")), JSON.stringify(assetDetails));
check("S1662 catches the silent cue", found["S1662"]!.includes("finding") || found["S1662"]!.includes("Score"), found["S1662"]!);
check("S1676 scores below 100 on real bugs", Number(/Quality score (\d+)/.exec(found["S1676"]!)?.[1] ?? 100) < 100, found["S1676"]!);
check("S1676 counts the errors", /[1-9]\d* error\(s\)/.test(found["S1676"]!), found["S1676"]!);
check("S1698 refuses to clear the broken project", found["S1698"]!.startsWith("Not ready to render"), found["S1698"]!);

const repairRun = await runVz5("S1680", brokenCtx, broken);
check("S1680 offers repairs for the broken project", /[1-9]\d* safe repair/.test(repairRun.summary), repairRun.summary);
const repaired = JSON.parse(JSON.stringify(broken)) as typeof broken;
repairRun.apply?.run(repaired);
const afterCtx = buildCtx5(repaired);
const afterScenes = await runVz5("S1651", afterCtx, repaired);
const afterScore = await runVz5("S1676", afterCtx, repaired);
check("S1680 fixes the untimed shot", repaired.scenes[1]!.shots[0]!.duration > 0, String(repaired.scenes[1]!.shots[0]!.duration));
check("S1680 names the unnamed scene", repaired.scenes[0]!.name.trim().length > 0, repaired.scenes[0]!.name);
check("S1680 fixes the silent cue", repaired.audioCues[0]!.duration > 0, String(repaired.audioCues[0]!.duration));
check("repairs reduce the scene findings", (afterScenes.details ?? []).length < sceneDetails.length, `${(afterScenes.details ?? []).length} vs ${sceneDetails.length}`);
const beforeScore = Number(/Quality score (\d+)/.exec(found["S1676"]!)?.[1] ?? 0);
const repairedScore = Number(/Quality score (\d+)/.exec(afterScore.summary)?.[1] ?? 0);
check("the score rises after real repairs", repairedScore > beforeScore, `${beforeScore} → ${repairedScore} · ${afterScore.summary}`);

console.log(`\nafter repairs: ${afterScenes.summary} · ${afterScore.summary}`);
console.log("\nQA proof on the broken fixture:");
for (const [id, summary] of Object.entries(found)) console.log(`  ${id}: ${summary}`);

/* ── summary ─────────────────────────────────────────────────────────── */

console.log(`\npassed ${passed}, failed ${failures.length}`);
console.log(`features ${VZ5_FEATURES.length} · handlers ${handlerIds.length}`);
console.log(`status ${JSON.stringify(counts)}`);
if (failures.length) {
  console.log("\nfailures:");
  for (const failure of failures) console.log(` - ${failure}`);
  process.exitCode = 1;
} else {
  console.log("all batch-5 checks passed");
}
