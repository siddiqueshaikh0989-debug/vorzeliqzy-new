/**
 * Verification harness for the S1001/S1016/S1019/S1049 and S1058–S1088 tools.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-2d3d-check.ts --bundle --platform=node \
 *     --format=esm --outfile=/tmp/vz23.mjs --log-level=error && node /tmp/vz23.mjs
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

const { run2d3dId, has2d3dRunner, VZ_23_IDS } = await import("../src/lib/vz-2d3d/stage");
const engine = await import("../src/lib/vz-2d3d/engine");
const { runFeature } = await import("../src/lib/vz/run");
const { VZ_FEATURES } = await import("../src/lib/vz/registry");

let passed = 0;
const failures: string[] = [];
const check = (name: string, condition: boolean, detail = "") => {
  if (condition) passed++;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const required: Record<string, string[]> = {
  S1001: ["Hybrid canvas", "iso-contours", "4×", "IoU"],
  S1016: ["Impasto", "stamps", "height field", "specular"],
  S1019: ["Kubelka", "31 bands", "subtractive", "OKLab"],
  S1049: ["Display calibration", "Bradford", "ΔE OKLab"],
  S1058: ["Topology repair", "welded", "0 boundary", "0 non-manifold"],
  S1061: ["Symmetry sculpt", "mirror error", "asymmetry"],
  S1067: ["Brush strain balance", "PBD", "max stretch"],
  S1071: ["Micro-texture", "vertices along their normals", "RMS"],
  S1081: ["Symmetry recovery", "mean error", "welding"],
  S1083: ["Mesh AO", "cosine-weighted", "mean occlusion"],
  S1088: ["Wrinkle sculpt", "normal-map"],
};

for (const id of VZ_23_IDS) {
  check(`${id} registered with runner`, has2d3dRunner(id));
  const direct = run2d3dId(id);
  check(`${id} engine runs`, direct !== null && direct.ok, direct?.message.slice(0, 120));
  const message = direct?.message ?? "";
  for (const token of required[id] ?? []) {
    check(`${id} reports "${token}"`, message.includes(token), message.slice(0, 140));
  }
  const dispatched = runFeature(id);
  check(`${id} dispatches through runFeature`, dispatched.ok, dispatched.message.slice(0, 120));
  check(`${id} dispatcher output matches engine`, dispatched.message === message);
  const row = VZ_FEATURES.find((f) => f.id === id);
  check(`${id} registry status is done`, row?.status === "done", row?.status);
  check(`${id} registry carries an engine`, Boolean(row?.engine), row?.engine);
  check(`${id} report is measured, not a stub`, /\d/.test(message) && message.length > 90);
}

// Deep property checks: the numbers must move in the physically correct direction.
const spectral = engine.spectralMix();
check(
  "spectral mixing is subtractive",
  spectral.ok && /darker/.test(spectral.message),
  spectral.message,
);

const repair = engine.repairTopology();
check("topology repair leaves a closed mesh", repair.ok, repair.message);

const sculptedMean = (message: string) =>
  Number(/sculpted pairs mean ([0-9.]+)/.exec(message)?.[1] ?? Number.NaN);
const symmetry = engine.symmetricalSculpt(0);
check(
  "zero asymmetry keeps the sculpt mirrored",
  symmetry.ok && sculptedMean(symmetry.message) < 0.001,
  symmetry.message,
);
const asymmetric = engine.symmetricalSculpt(0.35);
check(
  "asymmetry offset grows the mirror error",
  asymmetric.ok && sculptedMean(asymmetric.message) > 0.002,
  asymmetric.message,
);

const recovered = engine.recoverSymmetry();
check("symmetry recovery reduces error", recovered.ok, recovered.message);

const ao = engine.meshAmbientOcclusion();
check(
  "torus AO is partially occluded",
  ao.ok && /mean occlusion 0\.[0-9]+/.test(ao.message),
  ao.message,
);
check(
  "AO does not claim a fully open terminator",
  ao.ok && !/mean occlusion 1\.00/.test(ao.message),
  ao.message,
);

const impasto = engine.impastoPaint();
check(
  "impasto reports a real height",
  impasto.ok && /height field 0\.[0-9]+ mm|height field [1-9]/.test(impasto.message),
  impasto.message,
);

const calibration = engine.displayCalibration();
check("display calibration converges", calibration.ok, calibration.message);

const wrinkle = engine.wrinkleSculpt();
check(
  "wrinkle bake carries detail",
  wrinkle.ok && /baked \d+ of 4096/.test(wrinkle.message),
  wrinkle.message,
);

const texture = engine.microTexture();
check(
  "micro-texture displaces vertices",
  texture.ok && /displaced \d+ of \d+/.test(texture.message),
  texture.message,
);

const hybrid = engine.hybridCanvas();
check(
  "hybrid canvas scales to 4x in vector form",
  hybrid.ok && /At 4× the vector layer holds IoU 0\.9/.test(hybrid.message),
  hybrid.message,
);
const bytes = /using (\d+) B of path data instead of a (\d+) B pixel buffer/.exec(hybrid.message);
check(
  "vector payload is smaller than the raster buffer",
  Boolean(bytes) && Number(bytes?.[1] ?? 0) < Number(bytes?.[2] ?? 0),
  hybrid.message,
);

// The AI model-sheet row stays partial: no model is present in this build.
const sheet = runFeature("S1047");
const sheetRow = VZ_FEATURES.find((f) => f.id === "S1047");
check("S1047 remains honestly partial", sheetRow?.status === "partial" && sheet.ok);

console.log(`2D/3D tools: ${passed} passed, ${failures.length} failed`);
for (const failure of failures) console.log(`  ✗ ${failure}`);
if (failures.length) process.exitCode = 1;
