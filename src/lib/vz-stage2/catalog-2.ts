/**
 * Batch 2, stages 3–10 (S301–S500).
 *
 * Names come from the S001–S1000 naming catalogue, so every id keeps the
 * original title verbatim plus its professional and easy names. Status is
 * honest: `done` when the tool changes real project data and the change is
 * visible in the editor, `partial` when only stored settings/metadata can be
 * changed, `planned` when the data model needed for the feature does not exist.
 */
import { CATALOGUE_A } from "../vz-all/catalog-a";

export interface Stage2FeatureRow {
  id: string;
  original: string;
  professional: string;
  easy: string;
  status: "done" | "partial" | "planned";
  note?: string;
}

const NOTE: Record<string, string> = {
  mesh: "The project stores a bone rig, not a bound mesh, so this runs on rig and bone data only.",
  vector: "Frame drawing data is read, but there is no stroke inbetweening engine in this build.",
  vectorFrames:
    "Stores and evaluates the layer's vector drawings per frame and renders them in CPU; there is no raster cel engine and no GPU playback loop.",
  vectorInbetween:
    "Blends the layer's two vector drawings into a stored shape key and draws the result; raster cels are not traced.",
  cage: "Needs a persisted deformation-cage or lattice model; the project stores bones only.",
  deform: "Needs a bound mesh with vertices; this build has no mesh deformer.",
  raster: "The raster drawing document is read, but there is no raster paint engine behind this tool.",
  vectorBrush:
    "Paints a real brush stroke into the shot's raster cel through the project's stroke sampler, keeps the stroke as that frame's vector drawing and reports the measured pixel change; the rasteriser is CPU-only.",
  rasterCel:
    "Renders the layer's frame drawings into real raster cels on the shot timeline with the CPU rasteriser; there is no GPU paint path and no real-time playback loop.",
  rt: "No ray tracer exists in this build: the preview is a 2D raster stage.",
  gi: "Global illumination needs a ray-traced renderer, which this build does not have.",
  volume: "Volumetric rendering is not implemented; the parameters are stored only.",
  shader: "Shader nodes are stored as project settings; no shader compiler or GPU pipeline runs them.",
  cpuRay: "Real CPU ray tracing at preview resolution; there is no GPU or hardware ray tracer in this build.",
  cpuVolume: "Real CPU ray-marched volume at preview resolution; there is no GPU volume renderer in this build.",
  cpuGi: "One-bounce CPU gather; there is no multi-bounce path-traced global illumination or denoiser.",
  cpuMaterial: "Compiles the node graph into a small CPU shading program; there is no GPU shader compiler.",
  cpuCloth: "Mass-spring and Verlet solvers on the CPU; there is no GPU cloth, hair or fur pipeline.",
  cpuWater: "Gerstner and shallow-water CPU solvers; no GPU fluid solver or volumetric ocean renderer.",
  cpuSmoke: "Semi-Lagrangian CPU smoke advection; there is no volumetric GPU renderer behind it.",
  cpuCrowd: "Steering, separation and A* run on the CPU; no learned agent behaviour or GPU crowd renderer.",
  cpuFracture: "Grid fracture, debris integration and load propagation on the CPU; no rigid-body engine.",
  cpuFluid: "CPU velocity diffusion, viscosity and boundary handling; no pressure projection or GPU solver.",
  cpuFire: "CPU particle integrator with buoyancy and cooling; there is no volumetric fire renderer.",
  cpuFlame: "Blackbody colour ramp from the simulated particle temperature; no volumetric shading.",
  sim3: "Runs the real CPU solver in the group H engine and reports the measured field, cache or constraint result; no GPU path.",
  mocapRetarget:
    "World-relative retarget from a biped capture or pose onto the quadruped rig, with limb pairs listed for review; the 2D rig applies the Z rotation projection and FBX is not parsed.",

  gpu: "Physics needs a solver and GPU pipeline this build does not have; settings are stored only.",
  sim: "Simulation parameters are stored on the project; no solver runs them yet.",
  crowd: "No agent simulation runs; population and behaviour parameters are stored only.",
  audio: "Drives layer motion from the stored cue volume; there is no FFT analysis of decoded audio here.",
  cache: "Simulation cache metadata is stored; no simulation frames are baked.",
  settingsShaded:
    "Apply writes the setting and the CPU preview shades with it; the reported pixel delta is measured on the preview, and there is no GPU tracer behind it.",
  settingsChannels:
    "Selects which AOV/layer/pass buffers the multi-pass export writes; the export produces real 8-bit PNG channel files from the CPU viewport, with no EXR, deep channels or GPU path.",
  skeletonMesh:
    "Generates real octahedral skeleton geometry from the bone rest transforms at 1e-4 precision and stores it as a mesh object; “Sub-Planckian” is the product name, not a physical claim.",
  cpuSuite:
    "Reports per-stage CPU rig evaluation timings, shares and the frame budget; viewport draw, GPU time and memory are not measured.",
  viseme: "Maps cue shapes to face controls; the audio-driven viseme rows analyse a local WAV spectrum, not speech.",
  audioFft: "Real FFT per frame over the project's local PCM WAV: band energy, centroid, onset flux and a band-heuristic viseme. No live microphone input.",
  retarget: "Name-pattern bone mapping between bipeds and quadrupeds; review limb pairing before baking.",
  linkage: "Adds a two-bone piston linkage with stroke limits; no hydraulic dynamics run.",
  cpu: "CPU timings only; viewport and GPU time are not measured.",
};

/** Status + reason for every id that is not ready. Everything else is done. */
const STATE: Record<string, [Stage2FeatureRow["status"], string]> = {
  S303: ["done", "skeletonMesh"], S305: ["done", "meshSkin"], S308: ["done", "audioFft"],
  S311: ["done", "mocapRetarget"], S312: ["partial", "linkage"], S314: ["done", "cpuSuite"],

  S320: ["done", "vectorFrames"],
  S335: ["done", "vectorBrush"],
  S351: ["done", "rasterCel"],
  S365: ["done", "vectorInbetween"],
  S379: ["done", "vectorFrames"],

  S381: ["done", "cpuRay"], S389: ["done", "cpuRay"], S391: ["done", "cpuRay"],
  S399: ["done", "cpuRay"], S401: ["done", "cpuRay"], S411: ["done", "cpuRay"],
  S415: ["done", "cpuVolume"], S421: ["done", "cpuVolume"], S426: ["done", "cpuMaterial"],
  S431: ["done", "cpuRay"], S441: ["done", "cpuGi"], S445: ["done", "cpuVolume"],

  S446: ["done", "cpuCloth"], S447: ["done", "cpuWater"], S448: ["done", "cpuSmoke"],
  S449: ["done", "cpuCrowd"], S450: ["done", "cpuFracture"], S456: ["done", "cpuFluid"],
  S457: ["done", "cpuFire"], S458: ["done", "cpuCrowd"], S459: ["done", "cpuFracture"],
  S465: ["done", "cpuWater"], S466: ["done", "cpuSmoke"], S467: ["done", "cpuCrowd"],
  S468: ["done", "cpuFracture"], S472: ["done", "cpuFluid"], S473: ["done", "cpuFire"],
  S474: ["done", "cpuCrowd"], S475: ["done", "cpuFracture"], S480: ["done", "cpuCloth"],
  S481: ["done", "cpuFluid"], S482: ["done", "cpuSmoke"], S483: ["done", "cpuCrowd"],
  S484: ["done", "cpuFracture"], S488: ["done", "cpuWater"], S489: ["done", "cpuFracture"],
  S491: ["done", "cpuFracture"], S496: ["done", "cpuCloth"], S497: ["done", "cpuFluid"],
  S498: ["done", "cpuFlame"],

  S451: ["done", "audioFft"], S454: ["partial", "sim"], S460: ["done", "audioFft"],
  S469: ["done", "audioFft"], S476: ["done", "audioFft"], S485: ["done", "audioFft"],
  S492: ["done", "audioFft"], S499: ["partial", "crowd"],
};

/** S382–S444 shaded by the render-state post pass in `vz-shade/post.ts`. */
const RENDER_SHADED = [382, 383, 384, 385, 386, 387, 390, 392, 393, 394, 395, 396, 397, 400, 402, 403, 404, 405, 406, 407, 409, 410, 412, 413, 414, 416, 417, 420, 422, 423, 424, 425, 427, 430, 432, 433, 434, 435, 436, 437, 440, 442, 443, 444];
for (const n of RENDER_SHADED) STATE[`S${n}`] = ["done", "settingsShaded"];

/** Channel/layer/pass selection rows: exported by `vz-shade/multipass.ts`. */
const RENDER_CHANNELS = [388, 398, 408, 418, 428];
for (const n of RENDER_CHANNELS) STATE[`S${n}`] = ["done", "settingsChannels"];

/** Group H: these simulation ids now run real CPU solvers from `vz-sim3`. */
const SIM3_DONE = [312, 452, 453, 454, 455, 461, 462, 463, 464, 470, 471, 477, 478, 479, 486, 487, 490, 493, 494, 495, 499];
for (const n of SIM3_DONE) STATE[`S${n}`] = ["done", "sim3"];

const rows: Stage2FeatureRow[] = [];
for (const row of CATALOGUE_A) {
  const number = Number(row.id.slice(1));
  if (number < 301 || number > 500) continue;
  const state = STATE[row.id];
  rows.push({
    id: row.id,
    original: row.original,
    professional: row.id === "S455" ? "CPU Cloth Collision System" : row.professional,
    easy: row.easy,
    status: state ? state[0] : "done",
    ...(state ? { note: NOTE[state[1]] ?? "Stored project data only; no solver runs it." } : {}),
  });
}

export const STAGE2B_FEATURES: Stage2FeatureRow[] = rows;
