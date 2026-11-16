/**
 * S851–S875 — advanced rendering and lighting workspace.
 *
 * A real CPU renderer preview (multi-light shadows, AO, GI, probes, SSR,
 * exposure/tonemap, adaptive sampling, TAA, denoise) with the stage's controls:
 * light rig editing, material channels, environment, render quality and the
 * material preset library. Every change renders the open project's own scene
 * and is written back through `writeProject`, so it survives reopen.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, Gauge, Play, Plus, Trash2, Wand2 } from "lucide-react";
import type { AnimProject } from "@/lib/animation-studio/types";
import { model3dScene } from "@/lib/animation-studio/model3d";
import { PROJECT_UPDATED_EVENT, readProject, writeProject } from "@/lib/vz-batch4/context";
import {
  lightOf,
  newSceneLight,
  type LightSettings,
  type SceneLight,
} from "@/lib/vz-light/settings";
import {
  captureProbes,
  denoiseImage,
  renderLit,
  renderTemporal,
  resetTemporal,
} from "@/lib/vz-light/render3";
import { runShade3 } from "@/lib/vz-light/stage3";

const Slider = ({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  suffix = "",
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  suffix?: string;
}) => (
  <label className="block text-[11px] text-white/60">
    <span className="flex justify-between">
      <span>{label}</span>
      <span className="font-mono text-white/80">
        {Math.round(value * 100) / 100}
        {suffix}
      </span>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      className="mt-1 w-full accent-amber-400"
    />
  </label>
);

const Toggle = ({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) => (
  <label className="flex items-center justify-between rounded border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-white/70">
    {label}
    <input
      type="checkbox"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      className="accent-amber-400"
    />
  </label>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="rounded-xl border border-white/10 bg-black/30 p-3">
    <p className="mb-2 text-[10px] uppercase tracking-[0.18em] text-white/40">{title}</p>
    <div className="space-y-2">{children}</div>
  </div>
);

export function VzLightStudio({
  project,
  onStatus,
}: {
  project: AnimProject | null;
  onStatus?: (message: string) => void;
}) {
  const projectId = project?.meta.id ?? null;
  const [projectState, setProjectState] = useState<AnimProject | null>(project);
  const [lightIndex, setLightIndex] = useState(0);
  const [objectIndex, setObjectIndex] = useState(0);
  const [presetName, setPresetName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [preview, setPreview] = useState<{
    ms: number;
    tris: number;
    lights: number;
    shadowRays: number;
    giRays: number;
    ssrHits: number;
    spp: number;
    luma: number;
    frames: number;
  } | null>(null);

  const load = useCallback(() => {
    if (!projectId) {
      setProjectState(null);
      return;
    }
    setProjectState(readProject(projectId));
  }, [projectId]);

  useEffect(() => {
    setProjectState(project);
  }, [project]);

  useEffect(() => {
    if (!projectId) return;
    const onUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string }>).detail;
      if (!detail?.id || detail.id === projectId) load();
    };
    window.addEventListener(PROJECT_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(PROJECT_UPDATED_EVENT, onUpdate);
  }, [load, projectId]);

  const settings = useMemo<LightSettings | null>(
    () =>
      projectState
        ? lightOf(projectState as unknown as { light?: Partial<LightSettings> | undefined })
        : null,
    [projectState],
  );
  const sceneObjects = useMemo(
    () =>
      projectState
        ? model3dScene(projectState as unknown as { models3d?: ReturnType<typeof model3dScene> })
            .objects
        : [],
    [projectState],
  );
  const light = settings?.lights[lightIndex] ?? settings?.lights[0] ?? null;
  const object = sceneObjects[objectIndex] ?? sceneObjects[0] ?? null;

  const draw = useCallback(
    (options: { taa?: boolean; denoise?: boolean } = {}) => {
      if (!projectState || !settings || !canvasRef.current) return;
      const canvas = canvasRef.current;
      const started = performance.now();
      const temporal =
        options.taa && settings.taa.enabled
          ? renderTemporal(projectState, settings, `studio:${projectState.meta.id}`)
          : null;
      const result = temporal
        ? { img: temporal.img, stats: temporal.stats, tris: 0 }
        : renderLit(projectState, settings, { samples: settings.sampling.samples });
      const img =
        options.denoise && settings.denoise.enabled
          ? denoiseImage(result.img, settings.denoise.radius, settings.denoise.strength)
          : result.img;
      canvas.width = img.w;
      canvas.height = img.h;
      const context = canvas.getContext("2d");
      if (!context) return;
      const data = context.createImageData(img.w, img.h);
      for (let i = 0; i < img.data.length; i += 4) {
        data.data[i] = Math.round((img.data[i] ?? 0) * 255);
        data.data[i + 1] = Math.round((img.data[i + 1] ?? 0) * 255);
        data.data[i + 2] = Math.round((img.data[i + 2] ?? 0) * 255);
        data.data[i + 3] = 255;
      }
      context.putImageData(data, 0, 0);
      let luma = 0;
      for (let i = 0; i < img.data.length; i += 4) {
        luma +=
          0.2126 * (img.data[i] ?? 0) +
          0.7152 * (img.data[i + 1] ?? 0) +
          0.0722 * (img.data[i + 2] ?? 0);
      }
      setPreview({
        ms: performance.now() - started,
        tris: result.tris || result.stats.tiles,
        lights: result.stats.lights,
        shadowRays: result.stats.shadowRays,
        giRays: result.stats.giRays,
        ssrHits: result.stats.ssrHits,
        spp: result.stats.spp,
        luma: luma / Math.max(1, img.data.length / 4),
        frames: temporal?.frames ?? 0,
      });
    },
    [projectState, settings],
  );

  useEffect(() => {
    const timer = setTimeout(() => draw(), 120);
    return () => clearTimeout(timer);
  }, [draw]);

  const commit = useCallback(
    (mutate: (target: LightSettings, project: AnimProject) => void) => {
      if (!projectState) return;
      const fresh = readProject(projectState.meta.id) ?? projectState;
      const copy = JSON.parse(JSON.stringify(fresh)) as AnimProject;
      const own = lightOf(copy as unknown as { light?: Partial<LightSettings> | undefined });
      mutate(own, copy);
      writeProject(copy);
      setProjectState(readProject(copy.meta.id) ?? copy);
    },
    [projectState],
  );

  const runTool = useCallback(() => {
    if (!projectState) return;
    setBusy(true);
    try {
      const working = JSON.parse(JSON.stringify(projectState)) as AnimProject;
      const ids = [
        "S851",
        "S852",
        "S854",
        "S855",
        "S856",
        "S857",
        "S861",
        "S862",
        "S863",
        "S864",
        "S865",
        "S866",
        "S867",
        "S868",
        "S869",
        "S870",
        "S871",
        "S872",
        "S873",
        "S874",
        "S875",
        "S858",
        "S859",
        "S860",
        "S853",
      ];
      const lines = ids
        .map((id) => {
          const result = runShade3(id, working);
          return result ? `${id} ${result.summary}` : null;
        })
        .filter(Boolean) as string[];
      setMessage(lines.slice(0, 3).join(" · "));
      onStatus?.("Lighting check complete");
    } finally {
      setBusy(false);
    }
  }, [onStatus, projectState]);

  if (!projectState || !settings) {
    return (
      <div className="rounded-xl border border-white/10 bg-black/40 p-4 text-sm text-white/60">
        Open a project with a 3D scene to light it.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/5 p-2 text-[11px] text-white/70">
        <span className="font-mono text-amber-200">S851–S875</span>
        <span>Advanced rendering &amp; lighting</span>
        <span className="ml-auto rounded bg-black/40 px-2 py-0.5 font-mono text-white/50">
          CPU renderer · no GPU backend
        </span>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="space-y-2">
          <div className="relative overflow-hidden rounded-xl border border-white/10 bg-black">
            <canvas ref={canvasRef} className="block h-auto w-full" />
            {!sceneObjects.length && (
              <p className="absolute inset-0 flex items-center justify-center text-xs text-white/50">
                No geometry: add an object in the Modelling workspace.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => draw({ taa: true, denoise: true })}
              className="inline-flex items-center gap-1 rounded bg-amber-400/20 px-2 py-1 text-amber-100 hover:bg-amber-400/30"
            >
              <Play className="h-3 w-3" /> Render frame
            </button>
            <button
              type="button"
              onClick={() => {
                if (!projectState) return;
                const capture = captureProbes(projectState, settings);
                commit((own) => {
                  own.probes = {
                    ...own.probes,
                    enabled: true,
                    capturedAt: Date.now(),
                    colors: capture.colors,
                  };
                });
                setMessage(
                  `Captured ${capture.colors.length} probe directions in ${capture.ms.toFixed(1)} ms.`,
                );
              }}
              className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-white/80 hover:bg-white/20"
            >
              <Camera className="h-3 w-3" /> Capture probes
            </button>
            <button
              type="button"
              onClick={() => {
                resetTemporal();
                draw({ taa: true });
                setMessage("Temporal history reset; first frame rendered.");
              }}
              className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-white/80 hover:bg-white/20"
            >
              <Gauge className="h-3 w-3" /> Reset TAA
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={runTool}
              className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-white/80 hover:bg-white/20"
            >
              <Wand2 className="h-3 w-3" /> Run lighting checks
            </button>
          </div>
          {preview && (
            <p className="rounded border border-white/10 bg-black/30 px-2 py-1 font-mono text-[10px] text-white/50">
              {preview.ms.toFixed(1)} ms · {preview.tris} tris · {preview.lights} lights ·{" "}
              {preview.spp} spp · shadow rays {preview.shadowRays} · GI rays {preview.giRays} · SSR
              hits {preview.ssrHits} · luma {preview.luma.toFixed(3)}
              {preview.frames ? ` · TAA frame ${preview.frames}` : ""}
            </p>
          )}
          {message && (
            <p className="rounded border border-emerald-400/20 bg-emerald-400/10 px-2 py-1 text-[11px] text-emerald-100">
              <Check className="mr-1 inline h-3 w-3" />
              {message}
            </p>
          )}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <Section title="Light rig">
            <div className="flex gap-1">
              <select
                value={lightIndex}
                onChange={(event) => setLightIndex(Number(event.target.value))}
                className="min-w-0 flex-1 rounded border border-white/10 bg-black/50 px-1 py-1 text-[11px]"
              >
                {settings.lights.map((entry, index) => (
                  <option key={entry.id} value={index}>
                    {entry.name} ({entry.kind})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  commit((own) => {
                    own.lights.push(newSceneLight("point", `Light ${own.lights.length + 1}`));
                  })
                }
                className="rounded bg-white/10 px-1.5"
                title="Add point light"
              >
                <Plus className="h-3 w-3" />
              </button>
              <button
                type="button"
                disabled={!light || settings.lights.length <= 1}
                onClick={() =>
                  commit((own) => {
                    own.lights = own.lights.filter((_, index) => index !== lightIndex);
                  })
                }
                className="rounded bg-white/10 px-1.5 disabled:opacity-40"
                title="Remove light"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
            {light && (
              <>
                <div className="flex gap-1">
                  {(["sun", "point", "area"] as const).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() =>
                        commit((own) => {
                          const entry = own.lights[lightIndex] ?? own.lights[0];
                          if (entry) entry.kind = kind;
                        })
                      }
                      className={`flex-1 rounded px-1 py-0.5 text-[10px] ${
                        light.kind === kind ? "bg-amber-400/30 text-amber-100" : "bg-white/5"
                      }`}
                    >
                      {kind}
                    </button>
                  ))}
                </div>
                <Slider
                  label="Intensity"
                  value={light.intensity}
                  min={0}
                  max={100}
                  suffix="%"
                  onChange={(value) =>
                    commit((own) => {
                      const entry = own.lights[lightIndex];
                      if (entry) entry.intensity = value;
                    })
                  }
                />
                <Slider
                  label="Temperature"
                  value={light.temperature}
                  min={1700}
                  max={12000}
                  step={100}
                  suffix=" K"
                  onChange={(value) =>
                    commit((own) => {
                      const entry = own.lights[lightIndex];
                      if (entry) entry.temperature = value;
                    })
                  }
                />
                <Slider
                  label="Falloff"
                  value={light.falloff}
                  min={0}
                  max={100}
                  suffix="%"
                  onChange={(value) =>
                    commit((own) => {
                      const entry = own.lights[lightIndex];
                      if (entry) entry.falloff = value;
                    })
                  }
                />
                {light.kind === "area" && (
                  <>
                    <Slider
                      label="Area width"
                      value={light.sizeX}
                      min={0.1}
                      max={10}
                      step={0.1}
                      onChange={(value) =>
                        commit((own) => {
                          const entry = own.lights[lightIndex];
                          if (entry) entry.sizeX = value;
                        })
                      }
                    />
                    <Slider
                      label="Area height"
                      value={light.sizeY}
                      min={0.1}
                      max={10}
                      step={0.1}
                      onChange={(value) =>
                        commit((own) => {
                          const entry = own.lights[lightIndex];
                          if (entry) entry.sizeY = value;
                        })
                      }
                    />
                  </>
                )}
                <p className="text-[10px] text-white/40">Link to objects (empty = all):</p>
                <div className="flex flex-wrap gap-1">
                  {sceneObjects.map((entry) => {
                    const active = light.linked.includes(entry.name);
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() =>
                          commit((own) => {
                            const target = own.lights[lightIndex];
                            if (!target) return;
                            target.linked = active
                              ? target.linked.filter((name) => name !== entry.name)
                              : [...target.linked, entry.name];
                          })
                        }
                        className={`rounded px-1.5 py-0.5 text-[10px] ${
                          active ? "bg-amber-400/30 text-amber-100" : "bg-white/5 text-white/60"
                        }`}
                      >
                        {entry.name}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </Section>

          <Section title="Material">
            <div className="flex gap-1">
              <select
                value={objectIndex}
                onChange={(event) => setObjectIndex(Number(event.target.value))}
                className="min-w-0 flex-1 rounded border border-white/10 bg-black/50 px-1 py-1 text-[11px]"
              >
                {sceneObjects.map((entry, index) => (
                  <option key={entry.id} value={index}>
                    {entry.name}
                  </option>
                ))}
              </select>
              <input
                type="color"
                value={object?.material.color ?? "#c8c8d0"}
                onChange={(event) =>
                  commit((own, target) => {
                    const entry = target.models3d?.objects[objectIndex];
                    if (entry) entry.material.color = event.target.value;
                    own.surface.roughness = entry?.material.roughness ?? own.surface.roughness;
                  })
                }
                className="h-6 w-8 rounded border border-white/10 bg-transparent"
              />
            </div>
            {object && (
              <>
                <Slider
                  label="Roughness"
                  value={Math.round(object.material.roughness * 100)}
                  min={0}
                  max={100}
                  suffix="%"
                  onChange={(value) =>
                    commit((_own, target) => {
                      const entry = target.models3d?.objects[objectIndex];
                      if (entry) entry.material.roughness = value / 100;
                    })
                  }
                />
                <Slider
                  label="Metallic"
                  value={Math.round(object.material.metallic * 100)}
                  min={0}
                  max={100}
                  suffix="%"
                  onChange={(value) =>
                    commit((_own, target) => {
                      const entry = target.models3d?.objects[objectIndex];
                      if (entry) entry.material.metallic = value / 100;
                    })
                  }
                />
                <Slider
                  label="Transmission"
                  value={Math.round(object.material.transmission ?? 0)}
                  min={0}
                  max={100}
                  suffix="%"
                  onChange={(value) =>
                    commit((_own, target) => {
                      const entry = target.models3d?.objects[objectIndex];
                      if (entry) entry.material.transmission = value;
                    })
                  }
                />
                <Slider
                  label="IOR"
                  value={object.material.ior ?? 15}
                  min={10}
                  max={25}
                  onChange={(value) =>
                    commit((_own, target) => {
                      const entry = target.models3d?.objects[objectIndex];
                      if (entry) entry.material.ior = value;
                    })
                  }
                />
                <Slider
                  label="Normal strength"
                  value={settings.surface.normalStrength}
                  min={0}
                  max={200}
                  suffix="%"
                  onChange={(value) =>
                    commit((own) => {
                      own.surface.normalStrength = value;
                    })
                  }
                />
                <Slider
                  label="Displacement"
                  value={object.material.displacement ?? 0}
                  min={0}
                  max={4}
                  step={0.1}
                  onChange={(value) =>
                    commit((_own, target) => {
                      const entry = target.models3d?.objects[objectIndex];
                      if (entry) entry.material.displacement = value;
                    })
                  }
                />
                <div className="flex gap-1">
                  <input
                    value={presetName}
                    onChange={(event) => setPresetName(event.target.value)}
                    placeholder="Preset name"
                    className="min-w-0 flex-1 rounded border border-white/10 bg-black/50 px-1 py-1 text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      commit((own, target) => {
                        const entry = target.models3d?.objects[objectIndex];
                        if (!entry) return;
                        own.presets.push({
                          id: `preset_${Math.random().toString(36).slice(2, 8)}`,
                          name: presetName.trim() || `Preset ${own.presets.length + 1}`,
                          color: entry.material.color,
                          roughness: entry.material.roughness,
                          metallic: entry.material.metallic,
                          transmission: entry.material.transmission ?? 0,
                          ior: entry.material.ior ?? 15,
                          normalStrength: entry.material.normalStrength ?? 100,
                          displacement: entry.material.displacement ?? 0,
                        });
                        own.presets = own.presets.slice(-24);
                      })
                    }
                    className="rounded bg-white/10 px-1.5 text-[11px]"
                  >
                    Save
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {settings.presets.map((preset, index) => (
                    <span
                      key={preset.id}
                      className="inline-flex items-center gap-1 rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-white/70"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          commit((_own, target) => {
                            const entry = target.models3d?.objects[objectIndex];
                            if (!entry) return;
                            entry.material = {
                              ...entry.material,
                              color: preset.color,
                              roughness: preset.roughness,
                              metallic: preset.metallic,
                              transmission: preset.transmission,
                              ior: preset.ior,
                              normalStrength: preset.normalStrength,
                              displacement: preset.displacement,
                            };
                          })
                        }
                        className="hover:text-white"
                      >
                        {preset.name}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          commit((own) => {
                            own.presets = own.presets.filter((_, i) => i !== index);
                          })
                        }
                        className="text-white/40 hover:text-rose-300"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </>
            )}
          </Section>

          <Section title="Shadows, GI & AO">
            <Slider
              label="Shadow resolution"
              value={settings.shadow.resolution}
              min={128}
              max={2048}
              step={64}
              onChange={(value) =>
                commit((own) => {
                  own.shadow.resolution = value;
                })
              }
            />
            <Slider
              label="Shadow softness"
              value={settings.shadow.softness}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) =>
                commit((own) => {
                  own.shadow.softness = value;
                })
              }
            />
            <Slider
              label="Penumbra"
              value={settings.shadow.penumbra}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) =>
                commit((own) => {
                  own.shadow.penumbra = value;
                })
              }
            />
            <Toggle
              label="Global illumination"
              checked={settings.gi.enabled}
              onChange={(value) =>
                commit((own) => {
                  own.gi.enabled = value;
                })
              }
            />
            <Slider
              label="GI bounces"
              value={settings.gi.bounces}
              min={1}
              max={2}
              onChange={(value) =>
                commit((own) => {
                  own.gi.bounces = value;
                })
              }
            />
            <Slider
              label="GI intensity"
              value={settings.gi.intensity}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) =>
                commit((own) => {
                  own.gi.intensity = value;
                })
              }
            />
            <Toggle
              label="Ambient occlusion"
              checked={settings.ao.enabled}
              onChange={(value) =>
                commit((own) => {
                  own.ao.enabled = value;
                })
              }
            />
            <Slider
              label="AO samples"
              value={settings.ao.samples}
              min={2}
              max={24}
              onChange={(value) =>
                commit((own) => {
                  own.ao.samples = value;
                })
              }
            />
            <Slider
              label="AO strength"
              value={settings.ao.strength}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) =>
                commit((own) => {
                  own.ao.strength = value;
                })
              }
            />
          </Section>

          <Section title="Reflections & atmosphere">
            <Toggle
              label="Screen-space reflections"
              checked={settings.ssr.enabled}
              onChange={(value) =>
                commit((own) => {
                  own.ssr.enabled = value;
                })
              }
            />
            <Slider
              label="SSR steps"
              value={settings.ssr.steps}
              min={2}
              max={48}
              onChange={(value) =>
                commit((own) => {
                  own.ssr.steps = value;
                })
              }
            />
            <Slider
              label="SSR quality"
              value={settings.ssr.quality}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) =>
                commit((own) => {
                  own.ssr.quality = value;
                })
              }
            />
            <Toggle
              label="Probe reflections"
              checked={settings.probes.enabled}
              onChange={(value) =>
                commit((own) => {
                  own.probes.enabled = value;
                })
              }
            />
            <Toggle
              label="Volumetric beams"
              checked={settings.beams.enabled}
              onChange={(value) =>
                commit((own) => {
                  own.beams.enabled = value;
                })
              }
            />
            <Slider
              label="Beam density"
              value={settings.beams.density}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) =>
                commit((own) => {
                  own.beams.density = value;
                })
              }
            />
            <Slider
              label="Environment intensity"
              value={settings.environment.intensity}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) =>
                commit((own) => {
                  own.environment.intensity = value;
                })
              }
            />
            <label className="flex items-center justify-between text-[11px] text-white/60">
              Background
              <input
                type="color"
                value={settings.environment.background}
                onChange={(event) =>
                  commit((own) => {
                    own.environment.background = event.target.value;
                  })
                }
                className="h-6 w-10 rounded border border-white/10 bg-transparent"
              />
            </label>
          </Section>

          <Section title="Exposure & colour">
            <Slider
              label="Exposure"
              value={settings.exposure.ev}
              min={-6}
              max={6}
              step={0.1}
              suffix=" EV"
              onChange={(value) =>
                commit((own) => {
                  own.exposure.ev = value;
                })
              }
            />
            <Slider
              label="ISO"
              value={settings.exposure.iso}
              min={25}
              max={6400}
              step={25}
              onChange={(value) =>
                commit((own) => {
                  own.exposure.iso = value;
                })
              }
            />
            <label className="block text-[11px] text-white/60">
              View transform
              <select
                value={settings.color.view}
                onChange={(event) =>
                  commit((own) => {
                    own.color.view = event.target.value as LightSettings["color"]["view"];
                  })
                }
                className="mt-1 w-full rounded border border-white/10 bg-black/50 px-1 py-1 text-[11px]"
              >
                {(["standard", "filmic", "aces", "log"] as const).map((view) => (
                  <option key={view} value={view}>
                    {view}
                  </option>
                ))}
              </select>
            </label>
            <Slider
              label="Contrast"
              value={settings.color.contrast}
              min={0}
              max={100}
              onChange={(value) =>
                commit((own) => {
                  own.color.contrast = value;
                })
              }
            />
            <Slider
              label="Saturation"
              value={settings.color.saturation}
              min={0}
              max={100}
              onChange={(value) =>
                commit((own) => {
                  own.color.saturation = value;
                })
              }
            />
          </Section>

          <Section title="Sampling & denoise">
            <Slider
              label="Samples"
              value={settings.sampling.samples}
              min={1}
              max={8}
              onChange={(value) =>
                commit((own) => {
                  own.sampling.samples = value;
                })
              }
            />
            <Toggle
              label="Adaptive sampling"
              checked={settings.sampling.adaptive}
              onChange={(value) =>
                commit((own) => {
                  own.sampling.adaptive = value;
                })
              }
            />
            <Mount
              label="Temporal AA"
              checked={settings.taa.enabled}
              onChange={(value) =>
                commit((own) => {
                  own.taa.enabled = value;
                })
              }
            />
            <Slider
              label="TAA history"
              value={settings.taa.blend}
              min={5}
              max={95}
              suffix="%"
              onChange={(value) =>
                commit((own) => {
                  own.taa.blend = value;
                })
              }
            />
            <Toggle
              label="Denoise"
              checked={settings.denoise.enabled}
              onChange={(value) =>
                commit((own) => {
                  own.denoise.enabled = value;
                })
              }
            />
            <Slider
              label="Denoise strength"
              value={settings.denoise.strength}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) =>
                commit((own) => {
                  own.denoise.strength = value;
                })
              }
            />
            <Slider
              label="Render resolution"
              value={settings.resolution}
              min={64}
              max={192}
              step={8}
              suffix=" px"
              onChange={(value) =>
                commit((own) => {
                  own.resolution = value;
                })
              }
            />
          </Section>
        </div>
      </div>
    </div>
  );
}

/** Alias so the TAA toggle keeps the same shape as the others. */
function Mount({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return <Toggle label={label} checked={checked} onChange={onChange} />;
}

export type { SceneLight };
