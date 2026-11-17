/**
 * S976–S1000 — final Stage 20 workspace.
 *
 * Simulation controls, audio/material/post drivers, cache utilities and the two
 * coordinators. Every value is read from and written to the live project; every
 * run prints the measured result of that ID's operation.
 */
import { useCallback, useMemo, useState } from "react";
import type { AnimProject } from "@/lib/animation-studio/types";
import { PROJECT_UPDATED_EVENT, readProject, writeProject } from "@/lib/vz-batch4/context";
import { physOf } from "@/lib/vz-phys/settings";
import { vfxOf } from "@/lib/vz-vfx/settings";
import { SIM20_ROWS } from "@/lib/vz-sim/catalogue20";
import { buildStudioPlan, executeStudioPlan, studioChecks } from "@/lib/vz-sim/extra20";
import { runSim20Id } from "@/lib/vz-sim/stage20";
import { sim20Of, type Sim20Settings } from "@/lib/vz-sim/settings20";

const Field = ({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
}) => (
  <label className="block text-[11px] text-white/60">
    <span className="flex justify-between gap-2">
      <span className="truncate">{label}</span>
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
      className="mt-0.5 w-full accent-sky-400"
    />
  </label>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="rounded-lg border border-white/10 bg-white/[0.02] p-2">
    <h3 className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-sky-300/70">
      {title}
    </h3>
    <div className="grid gap-1.5">{children}</div>
  </section>
);

const RunButtons = ({ ids, onRun }: { ids: string[]; onRun: (id: string) => void }) => (
  <div className="flex flex-wrap gap-1">
    {ids.map((id) => (
      <button
        key={id}
        type="button"
        onClick={() => onRun(id)}
        title={SIM20_ROWS.find((row) => row.id === id)?.original ?? id}
        className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white/70 hover:bg-sky-500/30"
      >
        {id}
      </button>
    ))}
  </div>
);

export function VzSim20Studio({
  project,
  onStatus,
}: {
  project: AnimProject;
  onStatus?: (text: string) => void;
}) {
  const [result, setResult] = useState<{ id: string; summary: string; note: string } | null>(null);
  const sim = useMemo(() => sim20Of(project as never), [project]);
  const phys = useMemo(() => physOf(project as never), [project]);
  const vfx = useMemo(() => vfxOf(project as never), [project]);
  const checks = useMemo(() => studioChecks(project), [project]);
  const plan = useMemo(() => buildStudioPlan(project), [project]);
  const [planOpen, setPlanOpen] = useState(false);

  const write = useCallback(
    (mutate: (target: Sim20Settings) => void, also?: (copy: AnimProject) => void) => {
      const fresh = readProject(project.meta.id) ?? project;
      const copy = JSON.parse(JSON.stringify(fresh)) as AnimProject;
      mutate(sim20Of(copy as never));
      also?.(copy);
      writeProject(copy);
      onStatus?.(`Saved ${copy.meta.name}`);
      window.dispatchEvent(new Event(PROJECT_UPDATED_EVENT));
    },
    [onStatus, project],
  );

  const run = useCallback(
    (id: string) => {
      const out = runSim20Id(id, project);
      setResult({
        id,
        summary: out?.summary ?? `${id} produced no result.`,
        note: out?.details.join(" · ") ?? "",
      });
    },
    [project],
  );

  const executePlan = useCallback(() => {
    const workflow = executeStudioPlan(project, { maxSteps: 12 });
    setResult({
      id: "S1000",
      summary: `Studio control center: executed ${workflow.executed} steps, skipped ${workflow.skipped}, cancelled ${workflow.cancelled ? "yes" : "no"}, ${workflow.errors.length} issues.`,
      note: workflow.results
        .map((step) => `${step.feature}: ${step.message.slice(0, 48)}`)
        .join(" · "),
    });
  }, [project]);

  return (
    <div className="rounded-xl border border-white/10 bg-black/30 p-2 text-white">
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-white/50">
        <span className="text-sky-200/80">Stage 20 · S976–S1000</span>
        <span>
          {checks.filter((check) => check.ok).length}/{checks.length} prerequisites
        </span>
        <span>plan {plan.length} steps</span>
        <span>{phys.cache.frames.length} cache frames</span>
        <span>{vfx.wind.speed}% wind</span>
        <button
          type="button"
          onClick={() => setPlanOpen((open) => !open)}
          className="rounded border border-white/15 px-1.5 py-0.5 text-[10px] text-white/60 hover:text-white"
        >
          {planOpen ? "Hide plan" : "Show plan"}
        </button>
      </div>

      {planOpen ? (
        <ol className="mb-2 grid gap-0.5 rounded-lg border border-white/10 bg-black/30 p-2 font-mono text-[10px] text-white/60 sm:grid-cols-2">
          {plan.map((step) => (
            <li key={`${step.order}-${step.feature}`}>
              {step.order}. {step.feature} · {step.label}{" "}
              <span className={step.permitted ? "text-emerald-300/80" : "text-amber-300/80"}>
                {step.permitted ? "ready" : (step.reason ?? "blocked")}
              </span>
            </li>
          ))}
        </ol>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        <Section title="Smoke, cloth & fluid">
          <Field
            label="Smoke buoyancy"
            value={sim.smoke.buoyancy}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.smoke.buoyancy = v))}
          />
          <Field
            label="Fire velocity"
            value={sim.smoke.velocity}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.smoke.velocity = v))}
          />
          <Field
            label="Cloth rest stiffness"
            value={sim.cloth.restStiffness}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.cloth.restStiffness = v))}
          />
          <Field
            label="Cloth rest gravity"
            value={sim.cloth.restGravity}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.cloth.restGravity = v))}
          />
          <Field
            label="Ocean bands"
            value={sim.ocean.bands}
            min={1}
            max={8}
            onChange={(v) => write((s) => void (s.ocean.bands = v))}
          />
          <Field
            label="Choppiness"
            value={sim.ocean.choppiness}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.ocean.choppiness = v))}
          />
          <RunButtons ids={["S976", "S981", "S982", "S990", "S991", "S992"]} onRun={run} />
        </Section>

        <Section title="Crowd, debris & fracture">
          <Field
            label="Nav cell size"
            value={sim.nav.cellSize}
            min={0.5}
            max={3}
            step={0.1}
            onChange={(v) => write((s) => void (s.nav.cellSize = v))}
          />
          <Field
            label="Nav inflate"
            value={sim.nav.inflate}
            min={0}
            max={2}
            step={0.05}
            onChange={(v) => write((s) => void (s.nav.inflate = v))}
          />
          <Field
            label="Debris bounce"
            value={sim.debris.restitution}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.debris.restitution = v))}
          />
          <Field
            label="Debris friction"
            value={sim.debris.friction}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.debris.friction = v))}
          />
          <Field
            label="Fracture seeds"
            value={sim.fracture.seeds}
            min={2}
            max={24}
            onChange={(v) => write((s) => void (s.fracture.seeds = v))}
          />
          <Field
            label="Formation spacing"
            value={sim.crowd.spacing}
            min={0.1}
            max={3}
            step={0.05}
            onChange={(v) => write((s) => void (s.crowd.spacing = v))}
          />
          <div className="flex items-center justify-between text-[11px] text-white/60">
            Formation
            <select
              value={sim.crowd.formation}
              onChange={(event) =>
                write(
                  (s) => void (s.crowd.formation = event.target.value === "grid" ? "grid" : "ring"),
                )
              }
              className="rounded border border-white/10 bg-black/50 px-1 text-[10px]"
            >
              <option value="ring">ring</option>
              <option value="grid">grid</option>
            </select>
          </div>
          <RunButtons ids={["S977", "S978", "S984", "S985", "S993", "S994"]} onRun={run} />
        </Section>

        <Section title="Audio, cache & physics">
          <Field
            label="Audio material"
            value={sim.audio.material}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.audio.material = v))}
          />
          <Field
            label="Audio post-VFX"
            value={sim.audio.postVfx}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.audio.postVfx = v))}
          />
          <Field
            label="Audio animation"
            value={sim.audio.animation}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.audio.animation = v))}
          />
          <Field
            label="Benchmark frames"
            value={sim.cache.benchmarkFrames}
            min={4}
            max={60}
            onChange={(v) => write((s) => void (s.cache.benchmarkFrames = v))}
          />
          <Field
            label="Cache storage cap"
            value={sim.cache.storageCap}
            min={1}
            max={120}
            onChange={(v) => write((s) => void (s.cache.storageCap = v))}
          />
          <Field
            label="Density"
            value={sim.physics.density}
            min={0.1}
            max={20}
            step={0.1}
            onChange={(v) => write((s) => void (s.physics.density = v))}
          />
          <Field
            label="Turbulence"
            value={vfx.wind.turbulence}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) =>
              write(
                () => undefined,
                (copy) => void (vfxOf(copy as never).wind.turbulence = v),
              )
            }
          />
          <Field
            label="Turbulence Hz"
            value={sim.wind.turbulenceHz}
            min={0.1}
            max={20}
            step={0.1}
            onChange={(v) => write((s) => void (s.wind.turbulenceHz = v))}
          />
          <Field
            label="Blast scale"
            value={sim.blast.pressureScale}
            min={10}
            max={300}
            suffix="%"
            onChange={(v) => write((s) => void (s.blast.pressureScale = v))}
          />
          <RunButtons ids={["S979", "S980", "S983", "S986", "S987", "S988", "S989"]} onRun={run} />
        </Section>

        <Section title="Engines & animation">
          <p className="text-[10px] leading-relaxed text-white/45">
            These re-enter the shared cloth, fluid, smoke, crowd, fracture, audio and cache solvers
            with the current project data.
          </p>
          <RunButtons ids={["S995", "S996", "S997", "S998"]} onRun={run} />
        </Section>

        <Section title="Master systems">
          <p className="text-[10px] leading-relaxed text-white/45">
            S999 orders and runs the registered simulation systems. S1000 validates prerequisites,
            builds a plan and executes permitted steps on request. Neither writes project data on
            its own.
          </p>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => run("S999")}
              className="rounded bg-sky-500/30 px-2 py-0.5 text-[10px] text-white hover:bg-sky-500/50"
            >
              Run simulation hub
            </button>
            <button
              type="button"
              onClick={executePlan}
              className="rounded bg-emerald-500/25 px-2 py-0.5 text-[10px] text-white hover:bg-emerald-500/45"
            >
              Execute studio plan
            </button>
          </div>
          <RunButtons ids={["S999", "S1000"]} onRun={run} />
          <p className="font-mono text-[10px] text-white/40">
            {checks.map((check) => `${check.name}:${check.ok ? "ok" : "missing"}`).join(" · ")}
          </p>
        </Section>

        <Section title="Last result">
          <p className="text-[11px] leading-relaxed text-white/80">
            {result ? result.summary : "Pick a tool to run it against the open project."}
          </p>
          {result?.note ? (
            <p className="max-h-24 overflow-y-auto text-[10px] text-amber-200/70">{result.note}</p>
          ) : null}
          {result ? (
            <p className="font-mono text-[10px] text-white/40">
              {result.id} · {SIM20_ROWS.find((row) => row.id === result.id)?.original}
            </p>
          ) : null}
        </Section>
      </div>
    </div>
  );
}
