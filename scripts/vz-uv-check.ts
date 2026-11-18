/**
 * Verification harness for the S1104, S1107, S1141, S1142 UV/retopo tools.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-uv-check.ts --bundle --platform=node \
 *     --format=esm --outfile=/tmp/vzuv.mjs --log-level=error && node /tmp/vzuv.mjs
 */
const memory = new Map<string, string>();
const win = {
  localStorage: {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => void memory.set(k, v),
    removeItem: (k: string) => void memory.delete(k),
    key: (i: number) => [...memory.keys()][i] ?? null,
    get length() {
      return memory.size;
    },
  },
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
};
(globalThis as unknown as { window: unknown }).window = win;
(globalThis as unknown as { localStorage: unknown }).localStorage = win.localStorage;

const { runUvId, hasUvRunner, VZ_UV_IDS } = await import("../src/lib/vz-uv/stage");
const { runFeature } = await import("../src/lib/vz/run");
const { VZ_FEATURES } = await import("../src/lib/vz/registry");

let passed = 0;
const failures: string[] = [];
const check = (name: string, condition: boolean, detail = "") => {
  if (condition) passed++;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const required: Record<string, string[]> = {
  S1104: ["Edge-flow seam placement", "edges scored", "seam loops", "flow turn"],
  S1107: ["Seam bleed", "gutter px", "filled", "cross-island bleed 0 px"],
  S1141: ["Low-poly export", "budget 160", "UV island", "OBJ+MTL"],
  S1142: ["Edge-flow quality", "regular grid", "jittered grid", "corner error"],
};

const messages: Record<string, string> = {};
for (const id of VZ_UV_IDS) {
  check(`${id} registered with runner`, hasUvRunner(id));
  const direct = runUvId(id);
  check(`${id} engine runs`, direct !== null && direct.ok, direct?.message.slice(0, 140));
  const message = direct?.message ?? "";
  messages[id] = message;
  for (const token of required[id] ?? []) {
    check(`${id} reports "${token}"`, message.includes(token), message.slice(0, 200));
  }
  const dispatched = runFeature(id);
  check(`${id} dispatches through runFeature`, dispatched.ok, dispatched.message.slice(0, 140));
  check(`${id} dispatcher matches engine`, dispatched.message === message);
  const row = VZ_FEATURES.find((f) => f.id === id);
  check(`${id} registry status is done`, row?.status === "done", row?.status);
}

// S1104: seams must actually chain into multi-edge loops, not isolated edges.
const seam = messages.S1104 ?? "";
const loops = Number(/into (\d+) seam loops/.exec(seam)?.[1] ?? 0);
const total = Number(/(\d+) units total/.exec(seam)?.[1] ?? 0);
const longest = Number(/longest (\d+\.\d+)/.exec(seam)?.[1] ?? 0);
check("S1104 grows multi-edge chains", loops > 0 && total > 0 && longest > 1);

// S1107: no bleed may cross the island midline.
check(
  "S1107 has zero cross-island bleed",
  /cross-island bleed 0 px/.test(seam === "" ? "" : (messages.S1107 ?? "")),
);
const filled = Number(/(\d+) filled over/.exec(messages.S1107 ?? "")?.[1] ?? 0);
check("S1107 fills part of the gutter", filled > 0 && filled < 48 * 48);

// S1141: triangle budget and a clean manifold result.
const tris = Number(/→ (\d+) tris/.exec(messages.S1141 ?? "")?.[1] ?? 0);
check("S1141 reaches the triangle budget", tris > 0 && tris <= 160);
check("S1141 exports no non-manifold edges", / 0 non-manifold/.test(messages.S1141 ?? ""));

// S1142: the score must fall when the grid is jittered.
const scores = [...(messages.S1142 ?? "").matchAll(/(\d+\.\d+)\/100/g)].map((m) => Number(m[1]));
check("S1142 scores both meshes", scores.length === 2, JSON.stringify(scores));
check("S1142 clean grid outscores jittered grid", (scores[0] ?? 0) > (scores[1] ?? 0) + 5);

console.log(`\n${passed} passed / ${failures.length} failed`);
for (const f of failures) console.log(`  ✗ ${f}`);
for (const id of VZ_UV_IDS) console.log(`  ${id}: ${messages[id]}`);
if (failures.length) process.exit(1);
