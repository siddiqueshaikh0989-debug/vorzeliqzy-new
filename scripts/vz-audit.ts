/**
 * Full-catalogue health audit for S001–S1700.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-audit.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzaudit.mjs && node /tmp/vzaudit.mjs
 *
 * Runs every id through its real dispatcher twice: once against a rich project
 * (character, rig, scene, shot, cues, assets, audio) and once against an empty
 * project. It records ok/refusal/crash per id and writes
 * artifacts/vz-audit-1700.json. It never changes a status: "done" only claims
 * the dispatcher answered on real data.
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

const { ALL_FEATURES, ALL_CATEGORIES, allStatusCounts, runAnyFeature } = await import("../src/lib/vz-all");
const { defaultScene, defaultShot, defaultRigState, defaultFace } = await import("../src/lib/animation-studio/types");
const { parseBvh, clipToPayload } = await import("../src/lib/vz-mocap/engine");
const { bindMesh } = await import("../src/lib/vz-skin/engine");
const { newObject, boxMesh, uvSphereMesh } = await import("../src/lib/animation-studio/model3d");
const { saveAnimProject } = await import("../src/lib/animation-studio/store");

const scene = defaultScene("Audit");
scene.shots = [defaultShot("Shot 1", 2), defaultShot("Shot 2", 3)];
scene.shots[0]!.characterIds = ["char_1"];
scene.shots[0]!.environment = "asset_sky";
/* A vector drawing so the drawing, frame and shape-key rows have real geometry
   to work on instead of refusing on this fixture. */
scene.shots[0]!.layers = [
  {
    id: "layer_audit_vector",
    kind: "prop",
    name: "Audit prop",
    refId: null,
    x: 50,
    y: 50,
    rotation: 0,
    scale: 1,
    opacity: 100,
    blendMode: "normal",
    color: "oklch(0.82 0.16 72)",
    text: "",
    keyframes: [],
    paths: [
      {
        id: "vec_audit_mouth",
        kind: "freeform",
        closed: true,
        color: "oklch(0.82 0.16 72)",
        strokeWidth: 3,
        filled: false,
        points: [
          { id: "pp_a1", x: 40, y: 45 },
          { id: "pp_a2", x: 50, y: 40 },
          { id: "pp_a3", x: 60, y: 45 },
          { id: "pp_a4", x: 50, y: 52 },
        ],
      },
      {
        id: "vec_audit_line",
        kind: "freeform",
        closed: false,
        color: "oklch(0.7 0.1 200)",
        strokeWidth: 2,
        filled: false,
        points: [
          { id: "pp_b1", x: 30, y: 70 },
          { id: "pp_b2", x: 45, y: 58 },
          { id: "pp_b3", x: 70, y: 66 },
        ],
      },
    ],
    visible: true,
    locked: false,
    /* Group K: depth plus 3D path anchors so S634 has a real path to lift. */
    z: -20,
  },
];
scene.shots[0]!.motionPath = {
  enabled: true,
  points: [
    { id: "mp_a1", x: 20, y: 60 },
    { id: "mp_a2", x: 50, y: 45, z: -24 },
    { id: "mp_a3", x: 78, y: 55 },
  ],
  attachedLayerId: "layer_audit_vector",
  orient: false,
  keys: [],
};
/* Group F needs real cel pixels: two painted 160×90 cels so the raster paint,
   mask, trace, inbetween and puppet rows read an actual drawing. */
const { pngDataUrl } = await import("../src/lib/vz-shade/png");
const auditCel = (y: number) => {
  const w = 160;
  const h = 90;
  const data = new Float32Array(w * h * 4);
  for (let py = 0; py < h; py += 1) {
    for (let px = 0; px < w; px += 1) {
      const ink = px > 24 && px < 136 && Math.abs(py - (h * y + Math.sin(px / 12) * 6)) < 5;
      const at = (py * w + px) * 4;
      data[at] = 0.91;
      data[at + 1] = 0.75;
      data[at + 2] = 0.39;
      data[at + 3] = ink ? 1 : 0;
    }
  }
  return { w, h, data };
};
scene.shots[0]!.drawing.frames = [
  { frame: 0, dataUrl: pngDataUrl(auditCel(0.55)), createdAt: 1 },
  { frame: 1, dataUrl: pngDataUrl(auditCel(0.45)), createdAt: 2 },
];
/* Group D needs a rig with bones and a real 3D mesh: skinning rows bind these
   vertices, so the audit fixture carries both instead of refusing. */
const auditRig = defaultRigState();
auditRig.bones = [
  { id: "bone_root", name: "root", parentId: null, x: 0, y: 0, rotation: 0, length: 1.2 },
  { id: "bone_spine", name: "spine", parentId: "bone_root", x: 0, y: 1.2, rotation: 0, length: 1.4 },
  { id: "bone_head", name: "head", parentId: "bone_spine", x: 0, y: 1.4, rotation: 0, length: 0.8 },
  { id: "bone_arm_l", name: "arm.L", parentId: "bone_spine", x: -0.3, y: 1.2, rotation: -70, length: 0.9 },
  { id: "bone_arm_r", name: "arm.R", parentId: "bone_spine", x: 0.3, y: 1.2, rotation: 70, length: 0.9 },
];
/* Group J needs a real capture clip and a saved pose: the BVH below is parsed
   by the capture engine at fixture time, and the pose feeds pose transfer. */
const auditClip = parseBvh(`HIERARCHY
ROOT Hips
{
  OFFSET 0 0 0
  CHANNELS 3 Xposition Yposition Zrotation
  JOINT Spine
  {
    OFFSET 0 1.2 0
    CHANNELS 1 Zrotation
    JOINT Head
    {
      OFFSET 0 1.4 0
      CHANNELS 1 Zrotation
    }
  }
  JOINT Arm.L
  {
    OFFSET -0.3 1.2 0
    CHANNELS 1 Zrotation
  }
  JOINT Arm.R
  {
    OFFSET 0.3 1.2 0
    CHANNELS 1 Zrotation
  }
}
MOTION
Frames: 2
Frame Time: 0.0416667
0 0 0 0 8 10 14
0.4 0.1 25 10 20 18 26`);
const auditBody = newObject("Audit body", uvSphereMesh(0.9, 14, 10));
/* Group K: a real bind table so the weight-heatmap rows have vertices to colour. */
bindMesh(auditBody, auditRig, "char_1");
const auditCutter = newObject("Audit cutter", boxMesh(1.2));
auditCutter.position = { x: 0.4, y: 0, z: 0 };
const auditScene = {
  objects: [auditBody, auditCutter],
  grid: { size: 10, snap: 1, space: "world" as const },
  budget: 20000,
};
const rich = {
  meta: { id: "proj_audit_rich", name: "Audit Rich", createdAt: 1, updatedAt: 2, fps: 24, aspect: "16:9", favorite: false, archived: false, thumbnail: null },
  scenes: [scene],
  models3d: auditScene,
  characters: [{ id: "char_1", name: "Ren", views: { front: "data:image/png;base64,AAA" }, heightUnits: 170, measurements: [], palette: ["#ff0000", "#00ff00"], tags: [], notes: "", thumbnail: null, rig: auditRig }],
  poses: [
    {
      id: "pose_audit",
      characterId: "char_1",
      name: "Audit pose",
      view: "front",
      imageUrl: null,
      category: "custom",
      tags: [],
      favorite: false,
      createdAt: 3,
      rigPose: {
        bones: {
          bone_root: { x: 0, y: 0, rotation: 0 },
          bone_spine: { x: 0, y: 1.2, rotation: 0 },
          bone_head: { x: 0, y: 1.4, rotation: 0 },
          bone_arm_l: { x: -0.3, y: 1.2, rotation: -40 },
          bone_arm_r: { x: 0.3, y: 1.2, rotation: 40 },
        },
        face: defaultFace(),
      },
    },
  ],
  templates: [{ id: "tmpl_audit_mocap", name: "MoCap — Audit walk", payload: clipToPayload(auditClip), createdAt: 3 }],
  assets: [
    { id: "asset_sky", kind: "background", name: "sky.png", data: "data:image/png;base64,iVBORw0KGgo=", tags: [], createdAt: 1 },
    { id: "asset_wav", kind: "audio", name: "tone.wav", data: "data:audio/wav;base64,AAAA", tags: [], createdAt: 2 },
  ],
  audioCues: [{ id: "cue_1", kind: "dialogue", name: "Line", start: 0, duration: 2, assetId: "asset_wav", characterId: "char_1", transcript: "Hello", mouthTrack: [], volume: 1 }],
  script: "Ren looks up at the roof.",
  jobs: { storyboards: [], turnarounds: [], palettes: [], vectorizer: [], lipsync: [] },
  aiConfigured: false,
  productionNotes: [],
  renderQueue: [],
} as unknown as Parameters<typeof runAnyFeature>[1];

const empty = {
  meta: { id: "proj_audit_empty", name: "Audit Empty", createdAt: 1, updatedAt: 2, fps: 24, aspect: "16:9", favorite: false, archived: false, thumbnail: null },
  scenes: [],
  characters: [],
  poses: [], templates: [], assets: [], audioCues: [], script: "",
  jobs: { storyboards: [], turnarounds: [], palettes: [], vectorizer: [], lipsync: [] },
  aiConfigured: false,
  productionNotes: [],
  renderQueue: [],
} as unknown as Parameters<typeof runAnyFeature>[1];

saveAnimProject(rich as never);

type Row = {
  id: string;
  status: string;
  category: string;
  okRich: boolean;
  okEmpty: boolean;
  rich: string;
  empty: string;
  crash: boolean;
  kind: "works" | "refuses" | "crashes" | "naming";
};

const rows: Row[] = [];
for (const feature of ALL_FEATURES) {
  /* Every id runs on its own copy: a tool that mutates the project cannot make a
     later row see a different fixture and report a false refusal. */
  const a = await runAnyFeature(feature.id, structuredClone(rich));
  const b = await runAnyFeature(feature.id, structuredClone(empty));
  // A refusal that names a missing prerequisite is not a defect: the tool
  // validates and tells the user what to create first.
  const prerequisite = /could not run/i.test(a.message) && /run “|has no |Need |first\.|yet\./i.test(a.message);
  const crashed = a.message.includes(" threw: ") || (/could not run/i.test(a.message) && !prerequisite);
  const naming = feature.status === "naming";
  rows.push({
    id: feature.id,
    status: feature.status,
    category: feature.category,
    okRich: a.ok,
    okEmpty: b.ok,
    rich: a.message,
    empty: b.message,
    crash: crashed,
    kind: naming ? "naming" : a.ok ? "works" : "refuses",
  });
}

const totals = allStatusCounts(ALL_FEATURES);
const works = rows.filter((row) => row.kind === "works").length;
const naming = rows.filter((row) => row.kind === "naming").length;
const refuses = rows.filter((row) => row.kind === "refuses").length;
const brokenDone = rows.filter((row) => row.status === "done" && (!row.okRich && !/run “|has no |Need |first\.|yet\./i.test(row.rich) || / threw: /.test(row.rich)));
const needsSetup = rows.filter((row) => row.status === "done" && !row.okRich && /run “|has no |Need |first\.|yet\./i.test(row.rich));
const emptyProjectFailures = rows.filter((row) => row.status === "done" && !row.okEmpty && !/needs an open project/i.test(row.empty));

console.log(`features: ${rows.length}`);
console.log(`works through a real dispatcher: ${works}`);
console.log(`naming-only: ${naming}`);
console.log(`refuses / needs setup: ${refuses}`);
console.log(`status totals: ${Object.entries(totals).map(([key, value]) => `${key} ${value}`).join(" · ")}`);
console.log(`done features that ask for a prerequisite: ${needsSetup.length}`);
console.log(`done features failing on the rich fixture: ${brokenDone.length}`);
for (const row of brokenDone.slice(0, 20)) console.log(`  ✗ ${row.id} ${row.status}: ${row.rich.slice(0, 160)}`);
console.log(`done features failing on the empty project: ${emptyProjectFailures.length}`);
for (const row of emptyProjectFailures.slice(0, 12)) console.log(`  ~ ${row.id}: ${row.empty.slice(0, 140)}`);

const byCategory = ALL_CATEGORIES.map((entry) => {
  const categoryRows = rows.filter((row) => row.category === entry.id);
  return {
    id: entry.id,
    label: entry.label,
    range: entry.range,
    rows: categoryRows.length,
    works: categoryRows.filter((row) => row.kind === "works").length,
    naming: categoryRows.filter((row) => row.kind === "naming").length,
    refuses: categoryRows.filter((row) => row.kind === "refuses").length,
    emptyOk: categoryRows.filter((row) => row.okEmpty).length,
  };
});

const { mkdirSync, writeFileSync } = await import("node:fs");
mkdirSync("artifacts", { recursive: true });
writeFileSync(
  "artifacts/vz-audit-1700.json",
  JSON.stringify({ generatedAt: new Date().toISOString(), totals, works, naming, refuses, brokenDone: brokenDone.map((row) => row.id), categories: byCategory, rows }, null, 2),
);
console.log("\nreport: artifacts/vz-audit-1700.json");
if (brokenDone.length) process.exitCode = 1;
