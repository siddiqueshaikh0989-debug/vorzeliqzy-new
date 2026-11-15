/**
 * S826–S850 — viewport shading settings stored on the project.
 *
 * The whole stage lives inside `AnimProject.shade`, so every control in the
 * shading workspace is saved and restored with the project (no session-only
 * state). Defaults follow the render state's lens/HDR/ink values.
 */
export type ShadeNodeKind =
  "constant" | "param" | "mix" | "fresnel" | "ramp" | "toon" | "group" | "output";
export type CompositeNodeKind = "render" | "aov" | "mask" | "blend" | "grade" | "output";

export interface ShadeNode {
  id: string;
  kind: ShadeNodeKind;
  name: string;
  /** 0..1 parameter used by param/constant/mix/toon nodes. */
  value: number;
  group?: string;
}

export interface ShadeLink {
  from: string;
  to: string;
}

export interface CompositeNode {
  id: string;
  kind: CompositeNodeKind;
  name: string;
  /** Layer name or AOV channel it reads. */
  source: string;
  /** Blend mode for blend nodes. */
  mode: string;
  opacity: number;
  enabled: boolean;
}

export interface ShadeSettings {
  version: number;
  /** Camera vertical FOV in degrees (kept consistent with the render lens). */
  fov: number;
  /** Viewport resolution lock: render this many pixels on the long edge. */
  resolution: number;
  /** Ray tracer samples/bounces for the preview and the ray-tracing tools. */
  samples: number;
  bounces: number;
  fogDensity: number;
  smokeDensity: number;
  hdrRotation: number;
  hdrBalance: number;
  /** Cel band count and highlight colour. */
  celBands: number;
  celHighlight: string;
  /** Ink line smoothing radius and texture overlay strength. */
  inkSmooth: number;
  inkTexture: number;
  /** Camera shutter angle in degrees (360 = full frame open). */
  shutter: number;
  /** Turntable spin in degrees/second used by the motion-blur integration. */
  spin: number;
  /** Lens distortion k1 and chromatic dispersion in pixels. */
  distortion: number;
  dispersion: number;
  /** Skin shading (subsurface) parameters. */
  skinColor: string;
  scatterRadius: number;
  skinStrength: number;
  graph: {
    nodes: ShadeNode[];
    links: ShadeLink[];
    compiledAt: number | null;
    compileError: string | null;
  };
  composite: { nodes: CompositeNode[] };
  /** Channels written by the exporter. */
  exportChannels: string[];
}

const uid = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 8)}`;

export function defaultShadeSettings(): ShadeSettings {
  const n = (
    id: string,
    kind: ShadeNodeKind,
    name: string,
    value: number,
    group?: string,
  ): ShadeNode => ({ id, kind, name, value, ...(group ? { group } : {}) });
  return {
    version: 2,
    fov: 39,
    resolution: 160,
    samples: 1,
    bounces: 0,
    fogDensity: 8,
    smokeDensity: 10,
    hdrRotation: 0,
    hdrBalance: 50,
    celBands: 3,
    celHighlight: "#ffe8c8",
    inkSmooth: 1,
    inkTexture: 0,
    shutter: 180,
    spin: 0,
    distortion: 0,
    dispersion: 0,
    skinColor: "#ffd9c8",
    scatterRadius: 30,
    skinStrength: 40,
    graph: {
      nodes: [
        n("node_base", "param", "Base colour", 0.6),
        n("node_rim", "fresnel", "Rim light", 0.35),
        n("node_mix", "mix", "Mix", 0.5),
        n("node_out", "output", "Surface output", 1),
      ],
      links: [
        { from: "node_base", to: "node_mix" },
        { from: "node_rim", to: "node_mix" },
        { from: "node_mix", to: "node_out" },
      ],
      compiledAt: null,
      compileError: null,
    },
    composite: {
      nodes: [
        {
          id: "comp_beauty",
          kind: "render",
          name: "Beauty",
          source: "beauty",
          mode: "normal",
          opacity: 1,
          enabled: true,
        },
        {
          id: "comp_ink",
          kind: "aov",
          name: "Ink",
          source: "ink",
          mode: "multiply",
          opacity: 1,
          enabled: true,
        },
        {
          id: "comp_mask",
          kind: "mask",
          name: "Layer mask",
          source: "object:mask",
          mode: "normal",
          opacity: 1,
          enabled: false,
        },
        {
          id: "comp_out",
          kind: "output",
          name: "Composite",
          source: "beauty",
          mode: "normal",
          opacity: 1,
          enabled: true,
        },
      ],
    },
    exportChannels: ["beauty", "depth", "normal", "ink"],
  };
}

/** Reads the project's shading settings, creating defaults on first use. */
export function shadeOf(project: { shade?: Partial<ShadeSettings> | undefined }): ShadeSettings {
  const base = defaultShadeSettings();
  const stored = project.shade;
  if (!stored) {
    project.shade = base;
    return base;
  }
  const merged: ShadeSettings = {
    ...base,
    ...stored,
    graph: { ...base.graph, ...(stored.graph ?? {}) },
    composite: { ...base.composite, ...(stored.composite ?? {}) },
    exportChannels: Array.isArray(stored.exportChannels)
      ? stored.exportChannels
      : base.exportChannels,
  } as ShadeSettings;
  project.shade = merged;
  return merged;
}

export function resetShadeSettings(project: {
  shade?: Partial<ShadeSettings> | undefined;
}): ShadeSettings {
  const fresh = defaultShadeSettings();
  project.shade = fresh;
  return fresh;
}

export function newShadeNode(
  kind: ShadeNodeKind,
  name: string,
  value = 0.5,
  group?: string,
): ShadeNode {
  return { id: uid("node"), kind, name, value, ...(group ? { group } : {}) };
}

export function newCompositeNode(
  kind: CompositeNodeKind,
  name: string,
  source: string,
  mode = "normal",
): CompositeNode {
  return { id: uid("comp"), kind, name, source, mode, opacity: 1, enabled: true };
}
