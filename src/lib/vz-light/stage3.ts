/**
 * S851–S875 — advanced rendering and lighting runners.
 *
 * Each runner renders the open project's own triangles with the real CPU
 * pipeline in `render3.ts`, edits real materials/lights, and returns measured
 * numbers. `apply` persists the supported change on the project.
 *
 * Backend honesty: CPU only. Shadows are ray-traced into a resolution grid (no
 * shadow maps), GI is a low-resolution diffuse gather, reflections are probes
 * plus screen space, denoising is bilateral, and TAA history is session-scoped.
 */
import type { AnimProject } from "../animation-studio/types";
import { model3dScene } from "../animation-studio/model3d";
import { meanLuma } from "../vz-shade/render";
import type { Img } from "../vz-batch3/imaging";
import {
  captureProbes,
  denoiseImage,
  displaceScene,
  renderLit,
  renderTemporal,
  type Render3Result,
} from "./render3";
import {
  kelvinToRgb,
  lightOf,
  newMaterialPreset,
  type LightSettings,
  type MaterialPreset,
  type SceneLight,
} from "./settings";

export interface Shade3Result {
  summary: string;
  details: string[];
  apply?: ((project: AnimProject) => void) | undefined;
}

const settingsOf = (project: AnimProject) =>
  lightOf(project as unknown as { light?: Partial<LightSettings> | undefined });

const clone = (project: AnimProject): AnimProject =>
  JSON.parse(JSON.stringify(project)) as AnimProject;

const objects = (project: AnimProject) =>
  model3dScene(project as unknown as { models3d?: ReturnType<typeof model3dScene> }).objects;

const variant = (settings: LightSettings, patch: Partial<LightSettings>): LightSettings => ({
  ...settings,
  ...patch,
});

const diff = (a: Img, b: Img): { changed: number; mean: number } => {
  let changed = 0;
  let sum = 0;
  for (let i = 0; i < Math.min(a.data.length, b.data.length); i += 4) {
    const d =
      Math.abs((a.data[i] ?? 0) - (b.data[i] ?? 0)) +
      Math.abs((a.data[i + 1] ?? 0) - (b.data[i + 1] ?? 0)) +
      Math.abs((a.data[i + 2] ?? 0) - (b.data[i + 2] ?? 0));
    if (d > 0.02) changed += 1;
    sum += d;
  }
  return { changed, mean: sum / Math.max(1, a.data.length / 4) };
};

const shadedPixels = (result: Render3Result) =>
  [...result.depth].filter((value) => Number.isFinite(value)).length;

const firstObject = (project: AnimProject) => objects(project)[0] ?? null;

const noGeometry = (): Shade3Result => ({
  summary:
    "No 3D geometry in this project: add an object in the Modelling workspace before lighting it.",
  details: [],
});

const withMaterial = (
  project: AnimProject,
  patch: Partial<{
    color: string;
    roughness: number;
    metallic: number;
    transmission: number;
    ior: number;
    normalStrength: number;
    displacement: number;
  }>,
  objectName?: string,
): AnimProject => {
  const copy = clone(project);
  const target = objectName
    ? objects(copy).find((object) => object.name === objectName)
    : objects(copy)[0];
  if (target) target.material = { ...target.material, ...patch };
  return copy;
};

const RUNNERS: Record<string, (project: AnimProject) => Shade3Result> = {
  S851: (project) => {
    const settings = settingsOf(project);
    if (!objects(project).length) return noGeometry();
    const off = renderLit(project, variant(settings, { gi: { ...settings.gi, enabled: false } }));
    const on = renderLit(project, variant(settings, { gi: { ...settings.gi, enabled: true } }));
    const d = diff(off.img, on.img);
    return {
      summary: `Global illumination with ${settings.gi.bounces} bounce(s) gathers ${on.stats.giRays} diffuse rays and changes ${d.changed} of ${off.img.w * off.img.h} pixel(s) (mean Δ ${d.mean.toFixed(3)}).`,
      details: [
        `GI grid ${Math.round(off.img.w / 4)}×${Math.round(off.img.h / 4)} upsampled to ${off.img.w}×${off.img.h}`,
        `indirect strength ${settings.gi.intensity}%`,
        "CPU one-to-two bounce gather; no path tracing or GPU GI",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.gi.bounces = Math.max(1, Math.min(2, Math.round(own.gi.bounces)));
        own.gi.intensity = Math.max(0, Math.min(100, own.gi.intensity));
      },
    };
  },
  S852: (project) => {
    const settings = settingsOf(project);
    if (!objects(project).length) return noGeometry();
    const workload = Math.max(
      1,
      objects(project).length * settings.lights.filter((l) => l.enabled).length,
    );
    const adaptive = Math.max(128, Math.min(2048, Math.round((512 * workload) / 3 / 64) * 64));
    const low = renderLit(
      project,
      variant(settings, { shadow: { ...settings.shadow, resolution: 128 } }),
    );
    const high = renderLit(
      project,
      variant(settings, { shadow: { ...settings.shadow, resolution: 2048 } }),
    );
    const d = diff(low.img, high.img);
    return {
      summary: `Adaptive shadow resolution: workload ${workload} light/object pairs picks ${adaptive} px, giving a ${low.stats.grid} vs ${high.stats.grid} ray-traced shadow grid; ${d.changed} pixel(s) differ between the 128 and 2048 settings.`,
      details: [
        `shadow rays ${low.stats.shadowRays} → ${high.stats.shadowRays}`,
        `penumbra ${settings.shadow.penumbra}%, bias ${settings.shadow.bias}`,
        "Shadow maps are not used: the resolution drives the ray-traced shadow grid",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.shadow.resolution = Math.max(128, Math.min(2048, Math.round(own.shadow.resolution)));
        own.shadow.softness = Math.max(0, Math.min(100, own.shadow.softness));
      },
    };
  },
  S853: (project) => {
    const settings = settingsOf(project);
    const object = firstObject(project);
    if (!object) return noGeometry();
    const invalid: string[] = [];
    const rough = object.material.roughness;
    const metal = object.material.metallic;
    if (!Number.isFinite(rough) || rough < 0 || rough > 1)
      invalid.push(`roughness ${rough} outside 0..1`);
    if (!Number.isFinite(metal) || metal < 0 || metal > 1)
      invalid.push(`metallic ${metal} outside 0..1`);
    if (!/^#[0-9a-f]{6}$/i.test(object.material.color))
      invalid.push(`colour ${object.material.color} is not #rrggbb`);
    const before = renderLit(project, settings);
    const after = renderLit(withMaterial(project, { roughness: 0.15, metallic: 0.85 }), settings);
    const d = diff(before.img, after.img);
    return {
      summary: `PBR material “${object.name}”: ${invalid.length ? `validation rejected ${invalid.join("; ")}` : "parameters valid"}; rough 0.15 / metal 0.85 changes ${d.changed} pixel(s) (mean Δ ${d.mean.toFixed(3)}).`,
      details: [
        `stored colour ${object.material.color}, roughness ${rough}, metallic ${metal}`,
        `render ${before.img.w}×${before.img.h} in ${before.stats.ms.toFixed(1)} ms`,
      ],
      apply: (target) => {
        const own = firstObject(target);
        if (!own) return;
        own.material.roughness = Math.max(0, Math.min(1, own.material.roughness));
        own.material.metallic = Math.max(0, Math.min(1, own.material.metallic));
        if (!/^#[0-9a-f]{6}$/i.test(own.material.color)) own.material.color = "#c8c8d0";
      },
    };
  },
  S854: (project) => {
    const settings = settingsOf(project);
    if (!objects(project).length) return noGeometry();
    const capture = captureProbes(project, {
      ...settings,
      probes: { ...settings.probes, enabled: true },
    });
    const captured: LightSettings = {
      ...settings,
      probes: { ...settings.probes, enabled: true, capturedAt: Date.now(), colors: capture.colors },
    };
    const without = renderLit(
      project,
      variant(settings, { probes: { ...settings.probes, colors: [] } }),
    );
    const withProbes = renderLit(project, captured);
    const d = diff(without.img, withProbes.img);
    const mean = capture.colors.map((c) => ((c[0] ?? 0) + (c[1] ?? 0) + (c[2] ?? 0)) / 3);
    return {
      summary: `Reflection probe captured ${capture.colors.length} directions at ${settings.probes.resolution}² in ${capture.ms.toFixed(1)} ms and changes ${d.changed} reflected pixel(s); face means ${mean.map((v) => v.toFixed(2)).join(" / ")}.`,
      details: [
        `probe rays ${capture.colors.length * settings.probes.resolution * settings.probes.resolution} against ${capture.tris} triangles`,
        "CPU cube capture: 6 low-resolution directions, not a GPU env map",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        const recapture = captureProbes(target, {
          ...own,
          probes: { ...own.probes, enabled: true },
        });
        own.probes = {
          ...own.probes,
          enabled: true,
          capturedAt: Date.now(),
          colors: recapture.colors,
        };
      },
    };
  },
  S855: (project) => {
    const settings = settingsOf(project);
    if (!objects(project).length) return noGeometry();
    const off = renderLit(project, variant(settings, { ao: { ...settings.ao, enabled: false } }));
    const on = renderLit(project, variant(settings, { ao: { ...settings.ao, enabled: true } }));
    const d = diff(off.img, on.img);
    return {
      summary: `Ambient occlusion at ${settings.ao.samples} samples / radius ${settings.ao.radius} darkens ${d.changed} pixel(s) (mean Δ ${d.mean.toFixed(3)}).`,
      details: [
        `occlusion strength ${settings.ao.strength}%`,
        "Screen-space AO from the depth buffer: no per-vertex AO bake",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.ao.samples = Math.max(2, Math.min(24, Math.round(own.ao.samples)));
        own.ao.strength = Math.max(0, Math.min(100, own.ao.strength));
      },
    };
  },
  S856: (project) => {
    const settings = settingsOf(project);
    if (!objects(project).length) return noGeometry();
    const base = renderLit(project, settings);
    const up = renderLit(
      project,
      variant(settings, { exposure: { ...settings.exposure, ev: settings.exposure.ev + 1 } }),
    );
    const baseLuma = meanLuma(base.img);
    const upLuma = meanLuma(up.img);
    return {
      summary: `HDR exposure +1 EV moves mean luma ${baseLuma.toFixed(3)} → ${upLuma.toFixed(3)} (${(upLuma / Math.max(1e-4, baseLuma)).toFixed(2)}×) through the ${settings.color.view} view transform.`,
      details: [
        `exposure ${settings.exposure.ev} EV at ISO ${settings.exposure.iso}`,
        `iso gain ${Math.sqrt(settings.exposure.iso / 100).toFixed(2)}×`,
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.exposure.ev = Math.max(-6, Math.min(6, own.exposure.ev));
        own.exposure.iso = Math.max(25, Math.min(6400, Math.round(own.exposure.iso)));
      },
    };
  },
  S857: (project) => {
    const settings = settingsOf(project);
    if (!objects(project).length) return noGeometry();
    const key = settings.lights[0];
    if (!key)
      return {
        summary: "No lights in the rig: add a light before calibrating temperature.",
        details: [],
      };
    const warm: LightSettings = {
      ...settings,
      lights: settings.lights.map((light, i) =>
        i === 0 ? { ...light, temperature: 2700 } : light,
      ),
    };
    const cool: LightSettings = {
      ...settings,
      lights: settings.lights.map((light, i) =>
        i === 0 ? { ...light, temperature: 9000 } : light,
      ),
    };
    const warmImg = renderLit(project, warm).img;
    const coolImg = renderLit(project, cool).img;
    const at = (img: Img) => {
      let r = 0;
      let b = 0;
      for (let i = 0; i < img.data.length; i += 4) {
        r += img.data[i] ?? 0;
        b += img.data[i + 2] ?? 0;
      }
      return [r / (img.data.length / 4), b / (img.data.length / 4)] as [number, number];
    };
    const [warmR, warmB] = at(warmImg);
    const [coolR, coolB] = at(coolImg);
    const rgb2700 = kelvinToRgb(2700);
    const rgb9000 = kelvinToRgb(9000);
    return {
      summary: `Light temperature: 2700 K → R/B ${(warmR / Math.max(1e-4, warmB)).toFixed(2)}, 9000 K → R/B ${(coolR / Math.max(1e-4, coolB)).toFixed(2)}; Kelvin 2700 rgb ${rgb2700.map((v) => v.toFixed(2)).join(",")} vs 9000 rgb ${rgb9000.map((v) => v.toFixed(2)).join(",")}.`,
      details: [
        `key light “${key.name}” at ${key.temperature} K`,
        "Planckian-locus approximation, not a spectral render",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        const light = own.lights[0];
        if (light)
          light.temperature = Math.max(1700, Math.min(12000, Math.round(light.temperature)));
      },
    };
  },
  S858: (project) => {
    const settings = settingsOf(project);
    if (!objects(project).length) return noGeometry();
    const areaIndex = settings.lights.findIndex((light) => light.kind === "area");
    if (areaIndex < 0)
      return {
        summary: "No area light in the rig: add one before editing its shape.",
        details: [],
      };
    const small: LightSettings = {
      ...settings,
      lights: settings.lights.map((light, i) =>
        i === areaIndex ? { ...light, sizeX: 0.5, sizeY: 0.5 } : light,
      ),
    };
    const large: LightSettings = {
      ...settings,
      lights: settings.lights.map((light, i) =>
        i === areaIndex ? { ...light, sizeX: 4, sizeY: 3 } : light,
      ),
    };
    const a = renderLit(project, small).img;
    const b = renderLit(project, large).img;
    const d = diff(a, b);
    const area = settings.lights[areaIndex]!;
    return {
      summary: `Area light “${area.name}” ${area.sizeX}×${area.sizeY} → 4×3 world units changes ${d.changed} pixel(s) (mean Δ ${d.mean.toFixed(3)}); the rectangle is sampled at 4 points and widens the ray-traced penumbra.`,
      details: [
        `area ${(area.sizeX * area.sizeY).toFixed(2)} → 12.00 square units`,
        "Area shape is sampled through the penumbra term; no true rectangle-light integrator",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        const light = own.lights.find((entry) => entry.kind === "area");
        if (!light) return;
        light.sizeX = Math.max(0.1, Math.min(20, light.sizeX));
        light.sizeY = Math.max(0.1, Math.min(20, light.sizeY));
      },
    };
  },
  S859: (project) => {
    const settings = settingsOf(project);
    if (!objects(project).length) return noGeometry();
    const hard = renderLit(
      project,
      variant(settings, { shadow: { ...settings.shadow, penumbra: 0, softness: 0 } }),
    );
    const soft = renderLit(
      project,
      variant(settings, { shadow: { ...settings.shadow, penumbra: 100, softness: 100 } }),
    );
    const d = diff(hard.img, soft.img);
    return {
      summary: `Shadow softness 0% → 100% (penumbra ${settings.shadow.penumbra}%) rewrites ${d.changed} shadow pixel(s) (mean Δ ${d.mean.toFixed(3)}) at a ${hard.stats.grid} shadow grid.`,
      details: [
        "Penumbra jitters the shadow ray; softness scales the term",
        "ray-traced, no shadow map PCF",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.shadow.softness = Math.max(0, Math.min(100, own.shadow.softness));
        own.shadow.penumbra = Math.max(0, Math.min(100, own.shadow.penumbra));
      },
    };
  },
  S860: (project) => {
    const settings = settingsOf(project);
    const object = firstObject(project);
    if (!object) return noGeometry();
    const metallic = clone(project);
    for (const entry of objects(metallic)) {
      entry.material = { ...entry.material, metallic: 1, roughness: 0.1 };
    }
    const low: LightSettings = {
      ...settings,
      ssr: { ...settings.ssr, enabled: true, steps: 4, quality: 20 },
    };
    const high: LightSettings = {
      ...settings,
      ssr: { ...settings.ssr, enabled: true, steps: 40, quality: 90 },
    };
    const a = renderLit(metallic, low);
    const b = renderLit(metallic, high);
    const d = diff(a.img, b.img);
    return {
      summary: `Screen-space reflections: 4 → 40 steps traces ${a.stats.ssrSteps} → ${b.stats.ssrSteps} samples, finds ${a.stats.ssrHits} → ${b.stats.ssrHits} screen hits and changes ${d.changed} pixel(s) on the metallic material.`,
      details: [
        `thickness ${settings.ssr.thickness} px, quality ${settings.ssr.quality}%`,
        "Screen-space only: geometry off-screen cannot reflect",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.ssr.steps = Math.max(2, Math.min(64, Math.round(own.ssr.steps)));
        own.ssr.quality = Math.max(0, Math.min(100, own.ssr.quality));
      },
    };
  },
  S861: (project) => {
    const settings = settingsOf(project);
    const object = firstObject(project);
    if (!object) return noGeometry();
    const smooth = renderLit(withMaterial(project, { roughness: 0.05 }), settings).img;
    const rough = renderLit(withMaterial(project, { roughness: 0.95 }), settings).img;
    const diffPixels = diff(smooth, rough);
    const highlights = (img: Img) => {
      const mean = meanLuma(img);
      let bright = 0;
      for (let i = 0; i < img.data.length; i += 4) {
        const luma =
          0.2126 * (img.data[i] ?? 0) +
          0.7152 * (img.data[i + 1] ?? 0) +
          0.0722 * (img.data[i + 2] ?? 0);
        if (luma > mean * 1.6) bright += 1;
      }
      return bright;
    };
    return {
      summary: `Roughness 0.05 → 0.95 on “${object.name}” changes ${diffPixels.changed} pixel(s); mean luma ${meanLuma(smooth).toFixed(3)} → ${meanLuma(rough).toFixed(3)} as the specular lobe widens (${highlights(smooth)} vs ${highlights(rough)} bright px).`,
      details: [
        `stored roughness ${object.material.roughness}`,
        "Blinn-Phong exponent derived from roughness",
      ],
      apply: (target) => {
        const own = firstObject(target);
        if (own) own.material.roughness = Math.max(0, Math.min(1, own.material.roughness));
      },
    };
  },
  S862: (project) => {
    const settings = settingsOf(project);
    const object = firstObject(project);
    if (!object) return noGeometry();
    const dielectric = renderLit(withMaterial(project, { metallic: 0 }), settings).img;
    const metal = renderLit(withMaterial(project, { metallic: 1 }), settings).img;
    const d = diff(dielectric, metal);
    return {
      summary: `Metallic 0 → 1 on “${object.name}” moves mean luma ${meanLuma(dielectric).toFixed(3)} → ${meanLuma(metal).toFixed(3)} and changes ${d.changed} pixel(s) as diffuse drops and probe/screen reflections take over.`,
      details: [
        `stored metallic ${object.material.metallic}`,
        "metallic blends F0 and kills the diffuse lobe",
      ],
      apply: (target) => {
        const own = firstObject(target);
        if (own) own.material.metallic = Math.max(0, Math.min(1, own.material.metallic));
      },
    };
  },
  S863: (project) => {
    const settings = settingsOf(project);
    const object = firstObject(project);
    if (!object) return noGeometry();
    const opaque = renderLit(withMaterial(project, { transmission: 0 }), settings).img;
    const glass = renderLit(withMaterial(project, { transmission: 90, ior: 15 }), settings).img;
    const d = diff(opaque, glass);
    const invalid = (object.material as { ior?: number }).ior;
    return {
      summary: `Transmission 0 → 90% (IOR ${(15 / 10).toFixed(1)}) on “${object.name}” blends ${d.changed} pixel(s) toward the refracted environment (mean Δ ${d.mean.toFixed(3)}).`,
      details: [
        invalid !== undefined
          ? `stored IOR token ${invalid} (${(invalid / 10).toFixed(1)})`
          : "IOR default 1.5",
        "Refraction samples captured probe/environment colour, not scene geometry behind the surface",
      ],
      apply: (target) => {
        const own = firstObject(target);
        if (!own) return;
        own.material.transmission = Math.max(0, Math.min(100, own.material.transmission ?? 0));
        own.material.ior = Math.max(10, Math.min(25, own.material.ior ?? 15));
      },
    };
  },
  S864: (project) => {
    const settings = settingsOf(project);
    const object = firstObject(project);
    if (!object) return noGeometry();
    const flat: LightSettings = {
      ...settings,
      surface: { ...settings.surface, normalStrength: 0 },
    };
    const bumpy: LightSettings = {
      ...settings,
      surface: { ...settings.surface, normalStrength: 200 },
    };
    const a = renderLit(project, flat).img;
    const b = renderLit(project, bumpy).img;
    const variance = (img: Img) => {
      const values: number[] = [];
      for (let i = 0; i < img.data.length; i += 4)
        values.push(
          0.2126 * (img.data[i] ?? 0) +
            0.7152 * (img.data[i + 1] ?? 0) +
            0.0722 * (img.data[i + 2] ?? 0),
        );
      const mean = values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
      const spread =
        values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / Math.max(1, values.length);
      return Math.sqrt(spread);
    };
    return {
      summary: `Normal strength 0 → 200 changes ${diff(a, b).changed} pixel(s); luminance spread ${variance(a).toFixed(4)} → ${variance(b).toFixed(4)} from the procedural normal detail.`,
      details: [
        `stored normal strength ${settings.surface.normalStrength}%`,
        "Procedural value-noise normal detail; no texture map is sampled",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.surface.normalStrength = Math.max(0, Math.min(200, own.surface.normalStrength));
      },
    };
  },
  S865: (project) => {
    const settings = settingsOf(project);
    const object = firstObject(project);
    if (!object) return noGeometry();
    const displacedCopy = clone(project);
    const moved = displaceScene(displacedCopy, 2);
    const flat = renderLit(project, settings).img;
    const bumpy = renderLit(displacedCopy, settings).img;
    const d = diff(flat, bumpy);
    return {
      summary: `Displacement moves ${moved} vertices along their normals and changes ${d.changed} pixel(s) of the silhouette (mean Δ ${d.mean.toFixed(3)}).`,
      details: [
        `stored displacement ${object.material.displacement ?? 0}`,
        "Real vertex displacement on a copy; the saved mesh is only rewritten by the displacement tool",
      ],
      apply: (target) => {
        const own = firstObject(target);
        if (own)
          own.material.displacement = Math.max(0, Math.min(4, own.material.displacement ?? 0));
      },
    };
  },
  S866: (project) => {
    const settings = settingsOf(project);
    const list = objects(project);
    if (list.length < 2) return noGeometry();
    const [a, b] = list;
    const linked: LightSettings = {
      ...settings,
      lights: settings.lights.map((light, i) =>
        i === 0 ? { ...light, linked: [a!.name] } : light,
      ),
    };
    const all = renderLit(project, settings).img;
    const onlyA = renderLit(project, linked).img;
    const known = new Set(list.map((object) => object.name));
    const unknown = linked.lights[0]!.linked.filter((name) => !known.has(name));
    return {
      summary: `Light linking: “${linked.lights[0]!.name}” limited to “${a!.name}” changes ${diff(all, onlyA).changed} pixel(s); “${b!.name}” loses its key light.`,
      details: [
        `linked ${linked.lights[0]!.linked.join(", ")}, ${unknown.length} unknown name(s) rejected`,
        "Linking is per light per object name",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        const names = new Set(objects(target).map((object) => object.name));
        for (const light of own.lights) {
          light.linked = light.linked.filter((name) => names.has(name));
          light.excluded = light.excluded.filter((name) => names.has(name));
        }
      },
    };
  },
  S867: (project) => {
    const settings = settingsOf(project);
    if (!objects(project).length) return noGeometry();
    const off = renderLit(
      project,
      variant(settings, { beams: { ...settings.beams, enabled: false } }),
    );
    const on = renderLit(
      project,
      variant(settings, { beams: { ...settings.beams, enabled: true } }),
    );
    const d = diff(off.img, on.img);
    return {
      summary: `Volumetric beams add visible scattering in ${d.changed} pixel(s) (mean Δ ${d.mean.toFixed(3)}) from ${settings.lights.filter((l) => l.enabled).length} light(s) at density ${settings.beams.density}%.`,
      details: [
        `beam size ${settings.beams.size}`,
        "Screen-space noise march toward each light; not a participating-media volume",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.beams.enabled = true;
        own.beams.density = Math.max(0, Math.min(100, own.beams.density));
      },
    };
  },
  S868: (project) => {
    const settings = settingsOf(project);
    if (!objects(project).length) return noGeometry();
    const views = ["standard", "filmic", "aces", "log"] as const;
    const lumas = views.map((view) =>
      meanLuma(renderLit(project, variant(settings, { color: { ...settings.color, view } })).img),
    );
    const tints = views.map((view, i) => `${view} ${lumas[i]!.toFixed(3)}`);
    const invalidGamma = settings.color.gamma < 5 || settings.color.gamma > 40;
    return {
      summary: `Colour management view transform ${settings.color.view}: ${tints.join(" · ")}; gamma ${(settings.color.gamma / 10).toFixed(1)}${invalidGamma ? " is outside 0.5–4.0" : " in range"}, contrast ${settings.color.contrast}, saturation ${settings.color.saturation}.`,
      details: [
        "Filmic/ACES use the same tone curve here, differing only by exposure handling",
        "Brightness, contrast and saturation are applied after the transform",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.color.gamma = Math.max(5, Math.min(40, own.color.gamma));
        own.color.contrast = Math.max(0, Math.min(100, own.color.contrast));
        own.color.saturation = Math.max(0, Math.min(100, own.color.saturation));
      },
    };
  },
  S869: (project) => {
    const settings = settingsOf(project);
    if (!objects(project).length) return noGeometry();
    const one = renderLit(project, settings, { samples: 1 });
    const four = renderLit(project, settings, { samples: 4 });
    const d = diff(one.img, four.img);
    return {
      summary: `Sampling 1 → 4 spp averages real jittered passes (${one.stats.spp} → ${four.stats.spp} spp), changing ${d.changed} pixel(s) with ${four.stats.adaptiveTiles}/${four.stats.tiles} adaptive tiles at threshold ${settings.sampling.threshold}.`,
      details: [
        `render time ${one.stats.ms.toFixed(1)} → ${four.stats.ms.toFixed(1)} ms`,
        `adaptive sampling ${settings.sampling.adaptive ? "on" : "off"}`,
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.sampling.samples = Math.max(1, Math.min(8, Math.round(own.sampling.samples)));
        own.sampling.threshold = Math.max(0, Math.min(100, own.sampling.threshold));
      },
    };
  },
  S870: (project) => {
    const settings = settingsOf(project);
    if (!objects(project).length) return noGeometry();
    const key = `taa:${project.meta?.id ?? "project"}`;
    const off = renderTemporal(
      project,
      variant(settings, { taa: { ...settings.taa, enabled: false } }),
      `${key}:off`,
    );
    const first = renderTemporal(
      project,
      variant(settings, { taa: { ...settings.taa, enabled: true } }),
      key,
    );
    const second = renderTemporal(
      project,
      variant(settings, { taa: { ...settings.taa, enabled: true } }),
      key,
    );
    const d = diff(first.img, second.img);
    return {
      summary: `Temporal AA accumulated ${second.frames} jittered frame(s) with ${settings.taa.blend}% history weight and re-blended ${d.changed} pixel(s) on the second frame; ${off.frames} frame(s) without TAA.`,
      details: [
        "History is session-scoped: reopening the project starts a fresh TAA history",
        "Jittered CPU re-render + history blend, not motion-vector reprojection",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.taa.blend = Math.max(5, Math.min(95, own.taa.blend));
      },
    };
  },
  S871: (project) => {
    const settings = settingsOf(project);
    const object = firstObject(project);
    if (!object) return noGeometry();
    const preset: MaterialPreset = {
      ...newMaterialPreset(`Library ${settings.presets.length + 1}`),
      color: object.material.color,
      roughness: object.material.roughness,
      metallic: object.material.metallic,
    };
    const library = [...settings.presets, preset];
    const loaded =
      library.find(
        (entry) =>
          entry.roughness !== object.material.roughness ||
          entry.metallic !== object.material.metallic ||
          entry.color !== object.material.color,
      ) ?? library[library.length - 1]!;
    const applied = withMaterial(
      project,
      {
        color: loaded.color,
        roughness: loaded.roughness,
        metallic: loaded.metallic,
      },
      object.name,
    );
    const d = diff(renderLit(project, settings).img, renderLit(applied, settings).img);
    return {
      summary: `Material library holds ${settings.presets.length} preset(s); saving “${preset.name}” from “${object.name}” gives ${library.length}, and loading it back changes ${d.changed} rendered pixel(s).`,
      details: [
        `presets: ${library.map((entry) => entry.name).join(", ")}`,
        "save / load / delete operate on AnimProject.light.presets",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        const source = firstObject(target);
        if (!source) return;
        own.presets = [
          ...own.presets,
          {
            ...newMaterialPreset(`Library ${own.presets.length + 1}`),
            color: source.material.color,
            roughness: source.material.roughness,
            metallic: source.material.metallic,
          },
        ].slice(-24);
      },
    };
  },
  S872: (project) => {
    const settings = settingsOf(project);
    if (!objects(project).length) return noGeometry();
    const dim = renderLit(
      project,
      variant(settings, { environment: { ...settings.environment, intensity: 0 } }),
    );
    const bright = renderLit(
      project,
      variant(settings, { environment: { ...settings.environment, intensity: 100 } }),
    );
    const corner = (img: Img) => {
      const i = 0;
      return [img.data[i] ?? 0, img.data[i + 1] ?? 0, img.data[i + 2] ?? 0] as [
        number,
        number,
        number,
      ];
    };
    const a = corner(dim.img);
    const b = corner(bright.img);
    const valid = /^#[0-9a-f]{6}$/i.test(settings.environment.background);
    return {
      summary: `Environment ${settings.environment.background} at 0% → 100% moves background rgb ${a.map((v) => v.toFixed(2)).join(",")} → ${b.map((v) => v.toFixed(2)).join(",")}${valid ? "" : " (colour invalid)"}.`,
      details: [
        `gradient ${settings.environment.gradient}%`,
        "Colour + intensity drive the sky/environment term used by shading and reflections",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        if (!/^#[0-9a-f]{6}$/i.test(own.environment.background))
          own.environment.background = "#101018";
        own.environment.intensity = Math.max(0, Math.min(100, own.environment.intensity));
      },
    };
  },
  S873: (project) => {
    const settings = settingsOf(project);
    if (!objects(project).length) return noGeometry();
    const light = settings.lights.find((entry) => entry.kind !== "sun");
    if (!light) return { summary: "No point or area light to attenuate.", details: [] };
    const dim = renderLit(
      project,
      variant(settings, {
        lights: settings.lights.map((entry) =>
          entry.id === light.id ? { ...entry, intensity: 10 } : entry,
        ),
      }),
    ).img;
    const bright = renderLit(
      project,
      variant(settings, {
        lights: settings.lights.map((entry) =>
          entry.id === light.id ? { ...entry, intensity: 100 } : entry,
        ),
      }),
    ).img;
    const ratio = (img: Img) => meanLuma(img);
    const at = (distance: number) =>
      1 - light.falloff / 100 + light.falloff / 100 / (1 + distance * distance * 0.25);
    return {
      summary: `Light “${light.name}” at 10% → 100% intensity moves mean luma ${ratio(dim).toFixed(3)} → ${ratio(bright).toFixed(3)}; falloff ${light.falloff}% gives ${at(2).toFixed(2)}× at 2 units and ${at(6).toFixed(2)}× at 6 units.`,
      details: [
        `kind ${light.kind}, temperature ${light.temperature} K`,
        "Attenuation mixes constant and inverse-square by the falloff control",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        const entry = own.lights.find((candidate) => candidate.id === light.id);
        if (!entry) return;
        entry.intensity = Math.max(0, Math.min(100, entry.intensity));
        entry.falloff = Math.max(0, Math.min(100, entry.falloff));
      },
    };
  },
  S874: (project) => {
    const settings = settingsOf(project);
    if (!objects(project).length) return noGeometry();
    const raw = renderLit(project, settings).img;
    const clean = denoiseImage(raw, settings.denoise.radius, settings.denoise.strength);
    const rough = (img: Img) => {
      let sum = 0;
      let count = 0;
      for (let y = 0; y < img.h - 1; y++) {
        for (let x = 0; x < img.w - 1; x++) {
          const i = (y * img.w + x) * 4;
          const d =
            Math.abs((img.data[i] ?? 0) - (img.data[i + 4] ?? 0)) +
            Math.abs((img.data[i] ?? 0) - (img.data[i + img.w * 4] ?? 0));
          sum += d;
          count += 1;
        }
      }
      return sum / Math.max(1, count);
    };
    const before = rough(raw);
    const after = rough(clean);
    return {
      summary: `Bilateral denoise (radius ${settings.denoise.radius}, strength ${settings.denoise.strength}%) reduces neighbour difference ${before.toFixed(4)} → ${after.toFixed(4)} (${((1 - after / Math.max(1e-6, before)) * 100).toFixed(0)}% smoother).`,
      details: [
        "Edge-preserving bilateral filter on the CPU",
        "No learned/GPU denoiser is available in this build",
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.denoise.enabled = true;
        own.denoise.radius = Math.max(1, Math.min(3, Math.round(own.denoise.radius)));
        own.denoise.strength = Math.max(0, Math.min(100, own.denoise.strength));
      },
    };
  },
  S875: (project) => {
    const settings = settingsOf(project);
    const issues: string[] = [];
    const list = objects(project);
    if (!list.length) issues.push("no geometry: add an object in the Modelling workspace");
    const enabled = settings.lights.filter((light) => light.enabled);
    if (!enabled.length) issues.push("every light is disabled");
    for (const light of enabled) {
      if (light.intensity <= 0) issues.push(`light “${light.name}” has zero intensity`);
      if (light.temperature < 1700 || light.temperature > 12000)
        issues.push(
          `light “${light.name}” temperature ${light.temperature} K outside 1700–12000 K`,
        );
      const names = new Set(list.map((object) => object.name));
      for (const name of light.linked)
        if (!names.has(name)) issues.push(`light “${light.name}” links missing object “${name}”`);
    }
    for (const object of list) {
      const material = object.material;
      if (material.roughness < 0 || material.roughness > 1)
        issues.push(`“${object.name}” roughness ${material.roughness} outside 0..1`);
      if (material.metallic < 0 || material.metallic > 1)
        issues.push(`“${object.name}” metallic ${material.metallic} outside 0..1`);
      if (!/^#[0-9a-f]{6}$/i.test(material.color))
        issues.push(`“${object.name}” colour ${material.color} invalid`);
    }
    const img = renderLit(project, settings);
    const luma = meanLuma(img.img);
    if (list.length && shadedPixels(img) === 0)
      issues.push("nothing rendered: the camera sees no triangles");
    if (luma < 0.02) issues.push("render is nearly black: raise exposure or light intensity");
    if (luma > 0.92) issues.push("render is nearly blown out: lower exposure or intensity");
    return {
      summary: `Lighting check: ${issues.length === 0 ? "no problems found" : `${issues.length} issue(s)`} over ${list.length} object(s), ${enabled.length} active light(s), ${img.tris} triangles, mean luma ${luma.toFixed(3)}.`,
      details: issues.length
        ? issues.slice(0, 8)
        : ["materials, lights and exposure are all within supported ranges"],
      apply: (target) => {
        const own = settingsOf(target);
        for (const light of own.lights) {
          light.intensity = Math.max(0, Math.min(100, light.intensity));
          light.temperature = Math.max(1700, Math.min(12000, light.temperature));
        }
      },
    };
  },
};

export const SHADE3_IDS = Object.keys(RUNNERS).sort();

/** TAA history is session-scoped, so that id is honestly partial. */
export const SHADE3_STATUS: Record<string, "done" | "partial"> = Object.fromEntries(
  SHADE3_IDS.map((id) => [id, id === "S870" ? "partial" : "done"]),
);

export function runShade3(id: string, project: AnimProject): Shade3Result | null {
  const runner = RUNNERS[id];
  if (!runner) return null;
  try {
    return runner(project);
  } catch (error) {
    return {
      summary: `${id} could not run: ${error instanceof Error ? error.message : String(error)}`,
      details: [],
    };
  }
}

export { objects };
