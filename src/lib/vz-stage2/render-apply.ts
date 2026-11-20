/**
 * S382–S444 — Apply + measurement for the stored render settings.
 *
 * Each entry writes the value its row names into `project.render` (absolute, so
 * a second Apply lands on the same numbers) and the preview is rendered twice —
 * with the stored state and with the row's value — so the run summary reports a
 * measured pixel delta instead of only "stored".
 *
 * The five channel/layer/pass rows (S388, S398, S408, S418, S428) live in
 * `RENDER_CHANNEL_SETTINGS`: they select which buffers the multi-pass export
 * writes, and `measureChannelExport` runs that export so the summary reports the
 * real PNG files instead of only a stored name.
 *
 * Honest scope: the measurement comes from the CPU viewport (raster/trace plus
 * the render-state post pass) and the PNG channels are 8-bit. There is no GPU
 * tracer and no EXR or deep-channel export in this build.
 */
import type { AnimProject, AnimRenderState } from "../animation-studio/types";
import { defaultRenderState } from "../animation-studio/types";
import { model3dScene } from "../animation-studio/model3d";
import { meanLuma } from "../vz-shade/render";
import { exportChannels } from "../vz-shade/multipass";
import { renderViewport } from "../vz-shade/viewport";

type Value = string | number | boolean;
type Getter = (state: AnimRenderState) => Value;
type Setter = (state: AnimRenderState, value: Value) => void;

type Setting = [
  label: string,
  read: Getter,
  write: Setter,
  value: Value,
  /** Optional neutral starting point, for switches that are already on. */
  baseline?: (state: AnimRenderState) => void,
];

const unique = (list: string[], value: string) => (list.includes(value) ? list : [...list, value]);

/** One entry per shaded render row: what it writes and the value it writes. */
export const RENDER_SETTINGS: Record<string, Setting> = {
  S382: [
    "Cel highlight offset",
    (r) => r.cel.highlight,
    (r, v) => {
      r.cel.highlight = Number(v);
    },
    60,
  ],
  S383: [
    "Ink line thickness",
    (r) => r.ink.thickness,
    (r, v) => {
      r.ink.thickness = Number(v);
    },
    3,
  ],
  S384: [
    "HDR environment intensity",
    (r) => r.hdr.intensity,
    (r, v) => {
      r.hdr.intensity = Number(v);
    },
    70,
  ],
  S385: [
    "Volumetric fog density",
    (r) => r.fog.density,
    (r, v) => {
      r.fog.density = Number(v);
    },
    30,
  ],
  S386: [
    "Shader node",
    (r) => r.shaders.join(", "),
    (r, v) => {
      r.shaders = unique(r.shaders, String(v));
    },
    "cel",
  ],
  S387: [
    "Subsurface strength",
    (r) => r.sss.strength,
    (r, v) => {
      r.sss.strength = Number(v);
    },
    50,
  ],
  S390: [
    "Lens aberration",
    (r) => r.lens.aberration,
    (r, v) => {
      r.lens.aberration = Number(v);
    },
    20,
  ],
  S392: [
    "Cel line opacity",
    (r) => r.ink.opacity,
    (r, v) => {
      r.ink.opacity = Number(v);
    },
    90,
  ],
  S393: [
    "Ink line colour",
    (r) => r.ink.color,
    (r, v) => {
      r.ink.color = String(v);
    },
    "#222233",
  ],
  S394: [
    "HDR sky rotation",
    (r) => r.hdr.rotation,
    (r, v) => {
      r.hdr.rotation = Number(v);
    },
    45,
  ],
  S395: [
    "Volumetric haze",
    (r) => r.fog.haze,
    (r, v) => {
      r.fog.haze = Number(v);
    },
    20,
  ],
  S396: [
    "Shader graph node",
    (r) => r.shaders.join(", "),
    (r, v) => {
      r.shaders = unique(r.shaders, String(v));
    },
    "fresnel",
  ],
  S397: [
    "Skin scattering depth",
    (r) => r.sss.depth,
    (r, v) => {
      r.sss.depth = Number(v);
    },
    40,
  ],
  S400: [
    "Depth of field focus",
    (r) => r.dof.focus,
    (r, v) => {
      r.dof.focus = Number(v);
    },
    60,
  ],
  S402: [
    "Cel highlight",
    (r) => r.cel.highlight,
    (r, v) => {
      r.cel.highlight = Number(v);
    },
    55,
  ],
  S403: [
    "Ink line weight",
    (r) => r.ink.thickness,
    (r, v) => {
      r.ink.thickness = Number(v);
    },
    4,
  ],
  S404: [
    "HDR environment map",
    (r) => r.hdr.tint,
    (r, v) => {
      r.hdr.tint = String(v);
    },
    "#ddeeff",
  ],
  S405: [
    "Light shaft density",
    (r) => r.fog.density,
    (r, v) => {
      r.fog.density = Number(v);
    },
    35,
  ],
  S406: [
    "Texture projection shader",
    (r) => r.shaders.join(", "),
    (r, v) => {
      r.shaders = unique(r.shaders, String(v));
    },
    "projection",
  ],
  S407: [
    "Scattering mesh strength",
    (r) => r.sss.strength,
    (r, v) => {
      r.sss.strength = Number(v);
    },
    45,
  ],
  S409: [
    "Viewport shading quality",
    (r) => r.quality,
    (r, v) => {
      r.quality = Number(v);
    },
    90,
  ],
  S410: [
    "Lens distortion",
    (r) => r.lens.aberration,
    (r, v) => {
      r.lens.aberration = Number(v);
    },
    15,
  ],
  S412: [
    "Cel shadow level",
    (r) => r.cel.shadow,
    (r, v) => {
      r.cel.shadow = Number(v);
    },
    60,
  ],
  S413: [
    "Ink thickness modulation",
    (r) => r.ink.thickness,
    (r, v) => {
      r.ink.thickness = Number(v);
    },
    3,
  ],
  S414: [
    "HDR rotation",
    (r) => r.hdr.rotation,
    (r, v) => {
      r.hdr.rotation = Number(v);
    },
    90,
  ],
  S416: [
    "Shader connection",
    (r) => r.shaders.join(", "),
    (r, v) => {
      r.shaders = unique(r.shaders, String(v));
    },
    "mix",
  ],
  S417: [
    "Skin subsurface tint",
    (r) => r.sss.tint,
    (r, v) => {
      r.sss.tint = String(v);
    },
    "#ffc9b0",
  ],
  S420: [
    "Bokeh amount",
    (r) => r.dof.bokeh,
    (r, v) => {
      r.dof.bokeh = Number(v);
    },
    60,
  ],
  S422: [
    "Highlight offset",
    (r) => r.cel.highlight,
    (r, v) => {
      r.cel.highlight = Number(v);
    },
    45,
  ],
  S423: [
    "Ink colour modulation",
    (r) => r.ink.color,
    (r, v) => {
      r.ink.color = String(v);
    },
    "#3b2b4a",
  ],
  S424: [
    "HDR intensity",
    (r) => r.hdr.intensity,
    (r, v) => {
      r.hdr.intensity = Number(v);
    },
    65,
  ],
  S425: [
    "Haze amount",
    (r) => r.fog.haze,
    (r, v) => {
      r.fog.haze = Number(v);
    },
    25,
  ],
  S427: [
    "Scattering depth",
    (r) => r.sss.depth,
    (r, v) => {
      r.sss.depth = Number(v);
    },
    35,
  ],
  S430: [
    "Focal length",
    (r) => r.lens.focal,
    (r, v) => {
      r.lens.focal = Number(v);
    },
    50,
  ],
  S432: [
    "Cel palette colour",
    (r) => r.cel.palette.join(", "),
    (r, v) => {
      r.cel.palette = unique(r.cel.palette, String(v));
    },
    "#88c0d0",
  ],
  S433: [
    "Ink anti-aliasing",
    (r) => r.ink.aa,
    (r, v) => {
      r.ink.aa = Number(v);
    },
    70,
  ],
  S434: [
    "HDR exposure",
    (r) => r.hdr.exposure,
    (r, v) => {
      r.hdr.exposure = Number(v);
    },
    0.5,
  ],
  S435: [
    "Cloud density",
    (r) => r.fog.clouds,
    (r, v) => {
      r.fog.clouds = Number(v);
    },
    30,
  ],
  S436: [
    "Shader parameter",
    (r) => r.shaders.join(", "),
    (r, v) => {
      r.shaders = unique(r.shaders, String(v));
    },
    "param",
  ],
  S437: [
    "Skin colour tint",
    (r) => r.sss.tint,
    (r, v) => {
      r.sss.tint = String(v);
    },
    "#ffe0d0",
  ],
  S440: [
    "Lens flare",
    (r) => r.lens.flare,
    (r, v) => {
      r.lens.flare = Number(v);
    },
    25,
  ],
  S442: [
    "Ink outline",
    (r) => (r.ink.outline ? "on" : "off"),
    (r) => {
      r.ink.outline = true;
    },
    "on",
    (r) => {
      r.ink.outline = false;
    },
  ],
  S443: [
    "Ink density",
    (r) => r.ink.density,
    (r, v) => {
      r.ink.density = Number(v);
    },
    60,
  ],
  S444: [
    "Sky lighting tint",
    (r) => r.hdr.tint,
    (r, v) => {
      r.hdr.tint = String(v);
    },
    "#bcd8ff",
  ],
};

/**
 * Channel/layer/pass selection rows. Each value names a buffer the multi-pass
 * exporter really writes (see `vz-shade/multipass.ts`), so selecting it changes
 * which files come out of the export.
 */
export const RENDER_CHANNEL_SETTINGS: Record<string, Setting> = {
  S388: [
    "AOV output",
    (r) => r.aovs.join(", "),
    (r, v) => {
      r.aovs = unique(r.aovs, String(v));
    },
    "depth",
  ],
  S398: [
    "Render layer",
    (r) => r.layers.join(", "),
    (r, v) => {
      r.layers = unique(r.layers, String(v));
    },
    "geometry",
  ],
  S408: [
    "Render pass",
    (r) => r.passes.join(", "),
    (r, v) => {
      r.passes = unique(r.passes, String(v));
    },
    "normal",
  ],
  S418: [
    "Composite layer",
    (r) => r.layers.join(", "),
    (r, v) => {
      r.layers = unique(r.layers, String(v));
    },
    "composite",
  ],
  S428: [
    "Render layer selection",
    (r) => r.layers.join(", "),
    (r, v) => {
      r.layers = unique(r.layers, String(v));
    },
    "ink",
  ],
};

export function applyChannelSetting(id: string, state: AnimRenderState): string | null {
  const setting = RENDER_CHANNEL_SETTINGS[id];
  if (!setting) return null;
  setting[2](state, setting[3]);
  return `${setting[0]} = ${String(setting[3])}`;
}

export const renderStateOf = (project: AnimProject): AnimRenderState =>
  (project.render ??= defaultRenderState());

/** Writes one row's value. Absolute: repeat applies land on the same settings. */
export function applyRenderSetting(id: string, state: AnimRenderState): string | null {
  const setting = RENDER_SETTINGS[id];
  if (!setting) return null;
  const [, , write, value] = setting;
  write(state, value);
  return `${setting[0]} = ${String(value)}`;
}

const replica = (project: AnimProject): AnimProject => {
  const source = project.render;
  const render: AnimRenderState | undefined = source
    ? {
        ...source,
        aovs: [...source.aovs],
        passes: [...source.passes],
        layers: [...source.layers],
        shaders: [...source.shaders],
        dof: { ...source.dof },
        lens: { ...source.lens },
        ink: { ...source.ink },
        cel: { ...source.cel, palette: [...source.cel.palette] },
        hdr: { ...source.hdr },
        fog: { ...source.fog },
        sss: { ...source.sss },
        fire: { ...source.fire },
      }
    : undefined;
  return {
    ...project,
    ...(render ? { render } : {}),
    ...(project.shade ? { shade: { ...project.shade } } : {}),
  };
};

export interface RenderMeasure {
  pixels: number;
  changed: number;
  lumaBefore: number;
  lumaAfter: number;
  terms: string[];
}

export interface ChannelMeasure {
  files: number;
  exported: string[];
  skipped: string[];
  bytes: number;
  width: number;
  height: number;
  /** The real PNG files, ready for a download link. */
  payload: Array<{ name: string; mime: string; body: string }>;
}

/**
 * Applies the row's channel selection to a replica and runs the multi-pass
 * export, so the row reports the files it really produced. Returns null when
 * the preview has no geometry to write channels for.
 */
export function measureChannelExport(project: AnimProject, id: string): ChannelMeasure | null {
  if (!RENDER_CHANNEL_SETTINGS[id]) return null;
  const clone = replica(project);
  applyChannelSetting(id, renderStateOf(clone));
  const out = exportChannels(clone);
  if (!out) return null;
  return {
    files: out.files.length,
    exported: out.exported,
    skipped: out.skipped,
    bytes: out.bytes,
    width: out.width,
    height: out.height,
    payload: out.files.map((file) => ({ name: file.name, mime: file.mime, body: file.body })),
  };
}

/**
 * Renders the project before and after the row's write and measures the delta.
 * Returns null when the project has no geometry to shade.
 */
export function measureRenderSetting(project: AnimProject, id: string): RenderMeasure | null {
  const setting = RENDER_SETTINGS[id];
  if (!setting) return null;
  if (!model3dScene(project as never).objects.length) return null;

  const beforeProject = replica(project);
  if (setting[4]) setting[4](renderStateOf(beforeProject));
  const before = renderViewport(beforeProject);

  const afterProject = replica(project);
  applyRenderSetting(id, renderStateOf(afterProject));
  const after = renderViewport(afterProject);

  let changed = 0;
  for (let i = 0; i < before.img.data.length; i += 4)
    if (
      Math.abs((before.img.data[i] ?? 0) - (after.img.data[i] ?? 0)) > 1e-4 ||
      Math.abs((before.img.data[i + 1] ?? 0) - (after.img.data[i + 1] ?? 0)) > 1e-4 ||
      Math.abs((before.img.data[i + 2] ?? 0) - (after.img.data[i + 2] ?? 0)) > 1e-4
    )
      changed += 1;

  return {
    pixels: before.width * before.height,
    changed,
    lumaBefore: meanLuma(before.img),
    lumaAfter: meanLuma(after.img),
    terms: after.post,
  };
}
