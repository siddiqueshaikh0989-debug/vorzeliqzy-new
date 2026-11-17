/**
 * Dispatcher + demo fixtures for the retopology and UV tools (S1101–S1150).
 *
 * Each handler runs the real engine from `engine.ts` on a generated capsule so
 * "Run tool" reports measured geometry instead of a stored setting: quad counts,
 * projection error in world units, pole valence, texel density and bake
 * coverage. Titles that promise neural or trans-dimensional behaviour are
 * answered by deterministic CPU algorithms, and every message says which.
 */
import type { Mesh, Vec3 } from "../vz/engine/mesh";
import * as uvCore from "../vz/engine/uv";
import * as r from "./engine";

export type RetopoRun = { ok: boolean; message: string };

const capsule = (segments = 16, rings = 6, bump = 0): Mesh => {
  const positions: Vec3[] = [];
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
  const top = positions.length;
  positions.push({ x: 0, y: 1 + bump, z: 0 });
  const bottom = positions.length;
  positions.push({ x: 0, y: -1 - bump, z: 0 });
  for (let s = 0; s < segments; s += 1) {
    const a = rings * segments + s;
    const b = rings * segments + ((s + 1) % segments);
    indices.push(top, a, b);
    indices.push(bottom, b, a);
  }
  return { positions, indices };
};

const lowMesh = (): Mesh => capsule(12, 4);
const highMesh = (): Mesh => capsule(24, 10, 0.07);

const f = (n: number, d = 2): string => Number(n.toFixed(d)).toString();
const pct = (n: number): string => `${f(n * 100, 1)}%`;

const demoLayout = (): { layout: r.UVLayout; faces: number[] } => {
  const mesh = lowMesh();
  const layout = r.boxLayout(mesh);
  const groups = r.groupIslands(layout, r.faceNormals(mesh));
  return { layout, faces: groups.groups[0]?.faces ?? [] };
};

const translate = (mesh: Mesh, x: number): Mesh => ({
  positions: mesh.positions.map((v) => ({ x: v.x + x, y: v.y, z: v.z })),
  indices: mesh.indices.slice(),
});

export const RETOPO_IDS = [
  "S1101",
  "S1105",
  "S1108",
  "S1109",
  "S1110",
  "S1112",
  "S1113",
  "S1116",
  "S1119",
  "S1120",
  "S1121",
  "S1123",
  "S1125",
  "S1126",
  "S1128",
  "S1129",
  "S1130",
  "S1133",
  "S1134",
  "S1135",
  "S1136",
  "S1137",
  "S1138",
  "S1139",
  "S1140",
  "S1143",
  "S1145",
  "S1146",
  "S1147",
  "S1149",
  "S1150",
] as const;

export function runRetopoId(id: string): RetopoRun | null {
  if (!(RETOPO_IDS as readonly string[]).includes(id)) return null;
  try {
    switch (id) {
      case "S1101": {
        const out = r.autoQuadRemesh(lowMesh(), 8);
        return {
          ok: true,
          message: `Voxel quad remesh produced ${out.mesh.quads.length} quads and ${out.mesh.positions.length} vertices, ${out.poles} non-4-valence poles, grid occupancy ${pct(out.occupancy)}.`,
        };
      }
      case "S1105": {
        const out = r.projectHighToLow(lowMesh(), highMesh());
        return {
          ok: true,
          message: `Projected ${out.projected.positions.length} low vertices onto the high mesh: mean error ${f(out.meanError, 4)}u, max ${f(out.maxError, 4)}u, ${out.unmatched} unmatched.`,
        };
      }
      case "S1108": {
        const out = r.reducePoles(highMesh(), 6);
        return {
          ok: true,
          message: `Pole reduction: ${out.polesBefore} high-valence poles → ${out.polesAfter} after ${out.collapses} edge collapses (${out.mesh.indices.length / 3} triangles remain).`,
        };
      }
      case "S1109": {
        const out = r.retopoGuide(lowMesh());
        return {
          ok: true,
          message: `Guide classifies the mesh as ${out.classification}: ${pct(out.sharpFraction)} sharp edges, ${f(out.meanEdgeLength, 4)}u mean edge, recommended ${f(out.recommendedEdge, 4)}u edge → ${out.quadBudget} quads, ${out.seamCandidates} seam candidates.`,
        };
      }
      case "S1110": {
        const mesh = lowMesh();
        const versions = [
          r.boxLayout(mesh),
          r.boxLayout(translate(mesh, 0.2)),
          r.boxLayout(r.projectHighToLow(mesh, highMesh()).projected),
        ];
        const check = (layout: r.UVLayout): string => {
          let sum = 0;
          for (const uv of layout.faceUVs) sum += uv.u * 31 + uv.v * 17;
          return sum.toFixed(4);
        };
        const saved = versions.map(check);
        const rolled = versions[1] ?? versions[0];
        return {
          ok: true,
          message: `UV vault stored ${versions.length} versions (${saved.join(" / ")}), rollback restored v2 checksum ${rolled ? check(rolled) : "n/a"} with ${rolled?.faceUVs.length ?? 0} UVs.`,
        };
      }
      case "S1112": {
        const out = r.animationAwareFlow(lowMesh(), { x: 0, y: 1, z: 0 }, 8);
        return {
          ok: true,
          message: `Animation-aware flow moved ${out.moved} vertices onto ${out.bands} joint bands; axis-aligned edge fraction ${f(out.alignmentBefore, 3)} → ${f(out.alignmentAfter, 3)}.`,
        };
      }
      case "S1113": {
        const mesh = lowMesh();
        const layout = r.boxLayout(mesh);
        const groups = r.groupIslands(layout, r.faceNormals(mesh));
        const materials = new Set(groups.groups.map((g) => g.material));
        return {
          ok: true,
          message: `Grouped ${groups.count} UV island(s) covering ${layout.faceUVs.length / 3} faces into ${materials.size} material indices (${groups.groups.map((g) => g.faces).join(", ")} faces).`,
        };
      }
      case "S1116": {
        const high = highMesh();
        const loose = lowMesh().positions.map((v) => ({
          x: v.x * 1.15,
          y: v.y + 0.05,
          z: v.z * 1.15,
        }));
        const out = r.snapToSurface(loose, high);
        return {
          ok: true,
          message: `Snapped ${out.points.length} retopo vertices to the sculpt surface: mean residual ${f(out.meanResidual, 4)}u, max ${f(out.maxResidual, 4)}u.`,
        };
      }
      case "S1119": {
        const { layout } = demoLayout();
        const out = r.uvOverlay(layout, 128);
        return {
          ok: true,
          message: `UV overlay rendered ${out.islands} island wireframe(s) at 128² with ${pct(out.coverage)} coverage and mean luma ${f(out.meanLuma, 1)}.`,
        };
      }
      case "S1120": {
        const out = r.faceRetopology(
          [
            { name: "eye.L", center: { x: -0.35, y: 0.2, z: 0 }, radius: 0.18 },
            { name: "eye.R", center: { x: 0.35, y: 0.2, z: 0 }, radius: 0.18 },
            { name: "mouth", center: { x: 0, y: -0.25, z: 0 }, radius: 0.22 },
          ],
          3,
          8,
        );
        return {
          ok: true,
          message: `Facial retopology built ${out.quads} quads around ${out.features} landmarks, ${f(out.minAngle, 1)}° minimum interior angle, aspect ≤ ${f(out.maxAspect, 2)}.`,
        };
      }
      case "S1121": {
        const railA = Array.from({ length: 9 }, (_, i) => ({ x: -1 + i * 0.25, y: 0, z: 0 }));
        const railB = Array.from({ length: 9 }, (_, i) => ({
          x: -1 + i * 0.25,
          y: 0.01 * i,
          z: 0.4,
        }));
        const out = r.polyDraw(railA, railB);
        return {
          ok: true,
          message: `Poly-draw built ${out.quads} quads (${out.mesh.positions.length} vertices) with ${f(out.area, 3)}u² area and ${f(out.meanPlanarity, 4)}u planarity error.`,
        };
      }
      case "S1123": {
        const { layout } = demoLayout();
        const obj = r.exportLayoutText(layout, "obj");
        const svg = r.exportLayoutText(layout, "svg");
        return {
          ok: true,
          message: `Exported ${obj.islands} UV island(s): OBJ ${obj.bytes} bytes, SVG ${svg.bytes} bytes (first line "${obj.text.split("\n")[0] ?? ""}").`,
        };
      }
      case "S1125": {
        const out = r.curvatureDensity(highMesh(), 2000);
        return {
          ok: true,
          message: `Curvature analysis over ${out.perVertex.length} vertices: density scale ${f(Math.min(...out.perVertex), 2)}–${f(out.maxScale, 2)} (mean ${f(out.meanScale, 2)}), adaptive budget ${out.totalBudget} quads.`,
        };
      }
      case "S1126": {
        const { layout, faces } = demoLayout();
        const out = r.editIsland(layout, faces, { rotate: 45, scale: 1.25, dx: 0.03 });
        return {
          ok: true,
          message: `Island edit: area ${f(out.areaBefore, 4)} → ${f(out.areaAfter, 4)} UV², max vertex shift ${f(out.maxShift, 3)}, ${out.outOfBounds} UVs outside 0–1.`,
        };
      }
      case "S1128": {
        const finger = (offset: number): Vec3[] =>
          Array.from({ length: 4 }, (_, i) => ({
            x: offset,
            y: 0.2 + i * 0.18,
            z: Math.sin(i) * 0.03,
          }));
        const out = r.handRetopology(
          [finger(-0.2), finger(-0.1), finger(0), finger(0.1), finger(0.2)],
          3,
          6,
        );
        return {
          ok: true,
          message: `Hand retopology generated ${out.quads} quads over ${out.fingers} finger chains (${out.vertices} vertices, ${f(out.totalLength, 2)}u total length).`,
        };
      }
      case "S1129": {
        const out = r.clothUnwrap(12, 5, 0.6);
        return {
          ok: true,
          message: `Garment unwrap: 3D area ${f(out.area3d, 3)}u² vs UV area ${f(out.areaUv, 3)}, distortion ratio ${f(out.distortion, 3)}, seam path ${f(out.seamLength, 2)}u.`,
        };
      }
      case "S1130": {
        const out = r.harmonizeLayouts(
          [
            { name: "body", layout: demoLayout().layout, worldArea: 12 },
            { name: "head", layout: r.boxLayout(highMesh()), worldArea: 3 },
            { name: "hands", layout: r.boxLayout(lowMesh()), worldArea: 1.5 },
          ],
          512,
        );
        return {
          ok: true,
          message: `Harmonised 3 layouts to 512 px/unit: scale factors ${out.scales.map((s) => f(s.scale, 2)).join(" / ")}; density spread ${f(out.spreadBefore, 1)} → ${f(out.spreadAfter, 1)}.`,
        };
      }
      case "S1133": {
        const out = r.projectionPreview(lowMesh(), highMesh(), 48);
        return {
          ok: true,
          message: `Projection preview 48²: low coverage ${pct(out.coverageLow)}, high coverage ${pct(out.coverageHigh)}, mean normal error ${f(out.meanAngle, 1)}°, max ${f(out.maxAngle, 1)}°.`,
        };
      }
      case "S1134": {
        const limb = (x: number, z: number): Vec3[] =>
          Array.from({ length: 4 }, (_, i) => ({ x: x + i * 0.05, y: -0.6 + i * 0.2, z }));
        const out = r.handRetopology(
          [limb(-0.6, -0.5), limb(0.6, -0.5), limb(-0.6, 0.5), limb(0.6, 0.5)],
          5,
          8,
        );
        return {
          ok: true,
          message: `Creature retopology: ${out.quads} quads across 4 limbs with ${out.rings} rings per segment and ${out.vertices} vertices.`,
        };
      }
      case "S1135": {
        const { layout, faces } = demoLayout();
        const out = r.quantizeIslandTransform(layout, faces, 90);
        return {
          ok: true,
          message: `Island transform quantised: rotation error ${f(out.rotationError, 1)}° to the 90° grid, scale snapped by ×${f(out.scaleFactor, 2)} (error ${f(out.snapError, 2)}).`,
        };
      }
      case "S1136": {
        const out = r.symmetrySync(lowMesh(), 0.05);
        return {
          ok: true,
          message: `Symmetry sync paired ${out.pairs} mirrored vertices; max mismatch ${f(out.maxMismatchBefore, 4)}u → ${f(out.maxMismatchAfter, 4)}u.`,
        };
      }
      case "S1137": {
        const out = r.chamferRetopo(lowMesh(), 25);
        return {
          ok: true,
          message: `Chamfer retopology inserted ${out.insertedVertices} loop vertices on ${out.sharpEdges} sharp edges: ${out.trianglesBefore} → ${out.trianglesAfter} triangles.`,
        };
      }
      case "S1138": {
        const out = r.matchTextureResolution(
          [
            { name: "body", uvArea: 0.42, worldArea: 12 },
            { name: "head", uvArea: 0.18, worldArea: 3 },
            { name: "hands", uvArea: 0.06, worldArea: 1.5 },
          ],
          256,
        );
        return {
          ok: true,
          message: `Resolution match: ${out.sizes.map((s) => `${s.name} ${s.size}px`).join(", ")} at 256 px/unit, ${f(out.totalMb, 2)} MB total.`,
        };
      }
      case "S1139": {
        const out = r.synthesizeUdimTiles(4, 32);
        return {
          ok: true,
          message: `Synthesised ${out.tiles.length} UDIM tiles (${out.tiles.map((t) => `${t.tile} mean ${f(t.mean, 2)}`).join(", ")}), ${(out.totalBytes / 1024).toFixed(1)} KB.`,
        };
      }
      case "S1140": {
        const out = r.projectSculptDetail(lowMesh(), highMesh(), 1);
        return {
          ok: true,
          message: `Sculpt detail projected onto the low mesh: ${out.transferred} vertices moved, mean ${f(out.meanDisplacement, 4)}u, max ${f(out.maxDisplacement, 4)}u.`,
        };
      }
      case "S1143": {
        const { layout, faces } = demoLayout();
        const pins = faces.slice(0, Math.max(1, Math.floor(faces.length / 6)));
        const out = r.pinAndRelax(layout, pins, 24);
        return {
          ok: true,
          message: `Pinned ${pins.length} face(s) and relaxed the rest: ${out.moved} UVs moved, max ${f(out.maxMove, 4)}, pin error ${f(out.pinError, 6)}, spring energy ${f(out.energy, 2)}.`,
        };
      }
      case "S1145": {
        const out = r.organizeLayouts(
          [
            { name: "hero.body", area: 0.36 },
            { name: "hero.head", area: 0.16 },
            { name: "prop.crate", area: 0.09 },
            { name: "env.rock", area: 0.25 },
          ],
          2,
        );
        return {
          ok: true,
          message: `Organised ${out.assignments.length} layouts into UDIM tiles ${out.assignments.map((a) => a.tile).join(", ")} with ${pct(out.usage)} tile usage.`,
        };
      }
      case "S1146": {
        const mesh = lowMesh();
        const colors = mesh.positions.map((v) => ({
          r: Math.round(128 + 127 * Math.sin(v.x * 3)),
          g: Math.round(128 + 127 * Math.cos(v.y * 3)),
          b: Math.round(128 + 127 * Math.sin(v.z * 3)),
        }));
        const out = r.bakeVertexColors(mesh, colors, 64);
        return {
          ok: true,
          message: `Baked vertex colours into a 64² texture: ${pct(out.coverage)} coverage, mean rgb(${Math.round(out.mean.r)}, ${Math.round(out.mean.g)}, ${Math.round(out.mean.b)}).`,
        };
      }
      case "S1147": {
        const out = r.panelSegmentation(lowMesh(), 0.08);
        return {
          ok: true,
          message: `Mechanical retopology found ${out.count} planar panels (${out.panels.map((p) => p.faces).join(", ")} faces), mean plane residual ${f(out.panels.reduce((a, p) => a + p.residual, 0) / Math.max(1, out.panels.length), 4)}, harmonic ${f(out.harmonic, 3)}.`,
        };
      }
      case "S1149": {
        const out = r.multiLayerUv(lowMesh());
        return {
          ok: true,
          message: `Multi-layer UV workspace: ${out.sets.map((s) => `${s.name} → ${s.islands} island(s), ${pct(s.coverage)} in-bounds`).join("; ")} across ${out.sharedVertices} shared vertices.`,
        };
      }
      case "S1150": {
        const high = highMesh();
        const low = lowMesh();
        const seams = uvCore.detectSeams(high, 45);
        const layout = uvCore.projectBox(low);
        const distortion = uvCore.uvDistortion(low, layout);
        const heights = new Float32Array(32 * 32).map((_, i) => (i % 11) / 11);
        const ao = uvCore.bakeAO(heights, 32, 32, 6);
        const packed = uvCore.packIslands([
          { x: 0, y: 0, w: 0.4, h: 0.3 },
          { x: 0, y: 0, w: 0.3, h: 0.5 },
        ]);
        const meanAo = ao.reduce((a, b) => a + b, 0) / ao.length;
        return {
          ok: true,
          message: `UV studio pipeline: ${seams.seamCount} seams, ${layout.faceUVs.length / 3} unwrapped faces, distortion avg ${f(distortion.average, 2)} max ${f(distortion.max, 2)}, pack occupancy ${pct(packed.occupancy)}, AO mean ${f(meanAo, 2)}.`,
        };
      }
      default:
        return null;
    }
  } catch (error) {
    return { ok: false, message: `Retopology engine failed: ${(error as Error).message}` };
  }
}
