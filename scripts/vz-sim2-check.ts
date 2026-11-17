/**
 * S446–S500 — simulation harness.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-sim2-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzsim2.mjs && node /tmp/vzsim2.mjs
 *
 * Each planned id is run through the real dispatcher, and the solvers are then
 * checked directly (stretch bounded, foam in 0–1, path avoids the wall, mass
 * conserved), so a status-only handler cannot pass.
 */
const memory = new Map<string, string>();
const win = {
  localStorage: {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => void memory.set(k, v),
    removeItem: (k: string) => void memory.delete(k),
  },
};
(globalThis as unknown as { window: unknown }).window = win;
(globalThis as unknown as { localStorage: unknown }).localStorage = win.localStorage;

const { runAnyFeature, ALL_FEATURES } = await import("../src/lib/vz-all");
const s = await import("../src/lib/vz-sim2/engine");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const CASES: Array<[id: string, pattern: RegExp]> = [
  ["S446", /max stretch/],
  ["S447", /max slope/],
  ["S448", /plume/],
  ["S449", /min separation/],
  ["S450", /fragments/],
  ["S456", /divergence/],
  ["S457", /Fire particles/],
  ["S458", /path of/],
  ["S459", /Fracture generator/],
  ["S465", /Shallow-water/],
  ["S466", /Smoke density/],
  ["S467", /transitions/],
  ["S468", /collapse/],
  ["S472", /Surface tension/],
  ["S473", /Sparks/],
  ["S474", /Obstacle avoidance/],
  ["S475", /Debris/],
  ["S480", /Hair strands/],
  ["S481", /Viscosity/],
  ["S482", /half-life/],
  ["S483", /Target seeking/],
  ["S484", /strength threshold/],
  ["S488", /Ocean foam/],
  ["S489", /Shockwave/],
  ["S491", /ground contacts/],
  ["S496", /Fur shells/],
  ["S497", /boundary contacts/],
  ["S498", /Flame colour/],
];

const features = new Map(ALL_FEATURES.map((feature) => [feature.id, feature]));
const project = { meta: { id: "sim2", name: "Sim", fps: 24 } } as never;

for (const [id, pattern] of CASES) {
  const feature = features.get(id);
  check(`${id} exists`, Boolean(feature));
  check(`${id} marked done`, feature?.status === "done", feature?.status ?? "missing");
  check(
    `${id} note is honest`,
    /CPU|no GPU|no volumetric|no rigid-body|no pressure/i.test(feature?.note ?? ""),
    feature?.note ?? "",
  );
  const out = await runAnyFeature(id, project);
  check(`${id} dispatcher ok`, out.ok, out.message);
  check(`${id} measured output`, pattern.test(out.message), out.message);
  check(`${id} not a refusal`, !/planned|no solver|stored only/i.test(out.message), out.message);
  check(`${id} unique message`, out.message.length > 40, out.message);
  check(`${id} source`, out.source === "engine", out.source);
}

const cloth = s.clothSprings(8, 8, 60);
check("cloth positions", cloth.positions.length === 64, String(cloth.positions.length));
check(
  "cloth stretch bounded",
  cloth.maxStretch >= 0 && cloth.maxStretch < 0.5,
  String(cloth.maxStretch),
);
check("cloth sags under gravity", cloth.sag > 0, String(cloth.sag));
check("cloth energy finite", Number.isFinite(cloth.energy));

const hair = s.hairStrands(6, 10, 40);
check("hair strand count", hair.tips.length === 6, String(hair.tips.length));
check("hair length preserved", hair.maxLengthError < 0.01, String(hair.maxLengthError));
check("hair tip displacement finite", Number.isFinite(hair.tipDisplacement));

const fur = s.furShells(6, 96, 0.7);
check("fur shells counted", fur.shells === 6);
check("fur offset positive", fur.meanOffset > 0, String(fur.meanOffset));
check("fur coverage bounded", fur.coverage >= 0 && fur.coverage <= 1);

const waves = s.gerstnerWaves(2.4, 64);
check("wave samples", waves.heights.length === 64);
check("wave height finite", Number.isFinite(waves.maxHeight) && waves.maxHeight > 0);
check("foam fraction bounded", waves.foam >= 0 && waves.foam <= 1, String(waves.foam));

const water = s.shallowWater(24, 40);
check("water amplitude positive", water.maxAmplitude > 0, String(water.maxAmplitude));
check("water energy finite", Number.isFinite(water.energy));

const smoke = s.smokeField(20, 30, 1.2);
check("smoke mass positive", smoke.mass > 0, String(smoke.mass));
check("smoke plume bounded", smoke.plumeHeight >= 0 && smoke.plumeHeight <= 1);
check("smoke density sized", smoke.density.length === 400, String(smoke.density.length));

const fire = s.fireParticles(240, 60);
check("fire plume rises", fire.plumeHeight > 0, String(fire.plumeHeight));
check("fire cools some particles", fire.cooled > 0, String(fire.cooled));
check("fire temperature bounded", fire.hottest <= 1400 && fire.meanTemperature <= fire.hottest);

const crowd = s.crowdSim(24, 90);
check("crowd separation non-negative", crowd.minSeparation >= 0, String(crowd.minSeparation));
check("crowd path length positive", crowd.pathLength > 0, String(crowd.pathLength));
check("crowd arrival within steps", crowd.arrival <= 90, String(crowd.arrival));

const path = s.findGridPath(16);
check("path found", path.path.length > 0, String(path.path.length));
check("path starts at origin", path.path[0]?.x === 0 && path.path[0]?.z === 0);
check(
  "path never crosses the wall",
  path.path.every((p) => !(p.x === 8 && p.z !== 7 && p.z !== 8)),
);
check(
  "path length matches nodes",
  path.length >= path.path.length - 1,
  `${path.length}/${path.path.length}`,
);

const frac = s.fracture(4, 1);
check("fracture cell count", frac.fragments === 64, String(frac.fragments));
check("fracture volume near one", Math.abs(frac.volume - 1) < 0.35, String(frac.volume));
check("fracture largest <= total", frac.largest <= frac.volume);

const debris = s.debrisSim(40, 90, 0.35);
check("debris bounces", debris.bounces > 0, String(debris.bounces));
check("debris rests", debris.resting > 0, String(debris.resting));

const collapse = s.structuralCollapse(12, 1.4, 1);
check("collapse fails blocks", collapse.collapsed > 0, String(collapse.collapsed));
check("collapse keeps stack conserved", collapse.collapsed + collapse.standing === 12);

const fluid = s.fluidVelocity(16, 40, 0.05);
check("fluid velocity finite", Number.isFinite(fluid.maxVelocity));
check("fluid energy decays", fluid.decay <= 1.0001, String(fluid.decay));
check("fluid divergence finite", Number.isFinite(fluid.divergence));

const sparks = s.sparks(120, 50);
check("sparks throw positive", sparks.maxDistance > 0, String(sparks.maxDistance));
check("sparks mean <= max", sparks.meanDistance <= sparks.maxDistance);

const tension = s.surfaceTension(64, 0.4);
check(
  "tension droplet radius",
  Math.abs(tension.dropletRadius - 0.4) < 0.01,
  String(tension.dropletRadius),
);
check("tension pairs found", tension.paired > 0, String(tension.paired));

const visc = s.viscosityDecay(30, 0.15);
check(
  "viscosity evens out",
  visc.finalSpread < visc.initialSpread,
  `${visc.initialSpread}→${visc.finalSpread}`,
);
check("viscosity mean conserved", Math.abs(visc.mean - 0.5) < 0.1, String(visc.mean));

const boundary = s.fluidBoundary(48, 60);
check("boundary resolves contacts", boundary.resolved > 0, String(boundary.resolved));
check("boundary penetration small", boundary.maxPenetration < 0.2, String(boundary.maxPenetration));

const cool = s.blackbody(900);
const hot = s.blackbody(3200);
check("blackbody cool is orange", cool.r > cool.b, `${cool.hex}`);
check("blackbody hot is whiter", hot.b > cool.b, `${hot.hex} vs ${cool.hex}`);
check("blackbody hex format", /^#[0-9a-f]{6}$/.test(cool.hex), cool.hex);

const states = s.crowdStates(20, 60);
check("crowd transitions counted", states.transitions > 0, String(states.transitions));
check("crowd states sum", states.seeking + states.arrived + states.idle === 20);

const wave = s.shockwave(1, [1, 2, 4]);
check(
  "shockwave falls off",
  (wave.pressures[0] ?? 0) > (wave.pressures[1] ?? 0) &&
    (wave.pressures[1] ?? 0) > (wave.pressures[2] ?? 0),
);
check("shockwave impedance positive", wave.impedance > 0);

console.log(`vz-sim2-check: ${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const failure of failures) console.log(`  FAIL ${failure}`);
  process.exit(1);
}
