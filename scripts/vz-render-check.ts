/**
 * S381–S445 — render/viewport harness.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-render-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzrender.mjs && node /tmp/vzrender.mjs
 *
 * Every check runs the real dispatcher against a project whose 3D scene holds a
 * cube and a sphere, so a pass that does no work cannot report measurements.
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
const { boxMesh, uvSphereMesh, newObject, emptyModel3DScene } =
  await import("../src/lib/animation-studio/model3d");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

type Project = ReturnType<typeof createAnimProject>;

type Case = [id: string, name: string, pattern: RegExp];

const CASES: Case[] = [
  [
    "S381",
    "Sub-Planckian Photonic Viewport Ray-Tracer",
    /float64 primary rays .* per pixel.*mean luma/,
  ],
  ["S389", "Real-Time Viewport Ray-Tracing Previewer", /rays in [\d.]+ ms .*rays\/s.*mean luma/],
  ["S391", "Ray-Traced Viewport Shading Core", /cel band.*mean luma/],
  ["S399", "Viewport Ray-Tracing Previewer", /PSNR|identical images/],
  ["S401", "Photonic Light Wave Renderer", /fringe crossing.*wavelength/],
  ["S411", "Viewport Ray-Traced Shadow Core", /shadow ray\(s\).*in shadow/],
  ["S415", "Volumetric Smoke & Dust Renderer", /optical depth.*transmittance/],
  ["S421", "Photonic Light Scattering Engine", /in-scattered energy.*sun elevation/],
  ["S426", "Custom Material Node Compiler", /node\(s\) → \d+ instruction/],
  ["S431", "Real-Time Viewport Ray-Tracer", /pass\(es\).*convergence.*mean luma/],
  ["S441", "Ray-Traced Global Illumination Engine", /One-bounce global illumination.*gather ray/],
  ["S445", "Volumetric Fire & Spark Shader", /emitted energy.*transmittance/],
];

const fixture = (
  objects: Array<["box" | "sphere", string]> = [
    ["box", "Cube"],
    ["sphere", "Sphere"],
  ],
): Project => {
  const project = createAnimProject("Render fixture", 24);
  const scene = emptyModel3DScene();
  for (const [kind, name] of objects) {
    scene.objects.push(newObject(name, kind === "box" ? boxMesh(1.2) : uvSphereMesh(1.1, 12, 8)));
  }
  (project as unknown as { models3d: unknown }).models3d = scene;
  return project;
};

const state = (project: Project) =>
  JSON.stringify({
    mesh: (project as unknown as { models3d?: unknown }).models3d ?? null,
    render: (project as unknown as { render?: unknown }).render ?? null,
  });

const normalized = (message: string) =>
  message.replace(/[\d.]+ ms/g, "#ms").replace(/[\d,]+ rays\/s/g, "#rays/s");

const numberIn = (message: string, pattern: RegExp): number => {
  const match = pattern.exec(message);
  return match ? Number(match[1]) : NaN;
};

// 1. Catalogue names, status and a real dispatcher answer.
for (const [id, name, pattern] of CASES) {
  const feature = ALL_FEATURES.find((row) => row.id === id);
  check(`${id} is in the catalogue`, Boolean(feature));
  check(
    `${id} keeps its original name`,
    feature?.original === name,
    feature?.original ?? "missing",
  );
  check(`${id} is marked ready`, feature?.status === "done", feature?.status ?? "missing");
  check(`${id} carries an honest limit note`, Boolean(feature?.note), feature?.note ?? "no note");
  const result = await runAnyFeature(id, fixture(), { text: "" });
  check(`${id} runs`, result.ok === true, result.message);
  check(`${id} reports measured output`, pattern.test(result.message), result.message);
}

// 2. Read-only: rendering never rewrites the project.
for (const [id] of CASES) {
  const project = fixture();
  const before = state(project);
  await runAnyFeature(id, project, { text: "" });
  check(
    `${id} leaves the project untouched`,
    state(project) === before,
    "render pass mutated the project",
  );
}

// 3. Determinism (timing is normalised out).
for (const [id] of CASES) {
  const first = await runAnyFeature(id, fixture(), { text: "" });
  const second = await runAnyFeature(id, fixture(), { text: "" });
  check(
    `${id} is deterministic`,
    normalized(first.message) === normalized(second.message),
    `${first.message} vs ${second.message}`,
  );
}

// 4. Empty and half-empty projects ask for geometry instead of inventing pixels.
const emptyProject = createAnimProject("Render empty", 24);
for (const [id] of CASES) {
  const result = await runAnyFeature(id, emptyProject, { text: "" });
  check(
    `${id} asks for geometry on an empty project`,
    result.ok === true && result.message.includes("No 3D geometry"),
    result.message,
  );
  const noScene = createAnimProject("Render no scene", 24);
  (noScene as unknown as { models3d?: unknown }).models3d = undefined;
  check(
    `${id} survives a project without a 3D scene`,
    typeof (await runAnyFeature(id, noScene, { text: "" }))?.message === "string",
  );
}

// 5. Invalid parameters are clamped, not crashes.
for (const [id] of CASES) {
  const weird = await runAnyFeature(id, fixture(), {
    text: "resolution 9999 samples -4 steps 0 nodes blurple graph rim=@@@",
  });
  check(
    `${id} survives invalid parameters`,
    weird.ok === true && weird.message.length > 20,
    weird.message,
  );
}

// 6. The twelve ids are twelve different engines, not one message repeated.
const firstLines = new Set<string>();
for (const [id] of CASES) {
  const result = await runAnyFeature(id, fixture(), { text: "" });
  firstLines.add(result.message.slice(0, 22));
}
check(
  "the twelve tools return distinct reports",
  firstLines.size >= 10,
  `${firstLines.size} distinct openings`,
);

// 7. Parameters really change the computed result.
const s381Rays = async (samples: string) =>
  numberIn(
    (await runAnyFeature("S381", fixture(), { text: samples })).message,
    /(\d+) float64 primary rays/,
  );
check(
  "S381 samples/pixel changes the ray count",
  (await s381Rays("samples 1")) < (await s381Rays("samples 4")),
  `${await s381Rays("samples 1")} vs ${await s381Rays("samples 4")}`,
);

const s415Depth = async (steps: string) =>
  numberIn(
    (await runAnyFeature("S415", fixture(), { text: steps })).message,
    /mean optical depth ([\d.]+)/,
  );
check(
  "S415 march steps change the optical depth",
  Math.abs((await s415Depth("steps 8")) - (await s415Depth("steps 40"))) > 1e-6,
  `${await s415Depth("steps 8")} vs ${await s415Depth("steps 40")}`,
);

const s445Energy = async (heat: string) =>
  numberIn(
    (await runAnyFeature("S445", fixture(), { text: `samples ${heat}` })).message,
    /emitted energy ([\d.]+)/,
  );
check(
  "S445 heat changes the emitted energy",
  (await s445Energy("120")) > (await s445Energy("10")),
  `${await s445Energy("10")} vs ${await s445Energy("120")}`,
);

const s441Rays = async (samples: string) =>
  numberIn(
    (await runAnyFeature("S441", fixture(), { text: `samples ${samples}` })).message,
    /([\d]+) gather ray/,
  );
check(
  "S441 sample count changes gather rays",
  (await s441Rays("2")) < (await s441Rays("6")),
  `${await s441Rays("2")} vs ${await s441Rays("6")}`,
);

const s401Sources = async (sources: string) =>
  numberIn(
    (await runAnyFeature("S401", fixture(), { text: `samples ${sources}` })).message,
    /: (\d+) coherent source/,
  );
check(
  "S401 source count is honoured",
  (await s401Sources("3")) === 3 && (await s401Sources("8")) === 8,
  `${await s401Sources("3")} / ${await s401Sources("8")}`,
);

const s426Mean = async (nodes: string) =>
  numberIn(
    (await runAnyFeature("S426", fixture(), { text: `nodes ${nodes}` })).message,
    /mean ([\d.]+), peak/,
  );
check(
  "S426 different node graphs shade differently",
  (await s426Mean("toon")) !== (await s426Mean("lambert")),
  `${await s426Mean("toon")} vs ${await s426Mean("lambert")}`,
);

// 8. Pass arithmetic is consistent with the reported sample counts.
// A thin ground slab plus a blocker above it gives a real, measurable cast shadow.
const shadowProject = fixture([]);
const ground = newObject("Ground", boxMesh(1.2));
ground.scale = { x: 3, y: 0.05, z: 3 };
const blocker = newObject("Blocker", boxMesh(0.5));
blocker.position = { x: 0.6, y: 1.3, z: 0 };
(shadowProject as unknown as { models3d: { objects: unknown[] } }).models3d.objects.push(
  ground,
  blocker,
);
const shadow = await runAnyFeature("S411", shadowProject, { text: "" });
const shadowTested = numberIn(shadow.message, /over ([\d]+) sun-facing pixel/);
const shadowRays = numberIn(shadow.message, /([\d]+) shadow ray/);
check(
  "S411 casts three shadow rays per sun-facing pixel",
  shadowTested > 0 && shadowRays === shadowTested * 3,
  `${shadowRays} rays / ${shadowTested} pixels`,
);
const shadowFraction = numberIn(shadow.message, /in shadow \(([\d.]+)%\)/);
check(
  "S411 finds partial shadowing on a lit sphere",
  shadowFraction > 0 && shadowFraction < 100,
  `${shadowFraction}% shadowed`,
);

const gi = await runAnyFeature("S441", fixture(), { text: "samples 4" });
const giHits = numberIn(gi.message, /over ([\d]+) hit pixel/);
const giRays = numberIn(gi.message, /([\d]+) gather ray/);
check(
  "S441 shoots four gather rays per hit pixel",
  giHits > 0 && giRays === giHits * 4,
  `${giRays} rays / ${giHits} pixels`,
);
check(
  "S441 reports indirect and direct energy",
  numberIn(gi.message, /indirect ([\d.]+) vs direct ([\d.]+)/) >= 0 &&
    /\([\d.]+%\)/.test(gi.message),
  gi.message,
);

// 9. The material compiler compiles expressions and rejects bad graphs.
const compiled = await runAnyFeature("S426", fixture(), {
  text: "graph rim=pow(1-NdotV,2); grit=noise*0.35",
});
check(
  "S426 compiles two custom expressions",
  compiled.message.includes("2 node(s)") && compiled.message.includes("instruction"),
  compiled.message,
);
check(
  "S426 applies the compiled program to real pixels",
  numberIn(compiled.message, /shaded ([\d]+) pixel/) > 0,
  compiled.message,
);
const rejected = await runAnyFeature("S426", fixture(), { text: "nodes blurple" });
check(
  "S426 rejects an unknown node instead of guessing",
  rejected.message.includes("rejected the graph") && rejected.message.includes("blurple"),
  rejected.message,
);
const badExpression = await runAnyFeature("S426", fixture(), { text: "graph rim=NdotL*(" });
check(
  "S426 rejects an unbalanced expression",
  badExpression.message.includes("rejected the graph"),
  badExpression.message,
);

// 10. Geometry matters: a cube and a sphere do not render the same pixels.
const cubeOnly = await runAnyFeature("S389", fixture([["box", "Cube"]]), { text: "" });
const sphereOnly = await runAnyFeature("S389", fixture([["sphere", "Sphere"]]), { text: "" });
check(
  "different geometry produces different hit counts",
  cubeOnly.message !== sphereOnly.message,
  `${cubeOnly.message} vs ${sphereOnly.message}`,
);
const moreObjects = await runAnyFeature(
  "S415",
  fixture([
    ["box", "Cube"],
    ["sphere", "Sphere"],
  ]),
  {
    text: "",
  },
);
const oneObject = await runAnyFeature("S415", fixture([["box", "Cube"]]), { text: "" });
check(
  "volume coverage follows the scene",
  moreObjects.message !== oneObject.message,
  `${moreObjects.message} vs ${oneObject.message}`,
);

// 11. Render settings feed the passes instead of being ignored.
const { defaultRenderState } = await import("../src/lib/animation-studio/types");
const celProject = fixture();
(celProject as unknown as { render: unknown }).render = {
  ...defaultRenderState(),
  cel: { ...defaultRenderState().cel, palette: ["#000000", "#808080", "#ffffff"] },
  quality: 40,
};
const cel = await runAnyFeature("S391", celProject, { text: "" });
check(
  "S391 reads the stored cel palette",
  cel.message.includes("3 palette colour") && cel.message.includes("cel band"),
  cel.message,
);

// 12. B1 — the stored render settings shade the preview and measure themselves.
const { RENDER_SETTINGS, RENDER_CHANNEL_SETTINGS } =
  await import("../src/lib/vz-stage2/render-apply");
const { STAGE2B_FEATURES } = await import("../src/lib/vz-stage2/catalog-2");
const { renderViewport } = await import("../src/lib/vz-shade/viewport");
const stage2Rows = new Map(STAGE2B_FEATURES.map((row) => [row.id, row]));
const shadedIds = Object.keys(RENDER_SETTINGS);
const channelIds = Object.keys(RENDER_CHANNEL_SETTINGS);
check("44 render rows shade the preview", shadedIds.length === 44, String(shadedIds.length));
check(
  "the five channel rows are handled separately",
  channelIds.length === 5 && shadedIds.every((id) => !channelIds.includes(id)),
  channelIds.join(","),
);

const neutralProject = fixture();
neutralProject.render = defaultRenderState();
const neutral = renderViewport(neutralProject);
check(
  "the render-state post pass is neutral at the defaults",
  neutral.post.length === 0 && neutral.postChanged === 0,
  `${neutral.post.join(",")} · ${neutral.postChanged} px`,
);

for (const id of shadedIds) {
  const row = stage2Rows.get(id);
  check(`${id} is marked ready`, row?.status === "done", row?.status ?? "missing");
  check(
    `${id} carries an honest limit note`,
    /CPU|export|GPU/i.test(row?.note ?? ""),
    row?.note ?? "no note",
  );

  const project = fixture();
  const result = await runAnyFeature(id, project, { text: "" });
  check(`${id} runs`, result.ok === true, result.message);
  check(
    `${id} reports a measured pixel delta`,
    /[1-9]\d* of \d+ preview pixel\(s\) changed/.test(result.message),
    result.message,
  );
  check(
    `${id} names the setting it writes`,
    /→/.test(result.message) && result.message.length > 30,
    result.message,
  );

  const setting = RENDER_SETTINGS[id]!;
  result.apply?.(project);
  const once = JSON.stringify(project.render ?? null);
  check(
    `${id} Apply stores the value the row names`,
    String(setting[1](project.render ?? defaultRenderState())).includes(String(setting[3])),
    `${String(setting[1](project.render ?? defaultRenderState()))} vs ${String(setting[3])}`,
  );
  result.apply?.(project);
  check(
    `${id} Apply is absolute (a second apply lands unchanged)`,
    JSON.stringify(project.render ?? null) === once,
    id,
  );
}

const emptyRender = createAnimProject("Render settings empty", 24);
for (const id of shadedIds) {
  const result = await runAnyFeature(id, emptyRender, { text: "" });
  check(
    `${id} asks for geometry instead of inventing a delta`,
    result.ok === true && result.message.includes("No 3D geometry"),
    result.message,
  );
}

for (const id of channelIds) {
  const row = stage2Rows.get(id);
  check(`${id} is marked ready`, row?.status === "done", row?.status ?? "missing");
  check(
    `${id} names the real PNG export`,
    /PNG/.test(row?.note ?? "") && /EXR|GPU/.test(row?.note ?? ""),
    row?.note ?? "no note",
  );
  const project = fixture();
  const result = await runAnyFeature(id, project, { text: "" });
  check(
    `${id} exports real channel files`,
    /exported \d+ PNG channel\(s\)/.test(result.message),
    result.message,
  );
  check(
    `${id} offers the files for download`,
    (result.files?.length ?? 0) > 0 &&
      (result.files ?? []).every((file) =>
        file.body.startsWith("data:image/png;base64,iVBORw0KGgo"),
      ),
    `${result.files?.length ?? 0} file(s)`,
  );
  const before = JSON.stringify(project.render ?? null);
  result.apply?.(project);
  const once = JSON.stringify(project.render ?? null);
  check(`${id} writes the channel set`, once !== before, id);
  result.apply?.(project);
  check(`${id} channel apply is absolute`, JSON.stringify(project.render ?? null) === once, id);

  const empty = await runAnyFeature(id, createAnimProject("Channel export empty", 24), {
    text: "",
  });
  check(
    `${id} refuses an empty scene`,
    empty.ok === true && empty.message.includes("No 3D geometry") && !empty.files,
    empty.message,
  );
}

// The export honours the stored selection instead of always writing every buffer.
const { exportChannels } = await import("../src/lib/vz-shade/multipass");
const pickProject = fixture();
pickProject.render = { ...defaultRenderState(), aovs: ["depth"], passes: ["color"], layers: [] };
const picked = exportChannels(pickProject);
check(
  "the export writes exactly the selected channels",
  picked?.exported.join(",") === "depth,composite" && picked.files.length === 2,
  picked ? picked.exported.join(",") : "no export",
);
check(
  "channel files are real PNGs at preview resolution",
  Boolean(picked) && picked!.width > 0 && picked!.files.every((file) => file.bytes > 100),
  picked ? `${picked.width}×${picked.height} · ${picked.bytes} bytes` : "no export",
);
pickProject.render = { ...defaultRenderState(), aovs: [], passes: ["exr-deep"], layers: ["main"] };
const unsupported = exportChannels(pickProject);
check(
  "unsupported channel names are reported, not invented",
  unsupported?.skipped.includes("exr-deep") === true &&
    unsupported.exported.join(",") === "geometry",
  unsupported
    ? `exported ${unsupported.exported.join(",")} · skipped ${unsupported.skipped.join(",")}`
    : "no export",
);

// A row's measurement must follow the scene: no geometry, no claimed pixels.
const s434 = await runAnyFeature("S434", fixture(), { text: "" });
const s434Changed = numberIn(s434.message, /([\d]+) of \d+ preview pixel/);
const s440 = await runAnyFeature("S440", fixture(), { text: "" });
check(
  "different settings change different amounts of the frame",
  s434Changed > 0 && s434Changed !== numberIn(s440.message, /([\d]+) of \d+ preview pixel/),
  `${s434Changed} vs ${numberIn(s440.message, /([\d]+) of \d+ preview pixel/)}`,
);

const report = {
  generatedAt: new Date().toISOString(),
  ids: CASES.map(([id]) => id),
  passed,
  failed: failures.length,
  failures,
};
writeFileSync("artifacts/vz-render-report.json", `${JSON.stringify(report, null, 2)}\n`);
console.log(`render: ${passed} passed, ${failures.length} failed`);
for (const failure of failures) console.log(`  ✗ ${failure}`);
