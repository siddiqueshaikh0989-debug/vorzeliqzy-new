import * as M from "../src/lib/vz-batch2/motion";
import * as F from "../src/lib/vz-batch2/face";
import * as D from "../src/lib/vz-batch2/director";
import { runVz2, hasVz2Runner } from "../src/lib/vz-batch2/run";
import { contextFromProject, sampleContext } from "../src/lib/vz-batch2/project-source";
import {
  VZ2_FEATURES,
  DONE_IDS,
  PARTIAL_IDS,
  CONFIG_IDS,
  vz2Status,
  vz2StatusCounts,
  searchVz2,
} from "../src/lib/vz-batch2/catalog";

let pass = 0;
let fail = 0;
const check = (name: string, cond: boolean, detail: string) => {
  if (cond) { pass++; console.log(`PASS  ${name}  ${detail}`); }
  else { fail++; console.log(`FAIL  ${name}  ${detail}`); }
};

// ── catalogue integrity ────────────────────────────────────────────────
check("feature count", VZ2_FEATURES.length === 150, `${VZ2_FEATURES.length} features`);
const ids = new Set(VZ2_FEATURES.map((f) => f.id));
check("unique ids", ids.size === 150, `${ids.size} unique`);
const missing = Array.from({ length: 150 }, (_, i) => `S${1151 + i}`).filter((id) => !ids.has(id));
check("ids contiguous S1151–S1300", missing.length === 0, missing.length ? `missing ${missing.join(",")}` : "all present");
check(
  "three names on every feature",
  VZ2_FEATURES.every((f) => f.original.length > 3 && f.professional.length > 3 && f.easy.length > 1),
  "original / professional / easy populated",
);
const longEasy = VZ2_FEATURES.filter((f) => f.easy.split(/\s+/).length > 5);
check("easy names ≤ 5 words", longEasy.length === 0, longEasy.map((f) => `${f.id}:${f.easy}`).join(", ") || "all short");
check("categories split 50/50/50", [4, 5, 6].every((c) => VZ2_FEATURES.filter((f) => f.category === c).length === 50), "50 each");

for (const [name, set] of [["done", DONE_IDS], ["partial", PARTIAL_IDS], ["config", CONFIG_IDS]] as const) {
  const bad = [...set].filter((id) => !ids.has(id));
  check(`${name} set references real ids`, bad.length === 0, bad.join(",") || "ok");
}
const overlap = [...DONE_IDS].filter((id) => PARTIAL_IDS.has(id) || CONFIG_IDS.has(id));
check("status sets disjoint", overlap.length === 0, overlap.join(",") || "ok");

const counts = vz2StatusCounts(VZ2_FEATURES);
check("counts total 150", counts.done + counts.partial + counts.config + counts.planned === 150, JSON.stringify(counts));
check("done count", counts.done === 86, `${counts.done} done`);

const noRunner = [...DONE_IDS].filter((id) => !hasVz2Runner(id));
check("every done id has a runner", noRunner.length === 0, noRunner.join(",") || "50/50 wired");

const SAMPLE_CTX = sampleContext("test sample");
const emptyRun = [...DONE_IDS].filter((id) => {
  const out = runVz2(id, SAMPLE_CTX);
  return !out || out.summary.length < 8 || !out.source;
});
check("every done runner returns a measured result", emptyRun.length === 0, emptyRun.join(",") || "all produce summaries");

check("search finds by easy name", searchVz2(VZ2_FEATURES, "stabilize").some((f) => f.id === "S1241"), "Stabilize Motion");
check("search finds by pro name", searchVz2(VZ2_FEATURES, "viseme").some((f) => f.id === "S1259"), "Phoneme-to-Viseme");
check("search finds by id", searchVz2(VZ2_FEATURES, "S1264").length === 1, "S1264");

// ── motion maths ───────────────────────────────────────────────────────
const track = M.sampleTrack(1, 24);
const smoothed = M.smoothTrack(track, 2);
check("smoothing keeps key count", smoothed.length === track.length, `${smoothed.length}`);
check(
  "smoothing keeps endpoints near",
  smoothed[0]!.v.every((v, i) => Math.abs(v - track[0]!.v[i]!) < 0.2) && smoothed[0]!.t === track[0]!.t,
  `endpoint moved by ${Math.max(...smoothed[0]!.v.map((v, i) => Math.abs(v - track[0]!.v[i]!))).toFixed(3)}`,
);
check("smoothing reduces jitter", M.jitterScore(smoothed) <= M.jitterScore(track), `${M.jitterScore(track).toFixed(4)} → ${M.jitterScore(smoothed).toFixed(4)}`);

const retargeted = M.retargetTrack(track, 2, [1, 0, 0]);
check("retarget scales + offsets", Math.abs(retargeted[0]!.v[0] - (track[0]!.v[0] * 2 + 1)) < 1e-6, `${track[0]!.v[0]} → ${retargeted[0]!.v[0]}`);

const mapping = M.mapSkeleton([["Hips", "pelvis"], ["Spine", "spine"], ["A", "pelvis"]]);
check("skeleton duplicate detection", mapping.duplicates.length === 1 && mapping.coverage === 2 / 3, `${mapping.mapped.length} mapped, ${mapping.duplicates.join(",")}`);

const drifted: M.Keyframe[] = Array.from({ length: 10 }, (_, i) => ({ t: i / 24, v: [i * 0.05, 0, 0.1] }));
const contact = M.stabilizeFootContact(drifted, 0, 0.02);
check("foot contact locks drift", contact.corrected === 9 && Math.abs(contact.keys[9]!.v[0] - 0) < 1e-6, `${contact.corrected} corrected, x=${contact.keys[9]!.v[0]}`);

const curves = M.extractCurves(track);
check("curve extraction", curves.x.length === 24 && curves.speed.every((s) => s >= 0), `speed max ${Math.max(...curves.speed).toFixed(2)}`);

const resampled = M.resample(track, 48);
check("resample to 48fps", resampled.length > track.length, `${track.length} → ${resampled.length}`);

const blended = M.blendTracks(track, M.sampleTrack(9, 24), 0.5);
check("blend midpoint", Math.abs(blended[3]!.v[0] - (track[3]!.v[0] + M.sampleTrack(9, 24)[3]!.v[0]) / 2) < 1e-6, "average of both clips");

const half = M.retimeTrack(track, 0.5);
check("retime halves duration", Math.abs(half[half.length - 1]!.t - track[track.length - 1]!.t * 0.5) < 1e-6, `${track[track.length - 1]!.t} → ${half[half.length - 1]!.t}`);

const looped = M.loopTrack(track, 4);
const seam = Math.hypot(
  looped[0]!.v[0] - looped[looped.length - 1]!.v[0],
  looped[0]!.v[1] - looped[looped.length - 1]!.v[1],
  looped[0]!.v[2] - looped[looped.length - 1]!.v[2],
);
check("loop seam closes", seam < 1e-6 && looped.length === track.length + 5, `gap ${seam.toExponential(2)}, ${looped.length} keys`);

const compressed = M.compressTrack(M.resample(track, 48), 0.02);
check("compression drops keys", compressed.keys.length < 48 && compressed.keys.length >= 2, `${compressed.keys.length}/48 kept`);

const broken = track.filter((_, i) => i !== 6 && i !== 7);
const repaired = M.repairTrack(broken, 0.3);
check("repair reconstructs dropped frames", repaired.filled === 2, `${repaired.filled} filled, ${repaired.keys.length} keys`);

check("compare tracks", M.compareTracks(track, track).rms === 0 && M.compareTracks(track, M.sampleTrack(3, 24)).rms > 0, "identical = 0, different > 0");

const conf = M.confidenceScores(track);
check("confidence range", conf.length === 24 && conf.every((c) => c >= 0 && c <= 1), `mean ${(conf.reduce((n, c) => n + c, 0) / conf.length).toFixed(2)}`);

// ── face maths ─────────────────────────────────────────────────────────
check("viseme table", F.visemeForPhoneme("M") === "MBP" && F.visemeForPhoneme("SH") === "CH" && F.visemeForPhoneme("AA") === "AA", "M→MBP, SH→CH, AA→AA");
const timeline = F.visemeTimeline("You cannot keep doing this alone", 2.6);
check("viseme timeline ordered", timeline.length > 15 && timeline.every((v, i) => i === 0 || v.start >= timeline[i - 1]!.start), `${timeline.length} visemes`);

const blink = F.blinkCurve(9, 0.85);
check("blink curve", blink[0] === 0 && Math.max(...blink) === 0.85 && blink[blink.length - 1] === 0, `peak ${Math.max(...blink)}`);

const gaze = F.gazeAngles([0, 0], [10, 0], 30);
check("gaze clamps", gaze.yaw === 30 && gaze.clamped, `yaw ${gaze.yaw}`);

const mid = F.interpolateWeights({ jawOpen: 0, mouthSmile_L: 1 }, { jawOpen: 1, mouthSmile_L: 0 }, 0.25);
check("weight interpolation", mid.jawOpen === 0.25 && mid.mouthSmile_L === 0.75, JSON.stringify(mid));

const trans = F.expressionTransition(F.mapExpression("neutral"), F.mapExpression("angry"), 6);
check(
  "expression transition frames",
  trans.length === 7 && Object.keys(trans[6]!).length === Object.keys(F.mapExpression("angry")).length,
  `${trans.length} frames, last has ${Object.keys(trans[6]!).length} shapes`,
);

const sym = F.symmetryReport({ mouthSmile_L: 0.9, mouthSmile_R: 0.3 });
check("symmetry delta", Math.abs(sym.maxDelta - 0.6) < 1e-6, `maxDelta ${sym.maxDelta}`);
check("symmetrize", (() => { const w = F.symmetrizeWeights({ mouthSmile_L: 0.9, mouthSmile_R: 0.3 }); return w.mouthSmile_L === 0.6 && w.mouthSmile_R === 0.6; })(), "both sides 0.6");

const a = F.proceduralVariation(F.mapExpression("smile"), 42, 0.05);
const b = F.proceduralVariation(F.mapExpression("smile"), 42, 0.05);
const c = F.proceduralVariation(F.mapExpression("smile"), 43, 0.05);
check("procedural seeded", JSON.stringify(a) === JSON.stringify(b) && JSON.stringify(a) !== JSON.stringify(c), "same seed equal, different seed differs");

const norm = F.normalizeLandmarks([[-2, 0], [2, 0], [0, 2], [0, -2]]);
check("landmark normalisation", norm.scale === 2 && norm.points.every((p) => Math.abs(p[0]) <= 1 && Math.abs(p[1]) <= 1), `spread ${norm.scale}`);

const eased = F.curveSamples([{ t: 0, v: 0 }, { t: 1, v: 1 }], 11);
check("curve easing monotonic", eased[0] === 0 && eased[10] === 1 && eased.every((v, i) => i === 0 || v >= eased[i - 1]!), `mid ${eased[5]}`);

// ── director maths ─────────────────────────────────────────────────────
const SCRIPT = `INT. ROOFTOP - NIGHT
Ren stands at the edge. Kira runs through the door and shouts his name. Ren does not turn. Kira grabs his arm.
EXT. STREET - DAWN
The city is quiet. Ren walks with Kira. Kira laughs, and Ren finally smiles.
INT. ARCADE - DAY
Neon flickers over empty machines. Ren feeds a coin into the cabinet. Kira watches him play.`;
const scenes = D.sceneBreakdown(SCRIPT);
check("scene breakdown", scenes.length === 3 && scenes[0]!.location === "ROOFTOP", `${scenes.length} scenes, ${scenes.map((s) => s.id).join(",")}`);
check("slug direction parsed", scenes[0]!.timeOfDay === "NIGHT" && scenes[1]!.timeOfDay === "DAWN", `${scenes[0]!.timeOfDay}/${scenes[1]!.timeOfDay}`);

const report = D.continuityReport(scenes);
check("continuity score bounded", report.score >= 0 && report.score <= 100, `score ${report.score}, ${report.issues.length} issues`);

const pac = D.pacingReport([4, 6, 20, 3], 8);
check("pacing detects outliers", pac.slow.includes(2) && pac.fast.includes(3), `avg ${pac.average}, slow ${pac.slow}, fast ${pac.fast}`);

const aligned = D.alignDialogue(
  [{ start: 1, end: 2, text: "a" }, { start: 9, end: 10, text: "b" }],
  [{ id: "SC001", duration: 8 }, { id: "SC002", duration: 8 }],
);
check("dialogue alignment", aligned[0]!.sceneId === "SC001" && aligned[1]!.sceneId === "SC002", aligned.map((x) => x.sceneId).join(","));

const schedule = D.buildSchedule(
  [{ name: "Boards", hours: 6 }, { name: "Layout", hours: 5, dependsOn: ["Boards"] }, { name: "Key", hours: 12, dependsOn: ["Layout"] }],
  8,
);
const order = schedule.days.flatMap((d) => d.tasks);
check("schedule respects dependencies", order.indexOf("Boards") < order.indexOf("Layout") && order.indexOf("Layout") < order.indexOf("Key"), order.join(" → "));
check("schedule capacity", schedule.days.every((d) => d.hours <= 8 || d.tasks.length === 1), `${schedule.daysNeeded} days`);

const alloc = D.allocateDurations([1, 3, 6], 120);
check("durations sum to runtime", Math.abs(alloc.reduce((n, d) => n + d, 0) - 120) < 1e-6, alloc.join(", "));

const complexity = D.complexityScore(scenes[0]!);
check("complexity band", ["low", "medium", "high"].includes(complexity.band) && complexity.score <= 100, `${complexity.score} ${complexity.band}`);

const quality = D.sceneQuality(scenes[0]!);
check("scene quality bounded", quality.score >= 0 && quality.score <= 100, `${quality.score}/100, ${quality.notes.length} notes`);

const brief = D.parseBrief("Title: Neon Rain. A 12 episode sci-fi drama, 22 minute episodes. Must avoid graphic violence.");
check("brief parsing", brief.title === "Neon Rain" && brief.episodeCount === 12 && brief.runtimeMinutes === 22, JSON.stringify({ t: brief.title, e: brief.episodeCount, m: brief.runtimeMinutes }));

const estimate = D.estimateResources(64, 58, 3.5);
check("resource estimate", estimate.inbetweenFrames > 0 && estimate.reviewers === 2, `${estimate.animationHours}h, ${estimate.inbetweenFrames} frames`);

const plan = D.assemblyPlan(scenes);
check("assembly transitions", plan.length === 3 && plan[1]!.incoming === "cut" && plan[2]!.incoming === "cut", plan.map((p) => p.incoming).join(","));

const emotions = D.emotionProfile("The sky is full of stars and the city is quiet and beautiful");
check("emotion lexicon", emotions.length > 0 && emotions.some((e) => e.emotion === "wonder" || e.emotion === "calm"), emotions.map((e) => e.emotion).join(","));

const conflicts = D.conflictMap("She refuses to leave. He argues. Finally she agrees.");
check("conflict + resolution", conflicts.conflict.length >= 1 && conflicts.resolution.length >= 1, `${conflicts.conflict.length}/${conflicts.resolution.length}`);

// ── current-project wiring ─────────────────────────────────────────────
const layer = (prop: string, values: number[]) =>
  values.map((value, i) => ({ id: `${prop}${i}`, t: i * 0.5, prop, value, ease: "linear" }));
const stageLayer = (name: string) => ({
  id: `layer_${name}`,
  kind: "character",
  name,
  refId: "c1",
  x: 50,
  y: 60,
  rotation: 0,
  scale: 1,
  opacity: 100,
  blendMode: "normal",
  color: "#fff",
  text: "",
  paths: [],
  visible: true,
  locked: false,
  keyframes: [...layer("x", [40, 55, 70]), ...layer("y", [60, 40, 20]), ...layer("rotation", [0, 15, 30])],
});
const fixture = {
  meta: { id: "proj_fixture", name: "Neon Fixture", fps: 24 },
  script:
    "INT. ROOFTOP - NIGHT\nRen waits in the rain. Kira shouts his name. He does not turn.\nEXT. STREET - DAWN\nThe city is quiet. Ren walks home. Kira laughs.",
  scenes: [
    {
      id: "SC_A",
      name: "Rooftop",
      shots: [
        {
          id: "SH_A1",
          name: "Shot A1",
          description: "Ren waits in the rain",
          action: "Kira arrives",
          environment: "Rooftop - Night",
          duration: 10,
          characterIds: ["c1"],
          layers: [stageLayer("Ren walk")],
          // Real pose-to-pose face keys: these are what the curve-driven
          // facial tools (blink/cleanup/curves/retiming) must consume.
          charTracks: [
            {
              characterId: "c1",
              keyframes: [
                { frame: 0, bones: {}, face: { eyeL: 80, eyeR: 20, browL: 60, browR: 40, mouthOpen: 30, mouthWide: 50, jaw: 40 }, ease: "linear" },
                { frame: 12, bones: {}, face: { eyeL: 60, eyeR: 40, browL: 70, browR: 30, mouthOpen: 70, mouthWide: 60, jaw: 60 }, ease: "linear" },
                { frame: 24, bones: {}, face: { eyeL: 90, eyeR: 10, browL: 50, browR: 50, mouthOpen: 20, mouthWide: 40, jaw: 30 }, ease: "linear" },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "SC_B",
      name: "Street",
      shots: [
        {
          id: "SH_B1",
          name: "Shot B1",
          description: "The city is quiet",
          action: "Ren walks home",
          environment: "Street - Dawn",
          duration: 4,
          characterIds: ["c1", "c2"],
          layers: [],
        },
      ],
    },
  ],
  characters: [
    {
      id: "c1",
      name: "Ren",
      heightUnits: 180,
      rig: {
        bones: [{ id: "root", name: "Root" }, { id: "head", name: "Head" }],
        face: { eyeL: 90, eyeR: 10, browL: 70, browR: 30, mouthOpen: 80, mouthWide: 40, jaw: 60 },
        expressions: [
          { name: "Calm", face: { eyeL: 50, eyeR: 50, browL: 50, browR: 50, mouthOpen: 50, mouthWide: 50, jaw: 50 } },
          { name: "Angry", face: { eyeL: 36, eyeR: 36, browL: 16, browR: 16, mouthOpen: 58, mouthWide: 36, jaw: 66 } },
        ],
      },
    },
    { id: "c2", name: "Kira", heightUnits: 165, rig: { bones: [], face: { eyeL: 50, eyeR: 50, browL: 50, browR: 50, mouthOpen: 50, mouthWide: 50, jaw: 50 }, expressions: [] } },
  ],
  audioCues: [{ start: 1, duration: 2, transcript: "I have the city", characterId: "c1", kind: "dialogue" }],
};
const PROJECT_CTX = contextFromProject(fixture as unknown as Parameters<typeof contextFromProject>[0]);
check("project context loads", PROJECT_CTX.source === "project" && PROJECT_CTX.scenes.length === 2, `${PROJECT_CTX.scenes.length} scenes, ${PROJECT_CTX.projectName}`);
check("project clips built from layer keyframes", PROJECT_CTX.clips.length === 1 && PROJECT_CTX.clips[0]!.keys.length === 3, `${PROJECT_CTX.clips.length} clip(s), ${PROJECT_CTX.clips[0]?.keys.length} keys`);
check("project dialogue from audio cues", PROJECT_CTX.dialogue.length === 1 && PROJECT_CTX.dialogue[0]!.text === "I have the city", JSON.stringify(PROJECT_CTX.dialogue));
check("project faces from rig", PROJECT_CTX.faces.length === 2 && PROJECT_CTX.faces[0]!.bones.length === 2, `${PROJECT_CTX.faces.length} characters`);
check(
  "project face curves from charTracks",
  (PROJECT_CTX.faces[0]!.curves["eyeBlink_L"] ?? []).length === 3,
  `${(PROJECT_CTX.faces[0]!.curves["eyeBlink_L"] ?? []).length} blink key(s)`,
);

const pacing = runVz2("S1160", PROJECT_CTX)!;
check("director tool reads project durations", pacing.source === "project" && JSON.stringify((pacing.data as { durations: number[] }).durations) === "[10,4]", pacing.summary);
const clean = runVz2("S1207", PROJECT_CTX)!;
check("motion tool reads the project clip", clean.source === "project" && clean.summary.includes("Ren walk"), clean.summary);
const visemes = runVz2("S1259", PROJECT_CTX)!;
check("viseme tool reads project dialogue", visemes.source === "project" && visemes.summary.includes("dialogue"), visemes.summary);
const symRun = runVz2("S1293", PROJECT_CTX)!;
check("symmetry tool reads project face controls", symRun.source === "project" && (symRun.data as { report: { maxDelta: number } }).report.maxDelta > 0, `maxDelta ${(symRun.data as { report: { maxDelta: number } }).report.maxDelta}`);
const retarget = runVz2("S1205", PROJECT_CTX)!;
check("retarget uses project character heights", retarget.summary.includes("180") && retarget.summary.includes("165"), retarget.summary);

for (const id of ["S1251", "S1253", "S1255", "S1273"]) {
  const out = runVz2(id, PROJECT_CTX)!;
  check(`${id} honestly labels sample data`, out.source === "sample" && Boolean(out.note), out.source + " / " + (out.note ?? "no note"));
}

const noDialogue = contextFromProject({
  meta: { id: "p3", name: "No Dialogue", fps: 24 },
  scenes: [
    {
      id: "SC_X",
      name: "Alley",
      shots: [
        {
          id: "SH_X",
          name: "Shot X",
          description: "A cat crosses the alley in the rain",
          duration: 3,
          characterIds: [],
          layers: [],
        },
      ],
    },
  ],
  script: "",
} as unknown as Parameters<typeof contextFromProject>[0]);
const visemeNoDialogue = runVz2("S1259", noDialogue)!;
check(
  "visemes fall back to project scene text, not samples",
  visemeNoDialogue.source === "project" && visemeNoDialogue.summary.includes("scene text"),
  `${visemeNoDialogue.source} — ${visemeNoDialogue.summary}`,
);

const bare = contextFromProject({ meta: { id: "p2", name: "Empty", fps: 24 }, scenes: [], script: "" } as unknown as Parameters<typeof contextFromProject>[0]);
const fallback = runVz2("S1207", bare)!;
check("missing project clips fall back with a reason", fallback.source === "sample" && Boolean(fallback.note), fallback.note ?? "no note");

const badSource = [...DONE_IDS].filter((id) => {
  const out = runVz2(id, PROJECT_CTX);
  return !out || (out.source !== "project" && out.source !== "sample");
});
check("every runner declares a data source", badSource.length === 0, badSource.join(",") || `project/sample on all ${DONE_IDS.size}`);

/**
 * Regression guard: the fixture below has scenes, two layer clips, a character
 * pose track, dialogue, two saved expressions, rig bones and two characters.
 * Every runner that depends on those families MUST read them, otherwise the
 * project wiring has silently broken and the tool is quietly reporting sample
 * data again.
 *
 * The allowlist is exhaustive and deliberate: these four need data the studio
 * data model does not store (landmark stream, facial mesh, gaze targets), so
 * they may stay on sample. Any other sample result fails the suite.
 */
const SAMPLE_ONLY = new Set(["S1251", "S1253", "S1255", "S1273"]);
const unexpectedSample = [...DONE_IDS].filter(
  (id) => !SAMPLE_ONLY.has(id) && runVz2(id, PROJECT_CTX)!.source === "sample",
);
check(
  "no tool silently reports sample when project data exists",
  unexpectedSample.length === 0,
  unexpectedSample.length
    ? `unexpected sample: ${unexpectedSample
        .map((id) => `${id}(${VZ2_FEATURES.find((f) => f.id === id)?.easy ?? "?"})`)
        .join(", ")}`
    : `${DONE_IDS.size - SAMPLE_ONLY.size} tool(s) read scenes/clips/charTracks from the project`,
);

// The allowlist must stay honest: each exempted tool has to report sample AND
// explain the missing data, so the exemption can never hide a wired tool.
const dishonestExemption = [...SAMPLE_ONLY].filter((id) => {
  const out = runVz2(id, PROJECT_CTX)!;
  return out.source !== "sample" || !out.note;
});
check(
  "sample-only exemptions are explicit and explained",
  dishonestExemption.length === 0,
  dishonestExemption.join(",") || `${SAMPLE_ONLY.size} tool(s) need data the model does not store`,
);

// Each data family must individually prove it is consumed, so one family can
// regress without the aggregate check masking it behind the others.
const familyCases: Array<[string, string]> = [
  ["scenes", "S1158"],
  ["durations", "S1160"],
  ["dialogue", "S1161"],
  ["clips", "S1207"],
  ["charTracks", "S1272"],
  ["expressions", "S1287"],
  ["rig bones", "S1206"],
  ["characters", "S1293"],
];
for (const [family, id] of familyCases) {
  const out = runVz2(id, PROJECT_CTX)!;
  check(`${family} wiring (${id})`, out.source === "project", `${out.source} — ${out.summary.slice(0, 90)}`);
}

// ── Batch C: the director / motion / face rows commit or export ────────────
const COMMIT_IDS = [
  "S1154", "S1167", "S1183", "S1184", "S1188", "S1193",
  "S1212", "S1213", "S1226", "S1231", "S1233", "S1237", "S1242", "S1245", "S1247", "S1248", "S1249",
  "S1254", "S1256", "S1257", "S1258", "S1262", "S1270", "S1274", "S1281", "S1286", "S1290", "S1291",
  "S1297", "S1298", "S1299",
];
import type { AnimProject } from "../src/lib/animation-studio/types";
const projectCopy = () => JSON.parse(JSON.stringify(fixture)) as unknown as AnimProject;

let commitRows = 0;
let exportRows = 0;
for (const id of COMMIT_IDS) {
  const out = runVz2(id, PROJECT_CTX)!;
  check(
    `${id} offers a commit or an export`,
    Boolean(out.apply || out.file),
    out.apply?.label ?? out.file?.name ?? "none",
  );
  if (out.file) {
    exportRows++;
    check(
      `${id} exports a real file`,
      out.file.body.length > 20 && /\.[a-z]+$/.test(out.file.name),
      `${out.file.name} · ${out.file.body.length} chars`,
    );
  }
  if (out.apply) {
    commitRows++;
    const target = projectCopy();
    const before = JSON.stringify(target);
    const message = out.apply.run(target);
    const once = JSON.stringify(target);
    check(`${id} commit writes project data`, once !== before, message);
    out.apply.run(target);
    check(`${id} commit is absolute (a second run lands unchanged)`, JSON.stringify(target) === once, id);
  }
}
check("every Batch C row commits or exports", commitRows + exportRows >= COMMIT_IDS.length, `${commitRows} commit · ${exportRows} export`);
check("most Batch C rows mutate the project", commitRows >= 18, `${commitRows} commit row(s)`);

const scheduleFile = runVz2("S1188", PROJECT_CTX)!.file!;
check(
  "S1188 schedule file is a real CSV",
  scheduleFile.mime === "text/csv" && scheduleFile.body.startsWith("day,task,hours,day_total"),
  `${scheduleFile.name} · ${scheduleFile.body.split("\r\n").length} row(s)`,
);
const libraryFile = runVz2("S1213", PROJECT_CTX)!.file!;
check(
  "S1213 motion library file carries the clips",
  JSON.parse(libraryFile.body).format === "vz-motion-library/1",
  libraryFile.name,
);
const storyboardFile = runVz2("S1154", PROJECT_CTX)!.file!;
check(
  "S1154 storyboard file lists every scene",
  storyboardFile.body.startsWith("# Storyboard") && storyboardFile.body.includes("Location:"),
  `${storyboardFile.name} · ${storyboardFile.body.length} chars`,
);

// The commits must touch the data family each row names, not just any field.
const sceneCommit = projectCopy();
runVz2("S1154", PROJECT_CTX)!.apply!.run(sceneCommit);
check("S1154 adds scenes and shots to the project", sceneCommit.scenes.length > 2, `${sceneCommit.scenes.length} scenes`);
const transitionCommit = projectCopy();
runVz2("S1183", PROJECT_CTX)!.apply!.run(transitionCommit);
check(
  "S1183 writes shot transitions",
  JSON.stringify(transitionCommit).includes('"transition"'),
  "transition written",
);
const blockingCommit = projectCopy();
runVz2("S1193", PROJECT_CTX)!.apply!.run(blockingCommit);
check(
  "S1193 places characters on the stage",
  blockingCommit.scenes.some((scene) => scene.shots.some((shot) => shot.stage.items.length > 0)),
  "stage items written",
);
const motionCommit = projectCopy();
runVz2("S1212", PROJECT_CTX)!.apply!.run(motionCommit);
const motionLayer = motionCommit.scenes[0]!.shots[0]!.layers[0]!;
check(
  "S1212 records keys onto the clip layer",
  motionLayer.keyframes.filter((key) => key.prop === "x").length > 3,
  `${motionLayer.keyframes.length} key(s)`,
);
const faceCommit = projectCopy();
runVz2("S1258", PROJECT_CTX)!.apply!.run(faceCommit);
check(
  "S1258 writes lip-sync mouth cues",
  (faceCommit.characters[0]!.rig.mouthCues ?? []).length > 0,
  `${(faceCommit.characters[0]!.rig.mouthCues ?? []).length} cue(s)`,
);
const expressionCommit = projectCopy();
runVz2("S1262", PROJECT_CTX)!.apply!.run(expressionCommit);
check(
  "S1262 syncs expressions into the rig",
  expressionCommit.characters[0]!.rig.expressions.length >= 2,
  `${expressionCommit.characters[0]!.rig.expressions.length} expression(s)`,
);

// No commit may be offered when the project has no data for that family.
const bareCtx = contextFromProject({ meta: { id: "p_bare", name: "Bare", fps: 24 }, scenes: [], script: "" } as unknown as Parameters<typeof contextFromProject>[0]);
const sampleCommits = COMMIT_IDS.filter((id) => runVz2(id, bareCtx)?.apply);
check(
  "sample-data rows never offer a commit",
  sampleCommits.length === 0,
  sampleCommits.join(",") || "no commit offered on an empty project",
);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
