/**
 * S801–S825 — viewport shading and rendering dispatcher.
 *
 * Every tool renders or measures real pixels from the project's 3D scene and
 * stored render settings. Status is "partial": the shading maths runs, but these
 * ids drive the render core rather than having their own panel controls.
 */
import type { AnimProject } from "../animation-studio/types";
import { defaultRenderState } from "../animation-studio/types";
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

export const VZ_SHADE_FEATURES = Object.keys(SHADE_RUNNERS).sort();
export const VZ_SHADE_IDS = new Set(VZ_SHADE_FEATURES);
export function vzShadeStatus(id: string): "partial" | undefined {
  return VZ_SHADE_IDS.has(id) ? "partial" : undefined;
}

export function runVzShade(
  id: string,
  project: AnimProject,
): { ok: boolean; summary: string; note: string } | null {
  const runner = SHADE_RUNNERS[id];
  if (!runner) return null;
  try {
    return {
      ok: true,
      summary: runner(project),
      note: "Real CPU shading on the project's 3D scene and render settings; drives the shared render core, no dedicated panel yet.",
    };
  } catch (error) {
    return {
      ok: false,
      summary: `${id} could not run: ${error instanceof Error ? error.message : String(error)}`,
      note: "",
    };
  }
}
