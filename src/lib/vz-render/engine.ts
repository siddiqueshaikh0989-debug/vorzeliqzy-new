/**
 * S381–S445 — CPU render and viewport engines.
 *
 * These tools run real passes over the open project's 3D mesh, using the same
 * CPU renderer as the S801–S825 shading core (`rasterize`, `raytrace`,
 * Möller–Trumbore triangle intersection). What runs here is deterministic CPU
 * maths: primary rays, shadow rays, one-bounce gather, procedural volume
 * marching, wave superposition and a tiny material expression compiler.
 *
 * Nothing here is a GPU path tracer, a hardware ray tracer, a production
 * resolution render, or a physically spectral "photonic" device. Every report
 * states the sample counts, resolution and ray budget it actually used.
 */
import type { AnimProject } from "../animation-studio/types";
import type { Img } from "../vz-batch3/imaging";
import { makeImage, psnr, round } from "../vz-batch3/imaging";
import { celQuantize, fbm } from "../vz-shade/effects";
import {
  buildShadeScene,
  cameraFrame,
  intersectTri,
  meanLuma,
  rasterize,
  raytrace,
  sunDirection,
  type CameraFrame,
  type ShadeScene,
  type ShadeTri,
} from "../vz-shade/render";

export const RENDER_IDS = [
  "S381",
  "S389",
  "S391",
  "S399",
  "S401",
  "S411",
  "S415",
  "S421",
  "S426",
  "S431",
  "S441",
  "S445",
] as const;

export type RenderId = (typeof RENDER_IDS)[number];

export interface RenderDetails {
  label: string;
  value: string;
}

export interface RenderReport {
  summary: string;
  details: RenderDetails[];
}

export interface RenderOptions {
  /** Square-ish preview edge in pixels (clamped to 16–96). */
  resolution?: number;
  samples?: number;
  steps?: number;
  nodes?: string[];
  expression?: string;
}

type Vec = { x: number; y: number; z: number };

const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const scale = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const cross = (a: Vec, b: Vec): Vec => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const dot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y + a.z * b.z;
const norm = (a: Vec): Vec => {
  const length = Math.hypot(a.x, a.y, a.z) || 1;
  return { x: a.x / length, y: a.y / length, z: a.z / length };
};
const clamp01 = (n: number): number => (n < 0 ? 0 : n > 1 ? 1 : n);
/** Coerces user text to a finite number inside a range. */
const bounded = (
  value: number | undefined,
  fallback: number,
  low: number,
  high: number,
): number => {
  const number = value === undefined ? fallback : value;
  if (!Number.isFinite(number)) return fallback;
  return Math.max(low, Math.min(high, number));
};
const now = (): number =>
  typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();

export const NO_GEOMETRY = "No 3D geometry yet: add an object to the scene before rendering it.";

/** Deterministic sub-pixel offsets; `samples = 1` samples the pixel centre. */
const sampleOffsets = (count: number, phase = 0): Array<[number, number]> => {
  if (count <= 1) return [[0, 0]];
  return Array.from({ length: count }, (_, index) => {
    const step = (index + 0.5) / count;
    const angle = step * Math.PI * 2 * 3 + phase;
    const radius = Math.sqrt(step) * 0.5;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
};

const pixelDirection = (camera: CameraFrame, px: number, py: number): Vec =>
  norm(
    add(
      camera.forward,
      add(
        scale(camera.right, (px - camera.width / 2) / camera.focalPx),
        scale(camera.up, (camera.height / 2 - py) / camera.focalPx),
      ),
    ),
  );

export interface Hit {
  t: number;
  tri: ShadeTri;
  point: Vec;
  normal: Vec;
}

/** Nearest triangle along a ray, or null. Real intersection tests only. */
export function nearestHit(scene: ShadeScene, origin: Vec, direction: Vec): Hit | null {
  let best = Infinity;
  let bestTri: ShadeTri | null = null;
  for (const tri of scene.tris) {
    const t = intersectTri(origin, direction, tri);
    if (t !== null && t < best) {
      best = t;
      bestTri = tri;
    }
  }
  if (!bestTri) return null;
  return {
    t: best,
    tri: bestTri,
    point: add(origin, scale(direction, best)),
    normal: bestTri.normal,
  };
}

const occluded = (scene: ShadeScene, origin: Vec, direction: Vec): boolean => {
  for (const tri of scene.tris) {
    if (intersectTri(origin, direction, tri) !== null) return true;
  }
  return false;
};

export interface PrimaryTrace {
  width: number;
  height: number;
  camera: CameraFrame;
  /** Linear RGB per pixel, averaged over the sub-pixel rays. */
  color: Float32Array;
  depth: Float32Array;
  hits: Array<Hit | null>;
  rays: number;
  hitCount: number;
}

/** Primary-ray pass: one nearest hit record per pixel plus averaged colour. */
export function tracePrimary(
  scene: ShadeScene,
  width: number,
  height: number,
  samples = 1,
  phase = 0,
): PrimaryTrace {
  const camera = cameraFrame(scene, width, height);
  const color = new Float32Array(width * height * 3);
  const depth = new Float32Array(width * height).fill(Infinity);
  const hits: Array<Hit | null> = new Array(width * height).fill(null);
  const offsets = sampleOffsets(samples, phase);
  const sun = sunDirection(scene.render.hdr.rotation);
  const ambient = 0.16 + scene.render.hdr.intensity * 0.04;
  let rays = 0;
  let hitCount = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let nearest: Hit | null = null;
      for (const offset of offsets) {
        const direction = pixelDirection(camera, x + 0.5 + offset[0], y + 0.5 + offset[1]);
        rays += 1;
        const hit = nearestHit(scene, camera.eye, direction);
        if (!hit) {
          const horizon = 0.5 + 0.5 * Math.max(0, direction.y);
          r += 0.55 * horizon * 0.8;
          g += 0.68 * horizon * 0.8;
          b += 0.85 * horizon * 0.8;
          continue;
        }
        if (!nearest || hit.t < nearest.t) nearest = hit;
        const lambert = Math.max(0, dot(hit.normal, sun));
        const shade = ambient + lambert * 0.9;
        r += hit.tri.color[0] * shade;
        g += hit.tri.color[1] * shade;
        b += hit.tri.color[2] * shade;
      }
      const index = y * width + x;
      color[index * 3] = r / offsets.length;
      color[index * 3 + 1] = g / offsets.length;
      color[index * 3 + 2] = b / offsets.length;
      if (nearest) {
        hits[index] = nearest;
        depth[index] = nearest.t;
        hitCount += 1;
      }
    }
  }
  return { width, height, camera, color, depth, hits, rays, hitCount };
}

const traceImage = (trace: PrimaryTrace): Img => {
  const img = makeImage(trace.width, trace.height, () => [0, 0, 0, 1]);
  for (let index = 0; index < trace.width * trace.height; index++) {
    img.data[index * 4] = clamp01(trace.color[index * 3] ?? 0);
    img.data[index * 4 + 1] = clamp01(trace.color[index * 3 + 1] ?? 0);
    img.data[index * 4 + 2] = clamp01(trace.color[index * 3 + 2] ?? 0);
  }
  return img;
};

export interface ShadowReport {
  tested: number;
  /** Hit pixels whose normal faces the sun; only these can receive a cast shadow. */
  facing: number;
  backfacing: number;
  shadowed: number;
  hardShadowed: number;
  fraction: number;
  softCoverage: number;
  rays: number;
}

/** Shadow rays toward the sun, plus two tilted sun samples for a soft edge. */
export function tracedShadows(scene: ShadeScene, width = 64, height = 48): ShadowReport {
  const trace = tracePrimary(scene, width, height, 1);
  const sun = sunDirection(scene.render.hdr.rotation);
  const tangent = norm(cross(sun, { x: 0, y: 1, z: 0.001 }));
  const bitangent = cross(sun, tangent);
  const directions = [
    sun,
    norm(add(sun, scale(tangent, 0.08))),
    norm(add(sun, scale(bitangent, -0.08))),
  ];
  const bias = Math.max(1e-3, scene.radius * 1e-3);
  let tested = 0;
  let facing = 0;
  let backfacing = 0;
  let shadowed = 0;
  let hardShadowed = 0;
  let softCoverage = 0;
  for (const hit of trace.hits) {
    if (!hit) continue;
    tested += 1;
    // A surface turned away from the sun is unlit, not cast-shadowed.
    if (dot(hit.normal, sun) <= 0.02) {
      backfacing += 1;
      continue;
    }
    facing += 1;
    const origin = add(hit.point, scale(hit.normal, bias));
    let blocked = 0;
    for (const direction of directions) {
      if (occluded(scene, origin, direction)) blocked += 1;
    }
    if (blocked) {
      shadowed += 1;
      softCoverage += blocked / directions.length;
    }
    if (blocked === directions.length) hardShadowed += 1;
  }
  return {
    tested,
    facing,
    backfacing,
    shadowed,
    hardShadowed,
    fraction: facing ? shadowed / facing : 0,
    softCoverage: facing ? softCoverage / facing : 0,
    rays: facing * directions.length,
  };
}

export interface GiReport {
  tested: number;
  rays: number;
  skyHits: number;
  surfaceHits: number;
  meanIndirect: number;
  meanDirect: number;
  ratio: number;
}

/** One-bounce cosine-weighted gather: sky on misses, albedo on hits. */
export function gatherGI(scene: ShadeScene, width = 48, height = 36, samplesPerHit = 4): GiReport {
  const trace = tracePrimary(scene, width, height, 1);
  const sun = sunDirection(scene.render.hdr.rotation);
  const golden = Math.PI * (3 - Math.sqrt(5));
  let tested = 0;
  let rays = 0;
  let skyHits = 0;
  let surfaceHits = 0;
  let indirectSum = 0;
  let directSum = 0;
  for (const hit of trace.hits) {
    if (!hit) continue;
    tested += 1;
    const normal = hit.normal;
    const reference = Math.abs(normal.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
    const tangent = norm(cross(normal, reference));
    const bitangent = cross(normal, tangent);
    const direct = Math.max(0, dot(normal, sun));
    let indirect = 0;
    for (let sample = 0; sample < samplesPerHit; sample++) {
      const angle = golden * sample;
      const radius = Math.sqrt((sample + 0.5) / samplesPerHit);
      const direction = norm(
        add(
          normal,
          add(scale(tangent, Math.cos(angle) * radius), scale(bitangent, Math.sin(angle) * radius)),
        ),
      );
      rays += 1;
      const bounce = nearestHit(scene, add(hit.point, scale(normal, 1e-3)), direction);
      if (!bounce) {
        skyHits += 1;
        indirect += 0.55 * 0.8;
      } else {
        surfaceHits += 1;
        const received = Math.max(0, dot(bounce.normal, sun));
        indirect += ((bounce.tri.color[0] + bounce.tri.color[1] + bounce.tri.color[2]) / 3) * 0.4;
        indirect += received * 0.35;
      }
    }
    indirectSum += indirect / Math.max(1, samplesPerHit);
    directSum += direct;
  }
  const meanIndirect = tested ? indirectSum / tested : 0;
  const meanDirect = tested ? directSum / tested : 0;
  return {
    tested,
    rays,
    skyHits,
    surfaceHits,
    meanIndirect,
    meanDirect,
    ratio: meanDirect > 1e-6 ? meanIndirect / meanDirect : 0,
  };
}

type VolumeKind = "smoke" | "scatter" | "fire";

export interface VolumeReport {
  tested: number;
  steps: number;
  meanOptical: number;
  meanTransmit: number;
  coverage: number;
  energy: number;
  peakDensity: number;
  hotSamples: number;
  rays: number;
}

/** Deterministic 3D value noise, built from layered hash lattices. */
const hash3 = (x: number, y: number, z: number): number => {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

const noise3 = (x: number, y: number, z: number): number => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const fx = x - xi;
  const fy = y - yi;
  const fz = z - zi;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const sx = smooth(fx);
  const sy = smooth(fy);
  const sz = smooth(fz);
  const corner = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz);
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  return mix(
    mix(mix(corner(0, 0, 0), corner(1, 0, 0), sx), mix(corner(0, 1, 0), corner(1, 1, 0), sx), sy),
    mix(mix(corner(0, 0, 1), corner(1, 0, 1), sx), mix(corner(0, 1, 1), corner(1, 1, 1), sx), sy),
    sz,
  );
};

/** Ray-marched CPU volume: density, transmittance and emission integration. */
export function marchVolume(
  scene: ShadeScene,
  width = 48,
  height = 36,
  steps = 24,
  kind: VolumeKind = "smoke",
  heat = 60,
): VolumeReport | null {
  const trace = tracePrimary(scene, width, height, 1);
  if (!trace.hitCount && kind === "fire") return null;
  const sun = sunDirection(scene.render.hdr.rotation);
  const far = Math.max(0.5, scene.radius * 5);
  let opticalSum = 0;
  let transmitSum = 0;
  let energy = 0;
  let peak = 0;
  let covered = 0;
  let hotSamples = 0;
  let rays = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      const direction = pixelDirection(trace.camera, x + 0.5, y + 0.5);
      const surface = trace.depth[index] ?? Infinity;
      const limit = Number.isFinite(surface) ? Math.min(surface, far) : far;
      const stepLength = limit / steps;
      let transmit = 1;
      let optical = 0;
      let pixelEnergy = 0;
      rays += 1;
      for (let step = 0; step < steps; step++) {
        const distance = stepLength * (step + 0.5);
        const point = add(trace.camera.eye, scale(direction, distance));
        const local = sub(point, scene.centre);
        const column = noise3(
          local.x * 1.7 + 3.1,
          local.y * 1.7 + scene.render.fire.heat * 0.01,
          local.z * 1.7,
        );
        let density = 0;
        if (kind === "smoke") {
          const heightFalloff = clamp01(1 - (point.y - scene.centre.y) / (scene.radius * 1.6));
          density =
            clamp01((column - 0.42) / 0.5) *
            (0.35 + scene.render.fog.density * 0.9) *
            heightFalloff;
        } else if (kind === "scatter") {
          density = 0.012 + clamp01(column - 0.35) * (0.02 + scene.render.fog.haze * 0.06);
        } else {
          const base = clamp01(1 - (point.y - scene.centre.y) / (scene.radius * 1.2));
          const turbulence = 0.5 + 0.5 * Math.sin(local.x * 3 + local.z * 2 + column * 4);
          density = clamp01(base * base * (0.4 + heat / 120) * turbulence);
        }
        if (density <= 0) continue;
        peak = Math.max(peak, density);
        const sigma = density * stepLength;
        optical += sigma;
        transmit *= Math.exp(-sigma);
        if (kind === "fire") {
          if (density > 0.55) hotSamples += 1;
          const temperature = clamp01(density * (0.6 + heat / 140));
          const emission: [number, number, number] = [
            Math.min(1, temperature * 2.2),
            Math.min(1, temperature * temperature * 1.7),
            Math.min(1, temperature * temperature * temperature * 1.4),
          ];
          pixelEnergy +=
            (emission[0] * 0.6 + emission[1] * 0.3 + emission[2] * 0.1) * sigma * transmit * 6;
        } else {
          const lambert = 0.35 + 0.65 * Math.max(0, dot(norm(local), sun));
          pixelEnergy += density * stepLength * transmit * lambert;
        }
      }
      opticalSum += optical;
      transmitSum += transmit;
      energy += pixelEnergy;
      if (transmit < 0.97) covered += 1;
    }
  }
  const pixels = width * height;
  return {
    tested: pixels,
    steps,
    meanOptical: opticalSum / pixels,
    meanTransmit: transmitSum / pixels,
    coverage: covered / pixels,
    energy,
    peakDensity: peak,
    hotSamples,
    rays,
  };
}

export interface WaveReport {
  sources: number;
  fringes: number;
  meanIntensity: number;
  energy: number;
  wavelength: number;
}

/** Wave superposition between the traced surface and N point sources. */
export function lightWave(scene: ShadeScene, width = 48, height = 36, sources = 5): WaveReport {
  const trace = tracePrimary(scene, width, height, 1);
  const count = Math.max(1, Math.min(12, Math.round(sources)));
  const points: Vec[] = Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2;
    return {
      x: scene.centre.x + Math.cos(angle) * scene.radius * 1.8,
      y: scene.centre.y + scene.radius * (0.5 + ((index % 3) - 1) * 0.25),
      z: scene.centre.z + Math.sin(angle) * scene.radius * 1.8,
    };
  });
  const waveNumber = 12 / Math.max(0.25, scene.radius);
  const intensities = new Float32Array(width * height);
  let intensitySum = 0;
  let fringes = 0;
  let previousSign = 0;
  for (let index = 0; index < width * height; index++) {
    const hit = trace.hits[index];
    const point = hit
      ? hit.point
      : add(
          trace.camera.eye,
          scale(
            pixelDirection(trace.camera, (index % width) + 0.5, Math.floor(index / width) + 0.5),
            scene.radius * 4,
          ),
        );
    let sum = 0;
    for (let source = 0; source < count; source++) {
      const distance = Math.hypot(
        point.x - points[source]!.x,
        point.y - points[source]!.y,
        point.z - points[source]!.z,
      );
      sum += Math.sin(distance * waveNumber + source * (Math.PI / 3));
    }
    const intensity = Math.abs(sum) / count;
    intensities[index] = intensity;
    intensitySum += intensity;
    const sign = Math.sign(sum);
    if (index % width !== 0 && sign !== 0 && previousSign !== 0 && sign !== previousSign)
      fringes += 1;
    if (sign !== 0) previousSign = sign;
  }
  return {
    sources: count,
    fringes,
    meanIntensity: intensitySum / (width * height),
    energy: intensitySum,
    wavelength: round((Math.PI * 2) / waveNumber, 3),
  };
}

/* ── Material expression compiler ───────────────────────────────────────── */

type AstNode =
  | { kind: "number"; value: number }
  | { kind: "variable"; name: string }
  | { kind: "binary"; op: string; left: AstNode; right: AstNode }
  | { kind: "call"; name: string; args: AstNode[] };

type Instruction =
  | { op: "push"; value: number }
  | { op: "load"; name: string }
  | { op: "binary"; name: string }
  | { op: "call"; name: string; arity: number };

export interface CompiledMaterial {
  program: Instruction[];
  nodes: string[];
  instructions: number;
}

interface Token {
  kind: "number" | "identifier" | "operator";
  value: string;
  number?: number;
}

const tokenize = (source: string): Token[] => {
  const tokens: Token[] = [];
  let index = 0;
  while (index < source.length) {
    const char = source[index]!;
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    if (/[0-9.]/.test(char)) {
      let text = "";
      while (index < source.length && /[0-9.]/.test(source[index]!)) {
        text += source[index];
        index += 1;
      }
      const value = Number(text);
      if (!Number.isFinite(value)) throw new Error(`bad number “${text}”`);
      tokens.push({ kind: "number", value: text, number: value });
      continue;
    }
    if (/[A-Za-z_]/.test(char)) {
      let text = "";
      while (index < source.length && /[A-Za-z0-9_]/.test(source[index]!)) {
        text += source[index];
        index += 1;
      }
      tokens.push({ kind: "identifier", value: text });
      continue;
    }
    if ("+-*/^(),".includes(char)) {
      tokens.push({ kind: "operator", value: char });
      index += 1;
      continue;
    }
    throw new Error(`unexpected character “${char}” at ${index}`);
  }
  return tokens;
};

const FUNCTIONS: Record<string, number> = {
  clamp: 3,
  smooth: 1,
  abs: 1,
  sqrt: 1,
  pow: 2,
  mix: 3,
  min: 2,
  max: 2,
};

const parseExpression = (tokens: Token[]): AstNode => {
  let index = 0;
  const peek = (): Token | undefined => tokens[index];
  const take = (): Token => {
    const token = tokens[index];
    if (!token) throw new Error("expression ended early");
    index += 1;
    return token;
  };
  const parsePrimary = (): AstNode => {
    const token = take();
    if (token.kind === "number") return { kind: "number", value: token.number ?? 0 };
    if (token.kind === "identifier") {
      if (peek()?.value === "(") {
        take();
        const arity = FUNCTIONS[token.value];
        if (arity === undefined) throw new Error(`unknown function “${token.value}”`);
        const args: AstNode[] = [];
        if (peek()?.value !== ")") {
          for (;;) {
            args.push(parseSum());
            if (peek()?.value === ",") {
              take();
              continue;
            }
            break;
          }
        }
        if (take().value !== ")") throw new Error("missing closing bracket");
        if (args.length !== arity)
          throw new Error(`“${token.value}” takes ${arity} argument(s), got ${args.length}`);
        return { kind: "call", name: token.value, args };
      }
      return { kind: "variable", name: token.value };
    }
    if (token.value === "(") {
      const inner = parseSum();
      if (take().value !== ")") throw new Error("missing closing bracket");
      return inner;
    }
    if (token.value === "-")
      return {
        kind: "binary",
        op: "*",
        left: { kind: "number", value: -1 },
        right: parsePrimary(),
      };
    throw new Error(`unexpected token “${token.value}”`);
  };
  const parsePower = (): AstNode => {
    const base = parsePrimary();
    if (peek()?.value === "^") {
      take();
      return { kind: "binary", op: "^", left: base, right: parsePower() };
    }
    return base;
  };
  const parseProduct = (): AstNode => {
    let left = parsePower();
    while (peek()?.value === "*" || peek()?.value === "/") {
      const op = take().value;
      left = { kind: "binary", op, left, right: parsePower() };
    }
    return left;
  };
  const parseSum = (): AstNode => {
    let left = parseProduct();
    while (peek()?.value === "+" || peek()?.value === "-") {
      const op = take().value;
      left = { kind: "binary", op, left, right: parseProduct() };
    }
    return left;
  };
  const ast = parseSum();
  if (index < tokens.length) throw new Error(`unexpected token “${tokens[index]?.value}”`);
  return ast;
};

const compileAst = (node: AstNode, program: Instruction[]): void => {
  if (node.kind === "number") {
    program.push({ op: "push", value: node.value });
    return;
  }
  if (node.kind === "variable") {
    program.push({ op: "load", name: node.name });
    return;
  }
  if (node.kind === "binary") {
    compileAst(node.left, program);
    compileAst(node.right, program);
    program.push({ op: "binary", name: node.op });
    return;
  }
  for (const argument of node.args) compileAst(argument, program);
  program.push({ op: "call", name: node.name, arity: node.args.length });
};

const mathFunction = (name: string, args: number[]): number => {
  switch (name) {
    case "clamp":
      return Math.min(args[2] ?? 1, Math.max(args[1] ?? 0, args[0] ?? 0));
    case "smooth": {
      const t = clamp01(args[0] ?? 0);
      return t * t * (3 - 2 * t);
    }
    case "abs":
      return Math.abs(args[0] ?? 0);
    case "sqrt":
      return Math.sqrt(Math.max(0, args[0] ?? 0));
    case "pow":
      return Math.pow(Math.max(0, args[0] ?? 0), args[1] ?? 1);
    case "mix":
      return (args[0] ?? 0) + ((args[1] ?? 0) - (args[0] ?? 0)) * clamp01(args[2] ?? 0);
    case "min":
      return Math.min(args[0] ?? 0, args[1] ?? 0);
    case "max":
      return Math.max(args[0] ?? 0, args[1] ?? 0);
    default:
      throw new Error(`unknown function “${name}”`);
  }
};

export const evaluateProgram = (
  program: Instruction[],
  context: Record<string, number>,
): number => {
  const stack: number[] = [];
  for (const instruction of program) {
    if (instruction.op === "push") {
      stack.push(instruction.value);
      continue;
    }
    if (instruction.op === "load") {
      const value = context[instruction.name];
      if (value === undefined) throw new Error(`unknown variable “${instruction.name}”`);
      stack.push(value);
      continue;
    }
    if (instruction.op === "call") {
      const args: number[] = [];
      for (let count = 0; count < instruction.arity; count++) args.unshift(stack.pop() ?? 0);
      stack.push(mathFunction(instruction.name, args));
      continue;
    }
    const right = stack.pop() ?? 0;
    const left = stack.pop() ?? 0;
    if (instruction.name === "+") stack.push(left + right);
    else if (instruction.name === "-") stack.push(left - right);
    else if (instruction.name === "*") stack.push(left * right);
    else if (instruction.name === "/") stack.push(right === 0 ? 0 : left / right);
    else if (instruction.name === "^") stack.push(Math.pow(Math.max(0, left), right));
    else throw new Error(`unknown operator “${instruction.name}”`);
  }
  if (stack.length !== 1) throw new Error("program did not leave a single result");
  return stack[0] ?? 0;
};

export const MATERIAL_NODES: Record<string, string> = {
  lambert: "clamp(NdotL, 0, 1)",
  toon: "clamp(NdotL * 3 + 0.5, 0, 1)",
  rim: "pow(1 - NdotV, 2)",
  fresnel: "pow(1 - NdotV, 5)",
  pbr: "(0.04 + 0.96 * pow(1 - NdotV, 5)) * clamp(NdotL, 0, 1)",
  skin: "clamp(NdotL, 0, 1) * (0.6 + 0.4 * noise)",
  height: "clamp(depth / 6, 0, 1)",
  grit: "noise * 0.35",
};

/** Compiles named nodes (or explicit `name=expression` pairs) to one program. */
export function compileMaterial(nodes: string[], explicit: string[] = []): CompiledMaterial {
  const names: string[] = [];
  const program: Instruction[] = [];
  for (const spec of explicit) {
    const [name, ...rest] = spec.split("=");
    const expression = rest.join("=").trim();
    if (!expression) throw new Error(`node “${name}” has no expression`);
    const compiled: Instruction[] = [];
    compileAst(parseExpression(tokenize(expression)), compiled);
    names.push(name?.trim() || "custom");
    program.push(...compiled);
    if (names.length > 1) program.push({ op: "binary", name: "+" });
  }
  if (!program.length) {
    const chosen = nodes.length ? nodes : ["lambert"];
    for (const name of chosen) {
      const source = MATERIAL_NODES[name];
      if (!source) throw new Error(`unknown material node “${name}”`);
      const compiled: Instruction[] = [];
      compileAst(parseExpression(tokenize(source)), compiled);
      names.push(name);
      program.push(...compiled);
      if (names.length > 1) program.push({ op: "binary", name: "+" });
    }
  }
  return { program, nodes: names, instructions: program.length };
}

export interface MaterialReport {
  material: CompiledMaterial;
  tested: number;
  mean: number;
  peak: number;
  perNode: Array<{ node: string; mean: number }>;
}

/** Shades the traced hits with the compiled program and per-node means. */
export function shadeCompiled(
  scene: ShadeScene,
  material: CompiledMaterial,
  width = 48,
  height = 36,
  explicit: string[] = [],
): MaterialReport {
  const trace = tracePrimary(scene, width, height, 1);
  const sun = sunDirection(scene.render.hdr.rotation);
  const camera = trace.camera;
  let sum = 0;
  let peak = 0;
  let tested = 0;
  const perNodeSum = new Map<string, number>();
  const singlePrograms = new Map<string, Instruction[]>();
  for (const spec of explicit) {
    const [name, ...rest] = spec.split("=");
    const compiled: Instruction[] = [];
    compileAst(parseExpression(tokenize(rest.join("="))), compiled);
    singlePrograms.set(name?.trim() || "custom", compiled);
  }
  for (const name of material.nodes) {
    if (singlePrograms.has(name)) continue;
    const source = MATERIAL_NODES[name];
    if (!source) continue;
    const compiled: Instruction[] = [];
    compileAst(parseExpression(tokenize(source)), compiled);
    singlePrograms.set(name, compiled);
  }
  for (let index = 0; index < trace.width * trace.height; index++) {
    const hit = trace.hits[index];
    if (!hit) continue;
    tested += 1;
    const view = norm(sub(camera.eye, hit.point));
    const context = {
      NdotL: Math.max(0, dot(hit.normal, sun)),
      NdotV: Math.max(0, dot(hit.normal, view)),
      fresnel: Math.pow(1 - Math.max(0, dot(hit.normal, view)), 5),
      depth: hit.t,
      noise: fbm((hit.point.x + 4) * 3, (hit.point.z + 4) * 3, 7, 3),
      y: hit.point.y,
    };
    const value = clamp01(evaluateProgram(material.program, context));
    sum += value;
    peak = Math.max(peak, value);
    for (const [name, program] of singlePrograms) {
      perNodeSum.set(
        name,
        (perNodeSum.get(name) ?? 0) + clamp01(evaluateProgram(program, context)),
      );
    }
  }
  return {
    material,
    tested,
    mean: tested ? sum / tested : 0,
    peak,
    perNode: [...perNodeSum.entries()].map(([node, total]) => ({
      node,
      mean: tested ? total / tested : 0,
    })),
  };
}

export interface ProgressiveReport {
  passes: number;
  rays: number;
  pixelSamples: number;
  meanLuma: number;
  /** Mean absolute change between the last two accumulated images. */
  convergence: number;
  firstPassDelta: number;
  milliseconds: number;
}

/** Progressive accumulation: new rays each pass, measured convergence. */
export function progressiveTrace(
  scene: ShadeScene,
  width = 48,
  height = 36,
  passes = 4,
): ProgressiveReport {
  const started = now();
  const accumulated = new Float32Array(width * height * 3);
  let rays = 0;
  let previous = new Float32Array(width * height * 3);
  let firstPassDelta = 0;
  let convergence = 0;
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let pass = 0; pass < passes; pass++) {
    const trace = tracePrimary(scene, width, height, pass === 0 ? 1 : 2, pass * golden);
    rays += trace.rays;
    for (let index = 0; index < accumulated.length; index++) {
      accumulated[index] = (accumulated[index] ?? 0) + (trace.color[index] ?? 0);
    }
    const mean = pass + 1;
    let delta = 0;
    for (let index = 0; index < accumulated.length; index++) {
      delta += Math.abs((accumulated[index] ?? 0) / mean - (previous[index] ?? 0) / (pass || 1));
    }
    delta /= accumulated.length;
    if (pass === 0) firstPassDelta = delta;
    convergence = delta;
    previous = accumulated.slice();
  }
  const img = makeImage(width, height, () => [0, 0, 0, 1]);
  for (let index = 0; index < width * height; index++) {
    img.data[index * 4] = clamp01((accumulated[index * 3] ?? 0) / passes);
    img.data[index * 4 + 1] = clamp01((accumulated[index * 3 + 1] ?? 0) / passes);
    img.data[index * 4 + 2] = clamp01((accumulated[index * 3 + 2] ?? 0) / passes);
  }
  return {
    passes,
    rays,
    pixelSamples: rays / (width * height),
    meanLuma: meanLuma(img),
    convergence,
    firstPassDelta,
    milliseconds: now() - started,
  };
}

/* ── Tool runners ──────────────────────────────────────────────────────── */

const resolution = (options: RenderOptions): { width: number; height: number } => {
  const size = Math.round(options.resolution ?? 64);
  const clamped = Math.max(16, Math.min(96, Number.isFinite(size) ? size : 64));
  return { width: clamped, height: Math.max(12, Math.round((clamped * 3) / 4)) };
};

const sceneFor = (project: AnimProject): ShadeScene | null => {
  const scene = buildShadeScene(project);
  return scene.tris.length ? scene : null;
};

/** Every render id runs a real pass, or returns null when there is no geometry. */
export function renderOutcome(
  id: string,
  project: AnimProject,
  options: RenderOptions = {},
): RenderReport | null {
  const scene = sceneFor(project);
  if (!scene) return null;
  const { width, height } = resolution(options);
  switch (id) {
    case "S381": {
      const samples = Math.round(bounded(options.samples, 4, 1, 8));
      const trace = tracePrimary(scene, width, height, samples);
      const img = traceImage(trace);
      let deepest = 0;
      for (const value of trace.depth)
        if (Number.isFinite(value)) deepest = Math.max(deepest, value);
      return {
        summary: `High-precision viewport trace: ${trace.rays} float64 primary rays (${samples} per pixel) over ${scene.tris.length} triangles, ${trace.hitCount} hit pixel(s), mean luma ${meanLuma(img).toFixed(3)}, deepest hit ${deepest.toFixed(2)} units.`,
        details: [
          { label: "Resolution", value: `${width}×${height}` },
          { label: "Samples/pixel", value: String(samples) },
          { label: "Rays", value: String(trace.rays) },
          { label: "Hit pixels", value: String(trace.hitCount) },
          { label: "Deepest hit", value: `${deepest.toFixed(2)} units` },
          { label: "Precision", value: "float64 CPU accumulation" },
        ],
      };
    }
    case "S389": {
      const started = now();
      const trace = tracePrimary(scene, Math.min(width, 56), Math.min(height, 42), 1);
      const elapsed = Math.max(0.1, now() - started);
      const img = traceImage(trace);
      return {
        summary: `Viewport ray-trace preview: ${trace.rays} rays in ${elapsed.toFixed(1)} ms (${Math.round(trace.rays / (elapsed / 1000)).toLocaleString()} rays/s) at ${trace.width}×${trace.height}, ${trace.hitCount} hit pixel(s), mean luma ${meanLuma(img).toFixed(3)}.`,
        details: [
          { label: "Preview size", value: `${trace.width}×${trace.height}` },
          { label: "Rays", value: String(trace.rays) },
          { label: "CPU time", value: `${elapsed.toFixed(1)} ms` },
          { label: "Hit pixels", value: String(trace.hitCount) },
          {
            label: "Hit rate",
            value: `${((trace.hitCount / (trace.rays || 1)) * 100).toFixed(1)}%`,
          },
        ],
      };
    }
    case "S391": {
      const trace = tracePrimary(scene, width, height, 1);
      const img = traceImage(trace);
      const palette = scene.render.cel.palette.length
        ? scene.render.cel.palette
        : ["#101018", "#5a5a70", "#c8c8d8", "#ffffff"];
      const bands = Math.max(
        2,
        Math.min(palette.length, Math.round(scene.render.quality / 20) + 2),
      );
      const quantized = celQuantize(img, palette, bands);
      return {
        summary: `Ray-traced viewport shading: ${trace.hitCount}/${width * height} pixels shaded from ${scene.tris.length} triangles, ${bands} cel band(s) over ${palette.length} palette colour(s), ${quantized.used} colour(s) used, mean luma ${meanLuma(quantized.out).toFixed(3)}.`,
        details: [
          { label: "Shading mode", value: scene.render.shading },
          { label: "Cel bands", value: String(bands) },
          { label: "Palette", value: `${palette.length} colour(s)` },
          { label: "Colours used", value: String(quantized.used) },
          { label: "Rays", value: String(trace.rays) },
        ],
      };
    }
    case "S399": {
      const size = { width: Math.min(width, 56), height: Math.min(height, 42) };
      const raster = rasterize(scene, size.width, size.height);
      const trace = raytrace(scene, size.width, size.height, 0);
      const difference = psnr(raster.img, trace.img);
      return {
        summary: `Preview comparison at ${size.width}×${size.height}: raster ${raster.hit} pixel(s) vs traced ${trace.hits} hit(s) of ${trace.rays} rays, PSNR ${Number.isFinite(difference) ? `${difference.toFixed(2)} dB` : "identical images"}, mean luma ${meanLuma(trace.img).toFixed(3)}.`,
        details: [
          { label: "Raster hits", value: String(raster.hit) },
          { label: "Trace hits", value: String(trace.hits) },
          { label: "Trace rays", value: String(trace.rays) },
          {
            label: "PSNR",
            value: Number.isFinite(difference) ? `${difference.toFixed(2)} dB` : "identical",
          },
          { label: "Mean depth", value: trace.meanDepth.toFixed(2) },
        ],
      };
    }
    case "S401": {
      const wave = lightWave(scene, width, height, Math.round(bounded(options.samples, 5, 1, 12)));
      return {
        summary: `Light wave pass: ${wave.sources} coherent source(s) superposed over ${width}×${height} samples, ${wave.fringes} fringe crossing(s), mean intensity ${wave.meanIntensity.toFixed(3)}, wavelength ${wave.wavelength} units.`,
        details: [
          { label: "Sources", value: String(wave.sources) },
          { label: "Fringes", value: String(wave.fringes) },
          { label: "Mean intensity", value: wave.meanIntensity.toFixed(3) },
          { label: "Wavelength", value: `${wave.wavelength} units` },
        ],
      };
    }
    case "S411": {
      const shadows = tracedShadows(scene, width, height);
      if (!shadows.tested)
        return {
          summary: "Ray-traced shadow pass found no surface to shade.",
          details: [{ label: "Tested pixels", value: "0" }],
        };
      if (!shadows.facing)
        return {
          summary: `Ray-traced shadows: all ${shadows.tested} shaded pixel(s) face away from the sun, so no sun-facing surface casts or receives a shadow.`,
          details: [
            { label: "Shaded pixels", value: String(shadows.tested) },
            { label: "Sun-facing", value: "0" },
            {
              label: "Sun angle",
              value: `${((Math.asin(Math.max(-1, Math.min(1, sunDirection(scene.render.hdr.rotation).y))) * 180) / Math.PI).toFixed(1)}°`,
            },
          ],
        };
      return {
        summary: `Ray-traced shadows: ${shadows.rays} shadow ray(s) over ${shadows.facing} sun-facing pixel(s) (${shadows.backfacing} back-lit skipped), ${shadows.shadowed} in shadow (${(shadows.fraction * 100).toFixed(1)}%), ${shadows.hardShadowed} fully occluded, soft coverage ${shadows.softCoverage.toFixed(3)}.`,
        details: [
          { label: "Shaded pixels", value: String(shadows.tested) },
          { label: "Sun-facing", value: String(shadows.facing) },
          { label: "Shadowed", value: String(shadows.shadowed) },
          { label: "Hard shadowed", value: String(shadows.hardShadowed) },
          { label: "Shadow rays", value: String(shadows.rays) },
        ],
      };
    }
    case "S415": {
      const steps = Math.round(bounded(options.steps, 24, 4, 64));
      const volume = marchVolume(scene, width, height, steps, "smoke");
      if (!volume) return null;
      return {
        summary: `Smoke and dust volume: ${steps} march step(s) per ray over ${volume.tested} ray(s), mean optical depth ${volume.meanOptical.toFixed(3)}, mean transmittance ${volume.meanTransmit.toFixed(3)}, ${(volume.coverage * 100).toFixed(1)}% of pixels occluded, peak density ${volume.peakDensity.toFixed(3)}.`,
        details: [
          { label: "March steps", value: String(steps) },
          { label: "Mean optical depth", value: volume.meanOptical.toFixed(3) },
          { label: "Mean transmittance", value: volume.meanTransmit.toFixed(3) },
          { label: "Coverage", value: `${(volume.coverage * 100).toFixed(1)}%` },
          { label: "Peak density", value: volume.peakDensity.toFixed(3) },
        ],
      };
    }
    case "S421": {
      const steps = Math.round(bounded(options.steps, 20, 4, 64));
      const volume = marchVolume(scene, width, height, steps, "scatter");
      if (!volume) return null;
      const sun = sunDirection(scene.render.hdr.rotation);
      return {
        summary: `Light scattering: ${steps} march step(s) per ray, ${volume.rays} ray(s), mean optical depth ${volume.meanOptical.toFixed(3)}, in-scattered energy ${volume.energy.toFixed(2)}, sun elevation ${((Math.asin(Math.max(-1, Math.min(1, sun.y))) * 180) / Math.PI).toFixed(1)}°.`,
        details: [
          { label: "March steps", value: String(steps) },
          { label: "Mean optical depth", value: volume.meanOptical.toFixed(3) },
          { label: "In-scatter energy", value: volume.energy.toFixed(2) },
          { label: "Mean transmittance", value: volume.meanTransmit.toFixed(3) },
        ],
      };
    }
    case "S426": {
      const explicit = (options.nodes ?? []).filter((entry) => entry.includes("="));
      const names = (options.nodes ?? []).filter((entry) => !entry.includes("="));
      let material: CompiledMaterial;
      try {
        material = compileMaterial(names.length ? names : [], explicit);
      } catch (error) {
        return {
          summary: `Material compiler rejected the graph: ${error instanceof Error ? error.message : String(error)}.`,
          details: [{ label: "Nodes", value: "0 compiled" }],
        };
      }
      const shaded = shadeCompiled(scene, material, width, height, explicit);
      const perNode = shaded.perNode
        .map((entry) => `${entry.node} ${entry.mean.toFixed(2)}`)
        .join(", ");
      return {
        summary: `Material compiler: ${material.nodes.length} node(s) → ${material.instructions} instruction(s), shaded ${shaded.tested} pixel(s), mean ${shaded.mean.toFixed(3)}, peak ${shaded.peak.toFixed(3)}${perNode ? ` (${perNode})` : ""}.`,
        details: [
          { label: "Nodes", value: material.nodes.join(", ") },
          { label: "Instructions", value: String(material.instructions) },
          { label: "Shaded pixels", value: String(shaded.tested) },
          { label: "Mean / peak", value: `${shaded.mean.toFixed(3)} / ${shaded.peak.toFixed(3)}` },
        ],
      };
    }
    case "S431": {
      const passes = Math.round(bounded(options.samples, 4, 2, 8));
      const progressive = progressiveTrace(scene, width, height, passes);
      return {
        summary: `Progressive viewport trace: ${passes} pass(es), ${progressive.rays} ray(s) (${progressive.pixelSamples.toFixed(1)} samples/pixel), convergence ${progressive.convergence.toFixed(4)} (first pass ${progressive.firstPassDelta.toFixed(4)}), mean luma ${progressive.meanLuma.toFixed(3)}, ${progressive.milliseconds.toFixed(1)} ms of CPU time.`,
        details: [
          { label: "Passes", value: String(passes) },
          { label: "Rays", value: String(progressive.rays) },
          { label: "Samples/pixel", value: progressive.pixelSamples.toFixed(2) },
          { label: "Convergence", value: progressive.convergence.toFixed(4) },
          { label: "CPU time", value: `${progressive.milliseconds.toFixed(1)} ms` },
        ],
      };
    }
    case "S441": {
      const samplesPerHit = Math.round(bounded(options.samples, 4, 1, 8));
      const gi = gatherGI(scene, width, height, samplesPerHit);
      if (!gi.tested)
        return {
          summary: "Global illumination pass found no surface to gather from.",
          details: [{ label: "Gather rays", value: "0" }],
        };
      return {
        summary: `One-bounce global illumination: ${gi.rays} gather ray(s) over ${gi.tested} hit pixel(s), ${gi.skyHits} sky hit(s) and ${gi.surfaceHits} surface bounce(s), indirect ${gi.meanIndirect.toFixed(3)} vs direct ${gi.meanDirect.toFixed(3)} (${(gi.ratio * 100).toFixed(1)}%).`,
        details: [
          { label: "Gather rays", value: String(gi.rays) },
          { label: "Sky / surface hits", value: `${gi.skyHits} / ${gi.surfaceHits}` },
          { label: "Mean indirect", value: gi.meanIndirect.toFixed(3) },
          { label: "Mean direct", value: gi.meanDirect.toFixed(3) },
          { label: "Bounces", value: "1" },
        ],
      };
    }
    case "S445": {
      const steps = Math.round(bounded(options.steps, 28, 4, 64));
      const heat = bounded(options.samples, scene.render.fire.heat, 0, 150);
      const fire = marchVolume(scene, width, height, steps, "fire", heat);
      if (!fire)
        return {
          summary: "Fire volume found no geometry to emit around: add an object first.",
          details: [{ label: "March steps", value: String(steps) }],
        };
      return {
        summary: `Fire and spark volume: ${steps} march step(s), heat ${heat.toFixed(0)}%, ${fire.hotSamples} hot sample(s), peak density ${fire.peakDensity.toFixed(3)}, emitted energy ${fire.energy.toFixed(2)}, mean transmittance ${fire.meanTransmit.toFixed(3)}.`,
        details: [
          { label: "March steps", value: String(steps) },
          { label: "Heat", value: `${heat.toFixed(0)}%` },
          { label: "Hot samples", value: String(fire.hotSamples) },
          { label: "Emitted energy", value: fire.energy.toFixed(2) },
        ],
      };
    }
    default:
      return null;
  }
}
