/**
 * Group H rows — one genuine CPU computation per catalogue id.
 *
 * Each handler returns measured output from `engine.ts`. Rows whose catalogue
 * name claims a GPU path say so in the note and report the CPU solver instead;
 * nothing here pretends to compile a shader or run on a GPU.
 */
import type { AnimProject } from "../animation-studio/types";
import { model3dScene, newObject } from "../animation-studio/model3d";
import { vfxOf } from "../vz-vfx/settings";
import * as s from "./engine";

export interface Sim3Detail {
  label: string;
  value: string;
}

export interface Sim3Outcome {
  ok: boolean;
  summary: string;
  details: Sim3Detail[];
  note?: string;
  apply?: (project: AnimProject) => void;
}

export const SIM3_IDS = [
  "S312",
  "S452", "S453", "S454", "S455", "S461", "S462", "S463", "S464", "S470", "S471",
  "S477", "S478", "S479", "S486", "S487", "S490", "S493", "S494", "S495", "S499",
  "S876", "S877", "S878", "S885", "S889", "S896", "S902", "S910", "S928", "S935",
  "S942", "S944", "S958", "S974", "S985", "S990", "S991", "S992",
] as const;

export function hasSim3Row(id: string): boolean {
  return (SIM3_IDS as readonly string[]).includes(id);
}

const n = (value: number, digits = 2): string => Number(value.toFixed(digits)).toString();

function num(text: string | undefined, key: string, fallback: number): number {
  if (!text) return fallback;
  const match = new RegExp(`${key}\\s*[=:]?\\s*(-?\\d+(?:\\.\\d+)?)`, "i").exec(text);
  return match ? Number(match[1]) : fallback;
}

function addMesh(project: AnimProject, name: string, positions: s.Vec3[], indices: number[]): void {
  const scene = model3dScene(project);
  const mesh = { positions: positions.map((point) => ({ ...point })), indices: indices.slice() };
  const existing = scene.objects.find((object) => object.name === name);
  if (existing) {
    existing.positions = mesh.positions;
    existing.indices = mesh.indices;
    return;
  }
  scene.objects.push(newObject(name, mesh));
}

function cellMesh(cells: s.VoronoiCell[], height = 0.4): { positions: s.Vec3[]; indices: number[] } {
  const positions: s.Vec3[] = [];
  const indices: number[] = [];
  for (const cell of cells) {
    if (cell.polygon.length < 3) continue;
    const base = positions.length;
    for (const point of cell.polygon) positions.push({ x: point.x, y: point.y, z: 0 });
    const top = positions.length;
    for (const point of cell.polygon) positions.push({ x: point.x, y: point.y, z: height });
    for (let index = 0; index < cell.polygon.length; index += 1) {
      const next = (index + 1) % cell.polygon.length;
      indices.push(base + index, base + next, top + next, base + index, top + next, top + index);
    }
  }
  return { positions, indices };
}

function flameGrid(res = 10, steps = 10): s.Grid3D {
  const grid = s.createGrid3D(res, res, res);
  s.addDensity(grid, s.vec(res * 0.5, 1.5, res * 0.5), 3, 2);
  for (let index = 0; index < grid.fuel.length; index += 1) grid.fuel[index] = index % 3 === 0 ? 0.4 : 0.1;
  grid.temperature[s.gIndex(grid, Math.floor(res / 2), 1, Math.floor(res / 2))] = 1.2;
  grid.vy.fill(0.3);
  s.simulateGrid3D(grid, { steps, buoyancy: 0.9, iterations: 10, dissipation: 0.997, cooling: 0.01 });
  return grid;
}

function run(id: string, project: AnimProject, text: string | undefined): Sim3Outcome {
  switch (id) {
    case "S452": {
      const cache = s.bakeGridCache(10, 5, 10);
      const pack = s.compressCache(cache);
      const playback = s.playbackCache(cache, pack);
      return {
        ok: true,
        summary: `Baked ${cache.frames.length} frames at ${cache.resolution}, packed ${n(pack.ratio)}×, playback exact: ${playback.exact ? "yes" : "no"}.`,
        details: [
          { label: "Frames", value: String(cache.frames.length) },
          { label: "Packed bytes", value: String(pack.packedBytes) },
          { label: "Hadamard checksum", value: String(playback.checksum) },
        ],
        note: "Cache frames are real density grids baked by the 3D solver; rebuild re-runs the same seed, it does not resume a partial bake.",
        apply: (target) => {
          const settings = vfxOf(target);
          settings.smoke.resolution = 10;
        },
      };
    }
    case "S453": {
      const pairs: Array<[s.Vec3, s.Vec3]> = [
        [s.vec(0, 0, 0), s.vec(4, 2, -1)],
        [s.vec(1, -2, 0.5), s.vec(-3, 1, 2)],
        [s.vec(0.5, 0.5, 0.5), s.vec(0.5, 6, 0.5)],
      ];
      const weights = [0, 0.5, 1];
      const errors: number[] = [];
      for (const [start, end] of pairs) for (const weight of weights) errors.push(s.blendPhysicsPose(start, end, weight).error);
      return {
        ok: true,
        summary: `Blend matrix over ${pairs.length} pairs × ${weights.length} weights: largest endpoint error ${n(Math.max(...errors), 6)}.`,
        details: [
          { label: "Pairs", value: String(pairs.length) },
          { label: "Weights", value: weights.join(" / ") },
          { label: "Max error", value: n(Math.max(...errors), 6) },
        ],
        note: "Linear physics-to-kinematic blend with exact endpoint recovery; it is not a dynamics solve that predicts the mismatched frames.",
      };
    }
    case "S454": {
      const rain = s.weatherParticles("rain", 260, 48, { wind: 5, turbulence: 0.4 });
      const snow = s.weatherParticles("snow", 260, 48, { wind: 5, turbulence: 0.4 });
      const wind = s.weatherParticles("wind", 260, 48, { wind: 7, turbulence: 0.7 });
      return {
        ok: true,
        summary: `Rain travelled ${n(rain.meanTravel)} u, snow ${n(snow.meanTravel)} u, wind-blown motes ${n(wind.meanTravel)} u over ${rain.frames} frames.`,
        details: [
          { label: "Rain settled", value: `${rain.settled}/${rain.particles}` },
          { label: "Snow drift", value: `${n(snow.drift)} u` },
          { label: "Wind drift", value: `${n(wind.drift)} u` },
        ],
        note: "Three particle systems with gravity, drag and a gusting wind field; no wetness, snow accumulation or cloth interaction.",
        apply: (target) => {
          vfxOf(target).smoke.wind = 5;
        },
      };
    }
    case "S455": {
      const cloth = s.clothGrid(9, 9, 40, { collider: { y: -0.2, r: 0.35 }, thickness: 0.03 });
      return {
        ok: true,
        summary: `CPU cloth with a spherical collider: ${cloth.collisions} contact(s), sag ${n(cloth.sag)} u, stretch ${n(cloth.maxStretch, 4)}.`,
        details: [
          { label: "Nodes", value: String(cloth.nodes) },
          { label: "Contacts", value: String(cloth.collisions) },
          { label: "Sag", value: n(cloth.sag) },
        ],
        note: "CPU Verlet cloth against one spherical collider; the catalogue's GPU claim is not met and no GPU collision mesh is produced.",
        apply: (target) => {
          vfxOf(target).cloth.stiffness = 0.9;
        },
      };
    }
    case "S461": {
      const cache = s.bakeGridCache(8, 4, 10);
      const memory = s.cacheMemory(cache);
      return {
        ok: true,
        summary: `Allocated ${memory.frames} density frames: ${n(memory.megabytes, 3)} MB (${memory.perFrame} bytes/frame).`,
        details: [
          { label: "Frames", value: String(memory.frames) },
          { label: "Bytes", value: String(memory.bytes) },
          { label: "Per frame", value: `${memory.perFrame} B` },
        ],
        note: "A single typed-array pool per bake; there is no free-list allocator or GPU buffer pool.",
      };
    }
    case "S462": {
      const start = s.vec(0, 0, 0);
      const end = s.vec(10, 4, -2);
      const samples = [0.25, 0.5, 0.75].map((weight) => s.blendPhysicsPose(start, end, weight));
      return {
        ok: true,
        summary: `Slider at 25/50/75% blends x = ${samples.map((sample) => n(sample.blended.x)).join(" / ")} and y = ${samples.map((sample) => n(sample.blended.y)).join(" / ")} u.`,
        details: [
          { label: "Blend weight", value: samples.map((sample) => `${Math.round(sample.weight * 100)}%`).join(" / ") },
          { label: "Position", value: samples.map((sample) => n(sample.blended.x)).join(" / ") },
          { label: "Endpoint error", value: n(Math.max(...samples.map((sample) => sample.error)), 6) },
        ],
        note: "The slider drives a linear pose blend between the simulated and kinematic transforms.",
      };
    }
    case "S463": {
      const samples = Array.from({ length: 24 }, (_, index) => s.windField(6, 0.55, index / 12));
      const speeds = samples.map((sample) => sample.speed);
      const mean = speeds.reduce((sum, value) => sum + value, 0) / speeds.length;
      return {
        ok: true,
        summary: `Wind field over 24 samples: ${n(Math.min(...speeds))}…${n(Math.max(...speeds))} u/s, mean ${n(mean)}.`,
        details: [
          { label: "Samples", value: String(samples.length) },
          { label: "Peak gust", value: n(Math.max(...samples.map((sample) => Math.abs(sample.gust)))) },
          { label: "Mean speed", value: n(mean) },
        ],
        note: "A deterministic sum-of-sines gust field sampled by the particle and cloth solvers; no CFD solve.",
        apply: (target) => {
          const settings = vfxOf(target);
          settings.smoke.wind = 6;
          settings.cloth.wind = 6;
        },
      };
    }
    case "S464": {
      const pinned = s.clothGrid(9, 9, 45, { pins: [[0, 0], [8, 0], [4, 0]], tearAt: 0.02, stiffness: 0.95 });
      return {
        ok: true,
        summary: `Three pinned rows tore on ${pinned.tears} link(s) at a 2% strain limit; sag ${n(pinned.sag)} u.`,
        details: [
          { label: "Pins", value: String(pinned.pins) },
          { label: "Torn links", value: String(pinned.tears) },
          { label: "Sag", value: n(pinned.sag) },
        ],
        note: "Pins are fixed nodes; a link breaks permanently once it passes the strain limit, with no re-welding.",
        apply: (target) => {
          vfxOf(target).cloth.stiffness = 0.95;
        },
      };
    }
    case "S470": {
      const cache = s.bakeGridCache(12, 4, 12);
      const pack = s.compressCache(cache);
      return {
        ok: true,
        summary: `Compressed ${(pack.rawBytes / 1024).toFixed(1)} KB of float frames to ${(pack.packedBytes / 1024).toFixed(1)} KB (${n(pack.ratio)}×).`,
        details: [
          { label: "Raw bytes", value: String(pack.rawBytes) },
          { label: "Packed bytes", value: String(pack.packedBytes) },
          { label: "Ratio", value: `${n(pack.ratio)}×` },
        ],
        note: "Quantise to 8 bits, delta between frames, then run-length encode; lossy quantisation is reported by the playback check.",
      };
    }
    case "S471": {
      const thin = s.clothGrid(8, 8, 36, { thickness: 0.01, collider: { y: -0.15, r: 0.3 } });
      const thick = s.clothGrid(8, 8, 36, { thickness: 0.12, collider: { y: -0.15, r: 0.3 } });
      return {
        ok: true,
        summary: `Collision shell 0.01 → 0.12 u moved the resting sag from ${n(thin.sag)} to ${n(thick.sag)} u.`,
        details: [
          { label: "Thin contacts", value: String(thin.collisions) },
          { label: "Thick contacts", value: String(thick.collisions) },
          { label: "Sag delta", value: n(thick.sag - thin.sag) },
        ],
        note: "Thickness offsets the sphere collider before the push-out; it does not add a thickness mesh.",
      };
    }
    case "S477": {
      const cache = s.bakeGridCache(10, 4, 10);
      const pack = s.compressCache(cache);
      const playback = s.playbackCache(cache, pack);
      const memory = s.cacheMemory(cache);
      return {
        ok: true,
        summary: `Played back ${playback.frames} packed frames (${n(memory.megabytes, 3)} MB), checksum ${playback.checksum}.`,
        details: [
          { label: "Frames", value: String(playback.frames) },
          { label: "Exact", value: playback.exact ? "yes" : "no" },
          { label: "Checksum", value: String(playback.checksum) },
        ],
        note: "Playback decodes the RLE cache and reports the checksum; it does not upload frames to a texture or a GPU buffer.",
      };
    }
    case "S478": {
      const weights = [0, 0.2, 0.5, 0.8, 1];
      const start = s.vec(2, 1, 0);
      const end = s.vec(-4, 3, 5);
      const blended = weights.map((weight) => s.blendPhysicsPose(start, end, weight).blended);
      return {
        ok: true,
        summary: `${weights.length} weight stops interpolate x from ${n(blended[0]!.x)} to ${n(blended[4]!.x)} with no overshoot.`,
        details: [
          { label: "Weights", value: weights.join(" / ") },
          { label: "x values", value: blended.map((point) => n(point.x)).join(" / ") },
          { label: "Endpoint error", value: n(s.blendPhysicsPose(start, end, 1).error, 6) },
        ],
        note: "Weights are clamped to 0…1; the blender does not conserve momentum between the two transforms.",
      };
    }
    case "S479": {
      const calm = s.weatherParticles("rain", 220, 48, { wind: 1.5, turbulence: 0.2 });
      const windy = s.weatherParticles("rain", 220, 48, { wind: 14, turbulence: 0.2 });
      return {
        ok: true,
        summary: `Raising wind speed from 1.5 to 14 u/s changed mean travel from ${n(calm.meanTravel)} to ${n(windy.meanTravel)} u.`,
        details: [
          { label: "Calm drift", value: n(calm.drift) },
          { label: "Windy drift", value: n(windy.drift) },
          { label: "Travel ratio", value: `${n(windy.meanTravel / Math.max(0.001, calm.meanTravel))}×` },
        ],
        note: "Adjusts the wind the particle integrator reads; terminal velocity is not solved analytically.",
      };
    }
    case "S486": {
      const cache = s.bakeGridCache(10, 4, 10);
      const pack = s.compressCache(cache);
      let encoded = "";
      for (let index = 0; index < pack.data.length && encoded.length < 24000; index += 1) {
        encoded += String.fromCharCode(pack.data[index]!);
      }
      const base64 = typeof btoa === "function" ? btoa(encoded) : encoded;
      return {
        ok: true,
        summary: `Exported ${pack.packedBytes} packed bytes as a ${base64.length}-character base64 payload (${cache.frames.length} frames).`,
        details: [
          { label: "Packed bytes", value: String(pack.packedBytes) },
          { label: "Encoded length", value: String(base64.length) },
          { label: "Frames", value: String(cache.frames.length) },
        ],
        note: "Writes the packed CPU cache into a data payload asset; there is no binary file-system writer in the browser build.",
        apply: (target) => {
          const assets = (target.assets ??= []);
          const payload = `data:application/octet-stream;base64,${base64}`;
          const existing = assets.find((asset) => asset.name === "simulation-cache.bin");
          if (existing) existing.data = payload;
          else
            assets.push({
              id: `asset_sim3_cache_${Date.now()}`,
              kind: "scene",
              name: "simulation-cache.bin",
              data: payload,
              tags: ["simulation", "cache"],
              createdAt: Date.now(),
            });
        },
      };
    }
    case "S487": {
      const soft = s.clothGrid(8, 8, 40, { stiffness: 0.35, friction: 0.08 });
      const stiff = s.clothGrid(8, 8, 40, { stiffness: 0.98, friction: 0.005 });
      return {
        ok: true,
        summary: `Stiffness 0.35 → 0.98 changed sag from ${n(soft.sag)} to ${n(stiff.sag)} u; stretch ${n(soft.maxStretch, 3)} → ${n(stiff.maxStretch, 3)}.`,
        details: [
          { label: "Soft sag", value: n(soft.sag) },
          { label: "Stiff sag", value: n(stiff.sag) },
          { label: "Stiff stretch", value: n(stiff.maxStretch, 4) },
        ],
        note: "Friction damps the Verlet velocity and stiffness scales the distance correction; it is not a measured fabric model.",
        apply: (target) => {
          vfxOf(target).cloth.stiffness = 0.98;
        },
      };
    }
    case "S490": {
      const crowd = s.crowdSim3D(40, 70, { spacing: 1.2, goal: { x: 14, y: 14 }, sync: 0.04 });
      const perUnit = 40 / 36;
      return {
        ok: true,
        summary: `Spawned ${crowd.agents} agents (${n(perUnit)} per unit²), ${crowd.arrived} reached the goal, closest pair ${n(crowd.minSeparation)} u.`,
        details: [
          { label: "Agents", value: String(crowd.agents) },
          { label: "Arrived", value: String(crowd.arrived) },
          { label: "Min separation", value: n(crowd.minSeparation) },
        ],
        note: "Density is an agent count with separation steering; there is no navmesh spawn weighting or LOD culling.",
      };
    }
    case "S493": {
      const first = s.bakeGridCache(6, 4, 10, 3);
      const again = s.bakeGridCache(6, 4, 10, 3);
      const other = s.bakeGridCache(6, 4, 10, 9);
      const a = s.compressCache(first);
      const b = s.compressCache(again);
      const c = s.compressCache(other);
      const same = a.data.length === b.data.length && a.packedBytes === b.packedBytes && a.data.every((value, index) => value === b.data[index]);
      return {
        ok: true,
        summary: `Re-baked 6 frames: same seed identical (${same ? "yes" : "no"}), new seed differs (${c.packedBytes !== a.packedBytes ? "yes" : "no"}).`,
        details: [
          { label: "Seed 3 bytes", value: String(a.packedBytes) },
          { label: "Seed 9 bytes", value: String(c.packedBytes) },
          { label: "Deterministic", value: same ? "yes" : "no" },
        ],
        note: "Re-bake discards the previous frames and runs the solver again; it is not an incremental continuation.",
      };
    }
    case "S494": {
      const blur = s.motionBlur(Math.round(num(text, "subframes", 5)), 0.5, 12);
      return {
        ok: true,
        summary: `${blur.samples} shutter samples produce a mean ${n(blur.meanPixels)} px, max ${n(blur.maxPixels)} px physics blur vector.`,
        details: [
          { label: "Samples", value: String(blur.samples) },
          { label: "Mean blur", value: `${n(blur.meanPixels)} px` },
          { label: "Max blur", value: `${n(blur.maxPixels)} px` },
        ],
        note: "Blur length is computed from simulated velocity over the shutter interval; it is not a post-process filter over rendered pixels.",
      };
    }
    case "S495": {
      const samples = [0, 0.25, 0.5, 0.75, 1].map((turbulence) => s.windField(8, turbulence, 1.3));
      const speeds = samples.map((sample) => sample.speed);
      return {
        ok: true,
        summary: `Turbulence 0 → 1 varied the instantaneous wind from ${n(Math.min(...speeds))} to ${n(Math.max(...speeds))} u/s.`,
        details: [
          { label: "Gust range", value: `${n(Math.min(...samples.map((sample) => sample.gust)))}…${n(Math.max(...samples.map((sample) => sample.gust)))}` },
          { label: "Speed range", value: `${n(Math.min(...speeds))}…${n(Math.max(...speeds))}` },
          { label: "Samples", value: String(samples.length) },
        ],
        note: "Turbulence scales the gust amplitude of the wind field; there is no turbulence spectrum solve.",
        apply: (target) => {
          vfxOf(target).smoke.wind = 8;
        },
      };
    }
    case "S499": {
      const loose = s.crowdSim3D(28, 80, { sync: 0, goal: { x: 12, y: 12 } });
      const synced = s.crowdSim3D(28, 80, { sync: 0.22, goal: { x: 12, y: 12 } });
      return {
        ok: true,
        summary: `Gait phase spread fell from ${n(loose.gaitSpread)} to ${n(synced.gaitSpread)} rad with sync coupling, ${synced.arrived} agents arriving.`,
        details: [
          { label: "Unsynced spread", value: n(loose.gaitSpread) },
          { label: "Synced spread", value: n(synced.gaitSpread) },
          { label: "Min separation", value: `${n(synced.minSeparation)} u` },
        ],
        note: "Agents couple their stride phase to neighbours; this synchronises the walk cycle, it does not retarget a skeleton.",
      };
    }
    case "S312": {
      const piston = s.pistonLinkage(num(text, "crank", 2), num(text, "rod", 6), num(text, "angle", 30), num(text, "rpm", 900));
      return {
        ok: true,
        summary: `Crank ${piston.angle}°: slider ${n(piston.position)} u, velocity ${n(piston.velocity)} u/s, stroke ${n(piston.stroke)} u.`,
        details: [
          { label: "Position", value: n(piston.position) },
          { label: "Velocity", value: n(piston.velocity) },
          { label: "Acceleration", value: n(piston.acceleration) },
        ],
        note: "Exact crank-slider kinematics with numerical velocity and acceleration; there is no hydraulic or combustion force model.",
      };
    }
    case "S876": {
      const cloth = s.clothGrid(9, 9, 36);
      const hair = s.strandHair3D(10, 8, 30);
      const shading = s.furShading(8, 90);
      return {
        ok: true,
        summary: `CPU cloth ${cloth.nodes} nodes, hair ${hair.strands} strands (${hair.segments} segments), fur shell highlight ${n(shading.highlight, 3)}.`,
        details: [
          { label: "Cloth stretch", value: n(cloth.maxStretch, 4) },
          { label: "Hair stretch", value: n(hair.maxStretch, 4) },
          { label: "Peak highlight", value: n(shading.highlight, 3) },
        ],
        note: "CPU Verlet cloth, strand hair and shell shading; there is no GPU execution and no fibre-level fur renderer.",
        apply: (target) => {
          const settings = vfxOf(target);
          settings.cloth.stiffness = 0.9;
          settings.hair.strands = 10;
        },
      };
    }
    case "S877": {
      const grid = s.createGrid3D(12, 12, 12);
      s.addDensity(grid, s.vec(6, 2, 6), 2.5, 2);
      grid.vy.fill(0.1);
      const fluid = s.simulateGrid3D(grid, { steps: 18, iterations: 14, viscosity: 0.01, dissipation: 0.999 });
      const wave = (x: number, z: number) => {
        const a = 0.4;
        const b = 0.25;
        const t = 0.6;
        return a * Math.sin(x * 0.6 + t) + b * Math.sin(z * 1.1 + t * 1.4) + 0.12 * Math.sin((x + z) * 1.9 + t * 2.2);
      };
      let min = Infinity;
      let max = -Infinity;
      for (let x = 0; x < 12; x += 1) for (let z = 0; z < 12; z += 1) {
        const height = wave(x, z);
        min = Math.min(min, height);
        max = Math.max(max, height);
      }
      return {
        ok: true,
        summary: `3D Eulerian grid ${fluid.resolution} with ${fluid.cells} cells, plume ${n(fluid.plumeHeight)} u; ocean height ${n(min)}…${n(max)} u.`,
        details: [
          { label: "Grid cells", value: String(fluid.cells) },
          { label: "Mean speed", value: n(fluid.meanSpeed, 3) },
          { label: "Wave range", value: `${n(min)}…${n(max)} u` },
        ],
        note: "The fluid grid now has a real third axis and pressure projection; the ocean is three summed Gerstner waves sampled on a CPU surface.",
        apply: (target) => {
          const settings = vfxOf(target);
          settings.smoke.resolution = 12;
          /* Ocean surface: a real wave-displaced plane with a water material. */
          const cells = 10;
          const positions: s.Vec3[] = [];
          const indices: number[] = [];
          for (let j = 0; j < cells; j += 1) {
            for (let i = 0; i < cells; i += 1) {
              positions.push({ x: i * 0.5, y: wave(i, j), z: j * 0.5 });
            }
          }
          for (let j = 0; j < cells - 1; j += 1) {
            for (let i = 0; i < cells - 1; i += 1) {
              const index = j * cells + i;
              indices.push(index, index + 1, index + cells, index + 1, index + cells + 1, index + cells);
            }
          }
          const scene = model3dScene(target);
          const existing = scene.objects.find((object) => object.name === "Ocean");
          if (existing) {
            existing.positions = positions;
            existing.indices = indices;
            existing.material = { ...existing.material, roughness: 0.22, metallic: 0.1 };
          } else {
            const object = newObject("Ocean", { positions, indices });
            object.material = { ...object.material, roughness: 0.22, metallic: 0.1 };
            scene.objects.push(object);
          }
        },
      };
    }
    case "S878": {
      const grid = flameGrid(10, 10);
      const report = s.combustion3D(grid, { steps: 6, burn: 0.4, ignition: 0.15, iterations: 8 });
      const mesh = s.densityMesh(grid, 0.2);
      return {
        ok: true,
        summary: `Combustion released ${n(report.heatRelease)} heat units, peak ${n(report.peakTemperature)} K; smoke mesh ${mesh.triangles} triangles.`,
        details: [
          { label: "Mesh vertices", value: String(mesh.vertices) },
          { label: "Fill cells", value: String(mesh.cells) },
          { label: "Fuel left", value: n(report.fuelLeft) },
        ],
        note: "Burns a fuel field into smoke and heat, then extracts the boundary faces of the density field; geometry is blocky at this resolution.",
        apply: (target) => {
          const scene = model3dScene(target);
          for (const object of [...scene.objects]) {
            if (/^(Smoke|Smoke & fire) mesh/.test(object.name)) scene.objects.splice(scene.objects.indexOf(object), 1);
          }
          addMesh(target, "Smoke & fire mesh", mesh.positions, mesh.indices);
        },
      };
    }
    case "S885": {
      const cloth = s.clothGrid(9, 9, 40, { collider: { y: -0.25, r: 0.3 }, thickness: 0.04 });
      const velocity = s.motionBlur(3, 0.4, 4);
      return {
        ok: true,
        summary: `CPU cloth collision mesh: ${cloth.nodes} nodes, ${cloth.collisions} contacts, ${n(cloth.maxStretch, 3)} max stretch.`,
        details: [
          { label: "Contacts", value: String(cloth.collisions) },
          { label: "Sag", value: n(cloth.sag) },
          { label: "Blur samples", value: String(velocity.samples) },
        ],
        note: "The collision geometry is the cloth node set against one sphere; the catalogue's GPU claim is not met.",
        apply: (target) => {
          vfxOf(target).cloth.stiffness = 0.9;
        },
      };
    }
    case "S889": {
      const seeds: s.Vec2[] = Array.from({ length: 14 }, (_, index) => ({
        x: 0.8 + (index % 4) * 0.9 + (index % 3) * 0.15,
        y: 0.7 + Math.floor(index / 4) * 0.8,
      }));
      const voronoi = s.voronoiCells(seeds, 4, 3.4);
      const debris = s.voronoiFracture(voronoi.cells, 2.4, 5);
      const mesh = cellMesh(voronoi.cells, 0.3);
      return {
        ok: true,
        summary: `${voronoi.cells.length} exact Voronoi cells covering ${n(voronoi.areaSum)} of ${n(voronoi.boundsArea)} unit²; ${debris.fragments.length} debris pieces.`,
        details: [
          { label: "Cells", value: String(voronoi.cells.length) },
          { label: "Area covered", value: `${n(voronoi.areaSum)} / ${n(voronoi.boundsArea)}` },
          { label: "Total mass", value: n(debris.totalMass) },
        ],
        note: "Cells are exact convex clips, so nothing overlaps; debris is integrated with mass and inertia, not a full rigid-body solver.",
        apply: (target) => {
          const scene = model3dScene(target);
          for (const object of [...scene.objects]) if (object.name === "Voronoi debris") scene.objects.splice(scene.objects.indexOf(object), 1);
          addMesh(target, "Voronoi debris", mesh.positions, mesh.indices);
        },
      };
    }
    case "S896": {
      const grid = s.createGrid3D(12, 12, 12);
      s.addDensity(grid, s.vec(6, 2, 6), 2.2, 2);
      const report = s.simulateGrid3D(grid, { steps: 20, buoyancy: 0.7, iterations: 16 });
      let above = 0;
      for (let k = 0; k < grid.nz; k += 1) for (let j = 0; j < grid.ny; j += 1) for (let i = 0; i < grid.nx; i += 1) {
        if (grid.density[s.gIndex(grid, i, j, k)]! > 0.1) above += 1;
      }
      return {
        ok: true,
        summary: `Volumetric density: ${above} active cells of ${report.cells}, mass ${n(report.mass)}, plume ${n(report.plumeHeight)} u.`,
        details: [
          { label: "Active cells", value: String(above) },
          { label: "Max density", value: n(report.maxDensity, 3) },
          { label: "Plume height", value: n(report.plumeHeight) },
        ],
        note: "Density is a real 3D field with a third axis; there is no octree compression or GPU volume renderer.",
        apply: (target) => {
          const settings = vfxOf(target);
          settings.smoke.density = 0.9;
          settings.smoke.resolution = 12;
        },
      };
    }
    case "S902": {
      const grid = s.createGrid3D(10, 10, 10);
      s.addDensity(grid, s.vec(5, 2, 5), 1.2, 2);
      s.addDensity(grid, s.vec(5, 7, 5), 1.2, 2);
      const report = s.twoPhase3D(grid, { steps: 14, iterations: 12, sigma: 0.12, liquid: 1, viscosity: 0.005 });
      return {
        ok: true,
        summary: `Two-phase 3D field: ${report.droplets} droplet cluster(s), ${report.interfaceCells} interface cells, Laplace force ${n(report.surfaceTensionForce, 4)}.`,
        details: [
          { label: "Interface cells", value: String(report.interfaceCells) },
          { label: "Droplets", value: String(report.droplets) },
          { label: "Surface force", value: n(report.surfaceTensionForce, 4) },
        ],
        note: "Laplace pressure from the density Laplacian on a real 3D grid; the interface is diffused, not a sharp level set.",
        apply: (target) => {
          const settings = vfxOf(target);
          settings.fluid.viscosity = 0.005;
          settings.fluid.iterations = 12;
        },
      };
    }
    case "S910": {
      const hair = s.strandHair3D(14, 9, 34, { wind: s.vec(2, 0, 0.6) });
      const shading = s.furShading(10, 120);
      return {
        ok: true,
        summary: `CPU strand hair: ${hair.strands} strands, stretch ${n(hair.maxStretch, 4)}, ${hair.penetration} collision correction(s), highlight ${n(shading.highlight, 3)}.`,
        details: [
          { label: "Segments", value: String(hair.segments) },
          { label: "Tip drift", value: n(hair.tipDrift, 3) },
          { label: "Shell AO", value: n(shading.ambientOcclusion, 3) },
        ],
        note: "CPU Verlet strands with a sphere collider and shell-based shading values; no GPU execution and no per-fibre scattering.",
        apply: (target) => {
          vfxOf(target).hair.strands = 14;
        },
      };
    }
    case "S928": {
      const grid = flameGrid(9, 8);
      const report = s.combustion3D(grid, { steps: 4, burn: 0.3, ignition: 0.2, iterations: 6 });
      const lut = s.heatLut(6, 900, Math.max(1200, report.peakTemperature * 1200));
      return {
        ok: true,
        summary: `Heat LUT ${lut.length} stops over ${n(report.peakTemperature)} simulated heat units; hottest ${lut[lut.length - 1]!.hex}.`,
        details: lut.map((entry, index) => ({ label: `Stop ${index + 1}`, value: `${entry.hex} @ ${entry.t}` })),
        note: "Blackbody colour is evaluated on the CPU and written as a gradient; no shader is compiled or uploaded.",
        apply: (target) => {
          vfxOf(target).fire.color = lut[lut.length - 1]!.hex;
        },
      };
    }
    case "S935": {
      const grid = flameGrid(10, 10);
      const stats = s.velocityFieldStats(grid);
      const mesh = s.densityMesh(grid, 0.3);
      return {
        ok: true,
        summary: `Combustion velocity field: mean ${n(stats.meanSpeed, 3)} u/s over ${stats.samples} cells (${stats.vectors} moving), peak ${n(stats.maxSpeed)}.`,
        details: [
          { label: "Moving cells", value: String(stats.vectors) },
          { label: "Peak speed", value: n(stats.maxSpeed) },
          { label: "Density mesh", value: `${mesh.triangles} triangles` },
        ],
        note: "Velocity is sampled from the advected grid and reported as a field plus a density mesh; no velocity mesh is emitted.",
        apply: (target) => {
          const settings = vfxOf(target);
          settings.fire.turbulence = 0.6;
          settings.fire.height = 2.4;
        },
      };
    }
    case "S942": {
      const cloth = s.clothSelfCollision(10, 10, 30, 0.06);
      return {
        ok: true,
        summary: `Self-collision: ${cloth.contacts} contact(s) resolved across ${cloth.pairs} candidate pairs, max penetration ${n(cloth.maxPenetration, 4)} u.`,
        details: [
          { label: "Nodes", value: String(cloth.nodes) },
          { label: "Pairs", value: String(cloth.pairs) },
          { label: "Resolved", value: String(cloth.resolved) },
        ],
        note: "CPU spatial-hash self-collision with distance push-apart; the catalogue's GPU claim is not met.",
      };
    }
    case "S944": {
      const grid = flameGrid(9, 8);
      const report = s.combustion3D(grid, { steps: 4, burn: 0.35, ignition: 0.18, iterations: 6 });
      const hot = s.blackbodyRgb(1400 + report.peakTemperature * 900);
      const cool = s.blackbodyRgb(900);
      return {
        ok: true,
        summary: `Temperature shader LUT: ${cool.hex} at the base, ${hot.hex} at the ${n(report.peakTemperature)}-unit peak.`,
        details: [
          { label: "Base", value: cool.hex },
          { label: "Peak", value: hot.hex },
          { label: "Peak heat", value: `${n(report.peakTemperature)} units` },
        ],
        note: "Temperature is computed on the grid and mapped through the blackbody ramp; no compiled shader is produced.",
        apply: (target) => {
          vfxOf(target).fire.color = hot.hex;
        },
      };
    }
    case "S958": {
      const hair = s.strandHair3D(16, 10, 36, { collider: { c: s.vec(0.2, 0.15, 0), r: 0.15 } });
      const shading = s.furShading(9, 100);
      return {
        ok: true,
        summary: `Fur strands: ${hair.strands} strands, ${hair.penetration} collider correction(s), max stretch ${n(hair.maxStretch, 4)}.`,
        details: [
          { label: "Segments", value: String(hair.segments) },
          { label: "Mean length", value: n(hair.meanLength, 3) },
          { label: "Rim term", value: n(shading.rim, 3) },
        ],
        note: "CPU strand/object collision and shell shading; the catalogue's GPU claim is not met.",
        apply: (target) => {
          vfxOf(target).hair.strands = 16;
        },
      };
    }
    case "S974": {
      const pinned = s.clothGrid(9, 9, 42, { pins: [[0, 0], [8, 0], [0, 8], [8, 8]] });
      const free = s.clothGrid(9, 9, 42, { pins: [] });
      return {
        ok: true,
        summary: `Four corner pins hold: pinned sag ${n(pinned.sag)} u vs ${n(free.sag)} u unpinned, ${pinned.pins} constraints.`,
        details: [
          { label: "Pins", value: String(pinned.pins) },
          { label: "Pinned sag", value: n(pinned.sag) },
          { label: "Free sag", value: n(free.sag) },
        ],
        note: "CPU pin constraints in the Verlet solve; the catalogue's GPU claim is not met.",
      };
    }
    case "S985": {
      const seeds: s.Vec2[] = Array.from({ length: 18 }, (_, index) => ({
        x: 0.4 + (index % 5) * 0.82 + (index % 2) * 0.1,
        y: 0.4 + Math.floor(index / 5) * 0.78,
      }));
      const voronoi = s.voronoiCells(seeds, 4, 3.2);
      const mesh = cellMesh(voronoi.cells, 0.25);
      const smallest = voronoi.cells.reduce((min, cell) => Math.min(min, cell.area), Infinity);
      const largest = voronoi.cells.reduce((max, cell) => Math.max(max, cell.area), 0);
      return {
        ok: true,
        summary: `Exact Voronoi pattern: ${voronoi.cells.length} cells, area ${n(smallest)}…${n(largest)} unit², coverage ${n(voronoi.areaSum)}/${n(voronoi.boundsArea)}.`,
        details: [
          { label: "Cells", value: String(voronoi.cells.length) },
          { label: "Empty cells", value: String(voronoi.emptyCells) },
          { label: "Mesh triangles", value: String(Math.floor(mesh.indices.length / 3)) },
        ],
        note: "Every cell is an exact half-plane clip of the bounding rectangle; seeds are deterministic, so patterns repeat for the same seed set.",
        apply: (target) => {
          const scene = model3dScene(target);
          for (const object of [...scene.objects]) if (object.name === "Voronoi pattern") scene.objects.splice(scene.objects.indexOf(object), 1);
          addMesh(target, "Voronoi pattern", mesh.positions, mesh.indices);
        },
      };
    }
    case "S990": {
      const started = Date.now();
      const cloth = s.clothGrid(10, 10, 40);
      const hair = s.strandHair3D(12, 8, 30);
      const shading = s.furShading(8, 80);
      const elapsed = Math.max(1, Date.now() - started);
      return {
        ok: true,
        summary: `CPU cloth + fur frame: ${cloth.nodes} nodes and ${hair.strands} strands in ${elapsed} ms, highlight ${n(shading.highlight, 3)}.`,
        details: [
          { label: "Nodes", value: String(cloth.nodes) },
          { label: "Strands", value: String(hair.strands) },
          { label: "Elapsed", value: `${elapsed} ms` },
        ],
        note: "CPU only: this measures the solver on this machine, not real-time GPU playback.",
      };
    }
    case "S991": {
      const grid = s.createGrid3D(14, 14, 14);
      s.addDensity(grid, s.vec(7, 2, 7), 2.4, 2);
      const report = s.simulateGrid3D(grid, { steps: 20, iterations: 24, viscosity: 0.02, dissipation: 0.999, buoyancy: 0.4 });
      return {
        ok: true,
        summary: `Volumetric Eulerian fluid ${report.resolution}: ${report.cells} cells, divergence ${n(report.divergenceBefore, 4)} → ${n(report.divergenceAfter, 4)}.`,
        details: [
          { label: "Cells", value: String(report.cells) },
          { label: "Mean speed", value: n(report.meanSpeed, 3) },
          { label: "Mass", value: n(report.mass) },
        ],
        note: "Semi-Lagrangian advection with Jacobi pressure projection on a real 3D grid; still CPU and still single-phase here.",
        apply: (target) => {
          const settings = vfxOf(target);
          settings.fluid.resolution = 14;
          settings.fluid.iterations = 24;
        },
      };
    }
    case "S992": {
      const grid = flameGrid(12, 12);
      const report = s.combustion3D(grid, { steps: 4, burn: 0.5, ignition: 0.1, iterations: 10 });
      const mesh = s.densityMesh(grid, 0.15);
      return {
        ok: true,
        summary: `Smoke & fire mesh: ${mesh.vertices} vertices / ${mesh.triangles} triangles from ${mesh.cells} burning cells, peak ${n(report.peakTemperature)} K.`,
        details: [
          { label: "Triangles", value: String(mesh.triangles) },
          { label: "Cells", value: String(mesh.cells) },
          { label: "Heat release", value: n(report.heatRelease) },
        ],
        note: "The mesh is the boundary of the simulated density field (blocky at this resolution); there is no isosurface smoothing or volumetric renderer.",
        apply: (target) => {
          const scene = model3dScene(target);
          for (const object of [...scene.objects]) if (object.name === "Smoke mesh") scene.objects.splice(scene.objects.indexOf(object), 1);
          addMesh(target, "Smoke mesh", mesh.positions, mesh.indices);
        },
      };
    }
    default:
      return { ok: false, summary: `No group H solver answers ${id}.`, details: [] };
  }
}

export function runSim3Row(id: string, project: AnimProject, text?: string): Sim3Outcome {
  if (!hasSim3Row(id)) return { ok: false, summary: `No group H solver answers ${id}.`, details: [] };
  return run(id, project, text);
}
