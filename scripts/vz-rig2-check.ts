/**
 * S264, S272, S281 — rig controller, curve-IK and widget harness.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-rig2-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzrig2.mjs && node /tmp/vzrig2.mjs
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

const { runAnyFeature, ALL_FEATURES } = await import("../src/lib/vz-all");
const { defaultRigState, defaultScene } = await import("../src/lib/animation-studio/types");
const { saveAnimProject } = await import("../src/lib/animation-studio/store");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

let seq = 0;
const freshProject = () => {
  seq += 1;
  const rig = defaultRigState();
  rig.bones = [
    { id: "b1", name: "root", parentId: null, x: 0, y: 0, rotation: 0, length: 30 },
    { id: "b2", name: "spine", parentId: "b1", x: 0, y: 0, rotation: 0, length: 26 },
    { id: "b3", name: "chest", parentId: "b2", x: 0, y: 0, rotation: 0, length: 24 },
    { id: "b4", name: "neck", parentId: "b3", x: 0, y: 0, rotation: 0, length: 14 },
    { id: "b5", name: "head", parentId: "b4", x: 0, y: 0, rotation: 0, length: 26 },
    { id: "b6", name: "hand.L", parentId: "b3", x: 20, y: 0, rotation: 80, length: 12 },
  ];
  const project = {
    meta: {
      id: `proj_rig2_${seq}`,
      name: `Rig 2 Fixture ${seq}`,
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
        rig,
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
  };
  saveAnimProject(project as never);
  return project;
};

const CASES: Array<[string, RegExp]> = [
  ["S264", /controller shapes .*shape vertices/],
  ["S272", /Curve IK solved .*max deviation/],
  ["S281", /rig widgets .*overlap clearance/],
];

for (const [id, pattern] of CASES) {
  const feature = ALL_FEATURES.find((row) => row.id === id);
  check(`${id} in catalogue`, Boolean(feature));
  check(`${id} marked ready`, feature?.status === "done", feature?.status ?? "missing");
  check(`${id} note is honest`, (feature?.note ?? "").length > 40, feature?.note ?? "");
  const project = freshProject();
  const out = await runAnyFeature(id, project as never);
  check(`${id} runs`, out.ok, out.message);
  check(`${id} measured output`, pattern.test(out.message), out.message);
  check(`${id} not a refusal`, !/planned|not stored|not available/i.test(out.message), out.message);
  const again = await runAnyFeature(id, freshProject() as never);
  check(`${id} deterministic`, again.message === out.message, again.message);
}

// S264 stores real controller shapes on the rig.
const controllerProject = freshProject();
const controllerRun = await runAnyFeature("S264", controllerProject as never);
controllerRun.apply?.(controllerProject as never);
const controllers = controllerProject.characters[0]?.rig.controllers ?? [];
check("S264 stores one controller per bone", controllers.length === 6, String(controllers.length));
check(
  "S264 controllers reference real bones",
  controllers.every((c) =>
    controllerProject.characters[0]?.rig.bones.some((b) => b.id === c.boneId),
  ),
);
check("S264 uses circle/box/diamond", new Set(controllers.map((c) => c.shape)).size === 3);
check(
  "S264 radius positive",
  controllers.every((c) => c.radius > 0),
);

// S272 reports a solved chain with a tight deviation.
const curveProject = freshProject();
const curveRun = await runAnyFeature("S272", curveProject as never);
const deviation = Number(/max deviation ([\d.]+)u/.exec(curveRun.message)?.[1] ?? NaN);
check("S272 deviation measured", Number.isFinite(deviation), curveRun.message);
check("S272 deviation small", deviation < 1, String(deviation));
check("S272 chain length reported", /solved 6 bones/.test(curveRun.message), curveRun.message);

// S281 stores a non-overlapping widget layout.
const widgetProject = freshProject();
const widgetRun = await runAnyFeature("S281", widgetProject as never);
widgetRun.apply?.(widgetProject as never);
const widgets = widgetProject.characters[0]?.rig.widgets ?? [];
check("S281 stores one widget per bone", widgets.length === 6, String(widgets.length));
check(
  "S281 widgets labelled",
  widgets.every((w) => w.label.length > 0),
);
check(
  "S281 widgets sized",
  widgets.every((w) => w.size >= 12),
);
const clearance = Number(/with ([\d.-]+)px overlap clearance/.exec(widgetRun.message)?.[1] ?? NaN);
check(
  "S281 clearance non-negative",
  Number.isFinite(clearance) && clearance >= 0,
  widgetRun.message,
);

console.log(`vz-rig2-check: ${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const failure of failures) console.log(`  FAIL ${failure}`);
  process.exit(1);
}
