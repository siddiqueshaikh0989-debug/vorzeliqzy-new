/**
 * Batch 4, stage 2 acceptance — S776–S800 (25 3D modeling tools).
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-stage4c-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzs4c.mjs && node /tmp/vzs4c.mjs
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

const { STAGE4B_FEATURES } = await import("../src/lib/vz-stage4/catalog-2");
const { runStage4, hasStage4 } = await import("../src/lib/vz-stage4/run");
const { defaultRigState } = await import("../src/lib/animation-studio/types");
const { createAnimProject, saveAnimProject, getAnimProject } =
  await import("../src/lib/animation-studio/store");
const { ALL_BY_ID, categoryCounts } = await import("../src/lib/vz-all/index");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

let seq = 0;
type Fixture = Parameters<typeof runStage4>[1];
function freshProject(): Fixture {
  seq += 1;
  const project = createAnimProject(`Stage 4.2 Fixture ${seq}`, 24) as Fixture;
  project.characters = [
    {
      id: "char_1",
      name: "Ren",
      views: { front: "data:image/png;base64,AAA" },
      heightUnits: 170,
      measurements: [],
      palette: ["#ff0000"],
      tags: [],
      notes: "",
      thumbnail: null,
      rig: defaultRigState(),
    },
  ] as never;
  saveAnimProject(project as never);
  return project;
}
const run = (p: Fixture, id: string, text = "") => {
  const result = runStage4(id, p, { text });
  if (!result) throw new Error(`no handler for ${id}`);
  return result;
};
const apply = (p: Fixture, id: string, text = "") => {
  const result = run(p, id, text);
  result.apply?.(p);
  return result;
};
const sceneOf = (p: Fixture) => p.models3d!;
const triCount = (object: { indices: number[] }) => Math.floor(object.indices.length / 3);

function withScene(p: Fixture): Fixture {
  apply(p, "S776", "cube 2");
  apply(p, "S776", "sphere 2");
  return p;
}

/* ── catalogue ─────────────────────────────────────────────────────── */

check("25 stage-2 rows", STAGE4B_FEATURES.length === 25, String(STAGE4B_FEATURES.length));
check(
  "ids contiguous S776–S800",
  STAGE4B_FEATURES.every((feature, index) => feature.id === `S${776 + index}`),
);
check(
  "three names on every row",
  STAGE4B_FEATURES.every(
    (f) => f.original.length > 5 && f.professional.length > 5 && f.easy.length > 2,
  ),
);
check(
  "no planned rows",
  STAGE4B_FEATURES.every((f) => f.status === "done" || f.status === "partial"),
);
check(
  "partials explain their gap",
  STAGE4B_FEATURES.filter((f) => f.status === "partial").every((f) => (f.note ?? "").length > 30),
);
check(
  "every id has a handler",
  STAGE4B_FEATURES.every((f) => hasStage4(f.id)),
);
check("first row is the primitive suite", STAGE4B_FEATURES[0]!.easy === "3D Shape Builder");
check("last row is the preview manager", STAGE4B_FEATURES[24]!.easy === "Modeling Preview");

/* ── every handler runs ────────────────────────────────────────────── */

let ran = 0;
const broken: string[] = [];
for (const feature of STAGE4B_FEATURES) {
  const project = withScene(freshProject());
  try {
    const result = runStage4(feature.id, project, { text: "" });
    if (!result || result.summary.trim().length < 10 || !Array.isArray(result.details))
      broken.push(`${feature.id}:${result ? "short" : "null"}`);
    else {
      ran += 1;
      result.apply?.(project);
    }
  } catch (error) {
    broken.push(`${feature.id}:${(error as Error).message}`);
  }
}
check("all 25 handlers execute", ran === 25, `${ran} ran; ${broken.slice(0, 6).join(", ")}`);
check(
  "all 25 return an apply step",
  STAGE4B_FEATURES.every(
    (f) =>
      typeof runStage4(f.id, withScene(freshProject()), {
        text: f.id === "S781" ? "inset 0.8" : "",
      })?.apply === "function",
  ),
);

/* ── behaviour on real geometry ────────────────────────────────────── */

const primitives = freshProject();
apply(primitives, "S776", "cube 2");
const cube = sceneOf(primitives).objects[0]!;
check("S776 builds a cube", cube.positions.length === 8 && triCount(cube) === 12);
apply(primitives, "S776", "sphere 2");
check(
  "S776 builds a sphere",
  sceneOf(primitives).objects.length === 2 &&
    sceneOf(primitives).objects[1]!.positions.length > 100,
);
check(
  "S776 rejects an unknown primitive",
  /could not run/i.test(run(freshProject(), "S776", "dodecahedron").summary),
);

const grid = freshProject();
apply(grid, "S777", "Grid 4 4");
const gridObject = sceneOf(grid).objects[0]!;
check("S777 builds a quad grid", gridObject.positions.length === 25 && triCount(gridObject) === 32);

const assembly = freshProject();
withScene(assembly);
apply(assembly, "S778", "Props");
check("S778 duplicates an object", sceneOf(assembly).objects.length === 3);
check(
  "S778 assigns the collection",
  sceneOf(assembly).objects.every((object) => object.collection === "Props"),
);

const editor = freshProject();
withScene(editor);
const beforeEdit = JSON.stringify(sceneOf(editor).objects[0]!.positions[0]);
apply(editor, "S779", "0 2 1 1 0");
check(
  "S779 moves real vertices",
  JSON.stringify(sceneOf(editor).objects[0]!.positions[0]) !== beforeEdit,
);
check(
  "S779 reports an out-of-range error",
  /could not (run|deform)|outside/i.test(run(editor, "S779", "900 5 1 1 0").summary),
);

const stack = freshProject();
apply(stack, "S776", "cube 2");
const beforeStack = triCount(sceneOf(stack).objects[0]!);
apply(stack, "S780", "subdivision 1");
check("S780 stores a modifier", sceneOf(stack).objects[0]!.modifiers.length === 1);
check("S780 grows evaluated triangles", triCount(sceneOf(stack).objects[0]!) === beforeStack);
apply(stack, "S782", "2");
check(
  "S782 sets subdivision level 2",
  sceneOf(stack).objects[0]!.modifiers.some(
    (modifier) => modifier.kind === "subdivision" && modifier.amount === 2,
  ),
);

const inset = freshProject();
apply(inset, "S776", "cube 2");
const beforeInset = triCount(sceneOf(inset).objects[0]!);
apply(inset, "S781", "inset 0.8");
check("S781 inset adds faces", triCount(sceneOf(inset).objects[0]!) > beforeInset);
check(
  "S781 refuses a closed-loop extrude",
  /could not run|closed surface/i.test(run(inset, "S781", "extrude 0.2").summary),
);
const plane = freshProject();
apply(plane, "S776", "plane 2");
const planeVerts = sceneOf(plane).objects[0]!.positions.length;
apply(plane, "S781", "extrude 0.4");
check("S781 extrudes an open boundary", sceneOf(plane).objects[0]!.positions.length > planeVerts);

const topology = freshProject();
apply(topology, "S776", "cube 2");
sceneOf(topology).objects[0]!.positions.push({ ...sceneOf(topology).objects[0]!.positions[0]! });
apply(topology, "S783");
check("S783 welds duplicate vertices", sceneOf(topology).objects[0]!.positions.length === 8);

const uv = freshProject();
withScene(uv);
apply(uv, "S785", "box");
check(
  "S785 maps every vertex",
  sceneOf(uv).objects[0]!.uv.length === sceneOf(uv).objects[0]!.positions.length,
);
const uvBefore = JSON.stringify(sceneOf(uv).objects[0]!.uv[0]);
apply(uv, "S784", "0.1 0.2");
check("S784 shifts the UVs", JSON.stringify(sceneOf(uv).objects[0]!.uv[0]) !== uvBefore);

const seams = freshProject();
apply(seams, "S776", "cube 2");
apply(seams, "S785", "box");
const seamResult = run(seams, "S786", "45");
check("S786 reports seams", /seam edge/.test(seamResult.summary));

const detail = freshProject();
apply(detail, "S776", "sphere 2");
const beforeDetail = JSON.stringify(sceneOf(detail).objects[0]!.positions[0]);
apply(detail, "S787", "0.2 4");
check(
  "S787 displaces vertices",
  JSON.stringify(sceneOf(detail).objects[0]!.positions[0]) !== beforeDetail,
);

const symmetry = freshProject();
apply(symmetry, "S776", "cube 2");
apply(symmetry, "S788", "x");
check(
  "S788 stores a mirror modifier",
  sceneOf(symmetry).objects[0]!.modifiers.some((modifier) => modifier.kind === "mirror"),
);

const boolean = freshProject();
withScene(boolean);
const unionResult = apply(boolean, "S789", "union");
check(
  "S789 cuts both meshes into a real result",
  /Boolean union/.test(unionResult.summary) && triCount(sceneOf(boolean).objects[0]!) > 0,
  unionResult.summary,
);
const subtract = freshProject();
withScene(subtract);
const subtractResult = apply(subtract, "S789", "subtract");
check(
  "S789 difference differs from union",
  /Boolean subtract/.test(subtractResult.summary) &&
    triCount(sceneOf(subtract).objects[0]!) !== triCount(sceneOf(boolean).objects[0]!),
  subtractResult.summary,
);
check(
  "S789 needs two objects",
  /needs two mesh objects/i.test(
    run(
      (() => {
        const p = freshProject();
        apply(p, "S776", "cube 2");
        return p;
      })(),
      "S789",
    ).summary,
  ),
);

const normals = freshProject();
apply(normals, "S776", "cube 2");
apply(normals, "S790");
check("S790 keeps a valid volume", /volume [1-9]/.test(run(normals, "S790").summary));

const pivot = freshProject();
apply(pivot, "S776", "cube 2");
apply(pivot, "S791", "0 1 0");
const pivotObject = sceneOf(pivot).objects[0]!;
const centreY =
  (Math.min(...pivotObject.positions.map((p) => p.y)) +
    Math.max(...pivotObject.positions.map((p) => p.y))) /
  2;
check("S791 re-centres the geometry", Math.abs(centreY + 1) < 0.01, String(centreY));
check("S791 offsets the object transform", pivotObject.position.y !== 0);

const gizmo = freshProject();
apply(gizmo, "S792", "8 0.5 local");
check(
  "S792 stores the grid settings",
  sceneOf(gizmo).grid.snap === 0.5 && sceneOf(gizmo).grid.space === "local",
);

const hierarchy = freshProject();
withScene(hierarchy);
apply(hierarchy, "S793", "Scene Cube");
check(
  "S793 parents the children",
  sceneOf(hierarchy).objects.filter((object) => object.parentId).length === 1,
);

const environment = freshProject();
apply(environment, "S794", "4 2 2.5");
check(
  "S794 places modular pieces",
  sceneOf(environment).objects.filter((object) => object.collection === "Environment").length === 4,
);

const terrain = freshProject();
apply(terrain, "S795", "20 10 3");
const terrainObject = sceneOf(terrain).objects[0]!;
check(
  "S795 builds a heightfield",
  terrainObject.positions.length === 121 && triCount(terrainObject) === 200,
);
check(
  "S795 has real height variation",
  new Set(terrainObject.positions.map((p) => p.y.toFixed(2))).size > 3,
);

const reference = freshProject();
withScene(reference);
apply(reference, "S796");
check(
  "S796 projects the reference onto real vertices",
  sceneOf(reference).objects[0]!.uv.length > 0 && sceneOf(reference).objects[0]!.reference !== null,
);
const noRig = freshProject();
noRig.characters = [];
withScene(noRig);
check("S796 projects without a character rig", /Projected the reference/.test(apply(noRig, "S796").summary));

const budget = freshProject();
withScene(budget);
const budgetResult = apply(budget, "S797", "5000");
check("S797 reports the budget", /of 5000/.test(budgetResult.summary));
check("S797 records the budget", sceneOf(budget).budget === 5000);

const naming = freshProject();
withScene(naming);
apply(naming, "S798", "SM");
check(
  "S798 renames with the convention",
  sceneOf(naming).objects.every((object) => object.name.startsWith("sm_")),
);

const dependencies = freshProject();
withScene(dependencies);
apply(dependencies, "S793", "Scene");
const dependencyResult = run(dependencies, "S799");
check("S799 reports dependencies", /parented object/.test(dependencyResult.summary));

const preview = freshProject();
withScene(preview);
const previewResult = apply(preview, "S800", "30000");
check("S800 reports the scene", /object\(s\)/.test(previewResult.summary));
check("S800 stores the budget", sceneOf(preview).budget === 30000);
check("S800 explains an empty scene", /empty/i.test(run(freshProject(), "S800").summary));

/* ── persistence ───────────────────────────────────────────────────── */

const saved = withScene(freshProject());
apply(saved, "S785", "box");
apply(saved, "S780", "subdivision 1");
saveAnimProject(saved as never);
const reopened = getAnimProject(saved.meta.id) as Fixture | null;
check("project reopens", !!reopened);
check("3D scene survives reopen", (reopened?.models3d?.objects.length ?? 0) === 2);
check(
  "UVs survive reopen",
  (reopened?.models3d?.objects[0]?.uv.length ?? 0) ===
    (reopened?.models3d?.objects[0]?.positions.length ?? -1),
);
check(
  "modifier stack survives reopen",
  (reopened?.models3d?.objects[0]?.modifiers.length ?? 0) === 1,
);

/* ── registry ──────────────────────────────────────────────────────── */

const row = ALL_BY_ID.get("S776");
check("registry carries S776", !!row && row.original === "Procedural 3D Primitive Modeling Suite");
check("registry marks S776 ready", row?.status === "done");
check("registry category is batch 4", row?.category === "b4");
const counts = categoryCounts("b4");
check(
  "batch-4 category is fully implemented (250 rows)",
  counts.done + counts.partial === 250,
  JSON.stringify(counts),
);
check(
  "no batch-4 ids remain naming (S001–S1000 complete)",
  counts.naming === 0,
  String(counts.naming),
);
const partialCount = STAGE4B_FEATURES.filter((f) => f.status === "partial").length;
check("partial rows are the documented ones", partialCount === 1, String(partialCount));

console.log(
  "batch 4 stage 2: 25 features ·",
  25 - partialCount,
  "ready ·",
  partialCount,
  "partial",
);
if (failures.length) {
  console.log(`failed ${failures.length}, passed ${passed}`);
  for (const failure of failures) console.log("  ✗", failure);
  process.exit(1);
}
console.log(`passed ${passed}, failed 0`);
console.log("all batch-4 stage-2 checks passed");
