/**
 * Dispatchers for the planned S446–S500 simulation ids.
 *
 * Each handler runs a real CPU solver from `engine.ts` and reports measured
 * output: stretch, plume height, separation, path length, bounce count,
 * pressure. Nothing here claims a GPU pipeline or volumetric renderer.
 */
import * as s from "./engine";

export type Sim2Run = { ok: boolean; message: string };

const f = (n: number, d = 2): string => Number(n.toFixed(d)).toString();
const pct = (n: number): string => `${f(n * 100, 1)}%`;

export const SIM2_IDS = [
  "S446",
  "S447",
  "S448",
  "S449",
  "S450",
  "S456",
  "S457",
  "S458",
  "S459",
  "S465",
  "S466",
  "S467",
  "S468",
  "S472",
  "S473",
  "S474",
  "S475",
  "S480",
  "S481",
  "S482",
  "S483",
  "S484",
  "S488",
  "S489",
  "S491",
  "S496",
  "S497",
  "S498",
] as const;

/** Whether a real simulation solver answers this id. */
export function hasSim2Runner(id: string): boolean {
  return (SIM2_IDS as readonly string[]).includes(id);
}

export function runSim2Id(id: string): Sim2Run | null {
  if (!(SIM2_IDS as readonly string[]).includes(id)) return null;
  try {
    switch (id) {
      case "S446": {
        const cloth = s.clothSprings(8, 8, 60);
        const hair = s.hairStrands(6, 10, 40);
        const fur = s.furShells(6, 96, 0.7);
        return {
          ok: true,
          message: `Cloth ${cloth.positions.length} nodes: max stretch ${pct(cloth.maxStretch)}, sag ${f(cloth.sag, 3)}u. Hair ${hair.strands} strands: tip ${f(hair.tipDisplacement, 3)}u, length error ${f(hair.maxLengthError, 4)}u. Fur ${fur.shells} shells: offset ${f(fur.meanOffset, 3)}u.`,
        };
      }
      case "S447": {
        const waves = s.gerstnerWaves(2.4, 64);
        return {
          ok: true,
          message: `Ocean surface: ${waves.heights.length} samples, max height ${f(waves.maxHeight, 3)}u, max slope ${f(waves.maxSlope, 2)}, foam ${pct(waves.foam)} of the surface.`,
        };
      }
      case "S448": {
        const smoke = s.smokeField(24, 40, 1.2);
        const fire = s.fireParticles(240, 60);
        return {
          ok: true,
          message: `Smoke plume reaches ${pct(smoke.plumeHeight)} of the domain (mass ${f(smoke.mass, 1)}); fire particles peak ${f(fire.plumeHeight, 2)}u at ${Math.round(fire.meanTemperature)}K mean.`,
        };
      }
      case "S449": {
        const crowd = s.crowdSim(24, 220);
        return {
          ok: true,
          message: `Crowd of 24 agents: ${crowd.arrived} arrived at step ${crowd.arrival}, min separation ${f(crowd.minSeparation, 3)}u, mean speed ${f(crowd.meanSpeed, 3)}u/s.`,
        };
      }
      case "S450": {
        const frac = s.fracture(4, 1);
        const debris = s.debrisSim(40, 90, 0.35);
        return {
          ok: true,
          message: `Destruction: ${frac.fragments} fragments (volume ${f(frac.volume, 3)}), ${debris.bounces} debris bounces, ${debris.resting} pieces at rest.`,
        };
      }
      case "S456": {
        const fluid = s.fluidVelocity(16, 40, 0.05);
        return {
          ok: true,
          message: `Velocity field: max ${f(fluid.maxVelocity, 3)}u/s, mean ${f(fluid.meanVelocity, 3)}, divergence ${f(fluid.divergence, 4)}, energy retained ${pct(fluid.decay)}.`,
        };
      }
      case "S457": {
        const fire = s.fireParticles(240, 60);
        return {
          ok: true,
          message: `Fire particles: ${240} live embers with ${fire.cooled} cooling cycles, plume ${f(fire.plumeHeight, 2)}u, hottest ${Math.round(fire.hottest)}K.`,
        };
      }
      case "S458": {
        const path = s.findGridPath(16);
        return {
          ok: true,
          message: `Crowd pathfinding around ${path.blocked} blocked cells: path of ${path.path.length} nodes, length ${f(path.length, 1)}u, ${path.expanded} nodes expanded.`,
        };
      }
      case "S459": {
        const frac = s.fracture(5, 1);
        return {
          ok: true,
          message: `Fracture generator: ${frac.fragments} cells from a 5×5×5 split, largest fragment ${f(frac.largest, 4)}u³, mass conservation ${pct(frac.massConserved)}.`,
        };
      }
      case "S465": {
        const water = s.shallowWater(32, 80);
        return {
          ok: true,
          message: `Shallow-water sim on a 32² grid: peak amplitude ${f(water.maxAmplitude, 3)}, energy ${f(water.energy, 3)}, wave speed ${f(water.speed, 1)}u/s.`,
        };
      }
      case "S466": {
        const smoke = s.smokeField(24, 40, 1.2);
        let peak = 0;
        for (const value of smoke.density) peak = Math.max(peak, value);
        return {
          ok: true,
          message: `Smoke density field: mean ${f(smoke.meanDensity, 3)}, peak ${f(peak, 3)}, plume ${pct(smoke.plumeHeight)}.`,
        };
      }
      case "S467": {
        const states = s.crowdStates(20, 60);
        return {
          ok: true,
          message: `Crowd state machine: ${states.transitions} transitions, ${states.seeking} seeking, ${states.arrived} arrived, ${states.idle} idle.`,
        };
      }
      case "S468": {
        const collapse = s.structuralCollapse(12, 1.4, 1);
        return {
          ok: true,
          message: `Structure collapse: ${collapse.collapsed} of 12 blocks failed in ${collapse.cascade} cascade step(s), ${collapse.standing} standing, final load factor ${f(collapse.loadFactor, 2)}.`,
        };
      }
      case "S472": {
        const tension = s.surfaceTension(64, 0.4);
        return {
          ok: true,
          message: `Surface tension: ${tension.paired} cohesive pairs at ${f(tension.cohesion, 3)} mean strength, droplet radius ${f(tension.dropletRadius, 3)}u, pressure ${f(tension.pressure, 3)}.`,
        };
      }
      case "S473": {
        const sparks = s.sparks(120, 50);
        return {
          ok: true,
          message: `Sparks: ${sparks.alive} of 120 alive after 50 steps, mean throw ${f(sparks.meanDistance, 2)}u, max ${f(sparks.maxDistance, 2)}u.`,
        };
      }
      case "S474": {
        const crowd = s.crowdSim(20, 220);
        const path = s.findGridPath(16);
        return {
          ok: true,
          message: `Obstacle avoidance: ${crowd.arrived} agents routed, min separation ${f(crowd.minSeparation, 3)}u, grid route ${f(path.length, 1)}u around ${path.blocked} blocked cells.`,
        };
      }
      case "S475": {
        const debris = s.debrisSim(48, 100, 0.4);
        return {
          ok: true,
          message: `Debris: ${48} pieces, ${debris.bounces} bounces, peak height ${f(debris.maxHeight, 2)}u, residual energy ${f(debris.energy, 3)}.`,
        };
      }
      case "S480": {
        const hair = s.hairStrands(8, 12, 50);
        return {
          ok: true,
          message: `Hair strands: ${hair.strands} strands × 12 segments, tip displacement ${f(hair.tipDisplacement, 3)}u, stretch error ${f(hair.maxLengthError, 5)}u.`,
        };
      }
      case "S481": {
        const visc = s.viscosityDecay(30, 0.15);
        return {
          ok: true,
          message: `Viscosity diffusion: velocity spread ${f(visc.initialSpread, 3)} → ${f(visc.finalSpread, 3)} (${pct(visc.decay)} retained), mean ${f(visc.mean, 3)}.`,
        };
      }
      case "S482": {
        const smoke = s.smokeField(24, 40, 1.2);
        const halfLife = Math.log(0.5) / Math.log(1 - smoke.dissipation);
        return {
          ok: true,
          message: `Smoke dissipation ${smoke.dissipation}/step → density half-life ${f(halfLife, 1)} frames; plume ${pct(smoke.plumeHeight)}.`,
        };
      }
      case "S483": {
        const crowd = s.crowdSim(24, 220);
        return {
          ok: true,
          message: `Target seeking: ${crowd.arrived} of 24 agents reached the goal by step ${crowd.arrival}, path length ${f(crowd.pathLength, 1)}u.`,
        };
      }
      case "S484": {
        const frac = s.fracture(4, 1.05);
        return {
          ok: true,
          message: `Fracture strength test: ${frac.broken} of ${frac.fragments} fragments exceed the strength threshold at 1.05× load, volume ${f(frac.volume, 3)}.`,
        };
      }
      case "S488": {
        const waves = s.gerstnerWaves(3.1, 64);
        return {
          ok: true,
          message: `Ocean foam: ${pct(waves.foam)} coverage from slope above 0.45, max slope ${f(waves.maxSlope, 2)}, height ${f(waves.maxHeight, 3)}u.`,
        };
      }
      case "S489": {
        const wave = s.shockwave(1, [1, 2, 4]);
        return {
          ok: true,
          message: `Shockwave: ${f(wave.pressures[0] ?? 0, 2)} Pa at 1u, ${f(wave.pressures[1] ?? 0, 2)} Pa at 2u, ${f(wave.pressures[2] ?? 0, 2)} Pa at 4u (impedance ${Math.round(wave.impedance)}).`,
        };
      }
      case "S491": {
        const debris = s.debrisSim(40, 120, 0.45);
        return {
          ok: true,
          message: `Debris collisions: ${debris.bounces} ground contacts, ${debris.resting} pieces resting, peak ${f(debris.maxHeight, 2)}u.`,
        };
      }
      case "S496": {
        const fur = s.furShells(8, 128, 0.55);
        return {
          ok: true,
          message: `Fur shells: ${fur.shells} layers over 128 roots, mean offset ${f(fur.meanOffset, 3)}u, max bend ${f(fur.maxBend, 3)}u.`,
        };
      }
      case "S497": {
        const fluid = s.fluidBoundary(48, 60);
        return {
          ok: true,
          message: `Fluid collisions: ${fluid.resolved} boundary contacts resolved, max penetration ${f(fluid.maxPenetration, 4)}u, ${fluid.inside} particles inside, kinetic ${f(fluid.kinetic, 2)}.`,
        };
      }
      case "S498": {
        const fire = s.fireParticles(240, 60);
        const cool = s.blackbody(900);
        const hot = s.blackbody(1700);
        return {
          ok: true,
          message: `Flame colour at ${Math.round(fire.meanTemperature)}K → ${s.blackbody(fire.meanTemperature).hex}; heat ramp ${cool.hex} (900K) to ${hot.hex} (1700K).`,
        };
      }
      default:
        return null;
    }
  } catch (error) {
    return { ok: false, message: `Simulation solver failed: ${(error as Error).message}` };
  }
}
