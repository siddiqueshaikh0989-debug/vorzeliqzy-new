/**
 * S1051–S1100 — 3D sculpting engine harness.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-sculpt-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzsculpt.mjs && node /tmp/vzsculpt.mjs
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

const { ALL_FEATURES, runAnyFeature } = await import("../src/lib/vz-all");
const { createAnimProject, saveAnimProject, getAnimProject } =
  await import("../src/lib/animation-studio/store");
const { boxMesh, uvSphereMesh, newObject, emptyModel3DScene } =
  await import("../src/lib/animation-studio/model3d");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

type Project = ReturnType<typeof createAnimProject>;
type Mesh3D = {
  objects: Array<{
    name: string;
    positions: Array<{ x: number; y: number; z: number }>;
    indices: number[];
    colors?: Array<{ x: number; y: number; z: number }> | undefined;
    alphas?: number[] | undefined;
    sculptLayers?: unknown[] | undefined;
    lastExport?: { bytes: number } | undefined;
  }>;
};

const NAMES: Array<[string, string]> = [
  ["S1051", "Sub-Planckian Volumetric Mesh & Polygon Sculpting Engine"],
  ["S1052", "Real-Time Voxel-to-Topology Dynamic Remesher"],
  ["S1053", "Infinite-Resolution Digital Clay Physics Simulator"],
  ["S1056", "Real-Time Hard-Surface Boolean Geometry Synthesizer"],
  ["S1057", "Sub-Pixel Vector Displacement Map Decompiler"],
  ["S1059", "Dynamic Anatomical Muscle Mass & Bone Sculpting Assistant"],
  ["S1060", "Trans-Temporal Sculpting Layer Vault & Shape Key System"],
  ["S1063", "Sub-Surface Sculpting Brush & Cavity Masking Engine"],
  ["S1064", "Autonomous Hard-Surface Panel & Bevel Generator"],
  ["S1065", "Dynamic Cloth & Micro-Fold Sculpting Physics Mesh"],
  ["S1066", "Real-Time Multi-Grid Lattice & Free-Form Deformer"],
  ["S1068", "Sub-Pixel Detail Preservation Engine for High-Poly Sculpts"],
  ["S1069", "Real-Time Viewport PBR Material & MatCap Renderer"],
  ["S1073", "Trans-Format Universal 3D Asset Exporter"],
  ["S1074", "Real-Time Dynamic Surface Trim & Cut Engine"],
  ["S1075", "Neural Surface Curvature & Crease Detail Enhancer"],
  ["S1076", "Infinite-Resolution Spatial Voxel Painter"],
  ["S1079", "Dynamic Foliage & Environmental Mesh Generator"],
  ["S1086", "Real-Time Mesh Boundary & Edge Loop Optimizer"],
  ["S1089", "Trans-Dimensional Multi-Object Sculpting Sync"],
  ["S1090", "Real-Time Digital Sculpting Projection & Stencil Engine"],
  ["S1092", "Sub-Visual Mesh Stress & Strain Heatmap Engine"],
  ["S1093", "Dynamic Geometry Deformable Cage Sculptor"],
  ["S1096", "Sub-Pixel Vertex Color Painting & Alpha Layer Core"],
  ["S1099", "Real-Time Multi-Viewport Sculpting Workspace"],
  ["S1100", "Master Post-ASI 3D Sculpting & Modelling Engine"],
];

const fixture = (withScene = true): Project => {
  const project = createAnimProject("Sculpt fixture", 24);
  if (!withScene) return project;
  const scene = emptyModel3DScene();
  scene.objects.push(newObject("Cube", boxMesh(1.2)));
  (project as unknown as { models3d: unknown }).models3d = scene;
  return project;
};

const sceneOf = (project: Project) => (project as unknown as { models3d: Mesh3D }).models3d;
const snapshot = (project: Project) => JSON.stringify(sceneOf(project));
const options = { text: "" };

// 1. Registry names + status.
for (const [id, name] of NAMES) {
  const feature = ALL_FEATURES.find((row) => row.id === id);
  check(`${id} is registered`, Boolean(feature));
  check(
    `${id} keeps its original name`,
    feature?.original === name,
    feature?.original ?? "missing",
  );
  check(`${id} is marked ready`, feature?.status === "done", feature?.status ?? "missing");
}

// 2. Engine dispatch + read-only preview + apply.
for (const [id] of NAMES) {
  const project = fixture();
  const before = snapshot(project);
  const result = await runAnyFeature(id, project, options);
  const message = result?.message ?? "";
  check(`${id} dispatches to a real engine`, result?.ok === true, message);
  check(`${id} reports the mesh object`, message.includes("Cube"), message);
  check(
    `${id} reports measured output`,
    /(\d+) vertices moved|coloured \d+ vertices|shaded \d+ vertices|wrote \d+ bytes|added \d+ vertices|stored with \d+ deltas|kept \d+ triangles|removed triangles|dark/.test(
      message,
    ),
    message,
  );
  check(
    `${id} preview does not mutate the project`,
    snapshot(project) === before,
    "preview wrote to the project",
  );
  check(`${id} exposes apply`, typeof result?.apply === "function");

  const applied = fixture();
  result?.apply?.(applied);
  check(
    `${id} apply changes or records project data`,
    snapshot(applied) !== snapshot(fixture()),
    "apply changed nothing",
  );
}

// 3. Real topology work where the tool promises it.
const topology = ["S1052", "S1064", "S1074", "S1079"];
for (const id of topology) {
  const project = fixture();
  const before = sceneOf(project).objects[0]!;
  const beforeCounts = `${before.positions.length}:${before.indices.length}:${sceneOf(project).objects.length}`;
  (await runAnyFeature(id, project, options))?.apply?.(project);
  const after = sceneOf(project);
  const afterCounts = `${after.objects[0]!.positions.length}:${after.objects[0]!.indices.length}:${after.objects.length}`;
  check(
    `${id} changes mesh topology or scene contents`,
    beforeCounts !== afterCounts,
    `${beforeCounts} vs ${afterCounts}`,
  );
}

// 3b. The optimiser welds duplicates and drops degenerate triangles on a dirty mesh.
const dirty = fixture();
const dirtyObject = sceneOf(dirty).objects[0]!;
const firstPoint = dirtyObject.positions[0]!;
dirtyObject.positions.push({ ...firstPoint });
dirtyObject.indices.push(0, 0, 1);
const dirtyBefore = dirtyObject.indices.length;
(await runAnyFeature("S1086", dirty, options))?.apply?.(dirty);
check(
  "S1086 welds duplicate vertices and drops degenerate triangles",
  sceneOf(dirty).objects[0]!.indices.length < dirtyBefore &&
    sceneOf(dirty).objects[0]!.positions.length === dirtyObject.positions.length - 1,
  `${dirtyBefore} → ${sceneOf(dirty).objects[0]!.indices.length} indices`,
);

// 4. Paint/export/layer tools record their own data.
const paint = fixture();
(await runAnyFeature("S1096", paint, options))?.apply?.(paint);
check(
  "S1096 writes vertex colours",
  Array.isArray(sceneOf(paint).objects[0]?.colors) && sceneOf(paint).objects[0]!.colors!.length > 0,
);
check("S1096 writes an alpha layer", Array.isArray(sceneOf(paint).objects[0]?.alphas));
const layer = fixture();
(await runAnyFeature("S1060", layer, options))?.apply?.(layer);
check("S1060 stores a sculpt layer", (sceneOf(layer).objects[0]?.sculptLayers?.length ?? 0) === 1);
const exporter = fixture();
(await runAnyFeature("S1073", exporter, options))?.apply?.(exporter);
check("S1073 records exported bytes", (sceneOf(exporter).objects[0]?.lastExport?.bytes ?? 0) > 0);

// 5. Colour-only tools change vertex data, not just text.
for (const id of ["S1069", "S1076", "S1092"]) {
  const project = fixture();
  (await runAnyFeature(id, project, options))?.apply?.(project);
  check(`${id} writes per-vertex colours`, (sceneOf(project).objects[0]?.colors?.length ?? 0) > 0);
}

// 6. Empty and broken projects.
for (const [id] of NAMES) {
  const empty = await runAnyFeature(id, fixture(false), options);
  check(
    `${id} asks for a mesh on an empty project`,
    (empty?.message ?? "").includes("Add a mesh"),
    empty?.message ?? "none",
  );
  const noProject = await runAnyFeature(id, null, options);
  check(
    `${id} asks for an open project`,
    (noProject?.message ?? "").includes("needs an open project"),
    noProject?.message ?? "none",
  );
}

// 7. Bad parameters clamp rather than crash.
for (const [id] of NAMES) {
  const weird = await runAnyFeature(id, fixture(), {
    text: "radius -40 strength 9 freq 0 iterations 99 object 404",
  });
  check(`${id} survives invalid parameters`, weird?.ok === true, weird?.message ?? "crash");
}

// 8. Determinism.
for (const [id] of NAMES) {
  const a = await runAnyFeature(id, fixture(), {
    text: "radius 1.1 strength 0.4 freq 3 iterations 2",
  });
  const b = await runAnyFeature(id, fixture(), {
    text: "radius 1.1 strength 0.4 freq 3 iterations 2",
  });
  check(`${id} is deterministic`, a?.message === b?.message, `${a?.message} vs ${b?.message}`);
}

// 9. Object selection.
const two = fixture();
const hex = newObject("Sphere", uvSphereMesh(0.8, 10, 6));
sceneOf(two).objects.push(hex as never);
const targeted = await runAnyFeature("S1051", two, { text: "object Sphere" });
check(
  "object selector sculpts the named mesh",
  (targeted?.message ?? "").includes("Sphere"),
  targeted?.message ?? "none",
);

// 10. Save/reload keeps sculpt data.
const persistent = fixture();
(await runAnyFeature("S1096", persistent, options))?.apply?.(persistent);
const savedColors = sceneOf(persistent).objects[0]!.colors!.length;
saveAnimProject(persistent);
const reloaded = getAnimProject(persistent.meta.id);
check(
  "sculpt data survives save/reload",
  Boolean(reloaded) &&
    ((reloaded as unknown as { models3d: Mesh3D }).models3d.objects[0]?.colors?.length ?? 0) ===
      savedColors,
  "colours lost after reload",
);

const report = {
  generatedAt: new Date().toISOString(),
  ids: NAMES.map(([id]) => id),
  passed,
  failed: failures.length,
  failures,
  honesty:
    "Engine output is CPU mesh work. Original titles use marketing terms (Post-ASI, Neural, Infinite-Resolution); the code makes no AI, GPU or infinite-resolution claim.",
};
writeFileSync("artifacts/vz-sculpt-report.json", `${JSON.stringify(report, null, 2)}\n`);
console.log(`sculpt: ${passed} passed, ${failures.length} failed`);
for (const failure of failures) console.log(`  ✗ ${failure}`);
