import * as mesh from "../src/lib/vz/engine/mesh";
import * as uv from "../src/lib/vz/engine/uv";
import * as color from "../src/lib/vz/engine/color";
import * as blend from "../src/lib/vz/engine/blend";
import * as raster from "../src/lib/vz/engine/raster";
import * as vector from "../src/lib/vz/engine/vector";
import * as brush from "../src/lib/vz/engine/brush";
import { HistoryStack } from "../src/lib/vz/engine/history";
import { runFeature } from "../src/lib/vz/run";
import { VZ_FEATURES, featureCounts } from "../src/lib/vz/registry";

let pass = 0;
let fail = 0;
const check = (name: string, cond: boolean, detail: string) => {
  if (cond) { pass++; console.log(`PASS  ${name}  ${detail}`); }
  else { fail++; console.log(`FAIL  ${name}  ${detail}`); }
};

const cube = (): mesh.Mesh => ({
  positions: [
    { x: -1, y: -1, z: -1 }, { x: 1, y: -1, z: -1 }, { x: 1, y: 1, z: -1 }, { x: -1, y: 1, z: -1 },
    { x: -1, y: -1, z: 1 }, { x: 1, y: -1, z: 1 }, { x: 1, y: 1, z: 1 }, { x: -1, y: 1, z: 1 },
  ],
  indices: [0,2,1, 0,3,2, 4,5,6, 4,6,7, 0,1,5, 0,5,4, 2,3,7, 2,7,6, 1,2,6, 1,6,5, 0,4,7, 0,7,3],
});

// ── mesh ──
const sub = mesh.catmullClark(cube());
// Catmull-Clark turns each triangle into 3 quads = 6 triangles.
check("catmullClark", sub.indices.length / 3 === 72, `${sub.indices.length / 3} tris (12 tris x 6, expect 72)`);

const dec = mesh.decimate(cube(), 8);
check("decimate", dec.indices.length / 3 <= 8 && dec.indices.length / 3 > 0, `${dec.indices.length / 3} tris (target 8)`);

const v0 = mesh.volume(cube());
const vTaubin = mesh.volume(mesh.taubinSmooth(cube(), 3));
const vLaplace = mesh.volume(mesh.taubinSmooth(cube(), 3, 0.5, 0));
check(
  "taubin preserves volume better than plain smoothing",
  vTaubin > vLaplace,
  `taubin ${vTaubin.toFixed(3)} vs laplacian ${vLaplace.toFixed(3)} (start ${v0.toFixed(3)})`,
);

const topo = mesh.validateTopology(cube());
check("topology", topo.triangles === 12 && topo.nonManifoldEdges === 0, `${topo.triangles} tris, ${topo.boundaryEdges} boundary`);

const tube = mesh.extrudeCurve([{ x:0,y:0,z:0 },{ x:1,y:1,z:0 },{ x:2,y:0,z:1 }], 0.2, 8);
check("extrudeCurve", tube.positions.length === 24 && tube.indices.length === 96, `${tube.positions.length} verts, ${tube.indices.length / 3} tris`);

check("scatter", mesh.scatterInstances(10, 5, 2).length === 10, "10 instances");
check("bounds", Math.abs(mesh.bounds(cube()).size.x - 2) < 1e-9, "size.x = 2");
check("normals", mesh.computeNormals(cube()).length === 8, "8 normals");

// ── uv ──
const box = uv.projectBox(cube());
check("uv box", box.faceUVs.length === 36, `${box.faceUVs.length} face UVs`);
check("uv seams", uv.detectSeams(cube(), 45).seamCount > 0, `${uv.detectSeams(cube(), 45).seamCount} seams`);
const packed = uv.packIslands([{ x:0,y:0,w:0.3,h:0.2 },{ x:0,y:0,w:0.25,h:0.4 }], 0.01);
check("uv pack", packed.occupancy > 0 && packed.occupancy <= 1, `occupancy ${packed.occupancy.toFixed(3)}`);
const dist = uv.uvDistortion(cube(), box);
check("uv distortion", dist.average >= 1, `avg ${dist.average.toFixed(2)}`);
check("texel density", uv.texelDensity(2048, 0.5, 2) === 512, `${uv.texelDensity(2048, 0.5, 2)} px/unit`);
check("udim", uv.udimTile({ u: 1.4, v: 0.3 }) === 1002, `tile ${uv.udimTile({ u: 1.4, v: 0.3 })}`);

// ── colour ──
const red = { r: 255, g: 0, b: 0 };
check("oklab roundtrip", color.rgbToHex(color.oklabToRgb(color.rgbToOklab(red))) === "#ff0000", "red preserved");
check("contrast", Math.abs(color.contrastRatio({ r:0,g:0,b:0 }, { r:255,g:255,b:255 }) - 21) < 0.05, "black/white = 21:1");
const mid = color.mixOklab({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }, 0.5);
check("oklab mix", mid.r > 90 && mid.r < 140, `50% black/white in OKLab -> r=${mid.r.toFixed(1)}`);
check("kelvin", color.kelvinToRgb(6500).r === 255, "6500K is warm-white");
const clipped = color.fitToGamut({ r: 300, g: -20, b: 100 });
check("gamut", clipped.rgb.r === 255 && clipped.rgb.g === 0 && clipped.clipped > 0, `clipped ${clipped.clipped.toFixed(2)}`);

// ── blend ──
check("blend modes", blend.BLEND_MODES.length === 16, `${blend.BLEND_MODES.length} modes`);
const base = raster.emptyRaster(2, 2);
for (let i = 0; i < 4; i++) { base.data[i * 4] = 128; base.data[i * 4 + 1] = 128; base.data[i * 4 + 2] = 128; base.data[i * 4 + 3] = 255; }
const layer = raster.emptyRaster(2, 2);
for (let i = 0; i < 4; i++) { layer.data[i * 4] = 200; layer.data[i * 4 + 1] = 200; layer.data[i * 4 + 2] = 200; layer.data[i * 4 + 3] = 255; }
const comp = blend.compositeLayers(base, layer, "multiply", 1);
check("multiply", Math.abs((comp.data[0] ?? 0) - 100) <= 1, `128 x 200 (overflow) -> ${comp.data[0]} (expect ~100)`);

// ── raster ──
const rr = raster.emptyRaster(16, 16);
for (let i = 0; i < 16; i++) { const o = ((i * 16) + i) * 4; rr.data[o + 3] = 255; }
check("hatch", raster.hatchStrokes(100, 100, 10, Math.PI/4, 1).length > 0, "strokes generated");
check("paper grain", raster.paperGrain(32, 32, 3, 0.2).length === 1024, "1024 samples");
const mask = new Uint8Array(16 * 16);
for (let i = 0; i < 16; i++) mask[i * 16 + i] = 1;
check("traceMask", vector.traceMask(mask, 16, 16).length >= 1, `${vector.traceMask(mask, 16, 16).length} contours`);

// ── brush ──
const spec = { ...brush.DEFAULT_BRUSH, size: 10 };
const stamps = brush.sampleStroke([{ x:0,y:0,pressure:1 },{ x:50,y:0,pressure:1 }], spec);
check("brush stamps", stamps.length > 10, `${stamps.length} stamps`);
const cov = brush.rasterizeStamps(stamps, 64, 32, spec);
check("brush paint", cov.reduce((n, v) => n + (v > 0 ? 1 : 0), 0) > 50, "coverage produced");

// ── history ──
const h = new HistoryStack<number>(5);
h.push(1, "a"); h.push(2, "b"); h.undo();
check("history undo", h.current()?.snapshot === 1, `current ${String(h.current()?.snapshot)}`);

// ── registry + dispatch ──
check("registry size", VZ_FEATURES.length === 150, `${VZ_FEATURES.length} features`);
const ids = new Set(VZ_FEATURES.map((f) => f.id));
check("registry ids", ids.size === 150, `${ids.size} unique ids`);
const counts = featureCounts();
check("status counts", counts.done + counts.partial + counts.config + counts.planned === 150, JSON.stringify(counts));

let runnable = 0;
let broken: string[] = [];
for (const f of VZ_FEATURES) {
  if (f.status !== "done" && f.status !== "partial") continue;
  const out = runFeature(f.id);
  if (out.ok) runnable++;
  else if (f.status === "done") broken.push(`${f.id}: ${out.message}`);
}
check("done features run", broken.length === 0, `${runnable} runnable, failures: ${broken.join("; ") || "none"}`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
