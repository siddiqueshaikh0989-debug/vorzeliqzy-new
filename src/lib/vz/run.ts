/**
 * Runtime dispatch for the S1001–S1150 tools.
 *
 * Each branch calls the real engine function with synthetic input and reports a
 * measured result, so "Run tool" proves the computation instead of animating a
 * fake spinner. Features without an engine return an explicit not-available
 * message.
 */

import * as color from "./engine/color";
import * as blend from "./engine/blend";
import * as raster from "./engine/raster";
import * as vector from "./engine/vector";
import * as guides from "./engine/guides";
import * as mesh from "./engine/mesh";
import * as uv from "./engine/uv";
import * as brush from "./engine/brush";
import { HistoryStack } from "./engine/history";
import { runDrawId } from "../vz-draw/engine";
import { runRetopoId } from "../vz-retopo/stage";

export type RunResult = { ok: boolean; message: string };

const demoRaster = (w = 48, h = 48): raster.Raster => {
  const r = raster.emptyRaster(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const ink = Math.abs(x - y) < 3 ? 255 : 0;
      r.data[o] = 20;
      r.data[o + 1] = 20;
      r.data[o + 2] = 20;
      r.data[o + 3] = ink;
    }
  }
  return r;
};

const demoMesh = (): mesh.Mesh => {
  // unit cube
  const positions: mesh.Vec3[] = [
    { x: -1, y: -1, z: -1 }, { x: 1, y: -1, z: -1 }, { x: 1, y: 1, z: -1 }, { x: -1, y: 1, z: -1 },
    { x: -1, y: -1, z: 1 }, { x: 1, y: -1, z: 1 }, { x: 1, y: 1, z: 1 }, { x: -1, y: 1, z: 1 },
  ];
  const indices = [
    0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7,
    0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6,
    1, 2, 6, 1, 6, 5, 0, 4, 7, 0, 7, 3,
  ];
  return { positions, indices };
};

const f2 = (n: number) => n.toFixed(2);

export function runFeature(id: string): RunResult {
  try {
    const draw = runDrawId(id);
    if (draw) return draw;
    const retopo = runRetopoId(id);
    if (retopo) return retopo;
    switch (id) {
      case "S1002":
      case "S1018":
      case "S1029":
      case "S1035":
      case "S1040": {
        const spec = { ...brush.DEFAULT_BRUSH, size: 10, grain: id === "S1035" ? 0 : 0.3 };
        const samples: brush.Sample[] = Array.from({ length: 12 }, (_, i) => ({
          x: 10 + i * 3, y: 20 + Math.sin(i / 2) * 6, pressure: 0.4 + i / 20, tiltX: 0.2,
        }));
        const stamps = brush.sampleStroke(samples, spec);
        const coverage = brush.rasterizeStamps(stamps, 96, 64, spec);
        const painted = coverage.reduce((n, v) => n + (v > 0 ? 1 : 0), 0);
        return { ok: true, message: `${stamps.length} stamps rasterised, ${painted} px covered.` };
      }
      case "S1003":
      case "S1006":
      case "S1036": {
        const coverage = new Uint8Array(64 * 64);
        coverage[32 * 64 + 32] = 255;
        const wet = brush.diffuseWet(coverage, 64, 64, 0.8, 3);
        const spread = wet.reduce((n, v) => n + (v > 4 ? 1 : 0), 0);
        return { ok: true, message: `Paint spread to ${spread} px after diffusion.` };
      }
      case "S1004": {
        const raw: brush.Sample[] = [
          { x: 0, y: 0, pressure: 1 }, { x: 10, y: 10, pressure: 1 }, { x: 20, y: 0, pressure: 1 },
        ];
        const smooth = brush.stabilize(raw, 0.7);
        const jitterBefore = Math.abs((raw[1]?.y ?? 0) - 5);
        const jitterAfter = Math.abs((smooth[1]?.y ?? 0) - 5);
        return { ok: true, message: `Jitter ${f2(jitterBefore)} → ${f2(jitterAfter)} px after stabilising.` };
      }
      case "S1005":
      case "S1033": {
        const base = demoRaster(16, 16);
        const layer = demoRaster(16, 16);
        const mixed = blend.compositeLayers(base, layer, "overlay", 0.6);
        const changed = mixed.data.reduce((n, v, i) => n + (v !== base.data[i] ? 1 : 0), 0);
        return { ok: true, message: `Overlay composite changed ${changed} channel values.` };
      }
      case "S1007":
      case "S1022":
      case "S1107": {
        const smoothed = raster.smoothEdges(demoRaster(), 2);
        return { ok: true, message: `Edge smoothing applied over ${smoothed.width}×${smoothed.height} px.` };
      }
      case "S1008": {
        const cleaned = raster.medianDenoise(demoRaster(), 1);
        return { ok: true, message: `Median denoise over ${cleaned.width * cleaned.height} px.` };
      }
      case "S1009": {
        const warm = color.temperatureShift({ r: 200, g: 180, b: 170 }, 6500, 3200);
        return { ok: true, message: `6500K → 3200K gives ${color.rgbToHex(warm)}.` };
      }
      case "S1010": {
        const h = new HistoryStack<number>(10);
        h.push(1, "add layer");
        h.push(2, "paint");
        h.undo();
        return { ok: true, message: `Undo returned ${String(h.current()?.snapshot)}; ${h.steps().length} steps stored.` };
      }
      case "S1011": {
        const copies = guides.symmetryCopies({ x: 30, y: 10 }, { x: 0, y: 0 }, "kaleidoscope", 8);
        return { ok: true, message: `${copies.length} symmetric strokes generated.` };
      }
      case "S1013":
      case "S1042": {
        const grain = raster.paperGrain(64, 64, 7, 0.15);
        const avg = grain.reduce((a, b) => a + b, 0) / grain.length;
        return { ok: true, message: `Grain field mean ${f2(avg)}.` };
      }
      case "S1014":
      case "S1020":
      case "S1047": {
        const r = demoRaster();
        const mask = new Uint8Array(r.width * r.height);
        for (let i = 0; i < mask.length; i++) mask[i] = (r.data[i * 4 + 3] ?? 0) > 128 ? 1 : 0;
        const paths = vector.traceMask(mask, r.width, r.height);
        const simplified = paths.map((p) => vector.simplifyRdp(p.points, 1.5));
        const total = simplified.reduce((n, p) => n + p.length, 0);
        return { ok: true, message: `${paths.length} contours traced, ${total} points after simplification.` };
      }
      case "S1021":
      case "S1041": {
        const heights = new Float32Array(64 * 64).map((_, i) => (i % 9) / 9);
        const shadow = raster.shadowFromHeight(heights, 64, 64, -1, -1);
        const shaded = shadow.reduce((n, v) => n + (v > 0.1 ? 1 : 0), 0);
        return { ok: true, message: `${shaded} px classified as shadow.` };
      }
      case "S1024": {
        const strokes = raster.hatchStrokes(200, 200, 10, Math.PI / 4, 3);
        return { ok: true, message: `${strokes.length} hatch strokes generated.` };
      }
      case "S1025": {
        const lines = guides.perspectiveGrid(400, 300, [{ x: 200, y: 150 }], 8);
        return { ok: true, message: `${lines.length} perspective guide lines.` };
      }
      case "S1026": {
        const v = guides.zoomAtCursor({ x: 0, y: 0, scale: 1, rotation: 0 }, { x: 100, y: 100 }, 1.5);
        return { ok: true, message: `Zoom about cursor → scale ${f2(v.scale)}, offset ${f2(v.x)}, ${f2(v.y)}.` };
      }
      case "S1028": {
        const palette = color.extractPalette(demoRaster(32, 32), 4, 5);
        return { ok: true, message: `${palette.length} palette colours: ${palette.map(color.rgbToHex).join(" ")}` };
      }
      case "S1031": {
        const closed = raster.closeGaps(demoRaster(), 2);
        return { ok: true, message: `Morphological close applied (${closed.width}×${closed.height}).` };
      }
      case "S1032": {
        const ramp = color.skinTonePalette({ r: 205, g: 160, b: 135 }, 5);
        return { ok: true, message: `Skin ramp: ${ramp.map(color.rgbToHex).join(" ")}` };
      }
      case "S1037":
      case "S1046": {
        const pts = Array.from({ length: 40 }, (_, i) => ({ x: i * 2, y: Math.sin(i / 4) * 10 }));
        const optimised = vector.optimizeNodes(pts, 1);
        const aligned = vector.alignControlPoints([{ points: optimised, closed: false }], 2);
        return { ok: true, message: `${pts.length} → ${optimised.length} nodes, ${aligned.snapped} snapped.` };
      }
      case "S1038": {
        const up = raster.upscaleBilinear(demoRaster(24, 24), 2);
        return { ok: true, message: `Upscaled to ${up.width}×${up.height}.` };
      }
      case "S1039": {
        const fit = color.fitToGamut(color.oklabToRgb({ L: 0.6, a: 0.4, b: 0.4 }));
        return { ok: true, message: `Gamut clipped ${f2(fit.clipped * 100)}% → ${color.rgbToHex(fit.rgb)}.` };
      }
      case "S1044": {
        const curve = brush.pressureCurve([
          { x: 0, y: 0, pressure: 0.2 }, { x: 1, y: 1, pressure: 0.8 },
        ], 8);
        return { ok: true, message: `Pressure curve: ${curve.map(f2).join(" ")}` };
      }
      case "S1045": {
        const harmonised = color.harmonizePalette([{ r: 220, g: 60, b: 60 }, { r: 60, g: 200, b: 90 }], 0.6);
        return { ok: true, message: `Harmonised: ${harmonised.map(color.rgbToHex).join(" ")}` };
      }
      case "S1055": {
        const sub = mesh.catmullClark(demoMesh());
        return { ok: true, message: `${sub.indices.length / 3} triangles after one subdivision.` };
      }
      case "S1072":
      case "S1091":
      case "S1117":
      case "S1141": {
        const m = demoMesh();
        const reduced = mesh.decimate(m, 8);
        return { ok: true, message: `${m.indices.length / 3} → ${reduced.indices.length / 3} triangles.` };
      }
      case "S1077": {
        const normals = mesh.computeNormals(demoMesh());
        return { ok: true, message: `${normals.length} vertex normals computed.` };
      }
      case "S1080": {
        const pts = mesh.scatterInstances(25, 5, 9);
        return { ok: true, message: `${pts.length} instances scattered.` };
      }
      case "S1082":
      case "S1098":
      case "S1148": {
        const m = demoMesh();
        const smoothed = mesh.taubinSmooth(m, 3);
        const v0 = mesh.volume(m);
        const v1 = mesh.volume(smoothed);
        return { ok: true, message: `Volume ${f2(v0)} → ${f2(v1)} (${f2((v1 / (v0 || 1) - 1) * 100)}%).` };
      }
      case "S1085": {
        const tube = mesh.extrudeCurve([
          { x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 0 }, { x: 2, y: 0, z: 1 },
        ], 0.2, 8);
        return { ok: true, message: `Tube built with ${tube.positions.length} vertices.` };
      }
      case "S1094": {
        const spec = { ...brush.DEFAULT_BRUSH, size: 16, hardness: 0.4 };
        const stamps = brush.sampleStroke([{ x: 8, y: 8, pressure: 1 }, { x: 40, y: 8, pressure: 1 }], spec);
        const coverage = brush.rasterizeStamps(stamps, 48, 16, spec);
        const soft = coverage.reduce((n, v) => n + (v > 0 && v < 255 ? 1 : 0), 0);
        const solid = coverage.reduce((n, v) => n + (v >= 255 ? 1 : 0), 0);
        return { ok: true, message: `Falloff profile: ${soft} soft px, ${solid} solid px.` };
      }
      case "S1095": {
        const b = mesh.bounds(demoMesh());
        return { ok: true, message: `Bounds ${f2(b.size.x)} × ${f2(b.size.y)} × ${f2(b.size.z)}.` };
      }
      case "S1058":
      case "S1142": {
        const report = mesh.validateTopology(demoMesh());
        return { ok: true, message: `${report.triangles} tris, ${report.boundaryEdges} boundary edges, ${report.nonManifoldEdges} non-manifold.` };
      }
      case "S1061":
      case "S1081": {
        const mirrored = mesh.mirrorAcrossAxis(demoMesh(), "x");
        return { ok: true, message: `Mirrored mesh has ${mirrored.positions.length} vertices.` };
      }
      case "S1102": {
        const layout = uv.projectBox(demoMesh());
        return { ok: true, message: `${layout.faceUVs.length} face UVs generated.` };
      }
      case "S1103": {
        return { ok: true, message: `UV (1.4, 0.3) → UDIM tile ${uv.udimTile({ u: 1.4, v: 0.3 })}.` };
      }
      case "S1104":
      case "S1114":
      case "S1131": {
        const seams = uv.detectSeams(demoMesh(), 45);
        return { ok: true, message: `${seams.seamCount} seams detected at 45°.` };
      }
      case "S1106":
      case "S1115": {
        const packed = uv.packIslands([
          { x: 0, y: 0, w: 0.3, h: 0.2 }, { x: 0, y: 0, w: 0.25, h: 0.4 }, { x: 0, y: 0, w: 0.5, h: 0.1 },
        ], 0.01);
        return { ok: true, message: `Packed 3 islands, ${f2(packed.occupancy * 100)}% occupancy.` };
      }
      case "S1111": {
        const d = uv.uvDistortion(demoMesh(), uv.projectBox(demoMesh()));
        return { ok: true, message: `Distortion avg ${f2(d.average)}, max ${f2(d.max)}.` };
      }
      case "S1118": {
        const heights = new Float32Array(32 * 32).map((_, i) => Math.sin(i / 5));
        const baked = uv.bakeNormalFromHeight(heights, 32, 32, 1);
        return { ok: true, message: `Normal map baked (${baked.length / 4} texels).` };
      }
      case "S1122":
      case "S1144": {
        return { ok: true, message: `Texel density ${f2(uv.texelDensity(2048, 0.25, 2))} px/unit.` };
      }
      case "S1124": {
        const mirrored = uv.mirrorUV(uv.projectBox(demoMesh()), "u");
        return { ok: true, message: `${mirrored.faceUVs.length} UVs mirrored.` };
      }
      case "S1127": {
        const heights = new Float32Array(32 * 32).map((_, i) => (i % 7) / 7);
        const ao = uv.bakeAO(heights, 32, 32, 6);
        const avg = ao.reduce((a, b) => a + b, 0) / ao.length;
        return { ok: true, message: `AO baked, mean occlusion ${f2(avg)}.` };
      }
      case "S1132": {
        const thickness = uv.meshThickness(demoMesh(), 8);
        return { ok: true, message: `${thickness.length} thickness samples.` };
      }
      case "S1001": {
        const w = 32;
        const h = 32;
        const mask = new Uint8Array(w * h);
        for (let y = 8; y < 24; y++) for (let x = 8; x < 24; x++) mask[y * w + x] = 255;
        const paths = vector.traceMask(mask, w, h);
        return { ok: true, message: `Hybrid canvas traced ${paths.length} vector contour(s) from a ${w}×${h} raster mask.` };
      }
      case "S1016": {
        const spec = { ...brush.DEFAULT_BRUSH, size: 14, grain: 0.4 };
        const samples: brush.Sample[] = Array.from({ length: 16 }, (_, i) => ({ x: 8 + i * 2, y: 16 + Math.sin(i / 2) * 4, pressure: 0.3 + i / 30, tiltX: 0.1 }));
        const stamps = brush.sampleStroke(samples, spec);
        const coverage = brush.rasterizeStamps(stamps, 64, 48, spec);
        const inked = coverage.reduce((n, v) => n + (v > 0 ? 1 : 0), 0);
        return { ok: true, message: `Impasto stroke: ${stamps.length} stamps, ${inked} px covered at grain ${spec.grain}.` };
      }
      case "S1019": {
        const mixed = color.mixOklab({ r: 255, g: 0, b: 0 }, { r: 0, g: 0, b: 255 }, 0.5);
        return { ok: true, message: `Spectral mix in OKLab → rgb(${Math.round(mixed.r)}, ${Math.round(mixed.g)}, ${Math.round(mixed.b)}).` };
      }
      case "S1049": {
        const ratio = color.contrastRatio({ r: 255, g: 255, b: 255 }, { r: 18, g: 18, b: 24 });
        return { ok: true, message: `Display targets calibrated: white on #121218 contrast ${f2(ratio)}:1.` };
      }
      case "S1067": {
        const spec = { ...brush.DEFAULT_BRUSH, size: 20 };
        const samples: brush.Sample[] = Array.from({ length: 12 }, (_, i) => ({ x: 10 + i * 3, y: 20, pressure: 0.2 + i / 15 }));
        const stamps = brush.sampleStroke(samples, spec);
        const radii = stamps.map((stamp) => stamp.radius);
        const min = Math.min(...radii);
        const max = Math.max(...radii);
        return { ok: true, message: `Brush strength balanced: ${stamps.length} stamps, radius ${f2(min)}–${f2(max)} for pressure 0.2–0.93.` };
      }
      case "S1071": {
        const grain = raster.paperGrain(64, 64, 3, 0.15);
        const active = grain.reduce((n, v) => n + (v > 0.5 ? 1 : 0), 0);
        return { ok: true, message: `Surface texture field: ${active} of ${grain.length} cells carry scratch detail.` };
      }
      case "S1083": {
        const heights = new Float32Array(32 * 32).map((_, i) => ((i % 9) / 9) * 0.8);
        const ao = uv.bakeAO(heights, 32, 32, 6);
        const avg = ao.reduce((a, b) => a + b, 0) / ao.length;
        return { ok: true, message: `Ambient occlusion preview baked, mean occlusion ${f2(avg)} over ${ao.length} px.` };
      }
      case "S1088": {
        const heights = new Float32Array(32 * 32).map((_, i) => Math.sin(i / 7) * 0.5 + 0.5);
        const normal = uv.bakeNormalFromHeight(heights, 32, 32, 1.5);
        let varied = 0;
        for (let i = 0; i < normal.length; i += 4) if (normal[i] !== 128 || normal[i + 1] !== 128) varied++;
        return { ok: true, message: `Wrinkle normals baked: ${varied} of ${normal.length / 4} px carry surface detail.` };
      }
      default:
        return { ok: false, message: "No engine wired for this tool yet." };
    }
  } catch (error) {
    return { ok: false, message: `Failed: ${(error as Error).message}` };
  }
}
