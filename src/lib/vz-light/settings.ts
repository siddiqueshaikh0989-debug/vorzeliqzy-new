/**
 * S851–S875 — advanced rendering and lighting settings on the project.
 *
 * Stored in `AnimProject.light`, so every control in the lighting workspace is
 * saved and restored with the project. Rendering itself is CPU only: this build
 * has no GPU, shadow-map or hardware-denoise backend, and the models here say so.
 */
export type LightKind = "sun" | "point" | "area";

export interface SceneLight {
  id: string;
  name: string;
  kind: LightKind;
  /** World position; suns use the direction from position to origin. */
  position: { x: number; y: number; z: number };
  /** 0..100 UI intensity. */
  intensity: number;
  /** Colour temperature in Kelvin (1700–12000). */
  temperature: number;
  /** Area light rectangle in world units (ignored by suns/points). */
  sizeX: number;
  sizeY: number;
  /** 0..100: 0 = constant, 100 = physical inverse-square. */
  falloff: number;
  /** Object names this light illuminates; empty = every object. */
  linked: string[];
  /** Object names this light never illuminates. */
  excluded: string[];
  enabled: boolean;
}

export interface MaterialPreset {
  id: string;
  name: string;
  color: string;
  roughness: number;
  metallic: number;
  transmission: number;
  ior: number;
  normalStrength: number;
  displacement: number;
}

export interface LightSettings {
  version: number;
  /** Viewport buffer long edge, 64..192. */
  resolution: number;
  gi: { enabled: boolean; bounces: number; intensity: number; radius: number };
  shadow: { resolution: number; softness: number; penumbra: number; bias: number };
  surface: {
    roughness: number;
    metallic: number;
    transmission: number;
    ior: number;
    normalStrength: number;
    displacement: number;
  };
  ao: { enabled: boolean; samples: number; radius: number; strength: number };
  ssr: { enabled: boolean; steps: number; thickness: number; quality: number };
  beams: { enabled: boolean; density: number; size: number };
  exposure: { ev: number; iso: number };
  color: {
    view: "standard" | "filmic" | "aces" | "log";
    gamma: number;
    contrast: number;
    saturation: number;
  };
  sampling: { samples: number; adaptive: boolean; threshold: number };
  taa: { enabled: boolean; blend: number; frames: number };
  denoise: { enabled: boolean; radius: number; strength: number };
  environment: { background: string; intensity: number; gradient: number };
  /** Captured reflection probe data: six direction averages from a real capture. */
  probes: { enabled: boolean; resolution: number; capturedAt: number | null; colors: number[][] };
  lights: SceneLight[];
  presets: MaterialPreset[];
}

const uid = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 8)}`;

/** Planckian-locus approximation (Tanner Helland), 1000–40000 K → linear-ish RGB. */
export function kelvinToRgb(kelvin: number): [number, number, number] {
  const temp = Math.max(1000, Math.min(40000, kelvin)) / 100;
  let r: number;
  let g: number;
  let b: number;
  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
    b = 255;
  }
  const clamp = (v: number) => Math.max(0, Math.min(255, v)) / 255;
  return [clamp(r), clamp(g), clamp(b)];
}

export function defaultLightSettings(): LightSettings {
  const light = (
    id: string,
    name: string,
    kind: LightKind,
    position: { x: number; y: number; z: number },
    intensity: number,
    temperature: number,
    sizeX: number,
    sizeY: number,
    falloff: number,
  ): SceneLight => ({
    id,
    name,
    kind,
    position,
    intensity,
    temperature,
    sizeX,
    sizeY,
    falloff,
    linked: [],
    excluded: [],
    enabled: true,
  });
  return {
    version: 1,
    resolution: 128,
    gi: { enabled: true, bounces: 1, intensity: 35, radius: 2 },
    shadow: { resolution: 512, softness: 20, penumbra: 40, bias: 2 },
    surface: {
      roughness: 45,
      metallic: 0,
      transmission: 0,
      ior: 15,
      normalStrength: 100,
      displacement: 0,
    },
    ao: { enabled: true, samples: 6, radius: 1.5, strength: 55 },
    ssr: { enabled: true, steps: 12, thickness: 6, quality: 60 },
    beams: { enabled: false, density: 30, size: 25 },
    exposure: { ev: 0, iso: 100 },
    color: { view: "filmic", gamma: 22, contrast: 50, saturation: 50 },
    sampling: { samples: 2, adaptive: true, threshold: 25 },
    taa: { enabled: false, blend: 40, frames: 0 },
    denoise: { enabled: false, radius: 1, strength: 50 },
    environment: { background: "#101018", intensity: 40, gradient: 50 },
    probes: { enabled: false, resolution: 12, capturedAt: null, colors: [] },
    lights: [
      light("light_key", "Key sun", "sun", { x: 4, y: 6, z: 5 }, 85, 5600, 1, 1, 4),
      light("light_fill", "Fill point", "point", { x: -3, y: 2, z: 3 }, 35, 7200, 1, 1, 60),
      light("light_rim", "Rim area", "area", { x: -2.5, y: 2.5, z: 3.5 }, 55, 4200, 3, 2, 40),
    ],
    presets: [
      {
        id: "preset_skin",
        name: "Soft skin",
        color: "#e8b08c",
        roughness: 55,
        metallic: 0,
        transmission: 0,
        ior: 15,
        normalStrength: 60,
        displacement: 0,
      },
      {
        id: "preset_metal",
        name: "Brushed metal",
        color: "#b9c0cc",
        roughness: 22,
        metallic: 95,
        transmission: 0,
        ior: 15,
        normalStrength: 40,
        displacement: 0,
      },
      {
        id: "preset_glass",
        name: "Clear glass",
        color: "#dfe9f2",
        roughness: 6,
        metallic: 0,
        transmission: 85,
        ior: 15,
        normalStrength: 20,
        displacement: 0,
      },
    ],
  };
}

export function newSceneLight(kind: LightKind, name: string): SceneLight {
  return {
    id: uid("light"),
    name,
    kind,
    position: { x: 2, y: 4, z: 3 },
    intensity: 60,
    temperature: 5600,
    sizeX: 2,
    sizeY: 2,
    falloff: kind === "area" ? 40 : 60,
    linked: [],
    excluded: [],
    enabled: true,
  };
}

export function newMaterialPreset(name: string): MaterialPreset {
  return {
    id: uid("preset"),
    name,
    color: "#c8c8d0",
    roughness: 50,
    metallic: 0,
    transmission: 0,
    ior: 15,
    normalStrength: 100,
    displacement: 0,
  };
}

/** Reads (and initialises) the project's lighting settings. */
export function lightOf(project: { light?: Partial<LightSettings> | undefined }): LightSettings {
  const base = defaultLightSettings();
  const stored = project.light;
  if (!stored) {
    project.light = base;
    return base;
  }
  const merged: LightSettings = {
    ...base,
    ...stored,
    gi: { ...base.gi, ...(stored.gi ?? {}) },
    shadow: { ...base.shadow, ...(stored.shadow ?? {}) },
    surface: { ...base.surface, ...(stored.surface ?? {}) },
    ao: { ...base.ao, ...(stored.ao ?? {}) },
    ssr: { ...base.ssr, ...(stored.ssr ?? {}) },
    beams: { ...base.beams, ...(stored.beams ?? {}) },
    exposure: { ...base.exposure, ...(stored.exposure ?? {}) },
    color: { ...base.color, ...(stored.color ?? {}) },
    sampling: { ...base.sampling, ...(stored.sampling ?? {}) },
    taa: { ...base.taa, ...(stored.taa ?? {}) },
    denoise: { ...base.denoise, ...(stored.denoise ?? {}) },
    environment: { ...base.environment, ...(stored.environment ?? {}) },
    probes: { ...base.probes, ...(stored.probes ?? {}) },
    lights: Array.isArray(stored.lights) && stored.lights.length ? stored.lights : base.lights,
    presets: Array.isArray(stored.presets) ? stored.presets : base.presets,
  } as LightSettings;
  project.light = merged;
  return merged;
}
