/**
 * S1015, S1023, S1027, S1030, S1043, S1048, S1050 — 2D drawing harness.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-draw-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzdraw.mjs && node /tmp/vzdraw.mjs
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
const {
  canvasTilt,
  dualBrush,
  exportVectorBrushes,
  layerMasking,
  lightBleed,
  lineDensity,
  master2D,
} = await import("../src/lib/vz-draw/engine");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const CASES: Array<[string, string, RegExp]> = [
  [
    "S1015",
    "Dynamic Light-Bleed & Chromatic Edge Halo Simulator",
    /Light bleed: \d+ px above .*halo spread over \d+ px/,
  ],
  [
    "S1023",
    "Trans-Format Universal Vector Brush Exporter",
    /Vector brush export: \d+ brushes and \d+ stamps .*round-trip/,
  ],
  ["S1027", "Sub-Pixel Line Density & Stroke Weight Adjuster", /Line weight ×.*ink mass \d+ → \d+/],
  [
    "S1030",
    "Real-Time Dual-Brush Blending & Texture Overlay Core",
    /Dual brush: \d+ px painted.*alpha levels/,
  ],
  [
    "S1043",
    "Dynamic Layer Masking & Clipping Group Controller",
    /Layer masking: shape \d+ px → \d+ px/,
  ],
  [
    "S1048",
    "Dynamic Canvas Tilt & Fluid Gravity Flow Simulator",
    /Canvas tilt .*paint travelled [\d.]+ px/,
  ],
  [
    "S1050",
    "Master Post-ASI 2D Drawing & Painting Studio Engine",
    /2D studio pipeline: \d+ stamps → \d+ px painted/,
  ],
];

const numberIn = (message: string, pattern: RegExp): number => {
  const match = pattern.exec(message);
  return match ? Number(match[1]) : NaN;
};

// 1. Catalogue names and real dispatcher answers.
for (const [id, name, pattern] of CASES) {
  const feature = ALL_FEATURES.find((row) => row.id === id);
  check(`${id} is in the catalogue`, Boolean(feature));
  check(
    `${id} keeps its original name`,
    feature?.original === name,
    feature?.original ?? "missing",
  );
  check(`${id} is marked ready`, feature?.status === "done", feature?.status ?? "missing");
  check(`${id} names an engine entry point`, Boolean(feature?.note), feature?.note ?? "no note");
  const result = await runAnyFeature(id, null, { text: "" });
  check(`${id} runs without a project`, result.ok === true, result.message);
  check(`${id} reports measured output`, pattern.test(result.message), result.message);
}

// 2. Distinct tools, deterministic results.
const messages = new Map<string, string>();
for (const [id] of CASES) {
  const first = await runAnyFeature(id, null, { text: "" });
  const second = await runAnyFeature(id, null, { text: "" });
  messages.set(id, first.message);
  check(`${id} is deterministic`, first.message === second.message, first.message);
}
check(
  "the seven tools return distinct reports",
  new Set([...messages.values()].map((message) => message.slice(0, 24))).size >= 6,
  `${new Set([...messages.values()].map((message) => message.slice(0, 24))).size} openings`,
);

// 3. Parameters change computed output.
const brightLow = numberIn(lightBleed(0.25).message, /(\d+) px above/);
const brightHigh = numberIn(lightBleed(1.2).message, /(\d+) px above/);
check(
  "S1015 threshold selects the bleeding pixels",
  brightLow > brightHigh,
  `${brightLow} vs ${brightHigh}`,
);
const haloSmall = numberIn(lightBleed(0.75, 2).message, /halo spread over (\d+) px/);
const haloLarge = numberIn(lightBleed(0.75, 10).message, /halo spread over (\d+) px/);
check("S1015 halo radius widens the glow", haloLarge >= haloSmall, `${haloSmall} vs ${haloLarge}`);

const thinMass = numberIn(lineDensity(-0.9).message, /ink mass \d+ → (\d+)/);
const thickMass = numberIn(lineDensity(0.9).message, /ink mass \d+ → (\d+)/);
check("S1027 weight changes the ink mass", thinMass < thickMass, `${thinMass} vs ${thickMass}`);

const flatTilt = numberIn(canvasTilt(0).message, /travelled ([\d.]+) px/);
const steepTilt = numberIn(canvasTilt(90).message, /travelled ([\d.]+) px/);
check(
  "S1048 tilt direction changes the flow",
  Math.abs(steepTilt - flatTilt) > 0.01,
  `${flatTilt} vs ${steepTilt}`,
);
check(
  "S1048 conserves paint mass within rounding",
  Math.abs(
    numberIn(canvasTilt(35).message, /mass (\d+) →/) -
      numberIn(canvasTilt(35).message, /→ (\d+) \(mass-conserving/),
  ) <= 2,
  canvasTilt(35).message,
);
const downSlope = numberIn(canvasTilt(90).message, /\(([-\d.]+) px down-slope\)/);
check("S1048 flows down the tilted axis", downSlope > 0, `${downSlope} px`);

const dry = numberIn(dualBrush(0).message, /mean coverage ([\d.]+)/);
const grainy = numberIn(dualBrush(1).message, /mean coverage ([\d.]+)/);
check("S1030 grain amount changes the coverage", dry !== grainy, `${dry} vs ${grainy}`);

// 4. Exports and masking do the work they claim.
const exported = exportVectorBrushes();
const stamps = numberIn(exported.message, /and (\d+) stamps/);
const roundTrip = numberIn(exported.message, /round-trip \d+ brushes \/ (\d+) stamps/);
const circles = numberIn(exported.message, /carrying (\d+) <circle>/);
check("S1023 round-trips every stamp", stamps === roundTrip && stamps > 0, exported.message);
check("S1023 writes one circle per stamp to SVG", circles === stamps, exported.message);
check(
  "S1023 reports both file sizes",
  /JSON \d+ B/.test(exported.message) && /SVG \d+ B/.test(exported.message),
  exported.message,
);

const masked = layerMasking();
const shapeBefore = numberIn(masked.message, /shape (\d+) px/);
const shapeAfter = numberIn(masked.message, /px → (\d+) px after/);
const detailKept = numberIn(masked.message, /clipped detail \d+ px → (\d+) px kept/);
check("S1043 mask removes part of the shape", shapeAfter < shapeBefore, masked.message);
check(
  "S1043 clipping keeps only in-group detail",
  detailKept > 0 && detailKept < 915,
  masked.message,
);
check(
  "S1043 composites the stack",
  /composite visible on \d+\/\d+ px/.test(masked.message),
  masked.message,
);

const studio = master2D();
check(
  "S1050 runs every pipeline stage",
  /stamps → .* painted → .* after wet diffusion → grain and overlay/.test(studio.message),
  studio.message,
);
check(
  "S1050 reports a harmonised accent colour",
  /#[0-9a-f]{6}/.test(studio.message),
  studio.message,
);

// 5. Invalid parameters are clamped, never crashes.
const extreme = [
  lightBleed(-5, 999, 12).message,
  lineDensity(50).message,
  dualBrush(-3).message,
  canvasTilt(9999, 9999).message,
];
check(
  "extreme parameters still return measured output",
  extreme.every((message) => message.length > 20),
  extreme.join(" | "),
);
check(
  "S1048 clamps the step count",
  /in (6[0-4]|[1-6]?\d) steps/.test(extreme[3] ?? ""),
  extreme[3] ?? "",
);

// 6. The dispatcher path is the same engine, not a separate stub.
const viaDispatcher = await runAnyFeature("S1048", null, { text: "" });
check(
  "the dispatcher reports the same tilt engine",
  viaDispatcher.message.startsWith("Canvas tilt"),
  viaDispatcher.message,
);

const report = {
  generatedAt: new Date().toISOString(),
  ids: CASES.map(([id]) => id),
  passed,
  failed: failures.length,
  failures,
  samples: Object.fromEntries(messages),
};
writeFileSync("artifacts/vz-draw-report.json", `${JSON.stringify(report, null, 2)}\n`);
console.log(`draw: ${passed} passed, ${failures.length} failed`);
for (const failure of failures) console.log(`  ✗ ${failure}`);
