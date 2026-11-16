/**
 * S901–S925 — advanced physics workspace.
 *
 * Draws the project's simulated bodies, rope and droplets, exposes every
 * solver parameter, and writes changes into `AnimProject.physics` so they are
 * saved with the project. Readouts are the measured numbers from the real
 * solvers, not estimates.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, Play, Plus, RotateCcw, Trash2, Wand2 } from "lucide-react";
import type { AnimProject } from "@/lib/animation-studio/types";
import { PROJECT_UPDATED_EVENT, readProject, writeProject } from "@/lib/vz-batch4/context";
import {
  captureCache,
  inspectPhysicsQuality,
  optimizeCache,
  restoreCache,
  simulateBodies,
  simulateBalance,
  simulateRope,
  simulateSpring,
  simulateSurfaceTension,
  solveConstraints,
  solveJoint,
} from "@/lib/vz-phys/sim5";
import { newConstraint, newShape, physOf, type PhysSettings } from "@/lib/vz-phys/settings";
import { runPhys5 } from "@/lib/vz-phys/stage5";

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
      className="mt-1 w-full accent-cyan-400"
    />
  </label>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="rounded-xl border border-white/10 bg-black/30 p-3">
    <p className="mb-2 text-[10px] uppercase tracking-[0.18em] text-white/40">{title}</p>
    <div className="space-y-2">{children}</div>
  </div>
);

export function VzPhysStudio({
  project,
  onStatus,
}: {
  project: AnimProject | null;
  onStatus?: (message: string) => void;
}) {
  const projectId = project?.meta.id ?? null;
  const [projectState, setProjectState] = useState<AnimProject | null>(project);
  const [message, setMessage] = useState<string | null>(null);
  const [measure, setMeasure] = useState<{
    bodies: number;
    collisions: number;
    ropeSag: number;
    springSettle: number;
    balanceFrames: number;
    balanceRecovered: boolean;
    jointRange: string;
    shapeCount: number;
    residual: string;
    cacheFrames: number;
    issues: string[];
    ms: number;
  } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const load = useCallback(() => {
    if (!projectId) return setProjectState(null);
    setProjectState(readProject(projectId));
  }, [projectId]);

  useEffect(() => setProjectState(project), [project]);

  useEffect(() => {
    if (!projectId) return;
    const onUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string }>).detail;
      if (!detail?.id || detail.id === projectId) load();
    };
    window.addEventListener(PROJECT_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(PROJECT_UPDATED_EVENT, onUpdate);
  }, [load, projectId]);

  const settings = useMemo<PhysSettings | null>(
    () =>
      projectState ? physOf(projectState as unknown as { physics?: Partial<PhysSettings> }) : null,
    [projectState],
  );

  const commit = useCallback(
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

  const draw = useCallback(() => {
    if (!projectState || !settings || !canvasRef.current) return;
    const started = performance.now();
    const bodies = simulateBodies(projectState, settings, Math.max(4, settings.frame));
    const frame = bodies.frames[Math.min(settings.frame, bodies.frames.length) - 1] ?? [];
    const rope = simulateRope(settings, 20);
    const ropeFrame = rope.frames[rope.frames.length - 1] ?? [];
    const tension = simulateSurfaceTension(settings, 12);
    const spring = simulateSpring(settings);
    const balance = simulateBalance(projectState, settings);
    const joint = solveJoint(settings, 24);
    const constraint = solveConstraints(projectState, settings, 10);
    const quality = inspectPhysicsQuality(projectState, settings);

    const canvas = canvasRef.current;
    const width = 320;
    const height = 190;
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = "#05070c";
    context.fillRect(0, 0, width, height);
    // ground
    context.strokeStyle = "rgba(148,163,184,0.45)";
    context.beginPath();
    context.moveTo(0, height - 26);
    context.lineTo(width, height - 26);
    context.stroke();

    const mapX = (value: number) => width / 2 + value * 62;
    const mapY = (value: number) => height - 26 - value * 26;

    // bodies
    for (let index = 0; index < frame.length / 3; index++) {
      const x = frame[index * 3] ?? 0;
      const y = frame[index * 3 + 1] ?? 0;
      context.beginPath();
      context.fillStyle = index % 2 === 0 ? "rgba(56,189,248,0.85)" : "rgba(244,114,182,0.85)";
      context.arc(mapX(x), mapY(y), 6, 0, Math.PI * 2);
      context.fill();
    }

    // rope
    context.strokeStyle = "rgba(250,204,21,0.9)";
    context.lineWidth = 2;
    context.beginPath();
    for (let index = 0; index < ropeFrame.length / 3; index++) {
      const x = 30 + index * 14;
      const y = 30 + (ropeFrame[index * 3 + 1] ?? 0) * 26;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();

    // droplets
    for (const drop of tension.droplets) {
      context.beginPath();
      context.strokeStyle = "rgba(125,211,252,0.8)";
      context.arc(drop.x * width, drop.y * height, Math.max(2, drop.radius * 180), 0, Math.PI * 2);
      context.stroke();
    }

    // spring response
    context.strokeStyle = "rgba(52,211,153,0.75)";
    context.beginPath();
    spring.samples.forEach((sample, index) => {
      const x = 210 + index * 0.35;
      const y = 120 - sample.x * 120;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.stroke();

    setMeasure({
      bodies: bodies.bodyCount,
      collisions: bodies.collisions,
      ropeSag: rope.sag,
      springSettle: spring.settleTime,
      balanceFrames: balance.frames,
      balanceRecovered: balance.recovered,
      jointRange: `${joint.minAngle.toFixed(0)}°…${joint.maxAngle.toFixed(0)}°`,
      shapeCount: settings.shapes.length,
      residual: constraint.residualAfter.toFixed(3),
      cacheFrames: settings.cache.frames.length,
      issues: quality.issues,
      ms: performance.now() - started,
    });
  }, [projectState, settings]);

  useEffect(() => {
    const timer = setTimeout(draw, 180);
    return () => clearTimeout(timer);
  }, [draw]);

  if (!projectState || !settings) {
    return (
      <div className="rounded-xl border border-white/10 bg-black/40 p-4 text-sm text-white/60">
        Open a project with 3D objects or a rigged character to simulate physics on it.
      </div>
    );
  }

  const run = (id: "S901" | "S902" | "S903" | "S916" | "S923" | "S925") => {
    const result = runPhys5(id, projectState);
    if (!result) return;
    setMessage(
      `${id} · ${result.summary}${result.details.length ? ` — ${result.details.join(" · ")}` : ""}`,
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-cyan-400/20 bg-cyan-400/5 p-2 text-[11px] text-white/70">
        <span className="font-mono text-cyan-200">S901–S925</span>
        <span>Advanced physics &amp; simulation</span>
        <span className="ml-auto rounded bg-black/40 px-2 py-0.5 font-mono text-white/50">
          CPU solvers · PBD + Verlet
        </span>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="space-y-2">
          <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
            <canvas ref={canvasRef} className="block h-auto w-full" />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={draw}
              className="inline-flex items-center gap-1 rounded bg-cyan-400/20 px-2 py-1 text-cyan-100 hover:bg-cyan-400/30"
            >
              <Play className="h-3 w-3" /> Simulate frame
            </button>
            <button
              type="button"
              onClick={() => {
                commit((own) => {
                  const sim = simulateBodies(projectState, own, 24);
                  const captured = captureCache(
                    { frames: sim.frames, peakEnergy: sim.peakEnergy },
                    own,
                  );
                  own.cache.frames = captured.frames;
                  own.cache.capturedAt = Date.now();
                  own.cache.invalidated = false;
                });
                setMessage("Physics cache captured with per-frame checksums.");
              }}
              className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-white/80 hover:bg-white/20"
            >
              <Camera className="h-3 w-3" /> Cache
            </button>
            <button
              type="button"
              onClick={() => {
                const restored = restoreCache(settings);
                setMessage(
                  restored.frames
                    ? `Restored ${restored.frames} frame(s), ${restored.points} points, checksum ${restored.verified ? "verified" : "FAILED"}.`
                    : "Cache is empty: capture a simulation first.",
                );
              }}
              className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-white/80 hover:bg-white/20"
            >
              <RotateCcw className="h-3 w-3" /> Restore
            </button>
            <button
              type="button"
              onClick={() => {
                commit((own) => {
                  const optimised = optimizeCache(own);
                  if (optimised.frames.length) own.cache.frames = optimised.frames;
                });
                setMessage("Cache optimised: keyframes and the last frame kept.");
              }}
              className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-white/80 hover:bg-white/20"
            >
              <Wand2 className="h-3 w-3" /> Optimise cache
            </button>
          </div>
          {measure && (
            <div className="grid grid-cols-2 gap-1 rounded border border-white/10 bg-black/30 p-2 font-mono text-[10px] text-white/55">
              <span>{measure.ms.toFixed(1)} ms</span>
              <span>{measure.bodies} bodies</span>
              <span>{measure.collisions} collisions</span>
              <span>rope sag {measure.ropeSag.toFixed(2)}</span>
              <span>joint {measure.jointRange}</span>
              <span>residual {measure.residual}</span>
              <span>spring {measure.springSettle.toFixed(2)} s</span>
              <span>
                balance{" "}
                {measure.balanceRecovered ? `recovered @${measure.balanceFrames}` : "unstable"}
              </span>
              <span>{measure.shapeCount} shapes</span>
              <span>{measure.cacheFrames} cached</span>
              <span className="col-span-2 text-white/40">
                {measure.issues.length} quality issue(s)
              </span>
            </div>
          )}
          {message && (
            <p className="rounded border border-emerald-400/20 bg-emerald-400/10 px-2 py-1 text-[11px] text-emerald-100">
              <Check className="mr-1 inline h-3 w-3" />
              {message}
            </p>
          )}
          <Section title="Timeline & validation">
            <Slider
              label="Physics frame"
              value={settings.frame}
              min={settings.timeline.start}
              max={settings.timeline.end}
              onChange={(value) => commit((own) => void (own.frame = value))}
            />
            <Slider
              label="Timeline end"
              value={settings.timeline.end}
              min={2}
              max={120}
              onChange={(value) =>
                commit((own) => void (own.timeline.end = Math.max(own.timeline.start + 1, value)))
              }
            />
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => run("S923")}
                className="rounded bg-white/10 px-2 py-1 text-[10px] text-white/70 hover:bg-white/20"
              >
                Stability check
              </button>
              <button
                type="button"
                onClick={() => run("S925")}
                className="rounded bg-white/10 px-2 py-1 text-[10px] text-white/70 hover:bg-white/20"
              >
                Physics check
              </button>
              <button
                type="button"
                onClick={() => run("S916")}
                className="rounded bg-white/10 px-2 py-1 text-[10px] text-white/70 hover:bg-white/20"
              >
                Rope report
              </button>
            </div>
            {measure && measure.issues.length > 0 && (
              <ul className="list-inside list-disc text-[10px] text-amber-200/80">
                {measure.issues.slice(0, 5).map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            )}
          </Section>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <Section title="Constraints (S901)">
            {settings.constraints.map((constraint, index) => (
              <div key={constraint.id} className="space-y-1 rounded border border-white/10 p-1.5">
                <div className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={constraint.enabled}
                    onChange={(event) =>
                      commit((own) => {
                        const entry = own.constraints[index];
                        if (entry) entry.enabled = event.target.checked;
                      })
                    }
                    className="accent-cyan-400"
                  />
                  <select
                    value={constraint.kind}
                    onChange={(event) =>
                      commit((own) => {
                        const entry = own.constraints[index];
                        if (entry) entry.kind = event.target.value as typeof entry.kind;
                      })
                    }
                    className="min-w-0 flex-1 rounded border border-white/10 bg-black/50 px-1 text-[10px]"
                  >
                    {["distance", "hinge", "ball", "spring", "limit"].map((kind) => (
                      <option key={kind} value={kind}>
                        {kind}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={settings.constraints.length <= 1}
                    onClick={() =>
                      commit((own) => {
                        own.constraints = own.constraints.filter((_, i) => i !== index);
                      })
                    }
                    className="rounded bg-white/10 px-1 disabled:opacity-40"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
                <Slider
                  label="Rest length"
                  value={constraint.rest}
                  min={0.05}
                  max={3}
                  step={0.05}
                  onChange={(value) =>
                    commit((own) => {
                      const entry = own.constraints[index];
                      if (entry) entry.rest = value;
                    })
                  }
                />
                <Slider
                  label="Stiffness"
                  value={constraint.stiffness}
                  min={0}
                  max={100}
                  suffix="%"
                  onChange={(value) =>
                    commit((own) => {
                      const entry = own.constraints[index];
                      if (entry) entry.stiffness = value;
                    })
                  }
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                commit((own) => {
                  own.constraints.push(newConstraint(0, Math.min(1, own.bodies.count - 1)));
                })
              }
              className="inline-flex w-full items-center justify-center gap-1 rounded bg-white/5 px-2 py-1 text-[10px] text-white/60 hover:bg-white/10"
            >
              <Plus className="h-3 w-3" /> Add constraint
            </button>
          </Section>

          <Section title="Collision shapes (S902)">
            <p className="text-[10px] text-white/40">
              {settings.shapes.length} shape(s) · defaults derive from scene bounds
            </p>
            {settings.shapes.slice(0, 4).map((shape, index) => (
              <div key={shape.id} className="flex items-center gap-1 text-[10px]">
                <select
                  value={shape.kind}
                  onChange={(event) =>
                    commit((own) => {
                      const entry = own.shapes[index];
                      if (entry) entry.kind = event.target.value as typeof entry.kind;
                    })
                  }
                  className="min-w-0 flex-1 rounded border border-white/10 bg-black/50 px-1"
                >
                  {["box", "sphere", "capsule", "mesh"].map((kind) => (
                    <option key={kind} value={kind}>
                      {kind}
                    </option>
                  ))}
                </select>
                <span className="truncate text-white/50">{shape.objectName || "auto"}</span>
                <button
                  type="button"
                  onClick={() =>
                    commit((own) => {
                      own.shapes = own.shapes.filter((_, i) => i !== index);
                    })
                  }
                  className="rounded bg-white/10 px-1"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => {
                commit((own) => {
                  own.shapes = [
                    ...own.shapes,
                    newShape(
                      (
                        projectState as unknown as {
                          models3d?: { objects: Array<{ name: string }> };
                        }
                      ).models3d?.objects[0]?.name ?? "",
                    ),
                  ];
                });
                run("S902");
              }}
              className="w-full rounded bg-white/5 px-2 py-1 text-[10px] text-white/60 hover:bg-white/10"
            >
              Author from scene
            </button>
          </Section>

          <Section title="Bodies & joints (S903–S904)">
            <Slider
              label="Bodies"
              value={settings.bodies.count}
              min={1}
              max={12}
              onChange={(value) => commit((own) => void (own.bodies.count = value))}
            />
            <Slider
              label="Gravity"
              value={settings.bodies.gravity}
              min={0}
              max={30}
              step={0.1}
              onChange={(value) => commit((own) => void (own.bodies.gravity = value))}
            />
            <Slider
              label="Restitution"
              value={settings.bodies.restitution}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.bodies.restitution = value))}
            />
            <Slider
              label="Joint limit"
              value={settings.joints.limit}
              min={5}
              max={170}
              suffix="°"
              onChange={(value) => commit((own) => void (own.joints.limit = value))}
            />
            <Slider
              label="Joint stiffness"
              value={settings.joints.stiffness}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.joints.stiffness = value))}
            />
            <Slider
              label="Joint drive"
              value={settings.joints.drive}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.joints.drive = value))}
            />
            <button
              type="button"
              onClick={() => run("S903")}
              className="w-full rounded bg-white/5 px-2 py-1 text-[10px] text-white/60 hover:bg-white/10"
            >
              Run multi-body report
            </button>
          </Section>

          <Section title="Inverse dynamics (S905)">
            <Slider
              label="Body mass"
              value={settings.inverseDynamics.mass}
              min={1}
              max={150}
              suffix=" kg"
              onChange={(value) => commit((own) => void (own.inverseDynamics.mass = value))}
            />
            <Slider
              label="Gravity"
              value={settings.inverseDynamics.gravity}
              min={0}
              max={30}
              step={0.1}
              onChange={(value) => commit((own) => void (own.inverseDynamics.gravity = value))}
            />
            <Slider
              label="Reach tolerance"
              value={settings.inverseDynamics.tolerance}
              min={0.005}
              max={0.2}
              step={0.005}
              onChange={(value) => commit((own) => void (own.inverseDynamics.tolerance = value))}
            />
            <p className="text-[10px] text-white/40">
              Point-mass torque estimate over the character chain.
            </p>
          </Section>

          <Section title="Muscle & skeleton (S906–S907)">
            <Slider
              label="Muscle bulge"
              value={settings.muscle.bulge}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.muscle.bulge = value))}
            />
            <Slider
              label="Muscle stiffness"
              value={settings.muscle.stiffness}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.muscle.stiffness = value))}
            />
            <Slider
              label="Muscle radius"
              value={settings.muscle.radius}
              min={0.5}
              max={20}
              step={0.5}
              onChange={(value) => commit((own) => void (own.muscle.radius = value))}
            />
            <Slider
              label="Skeletal influence"
              value={settings.skeletal.influence}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.skeletal.influence = value))}
            />
            <Slider
              label="Skin falloff"
              value={settings.skeletal.falloff}
              min={0.5}
              max={12}
              step={0.5}
              onChange={(value) => commit((own) => void (own.skeletal.falloff = value))}
            />
          </Section>

          <Section title="Ground, balance, gait (S908–S912)">
            <Slider
              label="Ground height"
              value={settings.ground.height}
              min={-2}
              max={5}
              step={0.1}
              onChange={(value) => commit((own) => void (own.ground.height = value))}
            />
            <Slider
              label="Contact tolerance"
              value={settings.ground.tolerance}
              min={0.01}
              max={0.5}
              step={0.01}
              onChange={(value) => commit((own) => void (own.ground.tolerance = value))}
            />
            <Slider
              label="Balance disturbance"
              value={settings.balance.disturbance}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.balance.disturbance = value))}
            />
            <Slider
              label="Recovery strength"
              value={settings.balance.strength}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.balance.strength = value))}
            />
            <Slider
              label="Optimiser iterations"
              value={settings.trajectory.iterations}
              min={1}
              max={120}
              onChange={(value) => commit((own) => void (own.trajectory.iterations = value))}
            />
            <Slider
              label="Locomotion speed"
              value={settings.locomotion.speed}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.locomotion.speed = value))}
            />
            <Slider
              label="Foot IK offset"
              value={settings.footIK.offset}
              min={-2}
              max={2}
              step={0.05}
              onChange={(value) => commit((own) => void (own.footIK.offset = value))}
            />
          </Section>

          <Section title="Weight & interaction (S913–S915)">
            <Slider
              label="Torso mass"
              value={settings.weight.torsoMass}
              min={5}
              max={120}
              onChange={(value) => commit((own) => void (own.weight.torsoMass = value))}
            />
            <Slider
              label="Arm mass"
              value={settings.weight.armMass}
              min={0.5}
              max={30}
              step={0.5}
              onChange={(value) => commit((own) => void (own.weight.armMass = value))}
            />
            <Slider
              label="Interaction radius"
              value={settings.interaction.radius}
              min={0.1}
              max={2}
              step={0.05}
              onChange={(value) => commit((own) => void (own.interaction.radius = value))}
            />
            <Slider
              label="Interaction strength"
              value={settings.interaction.strength}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.interaction.strength = value))}
            />
            <Slider
              label="Physics blend"
              value={settings.blend.physicsWeight}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.blend.physicsWeight = value))}
            />
            <Slider
              label="Blend stiffness"
              value={settings.blend.stiffness}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.blend.stiffness = value))}
            />
          </Section>

          <Section title="Rope, spring, impact (S916–S918)">
            <Slider
              label="Rope segments"
              value={settings.rope.segments}
              min={2}
              max={40}
              onChange={(value) => commit((own) => void (own.rope.segments = value))}
            />
            <Slider
              label="Rope length"
              value={settings.rope.length}
              min={0.2}
              max={8}
              step={0.1}
              onChange={(value) => commit((own) => void (own.rope.length = value))}
            />
            <Slider
              label="Rope stiffness"
              value={settings.rope.stiffness}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.rope.stiffness = value))}
            />
            <Slider
              label="Spring stiffness"
              value={settings.spring.stiffness}
              min={10}
              max={600}
              step={5}
              suffix=" N/m"
              onChange={(value) => commit((own) => void (own.spring.stiffness = value))}
            />
            <Slider
              label="Spring damping"
              value={settings.spring.damping}
              min={0}
              max={40}
              step={0.5}
              onChange={(value) => commit((own) => void (own.spring.damping = value))}
            />
            <Slider
              label="Sprung mass"
              value={settings.spring.mass}
              min={0.5}
              max={40}
              step={0.5}
              suffix=" kg"
              onChange={(value) => commit((own) => void (own.spring.mass = value))}
            />
            <Slider
              label="Impact mass"
              value={settings.damage.mass}
              min={0.5}
              max={40}
              step={0.5}
              suffix=" kg"
              onChange={(value) => commit((own) => void (own.damage.mass = value))}
            />
            <Slider
              label="Impact velocity"
              value={settings.damage.velocity}
              min={0}
              max={40}
              step={0.5}
              suffix=" m/s"
              onChange={(value) => commit((own) => void (own.damage.velocity = value))}
            />
            <Slider
              label="Damage threshold"
              value={settings.damage.threshold}
              min={1}
              max={400}
              suffix=" J"
              onChange={(value) => commit((own) => void (own.damage.threshold = value))}
            />
          </Section>

          <Section title="Fluid & tension (S919–S920)">
            <Slider
              label="Coupled particles"
              value={settings.coupling.particles}
              min={8}
              max={400}
              onChange={(value) => commit((own) => void (own.coupling.particles = value))}
            />
            <Slider
              label="Coupling stiffness"
              value={settings.coupling.stiffness}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.coupling.stiffness = value))}
            />
            <Slider
              label="Coupling drag"
              value={settings.coupling.drag}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.coupling.drag = value))}
            />
            <Slider
              label="Surface tension"
              value={settings.surfaceTension.tension}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.surfaceTension.tension = value))}
            />
            <Slider
              label="Tension viscosity"
              value={settings.surfaceTension.viscosity}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => commit((own) => void (own.surfaceTension.viscosity = value))}
            />
            <Slider
              label="Droplets"
              value={settings.surfaceTension.droplets}
              min={1}
              max={6}
              onChange={(value) => commit((own) => void (own.surfaceTension.droplets = value))}
            />
          </Section>

          <Section title="Quality & cache (S921–S925)">
            <Slider
              label="Resolution level"
              value={settings.resolution.level}
              min={1}
              max={8}
              onChange={(value) => commit((own) => void (own.resolution.level = value))}
            />
            <Slider
              label="Cache keep-every"
              value={settings.cache.keepEvery}
              min={1}
              max={6}
              onChange={(value) => commit((own) => void (own.cache.keepEvery = value))}
            />
            <Slider
              label="Cache capacity"
              value={settings.cache.capacity}
              min={4}
              max={120}
              onChange={(value) => commit((own) => void (own.cache.capacity = value))}
            />
            <Slider
              label="Energy limit"
              value={settings.stability.energyLimit}
              min={0.05}
              max={1}
              step={0.05}
              onChange={(value) => commit((own) => void (own.stability.energyLimit = value))}
            />
            <p className="text-[10px] text-white/40">
              Cache {settings.cache.frames.length}/{settings.cache.capacity}
              {settings.cache.invalidated ? " · invalidated" : ""}
            </p>
            <button
              type="button"
              onClick={() => {
                commit((own) => void (own.cache.invalidated = true));
                onStatus?.("Physics cache invalidated");
              }}
              className="w-full rounded bg-white/5 px-2 py-1 text-[10px] text-white/60 hover:bg-white/10"
            >
              Invalidate cache
            </button>
          </Section>
        </div>
      </div>
    </div>
  );
}
