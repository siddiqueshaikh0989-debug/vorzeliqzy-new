/** Dumps a seeded VZ Animation Studio project with a 3D scene for Stage 17 previews. */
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
const { defaultScene, defaultShot, defaultRenderState, defaultSimState } =
  await import("../src/lib/animation-studio/types");
const { saveAnimProject, createAnimProject } = await import("../src/lib/animation-studio/store");
const { newEmitter, defaultVfxSettings } = await import("../src/lib/vz-vfx/settings");

const cube = newObject("Cube", boxMesh(1.6));
const sphere = newObject("Sphere", uvSphereMesh(0.55, 16, 10));
sphere.position = { x: 1.1, y: 0.45, z: 0.2 };
sphere.material.color = "#8fb7ff";
const scene3d = emptyModel3DScene();
scene3d.objects.push(cube, sphere);
const scene = defaultScene("VFX Stage 6");
scene.shots = [defaultShot("Shot 1", 48)];

const vfx = defaultVfxSettings();
vfx.particles.emitters = [newEmitter("Cinders"), newEmitter("Dust")];
vfx.fire.enabled = true;
vfx.bloom.enabled = true;
vfx.vignette.enabled = true;
vfx.frame = 14;

const project = createAnimProject("VFX Stage 6 Demo");
project.scenes[0]!.shots = [defaultShot("Shot 1", 48)];
(project as unknown as { models3d: unknown }).models3d = scene3d;
(project as unknown as { render: unknown }).render = defaultRenderState();
(project as unknown as { sim: unknown }).sim = defaultSimState();
(project as unknown as { vfx: unknown }).vfx = vfx;
saveAnimProject(project as never);
memory.set("vz.batch3.project", JSON.stringify(project.meta.id));
const dump: Record<string, string> = {};
for (const [key, value] of memory) dump[key] = value;
writeFileSync("/tmp/vzseed6.json", JSON.stringify(dump));
console.log(Object.keys(dump), project.meta.id);
