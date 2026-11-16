/** Seeds a project with meshes and a rigged character for the Stage 18 preview. */
import { writeFileSync } from "node:fs";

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

const { boxMesh, uvSphereMesh, newObject, emptyModel3DScene } =
  await import("../src/lib/animation-studio/model3d");
const { createAnimProject, saveAnimProject } = await import("../src/lib/animation-studio/store");
const { defaultRigState, defaultFace, defaultShot } = await import("../src/lib/animation-studio/types");
const { defaultPhysSettings } = await import("../src/lib/vz-phys/settings");

const project = createAnimProject("Physics Stage 7 Demo");
project.scenes[0]!.shots = [defaultShot("Shot 1", 48)];

const scene3d = emptyModel3DScene();
const cube = newObject("Cube", boxMesh(1.4));
cube.position = { x: 0, y: 2.4, z: 0 };
const sphere = newObject("Sphere", uvSphereMesh(0.5, 14, 9));
sphere.position = { x: 0.9, y: 1.6, z: 0.2 };
const ball = newObject("Ball", uvSphereMesh(0.35, 12, 8));
ball.position = { x: -0.8, y: 1.2, z: -0.2 };
scene3d.objects.push(cube, sphere, ball);
(project as unknown as { models3d: unknown }).models3d = scene3d;

const bones = [
  { id: "hips", name: "Hips", parentId: null, x: 0, y: 9, rotation: 0, length: 1.4 },
  { id: "spine", name: "Spine", parentId: "hips", x: 0, y: 0, rotation: 0, length: 1.6 },
  { id: "head", name: "Head", parentId: "spine", x: 0, y: 0, rotation: 0, length: 1.2 },
  { id: "thigh_l", name: "Thigh.L", parentId: "hips", x: -0.4, y: 0, rotation: 172, length: 4 },
  { id: "knee_l", name: "Knee.L", parentId: "thigh_l", x: 0, y: 0, rotation: 6, length: 4 },
  { id: "foot_l", name: "Foot.L", parentId: "knee_l", x: 0, y: 0, rotation: 84, length: 1 },
  { id: "thigh_r", name: "Thigh.R", parentId: "hips", x: 0.4, y: 0, rotation: 188, length: 4 },
  { id: "knee_r", name: "Knee.R", parentId: "thigh_r", x: 0, y: 0, rotation: -6, length: 4 },
  { id: "foot_r", name: "Foot.R", parentId: "knee_r", x: 0, y: 0, rotation: 96, length: 1 },
  { id: "arm_l", name: "Arm.L", parentId: "spine", x: -0.3, y: 0, rotation: 120, length: 3 },
  { id: "arm_r", name: "Arm.R", parentId: "spine", x: 0.3, y: 0, rotation: 240, length: 3 },
];

const rig = defaultRigState();
rig.bones = bones;
rig.face = defaultFace();
rig.chains = [
  { id: "chain_l", endBoneId: "foot_l", length: 3, tx: 0.4, ty: 0, enabled: true },
  { id: "chain_r", endBoneId: "foot_r", length: 3, tx: 0.5, ty: 0, enabled: true },
];

(project.characters as unknown as Array<unknown>).push({
  id: "char_a",
  name: "Ava",
  views: {},
  heightUnits: 170,
  measurements: [],
  palette: [],
  tags: [],
  notes: "",
  thumbnail: null,
  rig,
});
(project.characters as unknown as Array<unknown>).push({
  id: "char_b",
  name: "Ben",
  views: {},
  heightUnits: 165,
  measurements: [],
  palette: [],
  tags: [],
  notes: "",
  thumbnail: null,
  rig: { ...rig, bones: bones.map((bone) => ({ ...bone, x: bone.x + 0.35 })) },
});

(project.scenes[0]!.shots[0] as unknown as { charTracks: unknown }).charTracks = [
  {
    id: "track_a",
    characterId: "char_a",
    enabled: true,
    keyframes: [0, 12, 24, 36, 48].map((frame, index) => ({
      frame,
      bones: {
        spine: { x: 0, y: 0, rotation: index * 3 },
        head: { x: 0, y: 0, rotation: index * -2 },
        arm_l: { x: 0, y: 0, rotation: 110 + index * 8 },
        arm_r: { x: 0, y: 0, rotation: 240 - index * 6 },
      },
      face: defaultFace(),
      ease: "linear",
    })),
  },
];

const physics = defaultPhysSettings();
physics.shapes = [];
physics.frame = 6;
(project as unknown as { physics: unknown }).physics = physics;

saveAnimProject(project as never);
memory.set("vz.batch3.project", JSON.stringify(project.meta.id));
const dump: Record<string, string> = {};
for (const [key, value] of memory) dump[key] = value;
writeFileSync("/tmp/vzseed7.json", JSON.stringify(dump));
console.log(Object.keys(dump), project.meta.id);
