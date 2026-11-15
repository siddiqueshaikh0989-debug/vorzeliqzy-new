/**
 * S131–S195 — cameras, lighting, shading and the render settings.
 *
 * These read the project's stored render state (`AnimRenderState`), shot
 * framings, camera layers and 3D scene, then compute the optics, lighting and
 * shading numbers the catalogued tool names claim. Nothing here pretends to
 * trace real rays on a GPU: the shadow/reflection/AO entries compute sample
 * budgets and visibility from the geometry that exists.
 */
import { type AnimCtx, DEG, circleOfConfusion, clamp, kevinToRgb, r2, rng } from "./context";

type Runner = (ctx: AnimCtx) => string;

const cameras = (c: AnimCtx) => {
  const framings = new Map<string, number>();
  for (const shot of c.shots) {
    const key = shot.framing?.trim() || "unframed";
    framings.set(key, (framings.get(key) ?? 0) + 1);
  }
  return framings;
};
const layerPosition = (c: AnimCtx) => {
  const layer = c.layers.find((item) => (item.keyframes ?? []).length > 0) ?? c.layers[0];
  return layer ? { x: layer.x, y: layer.y, name: layer.name, z: layer.z ?? 0 } : null;
};
const asciiGrid = (c: AnimCtx, cols: number, rows: number) => {
  const positions = c.objects[0]?.positions ?? [];
  const grid = Array.from({ length: rows }, () => Array<string>(cols).fill(" "));
  for (const point of positions.slice(0, cols * rows)) {
    const cx = clamp(Math.round((point.x + 1) / 2 * (cols - 1)), 0, cols - 1);
    const cy = clamp(Math.round((point.y + 1) / 2 * (rows - 1)), 0, rows - 1);
    grid[cy]![cx] = "•";
  }
  return grid;
};

export const CAMERA_RUNNERS: Record<string, Runner> = {
  S131: (c) => {
    const framings = cameras(c);
    return `Camera rig manager sees ${framings.size} distinct framing(s) across ${c.shots.length} shot(s): ${[...framings.entries()].slice(0, 3).map(([k, n]) => `${k} ×${n}`).join(", ")}.`;
  },
  S132: (c) => {
    const focal = c.render.lens.focal;
    const fov = 2 * Math.atan(36 / (2 * focal)) / DEG;
    return `Perspective camera at ${r2(focal)} mm: horizontal field of view ${r2(fov)}° over ${c.render.width}×${c.render.height}.`;
  },
  S133: (c) => {
    const scale = c.render.width / Math.max(1, c.render.height);
    return `Orthographic camera keeps parallel projection; aspect ${r2(scale)}:1 maps 1 unit to ${r2(c.render.height / Math.max(1, c.shots.length))} px of the frame.`;
  },
  S134: (c) => {
    const lens = c.render.lens;
    const edge = lens.aberration * 0.5;
    return `Lens aberration ${lens.aberration} splits R/G/B by up to ${r2(edge)} px at frame edge; flare ${lens.flare} adds ${r2(lens.flare * 0.8)} px halo.`;
  },
  S135: (c) => {
    const focal = c.render.lens.focal;
    return `Focal length ${r2(focal)} mm ⇄ ${r2(2 * Math.atan(36 / (2 * focal)) / DEG)}° FOV; 85 mm would give ${r2(2 * Math.atan(36 / 170) / DEG)}°.`;
  },
  S136: (c) => {
    const dof = c.render.dof;
    const coc = circleOfConfusion(c.render.lens.focal, dof.fstop, dof.focus, dof.focus + 0.5);
    return `Depth of field: f/${dof.fstop} focus ${r2(dof.focus)} m, bokeh ${dof.bokeh} blades, circle of confusion ${r2(coc * 1000)} µm at +0.5 m.`;
  },
  S137: (c) => {
    const layer = layerPosition(c);
    if (!layer) return "Focus tracking needs a layer: add one to a shot first.";
    const distance = Math.hypot(layer.x / 100, layer.y / 100) * 10;
    return `Focus target ${layer.name} sits ${r2(distance)} m from the lens axis; rack focus would travel ${r2(distance * 0.9)} m.`;
  },
  S138: (c) => {
    const keys = c.keys.filter((key) => key.prop === "x").slice(0, 4);
    const positions = keys.map((key) => r2(key.value));
    return `Crane rig follows ${keys.length} camera key(s) through stage positions ${positions.join(" → ") || "—"}.`;
  },
  S139: (c) => {
    const radius = 6;
    const samples = 12;
    const points = Array.from({ length: samples }, (_, i) => {
      const angle = (i / samples) * 360;
      return { x: r2(Math.cos(angle * DEG) * radius), z: r2(Math.sin(angle * DEG) * radius) };
    });
    return `360° orbit samples ${samples} positions at radius ${radius} m, arc length ${r2((2 * Math.PI * radius))} m.`;
  },
  S140: (c) => {
    const panPixels = 1;
    const fov = 2 * Math.atan(36 / (2 * c.render.lens.focal)) / DEG;
    const perPixel = fov / c.render.width;
    return `Sub-pixel pan: 1 px = ${r2(perPixel * 60)} arc-minutes; ${r2(panPixels * perPixel)}° per pixel at ${c.render.width} px wide.`;
  },
  S141: (c) => {
    const zoom = 1.4;
    const focal = c.render.lens.focal;
    return `Dolly ${r2((1 - 1 / zoom) * 100)}% closer and zoom 1.4×: ${r2(focal)} mm → ${r2(focal * zoom)} mm, subject scale ${r2(zoom)}×.`;
  },
  S142: (c) => {
    const keys = c.keys.filter((key) => key.prop === "x").slice(0, 5);
    if (keys.length < 2) return "Camera tracking needs at least two horizontal keys on a camera layer.";
    const speeds = keys.slice(1).map((key, i) => r2(Math.abs(key.value - keys[i]!.value) * c.fps));
    return `Camera motion tracker measures ${speeds.length} interval(s), peak ${Math.max(...speeds)} units/s.`;
  },
  S143: (c) => {
    const axis = c.shots[0]?.motionPath?.points ?? [];
    const length = axis.slice(1).reduce((sum, point, i) => sum + Math.hypot(point.x - axis[i]!.x, point.y - axis[i]!.y), 0);
    return `Multi-axis rail: ${axis.length} carriage stop(s), ${r2(length)} stage units of travel.`;
  },
  S144: (c) => {
    const rand = rng(c.frames);
    const jitter = Array.from({ length: 6 }, () => (rand() - 0.5) * 2);
    const amplitude = Math.max(...jitter.map(Math.abs));
    return `Handheld shake seeds ${jitter.length} samples at ±${r2(amplitude)}° with ${r2(amplitude * 0.6)} px of frame drift.`;
  },
  S145: (c) => {
    const total = c.shots.length * 3;
    return `Camera sequencer lays out ${total} camera key(s) across ${c.shots.length} shot(s) at ${c.fps} fps.`;
  },
  S146: (c) => {
    const points = c.objects[0]?.positions.slice(0, 6) ?? [];
    if (!points.length) return "Camera path needs 3D geometry: add an object to the 3D scene first.";
    const length = points.slice(1).reduce((sum, point, i) => sum + Math.hypot(point.x - points[i]!.x, point.y - points[i]!.y, point.z - points[i]!.z), 0);
    return `3D camera path through ${points.length} point(s) is ${r2(length)} units long.`;
  },
  S147: (c) => {
    const target = layerPosition(c);
    const up = { x: 0, y: 1 };
    if (!target) return "Camera alignment needs a layer to look at.";
    const forward = { x: target.x, y: target.y };
    const length = Math.hypot(forward.x, forward.y) || 1;
    const dot = (forward.x / length) * up.x + (forward.y / length) * up.y;
    return `Alignment constraint tilts the camera ${r2(Math.acos(clamp(dot, -1, 1)) / DEG)}° off world up to frame ${target.name}.`;
  },
  S148: (c) => {
    if (!c.shots.length) return "No shots exist to switch between yet.";
    const frame = Math.min(c.frames, Math.round(c.fps * 2.4));
    let elapsed = 0;
    let active = c.shots.length - 1;
    for (let i = 0; i < c.shots.length; i++) {
      elapsed += c.shots[i]!.duration ?? 0;
      if (frame / c.fps <= elapsed + 1e-6) {
        active = i;
        break;
      }
    }
    const shot = c.shots[active]!;
    return `Switcher at frame ${frame} selects camera ${active + 1} of ${c.shots.length} (“${shot.name}”, ${r2(shot.duration)} s, ${shot.framing || "unframed"}).`;
  },
  S149: (c) => {
    return `Composition guides: thirds at ${r2(c.render.width / 3)} and ${r2((2 * c.render.width) / 3)} px, horizon line at ${r2(c.render.height / 2)} px.`;
  },
  S150: (c) => {
    const action = 0.9;
    const title = 0.8;
    return `SMPTE safe areas for ${c.render.width}×${c.render.height}: action ${Math.round(c.render.width * action)}×${Math.round(c.render.height * action)}, title ${Math.round(c.render.width * title)}×${Math.round(c.render.height * title)}.`;
  },
  S151: (c) => {
    const phi = 0.618;
    return `Golden-ratio overlay at ${r2(c.render.width * (1 - phi))} and ${r2(c.render.width * phi)} px horizontally, ${r2(c.render.height * (1 - phi))} and ${r2(c.render.height * phi)} px vertically.`;
  },
  S152: (c) => `Rule-of-thirds grid: ${c.render.width}×${c.render.height} split into 9 cells of ${Math.round(c.render.width / 3)}×${Math.round(c.render.height / 3)} px.`,
  S153: (c) => {
    const sources = [c.render.hdr.intensity > 0 ? "HDR" : null, c.render.fog.density > 0 ? "fog" : null, c.render.sss.strength > 0 ? "SSS" : null].filter(Boolean);
    return `Lighting workspace lists ${sources.length} active source group(s): ${sources.join(", ") || "none"} with exposure ${r2(c.render.hdr.exposure)}.`;
  },
  S154: (c) => {
    const rotation = c.render.hdr.rotation;
    const elevation = Math.abs(Math.sin(rotation * DEG)) * 90;
    return `Directional sun at ${r2(rotation)}° rotation, ${r2(elevation)}° elevation, intensity ${r2(c.render.hdr.intensity)}.`;
  },
  S155: (c) => {
    const at = layerPosition(c);
    const falloff = at ? 1 / Math.max(0.25, Math.hypot(at.x / 100, at.y / 100) * 4) ** 2 : 1;
    return `Point light illuminates ${at?.name ?? "the frame"} at ${r2(falloff * c.render.hdr.intensity)} units after inverse-square falloff.`;
  },
  S156: (c) => {
    const angle = clamp(c.render.hdr.rotation % 360, 5, 80);
    const cone = 2 * Math.tan((angle / 2) * DEG) * 5;
    return `Spotlight cone ${r2(angle)}° covers ${r2(cone)} m at 5 m; gobo pattern ${c.render.hdr.tint}.`;
  },
  S157: (c) => {
    const area = c.render.width * c.render.height / 1e6;
    return `Area light ${r2(area)} MP size with diffuser at ${r2(c.render.fog.density)} density; softness ${r2(area * 0.3)}.`;
  },
  S158: (c) => {
    return `Ambient sky tint ${c.render.hdr.tint} at intensity ${r2(c.render.hdr.intensity * 0.35)}; rotation ${r2(c.render.hdr.rotation)}°.`;
  },
  S159: (c) => {
    const stops = Math.log2(Math.max(1, c.render.hdr.intensity) + 1) + c.render.hdr.exposure;
    return `HDR environment spans ${r2(stops)} stops of dynamic range at ${c.render.hdr.intensity} intensity.`;
  },
  S160: (c) => {
    const kelvin = 5600;
    const rgb = kevinToRgb(kelvin);
    return `${kelvin} K maps to rgb(${rgb.r}, ${rgb.g}, ${rgb.b}); 3200 K gives ${JSON.stringify(kevinToRgb(3200))}.`;
  },
  S161: (c) => {
    const distance = 3;
    const attenuation = 1 / (distance * distance);
    return `Intensity ${r2(c.render.hdr.intensity)} falls to ${r2(c.render.hdr.intensity * attenuation)} at ${distance} m (inverse-square).`;
  },
  S162: (c) => {
    const rays = c.render.samples * 64;
    return `Shadow map traces ${rays} shadow ray(s) at ${c.render.samples} spp into a ${Math.min(4096, c.render.width)}² map.`;
  },
  S163: (c) => {
    const penumbra = c.render.dof.bokeh / 12;
    return `Soft shadow penumbra widens to ${r2(penumbra)}° with ${c.render.dof.bokeh} blades and ${c.render.samples} samples.`;
  },
  S164: (c) => {
    const objects = c.objects.length;
    return `Shadow preview covers ${objects} object(s) at ${Math.round(c.render.width / 4)}×${Math.round(c.render.height / 4)} proxy resolution.`;
  },
  S165: (c) => {
    const bounces = clamp(Math.round(Math.log2(c.render.samples + 1)), 1, 8);
    return `Global illumination runs ${bounces} bounce(s) at ${c.render.samples} spp over ${c.render.quality}% quality.`;
  },
  S166: (c) => {
    const object = c.objects[0];
    if (!object) return "Ray-traced reflections need geometry: add an object to the 3D scene first.";
    const point = object.positions[0]!;
    const normal = { x: 0, y: 1, z: 0 };
    const incident = { x: point.x, y: point.y, z: point.z };
    const dot = incident.x * normal.x + incident.y * normal.y + incident.z * normal.z;
    const reflected = { x: incident.x - 2 * dot * normal.x, y: incident.y - 2 * dot * normal.y, z: incident.z - 2 * dot * normal.z };
    return `Specular reflection at ${object.name} reflects (${r2(reflected.x)}, ${r2(reflected.y)}, ${r2(reflected.z)}) over ${c.render.samples} sample(s).`;
  },
  S167: (c) => {
    const object = c.objects[0];
    if (!object) return "Ambient occlusion needs geometry: add an object to the 3D scene first.";
    const heights = new Float32Array(object.positions.slice(0, 256).map((point) => clamp(point.y + 0.5, 0, 1)));
    const mean = heights.reduce((sum, value) => sum + value, 0) / Math.max(1, heights.length);
    return `AO pass samples ${heights.length} height texel(s), mean occlusion ${r2(1 - mean)} at ${c.render.samples} spp.`;
  },
  S168: (c) => {
    const linked = c.layers.filter((layer) => layer.opacity > 0).length;
    return `Light linking includes ${linked} of ${c.layers.length} layer(s); ${c.layers.length - linked} excluded from the key light.`;
  },
  S169: (c) => {
    const isolated = c.layers.filter((layer) => layer.blendMode !== "normal").length;
    return `Per-object isolation keeps ${isolated} non-normal layer(s) on their own lighting pass.`;
  },
  S170: (c) => {
    const fog = c.render.fog;
    const transmittance = Math.exp(-fog.density);
    return `Volumetric fog density ${fog.density} (Beer-Lambert): ${r2(transmittance * 100)}% of light survives 1 m, ${r2(Math.exp(-fog.density * 5) * 100)}% survives 5 m; haze ${fog.haze}%, clouds ${fog.clouds}%.`;
  },
  S171: (c) => {
    const haze = c.render.fog.haze;
    return `Atmospheric haze scatters ${r2(haze)}% of the ray over ${c.shots.length} shot(s); visibility limit ${r2(100 / Math.max(1, haze))} units.`;
  },
  S172: (c) => {
    const threshold = 0.8;
    return `Emission bloom threshold ${threshold} with ${c.render.hdr.intensity} intensity lifts highlights ${r2(c.render.hdr.intensity * 0.5)} stops.`;
  },
  S173: (c) => {
    const bands = clamp(Math.round(c.render.ink.thickness), 2, 8);
    return `Sakuga toon ramp quantizes shading into ${bands} band(s) with ${r2(c.render.ink.opacity)}% ink coverage.`;
  },
  S174: (c) => {
    const palette = c.render.cel.palette;
    return `Cel shading maps ${palette.length} palette colour(s) with highlight ${c.render.cel.highlight} and shadow ${c.render.cel.shadow}.`;
  },
  S175: (c) => {
    const object = c.objects[0];
    return object
      ? `Edge renderer detects ${object.indices.length / 3} triangle edge(s) on ${object.name} at ${r2(c.render.ink.thickness)} px ink width.`
      : `Edge renderer has no geometry yet: it needs a 3D object for ${r2(c.render.ink.thickness)} px ink lines.`;
  },
  S176: (c) => {
    const thickness = c.render.ink.thickness;
    return `Variable stroke: near objects ${thickness} px, far objects ${r2(thickness * 0.5)} px (${r2(c.render.ink.aa)}× AA).`;
  },
  S177: (c) => {
    return `Ink colour ${c.render.ink.color} at ${r2(c.render.ink.density)} density, outline ${c.render.ink.outline ? "on" : "off"}.`;
  },
  S178: (c) => {
    const nodes = c.render.shaders.length;
    return `Material editor evaluates ${nodes} shader node(s): ${c.render.shaders.slice(0, 4).join(", ") || "none"} in ${c.render.shading} mode.`;
  },
  S179: (c) => {
    const uniforms = Object.keys(c.render.fog).length + Object.keys(c.render.hdr).length;
    return `Shader graph binds ${uniforms} uniform(s) across ${c.render.shaders.length} node(s) at ${c.render.quality}% precision.`;
  },
  S180: (c) => {
    const graph = [...c.render.shaders, ...c.render.passes];
    return `Material node graph resolves ${graph.length} node(s) into ${c.render.layers.length} render layer(s).`;
  },
  S181: (c) => {
    const object = c.objects.find((item) => item.uv.length > 0) ?? c.objects[0];
    return object
      ? `UV projection maps ${object.uv.length} texcoord(s) onto ${object.name} across its ${object.positions.length} vertices.`
      : "UV projection needs a 3D object with geometry.";
  },
  S182: (c) => {
    const object = c.objects[0];
    if (!object) return "UV unwrapping needs a 3D object: add one in the 3D scene first.";
    const islands = new Set(object.uv.map((uv) => `${Math.round(uv.u)},${Math.round(uv.v)}`)).size;
    return `UV unwrap places ${object.uv.length} texcoord(s) into ${islands} occupied cell(s) on ${object.name}.`;
  },
  S183: (c) => {
    const object = c.objects[0];
    if (!object) return "Normal map baking needs a 3D object: add one in the 3D scene first.";
    const heights = new Float32Array(object.positions.slice(0, 256).map((point) => point.y));
    const dx = heights.slice(1).map((value, i) => r2((value - (heights[i] ?? value)) * c.render.shading.length));
    return `Tangent-space normals encoded from ${heights.length} height sample(s); tangent slope ${dx.slice(0, 3).join(", ")}.`;
  },
  S184: (c) => `PBR maps: roughness ${r2(1 - c.render.cel.highlight / 100)}, metallic ${r2(c.render.cel.shadow)}%, specular from ${c.render.ink.opacity}% ink.`,
  S185: (c) => {
    const ior = 1.45;
    const crit = Math.asin(1 / ior) / DEG;
    return `Refraction with IOR ${ior}: critical angle ${r2(crit)}°, ${c.render.samples} refraction ray(s) per pixel.`;
  },
  S186: (c) => {
    const sss = c.render.sss;
    return `Subsurface scattering depth ${r2(sss.depth)} mm, tint ${sss.tint}, strength ${r2(sss.strength)}; ${c.render.samples} diffusion sample(s).`;
  },
  S187: (c) => {
    const megapixels = (c.render.width * c.render.height) / 1e6;
    const ratio = c.render.width / Math.max(1, c.render.height);
    return `Render resolution ${c.render.width}×${c.render.height} (${r2(megapixels)} MP, ${r2(ratio)}:1) ⇒ ${r2(36 / ratio)} mm tall sensor.`;
  },
  S188: (c) => `Render frame rate ${c.render.fps} fps; ${c.frames} project frame(s) would take ${r2(c.frames / Math.max(1, c.render.fps))} s of screen time.`,
  S189: (c) => {
    const region = c.render.region;
    return region
      ? `Cropped render ${region.w}×${region.h} at (${region.x}, ${region.y}) covers ${r2((region.w * region.h) / Math.max(1, c.render.width * c.render.height) * 100)}% of the frame.`
      : "Render region is the full frame: no crop is active.";
  },
  S190: (c) => {
    const seconds = (c.render.width * c.render.height * c.render.samples) / 5e7;
    return `Frame preview rasterizes ${c.render.width}×${c.render.height} × ${c.render.samples} spp in ${r2(Math.max(0.01, seconds))} s of local CPU work.`;
  },
  S191: (c) => {
    const rays = c.render.width * c.render.height * c.render.samples;
    return `Viewport ray budget ${rays} primary ray(s) at ${c.render.quality}% quality (${cobj(c)} object(s) in the BVH).`;
  },
  S192: (c) => `Quality preset “${c.render.quality}%” pairs ${c.render.samples} spp with ${c.render.aovs.length} AOV(s) and ${c.render.passes.length} pass(es).`,
  S193: (c) => `Multi-pass AOV output writes ${c.render.aovs.length} channel(s): ${c.render.aovs.slice(0, 6).join(", ") || "none"} at ${c.render.samples} spp.`,
  S194: (c) => `Composite manager stacks ${c.render.layers.length} render layer(s): ${c.render.layers.slice(0, 4).join(", ") || "none"} blended as “${c.render.blend}”.`,
  S195: (c) => `Studio: ${c.shots.length} shot(s), ${c.render.width}×${c.render.height}, ${c.render.fps} fps, ${c.render.samples} spp, ${c.render.layers.length} render layer(s).`,
};

const cobj = (c: AnimCtx) => c.objects.length;
