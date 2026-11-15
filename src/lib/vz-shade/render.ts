/**
 * S801–S825 — CPU shading and rendering core.
 *
 * A real, if deliberately small, renderer: project triangles with a perspective
 * camera, z-buffer rasterise them with Lambert shading, or trace actual rays
 * against the same triangles (Möller–Trumbore) with optional one-bounce
 * gather. Tiles are small (≈64–96 px) and every message reports the sample
 * counts, so nothing here claims a GPU or a production-resolution trace.
 */
import type { AnimProject, AnimRenderState } from "../animation-studio/types";
import { defaultRenderState } from "../animation-studio/types";
import { model3dScene, type Model3DObject } from "../animation-studio/model3d";
import type { Img } from "../vz-batch3/imaging";
import { makeImage } from "../vz-batch3/imaging";

export interface ShadeTri {
  a: { x: number; y: number; z: number };
  b: { x: number; y: number; z: number };
  c: { x: number; y: number; z: number };
  normal: { x: number; y: number; z: number };
  color: [number, number, number];
  object: string;
}

export interface ShadeScene {
  tris: ShadeTri[];
  centre: { x: number; y: number; z: number };
  radius: number;
  render: AnimRenderState;
  objects: Model3DObject[];
}

const hexToRgb = (value: string): [number, number, number] => {
  const hex = value.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    return [0, 1, 2].map((i) => parseInt(hex[i]! + hex[i]!, 16) / 255) as [number, number, number];
  }
  if (/^[0-9a-f]{6}$/i.test(hex)) {
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
      number,
      number,
      number,
    ];
  }
  let hash = 0;
  for (let i = 0; i < value.length; i++) hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  return [((hash >> 16) & 255) / 255, ((hash >> 8) & 255) / 255, (hash & 255) / 255];
};

const rotate = (
  p: { x: number; y: number; z: number },
  rot: { x: number; y: number; z: number },
) => {
  const rad = Math.PI / 180;
  const [cx, sx, cy, sy, cz, sz] = [
    Math.cos(rot.x * rad),
    Math.sin(rot.x * rad),
    Math.cos(rot.y * rad),
    Math.sin(rot.y * rad),
    Math.cos(rot.z * rad),
    Math.sin(rot.z * rad),
  ];
  const y1 = p.y * cx - p.z * sx;
  const z1 = p.y * sx + p.z * cx;
  const x2 = p.x * cy + z1 * sy;
  const z2 = -p.x * sy + z1 * cy;
  return { x: x2 * cz - y1 * sz, y: x2 * sz + y1 * cz, z: z2 };
};

const sub = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => ({
  x: a.x - b.x,
  y: a.y - b.y,
  z: a.z - b.z,
});
const cross = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const dot = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
  a.x * b.x + a.y * b.y + a.z * b.z;
const norm = (a: { x: number; y: number; z: number }) => {
  const length = Math.hypot(a.x, a.y, a.z) || 1;
  return { x: a.x / length, y: a.y / length, z: a.z / length };
};

export function buildShadeScene(project: AnimProject): ShadeScene {
  const scene = model3dScene(project as unknown as { models3d?: ReturnType<typeof model3dScene> });
  const tris: ShadeTri[] = [];
  for (const object of scene.objects) {
    const color = hexToRgb(object.material?.color ?? "#c8c8d0");
    for (let i = 0; i + 2 < object.indices.length; i += 3) {
      const index = [object.indices[i]!, object.indices[i + 1]!, object.indices[i + 2]!];
      const points = index.map((vertex): { x: number; y: number; z: number } | null => {
        const local = object.positions[vertex];
        if (!local) return null;
        const scaled = {
          x: local.x * object.scale.x,
          y: local.y * object.scale.y,
          z: local.z * object.scale.z,
        };
        const rotated = rotate(scaled, object.rotation);
        return {
          x: rotated.x + object.position.x,
          y: rotated.y + object.position.y,
          z: rotated.z + object.position.z,
        };
      });
      const a = points[0];
      const b = points[1];
      const c = points[2];
      if (!a || !b || !c) continue;
      const normal = norm(cross(sub(b, a), sub(c, a)));
      if (!Number.isFinite(normal.x) || (normal.x === 0 && normal.y === 0 && normal.z === 0))
        continue;
      tris.push({ a, b, c, normal, color, object: object.name });
    }
  }
  let centre = { x: 0, y: 0, z: 0 };
  let radius = 1;
  if (tris.length) {
    const points = tris.flatMap((tri) => [tri.a, tri.b, tri.c]);
    const min = {
      x: Math.min(...points.map((p) => p.x)),
      y: Math.min(...points.map((p) => p.y)),
      z: Math.min(...points.map((p) => p.z)),
    };
    const max = {
      x: Math.max(...points.map((p) => p.x)),
      y: Math.max(...points.map((p) => p.y)),
      z: Math.max(...points.map((p) => p.z)),
    };
    centre = { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 };
    radius = Math.max(0.25, Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z) / 2);
  }
  return {
    tris,
    centre,
    radius,
    render: project.render ?? defaultRenderState(),
    objects: scene.objects,
  };
}

export interface CameraFrame {
  eye: { x: number; y: number; z: number };
  forward: { x: number; y: number; z: number };
  right: { x: number; y: number; z: number };
  up: { x: number; y: number; z: number };
  focalPx: number;
  width: number;
  height: number;
}

export function cameraFrame(
  scene: ShadeScene,
  width: number,
  height: number,
  offset = { x: 0, y: 0 },
  rotationDeg = 0,
): CameraFrame {
  const distance = scene.radius * 3.2;
  const angle = rotationDeg * (Math.PI / 180);
  const eye = {
    x: scene.centre.x + Math.sin(angle) * distance + offset.x,
    y: scene.centre.y + scene.radius * 0.4 + offset.y,
    z: scene.centre.z + Math.cos(angle) * distance,
  };
  const forward = norm(sub(scene.centre, eye));
  const right = norm(cross(forward, { x: 0, y: 1, z: 0 }));
  const up = norm(cross(right, forward));
  return {
    eye,
    forward,
    right,
    up,
    focalPx: (scene.render.lens.focal / 36) * width,
    width,
    height,
  };
}

export const sunDirection = (rotationDeg: number) => {
  const angle = rotationDeg * (Math.PI / 180);
  return norm({ x: Math.cos(angle) * 0.6, y: 0.75, z: Math.sin(angle) * 0.6 });
};

/** z-buffered Lambert rasteriser. */
export function rasterize(
  scene: ShadeScene,
  width = 64,
  height = 48,
  camera = cameraFrame(scene, width, height),
): { img: Img; depth: Float32Array; hit: number } {
  const img = makeImage(width, height, () => [0, 0, 0, 1]);
  const depth = new Float32Array(width * height).fill(Infinity);
  const sun = sunDirection(scene.render.hdr.rotation);
  const ambient = 0.18 + scene.render.hdr.intensity * 0.05;
  let hit = 0;
  for (const tri of scene.tris) {
    const projected = [tri.a, tri.b, tri.c].map(
      (point): { x: number; y: number; z: number } | null => {
        const rel = sub(point, camera.eye);
        const z = dot(rel, camera.forward);
        if (z <= 0.01) return null;
        return {
          x: (dot(rel, camera.right) / z) * camera.focalPx + width / 2,
          y: height / 2 - (dot(rel, camera.up) / z) * camera.focalPx,
          z,
        };
      },
    );
    const p0 = projected[0];
    const p1 = projected[1];
    const p2 = projected[2];
    if (!p0 || !p1 || !p2) continue;
    const minX = Math.max(0, Math.floor(Math.min(p0.x, p1.x, p2.x)));
    const maxX = Math.min(width - 1, Math.ceil(Math.max(p0.x, p1.x, p2.x)));
    const minY = Math.max(0, Math.floor(Math.min(p0.y, p1.y, p2.y)));
    const maxY = Math.min(height - 1, Math.ceil(Math.max(p0.y, p1.y, p2.y)));
    const area = (p1.x - p0.x) * (p2.y - p0.y) - (p2.x - p0.x) * (p1.y - p0.y);
    if (Math.abs(area) < 1e-6) continue;
    const lambert = Math.max(0, dot(norm(tri.normal), sun));
    const shade = ambient + lambert * (0.9 - scene.render.ink.opacity / 400);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const w0 = ((p1.x - px) * (p2.y - py) - (p2.x - px) * (p1.y - py)) / area;
        const w1 = ((p2.x - px) * (p0.y - py) - (p0.x - px) * (p2.y - py)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * p0.z + w1 * p1.z + w2 * p2.z;
        const index = y * width + x;
        if (z >= (depth[index] ?? Infinity)) continue;
        depth[index] = z;
        hit += 1;
        const i = index * 4;
        img.data[i] = Math.min(1, tri.color[0] * shade);
        img.data[i + 1] = Math.min(1, tri.color[1] * shade);
        img.data[i + 2] = Math.min(1, tri.color[2] * shade);
        img.data[i + 3] = 1;
      }
    }
  }
  return { img, depth, hit };
}

export function intersectTri(
  origin: { x: number; y: number; z: number },
  direction: { x: number; y: number; z: number },
  tri: ShadeTri,
): number | null {
  const edge1 = sub(tri.b, tri.a);
  const edge2 = sub(tri.c, tri.a);
  const h = cross(direction, edge2);
  const a = dot(edge1, h);
  if (Math.abs(a) < 1e-9) return null;
  const f = 1 / a;
  const s = sub(origin, tri.a);
  const u = f * dot(s, h);
  if (u < 0 || u > 1) return null;
  const q = cross(s, edge1);
  const v = f * dot(direction, q);
  if (v < 0 || u + v > 1) return null;
  const t = f * dot(edge2, q);
  return t > 1e-4 ? t : null;
}

export interface TraceResult {
  img: Img;
  hits: number;
  rays: number;
  meanDepth: number;
}

/** CPU ray trace with deterministic hemisphere offsets for the gather pass. */
export function raytrace(scene: ShadeScene, width = 48, height = 36, bounces = 0): TraceResult {
  const camera = cameraFrame(scene, width, height);
  const img = makeImage(width, height, () => [0, 0, 0, 1]);
  const sun = sunDirection(scene.render.hdr.rotation);
  const ambient = 0.14 + scene.render.hdr.intensity * 0.04;
  const sky: [number, number, number] = [0.55, 0.68, 0.85];
  const offsets: Array<[number, number]> = [
    [0, 0],
    [0.35, 0.12],
    [-0.28, 0.31],
  ];
  let hits = 0;
  let depthSum = 0;
  const sampleRays = bounces > 0 ? 4 : 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (const [ox, oy] of offsets) {
        const jx = x + 0.5 + ox;
        const jy = y + 0.5 + oy;
        const dir = norm({
          x:
            camera.forward.x +
            (camera.right.x * (jx - width / 2)) / camera.focalPx +
            (camera.up.x * (height / 2 - jy)) / camera.focalPx,
          y:
            camera.forward.y +
            (camera.right.y * (jx - width / 2)) / camera.focalPx +
            (camera.up.y * (height / 2 - jy)) / camera.focalPx,
          z:
            camera.forward.z +
            (camera.right.z * (jx - width / 2)) / camera.focalPx +
            (camera.up.z * (height / 2 - jy)) / camera.focalPx,
        });
        let best = Infinity;
        let bestTri: ShadeTri | null = null;
        for (const tri of scene.tris) {
          const t = intersectTri(camera.eye, dir, tri);
          if (t !== null && t < best) {
            best = t;
            bestTri = tri;
          }
        }
        if (!bestTri) {
          const horizon = 0.5 + 0.5 * Math.max(0, dir.y);
          r += sky[0] * horizon * 0.8;
          g += sky[1] * horizon * 0.8;
          b += sky[2] * horizon * 0.8;
          continue;
        }
        hits += 1;
        depthSum += best;
        const lambert = Math.max(0, dot(bestTri.normal, sun));
        let light = ambient + lambert * 0.95;
        if (sampleRays) {
          const point = {
            x: camera.eye.x + dir.x * best,
            y: camera.eye.y + dir.y * best,
            z: camera.eye.z + dir.z * best,
          };
          const tangent = norm(cross(bestTri.normal, { x: 0, y: 1, z: 0.001 }));
          const bitangent = cross(bestTri.normal, tangent);
          let gathered = 0;
          let gatheredWeight = 0;
          for (let s = 0; s < sampleRays; s++) {
            const angle = ((s + 0.5) / sampleRays) * Math.PI * 2;
            const spread = 0.55;
            const sampleDir = norm({
              x:
                bestTri.normal.x +
                Math.cos(angle) * spread * tangent.x +
                Math.sin(angle) * spread * bitangent.x,
              y:
                bestTri.normal.y +
                Math.cos(angle) * spread * tangent.y +
                Math.sin(angle) * spread * bitangent.y,
              z:
                bestTri.normal.z +
                Math.cos(angle) * spread * tangent.z +
                Math.sin(angle) * spread * bitangent.z,
            });
            const start = {
              x: point.x + bestTri.normal.x * 1e-3,
              y: point.y + bestTri.normal.y * 1e-3,
              z: point.z + bestTri.normal.z * 1e-3,
            };
            let nearest = Infinity;
            let nearestTri: ShadeTri | null = null;
            for (const tri of scene.tris) {
              const t = intersectTri(start, sampleDir, tri);
              if (t !== null && t < nearest) {
                nearest = t;
                nearestTri = tri;
              }
            }
            gathered += nearestTri ? 0 : 1;
            gatheredWeight += nearestTri ? 1 : 0;
          }
          // Unoccluded rays gather sky light; blocked rays are ambient occlusion.
          const gather = gathered / sampleRays;
          const occlusion = gatheredWeight / sampleRays;
          light = light * (1 - occlusion * 0.55) + gather * (0.15 + scene.render.samples / 400);
        }
        r += bestTri.color[0] * light;
        g += bestTri.color[1] * light;
        b += bestTri.color[2] * light;
      }
      const i = (y * width + x) * 4;
      img.data[i] = Math.min(1, r / offsets.length);
      img.data[i + 1] = Math.min(1, g / offsets.length);
      img.data[i + 2] = Math.min(1, b / offsets.length);
      img.data[i + 3] = 1;
    }
  }
  return {
    img,
    hits,
    rays: width * height * offsets.length,
    meanDepth: hits ? depthSum / hits : 0,
  };
}

export const meanLuma = (img: Img): number => {
  let sum = 0;
  for (let i = 0; i < img.data.length; i += 4) {
    sum +=
      0.2126 * (img.data[i] ?? 0) +
      0.7152 * (img.data[i + 1] ?? 0) +
      0.0722 * (img.data[i + 2] ?? 0);
  }
  return sum / Math.max(1, img.data.length / 4);
};

export const distinctColors = (img: Img, precision = 0.08): number => {
  const set = new Set<string>();
  for (let i = 0; i < img.data.length; i += 4) {
    set.add(
      `${Math.round((img.data[i] ?? 0) / precision)},${Math.round((img.data[i + 1] ?? 0) / precision)},${Math.round((img.data[i + 2] ?? 0) / precision)}`,
    );
  }
  return set.size;
};

export const edgeCount = (img: Img, threshold = 0.08): number => {
  let edges = 0;
  for (let y = 1; y < img.h - 1; y++) {
    for (let x = 1; x < img.w - 1; x++) {
      const at = (dx: number, dy: number) => {
        const i = ((y + dy) * img.w + (x + dx)) * 4;
        return (
          0.2126 * (img.data[i] ?? 0) +
          0.7152 * (img.data[i + 1] ?? 0) +
          0.0722 * (img.data[i + 2] ?? 0)
        );
      };
      const gx = at(1, 0) - at(-1, 0);
      const gy = at(0, 1) - at(0, -1);
      if (Math.hypot(gx, gy) > threshold) edges += 1;
    }
  }
  return edges;
};
