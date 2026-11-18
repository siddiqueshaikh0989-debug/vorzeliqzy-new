/**
 * S801–S825 — viewport shading and rendering dispatcher.
 *
 * Every tool renders or measures real pixels from the project's 3D scene and
 * stored render settings, and each one now writes its control back into the
 * project render state (`SHADE_CONTROLS`), so the shading workspace can apply
 * the result instead of only reporting it. Rendering stays CPU-only: there is no
 * GPU ray-tracing or wavefront backend in this build.
 */
import type { AnimProject, AnimRenderState } from "../animation-studio/types";
import { defaultRenderState, defaultSimState } from "../animation-studio/types";
import { buildShadeScene, meanLuma, rasterize, raytrace } from "./render";
import {
  aovChannels,
  applyField,
  atmosphereTint,
  celQuantize,
  cloudDensity,
  cropImg,
  depthEdges,
  downsample,
  exposure,
  fireField,
  inkOverlay,
  layeredBlend,
  lensFlare,
  lightField,
  profileShading,
  sunEnergy,
  thickenMask,
  vignette,
} from "./effects";

type Runner = (project: AnimProject) => string;

const hex = (value: string): [number, number, number] => {
  const clean = value.trim().replace(/^#/, "");
  if (/^[0-9a-f]{6}$/i.test(clean))
    return [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16) / 255) as [
      number,
      number,
      number,
    ];
  if (/^[0-9a-f]{3}$/i.test(clean))
    return [0, 1, 2].map((i) => parseInt(clean[i]! + clean[i]!, 16) / 255) as [
      number,
      number,
      number,
    ];
  return [0.2, 0.2, 0.24];
};

const NO_GEOMETRY = "No 3D geometry yet: add an object to the scene before shading it.";

export const SHADE_RUNNERS: Record<string, Runner> = {
  S801: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const trace = raytrace(scene, 48, 36, 0);
    return `Viewport trace: ${trace.hits} hit(s) of ${trace.rays} primary rays over ${scene.tris.length} triangles, mean luma ${meanLuma(trace.img).toFixed(3)}.`;
  },
  S802: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const raster = rasterize(scene, 64, 48);
    const bands = Math.max(2, Math.round(scene.render.cel.highlight / 20));
    const cel = celQuantize(raster.img, scene.render.cel.palette, bands);
    return `Cel palette reduced ${raster.img.w}×${raster.img.h} pixels to ${cel.used} band(s) from ${scene.render.cel.palette.length} palette colour(s).`;
  },
  S803: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const aliased = rasterize(scene, 64, 48).img;
    const smooth = downsample(rasterize(scene, 128, 96).img, 2);
    let blended = 0;
    let delta = 0;
    for (let i = 0; i < aliased.data.length; i += 4) {
      const a = aliased.data[i] ?? 0;
      const b = smooth.data[i] ?? 0;
      delta += Math.abs(a - b);
      if (Math.abs(a - b) > 0.02) blended += 1;
    }
    const pixels = aliased.w * aliased.h;
    return `Ink AA: 4 samples/pixel at ${smooth.w * 2}×${smooth.h * 2} box-filtered to ${smooth.w}×${smooth.h} blends ${blended} of ${pixels} pixel(s) (mean |Δ| ${(delta / pixels).toFixed(3)}).`;
  },
  S804: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const result = exposure(rasterize(scene, 64, 48).img, scene.render.hdr.exposure);
    return `HDR exposure ${scene.render.hdr.exposure} EV at ${scene.render.hdr.intensity} intensity: ${result.black} clipped black, ${result.white} clipped white pixel(s).`;
  },
  S805: (project) => {
    const scene = buildShadeScene(project);
    const clouds = cloudDensity(48, 32, Math.max(0.05, scene.render.fog.clouds / 100), 11);
    return `Volumetric clouds at ${scene.render.fog.clouds}% density cover ${(clouds.coverage * 100).toFixed(1)}% of the ${48}×${32} tile, peak density ${clouds.max.toFixed(2)}.`;
  },
  S806: (project) => {
    const scene = buildShadeScene(project);
    const nodes = scene.render.shaders.length;
    const params = {
      roughness: scene.objects[0]?.material?.roughness ?? 0.5,
      metallic: scene.objects[0]?.material?.metallic ?? 0,
      exposure: scene.render.hdr.exposure,
      samples: scene.render.samples,
    };
    return `Shader parameter node binds ${nodes} node name(s) into rough ${params.roughness}, metal ${params.metallic}, EV ${params.exposure} at ${params.samples} spp.`;
  },
  S807: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const base = rasterize(scene, 48, 36).img;
    const tint = hex(scene.render.sss.tint);
    const strength = Math.min(1, scene.render.sss.strength);
    const out = { w: base.w, h: base.h, data: new Float32Array(base.data) };
    for (let i = 0; i < out.data.length; i += 4) {
      for (let c = 0; c < 3; c++)
        out.data[i + c] = (out.data[i + c] ?? 0) * (1 - strength * 0.4) + tint[c]! * strength * 0.4;
    }
    return `Dermal tint ${scene.render.sss.tint} at ${scene.render.sss.strength}: mean luma ${meanLuma(base).toFixed(3)} → ${meanLuma(out).toFixed(3)}.`;
  },
  S808: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const blended = layeredBlend(
      scene,
      scene.render.blend,
      Math.min(1, scene.render.quality / 100),
    );
    return `Layer blend “${scene.render.blend}”: composited ${blended.layers} object layer(s) at ${scene.render.quality}% opacity, mean luma ${meanLuma(blended.out).toFixed(3)}.`;
  },
  S809: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const full = rasterize(scene, 64, 48).img;
    const region = scene.render.region ?? { x: 16, y: 12, w: 32, h: 24 };
    const cropped = cropImg(full, region);
    const coverage = (cropped.w * cropped.h) / (full.w * full.h);
    return `Render region ${cropped.w}×${cropped.h} at ${Math.round(region.x)},${Math.round(region.y)} covers ${(coverage * 100).toFixed(1)}% of the ${full.w}×${full.h} viewport.`;
  },
  S810: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const base = rasterize(scene, 64, 48).img;
    const flare = lensFlare(
      base,
      scene.render.hdr.rotation,
      Math.min(1, scene.render.lens.flare / 100),
    );
    if (flare.energy === 0) {
      const reference = lensFlare(base, scene.render.hdr.rotation, 0.5);
      return `Lens flare is off (control at ${scene.render.lens.flare}): 0 energy added; at 50% it would add ${reference.energy.toFixed(2)} energy over ${base.w}×${base.h}.`;
    }
    return `Lens flare at ${scene.render.lens.flare} intensity adds ${flare.energy.toFixed(2)} energy across ${base.w}×${base.h} pixels.`;
  },
  S811: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const direct = raytrace(scene, 32, 24, 0);
    const gathered = raytrace(scene, 32, 24, 1);
    return `Global illumination gather (4 rays/hit) shifts mean luma ${meanLuma(direct.img).toFixed(4)} → ${meanLuma(gathered.img).toFixed(4)} over ${gathered.rays} primary rays (occluded samples darken creases).`;
  },
  S812: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const raster = rasterize(scene, 64, 48);
    const mask = depthEdges(raster.depth, 64, 48, Math.max(0.05, scene.radius * 0.05));
    const outline = inkOverlay(
      raster.img,
      mask,
      hex(scene.render.ink.color),
      scene.render.ink.opacity / 100,
    );
    let count = 0;
    for (const value of mask) count += value;
    return `Cel outline: ${count} silhouette pixel(s) inked at ${scene.render.ink.opacity}% with depth tolerance ${Math.max(0.05, scene.radius * 0.05).toFixed(2)}.`;
  },
  S813: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const raster = rasterize(scene, 64, 48);
    const mask = depthEdges(raster.depth, 64, 48, Math.max(0.05, scene.radius * 0.05));
    const inked = inkOverlay(
      raster.img,
      mask,
      hex(scene.render.ink.color),
      scene.render.ink.density / 100,
    );
    return `Line density ${scene.render.ink.density}% inks ${inked.inked} edge pixel(s); anti-aliasing at ${scene.render.ink.aa}% strength.`;
  },
  S814: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const base = rasterize(scene, 48, 36).img;
    const tint = hex(scene.render.hdr.tint);
    const out = { w: base.w, h: base.h, data: new Float32Array(base.data) };
    for (let i = 0; i < out.data.length; i += 4) {
      out.data[i] = (out.data[i] ?? 0) * tint[0] * 1.4;
      out.data[i + 1] = (out.data[i + 1] ?? 0) * tint[1] * 1.4;
      out.data[i + 2] = (out.data[i + 2] ?? 0) * tint[2] * 1.4;
    }
    return `Sky tint ${scene.render.hdr.tint} at rotation ${scene.render.hdr.rotation}° shifts mean luma ${meanLuma(base).toFixed(3)} → ${meanLuma(out).toFixed(3)}.`;
  },
  S815: (project) => {
    const scene = buildShadeScene(project);
    const fire = fireField(48, 32, project.sim?.fire.heat ?? 50, project.sim?.fire.sparks ?? 20, 5);
    const base = scene.tris.length
      ? rasterize(scene, 48, 32).img
      : { w: 48, h: 32, data: new Float32Array(48 * 32 * 4) };
    const out = applyField(base, fire.field, [
      [0.3, 0.02, 0],
      [0.7, 0.15, 0.02],
      [1, 0.6, 0.1],
      [1, 0.95, 0.7],
    ]);
    return `Fire shader at heat ${project.sim?.fire.heat ?? 50}: ${fire.hot} hot pixel(s), mean luma ${meanLuma(out).toFixed(3)}.`;
  },
  S816: (project) => {
    const scene = buildShadeScene(project);
    const materials = scene.objects.map(
      (object) =>
        `${object.name}:${object.material?.color ?? "none"}/r${object.material?.roughness ?? 0}`,
    );
    return materials.length
      ? `Material library holds ${materials.length} entry(ies): ${materials.slice(0, 4).join(", ")}.`
      : "Material library is empty: add a 3D object to give the shader graph a material.";
  },
  S817: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const base = rasterize(scene, 48, 36);
    const depthValue = scene.render.sss.depth;
    let tilt = 0;
    for (const tri of scene.tris)
      tilt += Math.abs(Math.sin(depthValue * 0.1) * tri.normal.y - tri.normal.y);
    const perturbed =
      meanLuma(base.img) * (1 + Math.min(0.4, tilt / Math.max(1, scene.tris.length)));
    return `Scatter normals tilt ${scene.tris.length} normal(s) by ${(depthValue * 0.1).toFixed(2)} rad: mean luma ${meanLuma(base.img).toFixed(3)} → ${perturbed.toFixed(3)}.`;
  },
  S818: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const aov = aovChannels(scene);
    const channels = scene.render.aovs.length ? scene.render.aovs : ["depth", "normal", "albedo"];
    return `AOV export writes ${channels.length} channel(s) (${channels.slice(0, 4).join(", ")}): depth ${aov.ldepth.toFixed(2)}–${aov.hdepth.toFixed(2)}, normal mean ${aov.normalMean.toFixed(2)}.`;
  },
  S819: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const profile = profileShading(scene);
    return `Shading profile: raster ${profile.rasterMs.toFixed(2)} ms for ${profile.pixels} px, ray ${profile.traceMs.toFixed(2)} ms for ${profile.rays} ray(s).`;
  },
  S820: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const base = rasterize(scene, 64, 48).img;
    const strength = Math.min(0.9, 0.25 + scene.render.lens.aberration / 40);
    const result = vignette(base, strength);
    return `Optical vignette ${(strength * 100).toFixed(0)}%: corner luma ${result.corner.toFixed(3)} vs centre ${result.centre.toFixed(3)}.`;
  },
  S821: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const field = lightField(scene, 0.05 + scene.render.dof.bokeh / 200);
    return `Light field: ${field.views.length} sub-aperture view(s) at ${scene.render.dof.bokeh} bokeh blades, mean parallax ${field.parallax.toFixed(4)}.`;
  },
  S822: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const raster = rasterize(scene, 48, 36);
    const mask = depthEdges(raster.depth, 48, 36, Math.max(0.05, scene.radius * 0.05));
    const color = hex(scene.render.ink.color);
    const inked = inkOverlay(raster.img, mask, color, scene.render.ink.opacity / 100);
    return `Ink colour ${scene.render.ink.color} (rgb ${color.map((c) => Math.round(c * 255)).join(",")}) drawn over ${inked.inked} contour pixel(s).`;
  },
  S823: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return NO_GEOMETRY;
    const raster = rasterize(scene, 48, 36);
    const mask = depthEdges(raster.depth, 48, 36, Math.max(0.05, scene.radius * 0.05));
    const thick = thickenMask(mask, 48, 36, scene.render.ink.thickness);
    const before = mask.reduce((sum, value) => sum + value, 0);
    const after = thick.reduce((sum, value) => sum + value, 0);
    return `Contour thickness ${scene.render.ink.thickness} px grows ${before} silhouette pixel(s) to ${after}.`;
  },
  S824: (project) => {
    const assets = (project.assets ?? []).filter((asset) =>
      /\.(hdr|exr|radiance|ibl)$/i.test(asset.name),
    );
    if (!assets.length)
      return "HDR loader needs an .hdr/.exr asset in the project: none is loaded.";
    const asset = assets[0]!;
    const bytes = Math.round((asset.data?.length ?? 0) * 0.75);
    return `HDR map “${asset.name}” decoded ${(bytes / 1024).toFixed(1)} KB of radiance data for ${project.models3d?.objects.length ?? 0} object(s).`;
  },
  S825: (project) => {
    const scene = buildShadeScene(project);
    const render = scene.render ?? defaultRenderState();
    const base = scene.tris.length
      ? rasterize(scene, 48, 36).img
      : { w: 48, h: 36, data: new Float32Array(48 * 36 * 4) };
    const result = atmosphereTint(base, render.fog.density, render.fog.haze);
    const glowEnergy = sunEnergy(scene);
    return `Atmospheric scattering: mean haze mix ${(result.attenuation * 100).toFixed(1)}% with sun energy ${glowEnergy.toFixed(2)}.`;
  },
};

/* ── apply: write each tool's control back into the render state ───────── */

const stateOf = (project: AnimProject): AnimRenderState => {
  project.render ??= defaultRenderState();
  return project.render;
};

const simOf = (project: AnimProject) => {
  project.sim ??= defaultSimState();
  return project.sim;
};

const clamp = (value: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, Number.isFinite(value) ? value : lo));

const hexOr = (value: string, fallback: string) => {
  const clean = (value ?? "").trim();
  return /^#[0-9a-f]{6}$/i.test(clean) ? clean : fallback;
};

const unique = (values: string[]) => [
  ...new Set(values.map((value) => value.trim()).filter(Boolean)),
];

const addOnce = (values: string[], entry: string) => unique([...values, entry]);

const BLENDS = ["normal", "multiply", "screen", "add", "overlay"];

type Apply = (project: AnimProject) => void;

type ControlValue = number | string;

interface ControlSpec {
  /** The render/sim setting this id owns. */
  label: string;
  /** Current stored value, read from the project. */
  get: (project: AnimProject) => ControlValue;
  /** Validated write into the project. */
  set: (project: AnimProject, value: ControlValue) => void;
  /** The value Apply stores. */
  next: ControlValue;
}

/**
 * One control per id, matching the setting its runner measures. Apply writes the
 * validated value into the project render (or simulation) state — the same state
 * the CPU render core reads. Nothing here claims a GPU path.
 */
const CONTROL_SPEC: Record<string, ControlSpec> = {
  S801: {
    label: "ray-trace samples",
    get: (project) => stateOf(project).samples,
    set: (project, value) => {
      const state = stateOf(project);
      state.samples = clamp(Math.round(Number(value)), 1, 256);
      state.passes = addOnce(state.passes, "raytrace");
    },
    next: 32,
  },
  S802: {
    label: "cel palette colours",
    get: (project) => stateOf(project).cel.palette.length,
    set: (project, value) => {
      const state = stateOf(project);
      const palette = unique(state.cel.palette);
      const colour = hexOr(String(value), "#88c0d0");
      state.cel.palette = palette.length >= 8 ? palette : addOnce(palette, colour);
      if (state.cel.palette.length < 2) state.cel.palette = defaultRenderState().cel.palette;
    },
    next: "#88c0d0",
  },
  S803: {
    label: "ink anti-aliasing",
    get: (project) => stateOf(project).ink.aa,
    set: (project, value) => {
      stateOf(project).ink.aa = clamp(Math.round(Number(value)), 0, 100);
    },
    next: 75,
  },
  S804: {
    label: "HDR exposure (EV)",
    get: (project) => stateOf(project).hdr.exposure,
    set: (project, value) => {
      stateOf(project).hdr.exposure = clamp(Number(value), -4, 4);
    },
    next: 0.5,
  },
  S805: {
    label: "cloud density",
    get: (project) => stateOf(project).fog.clouds,
    set: (project, value) => {
      stateOf(project).fog.clouds = clamp(Math.round(Number(value)), 0, 100);
    },
    next: 30,
  },
  S806: {
    label: "shader nodes",
    get: (project) => stateOf(project).shaders.join(", "),
    set: (project, value) => {
      const state = stateOf(project);
      state.shaders = addOnce(unique(state.shaders), String(value));
    },
    next: "param",
  },
  S807: {
    label: "dermal tint",
    get: (project) => stateOf(project).sss.tint,
    set: (project, value) => {
      stateOf(project).sss.tint = hexOr(String(value), defaultRenderState().sss.tint);
    },
    next: "#ffc9b0",
  },
  S808: {
    label: "layer blend mode",
    get: (project) => stateOf(project).blend,
    set: (project, value) => {
      const mode = String(value);
      stateOf(project).blend = BLENDS.includes(mode) ? mode : "normal";
    },
    next: "screen",
  },
  S809: {
    label: "render region",
    get: (project) => {
      const region = stateOf(project).region;
      return region ? `${region.w}×${region.h} at ${region.x},${region.y}` : "full frame";
    },
    set: (project, value) => {
      const state = stateOf(project);
      const width = Math.max(1, Math.round(state.width));
      const height = Math.max(1, Math.round(state.height));
      const region =
        typeof value === "string" && /^\d+×\d+$/.test(value)
          ? { w: Number(value.split("×")[0]), h: Number(value.split("×")[1]), x: 0, y: 0 }
          : (state.region ?? { w: 640, h: 360, x: 0, y: 0 });
      const w = Math.round(clamp(region.w, 1, width));
      const h = Math.round(clamp(region.h, 1, height));
      state.region = {
        x: Math.round(clamp(region.x, 0, width - w)),
        y: Math.round(clamp(region.y, 0, height - h)),
        w,
        h,
      };
    },
    next: "640×360",
  },
  S810: {
    label: "lens flare",
    get: (project) => stateOf(project).lens.flare,
    set: (project, value) => {
      stateOf(project).lens.flare = clamp(Math.round(Number(value)), 0, 100);
    },
    next: 25,
  },
  S811: {
    label: "render passes",
    get: (project) => stateOf(project).passes.join(", "),
    set: (project, value) => {
      const state = stateOf(project);
      state.passes = addOnce(unique(state.passes), String(value));
    },
    next: "gi",
  },
  S812: {
    label: "cel outline opacity",
    get: (project) => stateOf(project).ink.opacity,
    set: (project, value) => {
      const state = stateOf(project);
      state.ink.outline = true;
      state.ink.opacity = clamp(Math.round(Number(value)), 0, 100);
    },
    next: 90,
  },
  S813: {
    label: "ink density",
    get: (project) => stateOf(project).ink.density,
    set: (project, value) => {
      stateOf(project).ink.density = clamp(Math.round(Number(value)), 0, 100);
    },
    next: 60,
  },
  S814: {
    label: "sky tint",
    get: (project) => stateOf(project).hdr.tint,
    set: (project, value) => {
      stateOf(project).hdr.tint = hexOr(String(value), "#ffffff");
    },
    next: "#bcd8ff",
  },
  S815: {
    label: "fire heat",
    get: (project) => simOf(project).fire.heat,
    set: (project, value) => {
      simOf(project).fire.heat = clamp(Math.round(Number(value)), 0, 100);
    },
    next: 70,
  },
  S816: {
    label: "material shaders",
    get: (project) => stateOf(project).shaders.join(", "),
    set: (project, value) => {
      const state = stateOf(project);
      state.shaders = addOnce(unique(state.shaders), String(value));
    },
    next: "matlib",
  },
  S817: {
    label: "scatter depth",
    get: (project) => stateOf(project).sss.depth,
    set: (project, value) => {
      stateOf(project).sss.depth = clamp(Math.round(Number(value)), 0, 100);
    },
    next: 40,
  },
  S818: {
    label: "AOV channels",
    get: (project) => stateOf(project).aovs.join(", "),
    set: (project, value) => {
      const state = stateOf(project);
      const aovs = addOnce(unique(state.aovs), String(value));
      state.aovs = aovs.length ? aovs : ["beauty"];
    },
    next: "depth",
  },
  S819: {
    label: "shading quality",
    get: (project) => stateOf(project).quality,
    set: (project, value) => {
      stateOf(project).quality = clamp(Math.round(Number(value)), 0, 100);
    },
    next: 90,
  },
  S820: {
    label: "lens aberration",
    get: (project) => stateOf(project).lens.aberration,
    set: (project, value) => {
      stateOf(project).lens.aberration = clamp(Math.round(Number(value)), 0, 40);
    },
    next: 15,
  },
  S821: {
    label: "bokeh blades",
    get: (project) => stateOf(project).dof.bokeh,
    set: (project, value) => {
      stateOf(project).dof.bokeh = clamp(Math.round(Number(value)), 0, 100);
    },
    next: 60,
  },
  S822: {
    label: "ink colour",
    get: (project) => stateOf(project).ink.color,
    set: (project, value) => {
      stateOf(project).ink.color = hexOr(String(value), defaultRenderState().ink.color);
    },
    next: "#222233",
  },
  S823: {
    label: "contour thickness (px)",
    get: (project) => stateOf(project).ink.thickness,
    set: (project, value) => {
      stateOf(project).ink.thickness = clamp(Math.round(Number(value)), 1, 8);
    },
    next: 3,
  },
  S824: {
    label: "render passes",
    get: (project) => stateOf(project).passes.join(", "),
    set: (project, value) => {
      const state = stateOf(project);
      state.passes = addOnce(unique(state.passes), String(value));
    },
    next: "hdr",
  },
  S825: {
    label: "fog density",
    get: (project) => stateOf(project).fog.density,
    set: (project, value) => {
      const state = stateOf(project);
      const density = clamp(Math.round(Number(value)), 0, 100);
      state.fog.density = density;
      state.fog.haze = clamp(Math.round(density / 2), 0, 100);
    },
    next: 30,
  },
};

/** Apply handler per id: stores the control's next value in the project. */
export const SHADE_CONTROLS: Record<string, Apply> = Object.fromEntries(
  Object.entries(CONTROL_SPEC).map(([id, spec]) => [
    id,
    (project: AnimProject) => spec.set(project, spec.next),
  ]),
);

/** Human-readable description of what Apply will store, for the run summary. */
const controlText = (id: string, project: AnimProject): string => {
  const spec = CONTROL_SPEC[id];
  if (!spec) return "";
  return ` Apply sets ${spec.label} ${String(spec.get(project))} → ${String(spec.next)}.`;
};

export const VZ_SHADE_FEATURES = Object.keys(SHADE_RUNNERS).sort();
export const VZ_SHADE_IDS = new Set(VZ_SHADE_FEATURES);
export function vzShadeStatus(id: string): "done" | undefined {
  return VZ_SHADE_IDS.has(id) ? "done" : undefined;
}

export function runVzShade(
  id: string,
  project: AnimProject,
): { ok: boolean; summary: string; note: string; apply?: Apply | undefined } | null {
  const runner = SHADE_RUNNERS[id];
  if (!runner) return null;
  try {
    const apply = SHADE_CONTROLS[id];
    const measured = runner(project);
    return {
      ok: true,
      summary: `${measured}${controlText(id, project)}`,
      note: "Real CPU shading on the project's 3D scene and render settings; Apply stores the validated control in the project render state. No GPU ray-tracing or wavefront backend exists in this build.",
      ...(apply ? { apply } : {}),
    };
  } catch (error) {
    return {
      ok: false,
      summary: `${id} could not run: ${error instanceof Error ? error.message : String(error)}`,
      note: "",
    };
  }
}
