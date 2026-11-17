/**
 * S926–S975 — Stage 19 simulation workspace.
 *
 * One connected panel over the existing project physics data. Every slider is
 * an input to a Stage 19 engine, and every "run" button executes that ID's real
 * operation and prints the measured result. Nothing here is decorative.
 */
import { useCallback, useMemo, useState } from "react";
import type { AnimProject } from "@/lib/animation-studio/types";
import { PROJECT_UPDATED_EVENT, readProject, writeProject } from "@/lib/vz-batch4/context";
import { physOf } from "@/lib/vz-phys/settings";
import { sceneObjects } from "@/lib/vz-sim/extra19";
import { SIM19_ROWS } from "@/lib/vz-sim/catalogue19";
import { runSim19Id } from "@/lib/vz-sim/stage19";
import { sim19Of, type Sim19Settings } from "@/lib/vz-sim/settings19";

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
      className="mt-0.5 w-full accent-fuchsia-400"
    />
  </label>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="rounded-lg border border-white/10 bg-white/[0.02] p-2">
    <h3 className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-fuchsia-300/70">
      {title}
    </h3>
    <div className="grid gap-1.5">{children}</div>
  </section>
);

const RunButtons = ({ ids, onRun }: { ids: string[]; onRun: (id: string) => void }) => (
  <div className="flex flex-wrap gap-1">
    {ids.map((id) => {
      const row = SIM19_ROWS.find((entry) => entry.id === id);
      return (
        <button
          key={id}
          type="button"
          onClick={() => onRun(id)}
          title={row?.original ?? id}
          className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white/70 hover:bg-fuchsia-500/30"
        >
          {id}
        </button>
      );
    })}
  </div>
);

export function VzSim19Studio({
  project,
  onStatus,
}: {
  project: AnimProject;
  onStatus?: (text: string) => void;
}) {
  const [result, setResult] = useState<{ id: string; summary: string; note: string } | null>(null);
  const sim = useMemo(() => sim19Of(project as never), [project]);
  const phys = useMemo(() => physOf(project as never), [project]);
  const objects = useMemo(() => sceneObjects(project), [project]);
  const agents = Math.round(sim.crowd.density);

  const write = useCallback(
    (mutate: (target: Sim19Settings) => void) => {
      const fresh = readProject(project.meta.id) ?? project;
      const copy = JSON.parse(JSON.stringify(fresh)) as AnimProject;
      mutate(sim19Of(copy as never));
      writeProject(copy);
      onStatus?.(`Saved ${copy.meta.name}`);
      window.dispatchEvent(new Event(PROJECT_UPDATED_EVENT));
    },
    [onStatus, project],
  );

  const run = useCallback(
    (id: string) => {
      const out = runSim19Id(id, project);
      setResult({
        id,
        summary: out?.summary ?? `${id} produced no result.`,
        note: out?.details.join(" · ") ?? "",
      });
    },
    [project],
  );

  return (
    <div className="rounded-xl border border-white/10 bg-black/30 p-2 text-white">
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-white/50">
        <span className="text-fuchsia-200/80">Stage 19 · S926–S975</span>
        <span>{objects.length} objects</span>
        <span>frame {phys.frame}</span>
        <span>{phys.cache.frames.length} cache frames</span>
        <span>{agents} agents</span>
        <span>{project.characters.length} rigs</span>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <Section title="Fur & cloth">
          <Field
            label="Strands"
            value={sim.fur.strands}
            min={4}
            max={64}
            onChange={(v) => write((s) => void (s.fur.strands = v))}
          />
          <Field
            label="Segments"
            value={sim.fur.segments}
            min={2}
            max={12}
            onChange={(v) => write((s) => void (s.fur.segments = v))}
          />
          <Field
            label="Fur stiffness"
            value={sim.fur.stiffness}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.fur.stiffness = v))}
          />
          <Field
            label="Collision strength"
            value={sim.fur.collisions}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.fur.collisions = v))}
          />
          <Field
            label="Bending"
            value={sim.cloth.bending}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.cloth.bending = v))}
          />
          <Field
            label="Subdivision"
            value={sim.cloth.subdivision}
            min={4}
            max={16}
            onChange={(v) => write((s) => void (s.cloth.subdivision = v))}
          />
          <Field
            label="Self-collision"
            value={sim.cloth.selfCollision}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.cloth.selfCollision = v))}
          />
          <Field
            label="Pin strength"
            value={sim.cloth.pinStrength}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.cloth.pinStrength = v))}
          />
          <Field
            label="Tension"
            value={sim.cloth.tension}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.cloth.tension = v))}
          />
          <RunButtons ids={["S926", "S933", "S942", "S949", "S958", "S965", "S974"]} onRun={run} />
        </Section>

        <Section title="Fluid, water & weather">
          <Field
            label="Boundary"
            value={sim.fluid.boundary}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.fluid.boundary = v))}
          />
          <Field
            label="Pressure"
            value={sim.fluid.pressure}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.fluid.pressure = v))}
          />
          <Field
            label="Viscosity"
            value={sim.fluid.viscosityCoefficient}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.fluid.viscosityCoefficient = v))}
          />
          <Field
            label="Splash strength"
            value={sim.fluid.splash}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.fluid.splash = v))}
          />
          <Field
            label="Resolution"
            value={sim.fluid.resolution}
            min={12}
            max={48}
            onChange={(v) => write((s) => void (s.fluid.resolution = v))}
          />
          <Field
            label="Wave height"
            value={sim.water.waveHeight}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.water.waveHeight = v))}
          />
          <Field
            label="Wave scale"
            value={sim.water.waveScale}
            min={25}
            max={300}
            suffix="%"
            onChange={(v) => write((s) => void (s.water.waveScale = v))}
          />
          <Field
            label="Reflection"
            value={sim.water.reflection}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.water.reflection = v))}
          />
          <Field
            label="Foam density"
            value={sim.water.foamDensity}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.water.foamDensity = v))}
          />
          <Field
            label="Rain density"
            value={sim.water.rainDensity}
            min={10}
            max={600}
            onChange={(v) => write((s) => void (s.water.rainDensity = v))}
          />
          <Field
            label="Snow density"
            value={sim.water.snowDensity}
            min={10}
            max={600}
            onChange={(v) => write((s) => void (s.water.snowDensity = v))}
          />
          <RunButtons
            ids={["S927", "S934", "S941", "S943", "S950", "S959", "S966", "S973", "S975"]}
            onRun={run}
          />
        </Section>

        <Section title="Fire, smoke & debris">
          <Field
            label="Temperature"
            value={sim.fire.temperature}
            min={1000}
            max={6000}
            suffix=" K"
            onChange={(v) => write((s) => void (s.fire.temperature = v))}
          />
          <Field
            label="Colour shift"
            value={sim.fire.colorShift}
            min={-100}
            max={100}
            onChange={(v) => write((s) => void (s.fire.colorShift = v))}
          />
          <Field
            label="Fire light"
            value={sim.fire.light}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.fire.light = v))}
          />
          <Field
            label="Particle velocity"
            value={sim.fire.velocity}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.fire.velocity = v))}
          />
          <Field
            label="Smoke dissipation"
            value={sim.fire.dissipation}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.fire.dissipation = v))}
          />
          <Field
            label="Debris scale"
            value={sim.debris.scale}
            min={10}
            max={300}
            suffix="%"
            onChange={(v) => write((s) => void (s.debris.scale = v))}
          />
          <Field
            label="Debris mass"
            value={sim.debris.mass}
            min={0.1}
            max={5}
            step={0.1}
            onChange={(v) => write((s) => void (s.debris.mass = v))}
          />
          <Field
            label="Debris gravity"
            value={sim.debris.gravity}
            min={0}
            max={40}
            step={0.1}
            onChange={(v) => write((s) => void (s.debris.gravity = v))}
          />
          <Field
            label="Debris lifetime"
            value={sim.debris.lifetime}
            min={6}
            max={240}
            suffix="f"
            onChange={(v) => write((s) => void (s.debris.lifetime = v))}
          />
          <Field
            label="Impact strength"
            value={sim.debris.impact}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.debris.impact = v))}
          />
          <RunButtons
            ids={[
              "S928",
              "S930",
              "S935",
              "S937",
              "S944",
              "S946",
              "S951",
              "S953",
              "S960",
              "S962",
              "S967",
              "S969",
            ]}
            onRun={run}
          />
        </Section>

        <Section title="Crowd, audio & cache">
          <Field
            label="Agents"
            value={sim.crowd.density}
            min={4}
            max={120}
            onChange={(v) => write((s) => void (s.crowd.density = v))}
          />
          <Field
            label="Gait sync"
            value={sim.crowd.gaitSync}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.crowd.gaitSync = v))}
          />
          <Field
            label="Agent radius"
            value={sim.crowd.radius}
            min={0.1}
            max={2}
            step={0.02}
            onChange={(v) => write((s) => void (s.crowd.radius = v))}
          />
          <Field
            label="Waypoints"
            value={sim.crowd.waypoints}
            min={1}
            max={8}
            onChange={(v) => write((s) => void (s.crowd.waypoints = v))}
          />
          <Field
            label="Velocity"
            value={sim.crowd.velocity}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.crowd.velocity = v))}
          />
          <Field
            label="Perception"
            value={sim.crowd.perception}
            min={0.2}
            max={4}
            step={0.1}
            onChange={(v) => write((s) => void (s.crowd.perception = v))}
          />
          <Field
            label="Emotion sensitivity"
            value={sim.crowd.emotion}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.crowd.emotion = v))}
          />
          <Field
            label="Camera shake"
            value={sim.audio.shake}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.audio.shake = v))}
          />
          <Field
            label="Audio zoom"
            value={sim.audio.focal}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.audio.focal = v))}
          />
          <Field
            label="Audio particles"
            value={sim.audio.particles}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.audio.particles = v))}
          />
          <Field
            label="Audio rig"
            value={sim.audio.rig}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.audio.rig = v))}
          />
          <Field
            label="Audio deform"
            value={sim.audio.deformation}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.audio.deformation = v))}
          />
          <Field
            label="Viseme"
            value={sim.audio.viseme}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.audio.viseme = v))}
          />
          <Field
            label="Cache speed"
            value={sim.cache.speed}
            min={10}
            max={400}
            suffix="%"
            onChange={(v) => write((s) => void (s.cache.speed = v))}
          />
          <Field
            label="Range start"
            value={sim.cache.rangeStart}
            min={1}
            max={Math.max(1, phys.cache.frames.length)}
            onChange={(v) => write((s) => void (s.cache.rangeStart = v))}
          />
          <Field
            label="Range end"
            value={sim.cache.rangeEnd}
            min={1}
            max={Math.max(1, phys.cache.frames.length)}
            onChange={(v) => write((s) => void (s.cache.rangeEnd = v))}
          />
          <RunButtons
            ids={[
              "S929",
              "S931",
              "S932",
              "S936",
              "S938",
              "S939",
              "S945",
              "S947",
              "S948",
              "S952",
              "S954",
              "S955",
              "S961",
              "S963",
              "S964",
              "S968",
              "S970",
              "S971",
            ]}
            onRun={run}
          />
        </Section>
      </div>

      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <Section title="Physics, wind & rig">
          <Field
            label="Sub-steps"
            value={sim.physics.substeps}
            min={1}
            max={16}
            onChange={(v) => write((s) => void (s.physics.substeps = v))}
          />
          <Field
            label="Gravity"
            value={sim.physics.gravity}
            min={0}
            max={40}
            step={0.1}
            onChange={(v) => write((s) => void (s.physics.gravity = v))}
          />
          <Field
            label="Wind X"
            value={sim.physics.windX}
            min={-2}
            max={2}
            step={0.05}
            onChange={(v) => write((s) => void (s.physics.windX = v))}
          />
          <Field
            label="Wind Y"
            value={sim.physics.windY}
            min={-1}
            max={1}
            step={0.05}
            onChange={(v) => write((s) => void (s.physics.windY = v))}
          />
          <Field
            label="Wind Z"
            value={sim.physics.windZ}
            min={-2}
            max={2}
            step={0.05}
            onChange={(v) => write((s) => void (s.physics.windZ = v))}
          />
          <Field
            label="Blast strength"
            value={sim.explosion.strength}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => write((s) => void (s.explosion.strength = v))}
          />
          <Field
            label="Blast radius"
            value={sim.explosion.radius}
            min={0.5}
            max={10}
            step={0.1}
            onChange={(v) => write((s) => void (s.explosion.radius = v))}
          />
          <RunButtons ids={["S940", "S956", "S957", "S972"]} onRun={run} />
        </Section>

        <Section title="Last result">
          <p className="text-[11px] leading-relaxed text-white/80">
            {result
              ? result.summary
              : "Pick a tool above to run it. Results are measured from the current project state."}
          </p>
          {result?.note ? <p className="text-[10px] text-amber-200/70">{result.note}</p> : null}
          {result ? (
            <p className="font-mono text-[10px] text-white/40">
              {result.id} · {SIM19_ROWS.find((row) => row.id === result.id)?.original}
            </p>
          ) : null}
          <p className="text-[10px] text-white/35">
            Cache tools only clear or index cache frames; meshes, rigs and assets are never touched.
          </p>
        </Section>
      </div>
    </div>
  );
}
