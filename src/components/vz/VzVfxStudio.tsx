/**
 * S876–S900 — VFX, simulation and post-processing workspace.
 *
 * Renders the open project's scene, runs the real solvers on the project's
 * timeline frame, and pipes the frame through the post chain (grade → bloom →
 * chromatic → vignette → grain → depth of field) with a particle overlay. All
 * controls write into `AnimProject.vfx` and are saved with the project.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, Play, Plus, RotateCcw, Trash2, Wand2 } from "lucide-react";
import type { AnimProject } from "@/lib/animation-studio/types";
import { PROJECT_UPDATED_EVENT, readProject, writeProject } from "@/lib/vz-batch4/context";
import { renderLit } from "@/lib/vz-light/render3";
import { lightOf } from "@/lib/vz-light/settings";
import {
  bloomImage,
  chromaticImage,
  depthOfField,
  gradeImage,
  grainImage,
  vignetteImage,
} from "@/lib/vz-vfx/post";
import {
  cacheSimulation,
  fractureMesh,
  renderFxOverlay,
  restoreCache,
  simulateParticles,
} from "@/lib/vz-vfx/sim";
import { newEmitter, vfxOf, type VfxSettings } from "@/lib/vz-vfx/settings";
import { physOf, type PhysSettings } from "@/lib/vz-phys/settings";
import { runSimId } from "@/lib/vz-sim/stage9";
import { runVfx4 } from "@/lib/vz-vfx/stage4";
import type { Img } from "@/lib/vz-batch3/imaging";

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
      className="mt-1 w-full accent-rose-400"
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
      className="accent-rose-400"
    />
  </label>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="rounded-xl border border-white/10 bg-black/30 p-3">
    <p className="mb-2 text-[10px] uppercase tracking-[0.18em] text-white/40">{title}</p>
    <div className="space-y-2">{children}</div>
  </div>
);

export function VzVfxStudio({
  project,
  onStatus,
}: {
  project: AnimProject | null;
  onStatus?: (message: string) => void;
}) {
  const projectId = project?.meta.id ?? null;
  const [projectState, setProjectState] = useState<AnimProject | null>(project);
  const [emitterIndex, setEmitterIndex] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState<{
    ms: number;
    particles: number;
    frame: number;
    luma: number;
  } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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

  const phys = useMemo<PhysSettings | null>(
    () =>
      projectState ? physOf(projectState as unknown as { physics?: Partial<PhysSettings> }) : null,
    [projectState],
  );

  const commitPhys = useCallback(
    (mutate: (target: PhysSettings) => void) => {
      if (!projectState) return;
      const fresh = readProject(projectState.meta.id) ?? projectState;
      const copy = JSON.parse(JSON.stringify(fresh)) as AnimProject;
      mutate(physOf(copy as unknown as { physics?: Partial<PhysSettings> }));
      writeProject(copy);
      setProjectState(readProject(copy.meta.id) ?? copy);
    },
    [projectState],
  );

  const settings = useMemo<VfxSettings | null>(
    () => (projectState ? vfxOf(projectState as unknown as { vfx?: Partial<VfxSettings> }) : null),
    [projectState],
  );

  const commit = useCallback(
    (mutate: (target: VfxSettings) => void) => {
      if (!projectState) return;
      const fresh = readProject(projectState.meta.id) ?? projectState;
      const copy = JSON.parse(JSON.stringify(fresh)) as AnimProject;
      const own = vfxOf(copy as unknown as { vfx?: Partial<VfxSettings> });
      mutate(own);
      writeProject(copy);
      setProjectState(readProject(copy.meta.id) ?? copy);
    },
    [projectState],
  );

  const draw = useCallback(() => {
    if (!projectState || !settings || !canvasRef.current) return;
    const started = performance.now();
    const base = renderLit(projectState, lightOf(projectState as never), {
      resolution: 128,
      samples: 1,
      ao: false,
      gi: false,
      shadows: true,
    });
    const sim = simulateParticles(projectState, settings, Math.max(4, settings.frame));
    const frame = sim.frames[Math.min(settings.frame, sim.frames.length) - 1];
    const overlay = frame ? renderFxOverlay(base.img.w, base.img.h, frame.positions) : null;
    let img: Img = base.img;
    const graded = gradeImage(img, settings.grade);
    img = graded.img;
    if (settings.bloom.enabled) img = bloomImage(img, settings.bloom).img;
    if (settings.dof.enabled) img = depthOfField(img, base.depth, settings.dof).img;
    if (settings.chromatic.enabled) img = chromaticImage(img, settings.chromatic).img;
    if (settings.vignette.enabled) img = vignetteImage(img, settings.vignette).img;
    if (settings.grain.enabled) img = grainImage(img, settings.grain).img;
    if (overlay) {
      img = {
        w: img.w,
        h: img.h,
        data: img.data.map((value, index) => {
          if (index % 4 === 3) return value;
          const fx = overlay.data[index] ?? 0;
          return Math.min(1, value + fx * 0.9);
        }),
      };
    }
    const canvas = canvasRef.current;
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
    setStats({
      ms: performance.now() - started,
      particles: frame ? frame.positions.length / 3 : 0,
      frame: settings.frame,
      luma: luma / Math.max(1, img.data.length / 4),
    });
  }, [projectState, settings]);

  useEffect(() => {
    const timer = setTimeout(draw, 140);
    return () => clearTimeout(timer);
  }, [draw]);

  if (!projectState || !settings || !phys) {
    return (
      <div className="rounded-xl border border-white/10 bg-black/40 p-4 text-sm text-white/60">
        Open a project with a 3D scene to simulate effects on it.
      </div>
    );
  }

  const emitter =
    settings.particles.emitters[emitterIndex] ?? settings.particles.emitters[0] ?? null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-400/20 bg-rose-400/5 p-2 text-[11px] text-white/70">
        <span className="font-mono text-rose-200">S876–S900</span>
        <span>Simulation, crowd, weather &amp; audio tools</span>
        <span className="ml-auto rounded bg-black/40 px-2 py-0.5 font-mono text-white/50">
          CPU solvers · no GPU
        </span>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="space-y-2">
          <div className="relative overflow-hidden rounded-xl border border-white/10 bg-black">
            <canvas ref={canvasRef} className="block h-auto w-full" />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={draw}
              className="inline-flex items-center gap-1 rounded bg-rose-400/20 px-2 py-1 text-rose-100 hover:bg-rose-400/30"
            >
              <Play className="h-3 w-3" /> Render frame
            </button>
            <button
              type="button"
              onClick={() => {
                commit((own) => {
                  const sim = simulateParticles(projectState, own, Math.max(8, own.frame));
                  cacheSimulation(sim, own);
                });
                setMessage("Simulation cached with checksums.");
              }}
              className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-white/80 hover:bg-white/20"
            >
              <Camera className="h-3 w-3" /> Cache sim
            </button>
            <button
              type="button"
              onClick={() => {
                const promise = restoreCache(settings);
                setMessage(
                  promise.frames
                    ? `Restored ${promise.frames} frame(s), ${promise.points} points, checksum ${promise.verified ? "verified" : "FAILED"}.`
                    : "Cache is empty: capture a simulation first.",
                );
              }}
              className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-white/80 hover:bg-white/20"
            >
              <RotateCcw className="h-3 w-3" /> Restore
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                try {
                  const working = JSON.parse(JSON.stringify(projectState)) as AnimProject;
                  const output = ["S876", "S880", "S882", "S888", "S889", "S900"]
                    .map((id) => {
                      const result = runVfx4(id, working);
                      return result ? `${id} ${result.summary}` : null;
                    })
                    .filter(Boolean)
                    .join(" · ");
                  setMessage(output);
                  onStatus?.("VFX checks complete");
                } finally {
                  setBusy(false);
                }
              }}
              className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-white/80 hover:bg-white/20"
            >
              <Wand2 className="h-3 w-3" /> Run VFX checks
            </button>
          </div>
          {stats && (
            <p className="rounded border border-white/10 bg-black/30 px-2 py-1 font-mono text-[10px] text-white/50">
              {stats.ms.toFixed(1)} ms · frame {stats.frame} · {stats.particles} particles · luma{" "}
              {stats.luma.toFixed(3)}
            </p>
          )}
          {message && (
            <p className="rounded border border-emerald-400/20 bg-emerald-400/10 px-2 py-1 text-[11px] text-emerald-100">
              <Check className="mr-1 inline h-3 w-3" />
              {message}
            </p>
          )}
          <Section title="Timeline & cache">
            <Slider
              label="Timeline frame"
              value={settings.frame}
              min={1}
              max={48}
              onChange={(value) => commit((own) => void (own.frame = value))}
            />
            <p className="text-[10px] text-white/40">
              Cached frames: {settings.cache.frames.length} / {settings.cache.capacity}
              {settings.cache.invalidated ? " · invalidated" : ""}
            </p>
            <button
              type="button"
              onClick={() => commit((own) => void (own.cache.invalidated = true))}
              className="w-full rounded bg-white/5 px-2 py-1 text-[10px] text-white/60 hover:bg-white/10"
            >
              Invalidate cache
            </button>
          </Section>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <Section title="Crowd, weather & audio">
            <Slider
              label="Crowd agents"
              value={phys.crowd.agents}
              min={4}
              max={120}
              onChange={(value) => commitPhys((own) => void (own.crowd.agents = value))}
            />
            <Slider
              label="Crowd speed"
              value={phys.crowd.speed}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commitPhys((own) => void (own.crowd.speed = value))}
            />
            <Slider
              label="Seek weight"
              value={phys.crowd.seek}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commitPhys((own) => void (own.crowd.seek = value))}
            />
            <Slider
              label="Avoid radius"
              value={phys.crowd.avoidRadius}
              min={0.1}
              max={2}
              step={0.05}
              onChange={(value) => commitPhys((own) => void (own.crowd.avoidRadius = value))}
            />
            <label className="flex items-center justify-between text-[11px] text-white/60">
              Weather
              <select
                value={phys.weather.kind}
                onChange={(event) =>
                  commitPhys(
                    (own) => void (own.weather.kind = event.target.value as "rain" | "snow"),
                  )
                }
                className="rounded border border-white/10 bg-black/50 px-1 text-[10px]"
              >
                <option value="rain">rain</option>
                <option value="snow">snow</option>
              </select>
            </label>
            <Slider
              label="Weather particles"
              value={phys.weather.count}
              min={10}
              max={600}
              onChange={(value) => commitPhys((own) => void (own.weather.count = value))}
            />
            <Slider
              label="Fall speed"
              value={phys.weather.fallSpeed}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commitPhys((own) => void (own.weather.fallSpeed = value))}
            />
            <Slider
              label="Wind drift"
              value={phys.weather.drift}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commitPhys((own) => void (own.weather.drift = value))}
            />
            <label className="flex items-center justify-between text-[11px] text-white/60">
              Audio band
              <select
                value={phys.audio.band}
                onChange={(event) =>
                  commitPhys(
                    (own) => void (own.audio.band = event.target.value as "low" | "mid" | "high"),
                  )
                }
                className="rounded border border-white/10 bg-black/50 px-1 text-[10px]"
              >
                <option value="low">low</option>
                <option value="mid">mid</option>
                <option value="high">high</option>
              </select>
            </label>
            <Slider
              label="Audio gain"
              value={phys.audio.gain}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commitPhys((own) => void (own.audio.gain = value))}
            />
            <div className="flex flex-wrap gap-1">
              {(["S879", "S884", "S890", "S903", "S919", "S924"] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    const result = runSimId(id, projectState);
                    setMessage(`${id} · ${result?.summary ?? "no result"}`);
                  }}
                  className="rounded bg-white/10 px-2 py-1 text-[10px] text-white/70 hover:bg-white/20"
                >
                  {id}
                </button>
              ))}
            </div>
          </Section>

          <Section title="Particle emitters">
            <div className="flex gap-1">
              <select
                value={emitterIndex}
                onChange={(event) => setEmitterIndex(Number(event.target.value))}
                className="min-w-0 flex-1 rounded border border-white/10 bg-black/50 px-1 py-1 text-[11px]"
              >
                {settings.particles.emitters.map((entry, index) => (
                  <option key={entry.id} value={index}>
                    {entry.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  commit((own) => {
                    own.particles.emitters.push(
                      newEmitter(`Emitter ${own.particles.emitters.length + 1}`),
                    );
                  })
                }
                className="rounded bg-white/10 px-1.5"
              >
                <Plus className="h-3 w-3" />
              </button>
              <button
                type="button"
                disabled={!emitter || settings.particles.emitters.length <= 1}
                onClick={() =>
                  commit((own) => {
                    own.particles.emitters = own.particles.emitters.filter(
                      (_, index) => index !== emitterIndex,
                    );
                  })
                }
                className="rounded bg-white/10 px-1.5 disabled:opacity-40"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
            {emitter && (
              <>
                <Slider
                  label="Rate / s"
                  value={emitter.rate}
                  min={0}
                  max={400}
                  onChange={(value) =>
                    commit((own) => {
                      const entry = own.particles.emitters[emitterIndex];
                      if (entry) entry.rate = value;
                    })
                  }
                />
                <Slider
                  label="Lifetime"
                  value={emitter.life}
                  min={0.1}
                  max={6}
                  step={0.1}
                  suffix=" s"
                  onChange={(value) =>
                    commit((own) => {
                      const entry = own.particles.emitters[emitterIndex];
                      if (entry) entry.life = value;
                    })
                  }
                />
                <Slider
                  label="Speed"
                  value={emitter.speed}
                  min={0}
                  max={8}
                  step={0.1}
                  onChange={(value) =>
                    commit((own) => {
                      const entry = own.particles.emitters[emitterIndex];
                      if (entry) entry.speed = value;
                    })
                  }
                />
                <Slider
                  label="Spread"
                  value={emitter.spread}
                  min={0}
                  max={180}
                  suffix="°"
                  onChange={(value) =>
                    commit((own) => {
                      const entry = own.particles.emitters[emitterIndex];
                      if (entry) entry.spread = value;
                    })
                  }
                />
                <Slider
                  label="Gravity"
                  value={emitter.gravity}
                  min={-20}
                  max={20}
                  step={0.5}
                  onChange={(value) =>
                    commit((own) => {
                      const entry = own.particles.emitters[emitterIndex];
                      if (entry) entry.gravity = value;
                    })
                  }
                />
                <label className="flex items-center justify-between text-[11px] text-white/60">
                  Colour
                  <input
                    type="color"
                    value={emitter.color}
                    onChange={(event) =>
                      commit((own) => {
                        const entry = own.particles.emitters[emitterIndex];
                        if (entry) entry.color = event.target.value;
                      })
                    }
                    className="h-6 w-10 rounded border border-white/10 bg-transparent"
                  />
                </label>
              </>
            )}
            <Slider
              label="Max particles"
              value={settings.particles.count}
              min={8}
              max={400}
              onChange={(value) => commit((own) => void (own.particles.count = value))}
            />
          </Section>

          <Section title="Fire, smoke & fluid">
            <Toggle
              label="Fire plume"
              checked={settings.fire.enabled}
              onChange={(value) => commit((own) => void (own.fire.enabled = value))}
            />
            <Slider
              label="Fire intensity"
              value={settings.fire.intensity}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.fire.intensity = value))}
            />
            <Slider
              label="Fire turbulence"
              value={settings.fire.turbulence}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.fire.turbulence = value))}
            />
            <Slider
              label="Smoke density"
              value={settings.smoke.density}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.smoke.density = value))}
            />
            <Slider
              label="Smoke buoyancy"
              value={settings.smoke.buoyancy}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.smoke.buoyancy = value))}
            />
            <Slider
              label="Smoke dissipation"
              value={settings.smoke.dissipation}
              min={0}
              max={60}
              suffix="%"
              onChange={(value) => commit((own) => void (own.smoke.dissipation = value))}
            />
            <Slider
              label="Fluid iterations"
              value={settings.fluid.iterations}
              min={1}
              max={40}
              onChange={(value) => commit((own) => void (own.fluid.iterations = value))}
            />
            <Slider
              label="Fluid viscosity"
              value={settings.fluid.viscosity}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.fluid.viscosity = value))}
            />
          </Section>

          <Section title="Cloth & hair">
            <Slider
              label="Cloth stiffness"
              value={settings.cloth.stiffness}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.cloth.stiffness = value))}
            />
            <Slider
              label="Cloth wind"
              value={settings.cloth.wind}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.cloth.wind = value))}
            />
            <Slider
              label="Hair strands"
              value={settings.hair.strands}
              min={4}
              max={64}
              onChange={(value) => commit((own) => void (own.hair.strands = value))}
            />
            <Slider
              label="Hair stiffness"
              value={settings.hair.stiffness}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.hair.stiffness = value))}
            />
            <Slider
              label="Hair gravity"
              value={settings.hair.gravity}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.hair.gravity = value))}
            />
          </Section>

          <Section title="Fracture, rigid & debris">
            <Slider
              label="Fracture pieces"
              value={settings.fracture.pieces}
              min={2}
              max={32}
              onChange={(value) => commit((own) => void (own.fracture.pieces = value))}
            />
            <Slider
              label="Fracture force"
              value={settings.fracture.force}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.fracture.force = value))}
            />
            <Slider
              label="Rigid bodies"
              value={settings.rigid.bodies}
              min={2}
              max={12}
              onChange={(value) => commit((own) => void (own.rigid.bodies = value))}
            />
            <Slider
              label="Restitution"
              value={settings.rigid.restitution}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.rigid.restitution = value))}
            />
            <Slider
              label="Debris spread"
              value={settings.debris.spread}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.debris.spread = value))}
            />
            <button
              type="button"
              onClick={() =>
                commit((own) => {
                  const result = fractureMesh(projectState, own);
                  if (result.fragments.length) {
                    own.cache.capturedAt = Date.now();
                  }
                })
              }
              className="w-full rounded bg-white/5 px-2 py-1 text-[10px] text-white/60 hover:bg-white/10"
            >
              Preview fracture ({fractureMesh(projectState, settings).fragments.length} shards)
            </button>
          </Section>

          <Section title="Environment & water">
            <Slider
              label="Wind speed"
              value={settings.wind.speed}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.wind.speed = value))}
            />
            <Slider
              label="Wind direction"
              value={settings.wind.direction}
              min={0}
              max={360}
              suffix="°"
              onChange={(value) => commit((own) => void (own.wind.direction = value))}
            />
            <Slider
              label="Gusts"
              value={settings.wind.gusts}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.wind.gusts = value))}
            />
            <Slider
              label="Water ripple"
              value={settings.water.ripple}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.water.ripple = value))}
            />
            <Slider
              label="Water damping"
              value={settings.water.damping}
              min={0}
              max={60}
              suffix="%"
              onChange={(value) => commit((own) => void (own.water.damping = value))}
            />
            <Slider
              label="Ocean amplitude"
              value={settings.ocean.amplitude}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.ocean.amplitude = value))}
            />
            <Slider
              label="Ocean wavelength"
              value={settings.ocean.wavelength}
              min={0.5}
              max={20}
              step={0.5}
              onChange={(value) => commit((own) => void (own.ocean.wavelength = value))}
            />
          </Section>

          <Section title="Colour grade">
            <Slider
              label="Exposure"
              value={settings.grade.exposure}
              min={-100}
              max={100}
              onChange={(value) => commit((own) => void (own.grade.exposure = value))}
            />
            <Slider
              label="Contrast"
              value={settings.grade.contrast}
              min={-100}
              max={100}
              onChange={(value) => commit((own) => void (own.grade.contrast = value))}
            />
            <Slider
              label="Saturation"
              value={settings.grade.saturation}
              min={-100}
              max={100}
              onChange={(value) => commit((own) => void (own.grade.saturation = value))}
            />
            <Slider
              label="Temperature"
              value={settings.grade.temperature}
              min={-100}
              max={100}
              onChange={(value) => commit((own) => void (own.grade.temperature = value))}
            />
            <Slider
              label="Lift"
              value={settings.grade.lift}
              min={-100}
              max={100}
              onChange={(value) => commit((own) => void (own.grade.lift = value))}
            />
            <Slider
              label="Gamma"
              value={settings.grade.gamma}
              min={-100}
              max={100}
              onChange={(value) => commit((own) => void (own.grade.gamma = value))}
            />
            <Slider
              label="Gain"
              value={settings.grade.gain}
              min={-100}
              max={100}
              onChange={(value) => commit((own) => void (own.grade.gain = value))}
            />
          </Section>

          <Section title="Lens & film">
            <Toggle
              label="Bloom"
              checked={settings.bloom.enabled}
              onChange={(value) => commit((own) => void (own.bloom.enabled = value))}
            />
            <Slider
              label="Bloom intensity"
              value={settings.bloom.intensity}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.bloom.intensity = value))}
            />
            <Slider
              label="Bloom threshold"
              value={settings.bloom.threshold}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.bloom.threshold = value))}
            />
            <Slider
              label="Glare"
              value={settings.bloom.glare}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.bloom.glare = value))}
            />
            <Toggle
              label="Depth of field"
              checked={settings.dof.enabled}
              onChange={(value) => commit((own) => void (own.dof.enabled = value))}
            />
            <Slider
              label="Focus plane"
              value={settings.dof.focus}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.dof.focus = value))}
            />
            <Slider
              label="Aperture"
              value={settings.dof.aperture}
              min={0}
              max={100}
              onChange={(value) => commit((own) => void (own.dof.aperture = value))}
            />
            <Toggle
              label="Chromatic aberration"
              checked={settings.chromatic.enabled}
              onChange={(value) => commit((own) => void (own.chromatic.enabled = value))}
            />
            <Slider
              label="Aberration"
              value={settings.chromatic.amount}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.chromatic.amount = value))}
            />
            <Toggle
              label="Vignette"
              checked={settings.vignette.enabled}
              onChange={(value) => commit((own) => void (own.vignette.enabled = value))}
            />
            <Slider
              label="Vignette amount"
              value={settings.vignette.amount}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.vignette.amount = value))}
            />
            <Toggle
              label="Film grain"
              checked={settings.grain.enabled}
              onChange={(value) => commit((own) => void (own.grain.enabled = value))}
            />
            <Slider
              label="Grain amount"
              value={settings.grain.amount}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.grain.amount = value))}
            />
            <Slider
              label="Grain size"
              value={settings.grain.size}
              min={1}
              max={6}
              onChange={(value) => commit((own) => void (own.grain.size = value))}
            />
          </Section>
        </div>
      </div>
    </div>
  );
}
