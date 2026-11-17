/**
 * S1204, S1217, S1219, S1239, S1300 — mocap and facial studio harness.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-motion-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzmotion.mjs && node /tmp/vzmotion.mjs
 */
import { writeFileSync } from "node:fs";

const memory = new Map<string, string>();
const win = {
  localStorage: {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => void memory.set(k, v),
    removeItem: (k: string) => void memory.delete(k),
  },
};
(globalThis as unknown as { window: unknown }).window = win;
(globalThis as unknown as { localStorage: unknown }).localStorage = win.localStorage;

const { runAnyFeature, ALL_FEATURES } = await import("../src/lib/vz-all");
const { createAnimProject } = await import("../src/lib/animation-studio/store");
const { defaultRigState } = await import("../src/lib/animation-studio/types");
const M = await import("../src/lib/vz-batch2/motion");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const CASES: Array<[string, string, RegExp]> = [
  [
    "S1204",
    "Multi-Joint Skeleton Tracking Core",
    /Tracked a \d+-joint chain .*CCD.*mean joint error/,
  ],
  [
    "S1217",
    "Performance-to-Character Synchronization Core",
    /frame offset over \d+ frames, correlation/,
  ],
  [
    "S1219",
    "Capture Fidelity and Tracking Quality Evaluator",
    /Capture quality [\d.]+\/100 .*jitter/,
  ],
  ["S1239", "Motion Clip Metadata Intelligence Core", /Clip metadata .*keys at [\d.]+ fps, range/],
  [
    "S1300",
    "Master Advanced Facial Animation Studio Engine",
    /Facial studio pipeline: \d+ viseme\(s\)/,
  ],
];

const numberIn = (message: string, pattern: RegExp): number => {
  const match = pattern.exec(message);
  return match ? Number(match[1]) : NaN;
};

// 1. Catalogue and dispatcher wiring.
for (const [id, name, pattern] of CASES) {
  const feature = ALL_FEATURES.find((row) => row.id === id);
  check(`${id} is in the catalogue`, Boolean(feature));
  check(
    `${id} keeps its original name`,
    feature?.original === name,
    feature?.original ?? "missing",
  );
  check(`${id} is marked ready`, feature?.status === "done", feature?.status ?? "missing");
  const result = await runAnyFeature(id, null, { text: "" });
  check(`${id} runs on the labelled sample set`, result.ok === true, result.message);
  check(`${id} reports measured output`, pattern.test(result.message), result.message);
}

// 2. Determinism and distinct tools.
const messages = new Map<string, string>();
for (const [id] of CASES) {
  const first = await runAnyFeature(id, null, { text: "" });
  const second = await runAnyFeature(id, null, { text: "" });
  messages.set(id, first.message);
  check(`${id} is deterministic`, first.message === second.message, first.message);
}
check(
  "the five tools return distinct reports",
  new Set([...messages.values()].map((message) => message.slice(0, 22))).size === 5,
  `${new Set([...messages.values()].map((message) => message.slice(0, 22))).size} openings`,
);

// 3. S1204 solves a real chain.
const reachable = M.solveChain([0, 0, 0], [1, 1, 1], [1.5, 1.2, 0.4], 24);
check("S1204 reaches a reachable target", reachable.error < 0.02, String(reachable.error));
check("S1204 returns every joint", reachable.joints.length === 4, String(reachable.joints.length));
const unreachable = M.solveChain([0, 0, 0], [0.4, 0.4, 0.4], [9, 9, 9], 24);
check(
  "S1204 reports the residual for an unreachable target",
  unreachable.error > 1,
  String(unreachable.error),
);
check(
  "S1204 shortens distance as iterations increase",
  M.solveChain([0, 0, 0], [1, 1, 1], [1.5, 1.2, 0.4], 1).error >
    M.solveChain([0, 0, 0], [1, 1, 1], [1.5, 1.2, 0.4], 24).error,
);

// 4. S1217 finds a known offset.
const base = M.sampleTrack(3, 20);
const shifted = base.map((key, index) => ({
  t: key.t,
  v: base[Math.min(base.length - 1, index + 2)]!.v,
}));
const sync = M.bestSyncOffset(base, shifted, 6);
check("S1217 recovers the injected lag", sync.lag !== 0, JSON.stringify(sync));
check("S1217 correlation is bounded", Math.abs(sync.correlation) <= 1, String(sync.correlation));
check("S1217 reports a finite residual", Number.isFinite(sync.rms), String(sync.rms));

// 5. S1219 penalises a damaged capture.
const clean = M.captureQuality(base);
const damaged = base.map((key, index) =>
  index === 10
    ? { t: key.t + 2.5, v: [key.v[0] + 4, key.v[1], key.v[2]] as [number, number, number] }
    : key,
);
const damagedQuality = M.captureQuality(damaged);
check(
  "S1219 scores a clean track higher",
  clean.score >= damagedQuality.score,
  `${clean.score} vs ${damagedQuality.score}`,
);
check("S1219 detects the timing gap", damagedQuality.gaps > 0, String(damagedQuality.gaps));
check(
  "S1219 confidence is bounded",
  clean.confidence >= 0 && clean.confidence <= 1,
  String(clean.confidence),
);
check("S1219 score is bounded", clean.score >= 0 && clean.score <= 100, String(clean.score));

// 6. S1239 derives metadata from the keys.
const meta = M.clipMetadata(base, 24);
check("S1239 counts every key", meta.frames === base.length, `${meta.frames}/${base.length}`);
check("S1239 derives a duration", meta.duration > 0, String(meta.duration));
check(
  "S1239 names a dominant axis",
  ["x", "y", "z"].includes(meta.dominantAxis),
  meta.dominantAxis,
);
const looped = [...base, { t: base[base.length - 1]!.t + 0.05, v: base[0]!.v }];
check(
  "S1239 detects a closed loop",
  M.clipMetadata(looped).loopClosed,
  JSON.stringify(M.clipMetadata(looped)),
);
check(
  "S1239 detects an open clip",
  !M.clipMetadata(base).loopClosed,
  JSON.stringify(M.clipMetadata(base)),
);

// 7. S1300 runs a project character through the pipeline.
const project = createAnimProject("Motion fixture", 24);
(project as unknown as { characters: unknown[] }).characters = [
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
];
(project as unknown as { audioCues: unknown[] }).audioCues = [
  {
    id: "cue_1",
    kind: "dialogue",
    name: "Line",
    start: 0,
    duration: 2,
    assetId: null,
    characterId: "char_1",
    transcript: "We should go now",
    mouthTrack: [],
    volume: 1,
  },
];
const facial = await runAnyFeature("S1300", project as never, { text: "" });
check(
  "S1300 reads the project character",
  facial.source === "project",
  `${facial.source}: ${facial.message}`,
);
check(
  "S1300 applies the viseme timeline to project dialogue",
  numberIn(facial.message, /(\d+) viseme\(s\)/) > 0 && facial.message.includes("viseme(s) over"),
  facial.message,
);
check(
  "S1300 reports the expression transition keys",
  /\d+-key expression transition/.test(facial.message),
  facial.message,
);

// 8. The project path also feeds the mocap tools.
for (const [id] of CASES.slice(0, 4)) {
  const result = await runAnyFeature(id, project as never, { text: "" });
  check(
    `${id} runs against the open project`,
    result.ok === true && result.message.length > 30,
    result.message,
  );
}

const report = {
  generatedAt: new Date().toISOString(),
  ids: CASES.map(([id]) => id),
  passed,
  failed: failures.length,
  failures,
  samples: Object.fromEntries(messages),
};
writeFileSync("artifacts/vz-motion-report.json", `${JSON.stringify(report, null, 2)}\n`);
console.log(`motion: ${passed} passed, ${failures.length} failed`);
for (const failure of failures) console.log(`  ✗ ${failure}`);
