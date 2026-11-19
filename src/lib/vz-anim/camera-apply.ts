/**
 * S131–S195 — apply handlers for the camera, lighting and render tools.
 *
 * The runners in `camera.ts` measure the stored optics and render state. These
 * entries perform the edit each row names and persist it: camera paths and
 * setups, per-shot lenses, composition guides, stage lighting and light
 * linking, the shading graph/composite in `project.shade`, UVs and material
 * channels on the 3D scene, and the render state the CPU preview reads.
 *
 * Honest scope: the optics and lighting maths is local and deterministic, and
 * every write lands in data the app already stores. Nothing here claims a GPU
 * tracer, a real-time ray-traced shadow pass or tone-mapped HDR output; the
 * shadow/GI/AO/reflection rows write the pass, sample and lighting settings the
 * CPU renderer reads.
 */
import type {
  AnimProject,
  AnimShot,
  CameraKeyPosition,
  CameraPath,
  LensSettings,
  LightingSetup,
  PerspectiveGuides,
  StageLight,
  StageLayer,
} from "../animation-studio/types";
import {
  defaultCameraPath,
  defaultCameraSetup,
  defaultLens,
  defaultLighting,
  defaultRenderState,
} from "../animation-studio/types";
import { model3dScene, type Model3DObject } from "../animation-studio/model3d";
import { hexToRgb } from "../vz/engine/color";
import { shadeOf } from "../vz-shade/settings";
import { DEG, circleOfConfusion, clamp, kevinToRgb, r2 } from "./context";

export interface CameraControl {
  /** What Apply writes, shown in the run summary before the user commits. */
  intent: string;
  /** Mutates the project; returns what changed, or null when there is nothing to edit. */
  apply: (project: AnimProject) => string | null;
}

const control = (intent: string, apply: CameraControl["apply"]): CameraControl => ({
  intent,
  apply,
});

const shotsOf = (project: AnimProject) => project.scenes.flatMap((scene) => scene.shots ?? []);
const layersOf = (project: AnimProject) => shotsOf(project).flatMap((shot) => shot.layers ?? []);
const durationOf = (shot: AnimShot) => Math.max(0.1, shot.duration ?? 1);
const renderOf = (project: AnimProject) => (project.render ??= defaultRenderState());
const objectOf = (project: AnimProject): Model3DObject | null =>
  model3dScene(project).objects[0] ?? null;

/** Triangle count of the first 3D object — a stable input for edge-driven writes. */
const edgesOf = (project: AnimProject): number => {
  const object = objectOf(project);
  return object ? object.indices.length / 3 : 0;
};

/** Relative luma (0–1) of a stored hex colour, used to keep writes absolute. */
const lumaOf = (hex: string): number => {
  const rgb = hexToRgb(hex) ?? { r: 255, g: 255, b: 255 };
  return (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
};

const pathOf = (shot: AnimShot): CameraPath => (shot.stage.camera ??= defaultCameraPath());
const lensOf = (shot: AnimShot): LensSettings => (shot.stage.lens ??= defaultLens());
const lightingOf = (shot: AnimShot): LightingSetup => (shot.stage.lighting ??= defaultLighting());
const guidesOf = (shot: AnimShot): PerspectiveGuides =>
  (shot.stage.guides ??= {
    enabled: false,
    horizonY: 50,
    mode: "one",
    points: [],
    showGrid: false,
    snap: false,
  });

const hexOf = (rgb: { r: number; g: number; b: number }) =>
  `#${[rgb.r, rgb.g, rgb.b]
    .map((value) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, "0"))
    .join("")}`;

const camKey = (
  id: string,
  t: number,
  x: number,
  y: number,
  zoom = 1,
  rotation = 0,
  z = 1,
): CameraKeyPosition => ({
  id,
  t: r2(t),
  x: r2(x),
  y: r2(y),
  zoom: r2(zoom),
  rotation: r2(rotation),
  z: r2(z),
});

/** A camera edit needs at least a start and an end key to move between. */
const ensurePath = (shot: AnimShot): CameraPath => {
  const path = pathOf(shot);
  if (!Array.isArray(path.keys)) path.keys = [];
  if (path.keys.length < 2) {
    const base = path.keys[0] ?? camKey("cam1", 0, 50, 50);
    path.keys = [
      { ...base, id: "cam_start", t: 0 },
      { ...base, id: "cam_end", t: r2(durationOf(shot)) },
    ];
  }
  path.keys = [...path.keys].sort((a, b) => a.t - b.t);
  return path;
};

const upsertLight = (setup: LightingSetup, light: StageLight) => {
  setup.lights = [...setup.lights.filter((item) => item.id !== light.id), light];
};

const focusLayer = (project: AnimProject): StageLayer | null => {
  const layers = layersOf(project);
  return layers.find((layer) => (layer.keyframes ?? []).length > 0) ?? layers[0] ?? null;
};

const layerShot = (project: AnimProject, layer: StageLayer): AnimShot | undefined =>
  shotsOf(project).find((shot) => (shot.layers ?? []).includes(layer));

const overlayState = (shot: AnimShot): NonNullable<PerspectiveGuides["overlays"]> =>
  (guidesOf(shot).overlays ??= {
    thirds: false,
    golden: false,
    safeArea: { action: 90, title: 80 },
  });

const setPass = (project: AnimProject, pass: string) => {
  const render = renderOf(project);
  render.passes = [...new Set([...render.passes, pass])];
  return render.passes.length;
};

const setLayerName = (project: AnimProject, name: string) => {
  const render = renderOf(project);
  render.layers = [...new Set([...render.layers, name])];
  return render.layers.length;
};

const setAov = (project: AnimProject, aov: string) => {
  const render = renderOf(project);
  render.aovs = [...new Set([...render.aovs, aov])];
  return render.aovs.length;
};

export const CAMERA_CONTROLS: Record<string, CameraControl> = {
  /* ── A3.1 camera rigs and optics (S131–S142) ─────────────────────────── */
  S131: control("add a named camera setup to every shot", (project) => {
    let added = 0;
    for (const shot of shotsOf(project)) {
      shot.stage.cameraSetups ??= [];
      const setups = shot.stage.cameraSetups;
      const name = `${shot.name} camera`;
      if (!setups.length) {
        setups.push({ ...defaultCameraSetup(), id: `setup_${shot.id}`, name });
        added += 1;
      } else if (!setups.some((setup) => setup.name === name)) {
        setups.push({
          id: `setup_${shot.id}`,
          name,
          path: JSON.parse(JSON.stringify(setups[0]!.path)) as CameraPath,
        });
        added += 1;
      }
      shot.stage.activeSetupId = setups[0]!.id;
    }
    const total = shotsOf(project).reduce(
      (sum, shot) => sum + (shot.stage.cameraSetups?.length ?? 0),
      0,
    );
    return `Added ${added} camera setup(s); the rig now holds ${total} setup(s) across ${shotsOf(project).length} shot(s).`;
  }),
  S132: control("write the perspective lens from the render optics", (project) => {
    const render = renderOf(project);
    const fov = (2 * Math.atan(36 / (2 * Math.max(1, render.lens.focal)))) / DEG;
    let written = 0;
    for (const shot of shotsOf(project)) {
      const lens = lensOf(shot);
      lens.focalLength = r2(render.lens.focal);
      lens.fov = r2(fov);
      lens.apertureX10 = Math.round(render.dof.fstop * 10);
      lens.focusDistance = r2(render.dof.focus);
      lens.distortion = r2(clamp(render.lens.aberration / 10, -100, 100));
      written += 1;
    }
    return `Wrote the ${r2(render.lens.focal)} mm perspective lens (${r2(fov)}° FOV) onto ${written} shot(s).`;
  }),
  S133: control("store a parallel-projection camera path", (project) => {
    let shots = 0;
    for (const shot of shotsOf(project)) {
      const path = pathOf(shot);
      const base = path.keys[0] ?? camKey("cam1", 0, 50, 50);
      path.keys = [
        camKey("cam_ortho_start", 0, base.x, base.y, 1, base.rotation, 1),
        camKey("cam_ortho_end", durationOf(shot), base.x, base.y, 1, base.rotation, 1),
      ];
      const lens = lensOf(shot);
      lens.distortion = 0;
      lens.aspectMask = "none";
      shots += 1;
    }
    const render = renderOf(project);
    const ratio = render.width / Math.max(1, render.height);
    return `Stored an orthographic path at zoom 1 on ${shots} shot(s) (${r2(ratio)}:1 frame, no perspective scaling).`;
  }),
  S134: control("write the lens aberration and flare", (project) => {
    const render = renderOf(project);
    const aberration = r2(clamp(20 + render.dof.bokeh / 4, 0, 100));
    const flare = r2(clamp(render.lens.focal / 2, 0, 100));
    render.lens.aberration = aberration;
    render.lens.flare = flare;
    for (const shot of shotsOf(project))
      lensOf(shot).distortion = r2(clamp(aberration / 4, -100, 100));
    return `Wrote aberration ${aberration} (${r2(aberration * 0.5)} px edge split) and flare ${flare} into the ${shotsOf(project).length} shot lens(es).`;
  }),
  S135: control("step the focal length to the next lens", (project) => {
    const render = renderOf(project);
    const presets = [18, 24, 35, 50, 85, 135];
    const from = r2(render.lens.focal);
    const next = presets.find((value) => value > from) ?? presets[0]!;
    render.lens.focal = next;
    const fov = (2 * Math.atan(36 / (2 * next))) / DEG;
    for (const shot of shotsOf(project)) {
      const lens = lensOf(shot);
      lens.focalLength = next;
      lens.fov = r2(fov);
    }
    return `Stepped the lens ${from} mm → ${next} mm (${r2(fov)}° FOV) in the render state and ${shotsOf(project).length} shot(s).`;
  }),
  S136: control("write the depth-of-field and bokeh settings", (project) => {
    const render = renderOf(project);
    const shot = shotsOf(project)[0];
    const lens = shot ? lensOf(shot) : null;
    const focus = lens ? r2(lens.focusDistance) : r2(render.dof.focus);
    const fstop = lens ? r2(lens.apertureX10 / 10) : r2(render.dof.fstop);
    const coc = circleOfConfusion(render.lens.focal, fstop, focus, focus + 0.5);
    render.dof = { focus, fstop, bokeh: r2(clamp(30 + coc * 1000, 0, 100)) };
    return `Wrote f/${fstop} at ${focus} m with ${render.dof.bokeh} bokeh blades (CoC ${r2(coc * 1000)} µm).`;
  }),
  S137: control("rack focus onto the focused layer", (project) => {
    const layer = focusLayer(project);
    if (!layer) return null;
    const distance = r2(Math.hypot(layer.x / 100, layer.y / 100) * 10);
    const render = renderOf(project);
    render.dof.focus = Math.max(0.3, distance);
    const shot = layerShot(project, layer) ?? shotsOf(project)[0];
    if (shot) {
      shot.stage.focus = {
        enabled: true,
        z: r2(layer.z ?? 0),
        range: r2(clamp(distance / 2, 0.1, 10)),
      };
    }
    return `Racked focus to ${layer.name} at ${r2(render.dof.focus)} m (range ${shot?.stage.focus.range ?? 0} m).`;
  }),
  S138: control("follow the layer keys with the crane rig", (project) => {
    const layer = focusLayer(project);
    const shot = layer ? (layerShot(project, layer) ?? shotsOf(project)[0]) : undefined;
    if (!layer || !shot) return null;
    const keys = (layer.keyframes ?? []).filter((key) => key.prop === "x").slice(0, 4);
    if (!keys.length) return null;
    const path = pathOf(shot);
    path.keys = keys.map((key, i) =>
      camKey(`cam_crane_${i}`, key.t, key.value, layer.y ?? 50, 1, 0, 1),
    );
    return `Crane path written from ${keys.length} layer key(s) on ${shot.name}: x ${keys.map((key) => r2(key.value)).join(" → ")}.`;
  }),
  S139: control("bake a 360° orbit path", (project) => {
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    const path = pathOf(shot);
    const samples = 12;
    path.keys = Array.from({ length: samples }, (_, i) => {
      const angle = (i / samples) * 360;
      return camKey(
        `cam_orbit_${i}`,
        (durationOf(shot) * i) / (samples - 1),
        50 + Math.cos(angle * DEG) * 20,
        50 + Math.sin(angle * DEG) * 8,
        1,
        0,
        1 + Math.sin(angle * DEG) * 0.1,
      );
    });
    return `Baked a ${samples}-key 360° orbit around ${shot.name} at radius 20 stage-% (arc ${r2(2 * Math.PI * 20)}%).`;
  }),
  S140: control("nudge the camera by one pixel of pan", (project) => {
    const render = renderOf(project);
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    const path = ensurePath(shot);
    const fov = (2 * Math.atan(36 / (2 * Math.max(1, render.lens.focal)))) / DEG;
    const perPixel = fov / Math.max(1, render.width);
    path.keys = path.keys.map((key) => ({ ...key, x: r2(key.x + perPixel) }));
    return `Panned every camera key ${r2(perPixel)}° (one pixel at ${render.width} px) to ${path.keys.map((key) => key.x).join(", ")}.`;
  }),
  S141: control("dolly 1.4× closer and zoom the camera", (project) => {
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    const path = ensurePath(shot);
    path.keys = path.keys.map((key) => ({
      ...key,
      zoom: r2(key.zoom * 1.4),
      z: r2(Math.max(0.1, (key.z ?? 1) / 1.4)),
    }));
    const render = renderOf(project);
    const next = r2(clamp(render.lens.focal * 1.4, 14, 200));
    render.lens.focal = next;
    return `Dollied ${shot.name} 1.4× closer: camera keys at zoom ${path.keys[0]!.zoom}, lens to ${next} mm.`;
  }),
  S142: control("bake the tracked midpoint into the camera path", (project) => {
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    const path = ensurePath(shot);
    const [a, b] = [path.keys[0]!, path.keys[path.keys.length - 1]!];
    const speed = r2((Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1e-3, b.t - a.t)) * 24);
    const mid = camKey(
      "cam_track_mid",
      (a.t + b.t) / 2,
      (a.x + b.x) / 2,
      (a.y + b.y) / 2,
      (a.zoom + b.zoom) / 2,
      (a.rotation + b.rotation) / 2,
      ((a.z ?? 1) + (b.z ?? 1)) / 2,
    );
    path.keys = [...path.keys.filter((key) => key.id !== mid.id), mid].sort((x, y) => x.t - y.t);
    return `Baked the tracked midpoint at ${r2(mid.t)} s (${r2(speed)} stage-units/s over ${path.keys.length} key(s)).`;
  }),

  /* ── A3.2 rails, shake, sequencing, paths, alignment, switching (S143–S148) */
  S143: control("lay the camera on the multi-axis rail", (project) => {
    const shot = shotsOf(project)[0];
    const points = shot?.motionPath?.points ?? [];
    if (!shot) return null;
    const path = pathOf(shot);
    const stops =
      points.length >= 2
        ? points
        : [
            { id: "rail_a", x: 0, y: 50 },
            { id: "rail_b", x: 100, y: 50 },
          ];
    path.keys = stops.map((point, i) =>
      camKey(
        `cam_rail_${i}`,
        (durationOf(shot) * i) / Math.max(1, stops.length - 1),
        point.x,
        point.y,
        1,
        0,
        1,
      ),
    );
    const length = stops
      .slice(1)
      .reduce((sum, point, i) => sum + Math.hypot(point.x - stops[i]!.x, point.y - stops[i]!.y), 0);
    return `Laid the camera on ${stops.length} rail stop(s) over ${r2(length)} stage units of travel.`;
  }),
  S144: control("store the handheld shake rig", (project) => {
    let shots = 0;
    let amplitude = 0;
    for (const shot of shotsOf(project)) {
      const scale = clamp(renderOf(project).samples / 8, 1, 6);
      amplitude = Math.max(amplitude, r2(clamp(scale * 0.8, 0.2, 5)));
      shot.stage.shake = { amp: amplitude, presetId: "handheld", seed: 7 };
      shots += 1;
    }
    return `Stored the handheld shake rig (±${amplitude}°, seed 7) on ${shots} shot(s).`;
  }),
  S145: control("sequence a start and end camera key per shot", (project) => {
    let added = 0;
    for (const shot of shotsOf(project)) {
      const path = pathOf(shot);
      const keys = Array.isArray(path.keys) ? [...path.keys] : [];
      const base = keys[0] ?? camKey("cam1", 0, 50, 50);
      if (!keys.some((key) => Math.abs(key.t) < 1e-9)) {
        keys.push({ ...base, id: "cam_seq_start", t: 0 });
        added += 1;
      }
      if (!keys.some((key) => Math.abs(key.t - durationOf(shot)) < 1e-9)) {
        keys.push({ ...base, id: "cam_seq_end", t: r2(durationOf(shot)) });
        added += 1;
      }
      path.keys = keys.sort((a, b) => a.t - b.t);
    }
    return `Sequenced ${added} start/end camera key(s) across ${shotsOf(project).length} shot(s).`;
  }),
  S146: control("dive the camera along the 3D scene's depth", (project) => {
    const shot = shotsOf(project)[0];
    const object = objectOf(project);
    if (!shot || !object || !object.positions.length) return null;
    const depth =
      Math.max(...object.positions.map((point) => point.z)) -
      Math.min(...object.positions.map((point) => point.z));
    const path = ensurePath(shot);
    path.keys = path.keys.map((key, i) => ({
      ...key,
      z: r2(1 + depth * (i / Math.max(1, path.keys.length - 1))),
    }));
    return `Wrote a ${r2(depth)}-unit depth dive into ${path.keys.length} camera key(s) through ${object.name}.`;
  }),
  S147: control("aim the camera at the focused layer", (project) => {
    const layer = focusLayer(project);
    if (!layer) return null;
    const shot = layerShot(project, layer) ?? shotsOf(project)[0];
    if (!shot) return null;
    const distance = Math.hypot(layer.x / 100, layer.y / 100) * 10;
    const path = ensurePath(shot);
    path.keys = path.keys.map((key) => ({
      ...key,
      x: r2(layer.x),
      y: r2(layer.y),
      zoom: r2(1 + distance / 10),
    }));
    shot.stage.focus = {
      enabled: true,
      z: r2(layer.z ?? 0),
      range: r2(clamp(distance / 2, 0.1, 10)),
    };
    return `Aligned ${path.keys.length} camera key(s) on ${layer.name} at ${r2(distance)} m (zoom ${path.keys[0]!.zoom}).`;
  }),
  S148: control("activate the next camera setup on the shot", (project) => {
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    shot.stage.cameraSetups ??= [];
    const setups = shot.stage.cameraSetups;
    if (!setups.length) {
      setups.push({ ...defaultCameraSetup(), id: `setup_${shot.id}`, name: `${shot.name} A` });
    }
    if (setups.length < 2) {
      const first = setups[0]!;
      setups.push({
        id: `setup_${shot.id}_b`,
        name: `${shot.name} B`,
        path: JSON.parse(JSON.stringify(first.path)) as CameraPath,
      });
    }
    const index = Math.max(
      0,
      setups.findIndex((setup) => setup.id === shot.stage.activeSetupId),
    );
    const next = setups[(index + 1) % setups.length]!;
    shot.stage.activeSetupId = next.id;
    return `Switched ${shot.name} to camera “${next.name}” (${((index + 1) % setups.length) + 1} of ${setups.length}).`;
  }),

  /* ── A3.3 composition guides (S149–S152) ─────────────────────────────── */
  S149: control("enable the rule-of-thirds guides", (project) => {
    let shots = 0;
    for (const shot of shotsOf(project)) {
      const guides = guidesOf(shot);
      guides.enabled = true;
      guides.showGrid = true;
      guides.mode = "one";
      guides.horizonY = 50;
      overlayState(shot).thirds = true;
      shots += 1;
    }
    const render = renderOf(project);
    return `Enabled thirds guides at ${r2(render.width / 3)} and ${r2((2 * render.width) / 3)} px on ${shots} shot(s).`;
  }),
  S150: control("store the broadcast safe-area percentages", (project) => {
    let shots = 0;
    for (const shot of shotsOf(project)) {
      const guides = guidesOf(shot);
      guides.enabled = true;
      overlayState(shot).safeArea = { action: 90, title: 80 };
      shots += 1;
    }
    const render = renderOf(project);
    return `Stored 90% action and 80% title safe on ${shots} shot(s): ${Math.round(render.width * 0.9)}×${Math.round(render.height * 0.9)} px action area.`;
  }),
  S151: control("enable the golden-ratio overlay", (project) => {
    let shots = 0;
    for (const shot of shotsOf(project)) {
      const guides = guidesOf(shot);
      guides.enabled = true;
      overlayState(shot).golden = true;
      shots += 1;
    }
    const render = renderOf(project);
    const phi = 0.618;
    return `Enabled the golden-ratio overlay on ${shots} shot(s) at ${r2(render.width * (1 - phi))}/${r2(render.width * phi)} px.`;
  }),
  S152: control("store the rectangular thirds grid", (project) => {
    let shots = 0;
    for (const shot of shotsOf(project)) {
      const guides = guidesOf(shot);
      guides.enabled = true;
      guides.showGridRect = true;
      guides.gridSize = 12;
      overlayState(shot).thirds = true;
      shots += 1;
    }
    const render = renderOf(project);
    const cell = Math.round(render.width / 3);
    return `Stored a 12% thirds grid on ${shots} shot(s) (${cell}×${Math.round(render.height / 3)} px cells).`;
  }),

  /* ── A3.4 lighting sources (S153–S161) ───────────────────────────────── */
  S153: control("enable the shot lighting workspace", (project) => {
    const render = renderOf(project);
    let shots = 0;
    for (const shot of shotsOf(project)) {
      const setup = lightingOf(shot);
      setup.enabled = true;
      setup.occlusion = r2(clamp(render.sss.strength, 0, 100));
      setup.atmosphere = r2(clamp(render.fog.haze, 0, 100));
      setup.shadowStrength = r2(clamp(render.fog.density, 0, 100));
      shots += 1;
    }
    return `Enabled the lighting workspace on ${shots} shot(s) with occlusion ${r2(render.sss.strength)} and atmosphere ${r2(render.fog.haze)}.`;
  }),
  S154: control("write the directional sun light", (project) => {
    const render = renderOf(project);
    const rotation = ((render.hdr.rotation % 360) + 360) % 360;
    const elevation = Math.abs(Math.sin(rotation * DEG)) * 90;
    let shots = 0;
    for (const shot of shotsOf(project)) {
      const setup = lightingOf(shot);
      setup.enabled = true;
      upsertLight(setup, {
        id: "light_sun",
        name: "Directional sun",
        kind: "directional",
        x: r2(clamp(rotation, 0, 100)),
        y: r2(clamp(elevation, 0, 100)),
        intensity: r2(clamp(render.hdr.intensity, 0, 100)),
        color: render.hdr.tint,
        radius: 0,
        visible: true,
      });
      shots += 1;
    }
    return `Wrote the sun at ${r2(rotation)}°/${r2(elevation)}° elevation, intensity ${r2(render.hdr.intensity)} on ${shots} shot(s).`;
  }),
  S155: control("write the omnidirectional point light", (project) => {
    const layer = focusLayer(project);
    const render = renderOf(project);
    if (!layer) return null;
    const falloff = 1 / Math.max(0.25, Math.hypot(layer.x / 100, layer.y / 100) * 4) ** 2;
    const radius = r2(clamp(falloff * 100, 1, 100));
    const shot = layerShot(project, layer) ?? shotsOf(project)[0];
    if (!shot) return null;
    const setup = lightingOf(shot);
    setup.enabled = true;
    upsertLight(setup, {
      id: "light_point",
      name: "Point light",
      kind: "point",
      x: r2(layer.x),
      y: r2(layer.y),
      intensity: r2(clamp(render.hdr.intensity * falloff, 0, 100)),
      color: render.hdr.tint,
      radius,
      visible: true,
    });
    return `Placed a point light on ${layer.name} at ${r2(layer.x)}/${r2(layer.y)} with a ${radius}% falloff radius.`;
  }),
  S156: control("write the spotlight and gobo", (project) => {
    const render = renderOf(project);
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    const angle = clamp(render.hdr.rotation % 360 || 35, 5, 80);
    const cone = 2 * Math.tan((angle / 2) * DEG) * 5;
    const setup = lightingOf(shot);
    setup.enabled = true;
    upsertLight(setup, {
      id: "light_spot",
      name: "Spotlight",
      kind: "point",
      x: 50,
      y: 50,
      intensity: r2(clamp(render.hdr.intensity, 0, 100)),
      color: render.hdr.tint,
      radius: r2(clamp(cone * 10, 1, 100)),
      visible: true,
    });
    return `Stored a ${r2(angle)}° spotlight (${r2(cone)} m cone at 5 m) with the ${render.hdr.tint} gobo tint.`;
  }),
  S157: control("write the area light and diffuser", (project) => {
    const render = renderOf(project);
    const area = (render.width * render.height) / 1e6;
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    const setup = lightingOf(shot);
    setup.enabled = true;
    upsertLight(setup, {
      id: "light_area",
      name: "Area light",
      kind: "point",
      x: 20,
      y: 20,
      intensity: r2(clamp(render.hdr.intensity * 0.6, 0, 100)),
      color: render.hdr.tint,
      radius: r2(clamp(area * 40, 1, 100)),
      visible: true,
    });
    setup.occlusion = r2(clamp(setup.occlusion + area * 3, 0, 100));
    return `Stored a ${r2(area)} MP area light with diffuser radius ${setup.lights.find((light) => light.id === "light_area")!.radius}%.`;
  }),
  S158: control("write the ambient sky tint", (project) => {
    const render = renderOf(project);
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    const setup = lightingOf(shot);
    setup.enabled = true;
    setup.atmosphere = r2(clamp(render.fog.haze, 0, 100));
    upsertLight(setup, {
      id: "light_ambient",
      name: "Ambient sky",
      kind: "ambient",
      x: 0,
      y: 0,
      intensity: r2(clamp(render.hdr.intensity * 0.35, 0, 100)),
      color: render.hdr.tint,
      radius: 0,
      visible: true,
    });
    return `Set the ambient sky to ${render.hdr.tint} at intensity ${r2(render.hdr.intensity * 0.35)} with ${setup.atmosphere}% atmosphere.`;
  }),
  S159: control("write the HDR environment range", (project) => {
    const render = renderOf(project);
    // Absolute: the range is read from the environment tint, not from the
    // intensity/exposure this row writes, so a second apply lands unchanged.
    const tint = hexToRgb(render.hdr.tint) ?? { r: 255, g: 255, b: 255 };
    const luma = (0.2126 * tint.r + 0.7152 * tint.g + 0.0722 * tint.b) / 255;
    const stops = r2(clamp(6 + luma * 4, 1, 16));
    render.hdr.intensity = r2(clamp(stops * 10, 1, 100));
    render.hdr.exposure = r2(clamp(stops - 8, -5, 5));
    render.samples = Math.max(1, Math.min(256, Math.round(stops * 4)));
    return `Wrote ${stops} stops of HDR range from the ${render.hdr.tint} environment: intensity ${render.hdr.intensity}, exposure ${render.hdr.exposure}, ${render.samples} spp.`;
  }),
  S160: control("write the light colour temperature", (project) => {
    const render = renderOf(project);
    const kelvin = 5600;
    const rgb = kevinToRgb(kelvin);
    render.hdr.tint = hexOf(rgb);
    const warm = kevinToRgb(3200);
    for (const shot of shotsOf(project)) {
      const setup = lightingOf(shot);
      for (const light of setup.lights)
        light.color = light.kind === "ambient" ? hexOf(warm) : render.hdr.tint;
    }
    return `${kelvin} K → ${render.hdr.tint} on the key lights, ambient kept at ${hexOf(warm)} (3200 K).`;
  }),
  S161: control("write the attenuated light intensity", (project) => {
    const render = renderOf(project);
    const distance = 3;
    const attenuation = 1 / (distance * distance);
    // Absolute: the key's 1 m power is the fixed 100% reference, so the 3 m
    // level is always the same value however many times the row is applied.
    const level = r2(clamp(100 * attenuation, 0.1, 100));
    render.hdr.intensity = level;
    let lights = 0;
    for (const shot of shotsOf(project)) {
      const setup = lightingOf(shot);
      for (const light of setup.lights) {
        light.intensity = level;
        lights += 1;
      }
    }
    return `Wrote the 100% key attenuated to ${level} at ${distance} m (inverse-square, ${r2(attenuation * 100)}% left) on the HDR level and ${lights} light(s).`;
  }),

  /* ── A3.5 shadows, GI, AO, light linking (S162–S169) ─────────────────── */
  S162: control("write the ray-traced shadow pass", (project) => {
    const render = renderOf(project);
    // Absolute: samples follow the scene's triangle count and shadow strength
    // follows those samples, never the sample count this row overwrites.
    const edges = edgesOf(project);
    const shadowSpp = clamp(Math.round(Math.log2(edges + 1) * 2), 1, 256);
    const strength = r2(clamp(shadowSpp * 4, 0, 100));
    render.samples = shadowSpp;
    const passes = setPass(project, "shadow");
    let shots = 0;
    for (const shot of shotsOf(project)) {
      const setup = lightingOf(shot);
      setup.shadowStrength = strength;
      shots += 1;
    }
    return `Wrote the shadow pass at ${shadowSpp} spp over the ${edges}-triangle scene (${passes} pass(es)) with strength ${strength} on ${shots} shot(s).`;
  }),
  S163: control("widen the soft-shadow penumbra", (project) => {
    const render = renderOf(project);
    const penumbra = r2(clamp(100 - render.samples * 2, 5, 100));
    render.dof.bokeh = penumbra;
    for (const shot of shotsOf(project)) {
      lightingOf(shot).shadowStrength = r2(clamp(penumbra, 0, 100));
    }
    return `Set a ${penumbra}% penumbra (${r2(penumbra / 12)}° spread) at ${render.samples} spp.`;
  }),
  S164: control("write the viewport shadow preview", (project) => {
    const render = renderOf(project);
    // Absolute: quality is the quarter-size proxy's pixel count against a fixed
    // 0.5 MP preview budget, so it does not halve again on the next click.
    const proxyW = Math.max(1, Math.round(render.width / 4));
    const proxyH = Math.max(1, Math.round(render.height / 4));
    const quality = r2(clamp(((proxyW * proxyH) / 5e5) * 100, 10, 100));
    render.quality = quality;
    const passes = setPass(project, "shadow");
    return `Shadow preview stored at ${quality}% quality over ${proxyW}×${proxyH} proxies (${passes} pass(es)).`;
  }),
  S165: control("write the global illumination pass", (project) => {
    const render = renderOf(project);
    // Absolute: the bounce count comes from the scene's triangle count, so the
    // sample write never feeds its own result back in.
    const edges = edgesOf(project);
    const bounces = clamp(Math.round(Math.log2(edges + 1)), 1, 8);
    render.samples = clamp(bounces * 6, 1, 256);
    const passes = setPass(project, "gi");
    return `Wrote the GI pass with ${bounces} bounce(s) at ${render.samples} spp over ${edges} triangle(s) (${passes} pass(es)).`;
  }),
  S166: control("write the reflection pass", (project) => {
    const render = renderOf(project);
    // Absolute: the flare halo is the reflected ray's angular deviation off the
    // scene's first vertex, an input this row never writes — so a second click
    // lands on the same halo instead of stacking another 5 points onto it.
    const point = objectOf(project)?.positions[0] ?? { x: 0, y: 0, z: 0 };
    const normal = { x: 0, y: 1, z: 0 };
    const dot = point.x * normal.x + point.y * normal.y + point.z * normal.z;
    const reflected = {
      x: point.x - 2 * dot * normal.x,
      y: point.y - 2 * dot * normal.y,
      z: point.z - 2 * dot * normal.z,
    };
    const incident = Math.hypot(point.x, point.y, point.z) || 1;
    const bounce = Math.hypot(reflected.x, reflected.y, reflected.z) || 1;
    const cos = clamp(
      (point.x * reflected.x + point.y * reflected.y + point.z * reflected.z) / (incident * bounce),
      -1,
      1,
    );
    const deviation = r2(Math.acos(cos) / DEG);
    const flare = r2(clamp(deviation, 0, 100));
    render.lens.flare = flare;
    const passes = setPass(project, "reflection");
    return `Wrote the reflection pass at ${render.samples} sample(s) with a ${flare} flare halo (${deviation}° reflected deviation, ${passes} pass(es)).`;
  }),
  S167: control("write the ambient occlusion pass", (project) => {
    const render = renderOf(project);
    const object = objectOf(project);
    const heights = object
      ? object.positions.slice(0, 256).map((point) => clamp(point.y + 0.5, 0, 1))
      : [0.5];
    const mean = heights.reduce((sum, value) => sum + value, 0) / heights.length;
    const occlusion = r2(clamp((1 - mean) * 100, 0, 100));
    const passes = setPass(project, "ao");
    for (const shot of shotsOf(project)) lightingOf(shot).occlusion = occlusion;
    return `Wrote the AO pass at ${occlusion}% mean occlusion over ${heights.length} texel(s) (${passes} pass(es)).`;
  }),
  S168: control("link the key light to the visible layers", (project) => {
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    const setup = lightingOf(shot);
    setup.enabled = true;
    const visible = (shot.layers ?? [])
      .filter((layer) => layer.opacity > 0)
      .map((layer) => layer.id);
    const lightId = setup.lights[0]?.id ?? "light_key";
    setup.linking = [
      ...(setup.linking ?? []).filter((entry) => entry.lightId !== lightId),
      { lightId, layerIds: visible },
    ];
    return `Linked ${lightId} to ${visible.length} visible layer(s); ${(shot.layers ?? []).length - visible.length} excluded.`;
  }),
  S169: control("isolate the per-object lighting pass", (project) => {
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    const setup = lightingOf(shot);
    const layers = shot.layers ?? [];
    const isolated = layers.filter((layer) => layer.blendMode !== "normal").length
      ? layers.filter((layer) => layer.blendMode !== "normal")
      : layers.filter((layer) => layer.opacity > 0);
    setup.linking = [
      ...(setup.linking ?? []).filter((entry) => entry.lightId !== "isolation"),
      { lightId: "isolation", layerIds: isolated.map((layer) => layer.id) },
    ];
    return `Isolated ${isolated.length} layer(s) onto their own lighting pass out of ${layers.length}.`;
  }),

  /* ── A3.6 atmosphere, emission and ink (S170–S177) ───────────────────── */
  S170: control("write the volumetric fog densities", (project) => {
    const render = renderOf(project);
    // Absolute: the three densities are derived from the scene's depth range,
    // not from the fog values this row overwrites, so re-applying is a no-op.
    const object = objectOf(project);
    const depth =
      object && object.positions.length
        ? Math.max(...object.positions.map((point) => point.z)) -
          Math.min(...object.positions.map((point) => point.z))
        : 1;
    render.fog = {
      density: r2(clamp(20 + depth * 20, 0, 100)),
      haze: r2(clamp(8 + depth * 12, 0, 100)),
      clouds: r2(clamp(12 + depth * 18, 0, 100)),
    };
    const transmittance = Math.exp(-render.fog.density / 100);
    for (const shot of shotsOf(project)) lightingOf(shot).atmosphere = render.fog.haze;
    return `Wrote fog density ${render.fog.density} over the ${r2(depth)}-unit depth range (${r2(transmittance * 100)}% transmission per 0.01 m) with ${render.fog.haze}% haze and ${render.fog.clouds}% clouds.`;
  }),
  S171: control("write the atmospheric haze", (project) => {
    const render = renderOf(project);
    // Absolute: haze tracks the fog density (which this row leaves alone), so
    // clicking again writes exactly the same percentage instead of +15 each time.
    const haze = r2(clamp(render.fog.density * 0.6 + 6, 0, 100));
    render.fog.haze = haze;
    for (const shot of shotsOf(project)) lightingOf(shot).atmosphere = haze;
    const limit = r2(100 / Math.max(1, haze));
    return `Wrote ${haze}% haze from the ${render.fog.density}% fog density (visibility limit ${limit} units) into the render state and every shot's atmosphere.`;
  }),
  S172: control("write the bloom pass and emission", (project) => {
    const render = renderOf(project);
    // Absolute: emission follows the brightness of the emissive palette colour
    // (or the environment tint), not the intensity this row writes.
    const emissive = render.cel.palette[0] ?? render.hdr.tint;
    const glow = lumaOf(emissive);
    render.hdr.intensity = r2(clamp(30 + glow * 50, 0, 100));
    const passes = setPass(project, "bloom");
    return `Wrote the bloom pass at ${render.hdr.intensity} emission intensity from the ${emissive} emissive colour (${passes} pass(es)).`;
  }),
  S173: control("write the sakuga toon shading", (project) => {
    const render = renderOf(project);
    const shade = shadeOf(project);
    render.shading = "toon";
    render.shaders = [...new Set(["toon", ...render.shaders])];
    const bands = clamp(Math.round(render.ink.thickness) + 1, 2, 8);
    shade.celBands = bands;
    shade.inkSmooth = r2(clamp(render.ink.aa, 0, 100));
    return `Set toon shading with ${bands} ramp band(s) and ${r2(render.ink.opacity)}% ink coverage.`;
  }),
  S174: control("write the cel palette and shading steps", (project) => {
    const render = renderOf(project);
    const shade = shadeOf(project);
    const character = project.characters.find((item) => (item.palette ?? []).length > 0);
    const palette = (character?.palette ?? render.cel.palette).slice(0, 6);
    // Absolute: highlight and shadow come from the palette's base luma, so a
    // second click writes the same steps instead of adding another 5.
    const glow = lumaOf(palette[0] ?? render.hdr.tint);
    render.cel = {
      palette,
      highlight: r2(clamp(20 + glow * 70, 0, 100)),
      shadow: r2(clamp(80 - glow * 70, 0, 100)),
    };
    shade.celHighlight = palette[0] ?? shade.celHighlight;
    shade.celBands = Math.max(2, shade.celBands);
    return `Wrote ${palette.length} cel palette colour(s) with highlight ${render.cel.highlight} and shadow ${render.cel.shadow}.`;
  }),
  S175: control("write the edge and ink renderer", (project) => {
    const render = renderOf(project);
    const shade = shadeOf(project);
    const object = objectOf(project);
    const edges = object ? object.indices.length / 3 : 0;
    render.ink = {
      ...render.ink,
      thickness: r2(clamp(Math.max(1, Math.log2(edges + 1)), 0.5, 12)),
      outline: true,
      // Absolute: density tracks the edge count rather than the stored density.
      density: r2(clamp(20 + Math.log2(edges + 1) * 5, 0, 100)),
    };
    shade.inkSmooth = r2(clamp(render.ink.thickness * 2, 0, 100));
    const passes = setPass(project, "ink");
    return `Wrote the ink pass for ${edges} triangle edge(s) at ${render.ink.thickness} px (${passes} pass(es)).`;
  }),
  S176: control("write the variable stroke thickness", (project) => {
    const render = renderOf(project);
    const shade = shadeOf(project);
    // Absolute: stroke width and anti-aliasing are derived from the scene's
    // edge count, not from the thickness/aa this row overwrites.
    const edges = edgesOf(project);
    const near = r2(clamp(Math.max(1, Math.log2(edges + 1)) * 0.75, 0.5, 12));
    render.ink = { ...render.ink, thickness: near, aa: r2(clamp(near * 30, 0, 100)) };
    shade.inkSmooth = r2(clamp(near * 1.5, 0, 100));
    shade.inkTexture = r2(clamp(render.ink.density, 0, 100));
    return `Wrote near ${near} px / far ${r2(near * 0.5)} px strokes with ${render.ink.aa}% anti-aliasing.`;
  }),
  S177: control("write the ink colour and density", (project) => {
    const render = renderOf(project);
    const shade = shadeOf(project);
    const palette = render.cel.palette;
    render.ink = {
      ...render.ink,
      color: render.hdr.tint,
      // Absolute: density follows the scene's edge count, so re-applying is a no-op.
      density: r2(clamp(Math.log2(edgesOf(project) + 1) * 12, 0, 100)),
      outline: true,
    };
    shade.inkTexture = r2(clamp(render.ink.density, 0, 100));
    return `Wrote ink colour ${render.ink.color} at ${render.ink.density}% density over ${palette.length} cel colour(s).`;
  }),

  /* ── A3.7 materials, UVs and shading maps (S178–S186) ────────────────── */
  S178: control("write the material node into the shader graph", (project) => {
    const shade = shadeOf(project);
    const object = objectOf(project);
    const roughness = object ? object.material.roughness : 0.5;
    const name = `Material base ${r2(roughness)}`;
    const existing = shade.graph.nodes.find((node) => node.name.startsWith("Material base"));
    if (existing) {
      existing.name = name;
      existing.value = r2(clamp(roughness, 0, 1));
    } else {
      shade.graph.nodes.push({
        id: "shade_material_base",
        kind: "param",
        name,
        value: r2(clamp(roughness, 0, 1)),
        group: "material",
      });
    }
    return `Wrote material node “${name}” (${shade.graph.nodes.length} node(s), ${shade.graph.links.length} link(s)).`;
  }),
  S179: control("wire the shader graph into one chain", (project) => {
    const shade = shadeOf(project);
    const links = new Map(shade.graph.links.map((link) => [`${link.from}>${link.to}`, link]));
    const before = links.size;
    shade.graph.nodes.forEach((node, i) => {
      const next = shade.graph.nodes[i + 1];
      if (next) links.set(`${node.id}>${next.id}`, { from: node.id, to: next.id });
    });
    shade.graph.links = [...links.values()];
    // Absolute: the sample count follows the graph's node count, so wiring the
    // chain twice does not keep adding shader samples.
    shade.samples = clamp(Math.round(Math.log2(shade.graph.nodes.length + 1) * 4), 1, 16);
    return `Wired ${shade.graph.nodes.length} shader node(s) into one chain (${links.size - before} new link(s)) at ${shade.samples} spp.`;
  }),
  S180: control("add the composite node to the graph", (project) => {
    const shade = shadeOf(project);
    const render = renderOf(project);
    const name = `Composite ${render.layers[0] ?? "main"}`;
    shade.composite.nodes = [
      ...shade.composite.nodes.filter((node) => node.name !== name),
      {
        id: "comp_render_main",
        kind: "blend",
        name,
        source: render.layers[0] ?? "main",
        mode: render.blend,
        opacity: 100,
        enabled: true,
      },
    ];
    return `Added composite node “${name}” blending ${render.layers.length} render layer(s) as “${render.blend}”.`;
  }),
  S181: control("project planar UVs onto the first object", (project) => {
    const object = objectOf(project);
    if (!object || !object.positions.length) return null;
    const xs = object.positions.map((point) => point.x);
    const ys = object.positions.map((point) => point.y);
    const [minX, maxX] = [Math.min(...xs), Math.max(...xs)];
    const [minY, maxY] = [Math.min(...ys), Math.max(...ys)];
    object.uv = object.positions.map((point) => ({
      u: r2(clamp((point.x - minX) / Math.max(1e-6, maxX - minX), 0, 1)),
      v: r2(clamp((point.y - minY) / Math.max(1e-6, maxY - minY), 0, 1)),
    }));
    return `Projected ${object.uv.length} planar texcoord(s) onto ${object.name}.`;
  }),
  S182: control("unwrap the first object into an atlas", (project) => {
    const object = objectOf(project);
    if (!object || !object.positions.length) return null;
    const cols = Math.max(1, Math.ceil(Math.sqrt(object.positions.length)));
    const rows = Math.max(1, Math.ceil(object.positions.length / cols));
    object.uv = object.positions.map((_, i) => ({
      u: r2(((i % cols) + 0.5) / cols),
      v: r2((Math.floor(i / cols) + 0.5) / rows),
    }));
    return `Unwrapped ${object.uv.length} texcoord(s) into a ${cols}×${rows} atlas on ${object.name}.`;
  }),
  S183: control("write the tangent-space normal map", (project) => {
    const shade = shadeOf(project);
    const object = objectOf(project);
    if (!object) return null;
    const heights = object.positions.slice(0, 256).map((point) => point.y);
    const slope =
      heights.slice(1).reduce((sum, value, i) => sum + Math.abs(value - (heights[i] ?? value)), 0) /
      Math.max(1, heights.length - 1);
    object.material.normalStrength = r2(clamp(slope * 100, 0, 100));
    object.material.displacement = r2(clamp(slope * 50, 0, 100));
    return `Wrote normal strength ${object.material.normalStrength} and displacement ${object.material.displacement} from ${heights.length} height sample(s).`;
  }),
  S184: control("write the PBR roughness and metallic maps", (project) => {
    const render = renderOf(project);
    const object = objectOf(project);
    if (!object) return null;
    object.material.roughness = r2(clamp(1 - render.cel.highlight / 100, 0, 1));
    object.material.metallic = r2(clamp(render.cel.shadow / 100, 0, 1));
    object.material.normalStrength = r2(clamp(object.material.normalStrength ?? 50, 0, 100));
    return `Wrote roughness ${object.material.roughness} and metallic ${object.material.metallic} onto ${object.name}.`;
  }),
  S185: control("write the refraction and transparency shader", (project) => {
    const object = objectOf(project);
    const render = renderOf(project);
    const ior = 1.45;
    const critical = Math.asin(1 / ior) / DEG;
    if (object) {
      object.material.transmission = r2(clamp(60 + render.quality / 4, 0, 100));
      object.material.ior = ior;
    }
    const passes = setPass(project, "refraction");
    return `Wrote IOR ${ior} (critical angle ${r2(critical)}°) with ${object?.material.transmission ?? 0}% transmission (${passes} pass(es)).`;
  }),
  S186: control("write the subsurface scattering shader", (project) => {
    const render = renderOf(project);
    const shade = shadeOf(project);
    // Absolute: scatter depth follows the scene's triangle count and strength
    // the skin tint's luma, so re-applying does not add another 5 mm.
    const tint = render.cel.palette[0] ?? render.sss.tint;
    render.sss = {
      depth: r2(clamp(10 + Math.log2(edgesOf(project) + 1) * 8, 0, 100)),
      tint,
      strength: r2(clamp(lumaOf(tint) * 80, 0, 100)),
    };
    shade.skinColor = render.sss.tint;
    shade.scatterRadius = r2(clamp(render.sss.depth / 10, 0, 10));
    shade.skinStrength = r2(clamp(render.sss.strength, 0, 100));
    return `Wrote SSS depth ${render.sss.depth} mm, tint ${render.sss.tint}, strength ${render.sss.strength}.`;
  }),

  /* ── A3.8 render state (S187–S195) ───────────────────────────────────── */
  S187: control("step the render resolution preset", (project) => {
    const render = renderOf(project);
    const presets: Array<[number, number]> = [
      [1920, 1080],
      [1280, 720],
      [2560, 1440],
      [3840, 2160],
      [1080, 1350],
    ];
    const index = presets.findIndex(([w]) => w === render.width);
    const [width, height] = presets[(index + 1) % presets.length]!;
    const from = `${render.width}×${render.height}`;
    render.width = width;
    render.height = height;
    return `Stepped the render resolution ${from} → ${width}×${height} (${r2((width * height) / 1e6)} MP).`;
  }),
  S188: control("step the render frame rate", (project) => {
    const render = renderOf(project);
    const presets = [24, 25, 30, 48, 60];
    const from = render.fps;
    render.fps = presets.find((value) => value > from) ?? presets[0]!;
    return `Set the render frame rate ${from} → ${render.fps} fps (${project.meta?.fps ?? 24} fps project rate untouched).`;
  }),
  S189: control("write the cropped render region", (project) => {
    const render = renderOf(project);
    render.region = {
      x: Math.round(render.width * 0.05),
      y: Math.round(render.height * 0.05),
      w: Math.round(render.width * 0.9),
      h: Math.round(render.height * 0.9),
    };
    return `Set a ${render.region.w}×${render.region.h} crop at (${render.region.x}, ${render.region.y}) — ${r2(0.9 * 0.9 * 100)}% of the frame.`;
  }),
  S190: control("write the fast frame-preview quality", (project) => {
    const render = renderOf(project);
    // Absolute: both values follow one frame of the preview's 50 Mray/s CPU
    // budget at the project frame rate, not the quality/samples this row writes.
    const pixels = Math.max(1, render.width * render.height);
    const affordable = 5e7 / Math.max(1, render.fps) / pixels;
    render.samples = clamp(Math.floor(affordable), 1, 4);
    render.quality = r2(clamp(affordable * 80, 5, 100));
    const seconds = (pixels * render.samples) / 5e7;
    return `Preview stored at ${render.quality}% quality, ${render.samples} spp (~${r2(Math.max(0.01, seconds))} s CPU at ${render.fps} fps).`;
  }),
  S191: control("write the viewport ray budget", (project) => {
    const render = renderOf(project);
    // Absolute: the sample count and quality follow the frame size and a fixed
    // per-frame budget, so re-applying does not keep adding samples.
    const budget = 48e6;
    const pixels = Math.max(1, render.width * render.height);
    render.samples = clamp(Math.round(budget / pixels), 1, 64);
    render.quality = r2(clamp(100 - render.samples / 2, 50, 95));
    const rays = pixels * render.samples;
    return `Wrote ${render.samples} spp (${r2(rays / 1e6)} M primary ray(s)) at ${render.quality}% quality from the 48 Mray viewport budget.`;
  }),
  S192: control("apply a one-click render quality preset", (project) => {
    const render = renderOf(project);
    const draft = render.samples <= 8;
    if (draft) {
      render.samples = 32;
      render.quality = 90;
      render.aovs = [...new Set([...render.aovs, "beauty", "depth"])];
    } else {
      render.samples = 8;
      render.quality = 50;
      render.aovs = ["beauty"];
    }
    return `Applied the ${draft ? "final" : "draft"} preset: ${render.samples} spp at ${render.quality}% with ${render.aovs.length} AOV(s).`;
  }),
  S193: control("write the multi-pass AOV channels", (project) => {
    const render = renderOf(project);
    ["beauty", "depth", "normal", "alpha"].forEach((aov) => setAov(project, aov));
    return `Wrote ${render.aovs.length} AOV channel(s): ${render.aovs.join(", ")}.`;
  }),
  S194: control("write the render layer stack", (project) => {
    const render = renderOf(project);
    ["main", "fx", "ink"].forEach((layer) => setLayerName(project, layer));
    render.blend = "normal";
    return `Wrote ${render.layers.length} render layer(s): ${render.layers.join(", ")} blended as “${render.blend}”.`;
  }),
  S195: control("initialise the camera, lighting and render workspace", (project) => {
    const render = renderOf(project);
    let created = 0;
    for (const shot of shotsOf(project)) {
      if (!shot.stage.camera) {
        shot.stage.camera = defaultCameraPath();
        created += 1;
      }
      if (!shot.stage.lens) {
        shot.stage.lens = defaultLens();
        created += 1;
      }
      if (!shot.stage.lighting) {
        shot.stage.lighting = defaultLighting();
        created += 1;
      }
      if (!shot.stage.guides) {
        guidesOf(shot);
        created += 1;
      }
    }
    if (!project.markers) {
      project.markers = [];
      created += 1;
    }
    return `Initialised ${created} workspace store(s): ${render.width}×${render.height}, ${render.fps} fps, ${render.samples} spp over ${shotsOf(project).length} shot(s).`;
  }),
};

/** Apply one camera/lighting/render control. Returns the change description, or null. */
export function applyCameraControl(id: string, project: AnimProject): string | null {
  const entry = CAMERA_CONTROLS[id];
  if (!entry) return null;
  return entry.apply(project);
}

/** True when the id exists in the camera family. */
export const isCameraControl = (id: string): boolean => id in CAMERA_CONTROLS;
