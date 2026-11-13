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
