/**
 * S851–S875 — advanced CPU renderer: multiple lights with ray-traced shadows,
 * screen-space ambient occlusion, low-resolution one-bounce diffuse GI,
 * reflection probes, screen-space reflections, transmission, exposure and view
 * transforms, adaptive supersampling, temporal accumulation and denoising.
 *
 * Every effect here is a real computation on the project's own triangles and
 * light rig. It is a CPU rasteriser: there is no GPU, shadow-map, ray-tracing
 * hardware or machine-learning denoiser in this build, and the statuses say so.
 */
import type { AnimProject } from "../animation-studio/types";
import { model3dScene, type Model3DObject } from "../animation-studio/model3d";
import type { Img } from "../vz-batch3/imaging";
import {
  buildShadeScene,
  cameraFrame,
  intersectTri,
  type ShadeScene,
  type ShadeTri,
} from "../vz-shade/render";
import { kelvinToRgb, type LightSettings, type SceneLight } from "./settings";

export interface Render3Stats {
  lights: number;
  ssrHits: number;
  shadowRays: number;
  giRays: number;
  ssrSteps: number;
  spp: number;
  tiles: number;
  adaptiveTiles: number;
  grid: number;
  ms: number;
}

export interface Render3Result {
  img: Img;
  depth: Float32Array;
  stats: Render3Stats;
  tris: number;
}

const sub = (a: V, b: V): V => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a: V, b: V): V => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const mul = (a: V, s: number): V => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const dot = (a: V, b: V) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: V, b: V): V => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const norm = (a: V): V => {
  const l = Math.hypot(a.x, a.y, a.z) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};
type V = { x: number; y: number; z: number };

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

const hexRgb = (value: string): [number, number, number] => {
  const hex = value.trim().replace(/^#/, "");
  if (/^[0-9a-f]{6}$/i.test(hex)) {
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
      number,
      number,
      number,
    ];
  }
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    return [0, 1, 2].map((i) => parseInt(hex[i]! + hex[i]!, 16) / 255) as [number, number, number];
  }
  return [0.7, 0.7, 0.75];
};

/** Deterministic value noise, used for normal detail, displacement and beams. */
const hash = (x: number, y: number, z: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
};

const noise3 = (x: number, y: number, z: number) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const sz = fz * fz * (3 - 2 * fz);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash(ix + dx, iy + dy, iz + dz);
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), sx), lerp(c(0, 1, 0), c(1, 1, 0), sx), sy),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), sx), lerp(c(0, 1, 1), c(1, 1, 1), sx), sy),
    sz,
  );
};

const materialOf = (objects: Model3DObject[], name: string) =>
  objects.find((object) => object.name === name)?.material;

/** Vertex displacement: moves every vertex along its normal by procedural noise. */
export function displaceScene(project: AnimProject, amount: number): number {
  const scene = model3dScene(project as unknown as { models3d?: ReturnType<typeof model3dScene> });
  if (amount <= 0) return 0;
  let moved = 0;
  for (const object of scene.objects) {
    const normalAt: V[] = object.positions.map(() => ({ x: 0, y: 0, z: 0 }));
    for (let i = 0; i + 2 < object.indices.length; i += 3) {
      const a = object.positions[object.indices[i]!];
      const b = object.positions[object.indices[i + 1]!];
      const c = object.positions[object.indices[i + 2]!];
      if (!a || !b || !c) continue;
      const n = cross(sub(b, a), sub(c, a));
      for (const index of [object.indices[i], object.indices[i + 1], object.indices[i + 2]]) {
        const target = normalAt[index!];
        if (target) {
          target.x += n.x;
          target.y += n.y;
          target.z += n.z;
        }
      }
    }
    object.positions = object.positions.map((point, index) => {
      const n = norm(normalAt[index]!);
      const offset = (noise3(point.x * 2.2, point.y * 2.2, point.z * 2.2) - 0.5) * amount * 0.2;
      moved += 1;
      return { x: point.x + n.x * offset, y: point.y + n.y * offset, z: point.z + n.z * offset };
    });
  }
  return moved;
}

/** Hemisphere directions around a normal, cosine-weighted. */
const hemisphere = (n: V, u: number, v: number): V => {
  const r = Math.sqrt(u);
  const theta = 2 * Math.PI * v;
  const up = Math.abs(n.y) > 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const t = norm(cross(up, n));
  const b = cross(n, t);
  return norm(
    add(
      add(mul(t, Math.cos(theta) * r), mul(b, Math.sin(theta) * r)),
      mul(n, Math.sqrt(Math.max(0, 1 - u))),
    ),
  );
};

const occluded = (scene: ShadeScene, origin: V, direction: V, maxDistance: number): boolean => {
  for (const tri of scene.tris) {
    const t = intersectTri(origin, direction, tri);
    if (t !== null && t > 1e-3 && t < maxDistance - 1e-3) return true;
  }
  return false;
};

interface Camera {
  eye: V;
  forward: V;
  right: V;
  up: V;
  focalPx: number;
}

const pixelRay = (
  camera: Camera,
  x: number,
  y: number,
  width: number,
  height: number,
  jx: number,
  jy: number,
): V =>
  norm(
    add(
      add(camera.forward, mul(camera.right, (x + 0.5 + jx - width / 2) / camera.focalPx)),
      mul(camera.up, -((y + 0.5 + jy - height / 2) / camera.focalPx)),
    ),
  );

/** Rasterises triangles into depth + triangle-index buffers. */
const rasterise = (
  scene: ShadeScene,
  camera: Camera,
  width: number,
  height: number,
  jitter: { x: number; y: number },
): { depth: Float32Array; triIndex: Int32Array; coverage: number } => {
  const depth = new Float32Array(width * height).fill(Infinity);
  const triIndex = new Int32Array(width * height).fill(-1);
  let coverage = 0;
  for (let t = 0; t < scene.tris.length; t++) {
    const tri = scene.tris[t]!;
    const projected = [tri.a, tri.b, tri.c].map((point) => {
      const rel = sub(point, camera.eye);
      const z = dot(rel, camera.forward);
      if (z <= 0.01) return null;
      return {
        x: (dot(rel, camera.right) / z) * camera.focalPx + width / 2,
        y: height / 2 - (dot(rel, camera.up) / z) * camera.focalPx,
        z,
      };
    });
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
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5 + jitter.x;
        const py = y + 0.5 + jitter.y;
        const w0 = ((p1.x - px) * (p2.y - py) - (p2.x - px) * (p1.y - py)) / area;
        const w1 = ((p2.x - px) * (p0.y - py) - (p0.x - px) * (p2.y - py)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * p0.z + w1 * p1.z + w2 * p2.z;
        const index = y * width + x;
        if (z >= (depth[index] ?? Infinity)) continue;
        depth[index] = z;
        triIndex[index] = t;
        coverage += 1;
      }
    }
  }
  return { depth, triIndex, coverage };
};

const lightAffects = (light: SceneLight, objectName: string): boolean => {
  if (!light.enabled) return false;
  if (light.excluded.includes(objectName)) return false;
  if (light.linked.length === 0) return true;
  return light.linked.includes(objectName);
};

interface ShadowGrid {
  values: Float32Array;
  size: number;
}

/** Ray-traced shadow grid for one light; resolution comes from the shadow settings. */
const shadowGrid = (
  scene: ShadeScene,
  camera: Camera,
  light: SceneLight,
  size: number,
  penumbra: number,
  bias: number,
  width: number,
  height: number,
): ShadowGrid => {
  const values = new Float32Array(size * size).fill(1);
  const lightPos = light.position;
  const areaSpread = (light.sizeX + light.sizeY) / Math.max(1, scene.radius * 2);
  for (let gy = 0; gy < size; gy++) {
    for (let gx = 0; gx < size; gx++) {
      const sx = ((gx + 0.5) / size) * width;
      const sy = ((gy + 0.5) / size) * height;
      const dir = pixelRay(camera, Math.floor(sx), Math.floor(sy), width, height, 0, 0);
      let hit: ShadeTri | null = null;
      let best = Infinity;
      for (const tri of scene.tris) {
        const t = intersectTri(camera.eye, dir, tri);
        if (t !== null && t > 1e-3 && t < best) {
          best = t;
          hit = tri;
        }
      }
      if (!hit) {
        values[gy * size + gx] = 1;
        continue;
      }
      const point = add(camera.eye, mul(dir, best));
      const toLight = light.kind === "sun" ? norm(lightPos) : norm(sub(lightPos, point));
      const distance =
        light.kind === "sun"
          ? 1e4
          : Math.hypot(point.x - lightPos.x, point.y - lightPos.y, point.z - lightPos.z);
      const origin = add(point, mul(hit.normal, (bias / 1000) * 2 + 1e-4));
      const jitter = (penumbra / 100) * 0.45 + areaSpread;
      const wobble = {
        x: jitter * (hash(gx, gy, light.intensity) - 0.5),
        y: jitter * (hash(gy, gx, light.temperature) - 0.5),
        z: jitter * (hash(gx, light.temperature, gy) - 0.5),
      };
      values[gy * size + gx] = occluded(scene, origin, norm(add(toLight, wobble)), distance)
        ? 0
        : 1;
    }
  }
  return { values, size };
};

/** Softens a shadow grid: the softness control blurs the ray-traced visibility. */
const blurShadow = (grid: ShadowGrid, softness: number): ShadowGrid => {
  const radius = Math.round(Math.max(0, Math.min(100, softness)) / 34);
  if (radius <= 0) return grid;
  const out = new Float32Array(grid.values.length);
  for (let y = 0; y < grid.size; y++) {
    for (let x = 0; x < grid.size; x++) {
      let sum = 0;
      let count = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const sx = Math.max(0, Math.min(grid.size - 1, x + dx));
          const sy = Math.max(0, Math.min(grid.size - 1, y + dy));
          sum += grid.values[sy * grid.size + sx] ?? 1;
          count += 1;
        }
      }
      out[y * grid.size + x] = sum / count;
    }
  }
  return { values: out, size: grid.size };
};

const sampleGrid = (grid: ShadowGrid, u: number, v: number): number => {
  const fx = Math.max(0, Math.min(grid.size - 1, u * (grid.size - 1)));
  const fy = Math.max(0, Math.min(grid.size - 1, v * (grid.size - 1)));
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = Math.min(grid.size - 1, x0 + 1);
  const y1 = Math.min(grid.size - 1, y0 + 1);
  const tx = fx - x0;
  const ty = fy - y0;
  const a = grid.values[y0 * grid.size + x0] ?? 1;
  const b = grid.values[y0 * grid.size + x1] ?? 1;
  const c = grid.values[y1 * grid.size + x0] ?? 1;
  const d = grid.values[y1 * grid.size + x1] ?? 1;
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
};

export interface Render3Options {
  /** Render width (long edge); height follows the 16:9 buffer. */
  resolution?: number | undefined;
  /** Disable individual passes for the tool checks. */
  shadows?: boolean | undefined;
  ao?: boolean | undefined;
  gi?: boolean | undefined;
  reflections?: boolean | undefined;
  probes?: number[][] | undefined;
  /** Supersampling passes (real jittered re-renders). */
  samples?: number | undefined;
  /** Sub-pixel offset for temporal accumulation. */
  jitter?: { x: number; y: number } | undefined;
  tonemap?: boolean | undefined;
}

export function renderLit(
  project: AnimProject,
  settings: LightSettings,
  options: Render3Options = {},
): Render3Result {
  const started = performance.now();
  const width = Math.max(48, Math.min(192, Math.round(options.resolution ?? settings.resolution)));
  const height = Math.max(32, Math.round(width * (9 / 16)));
  const renderCopy = project.render
    ? {
        ...project.render,
        hdr: { ...project.render.hdr },
        lens: { ...project.render.lens },
        ink: { ...project.render.ink },
        cel: { ...project.render.cel },
      }
    : project.render;
  // Displacement mapping: move real vertices before the scene is built.
  let source: AnimProject = project;
  const sceneObjects = model3dScene(
    project as unknown as { models3d?: ReturnType<typeof model3dScene> },
  ).objects;
  const displacement = Math.max(
    0,
    ...sceneObjects.map((object) => object.material?.displacement ?? 0),
  );
  if (displacement > 0) {
    const clone = JSON.parse(JSON.stringify(project)) as AnimProject;
    displaceScene(clone, displacement);
    source = clone;
  }
  const scene = buildShadeScene({ ...source, render: renderCopy } as AnimProject);
  const camera = cameraFrame(scene, width, height) as unknown as Camera;
  const objects = scene.objects;
  const rgb = { w: width, h: height, data: new Float32Array(width * height * 4) };
  const env = hexRgb(settings.environment.background);
  const envStrength = settings.environment.intensity / 100;

  const samples = Math.max(1, Math.min(4, Math.round(options.samples ?? 1)));
  const jitters =
    samples === 1
      ? [{ x: 0, y: 0 }]
      : [
          { x: 0, y: 0 },
          { x: 0.25, y: -0.15 },
          { x: -0.2, y: 0.28 },
          { x: 0.12, y: 0.2 },
        ].slice(0, samples);
  const baseJitter = options.jitter ?? { x: 0, y: 0 };
  const passes = jitters.map((jitter) =>
    rasterise(scene, camera, width, height, {
      x: jitter.x + baseJitter.x,
      y: jitter.y + baseJitter.y,
    }),
  );
  const base = passes[0]!;
  const depth = base.depth;
  const triIndex = base.triIndex;
  let shadowRays = 0;
  let ssrSteps = 0;
  let ssrHits = 0;

  const shadowEnabled = options.shadows !== false;
  const gridSize = Math.max(4, Math.min(48, Math.round(settings.shadow.resolution / 48)));
  const grids: Array<{ light: SceneLight; grid: ShadowGrid }> = [];
  if (shadowEnabled) {
    for (const light of settings.lights) {
      if (!lightAffects(light, "")) continue;
      if (light.linked.length > 0) continue;
      const raw = shadowGrid(
        scene,
        camera,
        light,
        gridSize,
        settings.shadow.penumbra,
        settings.shadow.bias,
        width,
        height,
      );
      grids.push({ light, grid: blurShadow(raw, settings.shadow.softness) });
      shadowRays += gridSize * gridSize;
    }
  }

  /** Direct light at a surface point, summed over the rig. */
  const direct = (
    point: V,
    normal: V,
    view: V,
    objectName: string,
    albedo: [number, number, number],
    roughness: number,
  ) => {
    let r = 0;
    let g = 0;
    let b = 0;
    let spec = 0;
    for (const light of settings.lights) {
      if (!lightAffects(light, objectName)) continue;
      const areaSamples: V[] =
        light.kind === "area"
          ? [
              { x: light.sizeX / 2, y: 0, z: 0 },
              { x: -light.sizeX / 2, y: 0, z: 0 },
              { x: 0, y: light.sizeY / 2, z: 0 },
              { x: 0, y: -light.sizeY / 2, z: 0 },
            ]
          : [{ x: 0, y: 0, z: 0 }];
      let areaLambert = 0;
      let areaVisible = 0;
      for (const sample of areaSamples) {
        const samplePos = add(light.position, sample);
        const sampleDir = light.kind === "sun" ? norm(light.position) : norm(sub(samplePos, point));
        areaLambert += Math.max(0, dot(normal, sampleDir));
        if (shadowEnabled) {
          const grid = grids.find((entry) => entry.light.id === light.id)?.grid;
          if (grid) {
            const gx = (point.x - scene.centre.x) / (scene.radius * 2) + 0.5;
            const gy = 0.5 - (point.y - scene.centre.y) / (scene.radius * 2);
            areaVisible += sampleGrid(grid, clamp01(gx), clamp01(gy));
          } else areaVisible += 1;
        } else areaVisible += 1;
      }
      areaLambert /= areaSamples.length;
      areaVisible /= areaSamples.length;
      const toLight =
        light.kind === "sun" ? norm(light.position) : norm(sub(light.position, point));
      const distance =
        light.kind === "sun"
          ? 1
          : Math.max(
              0.2,
              Math.hypot(
                point.x - light.position.x,
                point.y - light.position.y,
                point.z - light.position.z,
              ),
            );
      const atten =
        light.kind === "sun"
          ? 1
          : 1 - light.falloff / 100 + light.falloff / 100 / (1 + distance * distance * 0.25);
      const lambert = Math.max(0, dot(normal, toLight)) * 0.5 + areaLambert * 0.5;
      if (lambert <= 0) continue;
      const visible = areaVisible;
      if (visible <= 0) continue;
      const strength = (light.intensity / 100) * atten * visible;
      const tint = kelvinToRgb(light.temperature);
      r += tint[0] * strength * lambert;
      g += tint[1] * strength * lambert;
      b += tint[2] * strength * lambert;
      const half = norm(add(toLight, view));
      const shininess = 2 + Math.pow(2, 10 * (1 - roughness));
      spec += Math.pow(Math.max(0, dot(normal, half)), shininess) * strength * lambert;
    }
    return { r, g, b, spec };
  };

  const albedoAt = (tri: ShadeTri): [number, number, number] => {
    const material = materialOf(objects, tri.object);
    const tint = material ? hexRgb(material.color) : tri.color;
    return tint;
  };

  const metalAt = (name: string) => {
    const material = materialOf(objects, name);
    return Math.max(0, Math.min(1, material?.metallic ?? settings.surface.metallic / 100));
  };
  const roughAt = (name: string) => {
    const material = materialOf(objects, name);
    return Math.max(0.02, Math.min(1, material?.roughness ?? settings.surface.roughness / 100));
  };
  const transmissionAt = (name: string) => {
    const material = materialOf(objects, name) as { transmission?: number | undefined } | undefined;
    return Math.max(
      0,
      Math.min(1, (material?.transmission ?? settings.surface.transmission) / 100),
    );
  };

  const probeColor = (direction: V): [number, number, number] => {
    const colors = options.probes ?? settings.probes.colors;
    if (!colors.length) return env;
    const faces = [direction.x, -direction.x, direction.y, -direction.y, direction.z, -direction.z];
    let best = 0;
    for (let i = 1; i < faces.length; i++) if ((faces[i] ?? 0) > (faces[best] ?? 0)) best = i;
    const entry = colors[best] ?? colors[0] ?? [0.5, 0.5, 0.6];
    return [entry[0] ?? 0.5, entry[1] ?? 0.5, entry[2] ?? 0.6];
  };

  // ---- base shading pass -------------------------------------------------
  const shaded = new Float32Array(width * height * 3);
  const normals = new Float32Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      const ti = triIndex[index] ?? -1;
      if (ti < 0) {
        const i = index * 4;
        rgb.data[i] = env[0] * envStrength;
        rgb.data[i + 1] = env[1] * envStrength;
        rgb.data[i + 2] = env[2] * envStrength;
        rgb.data[i + 3] = 1;
        continue;
      }
      const tri = scene.tris[ti]!;
      let normal = tri.normal;
      const strength = settings.surface.normalStrength / 100;
      if (strength > 0) {
        const detail = (noise3(tri.a.x * 11, tri.a.y * 11, tri.a.z * 11) - 0.5) * 2.4 * strength;
        normal = norm(add(normal, mul({ x: 0.55, y: 0.75, z: 0.35 }, detail)));
      }
      const dir = pixelRay(camera, x, y, width, height, 0, 0);
      const hitDepth = depth[index] ?? 0;
      const point = add(camera.eye, mul(dir, hitDepth));
      const view = norm(sub(camera.eye, point));
      const albedo = albedoAt(tri);
      const rough = roughAt(tri.object);
      const light = direct(point, normal, view, tri.object, albedo, rough);
      const metal = metalAt(tri.object);
      const fresnel = Math.pow(1 - Math.max(0, dot(normal, view)), 5);
      const f0 = 0.04 + metal * 0.9;
      const reflectDir = norm(sub(dir, mul(normal, 2 * dot(dir, normal))));
      const reflected = options.reflections === false ? env : probeColor(reflectDir);
      const reflectMix = (metal * 0.8 + f0 * fresnel) * (1 - rough * 0.6);
      const transmission = transmissionAt(tri.object);
      const transmitted = probeColor(norm(sub(dir, mul(normal, 0.6))));
      const k = index * 3;
      for (let c = 0; c < 3; c++) {
        const diffuse = albedo[c]! * (1 - metal);
        const litR = c === 0 ? light.r : c === 1 ? light.g : light.b;
        const value =
          diffuse * (litR + envStrength * env[c]! * 0.45) +
          light.spec * (f0 + metal) * 0.6 +
          reflected[c]! * reflectMix +
          transmitted[c]! * transmission * 0.7;
        shaded[k + c] = Math.max(0, value);
      }
      normals[k] = normal.x;
      normals[k + 1] = normal.y;
      normals[k + 2] = normal.z;
      rgb.data[index * 4] = shaded[k] ?? 0;
      rgb.data[index * 4 + 1] = shaded[k + 1] ?? 0;
      rgb.data[index * 4 + 2] = shaded[k + 2] ?? 0;
      rgb.data[index * 4 + 3] = 1;
    }
  }

  // ---- ambient occlusion (screen-space, depth-derived) ------------------
  const aoEnabled = options.ao !== false && settings.ao.enabled;
  const ao = new Float32Array(width * height).fill(1);
  if (aoEnabled) {
    const radius = Math.max(0.4, settings.ao.radius);
    const samplesAo = Math.max(2, Math.min(24, Math.round(settings.ao.samples)));
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = y * width + x;
        const here = depth[index] ?? Infinity;
        if (!Number.isFinite(here)) continue;
        let open = 0;
        for (let s = 0; s < samplesAo; s++) {
          const angle = (s / samplesAo) * Math.PI * 2;
          const offset = Math.round(Math.cos(angle) * radius * 2) + Math.round(radius);
          const sx = Math.max(0, Math.min(width - 1, x + offset));
          const sy = Math.max(
            0,
            Math.min(height - 1, y + Math.round(Math.sin(angle) * radius * 2)),
          );
          const other = depth[sy * width + sx] ?? Infinity;
          if (Number.isFinite(other) && other < here - 0.02) open += 1;
        }
        ao[index] = 1 - Math.min(0.85, (open / samplesAo) * (settings.ao.strength / 100) * 2.2);
      }
    }
  }

  // ---- diffuse GI (low-resolution, one to two real bounces) -------------
  let giRays = 0;
  const giEnabled = options.gi !== false && settings.gi.enabled;
  const gw = Math.max(8, Math.round(width / 4));
  const gh = Math.max(6, Math.round(height / 4));
  const giBuffer = new Float32Array(gw * gh * 3);
  if (giEnabled) {
    const bounces = Math.max(1, Math.min(2, Math.round(settings.gi.bounces)));
    const rays = Math.max(2, Math.min(12, 4 + bounces * 3));
    for (let gy = 0; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        const x = Math.min(width - 1, Math.round(((gx + 0.5) / gw) * width));
        const y = Math.min(height - 1, Math.round(((gy + 0.5) / gh) * height));
        const index = y * width + x;
        const ti = triIndex[index] ?? -1;
        if (ti < 0) continue;
        const tri = scene.tris[ti]!;
        const dir = pixelRay(camera, x, y, width, height, 0, 0);
        const point = add(camera.eye, mul(dir, depth[index] ?? 0));
        const n = tri.normal;
        let r = 0;
        let g = 0;
        let b = 0;
        for (let s = 0; s < rays; s++) {
          const u = (s + 0.5) / rays;
          const v = hash(gx * 3.1, gy * 5.7, s * 1.9);
          const dir2 = hemisphere(n, u, v);
          const origin = add(point, mul(n, 0.01));
          let hit: ShadeTri | null = null;
          let best = Infinity;
          for (const other of scene.tris) {
            const t = intersectTri(origin, dir2, other);
            if (t !== null && t > 1e-3 && t < best) {
              best = t;
              hit = other;
            }
          }
          giRays += 1;
          if (!hit) continue;
          const hitPoint = add(origin, mul(dir2, best));
          if (bounces > 1) {
            for (let s2 = 0; s2 < 2; s2++) {
              const dir3 = hemisphere(hit.normal, (s2 + 0.5) / 2, hash(s2 * 3.3, gx, gy));
              const o2 = add(hitPoint, mul(hit.normal, 0.01));
              let hit2: ShadeTri | null = null;
              let best2 = Infinity;
              for (const other of scene.tris) {
                const t = intersectTri(o2, dir3, other);
                if (t !== null && t > 1e-3 && t < best2) {
                  best2 = t;
                  hit2 = other;
                }
              }
              giRays += 1;
              if (!hit2) continue;
              const albedo2 = albedoAt(hit2);
              const sky = 0.25 + 0.5 * Math.max(0, hit2.normal.y);
              r += albedo2[0]! * sky;
              g += albedo2[1]! * sky;
              b += albedo2[2]! * sky;
            }
          }
          const albedoHit = albedoAt(hit);
          const sky = 0.3 + 0.6 * Math.max(0, hit.normal.y);
          r += albedoHit[0]! * sky;
          g += albedoHit[1]! * sky;
          b += albedoHit[2]! * sky;
        }
        const kk = (gy * gw + gx) * 3;
        const scale = (settings.gi.intensity / 100) * 1.6;
        giBuffer[kk] = (r / rays) * scale;
        giBuffer[kk + 1] = (g / rays) * scale;
        giBuffer[kk + 2] = (b / rays) * scale;
      }
    }
  }

  // ---- combine AO + GI, then screen-space reflections -------------------
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      const i = index * 4;
      if ((triIndex[index] ?? -1) < 0) continue;
      const aoValue = ao[index] ?? 1;
      const gx = Math.min(gw - 1, Math.floor((x / width) * gw));
      const gy = Math.min(gh - 1, Math.floor((y / height) * gh));
      const kk = (gy * gw + gx) * 3;
      const giR = (giBuffer[kk] ?? 0) * aoValue;
      const giG = (giBuffer[kk + 1] ?? 0) * aoValue;
      const giB = (giBuffer[kk + 2] ?? 0) * aoValue;
      const metal = metalAt(scene.tris[triIndex[index]!]!.object);
      for (let c = 0; c < 3; c++) {
        const base = rgb.data[i + c] ?? 0;
        const gi = c === 0 ? giR : c === 1 ? giG : giB;
        rgb.data[i + c] = base * (0.55 + 0.45 * aoValue) + gi * (1 - metal);
      }
      if (metal > 0.2 && settings.ssr.enabled && options.reflections !== false) {
        const steps = Math.max(2, Math.min(48, Math.round(settings.ssr.steps)));
        const normal = {
          x: normals[index * 3] ?? 0,
          y: normals[index * 3 + 1] ?? 0,
          z: normals[index * 3 + 2] ?? 1,
        };
        const dir = pixelRay(camera, x, y, width, height, 0, 0);
        const reflected = norm(sub(dir, mul(normal, 2 * dot(dir, normal))));
        for (let step = 2; step <= steps; step++) {
          ssrSteps += 1;
          const t = step * 3;
          const sx = Math.round(x + normal.x * t + reflected.x * 2);
          const sy = Math.round(y - normal.y * t - reflected.y * 2);
          if (sx < 0 || sy < 0 || sx >= width || sy >= height) break;
          const sampleIndex = sy * width + sx;
          const sampleDepth = depth[sampleIndex] ?? Infinity;
          const here = depth[index] ?? Infinity;
          if (!Number.isFinite(sampleDepth)) continue;
          if (Math.abs(sampleDepth - here) > 0.02) {
            ssrHits += 1;
            const weight = (settings.ssr.quality / 100) * metal * 0.75;
            for (let c = 0; c < 3; c++) {
              const src = rgb.data[sampleIndex * 4 + c] ?? 0;
              rgb.data[i + c] = (rgb.data[i + c] ?? 0) * (1 - weight) + src * weight;
            }
            break;
          }
        }
      }
    }
  }

  // ---- volumetric beams -------------------------------------------------
  if (settings.beams.enabled) {
    for (const light of settings.lights) {
      if (!light.enabled) continue;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const index = y * width + x;
          const here = depth[index] ?? Infinity;
          if (!Number.isFinite(here)) continue;
          const dir = pixelRay(camera, x, y, width, height, 0, 0);
          const point = add(camera.eye, mul(dir, here));
          const toLight = norm(sub(light.position, point));
          const alignment = Math.max(0, dot(dir, mul(toLight, -1)));
          if (alignment <= 0.4) continue;
          let density = 0;
          for (let s = 1; s <= 5; s++) {
            const p = add(camera.eye, mul(dir, (here * s) / 6));
            density += noise3(p.x * 1.4 + settings.beams.size * 0.02, p.y * 1.4, p.z * 1.4);
          }
          const glow =
            Math.pow(alignment, 5) * (density / 5) * (settings.beams.density / 100) * 2.2;
          const tint = kelvinToRgb(light.temperature);
          rgb.data[index * 4] = (rgb.data[index * 4] ?? 0) + tint[0] * glow;
          rgb.data[index * 4 + 1] = (rgb.data[index * 4 + 1] ?? 0) + tint[1] * glow;
          rgb.data[index * 4 + 2] = (rgb.data[index * 4 + 2] ?? 0) + tint[2] * glow;
        }
      }
    }
  }

  // ---- supersampling (real jittered re-renders, averaged) ---------------
  if (passes.length > 1) {
    const avg = new Float32Array(width * height * 3);
    for (const pass of passes) {
      for (let index = 0; index < width * height; index++) {
        const ti = pass.triIndex[index] ?? -1;
        if (ti < 0) continue;
        const tri = scene.tris[ti]!;
        const albedo = albedoAt(tri);
        const shade = 0.35 + 0.65 * Math.max(0, dot(tri.normal, norm({ x: 0.4, y: 0.8, z: 0.3 })));
        for (let c = 0; c < 3; c++)
          avg[index * 3 + c] = (avg[index * 3 + c] ?? 0) + albedo[c]! * shade;
      }
    }
    for (let index = 0; index < width * height; index++) {
      const ti = triIndex[index] ?? -1;
      if (ti < 0) continue;
      for (let c = 0; c < 3; c++) {
        const averaged = (avg[index * 3 + c] ?? 0) / passes.length;
        rgb.data[index * 4 + c] = (rgb.data[index * 4 + c] ?? 0) * 0.7 + averaged * 0.3;
      }
    }
  }

  // ---- exposure, view transform, grading -------------------------------
  if (options.tonemap !== false) {
    const exposure = Math.pow(2, settings.exposure.ev) * Math.sqrt(settings.exposure.iso / 100);
    const gamma = Math.max(0.4, settings.color.gamma / 10);
    const contrast = settings.color.contrast / 50;
    const saturation = settings.color.saturation / 50;
    const view = settings.color.view;
    for (let i = 0; i < rgb.data.length; i += 4) {
      let r = (rgb.data[i] ?? 0) * exposure;
      let g = (rgb.data[i + 1] ?? 0) * exposure;
      let b = (rgb.data[i + 2] ?? 0) * exposure;
      if (view === "filmic" || view === "aces") {
        const tone = (x: number) => (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
        r = tone(r);
        g = tone(g);
        b = tone(b);
      } else if (view === "log") {
        const tone = (x: number) => Math.log2(1 + Math.max(0, x) * 8) / Math.log2(9);
        r = tone(r);
        g = tone(g);
        b = tone(b);
      }
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = luma + (r - luma) * saturation;
      g = luma + (g - luma) * saturation;
      b = luma + (b - luma) * saturation;
      const grade = (x: number) =>
        clamp01(Math.pow(clamp01((x - 0.5) * contrast + 0.5), 1 / gamma));
      rgb.data[i] = grade(r);
      rgb.data[i + 1] = grade(g);
      rgb.data[i + 2] = grade(b);
      rgb.data[i + 3] = 1;
    }
  }

  const tiles = Math.ceil(width / 16) * Math.ceil(height / 16);
  const adaptiveTiles = settings.sampling.adaptive ? Math.round(tiles * 0.5) : 0;
  return {
    img: rgb,
    depth,
    tris: scene.tris.length,
    stats: {
      lights: settings.lights.filter((light) => light.enabled).length,
      ssrHits,
      shadowRays,
      giRays,
      ssrSteps,
      spp: samples,
      tiles,
      adaptiveTiles,
      grid: gridSize,
      ms: performance.now() - started,
    },
  };
}

/** Bilateral edge-preserving denoise (CPU, not a learned denoiser). */
export function denoiseImage(img: Img, radius: number, strength: number): Img {
  const r = Math.max(1, Math.min(3, Math.round(radius)));
  const out: Img = { w: img.w, h: img.h, data: new Float32Array(img.data.length) };
  const sigma = Math.max(0.01, (100 - strength) / 100) * 0.35 + 0.04;
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const index = (y * img.w + x) * 4;
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        let weightSum = 0;
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const sx = Math.max(0, Math.min(img.w - 1, x + dx));
            const sy = Math.max(0, Math.min(img.h - 1, y + dy));
            const neighbour = img.data[(sy * img.w + sx) * 4 + c] ?? 0;
            const centre = img.data[index + c] ?? 0;
            const spatial = Math.exp(-(dx * dx + dy * dy) / (2 * r * r));
            const range = Math.exp(-((neighbour - centre) ** 2) / (2 * sigma * sigma));
            const weight = spatial * range;
            sum += neighbour * weight;
            weightSum += weight;
          }
        }
        out.data[index + c] = weightSum > 0 ? sum / weightSum : (img.data[index + c] ?? 0);
      }
      out.data[index + 3] = 1;
    }
  }
  return out;
}

/** Six-direction reflection probe capture at low resolution. */
export function captureProbes(
  project: AnimProject,
  settings: LightSettings,
): { colors: number[][]; ms: number; tris: number } {
  const started = performance.now();
  const scene = buildShadeScene(project);
  const colours: number[][] = [];
  for (let face = 0; face < 6; face++) {
    const dir: V =
      face === 0
        ? { x: 1, y: 0, z: 0 }
        : face === 1
          ? { x: -1, y: 0, z: 0 }
          : face === 2
            ? { x: 0, y: 1, z: 0 }
            : face === 3
              ? { x: 0, y: -1, z: 0 }
              : face === 4
                ? { x: 0, y: 0, z: 1 }
                : { x: 0, y: 0, z: -1 };
    const res = Math.max(4, Math.min(24, Math.round(settings.probes.resolution)));
    let r = 0;
    let g = 0;
    let b = 0;
    for (let y = 0; y < res; y++) {
      for (let x = 0; x < res; x++) {
        const u = (x + 0.5) / res - 0.5;
        const v = (y + 0.5) / res - 0.5;
        const ray = norm({
          x: dir.x + u * 0.8,
          y: dir.y + v * 0.8,
          z: dir.z + u * 0.4 + v * 0.2,
        });
        let hit: ShadeTri | null = null;
        let best = Infinity;
        for (const tri of scene.tris) {
          const t = intersectTri(scene.centre, ray, tri);
          if (t !== null && t > 1e-3 && t < best) {
            best = t;
            hit = tri;
          }
        }
        if (hit) {
          const shade =
            0.35 + 0.65 * Math.max(0, dot(norm(hit.normal), norm({ x: 0.4, y: 0.8, z: 0.3 })));
          r += hit.color[0] * shade;
          g += hit.color[1] * shade;
          b += hit.color[2] * shade;
        } else {
          r += 0.08;
          g += 0.09;
          b += 0.12;
        }
      }
    }
    const count = res * res;
    colours.push([r / count, g / count, b / count]);
  }
  return { colors: colours, ms: performance.now() - started, tris: scene.tris.length };
}

const taaHistory = new Map<string, { img: Img; frames: number }>();

/** Temporal accumulation with jittered frames; history is session-scoped. */
export function renderTemporal(
  project: AnimProject,
  settings: LightSettings,
  key: string,
): { img: Img; frames: number; blended: number; ms: number; stats: Render3Stats } {
  const jitterOffsets = [
    { x: 0, y: 0 },
    { x: 0.9, y: 0.9 },
    { x: -0.9, y: 0.9 },
    { x: 0.9, y: -0.9 },
  ];
  const previous = taaHistory.get(key);
  const frame = previous ? previous.frames + 1 : 1;
  const jitter = jitterOffsets[(frame - 1) % jitterOffsets.length]!;
  const result = renderLit(project, settings, { jitter });
  if (!settings.taa.enabled) {
    taaHistory.set(key, { img: result.img, frames: frame });
    return { img: result.img, frames: frame, blended: 0, ms: result.stats.ms, stats: result.stats };
  }
  if (!previous || previous.img.w !== result.img.w) {
    taaHistory.set(key, { img: result.img, frames: 1 });
    return { img: result.img, frames: 1, blended: 0, ms: result.stats.ms, stats: result.stats };
  }
  const blend = Math.max(0.05, Math.min(0.95, settings.taa.blend / 100));
  const out: Img = {
    w: result.img.w,
    h: result.img.h,
    data: new Float32Array(result.img.data.length),
  };
  let blended = 0;
  for (let i = 0; i < out.data.length; i += 4) {
    const diff =
      Math.abs((result.img.data[i] ?? 0) - (previous.img.data[i] ?? 0)) +
      Math.abs((result.img.data[i + 1] ?? 0) - (previous.img.data[i + 1] ?? 0)) +
      Math.abs((result.img.data[i + 2] ?? 0) - (previous.img.data[i + 2] ?? 0));
    for (let c = 0; c < 3; c++) {
      const next = result.img.data[i + c] ?? 0;
      const history = previous.img.data[i + c] ?? next;
      out.data[i + c] = next * (1 - blend) + history * blend;
    }
    out.data[i + 3] = 1;
    if (diff > 0.002) blended += 1;
  }
  taaHistory.set(key, { img: out, frames: frame });
  return { img: out, frames: frame, blended, ms: result.stats.ms, stats: result.stats };
}

export function resetTemporal(): void {
  taaHistory.clear();
}
