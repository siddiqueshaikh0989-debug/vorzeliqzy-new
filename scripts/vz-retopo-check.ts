/**
 * S1101–S1150 — UV / retopology harness.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-retopo-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzretopo.mjs && node /tmp/vzretopo.mjs
 *
 * Runs every planned id through the real dispatcher and then checks the
 * underlying engine numbers, so a handler that returns a status line without
 * computing anything fails here.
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
const { runFeature } = await import("../src/lib/vz/run");
const r = await import("../src/lib/vz-retopo/engine");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const CASES: Array<[id: string, pattern: RegExp]> = [
  ["S1101", /quads/],
  ["S1105", /mean error/],
  ["S1108", /poles/],
  ["S1109", /classifies/],
  ["S1110", /vault stored 3 versions/],
  ["S1112", /bands/],
  ["S1113", /island/],
  ["S1116", /residual/],
  ["S1119", /overlay rendered/],
  ["S1120", /quads around 3 landmarks/],
  ["S1121", /quads/],
  ["S1123", /OBJ \d+ bytes/],
  ["S1125", /budget/],
  ["S1126", /area/],
  ["S1128", /finger chains/],
  ["S1129", /distortion/],
  ["S1130", /spread/],
  ["S1133", /normal error/],
  ["S1134", /4 limbs/],
  ["S1135", /rotation error/],
  ["S1136", /paired/],
  ["S1137", /loop vertices/],
  ["S1138", /px/],
  ["S1139", /UDIM/],
  ["S1140", /vertices moved/],
  ["S1143", /pin error/],
  ["S1145", /UDIM tiles/],
  ["S1146", /coverage/],
  ["S1147", /planar panels/],
  ["S1149", /UV0/],
  ["S1150", /pipeline/],
];

const features = new Map(ALL_FEATURES.map((feature) => [feature.id, feature]));

for (const [id, pattern] of CASES) {
  const feature = features.get(id);
  check(`${id} exists`, Boolean(feature));
  check(`${id} marked done`, feature?.status === "done", feature?.status ?? "missing");
  const direct = runFeature(id);
  check(`${id} runFeature ok`, direct.ok, direct.message);
  check(`${id} measured output`, pattern.test(direct.message), direct.message);
  check(
    `${id} not a refusal`,
    !/No engine|planned|not implemented yet/i.test(direct.message),
    direct.message,
  );
  const viaAll = await runAnyFeature(id, null);
  check(`${id} dispatcher ok without project`, viaAll.ok, viaAll.message);
  check(`${id} dispatcher source`, viaAll.source === "engine", viaAll.source);
  check(`${id} unique message`, viaAll.message.length > 40, viaAll.message);
}

/* ── engine-level invariants ── */
const capsule = (segments: number, rings: number, bump = 0) => {
  const positions: Array<{ x: number; y: number; z: number }> = [];
  for (let row = 0; row <= rings; row += 1) {
    const y = -1 + (2 * row) / rings;
    const radius =
      (row === 0 || row === rings ? 0.98 : 1) + Math.sin((row / rings) * Math.PI) * bump;
    for (let s = 0; s < segments; s += 1) {
      const angle = (s / segments) * Math.PI * 2;
      positions.push({ x: Math.cos(angle) * radius, y, z: Math.sin(angle) * radius });
    }
  }
  const indices: number[] = [];
  for (let row = 0; row < rings; row += 1) {
    for (let s = 0; s < segments; s += 1) {
      const a = row * segments + s;
      const b = row * segments + ((s + 1) % segments);
      const c = (row + 1) * segments + s;
      const d = (row + 1) * segments + ((s + 1) % segments);
      indices.push(a, b, d, a, d, c);
    }
  }
  return { positions, indices };
};

const low = capsule(12, 4);
const high = capsule(24, 10, 0.07);

const quad = r.autoQuadRemesh(low, 8);
check("quad remesh emits quads", quad.mesh.quads.length > 100, String(quad.mesh.quads.length));
check(
  "quad remesh has vertices",
  quad.mesh.positions.length > 50,
  String(quad.mesh.positions.length),
);
check(
  "quad remesh occupancy sane",
  quad.occupancy > 0.01 && quad.occupancy < 1,
  String(quad.occupancy),
);
check(
  "quad remesh every quad has 4 distinct indices",
  quad.mesh.quads.every((q) => new Set(q).size === 4),
);

const projection = r.projectHighToLow(low, high);
check(
  "projection moves vertices",
  projection.meanError > 0 && projection.meanError < 1,
  String(projection.meanError),
);
check("projection max >= mean", projection.maxError >= projection.meanError);
check("projection keeps topology", projection.projected.indices.length === low.indices.length);

const poles = r.reducePoles(high, 6);
check(
  "pole reduction does not increase poles",
  poles.polesAfter <= poles.polesBefore,
  `${poles.polesBefore}→${poles.polesAfter}`,
);
check("pole reduction keeps geometry", poles.mesh.indices.length > 0);

const guide = r.retopoGuide(low);
check("guide classifies", ["organic", "hard-surface", "mixed"].includes(guide.classification));
check("guide budget positive", guide.quadBudget > 0, String(guide.quadBudget));

const flow = r.animationAwareFlow(low, { x: 0, y: 1, z: 0 }, 8);
check(
  "flow improves axis alignment",
  flow.alignmentAfter <= flow.alignmentBefore,
  `${flow.alignmentBefore}→${flow.alignmentAfter}`,
);
check("flow moves vertices", flow.moved > 0, String(flow.moved));

const layout = r.boxLayout(low);
const groups = r.groupIslands(layout, r.faceNormals(low));
check("island grouping returns groups", groups.count >= 1, String(groups.count));
check(
  "island faces cover every face",
  groups.groups.reduce((n, g) => n + g.faces.length, 0) === layout.faceUVs.length / 3,
);
check(
  "islands carry materials",
  groups.groups.every((g) => g.material >= 0 && g.material <= 2),
);

const snap = r.snapToSurface(
  low.positions.map((v) => ({ x: v.x * 1.1, y: v.y + 0.05, z: v.z * 1.1 })),
  high,
);
check("snap reduces residual to the surface", snap.maxResidual < 0.2, String(snap.maxResidual));

const overlay = r.uvOverlay(layout, 128);
check("overlay draws pixels", overlay.coverage > 0, String(overlay.coverage));
check("overlay buffer sized", overlay.pixels.length === 128 * 128 * 4);

const face = r.faceRetopology([{ name: "eye", center: { x: 0, y: 0, z: 0 }, radius: 0.2 }], 3, 8);
check("face retopo quads = rings × segments", face.quads === 24, String(face.quads));

const poly = r.polyDraw(
  Array.from({ length: 6 }, (_, i) => ({ x: i * 0.2, y: 0, z: 0 })),
  Array.from({ length: 6 }, (_, i) => ({ x: i * 0.2, y: 0, z: 0.3 })),
);
check("poly draw quads = points - 1", poly.quads === 5, String(poly.quads));
check("poly draw area positive", poly.area > 0, String(poly.area));

const obj = r.exportLayoutText(layout, "obj");
const svg = r.exportLayoutText(layout, "svg");
check("obj export has vt lines", /^vt /m.test(obj.text));
check("svg export closes paths", svg.text.includes("</svg>") && svg.text.includes("Z"));

const density = r.curvatureDensity(high, 2000);
check(
  "curvature scale positive",
  density.perVertex.every((v) => v >= 0.5 && v <= 4),
);
check("curvature budget positive", density.totalBudget > 0);

const edit = r.editIsland(layout, groups.groups[0]?.faces ?? [], { rotate: 90, scale: 2 });
check(
  "island scale doubles area",
  Math.abs(edit.areaAfter / Math.max(1e-9, edit.areaBefore) - 4) < 0.2,
  `${edit.areaBefore}→${edit.areaAfter}`,
);

const hand = r.handRetopology(
  [Array.from({ length: 4 }, (_, i) => ({ x: 0, y: i * 0.2, z: 0 }))],
  3,
  6,
);
check("hand quads = segments per joint", hand.quads === 3 * 3 * 6, String(hand.quads));

const cloth = r.clothUnwrap(12, 5, 0.6);
check("cloth unwrap distortion >= 1", cloth.distortion >= 1, String(cloth.distortion));
check("cloth unwrap has UVs", cloth.layout.faceUVs.length > 0);

const harmonised = r.harmonizeLayouts(
  [
    { name: "a", layout, worldArea: 10 },
    { name: "b", layout, worldArea: 2 },
  ],
  512,
);
check(
  "harmonise shrinks spread",
  harmonised.spreadAfter < harmonised.spreadBefore,
  `${harmonised.spreadBefore}→${harmonised.spreadAfter}`,
);
check("harmonise reports both scales", harmonised.scales.length === 2);

const preview = r.projectionPreview(low, high, 48);
check(
  "projection preview draws",
  preview.coverageLow > 0 && preview.coverageHigh > 0,
  `${preview.coverageLow}/${preview.coverageHigh}`,
);
check(
  "projection preview angle finite",
  Number.isFinite(preview.meanAngle) && preview.meanAngle <= 180,
);

const quantised = r.quantizeIslandTransform(layout, groups.groups[0]?.faces ?? [], 90);
check(
  "quantise rotation within half step",
  quantised.rotationError <= 45,
  String(quantised.rotationError),
);

const symmetry = r.symmetrySync(low, 0.05);
check("symmetry pairs mirrored vertices", symmetry.pairs > 0, String(symmetry.pairs));
check(
  "symmetry reduces mismatch",
  symmetry.maxMismatchAfter <= symmetry.maxMismatchBefore,
  `${symmetry.maxMismatchBefore}→${symmetry.maxMismatchAfter}`,
);

const chamfer = r.chamferRetopo(low, 25);
check("chamfer finds sharp edges", chamfer.sharpEdges > 0, String(chamfer.sharpEdges));
check(
  "chamfer adds triangles",
  chamfer.trianglesAfter > chamfer.trianglesBefore,
  `${chamfer.trianglesBefore}→${chamfer.trianglesAfter}`,
);

const res = r.matchTextureResolution([{ name: "a", uvArea: 0.5, worldArea: 4 }], 256);
check(
  "texture size is power of two",
  res.sizes.every((s) => (s.size & (s.size - 1)) === 0),
  JSON.stringify(res.sizes),
);
check("texture memory positive", res.totalMb > 0);

const udim = r.synthesizeUdimTiles(4, 16);
check("udim tile ids start at 1001", udim.tiles[0]?.tile === 1001);
check("udim tiles are distinct", new Set(udim.tiles.map((t) => t.tile)).size === 4);
check(
  "udim mean in range",
  udim.tiles.every((t) => t.mean > 0 && t.mean < 1),
  JSON.stringify(udim.tiles.map((t) => t.mean)),
);
check("udim bytes = tiles × pixels", udim.totalBytes === 4 * 16 * 16 * 4);

const detail = r.projectSculptDetail(low, high);
check("sculpt transfer moves detail", detail.transferred > 0, String(detail.transferred));
check("sculpt transfer max positive", detail.maxDisplacement > 0);

const pinned = r.pinAndRelax(layout, groups.groups[0]?.faces.slice(0, 2) ?? [], 24);
check("pinned UVs do not move", pinned.pinError < 1e-9, String(pinned.pinError));
check("relaxation moves unpinned UVs", pinned.moved > 0, String(pinned.moved));

const organised = r.organizeLayouts(
  [
    { name: "a", area: 0.4 },
    { name: "b", area: 0.2 },
    { name: "c", area: 0.2 },
  ],
  2,
);
check("organiser assigns tiles", organised.assignments.length === 3);
check(
  "organiser keeps UVs in 0–1",
  organised.assignments.every((a) => a.u >= 0 && a.u <= 1),
);

const colours = r.bakeVertexColors(
  low,
  low.positions.map((v) => ({
    r: Math.round((v.x + 1) * 127),
    g: 128,
    b: Math.round((v.z + 1) * 127),
  })),
  32,
);
check("vertex bake fills texels", colours.coverage > 0.05, String(colours.coverage));
check("vertex bake mean in range", colours.mean.g >= 0 && colours.mean.g <= 255);

const panels = r.panelSegmentation(low);
check("panel segmentation finds panels", panels.count > 0, String(panels.count));
check(
  "panel faces cover mesh",
  panels.panels.reduce((n, p) => n + p.faces, 0) === low.indices.length / 3,
);

const layered = r.multiLayerUv(low);
check("multi-layer returns two sets", layered.sets.length === 2);
check(
  "second UV set in bounds",
  (layered.sets[1]?.outOfBounds ?? 1) === 0,
  JSON.stringify(layered.sets),
);

console.log(`vz-retopo-check: ${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const failure of failures) console.log(`  FAIL ${failure}`);
  process.exit(1);
}
