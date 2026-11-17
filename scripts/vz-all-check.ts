/**
 * Verifies the whole S001–S1700 catalogue.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-all-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzall.mjs && node /tmp/vzall.mjs
 *
 * It checks catalogue integrity (contiguity, categories, three names), wiring
 * (every implemented id has a dispatcher, naming ids have none) and then runs
 * every id through the real dispatcher, recording what each returned. It does
 * not treat "returned a message" as "feature is complete": status comes from
 * the per-batch catalogues and is reported as-is.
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
  setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms) as unknown as number,
  clearTimeout: (id: number) => clearTimeout(id as unknown as NodeJS.Timeout),
};
(globalThis as unknown as { window: unknown }).window = win;
(globalThis as unknown as { localStorage: unknown }).localStorage = win.localStorage;

const {
  ALL_CATEGORIES,
  ALL_FEATURES,
  STATUS_LABEL,
  allStatusCounts,
  categoryCounts,
  runAnyFeature,
} = await import("../src/lib/vz-all");
const { hasVz2Runner } = await import("../src/lib/vz-batch2/run");
const { hasVz3Runner } = await import("../src/lib/vz-batch3/run");
const { hasVz4Handler } = await import("../src/lib/vz-batch4/run");
const { hasVz5Handler } = await import("../src/lib/vz-batch5/run");
const { hasStage2 } = await import("../src/lib/vz-stage2/run");
const { hasRenderHandler } = await import("../src/lib/vz-render/stage");
const { hasSim2Runner } = await import("../src/lib/vz-sim2/stage");
const { hasTimelineFeature } = await import("../src/lib/vz-stage3/timeline");
const { defaultScene, defaultShot, defaultRigState } =
  await import("../src/lib/animation-studio/types");
const { saveAnimProject } = await import("../src/lib/animation-studio/store");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

/* ── catalogue integrity ─────────────────────────────────────────────── */

check("1700 features", ALL_FEATURES.length === 1700, String(ALL_FEATURES.length));
const ids = ALL_FEATURES.map((feature) => feature.id);
check(
  "ids unique",
  new Set(ids).size === ids.length,
  `${ids.length - new Set(ids).size} duplicate(s)`,
);
const expectedIds = Array.from({ length: 1700 }, (_, i) =>
  i + 1 <= 1000 ? `S${String(i + 1).padStart(3, "0")}` : `S${i + 1}`,
);
const missing = expectedIds.filter((id) => !ids.includes(id));
const extra = ids.filter((id) => !expectedIds.includes(id));
check("ids cover S0001–S1700 with no gaps", missing.length === 0, missing.slice(0, 12).join(","));
check("ids have no extras", extra.length === 0, extra.slice(0, 12).join(","));
const badNames = ALL_FEATURES.filter(
  (feature) =>
    feature.original.trim().length < 3 ||
    feature.professional.trim().length < 3 ||
    feature.easy.trim().length < 2,
);
check(
  "every feature has three names",
  badNames.length === 0,
  badNames
    .slice(0, 6)
    .map((feature) => feature.id)
    .join(","),
);

const categoryIds = new Set(ALL_CATEGORIES.map((entry) => entry.id));
check(
  "every feature has a known category",
  ALL_FEATURES.every((feature) => categoryIds.has(feature.category)),
);
const categorySum = ALL_CATEGORIES.reduce(
  (sum, entry) => sum + ALL_FEATURES.filter((feature) => feature.category === entry.id).length,
  0,
);
check("categories partition all 1700", categorySum === 1700, String(categorySum));
check("24 categories", ALL_CATEGORIES.length === 24, String(ALL_CATEGORIES.length));
const bounds = (range: string): [number, number] => {
  const match = /S(\d+)–S(\d+)/.exec(range);
  return match ? [Number(match[1]), Number(match[2])] : [0, 0];
};
check(
  "category ranges are contiguous",
  ALL_CATEGORIES.every((entry, index) => {
    if (index === 0) return bounds(entry.range)[0] === 1;
    const previous = ALL_CATEGORIES[index - 1]!;
    return bounds(entry.range)[0] === bounds(previous.range)[1] + 1;
  }),
  ALL_CATEGORIES.map((entry) => entry.range).join(" "),
);
check(
  "category ranges end at 1700",
  bounds(ALL_CATEGORIES[ALL_CATEGORIES.length - 1]!.range)[1] === 1700,
);

/* ── wiring ──────────────────────────────────────────────────────────── */

const naming = ALL_FEATURES.filter((feature) => feature.status === "naming");
check("all 1,000 original ids are implemented", naming.length === 0, String(naming.length));
check(
  "every naming row is outside the implemented ranges",
  naming.every((feature) => feature.number > 1000),
  naming.find((feature) => feature.number < 876)?.id ?? "none",
);

const implemented = ALL_FEATURES.filter((feature) => feature.status === "done");
const noDispatcher = implemented.filter((feature) => {
  const n = feature.number;
  if (n <= 1150)
    return n >= 251 && n <= 750
      ? !(hasStage2(feature.id) || hasTimelineFeature(feature.id) || hasRenderHandler(feature.id) || hasSim2Runner(feature.id))
      : false; // runFeature covers the other ranges; proved by execution below
  if (n <= 1300) return !hasVz2Runner(feature.id);
  if (n <= 1450) return !hasVz3Runner(feature.id);
  if (n <= 1600) return !hasVz4Handler(feature.id);
  return !hasVz5Handler(feature.id);
});
check(
  "every done id has a dispatcher",
  noDispatcher.length === 0,
  noDispatcher
    .slice(0, 10)
    .map((feature) => feature.id)
    .join(","),
);

/* ── real project fixture ────────────────────────────────────────────── */

const scene = defaultScene("Roof");
scene.shots = [defaultShot("Shot 1", 2), defaultShot("Shot 2", 3)];
scene.shots[0]!.characterIds = ["char_1"];
scene.shots[0]!.environment = "asset_sky";
const project = {
  meta: {
    id: "proj_all",
    name: "All Features Fixture",
    createdAt: 1,
    updatedAt: 2,
    fps: 24,
    aspect: "16:9",
    favorite: false,
    archived: false,
    thumbnail: null,
  },
  scenes: [scene],
  characters: [
    {
      id: "char_1",
      name: "Ren",
      views: {},
      heightUnits: 170,
      measurements: [],
      palette: ["#ff0000"],
      tags: [],
      notes: "",
      thumbnail: null,
      rig: defaultRigState(),
    },
  ],
  poses: [],
  templates: [],
  assets: [
    {
      id: "asset_sky",
      kind: "background",
      name: "sky.png",
      data: "data:image/png;base64,iVBORw0KGgo=",
      tags: [],
      createdAt: 1,
    },
    {
      id: "asset_wav",
      kind: "audio",
      name: "tone.wav",
      data: "data:audio/wav;base64,AAAA",
      tags: [],
      createdAt: 2,
    },
  ],
  audioCues: [
    {
      id: "cue_1",
      kind: "dialogue",
      name: "Line",
      start: 0,
      duration: 2,
      assetId: "asset_wav",
      characterId: "char_1",
      transcript: "Hello",
      mouthTrack: [],
      volume: 1,
    },
  ],
  script: "Ren looks up at the roof.",
  jobs: { storyboards: [], turnarounds: [], palettes: [], vectorizer: [], lipsync: [] },
  aiConfigured: false,
  productionNotes: [],
  renderQueue: [],
} as unknown as Parameters<typeof runAnyFeature>[1] & object;

saveAnimProject(project as never);

/* ── run every id ────────────────────────────────────────────────────── */

type RunRow = { id: string; ok: boolean; message: string; category: string; status: string };
const rows: RunRow[] = [];
for (const feature of ALL_FEATURES) {
  const outcome = await runAnyFeature(feature.id, project as never);
  rows.push({
    id: feature.id,
    ok: outcome.ok,
    message: outcome.message,
    category: feature.category,
    status: feature.status,
  });
}

check(
  "every id returns a message (no silent failures)",
  rows.every((row) => row.message.trim().length > 4),
  `${rows.filter((row) => row.message.trim().length <= 4).length} empty`,
);
check(
  "no id throws",
  rows.every((row) => !row.message.includes(" threw: ")),
  rows
    .filter((row) => row.message.includes(" threw: "))
    .slice(0, 6)
    .map((row) => `${row.id}: ${row.message}`)
    .join(" | "),
);

const namingRows = rows.filter((row) => row.status === "naming");
check(
  "naming rows refuse honestly",
  namingRows.every((row) => !row.ok && row.message.includes("naming")),
  namingRows.find((row) => row.ok)?.id ?? "ok",
);

const blockedRows = rows.filter((row) => row.status === "blocked");
check(
  "blocked rows refuse honestly",
  blockedRows.every((row) => !row.ok && row.message.includes("blocked")),
  blockedRows.find((row) => row.ok)?.id ?? "ok",
);

const partialRows = rows.filter((row) => row.status === "partial");
check(
  "every partial id answers through a dispatcher",
  partialRows.every((row) => !/No engine wired|No handler answers/i.test(row.message)),
  partialRows
    .filter((row) => /No engine wired|No handler answers/i.test(row.message))
    .slice(0, 8)
    .map((row) => row.id)
    .join(","),
);

const animRows = rows.filter((row) => {
  const n = Number(row.id.slice(1));
  return n >= 26 && n <= 250;
});
check(
  "S026–S250 answer through the rig/timeline/camera/simulation dispatcher",
  animRows.length === 225 && animRows.every((row) => row.ok),
  `${animRows.filter((row) => row.ok).length}/${animRows.length}`,
);

const shadeRows = rows.filter((row) => {
  const n = Number(row.id.slice(1));
  return n >= 801 && n <= 825;
});
check(
  "S801–S825 answer through the shading dispatcher",
  shadeRows.length === 25 && shadeRows.every((row) => row.ok),
  `${shadeRows.filter((row) => row.ok).length}/${shadeRows.length}`,
);

const doneRows = rows.filter((row) => row.status === "done");
check(
  "every done id returns ok",
  doneRows.every((row) => row.ok),
  doneRows
    .filter((row) => !row.ok)
    .slice(0, 8)
    .map((row) => `${row.id}: ${row.message}`)
    .join(" | "),
);

/* ── per-category table ──────────────────────────────────────────────── */

console.log(
  "\ncategory                              range        rows  ready partial service blocked planned naming  ran-ok",
);
for (const entry of ALL_CATEGORIES) {
  const counts = categoryCounts(entry.id);
  const categoryRows = ALL_FEATURES.filter((feature) => feature.category === entry.id);
  const ranOk = categoryRows.filter(
    (feature) => rows.find((row) => row.id === feature.id)?.ok,
  ).length;
  const pad = (value: string | number, width: number) => String(value).padEnd(width);
  console.log(
    `${pad(entry.label, 36)} ${pad(entry.range, 12)} ${pad(categoryRows.length, 5)} ${pad(counts.done, 6)} ${pad(counts.partial, 7)} ${pad(counts.config, 7)} ${pad(counts.blocked, 7)} ${pad(counts.planned, 7)} ${pad(counts.naming, 6)}  ${ranOk}`,
  );
}

const totals = allStatusCounts(ALL_FEATURES);
const ranOk = rows.filter((row) => row.ok).length;
console.log(
  `\ntotals: ${ALL_FEATURES.length} features · ${ranOk} ran successfully through a real dispatcher`,
);
console.log(
  `status: ${Object.entries(totals)
    .map(([key, value]) => `${key} ${value}`)
    .join(" · ")}`,
);
console.log(`passed ${passed}, failed ${failures.length}`);
if (failures.length) {
  console.log("\nfailures:");
  for (const failure of failures) console.log(` - ${failure}`);
  process.exitCode = 1;
}

/* ── machine-readable report ─────────────────────────────────────────── */

const { mkdirSync, writeFileSync } = await import("node:fs");
mkdirSync("artifacts", { recursive: true });
writeFileSync(
  "artifacts/vz-all-1700-report.json",
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      totals,
      ranSuccessfully: ranOk,
      categories: ALL_CATEGORIES.map((entry) => ({
        id: entry.id,
        label: entry.label,
        range: entry.range,
        verified: entry.verified,
        counts: categoryCounts(entry.id),
        rows: ALL_FEATURES.filter((feature) => feature.category === entry.id).length,
        ranOk: ALL_FEATURES.filter((feature) => feature.category === entry.id).filter(
          (feature) => rows.find((row) => row.id === feature.id)?.ok,
        ).length,
      })),
      failures,
      notImplemented: naming.length,
      sampleResults: rows
        .filter((row) => row.ok)
        .slice(0, 12)
        .map((row) => ({ id: row.id, message: row.message })),
    },
    null,
    2,
  ),
);
console.log("\nreport: artifacts/vz-all-1700-report.json");
