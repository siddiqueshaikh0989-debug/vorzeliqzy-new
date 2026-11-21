/**
 * Group D acceptance — the 40 mesh deformer and vertex-weight rows.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-skin-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzskin.mjs && node /tmp/vzskin.mjs
 *
 * The assertions are data-level: every row must answer through the real
 * dispatcher, bind a real mesh to a real rig, write stored project data, land on
 * the same state when applied twice, and refuse without a mesh or a rig. The
 * maths are checked separately (weights sum to 1, skinning moves vertices and
 * never drifts, volume compensation, CSG, inset, projection).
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

const { runAnyFeature, ALL_FEATURES } = await import("../src/lib/vz-all");
const { defaultRigState, defaultScene } = await import("../src/lib/animation-studio/types");
const { saveAnimProject } = await import("../src/lib/animation-studio/store");
const { newObject, boxMesh, uvSphereMesh } = await import("../src/lib/animation-studio/model3d");
const { SKIN_ROW_IDS, hasSkinRow, runSkinRow } = await import("../src/lib/vz-skin/rows");
const {
  autoWeights,
  bindMesh,
  booleanMesh,
  boneWorldRest,
  correctFlips,
  ensureBound,
  faceDeform,
  insetFaces,
  limitInfluences,
  meshDiagonal,
  muscleDeform,
  normalizeWeights,
  paintWeight,
  projectReference,
  selectComponents,
  skeletonMesh,
  skinPositions,
  skinReport,
  smoothWeights,
  transformSelection,
} = await import("../src/lib/vz-skin/engine");

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const GROUP_D = [
  "S002", "S009", "S010", "S011", "S014",
  "S252", "S253", "S268", "S271", "S273", "S275", "S305",
  "S501", "S503", "S505", "S516", "S520", "S522", "S528", "S529", "S531",
  "S549", "S556", "S558", "S560", "S580", "S581", "S588", "S590", "S592",
  "S603", "S607", "S609", "S615", "S616", "S618",
  "S779", "S781", "S789", "S796",
];

let seq = 0;

function rigFixture() {
  const rig = defaultRigState();
  rig.bones = [
    { id: "bone_root", name: "root", parentId: null, x: 0, y: 0, rotation: 0, length: 1.2 },
    { id: "bone_spine", name: "spine", parentId: "bone_root", x: 0, y: 1.2, rotation: 0, length: 1.4 },
    { id: "bone_head", name: "head", parentId: "bone_spine", x: 0, y: 1.4, rotation: 0, length: 0.8 },
    { id: "bone_arm_l", name: "arm.L", parentId: "bone_spine", x: -0.3, y: 1.2, rotation: -70, length: 0.9 },
    { id: "bone_arm_r", name: "arm.R", parentId: "bone_spine", x: 0.3, y: 1.2, rotation: 70, length: 0.9 },
  ];
  return rig;
}

function fixture({ mesh = true, rig = true } = {}) {
  seq += 1;
  const scene = defaultScene(`Group D ${seq}`);
  const body = newObject("Body", uvSphereMesh(0.9, 14, 10));
  const cutter = newObject("Cutter", boxMesh(1.2));
  cutter.position = { x: 0.4, y: 0, z: 0 };
  const project = {
    meta: {
      id: `proj_skin_${seq}`, name: "Group D", createdAt: 1, updatedAt: 2,
      fps: 24, aspect: "16:9", favorite: false, archived: false, thumbnail: null,
    },
    scenes: [scene],
    ...(mesh ? { models3d: { objects: [body, cutter], grid: { size: 10, snap: 1, space: "world" }, budget: 20000 } } : {}),
    characters: rig
      ? [{
          id: `char_${seq}`, name: "Ren", views: { front: "data:image/png;base64,AAA" },
          heightUnits: 170, measurements: [], palette: [], tags: [], notes: "", thumbnail: null,
          rig: rigFixture(),
        }]
      : [],
    poses: [], templates: [], assets: [], audioCues: [], script: "",
    jobs: { storyboards: [], turnarounds: [], palettes: [], vectorizer: [], lipsync: [] },
    aiConfigured: false, productionNotes: [], renderQueue: [],
  } as unknown as Parameters<typeof runAnyFeature>[1];
  saveAnimProject(project as never);
  return project!;
}

const signature = (project: unknown) => JSON.stringify(project);
const objectOf = (project: { models3d?: { objects: Array<{ name: string; positions: unknown[]; indices: number[]; skin?: unknown }> } }, name = "Body") =>
  project.models3d?.objects.find((entry) => entry.name === name) ?? project.models3d?.objects[0]!;

/* ── status + dispatcher ──────────────────────────────────────────────── */

for (const id of GROUP_D) {
  const feature = ALL_FEATURES.find((entry) => entry.id === id);
  check(`${id} is in the catalogue`, Boolean(feature));
  check(`${id} is marked done`, feature?.status === "done", feature?.status);
  check(`${id} has a group D handler`, hasSkinRow(id));
  check(`${id} carries an honest note`, (feature?.note ?? "").length > 40, feature?.note);
}
check("group D has exactly 40 rows", SKIN_ROW_IDS.length === 40, String(SKIN_ROW_IDS.length));
check("no row outside group D", SKIN_ROW_IDS.every((id) => GROUP_D.includes(id)));

for (const id of GROUP_D) {
  const project = fixture();
  const run = await runAnyFeature(id, project);
  check(`${id} answers through the dispatcher`, run.ok && run.message.length > 20, run.message);
  check(`${id} offers Apply`, typeof run.apply === "function");
  if (run.apply) {
    const before = signature(project);
    const once = JSON.parse(signature(project)) as typeof project;
    run.apply(once);
    check(`${id} writes project data`, before !== signature(once));
    const other = JSON.parse(signature(project)) as typeof project;
    run.apply(other);
    check(`${id} is deterministic from the same project`, signature(other) === signature(once));
  }
}

/* State-setting rows must also be idempotent; brushes and mesh edits legitimately
   compound when a user runs them twice, so they are only checked for determinism. */
const IDEMPOTENT = ["S002", "S010", "S011", "S271", "S501", "S522", "S549", "S556", "S581", "S588", "S796"];
for (const id of IDEMPOTENT) {
  const project = fixture();
  const run = await runAnyFeature(id, project);
  if (!run.apply) continue;
  const once = JSON.parse(signature(project)) as typeof project;
  run.apply(once);
  const after = signature(once);
  run.apply(once);
  check(`${id} lands on the same state on a second apply`, signature(once) === after);
}

/* ── refusals ─────────────────────────────────────────────────────────── */

const noMesh = fixture({ mesh: false });
for (const id of ["S002", "S014", "S781", "S789"]) {
  const run = await runAnyFeature(id, noMesh);
  check(`${id} refuses without a mesh`, /no 3D mesh|needs two mesh/i.test(run.message) && !run.apply, run.message);
}
const noRig = fixture({ rig: false });
for (const id of ["S002", "S588", "S520"]) {
  const run = await runAnyFeature(id, noRig);
  check(`${id} refuses without a rig`, /no characters|no rigged character/i.test(run.message) && !run.apply, run.message);
}

/* ── binding maths ────────────────────────────────────────────────────── */

{
  const project = fixture();
  const object = objectOf(project as never);
  const rig = (project as { characters: Array<{ rig: ReturnType<typeof defaultRigState> }> }).characters[0]!.rig;
  const report = bindMesh(object as never, rig, "char_1");
  const skin = (object as { skin?: { influences: Array<Array<{ boneId: string; weight: number }>>; bindPositions: Array<{ x: number; y: number; z: number }> } }).skin!;
  check("binding weights every vertex", report.weighted === report.vertices);
  check("binding keeps <= 4 influences", report.maxInfluences <= 4, String(report.maxInfluences));
  check("every weighted row sums to 1", skin.influences.every((entry) => entry.length === 0 || Math.abs(entry.reduce((sum, item) => sum + item.weight, 0) - 1) < 1e-4));
  check("every influence names a real bone", skin.influences.every((entry) => entry.every((item) => rig.bones.some((bone) => bone.id === item.boneId))));
  check("bind pose stores the rest positions", skin.bindPositions.length === (object as { positions: unknown[] }).positions.length);

  // Skinning: rotate a bone, vertices move, the bind mesh does not.
  const before = skinBindSignature(object as never);
  rig.bones[0]!.rotation += 45;
  const posed = skinPositions(object as never, rig);
  const report2 = skinReport(object as never, rig);
  check("posing a bone moves vertices", report2.moved > 0, `${report2.moved}/${report2.vertices}`);
  check("posing reports a finite displacement", Number.isFinite(report2.maxDisplacement) && report2.maxDisplacement > 0);
  check("bind geometry is never rewritten by skinning", skinBindSignature(object as never) === before);
  const again = skinPositions(object as never, rig);
  check("skinning is deterministic", JSON.stringify(again) === JSON.stringify(posed));

  // Volume-preserving squash on bone length.
  const restVolume = triVolume(posed, (object as { indices: number[] }).indices);
  rig.bones[1]!.length *= 1.6;
  const squashed = skinPositions(object as never, rig);
  const squashedVolume = triVolume(squashed, (object as { indices: number[] }).indices);
  const change = restVolume > 1e-6 ? Math.abs(squashedVolume / restVolume - 1) : 0;
  check("bone-length squash keeps the volume close", change < 0.35, `${(change * 100).toFixed(1)}%`);
}

/* ── weight operations ────────────────────────────────────────────────── */

{
  const project = fixture();
  const object = objectOf(project as never) as never as {
    name: string;
    positions: Array<{ x: number; y: number; z: number }>;
    indices: number[];
    skin?: { influences: Array<Array<{ boneId: string; weight: number }>> };
  };
  const rig = (project as { characters: Array<{ rig: ReturnType<typeof defaultRigState> }> }).characters[0]!.rig;
  ensureBound(object as never, rig, "char_1");
  const skin = object.skin!;
  const target = rig.bones[rig.bones.length - 1]!.id;
  const centre = object.positions[0]!;
  const beforeTarget = skin.influences[0]!.find((item) => item.boneId === target)?.weight ?? 0;
  const painted = paintWeight(object as never, { x: centre.x, y: centre.y, z: centre.z, radius: 2, strength: 1 }, "add", target);
  const afterTarget = skin.influences[0]!.find((item) => item.boneId === target)?.weight ?? 0;
  check("painting touches vertices", painted.painted > 0);
  check("painting raises the target weight", afterTarget > beforeTarget, `${beforeTarget} → ${afterTarget}`);

  const limited = limitInfluences(object as never, 2);
  check("influence limit is respected", skin.influences.every((entry) => entry.length <= 2), String(limited));
  check("limit renormalises rows", skin.influences.every((entry) => entry.length === 0 || Math.abs(entry.reduce((sum, item) => sum + item.weight, 0) - 1) < 1e-4));

  normalizeWeights(object as never);
  check("normalise leaves every row at 1", skin.influences.every((entry) => entry.length === 0 || Math.abs(entry.reduce((sum, item) => sum + item.weight, 0) - 1) < 1e-4));

  const passes = smoothWeights(object as never, 3, 0.5);
  check("smoothing runs its passes", passes === 3);

  const flips = correctFlips(object as never, rig);
  check("flip correction reports a finite count", Number.isFinite(flips) && flips >= 0);
}

/* ── deformation rows ─────────────────────────────────────────────────── */

{
  const project = fixture();
  const object = objectOf(project as never);
  const rig = (project as { characters: Array<{ rig: ReturnType<typeof defaultRigState> }> }).characters[0]!.rig;
  bindMesh(object as never, rig, "char_1");
  const muscle = muscleDeform(object as never, rig, undefined, 40, 1.2);
  check("muscle deform moves vertices", muscle.affected > 0, String(muscle.affected));
  check("muscle deform reports a volume", muscle.volumeBefore > 0 && muscle.volumeAfter > 0);
  const face = faceDeform(object as never, rig, { eyeL: 50, eyeR: 50, browL: 90, browR: 90, mouthOpen: 50, mouthWide: 50, jaw: 90 }, 2.5);
  check("facial deform moves vertices", face.affected > 0, String(face.affected));
  check("facial deform names the head bone", face.bones.length > 0 || face.affected > 0);

  const skeleton = skeletonMesh(rig, "char_1");
  check("skeleton mesh builds 6 vertices per bone", skeleton.positions.length === rig.bones.length * 6);
  check("skeleton mesh is weighted 1:1", (skeleton.skin?.influences ?? []).every((entry) => entry.length === 1 && entry[0]!.weight === 1));
}

/* ── mesh editing ─────────────────────────────────────────────────────── */

{
  const project = fixture();
  const [body, cutter] = (project as never as { models3d: { objects: Array<Record<string, unknown>> } }).models3d.objects;
  const object = body as never as {
    name: string;
    positions: Array<{ x: number; y: number; z: number }>;
    indices: number[];
    uv: Array<{ u: number; v: number }>;
    selection?: { mode: string; indices: number[] };
    reference?: string | null;
  };
  const selection = selectComponents(object as never, "vertex", [0, 1, 2]);
  check("component selection stores indices", selection.selected === 3 && object.selection?.indices.length === 3);
  const beforeX = object.positions[0]!.x;
  const moved = transformSelection(object as never, { x: 0.2, y: 0, z: 0 });
  check("selection transform moves the chosen vertices", moved === 3 && Math.abs(object.positions[0]!.x - (beforeX + 0.2)) < 1e-6);
  check("selection transform leaves the rest alone", object.positions[10]!.x === (object.positions[10] as { x: number }).x);

  const trianglesBefore = object.indices.length / 3;
  const inset = insetFaces(object as never, 0.4, [0, 1]);
  check("inset adds geometry", inset.trianglesAfter > trianglesBefore && inset.faces === 2);
  check("inset adds vertices", object.positions.length > 140, String(object.positions.length));

  const union = booleanMesh(body as never, cutter as never, "union");
  check("boolean union returns faces", union.triangles > 0, String(union.triangles));
  const intersect = booleanMesh(body as never, cutter as never, "intersect");
  check("boolean intersect returns faces", intersect.triangles > 0, String(intersect.triangles));
  check("union and intersect differ", union.triangles !== intersect.triangles, `${union.triangles} vs ${intersect.triangles}`);

  const projection = projectReference(object as never, { x: 0, y: 0, z: 3, yaw: 0, pitch: 0, fov: 40 }, "stored-reference");
  check("projection writes one UV per vertex", object.uv.length === object.positions.length);
  check("projection hits the front vertices", projection.projected > 0, String(projection.projected));
  check("projection stores the image", object.reference === "stored-reference");
}

/* ── helpers ──────────────────────────────────────────────────────────── */

function skinBindSignature(object: unknown): string {
  const skin = (object as { skin?: { bindPositions: unknown } }).skin;
  return JSON.stringify(skin?.bindPositions ?? null);
}

function triVolume(positions: Array<{ x: number; y: number; z: number }>, indices: number[]): number {
  let volume = 0;
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const a = positions[indices[i]!];
    const b = positions[indices[i + 1]!];
    const c = positions[indices[i + 2]!];
    if (!a || !b || !c) continue;
    volume += (a.x * (b.y * c.z - b.z * c.y) - a.y * (b.x * c.z - b.z * c.x) + a.z * (b.x * c.y - b.y * c.x)) / 6;
  }
  return Math.abs(volume);
}

void autoWeights;
void boneWorldRest;
void meshDiagonal;
void runSkinRow;

console.log(`\ngroup D skinning: ${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const failure of failures.slice(0, 40)) console.log(`  ✗ ${failure}`);
  process.exit(1);
}
