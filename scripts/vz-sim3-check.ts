/**
 * Group H — simulation harness for the 39 rows and the new CPU solvers.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-sim3-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzsim3.mjs && node /tmp/vzsim3.mjs
 */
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
const s = await import("../src/lib/vz-sim3/engine");
const rows = await import("../src/lib/vz-sim3/rows");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const CASES: Array<[string, RegExp]> = [
  ["S312", /slider/],
  ["S452", /Baked \d+ frames/],
  ["S453", /Blend matrix/],
  ["S454", /Rain travelled/],
  ["S455", /CPU cloth/],
  ["S461", /Allocated \d+ density frames/],
  ["S462", /Slider at 25\/50\/75%/],
  ["S463", /Wind field over/],
  ["S464", /pinned rows tore/],
  ["S470", /Compressed/],
  ["S471", /Collision shell/],
  ["S477", /Played back/],
  ["S478", /weight stops/],
  ["S479", /wind speed/],
  ["S486", /Exported/],
  ["S487", /Stiffness 0\.35/],
  ["S490", /Spawned 40 agents/],
  ["S493", /Re-baked 6 frames/],
  ["S494", /shutter samples/],
  ["S495", /Turbulence 0/],
  ["S499", /Gait phase spread/],
  ["S876", /CPU cloth/],
  ["S877", /3D Eulerian grid/],
  ["S878", /Combustion released/],
  ["S885", /CPU cloth collision mesh/],
  ["S889", /exact Voronoi cells/],
  ["S896", /Volumetric density/],
  ["S902", /Two-phase 3D field/],
  ["S910", /CPU strand hair/],
  ["S928", /Heat LUT/],
  ["S935", /Combustion velocity field/],
  ["S942", /Self-collision/],
  ["S944", /Temperature shader LUT/],
  ["S958", /Fur strands/],
  ["S974", /corner pins/],
  ["S985", /Exact Voronoi pattern/],
  ["S990", /CPU cloth \+ fur frame/],
  ["S991", /Volumetric Eulerian fluid/],
  ["S992", /Smoke & fire mesh/],
];

check("group H has 39 ids", rows.SIM3_IDS.length === 39, String(rows.SIM3_IDS.length));
check("every id has a case", CASES.length === 39, String(CASES.length));

const byId = new Map(ALL_FEATURES.map((feature) => [feature.id, feature]));
for (const [id, pattern] of CASES) {
  const feature = byId.get(id);
  check(`${id} exists`, Boolean(feature));
  check(`${id} marked done`, feature?.status === "done", feature?.status ?? "missing");
  const out = await runAnyFeature(id, createAnimProject(`sim3 ${id}`));
  check(`${id} dispatcher ok`, out.ok, out.message);
  check(`${id} measured output`, pattern.test(out.message), out.message);
  check(`${id} not a refusal`, !/no solver|stored only|planned/i.test(out.message), out.message);
  check(`${id} source`, out.source === "engine" || out.source === "project", out.source);
  check(`${id} descriptive`, out.message.length > 40, out.message);
}

/* ── engine maths ─────────────────────────────────────────────────────── */

{
  const grid = s.createGrid3D(10, 10, 10);
  s.addDensity(grid, s.vec(5, 2, 5), 2, 2);
  grid.vy.fill(0.4);
  const report = s.simulateGrid3D(grid, { steps: 12, iterations: 20 });
  check("grid resolution is 3D", report.resolution === "10×10×10", report.resolution);
  check("projection lowers divergence", report.divergenceAfter <= report.divergenceBefore + 1e-6, `${report.divergenceBefore}→${report.divergenceAfter}`);
  check("grid keeps mass", report.mass > 0, String(report.mass));
  check("grid plume rises", report.plumeHeight > 0, String(report.plumeHeight));
  const mesh = s.densityMesh(grid, 0.05);
  check("density mesh has triangles", mesh.triangles > 0, String(mesh.triangles));
  check("density mesh indices valid", mesh.indices.every((index) => index >= 0 && index < mesh.vertices), String(mesh.vertices));
}

{
  const seeds = [{ x: 1, y: 1 }, { x: 3, y: 1 }, { x: 2, y: 3 }, { x: 0.5, y: 3.5 }];
  const voronoi = s.voronoiCells(seeds, 4, 4);
  check("voronoi has one cell per seed", voronoi.cells.length === seeds.length);
  check("voronoi tiles the bounds", Math.abs(voronoi.areaSum - 16) < 1e-6, String(voronoi.areaSum));
  check("voronoi cells are non-empty", voronoi.emptyCells === 0, String(voronoi.emptyCells));
  const fragment = s.voronoiFracture(voronoi.cells);
  check("fracture mass matches area × density", Math.abs(fragment.totalMass - 16 * 2.4) < 0.05, String(fragment.totalMass));
  check("fracture gives each cell inertia", fragment.fragments.every((piece) => piece.inertia > 0));
}

{
  const fluid = s.sphFluid3D(140, 16);
  check("sph stays stable", fluid.stable);
  check("sph has positive density", fluid.meanDensity > 0, String(fluid.meanDensity));
  check("sph reports bounded speed", fluid.maxSpeed < 400, String(fluid.maxSpeed));
  check("sph particles kept", fluid.particles === 140, String(fluid.particles));
}

{
  const hair = s.strandHair3D(6, 6, 20);
  check("hair length matches rest", Math.abs(hair.meanLength - 6 * 0.18) < 0.05, String(hair.meanLength));
  check("hair stretch small", hair.maxStretch < 0.25, String(hair.maxStretch));
  const fur = s.furShading(6, 60);
  check("fur highlight in range", fur.highlight >= 0 && fur.highlight <= 1, String(fur.highlight));
  check("fur AO in range", fur.ambientOcclusion > 0 && fur.ambientOcclusion < 1, String(fur.ambientOcclusion));
}

{
  const cloth = s.clothGrid(7, 7, 30, { tearAt: 0.01, stiffness: 0.95 });
  check("cloth tears at a low limit", cloth.tears > 0, String(cloth.tears));
  check("cloth reports sag", cloth.sag > 0, String(cloth.sag));
  const self = s.clothSelfCollision(9, 9, 20, 0.2);
  check("self collision resolves contacts", self.resolved > 0, String(self.resolved));
  check("self collision reduces penetration", self.maxPenetration < 0.2, String(self.maxPenetration));
}

{
  const cache = s.bakeGridCache(6, 3, 8);
  const pack = s.compressCache(cache);
  const playback = s.playbackCache(cache, pack);
  check("cache has frames", cache.frames.length === 6);
  check("cache compresses", pack.packedBytes < pack.rawBytes, `${pack.packedBytes}/${pack.rawBytes}`);
  check("cache playback exact", playback.exact);
  const again = s.bakeGridCache(6, 3, 8);
  const second = s.compressCache(again);
  check("bake is deterministic", second.packedBytes === pack.packedBytes && second.data.every((v, i) => v === pack.data[i]));
}

{
  const start = s.vec(1, 2, 3);
  const end = s.vec(5, -2, 0);
  check("blend endpoints exact", s.blendPhysicsPose(start, end, 0).error < 1e-9 && s.blendPhysicsPose(start, end, 1).error < 1e-9);
  check("blend midpoint averages", s.blendPhysicsPose(start, end, 0.5).blended.x === 3);
  const piston0 = s.pistonLinkage(2, 6, 0);
  const piston180 = s.pistonLinkage(2, 6, 180);
  check("piston stroke is 2r", Math.abs(piston0.position - piston180.position - 4) < 1e-6, `${piston0.position}→${piston180.position}`);
  check("piston position in range", piston0.position >= 4 && piston0.position <= 8, String(piston0.position));
  check("motion blur scales with shutter", s.motionBlur(6, 1, 10).maxPixels > s.motionBlur(3, 0.2, 10).maxPixels);
  check("wind gust stays bounded", Math.abs(s.windField(6, 1, 4).gust) <= 1);
  const rain = s.weatherParticles("rain", 120, 30, { wind: 2 });
  check("weather particles travel", rain.meanTravel > 0, String(rain.meanTravel));
  check("blackbody red at low heat", s.blackbodyRgb(900).r === 255);
  check("blackbody shifts at high heat", s.blackbodyRgb(9000).r >= 150 && s.blackbodyRgb(9000).b > 200);
}

{
  const loose = s.crowdSim3D(20, 50, { sync: 0 });
  const synced = s.crowdSim3D(20, 50, { sync: 0.3 });
  check("crowd sync reduces gait spread", synced.gaitSpread <= loose.gaitSpread, `${loose.gaitSpread}→${synced.gaitSpread}`);
  check("crowd path measured", loose.pathLength > 0, String(loose.pathLength));
}

console.log(`group H simulation: ${passed} passed, ${failures.length} failed`);
for (const failure of failures) console.log(`  ✗ ${failure}`);
if (failures.length) process.exitCode = 1;
else console.log("all group H checks passed");
