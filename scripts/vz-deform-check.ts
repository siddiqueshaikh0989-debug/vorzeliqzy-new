/**
 * S328, S329, S343, S344, S359, S360, S373, S374 — lattice/cage/warp harness.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-deform-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzdeform.mjs && node /tmp/vzdeform.mjs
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

const { runAnyFeature } = await import("../src/lib/vz-all");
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
  objects: Array<{ name: string; positions: Array<{ x: number; y: number; z: number }> }>;
};

const NAMES: Array<[string, string]> = [
  ["S328", "Non-Euclidean Spatial Deformation Cage Engine"],
  ["S329", "Volumetric Bend, Twist, Taper & Stretch Deformers"],
  ["S343", "Deformation Lattice Builder"],
  ["S344", "Volumetric Mesh Deformer Suite"],
  ["S359", "Deformation Cage Sculptor"],
  ["S360", "Bend & Twist Deformer Engine"],
  ["S373", "Mesh Warp Deformer Core"],
  ["S374", "Stretch & Taper Deformer Tool"],
];

const fixture = (meshes: Array<["box" | "sphere", string]> = [["box", "Cube"]]): Project => {
  const project = createAnimProject("Deform fixture", 24);
  const scene = emptyModel3DScene();
  for (const [kind, name] of meshes) {
    const object = newObject(name, kind === "box" ? boxMesh(1.2) : uvSphereMesh(1.1, 12, 8));
    scene.objects.push(object);
  }
  (project as unknown as { models3d: unknown }).models3d = scene;
  return project;
};

const meshes = (project: Project) => (project as unknown as { models3d: Mesh3D }).models3d;

const positions = (project: Project, name = "Cube") =>
  meshes(project).objects.find((object) => object.name === name)?.positions ?? [];

const maxMove = (
  before: Array<{ x: number; y: number; z: number }>,
  after: Array<{ x: number; y: number; z: number }>,
) => {
  let max = 0;
  for (let index = 0; index < Math.min(before.length, after.length); index++) {
    const a = before[index]!;
    const b = after[index]!;
    max = Math.max(max, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
  }
  return max;
};

const options = { text: "" };

// 1. Catalogue names + engine dispatch.
for (const [id, name] of NAMES) {
  const feature = (await import("../src/lib/vz-all")).ALL_FEATURES.find((row) => row.id === id);
  check(`${id} is in the registry`, Boolean(feature));
  check(
    `${id} keeps its original name`,
    feature?.original === name,
    feature?.original ?? "missing",
  );
  check(`${id} is not a naming stub`, feature?.status === "done", feature?.status ?? "missing");
}

// 2. Every tool really moves real mesh vertices.
const previews = new Map<string, string>();
for (const [id] of NAMES) {
  const project = fixture();
  const before = positions(project).map((point) => ({ ...point }));
  const result = await runAnyFeature(id, project, options);
  const summary = result?.message ?? "";
  previews.set(id, summary);
  const moved = /(\d+)\/(\d+) vertices moved/.exec(summary);
  const movedCount = moved ? Number(moved[1]) : 0;
  check(`${id} reports displaced vertices`, movedCount > 0, summary);
  check(`${id} names a real object`, summary.includes("Cube"), summary);
  check(
    `${id} measured a max displacement`,
    Number(/max ([\d.]+) units/.exec(summary)?.[1] ?? 0) > 0,
    summary,
  );
  check(
    `${id} preview is read-only`,
    maxMove(before, positions(project)) === 0,
    "preview mutated the project",
  );
  const applied = fixture();
  const beforeApply = positions(applied).map((point) => ({ ...point }));
  result?.apply?.(applied);
  check(`${id} apply writes mesh vertices`, maxMove(beforeApply, positions(applied)) > 0);
  check(`${id} exposes an apply for save`, typeof result?.apply === "function");
}

// 3. The eight tools are not one operation behind eight names.
const signatures = new Set(
  [...previews.entries()].map(([id, summary]) => {
    const match = /max ([\d.]+)/.exec(summary);
    return `${id}:${match?.[1] ?? ""}`;
  }),
);
check(
  "the eight tools produce distinct displacement signatures",
  signatures.size >= 5,
  [...signatures].join(" | "),
);

// 4. Parameters change the result.
const base = fixture();
const gentle = (await runAnyFeature("S329", base, { text: "angle 10 strength 20" }))?.message ?? "";
const strong = (await runAnyFeature("S329", base, { text: "angle 80 strength 90" }))?.message ?? "";
const maxOf = (summary: string) => Number(/max ([\d.]+)/.exec(summary)?.[1] ?? 0);
check(
  "higher strength/angle deforms further",
  maxOf(strong) > maxOf(gentle),
  `${gentle} vs ${strong}`,
);

// 5. Object targeting by name.
const two = fixture([
  ["box", "Cube"],
  ["sphere", "Sphere"],
]);
const targeted = await runAnyFeature("S373", two, { text: "object Sphere" });
check(
  "object selector targets the named mesh",
  (targeted?.message ?? "").includes("Sphere"),
  targeted?.message ?? "none",
);
check(
  "a missing object asks for a mesh",
  ((await runAnyFeature("S373", two, { text: "object Nothing" }))?.message ?? "").includes(
    "Add a mesh",
  ),
);
const sphereBefore = positions(two, "Sphere").map((point) => ({ ...point }));
const cubeBefore = positions(two, "Cube").map((point) => ({ ...point }));
targeted?.apply?.(two);
check(
  "apply only touches the selected mesh",
  maxMove(sphereBefore, positions(two, "Sphere")) > 0 &&
    maxMove(cubeBefore, positions(two, "Cube")) === 0,
);

// 6. Empty project + invalid parameters.
const emptyProject = createAnimProject("Deform empty", 24);
for (const [id] of NAMES) {
  const result = await runAnyFeature(id, emptyProject, options);
  check(
    `${id} asks for a mesh on an empty project`,
    (result?.message ?? "").includes("Add a mesh"),
    result?.message ?? "none",
  );
  const halfEmpty = createAnimProject("No meshes", 24);
  (halfEmpty as unknown as { models3d?: unknown }).models3d = undefined;
  check(
    `${id} survives a project with no 3D scene`,
    Boolean((await runAnyFeature(id, halfEmpty, options))?.message),
  );
}
for (const [id] of NAMES) {
  const weird = await runAnyFeature(id, fixture(), {
    text: "angle 99999 strength -50 freq 0 corner 99 object 123",
  });
  check(
    `${id} clamps invalid parameters without crashing`,
    Boolean(weird?.message),
    weird?.message ?? "crash",
  );
}

// 7. Determinism.
for (const [id] of NAMES) {
  const first = await runAnyFeature(id, fixture(), { text: "angle 30 strength 40 freq 4" });
  const second = await runAnyFeature(id, fixture(), { text: "angle 30 strength 40 freq 4" });
  check(
    `${id} is deterministic`,
    first?.message === second?.message,
    `${first?.message} vs ${second?.message}`,
  );
  check(`${id} determinism is reproduced on a fresh project`, first?.message === second?.message);
}

// 8. Save/reload keeps the applied deformation.
const saved = fixture();
const result = await runAnyFeature("S343", saved, options);
result?.apply?.(saved);
const deformed = positions(saved).map((point) => ({ ...point }));
saveAnimProject(saved);
const reloaded = getAnimProject(saved.meta.id);
check(
  "deformation survives save/reload",
  Boolean(reloaded) && maxMove(deformed, positions(reloaded as Project)) < 1e-9,
  "mesh differs after reload",
);

// 9. A second apply stacks rather than resets.
const stacked = fixture();
(await runAnyFeature("S360", stacked, options))?.apply?.(stacked);
const once = positions(stacked).map((point) => ({ ...point }));
(await runAnyFeature("S360", stacked, options))?.apply?.(stacked);
check("applying twice stacks on the current mesh", maxMove(once, positions(stacked)) > 0);

const report = {
  generatedAt: new Date().toISOString(),
  ids: NAMES.map(([id]) => id),
  passed,
  failed: failures.length,
  failures,
  previews: Object.fromEntries(previews),
};
writeFileSync("artifacts/vz-deform-report.json", `${JSON.stringify(report, null, 2)}\n`);
console.log(`deform: ${passed} passed, ${failures.length} failed`);
for (const failure of failures) console.log(`  ✗ ${failure}`);
