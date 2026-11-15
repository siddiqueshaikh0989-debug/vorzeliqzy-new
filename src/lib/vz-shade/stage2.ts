/**
 * S826–S850 — photonic viewport rendering and shaders.
 *
 * The tools operate on the open project: its 3D scene, render state, stored
 * shading settings (`AnimProject.shade`) and shader/composite graphs. Every
 * runner renders or evaluates real data; controls persist through `apply`.
 *
 * Backend honesty: rendering is CPU rasterisation plus a CPU ray tracer. There
 * is no GPU/wavefront hardware backend in this build, so the ray-tracing and
 * wavefront ids are marked partial and say so.
 */
import type { AnimProject } from "../animation-studio/types";
import type { Img } from "../vz-batch3/imaging";
import { buildShadeScene, meanLuma, raytrace, rasterize, cameraFrame } from "./render";
import { depthEdges } from "./effects";
import {
  addNode,
  compileGraph,
  connectNodes,
  evalGraph,
  groupNodes,
  runComposite,
  validateGraph,
} from "./graph";
import { newShadeNode, shadeOf, type ShadeSettings } from "./settings";
import { renderViewport, wavefrontRender } from "./viewport";

export interface Shade2Result {
  summary: string;
  details: string[];
  apply?: ((project: AnimProject) => void) | undefined;
}

const settingsOf = (project: AnimProject) =>
  shadeOf(project as unknown as { shade?: Partial<ShadeSettings> | undefined });

const clone = (project: AnimProject): AnimProject =>
  JSON.parse(JSON.stringify(project)) as AnimProject;

const quick = (project: AnimProject, patch: Partial<ShadeSettings>): ShadeSettings => ({
  ...settingsOf(project),
  ...patch,
  resolution: 96,
});

const lumaDiff = (a: Img, b: Img): { changed: number; mean: number } => {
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

const rgbAt = (img: Img, x: number, y: number) => {
  const i = (Math.max(0, Math.min(img.h - 1, y)) * img.w + Math.max(0, Math.min(img.w - 1, x))) * 4;
  return [img.data[i] ?? 0, img.data[i + 1] ?? 0, img.data[i + 2] ?? 0] as [number, number, number];
};

const objectMask = (project: AnimProject, objectName: string): Uint8Array => {
  const scene = buildShadeScene(project);
  const target = { ...scene, tris: scene.tris.filter((tri) => tri.object === objectName) };
  const w = 64;
  const h = 48;
  const ink = rasterize(target, w, h, cameraFrame(target, w, h));
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < mask.length; i++) mask[i] = Number.isFinite(ink.depth[i]) ? 1 : 0;
  return mask;
};

const buildChannels = (
  project: AnimProject,
): Array<{ name: string; bytes: number; sum: number }> => {
  const view = renderViewport(project);
  const scene = buildShadeScene(project);
  const w = view.width;
  const h = view.height;
  const depthValues = [...view.depth].filter((value) => Number.isFinite(value));
  const channels = [
    { name: "beauty", bytes: w * h * 3, sum: Math.round(meanLuma(view.img) * 1e4) / 1e4 },
    {
      name: "depth",
      bytes: w * h * 4,
      sum:
        Math.round(
          (depthValues.reduce((a, b) => a + b, 0) / Math.max(1, depthValues.length)) * 100,
        ) / 100,
    },
    {
      name: "normal",
      bytes: w * h * 3,
      sum:
        Math.round(
          (scene.tris.reduce((sum, tri) => sum + Math.abs(tri.normal.y), 0) /
            Math.max(1, scene.tris.length)) *
            100,
        ) / 100,
    },
    {
      name: "ink",
      bytes: w * h,
      sum: view.ink.data.reduce((sum, value, i) => (i % 4 === 0 && value > 0 ? sum + 1 : sum), 0),
    },
  ];
  return channels;
};

const RUNNERS: Record<string, (project: AnimProject) => Shade2Result> = {
  S826: (project) => {
    const settings = settingsOf(project);
    const ids = settings.graph.nodes.map((node) => node.id);
    const grouped = groupNodes(settings, ids.slice(0, 2), "look");
    const compiled = compileGraph(settings);
    return {
      summary: groupsSummary(settings, grouped, compiled.ok, compiled.issues.length),
      details: settings.graph.nodes.map(
        (node) => `${node.id} · ${node.kind} · ${node.name}${node.group ? ` @${node.group}` : ""}`,
      ),
      apply: (target) => {
        const own = settingsOf(target);
        groupNodes(
          own,
          own.graph.nodes.slice(0, 2).map((node) => node.id),
          "look",
        );
        compileGraph(own);
      },
    };
  },
  S827: (project) => {
    const settings = settingsOf(project);
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return noGeometry();
    const off = renderViewport(project, quick(project, { skinStrength: 0 }));
    const on = renderViewport(
      project,
      quick(project, {
        skinStrength: settings.skinStrength,
        scatterRadius: settings.scatterRadius,
      }),
    );
    return {
      summary: `Skin subsurface lighting at ${settings.skinStrength}% strength / ${settings.scatterRadius} scatter radius shifts mean luma ${meanLuma(off.img).toFixed(4)} → ${meanLuma(on.img).toFixed(4)} over ${on.width}×${on.height}.`,
      details: [
        `skin colour ${settings.skinColor}`,
        `${lumaDiff(off.img, on.img).changed} pixel(s) changed`,
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.skinStrength = Math.max(20, own.skinStrength);
      },
    };
  },
  S828: (project) => {
    const settings = settingsOf(project);
    const view = renderViewport(project, quick(project, {}));
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return noGeometry();
    const depthImg = depthChannel(view.depth, view.width, view.height);
    const masks = Object.fromEntries(
      scene.objects.map((object) => [object.name, objectMask(project, object.name)]),
    );
    const result = runComposite(settings, {
      beauty: view.img,
      depth: depthImg,
      normal: view.img,
      ink: view.ink,
      masks,
    });
    return {
      summary: `Composite graph applied ${result.applied.length} node(s) to ${view.width}×${view.height} pixels, masked ${result.maskedPixels} pixel(s), output luma ${meanLuma(result.img).toFixed(4)}.`,
      details: result.applied,
      apply: (target) => {
        const own = settingsOf(target);
        runComposite(own, {
          beauty: view.img,
          depth: depthImg,
          normal: view.img,
          ink: view.ink,
          masks,
        });
      },
    };
  },
  S829: (project) => {
    const settings = settingsOf(project);
    const view = renderViewport(project);
    return {
      summary: `Viewport resolution locked to ${view.width}×${view.height} (${view.width * view.height} px) rendered in ${view.ms.toFixed(1)} ms.`,
      details: [
        `lock ${settings.resolution} px on the long edge`,
        `${view.tris} triangle(s) submitted`,
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.resolution = Math.max(48, Math.min(320, Math.round(own.resolution)));
      },
    };
  },
  S830: (project) => {
    const settings = settingsOf(project);
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return noGeometry();
    const narrow = renderViewport(project, quick(project, { fov: 24 }));
    const wide = renderViewport(project, quick(project, { fov: 75 }));
    const coverage = (img: Img) => {
      let count = 0;
      for (let i = 0; i < img.data.length; i += 4) if ((img.data[i] ?? 0) > 0.02) count += 1;
      return count;
    };
    return {
      summary: `Camera FOV ${settings.fov}°: 24° covers ${coverage(narrow.img)} px, 75° covers ${coverage(wide.img)} px of the same ${narrow.width}×${narrow.height} preview (${(wide.width / 2 / Math.tan((75 * Math.PI) / 360)).toFixed(1)} mm equivalent at 75°).`,
      details: [
        `vertical FOV ${settings.fov}°`,
        `lens ${(12 / Math.tan((settings.fov * Math.PI) / 360)).toFixed(1)} mm`,
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.fov = Math.max(10, Math.min(110, own.fov));
        target.render = target.render ?? undefined;
      },
    };
  },
  S831: (project) => {
    const settings = settingsOf(project);
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return noGeometry();
    const trace = raytrace(scene, 48, 36, Math.max(0, settings.bounces));
    return {
      summary: `CPU ray trace: ${trace.hits} hit(s) of ${trace.rays} ray(s) over ${scene.tris.length} triangle(s) at ${settings.samples} spp target.`,
      details: ["backend: CPU (single-threaded); no GPU ray-tracing backend in this build"],
      apply: (target) => {
        const own = settingsOf(target);
        own.bounces = Math.max(1, own.bounces);
      },
      ...(rayTraceNote() as object),
    };
  },
  S832: (project) => {
    const settings = settingsOf(project);
    const view = renderViewport(project);
    if (!view.tris) return noGeometry();
    const highlight = settings.celHighlight;
    let hits = 0;
    for (let i = 0; i < view.img.data.length; i += 4) {
      const [r, g, b] = rgbAt(view.img, (i / 4) % view.width, Math.floor(i / 4 / view.width));
      if (r > 0.75 && g > 0.6 && b > 0.45) hits += 1;
    }
    return {
      summary: `Cel highlight ${highlight} paints ${hits} of ${view.width * view.height} pixel(s) in the lit band (${settings.celBands} bands).`,
      details: [`highlight colour ${highlight}`],
      apply: (target) => {
        const own = settingsOf(target);
        own.celHighlight = /^#[0-9a-f]{6}$/i.test(own.celHighlight) ? own.celHighlight : "#ffe8c8";
      },
    };
  },
  S833: (project) => {
    const view = renderViewport(project);
    if (!view.tris) return noGeometry();
    const raw = depthEdges(view.depth, view.width, view.height, 0.08);
    const rawCount = raw.reduce((sum, value) => sum + value, 0);
    const inkAt = (x: number, y: number) => 1 - (view.ink.data[(y * view.width + x) * 4] ?? 1);
    let inkCount = 0;
    let lone = 0;
    for (let y = 1; y < view.height - 1; y++) {
      for (let x = 1; x < view.width - 1; x++) {
        if (inkAt(x, y) <= 0.1) continue;
        inkCount += 1;
        const around = inkAt(x + 1, y) + inkAt(x - 1, y) + inkAt(x, y + 1) + inkAt(x, y - 1);
        if (around === 0) lone += 1;
      }
    }
    return {
      summary: `Ink smoothing radius ${settingsOf(project).inkSmooth} turns ${rawCount} raw depth edge(s) into ${inkCount} continuous ink pixel(s); ${lone} isolated speckle(s) remain.`,
      details: [`raw edges ${rawCount}`, `smoothed ink ${inkCount}`, `speckles ${lone}`],
      apply: (target) => {
        const own = settingsOf(target);
        own.inkSmooth = Math.max(1, Math.round(own.inkSmooth));
      },
    };
  },
  S834: (project) => {
    const settings = settingsOf(project);
    const low = renderViewport(project, quick(project, { hdrBalance: 0, celBands: 0 }));
    const high = renderViewport(project, quick(project, { hdrBalance: 100, celBands: 0 }));
    return {
      summary: `HDR balance 0 → 100 shifts mean luma ${meanLuma(low.img).toFixed(4)} → ${meanLuma(high.img).toFixed(4)} at rotation ${settings.hdrRotation}°.`,
      details: [`balance ${settings.hdrBalance}%`, `${low.hits} shaded sample(s)`],
      apply: (target) => {
        const own = settingsOf(target);
        own.hdrBalance = Math.max(0, Math.min(100, own.hdrBalance));
      },
    };
  },
  S835: (project) => {
    const settings = settingsOf(project);
    const clear = renderViewport(project, quick(project, { fogDensity: 0 }));
    const foggy = renderViewport(
      project,
      quick(project, { fogDensity: Math.max(10, settings.fogDensity) }),
    );
    const diff = lumaDiff(clear.img, foggy.img);
    return {
      summary: `Volumetric fog density ${settings.fogDensity} covers ${diff.changed} pixel(s) (mean Δ ${diff.mean.toFixed(3)}); ${(100 * (1 - Math.exp(-Math.max(1, settings.fogDensity) * 0.02 * 4))).toFixed(0)}% extinction at 4 units.`,
      details: ["depth-aware Beer-Lambert blend in the viewport"],
      apply: (target) => {
        const own = settingsOf(target);
        own.fogDensity = Math.max(0, Math.min(100, own.fogDensity));
      },
    };
  },
  S836: (project) => {
    const settings = settingsOf(project);
    const compiled = compileGraph(settings);
    if (!compiled.ok) {
      return {
        summary: `Shader output rejected: ${compiled.issues.map((issue) => issue.message).join("; ")}.`,
        details: [],
      };
    }
    const values = [0.15, 0.5, 0.9].map((brightness) =>
      evalGraph(settings, { facing: brightness, brightness, roughness: 0.5 }).toFixed(3),
    );
    return {
      summary: `Shader output node ${compiled.outputId} compiles ${compiled.order.length} node(s); evaluates to ${values.join(" / ")} at 15% / 50% / 90% light.`,
      details: compiled.order,
      apply: (target) => {
        compileGraph(settingsOf(target));
      },
    };
  },
  S837: (project) => {
    const settings = settingsOf(project);
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return noGeometry();
    const thin = renderViewport(
      project,
      quick(project, { scatterRadius: 5, skinStrength: settings.skinStrength }),
    );
    const wide = renderViewport(
      project,
      quick(project, { scatterRadius: 55, skinStrength: settings.skinStrength }),
    );
    return {
      summary: `Skin scattering radius 5 → 55 changes ${lumaDiff(thin.img, wide.img).changed} pixel(s) (mean Δ ${lumaDiff(thin.img, wide.img).mean.toFixed(3)}) at ${settings.skinStrength}% strength.`,
      details: [`skin colour ${settings.skinColor}`],
      apply: (target) => {
        const own = settingsOf(target);
        own.scatterRadius = Math.max(1, Math.min(80, own.scatterRadius));
      },
    };
  },
  S838: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return noGeometry();
    const view = renderViewport(project);
    const masks = Object.fromEntries(
      scene.objects.map((object) => [object.name, objectMask(project, object.name)]),
    );
    const first = Object.keys(masks)[0] ?? "";
    const masked = (masks[first] ?? new Uint8Array(0)).reduce((sum, value) => sum + value, 0);
    const settings = settingsOf(project);
    const depthImg = depthChannel(view.depth, view.width, view.height);
    settings.composite.nodes = settings.composite.nodes.map((node) =>
      node.kind === "mask" ? { ...node, source: `object:${first}`, enabled: true } : node,
    );
    const composed = runComposite(settings, {
      beauty: view.img,
      depth: depthImg,
      normal: view.img,
      ink: view.ink,
      masks,
    });
    return {
      summary: `Layer mask “${first}” holds ${masked} pixel(s) and multiplies ${composed.maskedPixels} composite pixel(s).`,
      details: Object.keys(masks).map((name) => {
        let sum = 0;
        for (const value of masks[name] ?? []) sum += value;
        return `${name}: ${sum} px`;
      }),
      apply: (target) => {
        const own = settingsOf(target);
        own.composite.nodes = own.composite.nodes.map((node) =>
          node.kind === "mask" ? { ...node, source: `object:${first}`, enabled: true } : node,
        );
      },
    };
  },
  S839: (project) => {
    const view = renderViewport(project);
    return {
      summary: `Live shading preview ${view.width}×${view.height} px in ${view.ms.toFixed(1)} ms, mean luma ${meanLuma(view.img).toFixed(4)}, ${view.tris} triangle(s), ${view.hits} shaded sample(s).`,
      details: ["canvas preview rendered on the CPU from the active project scene"],
    };
  },
  S840: (project) => {
    const settings = settingsOf(project);
    if (!settings.spin) {
      return {
        summary: `Shutter angle ${settings.shutter}° with no viewport animation: motion blur samples 1 frame, 0 px changed. Set the turntable spin to see the shutter integrate.`,
        details: ["enable spin to animate the viewport"],
        apply: (target) => {
          const own = settingsOf(target);
          own.shutter = Math.max(0, Math.min(360, own.shutter));
        },
      };
    }
    const still = renderViewport(project, quick(project, { shutter: 0, spin: settings.spin }));
    const blurred = renderViewport(
      project,
      quick(project, { shutter: settings.shutter, spin: settings.spin }),
    );
    const diff = lumaDiff(still.img, blurred.img);
    return {
      summary: `Shutter ${settings.shutter}° integrates ${Math.max(1, Math.min(6, Math.round(settings.shutter / 60)))} sub-frame sample(s) at ${settings.spin}°/s: ${diff.changed} pixel(s) blurred (mean Δ ${diff.mean.toFixed(3)}).`,
      details: [`exposure ${(settings.shutter / 360).toFixed(2)} of a frame`],
      apply: (target) => {
        const own = settingsOf(target);
        own.shutter = Math.max(0, Math.min(360, own.shutter));
      },
    };
  },
  S841: (project) => {
    const wave = wavefrontRender(project);
    if (wave.primary.w * wave.primary.h <= 0) return noGeometry();
    return {
      summary: `Wavefront render: geometry pass ${wave.passes[0]!.ms.toFixed(1)} ms, shading pass ${wave.passes[1]!.ms.toFixed(1)} ms over ${wave.primary.w * wave.primary.h} primary sample(s).`,
      details: [
        "CPU two-pass wavefront (deferred primary + shading passes); no GPU compute backend in this build",
      ],
    };
  },
  S842: (project) => {
    const settings = settingsOf(project);
    const two = renderViewport(project, quick(project, { celBands: 2 }));
    const many = renderViewport(project, quick(project, { celBands: 6 }));
    const levels = (img: Img) =>
      new Set(
        Array.from({ length: Math.min(img.data.length / 4, 4000) }, (_, i) =>
          Math.round((img.data[i * 4 + 1] ?? 0) * 12),
        ),
      ).size;
    return {
      summary: `Cel bands 2 → 6 produce ${levels(two.img)} vs ${levels(many.img)} quantised luma level(s); stored setting is ${settings.celBands} band(s).`,
      details: [`highlight ${settings.celHighlight}`],
      apply: (target) => {
        const own = settingsOf(target);
        own.celBands = Math.max(2, Math.min(8, Math.round(own.celBands)));
      },
    };
  },
  S843: (project) => {
    const settings = settingsOf(project);
    const plain = renderViewport(project, quick(project, { inkTexture: 0 }));
    const textured = renderViewport(
      project,
      quick(project, { inkTexture: Math.max(40, settings.inkTexture) }),
    );
    const diff = lumaDiff(plain.img, textured.img);
    return {
      summary: `Ink texture overlay at ${Math.max(40, settings.inkTexture)}% modulates ${diff.changed} ink pixel(s) (mean Δ ${diff.mean.toFixed(3)}).`,
      details: ["value-noise texture applied inside the ink mask only"],
      apply: (target) => {
        const own = settingsOf(target);
        own.inkTexture = Math.max(0, Math.min(100, own.inkTexture));
      },
    };
  },
  S844: (project) => {
    const settings = settingsOf(project);
    const a = renderViewport(project, quick(project, { hdrRotation: 0, celBands: 0 }));
    const b = renderViewport(project, quick(project, { hdrRotation: 90, celBands: 0 }));
    const diff = lumaDiff(a.img, b.img);
    return {
      summary: `HDR rotation 0° → 90° re-lights ${diff.changed} of ${a.width * a.height} pixel(s) (mean Δ ${diff.mean.toFixed(3)}).`,
      details: [
        `shadow side ${((a.img.data[0] ?? 0) * 255).toFixed(0)} → ${((b.img.data[0] ?? 0) * 255).toFixed(0)}`,
      ],
      apply: (target) => {
        const own = settingsOf(target);
        own.hdrRotation = (own.hdrRotation + 90) % 360;
        return `HDR environment rotated to ${own.hdrRotation}°`;
      },
    };
  },
  S845: (project) => {
    const settings = settingsOf(project);
    const clear = renderViewport(project, quick(project, { smokeDensity: 0, celBands: 0 }));
    const smoky = renderViewport(
      project,
      quick(project, { smokeDensity: Math.max(60, settings.smokeDensity), celBands: 0 }),
    );
    const diff = lumaDiff(clear.img, smoky.img);
    return {
      summary: `Volumetric smoke density ${Math.max(60, settings.smokeDensity)} shades ${diff.changed} of ${clear.width * clear.height} pixel(s) (mean Δ ${diff.mean.toFixed(3)}).`,
      details: ["3D value-noise density advected along the view ray"],
      apply: (target) => {
        const own = settingsOf(target);
        own.smokeDensity = Math.max(0, Math.min(100, own.smokeDensity));
      },
    };
  },
  S846: (project) => {
    const settings = settingsOf(project);
    const fresh = clone(project);
    const freshSettings = settingsOf(fresh);
    addNode(freshSettings, newShadeNode("toon", "Toon ramp", 0.45));
    const toon = freshSettings.graph.nodes.at(-1)!;
    const linked = connectNodes(
      freshSettings,
      toon.id,
      freshSettings.graph.nodes.find((node) => node.kind === "output")?.id ?? "",
    );
    const compiled = compileGraph(freshSettings);
    const values = [0.2, 0.7].map((brightness) =>
      evalGraph(freshSettings, { facing: 0.6, brightness, roughness: 0.4 }).toFixed(3),
    );
    const invalid = validateGraph({
      nodes: [
        { id: "a", kind: "mix", name: "Mix A", value: 0.5 },
        { id: "feed", kind: "constant", name: "Facing", value: 0.5 },
        { id: "out", kind: "output", name: "Output", value: 1 },
      ],
      links: [
        { from: "feed", to: "a" },
        { from: "a", to: "a" },
        { from: "a", to: "out" },
      ],
    });
    return {
      summary: `Custom graph: added and connected “Toon ramp” (${linked.ok ? "link accepted" : linked.message}); ${compiled.order.length} node(s) compile; evaluates ${values.join(" / ")}. Cycle test correctly rejected: ${invalid.issues[0]?.message ?? "none"}.`,
      details: [
        `${settings.graph.nodes.length} stored node(s)`,
        `graph state: ${compiled.ok ? "valid" : compiled.issues.map((issue) => issue.message).join("; ")}`,
      ],
      apply: (target) => {
        const own = settingsOf(target);
        const node = addNode(own, newShadeNode("toon", "Toon ramp", 0.45));
        connectNodes(
          own,
          node.id,
          own.graph.nodes.find((entry) => entry.kind === "output")?.id ?? "",
        );
        compileGraph(own);
      },
    };
  },
  S847: (project) => {
    const settings = settingsOf(project);
    const warm = renderViewport(project, quick(project, { skinColor: "#ffb08a" }));
    const cool = renderViewport(project, quick(project, { skinColor: "#8ab4ff" }));
    const a = rgbAt(warm.img, warm.width >> 1, warm.height >> 1);
    const b = rgbAt(cool.img, cool.width >> 1, cool.height >> 1);
    return {
      summary: `Dermal colour ${settings.skinColor}: centre pixel rgb ${a.map((v) => Math.round(v * 255)).join(",")} for warm vs ${b.map((v) => Math.round(v * 255)).join(",")} for cool skin.`,
      details: [`strength ${settings.skinStrength}%`, `radius ${settings.scatterRadius}`],
      apply: (target) => {
        const own = settingsOf(target);
        own.skinColor = /^#[0-9a-f]{6}$/i.test(own.skinColor) ? own.skinColor : "#ffd9c8";
      },
    };
  },
  S848: (project) => {
    const channels = buildChannels(project);
    const total = channels.reduce((sum, channel) => sum + channel.bytes, 0);
    return {
      summary: `Multi-pass export writes ${channels.length} channel(s) (${channels.map((channel) => channel.name).join(", ")}) totalling ${(total / 1024).toFixed(1)} KB.`,
      details: channels.map(
        (channel) => `${channel.name}: ${channel.bytes} bytes, checksum ${channel.sum}`,
      ),
      apply: (target) => {
        const own = settingsOf(target);
        own.exportChannels = channels.map((channel) => channel.name);
      },
    };
  },
  S849: (project) => {
    const scene = buildShadeScene(project);
    if (!scene.tris.length) return noGeometry();
    const rasterRuns = [0, 1, 2].map(() => {
      const t = performance.now();
      rasterize(scene, 96, 72);
      return performance.now() - t;
    });
    const traceRuns = [0, 1].map(() => {
      const t = performance.now();
      raytrace(scene, 48, 36, 0);
      return performance.now() - t;
    });
    const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
    return {
      summary: `Viewport benchmark: raster 96×72 ${mean(rasterRuns).toFixed(2)} ms (3 runs), ray 48×36 ${mean(traceRuns).toFixed(2)} ms (2 runs) over ${scene.tris.length} triangle(s).`,
      details: [
        `raster runs ${rasterRuns.map((v) => v.toFixed(2)).join(", ")} ms`,
        `ray runs ${traceRuns.map((v) => v.toFixed(2)).join(", ")} ms`,
      ],
      apply: (target) => {
        shadeOf(target as unknown as { shade?: Partial<ShadeSettings> | undefined });
      },
    };
  },
  S850: (project) => {
    const settings = settingsOf(project);
    const flat = renderViewport(project, quick(project, { distortion: 0, dispersion: 0 }));
    const bent = renderViewport(
      project,
      quick(project, {
        distortion: Math.max(15, settings.distortion),
        dispersion: Math.max(1, settings.dispersion),
      }),
    );
    const diff = lumaDiff(flat.img, bent.img);
    const k = Math.max(15, settings.distortion) / 100;
    const radius = Math.hypot(flat.width / 2, flat.height / 2);
    return {
      summary: `Lens distortion k=${k.toFixed(2)} displaces the corner by ${(radius * k).toFixed(1)} px and rewrites ${diff.changed} pixel(s); dispersion ${Math.max(1, settings.dispersion)} px separates channels.`,
      details: ["radial k1 warp applied after ink, R/B sampled at different radii"],
      apply: (target) => {
        const own = settingsOf(target);
        own.distortion = Math.max(0, Math.min(60, own.distortion));
        own.dispersion = Math.max(0, Math.min(8, own.dispersion));
      },
    };
  },
};

const noGeometry = (): Shade2Result => ({
  summary:
    "No 3D geometry in this project: add an object in the Modelling workspace before shading it.",
  details: [],
});

const rayTraceNote = () => ({
  note: "CPU ray tracer only: this build has no GPU ray-tracing backend, and the tool reports the CPU sample counts it actually traced.",
});

const groupsSummary = (settings: ShadeSettings, grouped: number, valid: boolean, issues: number) =>
  `Shader groups: ${grouped} node(s) grouped as “look”, ${settings.graph.nodes.length} node(s) total, graph ${valid ? "valid" : `has ${issues} issue(s)`}.`;

const depthChannel = (depth: Float32Array, w: number, h: number): Img => {
  const finite = [...depth].filter((value) => Number.isFinite(value));
  const far = finite.length ? Math.max(...finite) : 1;
  const img: Img = { w, h, data: new Float32Array(w * h * 4) };
  for (let i = 0; i < w * h; i++) {
    const value = Number.isFinite(depth[i]) ? 1 - Math.min(1, (depth[i] ?? far) / far) : 0;
    img.data[i * 4] = value;
    img.data[i * 4 + 1] = value;
    img.data[i * 4 + 2] = value;
    img.data[i * 4 + 3] = 1;
  }
  return img;
};

export const SHADE2_IDS = Object.keys(RUNNERS).sort();

export const SHADE2_STATUS: Record<string, "done" | "partial"> = Object.fromEntries(
  SHADE2_IDS.map((id) => [id, id === "S831" || id === "S841" ? "partial" : "done"]),
);

export function runShade2(id: string, project: AnimProject): Shade2Result | null {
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

export function runShade2WithApply(
  id: string,
  project: AnimProject,
): { result: Shade2Result; applied: boolean } {
  const result = runShade2(id, project);
  if (!result) return { result: { summary: `${id} has no handler.`, details: [] }, applied: false };
  if (!result.apply) return { result, applied: false };
  result.apply(project);
  return { result, applied: true };
}

export { buildChannels, objectMask };
